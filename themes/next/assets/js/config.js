/* Runtime configuration. */
(() => {
  'use strict';

  const readConfig = (name) => {
    const block = document.querySelector(`script.next-config[data-name="${name}"]`);
    if (!block) return {};
    try {
      return JSON.parse(block.textContent || '{}');
    } catch (error) {
      console.warn('NexT: invalid JSON configuration block.', error);
      return {};
    }
  };

  window.NexT = {
    CONFIG: { ...readConfig('main'), page: readConfig('page') },
    boot: {},
    plugins: {}
  };
})();
