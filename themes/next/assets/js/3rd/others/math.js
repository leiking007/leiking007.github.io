/* MathJax / KaTeX loader. */
(() => {
  'use strict';

  const { NexT } = window;

  const MATHJAX_CONFIG = `window.MathJax = {
    tex: {
      inlineMath: [['$', '$'], ['\\\\(', '\\\\)']]
    },
    svg: {
      fontCache: 'global'
    },
    options: {
      skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'footer']
    }
  };`;

  const KATEX_OPTIONS = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false
  };

  NexT.plugins.others.math = () => {
    const math = NexT.CONFIG.page?.math;
    if (!math) return;

    if (math.render === 'mathjax') {
      NexT.utils.getScript(null, { textContent: MATHJAX_CONFIG });
      NexT.utils.getScript(NexT.utils.getCDNResource(math.js), {
        attributes: { id: 'MathJax-script', async: true }
      });
      return;
    }

    if (math.render === 'katex') {
      NexT.utils.getStyle(NexT.utils.getCDNResource(math.css));
      const scripts = Array.isArray(math.js) ? math.js : [math.js];

      scripts.forEach((resource) => {
        const loader = NexT.utils.getScript(NexT.utils.getCDNResource(resource));
        if (resource.name === 'auto-render') {
          loader.then(() => {
            if (typeof window.renderMathInElement === 'function') {
              window.renderMathInElement(document.body, KATEX_OPTIONS);
            }
          });
        }
      });
    }
  };
})();
