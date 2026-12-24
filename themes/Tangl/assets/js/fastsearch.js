import * as params from '@params';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const SEARCH_DEBOUNCE_DELAY_MS = 150;
const RESULT_ICON_MARKUP =
    '<polyline points="13 17 18 12 13 7"></polyline><polyline points="6 17 11 12 6 7"></polyline>';
const RESULT_ICON_ATTRIBUTES = {
    width: '24',
    height: '24',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
};

const resultList = document.getElementById('searchResults');
const searchInput = document.getElementById('searchInput');
const searchBox = document.getElementById('searchbox');
const statusElement = document.getElementById('searchStatus');
const initialPlaceholder = searchInput?.placeholder ?? '';

const defaultFuseOptions = {
    distance: 100,
    threshold: 0.4,
    ignoreLocation: true,
    keys: ['title', 'permalink', 'summary', 'content']
};

let fuse;
let firstResult = null;
let lastResult = null;

const buildFuseOptions = () => {
    const customOptions = params.fuseOpts;
    if (!customOptions) {
        return defaultFuseOptions;
    }

    return {
        isCaseSensitive: customOptions.iscasesensitive ?? false,
        includeScore: customOptions.includescore ?? false,
        includeMatches: customOptions.includematches ?? false,
        minMatchCharLength: customOptions.minmatchcharlength ?? 1,
        shouldSort: customOptions.shouldsort ?? true,
        findAllMatches: customOptions.findallmatches ?? false,
        keys: customOptions.keys ?? defaultFuseOptions.keys,
        location: customOptions.location ?? 0,
        threshold: customOptions.threshold ?? defaultFuseOptions.threshold,
        distance: customOptions.distance ?? defaultFuseOptions.distance,
        ignoreLocation: customOptions.ignorelocation ?? defaultFuseOptions.ignoreLocation
    };
};

const debounce = (callback, delay) => {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = window.setTimeout(() => callback(...args), delay);
    };
};

const setStatus = (text) => {
    if (statusElement) {
        statusElement.textContent = text;
    }
};

const clearResults = () => {
    firstResult = null;
    lastResult = null;
    if (resultList) {
        resultList.innerHTML = '';
    }
};

const resetSearch = () => {
    clearResults();
    setStatus('');
    if (!searchInput) return;
    searchInput.value = '';
    searchInput.focus();
};

const setActiveResult = (element) => {
    document.querySelectorAll('.focus').forEach((item) => item.classList.remove('focus'));
    if (!element) return;

    element.focus();
    element.parentElement?.classList.add('focus');
};

const resultLink = (resultElement) => resultElement?.querySelector('.entry-link') ?? null;

const createResultIcon = () => {
    const icon = document.createElementNS(SVG_NAMESPACE, 'svg');
    icon.classList.add('feather', 'feather-chevrons-right');
    Object.entries(RESULT_ICON_ATTRIBUTES).forEach(([attribute, value]) => {
        icon.setAttribute(attribute, value);
    });
    icon.innerHTML = RESULT_ICON_MARKUP;
    return icon;
};

const createResultItem = (result) => {
    const item = document.createElement('li');
    const title = document.createTextNode(result.item.title);
    const link = document.createElement('a');
    link.className = 'entry-link';
    link.href = result.item.permalink;
    link.setAttribute('aria-label', result.item.title);

    item.append(title, createResultIcon(), link);
    return item;
};

const renderResults = (results, query = '') => {
    clearResults();
    if (!resultList) return;

    if (!Array.isArray(results) || results.length === 0) {
        setStatus(query ? `没有找到与「${query}」相关的内容` : '');
        return;
    }

    setStatus(`找到 ${results.length} 篇相关内容`);

    const fragment = document.createDocumentFragment();
    results.forEach((result) => fragment.appendChild(createResultItem(result)));
    resultList.appendChild(fragment);

    firstResult = resultList.firstElementChild;
    lastResult = resultList.lastElementChild;
};

const performSearch = () => {
    if (!fuse || !searchInput) return;

    const query = searchInput.value.trim();
    if (!query) {
        renderResults([]);
        return;
    }

    const limit = params.fuseOpts?.limit;
    const results = limit ? fuse.search(query, { limit }) : fuse.search(query);
    renderResults(results, query);
};

const initSearch = async () => {
    if (!searchInput || !resultList) return;

    searchInput.placeholder = '搜索索引加载中…';

    try {
        const response = await fetch('../index.json');
        if (!response.ok) {
            throw new Error(`Search index load failed: ${response.status}`);
        }

        const documents = await response.json();
        if (documents) {
            fuse = new Fuse(documents, buildFuseOptions());
        }

        searchInput.disabled = false;
        searchInput.placeholder = initialPlaceholder;
        searchInput.focus();
    } catch (error) {
        console.error(error);
        searchInput.placeholder = '搜索索引加载失败';
        setStatus('搜索索引加载失败，请刷新页面重试');
    }
};

const moveSelection = (event, activeElement) => {
    const key = event.key;

    if (key === 'ArrowDown') {
        event.preventDefault();
        if (activeElement === searchInput) {
            setActiveResult(resultLink(firstResult));
        } else if (activeElement?.parentElement !== lastResult) {
            setActiveResult(resultLink(activeElement?.parentElement?.nextElementSibling));
        }
        return;
    }

    if (key === 'ArrowUp') {
        event.preventDefault();
        if (activeElement?.parentElement === firstResult) {
            setActiveResult(searchInput);
        } else if (activeElement !== searchInput) {
            setActiveResult(resultLink(activeElement?.parentElement?.previousElementSibling));
        }
        return;
    }

    if (key === 'ArrowRight' && activeElement?.matches('.entry-link')) {
        activeElement.click();
    }
};

const handleKeydown = (event) => {
    if (event.key === 'Escape') {
        resetSearch();
        return;
    }

    const activeElement = document.activeElement;
    if (event.key === 'Enter' && activeElement === searchInput) {
        const link = resultLink(firstResult);
        if (link) {
            event.preventDefault();
            link.click();
        }
        return;
    }

    const isInsideSearchBox = searchBox?.contains(activeElement);
    if (!firstResult || !isInsideSearchBox) return;

    moveSelection(event, activeElement);
};

window.addEventListener('load', initSearch);
searchInput?.addEventListener('input', debounce(performSearch, SEARCH_DEBOUNCE_DELAY_MS));
searchInput?.addEventListener('search', () => {
    if (!searchInput.value) {
        resetSearch();
    }
});
document.addEventListener('keydown', handleKeydown);
