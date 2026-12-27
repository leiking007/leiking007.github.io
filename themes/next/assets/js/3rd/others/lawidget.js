/* 51La sidebar statistics widget. */
(() => {
  'use strict';

  const { NexT } = window;

  NexT.plugins.others.lawidget = () => {
    const widget = NexT.CONFIG.lawidget;
    if (!widget) return;

    const source = widget.js.replace('laId', widget.id);
    NexT.utils.lazyLoadComponent('#siteinfo-card-widget')
      .then(() => {
        const parentNode = document.getElementById('la-siteinfo-widget');
        if (!parentNode) return undefined;

        return NexT.utils.getScript(source, {
          attributes: {
            id: 'LA-DATA-WIDGET',
            crossorigin: 'anonymous',
            charset: 'UTF-8',
            defer: true
          },
          parentNode
        });
      })
      .then(() => NexT.utils.fmtLaWidget())
      .catch((error) => console.error('NexT: 51La widget failed to load.', error));
  };
})();
