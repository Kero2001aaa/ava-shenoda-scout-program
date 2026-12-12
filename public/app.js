// الأساس: أدوات مساعدة، الهيكل العام (هيدر + تابات)، التنقل، الصلاحيات
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const person = (id) => DB.people.find((p) => p.id === id) || { id, name: '—', sector: '' };
const admin = (id) => DB.admins.find((a) => a.id === id) || { id, name: '—', icon: '•' };
const rule = (id) => DB.rules.find((r) => r.id === id) || null;
const tmpl = (id) => DB.templates.find((t) => t.id === id) || { levels: {} };
const initials = (n) => (n || '؟').replace(/^(أ\.|م\.)\s*/, '').trim().charAt(0);
const section = (id) => DB.sections.find((s) => s.id === id) || { id, name: '—', color: '#888' };
const money = (n) => Number(n || 0).toLocaleString('en-US');
const ar = (n) => String(n);

let VIEW = { person: 'p0', admin: 'ad3' }; // الصلاحية اللي بنشوف بيها
let CUR = 'home';

function toast(msg, kind = '') {
  const t = $('#toast');
  t.className = 'toast on ' + kind;
  t.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.className = 'toast ' + kind; }, 3200);
}

function modal(title, sub, body, actions) {
  closeModal();
  const mask = document.createElement('div');
  mask.className = 'mask';
  mask.id = 'mask';
  mask.innerHTML = `<div class="modal"><h3>${esc(title)}</h3><p class="sub">${sub || ''}</p><div id="mbody">${body || ''}</div><div class="actions" id="mact"></div></div>`;
  document.body.appendChild(mask);
  const act = $('#mact', mask);
  (actions || [{ label: 'تمام', cls: 'btn' }]).forEach((a) => {
    const b = document.createElement('button');
    b.className = a.cls || 'btn ghost';
    b.textContent = a.label;
    b.onclick = () => { if (!a.onClick || a.onClick(mask) !== false) { if (document.getElementById('mask') === mask) closeModal(); } };
    act.appendChild(b);
  });
  mask.onclick = (e) => { if (e.target === mask) closeModal(); };
  return mask;
}
function closeModal() { const m = $('#mask'); if (m) m.remove(); }

// ---------- الصلاحيات ----------
function effective(personId, adminId) {
  const m = DB.memberships.find((x) => x.person === personId && x.admin === adminId);
  if (!m) return null;
  const r = rule(m.rule);
  const base = { ...(tmpl(r && r.template).levels || {}) };
  DB.overrides.filter((o) => o.person === personId && o.admin === adminId).forEach((o) => { base[o.key] = o.level; });
  return { rule: r, levels: base };
}
function levelLabel(l) { return ({ free: 'تعديل مباشر', request: 'طلب موافقة', read: 'قراءة', none: 'ممنوع' })[l] || l; }
function chip(l) { return `<span class="chip ${l}">${levelLabel(l)}</span>`; }
function frozen(scopeType, scopeId) {
  return DB.freezes.find((f) => f.on && (f.scopeType === scopeType || f.scopeType === 'global') && (f.scopeId === scopeId || f.scopeType === 'global'));
}
function viewerLevels() {
  const e = effective(VIEW.person, VIEW.admin);
  return e ? e.levels : { sheets: 'read', people: 'read', finance: 'none', equipment: 'read', events: 'read' };
}
function viewerName() {
  const e = effective(VIEW.person, VIEW.admin);
  if (!e) return 'أدمن';
  return e.rule.name;
}
function memsOf(pid) { return DB.memberships.filter((m) => m.person === pid); }
function personFrozen(pid) { return DB.freezes.find((f) => f.on && (f.scopeType === 'global' || (f.scopeType === 'person' && f.scopeId === pid) || (f.scopeType === 'sector' && f.scopeId === person(pid).sector))); }

// ---------- التنقل ----------
/* ===== التنقل: أربع أماكن بس، واللي مش من حق الدور مش بيتولد أصلاً =====
   الشريط: الرئيسية · الأفراد (لو عنده صلاحية الأفراد) · الأقسام · حسابي.
   مفيش تاب بيتحكم بصلاحية ويظهر ويختفي حسب الدور. */
