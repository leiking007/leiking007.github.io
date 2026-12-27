/* AddToAny share buttons (lazy-loaded when scrolled into view). */
(() => {
  'use strict';

  const { NexT } = window;
  const SELECTOR = '.a2a_kit';

  NexT.plugins.share.addtoany = () => {
    const share = NexT.CONFIG.share;
    const addtoany = share?.addtoany;
    if (!share?.enable || !addtoany || !NexT.utils.checkDOMExist(SELECTOR)) return;

    NexT.utils.lazyLoadComponent(SELECTOR)
      .then(() => {
        const inlineConfig = `window.a2a_config = window.a2a_config || {};
window.a2a_config.onclick = 1;
window.a2a_config.locale = ${JSON.stringify(addtoany.locale || '')};
window.a2a_config.num_services = ${Number(addtoany.num) || 0};`;
        NexT.utils.getScript(null, { textContent: inlineConfig });
        return NexT.utils.getScript(addtoany.js);
      })
      .then(() => NexT.utils.hideLoadingComponent(SELECTOR))
      .catch((error) => console.error('NexT: AddToAny failed to load.', error));
  };
})();
