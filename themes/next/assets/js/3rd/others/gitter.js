/* Gitter sidecar chat loader. */
(() => {
  'use strict';

  const { NexT } = window;

  NexT.plugins.others.gitter = () => {
    const config = NexT.CONFIG.gitter;
    if (!config?.room) return;

    window.gitter = window.gitter || {};
    window.gitter.chat = window.gitter.chat || {};
    window.gitter.chat.options = { room: config.room };

    NexT.utils.getScript('https://sidecar.gitter.im/dist/sidecar.v1.js', {
      attributes: { async: true }
    }).catch((error) => console.error('NexT: Gitter sidecar failed to load.', error));
  };
})();
