import * as params from '@params';

/* ==================== 通用工具 ==================== */

// 所有滚动相关逻辑共用一次 rAF 调度，避免多个 scroll 监听
const scrollCallbacks = [];
const onScroll = (fn) => {
    scrollCallbacks.push(fn);
    fn();
};

let scrollScheduled = false;
window.addEventListener('scroll', () => {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(() => {
        scrollCallbacks.forEach((fn) => fn());
        scrollScheduled = false;
    });
}, { passive: true });

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const header = document.querySelector('.header');

/* ==================== 导航 ==================== */

// 吸顶导航：滚动后加阴影
if (header) {
    onScroll(() => header.classList.toggle('is-scrolled', window.scrollY > 4));
}

// 顶部菜单：记忆横向滚动位置
const menu = document.getElementById('menu');
if (menu) {
    const saved = localStorage.getItem('menu-scroll-position');
    if (saved) {
        menu.scrollLeft = parseInt(saved, 10);
    }

    let menuScrollTimeout;
    menu.addEventListener('scroll', () => {
        clearTimeout(menuScrollTimeout);
        menuScrollTimeout = setTimeout(() => {
            localStorage.setItem('menu-scroll-position', menu.scrollLeft);
        }, 150);
    }, { passive: true });
}

// 回到顶部按钮：滚动一屏后显示
const topLink = document.getElementById('top-link');
if (topLink) {
    onScroll(() => {
        const threshold = window.innerHeight;
        const shown = document.body.scrollTop > threshold || document.documentElement.scrollTop > threshold;
        topLink.classList.toggle('hidden', !shown);
    });
}

// 深色 / 浅色主题切换
const themeToggle = document.getElementById('theme-toggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const html = document.documentElement;
        const dark = html.dataset.theme === 'dark';
        html.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('pref-theme', dark ? 'light' : 'dark');
    });
}

// 站内锚点平滑滚动
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (event) {
        event.preventDefault();
        const id = this.getAttribute('href').slice(1);
        const target = document.querySelector(`[id='${decodeURIComponent(id)}']`);
        if (!target) return;

        if (reduceMotion) {
            target.scrollIntoView();
        } else {
            target.scrollIntoView({ behavior: 'smooth' });
        }

        // 与原生锚点一致：把焦点移到目标，方便键盘继续导航
        if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) {
            target.setAttribute('tabindex', '-1');
        }
        target.focus({ preventScroll: true });
        if (id === 'top') {
            history.replaceState(null, null, ' ');
        } else {
            history.pushState(null, null, `#${id}`);
        }
    });
});

/* ==================== 文章页 ==================== */

// 阅读进度条：仅 mainSections 下的文章显示
const postLayout = document.querySelector('.post-layout');
const readingSections = params.mainSections || [];
if (postLayout && readingSections.includes(postLayout.dataset.section)) {
    const progress = document.createElement('div');
    progress.className = 'reading-progress';
    progress.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progress);

    onScroll(() => {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
        progress.style.transform = `scaleX(${ratio})`;
    });
}

// 右侧目录：滚动高亮当前小节
const tocLinks = Array.from(document.querySelectorAll('.post-toc-side #TableOfContents a[href^="#"]'));
if (tocLinks.length) {
    const pairs = tocLinks
        .map((link) => {
            const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
            return heading ? { link, heading } : null;
        })
        .filter(Boolean);

    let currentLink = null;
    const setActive = (link) => {
        if (link === currentLink) return;
        currentLink = link;
        tocLinks.forEach((item) => item.classList.remove('is-active'));
        if (link) {
            link.classList.add('is-active');
            link.setAttribute('aria-current', 'location');
        }
    };

    onScroll(() => {
        const offset = (header?.offsetHeight || 60) + 24;
        let active = pairs[0]?.link || null;
        for (const pair of pairs) {
            if (pair.heading.getBoundingClientRect().top - offset > 0) break;
            active = pair.link;
        }
        setActive(active);
    });
}

// 文章图片点击放大
const postImages = Array.from(document.querySelectorAll('.post-content img'))
    .filter((img) => !img.closest('a') && !img.classList.contains('in-text'));

if (postImages.length) {
    const lightbox = document.createElement('div');
    lightbox.className = 'image-lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', '图片预览');
    lightbox.innerHTML = '<button type="button" class="image-lightbox-close" aria-label="关闭预览">&times;</button><img alt="">';
    document.body.appendChild(lightbox);

    const lightboxImg = lightbox.querySelector('img');
    const closeButton = lightbox.querySelector('.image-lightbox-close');
    let lastFocused = null;

    const closeLightbox = () => {
        lightbox.classList.remove('is-open');
        document.documentElement.classList.remove('lightbox-open');
        lightboxImg.removeAttribute('src');
        lastFocused?.focus({ preventScroll: true });
    };

    postImages.forEach((img) => {
        img.classList.add('zoomable');
        img.addEventListener('click', () => {
            if (img.naturalWidth < 120 || img.naturalHeight < 120) return;
            lastFocused = document.activeElement;
            lightboxImg.src = img.currentSrc || img.src;
            lightboxImg.alt = img.alt || '';
            lightbox.classList.add('is-open');
            document.documentElement.classList.add('lightbox-open');
            closeButton.focus();
        });
    });

    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox || event.target === lightboxImg) closeLightbox();
    });
    closeButton.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox();
    });
    if (reduceMotion) lightbox.classList.add('no-motion');
}

