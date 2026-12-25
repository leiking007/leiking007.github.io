import * as params from '@params';

/* ==================== 常量与共享状态 ==================== */

const STICKY_HEADER_OFFSET_PX = 4;
const TOC_FALLBACK_HEADER_HEIGHT_PX = 60;
const TOC_ACTIVE_GAP_PX = 24;
const LIGHTBOX_MIN_SOURCE_SIZE_PX = 120;
const CODE_COLLAPSE_THRESHOLD_PX = 400;
const COPY_FEEDBACK_DURATION_MS = 2000;
const MENU_SCROLL_SAVE_DELAY_MS = 150;
const DEFAULT_TAG_PAGER_SIZE = 5;

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const header = document.querySelector('.header');
const icons = params.icons ?? {};
const labels = params.labels ?? {};

/* ==================== 滚动调度 ==================== */

// 所有滚动逻辑共享同一个 rAF 回调，避免多个 scroll 监听重复触发布局计算。
const scrollHandlers = [];

/** 注册滚动回调，并立即执行一次以同步初始状态。 */
function onScroll(handler) {
    scrollHandlers.push(handler);
    handler();
}

let scrollFramePending = false;
window.addEventListener(
    'scroll',
    () => {
        if (scrollFramePending) return;
        scrollFramePending = true;
        requestAnimationFrame(() => {
            scrollHandlers.forEach((handler) => handler());
            scrollFramePending = false;
        });
    },
    { passive: true }
);

/* ==================== 导航 ==================== */

function initStickyHeader() {
    if (!header) return;
    onScroll(() => header.classList.toggle('is-scrolled', window.scrollY > STICKY_HEADER_OFFSET_PX));
}

function initMenuScrollMemory() {
    const menu = document.getElementById('menu');
    if (!menu) return;

    const savedPosition = localStorage.getItem('menu-scroll-position');
    if (savedPosition) {
        menu.scrollLeft = Number.parseInt(savedPosition, 10);
    }

    let saveTimer;
    menu.addEventListener(
        'scroll',
        () => {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(() => {
                localStorage.setItem('menu-scroll-position', String(menu.scrollLeft));
            }, MENU_SCROLL_SAVE_DELAY_MS);
        },
        { passive: true }
    );
}

function initTopLink() {
    const topLink = document.getElementById('top-link');
    if (!topLink) return;

    onScroll(() => {
        const threshold = window.innerHeight;
        const isShown = document.body.scrollTop > threshold || document.documentElement.scrollTop > threshold;
        topLink.classList.toggle('hidden', !isShown);
    });
}

function initThemeToggle() {
    const themeToggle = document.getElementById('theme-toggle');
    if (!themeToggle) return;

    themeToggle.addEventListener('click', () => {
        const root = document.documentElement;
        const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        root.dataset.theme = nextTheme;
        localStorage.setItem('pref-theme', nextTheme);
    });
}

function initSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', (event) => {
            event.preventDefault();
            const id = anchor.getAttribute('href').slice(1);
            const target = document.querySelector(`[id='${decodeURIComponent(id)}']`);
            if (!target) return;

            target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });

            // 与原生锚点行为保持一致：把焦点移到目标，方便键盘继续导航。
            if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) {
                target.setAttribute('tabindex', '-1');
            }
            target.focus({ preventScroll: true });

            const nextUrl = id === 'top' ? ' ' : `#${id}`;
            if (id === 'top') {
                history.replaceState(null, null, nextUrl);
            } else {
                history.pushState(null, null, nextUrl);
            }
        });
    });
}

/* ==================== 文章页 ==================== */

function initReadingProgress() {
    const postLayout = document.querySelector('.post-layout');
    const readingSections = params.mainSections ?? [];
    if (!postLayout || !readingSections.includes(postLayout.dataset.section)) return;

    const progressBar = document.createElement('div');
    progressBar.className = 'reading-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progressBar);

    onScroll(() => {
        const scrollableDistance = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = scrollableDistance > 0 ? Math.min(1, window.scrollY / scrollableDistance) : 0;
        progressBar.style.transform = `scaleX(${ratio})`;
    });
}