function navPerms() {
  if (window.ME_PERMS) return window.ME_PERMS;
  try { if (window.PS && PS.serverMe && PS.serverMe.perms) return PS.serverMe.perms; } catch (e) {}
  try { if (typeof window.mePerms === 'function') { const m = window.mePerms(); if (m && m.perms) return m.perms; } } catch (e) {}
  return null;
}
function canNav(key) {
  const p = navPerms();
  if (!p) return false;
  const v = p[key];
  return !!v && v !== 'none';
}
window.canNav = canNav;
window.navPerms = navPerms;
function navItems() {
  /* حساب الفرد: تاب واحد بس — «حسابي» — مهما أعادت الواجهة رسم التنقل */
  if (window.__MYCARD) return [{ id: 'account', name: 'حسابي', ic: '👤' }];
  const out = [{ id: 'home', name: 'الرئيسية', ic: '🏠' }];
  if (canNav('view')) out.push({ id: 'members', name: 'الأفراد', ic: '👥' });
  out.push({ id: 'more', name: 'الأقسام', ic: '☰' });
  out.push({ id: 'account', name: 'حسابي', ic: '👤' });
  return out;
}
window.navItems = navItems;
const TABS = [
  { id: 'home', name: 'المجموعة', ic: '🏠' },
  { id: 'members', name: 'الأعضاء', ic: '👥' },
  { id: 'org', name: 'الهيكل', ic: '🌳' },
  { id: 'money', name: 'الفلوس', ic: '💰' },
  { id: 'more', name: 'المزيد', ic: '☰' },
  { id: 'account', name: 'حسابي', ic: '👤' },
];
const MORE = [
  { id: 'sheets', name: 'الشيتات', ic: '📊', perm: 'view', desc: 'شيت القطاع بأعمدته وأعمدة مخفية حسب صلاحيتك' },
  { id: 'money', name: 'المالية', ic: '💰', perm: 'money', desc: 'الاشتراك السنوي · المعسكر · الفعاليات · الخزنة' },
  { id: 'events', name: 'الفعاليات', ic: '🏕', perm: 'money', desc: 'المعسكرات والمؤتمرات بتبويباتها' },
  { id: 'titles', name: 'المسميات', ic: '🏷', perm: 'struct', desc: 'سلم المسميات وترتيبه' },
  { id: 'freeze', name: 'التجميد والطلبات', ic: '🧊', perm: 'view', desc: 'تجميد السجلات وطلبات التعديل' },
  { id: 'year', name: 'نهاية السنة', ic: '🎓', perm: 'view', desc: 'المرحلة والاجتياز والمنديل' },
  { id: 'rules', name: 'القواعد', ic: '⚙️', perm: 'view', desc: 'حدود ومنطق البرنامج — تتعدل من غير كود' },
  { id: 'actdash', name: 'لوحة الأنشطة', ic: '📈', perm: 'view', desc: 'المسجلين والمحصّل والمتأخر لكل نشاط' },
  { id: 'uikit', name: 'مكتبة المكوّنات', ic: '🧩', perm: 'view', desc: 'شكل واحد للأزرار والشرائح والأرقام والحالات' },
];
function moreItems() { return MORE.filter((m) => !m.perm || canNav(m.perm)); }
window.moreItems = moreItems;

/* الصلاحيات من السيرفر نفسه: من غيرها التنقل بيبقى ناقص، فبنقراها مرة عند الفتح
   وبنعيد رسم التنقل والشاشة اللي انت فيها أول ما توصل. */
