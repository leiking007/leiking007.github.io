/* Code-block header (language label + collapse toggle) and copy-to-clipboard. */
(() => {
  'use strict';

  const { NexT } = window;

  const copyText = async (text) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) throw new Error('Copy failed');
  };

  NexT.plugins.clipboard = () => {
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
      copyButton.addEventListener('click', () => {
        copyText(codeBlock.textContent.trim())
          .then(() => copyButton.classList.add('copied'))
          .catch((error) => {
            console.error('Copy failed:', error);
            copyButton.classList.add('uncopied');
          });
      });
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
  };
})();