function initTocHighlight() {
    const tocLinks = Array.from(document.querySelectorAll('.post-toc-side #TableOfContents a[href^="#"]'));
    if (!tocLinks.length) return;

    const entries = tocLinks
        .map((link) => {
            const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
            return heading ? { link, heading } : null;
        })
        .filter(Boolean);

    let activeLink = null;
    const setActiveLink = (link) => {
        if (link === activeLink) return;
        activeLink = link;

        tocLinks.forEach((item) => {
            item.classList.remove('is-active');
            item.removeAttribute('aria-current');
        });
        if (!link) return;

        link.classList.add('is-active');
        link.setAttribute('aria-current', 'location');
    };

    onScroll(() => {
        const headerHeight = header?.offsetHeight || TOC_FALLBACK_HEADER_HEIGHT_PX;
        const offset = headerHeight + TOC_ACTIVE_GAP_PX;
        let currentLink = entries[0]?.link ?? null;

        for (const { link, heading } of entries) {
            if (heading.getBoundingClientRect().top - offset > 0) break;
            currentLink = link;
        }
        setActiveLink(currentLink);
    });
}

function initImageLightbox() {
    const postImages = Array.from(document.querySelectorAll('.post-content img')).filter(
        (image) => !image.closest('a') && !image.classList.contains('in-text')
    );
    if (!postImages.length) return;

    const lightbox = document.createElement('div');
    lightbox.className = 'image-lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', '图片预览');
    lightbox.innerHTML =
        '<button type="button" class="image-lightbox-close" aria-label="关闭预览">&times;</button><img alt="">';
    document.body.appendChild(lightbox);

    if (prefersReducedMotion) {
        lightbox.classList.add('no-motion');
    }

    const lightboxImage = lightbox.querySelector('img');
    const closeButton = lightbox.querySelector('.image-lightbox-close');
    let lastFocusedElement = null;

    const closeLightbox = () => {
        lightbox.classList.remove('is-open');
        document.documentElement.classList.remove('lightbox-open');
        lightboxImage.removeAttribute('src');
        lastFocusedElement?.focus({ preventScroll: true });
    };

    postImages.forEach((image) => {
        image.classList.add('zoomable');
        image.addEventListener('click', () => {
            const tooSmall =
                image.naturalWidth < LIGHTBOX_MIN_SOURCE_SIZE_PX ||
                image.naturalHeight < LIGHTBOX_MIN_SOURCE_SIZE_PX;
            if (tooSmall) return;

            lastFocusedElement = document.activeElement;
            lightboxImage.src = image.currentSrc || image.src;
            lightboxImage.alt = image.alt || '';
            lightbox.classList.add('is-open');
            document.documentElement.classList.add('lightbox-open');
            closeButton.focus();
        });
    });

    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox || event.target === lightboxImage) {
            closeLightbox();
        }
    });
    closeButton.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && lightbox.classList.contains('is-open')) {
            closeLightbox();
        }
    });
}

function initTableWrappers() {
    document.querySelectorAll('.post-content table').forEach((table) => {
        if (table.closest('.highlight')) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'table-wrapper';
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
    });
}

function initCollapsibleCodeBlocks() {
    document.querySelectorAll('.post-content .highlight').forEach((block) => {
        const chroma = block.querySelector(':scope > .chroma');
        if (!chroma || chroma.scrollHeight <= CODE_COLLAPSE_THRESHOLD_PX) return;

        block.classList.add('code-collapsible', 'code-collapsed');

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'code-toggle';
        button.setAttribute('aria-expanded', 'false');
        button.innerHTML = `${icons.chevronDown || ''}<span class="code-toggle-label">${labels.expand}</span>`;

        const setCollapsed = (collapsed) => {
            block.classList.toggle('code-collapsed', collapsed);
            button.setAttribute('aria-expanded', String(!collapsed));
            button.classList.toggle('is-open', !collapsed);
            button.querySelector('.code-toggle-label').textContent = collapsed ? labels.expand : labels.collapse;
            if (collapsed) {
                block.scrollIntoView({ block: 'nearest' });
            }
        };

        button.addEventListener('click', () => {
            setCollapsed(!block.classList.contains('code-collapsed'));
        });

        block.appendChild(button);
    });
}

