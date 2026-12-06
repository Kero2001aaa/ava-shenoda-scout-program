// layers.js — سجل واحد لكل شاشة: بيمسك أي إعادة تعريف ويخلي للشاشة تعريف حي واحد بس
(function () {
  const target = window.SCREENS;
  if (!target) return;
  const LAYERS = (window.SCREEN_LAYERS = {});
  window.SCREENS = new Proxy(target, {
    set(t, k, v) {
      if (typeof v === 'function') {
        if (!LAYERS[k]) LAYERS[k] = [];
        if (!LAYERS[k].length && typeof t[k] === 'function') LAYERS[k].push(t[k]);
        LAYERS[k].push(v);
        t[k] = v;
        return true;
      }
      t[k] = v;
      return true;
    },
  });
  window.SCREEN_AUDIT = function () {
    const out = {};
    Object.keys(LAYERS).forEach(function (k) { out[k] = LAYERS[k].length; });
    return out;
  };
})();
