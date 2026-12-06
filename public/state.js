// الطبقة 10 — سياق القطاع، والطبقة 7 — الإنذارات ونقط الدخول.
// قاعدة مهمة: الإنذارات أعداد بس، من غير أسماء ولا تليفونات.
window.Ctx = (function () {
  const listeners = [];
  const KEY = 'scout.ctx.sector';
  let sector = sessionStorage.getItem(KEY) || 'all';

  function get() { return sector; }
  function set(id, opts) {
    sector = id || 'all';
    try { sessionStorage.setItem(KEY, sector); } catch (e) {}
    listeners.forEach(function (fn) { try { fn(sector); } catch (e) { console.error(e); } });
    if (!opts || opts.route !== false) {
      window.Router.set({ sector: sector === 'all' ? '' : sector });
    }
    return sector;
  }
  function onChange(fn) { listeners.push(fn); }
  function label() {
    if (sector === 'all') return 'كل القطاعات';
    const s = (window.DB && DB.sections || []).find(function (x) { return x.id === sector; });
    return s ? s.name : sector;
  }
  function members() {
    const all = (window.DB && DB.members) || [];
    return sector === 'all' ? all : all.filter(function (m) { return m.section === sector; });
  }
  return { get: get, set: set, onChange: onChange, label: label, members: members };
})();

// الطبقة 7 — الإنذارات: كل واحد فيهم نقطة دخول بتوّدي على الشاشة مفلترة.
window.Alarms = (function () {
  function money(n) { return Number(n || 0).toLocaleString('en-US'); }

  function unpaid() {
    const list = Ctx.members().filter(function (m) { return Number(m.left || 0) > 0; });
    const sum = list.reduce(function (a, m) { return a + Number(m.left || 0); }, 0);
    return {
      id: 'unpaid',
      icon: '💰',
      title: 'عليهم باقي',
      count: list.length,
      sub: list.length ? 'إجمالي ' + money(sum) + ' ج.م' : 'كله متسدد',
      level: list.length ? 'warn' : 'ok',
      tab: 'members',
      patch: { tab: 'members', sector: Ctx.get() === 'all' ? '' : Ctx.get() },
    };
  }

  function frozen() {
    const list = ((window.DB && DB.freezes) || []).filter(function (f) { return f.on; });
    return {
      id: 'frozen',
      icon: '🧊',
      title: 'سجلات مجمّدة',
      count: list.length,
      sub: list.length ? 'محتاجة فك تجميد' : 'مفيش تجميد',
      level: list.length ? 'warn' : 'ok',
      tab: 'freeze',
      patch: { tab: 'freeze' },
    };
  }

  function requests() {
    const list = ((window.DB && DB.requests) || []).filter(function (r) { return r.status !== 'اتوافق' && r.status !== 'اترفض'; });
    return {
      id: 'requests',
      icon: '📝',
      title: 'طلبات مستنية',
      count: list.length,
      sub: list.length ? 'محتاجة قرار' : 'مفيش طلبات',
      level: list.length ? 'warn' : 'ok',
      tab: 'freeze',
      patch: { tab: 'freeze' },
    };
  }

  function sectors() {
    const secs = ((window.DB && DB.sections) || []).filter(function (s) { return s.id !== 'all'; });
    const empty = secs.filter(function (s) {
      return !((window.DB && DB.members) || []).some(function (m) { return m.section === s.id; });
    });
    return {
      id: 'sectors',
      icon: '🏕',
      title: 'قطاعات فاضية',
      count: empty.length,
      sub: secs.length + ' قطاع',
      level: empty.length ? 'warn' : 'ok',
      tab: 'members',
      patch: { tab: 'members' },
    };
  }

  function all() { return [unpaid(), requests(), frozen(), sectors()]; }
  function count() { return all().reduce(function (a, x) { return a + (x.level === 'warn' ? 1 : 0); }, 0); }
  function open(a) {
    if (!a) return;
    if (a.id === 'unpaid') window.MEMF && (MEMF.sec = Ctx.get());
    Router.set(a.patch || { tab: a.tab });
  }
  return { all: all, count: count, open: open };
})();