function copyWithSelection(codeElement) {
    const range = document.createRange();
    range.selectNodeContents(codeElement);

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch {
        copied = false;
    }
    selection.removeRange(range);
    return copied;
}

async function copyText(text, codeElement) {
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // 权限或安全上下文限制下回退到选区复制，保证复制按钮始终可用。
        }
    }
    return copyWithSelection(codeElement);
}

function initCodeCopyButtons() {
    if (!params.showCodeCopy) return;

    const renderButtonContent = (button, copied) => {
        const icon = copied ? icons.check : icons.copy;
        const label = copied ? labels.copied : labels.copy;
        button.innerHTML = `${icon || ''}<span>${label}</span>`;
    };

    document.querySelectorAll('pre > code').forEach((codeblock) => {
        const container = codeblock.parentNode.parentNode;

        const button = document.createElement('button');
        button.classList.add('copy-code');
        renderButtonContent(button, false);

        let resetTimer;
        button.addEventListener('click', async () => {
            const copied = await copyText(codeblock.textContent, codeblock);
            if (!copied) return;

            renderButtonContent(button, true);
            clearTimeout(resetTimer);
            resetTimer = setTimeout(() => renderButtonContent(button, false), COPY_FEEDBACK_DURATION_MS);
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

function initTagPosts() {
    const root = document.getElementById('tag-posts');
    if (!root) return;

    const cloud = document.getElementById('tag-cloud');
    const groups = Array.from(root.querySelectorAll('.tag-posts-group'));
    if (!groups.length) return;

    const pagerSize = Math.max(1, Number.parseInt(root.dataset.pagerSize, 10) || DEFAULT_TAG_PAGER_SIZE);
    const state = { tag: null, page: 1 };
    const findGroup = (tag) => groups.find((group) => group.dataset.tag === tag) || groups[0];

    const updateUrl = () => {
        const query = new URLSearchParams(window.location.search);
        query.set('tag', state.tag);
        if (state.page > 1) {
            query.set('page', String(state.page));
        } else {
            query.delete('page');
        }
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

        nav.querySelectorAll('[data-page]').forEach((element) => {
            const isActive = Number.parseInt(element.dataset.page, 10) === state.page;
            element.classList.toggle('is-active', isActive);
            if (isActive) {
                element.setAttribute('aria-current', 'page');
            } else {
                element.removeAttribute('aria-current');
            }
        });

        nav.querySelectorAll('[data-role]').forEach((element) => {
            const isDisabled =
                element.dataset.role === 'prev' ? state.page <= 1 : state.page >= totalPages;
            element.classList.toggle('is-disabled', isDisabled);
            if (isDisabled) {
                element.setAttribute('aria-disabled', 'true');
            } else {
                element.removeAttribute('aria-disabled');
            }
        });
    };

    const activate = (tag, page = 1) => {
        const group = findGroup(tag);
        if (!group) return;

        state.tag = group.dataset.tag;
        state.page = Math.max(1, Number.parseInt(page, 10) || 1);

        groups.forEach((item) => {
            item.hidden = item !== group;
        });

        cloud?.querySelectorAll('.tag-cloud-item').forEach((link) => {
            const isActive = link.dataset.tag === state.tag;
            link.classList.toggle('is-active', isActive);
            if (isActive) {
                link.setAttribute('aria-current', 'true');
            } else {
                link.removeAttribute('aria-current');
            }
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

        const { role, page } = button.dataset;
        if (role === 'prev') {
            state.page -= 1;
        } else if (role === 'next') {
            state.page += 1;
        } else if (page) {
            state.page = Number.parseInt(page, 10);
        } else {
            return;
        }

        renderPager(group);
        updateUrl();
        group.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    });

    const query = new URLSearchParams(window.location.search);
    activate(query.get('tag'), Number.parseInt(query.get('page'), 10) || 1);
}

/* ==================== 网址导航页 ==================== */

function initNavPage() {
    const root = document.getElementById('nav-page');
    if (!root) return;

    const searchInput = document.getElementById('navSearch');
    const clearButton = document.getElementById('navSearchClear');
    const status = document.getElementById('navStatus');
    const emptyState = document.getElementById('navEmpty');
    const resetButton = document.getElementById('navReset');
    const filterButtons = Array.from(root.querySelectorAll('.nav-filter'));
    const groups = Array.from(root.querySelectorAll('.nav-group'));
    if (!groups.length) return;

    const groupCards = new Map(
        groups.map((group) => [group, Array.from(group.querySelectorAll('.nav-card'))])
    );
    const total = Array.from(groupCards.values()).reduce((sum, cards) => sum + cards.length, 0);
    const state = { query: '', group: 'all' };

    const formatLabel = (template, values) =>
        Object.entries(values).reduce(
            (text, [key, value]) => text.replace(`{${key}}`, String(value)),
            template
        );

    // 图标加载失败时移除图片，露出底层由站点名称生成的首字占位。
    root.querySelectorAll('.nav-card-icon img').forEach((image) => {
        const removeImage = () => image.remove();
        if (image.complete && image.naturalWidth === 0) {
            removeImage();
        } else {
            image.addEventListener('error', removeImage, { once: true });
        }
    });

    const applyFilters = () => {
        const tokens = state.query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
        let visibleCount = 0;

        groups.forEach((group) => {
            const groupVisible = state.group === 'all' || group.dataset.navGroup === state.group;
            let groupCount = 0;

            (groupCards.get(group) || []).forEach((card) => {
                const haystack = card.dataset.navSearch || '';
                const matches = groupVisible && tokens.every((token) => haystack.includes(token));
                card.hidden = !matches;
                if (matches) {
                    groupCount += 1;
                    visibleCount += 1;
                }
            });

            group.hidden = groupCount === 0;
        });

        filterButtons.forEach((button) => {
            const isActive = button.dataset.navFilter === state.group;
            button.classList.toggle('is-active', isActive);
            button.setAttribute('aria-pressed', String(isActive));
        });

        if (emptyState) {
            emptyState.hidden = visibleCount > 0;
        }

        if (status) {
            const isFiltered = tokens.length > 0 || state.group !== 'all';
            if (visibleCount === 0 && isFiltered) {
                status.textContent = labels.navEmpty || '';
            } else if (isFiltered) {
                status.textContent = formatLabel(labels.navFiltered || '显示 {shown} / {total} 个站点', {
                    shown: visibleCount,
                    total,
                });
            } else {
                status.textContent = formatLabel(labels.navTotal || '共 {n} 个站点', { n: total });
            }
        }
    };

    if (searchInput) {
        let composing = false;
        const syncQuery = () => {
            state.query = searchInput.value;
            if (clearButton) clearButton.hidden = searchInput.value.length === 0;
            applyFilters();
        };

        searchInput.addEventListener('compositionstart', () => {
            composing = true;
        });
        searchInput.addEventListener('compositionend', () => {
            composing = false;
            syncQuery();
        });
        searchInput.addEventListener('input', () => {
            if (!composing) syncQuery();
        });
        searchInput.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && searchInput.value) {
                event.preventDefault();
                searchInput.value = '';
                syncQuery();
            }
        });

        clearButton?.addEventListener('click', () => {
            searchInput.value = '';
            syncQuery();
            searchInput.focus();
        });
    }

    filterButtons.forEach((button) => {
        button.addEventListener('click', () => {
            state.group = button.dataset.navFilter || 'all';
            applyFilters();
        });
    });

    resetButton?.addEventListener('click', () => {
        state.query = '';
        state.group = 'all';
        if (searchInput) searchInput.value = '';
        if (clearButton) clearButton.hidden = true;
        applyFilters();
    });

    applyFilters();
}

/* ==================== 初始化 ==================== */

initStickyHeader();
initMenuScrollMemory();
initTopLink();
initThemeToggle();
initSmoothAnchors();
initReadingProgress();
initTocHighlight();
initImageLightbox();
initTableWrappers();
initCollapsibleCodeBlocks();
initCodeCopyButtons();
initTagPosts();
initNavPage();