// 宽表格横向滚动
document.querySelectorAll('.post-content table').forEach((table) => {
    if (table.closest('.highlight')) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'table-wrapper';
    table.parentNode.insertBefore(wrapper, table);
    wrapper.appendChild(table);
});

// 长代码块默认折叠
document.querySelectorAll('.post-content .highlight').forEach((block) => {
    const chroma = block.querySelector(':scope > .chroma');
    if (!chroma || chroma.scrollHeight <= 400) return;

    block.classList.add('code-collapsible', 'code-collapsed');

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-toggle';
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = `${params.icons?.chevronDown || ''}<span class="code-toggle-label">${params.labels?.expand}</span>`;

    button.addEventListener('click', () => {
        const collapsed = block.classList.toggle('code-collapsed');
        button.setAttribute('aria-expanded', String(!collapsed));
        button.classList.toggle('is-open', !collapsed);
        button.querySelector('.code-toggle-label').textContent = collapsed ? params.labels?.expand : params.labels?.collapse;
        if (collapsed) block.scrollIntoView({ block: 'nearest' });
    });

    block.appendChild(button);
});

// 代码块复制按钮
if (params.showCodeCopy) {
    document.querySelectorAll('pre > code').forEach((codeblock) => {
        const container = codeblock.parentNode.parentNode;
        const icon = params.icons || {};
        const labels = params.labels || {};

        const button = document.createElement('button');
        button.classList.add('copy-code');
        button.innerHTML = `${icon.copy || ''}<span>${labels.copy}</span>`;

        const done = () => {
            button.innerHTML = `${icon.check || ''}<span>${labels.copied}</span>`;
            setTimeout(() => {
                button.innerHTML = `${icon.copy || ''}<span>${labels.copy}</span>`;
            }, 2000);
        };

        button.addEventListener('click', () => {
            if ('clipboard' in navigator) {
                navigator.clipboard.writeText(codeblock.textContent);
                done();
                return;
            }

            const range = document.createRange();
            range.selectNodeContents(codeblock);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            try {
                document.execCommand('copy');
                done();
            } catch (e) { }
            selection.removeRange(range);
        });

        if (container.classList.contains('highlight')) {
            container.appendChild(button);
        } else if (container.parentNode.firstChild !== container) {
            const table = codeblock.closest('table');
            (table || codeblock.parentNode).appendChild(button);
        }
    });
}

/* ==================== 标签页 ==================== */

(() => {
    const root = document.getElementById('tag-posts');
    if (!root) return;

    const cloud = document.getElementById('tag-cloud');
    const groups = Array.from(root.querySelectorAll('.tag-posts-group'));
    if (!groups.length) return;

    const pagerSize = Math.max(1, parseInt(root.dataset.pagerSize, 10) || 5);
    const state = { tag: null, page: 1 };
    const findGroup = (tag) => groups.find((group) => group.dataset.tag === tag) || groups[0];

    const updateUrl = () => {
        const query = new URLSearchParams(window.location.search);
        query.set('tag', state.tag);
        if (state.page > 1) query.set('page', String(state.page));
        else query.delete('page');
        history.replaceState(null, '', `${window.location.pathname}?${query.toString()}`);
    };

    const renderPager = (group) => {
        const cards = Array.from(group.querySelectorAll('.post-entry'));
        const totalPages = Math.max(1, Math.ceil(cards.length / pagerSize));
        state.page = Math.min(state.page, totalPages);

        cards.forEach((card, index) => {
            card.hidden = Math.floor(index / pagerSize) + 1 !== state.page;
        });

        const nav = group.querySelector('.tag-pager');
        if (!nav) return;

        nav.querySelectorAll('[data-page]').forEach((el) => {
            const active = parseInt(el.dataset.page, 10) === state.page;
            el.classList.toggle('is-active', active);
            if (active) el.setAttribute('aria-current', 'page');
            else el.removeAttribute('aria-current');
        });

        nav.querySelectorAll('[data-role]').forEach((el) => {
            const disabled = el.dataset.role === 'prev' ? state.page <= 1 : state.page >= totalPages;
            el.classList.toggle('is-disabled', disabled);
            if (disabled) el.setAttribute('aria-disabled', 'true');
            else el.removeAttribute('aria-disabled');
        });
    };

    const activate = (tag, page = 1) => {
        const group = findGroup(tag);
        if (!group) return;

        state.tag = group.dataset.tag;
        state.page = Math.max(1, parseInt(page, 10) || 1);

        groups.forEach((item) => {
            item.hidden = item !== group;
        });

        cloud?.querySelectorAll('.tag-cloud-item').forEach((link) => {
            const active = link.dataset.tag === state.tag;
            link.classList.toggle('is-active', active);
            if (active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });

        renderPager(group);
        updateUrl();
    };

    cloud?.addEventListener('click', (event) => {
        const link = event.target.closest('.tag-cloud-item');
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        activate(link.dataset.tag, 1);
    });

    root.addEventListener('click', (event) => {
        const button = event.target.closest('.tag-pager-btn');
        if (!button || button.classList.contains('is-disabled')) return;
        event.preventDefault();

        const group = button.closest('.tag-posts-group');
        if (!group) return;

        if (button.dataset.role === 'prev') state.page -= 1;
        else if (button.dataset.role === 'next') state.page += 1;
        else if (button.dataset.page) state.page = parseInt(button.dataset.page, 10);
        else return;

        renderPager(group);
        updateUrl();
        group.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const query = new URLSearchParams(window.location.search);
    activate(query.get('tag'), parseInt(query.get('page'), 10) || 1);
})();
