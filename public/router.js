// الطبقة 1 — حالة الواجهة في الـ URL. الـ hash هو المصدر الوحيد للحقيقة.
// الشكل: #tab=members&sector=s1&id=m12   |   #tab=money&receipt=R-0041
// القيد: Workers بيخدّم الأصول على المسار بس، فالـ fragment هو اللي متاح.
window.Router = (function () {
  const listeners = [];
  let applying = false;

  function parse() {
    const raw = String(location.hash || '').replace(/^#/, '');
    const out = {};
    if (!raw) return out;
    raw.split('&').forEach(function (kv) {
      if (!kv) return;
      const i = kv.indexOf('=');
      const k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
      const v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      if (k) out[k] = v;
    });
    return out;
  }

  function encode(obj) {
    return Object.keys(obj)
      .filter(function (k) { return obj[k] !== undefined && obj[k] !== null && obj[k] !== ''; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]); })
      .join('&');
  }

  function same(a, b) {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] !== kb[i] || String(a[ka[i]]) !== String(b[kb[i]])) return false;
    }
    return true;
  }

  function emit(state) {
    listeners.forEach(function (fn) {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  // set بيضيف/بيعدّل مفاتيح. replace=true بيستبدل الهيستوري بدل ما يضيف خطوة.
  function set(patch, opts) {
    const next = Object.assign({}, parse(), patch || {});
    Object.keys(next).forEach(function (k) {
      if (next[k] === undefined || next[k] === null || next[k] === '') delete next[k];
    });
    const hash = encode(next);
    const url = hash ? '#' + hash : '#';
    if (String(location.hash || '#') === url) { emit(next); return next; }
    if (opts && opts.replace) history.replaceState(null, '', url);
    else location.hash = hash;
    return next;
  }

  function clear(keys) {
    const p = parse();
    (keys || []).forEach(function (k) { delete p[k]; });
    return set(p);
  }

  // بيمسح المفاتيح دي وبيسيب الباقي زي ما هو، في خطوة واحدة في الهيستوري
  function drop(keys) { return clear(keys); }

  function onChange(fn) { listeners.push(fn); }

  function link(patch) {
    const p = Object.assign({}, parse(), patch || {});
    Object.keys(p).forEach(function (k) { if (p[k] === undefined || p[k] === null || p[k] === '') delete p[k]; });
    const hash = encode(p);
    return hash ? '#' + hash : '#';
  }

  window.addEventListener('hashchange', function () {
    applying = true;
    try { emit(parse()); } finally { applying = false; }
  });

  return {
    parse: parse,
    set: set,
    clear: clear,
    drop: drop,
    link: link,
    encode: encode,
    same: same,
    onChange: onChange,
    isApplying: function () { return applying; },
  };
})();
