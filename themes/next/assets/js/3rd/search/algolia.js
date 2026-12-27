/* Algolia InstantSearch integration. */
(() => {
  'use strict';

  const { NexT } = window;
  const { CONFIG } = NexT;

  const markKeywords = (content) => content.replaceAll('<mark>', '<mark class="search-keyword">');

  const bindPopup = (searchInput) => {
    const popupTriggers = [...document.querySelectorAll('.popup-trigger')];
    const overlay = document.querySelector('.search-pop-overlay');

    const setOpen = (open) => {
      document.body.classList.toggle('search-active', open);
      if (overlay) overlay.inert = !open;
      popupTriggers.forEach((trigger) => trigger.setAttribute('aria-expanded', String(open)));
      if (open) window.setTimeout(() => searchInput?.focus(), 500);
    };

    popupTriggers.forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        setOpen(true);
      });
    });
    overlay?.addEventListener('click', (event) => {
      if (event.target === overlay) setOpen(false);
    });
    document.querySelector('.popup-btn-close')?.addEventListener('click', () => setOpen(false));
    document.addEventListener('pjax:success', () => setOpen(false));
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setOpen(false);
    });

    setOpen(false);
  };

  NexT.plugins.search.algolia = () => {
    const algolia = CONFIG.algolia;
    if (!algolia) return;

    const loadAlgolia = NexT.utils.getScript(NexT.utils.getCDNResource(algolia.js));
    const loadInstantSearch = NexT.utils.getScript(NexT.utils.getCDNResource(algolia.instantjs));

    Promise.all([loadAlgolia, loadInstantSearch])
      .then(() => {
        const { instantsearch, algoliasearch } = window;
        if (typeof instantsearch !== 'function' || typeof algoliasearch !== 'function') return;

        const { indexname, appid, apikey, hits } = algolia.cfg;
        const search = instantsearch({
          indexName: indexname,
          searchClient: algoliasearch(appid, apikey),
          searchFunction: (helper) => {
            if (document.querySelector('.search-input')?.value) helper.search();
          }
        });

        if (window.pjax && typeof window.pjax.refresh === 'function') {
          search.on('render', () => window.pjax.refresh(document.querySelector('.algolia-hits')));
        }

        search.addWidgets([
          instantsearch.widgets.configure({
            hitsPerPage: hits.perpage || 10
          }),

          instantsearch.widgets.searchBox({
            container: '.search-input-container',
            placeholder: CONFIG.i18n.placeholder,
            showReset: false,
            showSubmit: false,
            showLoadingIndicator: true,
            cssClasses: { input: 'search-input' }
          }),

          instantsearch.widgets.stats({
            container: '.algolia-stats',
            templates: {
              text: (data) => CONFIG.i18n.hits_time
                .replace('${hits}', data.nbHits)
                .replace('${time}', data.processingTimeMS)
            },
            cssClasses: { text: 'search-stats' }
          }),

          instantsearch.widgets.hits({
            container: '.algolia-hits',
            escapeHTML: true,
            templates: {
              item: (data) => {
                const { title, content } = data._highlightResult;
                let result = `<a href="${data.permalink}" class="search-result-title">${markKeywords(title.value)}</a>`;
                if (content?.value) {
                  const excerpt = document.createElement('div');
                  excerpt.innerHTML = markKeywords(content.value);
                  result += `<a href="${data.permalink}"><p class="search-result">${excerpt.innerHTML.substring(0, 200)}...</p></a>`;
                }
                return result;
              },
              empty: (data) => `<div class="algolia-hits-empty">${CONFIG.i18n.empty.replace('${query}', data.query)}</div>`
            },
            cssClasses: { list: 'search-result-list' }
          }),

          instantsearch.widgets.pagination({
            container: '.algolia-pagination',
            scrollTo: false,
            showFirst: true,
            showLast: true,
            templates: {
              first: '<i class="fa fa-angle-double-left"></i>',
              last: '<i class="fa fa-angle-double-right"></i>',
              previous: '<i class="fa fa-angle-left"></i>',
              next: '<i class="fa fa-angle-right"></i>'
            },
            cssClasses: {
              list: ['pagination', 'algolia-pagination'],
              item: 'pagination-item',
              link: 'page-number',
              selectedItem: 'current',
              disabledItem: 'disabled-item'
            }
          })
        ]);

        search.start();
        bindPopup(document.querySelector('.search-input'));
      })
      .catch((error) => console.error('NexT: Algolia search failed to load.', error));
  };
})();
