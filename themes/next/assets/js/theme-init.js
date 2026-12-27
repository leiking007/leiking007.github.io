/* Theme bootstrap: apply the persisted colour scheme before first paint. */
(() => {
  'use strict';

  const STORAGE_KEY = 'theme';
  const TTL_DAYS = 2;
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

  const storage = {
    get(key) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return undefined;

        const { value, expiry } = JSON.parse(raw);
        if (Date.now() > expiry) {
          localStorage.removeItem(key);
          return undefined;
        }
        return value;
      } catch {
        return undefined;
      }
    },

    set(key, value, ttlDays) {
      if (!ttlDays) return;

      try {
        localStorage.setItem(key, JSON.stringify({
          value,
          expiry: Date.now() + ttlDays * 24 * 60 * 60 * 1000
        }));
      } catch {
        /* Storage may be disabled (private mode); the theme still switches for this page view. */
      }
    }
  };

  const applyTheme = (mode) => {
    root.dataset.theme = mode;
  };

  const toggleTheme = (mode) => {
    applyTheme(mode);
    storage.set(STORAGE_KEY, mode, TTL_DAYS);
  };

  const savedTheme = storage.get(STORAGE_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark') {
    toggleTheme(savedTheme);

    const handleSystemThemeChange = ({ matches }) => {
      toggleTheme(matches ? 'dark' : 'light');
    };

    if (typeof prefersDark.addEventListener === 'function') {
      prefersDark.addEventListener('change', handleSystemThemeChange);
    } else {
      prefersDark.addListener(handleSystemThemeChange);
    }
  }

  window.theme = Object.freeze({
    toggle: toggleTheme,
    current: () => (root.dataset.theme === 'dark' ? 'dark' : 'light')
  });
})();
