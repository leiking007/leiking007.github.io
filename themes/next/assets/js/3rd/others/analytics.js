/* Optional analytics adapters (51La, Baidu, Google, Busuanzi, Cloudflare). */
(() => {
  'use strict';

  const { NexT } = window;

  NexT.plugins.others.analytics = () => {
    const providers = NexT.CONFIG.analytics;
    if (!providers) return;

    const { getScript } = NexT.utils;
    const tasks = [];

    if (providers.la51) {
      const { id, src } = providers.la51;
      tasks.push(
        getScript(src, { attributes: { id: 'LA_COLLECT', charset: 'UTF-8', async: true } })
          .then(() => {
            if (typeof window.LA?.init === 'function') {
              window.LA.init({ id, ck: id, autoTrack: true });
            }
          })
      );
    }

    if (providers.baidu) {
      tasks.push(getScript(providers.baidu, { attributes: { charset: 'UTF-8', async: true } }));
    }

    if (providers.google) {
      const { id, src } = providers.google;
      tasks.push(
        getScript(src, { attributes: { async: true } })
          .then(() => {
            window.dataLayer = window.dataLayer || [];
            window.gtag = window.gtag || function gtag() {
              window.dataLayer.push(arguments);
            };
            window.gtag('js', new Date());
            window.gtag('config', id);
          })
      );
    }

    if (providers.busuanzi) {
      tasks.push(
        getScript(providers.busuanzi.src, { attributes: { charset: 'UTF-8', defer: true } })
          .then(() => NexT.utils.fmtBusuanzi())
      );
    }

    if (providers.cloudflare) {
      const { src, token } = providers.cloudflare;
      tasks.push(
        getScript(src, {
          attributes: {
            defer: true,
            'data-cf-beacon': JSON.stringify({ token })
          }
        })
      );
    }

    Promise.allSettled(tasks).then((results) => {
      results
        .filter((result) => result.status === 'rejected')
        .forEach((result) => console.error('NexT: analytics provider failed to load.', result.reason));
    });
  };
})();
