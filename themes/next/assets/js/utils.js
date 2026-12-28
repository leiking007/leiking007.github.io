/* Shared DOM, date and UI utilities. */
(() => {
  'use strict';

  const { NexT } = window;
  const { CONFIG } = NexT;

  const MINUTE_MS = 60 * 1000;
  const HOUR_MS = MINUTE_MS * 60;
  const DAY_MS = HOUR_MS * 24;
  const MONTH_MS = DAY_MS * 30;
  const YEAR_MS = MONTH_MS * 12;

  const query = (selector, root = document) => root.querySelector(selector);
  const queryAll = (selector, root = document) => [...root.querySelectorAll(selector)];
  const setText = (element, text) => {
    if (element) element.textContent = text;
  };
  const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scrollToPosition = (top, { complete } = {}) => {
    window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    if (complete) complete();
  };

  const numberFormat = (value) => {
    const raw = String(value).replaceAll(',', '');
    const amount = Number(raw);
    if (!Number.isFinite(amount)) return String(value);
    if (amount > 10000) return `${(amount / 10000).toFixed(2)} w`;
    if (amount > 1000) return `${(amount / 1000).toFixed(2)} k`;
    return raw;
  };

  const diffDate = (date, mode = 0) => {
    const dateNow = new Date();
    const dateValue = new Date(date);
    if (Number.isNaN(dateValue.getTime())) return '';

    const dateDiff = dateNow.getTime() - dateValue.getTime();
    const { i18n } = CONFIG;

    if (mode === 1) {
      const monthCount = dateDiff / MONTH_MS;
      const dayCount = dateDiff / DAY_MS;
      const hourCount = dateDiff / HOUR_MS;
      const minuteCount = dateDiff / MINUTE_MS;

      if (monthCount > 12) return dateValue.toLocaleDateString().replace(/\//g, '-');
      if (monthCount >= 1) return `${Math.trunc(monthCount)}${i18n.ds_month}`;
      if (dayCount >= 1) return `${Math.trunc(dayCount)}${i18n.ds_day}`;
      if (hourCount >= 1) return `${Math.trunc(hourCount)}${i18n.ds_hour}`;
      if (minuteCount >= 1) return `${Math.trunc(minuteCount)}${i18n.ds_min}`;
      return i18n.ds_just;
    }

    if (mode === 2) {
      const yearCount = Math.trunc(dateDiff / YEAR_MS);
      if (yearCount >= 1) {
        const dayCount = Math.trunc((dateDiff - yearCount * YEAR_MS) / DAY_MS);
        return `${yearCount}${i18n.ds_years}${dayCount}${i18n.ds_days}`;
      }
      return `${Math.trunc(dateDiff / DAY_MS)}${i18n.ds_days}`;
    }

    return Math.trunc(dateDiff / DAY_MS);
  };

  const utils = {
    /** Article anchor targets used for scroll-spy in the sidebar TOC. */
    sections: null,

    registerImageViewer() {
      const postBody = query('.post-body');
      if (postBody && typeof window.Viewer === 'function') {
        new window.Viewer(postBody, { navbar: 2, toolbar: 2 });
      }
    },

    registerToolButtons() {
      const toolbar = query('.tool-buttons');
      if (!toolbar) return;

      toolbar.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button || !toolbar.contains(button)) return;

        if (button.id === 'toggle-theme') {
          const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
          const next = current === 'dark' ? 'light' : 'dark';
          if (window.theme) window.theme.toggle(next);
          else document.documentElement.dataset.theme = next;
          return;
        }

        if (button.dataset.scrollTarget !== undefined) {
          const targetId = button.dataset.scrollTarget;
          const target = targetId ? document.getElementById(targetId) : null;
          const top = target ? target.getBoundingClientRect().top + window.scrollY : 0;
          scrollToPosition(top);
        }
      });
    },

    fmtSiteInfo() {
      const { i18n } = CONFIG;

      const runTimes = query('#runTimes');
      if (runTimes?.dataset.publishDate) {
        runTimes.innerText = diffDate(runTimes.dataset.publishDate, 2);
      }

      const wordsCount = query('#wordsCount');
      if (wordsCount?.dataset.count) {
        wordsCount.innerText = numberFormat(wordsCount.dataset.count);
      }

      const readTimes = query('#readTimes');
      if (readTimes?.dataset.times) {
        const totalMinutes = Number(readTimes.dataset.times);
        const days = Math.floor(totalMinutes / (24 * 60));
        const hours = Math.floor(totalMinutes / 60);
        let label;

        if (days >= 1) {
          label = `${days}${i18n.ds_days}${Math.floor((totalMinutes - days * 24 * 60) / 60)}${i18n.ds_hours}`;
        } else if (hours >= 1) {
          label = `${hours}${i18n.ds_hours}${totalMinutes - hours * 60}${i18n.ds_mins}`;
        } else {
          label = `${totalMinutes}${i18n.ds_mins}`;
        }
        readTimes.innerText = label;
      }

      const lastPushDate = query('#last-push-date');
      if (lastPushDate?.dataset.lastPushDate) {
        lastPushDate.innerText = diffDate(lastPushDate.dataset.lastPushDate, 1);
      }
    },

    wrapTableWithBox() {
      queryAll('.post-body table:not(.lntable)').forEach((table) => {
        if (table.parentElement.classList.contains('table-container')) return;
        const container = document.createElement('div');
        container.className = 'table-container';
        table.replaceWith(container);
        container.append(table);
      });
    },

    registerScrollPercent() {
      const backToTop = query('.back-to-top');
      const progressBar = query('.reading-progress-bar');
      if (!backToTop && !progressBar && !query('.post-toc')) return;

      let scheduledFrame = 0;

      const update = () => {
        scheduledFrame = 0;
        const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrollTop = window.scrollY;
        const percent = scrollableHeight > 0
          ? Math.min(100, Math.max(0, (100 * scrollTop) / scrollableHeight))
          : 0;

        if (backToTop) {
          const roundedPercent = Math.round(percent);
          backToTop.classList.toggle('back-to-top-on', roundedPercent >= 5);
          setText(query('span', backToTop), `${roundedPercent}%`);
        }

        if (progressBar) {
          progressBar.style.setProperty('--progress', `${percent.toFixed(2)}%`);
          progressBar.setAttribute('aria-valuenow', String(Math.round(percent)));
        }

        if (!Array.isArray(utils.sections) || utils.sections.length === 0) return;

        let activeIndex = utils.sections.findIndex((section) => section && section.getBoundingClientRect().top > 10);
        if (activeIndex === -1) {
          activeIndex = utils.sections.length - 1;
        } else if (activeIndex > 0) {
          activeIndex -= 1;
        }
        utils.activateNavByIndex(activeIndex);
      };

      window.addEventListener('scroll', () => {
        if (scheduledFrame) return;
        scheduledFrame = window.requestAnimationFrame(update);
      }, { passive: true });

      update();
    },

    registerSidebarTOC() {
      const toc = document.getElementById('TableOfContents');
      if (!toc) return;

      if (!toc.hasChildNodes()) {
        const sidebarInner = query('.sidebar-inner');
        if (sidebarInner) {
          sidebarInner.classList.remove('sidebar-nav-active', 'sidebar-toc-active');
          sidebarInner.classList.add('sidebar-overview-active');
        }
        const tabs = queryAll('.sidebar-nav [role="tab"]');
        tabs[0]?.setAttribute('aria-selected', 'false');
        tabs[1]?.setAttribute('aria-selected', 'true');
      }

      utils.sections = queryAll('.post-toc li a').map((link) => {
        const targetId = decodeURIComponent(link.getAttribute('href') || '').replace(/^#/, '');
        const target = targetId ? document.getElementById(targetId) : null;
        if (!target) return null;

        link.addEventListener('click', (event) => {
          event.preventDefault();
          const offset = target.getBoundingClientRect().top + window.scrollY;
          scrollToPosition(offset, {
            complete: () => history.pushState(null, document.title, link.href)
          });
        });
        return target;
      });
    },

    activateNavByIndex(index) {
      const links = queryAll('.post-toc li a');
      const target = links[index];
      if (!target || target.classList.contains('active-current')) return;

      queryAll('.post-toc .active').forEach((element) => {
        element.classList.remove('active', 'active-current');
      });
      target.classList.add('active', 'active-current');

      let parent = target.parentNode;
      while (parent && !parent.matches('.post-toc')) {
        if (parent.matches('li')) parent.classList.add('active');
        parent = parent.parentNode;
      }

      const tocContainer = query('.sidebar-panel-container');
      const sidebarInner = query('.sidebar-inner');
      if (!tocContainer || !sidebarInner?.classList.contains('sidebar-toc-active')) return;

      const targetTop = tocContainer.scrollTop
        - tocContainer.offsetHeight / 2
        + target.getBoundingClientRect().top
        - tocContainer.getBoundingClientRect().top;
      tocContainer.scrollTop = targetTop;
    },

    activateSidebarPanel(index) {
      const sidebarInner = query('.sidebar-inner');
      const panel = query('.sidebar-panel-container');
      if (!sidebarInner || !panel) return;

      const activeClasses = ['sidebar-toc-active', 'sidebar-overview-active'];
      const targetIndex = index === 0 ? 0 : 1;
      queryAll('.sidebar-nav [role="tab"]').forEach((tab, tabIndex) => {
        tab.setAttribute('aria-selected', String(tabIndex === targetIndex));
      });

      if (sidebarInner.classList.contains(activeClasses[targetIndex])) return;

      sidebarInner.classList.replace(activeClasses[1 - targetIndex], activeClasses[targetIndex]);
      panel.style.opacity = '1';
    }
  };

  NexT.utils = utils;
})();
