// كاش البيانات المرجعية — الطبقة اللي بتحمي حد القراءة المجاني في D1.
// القاعدة: المرجع (قطاعات، مراحل، مسميات، قواعد، أسعار) بيتقرأ من الكاش،
// والبيانات اللي بتتغير (الأعضاء، المدفوعات، الصلاحيات) بتيجي من السيرفر كل مرة.
window.Cache = (function () {
  const PREFIX = 'scout.cache.';
  const mem = new Map();
  const inflight = new Map();

  function readDisk(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (!raw) return null;
      const rec = JSON.parse(raw);
      if (!rec || typeof rec.t !== 'number') return null;
      return rec;
    } catch (e) { return null; }
  }

  function writeDisk(key, rec) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(rec)); } catch (e) {}
  }

  function drop(key) {
    mem.delete(key);
    try { localStorage.removeItem(PREFIX + key); } catch (e) {}
  }

  function dropAll() {
    mem.clear();
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  // get: بيرجع القيمة من الكاش لو موجودة، ولو فاتت مدة الصلاحية بيجيبها
  // من السيرفر مرة واحدة بس (single-flight) وبيرجّع القديم لحد ما الجديد يوصل.
  // loader لازم يرجّع Promise.
  function get(key, ttlMs, loader) {
    const now = Date.now();
    const ttl = typeof ttlMs === 'number' ? ttlMs : 5 * 60 * 1000;
    let rec = mem.get(key);
    if (!rec) {
      rec = readDisk(key);
      if (rec) mem.set(key, rec);
    }

    if (rec && now - rec.t < ttl) return Promise.resolve(rec.v);

    if (inflight.has(key)) return inflight.get(key);

    const p = Promise.resolve()
      .then(loader)
      .then(function (value) {
        const fresh = { t: Date.now(), v: value };
        mem.set(key, fresh);
        writeDisk(key, fresh);
        inflight.delete(key);
        return value;
      })
      .catch(function (err) {
        inflight.delete(key);
        if (rec) return rec.v; // الكاش القديم أحسن من شاشة فاضية
        throw err;
      });

    inflight.set(key, p);
    return rec ? Promise.resolve(rec.v) : p;
  }

  function age(key) {
    const rec = mem.get(key) || readDisk(key);
    return rec ? Date.now() - rec.t : null;
  }

  return { get: get, drop: drop, dropAll: dropAll, age: age };
})();
