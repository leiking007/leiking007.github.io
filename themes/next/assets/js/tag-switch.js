(() => {
  'use strict';

  const cloud = document.querySelector('.tag-cloud');
  const content = document.querySelector('[data-tag-content]');
  const main = content ? content.closest('main') : null;
  if (!cloud || !content || !main) return;

  const cache = new Map();
  let latestRequest = 0;

  const resolveUrl = (href) => new URL(href, window.location.href).href;

  const getPage = (href) => {
    const key = resolveUrl(href);
    if (cache.has(key)) return cache.get(key);

    const request = fetch(key, { credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .catch((error) => {
        cache.delete(key);
        throw error;
      });

    cache.set(key, request);
    return request;
  };

  const updateActiveTag = (nextCloud) => {
    const nextActive = nextCloud.querySelector('a.is-active');
    const activeHref = nextActive ? resolveUrl(nextActive.getAttribute('href')) : '';

    cloud.querySelectorAll('a').forEach((link) => {
      const isActive = Boolean(activeHref) && resolveUrl(link.getAttribute('href')) === activeHref;
      link.classList.toggle('is-active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };

  const updatePagination = (nextPagination) => {
    const current = main.querySelector(':scope > .pagination');

    if (nextPagination) {
      const pagination = document.importNode(nextPagination, true);
      if (current) current.replaceWith(pagination);
      else main.appendChild(pagination);
    } else if (current) {
      current.remove();
    }
  };

  const swapContent = (html) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const nextContent = doc.querySelector('[data-tag-content]');
    const nextCloud = doc.querySelector('.tag-cloud');
    if (!nextContent || !nextCloud) return false;

    const fragment = document.createDocumentFragment();
    nextContent.childNodes.forEach((node) => {
      fragment.appendChild(document.importNode(node, true));
    });
    content.replaceChildren(fragment);

    updateActiveTag(nextCloud);
    updatePagination(doc.querySelector('main > .pagination'));
    if (doc.title) document.title = doc.title;

    content.classList.remove('is-entering');
    void content.offsetWidth;
    content.classList.add('is-entering');
    return true;
  };

  const navigate = async (href, { push = true } = {}) => {
    const target = resolveUrl(href);
    if (push && target === resolveUrl(window.location.href)) return;

    const requestId = ++latestRequest;
    content.setAttribute('aria-busy', 'true');

    try {
      const html = await getPage(target);
      if (requestId !== latestRequest) return;
      if (!swapContent(html)) {
        window.location.href = target;
        return;
      }
      if (push) window.history.pushState({ tag: target }, '', target);
    } catch (error) {
      if (requestId === latestRequest) window.location.href = target;
    } finally {
      if (requestId === latestRequest) content.removeAttribute('aria-busy');
    }
  };

  const prefetchLink = (link) => {
    if (!link) return;
    const target = resolveUrl(link.getAttribute('href'));
    if (target === resolveUrl(window.location.href) || cache.has(target)) return;
    getPage(target).catch(() => {});
  };

  const prefetchFromEvent = (event) => {
    const link = event.target.closest?.('.tag-cloud a, .pagination a');
    if (link) prefetchLink(link);
  };

  document.addEventListener('pointerover', prefetchFromEvent);
  document.addEventListener('pointerdown', prefetchFromEvent);
  document.addEventListener('focusin', prefetchFromEvent);

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = event.target.closest('a');
    if (!link || !link.closest('.tag-cloud, .pagination')) return;
    if (link.target && link.target !== '_self') return;

    const url = resolveUrl(link.getAttribute('href'));
    if (new URL(url).origin !== window.location.origin) return;

    event.preventDefault();
    navigate(url, { push: true });
  });

  window.addEventListener('popstate', () => {
    navigate(window.location.href, { push: false });
  });
})();
