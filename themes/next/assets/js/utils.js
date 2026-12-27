/* Shared DOM, date, media and loading utilities. */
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

  const scrollToPosition = (top, { duration = 500, easing = 'linear', complete } = {}) => {
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (typeof window.anime === 'function' && !prefersReducedMotion()) {
      window.anime({
        targets: document.scrollingElement,
        duration,
        easing,
        scrollTop: top,
        complete
      });
      return;
    }

    window.scrollTo({ top, behavior });
    if (complete) complete();
  };

  const getScript = (src, options = {}) => {
    if (typeof options === 'function') return getScript(src).then(options);

    const {
      condition = false,
      module = false,
      textContent,
      attributes: {
        id = '',
        async = false,
        defer = false,
        crossOrigin = '',
        dataset = {},
        ...otherAttributes
      } = {},
      parentNode = null
    } = options;

    if (condition) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      if (id) script.id = id;
      if (crossOrigin) script.crossOrigin = crossOrigin;
      if (module) script.type = 'module';
      if (textContent !== undefined) script.textContent = textContent;
      script.async = Boolean(async);
      script.defer = Boolean(defer);
      Object.assign(script.dataset, dataset);
      Object.entries(otherAttributes).forEach(([name, value]) => {
        script.setAttribute(name, String(value));
      });

      script.addEventListener('load', () => resolve(), { once: true });
      script.addEventListener('error', () => reject(new Error(`Failed to load script: ${typeof src === 'string' ? src : src?.url}`)), { once: true });

      if (src && typeof src === 'object') {
        const { url, integrity } = src;
        script.src = url;
        if (integrity) {
          script.integrity = integrity;
          script.crossOrigin = 'anonymous';
        }
      } else if (typeof src === 'string') {
        script.src = src;
      }

      (parentNode || document.head).append(script);
    });
  };

  const getStyle = (href, parent = document.head) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    parent.append(link);
  };

  const lazyLoadComponent = (selector, callback) => {
    const ready = new Promise((resolve) => {
      const element = query(selector);
      if (!element || !('IntersectionObserver' in window)) {
        resolve();
        return;
      }

      const observer = new IntersectionObserver((entries, instance) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        resolve();
        instance.disconnect();
      });
      observer.observe(element);
    });

    return typeof callback === 'function' ? ready.then(callback) : ready;
  };

  const getCDNResource = (resource) => {
    const router = CONFIG.vendor?.router || {};
    let { name, version, file, alias, alias_name: aliasName } = resource;

    if (router.type === 'modern') {
      if (aliasName) name = aliasName;
      let aliasFile = file.replace(/^(dist|lib|source|\/js|)\/(browser\/|)/, '');
      if (!aliasFile.includes('min')) aliasFile = aliasFile.replace(/\.(js|css)$/, '.min.$1');
      return `${router.url}/${name}/${version}/${aliasFile}`;
    }

    if (alias) name = alias;
    return `${router.url}/${name}@${version}/${file}`;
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

    registerAPlayer() {
      const music = CONFIG.page?.music;
      if (!music) return;
      if (music.css) getStyle(getCDNResource(music.css));
      (music.js || []).forEach((script) => getScript(getCDNResource(script)));
    },

    calPostExpiredDate() {
      const meta = query('.post-meta-container');
      const timeElement = meta && (query('.post-meta-updated', meta) || query('.post-meta-created', meta));
      const content = query('#post-expired-content');
      const tip = query('#post-expired-tip');
      const expiredTips = CONFIG.page?.expiredTips;
      if (!timeElement || !content || !tip || !expiredTips) return;

      const postTime = timeElement.getAttribute('datetime');
      if (!postTime) return;

      const elapsed = diffDate(postTime, 2);
      const { i18n } = CONFIG;
      let [prefix, suffix] = [];

      if (elapsed.includes(i18n.ds_years)) {
        [prefix, suffix] = expiredTips.warn.split('#');
      } else {
        const days = Number.parseInt(elapsed.replace(i18n.ds_days, '').trim(), 10);
        if (!Number.isFinite(days) || days < 180) return;
        [prefix, suffix] = expiredTips.info.split('#');
      }

      content.innerHTML = `${prefix}<span class="post-expired-times">${elapsed}</span>${suffix || ''}`;
      tip.classList.add('show');
    },

    registerMenuClick() {
      queryAll('.main-menu > li > a.menus-parent').forEach((link) => {
        const submenu = link.nextElementSibling;
        if (!submenu) return;
        const icon = query('.menu-item-shrink-icon i', link);

        const setExpanded = (expanded) => {
          submenu.classList.toggle('expand', expanded);
          link.setAttribute('aria-expanded', String(expanded));
          if (icon) icon.className = `fa fa-angle-${expanded ? 'down' : 'right'}`;
        };

        link.addEventListener('click', (event) => {
          event.preventDefault();
          setExpanded(!submenu.classList.contains('expand'));
        });

        setExpanded(Boolean(query('.menu-item-active', submenu)));
      });
    },

    registerImageLoadEvent() {
      const images = queryAll('.sidebar img[data-src], .post-block img[data-src], .vendors-list img[data-src]');
      if (!images.length) return;

      const loadImage = (image) => {
        const source = image.dataset.src;
        if (!source) return;
        image.src = source;
        image.removeAttribute('data-src');
      };

      if (!('IntersectionObserver' in window)) {
        images.forEach(loadImage);
        return;
      }

      const observer = new IntersectionObserver((entries, instance) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          loadImage(entry.target);
          instance.unobserve(entry.target);
        });
      });
      images.forEach((image) => observer.observe(image));
    },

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
          if (window.theme) {
            window.theme.toggle(next);
          } else {
            document.documentElement.dataset.theme = next;
          }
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

    fmtLaWidget() {
      window.setTimeout(() => {
        const widgetValues = queryAll('#la-siteinfo-widget span');
        if (!widgetValues.length) return;

        const valueIndexes = [0, 2, 4, 6];
        const targetIds = ['today_site_pv', 'yesterday_site_pv', 'month_site_pv', 'total_site_pv'];
        valueIndexes.forEach((valueIndex, index) => {
          const target = document.getElementById(targetIds[index]);
          const source = widgetValues[valueIndex];
          if (target && source) target.innerText = numberFormat(source.innerText);
        });
      }, 800);
    },

    fmtBusuanzi() {
      window.setTimeout(() => {
        ['busuanzi_value_site_uv', 'busuanzi_value_site_pv'].forEach((id) => {
          const element = document.getElementById(id);
          if (element) element.innerText = numberFormat(element.innerText);
        });
      }, 800);
    },

    numberFormat,
    diffDate,

    checkDOMExist(selector) {
      return query(selector) !== null;
    },

    getCDNResource,
    getStyle,
    getScript,
    lazyLoadComponent,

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

    registerLangSelect() {
      const select = document.getElementById('lang-select');
      if (!select) return;

      const selected = query('#lang-selected', select);
      const options = query('#lang-options', select);
      if (!selected || !options) return;

      const flagIcon = query('.flag-icon', selected);
      const languageName = query('.selected-language', selected);
      const chevron = query('i', selected);
      let closeTimer = 0;

      const openOptions = () => {
        window.clearTimeout(closeTimer);
        options.style.display = 'block';
        window.requestAnimationFrame(() => {
          options.style.opacity = '1';
          options.style.transform = 'translateY(0)';
        });
        selected.setAttribute('aria-expanded', 'true');
        if (chevron) chevron.className = 'fa fa-chevron-up';
      };

      const closeOptions = () => {
        options.style.opacity = '0';
        options.style.transform = 'translateY(-10px)';
        selected.setAttribute('aria-expanded', 'false');
        if (chevron) chevron.className = 'fa fa-chevron-down';
        closeTimer = window.setTimeout(() => {
          options.style.display = 'none';
        }, 300);
      };

      select.addEventListener('mouseenter', openOptions);
      select.addEventListener('mouseleave', closeOptions);
      selected.addEventListener('click', () => {
        if (options.style.display === 'block') closeOptions();
        else openOptions();
      });
      selected.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (options.style.display === 'block') closeOptions();
          else openOptions();
        } else if (event.key === 'Escape') {
          closeOptions();
        }
      });

      queryAll('.lang-option', options).forEach((option) => {
        option.addEventListener('click', () => {
          const languageCode = option.dataset.langCode;
          const languageLabel = query('.lang-name', option)?.textContent || '';
          if (flagIcon && languageCode) flagIcon.className = `flag-icon flag-icon-${languageCode}`;
          if (languageName) languageName.textContent = languageLabel;
          selected.setAttribute('aria-expanded', 'false');
          if (chevron) chevron.className = 'fa fa-chevron-down';
          options.style.opacity = '0';
          options.style.transform = 'translateY(-10px)';
          const targetUrl = option.dataset.langUrl;
          window.setTimeout(() => {
            options.style.display = 'none';
            if (targetUrl) window.location.href = targetUrl;
          }, 300);
        });
      });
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

    registerPostReward() {
      const button = query('.reward-container button');
      const reward = query('.post-reward');
      if (!button || !reward) return;
      button.addEventListener('click', () => {
        const expanded = reward.classList.toggle('active');
        button.setAttribute('aria-expanded', String(expanded));
      });
    },

    hideLoadingComponent(selector) {
      const element = query(selector);
      if (!element) return;
      const loading = element.previousElementSibling;
      if (loading) loading.style.display = 'none';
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
      scrollToPositionForElement(tocContainer, targetTop, 200);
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

      const finish = () => {
        sidebarInner.classList.replace(activeClasses[1 - targetIndex], activeClasses[targetIndex]);
        if (typeof window.anime === 'function' && !prefersReducedMotion()) {
          window.anime({
            duration: 200,
            targets: panel,
            easing: 'linear',
            opacity: [0, 1],
            translateY: [-20, 0]
          });
        } else {
          panel.style.opacity = '1';
        }
      };

      if (typeof window.anime === 'function' && !prefersReducedMotion()) {
        window.anime({
          duration: 200,
          targets: panel,
          easing: 'linear',
          opacity: 0,
          translateY: [0, -20],
          complete: finish
        });
      } else {
        finish();
      }
    }
  };

  /** Internal helper: scroll an inner panel with Anime.js when available. */
  const scrollToPositionForElement = (element, top, duration) => {
    if (typeof window.anime === 'function' && !prefersReducedMotion()) {
      window.anime({ targets: element, duration, easing: 'linear', scrollTop: top });
    } else {
      element.scrollTop = top;
    }
  };

  NexT.utils = utils;
})();
