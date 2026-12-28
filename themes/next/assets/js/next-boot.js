/* Application boot sequence. */
(() => {
  'use strict';

  const { NexT } = window;
  const { CONFIG, utils } = NexT;

  const query = (selector) => document.querySelector(selector);
  const queryAll = (selector) => [...document.querySelectorAll(selector)];

  NexT.boot.registerEvents = () => {
    utils.registerScrollPercent();
    utils.registerToolButtons();
    Object.values(NexT.plugins).forEach((init) => {
      if (typeof init === 'function') init();
    });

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

    const page = CONFIG.page;
    if (!page?.isPage) return;

    if (page.toc) utils.registerSidebarTOC();
    utils.registerImageViewer();
  };

  NexT.boot.init = () => {
    NexT.boot.registerEvents();
    NexT.boot.refresh();
  };

  const start = () => NexT.boot.init();
  if (document.readyState === 'complete') {
    start();
  } else {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  }
})();
