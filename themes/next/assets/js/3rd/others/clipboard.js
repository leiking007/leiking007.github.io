/* Code-block header (language label + collapse toggle) and copy-to-clipboard. */
(() => {
  'use strict';

  const { NexT } = window;

  NexT.plugins.others.clipboard = () => {
    const chromaBlocks = [...document.querySelectorAll('div.highlight > .chroma')];
    if (chromaBlocks.length === 0) return;

    chromaBlocks.forEach((chroma) => {
      const codeBlock = chroma.querySelector('code[class]:not([class=""])');
      if (!codeBlock) return;

      const copyButton = document.createElement('button');
      copyButton.type = 'button';
      copyButton.className = 'copy-btn';
      copyButton.setAttribute('aria-label', 'Copy code');
      copyButton.title = 'Copy code';
      codeBlock.parentNode.append(copyButton);

      chroma.addEventListener('mouseleave', () => {
        window.setTimeout(() => copyButton.classList.remove('copied', 'uncopied'), 300);
      });

      const header = document.createElement('div');
      header.className = 'code-header';
      codeBlock.classList.forEach((className) => {
        if (className.startsWith('language-')) header.classList.add(className);
      });

      const languageLabel = document.createElement('span');
      languageLabel.className = 'code-lang';
      header.append(languageLabel);

      if (chroma.scrollHeight > chroma.clientHeight + 10) {
        const collapseButton = document.createElement('span');
        collapseButton.className = 'collapse-btn';
        header.append(collapseButton);
        header.addEventListener('click', () => {
          chroma.classList.toggle('hidden-code');
          collapseButton.classList.toggle('collapse');
        });
      } else {
        header.classList.add('code-header--static');
      }

      chroma.parentNode.insertBefore(header, chroma);
    });

    if (!NexT.CONFIG.copybtn || !NexT.CONFIG.page?.clipboard) return;

    const clipboardScript = NexT.utils.getCDNResource(NexT.CONFIG.page.clipboard.js);
    NexT.utils.getScript(clipboardScript)
      .then(() => {
        if (typeof window.ClipboardJS !== 'function') return;

        const clipboard = new window.ClipboardJS('.copy-btn', {
          text: (trigger) => trigger.previousElementSibling.textContent.trim()
        });

        clipboard.on('success', (event) => {
          event.clearSelection();
          event.trigger.classList.add('copied');
        });

        clipboard.on('error', (event) => {
          console.error('Copy failed:', event);
          event.trigger.classList.add('uncopied');
        });
      })
      .catch((error) => console.error('NexT: clipboard plugin failed to load.', error));
  };
})();