(function bootPerms() {
  let tries = 0;
  const apply = function (m) {
    if (!m || !m.perms) return false;
    window.ME = m;
    window.ME_PERMS = m.perms;
    /* صاحب الكارت: حساب مربوط بفرد بيفتح كارته هو، ومفيش قايمة أفراد ولا تنقل لباقي الشاشات */
    if (m.memberKey && !window.__MYCARD) {
      window.__MYCARD = 1;
      /* حساب الفرد: بيدخل على بروفايله هو — مفيش قايمة أفراد ولا شاشات تانية */
      if (window.AREAS) window.AREAS = window.AREAS.filter(function (a) { return a.id === 'members' ? false : true; });
      setTimeout(function () {
        try { if (typeof renderTabs === 'function') renderTabs(); } catch (e) {}
        document.querySelectorAll('#tabsbar .tab, #tabsbar button').forEach(function (b) {
          const tx = String(b.textContent || '');
          if (tx.indexOf('الأفراد') >= 0 || tx.indexOf('الأقسام') >= 0 || tx.indexOf('الرئيسية') >= 0) b.remove();
        });
        if (!/account|changepass/.test(String(location.hash || '')) && typeof go === 'function') go('account');
      }, 250);
      return true;
    }
    try { if (typeof renderTabs === 'function') renderTabs(); } catch (e) {}
    try { if (typeof CUR !== 'undefined' && CUR && typeof go === 'function') go(CUR); } catch (e) {}
    return true;
  };
  const load = function () {
    fetch('/api/me', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) {
      if (!apply(m) && tries++ < 12) setTimeout(load, 400);
    }).catch(function () { if (tries++ < 12) setTimeout(load, 400); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();

function renderTabs() {
  $('#tabsbar').innerHTML = navItems().map((t) =>
    `<button class="tab ${t.id === CUR ? 'on' : ''}" data-go="${t.id}"${t.href ? ' data-href="' + t.href + '"' : ''}>${esc(t.name)}</button>`).join('');
  $$('#tabsbar .tab').forEach((b) => (b.onclick = () => {
    if (b.dataset.href) { location.href = b.dataset.href; return; }
    go(b.dataset.go);
  }));
}

const EXTRA_SCREENS = { struct: { name: 'استيراد الهيكل', desc: 'مناصب وأدوار من ملف Excel' } };
// أعداد الهيدر من السيرفر مش من بيانات البروتوتايب
var SUB_REAL = null;
function fillSubReal() {
  const paint = function () {
    const el = $('#sub');
    if (!el || !SUB_REAL) return;
    el.textContent = SUB_REAL.sectors.toLocaleString('en-US') + ' قطاعات · ' + SUB_REAL.members.toLocaleString('en-US') + ' عضو';
  };
  if (SUB_REAL) { paint(); return; }
  fetch('/api/summary', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.totals) return;
    SUB_REAL = { sectors: (d.sectors || []).length, members: Number(d.totals.n || 0) };
    paint();
  }).catch(function () {});
}
function headerFor(id) {
  const tab = TABS.find((t) => t.id === id);
  const inner = MORE.find((m) => m.id === id) || EXTRA_SCREENS[id];
  if (tab) {
    $('#title').textContent = 'مجموعة أڤا شنودة';
    fillSubReal();
    $('#back').classList.add('hide');
    $('#abLogo').style.display = '';
  } else {
    $('#title').textContent = inner ? inner.name : 'شاشة';
    $('#sub').textContent = 'رجوع للمزيد';
    $('#back').classList.remove('hide');
    $('#abLogo').style.display = 'none';
  }
  $('#who').textContent = viewerName();
}

function go(id) {
  CUR = id;
  window.__curScreen = id;
  /* بصمة رسمة الصفحة: كل go بيزوّد الرقم وبيختمه على #page — الطبقات اللي بتضيف بعد انتظار بتقارن قبل ما تضيف، فمفيش تكرار من رسمة قديمة */
  window.__pageTok = (window.__pageTok || 0) + 1;
  setActionBar('');
  renderTabs();
  headerFor(id);
  const fn = (window.SCREENS || {})[id];
  const page = $('#page');
  page.innerHTML = '';
  page.dataset.tok = String(window.__pageTok);
  if (fn) fn(page);
  else page.innerHTML = '<div class="card"><div class="empty">الشاشة دي لسه مش مبنية</div></div>';
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function setActionBar(html) {
  const bar = $('#actionbar');
  if (!bar) return;
  bar.innerHTML = html || '';
  bar.classList.toggle('hide', !html);
}

// ---------- شاشة «بتشوف كـ» ----------
function openWho() {
  const mem = DB.people.filter((p) => memsOf(p.id).length);
  modal('بتشوف البرنامج كـ', 'غيّر الشخص والإدارة وشوف الشاشات بتتغير معاك على طول',
    `<div class="plist">${mem.map((p) => {
      const ms = memsOf(p.id);
      const cur = p.id === VIEW.person;
      return `<button class="pitem" data-who="${p.id}" style="width:100%;text-align:start">
        <span class="av">${esc(initials(p.name))}</span>
        <span class="grow"><b style="font-size:13px">${esc(p.name)}</b><span class="hint" style="display:block">${ms.map((m) => esc(admin(m.admin).name) + ' · ' + esc((rule(m.rule) || {}).name || '')).join(' — ')}</span></span>
        ${cur ? '<span class="chip on">الحالي</span>' : ''}
      </button>`;
    }).join('')}</div>`,
    [{ label: 'إغلاق', cls: 'btn ghost' }]);
  $$('[data-who]', $('#mask')).forEach((b) => (b.onclick = () => {
    VIEW.person = b.dataset.who;
    const ms = memsOf(VIEW.person);
    if (ms.length) VIEW.admin = ms[0].admin;
    closeModal();
    headerFor(CUR);
    go(CUR);
    toast('بقيت بتشوف كـ ' + person(VIEW.person).name + ' — ' + viewerName(), 'ok');
  }));
}

// ---------- الإقلاع ----------
window.addEventListener('DOMContentLoaded', () => {
  $('#back').onclick = () => go('more');
  $('#who').onclick = openWho;
  $('#abLogo').onclick = () => go('home');
  /* لينك مباشر: لو الـ hash فيه شاشة معروفة، افتحها بدل ما نرسم الرئيسية ونمسح الكارت */
  let boot = 'home';
  try {
    const want = String(location.hash || '').replace(/^#\/?/, '').split('?')[0];
    if (want && (window.SCREENS || {})[want]) boot = want;
  } catch (e) {}
  go(boot);
});
