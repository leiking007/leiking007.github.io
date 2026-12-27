/* Mermaid diagrams, themed to match the warm paper palette. */
(() => {
  'use strict';

  const { NexT } = window;

  const MERMAID_CONFIG = {
    theme: 'base',
    fontFamily: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif',
    themeVariables: {
      fontSize: '15px',
      primaryColor: '#f7ead7',
      primaryTextColor: '#2f3a3f',
      primaryBorderColor: '#c58a4c',
      lineColor: '#8a745d',
      secondaryColor: '#e8f0ed',
      secondaryTextColor: '#2f3a3f',
      secondaryBorderColor: '#8fb3aa',
      tertiaryColor: '#fffdf8',
      tertiaryTextColor: '#2f3a3f',
      tertiaryBorderColor: '#d8cfbf',
      edgeLabelBackground: '#fffdf8',
      clusterBkg: '#f6f0e4',
      clusterBorder: '#d8cfbf'
    },
    flowchart: {
      useMaxWidth: true,
      htmlLabels: true,
      curve: 'basis',
      nodeSpacing: 24,
      rankSpacing: 36,
      padding: 12
    },
    sequence: {
      showSequenceNumbers: true,
      actorMargin: 50,
      diagramMarginX: 10,
      diagramMarginY: 10
    }
  };

  NexT.plugins.others.mermaid = () => {
    const resource = NexT.CONFIG.page?.mermaid?.js;
    if (!resource || !document.querySelector('.mermaid')) return;

    NexT.utils.getScript(NexT.utils.getCDNResource(resource))
      .then(() => {
        const mermaid = window.mermaid;
        if (!mermaid) return;

        mermaid.initialize(MERMAID_CONFIG);
        if (typeof mermaid.run === 'function') {
          return mermaid.run({ querySelector: '.mermaid' });
        }
        mermaid.init(undefined, '.mermaid');
      })
      .catch((error) => console.error('NexT: Mermaid failed to render.', error));
  };
})();
