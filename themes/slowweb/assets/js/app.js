/* 代码笔记 — 交互增强
   Hugo 负责渲染内容；这里的脚本只处理主题、搜索、筛选、目录与阅读进度。 */
(function () {
  'use strict';

  var doc = document;
  var $ = function (sel, root) { return (root || doc).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); };

  var pad2 = function (n) { return String(n).padStart(2, '0'); };

  var HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) { return HTML_ESCAPES[c]; });
  }

  function highlight(text, q) {
    var source = String(text);
    var i = source.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return esc(source);
    return esc(source.slice(0, i)) +
      '<mark>' + esc(source.slice(i, i + q.length)) + '</mark>' +
      esc(source.slice(i + q.length));
  }

  function fmtShort(iso) {
    var p = String(iso).slice(0, 10).split('-').map(Number);
    return p[0] + '.' + pad2(p[1]) + '.' + pad2(p[2]);
  }

  /* ---------- 主题 ---------- */
  var themeToggle = $('[data-theme-toggle]');

  function paintTheme(theme) {
    doc.documentElement.dataset.theme = theme;
    var dark = theme === 'dark';
    var metaTheme = doc.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', dark ? '#0c0c0e' : '#ffffff');
    if (!themeToggle) return;
    themeToggle.setAttribute('aria-pressed', String(dark));
    themeToggle.setAttribute('aria-label', dark ? '切换为浅色模式' : '切换为深色模式');
    var icon = $('[data-theme-icon]', themeToggle);
    var label = $('[data-theme-label]', themeToggle);
    if (icon) icon.textContent = dark ? '☀' : '◐';
    if (label) label.textContent = dark ? '日间' : '夜间';
  }

  paintTheme(doc.documentElement.dataset.theme || 'light');

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = doc.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('codenotes-theme', next); } catch (e) { /* 隐私模式 */ }
      paintTheme(next);
    });
  }

  /* 未手动选择主题时，跟随系统配色实时变化 */
  var savedTheme = null;
  try { savedTheme = localStorage.getItem('codenotes-theme'); } catch (e) { /* 忽略 */ }
  if (!savedTheme && window.matchMedia) {
    var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    var onSchemeChange = function (e) {
      var picked = null;
      try { picked = localStorage.getItem('codenotes-theme'); } catch (err) { /* 忽略 */ }
      if (!picked) paintTheme(e.matches ? 'dark' : 'light');
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSchemeChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSchemeChange);
  }

  /* ---------- 日期 ---------- */
  var todayEl = $('[data-today]');
  if (todayEl) {
    var now = new Date();
    var weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    todayEl.textContent = now.getFullYear() + '.' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate()) +
      ' 星期' + weekdays[now.getDay()];
  }

  var yearEl = $('[data-year]');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- 滚动显现 ---------- */
  var revealObserver = null;

  function observeReveals() {
    var items = $$('.reveal:not(.is-in)');
    if (!('IntersectionObserver' in window) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    items.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- 搜索索引 ---------- */
  var searchIndex = null;
  var searchLoading = false;
  var searchError = false;

  function indexURL() {
    return doc.body.getAttribute('data-search-index') || 'index.json';
  }

  function normalizeIndex(list) {
    return list.map(function (item) {
      var tags = item.tags || [];
      var title = String(item.title || '');
      var lead = String(item.lead || '');
      var category = String(item.category || '');
      var plain = String(item.plain || '');
      return {
        item: item,
        title: title.toLowerCase(),
        tags: tags.join(' ').toLowerCase(),
        category: category.toLowerCase(),
        lead: lead.toLowerCase(),
        haystack: (title + ' ' + lead + ' ' + category + ' ' + tags.join(' ') + ' ' + plain).toLowerCase()
      };
    });
  }

  function loadSearchIndex() {
    if (searchIndex || searchLoading) return;
    searchLoading = true;
    fetch(indexURL(), { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('search index ' + res.status);
        return res.json();
      })
      .then(function (list) {
        searchLoading = false;
        searchError = false;
        searchIndex = normalizeIndex(Array.isArray(list) ? list : []);
        if (dialog && dialog.open) drawSearch(searchInput ? searchInput.value : '');
      })
      .catch(function () {
        searchLoading = false;
        searchError = true;
        searchIndex = null;
        if (dialog && dialog.open) drawSearch(searchInput ? searchInput.value : '');
      });
  }

  function searchPosts(q) {
    return searchIndex.map(function (record) {
      var score = 0;
      if (record.title.indexOf(q) > -1) score += 12;
      if (record.tags.indexOf(q) > -1) score += 6;
      if (record.category.indexOf(q) > -1) score += 4;
      if (record.lead.indexOf(q) > -1) score += 3;
      if (record.haystack.indexOf(q) > -1) score += 1;
      return { record: record, score: score };
    }).filter(function (r) { return r.score > 0; })
      .sort(function (a, b) {
        return b.score - a.score || b.record.item.date.localeCompare(a.record.item.date);
      })
      .map(function (r) { return r.record; });
  }

  /* ---------- 搜索对话框 ---------- */
  var dialog = $('#search-dialog');
  var searchInput = $('#search-input');
  var searchResults = $('#search-results');
  var searchCount = $('#search-count');
  var searchActive = -1;

  function closeSearch() {
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  if (searchInput) {
    searchInput.setAttribute('role', 'combobox');
    searchInput.setAttribute('aria-expanded', 'false');
    searchInput.setAttribute('aria-controls', 'search-results');
    searchInput.setAttribute('aria-autocomplete', 'list');
  }
  if (searchResults) {
    searchResults.setAttribute('role', 'listbox');
    searchResults.setAttribute('aria-label', '文章搜索结果');
  }

  function searchOptions() {
    return searchResults ? $$('[role="option"]', searchResults) : [];
  }

  function snippetFor(record, q) {
    var sources = [record.item.lead, record.item.plain];
    for (var s = 0; s < sources.length; s++) {
      var text = String(sources[s] || '').replace(/\s+/g, ' ').trim();
      var i = text.toLowerCase().indexOf(q);
      if (i > -1) {
        var start = Math.max(0, i - 22);
        var end = Math.min(text.length, i + q.length + 42);
        return (start > 0 ? '…' : '') + highlight(text.slice(start, end), q) + (end < text.length ? '…' : '');
      }
    }
    var bits = [];
    if (record.tags.indexOf(q) > -1) {
      bits.push('标签 ' + record.item.tags.map(function (t) {
        return t.toLowerCase().indexOf(q) > -1 ? '<mark>' + esc(t) + '</mark>' : esc(t);
      }).join(' / '));
    }
    if (record.category.indexOf(q) > -1) bits.push('分类 ' + esc(record.item.category));
    return bits.join(' · ');
  }

  function setSearchActive(i) {
    var options = searchOptions();
    if (!options.length) { clearSearchActive(); return; }
    searchActive = Math.max(0, Math.min(options.length - 1, i));
    options.forEach(function (el, n) {
      var on = n === searchActive;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var active = options[searchActive];
    if (searchInput) searchInput.setAttribute('aria-activedescendant', active.id);
    if (active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
  }

  function clearSearchActive() {
    searchActive = -1;
    if (searchInput) searchInput.removeAttribute('aria-activedescendant');
    searchOptions().forEach(function (el) {
      el.classList.remove('is-active');
      el.setAttribute('aria-selected', 'false');
    });
  }

  function drawSearch(term) {
    if (!searchResults) return;
    var q = term.trim().toLowerCase();

    if (!searchIndex) {
      if (searchCount) searchCount.textContent = searchLoading ? '正在载入索引…' : (searchError ? '索引载入失败' : '最近更新');
      searchResults.innerHTML = '';
      clearSearchActive();
      return;
    }

    var list = q ? searchPosts(q) : searchIndex.slice(0, 5);

    if (searchCount) {
      searchCount.textContent = q
        ? (list.length ? '找到 ' + list.length + ' 篇' : '没有找到匹配的文章')
        : '最近更新';
    }

    if (!list.length) {
      var emptyText = searchError
        ? '搜索索引载入失败，请刷新页面后重试。'
        : (q ? '没有匹配的文章，换个关键词试试。' : '还没有可搜索的文章。');
      searchResults.innerHTML = '<li class="search-empty" role="presentation">' + emptyText + '</li>';
      clearSearchActive();
      return;
    }

    searchResults.innerHTML = list.map(function (record, i) {
      var item = record.item;
      var snippet = q ? snippetFor(record, q) : '';
      return '<li role="presentation">' +
        '<a class="search-result" role="option" id="search-opt-' + i + '" tabindex="-1" aria-selected="false" href="' + esc(item.url) + '">' +
          '<span class="search-result__cat">' + esc(item.category) + '</span>' +
          '<span class="search-result__title">' + (q ? highlight(item.title, q) : esc(item.title)) + '</span>' +
          '<span class="search-result__date">' + fmtShort(item.date) + '</span>' +
          (snippet ? '<span class="search-result__snippet">' + snippet + '</span>' : '') +
        '</a></li>';
    }).join('');
    clearSearchActive();
  }

  function openSearch() {
    if (!dialog) return;
    if (dialog.open) {
      if (searchInput) searchInput.focus();
      return;
    }
    loadSearchIndex();
    drawSearch('');
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    if (searchInput) {
      searchInput.value = '';
      searchInput.setAttribute('aria-expanded', 'true');
      window.setTimeout(function () { searchInput.focus(); }, 30);
    }
  }

  doc.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-search-open]');
    if (trigger) {
      e.preventDefault();
      openSearch();
    }
  });

  /* 悬停或聚焦搜索入口时预取索引，减少首次打开等待 */
  doc.addEventListener('pointerover', function (e) {
    if (e.target.closest('[data-search-open]')) loadSearchIndex();
  });
  doc.addEventListener('focusin', function (e) {
    if (e.target.closest('[data-search-open]')) loadSearchIndex();
  });

  doc.addEventListener('keydown', function (e) {
    var el = doc.activeElement;
    var typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    if (e.key === '/' && !typing && dialog && !dialog.open) {
      e.preventDefault();
      openSearch();
    } else if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !typing) {
      e.preventDefault();
      openSearch();
    }
  });

  if (dialog) {
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) closeSearch();
    });
    dialog.addEventListener('close', function () {
      if (searchInput) searchInput.setAttribute('aria-expanded', 'false');
      clearSearchActive();
    });
    var closeBtn = $('[data-search-close]', dialog);
    if (closeBtn) closeBtn.addEventListener('click', closeSearch);
  }

  if (searchResults) {
    searchResults.addEventListener('mouseover', function (e) {
      var option = e.target.closest('[role="option"]');
      if (!option) return;
      var index = searchOptions().indexOf(option);
      if (index > -1 && index !== searchActive) setSearchActive(index);
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () { drawSearch(searchInput.value); });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSearchActive(searchActive + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSearchActive(searchActive - 1);
      } else if (e.key === 'Enter') {
        var options = searchOptions();
        var target = options[searchActive > -1 ? searchActive : 0];
        if (target) {
          e.preventDefault();
          window.location.href = target.getAttribute('href');
        }
      }
    });
  }

  /* ---------- 首页标签筛选 ---------- */
  function initHome() {
    var listEl = $('[data-post-list]');
    var filtersEl = $('[data-filters]');
    if (!listEl || !filtersEl) return;

    var countEl = $('[data-post-count]');
    var rows = $$('.post-row', listEl);
    if (!rows.length) return;
    var buttons = filtersEl ? $$('.filter', filtersEl) : [];
    var yearLabel = countEl ? countEl.getAttribute('data-year-label') : '';

    var initial = '全部';
    try { initial = new URLSearchParams(window.location.search).get('tag') || '全部'; } catch (e) { /* 忽略 */ }
    var match = null;
    buttons.forEach(function (b) {
      if (b.dataset.filter.toLowerCase() === initial.toLowerCase()) match = b.dataset.filter;
    });
    initial = match || '全部';

    function draw(tag, remember) {
      var visible = 0;
      rows.forEach(function (row) {
        var tags = (row.getAttribute('data-tags') || '').split('|');
        var on = tag === '全部' || tags.indexOf(tag) > -1;
        row.hidden = !on;
        if (on) {
          visible += 1;
          var num = $('.post-row__num', row);
          if (num) num.textContent = pad2(visible);
        }
      });

      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.filter === tag));
      });

      if (countEl) {
        countEl.textContent = pad2(visible) + ' 篇' +
          (tag === '全部' ? ' · ' + yearLabel : ' · 标签「' + tag + '」');
      }

      if (remember) {
        try {
          var url = new URL(window.location.href);
          if (tag === '全部') url.searchParams.delete('tag');
          else url.searchParams.set('tag', tag);
          window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        } catch (e) { /* 本地文件：不记录筛选 */ }
      }

      observeReveals();
    }

    draw(initial, false);

    if (filtersEl) {
      filtersEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-filter]');
        if (!btn) return;
        draw(btn.dataset.filter, true);
      });
    }
  }

  /* ---------- 标签页即时筛选 ---------- */
  function initTagFilter() {
    var input = $('[data-tag-filter]');
    if (!input) return;
    var root = $('[data-tags]');
    if (!root) return;
    var items = $$('[data-tag-item]', root);
    var meta = $('[data-tag-meta]');
    var empty = $('[data-tag-empty]');

    function draw(query) {
      var q = query.trim().toLowerCase();
      var shown = 0;
      items.forEach(function (li) {
        var name = (li.getAttribute('data-name') || '').toLowerCase();
        var on = !q || name.indexOf(q) > -1;
        li.hidden = !on;
        if (on) shown += 1;
      });
      if (empty) empty.hidden = shown !== 0;
      if (meta) {
        meta.textContent = q ? '找到 ' + shown + ' 个标签' : items.length + ' 个标签';
      }
    }

    draw('');
    input.addEventListener('input', function () { draw(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && input.value) {
        e.preventDefault();
        input.value = '';
        draw('');
      }
    });
  }

  /* ---------- 文章页 ---------- */
  function initPost() {
    var articleEl = $('[data-article]');
    var bodyEl = $('[data-post-body]');
    if (!articleEl || !bodyEl) return;

    var h2s = $$('h2', bodyEl);

    /* 阅读进度：以正文为终点，而不是整个页面 */
    var bar = $('[data-progress]');
    if (bar) {
      var ticking = false;
      var onScroll = function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          var rect = articleEl.getBoundingClientRect();
          var top = rect.top + window.scrollY;
          var bottom = top + articleEl.offsetHeight;
          var span = bottom - window.innerHeight - top;
          var pct = span > 0
            ? ((window.scrollY - top) / span) * 100
            : (window.scrollY >= top ? 100 : 0);
          bar.style.width = Math.min(100, Math.max(0, pct)) + '%';
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      onScroll();
    }

    /* 移动端目录：点击后收起 */
    var tocDrawer = $('[data-toc-drawer]');
    var tocDrawerBody = $('[data-toc-drawer-body]');
    if (tocDrawer && tocDrawerBody) {
      tocDrawerBody.addEventListener('click', function (e) {
        if (e.target.closest('a')) tocDrawer.open = false;
      });
    }

    /* 目录高亮：侧栏与移动端抽屉同步 */
    var tocEl = $('[data-toc]');
    if ((tocEl || tocDrawerBody) && h2s.length && 'IntersectionObserver' in window) {
      var links = {};
      var tocLinks = (tocEl ? $$('a', tocEl) : []).concat(tocDrawerBody ? $$('a', tocDrawerBody) : []);
      tocLinks.forEach(function (a) {
        var raw = a.getAttribute('href').slice(1);
        var id = raw;
        try { id = decodeURIComponent(raw); } catch (e) { /* 保留原值 */ }
        (links[id] = links[id] || []).push(a);
      });
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          tocLinks.forEach(function (a) { a.removeAttribute('aria-current'); });
          (links[entry.target.id] || []).forEach(function (a) { a.setAttribute('aria-current', 'true'); });
        });
      }, { rootMargin: '-15% 0px -70% 0px' });
      h2s.forEach(function (h) { spy.observe(h); });
    }
  }

  /* ---------- 代码块：长代码折叠与复制 ---------- */
  function initCodeBlocks() {
    var blocks = $$('[data-code-block]');
    if (!blocks.length) return;

    blocks.forEach(function (block) {
      var body = $('.code-block__body', block);
      var toggle = $('[data-code-toggle]', block);
      var copy = $('[data-code-copy]', block);
      var status = $('[data-code-status]', block);
      if (!body) return;

      var isLong = body.scrollHeight > body.clientHeight + 8;
      if (isLong && toggle) {
        block.classList.add('is-long', 'is-collapsed');
        toggle.hidden = false;
        toggle.addEventListener('click', function () {
          var collapsed = block.classList.toggle('is-collapsed');
          toggle.setAttribute('aria-expanded', String(!collapsed));
          toggle.textContent = collapsed ? '展开全部' : '收起';
        });
      }

      if (!copy) return;

      var resetTimer = null;
      function announce(ok) {
        copy.textContent = ok ? '已复制' : '复制失败';
        copy.classList.toggle('is-done', ok);
        if (status) status.textContent = ok ? '代码已复制到剪贴板' : '复制失败，请手动选择代码';
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(function () {
          copy.textContent = '复制';
          copy.classList.remove('is-done');
        }, 1800);
      }

      function fallbackCopy(text) {
        var area = doc.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-1000px';
        area.style.opacity = '0';
        doc.body.appendChild(area);
        area.select();
        var ok = false;
        try { ok = doc.execCommand('copy'); } catch (e) { /* 忽略 */ }
        doc.body.removeChild(area);
        announce(ok);
      }

      copy.addEventListener('click', function () {
        var code = body.querySelector('pre code') || body.querySelector('pre');
        var text = code ? (code.innerText || code.textContent || '') : '';
        if (!text) return;

        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(function () {
            announce(true);
          }, function () {
            fallbackCopy(text);
          });
        } else {
          fallbackCopy(text);
        }
      });
    });
  }

  /* ---------- 回到顶部 ---------- */
  function initBackToTop() {
    var button = doc.createElement('button');
    button.type = 'button';
    button.className = 'to-top';
    button.setAttribute('aria-label', '回到页面顶部');
    button.innerHTML = '<span aria-hidden="true">↑</span>';
    doc.body.appendChild(button);

    var visible = false;
    var update = function () {
      var next = window.scrollY > 640;
      if (next === visible) return;
      visible = next;
      button.classList.toggle('is-on', visible);
    };

    window.addEventListener('scroll', update, { passive: true });
    update();

    button.addEventListener('click', function () {
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      if (doc.activeElement === button) button.blur();
    });
  }

  /* ---------- 启动 ---------- */
  var mainEl = doc.getElementById('main');
  if (mainEl && !mainEl.hasAttribute('tabindex')) mainEl.setAttribute('tabindex', '-1');
  initHome();
  initTagFilter();
  initPost();
  initCodeBlocks();
  initBackToTop();
  observeReveals();
  doc.documentElement.classList.add('js-ready');
})();
