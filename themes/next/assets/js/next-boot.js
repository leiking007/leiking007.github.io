/* Application boot sequence: bind events, restore dynamic content, start motion. */
(() => {
  'use strict';

  const { NexT } = window;
  const { CONFIG, utils } = NexT;

  const emitPageLoaded = () => {
    document.dispatchEvent(new Event('page:loaded', { bubbles: true }));
  };

  if (document.readyState === 'loading') {
    document.addEventListener('readystatechange', emitPageLoaded, { once: true });
  } else {
    emitPageLoaded();
  }
  document.addEventListener('pjax:success', emitPageLoaded);

  const query = (selector) => document.querySelector(selector);
  const queryAll = (selector) => [...document.querySelectorAll(selector)];

  NexT.boot.registerEvents = () => {
    utils.registerMenuClick();
    utils.registerImageLoadEvent();
    utils.registerScrollPercent();
    utils.registerToolButtons();
    NexT.plugins.register();

    // Mobile top navigation drawer.
    const navToggle = query('.site-nav-toggle .toggle');
    const siteNav = query('.site-nav');
    if (navToggle && siteNav) {
      navToggle.addEventListener('click', () => {
        const expanded = !document.body.classList.contains('site-nav-on');
        navToggle.classList.toggle('toggle-close', expanded);
        navToggle.setAttribute('aria-expanded', String(expanded));
        siteNav.style.setProperty('--scroll-height', `${siteNav.scrollHeight}px`);
        document.body.classList.toggle('site-nav-on', expanded);
      });
    }

    // Sidebar tabs: 0 = table of contents, 1 = site overview.
    queryAll('.sidebar-nav [role="tab"]').forEach((tab, index) => {
      tab.addEventListener('click', () => utils.activateSidebarPanel(index));
    });
  };

  NexT.boot.refresh = () => {
    utils.fmtSiteInfo();
    utils.wrapTableWithBox();

    if (CONFIG.isMultiLang) utils.registerLangSelect();

    const page = CONFIG.page;
    if (!page?.isPage) return;

    if (page.toc) utils.registerSidebarTOC();
    if (page.expired) utils.calPostExpiredDate();
    if (page.music) utils.registerAPlayer();

    utils.registerImageViewer();
    utils.registerPostReward();
  };

  NexT.boot.motion = () => {
    if (!CONFIG.motion?.enable || !NexT.motion) return;

    NexT.motion.integrator
      .add(NexT.motion.middleWares.header)
      .add(NexT.motion.middleWares.postList)
      .add(NexT.motion.middleWares.sidebar)
      .add(NexT.motion.middleWares.footer)
      .bootstrap();
  };

  NexT.boot.init = () => {
    NexT.boot.registerEvents();
    NexT.boot.motion();
    NexT.boot.refresh();
  };

  const start = () => NexT.boot.init();
  // Deferred scripts execute while readyState is "interactive" — before later
  // deferred plugin scripts and before DOMContentLoaded. Wait for the event
  // unless the document is already fully loaded (e.g. dynamic re-injection).
  if (document.readyState === 'complete') {
    start();
  } else {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  }
})();
