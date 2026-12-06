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
let routing = false; // بنطبّق مسار من الـ URL — مفيش داعي نكتبه تاني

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
function closeModal() { const m = $('#mask'); if (m) m.remove(); if (window.Router) Router.drop(['id']); }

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
const TABS = [
  { id: 'home', name: 'المجموعة', ic: '🏠' },
  { id: 'members', name: 'الأعضاء', ic: '👥' },
  { id: 'org', name: 'الهيكل', ic: '🌳' },
  { id: 'money', name: 'الفلوس', ic: '💰' },
  { id: 'more', name: 'المزيد', ic: '☰' },
];
const MORE = [
  { id: 'sheets', name: 'الشيتات', ic: '📊', desc: 'شيت القطاع بأعمدته وأعمدة مخفية حسب صلاحيتك' },
  { id: 'events', name: 'الفعاليات', ic: '🏕', desc: 'المعسكرات والمؤتمرات بتبويباتها' },
  { id: 'titles', name: 'المسميات', ic: '🏷', desc: 'سلم المسميات وترتيبه' },
  { id: 'freeze', name: 'التجميد والطلبات', ic: '🧊', desc: 'تجميد السجلات وطلبات التعديل' },
  { id: 'year', name: 'نهاية السنة', ic: '🎓', desc: 'المرحلة والاجتياز والمنديل' },
  { id: 'rules', name: 'القواعد', ic: '⚙️', desc: 'حدود ومنطق البرنامج — تتعدل من غير كود' },
];

function renderTabs() {
  $('#tabsbar').innerHTML = TABS.map((t) =>
    `<button class="tab ${t.id === CUR ? 'on' : ''}" data-go="${t.id}">${esc(t.name)}</button>`).join('');
  $$('#tabsbar .tab').forEach((b) => (b.onclick = () => go(b.dataset.go)));
}

const EXTRA_SCREENS = { struct: { name: 'استيراد الهيكل', desc: 'مناصب وأدوار من ملف Excel' } };
function headerFor(id) {
  const tab = TABS.find((t) => t.id === id);
  const inner = MORE.find((m) => m.id === id) || EXTRA_SCREENS[id];
  if (tab) {
    $('#title').textContent = 'مجموعة أڤا شنودة';
    $('#sub').textContent = `${ar(DB.sections.length)} قطاعات · ${ar(DB.members.length)} عضو · موسم ٢٠٢٦/٢٠٢٧`;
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
  if (window.Router && !routing) Router.set({ tab: id, id: '' });
  setActionBar('');
  renderTabs();
  headerFor(id);
  const fn = (window.SCREENS || {})[id];
  const page = $('#page');
  page.innerHTML = '';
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
// الطبقة 1: المسار هو اللي بيحدد الشاشة والفلتر، والرجوع/التقدّم بيشتغلوا من الـ URL.
function applyRoute(state) {
  const st = state || Router.parse();
  routing = true;
  try {
    const tab = st.tab || 'home';
    if (st.sector) {
      Ctx.set(st.sector, { route: false });
      if (window.MEMF) MEMF.sec = st.sector;
    } else {
      if (window.MEMF) MEMF.sec = Ctx.get();
    }
    go(tab);
    if (st.id && typeof openMember === 'function') {
      const m = (DB.members || []).find((x) => x.id === st.id);
      if (m) openMember(st.id, viewerLevels().people === 'free');
    }
  } finally {
    routing = false;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  $('#back').onclick = () => go('more');
  $('#who').onclick = openWho;
  $('#abLogo').onclick = () => go('home');
  Router.onChange(applyRoute);
  applyRoute();
});
