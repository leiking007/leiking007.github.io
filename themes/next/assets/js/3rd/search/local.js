/* Local full-text search: XML/JSON index, ranked excerpts, and keyword highlighting. */
(() => {
  'use strict';

  const { NexT } = window;
  const { CONFIG } = NexT;

  class LocalSearch {
    constructor({ path = '', unescape = false, topNPerArticle = 1 } = {}) {
      this.path = path;
      this.unescape = unescape;
      this.topNPerArticle = topNPerArticle;
      this.isFetched = false;
      this.isFetching = false;
      this.data = null;
    }

    getIndexByWord(words, text, caseSensitive = false) {
      const index = [];
      const included = new Set();
      const haystack = caseSensitive ? text : text.toLowerCase();

      words.forEach((rawWord) => {
        let word = rawWord;
        if (this.unescape) {
          const decoder = document.createElement('div');
          decoder.textContent = word;
          word = decoder.innerHTML;
        }
        if (word.length === 0) return;

        const needle = caseSensitive ? word : word.toLowerCase();
        let startPosition = 0;
        let position;

        while ((position = haystack.indexOf(needle, startPosition)) > -1) {
          index.push({ position, word: needle });
          included.add(needle);
          startPosition = position + needle.length;
        }
      });

      index.sort((left, right) => (
        left.position !== right.position
          ? left.position - right.position
          : right.word.length - left.word.length
      ));

      return [index, included];
    }

    /** Merge overlapping keyword hits into non-overlapping slices. */
    mergeIntoSlice(start, end, index) {
      let { position, word } = index[0];
      const hits = [];
      const words = new Set();

      while (position + word.length <= end && index.length !== 0) {
        words.add(word);
        hits.push({ position, length: word.length });
        const hitEnd = position + word.length;

        index.shift();
        while (index.length !== 0) {
          const next = index[0];
          position = next.position;
          word = next.word;
          if (hitEnd > position) index.shift();
          else break;
        }
      }

      return { hits, start, end, count: words.size };
    }

    highlightKeyword(value, slice) {
      let result = '';
      let cursor = slice.start;

      slice.hits.forEach(({ position, length }) => {
        result += value.slice(cursor, position);
        cursor = position + length;
        result += `<mark class="search-keyword">${value.slice(position, cursor)}</mark>`;
      });

      result += value.slice(cursor, slice.end);
      return result;
    }

    getResultItems(keywords) {
      const resultItems = [];

      this.data.forEach(({ title, content, url }) => {
        const [titleIndex, titleWords] = this.getIndexByWord(keywords, title);
        const [contentIndex, contentWords] = this.getIndexByWord(keywords, content);
        const includedCount = new Set([...titleWords, ...contentWords]).size;
        const hitCount = titleIndex.length + contentIndex.length;
        if (hitCount === 0) return;

        const titleSlices = [];
        if (titleIndex.length !== 0) {
          titleSlices.push(this.mergeIntoSlice(0, title.length, titleIndex));
        }

        let contentSlices = [];
        while (contentIndex.length !== 0) {
          const { position } = contentIndex[0];
          // Show a 100-character excerpt around the first remaining hit.
          const start = Math.max(0, position - 20);
          const end = Math.min(content.length, position + 80);
          contentSlices.push(this.mergeIntoSlice(start, end, contentIndex));
        }

        contentSlices.sort((left, right) => {
          if (left.count !== right.count) return right.count - left.count;
          if (left.hits.length !== right.hits.length) return right.hits.length - left.hits.length;
          return left.start - right.start;
        });

        const upperBound = Number.parseInt(this.topNPerArticle, 10);
        if (upperBound >= 0) contentSlices = contentSlices.slice(0, upperBound);

        const resultUrl = new URL(url, window.location.origin);
        resultUrl.searchParams.append('highlight', keywords.join(' '));

        const titleMarkup = titleSlices.length
          ? this.highlightKeyword(title, titleSlices[0])
          : title;
        let itemMarkup = `<li><a href="${resultUrl.href}" class="search-result-title">${titleMarkup}</a>`;

        contentSlices.forEach((slice) => {
          itemMarkup += `<a href="${resultUrl.href}"><p class="search-result">${this.highlightKeyword(content, slice)}...</p></a>`;
        });

        resultItems.push({
          item: `${itemMarkup}</li>`,
          id: resultItems.length,
          hitCount,
          includedCount
        });
      });

      return resultItems;
    }

    async fetchData() {
      if (this.isFetched || this.isFetching) return;
      this.isFetching = true;

      const isXml = !this.path.endsWith('json');
      try {
        const response = await fetch(this.path);
        if (!response.ok) throw new Error(`Search index request failed with ${response.status}`);

        const raw = await response.text();
        const entries = isXml
          ? [...new DOMParser().parseFromString(raw, 'text/xml').querySelectorAll('entry')].map((element) => ({
              title: element.querySelector('title')?.textContent || '',
              content: element.querySelector('content')?.textContent || '',
              url: element.querySelector('url')?.textContent || ''
            }))
          : JSON.parse(raw);

        this.data = entries
          .filter((entry) => entry.title)
          .map((entry) => ({
            title: entry.title.trim(),
            content: entry.content ? entry.content.trim().replace(/<[^>]+>/g, '') : '',
            url: decodeURIComponent(entry.url).replace(/\/{2,}/g, '/')
          }));

        this.isFetched = true;
        window.dispatchEvent(new Event('search:loaded'));
      } catch (error) {
        console.error('NexT: unable to load the local search index.', error);
      } finally {
        this.isFetching = false;
      }
    }

    /** Wrap matched text nodes in <mark> elements, used for ?highlight= on article pages. */
    highlightText(node, slice, className) {
      const value = node.nodeValue;
      let cursor = slice.start;
      const replacements = [];

      slice.hits.forEach(({ position, length }) => {
        const plainText = document.createTextNode(value.slice(cursor, position));
        cursor = position + length;
        const mark = document.createElement('mark');
        mark.className = className;
        mark.append(value.slice(position, cursor));
        replacements.push(plainText, mark);
      });

      node.nodeValue = value.slice(cursor, slice.end);
      replacements.forEach((element) => {
        node.parentNode.insertBefore(element, node);
      });
    }

    highlightSearchWords(body) {
      const highlight = new URL(window.location.href).searchParams.get('highlight');
      const keywords = highlight ? highlight.split(' ') : [];
      if (!keywords.length || !body) return;

      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.parentNode.matches('button, select, textarea, mark, script, style')) {
          textNodes.push(node);
        }
      }

      textNodes.forEach((node) => {
        const [nodeIndex] = this.getIndexByWord(keywords, node.nodeValue);
        if (!nodeIndex.length) return;
        const slice = this.mergeIntoSlice(0, node.nodeValue.length, nodeIndex);
        this.highlightText(node, slice, 'search-keyword');
      });
    }
  }

  NexT.plugins.search.localsearch = () => {
    const settings = CONFIG.localSearch;
    if (!settings?.path) {
      console.warn('NexT: `localSearch.path` is not configured.');
      return;
    }

    const localSearch = new LocalSearch({
      path: settings.path,
      topNPerArticle: settings.topnperarticle,
      unescape: settings.unescape
    });

    const input = document.querySelector('.search-input');
    const resultContainer = document.querySelector('.search-result-container');
    const overlay = document.querySelector('.search-pop-overlay');
    const closeButton = document.querySelector('.popup-btn-close');
    if (!input || !resultContainer || !overlay) return;

    const renderEmptyState = (iconClass) => {
      resultContainer.classList.add('no-result');
      resultContainer.innerHTML = `<div class="search-result-icon"><i class="${iconClass} fa-5x" aria-hidden="true"></i></div>`;
    };

    const renderSearchResults = () => {
      if (!localSearch.isFetched) return;

      const searchText = input.value.trim().toLowerCase();
      const keywords = searchText.split(/[-\s]+/);
      let results = searchText.length > 0 ? localSearch.getResultItems(keywords) : [];

      if (keywords.length === 1 && keywords[0] === '') {
        renderEmptyState('fa fa-search');
        return;
      }
      if (results.length === 0) {
        renderEmptyState('far fa-frown');
        return;
      }

      results.sort((left, right) => {
        if (left.includedCount !== right.includedCount) return right.includedCount - left.includedCount;
        if (left.hitCount !== right.hitCount) return right.hitCount - left.hitCount;
        return right.id - left.id;
      });

      const stats = CONFIG.i18n.hits.replace('${hits}', results.length);
      resultContainer.classList.remove('no-result');
      resultContainer.innerHTML = `<div class="search-stats">${stats}</div>
        <hr>
        <ul class="search-result-list"></ul>`;

      const resultList = resultContainer.querySelector('.search-result-list');
      const itemBatchSize = 1;
      const subitemLimit = 20;

      const appendBatch = () => {
        let count = 0;
        for (const result of results.splice(0, itemBatchSize)) {
          const holder = document.createElement('div');
          holder.innerHTML = result.item;
          const item = holder.firstElementChild;
          if (!item) continue;
          count += item.childElementCount;
          resultList.append(item);
        }
        return count;
      };

      const appendItems = () => {
        let count = 0;
        while (count < subitemLimit && results.length > 0) {
          const added = appendBatch();
          if (!added) break;
          count += added;
        }
      };

      appendItems();
      resultContainer.onscroll = () => {
        const scrollBottom = resultContainer.scrollTop + resultContainer.clientHeight;
        if (resultContainer.scrollHeight - scrollBottom < 50) appendItems();
      };

      if (window.pjax && typeof window.pjax.refresh === 'function') {
        window.pjax.refresh(resultContainer);
      }
    };

    const popupTriggers = [...document.querySelectorAll('.popup-trigger')];
    const setPopupOpen = (open) => {
      document.body.classList.toggle('search-active', open);
      overlay.inert = !open;
      popupTriggers.forEach((trigger) => trigger.setAttribute('aria-expanded', String(open)));

      if (open) {
        window.setTimeout(() => input.focus(), 500);
        localSearch.fetchData();
      }
    };

    setPopupOpen(false);
    localSearch.highlightSearchWords(document.querySelector('.post-body'));
    if (settings.preload) localSearch.fetchData();

    if (settings.trigger === 'auto') {
      input.addEventListener('input', renderSearchResults);
    } else {
      const searchIcon = document.querySelector('.search-icon');
      searchIcon?.addEventListener('click', renderSearchResults);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') renderSearchResults();
      });
    }

    window.addEventListener('search:loaded', renderSearchResults);

    popupTriggers.forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        setPopupOpen(true);
      });
    });

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) setPopupOpen(false);
    });
    closeButton?.addEventListener('click', () => setPopupOpen(false));
    document.addEventListener('pjax:success', () => {
      localSearch.highlightSearchWords(document.querySelector('.post-body'));
      setPopupOpen(false);
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setPopupOpen(false);
    });
  };
})();
