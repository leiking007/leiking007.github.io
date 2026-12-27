/* ShareThis inline share buttons (lazy-loaded when scrolled into view). */
(() => {
  'use strict';

  const { NexT } = window;
  const SELECTOR = '.sharethis-inline-share-buttons';

  NexT.plugins.share.sharethis = () => {
    const share = NexT.CONFIG.share;
    const sharethis = share?.sharethis;
    if (!share?.enable || !sharethis || !NexT.utils.checkDOMExist(SELECTOR)) return;

    const scriptUrl = sharethis.js.replace('id', encodeURIComponent(sharethis.id));
    NexT.utils.lazyLoadComponent(SELECTOR).then(() => {
      NexT.utils.getScript(scriptUrl, { attributes: { async: true } });
      NexT.utils.hideLoadingComponent(SELECTOR);
    });
  };
})();
