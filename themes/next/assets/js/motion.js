/* Optional entrance animations powered by Anime.js. */
(() => {
  'use strict';

  const { NexT } = window;
  const { CONFIG } = NexT;

  const integrator = {
    queue: [],

    init() {
      this.queue = [];
      return this;
    },

    add(sequenceFactory) {
      const sequence = sequenceFactory();
      if (CONFIG.motion.async) this.queue.push(sequence);
      else this.queue = this.queue.concat(sequence);
      return this;
    },

    bootstrap() {
      if (typeof window.anime !== 'function') return;
      const queues = CONFIG.motion.async ? this.queue : [this.queue];

      queues.forEach((sequence) => {
        const timeline = window.anime.timeline({ duration: 200, easing: 'linear' });
        sequence.forEach((item) => {
          if (item.deltaT) timeline.add(item, item.deltaT);
          else timeline.add(item);
        });
      });
    }
  };

  const middleWares = {
    header() {
      const sequence = [];
      const pushToSequence = (targets, queueAfterPrevious = false) => {
        sequence.push({
          targets,
          opacity: 1,
          top: 0,
          deltaT: queueAfterPrevious ? '-=200' : '-=0'
        });
      };

      pushToSequence('header.header');
      pushToSequence('.site-title');
      pushToSequence('.site-brand-container .toggle', true);
      pushToSequence('.site-subtitle');
      pushToSequence('.custom-logo-image');

      document.querySelectorAll('.menu-item').forEach((target) => {
        sequence.push({
          targets: target,
          complete: () => target.classList.add('animated', 'fadeInDown'),
          deltaT: '-=200'
        });
      });

      return sequence;
    },

    subMenu() {
      document.querySelectorAll('.sub-menu .menu-item').forEach((element) => {
        element.classList.add('animated');
      });
      return [];
    },

    postList() {
      const sequence = [];
      const { postblock, postheader, postbody, collheader } = CONFIG.motion.transition;

      const animate = (animation, selector) => {
        if (!animation) return;
        document.querySelectorAll(selector).forEach((target) => {
          sequence.push({
            targets: target,
            complete: () => target.classList.add('animated', animation),
            deltaT: '-=100'
          });
        });
      };

      animate(postblock, '.post-block, .flinks-block, .pagination');
      animate(collheader, '.collection-header');
      animate(postheader, '.post-header, .flinks-header');
      animate(postbody, '.post-body, .flinks-body');

      return sequence;
    },

    sidebar() {
      const sidebar = document.querySelector('.sidebar');
      const transition = CONFIG.motion.transition.sidebar;
      if (!sidebar || !transition) return [];

      return [{
        targets: sidebar,
        complete: () => sidebar.classList.add('animated', transition)
      }];
    },

    footer() {
      const footer = document.querySelector('.footer');
      if (!footer) return [];
      return [{ targets: footer, opacity: 1 }];
    }
  };

  NexT.motion = { integrator, middleWares };
})();
