/* Runtime configuration + a tiny plugin registry. */
(() => {
  'use strict';

  const NexT = {
    boot: {},
    plugins: {
      search: {},
      share: {},
      others: {}
    }
  };
  window.NexT = NexT;

  const CONFIG_BLOCK_SELECTOR = 'script.next-config';
  const PLUGIN_GROUPS = ['search', 'share', 'others'];
  const staticConfig = {};
  const pageConfigs = {};
  const overrides = {};

  const parseJson = (text) => {
    try {
      return JSON.parse(text || '{}');
    } catch (error) {
      console.warn('NexT: invalid JSON configuration block.', error);
      return {};
    }
  };

  const readConfigBlock = (name) => {
    const block = document.querySelector(`${CONFIG_BLOCK_SELECTOR}[data-name="${name}"]`);
    return block ? parseJson(block.textContent) : undefined;
  };

  const mainConfig = readConfigBlock('main');
  if (mainConfig) Object.assign(staticConfig, mainConfig);

  const resolveConfigValue = (name) => {
    if (name in staticConfig) return staticConfig[name];
    if (!(name in pageConfigs)) pageConfigs[name] = readConfigBlock(name);
    return pageConfigs[name];
  };

  /**
   * CONFIG behaves like a plain object, but lazily parses page-level JSON
   * blocks on first access and keeps nested mutations in sync.
   */
  NexT.CONFIG = new Proxy({}, {
    get(_target, name) {
      if (typeof name !== 'string') return undefined;

      const existing = resolveConfigValue(name);
      if (!(name in overrides)) {
        if (!existing || typeof existing !== 'object') return existing;
        overrides[name] = {};
      }

      const override = overrides[name];
      if (override && typeof override === 'object' && existing && typeof existing === 'object') {
        return new Proxy({ ...existing, ...override }, {
          set(target, property, value) {
            target[property] = value;
            override[property] = value;
            return true;
          }
        });
      }

      return override;
    }
  });

  const registerPluginGroup = (group) => {
    Object.entries(group).forEach(([name, plugin]) => {
      if (name !== 'register' && typeof plugin === 'function') plugin();
    });
  };

  NexT.plugins.register = () => {
    PLUGIN_GROUPS.forEach((groupName) => registerPluginGroup(NexT.plugins[groupName]));
  };
})();
