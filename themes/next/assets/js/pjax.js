/* PJAX page transitions (only bundled when both Pjax and the feature flag exist). */
(() => {
  'use strict';

  const { NexT } = window;
  if (typeof window.Pjax !== 'function') return;

  const pjax = new window.Pjax({
    selectors: [
      'head title',
      'script[type="application/json"]',
      '.main-inner',
      '.post-toc-wrap',
      '.languages',
      '.pjax'
    ],
    analytics: false,
    cacheBust: false,
    scrollTo: true
  });
  window.pjax = pjax;

  document.addEventListener('pjax:success', () => {
    pjax.executeScripts(document.querySelectorAll('script[data-pjax]'));
    NexT.boot.refresh();

    if (NexT.CONFIG.motion?.enable && NexT.motion) {
      NexT.motion.integrator
        .init()
        .add(NexT.motion.middleWares.subMenu)
        .add(NexT.motion.middleWares.postList)
        .bootstrap();
    }

    if (NexT.CONFIG.sidebar?.display !== 'remove') {
      const sidebarInner = document.querySelector('.sidebar-inner');
      if (!sidebarInner) return;
      const hasToc = Boolean(document.querySelector('.post-toc'));
      sidebarInner.classList.toggle('sidebar-nav-active', hasToc);
      NexT.utils.activateSidebarPanel(hasToc ? 0 : 1);
    }
  });
})();
