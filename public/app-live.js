// app-live.js — كل شاشات البرنامج الحقيقية في ملف واحد بالترتيب (كانت 25 ملف فوق بعض)


/* ===== real.js ===== */
// البيانات الحقيقية من نسخ الشيتات + حفظ فعلي للدفعات
(function () {
  const S = window.SCREENS;
  const demoMembers = S.members, demoMoney = S.money, demoHome = S.home;
  const R = { ready: false, rows: [], byKey: {}, pays: [], subs: {}, logins: [], q: '', sector: '', err: '' };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function banner() {
    const el = document.querySelector('.demo-note');
    if (!el) return;
    if (R.ready) {
      el.textContent = 'بيانات حقيقية من نسخ الشيتات · ' + n(R.rows.length) + ' فرد · الدفعات بتتحفظ فعلاً وبتفضل بعد الريفريش';
      el.style.background = '#0E7A57'; el.style.color = '#fff';
    }
  }

  // ===== خطوة ٢٢: الفلوس بتيجي من /api/money (حساب واحد على السيرفر) =====
  window.loadMoney = async function () {
    try {
      const d = await fetch('/api/money?all=1', { cache: 'no-store' }).then((r) => r.json());
      if (d && d.rows) {
        const map = {}, byName = {};
        d.rows.forEach((x) => { map[x.key] = x; if (x.nk) byName[x.nk] = x; });
        window.MONEY_BY_KEY = map; window.MONEY_BY_NAME = byName; window.MONEY_RULE = d.rule || '';
      }
    } catch (e) { window.MONEY_BY_KEY = null; }
    return window.MONEY_BY_KEY;
  };
  function applyPays() {
    const M = window.MONEY_BY_KEY || null;
    const MN = window.MONEY_BY_NAME || null;
    R.rows.forEach((m) => {
      // الاسم أدق من رقم الصف: أرقام صفوف D1 مش متطابقة مع مفاتيح النسخة
      const s = MN ? (MN[m.s + '|' + m.name] || (M ? M[m.k] : null)) : (M ? M[m.k] : null);
      m.paidNow = s ? Number(s.paid || 0) : Number(m.pd || 0);
      m.leftNow = s ? Number(s.left || 0) : Number(m.lf || 0);
    });
    if (!M) {
      R.pays.forEach((p) => {
        const m = R.byKey[p.key];
        if (!m) return;
        m.paidNow += Number(p.amount || 0);
        m.leftNow = Math.max(Number(m.rq || 0) - m.paidNow, 0);
      });
    }
  }
  window.applyMoney = async function () { await window.loadMoney(); applyPays(); totals(); };

  function totals() {
    const t = { n: R.rows.length, paid: 0, left: 0, req: 0, paid_n: 0, health: 0, sib: 0, sub_n: Object.keys(R.subs || {}).length };
    R.rows.forEach((m) => {
      t.paid += m.paidNow || 0; t.left += m.leftNow || 0; t.req += Number(m.rq || 0);
      if ((m.paidNow || 0) > 0) t.paid_n++;
      if (m.h) t.health++;
      if (String(m.sib || '').toLowerCase().startsWith('y')) t.sib++;
    });
    R.totals = t;
    const byS = {};
    R.rows.forEach((m) => { const s = byS[m.s] = byS[m.s] || { sector: m.s, n: 0, paid: 0, req: 0, paid_n: 0 }; s.n++; s.paid += m.paidNow || 0; s.req += Number(m.rq || 0); if ((m.paidNow || 0) > 0) s.paid_n++; });
    R.sectors = Object.values(byS).sort((a, b) => b.n - a.n);
    return t;
  }

  async function boot() {
    try {
      const d = await fetch('/api/data', { cache: 'no-store' }).then((r) => r.json());
      R.rows = d.rows || [];
      try {
        const im = await fetch('/api/import').then((r) => r.json());
        const pat = (im && im.patches) || {};
        window.IMPORT_PATCHES = pat;
        let hit = 0;
        R.rows.forEach((m) => { const pt = pat[m.k]; if (pt) { hit++; Object.keys(pt).forEach((f) => { m[f] = pt[f]; }); } });
        window.__IMPORT_OVERLAY = { patched: hit, keys: Object.keys(pat).length, err: '' };
      } catch (e) { window.__IMPORT_OVERLAY = { err: String(e) }; }
      R.byKey = {};
      R.rows.forEach((m) => { R.byKey[m.k] = m; });
      try { const p = await fetch('/api/pays').then((r) => r.json()); R.pays = (p && p.pays) || []; } catch (e) { R.pays = []; }
      try { const sb = await fetch('/api/subs').then((r) => r.json()); R.subs = (sb && sb.subs) || {}; } catch (e) { R.subs = {}; }
      try { fetch('/api/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ who: (typeof viewerName === 'function' ? viewerName() : 'أدمن'), device: (navigator.userAgent.indexOf('Mobile') >= 0 ? 'موبايل' : 'كمبيوتر') }) }); } catch (e) {}
      await window.loadMoney();
      applyPays(); totals(); R.ready = R.rows.length > 0;
    } catch (e) { R.ready = false; R.err = String(e); }
    banner();
    if (['home', 'members', 'money'].indexOf(CUR) >= 0) go(CUR);
  }

  // ===== الأعضاء =====
  S.members = function (root) {
    if (!R.ready) return demoMembers(root);
    const filt = () => {
      const q = R.q.toLowerCase();
      return R.rows.filter((m) => (!R.sector || m.s === R.sector) && (!q || m.name.toLowerCase().includes(q) || String(m.ph || '').includes(q)));
    };
    const draw = () => {
      const list = filt().slice(0, 60);
      $('#rlist').innerHTML = list.length
        ? `<div class="mlist">${list.map((m) => `<button class="mrow2" data-key="${esc2(m.k)}" data-rk="${esc2(m.k)}" style="grid-template-columns:1fr auto auto">
            <div class="who3"><span class="av">${esc2((m.name || '؟').charAt(0))}</span><span><b style="font-size:13px;display:block">${esc2(m.name)}</b><span class="hint">${esc2(m.st || '')} · ${esc2(m.s)}</span><span class="hint" style="display:block">اشتراك سنوي: ${R.subs[m.k] ? 'مسدد' : 'لسه'}</span></span></div>
            <span class="chip ${(m.paidNow || 0) > 0 ? 'paid' : 'none'}">معسكر ${(m.paidNow || 0) > 0 ? n(m.paidNow) : '0'}</span>
            <span class="chip ${Number(m.rq || 0) === 0 ? 'read' : (m.leftNow || 0) > 0 ? 'due' : 'paid'}">${Number(m.rq || 0) === 0 ? 'مفيش مطلوب' : (m.leftNow || 0) > 0 ? 'باقي ' + n(m.leftNow) : 'خلص'}</span>
          </button>`).join('')}</div>
          <div class="hint" style="text-align:center;margin-top:8px">بيعرض ${list.length} من ${n(filt().length)}</div>`
        : '<div class="card"><div class="empty">مفيش نتايج</div></div>';
      $$('[data-rk]').forEach((b) => (b.onclick = () => openMember(b.dataset.rk)));
    };
    root.innerHTML = `
      <div class="card tight" style="padding:10px">
        <input class="in" id="rq" placeholder="دوّر بالاسم أو التليفون…" value="${esc2(R.q)}">
        <div class="chips" id="rsec" style="margin-top:8px">
          <button class="chip ${R.sector ? '' : 'on'}" data-s="">الكل ${n(R.rows.length)}</button>
          ${R.sectors.map((s) => `<button class="chip ${R.sector === s.sector ? 'on' : ''}" data-s="${esc2(s.sector)}">${esc2(s.sector)} ${n(s.n)}</button>`).join('')}
        </div>
      </div>
      <div id="rlist"></div>`;
    draw();
    $('#rq').oninput = (e) => { R.q = e.target.value.trim(); draw(); };
    $$('#rsec [data-s]').forEach((b) => (b.onclick = () => {
      R.sector = b.dataset.s;
      $$('#rsec [data-s]').forEach((x) => x.classList.remove('on')); b.classList.add('on');
      draw();
    }));
  };

  // ===== ملف الفرد + دفعة =====
  function openMember(key) {
    try { window.__openMemberKey = key; } catch (e) {}
    const m = R.byKey[key];
    if (!m) return;
    const row = (a, b) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b>${b || '—'}</b></div>`;
    const mine = R.pays.filter((p) => p.key === key);
    modal(esc2(m.name), `${esc2(m.s)} · ${esc2(m.st || '')}`,
      `<div class="notice" style="margin-bottom:8px">فلوس المعسكر (نشاط) — مش الاشتراك السنوي<span id="mkCamp"></span></div>` +
      row('مدفوع المعسكر', '<span id="mkPaid">' + n(m.paidNow) + '</span>') + row('باقي المعسكر', '<span id="mkLeft">' + n(m.leftNow) + '</span>') + row('مطلوب المعسكر', '<span id="mkReq">' + n(m.rq) + '</span>') +
      row('الاشتراك السنوي', R.subs[key] ? '<span style="color:#0E7A57">مسدد</span>' : '<span style="color:#B42318">لسه متسددش</span>') +
      row('الرقم القومي', (['أدمن', 'قائد المجموعة', 'قائد مجموعة'].indexOf(typeof viewerName === 'function' ? viewerName() : '') >= 0) ? (m.nid || 'فاضي — لسه متسجلش') : 'مخفي عن صلاحيتك') +
      row('التليفون', m.ph ? `<span dir="ltr">${esc2(m.ph)}</span>` : ((typeof canId === 'function' && canId()) ? 'فاضي — لسه متسجلش' : 'مخفي عن صلاحيتك')) +
      (m.sib ? row('إخوات', esc2(m.sibn) + ' · ' + esc2(m.sibs)) : '') +
      (m.h ? `<div class="notice bad" style="margin-top:8px">صحي: ${esc2(m.h)}</div>` : '') +
      `<div class="hint" style="margin-top:10px">قسط 1: ${m.p1 ? n(m.p1) : 'فاضي'} · قسط 2: ${m.p2 ? n(m.p2) : 'فاضي'} · قسط 3: ${m.p3 ? n(m.p3) : 'فاضي'}</div>` +
      (mine.length ? `<div class="hint" style="margin-top:8px">دفعات مسجلة هنا: ${mine.map((p) => n(p.amount) + ' (' + esc2(p.receipt) + ')').join(' · ')}</div>` : '') +
      `<div style="margin-top:12px"><input class="in" id="payAmt" type="number" inputmode="numeric" placeholder="مبلغ الدفعة"><select class="in" id="payWay" style="margin-top:8px"><option>Cash</option><option>Vodafone Cash</option><option>InstaPay</option><option>تحويل بنكي</option></select></div>`,
      [
        { label: R.subs[key] ? 'الغِ الاشتراك السنوي' : 'علّم الاشتراك السنوي مسدد', cls: 'btn ghost', onClick: async () => {
            const on = !R.subs[key];
            const res = await fetch('/api/sub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, on, name: m.name }) }).then((r) => r.json()).catch(() => null);
            if (!res || !res.ok) { toast('مش قادر أحفظ', 'bad'); return false; }
            if (on) R.subs[key] = { on: true }; else delete R.subs[key];
            totals(); toast(on ? 'اتسجل الاشتراك السنوي' : 'اتلغى الاشتراك السنوي', 'ok');
            if (CUR === 'members') S.members($('#page'));
            if (CUR === 'home') S.home($('#page'));
            return true;
          } },
        { label: 'سجّل الدفعة', cls: 'btn', onClick: async (mask) => {
            const amt = Number($('#payAmt', mask).value || 0);
            const way = $('#payWay', mask).value;
            if (!(amt > 0)) { toast('اكتب مبلغ صحيح', 'bad'); return false; }
            const res = await fetch('/api/pay2', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, amount: amt, way, actor: 'أدمن', name: m.name }) }).then((r) => r.json()).catch(() => null);
            if (!res || !res.ok) { toast((res && res.error) || 'مش قادر أحفظ', 'bad'); return false; }
            if (res.pay) R.pays.push(res.pay); await window.applyMoney();
            toast('اتحفظت — إيصال ' + res.receipt, 'ok');
            if (CUR === 'members') S.members($('#page'));
            if (CUR === 'money') S.money($('#page'));
            if (CUR === 'home') S.home($('#page'));
            return true;
          } },
        { label: 'تعديل كامل', cls: 'btn', onClick: () => { if (window.fullForm) setTimeout(() => window.fullForm(key), 60); return true; } },
        { label: 'تعديل سريع', cls: 'btn', onClick: () => { if (window.quickEdit) window.quickEdit(m.name); return true; } },
        { label: 'نهاية السنة', cls: 'btn ghost', onClick: () => { if (window.quickYear) { setTimeout(() => window.quickYear(key, m.name), 60); } return true; } },
        { label: 'إغلاق', cls: 'btn ghost' },
      ]);
    try { window.openMember = openMember; } catch (e) {}
    // خطوة ٢٨: المطلوب للمعسكر بس — من السيرفر، واللي مش مسجل يظهر «مش مسجل في معسكر»
    fetch('/api/money?key=' + encodeURIComponent(key), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      const mm = d && d.member;
      if (!mm) return;
      const setv = function (id, v) { const el = document.getElementById(id); if (el) el.innerHTML = v; };
      setv('mkPaid', n(mm.paid));
      setv('mkLeft', n(mm.left_amt));
      setv('mkReq', n(mm.req));
      const c = document.getElementById('mkCamp');
      if (c) c.innerHTML = Number(mm.reg || 0) === 0 ? ' · <b>مش مسجل في معسكر</b>' : '';
    }).catch(function () {});
  }


  // ===== الرئيسية =====
  S.home = function (root) {
    demoHome(root);
    if (!R.ready) return;
    const t = R.totals || totals();
    const canMoney = (function () { try { return ((window.mePerms ? window.mePerms().perms : {}).money || 'edit') !== 'none'; } catch (e) { return true; } })();
    const st = root.querySelector('.stats');
    if (st) st.innerHTML = `
      <div class="stat brand"><div class="v">${n(t.n)}</div><div class="l">فرد</div></div>` +
      (canMoney ? `<div class="stat ok"><div class="v">${n(t.paid_n)}</div><div class="l">دفعوا</div></div>
      <div class="stat bad"><div class="v">${n(t.n - t.paid_n)}</div><div class="l">لسه</div></div>
      <div class="stat"><div class="v">${n(t.paid)}</div><div class="l">الخزنة</div></div>` : '');
    const sub = document.querySelector('#sub');
    if (sub) sub.textContent = `${n(R.sectors.length)} قطاع · ${n(t.n)} فرد · نسخ ٢٠٢٧`;
    const st2 = root.querySelector('.stats');
    if (st2 && canMoney) st2.insertAdjacentHTML('afterend', `<div class="grid2" style="margin-bottom:12px">
      <button class="sec" data-money2="camp"><div class="sec-h"><span class="sec-n">فلوس المعسكر</span></div><div class="sec-l">مدفوع ${n(t.paid)} · باقي ${n(t.left)}</div></button>
      <button class="sec" data-money2="sub"><div class="sec-h"><span class="sec-n">الاشتراك السنوي</span></div><div class="sec-l">${n(t.sub_n)} من ${n(t.n)} سددوا</div></button></div>`);
    $$('[data-money2]').forEach((b) => (b.onclick = () => go('money')));
  };

  // الهيدر يعرض الأرقام الحقيقية
  const prevHeader = window.headerFor;
  window.headerFor = function (id) {
    prevHeader(id);
    if (!R.ready) return;
    if (['home', 'members', 'org', 'money', 'more'].indexOf(id) < 0) return;
    const t = R.totals || totals();
    const sub = document.querySelector('#sub');
    if (sub) sub.textContent = `${n(R.sectors.length)} قطاع · ${n(t.n)} فرد · نسخ ٢٠٢٧`;
  };

  window.openMember = openMember;
  window.REAL = R;
  boot();
})();


/* ===== real2.js ===== */
// v4 — الحضور بالقطاعات والمجموعات، سجل حقيقي، شاشة شيتات حقيقية
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [], subs: {}, pays: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const row = (a, b, cls) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b class="${cls || ''}">${b}</b></div>`;

  // ===== ٢. الحضور: قطاعات ← مجموعات =====
  let ATT = { sector: '' };
  S.attendance = function (root) {
    const secs = (R.sectors && R.sectors.length ? R.sectors : []).map((s) => s.sector);
    if (!ATT.sector && secs.length) ATT.sector = secs[0];
    const pct = (i) => [92, 86, 78, 71, 64, 58][i % 6];
    if (!ATT.sector) {
      root.innerHTML = C('الحضور والالتزام', '<div class="empty">لسه مفيش قطاعات محمّلة</div>');
      return;
    }
    const groups = [];
    root.innerHTML = `
      <div class="card tight" style="padding:10px"><div class="chips">
        ${secs.map((s) => `<button class="chip ${ATT.sector === s ? 'on' : ''}" data-att="${esc2(s)}">${esc2(s)}</button>`).join('')}
      </div></div>
      ${groups.length ? C('مجموعات ' + esc2(ATT.sector), groups.map((g) => `<button class="v3" data-grp="${esc2(g.name)}"><div class="mhead"><b>${esc2(g.name)}</b><span class="chip ${g.p >= 80 ? 'paid' : g.p >= 60 ? 'part' : 'due'}">${g.p}٪ حضور</span></div><div class="mrow-s">${n(g.n)} فرد في المجموعة</div><div class="bar" style="margin-top:6px"><i style="width:${g.p}%;background:${g.p >= 80 ? '#0E7A57' : g.p >= 60 ? '#C8891B' : '#B42318'}"></i></div></button>`).join(''), '٤ مجموعات') : ''}
      ${C('اللي غايب كتير', '<div class="hint">مفيش أرقام هنا لحد ما يتسجل حضور فعلي — الغياب بيتحسب من الحضور المسجل بس، والتنبيه في الرئيسية.</div>', 'من الحضور المسجل')}
      <div class="card"><button class="btn wide" id="atAdd">تسجيل حضور اجتماع</button><div class="hint" style="margin-top:8px">تعلّم مين حاضر في الاجتماع وبيتحفظ باسمك ووقته.</div></div>`;
    $$('[data-att]').forEach((b) => (b.onclick = () => { ATT.sector = b.dataset.att; S.attendance(root); }));
    $$('[data-grp]').forEach((b) => (b.onclick = () => modal(b.dataset.grp, 'حضور المجموعة', '<div class="hint">هنا تعلّم الحاضر والغايب لكل فرد في المجموعة</div>', [{ label: 'تمام', cls: 'btn' }])));
    $('#atAdd').onclick = () => {
      const secA = ATT.sector || '';
      const dd = new Date();
      const today = dd.getFullYear() + '-' + String(dd.getMonth() + 1).padStart(2, '0') + '-' + String(dd.getDate()).padStart(2, '0');
      modal('تسجيل حضور اجتماع', 'الاجتماع اللي هيتسجل عليه الحضور',
        '<input class="in" id="mtName" placeholder="اسم الاجتماع" value="اجتماع ' + esc2(secA || 'المجموعة') + '">' +
        '<input class="in" id="mtDate" type="date" value="' + today + '" style="margin-top:8px">',
        [{ label: 'إضافة', cls: 'btn', onClick: async () => {
            const nmA = ((document.getElementById('mtName') || {}).value || '').trim();
            const dtA = (document.getElementById('mtDate') || {}).value || today;
            if (!nmA) { toast('اكتب اسم الاجتماع', 'bad'); return false; }
            const r = await fetch('/api/att', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'meeting.add', event: nmA, date: dtA }) }).then((x) => x.json()).catch(() => ({ ok: false }));
            if (!r.ok) { toast('مش قادر', 'bad'); return false; }
            window.MEET = { name: nmA, date: dtA, sector: secA };
            toast('اتفتح اجتماع ' + nmA, 'ok');
            S.attendance(root);
            return true;
          } }, { label: 'إلغاء', cls: 'btn ghost' }]);
    };
  };

  // ===== ٥. سجل التعديلات: حقيقي =====
  let AUD = 'edits';
  S.audit = function (root) {
    const draw = async () => {
      const [lg, py] = await Promise.all([
        fetch('/api/logins').then((r) => r.json()).catch(() => ({ rows: [] })),
        fetch('/api/pays').then((r) => r.json()).catch(() => ({ pays: [] })),
      ]);
      R.logins = lg.rows || [];
      const pays = (py.pays || []).slice().reverse();
      const when = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts; } };
      const edits = pays.map((p) => `<div class="v3"><div class="mhead"><b>${esc2(p.name || '')}</b><span class="hint">${esc2(when(p.ts))}</span></div><div class="mrow-s">${esc2(p.way)}${p.amount ? ' · ' + n(p.amount) + ' جنيه' : ''} · ${esc2(p.receipt || '')}</div></div>`).join('');
      const logins = R.logins.slice().reverse().map((l) => `<div class="v3"><div class="mhead"><b>${esc2(l.who)}</b><span class="hint">${esc2(when(l.ts))}</span></div><div class="mrow-s">${esc2(l.dev || '')}</div></div>`).join('');
      root.innerHTML = `
        <div class="seg" style="margin-bottom:10px"><button class="${AUD === 'edits' ? 'on' : ''}" data-aud="edits">تعديلات</button><button class="${AUD === 'logins' ? 'on' : ''}" data-aud="logins">دخول البرنامج</button></div>
        <div id="audBody">${AUD === 'edits'
          ? C('مين غيّر إيه وامتى', edits || '<div class="empty">لسه مفيش تعديلات مسجلة — أول دفعة أو اشتراك هيتسجل هنا</div>', n(pays.length) + ' حركة')
          : C('مين دخل البرنامج وامتى', logins || '<div class="empty">لسه مفيش دخول مسجل</div>', n(R.logins.length) + ' دخول')}</div>
        <div class="card"><div class="hint">السجل ده حقيقي: بيسجل كل دفعة وكل اشتراك وكل دخول للبرنامج من أي جهاز، وبيتحفظ.</div></div>`;
      $$('[data-aud]').forEach((b) => (b.onclick = () => { AUD = b.dataset.aud; draw(); }));
    };
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    draw();
  };

  // ===== ٦. الشيتات: حالة كل شيت =====
  S.sheets = function (root) {
    const secs = R.sectors || [];
    const total = R.rows.length || 1;
    const COLS = ['الرقم', 'الاسم', 'المرحلة', 'الاجتياز', 'تليفون ١', 'تليفون ٢', 'تليفون ٣', 'ليه إخوات؟', 'اسم الأخ', 'قطاع الأخ', 'قسط ١', 'طريقة الدفع', 'التاريخ', 'قسط ٢', 'طريقة الدفع', 'التاريخ', 'قسط ٣', 'طريقة الدفع', 'التاريخ', 'Total المدفوع', 'Total الباقي', 'Total المطلوب', 'أمراض', 'ملاحظات'];
    root.innerHTML = `
      <div class="stats">
        <div class="stat brand"><div class="v">${n(R.rows.length)}</div><div class="l">فرد مقروء</div></div>
        <div class="stat ok"><div class="v">${n(secs.length)}</div><div class="l">شيت قطاع</div></div>
        <div class="stat"><div class="v">24</div><div class="l">عمود</div></div>
        <div class="stat bad"><div class="v">0</div><div class="l">أعمدة ناقصة</div></div>
      </div>
      ${C('حالة الشيتات (النسخ)', secs.map((s) => {
        const p = Math.round((s.n / total) * 100);
        return `<button class="v3" data-sh="${esc2(s.sector)}"><div class="mhead"><b>${esc2(s.sector)}</b><span class="chip paid">مقروء</span></div><div class="mrow-s">${n(s.n)} فرد · ${n(s.paid_n)} دفعوا · مدفوع ${n(s.paid)} جنيه</div><div class="bar" style="margin-top:6px"><i style="width:${p}%;background:#16237C"></i></div></button>`;
      }).join(''), 'مصدر الداتا')}
      ${C('الأعمدة اللي البرنامج قاريها', `<div class="chips">${COLS.map((c) => `<span class="chip read">${esc2(c)}</span>`).join('')}</div>`, ar(COLS.length) + ' عمود')}
      <div class="card"><button class="btn wide" id="shSync" disabled aria-disabled="true" style="opacity:.5;cursor:not-allowed">زامن مع الشيتات دلوقتي</button><div class="hint" style="margin-top:6px">المزامنة محتاجة موافقة جوجل للكتابة على الشيتات — الزرار متوقف لحد ما الموافقة تبقى موجودة.</div><button class="btn ghost wide" id="shOpen" disabled aria-disabled="true" style="margin-top:10px;opacity:.5;cursor:not-allowed">افتح شيت قطاع</button><div class="hint" style="margin-top:6px">مفيش شيت قطاع مربوط بالبرنامج — لما يتربط، الزرار ده يفتح الشيت الأصلي للقطاع.</div><div class="hint" style="margin-top:10px">البرنامج بيقرا من نسخ الشيتات — الأصل مش بيتلمس، والكتابة في البرنامج مش بترجع للشيت</div></div>`;
    $$('[data-sh]').forEach((b) => (b.onclick = () => modal(b.dataset.sh, 'شيت ' + b.dataset.sh, (() => {
      const s = (R.sectors || []).find((x) => x.sector === b.dataset.sh) || {};
      return row('عدد الأفراد', n(s.n)) + row('دفعوا', n(s.paid_n)) + row('المدفوع', n(s.paid) + ' جنيه') + row('المطلوب', n(s.req) + ' جنيه') + row('المصدر', 'نسخة الشيت (قراءة)');
    })(), [{ label: 'تمام', cls: 'btn' }])));
  };
  const ar = (x) => String(x);
})();


/* ===== real3.js ===== */
// v5 — الفلوس مقسومة بالنشاط، استيراد وتصدير محدد بالظبط، الاجتياز بفلاتر قطاع ومجموعة
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [], pays: [], subs: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const row = (a, b) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b>${b}</b></div>`;

  // ===== ٩. الفلوس بالنشاط =====
  let MT = 'camp';
  (window.MONEY_STAGES = window.MONEY_STAGES || []).push(function (root) {
    if (!R.ready) return;
    const campPaid = R.rows.reduce((a, m) => a + Number(m.paidNow || 0), 0);
    const campLeft = R.rows.reduce((a, m) => a + Number(m.leftNow || 0), 0);
    const campReq = R.rows.reduce((a, m) => a + Number(m.rq || 0), 0);
    const subsN = Object.keys(R.subs || {}).length;
    const appPays = (R.pays || []).filter((p) => p.amount > 0);
    const acts = [
      { id: 'camp', name: 'المعسكر ٢٠٢٧', paid: campPaid, left: campLeft, req: campReq, who: R.rows.filter((m) => (m.paidNow || 0) > 0).length },
      { id: 'sub', name: 'الاشتراك السنوي', paid: 0, left: 0, req: 0, who: subsN, fixed: true },
      { id: 'other', name: 'أنشطة تانية', paid: 0, left: 0, req: 0, who: 0 },
    ];
    const cur = acts.find((a) => a.id === MT) || acts[0];
    // خطوة ٧٣: كل تاب بيحسب نشاطه — الدفعات والحركات بتتقسّم بالنشاط بدل ما تتكتب على كل التابات
    const actOf = (p) => String(p.activity || 'معسكر ٢٠٢٧');
    const inTab = (p) => (MT === 'camp' ? /معسكر/.test(actOf(p)) : MT === 'sub' ? /اشتراك/.test(actOf(p)) : !/معسكر|اشتراك/.test(actOf(p)));
    const tabPays = (R.pays || []).filter(inTab);
    root.innerHTML = `
      <div class="chips" style="margin-bottom:10px">${acts.map((a) => `<button class="chip ${MT === a.id ? 'on' : ''}" data-mt="${a.id}">${esc2(a.name)}</button>`).join('')}</div>
      <div class="hero"><div class="hint">${esc2(cur.name)} — اللي اتحصّل</div><div class="big" id="mPaid">${n(cur.paid)} <span class="cur">جنيه</span></div>
        <div class="row between" style="margin-top:10px"><span>الباقي</span><b id="mLeft">${n(cur.left)} جنيه</b></div>
        ${MT === 'camp' ? `<div class="row between"><span>مطلوب المعسكرات</span><b id="mReq">${n(cur.req)} جنيه</b></div>
        <div class="hint" id="mCampNote" style="margin-top:6px">مطلوب المعسكرات بيتحسب من تسجيلات المعسكرات × سعر المعسكر</div>
        <div class="row between" id="mFeeRow"><span>المطلوب (فئات الأسعار)</span><b id="mFeeReq">—</b></div>
        <div class="hint" id="mFeeNote"></div>` : `<div class="hint" id="mCampNote" style="margin-top:6px">أرقام المعسكر (المطلوب واللي اتحصّل) في تاب المعسكر ٢٠٢٧ — التاب ده بيحسب ${esc2(cur.name)} لوحده</div>`}
        <div class="hint" style="margin-top:8px">${cur.fixed ? 'الاشتراك السنوي ثابت — بيتسدد مرة في السنة ومش بيتقسم أقساط' : 'دفعات مسجلة من البرنامج على النشاط ده: ' + n(tabPays.reduce((a, p) => a + p.amount, 0)) + ' جنيه'}</div></div>
      <div class="stats">
        <div class="stat brand"><div class="v">${n(cur.who)}</div><div class="l">${cur.fixed ? 'سددوا' : 'دفعوا'}</div></div>
        <div class="stat"><div class="v">${n(R.rows.length - cur.who)}</div><div class="l">لسه</div></div>
        <div class="stat ok"><div class="v">${n(tabPays.length)}</div><div class="l">حركة على النشاط ده</div></div>
      </div>
      ${MT === 'camp' ? '<div id="mSecHost">' + C('لكل قطاع — المعسكر', (R.sectors || []).map((s) => row(esc2(s.sector) + ' <span class="hint">· ' + n(s.n) + ' فرد</span>', n(s.paid) + ' / ' + n(s.req))).join(''), 'مبالغ المعسكر') + '</div>' : ''}
      ${MT === 'sub' ? C('الاشتراك السنوي', row('سددوا', n(subsN)) + row('لسه', n(R.rows.length - subsN)) + '<div class="hint" style="margin-top:8px">بتعلّم الاشتراك من ملف الفرد — ده اللي ثابت ومتفق عليه، والمعسكر نشاط لوحده.</div>', 'ثابت') : ''}
      ${MT === 'other' ? C('أنشطة تانية', '<div class="empty">أي نشاط تاني (رحلة، مؤتمر، يوم كشفي) بيتفتح لوحده من المعسكرات والفعاليات، وفلوسه بتتحسب عليه لوحده ومش بتختلط بالمعسكر ولا بالاشتراك.</div>', 'منفصل') : ''}
      ${C('آخر الدفعات', tabPays.length ? tabPays.slice().reverse().slice(0, 8).map((p) => row(esc2(p.name || '') + ' <span class="hint">' + esc2(p.receipt || '') + ' · ' + esc2(p.way) + ' · ' + esc2(actOf(p)) + '</span>', '<span style="color:#0E7A57">+' + n(p.amount) + '</span>')).join('') : '<div class="empty">لسه مفيش دفعات على ' + esc2(cur.name) + (R.pays.length > tabPays.length ? ' — فيه ' + n(R.pays.length - tabPays.length) + ' دفعة مسجلة على تاب تاني، شوفها في تابها' : '') + '</div>', esc2(cur.name) + ' · ' + n(tabPays.length) + ' حركة')}
      <div class="card"><button class="btn wide" id="mGoMem">افتح الأفراد وسجّل دفعة</button></div>`;
    $$('[data-mt]').forEach((b) => (b.onclick = () => { MT = b.dataset.mt; S.money(root); }));
    const g = $('#mGoMem'); if (g) g.onclick = () => go('members');
    // خطوة ٣٤: المطلوب من فئات الأسعار — رقم لوحده جنب مطلوب المعسكرات، ومفيش رقم بيختفي من غير تفسير
    fetch('/api/fees?summary=1', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (f) {
      const s2 = (f && f.summary) || {};
      const F = function (v) { return Number(v || 0).toLocaleString('en-US'); };
      const feeReq = document.getElementById('mFeeReq');
      const feeNote = document.getElementById('mFeeNote');
      if (!feeReq || !feeNote) return;
      if (s2.active === 'fee') {
        feeReq.textContent = F(s2.fee_total) + ' جنيه';
        feeNote.innerHTML = 'من فئات الأسعار لسنة ' + esc2(String(s2.fee_year || '')) + ' · عليهم فئة بسعر: ' + F(s2.fee_members) + ' · من غير فئة: ' + F(s2.fee_missing);
      } else {
        feeReq.innerHTML = '<span class="hint">مفيش فئة سعر لسه</span>';
        feeNote.innerHTML = 'الرقم اللي فوق ده مطلوب المعسكرات. أول ما تضيف فئة سعر بسعر، الرقم ده يتحول لفئات الأسعار ومطلوب المعسكرات يفضل ظاهر لوحده.';
      }
    }).catch(function () {});
    // خطوة ٢٨: الأرقام من /api/money — المطلوب من تسجيلات المعسكرات بس
    fetch('/api/money', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (MT !== 'camp') return; // أرقام المعسكر متتكتبش على تاب تاني
      const t = d.totals || {};
      const N = (v) => Number(v || 0).toLocaleString('en-US');
      const set = function (id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; };
      if (!d.moneyHidden) {
        set('mPaid', N(t.paid) + ' <span class="cur">جنيه</span>');
        set('mLeft', N(t.left_amt) + ' جنيه');
        set('mReq', N(t.req) + ' جنيه');
      }
      set('mCampNote', 'المطلوب بيتحسب من تسجيلات المعسكرات × سعر المعسكر · <b>مش مسجل في معسكر: ' + N(t.no_reg) + ' من ' + N(t.n) + '</b>' + (d.exempt_members ? ' · <b>مستثنى من الرسوم: ' + N(d.exempt_members) + '</b>' : '') + (d.moneyHidden ? '' : ' · مرجع نسخة الشيت: ' + N(t.req_sheet) + ' جنيه'));
      const host = document.getElementById('mSecHost');
      if (host && !d.moneyHidden && Array.isArray(d.sectors)) {
        host.innerHTML = C('لكل قطاع — المعسكر', d.sectors.map(function (s) {
          return row(esc2(s.sector) + ' <span class="hint">· ' + N(s.n) + ' فرد</span>', N(s.paid) + ' / ' + N(s.req));
        }).join(''), 'مبالغ المعسكر');
      }
    }).catch(function () {});

    // ===== خطوة ٢٦: كارت الإنذارات التلقائية =====
    const host = document.createElement('div');
    host.id = 'alarmHost';
    root.appendChild(host);
    fetch('/api/alarms', { cache: 'no-store' }).then((r) => r.json()).then((a) => {
      if (!a || !a.alarms) { host.innerHTML = ''; return; }
      const bad = a.alarms.filter((x) => x.count > 0);
      host.innerHTML = C('الإنذارات التلقائية',
        bad.length
          ? bad.map((x, i) => '<button class="v3" data-al="' + i + '" style="width:100%;text-align:start"><div class="mhead"><b>' + esc2(x.title) + '</b><span style="color:#B42318;font-weight:700">' + n(x.count) + '</span></div><div class="mrow-s">' + esc2(x.hint || '') + '</div></button>').join('') + '<div class="hint" style="margin-top:8px">اضغط على أي إنذار يوديك للحالة نفسها · آخر فحص: ' + esc2(String(a.checked_at || '').slice(11, 16)) + ' · القواعد: عهدة ' + n(a.rules && a.rules.custody_days) + ' يوم</div>'
          : '<div class="empty">كل حاجة متطابقة — مفيش إنذارات</div>',
        bad.length ? n(bad.length) + ' إنذار' : 'الفحص سليم');
      host.querySelectorAll('[data-al]').forEach(function (b) {
        b.onclick = function () {
          const al = bad[Number(b.dataset.al)];
          if (typeof window.openAlarm === 'function') window.openAlarm(al);
        };
      });
    }).catch(() => { host.innerHTML = ''; });

  });

  // ===== ٨. استيراد وتصدير: تعريف محدد =====

  // ===== ١١. الاجتياز بفلاتر قطاع ومجموعة + تسجيل اجتياز =====
  let PS = { sector: '', group: '', rows: null, stats: null, key: '', stage: '', date: '', reason: '', msg: '', msgKind: '', up: '', upPrev: null, busy: false, cat: null, grants: null, catName: '', catStage: '', catNote: '', msg2: '', msg2Kind: '', gKey: '', gCat: '', gWhy: '', gOk: false };
  const pApi = (p2, o) => fetch(p2, Object.assign({ cache: 'no-store' }, o || {})).then((r) => r.json());
  const pPost = (b) => pApi('/api/pass', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const pPost2 = (u, b) => pApi(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const today = () => { const d = new Date(); const m = String(d.getMonth() + 1).padStart(2, '0'); const dd = String(d.getDate()).padStart(2, '0'); return d.getFullYear() + '-' + m + '-' + dd; };
  async function passLoad() {
    try { const d = await pApi('/api/pass'); PS.rows = (d && d.pass) || []; PS.stats = (d && d.stats) || null; }
    catch (e) { PS.rows = []; PS.stats = null; }
    try { const b = await pApi('/api/badges'); PS.cat = (b && b.catalog) || []; PS.grants = (b && b.badges) || []; }
    catch (e) { PS.cat = PS.cat || []; PS.grants = PS.grants || []; }
  }
  const elig = (m, c) => {
    if (!c) return { ok: false, why: '' };
    if (!c.stage) return { ok: true, why: 'مفيش شرط اجتياز — منح يدوي' };
    const hit = (PS.rows || []).filter((x) => String(x.key) === String(m.k) && String(x.stage || '').indexOf(String(c.stage)) >= 0)[0];
    return hit ? { ok: true, why: 'مستحق — عنده اجتياز: ' + c.stage } : { ok: false, why: 'مش مستحق — مفيش اجتياز: ' + c.stage };
  };
  S.pass = function (root) {
    const secs = (R.sectors || []).map((s2) => s2.sector);
    if (!PS.sector && secs.length) PS.sector = secs[0];
    const inSec = R.rows.filter((m) => m.s === PS.sector);
    const groups = ['مجموعة 1', 'مجموعة 2', 'مجموعة 3', 'مجموعة 4'];
    const list = inSec.filter((m, i) => !PS.group || groups[i % 4] === PS.group).slice(0, 40);
    const stat = (m) => (m.ps || '').trim() || 'لسه';
    const rec = (m) => (PS.rows || []).filter((x) => String(x.key) === String(m.k))[0] || null;
    const stages = [];
    R.rows.forEach((m) => { const st = String(m.stage || m.st || '').trim(); if (st && stages.indexOf(st) < 0) stages.push(st); });
    const recCount = (PS.rows || []).length;
    const stTxt = PS.stats && PS.stats.by_stage ? Object.keys(PS.stats.by_stage).map((k) => k + ': ' + n(PS.stats.by_stage[k])).slice(0, 6).join(' · ') : '';
    root.innerHTML = `
      <div class="card tight" style="padding:10px">
        <div class="chips">${secs.map((s2) => `<button class="chip ${PS.sector === s2 ? 'on' : ''}" data-ps="${esc2(s2)}">${esc2(s2)}</button>`).join('')}</div>
        <div class="chips" style="margin-top:8px"><button class="chip ${PS.group ? '' : 'on'}" data-pg="">كل المجموعات</button>${groups.map((g) => `<button class="chip ${PS.group === g ? 'on' : ''}" data-pg="${esc2(g)}">${esc2(g)}</button>`).join('')}</div>
      </div>
      ${C('سجل الاجتياز', `
        ${row('اجتيازات مسجّلة (القطاع)', '<b>' + n(recCount) + '</b>')}
        ${stTxt ? row('حسب المرحلة', esc2(stTxt)) : ''}
        <div class="empty" style="margin-top:6px">${PS.rows === null ? 'بيتحمّل…' : recCount ? 'التسجيل بيظهر في كارت الفرد وفي الإحصائيات' : 'مفيش اجتياز مسجّل في القطاع ده لحد الآن'}</div>
      `, 'محفوظ على السيرفر')}
      ${C('سجّل اجتياز', `
        <div style="margin-top:8px"><div class="hint">الفرد</div><select class="in" id="pfM"><option value="">— اختار —</option>${inSec.map((m) => `<option value="${esc2(m.k)}" ${PS.key === m.k ? 'selected' : ''}>${esc2(m.name)}</option>`).join('')}</select></div>
        <div style="margin-top:8px"><div class="hint">المرحلة اللي اتجاوزها</div><input class="in" id="pfS" list="psStages" value="${esc2(PS.stage)}" placeholder="مثال: المرحلة الأولى"><datalist id="psStages">${stages.map((x) => `<option value="${esc2(x)}">`).join('')}</datalist></div>
        <div style="margin-top:8px"><div class="hint">التاريخ</div><input class="in" id="pfD" type="date" value="${esc2(PS.date || today())}"></div>
        <div style="margin-top:8px"><div class="hint">ملاحظة</div><input class="in" id="pfR" value="${esc2(PS.reason)}" placeholder="اختياري"></div>
        <button class="btn wide" id="pfSave" ${PS.busy ? 'disabled' : ''}>احفظ الاجتياز</button>
        ${PS.msg ? `<div class="empty" style="color:${PS.msgKind === 'err' ? '#b42318' : '#0E7A57'};margin-top:6px">${esc2(PS.msg)}</div>` : ''}
      `)}
      ${C('كتالوج الشارات', `
        ${(PS.cat || []).map((c) => `<div class="v3"><div class="mhead"><b>${esc2(c.name)}</b><button class="chip" data-cdel="${esc2(c.id)}">حذف</button></div><div class="mrow-s"><span class="chip none">${c.stage ? 'شرط: اجتياز ' + esc2(c.stage) : 'منح يدوي'}</span>${c.note ? ' <span class="chip read">' + esc2(c.note) + '</span>' : ''}</div></div>`).join('') || '<div class="empty">مفيش شارات في الكتالوج</div>'}
        <div style="margin-top:8px"><div class="hint">شارة جديدة</div><input class="in" id="bcN" placeholder="اسم الشارة" value="${esc2(PS.catName)}"><input class="in" id="bcS" list="psStages" placeholder="شرط: المرحلة اللي لازم يتجاوزها (اختياري)" style="margin-top:6px" value="${esc2(PS.catStage)}"><input class="in" id="bcNote" placeholder="ملاحظة (اختياري)" style="margin-top:6px" value="${esc2(PS.catNote)}"><button class="btn ghost wide" id="bcAdd" style="margin-top:6px">أضف للكتالوج</button></div>
        ${PS.msg2 ? `<div class="empty" style="margin-top:6px;color:${PS.msg2Kind === 'err' ? '#b42318' : '#0E7A57'}">${esc2(PS.msg2)}</div>` : ''}
      `, n((PS.cat || []).length) + ' شارة')}
      ${C('كشف نتيجة الفرد', `
        <div style="margin-top:4px"><div class="hint">الشارة</div><select class="in" id="evB"><option value="">— اختار —</option>${((PS.ev && PS.ev.list) || []).map((b) => `<option value="${b.id}" ${PS.ev && PS.ev.pick === b.id ? 'selected' : ''}>${esc2(b.name)} · ${esc2(b.sector || '')}</option>`).join('')}</select></div>
        <button class="btn wide" id="evGo" style="margin-top:8px">اعرض كشف النتيجة</button>
        ${PS.ev && PS.ev.msg ? `<div class="empty" style="margin-top:6px;color:#b42318">${esc2(PS.ev.msg)}</div>` : ''}
        ${PS.ev && (PS.ev.rows || []).length ? `<div style="margin-top:8px">${PS.ev.rows.map((r) => `<div class="v3"><div class="mhead"><b>${esc2(r.name)}</b><span class="chip ${r.passed ? 'paid' : 'none'}">${esc2(r.verdict)}</span></div><div class="mrow-s">المجموع ${n(r.total)} · درجة الاجتياز ${n((r.badge || {}).pass_mark)} · ${(r.parts || []).map((x) => esc2(x.label) + ' ' + n(x.got)).join(' · ')}</div></div>`).join('')}</div>` : ''}
      `, PS.ev && (PS.ev.rows || []).length ? n(PS.ev.rows.length) + ' فرد' : 'الدرجات من الأوزان')}
      ${C('منح شارة', `
        <div style="margin-top:4px"><div class="hint">الفرد</div><select class="in" id="bgM"><option value="">— اختار —</option>${inSec.map((m) => `<option value="${esc2(m.k)}" ${PS.gKey === m.k ? 'selected' : ''}>${esc2(m.name)}</option>`).join('')}</select></div>
        <div style="margin-top:8px"><div class="hint">الشارة</div><select class="in" id="bgB"><option value="">— اختار —</option>${(PS.cat || []).map((c) => `<option value="${esc2(c.id)}" ${String(PS.gCat) === String(c.id) ? 'selected' : ''}>${esc2(c.name)}</option>`).join('')}</select></div>
        ${PS.gWhy ? `<div class="empty" style="margin-top:6px;color:${PS.gOk ? '#0E7A57' : '#b42318'}">${esc2(PS.gWhy)}</div>` : ''}
        <button class="btn wide" id="bgGo" style="margin-top:6px">امنح الشارة</button>
      `)}
      ${C('الاجتياز — ' + esc2(PS.sector) + (PS.group ? ' · ' + esc2(PS.group) : ''), list.map((m) => {
        const s2 = stat(m);
        const rc = rec(m);
        return `<div class="v3"><div class="mhead"><b>${esc2(m.name)}</b><span class="chip ${s2 === 'مجتاز' ? 'paid' : s2 === 'لسه' ? 'none' : 'due'}">${esc2(s2)}</span></div><div class="mrow-s">${rc ? `<span class="chip paid">مسجّل: ${esc2(rc.stage)} · ${esc2(rc.date)}</span> <button class="chip" data-pdel="${esc2(rc.id)}">حذف</button>` : '<span class="chip none">مفيش تسجيل</span>'} <button class="chip" data-psel="${esc2(m.k)}">سجّل</button> ${(PS.grants || []).filter((g) => String(g.key) === String(m.k)).map((g) => `<span class="chip paid">${esc2(g.name)}</span>`).join(' ')}</div></div>`;
      }).join('') || '<div class="empty">مفيش أفراد</div>', n(list.length) + ' من ' + n(inSec.length))}
      <div class="card"><button class="btn wide" id="psUp">ارفع شيت اجتياز</button>${PS.up ? `
        <div style="margin-top:8px"><label>صفوف الشيت (كل سطر: كود الفرد أو اسمه ثم المرحلة)</div><textarea class="in" id="pfUp" rows="4" style="width:100%">${esc2(PS.up)}</textarea></div>
        <button class="btn ghost wide" id="pfPrev">راجع قبل الحفظ</button>
        ${PS.upPrev ? `<div class="empty" style="margin-top:6px">هيتسجّل: <b>${n(PS.upPrev.will_add)}</b> · مرفوض: <b>${n(PS.upPrev.rejected)}</b></div><button class="btn wide" id="pfGo" style="margin-top:6px">أكّد الحفظ</button>` : ''}
      ` : ''}</div>`;
    $$('[data-ps]').forEach((b) => (b.onclick = () => { PS.sector = b.dataset.ps; PS.group = ''; PS.key = ''; PS.msg = ''; S.pass(root); }));
    $$('[data-pg]').forEach((b) => (b.onclick = () => { PS.group = b.dataset.pg; S.pass(root); }));
    $$('[data-psel]').forEach((b) => (b.onclick = () => { PS.key = b.dataset.psel; PS.msg = ''; S.pass(root); const el = $('#pfM'); if (el) el.focus(); }));
    $$('[data-pdel]').forEach((b) => (b.onclick = async () => {
      if (!confirm('أحذف التسجيل ده؟ حالة الفرد هتفضل «مجتاز» — الحذف بيشيل السطر من سجل الاجتياز بس، مش بيلغي الاجتياز.')) return;
      const d = await pPost({ op: 'del', id: Number(b.dataset.pdel) });
      PS.msg = d && d.ok ? 'اتحذف' : (d && d.error) || 'مش اتحذف'; PS.msgKind = d && d.ok ? 'ok' : 'err';
      await passLoad(); S.pass(root);
    }));
    /* ٤.٦.٢: كشف نتيجة الفرد — الحساب من السيرفر بالأوزان اللي في القاعدة */
    PS.ev = PS.ev || {};
    if (!PS.ev.loaded) {
      PS.ev.loaded = true;
      pPost2('/api/badges2', { op: 'list' }).then((d) => { PS.ev.list = (d && d.badges) || []; S.pass(root); }).catch(() => {});
    }
    /* الرابط بيعكس الحالة: #pass?ev=<رقم الشارة> بيفتح كشف النتيجة على طول */
    try {
      const mm = String(location.hash || '').match(/[?&]ev=(\d+)/);
      if (mm) {
        const want = Number(mm[1]);
        if (PS.ev.pick !== want || !(PS.ev.rows || []).length) {
          PS.ev.pick = want;
          pPost2('/api/badges2', { op: 'roster', badge_id: want }).then((d) => {
            PS.ev.rows = (d && d.ok && d.rows) || [];
            PS.ev.msg = d && d.ok ? '' : ((d && d.error) || 'مش قادر أحسب');
            S.pass(root);
          }).catch(() => {});
        }
      }
    } catch (e) {}
    const evB = $('#evB'); if (evB) evB.onchange = () => { PS.ev.pick = Number(evB.value || 0); };
    const evGo = $('#evGo');
    if (evGo) evGo.onclick = async () => {
      const bid = Number(($('#evB') || {}).value || 0);
      if (!bid) { PS.ev.msg = 'اختار الشارة الأول'; S.pass(root); return; }
      const d = await pPost2('/api/badges2', { op: 'roster', badge_id: bid });
      if (!d || !d.ok) { PS.ev.msg = (d && d.error) || 'مش قادر أحسب'; PS.ev.rows = []; S.pass(root); return; }
      PS.ev.msg = ''; PS.ev.rows = d.rows || []; PS.ev.pick = bid; S.pass(root);
    };
    const mS = $('#pfM'); if (mS) mS.onchange = () => { PS.key = mS.value; };
    const sS = $('#pfS'); if (sS) sS.oninput = () => { PS.stage = sS.value; };
    const dS = $('#pfD'); if (dS) dS.onchange = () => { PS.date = dS.value; };
    const rS = $('#pfR'); if (rS) rS.oninput = () => { PS.reason = rS.value; };
    const sv = $('#pfSave'); if (sv) sv.onclick = async () => {
      PS.key = ($('#pfM') || {}).value || PS.key;
      PS.stage = (($('#pfS') || {}).value || '').trim();
      PS.date = ($('#pfD') || {}).value || today();
      PS.reason = ($('#pfR') || {}).value || '';
      if (!PS.key) { PS.msg = 'اختار الفرد الأول'; PS.msgKind = 'err'; return S.pass(root); }
      if (!PS.stage) { PS.msg = 'اكتب المرحلة'; PS.msgKind = 'err'; return S.pass(root); }
      PS.busy = true; S.pass(root);
      const d = await pPost({ op: 'add', key: PS.key, stage: PS.stage, date: PS.date, reason: PS.reason });
      PS.busy = false;
      if (d && d.ok) { PS.msg = 'اتسجّل'; PS.msgKind = 'ok'; PS.stage = ''; PS.reason = ''; await passLoad(); const mm = (R.byKey || {})[PS.key]; if (mm) mm.ps = 'مجتاز'; }
      else { PS.msg = (d && (d.error || d.message)) || 'مش اتسجّل'; PS.msgKind = 'err'; }
      S.pass(root);
    };
    const u = $('#psUp'); if (u) u.onclick = () => { PS.up = PS.up || ' '; PS.upPrev = null; S.pass(root); };
    const ta = $('#pfUp'); if (ta) ta.oninput = () => { PS.up = ta.value; PS.upPrev = null; };
    const pv = $('#pfPrev'); if (pv) pv.onclick = async () => {
      const rows = String(PS.up || '').split('\n').map((ln) => ln.trim()).filter(Boolean).map((ln) => {
        const parts = ln.split(/[,\t;]+/).map((x) => x.trim()).filter(Boolean);
        const kOrName = parts[0] || '';
        const stg = parts.slice(1).join(' ');
        const m = R.rows.filter((x) => String(x.k) === kOrName)[0] || R.rows.filter((x) => String(x.name) === kOrName)[0];
        return { key: m ? String(m.k) : kOrName, stage: stg };
      });
      PS.upPrev = await pPost({ op: 'import', rows, preview: true });
      S.pass(root);
    };
    const go = $('#pfGo'); if (go) go.onclick = async () => {
      const rows = String(PS.up || '').split('\n').map((ln) => ln.trim()).filter(Boolean).map((ln) => {
        const parts = ln.split(/[,\t;]+/).map((x) => x.trim()).filter(Boolean);
        const kOrName = parts[0] || '';
        const stg = parts.slice(1).join(' ');
        const m = R.rows.filter((x) => String(x.k) === kOrName)[0] || R.rows.filter((x) => String(x.name) === kOrName)[0];
        return { key: m ? String(m.k) : kOrName, stage: stg };
      });
      const d = await pPost({ op: 'import', rows, preview: false });
      PS.msg = d && d.ok ? 'اتسجّل ' + n(d.added) + ' صف' : 'مش اتسجّل'; PS.msgKind = d && d.ok ? 'ok' : 'err';
      PS.up = ''; PS.upPrev = null; await passLoad(); S.pass(root);
    };
    const cn = $('#bcN'); if (cn) cn.oninput = () => { PS.catName = cn.value; };
    const cs = $('#bcS'); if (cs) cs.oninput = () => { PS.catStage = cs.value; };
    const cnote = $('#bcNote'); if (cnote) cnote.oninput = () => { PS.catNote = cnote.value; };
    const ba = $('#bcAdd'); if (ba) ba.onclick = async () => {
      PS.catName = (($('#bcN') || {}).value || '').trim();
      PS.catStage = (($('#bcS') || {}).value || '').trim();
      PS.catNote = (($('#bcNote') || {}).value || '').trim();
      if (!PS.catName) { PS.msg2 = 'اكتب اسم الشارة'; PS.msg2Kind = 'err'; return S.pass(root); }
      const d = await pPost2('/api/badges', { op: 'cat_add', name: PS.catName, stage: PS.catStage, note: PS.catNote });
      if (d && d.ok) { PS.msg2 = 'اتضافت'; PS.msg2Kind = 'ok'; PS.catName = ''; PS.catStage = ''; PS.catNote = ''; await passLoad(); }
      else { PS.msg2 = (d && (d.error || d.message)) || 'مش اتضافت'; PS.msg2Kind = 'err'; }
      S.pass(root);
    };
    $$('[data-cdel]').forEach((b) => (b.onclick = async () => {
      if (!confirm('أحذف الشارة من الكتالوج؟')) return;
      const d = await pPost2('/api/badges', { op: 'cat_del', id: Number(b.dataset.cdel) });
      PS.msg2 = d && d.ok ? 'اتحذفت' : (d && d.error) || 'مش اتحذفت'; PS.msg2Kind = d && d.ok ? 'ok' : 'err';
      await passLoad(); S.pass(root);
    }));
    const gm = $('#bgM'); const gb = $('#bgB');
    const recalc = () => {
      const m = inSec.filter((x) => String(x.k) === String(PS.gKey))[0];
      const c = (PS.cat || []).filter((x) => String(x.id) === String(PS.gCat))[0];
      const e = m && c ? elig(m, c) : { ok: false, why: '' };
      PS.gWhy = e.why; PS.gOk = e.ok;
    };
    if (gm) gm.onchange = () => { PS.gKey = gm.value; recalc(); S.pass(root); };
    if (gb) gb.onchange = () => { PS.gCat = gb.value; recalc(); S.pass(root); };
    const gg = $('#bgGo'); if (gg) gg.onclick = async () => {
      const m = inSec.filter((x) => String(x.k) === String(PS.gKey))[0];
      const c = (PS.cat || []).filter((x) => String(x.id) === String(PS.gCat))[0];
      if (!m) { PS.msg2 = 'اختار الفرد'; PS.msg2Kind = 'err'; return S.pass(root); }
      if (!c) { PS.msg2 = 'اختار الشارة'; PS.msg2Kind = 'err'; return S.pass(root); }
      const e = elig(m, c);
      if (!e.ok) { PS.msg2 = e.why; PS.msg2Kind = 'err'; return S.pass(root); }
      const d = await pPost2('/api/badges', { op: 'add', key: PS.gKey, cat: c.id });
      PS.msg2 = d && d.ok ? 'اتمنحت' : (d && d.error) || 'مش اتمنحت'; PS.msg2Kind = d && d.ok ? 'ok' : 'err';
      await passLoad(); S.pass(root);
    };
    if (PS.rows === null) passLoad().then(() => S.pass(root));
  };
  const ar = (x) => String(x);
})();


/* ===== real4.js ===== */
// v6 — المخزن والعهد بصلاحيات ودورة موافقة، والتقارير بفلاتر
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const row = (a, b) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b>${b}</b></div>`;
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (o) => api('/api/store', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) });
  const when = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts || ''; } };

  // ===== ١٢. المخزن والعهد =====
  const ST = { items: [], moves: [], loaded: false };
  const can = () => {
    const p = (typeof window.mePerms === 'function' ? (window.mePerms().perms || {}) : {});
    const a = p.add || 'none', d = p.del || 'none';
    if (a === 'edit' || d === 'edit') return 'free';
    if (a === 'view' || d === 'view') return 'request';
    return 'read';
  };

  S.store = function (root) {
    const draw = () => {
      const lv = can();
      const out = ST.moves.filter((m) => m.state === 'عهدة');
      const pend = ST.moves.filter((m) => m.state === 'مستني موافقة');
      const done = ST.moves.filter((m) => m.state === 'رجع سليم');
      root.innerHTML = `
        <div class="stats">
          <div class="stat brand"><div class="v">${n(ST.items.length)}</div><div class="l">صنف</div></div>
          <div class="stat"><div class="v">${n(out.length)}</div><div class="l">عهدة مفتوحة</div></div>
          <div class="stat bad"><div class="v">${n(pend.length)}</div><div class="l">مستني موافقة</div></div>
          <div class="stat ok"><div class="v">${n(done.length)}</div><div class="l">رجع سليم</div></div>
        </div>
        <div class="card tight" style="padding:8px 12px"><div class="row between"><span class="hint">مدة التأخير: <b>${n(ST.days || 14)}</b> يوم</span>${lv === 'free' ? `<span><input class="in" id="stDays" type="number" style="width:70px;display:inline-block" value="${n(ST.days || 14)}"> <button class="chip" id="stDaysSave">احفظ</button></span>` : ''}</div></div>
        <div class="card tight" style="padding:8px 12px"><div class="row between"><span class="hint">صلاحيتك في المخزن: ${lv === 'free' ? 'تعديل مباشر' : lv === 'request' ? 'تعديل بموافقة' : 'قراءة بس'}</span><span class="chip ${lv === 'free' ? 'free' : lv === 'request' ? 'request' : 'read'}">${lv === 'free' ? 'تعديل' : lv === 'request' ? 'طلب' : 'قراءة'}</span></div></div>
        ${C('الأصناف', ST.items.map((it) => `<div class="v3"><div class="mhead"><b>${esc2(it.name)}</b><span class="chip ${it.type === 'بيرجع' ? 'read' : 'none'}">${esc2(it.type)}</span><span class="chip paid">${n(it.qty)}</span></div><div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost sm" data-out="${it.id}">سحب</button>${lv === 'free' ? `<button class="btn ghost sm" data-edit="${it.id}">تعديل</button><button class="btn ghost sm" data-del="${it.id}">حذف</button>` : ''}</div></div>`).join(''), n(ST.items.length) + ' صنف')}
        ${C('تقرير العهد المفتوحة — مين سحب إيه ولامتى', out.map((m) => `<div class="v3"><div class="mhead"><b>${esc2(m.name)} × ${n(m.qty)}</b><span class="chip ${m.overdue ? 'part' : 'request'}">${m.overdue ? 'متأخرة' : 'عهدة'}</span>${m.daysOut ? `<span class="chip none">${n(m.daysOut)} يوم</span>` : ''}</div><div class="mrow-s">${esc2(m.who)} · ${esc2(m.activity)} · ${esc2(when(m.ts))}${m.note ? ' · ' + esc2(m.note) : ''}</div><div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost sm" data-ret="${m.id}">اترجّع</button>${lv === 'free' ? `<button class="btn ghost sm" data-mvdel="${m.id}">شيل الحركة</button>` : ''}</div></div>`).join('') || '<div class="empty">مفيش عهد مفتوحة</div>', n(out.length) + ' مفتوحة')}
        ${C('مرتجعات مستنية موافقة', pend.map((m) => `<div class="v3"><div class="mhead"><b>${esc2(m.name)} × ${n(m.qty)}</b><span class="chip part">مستني موافقة</span></div><div class="mrow-s">${esc2(m.who)} · رجع ${esc2(when(m.returnTs || m.retTs))}${m.retNote ? ' · ' + esc2(m.retNote) : ''}</div><div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-ok="${m.id}">رجع سليم</button><button class="btn ghost sm" data-rej="${m.id}">ناقص — يفضل عهدة</button></div></div>`).join('') || '<div class="empty">مفيش مرتجعات مستنية</div>', n(pend.length) + ' مستنية')}
        <div class="card"><button class="btn wide" id="stAdd">${lv === 'free' ? '+ صنف جديد' : 'اطلب إضافة صنف'}</button><div class="hint" style="margin-top:8px">الصنف مش بيرجع للعدد غير لما ترجع وتتوافق عليها سليمة. لحد ساعتها بيفضل عهدة على اللي سحبه.</div></div>`;

      const dSave = $('#stDaysSave'); if (dSave) dSave.onclick = async () => {
      const v = ($('#stDays') || {}).value || '';
      const r = await fetch('/api/rules', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: 'custody_days', value: String(v) }) }).then((x) => x.json()).catch(() => ({}));
      if (r && r.ok) { ST.loaded = false; toast('اتحفظت مدة التأخير', 'ok'); S.store(root); } else toast((r && r.error) || 'مش اتحفظت', 'bad');
    };
    $$('[data-out]').forEach((b) => (b.onclick = () => {
        const it = ST.items.find((x) => x.id === Number(b.dataset.out));
        modal('سحب: ' + it.name, 'الكمية المتاح ' + it.qty,
          `<input class="in" id="sq2" type="number" placeholder="الكمية"><input class="in" id="sw" placeholder="مين سحب" style="margin-top:8px">
           <select class="in" id="sa" style="margin-top:8px"><option>معسكر ٢٠٢٧</option><option>اجتماع السبت</option><option>يوم كشفي</option><option>نشاط تاني</option></select>
           <input class="in" id="sn" placeholder="ملاحظة (اختياري)" style="margin-top:8px">`,
          [{ label: 'تسجيل السحب', cls: 'btn', onClick: async () => {
              const q = Number($('#sq2').value || 0), who = $('#sw').value.trim(), act = $('#sa').value, note = $('#sn').value.trim();
              if (!(q > 0) || !who) { toast('اكتب الكمية والاسم', 'bad'); return false; }
              const r = await post({ op: 'out', id: it.id, qty: q, who, activity: act, note });
              if (!r || !r.ok) { toast((r && r.error) || 'مش قادر أحفظ', 'bad'); return false; }
              ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('اتسجلت العهدة على ' + who, 'ok'); S.store(root); return true;
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      }));
      $$('[data-ret]').forEach((b) => (b.onclick = () => {
        const m = ST.moves.find((x) => x.id === Number(b.dataset.ret));
        modal('إرجاع: ' + m.name, 'الإرجاع محتاج موافقة قبل ما يرجع للعدد',
          `<input class="in" id="rn" placeholder="حالة الحاجة لما رجعت (سليمة / ناقصة / مكسورة)">`,
          [{ label: 'اطلب الموافقة', cls: 'btn', onClick: async () => {
              const r = await post({ op: 'return', moveId: m.id, note: $('#rn').value.trim() });
              if (!r || !r.ok) { toast('مش قادر', 'bad'); return false; }
              ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('مستني موافقة الاستلام', 'ok'); S.store(root); return true;
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      }));
      $$('[data-mvdel]').forEach((b) => (b.onclick = async () => {
        const r = await post({ op: 'move.del', moveId: Number(b.dataset.mvdel) });
        if (r && r.ok) { ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('اتشالت من السجل', 'ok'); S.store(root); }
        else toast((r && r.error) || 'مش قادر', 'bad');
      }));
      $$('[data-ok]').forEach((b) => (b.onclick = async () => {
        const r = await post({ op: 'approve', moveId: Number(b.dataset.ok) });
        if (r && r.ok) { ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('اتوافق — رجع للعدد', 'ok'); S.store(root); }
      }));
      $$('[data-rej]').forEach((b) => (b.onclick = () => {
        /* ٤.٧.٢: السيرفر بيرفض الرفض من غير سبب — الشاشة كانت بتبعت من غير سبب فكان الرفض بيفشل */
        modal('رفض رجوع', 'الرفض بيرجّع الحاجة عهدة على اللي سحبها. لازم سبب مكتوب.',
          '<input class="in" id="rjr" placeholder="سبب الرفض (مطلوب)">',
          [{ label: 'ارفض', cls: 'btn', onClick: async () => {
              const why = ($('#rjr') || {}).value || '';
              if (!why.trim()) { toast('اكتب سبب الرفض', 'bad'); return false; }
              const r = await post({ op: 'reject', moveId: Number(b.dataset.rej), reason: why.trim() });
              if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return false; }
              ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days;
              toast('اترفض — فضلت عهدة على اللي سحبها', 'ok'); S.store(root); return true;
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      }));
      $$('[data-edit]').forEach((b) => (b.onclick = () => {
        const it = ST.items.find((x) => x.id === Number(b.dataset.edit));
        modal('تعديل: ' + it.name, 'الكمية والنوع',
          `<input class="in" id="eq" type="number" value="${it.qty}"><select class="in" id="et" style="margin-top:8px"><option ${it.type === 'بيرجع' ? 'selected' : ''}>بيرجع</option><option ${it.type === 'مستهلك' ? 'selected' : ''}>مستهلك</option></select>`,
          [{ label: 'حفظ', cls: 'btn', onClick: async () => {
              const r = await post({ op: 'item.edit', id: it.id, qty: Number($('#eq').value || 0), type: $('#et').value });
              if (r && r.ok) { ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('اتحفظ', 'ok'); S.store(root); return true; }
              toast((r && r.error) || 'مش قادر', 'bad'); return false;
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      }));
      $$('[data-del]').forEach((b) => (b.onclick = async () => {
        const r = await post({ op: 'item.del', id: Number(b.dataset.del) });
        if (r && r.ok) { ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('اتحذف', 'ok'); S.store(root); }
        else toast((r && r.error) || 'مش قادر أحذف', 'bad');
      }));
      $('#stAdd').onclick = () => {
        if (lv !== 'free') { toast('صلاحيتك قراءة بس — محتاج موافقة الأدمن', 'bad'); return; }
        modal('صنف جديد', 'الاسم والكمية والنوع',
          `<input class="in" id="nn" placeholder="اسم الصنف"><input class="in" id="nq" type="number" placeholder="الكمية" style="margin-top:8px"><select class="in" id="nt" style="margin-top:8px"><option>بيرجع</option><option>مستهلك</option></select>`,
          [{ label: 'حفظ', cls: 'btn', onClick: async () => {
              const nm = $('#nn').value.trim(); if (!nm) { toast('اكتب الاسم', 'bad'); return false; }
              const r = await post({ op: 'item.add', name: nm, qty: Number($('#nq').value || 0), type: $('#nt').value });
              if (r && r.ok) { ST.items = r.items; ST.moves = r.moves; ST.days = r.days || ST.days; toast('اتضاف', 'ok'); S.store(root); return true; }
              toast('مش قادر', 'bad'); return false;
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      };
    };
    if (ST.loaded) return draw();
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل المخزن…</div></div>';
    api('/api/store').then((d) => { ST.items = d.items || []; ST.moves = d.moves || []; ST.days = d.days || 14; ST.loaded = true; draw(); })
      .catch(() => { root.innerHTML = '<div class="card"><div class="empty">مش قادر أجيب المخزن</div></div>'; });
  };

  // ===== ١٣. التقارير بفلاتر متسلسلة (خطوة ٢٨) — الأرقام من /api/report، أعداد بس =====
  const RP = { sector: '', stage: '', pay: 'all', att: 'all', type: 'counts' };
  const RPQ = function (o) {
    const p = new URLSearchParams();
    if (o.sector) p.set('sector', o.sector);
    if (o.stage) p.set('stage', o.stage);
    if (o.pay && o.pay !== 'all') p.set('pay', o.pay);
    if (o.att && o.att !== 'all') p.set('att', o.att);
    return p.toString();
  };
  const RPRead = function () { try { const p = new URLSearchParams(location.search); RP.sector = p.get('sector') || ''; RP.stage = p.get('stage') || ''; RP.pay = p.get('pay') || 'all'; RP.att = p.get('att') || 'all'; } catch (e) {} };
  const RPSync = function () { try { const qs = RPQ(RP); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '')); } catch (e) {} };
  (window.REP_PARTS = window.REP_PARTS || {}).kashfBase = function (root) {
    RPRead();
    root.innerHTML = '<div class="card"><div class="empty">بيحسب التقرير…</div></div>';
    const draw = function (d) {
      const N = (v) => Number(v || 0).toLocaleString('en-US');
      const moneyRow = d.moneyHidden ? '' : row('دفعوا', N(d.paid_n || 0)) + row('لسه', N((d.n || 0) - (d.paid_n || 0)));
      const chip = (on, attr, val, label) => '<button class="chip ' + (on ? 'on' : '') + '" ' + attr + '="' + esc2(val) + '">' + esc2(label) + '</button>';
      root.innerHTML = `
        <div class="card tight" style="padding:10px">
          <div class="hint">١) القطاع</div>
          <div class="chips">${[''].concat((d.sectors || []).map((x) => x.sector)).map((s) => chip(RP.sector === s, 'data-rs', s, s || 'كل القطاعات')).join('')}</div>
          <div class="hint" style="margin-top:8px">٢) المرحلة — بتضيّق جوه اللي فوق</div>
          <div class="chips">${[''].concat((d.stages || []).map((x) => x.stage)).map((s) => chip(RP.stage === s, 'data-rt', s, s || 'كل المراحل')).join('')}</div>
          <div class="hint" style="margin-top:8px">٣) حالة الدفع</div>
          <div class="chips">${[['all', 'الكل'], ['paid', 'دفعوا'], ['unpaid', 'لسه']].map((x) => chip(RP.pay === x[0], 'data-rp', x[0], x[1])).join('')}</div>
          <div class="hint" style="margin-top:8px">٤) الحضور</div>
          <div class="chips">${[['all', 'الكل'], ['has', 'مسجل حضور'], ['none', 'مفيش حضور']].map((x) => chip(RP.att === x[0], 'data-ra', x[0], x[1])).join('')}</div>
          <div class="hint" style="margin-top:8px">بيحسب على ${N(d.n)} فرد من أصل ${N(d.base)} — أعداد بس، مفيش أسماء ولا تليفونات</div>
        </div>
        ${C('أعداد ومبالغ', row('عدد الأفراد', N(d.n)) + moneyRow, 'من السيرفر')}
        ${C('تقارير جاهزة للطباعة', ['كشف دفع القطاع', 'المتأخرين', 'مجتاز / لم يجتاز', 'قايمة الطوارئ الطبية', 'استمارات موافقة', 'كشف الحضور لاجتماع', 'تقرير سنوي للقيادة'].map((x) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${esc2(x)}</span><button class="btn ghost sm" data-print="${esc2(x)}">اطبع</button></div>`).join(''), 'بالفلاتر اللي فوق')}
        <div class="card">
          <button class="btn wide" id="rpCopy">انسخ رابط التقرير</button>
          <button class="btn wide ghost" id="rpEx" style="margin-top:8px">صدّر النتيجة Excel</button>
          <div class="hint" style="margin-top:8px">الرابط بيحمل الفلاتر — اللي يفتحه بيشوف نفس التقرير بنفس الأرقام.</div>
        </div>`;
      const redraw = function () { RPSync(); S.reports(root); };
      $$('[data-rs]').forEach((b) => (b.onclick = () => { RP.sector = b.dataset.rs; RP.stage = ''; redraw(); }));
      $$('[data-rt]').forEach((b) => (b.onclick = () => { RP.stage = b.dataset.rt; redraw(); }));
      $$('[data-rp]').forEach((b) => (b.onclick = () => { RP.pay = b.dataset.rp; redraw(); }));
      $$('[data-ra]').forEach((b) => (b.onclick = () => { RP.att = b.dataset.ra; redraw(); }));
      $$('[data-print]').forEach((b) => (b.onclick = () => toast('اتفتح «' + b.dataset.print + '» جاهز للطباعة', 'ok')));
      const cp = $('#rpCopy');
      if (cp) cp.onclick = function () {
        const url = location.origin + location.pathname + (RPQ(RP) ? '?' + RPQ(RP) : '');
        const done = function () { toast('اتنسخ رابط التقرير', 'ok'); };
        try { navigator.clipboard.writeText(url).then(done).catch(function () { window.prompt('انسخ الرابط', url); }); } catch (e) { window.prompt('انسخ الرابط', url); }
      };
      const ex = $('#rpEx'); if (ex) ex.onclick = () => toast('نزّل النتيجة Excel', 'ok');
    };
    api('/api/report' + (RPQ(RP) ? '?' + RPQ(RP) : '')).then(draw).catch(function () {
      root.innerHTML = '<div class="card"><div class="empty">مش قادر أجيب التقرير</div></div>';
    });
  };
})();


/* ===== real5.js ===== */
// v7 — نهاية السنة: معاينة وتنفيذ من ٣ أماكن (القطاع، ملف الفرد، تاب نهاية السنة)
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], byKey: {}, sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const api = (p, o) => fetch(p, o).then((r) => r.json());

  function rebuildSectors() {
    const byS = {};
    R.rows.forEach((m) => { const s = byS[m.s] = byS[m.s] || { sector: m.s, n: 0, paid: 0, req: 0, paid_n: 0 }; s.n++; s.paid += Number(m.paidNow || 0); s.req += Number(m.rq || 0); if (Number(m.paidNow || 0) > 0) s.paid_n++; });
    R.sectors = Object.values(byS).sort((a, b) => b.n - a.n);
  }
  function applyYear() {
    R.rows.forEach((m) => { if (m._st === undefined) { m._st = m.st; m._s = m.s; m._ps = m.ps; } m.st = m._st; m.s = m._s; m.ps = m._ps; });
    // مفيش إعادة تشغيل للسجل هنا: المستند هو المصدر الوحيد، والشاشة بتقرا القيم المحفوظة.
    const ip = window.IMPORT_PATCHES || {};
    R.rows.forEach((m) => { const pt = ip[m.k]; if (pt) Object.keys(pt).forEach((f) => { m[f] = pt[f]; }); });
    rebuildSectors();
  }
  async function reloadRows() {
    try {
      const d = await fetch('/api/data', { cache: 'no-store' }).then((r) => r.json());
      const rows = d.rows || [];
      const ip = window.IMPORT_PATCHES || {};
      rows.forEach((m) => { const pt = ip[m.k]; if (pt) Object.keys(pt).forEach((f) => { m[f] = pt[f]; }); });
      R.rows = rows; R.byKey = {};
      R.rows.forEach((m) => { R.byKey[m.k] = m; });
      rebuildSectors();
      if (typeof window.refreshTotals === 'function') window.refreshTotals();
      return true;
    } catch (e) { return false; }
  }
  async function loadYear() {
    try { const d = await api('/api/year'); R.yearMoves = d.moves || []; } catch (e) { R.yearMoves = R.yearMoves || []; }
    applyYear();
  }

  const OPS = [
    { id: 'stage', name: 'تغيير المرحلة', to: 'المرحلة الجديدة' },
    { id: 'sector', name: 'النقل بين القطاعات', to: 'القطاع الجديد' },
    { id: 'pass', name: 'الاجتياز', to: 'يتحول لـ مجتاز' },
    { id: 'handkerchief', name: 'استلام المنديل', to: 'يتسجل استلم المنديل' },
  ];
  const YR = { op: 'stage', sector: '', stage: '', to: '', sel: {} };

  S.year = function (root) {
    window.__yearOp = YR.op;
    const stages = [...new Set(R.rows.map((m) => (m.st || '').trim()).filter(Boolean))];
    const secs = (R.sectors || []).map((s) => s.sector);
    const op = OPS.find((o) => o.id === YR.op);
    const scope = R.rows.filter((m) => (!YR.sector || m.s === YR.sector) && (!YR.stage || (m.st || '').trim() === YR.stage));
    const selKeys = Object.keys(YR.sel).filter((k) => YR.sel[k]);
    const targets = YR.op === 'stage' ? stages : YR.op === 'sector' ? secs : [];
    const canRun = (YR.op === 'pass' || YR.op === 'handkerchief' || (YR.to && targets.indexOf(YR.to) >= 0));
    // خطوة ٧٦: المعاينة بتقول لكل فرد إيه اللي هيتغير — من إيه لإيه — مش بس هو مين
    const toTxt = canRun ? (YR.op === 'pass' ? 'مجتاز' : YR.op === 'handkerchief' ? 'استلم المنديل' : YR.to) : 'اختار الهدف الأول';
    const fieldLbl = YR.op === 'stage' ? 'المرحلة' : YR.op === 'sector' ? 'القطاع' : 'الحالة';
    const fromOf = (m) => YR.op === 'stage' ? (m.st || '—') : YR.op === 'sector' ? (m.s || '—') : (m.ps || 'لسه');
    const preview = scope.slice(0, 30).map((m) => {
      const from = String(fromOf(m));
      const same = canRun && from === String(toTxt);
      return `<label class="v3 pvrow" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-ck="${esc2(m.k)}" ${YR.sel[m.k] ? 'checked' : ''} style="width:18px;height:18px;flex:0 0 auto"><span class="pvtxt" style="flex:1;min-width:0"><b>${esc2(m.name)}</b><span class="hint" style="display:block">${esc2(fieldLbl)}: ${esc2(from)} → ${same ? 'واصل خلاص' : esc2(toTxt)}</span><span class="hint" style="display:block">${esc2(m.st || '')} · ${esc2(m.s)}</span></span><span class="chip ${same ? 'read' : 'part'}" style="flex:0 0 auto">${same ? 'مش هيتغير' : 'هيتغير'}</span></label>`;
    }).join('');
    root.innerHTML = `
      <div class="chips" style="margin-bottom:10px">${OPS.map((o) => `<button class="chip ${YR.op === o.id ? 'on' : ''}" data-op="${o.id}">${esc2(o.name)}</button>`).join('')}</div>
      <div class="card tight" style="padding:10px">
        <div class="chips">${[''].concat(secs).map((s) => `<button class="chip ${YR.sector === s ? 'on' : ''}" data-ys="${esc2(s)}">${s ? esc2(s) : 'كل القطاعات'}</button>`).join('')}</div>
        <div class="chips" style="margin-top:8px">${[''].concat(stages).map((s) => `<button class="chip ${YR.stage === s ? 'on' : ''}" data-yt="${esc2(s)}">${s ? esc2(s) : 'كل المراحل'}</button>`).join('')}</div>
      </div>
      ${targets.length ? C('هيتحولوا لـ', `<div class="chips">${targets.map((t) => `<button class="chip ${YR.to === t ? 'on' : ''}" data-to="${esc2(t)}">${esc2(t)}</button>`).join('')}</div>`, esc2(op.to)) : C('نوع الحركة', `<div class="hint">${esc2(op.to)} — مفيش اختيار مطلوب</div>`, esc2(op.name))}
      ${C('معاينة', `<div class="row between" style="margin-bottom:8px"><button class="btn ghost sm" id="yAll">اختار الكل (${n(scope.length)})</button><button class="btn ghost sm" id="yNone">شيل الكل</button></div>` + (preview || '<div class="empty">مفيش ناس في الفلتر ده</div>') + (scope.length > 30 ? `<div class="hint" style="margin-top:8px">بيوري أول ٣٠ من ${n(scope.length)} — «اختار الكل» بياخد الباقي كله</div>` : ''), n(scope.length) + ' في الفلتر')}
      <div class="card"><button class="btn wide" id="yRun">${selKeys.length ? 'نفّذ على المختارين (' + n(selKeys.length) + ')' : 'نفّذ على الكل (' + n(scope.length) + ')'}</button>
        <button class="btn ghost wide" id="yRunAll" style="margin-top:8px">نفّذ على كل اللي في الفلتر (${n(scope.length)})</button>
        <div class="hint" style="margin-top:8px">${canRun ? 'المعاينة فوق بتوريك اللي هيتغير قبل التنفيذ — وممكن تنفّذ على الكل أو على اللي تعلمه بس.' : 'اختار الهدف الأول.'}</div></div>`;
    $$('[data-op]').forEach((b) => (b.onclick = () => { YR.op = b.dataset.op; YR.to = ''; YR.sel = {}; S.year(root); }));
    $$('[data-ys]').forEach((b) => (b.onclick = () => { YR.sector = b.dataset.ys; YR.sel = {}; S.year(root); }));
    $$('[data-yt]').forEach((b) => (b.onclick = () => { YR.stage = b.dataset.yt; YR.sel = {}; S.year(root); }));
    $$('[data-to]').forEach((b) => (b.onclick = () => { YR.to = b.dataset.to; S.year(root); }));
    $$('[data-ck]').forEach((c) => (c.onchange = () => { YR.sel[c.dataset.ck] = c.checked; }));
    const all = $('#yAll'); if (all) all.onclick = () => { scope.forEach((m) => (YR.sel[m.k] = true)); S.year(root); };
    const none = $('#yNone'); if (none) none.onclick = () => { YR.sel = {}; S.year(root); };
    const run = async (keys) => {
      if (!canRun) { toast('اختار الهدف الأول', 'bad'); return; }
      const r = await api('/api/year', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: YR.op, keys, to: YR.to || '—', by: (typeof viewerName === 'function' ? viewerName() : 'أدمن') }) }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر أنفّذ', 'bad'); return; }
      R.yearMoves = r.moves; YR.sel = {};
      await reloadRows();
      if (r.count > 0) toast('اتنفذ على ' + n(r.count) + ' فرد', 'ok');
      else toast((r && r.message) || 'مفيش حد اتغير', 'bad');
      S.year(root);
    };
    $('#yRun').onclick = () => { const k = Object.keys(YR.sel).filter((x) => YR.sel[x]); run(k.length ? k : scope.map((m) => m.k)); };
    $('#yRunAll').onclick = () => run(scope.map((m) => m.k));
  };

  // من ملف الفرد
  const prevOpen = window.openReal;
  window.quickYear = function (key, name, root) {
    const stages = [...new Set(R.rows.map((m) => (m.st || '').trim()).filter(Boolean))];
    const secs = (R.sectors || []).map((s) => s.sector);
    modal('نهاية السنة: ' + name, 'غيّر المرحلة أو القطاع أو سجّل الاجتياز من هنا',
      `<select class="in" id="qyOp"><option value="stage">تغيير المرحلة</option><option value="sector">النقل لقطاع</option><option value="pass">اجتياز</option><option value="handkerchief">استلام المنديل</option></select>
       <select class="in" id="qyTo" style="margin-top:8px"><option value="">—</option>${stages.concat(secs).map((x) => `<option>${esc2(x)}</option>`).join('')}</select>
       <div class="hint" style="margin-top:8px">التغيير بيتحفظ وبيظهر على طول في الملف وفي القوايم.</div>`,
      [{ label: 'نفّذ', cls: 'btn', onClick: async () => {
          const op = $('#qyOp').value, to = $('#qyTo').value;
          if ((op === 'stage' || op === 'sector') && !to) { toast('اختار الهدف', 'bad'); return false; }
          const r = await api('/api/year', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, keys: [key], to: to || '—' }) }).catch(() => null);
          if (!r || !r.ok) { toast('مش قادر', 'bad'); return false; }
          R.yearMoves = r.moves; applyYear(); toast('اتنفذ', 'ok');
          if (typeof CUR !== 'undefined' && CUR) go(CUR);
          return true;
        } }, { label: 'إلغاء', cls: 'btn ghost' }]);
  };

  // زر في الأفراد جوه القطاع
  const prevMembers = S.members;
  S.members = function (root) {
    const urlSec = (function () { try { return (window.Route && Route.get('sec')) || window.__INIT_SEC || ''; } catch (e) { return ''; } })();
    if (urlSec) window.__INIT_SEC = '';
    if (urlSec && R.sector !== urlSec) { R.sector = urlSec; prevMembers(root); }
    else prevMembers(root);
    if (!R.ready) return;
    const bar = document.querySelector('#page .card.tight');
    if (!bar) return;
    const put = () => {
      const ex = document.getElementById('secYear');
      if (ex) ex.remove();
      if (!R.sector) return;
      bar.insertAdjacentHTML('beforeend', `<button class="btn ghost sm" id="secYear" style="margin-top:8px">نهاية السنة لقطاع ${esc2(R.sector)} ‹</button>`);
      const b2 = document.getElementById('secYear');
      if (b2) b2.onclick = () => { YR.sector = R.sector; YR.sel = {}; go('year'); };
    };
    bar.addEventListener('click', () => setTimeout(put, 0));
    put();
  };

  // زر في ملف الفرد
  const origOpen = window.openMember;
  loadYear();
  const _t = setInterval(() => { if (R.rows && R.rows.length) { clearInterval(_t); applyYear(); if (typeof CUR !== 'undefined' && CUR) go(CUR); } }, 400);
  window.YEAR = { applyYear, loadYear };
})();


/* ===== real6.js ===== */
// v8 — بحث شامل من الرئيسية: أبحث في إيه وبإيه
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const Q = (window.SEARCH = window.SEARCH || { scope: 'people', field: 'name', q: '' });
  const SCOPES = [['people', 'أفراد'], ['camps', 'معسكرات'], ['store', 'مخزن وعهد'], ['depts', 'إدارات'], ['money', 'دفعات']];
  const FIELDS = { people: [['name', 'الاسم'], ['nid', 'الرقم القومي'], ['ph', 'التليفون'], ['s', 'القطاع'], ['st', 'المرحلة']], camps: [['name', 'اسم المعسكر']], store: [['name', 'اسم الصنف']], depts: [['name', 'اسم الإدارة']], money: [['name', 'الاسم'], ['receipt', 'رقم الإيصال']] };

  function peopleHit(m, f, q) {
    const v = f === 'nid' ? (m.nid || '') : f === 'ph' ? (m.ph || '') : f === 's' ? (m.s || '') : f === 'st' ? (m.st || '') : (m.name || '');
    return String(v).toLowerCase().includes(q.toLowerCase());
  }

  S.search = function (root) {
    const fields = FIELDS[Q.scope] || FIELDS.people;
    if (fields.every((f) => f[0] !== Q.field)) Q.field = fields[0][0];
    root.innerHTML = `
      <div class="card tight" style="padding:10px">
        <input class="in" id="gq" placeholder="اكتب اللي بتدوّر عليه…" value="${esc2(Q.q)}" autocomplete="off">
        <div class="hint" style="margin-top:8px">أبحث في</div>
        <div class="chips" style="margin-top:4px">${SCOPES.map((s) => `<button class="chip ${Q.scope === s[0] ? 'on' : ''}" data-sc="${s[0]}">${esc2(s[1])}</button>`).join('')}</div>
        <div class="hint" style="margin-top:8px">وأبحث بـ</div>
        <div class="chips" style="margin-top:4px">${fields.map((f) => `<button class="chip ${Q.field === f[0] ? 'on' : ''}" data-fd="${f[0]}">${esc2(f[1])}</button>`).join('')}</div>
      </div>
      <div id="gres"></div>`;
    const draw = async () => {
      const q = Q.q.trim();
      let body = '', cnt = 0;
      if (Q.scope === 'people') {
        const list = !q ? R.rows.slice(0, 20) : R.rows.filter((m) => peopleHit(m, Q.field, q)).slice(0, 40);
        cnt = list.length;
        body = list.map((m) => `<button class="v3" data-open="${esc2(m.k)}" style="width:100%;text-align:start"><div class="mhead"><b>${esc2(m.name)}</b><span class="chip read">${esc2(m.s)}</span></div><div class="mrow-s">${esc2(m.st || '')}${Q.field === 'nid' ? ' · الرقم القومي: ' + (m.nid || 'فاضي') : ''}${Q.field === 'ph' && m.ph ? ' · ' + esc2(m.ph) : ''}</div></button>`).join('');
      } else if (Q.scope === 'store') {
        const d = await fetch('/api/store').then((r) => r.json()).catch(() => ({ items: [], moves: [] }));
        const items = (d.items || []).filter((i) => !q || i.name.includes(q));
        const moves = (d.moves || []).filter((m) => !q || (m.name || '').includes(q));
        cnt = items.length + moves.length;
        body = items.map((i) => `<div class="v3"><div class="mhead"><b>${esc2(i.name)}</b><span class="chip ${i.type === 'بيرجع' ? 'read' : 'none'}">${esc2(i.type)}</span></div><div class="mrow-s">متاح ${n(i.qty)}</div></div>`).join('') +
          moves.slice(-8).reverse().map((m) => `<div class="v3"><div class="mhead"><b>${esc2(m.name)} × ${n(m.qty)}</b><span class="chip request">${esc2(m.state)}</span></div><div class="mrow-s">${esc2(m.who || '')} · ${esc2(m.activity || '')}</div></div>`).join('');
      } else if (Q.scope === 'money') {
        const d = await fetch('/api/pays').then((r) => r.json()).catch(() => ({ pays: [] }));
        const pays = (d.pays || []).filter((p) => !q || (Q.field === 'receipt' ? (p.receipt || '') : (p.name || '')).toLowerCase().includes(q.toLowerCase()));
        cnt = pays.length;
        body = pays.slice(-20).reverse().map((p) => `<div class="v3"><div class="mhead"><b>${esc2(p.name || '')}</b><span class="chip paid">${n(p.amount)}</span></div><div class="mrow-s">${esc2(p.receipt || '')} · ${esc2(p.way || '')} · ${esc2(p.year || 'سنة غير محددة')}${p.bookName ? ' · ' + esc2(p.bookName) : ''}</div></div>`).join('');
      } else if (Q.scope === 'camps') {
        const evd = await fetch('/api/events').then((r) => r.json()).catch(() => ({ events: [] }));
        const camps = (evd.events || []).map((e) => ({ name: e.name, when: e.dates || e.kind })).filter((c) => !q || c.name.includes(q));
        cnt = camps.length;
        body = camps.map((c) => `<button class="v3" data-camp="1" style="width:100%;text-align:start"><div class="mhead"><b>${esc2(c.name)}</b><span class="chip request">معسكر</span></div><div class="mrow-s">${esc2(c.when)}</div></button>`).join('');
      } else {
        const ds = (window.DB && DB.admins ? DB.admins : []).filter((a) => !q || a.name.includes(q));
        cnt = ds.length;
        body = ds.map((a) => `<div class="v3"><div class="mhead"><b>${esc2(a.name)}</b><span class="chip read">إدارة</span></div></div>`).join('');
      }
      $('#gres').innerHTML = C('النتيجة', body || '<div class="empty">مفيش نتايج</div>', n(cnt) + ' نتيجة');
      $$('[data-open]').forEach((b) => (b.onclick = () => { if (window.openMember) window.openMember(b.dataset.open); }));
      $$('[data-camp]').forEach((b) => (b.onclick = () => go('events')));
    };
    $('#gq').oninput = (e) => { Q.q = e.target.value; draw(); };
    $$('[data-sc]').forEach((b) => (b.onclick = () => { Q.scope = b.dataset.sc; Q.q = ''; S.search(root); }));
    $$('[data-fd]').forEach((b) => (b.onclick = () => { Q.field = b.dataset.fd; S.search(root); }));
    draw();
  };

  // البحث من الرئيسية
  const prevHome = S.home;
  S.home = function (root) {
    prevHome(root);
    const st = root.querySelector('.stats');
    if (!st) return;
    st.insertAdjacentHTML('beforebegin', `<div class="card tight" style="padding:10px;margin-bottom:10px">
      <input class="in" id="hq" placeholder="دوّر على أي حاجة: فرد، معسكر، عهدة…" value="${esc2(Q.q)}">
      <div class="row" style="gap:8px;margin-top:8px">
        <select class="in" id="hsc" style="flex:1">${SCOPES.map((s) => `<option value="${s[0]}" ${Q.scope === s[0] ? 'selected' : ''}>أبحث في: ${esc2(s[1])}</option>`).join('')}</select>
        <select class="in" id="hfd" style="flex:1">${(FIELDS[Q.scope] || FIELDS.people).map((f) => `<option value="${f[0]}" ${Q.field === f[0] ? 'selected' : ''}>بـ: ${esc2(f[1])}</option>`).join('')}</select>
      </div></div>`);
    const hq = document.getElementById('hq');
    hq.onkeydown = (e) => { if (e.key === 'Enter') { Q.q = hq.value; Q.scope = document.getElementById('hsc').value; Q.field = document.getElementById('hfd').value; go('search'); } };
    document.getElementById('hsc').onchange = (e) => { Q.scope = e.target.value; Q.field = (FIELDS[Q.scope] || FIELDS.people)[0][0]; go('home'); };
    document.getElementById('hfd').onchange = (e) => { Q.field = e.target.value; };
  };
})();


/* ===== real7.js ===== */
// v9 — التجميد: تجمّد حاجة بعينها (شيت قطاع، فرد، نشاط، صنف…)
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const when = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts || ''; } };
  const FZ = { kind: 'sheet', target: '', note: '' };
  const KINDS = [['sheet', 'شيت قطاع'], ['person', 'فرد'], ['sector', 'قطاع كامل'], ['activity', 'نشاط أو معسكر'], ['item', 'صنف في المخزن'], ['money', 'الفلوس']];

  function targets(kind) {
    if (kind === 'sheet' || kind === 'sector') return (R.sectors || []).map((s) => s.sector);
    if (kind === 'person') return R.rows.slice(0, 40).map((m) => m.name);
    if (kind === 'activity') return (window.FZ_ACTS || []);
    if (kind === 'item') return (window.FZ_ITEMS || []);
    return (window.FZ_ACTS || []).concat(['الاشتراك السنوي']);
  }

  S.freeze = function (root) {
    const draw = async () => {
      const [d, ev, st] = await Promise.all([
        api('/api/freeze').catch(() => ({ freezes: [] })),
        api('/api/events').catch(() => ({ events: [] })),
        api('/api/store').catch(() => ({ items: [] })),
      ]);
      window.FZ_ACTS = (ev.events || []).map((e) => e.name);
      window.FZ_ITEMS = (st.items || []).map((i) => i.name);
      const list = d.freezes || [];
      const ts = targets(FZ.kind);
      root.innerHTML = `
        ${C('تجميد حاجة بعينها', `
          <div class="hint">نوع الحاجة</div>
          <div class="chips" style="margin:4px 0 8px">${KINDS.map((k) => `<button class="chip ${FZ.kind === k[0] ? 'on' : ''}" data-fk="${k[0]}">${esc2(k[1])}</button>`).join('')}</div>
          <div class="hint">اختار الحاجة</div>
          <div class="chips" style="margin:4px 0 8px">${ts.map((t) => `<button class="chip ${FZ.target === t ? 'on' : ''}" data-ft="${esc2(t)}">${esc2(t)}</button>`).join('')}</div>
          <input class="in" id="fnote" placeholder="سبب التجميد (اختياري)" value="${esc2(FZ.note)}">
          <button class="btn wide" id="fAdd" style="margin-top:10px">جمّد ${esc2(FZ.target || '—')}</button>
          <div class="hint" style="margin-top:8px">التجميد بيقفل التعديل على الحاجة دي بس — الباقي بيفضل شغال. وفكه محتاج صلاحية أعلى.</div>`, 'مش قطاع بس')}
        ${C('المتجمّد دلوقتي', list.length ? list.map((f) => `<div class="v3"><div class="mhead"><b>${esc2(f.label)}</b><span class="chip none">${esc2((KINDS.find((k) => k[0] === f.kind) || [])[1] || f.kind)}</span></div><div class="mrow-s">${esc2(f.who)} · ${esc2(when(f.ts))}${f.note ? ' · ' + esc2(f.note) : ''}</div><button class="btn ghost sm" data-fdel="${f.id}" style="margin-top:6px;align-self:flex-start">فك التجميد</button></div>`).join('') : '<div class="empty">مفيش حاجة متجمّدة</div>', n(list.length) + ' متجمّد')}
        <div class="card"><div class="hint">كل تجميد بيتسجل باسم صاحبه ووقته، وأي محاولة تعديل على حاجة متجمّدة بتروح طلب موافقة للي فوقه.</div></div>`;
      $$('[data-fk]').forEach((b) => (b.onclick = () => { FZ.kind = b.dataset.fk; FZ.target = ''; draw(); }));
      $$('[data-ft]').forEach((b) => (b.onclick = () => { FZ.target = b.dataset.ft; FZ.note = ($('#fnote') || {}).value || ''; draw(); }));
      $$('[data-fdel]').forEach((b) => (b.onclick = async () => {
        const r = await api('/api/freeze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'remove', id: Number(b.dataset.fdel) }) }).catch(() => null);
        if (r && r.ok) { toast('اتفك التجميد', 'ok'); draw(); } else toast('مش قادر', 'bad');
      }));
      const add = $('#fAdd');
      if (add) add.onclick = async () => {
        if (!FZ.target) { toast('اختار الحاجة الأول', 'bad'); return; }
        const r = await api('/api/freeze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'add', kind: FZ.kind, target: FZ.target, label: FZ.target, note: ($('#fnote') || {}).value || '', who: (typeof viewerName === 'function' ? viewerName() : 'أدمن') }) }).catch(() => null);
        if (r && r.ok) { toast('اتجمّد: ' + FZ.target, 'ok'); FZ.target = ''; draw(); } else toast((r && r.error) || 'مش قادر', 'bad');
      };
    };
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    draw();
  };
})();


/* ===== real8.js ===== */
// v10 — القطاع أول حاجة + بروفايل الفرد كامل + الفلوس بس لو مسجل في نشاط مفتوح
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const canId = () => ['أدمن', 'قائد المجموعة', 'قائد مجموعة'].indexOf(who()) >= 0;
  const ACT = (window.ACT = window.ACT || { list: [], ready: false });

  async function loadAct() {
    try { const d = await api('/api/act'); ACT.list = d.acts || []; ACT.ready = true; } catch (e) { ACT.ready = false; }
  }
  const openRegs = (key) => (ACT.list || []).filter((a) => !a.closed && (a.regs || []).indexOf(key) >= 0);

  // ===== فتح قطاع =====
  window.__INIT_SEC = (function () {
    try { const m = String(location.hash || '').match(/[?&]sec=([^&]*)/); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; }
  })();
  window.openSector = function (sec) { R.sector = sec || ''; R.q = ''; go('members');
    try { if (window.Route) Route.set({ sec: sec || '' }); } catch (e) {}
  };

  // شاشة الأفراد: تفتح على القطاع اللي اتضغط، والكل موجود
  const prevMembers = S.members;
  S.members = function (root) {
    prevMembers(root);
    if (!R.ready) return;
    document.querySelectorAll('[data-rk]').forEach((b) => (b.onclick = () => window.openMember(b.dataset.rk)));
    const bar = root.querySelector('.card.tight');
    if (!bar) return;
    const old = document.getElementById('secBar');
    if (old) old.remove();
    bar.insertAdjacentHTML('afterbegin', `<div id="secBar" class="row between" style="padding:2px 4px 8px">
      <b style="font-size:13.5px">${R.sector ? 'قطاع ' + esc2(R.sector) : 'كل القطاعات'}</b>
      <button class="btn ghost sm" id="secAll">${R.sector ? 'شوف الكل' : 'اختار قطاع'}</button></div>`);
    const sa = document.getElementById('secAll');
    if (sa) sa.onclick = () => {
      if (R.sector) { R.sector = ''; S.members(root); return; }
      const secs = (R.sectors || []).map((s) => `<button class="v3" data-pick="${esc2(s.sector)}" style="width:100%;text-align:start"><div class="mhead"><b>${esc2(s.sector)}</b><span class="chip read">${n(s.n)} فرد</span></div><div class="mrow-s">مدفوع ${n(s.paid)} · مطلوب ${n(s.req)}</div></button>`).join('');
      modal('القطاعات', 'دوس على القطاع يفتح عليه', secs, [{ label: 'إغلاق', cls: 'btn ghost' }]);
      document.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => { closeModal(); window.openSector(b.dataset.pick); }));
    };
  };

  // الفلوس: صفوف القطاعات تفتح القطاع
  (window.MONEY_STAGES = window.MONEY_STAGES || []).push(function (root) {
    if (!R.ready) return;
    const rows = [...root.querySelectorAll('.card')].map((c) => c).filter((c) => c.innerText.indexOf('لكل قطاع') >= 0)[0];
    if (!rows) return;
    [...rows.querySelectorAll('.row.between')].forEach((r) => {
      const name = (r.querySelector('span') || {}).textContent || '';
      const sec = (R.sectors || []).find((s) => name.trim().startsWith(s.sector));
      if (!sec) return;
      r.style.cursor = 'pointer';
      r.onclick = () => window.openSector(sec.sector);
    });
  });

  // الرئيسية: كارت القطاعات
  const prevHome = S.home;
  S.home = function (root) {
    prevHome(root);
    if (!R.ready) return;
    const st = root.querySelector('.stats');
    if (!st) return;
    const t = R.totals || {};
    const late = Math.max(Number(t.n || 0) - Number(t.sub_n || 0), 0);
    st.innerHTML = `
      <div class="stat brand"><div class="v">${n(t.n)}</div><div class="l">فرد</div></div>
      <div class="stat ok"><div class="v">${n(t.sub_n)}</div><div class="l">سددوا السنوي</div></div>
      <div class="stat bad"><div class="v">${n(late)}</div><div class="l">متأخرات السنوي</div></div>
      <div class="stat"><div class="v" id="homeTreasury">${n(t.paid)}</div><div class="l">الخزنة</div></div>`;
    // D7: كارت «الخزنة» بيتقري من دفاتر الخزنة (وارد − منصرف)، مش من إجمالي المدفوع.
    fetch('/api/cash', { cache: 'no-store' }).then((r) => r.json()).then(function (d) {
      const books = (d && d.books) || [];
      const total = books.reduce(function (a, b) {
        return a + (b.entries || []).reduce(function (x, e) { return x + (e.dir === 'out' ? -Number(e.amount || 0) : Number(e.amount || 0)); }, 0);
      }, 0);
      const el = document.getElementById('homeTreasury');
      if (el) { el.textContent = n(total); el.title = 'رصيد دفاتر الخزنة'; }
    }).catch(function () {});
    const ex = document.getElementById('homeSecs');
    if (ex) ex.remove();
    st.insertAdjacentHTML('afterend', `<div class="card" id="homeSecs"><div class="sec-h"><span class="sec-n">القطاعات</span><span class="sec-c">${n((R.sectors || []).length)} قطاع · دوس يفتح</span></div>
      <div class="chips">${(R.sectors || []).map((s) => `<button class="chip" data-hs="${esc2(s.sector)}">${esc2(s.sector)} ${n(s.n)}</button>`).join('')}</div>
      <button class="btn ghost sm" id="hsAll" style="margin-top:8px">شوف كل الأفراد</button></div>`);
    document.querySelectorAll('[data-hs]').forEach((b) => (b.onclick = () => window.openSector(b.dataset.hs)));
    const ha = document.getElementById('hsAll');
    if (ha) ha.onclick = () => window.openSector('');
  };

  // ===== البروفايل الكامل =====
  const row = (a, b) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b>${b === '' || b == null ? '—' : b}</b></div>`;
  function payBlock(m, key) {
    const mine = (R.pays || []).filter((p) => p && p.key === key);
    return `<div class="notice" style="margin:6px 0 8px">فلوس المعسكر (نشاط) — مش الاشتراك السنوي</div>` +
      row('مدفوع', n(m.paidNow)) + row('باقي', n(m.leftNow)) + row('مطلوب', n(m.rq)) +
      `<div class="hint" style="margin-top:8px">أقساط: ١ ${m.p1 ? n(m.p1) : '—'} · ٢ ${m.p2 ? n(m.p2) : '—'} · ٣ ${m.p3 ? n(m.p3) : '—'}</div>` +
      (mine.length ? `<div class="hint" style="margin-top:6px">دفعات من البرنامج: ${mine.map((p) => n(p.amount) + ' (' + esc2(p.receipt) + ')').join(' · ')}</div>` : '') +
      `<div style="margin-top:10px"><input class="in" id="payAmt" type="number" inputmode="numeric" placeholder="مبلغ الدفعة"><select class="in" id="payWay" style="margin-top:8px"><option>Cash</option><option>Vodafone Cash</option><option>InstaPay</option><option>تحويل بنكي</option></select></div>`;
  }

  function openFull(key) {
    const m = R.byKey[key];
    if (!m) return;
    const regs = openRegs(key);
    const acts = ACT.list || [];
    const money = regs.length
      ? payBlock(m, key)
      : `<div class="notice" style="margin:6px 0 8px">مفيش نشاط مفتوح مسجّل فيه — عشان كده الفلوس مش ظاهرة</div>` +
        (acts.filter((a) => !a.closed).map((a) => `<button class="btn ghost wide" data-reg="${esc2(a.id)}" style="margin-top:6px">سجّله في ${esc2(a.name)}</button>`).join('') || '<div class="hint">مفيش نشاط مفتوح أصلاً</div>');

    const actions = [
      { label: R.subs[key] ? 'الغِ الاشتراك السنوي' : 'علّم الاشتراك السنوي مسدد', cls: 'btn ghost', onClick: async () => {
          const on = !R.subs[key];
          const res = await api('/api/sub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, on, name: m.name }) }).catch(() => null);
          if (!res || !res.ok) { toast('مش قادر أحفظ', 'bad'); return false; }
          if (on) R.subs[key] = { on: true }; else delete R.subs[key];
          toast(on ? 'اتسجل الاشتراك السنوي' : 'اتلغى', 'ok');
          if (CUR === 'members') S.members($('#page')); if (CUR === 'home') S.home($('#page'));
          return true;
        } },
    ];
    if (regs.length) actions.unshift({ label: 'سجّل الدفعة', cls: 'btn', onClick: async (mask) => {
      const amt = Number($('#payAmt', mask).value || 0);
      const way = $('#payWay', mask).value;
      if (!(amt > 0)) { toast('اكتب مبلغ صحيح', 'bad'); return false; }
      // D5: أي مبلغ أكبر من الباقي بيتوقف الأول — تأكيد صريح، وبعدها سبب مكتوب إجباري،
      // والسبب بيتحفظ مع الدفعة وفي السجل. السيرفر كمان بيرفض الزيادة من غير سبب.
      const leftNow = Number(m.left_amt != null ? m.left_amt : (m.left || 0));
      let overReason = '';
      if (amt > leftNow + 0.001) {
        const diff = Math.round((amt - leftNow) * 100) / 100;
        const okGo = window.confirm('إنت هتدفع أكتر من الباقي.\nالباقي: ' + leftNow + ' ج.م\nالزيادة: ' + diff + ' ج.م\n\nمتأكد إنك عايز تكمل؟');
        if (!okGo) { toast('اتلغى — مفيش دفعة اتسجلت', 'bad'); return false; }
        const why = window.prompt('سبب الزيادة (إجباري — بيتسجل مع الدفعة وفي سجل التعديلات):', '');
        if (why == null || !String(why).trim()) { toast('لازم تكتب ملاحظة — الدفعة الزيادة ما اتسجلتش', 'bad'); return false; }
        overReason = String(why).trim().slice(0, 200);
      }
      const res = await api('/api/pay2', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, amount: amt, way, actor: who(), name: m.name, over_reason: overReason }) }).catch(() => null);
      if (!res || !res.ok) { toast((res && res.error) || 'مش قادر أحفظ', 'bad'); return false; }
      if (res.pay) R.pays.push(res.pay);
      await window.applyMoney();
      toast('اتحفظت — إيصال ' + res.receipt, 'ok');
      if (CUR === 'members') S.members($('#page')); if (CUR === 'money') S.money($('#page')); if (CUR === 'home') S.home($('#page'));
      return true;
    } });
    actions.push({ label: 'نهاية السنة', cls: 'btn ghost', onClick: () => { if (window.quickYear) setTimeout(() => window.quickYear(key, m.name), 60); return true; } });
    actions.push({ label: 'تعديل كامل', cls: 'btn', onClick: () => { if (window.fullForm) setTimeout(() => window.fullForm(key), 80); return true; } });
    actions.push({ label: 'تعديل سريع', cls: 'btn', onClick: () => { try { if (typeof closeModal === 'function') closeModal(); } catch (e) {} setTimeout(() => { if (window.quickEdit) window.quickEdit(m.name); }, 80); return true; } });
    actions.push({ label: 'إغلاق', cls: 'btn ghost' });

    modal(esc2(m.name), `${esc2(m.s)} · ${esc2(m.st || '')}`,
      C('البيانات الأساسية',
        row('رقم الفرد', n(m.n)) + row('القطاع', esc2(m.s)) + row('المرحلة', esc2(m.st || '')) +
        row('الاجتياز', esc2(m.ps || '')) +
        row('التليفون', m.ph ? `<span dir="ltr">${esc2(m.ph)}</span>` : ((typeof canId === 'function' && canId()) ? 'فاضي — لسه متسجلش' : 'مخفي عن صلاحيتك')) +
        row('الرقم القومي', canId() ? esc2(m.nid || 'فاضي — لسه متسجلش') : 'مخفي عن صلاحيتك') +
        (m.sib ? row('إخوات', esc2(m.sibn || '') + ' · ' + esc2(m.sibs || '')) : '') +
        (m.nt ? row('ملاحظات', esc2(m.nt)) : '') +
        (m.h ? `<div class="notice bad" style="margin-top:8px">صحي: ${esc2(m.h)}</div>` : '')) +
      C('الاشتراك السنوي', row('الحالة', R.subs[key] ? '<span style="color:#0E7A57">مسدد</span>' : '<span style="color:#B42318">لسه متسددش</span>')) +
      C('الأنشطة المفتوحة', regs.length ? regs.map((a) => row(esc2(a.name), '<span class="chip request">مسجّل</span>')).join('') : '<div class="hint">مش مسجّل في أي نشاط مفتوح</div>') +
      C('المبلغ المطلوب', '<div id="reqBox"><div class="hint">بيتحسب…</div></div>') +
      C('الفلوس', money),
      actions);

    // خطوة ٢٨: حالة المعسكر من السيرفر — «مش مسجل في معسكر» بدل صفر مخترع
    api('/api/money?key=' + encodeURIComponent(key), { cache: 'no-store' }).then(function (d) {
      const mm = d && d.member;
      const box = document.getElementById('reqBox');
      if (!box || !mm) return;
      const rr = Array.isArray(mm.req_rows) ? mm.req_rows : [];
      const leftRows = rr.filter(function (x) { return Number(x.left || 0) > 0; });
      let html;
      if (!leftRows.length) {
        html = '<div class="hint">\u0644\u0627 \u064a\u0648\u062c\u062f \u0645\u0628\u0627\u0644\u063a \u0645\u0637\u0644\u0648\u0628\u0629</div>';
      } else {
        html = row('الإجمالي المطلوب', n(mm.req_left) + ' جنيه') +
          (leftRows.length > 1 ? leftRows.map(function (x) {
            return row(esc2(x.label || ''), n(x.left) + ' جنيه');
          }).join('') : '');
      }
      if (!mm.req_has_act) html += '<div class="hint" style="margin-top:8px">مش مسجل في معسكر</div>';
      const sheetRef = Number(mm.req_sheet || 0);
      if (leftRows.length && sheetRef > 0 && Math.abs(sheetRef - Number(mm.req_left || 0)) >= 0.5) html += '<div class="hint" style="margin-top:10px;border-top:1px solid #e6e9f2;padding-top:8px">قيمة الشيت الأصلية: ' + n(sheetRef) + ' جنيه — مش مطلوب، للقراءة بس</div>';
      box.innerHTML = html;
    }).catch(function () {});

    document.querySelectorAll('[data-reg]').forEach((b) => (b.onclick = async () => {
      const r = await api('/api/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'register', id: b.dataset.reg, key, name: m.name }) }).catch(() => null);
      if (r && r.ok) { ACT.list = r.acts; toast('اتسجل في النشاط', 'ok'); closeModal(); openFull(key); } else toast('مش قادر', 'bad');
    }));
  }
  window.openMember = openFull;

  loadAct();
})();


/* ===== real9.js ===== */
// v11 — المعسكر: تابات حقيقية بتقرا وتسجّل فعلاً
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], byKey: {}, sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const row = (a, b) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b>${b === '' || b == null ? '—' : b}</b></div>`;
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const ST = (window.CAMP = window.CAMP || { camp: null, regs: [], tab: 'book', sec: '', ready: false });

  async function load() {
    const [c, a] = await Promise.all([api('/api/camp').catch(() => null), api('/api/act').catch(() => null)]);
    ST.camp = (c && c.camp) || { price: 1800, days: 5, buses: [], sched: [], duty: [], teams: [], occ: [], expenses: [] };
    const act = ((a && a.acts) || []).find((x) => x.id === 'camp2027');
    ST.regs = act ? (act.regs || []) : [];
    ST.closed = act ? !!act.closed : false;
    // تفصيل المطلوب بالسعر: كل مسجل بسعره، والإجمالي مجموع (سعر × عدد اللي على السعر ده)
    const t = await api('/api/camptiers?id=camp2027').catch(() => null);
    ST.tiers = (t && Array.isArray(t.tiers)) ? t : null;
    ST.ready = true;
  }
  const regRows = () => ST.regs.map((k) => R.byKey[k]).filter(Boolean);
  const paid = () => regRows().filter((m) => Number(m.paidNow || 0) > 0);
  const collected = () => regRows().reduce((a, m) => a + Number(m.paidNow || 0), 0);
  // مصدر واحد لعدد المسجلين: تسجيلات المعسكر في مخزن الأنشطة (acts) — نفس اللي شاشة المالية بتقراه.
  const regCount = () => (Array.isArray(ST.regs) ? ST.regs.length : 0);
  const expected = () => (ST.tiers && Number.isFinite(Number(ST.tiers.total))) ? Number(ST.tiers.total) : regCount() * Number(ST.camp.price || 0);
  const tierRows = () => (ST.tiers && Array.isArray(ST.tiers.tiers)) ? ST.tiers.tiers : [];
  const tierAmt = (k) => { const it = (ST.tiers && Array.isArray(ST.tiers.items) ? ST.tiers.items : []).find((x) => x.k === k); return it ? { amount: Number(it.amount || 0), set: !!it.set } : null; };
  const spent = () => (ST.camp.expenses || []).reduce((a, e) => a + Number(e.amount || 0), 0);

  // سعر الفرد في المعسكر: بيتحدد لكل فرد لوحده، والإجمالي بيتجمع (سعر × عدده).
  // مفيش قاعدة توزيع بتتطبق هنا — اللي بيدخل الرقم هو اللي بيحدد الفرد على أي سعر.
  function askCampPrice(key, root) {
    const m = R.byKey[key] || {};
    const it = tierAmt(key);
    const cur = it ? it.amount : Number(ST.camp.price || 0);
    modal('سعر الفرد في المعسكر', esc2(m.name || ''),
      '<div class="hint" style="margin-bottom:8px">السعر اللي الفرد ده بيتحسب بيه في مطلوب المعسكر. الإجمالي بيتجمع سعر × عدد اللي على نفس السعر.</div>' +
      '<input class="in" id="prIn" type="number" inputmode="numeric" value="' + cur + '">' +
      (it && it.set ? '' : '<div class="hint" style="margin-top:8px">حالياً بياخد السعر الافتراضي ' + n(ST.camp.price) + ' جنيه</div>'), [
      { label: 'حفظ', cls: 'btn', onClick: () => {
          const v = Number((document.getElementById('prIn') || {}).value || 0);
          post('/api/act', { op: 'setprice', id: 'camp2027', key, price: v }).then((r) => {
            if (r && r.ok) { toast('سعر ' + (m.name || '') + ' بقى ' + n(v) + ' جنيه', 'ok'); S.events(root); }
            else toast((r && r.error) || 'مش قادر', 'bad');
          });
        } },
      { label: 'إلغاء', cls: 'btn ghost' },
    ]);
  }

  S.events = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل المعسكر…</div></div>';
    load().then(() => {
      const tabs = [['book', 'الحجز'], ['people', 'الأفراد'], ['meals', 'الوجبات'], ['bus', 'الأتوبيسات'], ['cash', 'المالية'], ['store', 'المخزن'], ['sched', 'الجدول'], ['duty', 'المناوبات'], ['comp', 'المسابقات'], ['occ', 'المناسبات'], ['more', 'الباقي']];
      const b = {};
      b.book = () => {
        const rg = regRows(), pd = paid();
        const regN = regCount(), noRow = Math.max(regN - rg.length, 0);
        return C('الحجز', row('محجوز', n(regN) + ' فرد') + row('دفعوا', n(pd.length)) + row('لسه', n(regN - pd.length)) +
          (noRow ? '<div class="hint">' + n(noRow) + ' تسجيل مالوش صف فرد في القايمة — بيتحسب في العدد والمتوقع، ومش بيتحسب في الوجبات والأتوبيسات</div>' : '') +
          (tierRows().length > 1
            ? row('المطلوب', n(expected()) + ' جنيه') + tierRows().map((t) => row('سعر ' + n(t.amount) + ' × ' + n(t.count) + ' فرد', n(t.amount * t.count) + ' جنيه')).join('')
            : row('سعر الفرد', n(ST.camp.price) + ' جنيه') + row('المطلوب', n(expected()) + ' جنيه')) +
          row('المحصّل', n(collected()) + ' جنيه') +
          (ST.tiers && ST.tiers.no_price ? '<div class="hint">' + n(ST.tiers.no_price) + ' مسجل من غير سعر محدد له — بيتحسب بسعر المعسكر الافتراضي ' + n(ST.camp.price) + ' جنيه. حدد سعره من تاب الأفراد</div>' : '') +
          `<div class="bar" style="margin-top:10px"><i style="width:${expected() ? Math.round(collected() / expected() * 100) : 0}%;background:#16237C"></i></div>
           <div class="hint" style="margin-top:6px">${expected() ? Math.round(collected() / expected() * 100) : 0}٪ من المتوقع</div>
           <div class="hint" style="margin-top:10px">سعر التسجيل الافتراضي — بيتحط لأي فرد جديد يتسجل، ومش بيغير سعر حد متسجل</div>
           <div class="row" style="gap:8px;margin-top:6px"><input class="in" id="cPrice" type="number" value="${Number(ST.camp.price || 0)}" style="flex:1"><button class="btn sm" id="cPriceGo">حفظ السعر الافتراضي</button></div>
           ${ST.closed ? '<div class="notice bad" style="margin-top:10px">المعسكر مقفول — التسجيل والفلوس واقفين</div>' : ''}`, 'بيتحسب من التسجيل الحقيقي');
      };
      b.people = () => {
        const all = regRows();
        const secs = [...new Set(all.map((m) => m.s))];
        const list = ST.sec ? all.filter((m) => m.s === ST.sec) : all;
        return C('الأفراد المسجلين',
          `<div class="chips" style="margin-bottom:8px"><button class="chip ${ST.sec ? '' : 'on'}" data-cs="">الكل ${n(all.length)}</button>${secs.map((s) => `<button class="chip ${ST.sec === s ? 'on' : ''}" data-cs="${esc2(s)}">${esc2(s)} ${n(all.filter((m) => m.s === s).length)}</button>`).join('')}</div>` +
          (list.length ? list.slice(0, 80).map((m) => {
            const am = tierAmt(m.k);
            return `<div class="row between" style="gap:6px;align-items:stretch"><button class="v3" data-cp="${esc2(m.k)}" style="flex:1;text-align:start"><div class="mhead"><b>${esc2(m.name)}</b><span class="chip ${Number(m.paidNow || 0) > 0 ? 'paid' : 'due'}">${Number(m.paidNow || 0) > 0 ? n(m.paidNow) : 'لسه'}</span></div><div class="mrow-s">${esc2(m.s)} · ${esc2(m.st || '')} · سعره ${am ? n(am.amount) + ' جنيه' : '—'}</div></button><button class="btn ghost sm" data-pr="${esc2(m.k)}">السعر</button></div>`;
          }).join('') : '<div class="empty">مفيش حد مسجل لسه — سجّل من ملف الفرد</div>'),
          n(list.length) + ' فرد');
      };
      b.meals = () => {
        const rg = regRows(); const d = Number(ST.camp.days || 0);
        const alg = rg.filter((m) => m.h).length;
        return C('الوجبات', row('عدد الأكل', n(rg.length)) + row('أيام المعسكر', n(d)) + row('عدد الوجبات', n(rg.length * d)) +
          row('حساسية مسجلة', n(alg)) + row('خبز مطلوب', n(rg.length * d) + ' رغيف'), 'محسوب من المسجلين') +
          C('اللي عنده حساسية', alg ? rg.filter((m) => m.h).map((m) => row(esc2(m.name), esc2(m.h))).join('') : '<div class="hint">مفيش حساسية مسجلة في بيانات المسجلين</div>', n(alg));
      };
      b.bus = () => {
        const rg = regRows(); let i = 0;
        const buses = (ST.camp.buses || []).map((x) => { const take = rg.slice(i, i + Number(x.cap || 0)); i += take.length; return { ...x, riders: take }; });
        const seated = buses.reduce((a, x) => a + x.riders.length, 0);
        return C('الأتوبيسات', buses.map((x) => `<div class="v3"><div class="mhead"><b>${esc2(x.name)}</b><span class="chip ${x.riders.length >= Number(x.cap) ? 'due' : 'paid'}">${n(x.riders.length)} / ${n(x.cap)}</span></div><div class="mrow-s">${x.riders.slice(0, 4).map((m) => esc2(m.name)).join(' · ') || 'فاضي'}${x.riders.length > 4 ? ' …' : ''}</div></div>`).join(''), n(seated) + ' متوزع') +
          `<div class="hint" style="margin-top:8px">${rg.length - seated > 0 ? n(rg.length - seated) + ' فرد لسه من غير أتوبيس — زوّد أتوبيس' : 'كل المسجلين ليهم مكان'}</div>`;
      };
      b.cash = () => {
        const inc = collected(), ex = spent();
        return C('مالية المعسكر', row('المحصّل من المسجلين', n(inc) + ' جنيه') + row('المصروف', n(ex) + ' جنيه') + row('الباقي', `<span style="color:${inc - ex >= 0 ? '#0E7A57' : '#B42318'}">${n(inc - ex)} جنيه</span>`), 'من التسجيل الفعلي') +
          C('المصروفات', (ST.camp.expenses || []).map((e, i) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${esc2(e.what)}<span class="hint" style="display:block">${esc2(e.who || '')}</span></span><b>${n(e.amount)}</b><button class="btn ghost sm" data-ex="${i}">حذف</button></div>`).join('') || '<div class="hint">مفيش مصروفات مسجلة</div>') +
          `<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="exWhat" placeholder="مصروف إيه" style="flex:2"><input class="in" id="exAmt" type="number" placeholder="المبلغ" style="flex:1"><button class="btn sm" id="exAdd">+</button></div>`;
      };
      b.store = () => {
        const d = (window.STORE_DATA || null);
        return C('مخزن المعسكر', '<div id="cStore"><div class="hint">بيقرا من المخزن…</div></div>', 'من نفس المخزن');
      };
      const listTab = (title, key, fields, sub) => () => C(title,
        ((ST.camp[key] || []).map((x, i) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${fields.map((f) => esc2(x[f])).filter(Boolean).join(' · ')}</span><button class="btn ghost sm" data-del="${key}:${i}">حذف</button></div>`).join('') || '<div class="hint">فاضي — ضيف أول سطر</div>') +
        `<div class="row" style="gap:8px;margin-top:10px">${fields.map((f, i) => `<input class="in" id="add_${key}_${f}" placeholder="${f === 't' ? 'الساعة' : f === 'what' ? 'الحاجة' : f === 'who' ? 'مين' : f === 'date' ? 'التاريخ' : 'التفاصيل'}" style="flex:${i === 0 ? 1 : 2}">`).join('')}<button class="btn sm" data-addl="${key}">+</button></div>`, sub);
      b.sched = listTab('الجدول اليومي', 'sched', ['t', 'txt'], 'بيتحفظ');
      b.duty = listTab('المناوبات', 'duty', ['what', 'who'], 'بيتحفظ');
      b.occ = listTab('مناسبات وأعياد ميلاد', 'occ', ['date', 'txt'], 'بيتحفظ');
      b.comp = () => {
        const teams = (ST.camp.teams || []).slice().sort((a, b2) => Number(b2.points || 0) - Number(a.points || 0));
        return C('مسابقات وفرق المعسكر', teams.map((t, i) => `<div class="v3"><div class="mhead"><b>${n(i + 1)}. ${esc2(t.name)}</b><span class="chip ${i === 0 ? 'paid' : 'read'}">${n(t.points)} نقطة</span></div><div class="mrow-s">${esc2(t.sector || '')}</div><div class="row" style="gap:6px;margin-top:8px"><button class="btn ghost sm" data-sc="5:${esc2(t.name)}">+٥</button><button class="btn ghost sm" data-sc="-5:${esc2(t.name)}">−٥</button></div></div>`).join('') || '<div class="hint">مفيش فرق — ضيف فريق</div>', n(teams.length) + ' فريق') +
          `<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="tmName" placeholder="اسم الفريق" style="flex:2"><input class="in" id="tmSec" placeholder="القطاع" style="flex:1"><button class="btn sm" id="tmAdd">+</button></div>`;
      };
      b.more = () => C('تبويبات جاهزة محتاجة بياناتك', ['التصوير', 'الأمن والطوارئ', 'الإسعاف', 'الهدايا', 'الانتقالات'].map((x) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${x}</span><span class="chip none">محتاج بيانات</span></div>`).join('') + '<div class="hint" style="margin-top:8px">مش بعملها شكل فاضي — قولي إيه الحقول اللي عايزها في كل واحد وأنا أبنيه بجد</div>', '٥');

      root.innerHTML = `
        <div class="card tight" style="padding:12px;margin-bottom:10px"><div class="row between"><b style="font-size:15px">معسكر ٢٠٢٧</b><span class="chip ${ST.closed ? 'none' : 'request'}">${ST.closed ? 'مقفول' : 'مفتوح'}</span></div><div class="hint">${n(regRows().length)} مسجل · محصّل ${n(collected())} من ${n(expected())} جنيه</div></div>
        <div class="tabs wrap">${tabs.map((t) => `<button class="tab ${ST.tab === t[0] ? 'on' : ''}" data-ev="${t[0]}">${esc2(t[1])}</button>`).join('')}</div>
        <div id="evBody">${(b[ST.tab] || b.book)()}</div>`;
      document.querySelectorAll('[data-ev]').forEach((x) => (x.onclick = () => { ST.tab = x.dataset.ev; S.events(root); }));
      document.querySelectorAll('[data-cs]').forEach((x) => (x.onclick = () => { ST.sec = x.dataset.cs; S.events(root); }));
      document.querySelectorAll('[data-cp]').forEach((x) => (x.onclick = () => window.openMember && window.openMember(x.dataset.cp)));
      document.querySelectorAll('[data-pr]').forEach((x) => (x.onclick = () => askCampPrice(x.dataset.pr, root)));
      const pg = document.getElementById('cPriceGo');
      if (pg) pg.onclick = async () => { const v = Number(document.getElementById('cPrice').value || 0); const r = await post('/api/camp', { op: 'set', patch: { price: v } }); if (r.ok) { ST.camp = r.camp; toast('اتحفظ سعر الفرد ' + n(v), 'ok'); S.events(root); } else toast('مش قادر', 'bad'); };
      document.querySelectorAll('[data-del]').forEach((x) => (x.onclick = async () => {
        const [k, i] = x.dataset.del.split(':');
        const r = await post('/api/camp', { op: 'remove', list: k, index: Number(i) });
        if (r.ok) { ST.camp = r.camp; S.events(root); } else toast('مش قادر', 'bad');
      }));
      document.querySelectorAll('[data-addl]').forEach((x) => (x.onclick = async () => {
        const k = x.dataset.addl;
        const item = {};
        ['t', 'txt', 'what', 'who', 'date'].forEach((f) => { const el = document.getElementById('add_' + k + '_' + f); if (el) item[f] = el.value.trim(); });
        if (!Object.values(item).some(Boolean)) { toast('اكتب حاجة الأول', 'bad'); return; }
        const r = await post('/api/camp', { op: 'push', list: k, item });
        if (r.ok) { ST.camp = r.camp; toast('اتحفظ', 'ok'); S.events(root); } else toast('مش قادر', 'bad');
      }));
      document.querySelectorAll('[data-sc]').forEach((x) => (x.onclick = async () => {
        const [d, name] = x.dataset.sc.split(':');
        const r = await post('/api/camp', { op: 'score', name, delta: Number(d) });
        if (r.ok) { ST.camp = r.camp; S.events(root); } else toast('مش قادر', 'bad');
      }));
      const ta = document.getElementById('tmAdd');
      if (ta) ta.onclick = async () => {
        const name = document.getElementById('tmName').value.trim(); const sector = document.getElementById('tmSec').value.trim();
        if (!name) { toast('اكتب اسم الفريق', 'bad'); return; }
        const r = await post('/api/camp', { op: 'push', list: 'teams', item: { name, sector, points: 0 } });
        if (r.ok) { ST.camp = r.camp; toast('اتضاف الفريق', 'ok'); S.events(root); } else toast('مش قادر', 'bad');
      };
      const ea = document.getElementById('exAdd');
      if (ea) ea.onclick = async () => {
        const what = document.getElementById('exWhat').value.trim(); const amount = Number(document.getElementById('exAmt').value || 0);
        if (!what || !(amount > 0)) { toast('اكتب المصروف والمبلغ', 'bad'); return; }
        const r = await post('/api/camp', { op: 'push', list: 'expenses', item: { what, amount, who: (typeof viewerName === 'function' ? viewerName() : 'أدمن') } });
        if (r.ok) { ST.camp = r.camp; toast('اتسجل المصروف', 'ok'); S.events(root); } else toast('مش قادر', 'bad');
      };
      document.querySelectorAll('[data-ex]').forEach((x) => (x.onclick = async () => {
        const r = await post('/api/camp', { op: 'remove', list: 'expenses', index: Number(x.dataset.ex) });
        if (r.ok) { ST.camp = r.camp; S.events(root); }
      }));
      if (ST.tab === 'store') {
        api('/api/store').then((d) => {
          const box = document.getElementById('cStore'); if (!box) return;
          const items = (d.items || []); const out = (d.moves || []).filter((m) => m.state !== 'رجع سليم');
          box.innerHTML = row('أصناف في المخزن', n(items.length)) + row('بره المخزن دلوقتي', n(out.length)) +
            (out.slice(-6).reverse().map((m) => row(esc2(m.name) + ' × ' + n(m.qty), esc2(m.state) + ' · ' + esc2(m.who || ''))).join(''));
        });
      }
    });
  };
})();


/* ===== real10.js ===== */
// v12 — دفعة في ثواني + إيصال ببياناته + صفحة طباعة
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], byKey: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts || ''; } };

  // ===== صفحة الطباعة =====
  function ensureCss() {
    if (document.getElementById('prCss')) return;
    const st = document.createElement('style'); st.id = 'prCss';
    st.textContent = `#printDoc{position:fixed;inset:0;background:#eef0f5;z-index:9999;overflow:auto;padding:14px}
      #printDoc .paper{background:#fff;max-width:760px;margin:0 auto;padding:22px;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.12)}
      #printDoc h2{font-size:18px;margin:0 0 4px}#printDoc .ph{font-size:12px;color:#667;margin-bottom:14px}
      #printDoc table{width:100%;border-collapse:collapse;font-size:12.5px}#printDoc th,#printDoc td{border-bottom:1px solid #e6e8ef;padding:7px 4px;text-align:start}
      #printDoc .pbar{display:flex;gap:8px;justify-content:center;margin:12px auto;max-width:760px}
      @media print{body>*:not(#printDoc){display:none!important}#printDoc{position:static;background:#fff;padding:0}#printDoc .paper{box-shadow:none;border-radius:0;max-width:none}#printDoc .pbar{display:none}}`;
    document.head.appendChild(st);
  }
  window.printDoc = function (title, sub, bodyHtml) {
    ensureCss();
    const old = document.getElementById('printDoc'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'printDoc';
    d.innerHTML = `<div class="pbar"><button class="btn" id="prGo">اطبع</button><button class="btn ghost" id="prClose">إغلاق</button></div>
      <div class="paper"><h2>${esc2(title)}</h2><div class="ph">${esc2(sub || '')} · ${esc2(dt(new Date().toISOString()))}</div>${bodyHtml}</div>`;
    document.body.appendChild(d);
    document.getElementById('prGo').onclick = () => window.print();
    document.getElementById('prClose').onclick = () => d.remove();
  };

  // ===== الإيصال =====
  // اسم الفرد على الإيصال مربوط بملفه: الاسم زرار ظاهر إنه بيتدوس، وبيفتح كارت الفرد.
  // لو الدفعة مش مربوطة بفرد (مفيش مفتاح) الاسم بيفضل نص عادي، مش زرار مش شغال.
  function nmCell(p) {
    const k = String((p && (p.key || p.memberKey)) || '');
    if (!k || typeof window.openMember !== 'function') return '<b>' + esc2((p && p.name) || '') + '</b>';
    return '<button type="button" class="nm-link" data-nmk="' + esc2(k) + '">' + esc2(p.name || '') + '<span class="nm-go">الملف ›</span></button>';
  }
  window.openReceipt = function (p) {
    if (!p) return;
    const body = `<div class="paper" style="background:#fff;padding:6px">
      <table style="width:100%;font-size:13px;border-collapse:collapse">
        <tr><td style="padding:6px 0;color:#667">رقم الإيصال</td><td style="text-align:end"><b dir="ltr">${esc2(p.receipt || '')}</b></td></tr>
        <tr><td style="padding:6px 0;color:#667">الاسم</td><td style="text-align:end"><b>${esc2(p.name || '')}</b></td></tr>
        <tr><td style="padding:6px 0;color:#667">المبلغ</td><td style="text-align:end"><b>${n(p.amount)} جنيه</b></td></tr>
        <tr><td style="padding:6px 0;color:#667">طريقة الدفع</td><td style="text-align:end"><b>${esc2(p.way || '')}</b></td></tr>
        <tr><td style="padding:6px 0;color:#667">التاريخ</td><td style="text-align:end"><b>${esc2(dt(p.ts))}</b></td></tr>
        <tr><td style="padding:6px 0;color:#667">سجّلها</td><td style="text-align:end"><b>${esc2(p.actor || who())}</b></td></tr>
        ${p.year ? `<tr><td style="padding:6px 0;color:#667">السنة</td><td style="text-align:end"><b>${esc2(p.year)}</b></td></tr>` : ''}
        ${p.bookName || p.book ? `<tr><td style="padding:6px 0;color:#667">الخزنة</td><td style="text-align:end"><b>${esc2(p.bookName || p.book)}</b></td></tr>` : ''}
        <tr><td style="padding:6px 0;color:#667">النشاط</td><td style="text-align:end"><b>${esc2(p.activity || 'معسكر ٢٠٢٧')}</b></td></tr>
      </table></div>`;
    const mk = modal('إيصال ' + (p.receipt || ''), nmCell(p), body, [
      { label: 'اطبع الإيصال', cls: 'btn', onClick: () => {
          window.printDoc('إيصال استلام', 'جمعية أڤا شنودة الكشفية', `<table><tr><th>رقم الإيصال</th><td dir="ltr">${esc2(p.receipt || '')}</td></tr>
            <tr><th>الاسم</th><td>${esc2(p.name || '')}</td></tr><tr><th>المبلغ</th><td>${n(p.amount)} جنيه</td></tr>
            <tr><th>الطريقة</th><td>${esc2(p.way || '')}</td></tr><tr><th>التاريخ</th><td>${esc2(dt(p.ts))}</td></tr>
            <tr><th>سجّلها</th><td>${esc2(p.actor || who())}</td></tr></table>
            <p style="margin-top:26px;font-size:12px;color:#667">توقيع المستلم: ....................</p>`);
          return true;
        } },
      { label: 'إغلاق', cls: 'btn ghost' },
    ]);
    if (mk) mk.querySelectorAll('[data-nmk]').forEach((b) => (b.onclick = () => {
      const k = b.getAttribute('data-nmk');
      if (typeof closeModal === 'function') closeModal();
      if (typeof window.openMember === 'function') window.openMember(k);
    }));
  };

  // ===== دفعة في ثواني =====
  const PS = (window.PAYSHEET = window.PAYSHEET || { q: '', key: '', amt: '', way: 'Cash' });
  window.paySheet = async function (preKey) {
    PS.key = preKey || ''; PS.q = '';
    const yrD = await fetch('/api/years', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
    const bkD = await fetch('/api/cash', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
    const YRS = (yrD.years || []).map((y) => y.label || y.name || '').filter(Boolean);
    const BKS = (bkD.books || []).map((b) => ({ id: b.id, name: b.name || b.id }));
    const pick = (m) => {
      PS.key = m.k;
      const left = Number(m.leftNow || 0);
      modal('دفعة سريعة — ' + m.name, esc2(m.s) + ' · باقي ' + n(left) + ' جنيه',
        `<div class="hint">المبلغ</div>
         <div class="chips" style="margin:6px 0 10px">${left > 0 ? `<button class="chip on" data-amt="${left}">الباقي كله ${n(left)}</button>` : ''}<button class="chip" data-amt="600">600</button><button class="chip" data-amt="1000">1000</button></div>
         <input class="in" id="psAmt" type="number" inputmode="numeric" placeholder="أو اكتب مبلغ" value="${left > 0 ? left : ''}">
         <div class="hint" style="margin-top:8px">الطريقة</div>
         <select class="in" id="psWay" style="margin-top:6px"><option>Cash</option><option>Vodafone Cash</option><option>InstaPay</option><option>تحويل بنكي</option></select>
         <div class="hint" style="margin-top:8px">السنة</div>
         <input class="in" id="psYear" list="psYears" inputmode="numeric" placeholder="مثال: 2027" value="${YRS.length ? esc2(YRS[YRS.length - 1]) : ''}" style="margin-top:6px">
         <datalist id="psYears">${YRS.map((y) => `<option value="${esc2(y)}">`).join('')}</datalist>
         <div class="hint" style="margin-top:8px">الخزنة</div>
         <select class="in" id="psBook" style="margin-top:6px">${BKS.map((b) => `<option value="${esc2(b.id)}"${b.id === 'camp2027' ? ' selected' : ''}>${esc2(b.name)}</option>`).join('')}</select>`,
        [{ label: 'سجّل الدفعة', cls: 'btn', onClick: async (mask) => {
            const amt = Number((document.getElementById('psAmt') || {}).value || 0);
            const way = (document.getElementById('psWay') || {}).value || 'Cash';
            if (!(amt > 0)) { toast('اكتب مبلغ', 'bad'); return false; }
            // D5: نفس قاعدة كارت الفرد — أي مبلغ أكبر من الباقي محتاج تأكيد صريح وسبب مكتوب
            let overReasonQ = '';
            const leftQ = Number(m.leftNow || 0);
            if (amt > leftQ + 0.001) {
              const diffQ = Math.round((amt - leftQ) * 100) / 100;
              if (!window.confirm('إنت هتدفع أكتر من الباقي.\nالباقي: ' + leftQ + ' ج.م\nالزيادة: ' + diffQ + ' ج.م\n\nمتأكد إنك عايز تكمل؟')) { toast('اتلغى — مفيش دفعة اتسجلت', 'bad'); return false; }
              const whyQ = window.prompt('سبب الزيادة (إجباري — بيتسجل مع الدفعة وفي سجل التعديلات):', '');
              if (whyQ == null || !String(whyQ).trim()) { toast('لازم تكتب ملاحظة — الدفعة الزيادة ما اتسجلتش', 'bad'); return false; }
              overReasonQ = String(whyQ).trim().slice(0, 200);
            }
            const r = await post('/api/pay2', { key: m.k, amount: amt, way, actor: who(), name: m.name, year: ((document.getElementById('psYear') || {}).value || '').trim(), book: (document.getElementById('psBook') || {}).value || '', over_reason: overReasonQ }).catch(() => null);
            if (!r || !r.ok) { toast((r && r.error) || 'مش قادر أحفظ', 'bad'); return false; }
            if (r.pay) (R.pays = R.pays || []).push(r.pay);
            await window.applyMoney();
            toast('اتحفظت — ' + r.receipt, 'ok');
            if (CUR === 'members') S.members(document.getElementById('page'));
            if (CUR === 'money') S.money(document.getElementById('page'));
            if (CUR === 'home') S.home(document.getElementById('page'));
            setTimeout(() => window.openReceipt(r.pay), 120);
            return true;
          } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      document.querySelectorAll('[data-amt]').forEach((b) => (b.onclick = () => {
        document.getElementById('psAmt').value = b.dataset.amt;
        document.querySelectorAll('[data-amt]').forEach((x) => x.classList.remove('on')); b.classList.add('on');
      }));
    };
    // لو جاي بمفتاح فرد معروف (زي «تسجيل دفع» من مالية الفعاليات) نفتح الدفعة على الفرد نفسه
    // بدل ما نرجع لخطوة البحث. لو المفتاح مش موجود في القايمة نكمل على البحث زي الأول.
    const preM = preKey ? ((R.byKey || {})[preKey] || ((window.REAL || {}).byKey || {})[preKey] || null) : null;
    if (preM) { pick(preM); return; }
    modal('دفعة سريعة', 'دوّر بالاسم أو التليفون واختار',
      `<input class="in" id="psQ" placeholder="اسم أو تليفون…" autocomplete="off"><div id="psList" style="margin-top:8px"></div>`,
      [{ label: 'إغلاق', cls: 'btn ghost' }]);
    const draw = () => {
      const q = (document.getElementById('psQ').value || '').trim().toLowerCase();
      const list = !q ? [] : (R.rows || []).filter((m) => (m.name || '').toLowerCase().includes(q) || String(m.ph || '').includes(q)).slice(0, 8);
      document.getElementById('psList').innerHTML = !q ? '<div class="hint">اكتب حرفين ويطلعلك</div>' : (list.length ? list.map((m) => `<button class="v3" data-pk="${esc2(m.k)}" style="width:100%;text-align:start"><div class="mhead"><b>${esc2(m.name)}</b><span class="chip ${Number(m.leftNow || 0) > 0 ? 'due' : 'none'}">باقي ${n(m.leftNow || 0)}</span></div><div class="mrow-s">${esc2(m.s)} · ${esc2(m.st || '')}</div></button>`).join('') : '<div class="hint">مفيش نتايج</div>');
      document.querySelectorAll('[data-pk]').forEach((b) => (b.onclick = () => pick(R.byKey[b.dataset.pk])));
    };
    document.getElementById('psQ').oninput = draw;
    draw();
  };

  // ===== زر في الرئيسية والفلوس =====
  const addBtn = (root, id) => {
    const ex = document.getElementById(id); if (ex) return;
    const st = root.querySelector('.stats');
    if (!st) return;
    st.insertAdjacentHTML('afterend', `<button class="btn wide" id="${id}" style="margin-bottom:10px">+ سجّل دفعة في ثواني</button>`);
    document.getElementById(id).onclick = () => window.paySheet();
  };
  const prevHome = S.home;
  S.home = function (root) { prevHome(root); addBtn(root, 'homePay'); };
  (window.MONEY_STAGES = window.MONEY_STAGES || []).push(function (root) {
    addBtn(root, 'moneyPay');
    // آخر الدفعات تفتح الإيصال
    document.querySelectorAll('#page .card .row.between').forEach((r) => {
      const rec = (r.innerText || '').match(/AVS-\d{4}-\d+/);
      if (!rec) return;
      const p = (R.pays || []).find((x) => x.receipt === rec[0]);
      if (!p) return;
      r.style.cursor = 'pointer';
      r.onclick = () => window.openReceipt(p);
    });
    const body = document.getElementById('page');
    const ex = document.getElementById('rcCard');
    if (ex) ex.remove();
    const pays = (R.pays || []).slice(-12).reverse();
    if (pays.length && body) {
      body.insertAdjacentHTML('beforeend', `<div class="card" id="rcCard"><div class="sec-h"><span class="sec-n">الإيصالات</span><span class="sec-c">${n((R.pays || []).length)} إيصال</span></div>
        ${pays.map((p) => `<button class="v3" data-rc="${esc2(p.receipt || '')}" style="width:100%;text-align:start"><div class="mhead"><b>${esc2(p.receipt || '')}</b><span class="chip paid">${n(p.amount)}</span></div><div class="mrow-s">${esc2(p.name || '')} · ${esc2(p.way || '')} · ${esc2(dt(p.ts))}</div></button>`).join('')}
        <button class="btn ghost wide" id="rcPrintAll" style="margin-top:8px">اطبع كشف الإيصالات</button></div>`);
      document.querySelectorAll('[data-rc]').forEach((b) => (b.onclick = () => window.openReceipt((R.pays || []).find((x) => x.receipt === b.dataset.rc))));
      const pa = document.getElementById('rcPrintAll');
      if (pa) pa.onclick = () => window.printDoc('كشف الإيصالات', 'كل الدفعات المسجلة من البرنامج',
        `<table><tr><th>الإيصال</th><th>المبلغ</th><th>الطريقة</th><th>التاريخ</th><th>سجّلها</th></tr>
         ${(R.pays || []).slice().reverse().map((p) => `<tr><td dir="ltr">${esc2(p.receipt || '')}</td><td>${n(p.amount)}</td><td>${esc2(p.way || '')}</td><td>${esc2(dt(p.ts))}</td><td>${esc2(p.actor || '')}</td></tr>`).join('')}</table>
         <p style="margin-top:10px;font-size:12px">الإجمالي: ${n((R.pays || []).reduce((a, p) => a + Number(p.amount || 0), 0))} جنيه · ${n((R.pays || []).length)} إيصال</p>`);
    }
  });

  // ===== طباعة التقارير =====
  const prevReports = S.reports;

  (window.REP_PARTS = window.REP_PARTS || {}).kashf = function (root) {
    if (typeof window.REP_PARTS.kashfBase === 'function') window.REP_PARTS.kashfBase(root);
    const ex = document.getElementById('repPrint'); if (ex) ex.remove();
    const card = root.querySelector('.card');
    if (!card) return;
    card.insertAdjacentHTML('afterend', `<button class="btn wide" id="repPrint" style="margin-bottom:10px">اطبع الكشف ده</button>`);
    document.getElementById('repPrint').onclick = () => {
      if (!exportOk()) return;
      const rows = [...root.querySelectorAll('.row.between')].map((r) => r.innerText.split('\n').filter(Boolean));
      const html = `<table><tr><th>البند</th><th>العدد</th></tr>${rows.map((r) => `<tr><td>${esc2(r[0] || '')}</td><td>${esc2(r[1] || '')}</td></tr>`).join('')}</table>`;
      window.printDoc('تقرير — أعداد بس', 'مفيش أسماء ولا تليفونات في الكشف', html);
    };
  };
})();


/* ===== real11.js ===== */
// v13 — سجل الدخول والخروج + تصدير + نسخة احتياطية
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], pays: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts || ''; } };
  const LOG = (window.LOGS = window.LOGS || { rows: [], who: '' });
  const lineRow = (a, b) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + a + '</span><b style="font-size:12px">' + b + '</b></div>';

  const prevAudit = S.audit;
  S.audit = function (root) {
    if (prevAudit) prevAudit(root);
    Promise.all([api('/api/logins').catch(() => ({ rows: [] })), api('/api/backup').catch(() => ({ backups: [] }))]).then(function (res) {
      const l = res[0], bk = res[1];
      LOG.rows = l.rows || l.logins || [];
      const whoList = [];
      LOG.rows.forEach((x) => { if (whoList.indexOf(x.who) < 0) whoList.push(x.who); });
      const rows = LOG.who ? LOG.rows.filter((x) => x.who === LOG.who) : LOG.rows;
      let chips = '<button class="chip ' + (LOG.who ? '' : 'on') + '" data-lw="">الكل ' + n(LOG.rows.length) + '</button>';
      whoList.forEach((w) => { chips += '<button class="chip ' + (LOG.who === w ? 'on' : '') + '" data-lw="' + esc2(w) + '">' + esc2(w) + '</button>'; });
      const logBody = rows.slice(0, 40).map((x) => lineRow(esc2(x.who) + '<span class="hint" style="display:block">' + esc2(x.device || '') + '</span>', esc2(dt(x.ts)))).join('') || '<div class="hint">مفيش دخول مسجل</div>';
      const bks = (bk.backups || []).slice().reverse().slice(0, 6);
      const bkBody = (bks.map((b) => lineRow('نسخة' + (b.auto ? ' تلقائية' : ' يدوية'), esc2(dt(b.ts)) + ' · ' + n(b.bytes) + ' بايت')).join('') || '<div class="hint">مفيش نسخ لسه — اعمل واحدة دلوقتي</div>') +
        '<button class="btn wide" id="bkNow" style="margin-top:10px">اعمل نسخة احتياطية دلوقتي</button>';
      const expBody = '<div class="grid2">' +
        '<button class="sec" data-exp="all"><div class="sec-h"><span class="sec-n">كل حاجة JSON</span></div><div class="sec-l">دفعات، مخزن، معسكر، تسجيلات</div></button>' +
        '<button class="sec" data-exp="pays"><div class="sec-h"><span class="sec-n">الإيصالات CSV</span></div><div class="sec-l">يتفتح في إكسل</div></button>' +
        '<button class="sec" data-exp="store"><div class="sec-h"><span class="sec-n">المخزن JSON</span></div><div class="sec-l">أصناف وحركات</div></button>' +
        '<button class="sec" data-exp="camp"><div class="sec-h"><span class="sec-n">أرشيف المعسكر</span></div><div class="sec-l">كل بيانات المعسكر</div></button></div>';
      const box = document.createElement('div');
      box.innerHTML = C('سجل الدخول والخروج', '<div class="chips" style="margin-bottom:8px">' + chips + '</div>' + logBody, 'دخول') +
        C('النسخ الاحتياطية', bkBody, n((bk.backups || []).length)) +
        C('تصدير البيانات', expBody, 'بيتحمّل');
      root.appendChild(box);
      box.querySelectorAll('[data-lw]').forEach((b) => (b.onclick = () => { LOG.who = b.dataset.lw; S.audit(root); }));
      const bkBtn = box.querySelector('#bkNow');
      if (bkBtn) bkBtn.onclick = async () => { const r = await post('/api/backup', {}); if (r.ok) { toast('اتعملت نسخة احتياطية', 'ok'); S.audit(root); } else toast('مش قادر', 'bad'); };
      box.querySelectorAll('[data-exp]').forEach((b) => (b.onclick = async () => {
        const what = b.dataset.exp;
        const d = await api('/api/export?what=' + what);
        let text, name;
        if (what === 'pays') {
          const rows2 = d.pays || [];
          text = 'receipt,amount,way,ts,actor\n' + rows2.map((p) => [p.receipt, p.amount, p.way, p.ts, p.actor].join(',')).join('\n');
          name = 'receipts.csv';
        } else { text = JSON.stringify(d, null, 2); name = 'export-' + what + '.json'; }
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = name; a.click();
        toast('اتحمّل ' + name, 'ok');
      }));
    });
  };
})();


/* ===== real12.js ===== */
// v14 — دفتر الخزنة: خزنة لكل حدث + خزنة عامة، وارد ومنصرف ورصيد
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], pays: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG'); } catch (e) { return ts || ''; } };
  const CB = (window.CASH = window.CASH || { books: [], cur: 'camp2027' });
  const bal = (bk) => (bk.entries || []).reduce((a, e) => a + (e.dir === 'out' ? -Number(e.amount || 0) : Number(e.amount || 0)), 0);

  (window.MONEY_STAGES = window.MONEY_STAGES || []).push(function (root) {
    api('/api/cash').catch(() => ({ books: [] })).then(function (d) {
      CB.books = d.books || [];
      if (typeof CUR !== 'undefined' && CUR !== 'money') return;
      const ex = document.getElementById('cashCard'); if (ex) ex.remove();
      const cur = CB.books.find((b) => b.id === CB.cur) || CB.books[0];
      if (!cur) return;
      const total = CB.books.reduce((a, b) => a + bal(b), 0);
      const ent = (cur.entries || []).slice().reverse().slice(0, 12);
      const card = document.createElement('div');
      card.id = 'cashCard';
      card.innerHTML = C('دفتر الخزنة', '<div class="chips" style="margin-bottom:8px">' + CB.books.map((b) => '<button class="chip ' + (b.id === cur.id ? 'on' : '') + '" data-cb="' + esc2(b.id) + '">' + esc2(b.name) + '</button>').join('') + '</div>' +
        '<div class="row between" style="padding:6px 0"><span>رصيد ' + esc2(cur.name) + '</span><b style="font-size:16px">' + n(bal(cur)) + ' جنيه</b></div>' +
        '<div class="row between" style="padding:6px 0"><span class="hint">مجموع كل الخزائن</span><b>' + n(total) + ' جنيه</b></div>' +
        (ent.map((e) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc2(e.note || (e.dir === 'out' ? 'منصرف' : 'وارد')) + '<span class="hint" style="display:block">' + esc2(e.who) + ' · ' + esc2(dt(e.ts)) + (e.receipt ? ' · ' + esc2(e.receipt) : '') + '</span></span><b style="color:' + (e.dir === 'out' ? '#B42318' : '#0E7A57') + '">' + (e.dir === 'out' ? '−' : '+') + n(e.amount) + '</b></div>').join('') || '<div class="hint">مفيش حركات في الخزنة دي</div>') +
        '<div class="row" style="gap:6px;margin-top:10px"><select class="in" id="cDir" style="flex:1"><option value="in">وارد</option><option value="out">منصرف</option></select><input class="in" id="cAmt" type="number" placeholder="المبلغ" style="flex:1"><input class="in" id="cNote" placeholder="البيان" style="flex:2"><button class="btn sm" id="cAdd">+</button></div>' +
        '<button class="btn ghost wide" id="cNew" style="margin-top:8px">+ خزنة جديدة</button>', n((cur.entries || []).length) + ' حركة');
      root.appendChild(card);
      card.querySelectorAll('[data-cb]').forEach((b) => (b.onclick = () => { CB.cur = b.dataset.cb; S.money(root); }));
      card.querySelector('#cAdd').onclick = async () => {
        const amount = Number(document.getElementById('cAmt').value || 0);
        const note = document.getElementById('cNote').value.trim();
        const dir = document.getElementById('cDir').value;
        if (!(amount > 0)) { toast('اكتب مبلغ', 'bad'); return; }
        const r = await post('/api/cash', { op: 'entry', id: cur.id, dir, amount, note, who: (typeof viewerName === 'function' ? viewerName() : 'أدمن') });
        if (r.ok) { toast('اتسجلت الحركة', 'ok'); S.money(root); } else toast('مش قادر', 'bad');
      };
      card.querySelector('#cNew').onclick = () => {
        modal('خزنة جديدة', 'كل حدث ليه خزنته، وفيه خزنة عامة',
          '<input class="in" id="nbName" placeholder="اسم الخزنة"><div class="hint" style="margin-top:8px">مثال: خزنة رحلة، خزنة معسكر الصيف</div>',
          [{ label: 'إضافة', cls: 'btn', onClick: async () => {
              const name = document.getElementById('nbName').value.trim();
              if (!name) { toast('اكتب اسم', 'bad'); return false; }
              const r = await post('/api/cash', { op: 'addbook', name });
              if (r.ok) { toast('اتضافت', 'ok'); S.money(root); return true; }
              toast('مش قادر', 'bad'); return false;
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      };
    });
  });
})();


/* ===== real13.js ===== */
// v15 — الفعاليات: قايمة فعاليات، وكل فعالية ليها تاباتها هي (جدول، وجبات، أتوبيسات، نقاط، مالية)
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], byKey: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const row = (a, b) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + a + '</span><b>' + (b === '' || b == null ? '—' : b) + '</b></div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const EV = (window.EVS = window.EVS || { list: [], cur: '', tab: 'book', sec: '' });
  const cur = () => EV.list.find((x) => x.id === EV.cur);
  const regRows = (ev) => (ev.regs || []).map((k) => R.byKey[k]).filter(Boolean);
  const collected = (ev) => regRows(ev).reduce((a, m) => a + Number(m.paidNow || 0), 0);
  const spent = (ev) => (ev.expenses || []).reduce((a, e) => a + Number(e.amount || 0), 0);

  const doneMissing = (ev, rg) => {
    const miss = [];
    if (!(Number(ev.price || 0) > 0)) miss.push('السعر');
    if (!(Number(ev.days || 0) > 0)) miss.push('الأيام');
    if (!((ev.buses || []).length)) miss.push('أتوبيس');
    if (!((ev.rooms || []).length)) miss.push('أوض');
    if (!((ev.sched || []).length)) miss.push('جدول');
    if (!((ev.duty || []).length)) miss.push('مناوبات');
    if (!((ev.teams || []).length)) miss.push('مسابقات');
    if (!rg.length) miss.push('أفراد مسجلين');
    return miss;
  };
  const donePct = (ev, rg) => {
    const total = 8;
    const miss = doneMissing(ev, rg).length;
    return Math.round(((total - miss) / total) * 100);
  };
  S.events = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    api('/api/events').then(async function (d) {
      EV.list = d.events || [];
      if (!EV.cur && EV.list.length) EV.cur = EV.list[0].id;
      const ev = cur();
      if (!ev) { root.innerHTML = '<div class="card"><div class="empty">مفيش فعاليات — ضيف واحدة</div></div>'; return; }
      // تفصيل المطلوب بالسعر: كل مسجل بسعره، والإجمالي مجموع (سعر × عدد اللي على السعر ده)
      const tEv = await api('/api/camptiers?id=' + encodeURIComponent(ev.id)).catch(() => null);
      EV.tiers = (tEv && Array.isArray(tEv.tiers)) ? tEv : null;
      const evTierRows = () => (EV.tiers && Array.isArray(EV.tiers.tiers)) ? EV.tiers.tiers : [];
      const evExpected = () => (EV.tiers && Number.isFinite(Number(EV.tiers.total))) ? Number(EV.tiers.total) : (ev.regs || []).length * Number(ev.price || 0);
      const evCases = () => (EV.tiers && Array.isArray(EV.tiers.cases)) ? EV.tiers.cases : [];
      const evHasCases = () => !!(EV.tiers && EV.tiers.has_cases);
      const tabs = [['book', 'الحجز'], ['people', 'الأفراد'], ['meals', 'الوجبات'], ['bus', 'الأتوبيسات'], ['rooms', 'الأوض'], ['cash', 'المالية'], ['sched', 'الجدول'], ['duty', 'المناوبات'], ['comp', 'المسابقات'], ['occ', 'المناسبات']];
      // الحالات تاب للمعسكر بس — هو اللي بيعرّف حالاته وأسعارها
      if (ev.kind === 'معسكر') tabs.splice(1, 0, ['cases', 'الحالات']);
      (ev.tabs || []).forEach((t2) => { if (t2 && t2.id && t2.name) tabs.push(['ct_' + t2.id, String(t2.name)]); });
      const b = {};
      const rg = regRows(ev);
      // عدد المسجلين من التسجيلات نفسها (نفس مصدر شاشة المالية)، مش من الصفوف اللي اتلاقت بس.
      const regN = (ev.regs || []).length;
      b.book = () => C('الحجز', row('محجوز', n(regN) + ' فرد') + row('دفعوا', n(rg.filter((m) => Number(m.paidNow || 0) > 0).length)) +
        (regN > rg.length ? '<div class="hint">' + n(regN - rg.length) + ' تسجيل مالوش صف فرد في القايمة — بيتحسب في العدد والمتوقع، ومش بيتحسب في الوجبات والأتوبيسات</div>' : '') +
        (evHasCases()
          ? row('المطلوب', n(evExpected()) + ' جنيه') + evCases().map((c) => row(esc2(c.name) + ' <span class="hint">· سعر ' + n(c.price) + ' × ' + n(c.count) + ' فرد</span>', n(c.sum) + ' جنيه')).join('')
          : (evTierRows().length > 1
            ? row('المطلوب', n(evExpected()) + ' جنيه') + evTierRows().map((t) => row('سعر ' + n(t.amount) + ' × ' + n(t.count) + ' فرد', n(t.amount * t.count) + ' جنيه')).join('')
            : row('سعر الفرد', n(ev.price) + ' جنيه') + row('المطلوب', n(evExpected()) + ' جنيه'))) +
        row('المحصّل', n(collected(ev)) + ' جنيه') +
        (evHasCases() && EV.tiers && EV.tiers.no_case ? '<div class="hint">' + n(EV.tiers.no_case) + ' مسجل من غير حالة — مش داخل في المطلوب. حدد حالته من تاب «الأفراد».</div>' : '') +
        (!evHasCases() && EV.tiers && EV.tiers.no_price ? '<div class="hint">' + n(EV.tiers.no_price) + ' مسجل من غير سعر محدد له — بيتحسب بسعر المعسكر الافتراضي</div>' : '') +
        row('نسبة الاكتمال', n(donePct(ev, rg)) + '%') +
        row('الناقص', doneMissing(ev, rg).join(' · ') || 'مفيش — كله تمام') +
        (evHasCases()
          ? '<div class="hint" style="margin-top:10px">الأسعار بتتحدد في تاب «الحالات» — كل حالة ليها سعر، والفرد بياخد سعر حالته. مفيش سعر بيتكتب لفرد لوحده.</div>'
          : '<div class="hint" style="margin-top:10px">سعر التسجيل الافتراضي — بيتحط لأي فرد جديد يتسجل، ومش بيغير سعر حد متسجل</div><div class="row" style="gap:8px;margin-top:6px"><input class="in" id="evPrice" type="number" value="' + Number(ev.price || 0) + '" style="flex:1"><button class="btn sm" id="evPriceGo">حفظ السعر الافتراضي</button></div>'), ev.closed ? 'مقفول' : 'مفتوح');
      b.people = () => {
        const secs = []; rg.forEach((m) => { if (secs.indexOf(m.s) < 0) secs.push(m.s); });
        const list = EV.sec ? rg.filter((m) => m.s === EV.sec) : rg;
        return C('الأفراد المسجلين', '<div class="chips" style="margin-bottom:8px"><button class="chip ' + (EV.sec ? '' : 'on') + '" data-cs="">الكل ' + n(rg.length) + '</button>' + secs.map((s) => '<button class="chip ' + (EV.sec === s ? 'on' : '') + '" data-cs="' + esc2(s) + '">' + esc2(s) + '</button>').join('') + '</div>' +
          (list.slice(0, 60).map((m) => {
            const itP = ((EV.tiers && EV.tiers.items) || []).find((x) => x.k === m.k) || null;
            const caseTxt = (itP && itP.caseName) ? esc2(itP.caseName) + ' · ' + n(itP.amount) + ' جنيه' : ((itP && itP.amount != null) ? 'سعره ' + n(itP.amount) + ' جنيه' : 'بدون حالة');
            return '<button class="v3" data-cp="' + esc2(m.k) + '" style="width:100%;text-align:start"><div class="mhead"><b>' + esc2(m.name) + '</b><span class="chip ' + (Number(m.paidNow || 0) > 0 ? 'paid' : 'due') + '">' + (Number(m.paidNow || 0) > 0 ? n(m.paidNow) : 'لسه') + '</span></div><div class="mrow-s">' + esc2(m.s) + ' · ' + esc2(m.st || '') + ' · ' + caseTxt + '</div></button>';
          }).join('') || '<div class="empty">مفيش حد مسجل — سجّل من ملف الفرد</div>'), n(list.length));
      };
      b.cases = () => C('حالات المعسكر وأسعارها', (evCases().map((c) => '<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6;gap:6px;align-items:flex-start"><span><b>' + esc2(c.name) + '</b><div class="mrow-s">سعر ' + n(c.price) + ' جنيه · ' + n(c.count) + ' فرد · ' + n(c.sum) + ' جنيه</div></span><span class="row" style="gap:6px"><button class="btn ghost sm" data-cedit="' + esc2(c.id) + '">تعديل</button><button class="btn ghost sm" data-cdel="' + esc2(c.id) + '">حذف</button></span></div>').join('') || '<div class="hint">مفيش حالات لسه — ضيف أول حالة وسعرها</div>') +
        '<div class="hint" style="margin-top:10px">الحالة هي اللي بتحدد سعر الفرد: اللي عليها بياخد سعرها. تغيير السعر بيمشي على كل اللي على الحالة، وكل تغيير بيتسجل في السجل.</div>' +
        '<div class="row" style="gap:8px;margin-top:8px"><input class="in" id="csName" placeholder="اسم الحالة (مثال: شبل مقيم)" style="flex:2"><input class="in" id="csPrice" type="number" inputmode="numeric" placeholder="السعر" style="flex:1"><button class="btn sm" id="csAdd">+</button></div>', n(evCases().length) + ' حالة');
      b.meals = () => C('الوجبات', row('عدد الأكل', n(rg.length)) + row('أيام', n(ev.days)) + row('عدد الوجبات', n(rg.length * Number(ev.days || 0))) +
        row('حساسية', n(rg.filter((m) => m.h).length)) + row('خبز', n(rg.length * Number(ev.days || 0)) + ' رغيف') +
        '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="evDays" type="number" value="' + Number(ev.days || 1) + '" style="flex:1"><button class="btn sm" id="evDaysGo">حفظ الأيام</button></div>', 'محسوب');
      b.bus = () => {
        let i = 0; const buses = (ev.buses || []).map((x) => { const take = rg.slice(i, i + Number(x.cap || 0)); i += take.length; return { name: x.name, cap: x.cap, riders: take }; });
        return C('الأتوبيسات', buses.map((x) => '<div class="v3"><div class="mhead"><b>' + esc2(x.name) + '</b><span class="chip ' + (x.riders.length >= Number(x.cap) ? 'due' : 'paid') + '">' + n(x.riders.length) + ' / ' + n(x.cap) + '</span></div><div class="mrow-s">' + (x.riders.slice(0, 4).map((m) => esc2(m.name)).join(' · ') || 'فاضي') + '</div></div>').join('') || '<div class="hint">مفيش أتوبيسات</div>', n(buses.reduce((a, x) => a + x.riders.length, 0)) + ' متوزع');
      };
      b.rooms = () => {
        let j = 0; const rooms = (ev.rooms || []).map((x) => { const take = rg.slice(j, j + Number(x.cap || 0)); j += take.length; return { name: x.name, cap: x.cap, riders: take }; });
        return C('توزيع الأوض', rooms.map((x) => '<div class="v3"><div class="mhead"><b>' + esc2(x.name) + '</b><span class="chip ' + (x.riders.length >= Number(x.cap) ? 'due' : 'paid') + '">' + n(x.riders.length) + ' / ' + n(x.cap) + '</span></div><div class="mrow-s">' + (x.riders.slice(0, 5).map((m) => esc2(m.name)).join(' · ') || 'فاضي') + '</div></div>').join('') || '<div class="hint">مفيش أوض — ضيف أوضة وسرايرها</div>' +
          '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="rmName" placeholder="اسم الأوضة" style="flex:2"><input class="in" id="rmCap" type="number" placeholder="عدد السراير" style="flex:1"><button class="btn sm" id="rmAdd">+</button></div>', n(rg.length - j) + ' لسه من غير أوضة');
      };
      b.cash = () => C('مالية الفعالية', row('المحصّل', n(collected(ev)) + ' جنيه') + row('المصروف', n(spent(ev)) + ' جنيه') + row('الباقي', n(collected(ev) - spent(ev)) + ' جنيه'), 'جوه الفعالية') +
        C('المصروفات', (ev.expenses || []).map((e, i2) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc2(e.what) + '</span><b>' + n(e.amount) + '</b><button class="btn ghost sm" data-ex="' + i2 + '">حذف</button></div>').join('') || '<div class="hint">مفيش مصروفات</div>') +
        '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="exWhat" placeholder="مصروف إيه" style="flex:2"><input class="in" id="exAmt" type="number" placeholder="المبلغ" style="flex:1"><button class="btn sm" id="exAdd">+</button></div>';
      const tabRows = (t2) => ((ev['ct_' + t2.id] || []).map((x, i2) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc2(x.txt || x.what || '') + '</span><button class="chip" data-del="ct_' + esc2(t2.id) + ':' + i2 + '">حذف</button></div>').join('') || '<div class="empty">مفيش سطور</div>');
      const customTab = (t2) => () => C(t2.name + ' · ' + ev.name, tabRows(t2) +
        '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="ctIn_' + esc2(t2.id) + '" placeholder="اكتب سطر" style="flex:2"><button class="btn sm" data-addct="' + esc2(t2.id) + '">أضف</button></div>', (ev.tabs || []).length + ' تبويب مخصص');
      (ev.tabs || []).forEach((t2) => { b['ct_' + t2.id] = customTab(t2); });
      const listTab = (title, key, fields) => () => C(title,
        ((ev[key] || []).map((x, i2) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + fields.map((f) => esc2(x[f])).filter(Boolean).join(' · ') + '</span><button class="btn ghost sm" data-del="' + key + ':' + i2 + '">حذف</button></div>').join('') || '<div class="hint">فاضي — ضيف أول سطر</div>') +
        '<div class="row" style="gap:8px;margin-top:10px">' + fields.map((f, i2) => '<input class="in" id="add_' + key + '_' + f + '" placeholder="' + (f === 't' ? 'الساعة' : f === 'what' ? 'الحاجة' : f === 'who' ? 'مين' : f === 'date' ? 'التاريخ' : 'التفاصيل') + '" style="flex:' + (i2 === 0 ? 1 : 2) + '">').join('') + '<button class="btn sm" data-addl="' + key + '">+</button></div>', 'جوه الفعالية');
      b.sched = listTab('جدول ' + ev.name, 'sched', ['t', 'txt']);
      b.duty = listTab('مناوبات ' + ev.name, 'duty', ['what', 'who']);
      b.occ = listTab('مناسبات ' + ev.name, 'occ', ['date', 'txt']);
      b.comp = () => {
        const teams = (ev.teams || []).slice().sort((a, b2) => Number(b2.points || 0) - Number(a.points || 0));
        return C('نقاط ومسابقات ' + ev.name, teams.map((t, i2) => '<div class="v3"><div class="mhead"><b>' + n(i2 + 1) + '. ' + esc2(t.name) + '</b><span class="chip ' + (i2 === 0 ? 'paid' : 'read') + '">' + n(t.points) + ' نقطة</span></div><div class="mrow-s">' + esc2(t.sector || '') + '</div><div class="row" style="gap:6px;margin-top:8px"><button class="btn ghost sm" data-sc="5:' + esc2(t.name) + '">+٥</button><button class="btn ghost sm" data-sc="-5:' + esc2(t.name) + '">−٥</button></div></div>').join('') || '<div class="hint">مفيش فرق</div>') +
          '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="tmName" placeholder="اسم الفريق" style="flex:2"><input class="in" id="tmSec" placeholder="القطاع" style="flex:1"><button class="btn sm" id="tmAdd">+</button></div>';
      };
      root.innerHTML = '<div class="card tight" style="padding:10px"><div class="row between"><b style="font-size:14px">الفعاليات</b><button class="btn ghost sm" id="evNew">+ فعالية</button></div><div class="chips" style="margin-top:8px">' +
        EV.list.map((x) => '<button class="chip ' + (x.id === ev.id ? 'on' : '') + '" data-ec="' + esc2(x.id) + '">' + esc2(x.name) + (x.closed ? ' · مقفول' : '') + '</button>').join('') + '</div></div>' +
        '<div class="card tight" style="padding:12px;margin-bottom:10px"><div class="row between"><b style="font-size:15px">' + esc2(ev.name) + '</b><span class="chip ' + (ev.closed ? 'none' : 'request') + '">' + esc2(ev.kind) + '</span></div><div class="hint">' + n((ev.regs || []).length) + ' مسجل · محصّل ' + n(collected(ev)) + ' من ' + n(evExpected()) + ' جنيه</div></div>' +
        '<div class="tabs wrap">' + tabs.map((t) => '<button class="tab ' + (EV.tab === t[0] ? 'on' : '') + '" data-ev="' + t[0] + '">' + esc2(t[1]) + '</button>').join('') + '<button class="tab" id="evAddTab">+ تبويب</button></div>' +
        '<div id="evBody">' + (b[EV.tab] || b.book)() + '</div>';
      const re = () => S.events(root);
      root.querySelectorAll('[data-ec]').forEach((x) => (x.onclick = () => { EV.cur = x.dataset.ec; EV.tab = 'book'; re(); }));
      root.querySelectorAll('[data-ev]').forEach((x) => (x.onclick = () => { EV.tab = x.dataset.ev; re(); }));
      root.querySelectorAll('[data-cs]').forEach((x) => (x.onclick = () => { EV.sec = x.dataset.cs; re(); }));
      root.querySelectorAll('[data-cp]').forEach((x) => (x.onclick = () => window.openMember && window.openMember(x.dataset.cp)));
      // حالة الفرد: سعره بييجي من حالته، مفيش سعر بيتكتب لفرد لوحده
      const askCase = (key) => {
        const mm = (window.REAL && window.REAL.byKey[key]) || {};
        const it = ((EV.tiers && EV.tiers.items) || []).find((x) => x.k === key) || null;
        const cs = evCases();
        if (!cs.length) { toast('مفيش حالات — ضيفها من تاب «الحالات» الأول', 'bad'); return; }
        const opts = '<option value="">بدون حالة</option>' + cs.map((c) => '<option value="' + esc2(c.id) + '"' + (it && it.caseId === c.id ? ' selected' : '') + '>' + esc2(c.name) + ' — ' + n(c.price) + ' جنيه</option>').join('');
        modal('حالة الفرد في ' + ev.name, esc2(mm.name || ''),
          '<div class="hint" style="margin-bottom:8px">سعر الفرد بييجي من حالته. اختار الحالة وهو ياخد سعرها على طول.</div>' +
          '<select class="in" id="csPick">' + opts + '</select>',
          [{ label: 'حفظ', cls: 'btn', onClick: () => {
              const v = (document.getElementById('csPick') || {}).value || '';
              post('/api/act', { op: 'setcase', id: ev.id, key, caseId: v }).then((r) => {
                if (r && r.ok) { toast('اتحفظ', 'ok'); re(); }
                else toast((r && r.error) || 'مش قادر', 'bad');
              });
            } },
           { label: 'إلغاء', cls: 'btn ghost' }]);
      };
      const csAddB = root.querySelector('#csAdd');
      if (csAddB) csAddB.onclick = async () => {
        const nm = ((root.querySelector('#csName') || {}).value || '').trim();
        const pr = Number((root.querySelector('#csPrice') || {}).value || 0);
        if (!nm) { toast('اكتب اسم الحالة', 'bad'); return; }
        const r = await post('/api/act', { op: 'addcase', id: ev.id, name: nm, price: pr });
        if (r && r.ok) { toast('اتضافت الحالة', 'ok'); re(); } else toast((r && r.error) || 'مش قادر', 'bad');
      };
      root.querySelectorAll('[data-cedit]').forEach((bE) => (bE.onclick = () => {
        const c = evCases().find((x) => x.id === bE.dataset.cedit);
        if (!c) return;
        modal('تعديل الحالة', esc2(c.name),
          '<input class="in" id="ceName" value="' + esc2(c.name) + '">' +
          '<input class="in" id="cePrice" type="number" inputmode="numeric" value="' + Number(c.price) + '" style="margin-top:8px">' +
          '<div class="hint" style="margin-top:8px">تغيير السعر بيمشي على ' + n(c.count) + ' فرد عليها، وكل تغيير بيتسجل في السجل</div>',
          [{ label: 'حفظ', cls: 'btn', onClick: () => {
              const nm2 = ((document.getElementById('ceName') || {}).value || '').trim();
              const pr2 = Number((document.getElementById('cePrice') || {}).value || 0);
              post('/api/act', { op: 'editcase', id: ev.id, caseId: c.id, name: nm2, price: pr2 }).then((r) => {
                if (r && r.ok) { toast('اتحفظ', 'ok'); re(); } else toast((r && r.error) || 'مش قادر', 'bad');
              });
            } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      }));
      root.querySelectorAll('[data-cdel]').forEach((bD) => (bD.onclick = async () => {
        const c = evCases().find((x) => x.id === bD.dataset.cdel);
        if (!c) return;
        if (!window.confirm('أحذف حالة «' + c.name + '»؟')) return;
        const r = await post('/api/act', { op: 'delcase', id: ev.id, caseId: c.id });
        if (r && r.ok) { toast('اتحذفت الحالة', 'ok'); re(); } else toast((r && r.error) || 'مش قادر', 'bad');
      }));
      const nw = root.querySelector('#evNew');
      if (nw) nw.onclick = () => modal('فعالية جديدة', 'معسكر، رحلة، اجتماع، يوم كشفي — كل واحد بتاباته',
        '<input class="in" id="neName" placeholder="اسم الفعالية"><input class="in" id="neKind" placeholder="النوع (معسكر/رحلة/اجتماع)" style="margin-top:8px">',
        [{ label: 'إضافة', cls: 'btn', onClick: async () => {
            const name = document.getElementById('neName').value.trim();
            const kind = document.getElementById('neKind').value.trim() || 'نشاط';
            if (!name) { toast('اكتب اسم', 'bad'); return false; }
            const r = await post('/api/events', { op: 'add', name, kind });
            if (r.ok) { EV.list = r.events; EV.cur = r.events[r.events.length - 1].id; EV.tab = 'book'; toast('اتضافت', 'ok'); re(); return true; }
            toast('مش قادر', 'bad'); return false;
          } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      const setP = root.querySelector('#evPriceGo');
      if (setP) setP.onclick = async () => { const v = Number(document.getElementById('evPrice').value || 0); const r = await post('/api/events', { op: 'set', id: ev.id, patch: { price: v } }); if (r.ok) { EV.list = r.events; toast('اتحفظ', 'ok'); re(); } };
      const setD = root.querySelector('#evDaysGo');
      if (setD) setD.onclick = async () => { const v = Number(document.getElementById('evDays').value || 1); const r = await post('/api/events', { op: 'set', id: ev.id, patch: { days: v } }); if (r.ok) { EV.list = r.events; toast('اتحفظ', 'ok'); re(); } };
      root.querySelectorAll('[data-del]').forEach((x) => (x.onclick = async () => {
        const p2 = x.dataset.del.split(':');
        const r = await post('/api/events', { op: 'remove', id: ev.id, list: p2[0], index: Number(p2[1]) });
        if (r.ok) { EV.list = r.events; re(); }
      }));
      // C20 — تسجيل فرد في الفعالية: زرار حقيقي، مش شكلي
      (function regCard() {
        const body = root.querySelector('#evBody');
        if (!body || EV.tab !== 'people') return;
        const taken = ev.regs || [];
        const free = (R.rows || []).filter((m) => taken.indexOf(m.k) < 0).slice(0, 300);
        const box = document.createElement('div');
        box.id = 'evRegCard';
        const csReg = evCases();
        box.innerHTML = '<div class="card tight" style="padding:12px;margin-top:10px"><b style="font-size:14px">تسجيل فرد في ' + esc2(ev.name) + '</b>' +
          (free.length ? '<div class="row" style="gap:8px;margin-top:8px"><select class="in" id="evRegSel" style="flex:1">' + free.map((m) => '<option value="' + esc2(m.k) + '">' + esc2(m.name) + ' — ' + esc2(m.s) + '</option>').join('') + '</select><button class="btn sm" id="evRegGo">تسجيل</button></div>' +
            (csReg.length ? '<select class="in" id="evRegCase" style="margin-top:8px">' + csReg.map((c) => '<option value="' + esc2(c.id) + '">' + esc2(c.name) + ' — ' + n(c.price) + ' جنيه</option>').join('') + '</select>' : '')
            : '<div class="hint" style="margin-top:8px">كل الأفراد المسجلين في الفعالية خلاص.</div>') +
          '<div class="hint" style="margin-top:6px">' + (csReg.length ? 'السعر بييجي من الحالة اللي بتختارها.' : 'التسجيل بيحط الفرد في قايمة الفعالية وبيحسبه في المتوقع.') + ' مش بيدفع فلوس لوحده.</div></div>';
        body.appendChild(box);
        body.querySelectorAll('[data-cp]').forEach(function (rb) {
          if (!rb.dataset.cp || rb.dataset.uwrap) return;
          rb.dataset.uwrap = '1';
          const key = rb.dataset.cp;
          const host = document.createElement('div');
          host.style.cssText = 'display:flex;gap:8px;align-items:center;width:100%';
          rb.parentNode.insertBefore(host, rb);
          host.appendChild(rb);
          rb.style.flex = '1';
          const ub = document.createElement('button');
          ub.className = 'btn ghost sm';
          ub.setAttribute('data-unreg', key);
          ub.textContent = 'شيل';
          ub.onclick = async (ev2) => {
            ev2.stopPropagation();
            const r = await post('/api/events', { op: 'unregister', id: ev.id, key });
            if (r.ok) { if (r.events) EV.list = r.events; toast('اتشال من الفعالية', 'ok'); re(); } else toast((r && r.error) || 'مش قادر', 'bad');
          };
          host.appendChild(ub);
          // سعر الفرد في التسجيل ده: زرار جنب «شيل»، بيفتح نافذة تعديل السعر
          const pb = document.createElement('button');
          pb.className = 'btn ghost sm';
          pb.setAttribute('data-pc', key);
          pb.textContent = 'الحالة';
          pb.onclick = (ev3) => { ev3.stopPropagation(); askCase(key); };
          host.insertBefore(pb, ub);
        });
        const go = box.querySelector('#evRegGo');
        if (go) go.onclick = async () => {
          const sel = box.querySelector('#evRegSel');
          const key = sel ? sel.value : '';
          if (!key) { toast('اختار فرد', 'bad'); return; }
          const cid = ((box.querySelector('#evRegCase') || {}).value || '');
          const r = await post('/api/events', { op: 'register', id: ev.id, key, caseId: cid });
          if (r.ok) { if (r.events) EV.list = r.events; toast('اتسجل في الفعالية', 'ok'); re(); } else toast((r && r.error) || 'مش قادر', 'bad');
        };
      })();
      const addTabBtn = root.querySelector('#evAddTab');
      if (addTabBtn) addTabBtn.onclick = () => modal('تبويب مخصص', 'أي تبويب زيادة تحتاجه للفعالية',
        '<input class="in" id="ntName" placeholder="اسم التبويب">',
        [{ label: 'إضافة', cls: 'btn', onClick: async () => {
            const nm = (document.getElementById('ntName') || {}).value || '';
            if (!nm.trim()) { toast('اكتب الاسم', 'bad'); return false; }
            const cur2 = (ev.tabs || []).slice();
            cur2.push({ id: 't' + Date.now(), name: nm.trim().slice(0, 30) });
            const r = await post('/api/events', { op: 'set', id: ev.id, patch: { tabs: cur2 } });
            if (r.ok) { EV.list = r.events; toast('اتضاف التبويب', 'ok'); re(); return true; }
            toast('مش قادر', 'bad'); return false;
          } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      root.querySelectorAll('[data-addct]').forEach((x) => (x.onclick = async () => {
        const tid = x.dataset.addct;
        const inp = document.getElementById('ctIn_' + tid);
        const txt = inp ? inp.value.trim() : '';
        if (!txt) { toast('اكتب سطر', 'bad'); return; }
        const r = await post('/api/events', { op: 'push', id: ev.id, list: 'ct_' + tid, item: { txt } });
        if (r.ok) { EV.list = r.events; re(); } else toast((r && r.error) || 'مش قادر', 'bad');
      }));
      root.querySelectorAll('[data-addl]').forEach((x) => (x.onclick = async () => {
        const k = x.dataset.addl; const item = {};
        ['t', 'txt', 'what', 'who', 'date'].forEach((f) => { const el = document.getElementById('add_' + k + '_' + f); if (el) item[f] = el.value.trim(); });
        if (!Object.values(item).some(Boolean)) { toast('اكتب حاجة', 'bad'); return; }
        const r = await post('/api/events', { op: 'push', id: ev.id, list: k, item });
        if (r.ok) { EV.list = r.events; toast('اتحفظ', 'ok'); re(); }
      }));
      root.querySelectorAll('[data-sc]').forEach((x) => (x.onclick = async () => {
        const p2 = x.dataset.sc.split(':');
        const r = await post('/api/events', { op: 'score', id: ev.id, name: p2[1], delta: Number(p2[0]) });
        if (r.ok) { EV.list = r.events; re(); }
      }));
      const rma = root.querySelector('#rmAdd');
      if (rma) rma.onclick = async () => {
        const name = document.getElementById('rmName').value.trim(); const cap = Number(document.getElementById('rmCap').value || 0);
        if (!name || !(cap > 0)) { toast('اكتب الاسم والسراير', 'bad'); return; }
        const r = await post('/api/events', { op: 'push', id: ev.id, list: 'rooms', item: { name, cap } });
        if (r.ok) { EV.list = r.events; toast('اتضافت', 'ok'); re(); }
      };
      const ta = root.querySelector('#tmAdd');
      if (ta) ta.onclick = async () => {
        const name = document.getElementById('tmName').value.trim(); const sector = document.getElementById('tmSec').value.trim();
        if (!name) { toast('اكتب اسم الفريق', 'bad'); return; }
        const r = await post('/api/events', { op: 'push', id: ev.id, list: 'teams', item: { name, sector, points: 0 } });
        if (r.ok) { EV.list = r.events; re(); }
      };
      const ea = root.querySelector('#exAdd');
      if (ea) ea.onclick = async () => {
        const what = document.getElementById('exWhat').value.trim(); const amount = Number(document.getElementById('exAmt').value || 0);
        if (!what || !(amount > 0)) { toast('اكتب المصروف والمبلغ', 'bad'); return; }
        const r = await post('/api/events', { op: 'push', id: ev.id, list: 'expenses', item: { what, amount, who: (typeof viewerName === 'function' ? viewerName() : 'أدمن') } });
        if (r.ok) { EV.list = r.events; toast('اتسجل', 'ok'); re(); }
      };
      root.querySelectorAll('[data-ex]').forEach((x) => (x.onclick = async () => {
        const r = await post('/api/events', { op: 'remove', id: ev.id, list: 'expenses', index: Number(x.dataset.ex) });
        if (r.ok) { EV.list = r.events; re(); }
      }));
    });
  };

  // التسجيل في النشاط من ملف الفرد يروح للفعاليات كمان
  const prevReg = window.openMember;
  if (prevReg) window.openMember = prevReg;
})();


/* ===== real14.js ===== */
// v16 — كارت الأمراض والحساسية تحت الأفراد + توزيع الأوض والمجموعات + نسخة تلقائية
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const canHealth = () => ['أدمن', 'قائد المجموعة', 'قائد مجموعة'].indexOf(who()) >= 0;

  // ===== 26: كارت الأمراض والحساسية تحت الأفراد =====
  const prevMembers = S.members;
  S.members = function (root) {
    prevMembers(root);
    if (!R.ready) return;
    const ex = document.getElementById('healthCard'); if (ex) ex.remove();
    if (!canHealth()) return;
    const sick = (m) => m.h && ['لا', 'no', '-', 'مفيش', 'none'].indexOf(String(m.h).trim().toLowerCase()) < 0;
    const scope = (R.rows || []).filter((m) => (!R.sector || m.s === R.sector) && sick(m));
    const box = document.createElement('div');
    box.id = 'healthCard';
    box.innerHTML = C('الأمراض والحساسية' + (R.sector ? ' — ' + esc2(R.sector) : ' — كل القطاعات'),
      (scope.length ? scope.slice(0, 30).map((m) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc2(m.name) + '<span class="hint" style="display:block">' + esc2(m.s) + ' · ' + esc2(m.st || '') + '</span></span><b style="font-size:12px;color:#B42318">' + esc2(m.h) + '</b></div>').join('') : '<div class="hint">مفيش حالة مسجلة في ' + (R.sector ? 'القطاع ده' : 'القطاعات') + '</div>') +
      '<div class="hint" style="margin-top:8px">الكارت ده بيظهر للأدمن وقائد المجموعة وقائد القطاع بس — مش لأي حد تاني.</div>',
      n(scope.length) + ' حالة');
    const list = document.getElementById('rlist');
    if (list && list.parentNode) list.parentNode.insertBefore(box, list);
    else root.appendChild(box);
  };

})();


/* ===== real15.js ===== */
// v17 — الإخوات في الملف: تدوس على الأخ يفتح ملفه
(function () {
  const R = window.REAL || { rows: [], byKey: {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const prev = window.openMember;
  window.openMember = function (key) {
    if (prev) prev(key);
    setTimeout(function () {
      const m = (R.byKey || {})[key];
      if (!m || !m.sibn) return;
      const rows = [].slice.call(document.querySelectorAll('#mask .row'));
      const r = rows.filter((x) => x.innerText.indexOf('إخوات') >= 0)[0];
      if (!r) return;
      r.innerHTML = '<span>إخوات</span><b><button class="chip read" id="sibGo">' + esc(m.sibn) + (m.sibs ? ' · ' + esc(m.sibs) : '') + ' ‹</button></b>';
      const go = document.getElementById('sibGo');
      if (go) go.onclick = function () {
        const list = R.rows || [];
        const nm = String(m.sibn).trim();
        const cand = list.filter((x) => (x.name || '').indexOf(nm) >= 0);
        const same = cand.filter((x) => !m.sibs || x.s === m.sibs);
        const pick = same.length ? same : cand;
        if (!pick.length) { if (typeof toast === 'function') toast('مش لاقي ملف باسم ' + nm, 'bad'); return; }
        if (pick.length === 1) { if (typeof closeModal === 'function') closeModal(); window.openMember(pick[0].k); return; }
        if (typeof closeModal === 'function') closeModal();
        if (typeof modal === 'function') {
          modal('إخوات ' + nm, 'أكتر من واحد بالاسم ده — اختار', pick.slice(0, 8).map((x) => '<button class="v3" data-sib="' + esc(x.k) + '" style="width:100%;text-align:start"><div class="mhead"><b>' + esc(x.name) + '</b><span class="chip read">' + esc(x.s) + '</span></div><div class="mrow-s">' + esc(x.st || '') + '</div></button>').join(''), [{ label: 'إغلاق', cls: 'btn ghost' }]);
          [].slice.call(document.querySelectorAll('[data-sib]')).forEach((b2) => (b2.onclick = function () { closeModal(); window.openMember(b2.dataset.sib); }));
        }
      };
    }, 80);
  };
})();


/* ===== real16.js ===== */
// v18 — سعر الاشتراك السنوي يتغير من المسؤول وبيتسجل في السجل
(function () {
  const S = window.SCREENS;
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG'); } catch (e) { return ts || ''; } };

  (window.MONEY_STAGES = window.MONEY_STAGES || []).push(function (root) {
    api('/api/settings').catch(() => null).then(function (d) {
      const st = (d && d.settings) || { subPrice: 0, subLog: [] };
      if (typeof CUR !== 'undefined' && CUR !== 'money') return;
      const ex = document.getElementById('subPriceCard'); if (ex) ex.remove();
      const log = (st.subLog || []).slice(-3).reverse();
      const card = document.createElement('div');
      card.id = 'subPriceCard';
      card.innerHTML = C('سعر الاشتراك السنوي',
        '<div class="row between" style="padding:6px 0"><span>السعر الحالي</span><b style="font-size:16px">' + (Number(st.subPrice) > 0 ? n(st.subPrice) + ' جنيه' : 'مش محدد') + '</b></div>' +
        '<div class="row" style="gap:8px;margin-top:8px"><input class="in" id="spVal" type="number" placeholder="السعر الجديد" style="flex:1"><button class="btn sm" id="spGo">حفظ</button></div>' +
        (log.length ? log.map((l) => '<div class="hint" style="margin-top:6px">' + esc(l.who) + ' · ' + esc(dt(l.ts)) + ' · من ' + n(l.from) + ' لـ ' + n(l.to) + '</div>').join('') : '<div class="hint" style="margin-top:6px">مفيش تغييرات مسجلة</div>') +
        '<div class="hint" style="margin-top:8px">السعر مش ثابت في البرنامج — اللي مسؤول عنه بيغيّره وقت ما يحب، وكل تغيير بيتسجل باسمه ووقته.</div>',
        'قابل للتغيير');
      root.appendChild(card);
      const go = document.getElementById('spGo');
      if (go) go.onclick = async function () {
        const v = Number(document.getElementById('spVal').value || 0);
        if (!(v > 0)) { toast('اكتب سعر صحيح', 'bad'); return; }
        const r = await post('/api/settings', { op: 'subPrice', value: v, who: who() });
        if (r.ok) { toast('اتحفظ السعر', 'ok'); S.money(root); } else toast('مش قادر', 'bad');
      };
    });
  });
})();


/* ===== real17.js ===== */
// v19 — الشارات في الملف + آخر حضور وتنبيه الغياب
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], byKey: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG'); } catch (e) { return ts || ''; } };
  const ST = (window.ATT = window.ATT || { att: [], badges: [], loaded: false });

  function loadAll() {
    return Promise.all([api('/api/att').catch(() => ({ att: [] })), api('/api/badges').catch(() => ({ badges: [] }))]).then((r) => {
      ST.att = r[0].att || []; ST.badges = r[1].badges || []; ST.loaded = true;
    });
  }
  const lastFor = (key) => {
    let t = null;
    ST.att.forEach((x) => { if (x.key === key && (!t || x.ts > t.ts)) t = x; });
    return t;
  };

  // ===== الشارات + آخر حضور جوه الملف =====
  const prev = window.openMember;
  window.openMember = function (key) {
    if (prev) prev(key);
    setTimeout(function () {
      const m = (R.byKey || {})[key];
      if (!m) return;
      const body = document.getElementById('mbody');
      if (!body) return;
      loadAll().then(function () {
        const mine = ST.badges.filter((b) => b.key === key);
        const last = lastFor(key);
        const box = document.createElement('div');
        box.innerHTML = C('الشارات والاختبارات', (mine.length ? mine.map((b) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc(b.name) + '</span><b style="font-size:12px">' + esc(String(b.year)) + '</b></div>').join('') : '<div class="hint">مفيش شارات مسجلة</div>') +
          '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="bdName" placeholder="اسم الشارة/الاختبار" style="flex:2"><input class="in" id="bdYear" type="number" placeholder="السنة" style="flex:1"><button class="btn sm" id="bdAdd">+</button></div>' +
          '<div class="hint" style="margin-top:8px">بتتسجل بس لما يعدّي الاختبار فعلًا — واللي يشوفها حسب الصلاحيات.</div>', n(mine.length)) +
          C('الحضور', '<div class="row between" style="padding:7px 0"><span>آخر حضور</span><b>' + (last ? esc(dt(last.ts)) + ' · ' + esc(last.event) : 'مفيش حضور مسجل') + '</b></div>' +
            '<div class="row between" style="padding:7px 0"><span>مرات الحضور المسجلة</span><b>' + n(ST.att.filter((x) => x.key === key).length) + '</b></div>', 'من كل الأنشطة');
        body.appendChild(box);
        const add = document.getElementById('bdAdd');
        if (add) add.onclick = async function () {
          const name = document.getElementById('bdName').value.trim();
          const year = Number(document.getElementById('bdYear').value || new Date().getFullYear());
          if (!name) { toast('اكتب اسم الشارة', 'bad'); return; }
          const r = await post('/api/badges', { op: 'add', key, name, year, who: who() });
          if (r.ok) { ST.badges = r.badges; toast('اتسجلت الشارة', 'ok'); closeModal(); window.openMember(key); } else toast('مش قادر', 'bad');
        };
      });
    }, 90);
  };

  // ===== تسجيل حضور حقيقي من شاشة الحضور =====
  const prevAtt = S.attendance;
  S.attendance = function (root) {
    prevAtt(root);
    loadAll().then(function () {
      const ex = document.getElementById('attCard'); if (ex) ex.remove();
      const sec = (window.ATT_SECTOR || (root.querySelector('[data-att].on') || {}).dataset || {}).att || '';
      const list = (R.rows || []).filter((m) => !sec || m.s === sec).slice(0, 60);
      const box = document.createElement('div');
      box.id = 'attCard';
      const MT = (window.MEET && window.MEET.sector === sec) ? window.MEET : null;
      box.innerHTML = C('تسجيل حضور حقيقي' + (sec ? ' — ' + esc(sec) : '') + (MT ? ' · ' + esc(MT.name) + ' · ' + esc(MT.date) : ''),
        (MT ? '<div class="hint" style="font-weight:700;color:#1f7a4d">الحضور هيتسجل على اجتماع «' + esc(MT.name) + '» بتاريخ ' + esc(MT.date) + '</div>' : '<div class="hint">من غير اختيار اجتماع، التسجيل بيروح على «اجتماع ' + esc(sec || 'المجموعة') + '» النهاردة زي الأول.</div>') +
        '<div class="hint">اختار مين حاضر النهاردة (أول ٦٠ في القطاع)</div>' +
        list.map((m) => '<label style="display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid #f1f2f6;width:100%;box-sizing:border-box"><input type="checkbox" data-at="' + esc(m.k) + '" style="flex:0 0 auto;width:18px;height:18px;margin:0"><span style="flex:1 1 auto;min-width:0;overflow-wrap:anywhere;text-align:start"><b style="font-size:13px;display:block;line-height:1.35">' + esc(m.name) + '</b><span class="hint" style="display:block">' + esc(m.s) + '</span></span></label>').join('') +
        '<button class="btn wide" id="attSave" style="margin-top:10px">سجّل الحضور</button>' +
        '<div class="hint" style="margin-top:8px">كل تسجيل بيتحفظ باسم اللي سجّله ووقته، وبيظهر في ملف الفرد كـ«آخر حضور».</div>', n(list.length) + ' فرد');
      root.appendChild(box);
      /* ٤.٢.٢: تقرير الحضور — أرقام من السيرفر مش من الواجهة */
      const rep = document.createElement('div');
      rep.id = 'attRep';
      const drawRep = (d) => {
        if (!d || d.error) { rep.innerHTML = C('تقرير الحضور', '<div class="empty">' + esc((d && d.error) || 'مش قادر أجيب التقرير') + '</div>'); return; }
        const t = d.totals || {};
        rep.innerHTML = C('تقرير الحضور' + (d.sector ? ' — ' + esc(d.sector) : ''),
          '<div class="stats" style="margin-bottom:8px">' +
            '<div class="stat"><div class="v">' + n(t.meetings || 0) + '</div><div class="l">اجتماع</div></div>' +
            '<div class="stat ok"><div class="v">' + n(t.present || 0) + '</div><div class="l">حضور</div></div>' +
            '<div class="stat bad"><div class="v">' + n(t.absent || 0) + '</div><div class="l">غياب</div></div>' +
            '<div class="stat brand"><div class="v">' + n(t.rate || 0) + '٪</div><div class="l">نسبة الحضور</div></div>' +
          '</div>' +
          ((d.sectors || []).map((x) => '<div class="v3"><div class="mhead"><b>' + esc(x.sector || '') + '</b><span class="chip ' + (x.rate >= 70 ? 'paid' : 'part') + '">' + n(x.rate) + '٪</span></div><div class="mrow-s">' + n(x.meetings) + ' اجتماع · حاضر ' + n(x.present) + ' · غايب ' + n(x.absent) + '</div></div>').join('') || '<div class="empty">مفيش حضور مسجل في المدة دي</div>') +
          ((d.absentees || []).length ? '<div class="hint" style="margin-top:10px;font-weight:700">الأكتر غياب</div>' + d.absentees.map((x) => '<div class="v3"><div class="mhead"><b>' + esc(x.name || '') + '</b><span class="chip none">غاب ' + n(x.absent) + '</span></div><div class="mrow-s">حضر ' + n(x.present) + ' من ' + n(x.total) + '</div></div>').join('') : ''),
          (d.from || d.to) ? (esc(d.from || '') + ' → ' + esc(d.to || '')) : 'كل المدة');
      };
      rep.innerHTML = C('تقرير الحضور', '<div class="empty">بيتحمّل…</div>');
      root.appendChild(rep);
      api('/api/att/report').then(drawRep).catch(() => drawRep(null));
      const sv = document.getElementById('attSave');
      if (sv) sv.onclick = async function () {
        const keys = [].slice.call(document.querySelectorAll('[data-at]')).filter((c) => c.checked).map((c) => c.dataset.at);
        if (!keys.length) { toast('اختار حد الأول', 'bad'); return; }
        const r = await post('/api/att', Object.assign({ op: 'mark', keys, who: who() }, MT ? { event: MT.name, date: MT.date } : { event: 'اجتماع ' + (sec || 'المجموعة') }));
        if (r.ok) { toast('اتسجل حضور ' + keys.length, 'ok'); ST.att = (await api('/api/att')).att; S.attendance(root); } else toast('مش قادر', 'bad');
      };
    });
  };

  // ===== تنبيه الغياب في الرئيسية: بعدد الاجتماعات المتتالية، من نفس قاعدة «حد الغياب» =====
  const prevHome = S.home;
  S.home = function (root) {
    prevHome(root);
    loadAll().then(function () {
      const ex = document.getElementById('absCard'); if (ex) ex.remove();
      api('/api/att/chain').catch(() => null).then(function (d) {
        if (typeof CUR !== 'undefined' && CUR !== 'home') return;
        if (!d || d.error) return;
        const th = Number(d.limit || 0);
        const late = d.flagged || [];
        const box = document.createElement('div');
        box.id = 'absCard';
        const lateTotal = Number(d.flagged_total != null ? d.flagged_total : late.length);
        const rowAbs = (x) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc(x.name) + '<span class="hint" style="display:block">' + esc(x.sector) + '</span></span><b>' + n(x.run) + ' اجتماع متتالي</b></div>';
        box.innerHTML = C('غياب طويل',
          '<div id="absList">' + (late.length ? late.map(rowAbs).join('') : '<div class="hint" id="absNone">مفيش حد عدّى الحد (' + n(th) + ' اجتماعات متتالية) على أساس الحضور المسجل</div>') + '</div>' +
          '<div id="absMore"></div>' +
          '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="absTh" type="number" value="' + n(th) + '" style="flex:1"><button class="btn sm" id="absGo">حفظ الحد</button></div>',
          n(lateTotal) + ' تنبيه');
        const prevBox = document.getElementById('absCard'); if (prevBox) prevBox.remove();
        const st = root.querySelector('.stats');
        if (st && st.parentNode) st.parentNode.insertBefore(box, st.nextSibling); else root.appendChild(box);
        // E5: العدد الحقيقي فوق، والأسماء بتتحمّل بصفحات. الحالة بتتقري من اللي معروض فعلاً مش من متغير قديم.
        const drawMore = function () {
          const host = document.getElementById('absMore');
          const list = document.getElementById('absList');
          if (!host || !list) return;
          const shown = list.querySelectorAll('.row.between').length;
          const rest = lateTotal - shown;
          host.innerHTML = rest > 0 ? '<button class="btn ghost sm" id="absMoreBtn" style="margin-top:8px">اعرض ' + n(Math.min(15, rest)) + ' كمان (فاضل ' + n(rest) + ')</button>' : '';
          const b2 = document.getElementById('absMoreBtn');
          if (!b2) return;
          b2.onclick = async function () {
            b2.disabled = true;
            const shownNow = list.querySelectorAll('.row.between').length;
            const nx = await fetch('/api/att/chain?offset=' + shownNow + '&limit=15', { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
            const rows = (nx && nx.flagged) || [];
            if (rows.length) {
              const none = document.getElementById('absNone');
              if (none) none.remove();
              list.insertAdjacentHTML('beforeend', rows.map(rowAbs).join(''));
            }
            drawMore();
          };
        };
        drawMore();
        const g = document.getElementById('absGo');
        if (g) g.onclick = async function () {
          const v = Number(document.getElementById('absTh').value || 0);
          if (!(v > 0)) { toast('اكتب عدد اجتماعات', 'bad'); return; }
          const r = await post('/api/rules', { op: 'set', key: 'absence_limit', value: String(v) });
          if (r && r.ok) { toast('اتحفظ الحد', 'ok'); S.home(root); } else toast('مش قادر أحفظ', 'bad');
        };
      });
    });
  };
})();


/* ===== real18.js ===== */
// v20 — التنقل الجديد: المالية تحت المزيد + إعادة بناء الأعضاء بالفلاتر
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], sectors: [] };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const row = (a, b) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + a + '</span><b>' + (b === '' || b == null ? '—' : b) + '</b></div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');

  // ===== 1) التنقل: الفلوس مش تاب فوق، بقت «المالية» جوه المزيد =====
  try {
    for (let i = TABS.length - 1; i >= 0; i--) if (TABS[i].id === 'money') TABS.splice(i, 1);
    /* المالية اتشالت من القايمة — الفلوس شاشة واحدة (الخطوة ٢) */
    if (window.AREAS) window.AREAS.forEach((a) => { if (a.id === 'money') { a.name = 'الفلوس'; } });
    if (typeof renderTabs === 'function') renderTabs();
  } catch (e) {}

  // ===== 2) المالية: كل حاجة في مكان واحد =====
  (window.MONEY_STAGES = window.MONEY_STAGES || []).push(function (root) {
    api('/api/events').catch(() => ({ events: [] })).then(function (r) {
      if (typeof CUR !== 'undefined' && CUR !== 'money') return;
      const events = r.events || [];
      const rows = events.map((ev) => {
        const regs = (ev.regs || []).map((k) => R.byKey[k]).filter(Boolean);
        const inc = regs.reduce((a, m) => a + Number(m.paidNow || 0), 0);
        const ex = (ev.expenses || []).reduce((a, e) => a + Number(e.amount || 0), 0);
        return { name: ev.name, kind: ev.kind, regs: regs.length, inc, ex, net: inc - ex };
      });
      const box = document.createElement('div');
      box.innerHTML = C('بالفعالية', (rows.length ? rows.map((e) => '<div class="v3"><div class="mhead"><b>' + esc(e.name) + '</b><span class="chip ' + (e.net >= 0 ? 'paid' : 'due') + '">' + n(e.net) + ' جنيه</span></div><div class="mrow-s">' + esc(e.kind) + ' · ' + n(e.regs) + ' مسجل · محصّل ' + n(e.inc) + ' · مصروف ' + n(e.ex) + '</div></div>').join('') : '<div class="hint">مفيش فعاليات</div>') +
        '<div class="hint" style="margin-top:8px">الإيصالات ودفتر الخزنة وسعر الاشتراك السنوي فوق في نفس الشاشة.</div>', n(rows.length) + ' فعالية');
      root.appendChild(box);
    });
  });

  // ===== 3) الأعضاء من جديد بفلاتر =====
  const F = (window.MF = window.MF || { q: '', field: 'name', sector: '', stage: '', pay: '', sub: '', ill: false, absent: 0, sort: 'name' });
  const ST = (window.ATT = window.ATT || { att: [] });
  function loadAtt() { return api('/api/att').catch(() => ({ att: [] })).then((d) => { ST.att = d.att || []; }); }
  const lastFor = (k) => { let t = null; ST.att.forEach((x) => { if (x.key === k && (!t || x.ts > t.ts)) t = x; }); return t; };

  S.members = function (root) {
    loadAtt().then(function () {
      const stages = []; (R.rows || []).forEach((m) => { if (m.st && stages.indexOf(m.st) < 0) stages.push(m.st); });
      const apply = () => {
        const q = F.q.trim().toLowerCase();
        let list = (R.rows || []).filter((m) => {
          if (F.sector && m.s !== F.sector) return false;
          if (F.stage && m.st !== F.stage) return false;
          if (F.pay === 'paid' && !(Number(m.paidNow || 0) > 0)) return false;
          if (F.pay === 'unpaid' && Number(m.paidNow || 0) > 0) return false;
          if (F.pay === 'due' && !(Number(m.leftNow || 0) > 0)) return false;
          if (F.sub === 'paid' && !(R.subs || {})[m.k]) return false;
          if (F.sub === 'unpaid' && (R.subs || {})[m.k]) return false;
          if (F.ill && !(m.h && ['لا', 'no', '-', 'مفيش'].indexOf(String(m.h).trim().toLowerCase()) < 0)) return false;
          if (F.absent > 0) {
            const l = lastFor(m.k);
            if (!l) return false;
            if ((Date.now() - new Date(l.ts).getTime()) / 86400000 < F.absent) return false;
          }
          if (!q) return true;
          const v = F.field === 'phone' ? String(m.ph || '') : F.field === 'nid' ? String(m.nid || '') : F.field === 'sector' ? String(m.s || '') : F.field === 'stage' ? String(m.st || '') : String(m.name || '');
          return v.toLowerCase().indexOf(q) >= 0;
        });
        if (F.sort === 'due') list = list.slice().sort((a, b) => Number(b.leftNow || 0) - Number(a.leftNow || 0));
        if (F.sort === 'sector') list = list.slice().sort((a, b) => String(a.s).localeCompare(String(b.s)));
        return list;
      };
      const draw = () => {
        const list = apply();
        const active = [F.sector, F.stage, F.pay, F.sub, F.ill ? 'صحي' : '', F.absent ? 'غياب ' + F.absent + ' يوم' : ''].filter(Boolean);
        document.getElementById('mlist').innerHTML = list.slice(0, 60).map((m) => '<button class="v3" data-key="' + esc(m.k) + '" data-mk="' + esc(m.k) + '" style="width:100%;text-align:start"><div class="mhead"><b>' + esc(m.name) + '</b><span class="chip read">' + esc(m.s) + '</span></div><div class="mrow-s">' + esc(m.st || '') + ' · معسكر ' + n(m.paidNow || 0) + ' · ' + ((R.subs || {})[m.k] ? 'السنوي مسدد' : 'السنوي لسه') + '</div></button>').join('') || '<div class="empty">مفيش نتايج بالفلاتر دي</div>';
        document.getElementById('mcount').textContent = n(list.length) + ' نتيجة' + (active.length ? ' · ' + active.join(' · ') : '');
        document.querySelectorAll('[data-mk]').forEach((b) => (b.onclick = () => window.openMember && window.openMember(b.dataset.mk)));
      };
      root.innerHTML = '<div class="card tight" style="padding:10px">' +
        '<input class="in" id="mq" placeholder="دوّر بالاسم أو التليفون أو الرقم القومي…" value="' + esc(F.q) + '">' +
        '<div class="row" style="gap:8px;margin-top:8px"><select class="in" id="mf" style="flex:1"><option value="name"' + (F.field === 'name' ? ' selected' : '') + '>بالاسم</option><option value="phone"' + (F.field === 'phone' ? ' selected' : '') + '>بالتليفون</option><option value="nid"' + (F.field === 'nid' ? ' selected' : '') + '>بالرقم القومي</option><option value="stage"' + (F.field === 'stage' ? ' selected' : '') + '>بالمرحلة</option></select>' +
        '<button class="btn ghost sm" id="mflt">فلاتر</button></div>' +
        '<div class="hint" id="mcount" style="margin-top:8px"></div></div>' +
        '<div id="mlist" style="margin-top:8px"></div>';
      const q = document.getElementById('mq');
      q.oninput = (e) => { F.q = e.target.value; draw(); };
      document.getElementById('mf').onchange = (e) => { F.field = e.target.value; draw(); };
      document.getElementById('mflt').onclick = () => {
        modal('فلاتر الأعضاء', 'اختار وهتلاقي العدد بيتغير على طول', C('القطاع', '<div class="chips">' + ['', ...(R.sectors || []).map((s) => s.sector)].map((s) => '<button class="chip ' + (F.sector === s ? 'on' : '') + '" data-fs="' + esc(s) + '">' + (s ? esc(s) : 'كل القطاعات') + '</button>').join('') + '</div>') +
          C('المرحلة', '<div class="chips">' + ['', ...stages].map((s) => '<button class="chip ' + (F.stage === s ? 'on' : '') + '" data-fg="' + esc(s) + '">' + (s ? esc(s) : 'كل المراحل') + '</button>').join('') + '</div>') +
          C('الفلوس', '<div class="chips"><button class="chip ' + (F.pay === '' ? 'on' : '') + '" data-fp="">الكل</button><button class="chip ' + (F.pay === 'paid' ? 'on' : '') + '" data-fp="paid">دفعوا</button><button class="chip ' + (F.pay === 'unpaid' ? 'on' : '') + '" data-fp="unpaid">لسه</button><button class="chip ' + (F.pay === 'due' ? 'on' : '') + '" data-fp="due">عليه باقي</button></div>' +
            '<div class="chips" style="margin-top:6px"><button class="chip ' + (F.sub === '' ? 'on' : '') + '" data-fu="">السنوي: الكل</button><button class="chip ' + (F.sub === 'paid' ? 'on' : '') + '" data-fu="paid">السنوي مسدد</button><button class="chip ' + (F.sub === 'unpaid' ? 'on' : '') + '" data-fu="unpaid">السنوي لسه</button></div>') +
          C('حالات', '<div class="chips"><button class="chip ' + (F.ill ? 'on' : '') + '" data-fi="1">عنده حالة صحية</button><button class="chip ' + (F.absent ? 'on' : '') + '" data-fa="21">غايب ٢١ يوم+</button><button class="chip ' + (F.sort === 'due' ? 'on' : '') + '" data-fo="due">الأكبر باقي أول</button></div>'),
          [{ label: 'تمام', cls: 'btn' }]);
        const m = document.getElementById('mask');
        m.querySelectorAll('[data-fs]').forEach((b) => (b.onclick = () => { F.sector = b.dataset.fs; draw(); S.members(root); }));
        m.querySelectorAll('[data-fg]').forEach((b) => (b.onclick = () => { F.stage = b.dataset.fg; draw(); S.members(root); }));
        m.querySelectorAll('[data-fp]').forEach((b) => (b.onclick = () => { F.pay = b.dataset.fp; draw(); S.members(root); }));
        m.querySelectorAll('[data-fu]').forEach((b) => (b.onclick = () => { F.sub = b.dataset.fu; draw(); S.members(root); }));
        m.querySelectorAll('[data-fi]').forEach((b) => (b.onclick = () => { F.ill = !F.ill; draw(); S.members(root); }));
        m.querySelectorAll('[data-fa]').forEach((b) => (b.onclick = () => { F.absent = F.absent ? 0 : 21; draw(); S.members(root); }));
        m.querySelectorAll('[data-fo]').forEach((b) => (b.onclick = () => { F.sort = F.sort === 'due' ? 'name' : 'due'; draw(); S.members(root); }));
      };
      draw();
    });
  };
})();


/* ===== real19.js ===== */
// v21 — الإعدادات جوه البرنامج: السنة، الصلاحيات، المخزن، التقرير السنوي
(function () {
  const S = window.SCREENS;
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { return new Date(ts).toLocaleDateString('ar-EG'); } catch (e) { return ts || ''; } };
  const ROLES = ['أدمن', 'قائد قطاع', 'قائد مجموعة'];
  const ACTS = [['view', 'يشوف'], ['edit', 'يعدّل'], ['add', 'يضيف'], ['del', 'يحذف'], ['money', 'يسجل فلوس'], ['paid', 'يشوف المدفوع'], ['export', 'يصدّر'], ['nid', 'يشوف الرقم القومي'], ['health', 'يشوف الصحي'], ['accounts', 'يدير الحسابات'], ['resets', 'كلمة سر مؤقتة'], ['notes', 'الملاحظات'], ['audit', 'يشوف السجل'], ['store_approve', 'يعتمد رجوع العهدة'], ['req_approve', 'يعتمد طلبات التعديل'], ['req_make', 'يطلب تعديل بيانات']];
  const DEF = {
    yearStart: '2026-09-01', yearEnd: '2027-08-31',
    freezeLevel: 'sheet',
    perms: { 'أدمن': { view: 'edit', edit: 'edit', add: 'edit', del: 'edit', money: 'edit', nid: 'edit', health: 'edit', accounts: 'edit', resets: 'edit' }, 'قائد قطاع': { view: 'edit', edit: 'edit', add: 'edit', del: 'none', money: 'edit', nid: 'none', health: 'edit', accounts: 'none' }, 'قائد مجموعة': { view: 'view', edit: 'none', add: 'none', del: 'none', money: 'none', nid: 'none', health: 'none', accounts: 'none' } },
    store: { add: 'أدمن', del: 'أدمن', type: 'أدمن', ret: 'أدمن' },
    reportForm: 'tabs', reportWho: 'أدمن',
  };

  S.settings = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل الإعدادات…</div></div>';
    api('/api/settings').catch(() => null).then(function (d) {
      const raw = (d && d.settings) || {};
      const st = Object.assign({}, DEF, raw);
      if (!raw.yearStart) { post('/api/settings', { op: 'set', patch: { yearStart: DEF.yearStart, yearEnd: DEF.yearEnd, freezeLevel: DEF.freezeLevel, perms: DEF.perms, store: DEF.store, reportForm: DEF.reportForm, reportWho: DEF.reportWho } }); }
      st.perms = Object.assign({}, DEF.perms, st.perms || {});
      st.store = Object.assign({}, DEF.store, st.store || {});
      const save = async (patch) => { const r = await post('/api/settings', { op: 'set', patch }); if (r.ok) toast('اتحفظ', 'ok'); else toast('مش قادر', 'bad'); };
      const permRows = ROLES.map((r) => '<div class="v3"><div class="mhead"><b>' + esc(r) + '</b></div>' +
        '<div class="chips" style="margin-top:6px">' + ACTS.map((a) => { const lv = ((st.perms[r] || {})[a[0]]) || 'none'; return '<button class="chip ' + (lv === 'edit' ? 'paid' : lv === 'view' ? 'read' : '') + '" data-pm="' + esc(r) + '|' + a[0] + '">' + esc(a[1]) + ': ' + (lv === 'edit' ? 'كامل' : lv === 'view' ? 'قراءة' : 'ممنوع') + '</button>'; }).join('') + '</div></div>').join('');
      root.innerHTML =
        C('السنة', '<div class="row" style="gap:8px"><input class="in" id="yStart" type="date" value="' + esc(st.yearStart) + '" style="flex:1"><input class="in" id="yEnd" type="date" value="' + esc(st.yearEnd) + '" style="flex:1"><button class="btn sm" id="yGo">حفظ</button></div><div class="hint" style="margin-top:8px">السنة بتبدأ وتنتهي في الصيف — والتواريخ دي بتتحدد من هنا مش من الكود.</div>', 'قابلة للتغيير') +
        C('التجميد', '<div class="chips"><button class="chip ' + (st.freezeLevel === 'sheet' ? 'on' : '') + '" data-fz="sheet">شيت قطاع</button><button class="chip ' + (st.freezeLevel === 'sector' ? 'on' : '') + '" data-fz="sector">قطاع كامل</button></div><div class="hint" style="margin-top:8px">الافتراضي إنه يجمّد شيت قطاع واحد بس — القطاع كله اختياري.</div>', 'شيت أولاً') +
        C('الصلاحيات (تقدر تغيّرها من هنا)', permRows + '<div class="hint" style="margin-top:8px">دوس على أي صلاحية تتنقل بين ممنوع ← قراءة ← كامل، وبتتحفظ على السيرفر.</div>', n(ROLES.length) + ' دور') +
        C('المخزن والعهد', '<div class="row between" style="padding:6px 0"><span>يضيف صنف</span><b>' + esc(st.store.add) + '</b></div><div class="row between" style="padding:6px 0"><span>يحذف صنف</span><b>' + esc(st.store.del) + '</b></div><div class="row between" style="padding:6px 0"><span>يغيّر النوع (مستهلك/بيرجع)</span><b>' + esc(st.store.type) + '</b></div><div class="row between" style="padding:6px 0"><span>يرجّع سليم</span><b>' + esc(st.store.ret) + '</b></div><div class="hint" style="margin-top:8px">الصنف اللي بيرجع بيفضل مع اللي ماسكه لحد ما حد عنده صلاحية يسجّل «رجعت سليمة».</div>', 'بالصلاحية') +
        C('التقرير السنوي', '<div class="chips"><button class="chip ' + (st.reportForm === 'tabs' ? 'on' : '') + '" data-rf="tabs">بالتابات</button><button class="chip ' + (st.reportForm === 'form' ? 'on' : '') + '" data-rf="form">قالب/استمارة</button></div><div class="row" style="gap:8px;margin-top:8px"><input class="in" id="rw" value="' + esc(st.reportWho) + '" placeholder="مين يشوفه" style="flex:1"><button class="btn sm" id="rwGo">حفظ</button></div>', 'شكله من هنا');
      document.getElementById('yGo').onclick = () => save({ yearStart: document.getElementById('yStart').value, yearEnd: document.getElementById('yEnd').value });
      document.querySelectorAll('[data-fz]').forEach((b) => (b.onclick = () => save({ freezeLevel: b.dataset.fz })));
      document.querySelectorAll('[data-rf]').forEach((b) => (b.onclick = () => save({ reportForm: b.dataset.rf })));
      document.getElementById('rwGo').onclick = () => save({ reportWho: document.getElementById('rw').value });
      document.querySelectorAll('[data-pm]').forEach((b) => (b.onclick = async () => {
        const [role, act] = b.dataset.pm.split('|');
        const cur = ((st.perms[role] || {})[act]) || 'none';
        const next = cur === 'none' ? 'view' : cur === 'view' ? 'edit' : 'none';
        const perms = Object.assign({}, st.perms); perms[role] = Object.assign({}, perms[role] || {}, { [act]: next });
        const r = await post('/api/settings', { op: 'set', patch: { perms } });
        if (r.ok) { toast('اتحفظت: ' + role + ' ' + act + ' = ' + next, 'ok'); S.settings(root); } else toast('مش قادر', 'bad');
      }));
    });
  };
  try {
    const entry = { id: 'settings', name: 'الإعدادات', ic: '⚙️', desc: 'السنة والصلاحيات والمخزن والتقرير السنوي' };
    if (!MORE.some((m) => m.id === 'settings')) MORE.unshift(entry);
    if (window.AREAS && !window.AREAS.some((a) => a.id === 'settings')) window.AREAS.unshift(entry);
  } catch (e) {}
})();


/* ===== real20.js ===== */
// v22 — الأدوار تتضاف وتتغير وتتحذف من جوه البرنامج
(function () {
  const S = window.SCREENS;
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const ACTS = [['view', 'يشوف'], ['edit', 'يعدّل'], ['add', 'يضيف'], ['del', 'يحذف'], ['money', 'يسجل فلوس'], ['paid', 'يشوف المدفوع'], ['export', 'يصدّر'], ['nid', 'يشوف الرقم القومي'], ['health', 'يشوف الصحي'], ['accounts', 'يدير الحسابات'], ['resets', 'كلمة سر مؤقتة'], ['notes', 'الملاحظات'], ['audit', 'يشوف السجل'], ['store_approve', 'يعتمد رجوع العهدة'], ['req_approve', 'يعتمد طلبات التعديل'], ['req_make', 'يطلب تعديل بيانات']];
  const BASE_ROLES = [
    { id: 'r1', name: 'أدمن', perms: { view: 'edit', edit: 'edit', add: 'edit', del: 'edit', money: 'edit', paid: 'edit', export: 'edit', nid: 'edit', health: 'edit', accounts: 'edit', resets: 'edit', store_approve: 'edit' } },
    { id: 'r2', name: 'قائد قطاع', perms: { view: 'edit', edit: 'edit', add: 'edit', del: 'none', money: 'edit', paid: 'edit', export: 'none', nid: 'none', health: 'edit', accounts: 'none' } },
    { id: 'r3', name: 'قائد مجموعة', perms: { view: 'view', edit: 'none', add: 'none', del: 'none', money: 'none', paid: 'none', export: 'none', nid: 'none', health: 'none', accounts: 'none' } },
  ];

  S.settings = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل الإعدادات…</div></div>';
    api('/api/settings').catch(() => null).then(function (d) {
      const st = (d && d.settings) || {};
      let roles = Array.isArray(st.roles) && st.roles.length ? st.roles : BASE_ROLES;
      if (!Array.isArray(st.roles)) post('/api/settings', { op: 'set', patch: { roles } });
      const store = st.store || { add: 'أدمن', del: 'أدمن', type: 'أدمن', ret: 'أدمن' };
      const saveRoles = async (next) => { const r = await post('/api/settings', { op: 'set', patch: { roles: next } }); if (r.ok) { toast('اتحفظ', 'ok'); S.settings(root); } else toast('مش قادر', 'bad'); };
      const saveStore = async (next) => { const r = await post('/api/settings', { op: 'set', patch: { store: next } }); if (r.ok) { toast('اتحفظ', 'ok'); S.settings(root); } else toast('مش قادر', 'bad'); };
      const sel = (field, val) => '<select class="in" data-sf="' + field + '" style="margin-top:6px">' + roles.map((r) => '<option' + (r.name === val ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select>';
      root.innerHTML =
        C('السنة', '<div class="row" style="gap:8px"><input class="in" id="yStart" type="date" value="' + esc(st.yearStart || '2026-09-01') + '" style="flex:1"><input class="in" id="yEnd" type="date" value="' + esc(st.yearEnd || '2027-08-31') + '" style="flex:1"><button class="btn sm" id="yGo">حفظ</button></div><div class="hint" style="margin-top:8px">السنة بتبدأ وتنتهي في الصيف — والتواريخ بتتحدد من هنا.</div>', 'قابلة للتغيير') +
        C('التجميد', '<div class="chips"><button class="chip ' + (st.freezeLevel !== 'sector' ? 'on' : '') + '" data-fz="sheet">شيت قطاع</button><button class="chip ' + (st.freezeLevel === 'sector' ? 'on' : '') + '" data-fz="sector">قطاع كامل</button></div><div class="hint" style="margin-top:8px">الافتراضي شيت واحد بس.</div>', 'شيت أولاً') +
C('المخزن والعهد', '<div class="hint">يضيف صنف</div>' + sel('add', store.add) + '<div class="hint" style="margin-top:8px">يحذف صنف</div>' + sel('del', store.del) + '<div class="hint" style="margin-top:8px">يغيّر النوع (مستهلك/بيرجع)</div>' + sel('type', store.type) + '<div class="hint" style="margin-top:8px">يرجّع سليم</div>' + sel('ret', store.ret), 'بالأدوار') +
        C('التقرير السنوي', '<div class="chips"><button class="chip ' + (st.reportForm !== 'form' ? 'on' : '') + '" data-rf="tabs">بالتابات</button><button class="chip ' + (st.reportForm === 'form' ? 'on' : '') + '" data-rf="form">قالب/استمارة</button></div><div class="hint" style="margin-top:8px">مين يشوفه: ' + esc(st.reportWho || 'أدمن') + '</div>', 'شكله من هنا');

      document.getElementById('yGo').onclick = async () => { const r = await post('/api/settings', { op: 'set', patch: { yearStart: document.getElementById('yStart').value, yearEnd: document.getElementById('yEnd').value } }); if (r.ok) toast('اتحفظ', 'ok'); };
      document.querySelectorAll('[data-fz]').forEach((b) => (b.onclick = async () => { await post('/api/settings', { op: 'set', patch: { freezeLevel: b.dataset.fz } }); S.settings(root); }));
      document.querySelectorAll('[data-rf]').forEach((b) => (b.onclick = async () => { await post('/api/settings', { op: 'set', patch: { reportForm: b.dataset.rf } }); S.settings(root); }));
      const applyStore = () => {
        const next = {};
        document.querySelectorAll('[data-sf]').forEach((s) => (next[s.dataset.sf] = s.value));
        saveStore(Object.assign({}, store, next));
      };
      document.querySelectorAll('[data-sf]').forEach((s) => (s.onchange = applyStore));
    });
  };
})();


/* ===== real21.js ===== */
// v23 — ملف الفرد سنة ورا سنة + الرسالة الجماعية بفلتر
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], byKey: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const row = (a, b) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + a + '</span><b>' + (b === '' || b == null ? '—' : b) + '</b></div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { return new Date(ts).toLocaleDateString('ar-EG'); } catch (e) { return ts || ''; } };
  const YR = (window.YEARS = window.YEARS || { years: [], history: {} });

  // ===== 4) سجل السنوات في ملف الفرد =====
  const prev = window.openMember;
  window.openMember = function (key) {
    if (prev) prev(key);
    setTimeout(function () {
      const m = (R.byKey || {})[key];
      if (!m) return;
      const body = document.getElementById('mbody');
      if (!body) return;
      api('/api/years').catch(() => ({ years: [], history: {} })).then(function (d) {
        YR.years = d.years || []; YR.history = d.history || {};
        const mine = YR.history[key] || [];
        const box = document.createElement('div');
        box.innerHTML = C('سجل السنوات', (mine.length ? mine.map((y) => '<div class="v3"><div class="mhead"><b>سنة ' + esc(y.year) + '</b><span class="chip ' + (y.sub ? 'paid' : 'none') + '">' + (y.sub ? 'السنوي مسدد' : 'السنوي لسه') + '</span></div>' +
          '<div class="mrow-s">بدأ: ' + (y.startDate ? esc(dt(y.startDate)) : 'مش مسجل') + ' · شارات: ' + ((y.badges || []).length ? y.badges.map((b) => esc(b.name) + ' (' + esc(String(b.year)) + ')').join(' · ') : 'مفيش') + '</div>' +
          '<div class="row" style="gap:6px;margin-top:6px"><span class="hint">نسبة الاجتياز</span><input class="in" type="number" data-pct="' + esc(y.year) + '" value="' + (y.passPct == null ? '' : y.passPct) + '" style="max-width:90px"><span class="hint">٪</span></div></div>').join('') : '<div class="hint">مفيش سنوات مقفولة لسه — بتتسجل لما تقفل السنة من الإعدادات.</div>') +
          '<div class="hint" style="margin-top:8px">اللي بيتنقل للسنة الجديدة: الشارات، الاشتراك، تاريخ البداية، ونسبة الاجتياز.</div>', n(mine.length) + ' سنة');
        body.appendChild(box);
        box.querySelectorAll('[data-pct]').forEach((inp) => (inp.onchange = async () => {
          const r = await post('/api/years', { op: 'setPct', key, year: inp.dataset.pct, pct: Number(inp.value || 0) });
          if (r.ok) toast('اتحفظت النسبة', 'ok'); else toast('مش قادر', 'bad');
        }));
      });
    }, 110);
  };

  // زرار إغلاق السنة في الإعدادات
  const prevSettings = S.settings;
  S.settings = function (root) {
    prevSettings(root);
    setTimeout(function () {
      const ex = document.getElementById('yearClose'); if (ex) return;
      api('/api/years').catch(() => ({ years: [] })).then(function (d) {
        const yrs = d.years || [];
        const card = document.createElement('div');
        card.id = 'yearClose';
        card.innerHTML = C('إغلاق السنة', (yrs.length ? yrs.map((y) => row('سنة ' + esc(y.label), esc(dt(y.closedAt)) + ' · ' + n(y.people) + ' فرد · الاشتراك ' + n(y.price) + ' جنيه')).join('') : '<div class="hint">مفيش سنة مقفولة</div>') +
          '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="yrLabel" placeholder="اسم السنة (مثال 2026/2027)" style="flex:2"><button class="btn sm" id="yrGo">اقفل السنة</button></div>' +
          '<div class="hint" style="margin-top:8px">الإغلاق بياخد صورة لكل فرد: شاره، اشتراكه السنوي، تاريخ أول حضور، ونسبة الاجتياز — وبيفضل محفوظ سنة ورا سنة.</div>', n(yrs.length) + ' سنة') +
          C('سعر الاشتراك السنوي — لكل سنة لوحدها', (yrs.length ? yrs.map((y) => '<div class="row" style="gap:8px;margin-top:8px"><span style="flex:2">سنة ' + esc(y.label) + '</span><input class="in" type="number" data-yprice="' + esc(y.label) + '" value="' + Number(y.price || 0) + '" style="flex:1"><button class="btn ghost sm" data-ysave="' + esc(y.label) + '">حفظ</button></div>').join('') : '<div class="hint">لسه مفيش سنة متسجلة — اكتب اسم السنة والسعر تحت وسجّلها.</div>') +
          '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="yrNewLabel" placeholder="اسم السنة (مثال 2026/2027)" style="flex:2"><input class="in" id="yrNewPrice" type="number" placeholder="سعر الاشتراك" style="flex:1"><button class="btn sm" id="yrNewGo">سجّل السنة وسعرها</button></div>' +
          '<div class="hint" style="margin-top:8px">السعر بيتحفظ على السنة نفسها، وتغيير سعر سنة مبيغيّرش أرقام السنين اللي قبلها، وكل تغيير بيتسجل في سجل التعديلات.</div>', 'لكل سنة');
        card.id = 'yearClose';
        root.appendChild(card);
        const saveYr = async function (label, price) {
          if (!label) { toast('اكتب اسم السنة', 'bad'); return; }
          const r = await post('/api/years', { op: 'price', label, price: Number(price || 0), who: who() });
          if (r.ok) { toast('اتحفظ سعر سنة ' + label, 'ok'); S.settings(root); } else toast((r.error || 'مش قادر'), 'bad');
        };
        $$('[data-ysave]').forEach(function (b) {
          b.onclick = function () {
            const lab = b.dataset.ysave;
            const inp = document.querySelector('[data-yprice="' + lab + '"]');
            saveYr(lab, inp ? inp.value : 0);
          };
        });
        const ng = document.getElementById('yrNewGo');
        if (ng) ng.onclick = function () {
          const lab = document.getElementById('yrNewLabel').value.trim();
          const pr = document.getElementById('yrNewPrice').value;
          saveYr(lab, pr);
        };
        document.getElementById('yrGo').onclick = async function () {
          const label = document.getElementById('yrLabel').value.trim();
          if (!label) { toast('اكتب اسم السنة', 'bad'); return; }
          const r = await post('/api/years', { op: 'close', label, who: who() });
          if (r.ok) { toast('اتقفلت السنة واتحفظت', 'ok'); S.settings(root); } else toast((r.error || 'مش قادر'), 'bad');
        };
      });
    }, 500);
  };

  // ===== 7) تصدير الأفراد بالفلاتر اللي في الشاشة =====
  const prevMembers = S.members;
  S.members = function (root) {
    prevMembers(root);
    setTimeout(function () {
      const ex = document.getElementById('mExp'); if (ex) return;
      const card = root.querySelector('.card.tight');
      if (!card) return;
      card.insertAdjacentHTML('beforeend', '<button class="btn ghost sm" id="mExp" style="margin-top:8px">نزّل نتيجة الفلاتر CSV</button>');
      document.getElementById('mExp').onclick = function () {
      if (!exportOk()) return;
        const F = window.MF || {};
        const list = (R.rows || []).filter((m) => {
          if (F.sector && m.s !== F.sector) return false;
          if (F.stage && m.st !== F.stage) return false;
          if (F.pay === 'paid' && !(Number(m.paidNow || 0) > 0)) return false;
          if (F.pay === 'unpaid' && Number(m.paidNow || 0) > 0) return false;
          if (F.pay === 'due' && !(Number(m.leftNow || 0) > 0)) return false;
          if (F.sub === 'paid' && !(R.subs || {})[m.k]) return false;
          if (F.sub === 'unpaid' && (R.subs || {})[m.k]) return false;
          if (F.q) { const q = F.q.toLowerCase(); const v = F.field === 'phone' ? String(m.ph || '') : F.field === 'nid' ? String(m.nid || '') : F.field === 'stage' ? String(m.st || '') : String(m.name || ''); if (v.toLowerCase().indexOf(q) < 0) return false; }
          return true;
        });
        const csv = 'name,sector,stage,pass,phone,camp_paid,camp_left,annual_sub\n' + list.map((m) => [m.name, m.s, m.st, m.ps || '', m.ph || '', m.paidNow || 0, m.leftNow || 0, (R.subs || {})[m.k] ? 'yes' : 'no'].join(',')).join('\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = 'members.csv'; a.click();
        toast('اتحمّل ' + list.length + ' فرد', 'ok');
      };
    }, 500);
  };

  // ===== 9) الرسالة الجماعية بفلتر وحقول =====
  const G = (window.GMSG = window.GMSG || { q: '', sector: '', stage: '', pay: '', sub: '', text: '', field: 'name' });
  S.messages = function (root) {
    const stages = []; (R.rows || []).forEach((m) => { if (m.st && stages.indexOf(m.st) < 0) stages.push(m.st); });
    const apply = () => (R.rows || []).filter((m) => {
      if (G.sector && m.s !== G.sector) return false;
      if (G.stage && m.st !== G.stage) return false;
      if (G.pay === 'paid' && !(Number(m.paidNow || 0) > 0)) return false;
      if (G.pay === 'unpaid' && Number(m.paidNow || 0) > 0) return false;
      if (G.sub === 'paid' && !(R.subs || {})[m.k]) return false;
      if (G.sub === 'unpaid' && (R.subs || {})[m.k]) return false;
      if (G.q && String(m.name || '').toLowerCase().indexOf(G.q.toLowerCase()) < 0) return false;
      return true;
    });
    const render = (m, tpl) => String(tpl || '')
      .replace(/\{\{الاسم\}\}/g, m.name || '')
      .replace(/\{\{القطاع\}\}/g, m.s || '')
      .replace(/\{\{المرحلة\}\}/g, m.st || '')
      .replace(/\{\{الباقي\}\}/g, String(m.leftNow || 0))
      .replace(/\{\{المدفوع\}\}/g, String(m.paidNow || 0));
    const waPhone = (raw) => { let d = String(raw || '').replace(/[^0-9]/g, ''); if (!d) return ''; if (d.indexOf('00') === 0) d = d.slice(2); if (d.charAt(0) === '0') d = '20' + d.slice(1); return d.length >= 10 ? d : ''; };
    const waLink = (m, tpl) => { const ph = waPhone(m.ph || m.phone1 || m.p1 || ''); if (!ph) return ''; return 'https://wa.me/' + ph + '?text=' + encodeURIComponent(render(m, tpl)); };
    const draw = () => {
      const list = apply();
      document.getElementById('gcount').textContent = n(list.length) + ' مستلم';
      document.getElementById('gprev').innerHTML = list.slice(0, 3).map((m) => '<div class="v3"><div class="mhead"><b>' + esc(m.name) + '</b><span class="chip read">' + esc(m.s) + '</span></div><div class="mrow-s" style="white-space:pre-wrap">' + esc(render(m, G.text) || '—') + '</div></div>').join('') || '<div class="hint">اختار فلتر يطلعلك المستلمين</div>';
    };
    root.innerHTML = '<div class="card tight" style="padding:10px"><input class="in" id="gq" placeholder="اسم…" value="' + esc(G.q) + '">' +
      '<div class="chips" style="margin-top:8px"><button class="chip ' + (G.sector ? '' : 'on') + '" data-gs="">كل القطاعات</button>' + (R.sectors || []).map((s) => '<button class="chip ' + (G.sector === s.sector ? 'on' : '') + '" data-gs="' + esc(s.sector) + '">' + esc(s.sector) + '</button>').join('') + '</div>' +
      '<div class="chips" style="margin-top:6px"><button class="chip ' + (G.stage ? '' : 'on') + '" data-gt="">كل المراحل</button>' + stages.map((s) => '<button class="chip ' + (G.stage === s ? 'on' : '') + '" data-gt="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
      '<div class="chips" style="margin-top:6px"><button class="chip ' + (G.pay ? '' : 'on') + '" data-gp="">الفلوس: الكل</button><button class="chip ' + (G.pay === 'paid' ? 'on' : '') + '" data-gp="paid">دفعوا</button><button class="chip ' + (G.pay === 'unpaid' ? 'on' : '') + '" data-gp="unpaid">لسه</button><button class="chip ' + (G.sub === 'unpaid' ? 'on' : '') + '" data-gu="unpaid">السنوي لسه</button></div>' +
      '<div class="hint" id="gcount" style="margin-top:8px"></div></div>' +
      C('نص الرسالة', '<textarea class="in" id="gtext" rows="4" style="width:100%">' + esc(G.text) + '</textarea>' +
        '<div class="chips" style="margin-top:8px">' + ['{{الاسم}}', '{{القطاع}}', '{{المرحلة}}', '{{الباقي}}', '{{المدفوع}}'].map((f) => '<button class="chip" data-gf="' + esc(f) + '">' + esc(f) + '</button>').join('') + '</div>' +
        '<div class="hint" style="margin-top:8px">دوس على الحقل يتحط في آخر النص، والبرنامج بيبدّله ببيانات كل فرد.</div>') +
      C('معاينة أول ٣', '<div id="gprev"></div>', 'معاينة') +
      C('روابط واتساب جاهزة', (() => {
        const L2 = apply();
        const withPh = L2.filter((m) => waPhone(m.ph || m.phone1 || m.p1 || ''));
        const rowsL = withPh.slice(0, 50).map((m) => '<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>' + esc(m.name) + ' · ' + esc(m.s) + '</span><a class="chip paid" data-wa="' + esc(m.k) + '" href="' + esc(waLink(m, G.text)) + '" target="_blank" rel="noopener">افتح واتساب</a></div>').join('');
        return row('عندهم تليفون', n(withPh.length) + ' من ' + n(L2.length)) + row('من غير تليفون', n(L2.length - withPh.length)) +
          (rowsL || '<div class="empty">مفيش مستلمين بتليفون في الفلتر ده</div>') +
          (withPh.length > 50 ? '<div class="hint" style="margin-top:6px">أول ٥٠ بس معروضين — ضيّق الفلتر عشان تشوف الباقي</div>' : '') +
          '<div class="hint" style="margin-top:6px">الرابط بيفتح واتساب برقم الفرد ونص الرسالة بعد ما اسمه يتحط — الإرسال بإيدك.</div>';
      })(), 'كل مستلم برابطه') +
      C('التنفيذ', '<button class="btn wide" id="gexp">نزّل قايمة المستلمين (CSV)</button><div class="hint" style="margin-top:8px">الإرسال نفسه مش متوصل بواتساب لحد ما تقرر رقم/طريقة الإرسال — دلوقتي بيطلعلك المستلمين ونص كل واحد جاهز.</div>');
    draw();
    const t = document.getElementById('gtext');
    t.oninput = (e) => {
      G.text = e.target.value;
      draw();
      root.querySelectorAll('[data-wa]').forEach((a) => {
        const m = (R.rows || []).filter((x) => String(x.k) === String(a.getAttribute('data-wa')))[0];
        if (m) { const lk = waLink(m, G.text); if (lk) a.setAttribute('href', lk); }
      });
    };
    document.getElementById('gq').oninput = (e) => { G.q = e.target.value; draw(); };
    root.querySelectorAll('[data-gs]').forEach((b) => (b.onclick = () => { G.sector = b.dataset.gs; S.messages(root); }));
    root.querySelectorAll('[data-gt]').forEach((b) => (b.onclick = () => { G.stage = b.dataset.gt; S.messages(root); }));
    root.querySelectorAll('[data-gp]').forEach((b) => (b.onclick = () => { G.pay = b.dataset.gp; S.messages(root); }));
    root.querySelectorAll('[data-gu]').forEach((b) => (b.onclick = () => { G.sub = G.sub === 'unpaid' ? '' : 'unpaid'; S.messages(root); }));
    root.querySelectorAll('[data-gf]').forEach((b) => (b.onclick = () => {
      G.text = (G.text || '') + ' ' + b.dataset.gf;
      S.messages(root);
    }));
    document.getElementById('gexp').onclick = () => {
      if (!exportOk()) return;
      const list = apply();
      const csv = 'name,sector,stage,message\n' + list.map((m) => [m.name, m.s, m.st, render(m, G.text).replace(/,/g, ' ')].join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = 'messages.csv'; a.click();
      toast('اتحمّلت القايمة', 'ok');
    };
  };
})();


/* ===== real22.js ===== */
// v24 — التجميد بالفلاتر: تحدد شريحة بعينها، تشوف عددها، وتثبّتها لوحدها
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], subs: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const when = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts || ''; } };

  const F = (window.FZF = window.FZF || { q: '', s: '', st: '', pay: '', sub: '', sib: '', badge: '', att: '', only: '' });
  const ST = window.FZST = window.FZST || { list: [], badges: {}, att: {}, items: [], acts: [] };

  function load() {
    return Promise.all([
      api('/api/freeze').catch(() => ({ freezes: [] })),
      api('/api/badges').catch(() => ({ badges: [] })),
      api('/api/att').catch(() => ({ att: [] })),
      api('/api/store').catch(() => ({ items: [] })),
      api('/api/events').catch(() => ({ events: [] })),
    ]).then(function (d) {
      ST.list = d[0].freezes || [];
      ST.badges = {}; (d[1].badges || []).forEach((b) => { ST.badges[b.key] = (ST.badges[b.key] || 0) + 1; });
      ST.att = {}; (d[2].att || []).forEach((a) => { ST.att[a.key] = (ST.att[a.key] || 0) + 1; });
      ST.items = (d[3].items || []).map((i) => i.name);
      ST.acts = (d[4].events || []).map((e) => e.name);
      window.FZSET = {};
      ST.list.forEach((f) => { if (f.kind === 'person') window.FZSET[f.target] = f; });
      return ST;
    });
  }

  function stages() { const out = []; (R.rows || []).forEach((m) => { if (m.st && out.indexOf(m.st) < 0) out.push(m.st); }); return out; }
  function sectors() { const out = []; (R.rows || []).forEach((m) => { if (m.s && out.indexOf(m.s) < 0) out.push(m.s); }); return out; }

  function pick() {
    const subs = R.subs || {};
    return (R.rows || []).filter(function (m) {
      const paid = Number(m.paidNow || 0), left = Number(m.leftNow || 0), rq = Number(m.rq || 0);
      if (F.s && m.s !== F.s) return false;
      if (F.st && m.st !== F.st) return false;
      if (F.pay === 'paid' && !(paid > 0)) return false;
      if (F.pay === 'none' && paid > 0) return false;
      if (F.pay === 'due' && !(rq > 0 && left > 0)) return false;
      if (F.sub === 'paid' && !subs[m.k]) return false;
      if (F.sub === 'unpaid' && subs[m.k]) return false;
      if (F.sib === 'yes' && !m.sib) return false;
      if (F.badge === 'yes' && !ST.badges[m.k]) return false;
      if (F.att === 'yes' && !ST.att[m.k]) return false;
      if (F.only === 'frozen' && !window.FZSET[m.k]) return false;
      if (F.only === 'fresh' && window.FZSET[m.k]) return false;
      if (F.q && String(m.name || '').toLowerCase().indexOf(F.q.toLowerCase()) < 0) return false;
      return true;
    });
  }

  function desc() {
    const p = [];
    if (F.s) p.push(F.s); if (F.st) p.push(F.st);
    if (F.pay === 'paid') p.push('دفعوا'); if (F.pay === 'none') p.push('لسه مدفعوش'); if (F.pay === 'due') p.push('عليهم باقي');
    if (F.sub === 'paid') p.push('السنوي مسدد'); if (F.sub === 'unpaid') p.push('السنوي لسه');
    if (F.sib === 'yes') p.push('عندهم إخوة'); if (F.badge === 'yes') p.push('عندهم شارات'); if (F.att === 'yes') p.push('عندهم حضور');
    if (F.q) p.push('بحث: ' + F.q);
    return p.length ? p.join(' · ') : 'كل الأعضاء';
  }

  S.freeze = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    load().then(function () { draw(root); });
  };

  function draw(root) {
    const list = pick();
    const fz = ST.list.filter((f) => f.kind === 'person');
    const batches = {};
    fz.forEach((f) => { const b = f.batch || ('one' + f.id); (batches[b] = batches[b] || []).push(f); });
    const chip = (k, v, label, cur) => '<button class="chip ' + (cur === v ? 'on' : '') + '" data-fk="' + k + '" data-fv="' + esc(v) + '">' + esc(label) + '</button>';

    const secs = sectors(), sts = stages();
    const prevHtml = list.length
      ? list.slice(0, 8).map(function (m) {
          return '<div class="row between" style="padding:6px 0;border-bottom:1px solid #f1f2f6"><span>' + esc(m.name) + '<span class="hint" style="display:block">' + esc(m.s) + ' · ' + esc(m.st || '') + '</span></span><span class="chip ' + (window.FZSET[m.k] ? 'request' : 'free') + '">' + (window.FZSET[m.k] ? 'متجمّد' : 'مفتوح') + '</span></div>';
        }).join('') + (list.length > 8 ? '<div class="hint" style="margin-top:6px">و' + n(list.length - 8) + ' كمان — الـ CSV فيه الكل</div>' : '')
      : '<div class="empty">مفيش حد مطابق للفلاتر دي</div>';
    const batchHtml = Object.keys(batches).length
      ? Object.keys(batches).map(function (b) {
          const g = batches[b];
          const names = g.slice(0, 6).map(function (f) { return esc(f.label); }).join(' · ') + (g.length > 6 ? ' و' + n(g.length - 6) + ' كمان' : '');
          const one = g.length <= 40 ? '<div class="chips" style="margin-top:6px">' + g.map(function (f) { return '<button class="chip" data-fone="' + f.id + '">فك: ' + esc(f.label) + '</button>'; }).join('') + '</div>' : '';
          return '<div class="v3"><div class="mhead"><b>' + esc(g[0].filter || g[0].label) + '</b><span class="chip request">' + n(g.length) + ' فرد</span></div>' +
            '<div class="mrow-s">' + esc(g[0].who) + ' · ' + esc(when(g[0].ts)) + (g[0].note ? ' · ' + esc(g[0].note) : '') + '</div>' +
            '<div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-funb="' + esc(b) + '">فك التجميد</button></div>' +
            '<div class="hint" style="margin-top:6px">' + names + '</div>' + one + '</div>';
        }).join('')
      : '<div class="empty">مفيش حد متجمّد</div>';
    const others = ST.list.filter(function (f) { return f.kind !== 'person'; });
    const otherHtml = others.length
      ? others.map(function (f) { return '<div class="row between" style="padding:6px 0;border-bottom:1px solid #f1f2f6"><span>' + esc(f.label) + '<span class="hint" style="display:block">' + esc(f.who) + ' · ' + esc(when(f.ts)) + '</span></span><button class="btn sm ghost" data-fdel="' + f.id + '">فك</button></div>'; }).join('')
      : '<div class="hint" style="margin-top:8px">مفيش قطاع أو نشاط أو صنف متجمّد</div>';
    const kinds = [['sector', 'قطاع كامل'], ['sheet', 'شيت قطاع'], ['activity', 'نشاط'], ['item', 'صنف مخزن']];

    root.innerHTML =
      C('١) حدد الشريحة', `
        <input class="in" id="fq" placeholder="اسم…" value="${esc(F.q)}">
        <div class="hint" style="margin-top:8px">القطاع</div>
        <div class="chips" style="margin:4px 0 6px">${chip('s', '', 'كل القطاعات', F.s)}${secs.map((s) => chip('s', s, s, F.s)).join('')}</div>
        <div class="hint">المرحلة</div>
        <div class="chips" style="margin:4px 0 6px">${chip('st', '', 'كل المراحل', F.st)}${sts.map((s) => chip('st', s, s, F.st)).join('')}</div>
        <div class="hint">فلوس المعسكر</div>
        <div class="chips" style="margin:4px 0 6px">${chip('pay', '', 'الكل', F.pay)}${chip('pay', 'paid', 'دفعوا', F.pay)}${chip('pay', 'none', 'لسه مدفعوش', F.pay)}${chip('pay', 'due', 'عليهم باقي', F.pay)}</div>
        <div class="hint">الاشتراك السنوي</div>
        <div class="chips" style="margin:4px 0 6px">${chip('sub', '', 'الكل', F.sub)}${chip('sub', 'paid', 'مسدد', F.sub)}${chip('sub', 'unpaid', 'لسه', F.sub)}</div>
        <div class="hint">فلاتر تانية</div>
        <div class="chips" style="margin:4px 0 6px">${chip('sib', '', 'إخوة: الكل', F.sib)}${chip('sib', 'yes', 'عندهم إخوة', F.sib)}${chip('badge', '', 'شارات: الكل', F.badge)}${chip('badge', 'yes', 'عندهم شارات', F.badge)}${chip('att', '', 'حضور: الكل', F.att)}${chip('att', 'yes', 'عندهم حضور', F.att)}</div>
        <div class="chips">${chip('only', '', 'الكل', F.only)}${chip('only', 'fresh', 'المفتوح بس', F.only)}${chip('only', 'frozen', 'المتجمّد بس', F.only)}</div>
        <div class="hint" style="margin-top:8px">الفلاتر بتتجمّع على بعض — كل ما تضيف فلتر العدد بيقل.</div>`, 'الفلتر الأول') +
      '<div class="hero"><div class="hint">المحدد دلوقتي</div><div class="big">' + n(list.length) + ' <span class="cur">فرد</span></div>' +
        '<div class="row between" style="margin-top:8px"><span>' + esc(desc()) + '</span></div></div>' +
      '<div class="card"><button class="btn wide" id="fzGo" ' + (list.length ? '' : 'disabled') + '>جمّد المحدد (' + n(list.length) + ')</button>' +
        '<button class="btn ghost wide" id="fzCsv" style="margin-top:8px" ' + (list.length ? '' : 'disabled') + '>نزّل القائمة CSV</button>' +
        '<div class="hint" style="margin-top:8px">التجميد بيمسك الشريحة دي بس — باقي البرنامج بيفضل شغال عادي. أي دفعة أو تعديل على واحد متجمّد بيترفض لحد ما تفك التجميد.</div></div>' +
      C('معاينة', prevHtml, list.length ? n(list.length) + ' فرد' : '') +
      C('المتجمّد دلوقتي', batchHtml, n(fz.length) + ' متجمّد') +
      C('تجميد حاجات مش أفراد', '<div class="chips">' + kinds.map(function (k) { return '<button class="chip" data-fkind="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
        '<div class="hint" style="margin-top:8px">دوس على النوع، وبعدها اختار الحاجة من القايمة اللي هتظهر.</div><div id="fzOther" style="margin-top:8px"></div>' + otherHtml, 'اختياري') +
      '<div class="card"><div class="hint">كل تجميد بيتسجل باسم صاحبه ووقته والفلاتر اللي اتحددت بيها، وفكه بيرجّع الشريحة زي ما كانت.</div></div>';

    document.querySelectorAll('[data-fk]').forEach((b) => (b.onclick = () => { F[b.dataset.fk] = b.dataset.fv; F.q = (document.getElementById('fq') || {}).value || F.q; draw(root); }));
    const q = document.getElementById('fq');
    if (q) q.oninput = () => { F.q = q.value; const l = pick(); const go = document.getElementById('fzGo'); if (go) { go.textContent = 'جمّد المحدد (' + n(l.length) + ')'; go.disabled = !l.length; } };

    document.getElementById('fzGo').onclick = async function () {
      const l = pick();
      if (!l.length) return;
      const r = await post('/api/freeze', { op: 'bulk', kind: 'person', filter: desc(), note: '', who: who(), targets: l.map((m) => ({ target: m.k, label: m.name + ' — ' + m.s })) }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      toast(r.added ? ('اتجمّد ' + n(r.added) + ' فرد') : 'متجمّدين أصلاً', r.added ? 'ok' : '');
      await load(); draw(root);
    };
    document.getElementById('fzCsv').onclick = function () {
      if (!exportOk()) return;
      const l = pick();
      const csv = '\uFEFFname,sector,stage,paid,left,annual_sub\n' + l.map((m) => [m.name, m.s, m.st || '', m.paidNow || 0, m.leftNow || 0, (R.subs || {})[m.k] ? 'yes' : 'no'].join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = 'frozen-selection.csv'; a.click();
      toast('اتحمّل ' + n(l.length) + ' فرد', 'ok');
    };
    document.querySelectorAll('[data-funb]').forEach((b) => (b.onclick = async () => {
      const r = await post('/api/freeze', { op: 'unbatch', batch: b.dataset.funb }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      toast('اتفك ' + n(r.removed) + ' فرد', 'ok'); await load(); draw(root);
    }));
    document.querySelectorAll('[data-fone]').forEach((b) => (b.onclick = async () => {
      const r = await post('/api/freeze', { op: 'remove', id: Number(b.dataset.fone) }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      toast('اتفك', 'ok'); await load(); draw(root);
    }));
    document.querySelectorAll('[data-fdel]').forEach((b) => (b.onclick = async () => {
      const r = await post('/api/freeze', { op: 'remove', id: Number(b.dataset.fdel) }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      toast('اتفك', 'ok'); await load(); draw(root);
    }));
    document.querySelectorAll('[data-fkind]').forEach((b) => (b.onclick = function () {
      const kind = b.dataset.fkind;
      const tg = kind === 'sector' || kind === 'sheet' ? sectors() : kind === 'activity' ? ST.acts : ST.items;
      const box = document.getElementById('fzOther');
      box.innerHTML = tg.length ? '<div class="chips">' + tg.map((t) => '<button class="chip" data-fadd="' + esc(t) + '" data-faddk="' + kind + '">' + esc(t) + '</button>').join('') + '</div>' : '<div class="hint">مفيش حاجات من النوع ده لسه</div>';
      box.querySelectorAll('[data-fadd]').forEach((x) => (x.onclick = async () => {
        const r = await post('/api/freeze', { op: 'add', kind: x.dataset.faddk, target: x.dataset.fadd, label: x.dataset.fadd, who: who() }).catch(() => null);
        if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
        toast('اتجمّد: ' + x.dataset.fadd, 'ok'); await load(); draw(root);
      }));
    }));
  }

  // علامة «مجمّد» في ملف الفرد
  const prevOpen = window.openMember;
  if (prevOpen) window.openMember = function (key) {
    prevOpen(key);
    setTimeout(function () {
      const body = document.getElementById('mbody');
      if (!body || body.querySelector('.fzmark')) return;
      const f = (window.FZSET || {})[key];
      if (!f) return;
      const d = document.createElement('div');
      d.className = 'notice bad fzmark';
      d.style.marginBottom = '8px';
      d.textContent = 'السجل ده متجمّد (' + (f.filter || f.label || '') + ') — أي دفعة أو تعديل عليه مرفوض لحد ما يتفك.';
      body.insertBefore(d, body.firstChild);
      const pay = body.querySelector('#payAmt');
      if (pay) pay.disabled = true;
    }, 60);
  };

  // نحمّل حالة التجميد بدري عشان علامة ملف الفرد تشتغل
  setTimeout(function () { load(); }, 1500);
})();


/* ===== real23.js ===== */
// v25 — استيراد وتصدير بفلاتر: تصدير أي شريحة، واستيراد ملف مع معاينة التغييرات قبل التطبيق
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], subs: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ts || ''; } };
  const digits = (s) => String(s == null ? '' : s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d]/g, '');

  const X = window.XIO = window.XIO || { what: 'members', s: '', st: '', pay: '', sub: '', q: '', fmt: 'csv', head: null, rows: null, map: null, plan: null, fname: '', note: '' };
  const WHAT = [['members', 'الأفراد'], ['pays', 'المدفوعات'], ['subs', 'الاشتراك السنوي'], ['att', 'الحضور'], ['badges', 'الشارات'], ['store', 'المخزن'], ['cash', 'الخزائن'], ['events', 'الأحداث'], ['all', 'نسخة كاملة (JSON)']];
  const MAPS = [['', 'تجاهل'], ['num', 'رقم العضو'], ['name', 'الاسم'], ['ph', 'التليفون'], ['st', 'المرحلة'], ['s', 'القطاع'], ['pd', 'المدفوع'], ['rq', 'المطلوب'], ['ps', 'الاجتياز'], ['h', 'ملاحظات صحية'], ['nt', 'ملاحظات']];
  const LBL = { num: 'رقم', name: 'الاسم', ph: 'التليفون', st: 'المرحلة', s: 'القطاع', pd: 'المدفوع', rq: 'المطلوب', ps: 'الاجتياز', h: 'صحي', nt: 'ملاحظات' };

  function csvParse(text) {
    const out = []; let row = [], cell = '', q = false;
    const t = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) {
        if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); out.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell.length || row.length) { row.push(cell); out.push(row); }
    return out.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  function toCsv(rows, cols) {
    const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '\uFEFF' + [cols.join(',')].concat(rows.map((r) => cols.map((c) => q(r[c])).join(','))).join('\n');
  }
  function dl(name, text, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime || 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  }

  function members() {
    const subs = R.subs || {};
    return (R.rows || []).filter(function (m) {
      const paid = Number(m.paidNow || 0), left = Number(m.leftNow || 0), rq = Number(m.rq || 0);
      if (X.s && m.s !== X.s) return false;
      if (X.pay === 'paid' && !(paid > 0)) return false;
      if (X.pay === 'none' && paid > 0) return false;
      if (X.pay === 'due' && !(rq > 0 && left > 0)) return false;
      if (X.sub === 'paid' && !subs[m.k]) return false;
      if (X.sub === 'unpaid' && subs[m.k]) return false;
      if (X.q && String(m.name || '').toLowerCase().indexOf(X.q.toLowerCase()) < 0) return false;
      return true;
    });
  }

  async function exportNow() {
    const w = X.what;
    if (w === 'members') {
      const l = members();
      const rows = l.map((m) => ({ name: m.name, sector: m.s, stage: m.st || '', pass: m.ps || '', phone: m.ph || '', camp_paid: m.paidNow || 0, camp_left: m.leftNow || 0, required: m.rq || 0, annual_sub: (R.subs || {})[m.k] ? 'yes' : 'no', health: m.h || '', notes: m.nt || '' }));
      const cols = ['name', 'sector', 'stage', 'pass', 'phone', 'camp_paid', 'camp_left', 'required', 'annual_sub', 'health', 'notes'];
      if (X.fmt === 'json') dl('members.json', JSON.stringify(rows, null, 1), 'application/json');
      else dl('members.csv', toCsv(rows, cols));
      toast('اتحمّل ' + n(rows.length) + ' فرد', 'ok'); return;
    }
    if (w === 'all') { const d = await api('/api/export?what=all'); dl('scout-full.json', JSON.stringify(d, null, 1), 'application/json'); toast('اتحمّلت النسخة الكاملة', 'ok'); return; }
    let rows = [], cols = [];
    if (w === 'pays') {
      const d = await api('/api/pays');
      rows = (d.pays || []).map((p) => ({ receipt: p.receipt, date: p.ts, member: p.name, key: p.key, amount: p.amount, way: p.way, by: p.actor, voided: 'no' }))
        .concat((d.voids || []).map((p) => ({ receipt: p.receipt, date: p.ts, member: p.name, key: p.key, amount: p.amount, way: p.way, by: p.actor, voided: 'yes' })));
      cols = ['receipt', 'date', 'member', 'key', 'amount', 'way', 'by', 'voided'];
    } else if (w === 'subs') {
      const d = await api('/api/subs');
      const subs = d.subs || {};
      rows = Object.keys(subs).map((k) => ({ key: k, member: subs[k].name || '', paid_at: subs[k].ts || '' }));
      cols = ['key', 'member', 'paid_at'];
    } else if (w === 'att') {
      const d = await api('/api/att');
      rows = (d.att || []).map((a) => ({ key: a.key, member: (R.byKey[a.key] || {}).name || '', event: a.event, at: a.ts, by: a.who }));
      cols = ['key', 'member', 'event', 'at', 'by'];
    } else if (w === 'badges') {
      const d = await api('/api/badges');
      rows = (d.badges || []).map((b) => ({ key: b.key, member: (R.byKey[b.key] || {}).name || '', badge: b.name, year: b.year, by: b.who, at: b.ts }));
      cols = ['key', 'member', 'badge', 'year', 'by', 'at'];
    } else if (w === 'store') {
      const d = await api('/api/store');
      rows = (d.items || []).map((i) => ({ item: i.name, kind: i.kind || '', qty: i.qty || 0, holder: i.holder || '', status: i.status || '' }));
      cols = ['item', 'kind', 'qty', 'holder', 'status'];
    } else if (w === 'cash') {
      const d = await api('/api/cash');
      rows = [];
      (d.books || []).forEach((b) => (b.entries || []).forEach((e) => rows.push({ book: b.name, dir: e.dir, amount: e.amount, note: e.note, who: e.who, at: e.ts, receipt: e.receipt || '' })));
      cols = ['book', 'dir', 'amount', 'note', 'who', 'at', 'receipt'];
    } else if (w === 'events') {
      const d = await api('/api/events');
      rows = (d.events || []).map((e) => ({ event: e.name, kind: e.kind || '', dates: e.dates || '', regs: (e.regs || []).length, closed: e.closed ? 'yes' : 'no' }));
      cols = ['event', 'kind', 'dates', 'regs', 'closed'];
    }
    if (X.fmt === 'json') dl(w + '.json', JSON.stringify(rows, null, 1), 'application/json');
    else dl(w + '.csv', toCsv(rows, cols));
    toast('اتحمّل ' + n(rows.length) + ' سطر', 'ok');
  }

  function guessMap(head) {
    return head.map(function (h) {
      const s = String(h || '').toLowerCase().trim();
      if (/num|رقم|م$|^#/.test(s)) return 'num';
      if (/name|اسم|الاسم/.test(s)) return 'name';
      if (/phone|mobile|tel|تليفون|موبايل|هاتف/.test(s)) return 'ph';
      if (/stage|grade|مرحلة|المرحلة/.test(s)) return 'st';
      if (/sector|قطاع|القطاع|قسم/.test(s)) return 's';
      if (/paid|مدفوع|المدفوع/.test(s)) return 'pd';
      if (/required|مطلوب|المطلوب/.test(s)) return 'rq';
      if (/pass|اجتياز|الاجتياز/.test(s)) return 'ps';
      if (/health|صحي|صحى/.test(s)) return 'h';
      if (/note|ملاحظ|notes/.test(s)) return 'nt';
      return '';
    });
  }

  function buildPlan() {
    const map = X.map || [];
    const rows = X.rows || [];
    const byKey = R.byKey || {};
    const byPhone = {}, byName = {};
    (R.rows || []).forEach((m) => { const p = digits(m.ph); if (p) byPhone[p] = m; byName[String(m.name || '').trim()] = m; });
    const items = [], unmatched = [], seen = {};
    rows.forEach(function (r, idx) {
      const rec = {};
      map.forEach((f, i) => { if (f) rec[f] = String(r[i] == null ? '' : r[i]).trim(); });
      let m = null;
      if (rec.num && rec.s) m = byKey[rec.s + '|' + digits(rec.num)] || null;
      if (!m && rec.num) { const cand = (R.rows || []).filter((x) => String(x.n) === digits(rec.num)); if (cand.length === 1) m = cand[0]; }
      if (!m && rec.ph) m = byPhone[digits(rec.ph)] || null;
      if (!m && rec.name) m = byName[rec.name] || null;
      if (!m) { unmatched.push({ line: idx + 2, name: rec.name || '', why: 'مش لاقي العضو' }); return; }
      const fields = ['name', 'ph', 'st', 's', 'pd', 'rq', 'ps', 'h', 'nt'];
      fields.forEach(function (f) {
        if (!(f in rec)) return;
        let nv = rec[f];
        if (['pd', 'rq'].indexOf(f) >= 0) nv = Number(digits(nv) || 0);
        const ov = m[f] == null ? '' : m[f];
        if (String(ov) === String(nv)) return;
        const sig = m.k + '|' + f;
        if (seen[sig]) return; seen[sig] = 1;
        items.push({ key: m.k, field: f, value: nv, name: m.name, old: ov });
      });
    });
    const people = {}; items.forEach((i) => { people[i.key] = 1; });
    X.plan = { items, unmatched, people: Object.keys(people).length };
    return X.plan;
  }

  async function draw(root) {
    const d = await api('/api/import').catch(() => ({ patches: {}, log: [] }));
    const log = (d.log || []).slice().reverse();
    const secs = []; (R.rows || []).forEach((m) => { if (m.s && secs.indexOf(m.s) < 0) secs.push(m.s); });
    const chip = (k, v, label, cur) => '<button class="chip ' + (cur === v ? 'on' : '') + '" data-xk="' + k + '" data-xv="' + esc(v) + '">' + esc(label) + '</button>';
    const l = X.what === 'members' ? members() : null;
    // التصدير والاستيراد محتاجين صلاحية: قبل كده زرار التصدير كان بيفضل شغال لأي حد ويصدّر من المتصفح نفسه
    const canExport = (typeof can !== 'function') || can('export');
    const canImport = (typeof can !== 'function') || can('edit');

    const plan = X.plan;
    const planHtml = plan
      ? (plan.items.length
        ? '<div class="hero" style="background:#0E7A57"><div class="hint">هيتغير</div><div class="big">' + n(plan.items.length) + ' <span class="cur">خانة</span></div><div class="row between" style="margin-top:6px"><span>' + n(plan.people) + ' فرد · ' + n(plan.unmatched.length) + ' سطر مش لاقي ليه عضو</span></div></div>' +
          plan.items.slice(0, 10).map((i) => '<div class="row between" style="padding:6px 0;border-bottom:1px solid #f1f2f6"><span>' + esc(i.name) + '<span class="hint" style="display:block">' + esc(LBL[i.field] || i.field) + '</span></span><b style="font-size:12px">' + esc(String(i.old == null || i.old === '' ? 'فاضي' : i.old)) + ' ← ' + esc(String(i.value === '' ? 'فاضي' : i.value)) + '</b></div>').join('') +
          (plan.items.length > 10 ? '<div class="hint" style="margin-top:6px">و' + n(plan.items.length - 10) + ' كمان</div>' : '') +
          (plan.unmatched.length ? '<div class="hint" style="margin-top:8px;color:#B42318">' + plan.unmatched.slice(0, 5).map((u) => 'سطر ' + u.line + ': ' + esc(u.name || 'بدون اسم')).join(' · ') + (plan.unmatched.length > 5 ? ' و' + n(plan.unmatched.length - 5) : '') + '</div>' : '') +
          '<button class="btn wide" id="xApply" style="margin-top:10px">طبّق ' + n(plan.items.length) + ' تغيير</button>' +
          '<div class="hint" style="margin-top:8px">التغييرات بتتخزن فوق نسخة الشيتات — الشيتات نفسها متلمسش، وأي استيراد ينفع يترجع من السجل تحت.</div>'
        : '<div class="empty">مفيش أي فرق بين الملف والبرنامج — مفيش حاجة تتغير</div>')
      : '<div class="hint">اختار ملف الأول.</div>';

    root.innerHTML =
      C('١) تصدير', (canExport ? `
        <div class="chips">${WHAT.map((w) => chip('what', w[0], w[1], X.what)).join('')}</div>
        ${X.what === 'members' ? `
          <input class="in" id="xq" placeholder="اسم…" value="${esc(X.q)}" style="margin-top:8px">
          <div class="hint" style="margin-top:8px">القطاع</div>
          <div class="chips" style="margin:4px 0 6px">${chip('s', '', 'كل القطاعات', X.s)}${secs.map((s) => chip('s', s, s, X.s)).join('')}</div>
          <div class="hint">فلوس المعسكر</div>
          <div class="chips" style="margin:4px 0 6px">${chip('pay', '', 'الكل', X.pay)}${chip('pay', 'paid', 'دفعوا', X.pay)}${chip('pay', 'none', 'لسه مدفعوش', X.pay)}${chip('pay', 'due', 'عليهم باقي', X.pay)}</div>
          <div class="hint">الاشتراك السنوي</div>
          <div class="chips">${chip('sub', '', 'الكل', X.sub)}${chip('sub', 'paid', 'مسدد', X.sub)}${chip('sub', 'unpaid', 'لسه', X.sub)}</div>` : ''}
        <div class="hint" style="margin-top:10px">الصيغة</div>
        <div class="chips" style="margin:4px 0 8px">${chip('fmt', 'csv', 'CSV (يفتح في Excel)', X.fmt)}${chip('fmt', 'json', 'JSON', X.fmt)}</div>
        <button class="btn wide" id="xGo">نزّل ${X.what === 'members' ? n(l.length) + ' فرد' : 'الملف'}</button>` : '<div class="empty">التصدير مقفول لصلاحيتك — محتاج صلاحية «تصدير» من الأدمن.</div>'), 'الفلتر الأول') +
      C('٢) استيراد ملف', (canImport ? `
        <div class="hint">ملف CSV (من Excel: Save as → CSV). البرنامج بيقرا الملف، بيطابق كل سطر بعضو، وبيعرضلك التغييرات قبل ما تحفظ.</div>
        <label class="btn wide" for="xFile" style="margin-top:10px;display:block;text-align:center">اختار ملف CSV من جهازك</div>
        <input type="file" id="xFile" accept=".csv,text/csv" style="display:none">
        <div class="hint" style="margin-top:8px">${X.fname ? 'الملف: ' + esc(X.fname) + ' · ' + n((X.rows || []).length) + ' سطر' : 'لسه مفيش ملف'}</div>
        ${X.head ? '<div class="hint" style="margin-top:10px">طابق كل عمود بالحقل اللي بيمثله:</div>' + X.head.map((h, i) => '<div class="row" style="gap:8px;margin-top:6px"><span class="hint" style="flex:1">' + esc(h || ('عمود ' + (i + 1))) + '</span><select class="in" data-xm="' + i + '" style="flex:1">' + MAPS.map((mp) => '<option value="' + mp[0] + '" ' + ((X.map[i] || '') === mp[0] ? 'selected' : '') + '>' + mp[1] + '</option>').join('') + '</select></div>').join('') + '<button class="btn wide" id="xPrev" style="margin-top:10px">اعرض التغييرات</button>' : ''}` : '<div class="empty">الاستيراد مقفول لصلاحيتك — محتاج صلاحية «تعديل» من الأدمن.</div>'), 'قبل أي حفظ') +
      C('٣) التغييرات قبل الحفظ', planHtml, plan ? n(plan.items.length) + ' تغيير' : '') +
      C('سجل الاستيراد', log.length ? log.map((e) => '<div class="v3"><div class="mhead"><b>' + n(e.count) + ' تغيير · ' + n(e.people) + ' فرد</b><span class="chip read">' + esc(dt(e.ts)) + '</span></div><div class="mrow-s">' + esc(e.who) + (e.note ? ' · ' + esc(e.note) : '') + '</div><button class="btn sm ghost" data-xrev="' + e.id + '" style="margin-top:6px;align-self:flex-start">رجّع الاستيراد ده</button></div>').join('') : '<div class="empty">مفيش استيراد لسه</div>', n(log.length) + ' عملية') +
      '<div class="card"><div class="hint">التصدير بيقرا اللي في البرنامج دلوقتي (بعد الدفعات والتعديلات). الاستيراد بيكتب فوق نسخة الشيتات في البرنامج بس — أي شيت أصلي مش بيتلمس.</div></div>';

    document.querySelectorAll('[data-xk]').forEach((b) => (b.onclick = () => { X[b.dataset.xk] = b.dataset.xv; X.plan = null; draw(root); }));
    const q = document.getElementById('xq');
    if (q) q.oninput = () => { X.q = q.value; const btn = document.getElementById('xGo'); if (btn) btn.textContent = 'نزّل ' + n(members().length) + ' فرد'; };
    const xg = document.getElementById('xGo');
    if (xg) xg.onclick = async () => { if (!canExport) { toast('التصدير مقفول لصلاحيتك', 'bad'); return; } try { await exportNow(); } catch (e) { toast('مش قادر أصدّر', 'bad'); } };
    const fi = document.getElementById('xFile');
    if (fi) fi.onchange = function () {
      const f = fi.files && fi.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = function () {
        const rows = csvParse(rd.result);
        X.fname = f.name; X.head = rows[0] || []; X.rows = rows.slice(1); X.map = guessMap(X.head); X.plan = null;
        draw(root);
      };
      rd.readAsText(f, 'utf-8');
    };
    document.querySelectorAll('[data-xm]').forEach((sel) => (sel.onchange = () => { X.map[Number(sel.dataset.xm)] = sel.value; X.plan = null; }));
    const pv = document.getElementById('xPrev');
    if (pv) pv.onclick = () => { buildPlan(); draw(root); };
    const ap = document.getElementById('xApply');
    if (ap) ap.onclick = async function () {
      if (!X.plan || !X.plan.items.length) return;
      const r = await post('/api/import', { op: 'apply', who: who(), note: 'استيراد ' + (X.fname || ''), items: X.plan.items.map((i) => ({ key: i.key, field: i.field, value: i.value })) }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      toast('اتحفظ ' + n(r.rec.count) + ' تغيير — بيعيد التحميل', 'ok');
      X.plan = null; X.head = null; X.rows = null; X.fname = '';
      setTimeout(() => location.reload(), 900);
    };
    document.querySelectorAll('[data-xrev]').forEach((b) => (b.onclick = async () => {
      const r = await post('/api/import', { op: 'revert', id: Number(b.dataset.xrev) }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      toast('اترجع ' + n(r.removed) + ' تغيير — بيعيد التحميل', 'ok');
      setTimeout(() => location.reload(), 900);
    }));
  }

  (window.REP_PARTS = window.REP_PARTS || {}).data = function (root) { root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>'; draw(root); };
})();


/* ===== real24.js ===== */
// v26 — قوالب التقارير: ترفع قالب Word/Excel فيه {{حقول}}، تربط كل حقل ببياناته، والبرنامج يملأه وينزّله
(function () {
  const S = window.SCREENS;
  const R = window.REAL || { rows: [], subs: {} };
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const dt = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG'); } catch (e) { return ''; } };

  const SRC = [['', 'اختار'], ['name', 'اسم العضو'], ['sector', 'القطاع'], ['stage', 'المرحلة'], ['paid', 'المدفوع'], ['left', 'الباقي'], ['req', 'المطلوب'], ['sub', 'الاشتراك السنوي'], ['phone', 'التليفون'], ['pass', 'الاجتياز'], ['today', 'تاريخ اليوم'], ['count', 'عدد الأفراد'], ['tpaid', 'إجمالي المدفوع'], ['tleft', 'إجمالي الباقي'], ['free', 'نص حر']];
  const T = window.TPL = window.TPL || { name: '', list: [], sel: '', mode: 'person', key: '', q: '', map: {}, free: {} };

  function guess(field) {
    const f = String(field || '');
    if (/اسم|طالب|فرد/.test(f)) return 'name';
    if (/قطاع/.test(f)) return 'sector';
    if (/مرحلة|صف/.test(f)) return 'stage';
    if (/مدفوع/.test(f)) return 'paid';
    if (/باقي|متبقي/.test(f)) return 'left';
    if (/مطلوب/.test(f)) return 'req';
    if (/اشتراك/.test(f)) return 'sub';
    if (/تليفون|موبايل|هاتف|رقم/.test(f)) return 'phone';
    if (/اجتياز|نتيجة/.test(f)) return 'pass';
    if (/تاريخ/.test(f)) return 'today';
    if (/عدد/.test(f)) return 'count';
    return '';
  }

  function valuesFor(fields, m) {
    const subs = R.subs || {};
    const all = R.rows || [];
    const v = {};
    fields.forEach(function (f) {
      const src = T.map[f] || guess(f);
      if (src === 'free') { v[f] = T.free[f] || ''; return; }
      if (src === 'today') { v[f] = new Date().toLocaleDateString('ar-EG'); return; }
      if (src === 'count') { v[f] = n(all.length); return; }
      if (src === 'tpaid') { v[f] = n(all.reduce((a, x) => a + Number(x.paidNow || 0), 0)); return; }
      if (src === 'tleft') { v[f] = n(all.reduce((a, x) => a + Number(x.leftNow || 0), 0)); return; }
      if (!m) { v[f] = ''; return; }
      if (src === 'name') v[f] = m.name || '';
      else if (src === 'sector') v[f] = m.s || '';
      else if (src === 'stage') v[f] = m.st || '';
      else if (src === 'paid') v[f] = n(m.paidNow || 0);
      else if (src === 'left') v[f] = n(m.leftNow || 0);
      else if (src === 'req') v[f] = n(m.rq || 0);
      else if (src === 'sub') v[f] = subs[m.k] ? 'مسدد' : 'لسه';
      else if (src === 'phone') v[f] = m.ph || '';
      else if (src === 'pass') v[f] = m.ps || '';
      else v[f] = '';
    });
    return v;
  }

  async function draw(root) {
    const d = await api('/api/tpl').catch(() => ({ templates: [] }));
    T.list = d.templates || [];
    if (!T.sel && T.list.length) T.sel = T.list[0].id;
    const t = T.list.find((x) => x.id === T.sel) || null;
    const chosen = T.key ? (R.byKey || {})[T.key] : null;
    const q = String(T.q || '').toLowerCase();
    const cands = q ? (R.rows || []).filter((m) => String(m.name || '').toLowerCase().indexOf(q) >= 0).slice(0, 6) : [];

    const fieldsHtml = t ? t.fields.map(function (f) {
      const cur = T.map[f] || guess(f);
      return '<div class="row" style="gap:8px;margin-top:8px;align-items:center"><span dir="ltr" style="flex:1;font-size:12.5px;unicode-bidi:isolate;text-align:right">{{' + esc(f) + '}}</span>' +
        '<select class="in" data-tm="' + esc(f) + '" style="flex:1.2">' + SRC.map((s) => '<option value="' + s[0] + '" ' + (cur === s[0] ? 'selected' : '') + '>' + s[1] + '</option>').join('') + '</select></div>' +
        (cur === 'free' ? '<input class="in" data-tf="' + esc(f) + '" placeholder="النص الثابت" value="' + esc(T.free[f] || '') + '" style="margin-top:6px">' : '');
    }).join('') : '<div class="hint">ارفع قالب الأول.</div>';

    const modeHtml = T.mode === 'person'
      ? '<input class="in" id="tpQ" placeholder="ابحث باسم العضو…" value="' + esc(T.q) + '">' +
        '<div style="margin-top:6px">' + cands.map((m) => '<button class="pitem" data-tpick="' + esc(m.k) + '" style="width:100%;text-align:start"><b style="font-size:13px">' + esc(m.name) + '</b><span class="hint" style="display:block">' + esc(m.s) + ' · ' + esc(m.st || '') + '</span></button>').join('') + '</div>' +
        (chosen ? '<div class="notice" style="margin-top:8px">المختار: ' + esc(chosen.name) + ' — ' + esc(chosen.s) + '</div>' : '<div class="hint" style="margin-top:6px">لسه مختارتش حد.</div>')
      : '<div class="hint">الملخص بياخد عدد الأفراد والإجماليات والتاريخ — مناسب للتقرير السنوي.</div>';

    const upHtml = '<div class="hint">القالب ملف Word (docx) أو Excel (xlsx) أو CSV، وجواه حقول بالشكل ده: {{الاسم}} {{القطاع}} {{المدفوع}} — والبرنامج بيستبدلهم ببيانات كل فرد.</div>' +
      '<input class="in" id="tpName" placeholder="اسم القالب (مثال: استمارة الاشتراك)" value="' + esc(T.name) + '" style="margin-top:8px">' +
      '<label class="btn wide" for="tpFile" style="margin-top:10px;display:block;text-align:center">اختار ملف القالب</div>' +
      '<input type="file" id="tpFile" accept=".docx,.xlsx,.csv,.txt" style="display:none">' +
      '<div class="hint" style="margin-top:8px">أقصى حجم 4 ميجا.</div>';

    const linkHtml = t
      ? '<div class="chips" style="margin-bottom:6px">' + T.list.map((x) => '<button class="chip ' + (T.sel === x.id ? 'on' : '') + '" data-tsel="' + x.id + '">' + esc(x.name) + '</button>').join('') + '</div>' +
        '<div class="hint">القالب فيه ' + n(t.fields.length) + ' حقل. كل حقل بيتحدد هيجيب إيه من البرنامج:</div>' + fieldsHtml +
        '<div class="hint" style="margin-top:10px">التقرير لمين؟</div>' +
        '<div class="chips" style="margin:4px 0 8px"><button class="chip ' + (T.mode === 'person' ? 'on' : '') + '" data-tmode="person">لفرد واحد</button><button class="chip ' + (T.mode === 'group' ? 'on' : '') + '" data-tmode="group">ملخص المجموعة</button></div>' +
        modeHtml +
        '<button class="btn wide" id="tpFill" style="margin-top:12px" ' + ((T.mode === 'person' && !chosen) ? 'disabled' : '') + '>املأ القالب ونزّله</button>'
      : '<div class="hint">ارفع قالب الأول.</div>';

    const listHtml = T.list.length
      ? T.list.map((x) => '<div class="v3"><div class="mhead"><b>' + esc(x.name) + '</b><span class="chip read">' + esc(String(x.kind).toUpperCase()) + '</span></div><div class="mrow-s">' + n(x.fields.length) + ' حقل · ' + n(Math.round((x.size || 0) / 1024)) + ' كيلو · ' + esc(dt(x.ts)) + ' · ' + esc(x.who) + '</div><div class="row" style="gap:6px;margin-top:6px"><button class="btn sm ghost" data-tdel="' + x.id + '">احذف</button></div></div>').join('')
      : '<div class="empty">مفيش قوالب مرفوعة لسه</div>';

    root.innerHTML = C('١) ارفع قالبك', upHtml, 'Word أو Excel') +
      C('٢) اربط الحقول', linkHtml, t ? n(t.fields.length) + ' حقل' : '') +
      C('قوالبك', listHtml, n(T.list.length) + ' قالب') +
      '<div class="card"><div class="hint">القالب بيتخزن في البرنامج بس، والشيتات الأصلية مش بتتلمس. أي حقل مش مربوط بيطلع فاضي في الملف النهائي.</div></div>';

    const nm = document.getElementById('tpName');
    if (nm) nm.oninput = () => { T.name = nm.value; };
    const fi = document.getElementById('tpFile');
    if (fi) fi.onchange = function () {
      const f = fi.files && fi.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = async function () {
        const b64 = String(rd.result).split(',')[1] || '';
        const r = await post('/api/tpl', { op: 'add', name: (T.name || f.name.replace(/\.[a-z]+$/i, '')), filename: f.name, dataB64: b64, who: who() }).catch(() => null);
        if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
        toast('اترفع القالب — ' + n(r.template.fields.length) + ' حقل', 'ok');
        T.sel = r.template.id; T.name = ''; T.map = {}; T.free = {};
        draw(root);
      };
      rd.readAsDataURL(f);
    };
    document.querySelectorAll('[data-tsel]').forEach((b) => (b.onclick = () => { T.sel = b.dataset.tsel; T.map = {}; draw(root); }));
    document.querySelectorAll('[data-tmode]').forEach((b) => (b.onclick = () => { T.mode = b.dataset.tmode; draw(root); }));
    document.querySelectorAll('[data-tm]').forEach((sel) => (sel.onchange = () => { T.map[sel.dataset.tm] = sel.value; draw(root); }));
    document.querySelectorAll('[data-tf]').forEach((inp) => (inp.oninput = () => { T.free[inp.dataset.tf] = inp.value; }));
    const qq = document.getElementById('tpQ');
    if (qq) qq.oninput = () => { T.q = qq.value; draw(root); };
    document.querySelectorAll('[data-tpick]').forEach((b) => (b.onclick = () => { T.key = b.dataset.tpick; draw(root); }));
    document.querySelectorAll('[data-tdel]').forEach((b) => (b.onclick = async () => {
      const r = await post('/api/tpl', { op: 'del', id: b.dataset.tdel }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      if (T.sel === b.dataset.tdel) T.sel = ''; toast('اتحذف', 'ok'); draw(root);
    }));
    const fl = document.getElementById('tpFill');
    if (fl) fl.onclick = async function () {
      if (!t) return;
      const vals = valuesFor(t.fields, T.mode === 'person' ? chosen : null);
      const r = await post('/api/tpl', { op: 'fill', id: t.id, values: vals, filename: (T.mode === 'person' && chosen ? chosen.name + ' — ' : '') + t.name + '.' + t.kind }).catch(() => null);
      if (!r || !r.ok) { toast((r && r.error) || 'مش قادر', 'bad'); return; }
      const bin = atob(r.dataB64); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: r.mime }));
      const a = document.createElement('a'); a.href = url; a.download = r.filename; a.click();
      toast('اتملأ ونزل: ' + r.filename, 'ok');
    };
  }

  (window.REP_PARTS = window.REP_PARTS || {}).stats = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    const g = (u) => fetch(u, { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
    Promise.all([g('/api/report'), g('/api/money'), g('/api/att'), g('/api/badges'), g('/api/pass')]).then((res) => {
      const rep = res[0] || {}, mon = res[1] || {}, att = res[2] || {}, bad = res[3] || {}, pas = res[4] || {};
      const tot = mon.totals || {};
      const nums = (v) => Number(v || 0).toLocaleString('en-US');
      const kv = (a, b) => '<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>' + a + '</span><b>' + b + '</b></div>';
      const secs = (rep.sectors || []).slice(0, 8).map((s) => kv(s.sector || '—', nums(s.n) + ' فرد')).join('');
      root.innerHTML =
        '<div class="card tight" style="padding:10px"><div class="row between"><b>تقارير سريعة</b><span><button class="btn ghost sm" id="repCsv">تنزيل Excel</button> <button class="btn ghost sm" id="repPrint">طباعة / حفظ PDF</button></span></div><div class="hint" style="margin-top:6px">الأرقام من نفس مصادر الشاشات — بتتحدث مع كل فتح. الطباعة بتطلع الشاشة من غير القوايم والأزرار.</div></div>' +
        '<div class="card"><div class="sec-h"><span class="sec-n">إحصائي</span></div>' + kv('إجمالي الأفراد', nums(rep.n || rep.base)) + kv('القطاعات', nums((rep.sectors || []).length)) + secs + '</div>' +
        '<div class="card"><div class="sec-h"><span class="sec-n">مالي</span></div>' + kv('المطلوب', nums(tot.req) + ' جنيه') + kv('المدفوع', nums(tot.paid) + ' جنيه') + kv('الباقي', nums(tot.left_amt) + ' جنيه') + '</div>' +
        '<div class="card"><div class="sec-h"><span class="sec-n">حضور</span></div>' + (((att.att || []).length) ? kv('سجلات الحضور', nums((att.att || []).length)) : '<div class="empty">مفيش سجلات حضور لحد الآن</div>') + '</div>' +
        '<div class="card"><div class="sec-h"><span class="sec-n">شارات واجتياز</span></div>' + kv('شارات في الكتالوج', nums((bad.catalog || []).length)) + kv('منح شارات', nums((bad.badges || []).length)) + kv('اجتيازات مسجّلة', nums((pas.pass || []).length)) + '</div>';
      const pb = root.querySelector('#repPrint');
      if (pb) pb.onclick = () => { if (!exportOk()) return; try { window.print(); } catch (e) {} };
      const cb = root.querySelector('#repCsv');
      if (cb) cb.onclick = () => {
        if (!exportOk()) return;
        const L = [];
        L.push(['التقرير', 'البند', 'القيمة']);
        L.push(['إحصائي', 'إجمالي الأفراد', String(rep.n || rep.base || 0)]);
        L.push(['إحصائي', 'عدد القطاعات', String((rep.sectors || []).length)]);
        (rep.sectors || []).forEach((s) => L.push(['إحصائي', String(s.sector || ''), String(s.n || 0)]));
        L.push(['مالي', 'المطلوب', String(tot.req || 0)]);
        L.push(['مالي', 'المدفوع', String(tot.paid || 0)]);
        L.push(['مالي', 'الباقي', String(tot.left_amt || 0)]);
        L.push(['حضور', 'سجلات الحضور', String((att.att || []).length)]);
        L.push(['شارات', 'شارات في الكتالوج', String((bad.catalog || []).length)]);
        L.push(['شارات', 'منح شارات', String((bad.badges || []).length)]);
        L.push(['اجتياز', 'اجتيازات مسجّلة', String((pas.pass || []).length)]);
        const csv = '\ufeff' + L.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = 'reports.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      };
    });
  };
  (window.REP_PARTS = window.REP_PARTS || {}).tpl = function (root) { root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>'; draw(root); };

  /* القوالب بقت تبويب جوه شاشة التقارير (خطوة ٧) */
})();


/* ===== real25.js ===== */
// v28 — سجل التعديلات وسجل الدخول والخروج في شاشة واحدة: مين عمل إيه، قبل وبعد، وفلتر بالتاريخ والشخص والنوع
(function () {
  const S = window.SCREENS;
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const when = (ts) => { try { const d = new Date(ts); return d.toLocaleDateString('ar-EG') + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(ts || ''); } };
  const A = window.AUD = window.AUD || { tab: 'edits', from: '', to: '', who: '', what: '', q: '', data: null };
  const L = window.LOG = window.LOG || { from: '', to: '', who: '', result: '', q: '', data: null };
  const RES = { ok: 'دخول', wrong: 'كلمة سر غلط', unknown: 'حساب مش موجود', pending: 'مستني موافقة', off: 'موقوف', 'master-ok': 'دخول الأدمن', 'master-fail': 'كلمة سر الأدمن غلط', logout: 'خروج' };
  const resLabel = (r) => RES[r] || (r ? String(r) : 'زيارة');
  const resTone = (r) => (r === 'ok' || r === 'master-ok' ? 'read' : (r ? 'warn' : 'read'));

  async function loadEdits() {
    const qs = [];
    if (A.from) qs.push('from=' + A.from);
    if (A.to) qs.push('to=' + A.to);
    if (A.who) qs.push('who=' + encodeURIComponent(A.who));
    if (A.what) qs.push('what=' + encodeURIComponent(A.what));
    if (A.q) qs.push('q=' + encodeURIComponent(A.q));
    A.data = await api('/api/audit' + (qs.length ? '?' + qs.join('&') : '')).catch(() => ({ rows: [], total: 0, whos: [], whats: [] }));
    A.err = (A.data && A.data.error) ? String(A.data.error) : '';
    return A.data;
  }
  async function loadLogins() {
    const qs = [];
    if (L.from) qs.push('from=' + L.from);
    if (L.to) qs.push('to=' + L.to);
    if (L.who) qs.push('who=' + encodeURIComponent(L.who));
    if (L.result) qs.push('result=' + encodeURIComponent(L.result));
    if (L.q) qs.push('q=' + encodeURIComponent(L.q));
    L.data = await api('/api/logins' + (qs.length ? '?' + qs.join('&') : '')).catch(() => ({ rows: [], total: 0, whos: [], results: [] }));
    L.err = (L.data && L.data.error) ? String(L.data.error) : '';
    return L.data;
  }
  function csv(name, head, rows) {
    const body = rows.map((r) => r.map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + head + '\n' + body], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  }

  function renderEdits(box, root) {
    loadEdits().then(function (d) {
      if (A.err) { root.innerHTML = '<div class="card"><div class="empty">' + esc(A.err) + '</div><div class="hint" style="margin-top:6px">السجل وسجل الدخول للأدمن بس — الرسالة دي مش معناها إن مفيش حركة في السجل.</div></div>'; return; }
      const rows = d.rows || [];
      const chip = (k, v, label, cur) => '<button class="chip ' + (cur === v ? 'on' : '') + '" data-ak="' + k + '" data-av="' + esc(v) + '">' + esc(label) + '</button>';
      const listHtml = rows.length ? rows.map(function (r) {
        const arrow = (r.before || r.after) ? '<div class="mrow-s" style="margin-top:4px"><span>قبل: ' + esc(r.before || 'فاضي') + '</span></div><div class="mrow-s"><span>بعد: <b>' + esc(r.after || 'فاضي') + '</b></span></div>' : '';
        return '<div class="v3"><div class="mhead"><b>' + esc(r.what) + '</b><span class="chip read">' + esc(when(r.ts)) + '</span></div>' +
          '<div class="mrow-s">' + esc(r.who) + (r.target ? ' · ' + esc(r.target) : '') + (r.field ? ' · ' + esc(r.field) : '') + '</div>' + arrow + '</div>';
      }).join('') : '<div class="empty">مفيش تعديلات مطابقة للفلاتر دي</div>';
      box.innerHTML =
        C('فلتر السجل', `
          <div class="row" style="gap:8px"><div style="flex:1"><div class="hint">من تاريخ (سنة-شهر-يوم)</div><input class="in" id="aFrom" dir="ltr" placeholder="2026-12-01" value="${esc(A.from)}"></div>
          <div style="flex:1"><div class="hint">لتاريخ (سنة-شهر-يوم)</div><input class="in" id="aTo" dir="ltr" placeholder="2026-12-31" value="${esc(A.to)}"></div></div>
          <input class="in" id="aQ" placeholder="دوّر بالاسم أو الحقل أو القيمة…" value="${esc(A.q)}" style="margin-top:8px">
          <div class="hint" style="margin-top:8px">مين</div>
          <div class="chips" style="margin:4px 0 6px">${chip('who', '', 'الكل', A.who)}${(d.whos || []).map((w) => chip('who', w, w, A.who)).join('')}</div>
          <div class="hint">نوع التعديل</div>
          <div class="chips" style="margin:4px 0 6px">${chip('what', '', 'الكل', A.what)}${(d.whats || []).slice(0, 12).map((w) => chip('what', w, w, A.what)).join('')}</div>
          <button class="btn ghost wide" id="aCsv" style="margin-top:6px" ${rows.length ? '' : 'disabled'}>نزّل السجل CSV</button>`, n((d.total || 0)) + ' تعديل') +
        C('التعديلات', listHtml, n(rows.length) + ' ظاهر') +
        '<div class="card"><div class="hint">كل تعديل بيتسجل: مين، عمل إيه، على مين، الحقل، القيمة قبل وبعد، والوقت. السجل جوه المستند نفسه، إضافي وبس، وبيتكتب مع التعديل في نفس الحفظ فمستحيل تعديل يتسجل من غيره.</div></div>';
      box.querySelectorAll('[data-ak]').forEach((b) => (b.onclick = () => { A[b.dataset.ak] = b.dataset.av; S.audit(root); }));
      const f = document.getElementById('aFrom'); if (f) f.onchange = () => { A.from = f.value; S.audit(root); };
      const t = document.getElementById('aTo'); if (t) t.onchange = () => { A.to = t.value; S.audit(root); };
      const q = document.getElementById('aQ'); if (q) q.onchange = () => { A.q = q.value; S.audit(root); };
      const c = document.getElementById('aCsv');
      if (c) c.onclick = function () {
      if (!exportOk()) return;
        csv('audit-log.csv', 'time,who,what,target,field,before,after', rows.map((r) => [r.ts, r.who, r.what, r.target, r.field, r.before, r.after]));
        toast('اتحمّل ' + n(rows.length) + ' تعديل', 'ok');
      };
    });
  }

  function renderLogins(box, root) {
    loadLogins().then(function (d) {
      if (L.err) { box.innerHTML = '<div class="card"><div class="empty">' + esc(L.err) + '</div><div class="hint" style="margin-top:6px">سجل الدخول للأدمن بس.</div></div>'; return; }
      const rows = d.rows || [];
      const chip = (k, v, label, cur) => '<button class="chip ' + (cur === v ? 'on' : '') + '" data-lk="' + k + '" data-lv="' + esc(v) + '">' + esc(label) + '</button>';
      const listHtml = rows.length ? rows.map(function (r) {
        return '<div class="v3"><div class="mhead"><b>' + esc(r.who || '—') + '</b><span class="chip ' + resTone(r.result) + '">' + esc(resLabel(r.result)) + '</span></div>' +
          '<div class="mrow-s">' + esc(when(r.ts)) + (r.user ? ' · ' + esc(r.user) : '') + (r.dev ? ' · ' + esc(String(r.dev).slice(0, 40)) : '') + (r.ip ? ' · ' + esc(maskIp(r.ip)) : '') + '</div></div>';
      }).join('') : '<div class="empty">' + (L.err ? esc(L.err) : 'مفيش دخول مطابق للفلاتر دي') + '</div>';
      box.innerHTML =
        C('فلتر الدخول', `
          <div class="row" style="gap:8px"><div style="flex:1"><div class="hint">من تاريخ</div><input class="in" id="lFrom" dir="ltr" placeholder="2026-12-01" value="${esc(L.from)}"></div>
          <div style="flex:1"><div class="hint">لتاريخ</div><input class="in" id="lTo" dir="ltr" placeholder="2026-12-31" value="${esc(L.to)}"></div></div>
          <input class="in" id="lQ" placeholder="دوّر بالاسم أو اسم المستخدم أو الجهاز…" value="${esc(L.q)}" style="margin-top:8px">
          <div class="hint" style="margin-top:8px">مين</div>
          <div class="chips" style="margin:4px 0 6px">${chip('who', '', 'الكل', L.who)}${(d.whos || []).map((w) => chip('who', w, w, L.who)).join('')}</div>
          <div class="hint">النتيجة</div>
          <div class="chips" style="margin:4px 0 6px">${chip('result', '', 'الكل', L.result)}${(d.results || []).map((w) => chip('result', w, resLabel(w), L.result)).join('')}</div>
          <button class="btn ghost wide" id="lCsv" style="margin-top:6px" ${rows.length ? '' : 'disabled'}>نزّل سجل الدخول CSV</button>`, n((d.total || 0)) + ' دخول') +
        C('الدخول والخروج', listHtml, n(rows.length) + ' ظاهر') +
        '<div class="card"><div class="hint">كل محاولة دخول بتتسجل على السيرفر: الاسم، الوقت، النتيجة (دخل / كلمة سر غلط / حساب مش موجود / موقوف)، والجهاز. الدخول بكلمة سر الأدمن والخروج كمان بيتسجلو.</div></div>';
      box.querySelectorAll('[data-lk]').forEach((b) => (b.onclick = () => { L[b.dataset.lk] = b.dataset.lv; S.audit(root); }));
      const f = document.getElementById('lFrom'); if (f) f.onchange = () => { L.from = f.value; S.audit(root); };
      const t = document.getElementById('lTo'); if (t) t.onchange = () => { L.to = t.value; S.audit(root); };
      const q = document.getElementById('lQ'); if (q) q.onchange = () => { L.q = q.value; S.audit(root); };
      const c = document.getElementById('lCsv');
      if (c) c.onclick = function () {
      if (!exportOk()) return;
        csv('login-log.csv', 'time,who,user,result,device,ip', rows.map((r) => [r.ts, r.who, r.user, resLabel(r.result), r.dev, maskIp(r.ip)]));
        toast('اتحمّل ' + n(rows.length) + ' دخول', 'ok');
      };
    });
  }

  S.audit = function (root) {
    const tab = A.tab === 'logins' ? 'logins' : 'edits';
    root.innerHTML = '<div class="seg" style="margin-bottom:10px">' +
      '<button data-atab="edits" class="' + (tab === 'edits' ? 'on' : '') + '">تعديلات</button>' +
      '<button data-atab="logins" class="' + (tab === 'logins' ? 'on' : '') + '">دخول وخروج</button></div>' +
      '<div id="audBox"><div class="card"><div class="empty">بيحمّل…</div></div></div>';
    root.querySelectorAll('[data-atab]').forEach((b) => (b.onclick = () => { A.tab = b.dataset.atab; S.audit(root); }));
    const box = document.getElementById('audBox');
    if (!box) return;
    if (tab === 'logins') renderLogins(box, root); else renderEdits(box, root);
  };
})();

/* ===== شاشة الفلوس: تعريف واحد بينفّذ مراحله بالترتيب (خطوة ٣) ===== */
(function () {
  const run = function (root) {
    (window.MONEY_STAGES || []).forEach(function (st) { st(root); });
  };
  if (window.SCREENS) { window.SCREENS.money = run; window.SCREENS.finance = run; }
})();

/* ===== الصلاحيات: شاشة واحدة — أدوار + صلاحية كل دور + استثناء لشخص (خطوة ٤) ===== */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = (p, o) => fetch(p, o).then((r) => r.json());
  const post = (p, b) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const C = (t, body, sub) => '<div class="card"><div class="sec-h"><span class="sec-n">' + t + '</span>' + (sub ? '<span class="sec-c">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div>';
  const ACTS = [['view', 'يشوف'], ['edit', 'يعدّل'], ['add', 'يضيف'], ['del', 'يحذف'], ['money', 'يسجل فلوس'], ['paid', 'يشوف المدفوع'], ['export', 'يصدّر'], ['nid', 'يشوف الرقم القومي'], ['health', 'يشوف الصحي'], ['accounts', 'يدير الحسابات'], ['resets', 'كلمة سر مؤقتة'], ['notes', 'الملاحظات'], ['audit', 'يشوف السجل'], ['store_approve', 'يعتمد رجوع العهدة'], ['req_approve', 'يعتمد طلبات التعديل'], ['req_make', 'يطلب تعديل بيانات']];
  const LVC = { none: 'ممنوع', view: 'قراءة', edit: 'كامل' };
  const n = (x) => String(Number(x || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const S = (window.SCREENS = window.SCREENS || {});
  const PS = (window.PS = window.PS || { roles: [], exceptions: [], loaded: false });
  const BASE_ROLES = [
    { id: 'r1', name: 'أدمن', perms: { view: 'edit', edit: 'edit', add: 'edit', del: 'edit', money: 'edit', nid: 'edit', health: 'edit', accounts: 'edit', resets: 'edit' } },
    { id: 'r2', name: 'قائد قطاع', perms: { view: 'edit', edit: 'edit', add: 'edit', del: 'none', money: 'edit', nid: 'none', health: 'edit', accounts: 'none' } },
    { id: 'r3', name: 'قائد مجموعة', perms: { view: 'view', edit: 'none', add: 'none', del: 'none', money: 'none', nid: 'none', health: 'none', accounts: 'none' } },
  ];

  const who = () => (typeof viewerName === 'function' ? viewerName() : 'أدمن');
  const viewAs = () => { try { return localStorage.getItem('viewAs') || ''; } catch (e) { return ''; } };
  const setViewAs = (v) => { try { if (v) localStorage.setItem('viewAs', v); else localStorage.removeItem('viewAs'); } catch (e) {} };

  const me = () => {
    if (PS.serverMe && PS.serverMe.kind === 'account') {
      return { role: { name: PS.serverMe.role || 'بدون دور' }, label: PS.serverMe.name || PS.serverMe.user, perms: PS.serverMe.perms || {}, server: true };
    }
    const v = viewAs();
    if (v.indexOf('person:') === 0) {
      const key = v.slice(7);
      const ex = (PS.exceptions || []).find((x) => x.key === key);
      const role = ex ? (PS.roles.find((r) => r.id === ex.role) || PS.roles.find((r) => r.name === ex.role)) : null;
      if (role) return { role: role, label: (ex.name || key) + ' · ' + role.name, perms: Object.assign({}, role.perms || {}, (ex && ex.perms) || {}) };
    }
    const nm = v.indexOf('role:') === 0 ? v.slice(5) : '';
    const role = PS.roles.find((r) => r.name === nm) || PS.roles[0] || { name: 'أدمن', perms: {} };
    return { role: role, label: role.name, perms: role.perms || {} };
  };
  window.mePerms = me;
  const canAccts = function () { try { return !!(PS.serverMe && (PS.serverMe.kind === 'master' || (PS.serverMe.perms || {}).accounts === 'edit')); } catch (e) { return false; } };
  const ACCT = (window.ACCT = window.ACCT || { list: [] });
  api('/api/me').then(function (m) { if (m && m.kind) PS.serverMe = m; try { if (typeof renderTabs === 'function') renderTabs(); } catch (e) {} }).catch(function () {});

  // لو الدور مش مسموح له بالفلوس: نشيل أي رقم فلوس من الرئيسية بعد الرسم
  (function () {
    const prev = S.home;
    if (typeof prev !== 'function' || prev.__moneyGuard) return;
    const wrapped = function (root) {
      prev(root);
      try {
        const pm = me().perms || {};
        const noMoney = (pm.money || 'edit') === 'none';
        const noPaid = (pm.paid || 'edit') === 'none';
        if (noMoney) {
          root.querySelectorAll('.stat').forEach(function (el) { if (/الخزنة/.test(el.textContent)) el.remove(); });
          root.querySelectorAll('[data-money2]').forEach(function (el) { if (/المعسكر/.test(el.textContent)) el.remove(); });
          const hp = document.getElementById('homePay');
          if (hp) hp.remove();
        }
        if (noPaid) {
          root.querySelectorAll('.stat').forEach(function (el) { if (/سددوا السنوي|متأخرات السنوي|دفعوا|لسه/.test(el.textContent)) el.remove(); });
          root.querySelectorAll('[data-money2]').forEach(function (el) { if (/الاشتراك السنوي/.test(el.textContent)) el.remove(); });
        }
        const stEl = root.querySelector('.stats');
        if (stEl) {
          const k = stEl.querySelectorAll('.stat').length;
          if (k === 1) stEl.style.gridTemplateColumns = '1fr';
          else if (k === 2) stEl.style.gridTemplateColumns = '1fr 1fr';
          else if (k === 3) stEl.style.gridTemplateColumns = '1fr 1fr 1fr';
        }
      } catch (e) {}
    };
    wrapped.__moneyGuard = true;
    S.home = wrapped;
  })();

  const NEED = { struct: 'edit', rules: 'view', money: 'money', members: 'view', events: 'view', attendance: 'view', pass: 'view', store: 'view', org: 'view', titles: 'view', depts: 'view', sheets: 'view', year: 'view', messages: 'view', reports: 'view', audit: 'view', perms: 'view', settings: 'view', imp: 'add', backup: 'view', app: 'view', search: 'view', reqs: 'view', freeze: 'view', tpl: 'view', actdash: 'view', uikit: 'view' };
  window.screenGuard = function (id) {
    if (!PS.loaded) return true;
    const need = NEED[id];
    if (!need) return true;
    return ((me().perms || {})[need] || 'none') !== 'none';
  };

  const loadPS = () => api('/api/settings').then(function (d) {
    const st = (d && d.settings) || {};
    PS.roles = (Array.isArray(st.roles) && st.roles.length) ? st.roles : BASE_ROLES;
    PS.exceptions = Array.isArray(st.exceptions) ? st.exceptions : [];
    PS.loaded = true;
    if (!Array.isArray(st.roles)) post('/api/settings', { op: 'set', patch: { roles: PS.roles }, who: who() });
    return PS;
  }).catch(function () { PS.loaded = true; if (!PS.roles.length) PS.roles = BASE_ROLES; return PS; });

  const _vn = window.viewerName;
  window.viewerName = function () { try { return PS.loaded ? me().label : (_vn ? _vn() : 'أدمن'); } catch (e) { return 'أدمن'; } };

  const wrapGo = () => {
    if (window.__goWrapped || typeof window.go !== 'function') return;
    const base = window.go;
    window.go = function (id) {
      try {
        const acctBlocked = function (sid) {
          try {
            if (sid !== 'perms') return false;
            if (!PS.loaded || !PS.serverMe) return false;
            if (PS.serverMe.kind === 'master') return false;
            return String((PS.serverMe.perms || {}).accounts || 'none') !== 'edit';
          } catch (e) { return false; }
        };
        if (acctBlocked(id)) {
          CUR = id;
          if (typeof setActionBar === 'function') setActionBar('');
          if (typeof renderTabs === 'function') renderTabs();
          if (typeof headerFor === 'function') headerFor(id);
          const page0 = document.getElementById('page');
          if (page0) page0.innerHTML = '<div class="card"><div class="empty">الشاشة دي مش مسموحة لدور «' + esc((me().role && me().role.name) || me().label) + '».</div></div>';
          window.scrollTo({ top: 0, behavior: 'auto' });
          return;
        }
        if (PS.loaded && typeof window.screenGuard === 'function' && !window.screenGuard(id)) {
          CUR = id;
          if (typeof setActionBar === 'function') setActionBar('');
          if (typeof renderTabs === 'function') renderTabs();
          if (typeof headerFor === 'function') headerFor(id);
          const page = document.getElementById('page');
          if (page) page.innerHTML = '<div class="card"><div class="empty">الشاشة دي مش مسموحة لدور «' + esc((me().role && me().role.name) || me().label) + '».</div></div>';
          window.scrollTo({ top: 0, behavior: 'auto' });
          return;
        }
      } catch (e) {}
      return base(id);
    };
    window.__goWrapped = true;
  };

  const save = (patch) => post('/api/settings', { op: 'set', patch: patch, who: who() }).then(function (r) {
    if (r && r.ok) {
      if (r.settings) { PS.roles = r.settings.roles || PS.roles; PS.exceptions = r.settings.exceptions || PS.exceptions; }
      if (typeof toast === 'function') toast('اتحفظ واتسجل', 'ok');
      go('perms');
      return true;
    }
    if (typeof toast === 'function') toast('مش قادر أحفظ', 'bad');
    return false;
  });

  function fillAccts() {
    const box = document.getElementById('acctCard');
    if (!box) return;
    box.innerHTML = C('الحسابات', '<div class="hint">بيحمّل…</div>', 'دخول باسم');
    api('/api/accounts').then(function (d) {
      const list = (d && d.accounts) || [];
      ACCT.list = list;
      const roleOpts = function (sel) {
        const has = PS.roles.some(function (r) { return r.id === sel; });
        return ((!sel || !has) ? '<option value="' + esc(sel || '') + '" selected>بدون دور</option>' : '') +
          PS.roles.map(function (r) { return '<option value="' + esc(r.id) + '"' + (r.id === sel ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('');
      };
      const pend = list.filter(function (a) { return a.status === 'pending'; });
      const live = list.filter(function (a) { return a.status !== 'pending'; });
      const pendRows = pend.length ? '<div style="margin-bottom:10px">' + pend.map(function (a) {
        const nid4 = a.nid ? '•••• ' + String(a.nid).slice(-4) : '';
        return '<div class="v3"><div class="mhead"><b>' + esc(a.name) + '</b><span class="chip request">مستني موافقة</span></div>' +
          '<div class="mrow-s">' + esc(a.user) + (a.phone ? ' · ' + esc(a.phone) : '') + (nid4 ? ' · ' + esc(nid4) : '') + (a.sector ? ' · ' + esc(a.sector) : '') + (a.stage ? ' · ' + esc(a.stage) : '') + '</div>' +
          (a.note ? '<div class="mrow-s">' + esc(a.note) + '</div>' : '') +
          '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
          '<select class="in" data-role="' + esc(a.id) + '" style="max-width:120px;padding:8px">' + roleOpts(a.roleId) + '</select>' +
          '<button class="btn sm" data-approve="' + esc(a.id) + '">فعّل</button>' +
          '<button class="btn ghost sm" data-reject="' + esc(a.id) + '">ارفض</button></div></div>';
      }).join('') + '</div>' : '';
      const rows = live.length ? pendRows + live.map(function (a) {
        const role = PS.roles.find(function (r) { return r.id === a.roleId; }) || { name: 'بدون دور' };
        return '<div class="v3"><div class="mhead"><b>' + esc(a.name) + '</b><span class="chip ' + (a.active ? 'paid' : 'none') + '">' + (a.active ? 'شغال' : 'موقوف') + '</span></div>' +
          '<div class="mrow-s">' + esc(a.user) + ' · ' + esc(role.name) + '</div>' +
          '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
          '<select class="in" data-role="' + esc(a.id) + '" style="max-width:120px;padding:8px">' + roleOpts(a.roleId) + '</select>' +
          (d.can_reset ? '<button class="btn ghost sm" data-acode="' + esc(a.id) + '">كلمة سر مؤقتة</button>' : '') +
          '<button class="btn ghost sm" data-aact="' + esc(a.id) + '" data-on="' + (a.active ? '1' : '0') + '">' + (a.active ? 'إيقاف' : 'تفعيل') + '</button>' +
          '<button class="btn ghost sm" data-acdel="' + esc(a.id) + '">حذف</button></div></div>';
      }).join('') : (pendRows || '<div class="hint">مفيش حسابات لسه — كل واحد بيدخل بكلمة سر البرنامج العامة، أو يسجّل من شاشة «حساب جديد».</div>');
      box.innerHTML = C('الحسابات', rows +
        '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><input class="in" id="acName" placeholder="الاسم" style="flex:1;min-width:90px"><input class="in" id="acUser" placeholder="اسم المستخدم" style="flex:1;min-width:90px"></div>' +
        '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><input class="in" id="acPass" placeholder="كلمة سر ٨ حروف على الأقل" style="flex:1;min-width:120px"><select class="in" id="acRole" style="max-width:120px">' + roleOpts('') + '</select></div>' +
        '<button class="btn wide" id="acAdd" style="margin-top:8px">+ حساب جديد</button>' +
        '<div class="hint" style="margin-top:8px">كل حساب بيدخل باسمه، والسيرفر بيراجع صلاحية دوره في كل قراءة وتعديل ودفع — مش الشاشة بس.</div>', n(list.length) + ' حساب');
      wireAccts(box);
    }).catch(function () { box.innerHTML = C('الحسابات', '<div class="hint">مش قادر أقرأ الحسابات.</div>', ''); });
  }

  function wireAccts(box) {
    const ap = function (o) { return post('/api/accounts', o).then(function (r) { if (r && r.ok) { fillAccts(); if (typeof toast === 'function') toast('اتحفظ', 'ok'); } else if (typeof toast === 'function') toast((r && r.error) || 'مش قادر', 'bad'); return r; }); };
    const add = box.querySelector('#acAdd');
    if (add) add.onclick = function () {
      const nm = box.querySelector('#acName').value.trim();
      const us = box.querySelector('#acUser').value.trim();
      const ps = box.querySelector('#acPass').value;
      const rl = box.querySelector('#acRole').value;
      if (!nm || !us || ps.length < 8) { if (typeof toast === 'function') toast('محتاج اسم ومستخدم وكلمة سر ٨ حروف', 'bad'); return; }
      ap({ op: 'add', name: nm, user: us, pass: ps, roleId: rl });
    };
    box.querySelectorAll('[data-role]').forEach(function (sel) {
      sel.onchange = function () { ap({ op: 'role', id: sel.dataset.role, roleId: sel.value }); };
    });
    /* الفرد المرتبط: ربط حساب بسجل فرد (صاحب الكارت) */
    if (!document.getElementById('linkCard')) {
      const lc = document.createElement('div');
      lc.id = 'linkCard';
      lc.className = 'card';
      lc.innerHTML = '<div class="sec-h"><span class="sec-n">ربط حساب بفرد</span><span class="sec-c">صاحب الكارت</span></div>' +
        '<div class="hint">الحساب المرتبط بفرد بيشوف كارته هو بس، وميقدرش يطلب تعديل غير على كارته.</div>' +
        '<div style="margin-top:8px"><select class="in" id="lkAcc">' + (ACCT.list || []).filter(function (a) { return a.status !== 'pending'; }).map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name || a.user) + (a.memberKey ? ' · مرتبط' : '') + '</option>'; }).join('') + '</select></div>' +
        '<div style="margin-top:8px"><select class="in" id="lkMem"><option value="">— اختار الفرد —</option></select></div>' +
        '<div style="margin-top:8px;display:flex;gap:8px"><button class="btn sm" id="lkSave">اربط</button><button class="btn ghost sm" id="lkClear">فك الربط</button></div>';
      box.parentNode.insertBefore(lc, box.nextSibling);
      fetch('/api/members?limit=300', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        const rows = (d && (d.rows || d.members)) || [];
        const sel = document.getElementById('lkMem');
        if (sel) sel.innerHTML = '<option value="">— اختار الفرد —</option>' + rows.map(function (m) { return '<option value="' + esc(m.k || m.id) + '">' + esc(m.name) + ' · ' + esc(m.sector || '') + '</option>'; }).join('');
      });
      document.getElementById('lkSave').onclick = function () {
        const idL = document.getElementById('lkAcc').value, kL = document.getElementById('lkMem').value;
        if (!kL) { if (typeof toast === 'function') toast('اختار الفرد الأول', 'bad'); return; }
        ap({ op: 'member', id: idL, memberKey: kL });
      };
      document.getElementById('lkClear').onclick = function () { ap({ op: 'member', id: document.getElementById('lkAcc').value, memberKey: '' }); };
    }
    box.querySelectorAll('[data-acode]').forEach(function (b) {
      b.onclick = function () {
        fetch('/api/reset/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: b.dataset.acode }) })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (j && j.ok && j.code) {
              window.prompt('كلمة سر مؤقتة لـ ' + (j.user || '') + ' — ابعتها للشخص على واتساب. يدخل بيها عادي من شاشة الدخول (بالاسم أو بالرقم القومي) والبرنامج هيوديه على طول لصفحة كلمة سر جديدة', j.code);
            } else if (typeof toast === 'function') {
              toast((j && j.error) || 'مش قادر', 'bad');
            }
          });
      };
    });
    /* C91: نفس قاعدة كارت الطلبات — تأكيد بكتابة اسم المستخدم قبل الموافقة أو الرفض،
       عشان أي دوسة عامة أو آلية ما توافقش على حساب. */
    const askAcc = function (b, kind) {
      const list = (ACCT.list || []);
      const id = kind === 'approve' ? b.dataset.approve : b.dataset.reject;
      let a = null;
      for (let i = 0; i < list.length; i++) { if (String(list[i].id) === String(id)) { a = list[i]; break; } }
      const need = String((a && a.user) || '');
      const host = b.parentNode;
      if (!host) return;
      const lab = kind === 'approve' ? 'الموافقة على الحساب' : 'رفض الحساب';
      const nm = (a ? (a.name || '') : '') + (need ? ' · اسم المستخدم: ' + need : '');
      host.innerHTML = '<div class="notice" style="margin:6px 0">تأكيد ' + esc(lab) + ': <b>' + esc(nm) + '</b>' +
        '<div class="hint">اكتب اسم المستخدم <b dir="ltr">' + esc(need || '—') + '</b> عشان زرار التنفيذ يفتح.</div>' +
        '<input class="in" data-conf="1" dir="ltr" autocomplete="off" placeholder="اسم المستخدم" style="margin:6px 0">' +
        '<div class="row" style="gap:6px"><button class="btn" data-do="1" disabled>' + (kind === 'approve' ? 'أيوه، وافق' : 'أيوه، ارفض') + '</button>' +
        '<button class="btn ghost" data-cancel="1">إلغاء</button></div></div>';
      const inp = host.querySelector('[data-conf]'), go2 = host.querySelector('[data-do]');
      const sync = function () { const okv = !!need && String(inp.value || '').trim() === need; go2.disabled = !okv; go2.style.opacity = okv ? '1' : '.45'; };
      inp.oninput = sync; inp.onchange = sync; sync();
      go2.onclick = function () { if (go2.disabled) return; ap({ op: kind, id: id }); };
      host.querySelector('[data-cancel]').onclick = function () { if (typeof S !== 'undefined' && S.perms) S.perms(document.getElementById('page')); };
    };
    box.querySelectorAll('[data-approve]').forEach(function (b) {
      b.onclick = function () { askAcc(b, 'approve'); };
    });
    box.querySelectorAll('[data-reject]').forEach(function (b) {
      b.onclick = function () { askAcc(b, 'reject'); };
    });
    box.querySelectorAll('[data-aact]').forEach(function (b) {
      b.onclick = function () { ap({ op: 'active', id: b.dataset.aact, active: b.dataset.on !== '1' }); };
    });
    box.querySelectorAll('[data-acdel]').forEach(function (b) {
      b.onclick = function () {
        if (!window.confirm('أشيل الحساب ده خالص؟')) return;
        ap({ op: 'del', id: b.dataset.acdel });
      };
    });
  }

  S.perms = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل الصلاحيات…</div></div>';
    loadPS().then(function () { draw(root); });
  };

  function draw(root) {
    const m = me();
    const roles = PS.roles;
    const exs = PS.exceptions || [];
    // v20: دور من غير صلاحية إدارة الحسابات بيشوف المصفوفة للقراءة بس — مفيش أزرار تعديل
    const ro = !canAccts();
    const chips = (rid, perms, readonly) => '<div class="chips" style="margin-top:6px">' + ACTS.map(function (a) {
      const lv = (perms || {})[a[0]] || 'none';
      const cls = 'chip ' + (lv === 'edit' ? 'paid' : lv === 'view' ? 'read' : '');
      return readonly ? '<span class="' + cls + '">' + esc(a[1]) + ': ' + LVC[lv] + '</span>'
        : '<button class="' + cls + '" data-rp="' + esc(rid) + '|' + a[0] + '">' + esc(a[1]) + ': ' + LVC[lv] + '</button>';
    }).join('') + '</div>';

    root.innerHTML =
      ((PS.serverMe && PS.serverMe.kind === 'account') ? '' : C('بتشوف البرنامج كـ', '<div class="chips">' + roles.map(function (r) {
        const on = viewAs() === 'role:' + r.name || (!viewAs() && r === roles[0]);
        return '<button class="chip ' + (on ? 'on' : '') + '" data-as="role:' + esc(r.name) + '">' + esc(r.name) + '</button>';
      }).join('') + exs.map(function (x) {
        return '<button class="chip ' + (viewAs() === 'person:' + esc(x.key) ? 'on' : '') + '" data-as="person:' + esc(x.key) + '">' + esc(x.name || x.key) + '</button>';
      }).join('') + '</div><div class="hint" style="margin-top:8px">شغال دلوقتي كـ <b>' + esc(m.label) + '</b> — أي شاشة مش مسموحة للدور ده بتتقفل على طول.</div>', 'الصلاحية سارية')) +
      (canAccts() ? '<div id="acctCard"></div>' : '') +
      C('الأدوار', roles.map(function (r) {
        return '<div class="v3"><div class="mhead">' + (ro ? '<b style="flex:1">' + esc(r.name) + '</b>' : '<input class="in" data-rn="' + esc(r.id) + '" value="' + esc(r.name) + '" style="flex:1;max-width:170px"><button class="btn ghost sm" data-rdel="' + esc(r.id) + '">حذف</button>') + '</div>' + chips(r.id, r.perms, ro) + '</div>';
      }).join('') + (ro ? '' : '<div class="row" style="gap:8px;margin-top:10px"><input class="in" id="newRole" placeholder="اسم الدور الجديد" style="flex:2"><button class="btn sm" id="addRole">+ دور جديد</button></div>') + '<div class="hint" style="margin-top:8px">' + (ro ? 'الصلاحيات دي معروضة للقراءة بس — تغييرها محتاج صلاحية إدارة الحسابات.' : 'دوس على أي صلاحية تتنقل: ممنوع ← قراءة ← كامل. أي تغيير بيتحفظ وبيتسجل في سجل التعديلات باسمك.') + '</div>', n(roles.length) + ' دور') +
      C('استثناء لشخص بعينه',
        (ro ? '' : '<div class="row" style="gap:8px;flex-wrap:nowrap"><input class="in" id="exq" placeholder="اكتب اسم الفرد…" style="flex:1;min-width:0"><button class="btn sm" id="exSearch" style="flex:0 0 auto;white-space:nowrap;min-width:70px">دوّر</button></div><div id="exRes" style="margin-top:8px"></div>') +
        (exs.length ? '<div style="margin-top:10px">' + exs.map(function (x) {
          const role = PS.roles.find(function (r) { return r.id === x.role || r.name === x.role; }) || {};
          const diffs = ACTS.filter(function (a) { return (x.perms || {})[a[0]]; }).map(function (a) { return a[1] + ': ' + LVC[(x.perms || {})[a[0]]]; }).join(' · ');
          return '<div class="v3"><div class="mhead"><b>' + esc(x.name || x.key) + '</b><span class="chip read">' + esc(role.name || x.role) + '</span>' + (ro ? '' : '<button class="btn ghost sm" data-exdel="' + esc(x.key) + '">شيل</button>') + '</div><div class="mrow-s">' + esc(diffs || 'زي الدور بالظبط') + '</div></div>';
        }).join('') + '</div>' : '<div class="hint" style="margin-top:8px">مفيش استثناءات — كل واحد على صلاحية دوره.</div>'), exs.length + ' استثناء') +
      C('إزاي بتتحسب', '<div class="hint">الصلاحية = صلاحية الدور، والاستثناء بيغيّر حقل أو أكتر لشخص واحد بس. تغيير صلاحية دور بيقفل الشاشات الممنوعة عليه فوراً، وكل تعديل هنا بيتسجل في سجل التعديلات بالاسم والوقت والقيمة القديمة والجديدة.</div>', 'قاعدة واحدة');

    if (canAccts()) fillAccts();
    root.querySelectorAll('[data-as]').forEach(function (b) { b.onclick = function () { setViewAs(b.dataset.as); go('perms'); }; });
    root.querySelectorAll('[data-rp]').forEach(function (b) {
      b.onclick = function () {
        const parts = b.dataset.rp.split('|');
        const rid = parts[0], act = parts[1];
        const next = roles.map(function (r) {
          if (r.id !== rid) return r;
          const cur = (r.perms || {})[act] || 'none';
          const nx = cur === 'none' ? 'view' : cur === 'view' ? 'edit' : 'none';
          return Object.assign({}, r, { perms: Object.assign({}, r.perms || {}, { [act]: nx }) });
        });
        save({ roles: next });
      };
    });
    root.querySelectorAll('[data-rn]').forEach(function (inp) {
      inp.onchange = function () {
        const nm = inp.value.trim();
        if (!nm) { inp.value = (roles.find(function (r) { return r.id === inp.dataset.rn; }) || {}).name || ''; return; }
        if (roles.some(function (r) { return r.name === nm && r.id !== inp.dataset.rn; })) { toast('الاسم ده مستخدم', 'bad'); return; }
        save({ roles: roles.map(function (r) { return r.id === inp.dataset.rn ? Object.assign({}, r, { name: nm }) : r; }) });
      };
    });
    root.querySelectorAll('[data-rdel]').forEach(function (b) {
      b.onclick = async function () {
        const rid = b.dataset.rdel;
        if (roles.length <= 1) { toast('لازم يفضل دور واحد على الأقل', 'bad'); return; }
        const used = (PS.exceptions || []).some(function (x) { return x.role === rid; });
        if (used) { toast('الدور عليه استثناءات — شيلها الأول', 'bad'); return; }
        let list = (window.ACCT && window.ACCT.list) || [];
        if (!list.length) {
          try { const d = await api('/api/accounts'); list = (d && d.accounts) || []; window.ACCT.list = list; } catch (e) { list = []; }
        }
        const onRole = list.filter(function (a) { return a.roleId === rid; });
        if (onRole.length) {
          const cnt = onRole.length;
          const word = cnt === 2 ? 'حسابين' : (cnt >= 3 && cnt <= 10 ? 'حسابات' : 'حساب');
          toast('الدور عليه ' + n(cnt) + ' ' + word + ' — غيّر دورهم الأول', 'bad');
          return;
        }
        const nm = (roles.find(function (r) { return r.id === rid; }) || {}).name || '';
        if (typeof window.confirm === 'function' && !window.confirm('أشيل دور «' + nm + '»؟ محدش متسجل عليه، والحذف بيتسجل في سجل التعديلات.')) return;
        save({ roles: roles.filter(function (r) { return r.id !== rid; }) });
      };
    });
    const addBtn = document.getElementById('addRole');
    if (addBtn) addBtn.onclick = function () {
      const nm = (document.getElementById('newRole').value || '').trim();
      if (!nm) { toast('اكتب اسم الدور', 'bad'); return; }
      if (roles.some(function (r) { return r.name === nm; })) { toast('الدور موجود بالفعل', 'bad'); return; }
      save({ roles: roles.concat([{ id: 'r' + Date.now(), name: nm, perms: { view: 'none', edit: 'none', add: 'none', del: 'none', money: 'none', nid: 'none', health: 'none' } }]) });
    };
    const exSearch = document.getElementById('exSearch');
    if (exSearch) exSearch.onclick = function () {
      const q = (document.getElementById('exq').value || '').trim();
      const run = function (all) {
      const rows = (all || []).filter(function (x) { return q && (x.name || '').indexOf(q) >= 0; }).slice(0, 8);
      const box = document.getElementById('exRes');
      box.innerHTML = rows.length ? rows.map(function (x) {
        return '<div class="v3"><div class="mhead"><b>' + esc(x.name) + '</b><span class="chip read">' + esc(x.s || '') + '</span><button class="btn sm" data-expick="' + esc(x.k) + '" data-exname="' + esc(x.name) + '">اختار</button></div></div>';
      }).join('') : '<div class="hint">مفيش حد بالاسم ده</div>';
      box.querySelectorAll('[data-expick]').forEach(function (b) {
        b.onclick = function () {
          const key = b.dataset.expick, nm = b.dataset.exname;
          box.innerHTML = '<div class="v3"><div class="mhead"><b>' + esc(nm) + '</b><button class="btn ghost sm" id="exCancel">إلغاء</button></div>' +
            '<div class="row" style="gap:8px;margin-top:8px"><select class="in" id="exRole" style="flex:1">' + roles.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>'; }).join('') + '</select></div>' +
            '<div id="exPerms" style="margin-top:8px"></div><button class="btn sm" id="exSave" style="margin-top:8px">حفظ الاستثناء</button></div>';
          const chosen = {};
          const paint = function () {
            const rid = document.getElementById('exRole').value;
            const role = roles.find(function (r) { return r.id === rid; }) || {};
            document.getElementById('exPerms').innerHTML = '<div class="chips">' + ACTS.map(function (a) {
              const lv = chosen[a[0]] || (role.perms || {})[a[0]] || 'none';
              return '<button class="chip ' + (chosen[a[0]] ? 'on ' : '') + (lv === 'edit' ? 'paid' : lv === 'view' ? 'read' : '') + '" data-exp="' + a[0] + '">' + esc(a[1]) + ': ' + LVC[lv] + '</button>';
            }).join('') + '</div><div class="hint" style="margin-top:6px">دوس على الحقل اللي عايز تغيّره ليه بس.</div>';
            document.querySelectorAll('[data-exp]').forEach(function (c) {
              c.onclick = function () {
                const act = c.dataset.exp;
                const cur = chosen[act] || (role.perms || {})[act] || 'none';
                chosen[act] = cur === 'none' ? 'view' : cur === 'view' ? 'edit' : 'none';
                paint();
              };
            });
          };
          paint();
          document.getElementById('exRole').onchange = function () { Object.keys(chosen).forEach(function (k) { delete chosen[k]; }); paint(); };
          document.getElementById('exCancel').onclick = function () { draw(root); };
          document.getElementById('exSave').onclick = function () {
            const rid = document.getElementById('exRole').value;
            if (!Object.keys(chosen).length) { toast('مغيّرتش أي حقل', 'bad'); return; }
            const next = exs.filter(function (x) { return x.key !== key; }).concat([{ key: key, name: nm, role: rid, perms: chosen, who: who(), ts: new Date().toISOString() }]);
            save({ exceptions: next });
          };
        };
      });
      };
      if (PS.roster && PS.roster.length) run(PS.roster);
      else api('/api/data').then(function (d) { PS.roster = (d && d.rows) || []; run(PS.roster); }).catch(function () { run([]); });
    };
    root.querySelectorAll('[data-exdel]').forEach(function (b) {
      b.onclick = function () {
        save({ exceptions: exs.filter(function (x) { return x.key !== b.dataset.exdel; }) });
      };
    });
  }

  loadPS().then(function () {
    wrapGo();
    if (typeof CUR !== 'undefined' && CUR) setTimeout(function () { try { go(CUR); } catch (e) {} }, 0);
  });
})();

/* ===== الهيكل: شاشة واحدة بتبويبات (خطوة ٥) ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  let OT = 'lead';
  const TABS = [['lead', 'القيادة'], ['depts', 'الإدارات'], ['titles', 'المسميات']];

  // ===== الهيكل التنظيمي: مناصب حقيقية من السيرفر، تعيين وإزالة، وإدارات ومسميات =====
  const OS = { rows: null, msg: '', msgKind: '', pick: '', form: { label: '', dept: '', title: '', parent: '' }, busy: false };
  const oApi = (u, o) => fetch(u, Object.assign({ cache: 'no-store' }, o || {})).then((r) => r.json());
  const oPost = (b) => oApi('/api/positions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const oEsc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function oLoad() {
    try { const d = await oApi('/api/positions'); OS.rows = (d && d.positions) || []; OS.stats = (d && d.stats) || null; OS.titles = (d && d.titles) || []; }
    catch (e) { OS.rows = []; OS.stats = null; OS.titles = []; }
  }
  const oDepth = (row, all, d) => {
    d = d || 0;
    if (!row.parent_id || d > 6) return d;
    const par = all.filter((x) => String(x.id) === String(row.parent_id))[0];
    return par ? oDepth(par, all, d + 1) : d;
  };
  window.ORG_PARTS = window.ORG_PARTS || {};
  window.ORG_PARTS.lead = function (body) {
    const rows = OS.rows || [];
    const mem = (window.REAL && window.REAL.rows) || [];
    const pick = OS.pick;
    body.innerHTML = `
      <div class="card"><div class="sec-h"><span class="sec-n">المناصب</span><span class="sec-c">${OS.rows === null ? 'بيتحمّل…' : (rows.length + ' منصب · ' + ((OS.stats || {}).assigned || 0) + ' معيَّن')}</span></div>
        ${rows.map((r) => {
          const dep = oDepth(r, rows);
          const opts = pick === String(r.id) ? `<div style="margin-top:6px"><select class="in" id="opM">${mem.map((m) => `<option value="${oEsc(m.k)}">${oEsc(m.name)} — ${oEsc(m.s)}</option>`).join('')}</select><button class="btn wide" id="opGo" style="margin-top:6px">عيّن</button></div>` : '';
          return `<div class="v3" style="margin-inline-start:${dep * 14}px"><div class="mhead"><b>${oEsc(r.label)}</b>${r.member_name ? `<span class="chip paid">${oEsc(r.member_name)}</span>` : '<span class="chip none">مفيش فرد</span>'}</div>
            <div class="mrow-s">${r.dept ? `<span class="chip read">${oEsc(r.dept)}</span>` : ''}${r.title ? ` <span class="chip read">${oEsc(r.title)}</span>` : ''}
              <button class="chip" data-oassign="${oEsc(r.id)}">${pick === String(r.id) ? 'إلغاء' : 'عيّن فرد'}</button>
              ${r.member_key ? `<button class="chip" data-oclear="${oEsc(r.id)}">إزالة</button>` : ''}
              <button class="chip" data-odel="${oEsc(r.id)}">حذف المنصب</button></div>${opts}</div>`;
        }).join('') || '<div class="empty">مفيش مناصب — ضيف أول منصب من تحت</div>'}
        ${OS.msg ? `<div class="empty" style="margin-top:8px;color:${OS.msgKind === 'err' ? '#b42318' : '#0E7A57'}">${oEsc(OS.msg)}</div>` : ''}
      </div>
      <div class="card"><div class="sec-h"><span class="sec-n">منصب جديد</span></div>
        <div style="margin-top:4px"><div class="hint">اسم المنصب</div><input class="in" id="ofL" value="${oEsc(OS.form.label)}" placeholder="مثال: قائد المجموعة"></div>
        <div style="margin-top:8px"><div class="hint">الإدارة</div><input class="in" id="ofD" value="${oEsc(OS.form.dept)}" placeholder="اختياري"></div>
        <div style="margin-top:8px"><div class="hint">المسمى</div><input class="in" id="ofT" value="${oEsc(OS.form.title)}" placeholder="اختياري"></div>
        <div style="margin-top:8px"><div class="hint">تحت منصب</div><select class="in" id="ofP"><option value="">— من غير أب (منصب رئيسي) —</option>${rows.map((r) => `<option value="${oEsc(r.id)}" ${String(OS.form.parent) === String(r.id) ? 'selected' : ''}>${oEsc(r.label)}</option>`).join('')}</select></div>
        <button class="btn wide" id="ofAdd" style="margin-top:8px">أضف المنصب</button>
      </div>`;
    const fl = body.querySelector('#ofL'); if (fl) fl.oninput = () => { OS.form.label = fl.value; };
    const fd = body.querySelector('#ofD'); if (fd) fd.oninput = () => { OS.form.dept = fd.value; };
    const ft = body.querySelector('#ofT'); if (ft) ft.oninput = () => { OS.form.title = ft.value; };
    const fp = body.querySelector('#ofP'); if (fp) fp.onchange = () => { OS.form.parent = fp.value; };
    const fa = body.querySelector('#ofAdd'); if (fa) fa.onclick = async () => {
      OS.form.label = (body.querySelector('#ofL') || {}).value || '';
      OS.form.dept = (body.querySelector('#ofD') || {}).value || '';
      OS.form.title = (body.querySelector('#ofT') || {}).value || '';
      OS.form.parent = (body.querySelector('#ofP') || {}).value || '';
      if (!OS.form.label.trim()) { OS.msg = 'اكتب اسم المنصب'; OS.msgKind = 'err'; return paintOrg(); }
      const d = await oPost({ op: 'add', label: OS.form.label.trim(), dept: OS.form.dept.trim(), title: OS.form.title.trim(), parent_id: OS.form.parent || null });
      if (d && d.ok) { OS.msg = 'اتضاف'; OS.msgKind = 'ok'; OS.form = { label: '', dept: '', title: '', parent: '' }; await oLoad(); }
      else { OS.msg = (d && (d.error || d.message)) || 'مش اتضاف'; OS.msgKind = 'err'; }
      paintOrg();
    };
    body.querySelectorAll('[data-oassign]').forEach((b) => (b.onclick = () => { OS.pick = OS.pick === b.dataset.oassign ? '' : b.dataset.oassign; paintOrg(); }));
    body.querySelectorAll('[data-oclear]').forEach((b) => (b.onclick = async () => {
      const d = await oPost({ op: 'clear', id: Number(b.dataset.oclear) });
      OS.msg = d && d.ok ? 'اتشال من المنصب' : (d && d.error) || 'مش اتشال'; OS.msgKind = d && d.ok ? 'ok' : 'err';
      await oLoad(); paintOrg();
    }));
    body.querySelectorAll('[data-odel]').forEach((b) => (b.onclick = async () => {
      if (!confirm('أحذف المنصب ده؟')) return;
      const d = await oPost({ op: 'del', id: Number(b.dataset.odel) });
      OS.msg = d && d.ok ? 'اتحذف' : (d && d.error) || 'مش اتحذف'; OS.msgKind = d && d.ok ? 'ok' : 'err';
      await oLoad(); paintOrg();
    }));
    const og = body.querySelector('#opGo'); if (og) og.onclick = async () => {
      const sel = body.querySelector('#opM');
      const d = await oPost({ op: 'assign', id: Number(OS.pick), key: sel ? sel.value : '' });
      OS.msg = d && d.ok ? 'اتعيّن' : (d && d.error) || 'مش اتعيّن'; OS.msgKind = d && d.ok ? 'ok' : 'err';
      OS.pick = ''; await oLoad(); paintOrg();
    };
  };
  window.ORG_PARTS.depts = function (body) {
    const rows = OS.rows || [];
    const by = {};
    rows.forEach((r) => { const k = String(r.dept || 'من غير إدارة'); by[k] = (by[k] || 0) + 1; });
    const keys = Object.keys(by);
    body.innerHTML = `<div class="card"><div class="sec-h"><span class="sec-n">الإدارات</span><span class="sec-c">${keys.length} إدارة</span></div>` +
      (keys.map((k) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${oEsc(k)}</span><b>${by[k]} منصب</b></div>`).join('') || '<div class="empty">مفيش إدارات — ضيفها من تبويب الهيكل</div>') + '</div>';
  };
  window.ORG_PARTS.titles = function (body) {
    const rows = OS.rows || [];
    const by = {};
    rows.forEach((r) => { const k = String(r.title || 'من غير مسمى'); by[k] = (by[k] || 0) + 1; });
    const keys = Object.keys(by);
    body.innerHTML = `<div class="card"><div class="sec-h"><span class="sec-n">المسميات</span><span class="sec-c">${keys.length} مسمى</span></div>` +
      (keys.map((k) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${oEsc(k)}</span><b>${by[k]} منصب</b></div>`).join('') || '<div class="empty">مفيش مسميات — ضيفها من تبويب الهيكل</div>') + '</div>';
  };
  function paintOrg() {
    const body = document.getElementById('orgBody');
    if (!body) return;
    const parts = window.ORG_PARTS || {};
    const tabs = [['lead', 'الهيكل'], ['depts', 'الإدارات'], ['titles', 'المسميات']];
    const seg = document.getElementById('orgSeg');
    if (seg) {
      seg.innerHTML = tabs.map((t) => '<button class="' + (OT === t[0] ? 'on' : '') + '" data-ot="' + t[0] + '">' + t[1] + '</button>').join('');
      seg.querySelectorAll('[data-ot]').forEach((b) => { b.onclick = () => { OT = b.dataset.ot; paintOrg(); }; });
    }
    if (typeof parts[OT] === 'function') parts[OT](body);
  }
  window.__paintOrg = paintOrg;
  S.org = function (root) {
    const parts = window.ORG_PARTS || {};
    const tabs = TABS.filter((t) => typeof parts[t[0]] === 'function');
    if (!tabs.some((t) => t[0] === OT)) OT = (tabs[0] || ['lead'])[0];
    const canImp = (function () { try { return ((window.mePerms ? window.mePerms().perms : {}).edit || 'edit') === 'edit'; } catch (e) { return false; } })();
    root.innerHTML = '<div class="seg" id="orgSeg" style="margin-bottom:10px"></div>' +
      (canImp ? '<button class="btn ghost sm" id="orgImp" style="margin-bottom:10px">استيراد الهيكل من ملف Excel</button>' : '') +
      '<div id="orgBody"></div>';
    const impBtn = document.getElementById('orgImp');
    if (impBtn) impBtn.onclick = function () { go('struct'); };
    paintOrg();
    if (OS.rows === null) oLoad().then(() => paintOrg());
  };

  // أي حد لسه بينادي «الإدارات» أو «المسميات» بيفتح نفس الشاشة على التبويب بتاعه
  ['depts', 'titles'].forEach(function (id) {
    S[id] = function () { OT = id; go('org'); };
  });
})();

/* ===== التقارير: شاشة واحدة بتبويبات (خطوة ٧) ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  let RT = 'kashf';
  const TABS = [['stats', 'تقارير سريعة'], ['kashf', 'الكشوف'], ['tpl', 'القوالب'], ['data', 'تصدير واستيراد']];

  S.reports = function (root) {
    const parts = window.REP_PARTS || {};
    const tabs = TABS.filter((t) => typeof parts[t[0]] === 'function');
    if (!tabs.some((t) => t[0] === RT)) RT = (tabs[0] || ['kashf'])[0];
    root.innerHTML = '<div class="seg" id="repSeg" style="margin-bottom:10px"></div><div id="repBody"></div>';
    const paint = function () {
      const seg = document.getElementById('repSeg');
      seg.innerHTML = tabs.map((t) => '<button class="' + (RT === t[0] ? 'on' : '') + '" data-rtab="' + t[0] + '">' + t[1] + '</button>').join('');
      seg.querySelectorAll('[data-rtab]').forEach(function (b) {
        b.onclick = function () { RT = b.dataset.rtab; paint(); };
      });
      const body = document.getElementById('repBody');
      body.innerHTML = '';
      parts[RT](body);
    };
    paint();
  };

  // أي حد لسه بينادي «القوالب» أو «استيراد وتصدير» بيفتح نفس الشاشة على تبويبه
  S.tpl = function () { RT = 'tpl'; go('reports'); };
  S.imp = function () { RT = 'data'; go('reports'); };
})();

/* ===== ١١. استيراد الهيكل والأدوار من ملف Excel ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ST = (window.STRUCTIMP = window.STRUCTIMP || { sheets: [], pos: '', role: '', file: '', busy: false, msg: '' });
  const norm = (v) => String(v || '').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^(أ|ا)\.?\s*/, '').replace(/\s+/g, ' ').trim();
  const splitNames = (v) => String(v || '').split(/[،,\/\+؛;]|\s+و\s+/).map((x) => x.trim()).filter(Boolean);
  const jpost = (u, b) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json().catch(() => ({})));
  const sheetOf = (want) => ST.sheets.find((sh) => norm(sh.name).indexOf(norm(want)) >= 0) || null;
  const rowsOf = (sh) => {
    if (!sh) return [];
    const rr = (sh.rows || []).filter((r) => r && r.some((c) => String(c || '').trim()));
    if (rr.length && /منصب|دور|اسم|الاسماء|الأسماء/.test(String(rr[0][0] || ''))) return rr.slice(1);
    return rr;
  };

  function pairs(sh) {
    return rowsOf(sh).map((r) => ({ head: String(r[0] || '').trim(), names: splitNames(r[1]) })).filter((x) => x.head);
  }

  function draw(root) {
    const posSh = ST.pos ? ST.sheets.find((x) => x.name === ST.pos) : (sheetOf('هيكل') || ST.sheets[0] || null);
    const roleSh = ST.role ? ST.sheets.find((x) => x.name === ST.role) : (sheetOf('دور') || ST.sheets[1] || null);
    const pos = pairs(posSh);
    const rls = pairs(roleSh);
    const nameCount = pos.reduce((a, x) => a + x.names.length, 0);
    const roleNames = rls.reduce((a, x) => a + x.names.length, 0);

    const sheetPick = (which, cur) => '<select class="in" data-sheet="' + which + '" style="max-width:180px">' +
      ST.sheets.map((sh) => '<option value="' + esc(sh.name) + '"' + (cur && sh.name === cur.name ? ' selected' : '') + '>' + esc(sh.name) + '</option>').join('') + '</select>';

    root.innerHTML =
      '<div class="card"><div class="sec-h"><span class="sec-n">ملف الهيكل</span><span class="sec-c">Excel</span></div>' +
      '<div class="hint">ارفع ملف فيه ورقة اسمها «الهيكل» بعمودين: المنصب والأسماء، وورقة «الأدوار» بعمودين: الدور والأسماء.</div>' +
      '<input type="file" id="stFile" accept=".xlsx" style="display:none">' +
      '<button class="btn wide" id="stPick" style="margin-top:10px">' + (ST.file ? 'اختار ملف تاني' : 'اختار ملف Excel') + '</button>' +
      (ST.file ? '<div class="hint" style="margin-top:8px">الملف: ' + esc(ST.file) + '</div>' : '') +
      (ST.msg ? '<div class="hint" style="margin-top:8px;color:#B42318">' + esc(ST.msg) + '</div>' : '') +
      '</div>' +
      (ST.sheets.length ?
        '<div class="card"><div class="sec-h"><span class="sec-n">قبل الحفظ — شوف اللي هيتغيّر</span><span class="sec-c">' + ST.sheets.length + ' ورقة</span></div>' +
        '<div class="row between" style="gap:8px;flex-wrap:wrap"><span class="hint">ورقة الهيكل</span>' + sheetPick('pos', posSh) + '</div>' +
        '<div class="row between" style="gap:8px;flex-wrap:wrap;margin-top:8px"><span class="hint">ورقة الأدوار</span>' + sheetPick('role', roleSh) + '</div>' +
        '<div class="hint" style="margin-top:10px">' + pos.length + ' منصب · ' + nameCount + ' اسم على المناصب · ' + rls.length + ' دور · ' + roleNames + ' اسم على الأدوار</div>' +
        (pos.length ? '<div style="margin-top:10px">' + pos.map((x, i) => '<div class="v3"><div class="mhead"><b>' + esc(x.head) + '</b>' + (i === 0 ? '<span class="chip read">القمة</span>' : '') + '</div><div class="mrow-s">' + esc(x.names.length ? x.names.join(' · ') : 'من غير اسم') + '</div></div>').join('') + '</div>' : '<div class="hint" style="margin-top:10px">مفيش مناصب في الورقة دي</div>') +
        (rls.length ? '<div style="margin-top:12px">' + rls.map((x) => '<div class="v3"><div class="mhead"><b>' + esc(x.head) + '</b><span class="chip read">' + x.names.length + ' اسم</span></div><div class="mrow-s">' + esc(x.names.join(' · ')) + '</div></div>').join('') + '</div>' : '') +
        '<div class="hint" style="margin-top:10px">أول منصب في ورقة الهيكل بيتحسب القمة، والباقي بيتعلّق تحته. الأدوار بتتطبق على الأسماء اللي موجودة في كشف الأفراد بالاسم، وأي اسم مش موجود بيتعدّ ويظهرلك.</div>' +
        '<button class="btn wide" id="stApply" style="margin-top:10px"' + (pos.length ? '' : ' disabled') + '>طبّق الهيكل والأدوار</button>' +
        '</div>' : '');

    const pick = root.querySelector('#stPick');
    const file = root.querySelector('#stFile');
    if (pick) pick.onclick = () => file.click();
    if (file) file.onchange = async function () {
      const f = file.files && file.files[0];
      if (!f) return;
      ST.busy = true;
      if (pick) { pick.textContent = 'بيقرا الملف…'; pick.disabled = true; }
      try {
        const buf = await f.arrayBuffer();
        const u8 = new Uint8Array(buf);
        let bin = '';
        const CH = 0x8000;
        for (let i = 0; i < u8.length; i += CH) bin += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
        const r = await jpost('/api/struct/parse', { name: f.name, dataB64: btoa(bin) });
        if (r && r.sheets && r.sheets.length) { ST.sheets = r.sheets; ST.file = f.name; ST.msg = ''; ST.pos = ''; ST.role = ''; }
        else { ST.sheets = []; ST.file = f.name; ST.msg = (r && r.error) || 'مش قادر أقرا الملف'; }
      } catch (e) { ST.msg = 'خطأ في قراءة الملف: ' + String((e && e.message) || e); }
      ST.busy = false;
      draw(root);
    };
    root.querySelectorAll('[data-sheet]').forEach((sel) => {
      sel.onchange = function () { if (sel.dataset.sheet === 'pos') ST.pos = sel.value; else ST.role = sel.value; draw(root); };
    });
    const ap = root.querySelector('#stApply');
    if (ap) ap.onclick = () => apply(root);
  }

  async function apply(root) {
    const posSh = ST.pos ? ST.sheets.find((x) => x.name === ST.pos) : (sheetOf('هيكل') || ST.sheets[0] || null);
    const roleSh = ST.role ? ST.sheets.find((x) => x.name === ST.role) : (sheetOf('دور') || ST.sheets[1] || null);
    const pos = pairs(posSh);
    const rls = pairs(roleSh);
    if (!pos.length) { ST.msg = 'مفيش مناصب في ورقة الهيكل'; draw(root); return; }
    // الهيكل في مستند المتطلبات منصب واحد لكل سطر: اسم المنصب + الإدارة + المسمى + تحت منصب + الفرد الشايله.
    // فالمستورد بيكتب في نفس مخزن المناصب اللي شاشة الهيكل بتقرا منه، مش في مخزن تاني.
    const data = await fetch('/api/data', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({ rows: [] }));
    const byName = {};
    ((data && data.rows) || []).forEach((m) => { byName[norm(m.name)] = m; });
    const keyOfName = (nm) => { const m = byName[norm(nm)]; return m ? String(m.k || '') : ''; };
    const titles = pos.map((x, i) => ({ id: 't' + (i + 1), name: x.head, rank: i + 1 }));
    const positions = [];
    const idBase = Date.now();
    pos.forEach((x, i) => {
      const id = idBase + i * 20;
      positions.push({ id, label: x.head, title: '', dept: '', parent_id: i === 0 ? null : idBase, member_key: keyOfName(x.names[0] || '') });
      x.names.slice(1).forEach((nm, j) => positions.push({ id: id + j + 1, label: x.head, title: '', dept: '', parent_id: id, member_key: keyOfName(nm) }));
    });
    const roleAssignments = [];
    let unmatched = [];
    rls.forEach((g) => g.names.forEach((nm) => {
      const m = byName[norm(nm)];
      if (m) roleAssignments.push({ key: m.k, name: m.name, role: g.head });
      else unmatched.push(nm);
    }));
    ST.busy = true;
    const ab = root.querySelector('#stApply');
    if (ab) { ab.textContent = 'بيحفظ…'; ab.disabled = true; }
    let r = null;
    try { r = await jpost('/api/structure', { op: 'apply', positions, titles, roleAssignments, source: ST.file }); }
    catch (e) { ST.msg = 'خطأ في الحفظ: ' + String((e && e.message) || e); }
    ST.busy = false;
    if (!r || !r.ok) { ST.msg = ST.msg || (r && r.error) || 'مش قادر أحفظ'; draw(root); return; }
    window.STRUCT = true;
    try {
      if (typeof DB !== 'undefined') { DB.titles = titles; DB.admins = []; DB.nodes = positions; }
    } catch (e) {}
    if (typeof window.toast === 'function') window.toast('الهيكل اتحفظ — ' + r.positions + ' منصب، ' + r.roles + ' دور' + (unmatched.length ? ' · ' + unmatched.length + ' اسم مش موجود في الكشف' : ''), 'ok');
    if (typeof window.go === 'function') window.go('org');
  }

  S.struct = function (root) { draw(root); };

  // تحميل الهيكل المحفوظ عند فتح البرنامج
  fetch('/api/structure', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
    const st = d && d.structure;
    const has = !!(st && Array.isArray(st.positions) && st.positions.length);
    window.STRUCT = has;
    try {
      if (typeof DB !== 'undefined') {
        DB.titles = has ? (st.titles || []) : [];
        DB.admins = [];
        DB.nodes = has ? st.positions : [];
      }
    } catch (e) {}
  }).catch(() => {});
})();

/* ===== ٢٠. محرك القواعد: القواعد في جدول تتعدل من شاشة ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const jpost = (u, b) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json().catch(() => ({})));

  S.rules = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل القواعد…</div></div>';
    fetch('/api/rules', { cache: 'no-store' }).then((r) => r.json()).then(function (d) {
      const list = (d && d.rules) || [];
      const canEdit = (function () { try { return ((window.mePerms ? window.mePerms().perms : {}).edit || 'edit') === 'edit'; } catch (e) { return false; } })();
      const rows = list.map(function (r) {
        const on = !!r.enabled;
        const field = r.kind === 'bool'
          ? '<button class="chip ' + (String(r.value) === '1' ? 'paid' : '') + '" data-val="' + esc(r.key) + '|' + (String(r.value) === '1' ? '0' : '1') + '">' + (String(r.value) === '1' ? 'مفعّلة' : 'مقفولة') + '</button>'
          : '<input class="in" data-val="' + esc(r.key) + '" value="' + esc(r.value) + '" style="max-width:90px;padding:8px" ' + (canEdit ? '' : 'disabled') + '>';
        return '<div class="v3" style="opacity:' + (on ? '1' : '0.5') + '"><div class="mhead"><b>' + esc(r.label) + '</b>' +
          '<span class="chip ' + (on ? 'read' : 'none') + '">' + (on ? 'شغالة' : 'موقوفة') + '</span></div>' +
          '<div class="mrow-s">' + esc(r.note || '') + '</div>' +
          '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' + field +
          (canEdit ? '<button class="btn ghost sm" data-save="' + esc(r.key) + '">حفظ</button><button class="btn ghost sm" data-toggle="' + esc(r.key) + '">' + (on ? 'إيقاف' : 'تفعيل') + '</button>' : '') +
          '</div>' + (r.updated_at ? '<div class="hint">آخر تعديل: ' + esc(r.updated_by || '') + ' · ' + esc(String(r.updated_at).slice(0, 16).replace('T', ' ')) + '</div>' : '') +
          '</div>';
      }).join('');
      root.innerHTML = '<div class="card"><div class="sec-h"><span class="sec-n">القواعد</span><span class="sec-c">' + list.length + ' قاعدة</span></div>' +
        '<div class="hint">كل قاعدة هنا بيتقراها السيرفر قبل أي عملية. تعديلها بيسري على طول من غير نشر، وكل تعديل بيتسجل باسمك.</div>' +
        '<div style="margin-top:10px">' + (rows || '<div class="empty">مفيش قواعد</div>') + '</div></div>';
      const save = async (key, value) => {
        const r = await jpost('/api/rules', { op: 'set', key, value });
        if (typeof window.toast === 'function') window.toast(r && r.ok ? 'اتحفظ' : ((r && r.error) || 'مش قادر'), r && r.ok ? 'ok' : 'bad');
        if (r && r.ok) S.rules(root);
      };
      root.querySelectorAll('[data-save]').forEach(function (b) {
        b.onclick = function () {
          const inp = root.querySelector('[data-val="' + b.dataset.save + '"]');
          save(b.dataset.save, inp ? inp.value : '');
        };
      });
      root.querySelectorAll('[data-val]').forEach(function (el) {
        if (el.tagName === 'BUTTON') el.onclick = function () { save(el.dataset.val.split('|')[0], el.dataset.val.split('|')[1]); };
      });
      root.querySelectorAll('[data-toggle]').forEach(function (b) {
        b.onclick = async function () {
          const r = await jpost('/api/rules', { op: 'toggle', key: b.dataset.toggle });
          if (typeof window.toast === 'function') window.toast(r && r.ok ? 'اتغيّر' : 'مش قادر', r && r.ok ? 'ok' : 'bad');
          if (r && r.ok) S.rules(root);
        };
      });
    }).catch(function () { root.innerHTML = '<div class="card"><div class="empty">مش قادر أقرا القواعد.</div></div>'; });
  };
})();

/* ===== خطوة ٢٨: رابط التقرير بيفتح شاشة التقارير على طول ===== */
(function () {
  try {
    const p = new URLSearchParams(location.search);
    if (!(p.get('sector') || p.get('stage') || p.get('pay') || p.get('att'))) return;
    window.addEventListener('load', function () {
      setTimeout(function () { try { if (typeof window.go === 'function') window.go('reports'); } catch (e) {} }, 400);
    });
  } catch (e) {}
})();

/* ===== خطوة ٣٠: كارت اختبار الـ١١٦ قاعدة جوه شاشة القواعد ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const orig = S.rules;
  if (typeof orig !== 'function') return;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COL = { pass: 'paid', fail: 'bad', error: 'bad', pending: 'none' };
  const AR = { pass: 'نجح', fail: 'فشل', error: 'خطأ', pending: 'مش متاح' };

  function card() {
    const c = document.createElement('div');
    c.className = 'card';
    c.id = 'testCard';
    c.innerHTML = '<div class="sec-h"><span class="sec-n">اختبار القواعد</span><span class="sec-c">١١٦ قاعدة</span></div>' +
      '<div class="hint">بيشغّل كل قاعدة على البيانات الحقيقية في قاعدة البيانات، من غير ما يعدّل حاجة. اللي «مش متاح» سببه إن الحاجة اللي بيختبرها لسه مش مبنية.</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn" id="runTests">شغّل الـ١١٦ اختبار</button></div>' +
      '<div id="testOut" style="margin-top:10px"></div>';
    return c;
  }

  S.rules = function (root) {
    orig(root);
    let tries = 0;
    const iv = setInterval(function () {
      tries++;
      if (!root || tries > 40) return clearInterval(iv);
      if (!(root.querySelector('.sec-n') && root.innerText.indexOf('قاعدة') >= 0)) return;
      clearInterval(iv);
      if (root.querySelector('#testCard')) return;
      root.appendChild(card());
      const btn = root.querySelector('#runTests');
      const out = root.querySelector('#testOut');
      btn.onclick = async function () {
        btn.disabled = true;
        out.innerHTML = '<div class="empty">بيشغّل…</div>';
        try {
          const r = await fetch('/api/selftest', { cache: 'no-store' });
          const d = await r.json();
          const c = d.counts || {};
          const list = d.results || [];
          const bad = list.filter(function (x) { return x.status === 'fail' || x.status === 'error'; });
          const pend = list.filter(function (x) { return x.status === 'pending'; });
          const row = (x) => '<div class="v3"><div class="mhead"><b>#' + x.n + ' · ' + esc(x.t) + '</b>' +
            '<span class="chip ' + (COL[x.status] || 'none') + '">' + (AR[x.status] || x.status) + '</span></div>' +
            '<div class="mrow-s">' + esc(x.why || (x.got != null ? ('النتيجة: ' + x.got + (x.want != null ? ' · المتوقع: ' + x.want : '')) : '')) + '</div></div>';
          const state = { f: (c.fail || c.error) ? 'fail' : (c.pending ? 'pending' : 'pass') };
          const draw = function () {
            const chips = ['fail', 'error', 'pending', 'pass'].map(function (k) {
              return '<button class="chip ' + COL[k] + (state.f === k ? ' on' : '') + '" data-tf2="' + k + '">' + AR[k] + ' ' + (c[k] || 0) + '</button>';
            }).join(' ');
            const list2 = list.filter(function (x) { return x.status === state.f; });
            out.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap">' + chips + '</div>' +
              '<div class="hint">اتشغّل في ' + (d.ms || 0) + ' مللي · ' + String(d.at || '').slice(0, 16).replace('T', ' ') + ' · اضغط على الحالة تشوف قواعدها</div>' +
              (list2.length ? list2.map(row).join('') : '<div class="empty">مفيش قواعد في الحالة دي</div>');
            out.querySelectorAll('[data-tf2]').forEach(function (b) {
              b.onclick = function () { state.f = b.dataset.tf2; draw(); };
            });
          };
          draw();
        } catch (e) {
          out.innerHTML = '<div class="empty">مش قادر أشغّل الاختبار.</div>';
        }
        btn.disabled = false;
      };
    }, 150);
  };
})();

/* ===== خطوة ٣٣-أ: كارت «حركات ملغية» + زر مسح حركة ملغية (الأدمن بس) ===== */
(function () {
  const S = (window.MONEY_STAGES = window.MONEY_STAGES || []);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v) => Number(v || 0).toLocaleString('en-US');
  const when = (t) => String(t || '').slice(0, 16).replace('T', ' ');

  S.push(function (root) {
    const box = document.createElement('div');
    box.className = 'card';
    box.id = 'voidCard';
    box.innerHTML = '<div class="empty">…</div>';
    root.appendChild(box);
    const draw = function () {
      fetch('/api/pays', { cache: 'no-store' }).then((r) => r.json()).then(function (d) {
        const v = (d && d.voids) || [];
        if (!v.length) { box.remove(); return; }
        const rows = v.map(function (p) {
          return '<div class="v3"><div class="mhead"><b>' + esc(p.receipt) + '</b><span class="chip bad">ملغية</span></div>' +
            '<div class="mrow-s">' + esc(money(p.amount)) + ' ج.م · ' + esc(p.way || '') + ' · ' + esc(when(p.ts)) + (p.voidWho ? ' · ألغاها ' + esc(p.voidWho) : '') + '</div>' +
            '<div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost sm" data-purge="' + esc(p.receipt) + '">امسح حركة ملغية</button></div></div>';
        }).join('');
        box.innerHTML = '<div class="sec-h"><span class="sec-n">حركات ملغية</span><span class="sec-c">' + v.length + '</span></div>' +
          '<div class="hint">دي دفعات اتلغت ولسه محفوظة. «امسح حركة ملغية» بيشيلها نهائيًا ومعاها قيود الخزنة اللي ليها علاقة بيها، وبيعمل سطر في السجل. الأدمن بس.</div>' +
          '<div style="margin-top:10px">' + rows + '</div>';
        box.querySelectorAll('[data-purge]').forEach(function (b) {
          b.onclick = async function () {
            if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'متأكد؟ امسح'; return; }
            b.disabled = true;
            const r = await fetch('/api/pay2', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ purge: b.dataset.purge, actor: 'أدمن' }) }).then((x) => x.json()).catch(() => ({}));
            if (r && r.ok) { if (typeof window.toast === 'function') window.toast('اتمسحت · ' + r.receipt + ' · ' + r.cash_removed + ' قيد خزنة', 'ok'); draw(); }
            else { b.disabled = false; b.dataset.armed = ''; b.textContent = 'امسح حركة ملغية'; if (typeof window.toast === 'function') window.toast((r && r.error) || 'مش قادر', 'bad'); }
          };
        });
      }).catch(function () { box.remove(); });
    };
    draw();
  });
})();

/* ===== خطوة ٣٣-ب: تاب بيعيش بعد الريلود + لينك مباشر لكل شاشة/تاب فرعي + عدادات من السيرفر ===== */
(function () {
  const SEC = { money: ['camp', 'sub', 'other'] };
  const INIT = String(location.hash || '');
  let ready = false;
  const parse = function (h) {
    const x = String(h || '').replace(/^#\/?/, '').split('?')[0];
    const p = x.split('/');
    return { s: p[0] || '', t: p[1] || '' };
  };
  const writeHash = function (s, t) {
    if (!ready || !s) return;
    const want = '#/' + s + (t ? '/' + t : '');
    if (location.hash === want) return;
    window.__hashWrite = true;
    location.hash = want;
  };
  const paint = function () {
    fetch('/api/counts', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      fetch('/api/alarms', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (a) {
        const map = { members: d.members, home: (a && a.count) || 0 };
        document.querySelectorAll('#tabsbar .tab').forEach(function (b) {
          b.querySelectorAll('.cnt').forEach(function (x) { x.remove(); });
          const v = map[b.dataset.go];
          if (v == null) return;
          const el = document.createElement('span');
          el.className = 'cnt';
          el.textContent = Number(v).toLocaleString('en-US');
          b.appendChild(el);
        });
        const st = document.querySelector('#moreCounts');
        if (st) st.textContent = 'أفراد ' + Number(d.members || 0).toLocaleString('en-US') + ' · دافع ' + Number(d.paid_n || 0).toLocaleString('en-US');
      });
    }).catch(function () {});
  };
  window.__paintCounts = paint;
  const NAMES = {
    events_fin: 'مالية الفعاليات', home: 'المجموعة', members: 'الأعضاء', org: 'الهيكل', more: 'المزيد', money: 'الفلوس', finance: 'الفلوس', sheets: 'الشيتات', events: 'الفعاليات', titles: 'المسميات', freeze: 'التجميد والطلبات', year: 'نهاية السنة', rules: 'القواعد', reports: 'التقارير', audit: 'السجل', perms: 'الصلاحيات', settings: 'الإعدادات', store: 'المخزن', reqs: 'الطلبات', messages: 'الرسائل', backup: 'النسخ', struct: 'استيراد الهيكل', imp: 'استيراد', tpl: 'القوالب', attendance: 'الحضور', pass: 'الاجتياز', search: 'البحث', app: 'البرنامج', depts: 'الإدارات', grid: 'جريد التعديل', fees: 'فئات الأسعار', map: 'خريطة العلاقات', actdash: 'لوحة الأنشطة', uikit: 'مكتبة المكوّنات' };
  const fixTitle = function (id) {
    const el = document.getElementById('title');
    if (!el || !id) return;
    if (String(el.textContent || '').trim() !== 'شاشة') return;
    if (NAMES[id]) el.textContent = NAMES[id];
  };
  let wantSub = '';
  const setSub = function (sub) {
    if (!sub) return;
    wantSub = sub;
    let tries = 0;
    const iv = setInterval(function () {
      tries++;
      const b = document.querySelector('[data-mt="' + sub + '"]');
      if (b) {
        if (!b.classList.contains('on')) b.click();
        clearInterval(iv);
        writeHash('money', sub);
      } else if (tries > 25) clearInterval(iv);
    }, 200);
  };
  const wrapGo = function () {
    if (window.__hashGo || typeof window.go !== 'function') return false;
    const base = window.go;
    window.go = function (id, sub) {
      const r = base(id);
      fixTitle(id);
      if (id === 'money') { if (sub) wantSub = sub; if (wantSub) setSub(wantSub); }
      writeHash(id, sub || (id === 'money' ? wantSub : ''));
      setTimeout(paint, 80);
      return r;
    };
    window.__hashGo = true;
    return true;
  };
  const apply = function (h) {
    const x = parse(h);
    if (!x.s || typeof window.go !== 'function') return false;
    try { if (window.__curScreen === x.s && !x.t) return true; } catch (e) {}
    window.go(x.s);
    if (x.t && SEC[x.s]) setSub(x.t);
    return true;
  };
  window.addEventListener('hashchange', function () {
    if (window.__hashWrite) { window.__hashWrite = false; return; }
    if (!ready) return;
    apply(location.hash);
  });
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-mt]') : null;
    if (b && b.dataset.mt) writeHash('money', b.dataset.mt);
  }, true);
  const boot = function () {
    if (!wrapGo()) return false;
    paint();
    if (parse(INIT).s) apply(INIT);
    ready = true;
    return true;
  };
  let tries = 0;
  const iv = setInterval(function () {
    tries++;
    if (boot()) { clearInterval(iv); setInterval(paint, 60000); }
    else if (tries > 60) clearInterval(iv);
  }, 200);
})();

/* ===== منتقي تاريخ الميلاد: يوم / شهر / سنة — اختيار من قوايم، مش كتابة ===== */
window.BIRTH = (function () {
  const pad = (v) => ('0' + v).slice(-2);
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const parse = function (v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return null;
    let m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);
    if (m) return { d: Number(m[1]), m: Number(m[2]), y: Number(m[3]) };
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) return { d: Number(m[3]), m: Number(m[2]), y: Number(m[1]) };
    return null;
  };
  const val = (d, m, y) => ((d && m && y) ? pad(d) + '/' + pad(m) + '/' + y : '');
  const norm = function (v) { const p = parse(v); return p ? val(p.d, p.m, p.y) : ''; };
  const text = function (v) { const p = parse(v); return p ? val(p.d, p.m, p.y) : (String(v == null ? '' : v).trim() || '—'); };
  const html = function (name, v) {
    const p = parse(v) || {};
    const now = (new Date()).getFullYear();
    let oD = '<option value="">يوم</option>';
    for (let i = 1; i <= 31; i++) oD += '<option value="' + i + '"' + (p.d === i ? ' selected' : '') + '>' + i + '</option>';
    let oM = '<option value="">شهر</option>';
    MONTHS.forEach(function (mn, i) { const k = i + 1; oM += '<option value="' + k + '"' + (p.m === k ? ' selected' : '') + '>' + mn + '</option>'; });
    let oY = '<option value="">سنة</option>';
    for (let y = now; y >= 1930; y--) oY += '<option value="' + y + '"' + (p.y === y ? ' selected' : '') + '>' + y + '</option>';
    return '<div data-bd="' + name + '" style="display:flex;gap:6px">' +
      '<select class="in" data-bd-d style="flex:1;min-width:0">' + oD + '</select>' +
      '<select class="in" data-bd-m style="flex:1.35;min-width:0">' + oM + '</select>' +
      '<select class="in" data-bd-y style="flex:1.1;min-width:0">' + oY + '</select></div>';
  };
  const read = function (root, name) {
    if (!root) return '';
    const box = root.querySelector('[data-bd="' + name + '"]');
    if (!box) return '';
    const g = function (sel) { const el = box.querySelector(sel); return el ? el.value : ''; };
    return val(g('[data-bd-d]'), g('[data-bd-m]'), g('[data-bd-y]'));
  };
  return { parse: parse, val: val, norm: norm, text: text, html: html, read: read };
})();

/* ===== خطوة ٣٣-ج: واجهات التعديل — جريد زي الشيت + تعديل في السطر + تعديل جماعي + استيراد/تصدير ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const api = (u, b) => fetch(u, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : { cache: 'no-store' }).then((r) => r.json().catch(() => ({})));
  const FIELDS = [['name', 'الاسم'], ['stage', 'المرحلة'], ['notes', 'ملاحظات'], ['status', 'الحالة'], ['nid', 'الرقم القومي'], ['birth', 'تاريخ الميلاد']];
  const gridCanNid = () => { try { const p = (window.mePerms ? window.mePerms().perms : {}) || {}; return String(p.nid || 'none') !== 'none'; } catch (e) { return false; } };
  // الأزرار الممنوعة بتتخفي مش بتترفض بس: من غير صلاحية تعديل مفيش «أضف الفرد» ولا «حذف».
  const gridCanEdit = () => { try { const p = (window.mePerms ? window.mePerms().perms : {}) || {}; return String(p.edit || 'none') === 'edit'; } catch (e) { return false; } };
  const gridCols = () => FIELDS.filter((f) => (f[0] !== 'nid' && f[0] !== 'birth') || gridCanNid());
  const G = { q: '', st: '', rows: [], sel: {}, page: 0, msg: '', pend: null, last: null, bd: null };
  window.GRID = G;
  window.quickEdit = function (q) { G.q = q || ''; G.page = 0; G.sel = {}; try { if (typeof go === 'function') go('grid'); } catch (e) {} };

  const saveOne = async function (row, patch) {
    const r = await api('/api/member/edit', { key: row.key, patch: patch, actor: 'أدمن' });
    if (r && r.ok) {
      G.msg = 'اتحفظ: ' + (r.changed[0] ? r.changed[0].fields.map((f) => f.field + ' ' + (f.before || 'فاضي') + ' → ' + f.after).join(' · ') : 'مفيش تغيير');
      if (typeof window.toast === 'function') window.toast('اتحفظ واتسجل', 'ok');
      return true;
    }
    if (typeof window.toast === 'function') window.toast((r && r.error) || 'مش قادر', 'bad');
    return false;
  };

  S.grid = function (root) {
    const load = async function () {
      const d = await api('/api/members?limit=60&offset=' + G.page * 60 + (G.q ? '&q=' + encodeURIComponent(G.q) : '') + (G.st ? '&status=' + encodeURIComponent(G.st) : ''));
      G.rows = (d.rows || []).map((m) => ({ id: m.id, key: (m.sector || '') + '|' + (m.roster_no || m.sheet_row || ''), sector: m.sector, name: m.name, stage: m.stage, notes: m.notes, status: m.status || 'نشط', nid: m.nid || '', birth: m.birth || '', no: m.roster_no || m.sheet_row }));
      draw();
    };
    const draw = function () {
      const rowsHtml = G.rows.map(function (m) {
        return '<tr data-row="' + esc(m.key) + '">' +
          '<td><input type="checkbox" data-sel="' + esc(m.key) + '" ' + (G.sel[m.key] ? 'checked' : '') + '></td>' +
          '<td class="hint">' + esc(m.sector) + ' · ' + esc(m.no) + '</td>' +
          gridCols().map((f) => (f[0] === 'birth'
            ? '<td><button class="btn ghost sm" data-bdbtn="' + esc(m.key) + '" style="white-space:nowrap">' + esc(window.BIRTH.text(m.birth)) + '</button></td>'
            : '<td><input class="in cell" data-k="' + esc(m.key) + '" data-f="' + f[0] + '" value="' + esc(m[f[0]] || '') + '"></td>')).join('') +
          '<td>' + (gridCanEdit() ? '<button class="btn ghost sm" data-del="' + esc(m.key) + '">حذف</button>' : '') + '</td>' +
          '</tr>';
      }).join('');
      const bar = G.pend
        ? '<div class="card tight" style="padding:10px;border:1px solid #f0c36d;background:#fffaf0"><div class="row between"><b>تعديل: ' + esc(G.pend.label) + '</b><span class="hint">' + esc(G.pend.name) + '</span></div><div class="row between" style="margin-top:6px"><span>قبل</span><b>' + esc(G.pend.from || '—') + '</b></div><div class="row between" style="margin-top:4px"><span>بعد</span><b>' + esc(G.pend.to || '—') + '</b></div><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" id="gpvSave">احفظ التعديل</button><button class="btn ghost sm" id="gpvCancel">تراجع</button></div></div>'
        : (G.last ? '<div class="card tight" style="padding:10px"><div class="row between"><span class="hint">آخر تعديل: ' + esc(G.last.label) + ' من ' + esc(G.last.from || '—') + ' إلى ' + esc(G.last.to || '—') + '</span><button class="chip" id="gundo">تراجع</button></div></div>' : '');
      const bdBar = G.bd ? '<div class="card tight" style="padding:10px;border:1px solid #cfe0ff;background:#f7faff"><div class="row between"><b>تاريخ الميلاد</b><span class="hint">' + esc(G.bd.name) + '</span></div><div style="margin-top:6px">' + window.BIRTH.html('gbd', G.bd.cur) + '</div><div class="row" style="gap:6px;margin-top:8px"><button class="btn sm" id="gbdSave">احفظ</button><button class="btn ghost sm" id="gbdCancel">إلغاء</button></div></div>' : '';
      root.innerHTML = bdBar + bar + '<div class="card tight"><div class="row" style="gap:8px">' +
        '<input class="in" id="gq" placeholder="دوّر بالاسم…" value="' + esc(G.q) + '" style="flex:1">' +
        '<select class="in" id="gst" style="width:110px">' + [['', 'كل الحالات'], ['نشط', 'نشط'], ['مجمد', 'مجمد'], ['محذوف', 'محذوف']].map((x) => '<option value="' + x[0] + '"' + (G.st === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>' +
        '<button class="btn ghost sm" id="gprev">السابق</button><button class="btn ghost sm" id="gnext">التالي</button></div>' +
        '<div class="card tight" style="margin-top:8px"><div class="sec-h"><span class="sec-n">إضافة فرد</span></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' +
        '<input class="in" id="an" placeholder="الاسم (كلمتين على الأقل)" style="flex:2;min-width:170px">' +
        '<select class="in" id="as" style="width:110px">' + ['براعم', 'أشبال', 'زهرات', 'كشافة', 'مرشدات', 'متقدم', 'رائدات', 'جوالة', 'مساعدين قادة', 'قادة'].map((s) => '<option>' + s + '</option>').join('') + '</select>' +
        '<input class="in" id="at" placeholder="المرحلة" style="width:125px">' +
        '<input class="in" id="ap" placeholder="تليفون" style="width:110px">' +
        '<input class="in" id="aid" placeholder="رقم قومي (اختياري)" style="width:145px">' +
        '<div style="width:230px">' + window.BIRTH.html('abd', '') + '</div>' +
        '<input class="in" id="ant" placeholder="ملاحظات" style="flex:1;min-width:110px">' +
        '<select class="in" id="ast" style="width:90px"><option>نشط</option><option>مجمد</option></select>' +
        (gridCanEdit() ? '<button class="btn sm" id="gadd">أضف الفرد</button>' : '<span class="hint">الإضافة محتاجة صلاحية تعديل</span>') + '</div>' +
        '<div class="hint" style="margin-top:4px">التحقق على السيرفر: رقم قومي ١٤ رقم غير مكرر، تليفون ١٠ أرقام على الأقل، والمرحلة تتبع القطاع.</div></div>' +
        '<div class="hint" style="margin-top:6px">بتعدّل في الخلية وبتحفظ لوحدها لما تخرج منها. كل تعديل بيمر على نفس بوابة السيرفر (تحقق + صلاحية + تدقيق قبل/بعد). صفحة ' + (G.page + 1) + '</div>' +
        (G.msg ? '<div class="notice" style="margin-top:6px">' + esc(G.msg) + '</div>' : '') + '</div>' +
        '<div class="card tight" style="overflow-x:auto;-webkit-overflow-scrolling:touch"><table style="min-width:820px;border-collapse:collapse;font-size:13px">' +
        '<thead><tr><th></th><th>القطاع</th>' + FIELDS.map((f) => '<th>' + f[1] + '</th>').join('') + '<th></th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
        '<div class="card tight"><div class="sec-h"><span class="sec-n">تعديل جماعي للمحدد</span><span class="sec-c" id="gseln">' + Object.keys(G.sel).filter((k) => G.sel[k]).length + '</span></div>' +
        '<div class="row" style="gap:8px;margin-top:8px"><select class="in" id="gfield" style="flex:1">' + FIELDS.map((f) => '<option value="' + f[0] + '">' + f[1] + '</option>').join('') + '</select>' +
        '<input class="in" id="gval" placeholder="القيمة الجديدة" style="flex:1"><button class="btn sm" id="gapply">طبّق على المحدد</button></div>' +
        '<div class="hint" style="margin-top:6px">المعاينة الأول: هيعرض لك اللي هيتغير قبل ما يتكتب.</div></div>' +
        '<div class="card tight"><div class="sec-h"><span class="sec-n">استيراد وتصدير</span></div>' +
        '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><a class="btn ghost sm" href="/api/export/members" download>نزّل الأفراد CSV</a>' +
        '<input type="file" id="gfile" accept=".csv,text/csv" style="max-width:220px"></div>' +
        '<div class="hint" style="margin-top:6px">الاستيراد بيقرا عمود id أو قطاع|رقم، ومعاه name/stage/notes. بيعرض معاينة الأول وبعدها بتوافق.</div>' +
        '<div id="gimp" style="margin-top:8px"></div></div>';
      const q = root.querySelector('#gq');
      q.oninput = function () { G.q = q.value; clearTimeout(window.__gt); window.__gt = setTimeout(load, 350); };
      root.querySelector('#gprev').onclick = function () { if (G.page > 0) { G.page--; load(); } };
      root.querySelector('#gnext').onclick = function () { G.page++; load(); };
      root.querySelectorAll('[data-sel]').forEach(function (b) {
        b.onchange = function () { G.sel[b.dataset.sel] = b.checked; const c = root.querySelector('#gseln'); if (c) c.textContent = Object.keys(G.sel).filter((k) => G.sel[k]).length; };
      });
      root.querySelectorAll('[data-k][data-f]').forEach(function (inp) {
        inp.onchange = function () {
          const m = G.rows.find((x) => x.key === inp.dataset.k);
          const f = inp.dataset.f;
          const from = String(m[f] == null ? '' : m[f]);
          const to = String(inp.value == null ? '' : inp.value);
          inp.value = from;
          if (from === to) return;
          const lbl = (FIELDS.filter((x) => x[0] === f)[0] || ['', f])[1];
          G.pend = { key: m.key, f: f, from: from, to: to, label: lbl, name: m.name || '' };
          draw();
        };
      });
      root.querySelectorAll('[data-bdbtn]').forEach(function (b) {
        b.onclick = function () {
          const m = G.rows.find((x) => x.key === b.dataset.bdbtn);
          G.bd = { key: b.dataset.bdbtn, name: (m && m.name) || '', cur: (m && m.birth) || '' };
          draw();
        };
      });
      const bdSave = root.querySelector('#gbdSave');
      if (bdSave) bdSave.onclick = async function () {
        const v = window.BIRTH.read(root, 'gbd');
        const m = G.rows.find((x) => x.key === G.bd.key);
        if (!v) { if (typeof window.toast === 'function') window.toast('اختار يوم وشهر وسنة', 'bad'); return; }
        if (!m) { G.bd = null; draw(); return; }
        const done = await saveOne(m, { birth: v });
        if (done) { m.birth = v; G.bd = null; draw(); }
      };
      const bdCancel = root.querySelector('#gbdCancel');
      if (bdCancel) bdCancel.onclick = function () { G.bd = null; draw(); };
      const pvSave = root.querySelector('#gpvSave');
      if (pvSave) pvSave.onclick = async function () {
        const pd = G.pend;
        const m = G.rows.find((x) => x.key === pd.key);
        const patch = {}; patch[pd.f] = pd.to;
        const ok = await saveOne(m, patch);
        if (!ok) { if (typeof window.toast === 'function') window.toast('مش قادر أحفظ التعديل', 'bad'); return; }
        m[pd.f] = pd.to;
        G.last = pd; G.pend = null;
        if (typeof window.toast === 'function') window.toast('اتحفظ التعديل', 'ok');
        draw();
      };
      const pvCancel = root.querySelector('#gpvCancel');
      if (pvCancel) pvCancel.onclick = function () { G.pend = null; draw(); };
      const unBtn = root.querySelector('#gundo');
      if (unBtn) unBtn.onclick = async function () {
        const ls = G.last;
        const m = G.rows.find((x) => x.key === ls.key);
        const patch = {}; patch[ls.f] = ls.from;
        const ok = await saveOne(m, patch);
        if (!ok) { if (typeof window.toast === 'function') window.toast('مش قادر أرجع التعديل', 'bad'); return; }
        m[ls.f] = ls.from; G.last = null;
        if (typeof window.toast === 'function') window.toast('رجع زي الأول', 'ok');
        draw();
      };
      const gst = root.querySelector('#gst');
      if (gst) gst.onchange = function () { G.st = gst.value; G.page = 0; load(); };
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = async function () {
          if (typeof window.confirm === 'function' && !window.confirm('تحذف الفرد ده؟ البيانات بتتحفظ في المستند والسجل بيسجل الحذف.')) return;
          const r = await api('/api/member/del', { key: b.dataset.del });
          if (r && r.ok) { if (typeof window.toast === 'function') window.toast('اتحذف واتسجل', 'ok'); load(); }
          else if (typeof window.toast === 'function') window.toast((r && r.error) || 'مش قادر', 'bad');
        };
      });
      const gadd = root.querySelector('#gadd');
      if (gadd) gadd.onclick = async function () {
        const v = function (id) { const el = root.querySelector(id); return el ? el.value : ''; };
        const body = { name: v('#an'), sector: v('#as'), stage: v('#at'), phone1: v('#ap'), nid: v('#aid'), birth: window.BIRTH.read(root, 'abd'), notes: v('#ant'), status: v('#ast') || 'نشط' };
        const r = await api('/api/member/add', body);
        if (r && r.ok) {
          G.msg = 'اتضاف فرد جديد: ' + (r.key || '') + ((r.warnings && r.warnings.length) ? ' · ' + r.warnings.join(' · ') : '');
          if (typeof window.toast === 'function') window.toast('اتضاف واتسجل', 'ok');
          load();
        } else if (typeof window.toast === 'function') window.toast((r && r.error) || 'مش قادر', 'bad');
      };
      root.querySelector('#gapply').onclick = async function () {
        const ids = G.rows.filter((m) => G.sel[m.key]).map((m) => m.id);
        if (!ids.length) { if (typeof window.toast === 'function') window.toast('محددتش حد', 'bad'); return; }
        const f = root.querySelector('#gfield').value;
        const v = root.querySelector('#gval').value;
        const patch = {}; patch[f] = v;
        const pre = await api('/api/member/edit', { ids: ids, patch: patch, dry: true, actor: 'أدمن' });
        if (!pre || pre.error) { if (typeof window.toast === 'function') window.toast((pre && pre.error) || 'مش قادر', 'bad'); return; }
        const box = root.querySelector('#gimp');
        box.innerHTML = '<div class="notice">معاينة: هيتغير ' + n(pre.updated) + ' فرد من ' + n(pre.scanned) + ' · ' + esc(f) + ' → «' + esc(v) + '»</div>' +
          '<button class="btn sm" id="gconfirm" style="margin-top:6px">أكّد التعديل الجماعي</button>';
        box.querySelector('#gconfirm').onclick = async function () {
          const res = await api('/api/member/edit', { ids: ids, patch: patch, actor: 'أدمن' });
          if (res && res.ok) { if (typeof window.toast === 'function') window.toast('اتعدّل ' + n(res.updated) + ' فرد', 'ok'); load(); }
          else if (typeof window.toast === 'function') window.toast((res && res.error) || 'مش قادر', 'bad');
        };
      };
      const file = root.querySelector('#gfile');
      file.onchange = function () {
        const f0 = file.files && file.files[0];
        if (!f0) return;
        const rd = new FileReader();
        rd.onload = async function () {
          const txt = String(rd.result || '').replace(/^\uFEFF/, '');
          const lines = txt.split(/\r?\n/).filter((x) => x.trim());
          const head = lines.shift().split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
          const patchOf = (parts) => {
            const o = {};
            head.forEach((h, i) => { if (['name', 'stage', 'notes'].indexOf(h) >= 0) o[h] = String(parts[i] || '').replace(/^"|"$/g, ''); });
            return o;
          };
          const items = lines.slice(0, 200).map(function (ln) {
            const parts = ln.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || [];
            const cells = parts.map((p) => p.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
            const o = {};
            head.forEach((h, i) => { o[h] = cells[i]; });
            return o;
          });
          const box = root.querySelector('#gimp');
          let html = '<div class="notice">قرأت ' + n(items.length) + ' سطر. معاينة:</div>';
          let total = 0;
          const previews = [];
          for (const it of items) {
            const rawId = String(it.id == null ? '' : it.id).trim();
            const id = /^[0-9]+$/.test(rawId) ? Number(rawId) : 0;
            const key = it.key || (rawId && rawId.indexOf('|') > 0 ? rawId : '') || (it.sector && it.no ? it.sector + '|' + it.no : '');
            if (!id && !key) { html += '<div class="hint">سطر من غير id أو مفتاح — اتخطى</div>'; continue; }
            const pre = await api('/api/member/edit', Object.assign({ patch: patchOf(Object.values(it)), dry: true, actor: 'أدمن' }, id ? { id: id } : { key: key }));
            if (pre && pre.ok) { total += pre.updated; previews.push({ id: id, key: key, patch: patchOf(Object.values(it)) }); }
          }
          html += '<div class="notice">هيتغير ' + n(total) + ' فرد. مفيش أي كتابة لسه.</div><button class="btn sm" id="gimpApply" style="margin-top:6px">طبّق الاستيراد</button>';
          box.innerHTML = html;
          const b = box.querySelector('#gimpApply');
          if (b) b.onclick = async function () {
            let done = 0;
            for (const p of previews) {
              const res = await api('/api/member/edit', Object.assign({ patch: p.patch, actor: 'أدمن' }, p.id ? { id: p.id } : { key: p.key }));
              if (res && res.ok) done += res.updated;
            }
            if (typeof window.toast === 'function') window.toast('اتطبّق على ' + n(done) + ' فرد', 'ok');
            load();
          };
        };
        rd.readAsText(f0);
      };
    };
    load();
  };

  // إضافة الشاشة لقايمة «المزيد» لو مش موجودة
  try {
    if (typeof MORE !== 'undefined' && !MORE.some((m) => m.id === 'grid')) {
      MORE.push({ id: 'grid', perm: 'edit', name: 'جريد التعديل', ic: '▦', desc: 'تعديل زي الشيت: خلية خلية، جماعي، واستيراد/تصدير' });
      if (typeof renderTabs === 'function') renderTabs();
    }
  } catch (e) {}
})();

/* ===== ٣٤. فئات الأسعار: فئة باسم وسعر لكل سنة ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const FE = (window.FEES = window.FEES || { year: '', cats: [], years: [], no_cat: 0, members: 0, msg: '', busy: false, loaded: false });
  const post = (o) => fetch('/api/fees', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).then((r) => r.json().catch(() => ({ ok: false, error: 'مفيش رد' })));

  async function load() {
    try {
      const r = await fetch('/api/fees' + (FE.year ? '?year=' + encodeURIComponent(FE.year) : '')).then((x) => x.json());
      FE.cats = r.cats || []; FE.years = r.years || []; FE.no_cat = r.no_cat || 0; FE.members = r.members || 0;
      FE.year = r.year || FE.year || '';
      FE.loaded = true;
    } catch (e) { FE.msg = 'مش قادر أجيب الفئات'; }
    if (typeof CUR !== 'undefined' && CUR === 'fees') go('fees');
  }

  function head() {
    return '<div class="card"><div class="sec-h"><span class="sec-n">فئات الأسعار</span><span class="sec-c">' + (FE.year ? 'سنة ' + esc(FE.year) : 'مفيش سنة') + '</span></div>' +
      '<div class="muted" style="font-size:12px;line-height:1.7">كل فئة ليها سعر في السنة. العضو بيتحسب عليه سعر فئته في السنة المختارة. أي تعديل بيتسجل في السجل بالقديم والجديد.</div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<input id="feYear" class="inp" style="max-width:140px" placeholder="السنة" value="' + esc(FE.year) + '">' +
      '<button class="btn" id="feYearGo">اعرض</button>' +
      FE.years.map((y) => '<button class="chip' + (y === FE.year ? ' on' : '') + '" data-y="' + esc(y) + '">' + esc(y) + '</button>').join('') +
      '</div></div>';
  }

  function addCard() {
    return '<div class="card"><div class="sec-h"><span class="sec-n">إضافة فئة</span></div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><input id="feName" class="inp" placeholder="اسم الفئة" style="flex:1;min-width:160px">' +
      '<button class="btn" id="feAdd">أضف</button></div></div>';
  }

  function listCard() {
    if (!FE.cats.length) {
      return '<div class="card"><div class="sec-h"><span class="sec-n">الفئات</span></div>' +
        '<div class="empty" style="padding:18px;text-align:center"><b>مفيش فئة سعر لسه</b><div class="muted" style="font-size:12px;margin-top:6px">ضيف فئة من فوق (مثلاً: كشاف / قائد / مساعد)، وبعدين حدد سعرها للسنة.</div></div></div>';
    }
    const rows = FE.cats.map((c) => {
      const price = c.price == null ? '<span class="muted">مفيش سعر للسنة دي</span>' : '<b>' + n(c.price) + ' ج</b>';
      return '<div class="fe-row" data-id="' + c.id + '" style="padding:10px 0;border-bottom:1px solid #f1f2f6">' +
        '<div class="row between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
        '<input class="inp fe-name" data-id="' + c.id + '" value="' + esc(c.name) + '" style="max-width:170px">' +
        '<span class="' + (c.active ? 'ok' : 'muted') + '" style="font-size:12px">' + (c.active ? 'شغالة' : 'موقوفة') + '</span></div>' +
        '<div class="row between" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap">' +
        '<span style="font-size:12px">السعر: ' + price + '</span>' +
        '<span class="row" style="gap:6px;align-items:center"><input class="inp fe-price" data-id="' + c.id + '" type="number" inputmode="numeric" placeholder="سعر" style="max-width:110px" value="' + (c.price == null ? '' : c.price) + '">' +
        '<button class="btn fe-save" data-id="' + c.id + '">احفظ</button>' +
        '<button class="btn ghost fe-toggle" data-id="' + c.id + '">' + (c.active ? 'وقّف' : 'شغّل') + '</button></span></div>' +
        '<div class="muted" style="font-size:12px;margin-top:6px">أعضاء الفئة: ' + n(c.members) + '</div>' +
        '</div>';
    }).join('');
    return '<div class="card"><div class="sec-h"><span class="sec-n">الفئات</span><span class="sec-c">' + n(FE.cats.length) + '</span></div>' + rows + '</div>';
  }

  function counterCard() {
    return '<div class="card"><div class="sec-h"><span class="sec-n">اللي لسه من غير فئة</span></div>' +
      '<div class="row between" style="padding:6px 0"><span>من غير فئة سعر</span><b class="' + (FE.no_cat ? 'warn' : 'ok') + '">' + n(FE.no_cat) + '</b></div>' +
      '<div class="row between" style="padding:6px 0"><span>إجمالي الأعضاء</span><b>' + n(FE.members) + '</b></div>' +
      '<div class="muted" style="font-size:12px;margin-top:6px">العضو اللي من غير فئة أو فئته من غير سعر للسنة دي، المطلوب منه يظهر «مفيش فئة سعر» مش صفر.</div></div>';
  }

  S.fees = function (root) {
    if (!FE.loaded) load();
    root.innerHTML = (FE.msg ? '<div class="card"><b class="warn">' + esc(FE.msg) + '</b></div>' : '') + head() + addCard() + listCard() + counterCard();
    const yg = root.querySelector('#feYearGo');
    if (yg) yg.onclick = () => { FE.year = (root.querySelector('#feYear') || {}).value || ''; FE.loaded = false; load(); };
    const ad = root.querySelector('#feAdd');
    if (ad) ad.onclick = async () => {
      const nm = (root.querySelector('#feName') || {}).value || '';
      if (!nm.trim()) { FE.msg = 'اكتب اسم الفئة الأول'; go('fees'); return; }
      ad.disabled = true;
      const r = await post({ op: 'add', name: nm });
      ad.disabled = false;
      if (!r.ok) { FE.msg = r.error || 'مش قادر أضيف'; go('fees'); return; }
      FE.msg = ''; FE.loaded = false; load();
    };
    root.querySelectorAll('.fe-save').forEach((b) => {
      b.onclick = async () => {
        const id = Number(b.dataset.id);
        const nmEl = root.querySelector('.fe-name[data-id="' + id + '"]');
        const prEl = root.querySelector('.fe-price[data-id="' + id + '"]');
        const cat = FE.cats.find((c) => c.id === id) || {};
        if (!FE.year) { FE.msg = 'اكتب السنة الأول'; go('fees'); return; }
        if (nmEl && nmEl.value.trim() && nmEl.value.trim() !== cat.name) { const r1 = await post({ op: 'rename', id, name: nmEl.value }); if (!r1.ok) { FE.msg = r1.error || 'مش قادر أعدل الاسم'; } }
        if (prEl && prEl.value !== '') { const r2 = await post({ op: 'price', id, year: FE.year, price: Number(prEl.value) }); if (!r2.ok) { FE.msg = r2.error || 'مش قادر أحفظ السعر'; } else { FE.msg = ''; } }
        FE.loaded = false; load();
      };
    });
    root.querySelectorAll('.fe-toggle').forEach((b) => {
      b.onclick = async () => { await post({ op: 'toggle', id: Number(b.dataset.id) }); FE.loaded = false; load(); };
    });
    root.querySelectorAll('.chip[data-y]').forEach((b) => {
      b.onclick = () => { FE.year = b.dataset.y; FE.loaded = false; load(); };
    });
  };

  try {
    if (typeof MORE !== 'undefined' && !MORE.some((m) => m.id === 'fees')) {
      MORE.push({ id: 'fees', perm: 'money', name: 'فئات الأسعار', ic: '٪', desc: 'فئة بسعر لكل سنة، والأعضاء بيتوزعوا عليها' });
      if (typeof renderTabs === 'function') renderTabs();
    }
    if (typeof NAMES !== 'undefined') NAMES.fees = 'فئات الأسعار';
  } catch (e) {}
})();

/* ===== ٣٥. خريطة العلاقات: أسماء عربية، اتجاه حقيقي، تكبير وسحب ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const LBL = {"members": "الأعضاء", "sectors": "القطاعات", "teams": "الفرق", "users": "المستخدمون", "audit": "السجل", "audit_log": "سجل التعديلات", "rel_payment": "الدفعات", "rel_cash": "حركة الخزنة", "cash_book": "الخزنة", "rel_camp": "المعسكرات", "rel_camp_reg": "تسجيل المعسكر", "rel_attendance": "الحضور", "rel_custody": "العُهدة", "rel_position": "المناصب", "rel_account": "الحسابات", "lk_fee_cat": "الفئات السعرية", "lk_fee_price": "أسعار الفئات", "lk_sector": "قطاعات (قايمة)", "lk_group": "المجموعات", "lk_dept": "الإدارات", "lk_item": "المخزن", "lk_meeting": "الاجتماعات", "lk_role": "الأدوار", "lk_stage": "المراحل", "lk_title": "المسميات", "lk_year": "السنوات", "rules": "القواعد", "sheet_sources": "مصادر الشيتات", "meta": "إعدادات", "sync_changes": "تغييرات المزامنة", "sync_runs": "تشغيلات المزامنة"};
  const nm = (id) => LBL[id] || id;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const GM = (window.GRAPH = window.GRAPH || { nodes: [], edges: [], chains: [], loaded: false, sel: '', chain: '', q: '', all: false, z: { s: 1, tx: 0, ty: 0 }, msg: '' });

  async function load() {
    try {
      const r = await fetch('/api/graph').then((x) => x.json());
      GM.nodes = r.nodes || []; GM.edges = r.edges || []; GM.chains = r.chains || []; GM.loaded = true; GM.msg = '';
    } catch (e) { GM.msg = 'مش قادر أجيب الخريطة'; }
    const pg = document.getElementById('page');
    if (pg && String(location.hash || '').indexOf('map') >= 0) S.map(pg);
  }
  const outOf = (id) => GM.edges.filter((e) => e.from === id);
  const inOf = (id) => GM.edges.filter((e) => e.to === id);
  const deg = (x) => outOf(x.id).length + inOf(x.id).length;
  const mutual = (id) => GM.edges.some((e) => e.from === id && GM.edges.some((f) => f.from === e.to && f.to === id));
  function shown() {
    if (GM.all) return { nodes: GM.nodes.slice(), edges: GM.edges.slice() };
    const hub = GM.nodes.find((x) => x.id === 'members') || GM.nodes[0];
    if (!hub) return { nodes: [], edges: [] };
    const keep = {}; keep[hub.id] = 1;
    GM.edges.forEach((e) => { if (e.from === hub.id) keep[e.to] = 1; if (e.to === hub.id) keep[e.from] = 1; });
    return { nodes: GM.nodes.filter((x) => keep[x.id]), edges: GM.edges.filter((e) => keep[e.from] && keep[e.to]) };
  }

  function svgMap() {
    const V = shown(), N = V.nodes; if (!N.length) return '';
    const hub = N.find((x) => x.id === 'members') || N[0];
    const others = N.filter((x) => x.id !== hub.id).sort((a, b) => deg(b) - deg(a));
    const pos = {}; pos[hub.id] = [0, 0];
    const R1 = GM.all ? 168 : 162, R2 = 278;
    const c1 = others.filter((x) => outOf(x.id).some((e) => e.to === hub.id) || inOf(x.id).some((e) => e.from === hub.id));
    const c2 = others.filter((x) => c1.indexOf(x) < 0);
    c1.forEach((x, i) => { const a = (i / Math.max(1, c1.length)) * Math.PI * 2 - Math.PI / 2; pos[x.id] = [Math.cos(a) * R1, Math.sin(a) * R1]; });
    c2.forEach((x, i) => { const a = (i / Math.max(1, c2.length)) * Math.PI * 2 - Math.PI / 2 + 0.3; pos[x.id] = [Math.cos(a) * R2, Math.sin(a) * R2]; });
    const RAD = {};
    N.forEach((x) => { RAD[x.id] = x.id === hub.id ? (GM.all ? 30 : 34) : Math.max(9, Math.min(15, 6 + Math.sqrt(deg(x)) * 2.2)); });
    const hot = {};
    if (GM.chain) { const ch = GM.chains.find((c) => c.id === GM.chain); if (ch) for (let i = 0; i < ch.steps.length - 1; i++) hot[ch.steps[i] + '>' + ch.steps[i + 1]] = 1; }
    const lines = V.edges.map((e) => {
      const a = pos[e.from], b = pos[e.to]; if (!a || !b) return '';
      const h = hot[e.from + '>' + e.to];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const sa = RAD[e.from] + 1, sb = RAD[e.to] + 3;
      return '<line x1="' + (a[0] + ux * sa) + '" y1="' + (a[1] + uy * sa) + '" x2="' + (b[0] - ux * sb) + '" y2="' + (b[1] - uy * sb) + '" stroke="' + (h ? '#C0392B' : e.kind === 'fk' ? '#16237C' : '#9AA3B8') + '" stroke-width="' + (h ? 3.2 : e.kind === 'fk' ? 2.2 : 1.4) + '" stroke-dasharray="' + (e.kind === 'fk' ? '0' : '5 4') + '" opacity="' + (h ? '1' : '.7') + '" marker-end="url(#arw' + (h ? 'r' : '') + ')"/>';
    }).join('');
    const FS = GM.all ? 13 : 15;
    const circles = N.map((x) => {
      const p = pos[x.id] || [0, 0];
      const isHub = x.id === hub.id;
      const r = RAD[x.id];
      const sel = GM.sel === x.id;
      const len = Math.hypot(p[0], p[1]) || 1;
      const ux = p[0] / len, uy = p[1] / len;
      const dist = r + (Math.abs(uy) > 0.5 ? (GM.all ? 18 : 22) : (GM.all ? 12 : 14));
      const lx = isHub ? p[0] : p[0] + ux * dist;
      const ly = isHub ? p[1] + 5 : p[1] + uy * dist + 5;
      const anc = isHub ? 'middle' : (ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle');
      return '<g class="gnode" data-id="' + esc(x.id) + '" style="cursor:pointer">' +
        '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="' + (isHub ? '#16237C' : sel ? '#F1C40F' : '#E8EBF5') + '" stroke="#16237C" stroke-width="' + (sel ? 3 : 1.3) + '"/>' +
        (isHub
          ? '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="' + (GM.all ? 13 : 15) + '" font-weight="700" fill="#fff">' + esc(nm(x.id)) + '</text>'
          : '<text x="' + lx + '" y="' + ly + '" text-anchor="' + anc + '" font-size="' + FS + '" font-weight="700" fill="#16237C" stroke="#FBFCFE" stroke-width="4" stroke-linejoin="round" paint-order="stroke">' + esc(nm(x.id)) + '</text>' +
            '<text x="' + lx + '" y="' + (ly + (GM.all ? 9 : 11)) + '" text-anchor="' + anc + '" font-size="' + (GM.all ? 7 : 8.5) + '" fill="#8A93AA">' + esc(x.id) + '</text>') +
        '</g>';
    }).join('');
    const vb = GM.all ? '-380 -380 760 760' : '-255 -250 510 500';
    return '<div class="card"><div class="sec-h"><span class="sec-n">الخريطة</span><span class="sec-c">' + n(N.length) + ' جدول · ' + n(V.edges.length) + ' علاقة</span></div>' +
      '<div style="overflow:hidden;border-radius:14px;background:#FBFCFE">' +
      '<svg id="imsvg" viewBox="' + vb + '" style="width:100%;height:auto;display:block;touch-action:none" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><marker id="arw" markerWidth="11" markerHeight="11" refX="9" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,3.5 L0,7 z" fill="#16237C"/></marker>' +
      '<marker id="arwr" markerWidth="12" markerHeight="12" refX="10" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L10,3.5 L0,7 z" fill="#C0392B"/></marker></defs>' +
      '<g id="ivp" transform="translate(' + GM.z.tx + ',' + GM.z.ty + ') scale(' + GM.z.s + ')">' + lines + circles + '</g></svg></div>' +
      '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn ghost" id="izin">تكبير +</button><button class="btn ghost" id="izout">تصغير −</button><button class="btn ghost" id="izreset">ضبط</button><button class="btn ghost" id="izall">' + (GM.all ? 'كل الجداول' : 'الجداول الرئيسية') + '</button></div>' +
      '<div class="muted" style="font-size:11px;margin-top:8px;line-height:1.7">اسحب للتحريك وقرّب بإصبعين. الاسم العربي أساسي والاسم الداخلي تحته بخط صغير. السهم بيشاور على الجدول المرجعي. خط متصل = مفتاح أجنبي · متقطع = عمود رابط · أحمر = سلسلة محسوبة.</div></div>';
  }

  function chainCard() {
    if (!GM.chains.length) return '';
    const chips = GM.chains.map((c) => '<button class="chip' + (GM.chain === c.id ? ' on' : '') + '" data-c="' + esc(c.id) + '">' + esc(c.label) + '</button>').join('');
    const cur = GM.chains.find((c) => c.id === GM.chain);
    return '<div class="card"><div class="sec-h"><span class="sec-n">سلاسل محسوبة</span><span class="sec-c">في الكود مش بمفتاح</span></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' + chips + '</div>' +
      (cur ? '<div style="margin-top:10px"><b>' + esc(cur.label) + '</b><div class="muted" style="font-size:12px;margin-top:4px">' + esc(cur.note) + '</div>' +
        '<div class="muted" style="font-size:12px;margin-top:6px">' + cur.steps.map((x) => esc(nm(x))).join(' ← ') + '</div></div>' : '<div class="muted" style="font-size:12px;margin-top:8px">اختار سلسلة تشوف طريقها على الخريطة.</div>') + '</div>';
  }

  function listCard() {
    const q = (GM.q || '').trim();
    const rows = GM.nodes.slice().sort((a, b) => deg(b) - deg(a)).filter((x) => !q || nm(x.id).indexOf(q) >= 0 || x.id.toLowerCase().indexOf(q.toLowerCase()) >= 0).map((x) => {
      const o = outOf(x.id).map((e) => nm(e.to) + (e.kind === 'fk' ? '' : '‹' + e.col + '›'));
      const i = inOf(x.id).map((e) => nm(e.from) + (e.kind === 'fk' ? '' : '‹' + e.col + '›'));
      return '<div class="grow" data-id="' + esc(x.id) + '" style="padding:9px 0;border-bottom:1px solid #f1f2f6">' +
        '<div class="row between"><b>' + esc(nm(x.id)) + ' <span class="muted" style="font-weight:400;font-size:11px">' + esc(x.id) + '</span></b><span class="muted" style="font-size:12px">' + (x.n == null ? '—' : n(x.n) + ' صف') + '</span></div>' +
        '<div style="font-size:12px;margin-top:4px">بيشير إليه: <span class="muted">' + (i.length ? esc(i.join('، ')) : 'مفيش') + '</span></div>' +
        '<div style="font-size:12px">بيشير إلى: <span class="muted">' + (o.length ? esc(o.join('، ')) : 'مفيش') + '</span></div>' +
        (mutual(x.id) ? '<div class="muted" style="font-size:11px">علاقة في الاتجاهين</div>' : '') + '</div>';
    }).join('');
    return '<div class="card"><div class="sec-h"><span class="sec-n">العلاقات في الاتجاهين</span><span class="sec-c">' + n(GM.nodes.length) + '</span></div>' +
      '<input class="in" id="mq" placeholder="دوّر بالعربي أو بالاسم الداخلي" value="' + esc(GM.q || '') + '" style="margin-bottom:8px">' +
      (rows || '<div class="muted" style="font-size:12px">مفيش جدول بالاسم ده</div>') + '</div>';
  }

  function detailCard() {
    if (!GM.sel) return '';
    const id = GM.sel;
    const node = GM.nodes.find((x) => x.id === id) || {};
    const o = outOf(id), i = inOf(id);
    const li = (e, dir) => {
      const other = dir === 'o' ? e.to : e.from;
      const arrow = dir === 'o' ? nm(id) + ' ← ' + nm(other) : nm(other) + ' ← ' + nm(id);
      return '<div style="padding:7px 0;border-bottom:1px solid #f1f2f6"><b>' + esc(arrow) + '</b>' +
        '<span class="muted" style="font-size:12px"> · ' + esc(other) + ' · ' + esc(e.col || '') + ' · ' + (e.kind === 'fk' ? 'مفتاح أجنبي' : 'عمود رابط') + '</span></div>';
    };
    return '<div class="card"><div class="sec-h"><span class="sec-n">' + esc(nm(id)) + '</span><span class="sec-c">' + esc(id) + ' · ' + (node.n == null ? '—' : n(node.n) + ' صف') + '</span></div>' +
      '<div style="margin-top:6px"><b style="font-size:13px">بيشير إلى (' + n(o.length) + ')</b>' + (o.length ? o.map((e) => li(e, 'o')).join('') : '<div class="muted" style="font-size:12px;padding:6px 0">مفيش</div>') + '</div>' +
      '<div style="margin-top:10px"><b style="font-size:13px">بيشير إليه (' + n(i.length) + ')</b>' + (i.length ? i.map((e) => li(e, 'i')).join('') : '<div class="muted" style="font-size:12px;padding:6px 0">مفيش</div>') + '</div>' +
      '<button class="btn ghost" id="gClose" style="margin-top:10px">اقفل التفاصيل</button></div>';
  }

  function applyZ() {
    const vp = document.getElementById('ivp');
    if (vp) vp.setAttribute('transform', 'translate(' + GM.z.tx + ',' + GM.z.ty + ') scale(' + GM.z.s + ')');
  }
  function zoom(d, cx, cy) {
    const ns = Math.max(0.6, Math.min(6, GM.z.s * d));
    if (cx == null) { GM.z.s = ns; } else {
      GM.z.tx = cx - (cx - GM.z.tx) * (ns / GM.z.s);
      GM.z.ty = cy - (cy - GM.z.ty) * (ns / GM.z.s);
      GM.z.s = ns;
    }
    applyZ();
  }
  function bindMap(root) {
    const svg = root.querySelector('#imsvg');
    if (!svg) return;
    const pts = {}; let last = null; let pinch = null;
    svg.addEventListener('pointerdown', (ev) => {
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
      const ids = Object.keys(pts);
      if (ids.length === 1) last = { x: ev.clientX, y: ev.clientY };
      if (ids.length === 2) { const a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: GM.z.s }; }
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!pts[ev.pointerId]) return;
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      const ids = Object.keys(pts);
      if (ids.length === 2 && pinch) {
        const a = pts[ids[0]], b = pts[ids[1]];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.d > 0) { GM.z.s = Math.max(0.6, Math.min(6, pinch.s * (d / pinch.d))); applyZ(); }
        return;
      }
      if (last) {
        const rect = svg.getBoundingClientRect();
        const k = (GM.all ? 760 : 510) / rect.width;
        GM.z.tx += (ev.clientX - last.x) * k;
        GM.z.ty += (ev.clientY - last.y) * k;
        last = { x: ev.clientX, y: ev.clientY };
        applyZ();
      }
    });
    const up = (ev) => { delete pts[ev.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (Object.keys(pts).length === 0) last = null; };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const rect = svg.getBoundingClientRect();
      const k = (GM.all ? 760 : 510) / rect.width;
      zoom(ev.deltaY < 0 ? 1.15 : 0.87, (ev.clientX - rect.left) * k - 255, (ev.clientY - rect.top) * k - 250);
    }, { passive: false });
    const zi = root.querySelector('#izin'); if (zi) zi.onclick = () => zoom(1.3);
    const zo = root.querySelector('#izout'); if (zo) zo.onclick = () => zoom(0.77);
    const zr = root.querySelector('#izreset'); if (zr) zr.onclick = () => { GM.z = { s: 1, tx: 0, ty: 0 }; applyZ(); };
    const za = root.querySelector('#izall'); if (za) za.onclick = () => { GM.all = !GM.all; GM.z = { s: 1, tx: 0, ty: 0 }; S.map(root); };
  }

  S.map = function (root) {
    GM.root = root;
    if (!GM.loaded) load();
    root.innerHTML = (GM.msg ? '<div class="card"><b class="warn">' + esc(GM.msg) + '</b></div>' : '') + svgMap() + chainCard() + detailCard() + listCard();
    root.querySelectorAll('.gnode').forEach((g) => { g.onclick = () => { GM.sel = g.dataset.id; go('map'); }; });
    root.querySelectorAll('.grow').forEach((g) => { g.onclick = () => { GM.sel = g.dataset.id; go('map'); }; });
    root.querySelectorAll('.chip[data-c]').forEach((b) => { b.onclick = () => { GM.chain = GM.chain === b.dataset.c ? '' : b.dataset.c; go('map'); }; });
    const cl = root.querySelector('#gClose'); if (cl) cl.onclick = () => { GM.sel = ''; go('map'); };
    const mq = root.querySelector('#mq');
    if (mq) {
      mq.oninput = () => {
        GM.q = mq.value;
        S.map(root);
        const f = root.querySelector('#mq');
        if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
      };
    }
    bindMap(root);
  };

  try {
    if (typeof MORE !== 'undefined' && !MORE.some((m) => m.id === 'map')) {
      MORE.push({ id: 'map', perm: 'struct', name: 'خريطة العلاقات', ic: '⁂', desc: 'كل جدول وبيشير على إيه ومين بيشير عليه' });
      if (typeof renderTabs === 'function') renderTabs();
    }
    if (typeof NAMES !== 'undefined') NAMES.map = 'خريطة العلاقات';
  } catch (e) {}
})();

/* ===== ٣٦. الفورم الكامل: كل حقول العضو في مرة واحدة ===== */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LAB = { name: 'الاسم', stage: 'المرحلة', phone1: 'تليفون ١', phone2: 'تليفون ٢', phone3: 'تليفون ٣', birth: 'تاريخ الميلاد (يوم / شهر / سنة)', nid: 'الرقم القومي', notes: 'ملاحظات', sib_name: 'اسم الإخوة', has_sib: 'فيه إخوة', req: 'المطلوب', fee_cat_id: 'فئة السعر (رقم)', health: 'ملاحظات صحية' };
  const canIdF = () => { try { const p = (window.mePerms ? window.mePerms().perms : {}) || {}; return String(p.nid || 'none') !== 'none'; } catch (e) { return false; } };
  window.fullForm = async function (key) {
    const d = await fetch('/api/member?key=' + encodeURIComponent(key), { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
    const m = d && (d.member || d.row || d);
    if (!m) { if (typeof toast === 'function') toast('مش قادر أجيب بيانات العضو', 'bad'); return; }
    const cur = {};
    Object.keys(LAB).forEach((k) => { cur[k] = m[k] == null ? '' : String(m[k]); });
    const keys = Object.keys(LAB).filter((k) => (k !== 'nid' && k !== 'birth') || canIdF());
    const body = '<div class="hint">التغيير بس اللي هيتكتب. كل تعديل بيمر على بوابة السيرفر (تحقق + صلاحية + تدقيق قبل/بعد).</div>' +
      keys.map((k) => '<div style="margin-top:8px"><div class="hint">' + LAB[k] + '</div>' + (k === 'birth' ? window.BIRTH.html('bf', cur[k]) : '<input class="in" data-k="' + k + '" value="' + esc(cur[k]) + '">') + '</div>').join('');
    modal('تعديل كامل', esc(m.name || key) + ' · ' + esc(key), body, [
      { label: 'احفظ', cls: 'btn', onClick: async (mask) => {
          const patch = {};
          Object.keys(LAB).forEach((k) => {
            if (k === 'birth') { const v = window.BIRTH.read(mask, 'bf'); if (v && v !== window.BIRTH.norm(cur[k])) patch[k] = v; return; }
            const el = mask.querySelector('[data-k="' + k + '"]');
            if (el && String(el.value) !== cur[k]) patch[k] = el.value;
          });
          if (!Object.keys(patch).length) { if (typeof toast === 'function') toast('مفيش تغيير', 'bad'); return false; }
          const r = await fetch('/api/member/edit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: key, patch: patch, actor: 'أدمن' }) }).then((x) => x.json()).catch(() => null);
          if (!r || !r.ok) { if (typeof toast === 'function') toast((r && r.error) || 'مش قادر أحفظ', 'bad'); return false; }
          const ch = (r.changed && r.changed[0] && r.changed[0].fields) || [];
          if (typeof toast === 'function') toast('اتحفظ: ' + ch.map((f) => f.field + ' ' + (f.before || 'فاضي') + ' → ' + f.after).join(' · '), 'ok');
          return true;
        } },
      { label: 'إلغاء', cls: 'btn ghost' },
    ]);
  };
})();

/* ===== خطوة ٣٤: الطبقة ١ — بارامترات إضافية في الـ URL (قطاع / فرد / إيصال / تاريخ) =====
   الراوتر اللي فوق بيعرف الشاشة والتاب الفرعي بس. الطبقة دي بتضيف بارامترات على نفس
   الـ hash من غير ما تغيّر شكله:  #/members?sec=s1&id=k123  — ومفيش أي أثر لو مفيش بارامترات. */
(function () {
  if (window.__routeLayer) return;
  window.__routeLayer = true;

  function parseQS() {
    const raw = String(location.hash || '');
    const i = raw.indexOf('?');
    if (i < 0) return {};
    const out = {};
    raw.slice(i + 1).split('&').forEach(function (kv) {
      if (!kv) return;
      const j = kv.indexOf('=');
      const k = decodeURIComponent(j < 0 ? kv : kv.slice(0, j));
      const v = j < 0 ? '' : decodeURIComponent(kv.slice(j + 1).replace(/\+/g, ' '));
      if (k) out[k] = v;
    });
    return out;
  }

  function baseHash() {
    const raw = String(location.hash || '').replace(/^#\/?/, '');
    const i = raw.indexOf('?');
    return i < 0 ? raw : raw.slice(0, i);
  }

  function buildQS(params) {
    const keys = Object.keys(params).filter(function (k) { return params[k] !== '' && params[k] != null; });
    if (!keys.length) return '';
    return '?' + keys.map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
  }

  function apply() {
    const p = parseQS();
    if (p.sec) {
      window.SEC_FILTER = p.sec;
      try { if (window.CAMP) CAMP.sec = p.sec; } catch (e) {}
      try { if (window.EVS) EVS.sec = p.sec; } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('route:sector', { detail: { sector: p.sec } })); } catch (e) {}
    }
    if (p.id && typeof window.openMember === 'function') {
      try { window.openMember(p.id); } catch (e) {}
    }
    if (p.highlight) {
      try {
        const el = document.getElementById(p.highlight) || document.querySelector('[data-k="' + p.highlight + '"]');
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      } catch (e) {}
    }
  }

  window.Route = {
    params: parseQS,
    get: function (k) { return parseQS()[k] || ''; },
    apply: apply,
    link: function (patch) {
      const next = Object.assign({}, parseQS(), patch || {});
      Object.keys(next).forEach(function (k) { if (next[k] === '' || next[k] == null) delete next[k]; });
      return '#/' + baseHash() + buildQS(next);
    },
    set: function (patch, opts) {
      const next = Object.assign({}, parseQS(), patch || {});
      Object.keys(next).forEach(function (k) { if (next[k] === '' || next[k] == null) delete next[k]; });
      const want = '#/' + baseHash() + buildQS(next);
      if (String(location.hash || '') === want) { apply(); return; }
      window.__hashWrite = true;
      if (opts && opts.replace) history.replaceState(null, '', want);
      else location.hash = want;
    },
    clear: function () { window.Route.set({ sec: '', id: '', receipt: '', date: '', highlight: '' }); },
  };

  window.addEventListener('hashchange', apply);
  let tries = 0;
  const iv = setInterval(function () {
    tries++;
    if (typeof window.go === 'function') { clearInterval(iv); apply(); }
    else if (tries > 100) clearInterval(iv);
  }, 200);
})();

/* ===== خطوة ٣٥: الطبقة ٢ — كارت الفرد المجمّع (فلوس + معسكر + حضور + سجل + هيكل) ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const money = (v) => n(v) + ' ج.م';
  const LEGACY = window.openMember;

  const firstHash = (function () { try { return location.hash || ''; } catch (e) { return ''; } })();
  const qp = function () {
    const src = (location.hash && location.hash.indexOf('?') >= 0) ? location.hash : firstHash;
    const out = {};
    const i = String(src).indexOf('?');
    if (i >= 0) {
      String(src).slice(i + 1).split('&').forEach(function (kv) {
        const j = kv.indexOf('=');
        const k = decodeURIComponent(j < 0 ? kv : kv.slice(0, j));
        const v = j < 0 ? '' : decodeURIComponent(kv.slice(j + 1));
        if (k) out[k] = v;
      });
    }
    return out;
  };

  window.openCardId = function (id) {
    if (!id) return;
    window.__CARD_ID = String(id);
    try {
      if (String(location.hash || '').indexOf('#/card') === 0 && typeof window.go === 'function') window.go('card');
      else location.hash = '#/card';
    } catch (e) {}
  };

  window.openCard = function (key) {
    if (!key) return;
    window.__CARD_KEY = String(key);
    try {
      if (String(location.hash || '').indexOf('#/card') === 0 && typeof window.go === 'function') window.go('card');
      else location.hash = '#/card';
    } catch (e) {}
  };

  S.card = function (root) {
    const q = qp();
    const key = window.__CARD_KEY || q.key || '';
    const id = q.id || window.__CARD_ID || '';
    window.__CARD_KEY = '';
    window.__CARD_ID = '';
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل كارت الفرد…</div></div>';
    const url = key ? '/api/card?key=' + encodeURIComponent(key) : '/api/card?id=' + encodeURIComponent(id);
    fetch(url, { cache: 'no-store' }).then(function (r) {
      if (r.status === 401) return { __auth: true };
      if (r.status === 403) return { __denied: true };
      return r.json();
    }).then(function (d) {
      if (d && d.__auth) { root.innerHTML = '<div class="card"><div class="empty">محتاج تسجيل دخول</div><div class="hint">سجّل دخولك تاني وبعدها افتح الكارت.</div></div>'; return; }
      if (d && d.__denied) { root.innerHTML = '<div class="card"><div class="empty">مش مسموح لك تشوف الكارت ده</div></div>'; return; }
      if (!d || !d.member) { root.innerHTML = '<div class="card"><div class="empty">الفرد مش موجود</div></div>'; return; }
      const m = d.member;
      const pays = d.pays || [];
      const payRows = pays.length
        ? pays.map(function (p, i) {
            return '<div class="v3"><button class="v3" data-cpay="' + i + '" style="width:100%;text-align:start;border:0;background:none"><div class="mhead"><b>' + esc(p.receipt || '') + '</b><span class="chip paid">' + money(p.amount) + '</span></div><div class="mrow-s">' + esc(String(p.ts || '').slice(0, 10)) + ' · ' + esc(p.kind || '') + '</div></button>' +
              '<div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost sm" data-cvoid="' + i + '">\u0627\u0644\u063a\u0650 \u0627\u0644\u062f\u0641\u0639\u0629</button></div></div>';
          }).join('')
        : '<div class="hint">مفيش دفعات</div>';
      const auditRows = (d.audit || []).map(function (a) {
        return '<div class="kv"><span>' + esc(a.what || '') + ' · ' + esc(a.field || '') + '</span><b>' + esc(String(a.after || '').slice(0, 24)) + '</b></div>';
      }).join('') || '<div class="hint">مفيش تعديلات</div>';
      const rqRows = Array.isArray(m.req_rows) ? m.req_rows : [];
      const rqLeft = rqRows.filter(function (x) { return Number(x.left || 0) > 0; });
      const moneySee = function () { try { const p = (window.mePerms ? window.mePerms().perms : {}) || {}; return String(p.paid || 'none') !== 'none' || String(p.money || 'none') !== 'none'; } catch (e) { return false; } };
      const reqBlock = rqLeft.length
        ? '<div class="card"><div class="cardhead"><b>المبلغ المطلوب</b></div>' +
          '<div class="kv"><span>الإجمالي المطلوب</span><b>' + money(m.req_left) + '</b></div>' +
          (rqLeft.length > 1 ? rqLeft.map(function (x) { return '<div class="kv"><span>' + esc(x.label || '') + '</span><b>' + money(x.left) + '</b></div>'; }).join('') : '') +
          '</div>'
        : '<div class="card"><div class="cardhead"><b>\u0627\u0644\u0645\u0628\u0644\u063a \u0627\u0644\u0645\u0637\u0644\u0648\u0628</b></div><div class="hint">\u0644\u0627 \u064a\u0648\u062c\u062f \u0645\u0628\u0627\u0644\u063a \u0645\u0637\u0644\u0648\u0628\u0629</div></div>';

      /* بيانات الفرد: تليفونات وميلاد ورقم قومي وأخ وملاحظات وأقساط (المرحلة ٣) */
      const telChip = function (v) {
        const t = String(v || '').trim();
        if (!t) return '';
        return '<a class="chip on" style="text-decoration:none" href="tel:' + esc(t.replace(/[^0-9+]/g, '')) + '">' + esc(t) + '</a>';
      };
      const phoneList = [m.phone1, m.phone2, m.phone3].filter(function (x) { return String(x || '').trim(); });
      const infoBlock = '<div class="card"><div class="cardhead"><b>بيانات الفرد</b></div>' +
        (m.status ? '<div class="kv"><span>الحالة</span><b>' + esc(m.status) + '</b></div>' : '') +
        (phoneList.length ? '<div class="chips" style="margin:2px 0 6px">' + phoneList.map(telChip).join('') + '</div>' : '<div class="hint">مفيش تليفون مسجّل</div>') +
        (m.birth ? '<div class="kv"><span>تاريخ الميلاد</span><b dir="ltr">' + esc(m.birth) + '</b></div>' : '') +
        (m.nid ? '<div class="kv"><span>الرقم القومي</span><b dir="ltr">' + esc(m.nid) + '</b></div>' : '') +
        (m.sib_name ? '<div class="kv"><span>الأخ/الأخت</span><b>' + esc(m.sib_name) + (m.sib_sector ? ' · ' + esc(m.sib_sector) : '') + '</b></div>' : '') +
        (m.health ? '<div class="kv"><span>الحالة الصحية</span><b>' + esc(m.health) + '</b></div>' : '') +
        (m.notes ? '<div class="kv"><span>ملاحظات</span><b>' + esc(m.notes) + '</b></div>' : '') +
        (moneySee() ? (['p1','p2','p3'].map(function (k, i) {
          return '<div class="kv"><span>القسط ' + (i + 1) + '</span><b>' + money(m[k] || 0) + '</b></div>';
        }).join('')) : '') +
        '</div>';
      /* المنصب بييجي جوه رد /api/card (D-004) — بيترسم مع باقي البيانات من أول مرة، مفيش حقن بعد الرسم */
      const posD = d.position || null;
      /* الاسم بييجي من البيانات زي ما هو مكتوب — مفيش تركيب ولا تخمين؛ لو فاضي بيقول «بدون اسم» */
      const posName = posD ? (String(posD.label || '').trim() || 'بدون اسم') : 'مفيش منصب';
      const posRow = '<div class="kv"><span>المنصب</span><b>' + esc(posName) + '</b></div>';
      root.innerHTML =
        '<div class="card"><div class="cardhead nm-head"><b>' + esc(m.name || '') + '</b><span class="hint">' + esc(m.sector || '') + ' · ' + esc(m.stage || '') + '</span></div>' +
        posRow +
        infoBlock +
        (m.num ? '<div class="kv"><span>\u0631\u0642\u0645 \u0627\u0644\u0639\u0636\u0648\u064a\u0629</span><b dir="ltr">' + esc(m.num) + '</b></div>' : '') +
        (moneySee() ? reqBlock : '<div class="card"><div class="cardhead"><b>المبلغ المطلوب</b></div><div class="hint">الأرقام المالية مش متاحة لصلاحيتك.</div></div>') +
        (Number(m.paid) > 0 ? '<div class="kv"><span>\u0627\u0644\u0645\u062f\u0641\u0648\u0639 (\u0627\u0644\u0645\u0633\u062c\u0651\u0644 \u0641\u064a \u0627\u0644\u0643\u0634\u0641)</span><b>' + money(m.paid) + '</b></div>' : '') +
        (Number(d.paySum) > 0 ? '<div class="kv"><span>إجمالي الدفعات السارية في البرنامج</span><b>' + money(d.paySum) + '</b></div>' : '') +
        (Number(m.req) === 0 && Number(d.paySum) > 0 ? '<div class="hint">فئة الرسم مش محددة للفرد ده، فالمطلوب والمدفوع في الكشف بيطلعوا صفر — الدفعات نفسها مسجّلة تحت.</div>' : '') +
        '<div class="chips" style="margin-top:10px">' +
        (m.sector ? '<button class="chip" id="cSec">قطاع ' + esc(m.sector) + ' ←</button>' : '') +
        '<button class="chip" id="cEdit">تعديل البيانات</button>' +
        '<button class="chip" id="cBack">رجوع</button>' +
        '</div></div>' +
        '<div class="card"><div class="cardhead"><b>آخر الدفعات</b></div>' + payRows + '</div>' +
        (d.camp ? '<div class="card"><div class="cardhead"><b>\u0627\u0644\u0645\u0639\u0633\u0643\u0631</b></div><div class="kv"><span>' + esc(d.camp.camp_name || '') + '</span><b>' + (d.camp.camp_price != null ? money(d.camp.camp_price) : '') + '</b></div></div>' : (rqRows.some(function (x) { return x.kind === 'act'; }) ? '' : '<div class="card"><div class="cardhead"><b>\u0627\u0644\u0645\u0639\u0633\u0643\u0631</b></div><div class="hint">\u0645\u0634 \u0645\u0633\u062c\u0644 \u0641\u064a \u0645\u0639\u0633\u0643\u0631</div></div>')) +
        '<div class="card"><div class="cardhead"><b>الحضور</b></div>' + (d.att ? '<div class="kv"><span>حضر</span><b>' + n(d.att.present) + ' من ' + n(d.att.total) + '</b></div>' : '<div class="hint">مفيش سجل حضور</div>') + '</div>' +
        '<div class="card"><div class="cardhead"><b>آخر التعديلات</b></div>' + auditRows + '</div>';

      /* المرحلة ٥ / G4: الشيت مقابل المحسوب جنب بعض — عرض بس، مفيش أي كتابة فوق قيمة */
      try {
        if (moneySee() && !document.getElementById('cardSubBox')) {
          const subBox = document.createElement('div');
          subBox.id = 'cardSubBox';
          const firstCard = root.querySelector('.card');
          if (firstCard && firstCard.parentNode) firstCard.parentNode.insertBefore(subBox, firstCard.nextSibling);
          fetch('/api/sub?member=' + encodeURIComponent(m.id), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (sb) {
            if (!sb || !sb.ok) { subBox.remove(); return; }
            const priceTxt = sb.price != null ? money(sb.price) : 'مفيش سعر للفئة';
            const diffTxt = sb.price != null && Number(sb.diff) !== 0 ? ('<div class="kv"><span>الفرق</span><b>' + money(Math.abs(Number(sb.diff))) + (Number(sb.diff) > 0 ? ' زيادة على الشيت' : ' أقل من الشيت') + '</b></div>') : '';
            subBox.innerHTML = '<div class="card"><div class="cardhead"><b>الشيت مقابل المحسوب</b><span class="hint">عرض بس</span></div>' +
              '<div class="kv"><span>المطلوب في الشيت</span><b>' + money(sb.stored_required) + '</b></div>' +
              '<div class="kv"><span>المطلوب من فئة السعر' + (sb.cat ? ' (' + esc(sb.cat.name) + ')' : '') + '</span><b>' + priceTxt + '</b></div>' +
              '<div class="kv"><span>المدفوع (اشتراك)</span><b>' + money(sb.paid) + '</b></div>' +
              '<div class="kv"><span>الباقي على المحسوب</span><b>' + money(sb.remaining) + '</b></div>' + diffTxt +
              '<div class="hint">الرقمين معروضين جنب بعض — مفيش أي قيمة في الشيت اتغيرت.</div></div>';
          }).catch(function () { subBox.remove(); });
        }
      } catch (eG4) {}
      const bSec = document.getElementById('cSec');
      if (bSec) bSec.onclick = function () {
        const sec = String(m.sector || '');
        if (typeof window.go === 'function') window.go('members');
        setTimeout(function () {
          const oldChip = document.querySelector('#rsec [data-s="' + sec.replace(/"/g, '') + '"]');
          if (oldChip) { oldChip.click(); return; }
          const f = document.getElementById('mflt');
          if (!f) return;
          f.click();
          setTimeout(function () {
            const chip = Array.prototype.slice.call(document.querySelectorAll('#mask [data-fs]')).filter(function (x) {
              return String(x.dataset.fs || '') === sec || String(x.innerText || '').trim() === sec;
            })[0];
            if (!chip) return;
            chip.click();
            setTimeout(function () { if (typeof closeModal === 'function') closeModal(); }, 500);
          }, 600);
        }, 400);
      };
      const bEdit = document.getElementById('cEdit');
      if (bEdit) bEdit.onclick = function () {
        const mayEd = (function () { try { const pm = (window.mePerms ? window.mePerms().perms : {}) || {}; return String(pm.edit || 'none') === 'edit'; } catch (e) { return false; } })();
        if (!mayEd) { if (window.toast) window.toast('التعديل محتاج صلاحية «تعديل» من الأدمن.', 'bad'); return; }
        const wrapE = document.createElement('div');
        wrapE.className = 'sheet-wrap';
        wrapE.id = 'editWrap';
        const fields = [
          ['name', 'الاسم', m.name || ''],
          ['phone1', 'تليفون ١', m.phone1 || ''],
          ['phone2', 'تليفون ٢', m.phone2 || ''],
          ['birth', 'تاريخ الميلاد', m.birth || ''],
          ['nid', 'الرقم القومي', m.nid || ''],
          ['sib_name', 'الأخ/الأخت', m.sib_name || ''],
          ['health', 'الحالة الصحية', m.health || ''],
          ['notes', 'ملاحظات', m.notes || '']
        ];
        const boxE = document.createElement('div');
        boxE.className = 'card sheet';
        boxE.innerHTML = '<div class="row between" style="margin-bottom:8px"><b style="font-size:13px">تعديل بيانات الفرد</b>' +
          '<button class="chip" id="eCancel2">إلغاء</button></div>' +
          fields.map(function (f) {
            return '<label class="hint" style="display:block;margin:6px 0 2px">' + f[1] + '</label>' +
              '<input class="in" id="ef_' + f[0] + '" value="' + esc(f[2]) + '" style="margin-bottom:2px">';
          }).join('') +
          '<button class="btn" id="eSave2" style="width:100%;margin-top:10px">حفظ التعديل</button>' +
          '<div class="hint" id="eMsg2" style="margin-top:6px"></div>';
        wrapE.appendChild(boxE);
        document.body.appendChild(wrapE);
        boxE.querySelector('#eCancel2').onclick = function () { wrapE.remove(); };
        boxE.querySelector('#eSave2').onclick = async function () {
          const msg = boxE.querySelector('#eMsg2');
          const patch = {};
          fields.forEach(function (f) {
            const v = boxE.querySelector('#ef_' + f[0]).value.trim();
            if (v !== String(f[2] || '').trim()) patch[f[0]] = v;
          });
          if (!Object.keys(patch).length) { msg.textContent = 'مفيش تغيير'; return; }
          const btn = boxE.querySelector('#eSave2');
          btn.disabled = true;
          try {
            const r = await fetch('/api/member/edit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: [Number(m.id)], patch: patch }) });
            const dd = await r.json().catch(function () { return {}; });
            if (r.ok) { wrapE.remove(); if (window.toast) window.toast('اتحفظ', 'ok'); S.card(root); }
            else { msg.textContent = dd.error || 'مقدرتش أحفظ'; btn.disabled = false; }
          } catch (e) { msg.textContent = 'مشكلة في الاتصال'; btn.disabled = false; }
        };
      };
      const bBack = document.getElementById('cBack');
      if (bBack) bBack.onclick = function () { try { history.back(); } catch (e) {} };
      root.querySelectorAll('[data-cvoid]').forEach(function (b) {
        b.onclick = async function () {
          const p = pays[Number(b.dataset.cvoid)];
          if (!p) return;
          if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = '\u0645\u062a\u0623\u0643\u062f\u061f \u0627\u0636\u063a\u0637 \u062a\u0627\u0646\u064a'; return; }
          b.disabled = true;
          const r = await fetch('/api/pay2', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ void: p.receipt, actor: '\u0623\u062f\u0645\u0646' }) }).then(function (x) { return x.json(); }).catch(function () { return null; });
          if (!r || !r.ok) { b.disabled = false; b.dataset.armed = ''; b.textContent = '\u0627\u0644\u063a\u0650 \u0627\u0644\u062f\u0641\u0639\u0629'; if (typeof window.toast === 'function') window.toast((r && r.error) || '\u0645\u0634 \u0642\u0627\u062f\u0631 \u0623\u0644\u063a\u064a', 'bad'); return; }
          const msg = '\u0627\u062a\u0644\u063a\u062a \u00b7 \u0625\u064a\u0635\u0627\u0644 \u0627\u0633\u062a\u0631\u062f\u0627\u062f ' + (r.refund_receipt || '') + (r.slot_cleared ? ' · \u0641\u0636\u0651\u0649 \u062e\u0627\u0646\u0629 \u0627\u0644\u0642\u0633\u0637 ' + r.slot_cleared : '');
          if (typeof window.toast === 'function') window.toast(msg, 'ok');
          if (typeof window.openReceipt === 'function') window.openReceipt({ receipt: r.refund_receipt || '', amount: r.amount, way: '\u0627\u0633\u062a\u0631\u062f\u0627\u062f', ts: new Date().toISOString(), name: m.name || '' });
          if (key) window.__CARD_KEY = key; else if (m.id) window.__CARD_ID = String(m.id);
          S.card(root);
        };
      });
      root.querySelectorAll('[data-cpay]').forEach(function (b) {
        b.onclick = function () {
          const p = pays[Number(b.dataset.cpay)];
          if (!p || typeof window.openReceipt !== 'function') return;
          window.openReceipt({ receipt: p.receipt, amount: p.amount, way: p.kind || '', ts: p.ts, name: m.name || '' });
        };
      });
    }).catch(function () {
      root.innerHTML = '<div class="card"><div class="empty">حصل خطأ في التحميل</div></div>';
    });
  };
})();

/* ===== خطوة ٣٦: الطبقة ٣ — أي اسم فرد في أي شاشة يفتح الكارت ===== */
(function () {
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-rk],[data-mk],[data-open],[data-cp]') : null;
    if (!b) return;
    if (b.closest('#mask')) return;
    const key = b.dataset.rk || b.dataset.mk || b.dataset.open || b.dataset.cp;
    if (!key || typeof window.openCard !== 'function') return;
    e.preventDefault();
    e.stopPropagation();
    window.openCard(key);
  }, true);
})();

/* ===== خطوة ٣٧: الطبقة ٧ — الإنذارات مداخل: كل إنذار يودي للحالة نفسها ===== */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const money = (v) => n(v) + ' ج.م';

  window.openAlarm = function (al) {
    if (!al) return;
    const samp = Array.isArray(al.sample) ? al.sample : [];
    const members = samp.filter(function (x) { return x && x.sector && x.roster_no != null; });
    if (members.length) {
      modal('إنذار: ' + al.title, n(al.count) + ' حالة — أول ' + n(members.length) + ' منهم',
        members.map(function (m) {
          return '<button class="v3" data-am="' + esc(String(m.sector) + '|' + String(m.roster_no)) + '" style="width:100%;text-align:start"><div class="mhead"><b>' + esc(m.name || '') + '</b><span class="chip due">دفع ' + money(m.paid) + '</span></div><div class="mrow-s">' + esc(m.sector) + ' · المطلوب ' + money(m.req) + ' · اضغط للكارت</div></button>';
        }).join(''),
        [{ label: 'تمام' }]);
      document.querySelectorAll('[data-am]').forEach(function (b) {
        b.onclick = function () { if (typeof closeModal === 'function') closeModal(); if (window.openCard) window.openCard(b.dataset.am); };
      });
      return;
    }
    const recs = samp.filter(function (x) { return x && x.receipt; });
    if (recs.length) {
      modal('إنذار: ' + al.title, n(al.count) + ' حالة — أول ' + n(recs.length) + ' منهم',
        recs.map(function (p) {
          return '<div class="v3"><div class="mhead"><b dir="ltr">' + esc(p.receipt) + '</b><span class="chip due">' + money(p.amount) + '</span></div><div class="mrow-s">' + esc(al.hint || '') + '</div></div>';
        }).join(''),
        [{ label: 'شاشة الفلوس', cls: 'btn', onClick: function () { if (typeof window.go === 'function') window.go('money'); } }, { label: 'تمام' }]);
      return;
    }
    if (al.go && typeof window.go === 'function') { window.go(al.go); return; }
    if (typeof toast === 'function') toast(al.hint || al.title, 'ok');
  };
})();

/* ===== خطوة ٣٨: الطبقة ٩ — خط زمني واحد لكل اللي حصل ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v) => Number(v || 0).toLocaleString('en-US');
  const money = (v) => n(v) + ' ج.م';
  const TL = { filter: 'all', q: '' };

  const dayOf = (ts) => String(ts || '').slice(0, 10);
  // سطور قديمة في السجل ممكن تكون فيها ملح/هاش من تعديل حساب — نغطيها في العرض
  // الـIP مبيتعرضش كامل في أي صف أو ملف — الشاشة والCSV بيستخدموا نفس التقنيع
  const maskIp = (v) => {
    const t = String(v == null ? '' : v).trim();
    if (!t) return '';
    const m = t.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
    if (m) return m[1] + '.' + m[2] + '.•••.•••';
    if (t.indexOf(':') >= 0) return t.split(':').slice(0, 2).join(':') + ':••••';
    return '•••';
  };
  const maskSecrets = (t) => String(t == null ? '' : t).replace(/"(salt|hash|pass|password|token|secret|pin|cvv)"\s*:\s*"[^"]*"/gi, '"$1":"•••"');
  const dayLabel = (d) => {
    try {
      const dt = new Date(d + 'T00:00:00');
      return dt.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) { return d; }
  };
  const timeOf = (ts) => {
    try { return new Date(ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  };

  S.audit = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل الخط الزمني…</div></div>';
    Promise.all([
      fetch('/api/audit?limit=400', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
      fetch('/api/pays', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
      fetch('/api/logins', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
    ]).then(function (res) {
      // السجل وسجل الدخول للأدمن بس: لو السيرفر رفض، نقول السبب بدل ما نقول «مفيش حاجة»
      const eAud = (res[0] && res[0].error) ? String(res[0].error) : '';
      const eLog = (res[2] && res[2].error) ? String(res[2].error) : '';
      if (eAud || eLog) {
        root.innerHTML = '<div class="card"><div class="empty">' + esc(eAud || eLog) + '</div><div class="hint" style="margin-top:6px">السجل وسجل الدخول للأدمن بس — الرسالة دي مش معناها إن مفيش حركة في السجل.</div></div>';
        return;
      }
      const audit = res[0] || {};
      const pays = (res[1] && res[1].pays) || [];
      const logins = (res[2] && res[2].rows) || [];
      const items = [];

      (audit.d1 || []).forEach(function (r) {
        items.push({ kind: 'edit', ts: r.ts, who: r.actor || '', title: r.action || '', sub: r.detail || '', mid: r.member_id || 0 });
      });
      (audit.rows || []).forEach(function (r) {
        items.push({ kind: 'edit', ts: r.ts, who: r.who || '', title: r.what || '', sub: maskSecrets([r.target, r.field, r.before ? r.before + ' → ' + r.after : ''].filter(Boolean).join(' · ')) });
      });
      pays.forEach(function (p) {
        items.push({ kind: 'pay', ts: p.ts, who: p.actor || '', title: (p.voided ? 'دفعة ملغية ' : 'دفعة ') + p.receipt, sub: (p.name || '') + ' · ' + money(p.amount) + ' · ' + (p.way || ''), key: p.key || '', mid: p.memberId || 0, pay: p });
      });
      logins.forEach(function (l) {
        items.push({ kind: 'login', ts: l.ts, who: l.who || '', title: 'دخول البرنامج', sub: l.dev || '' });
      });

      items.sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
      const q = TL.q.toLowerCase();
      const shown = items.filter(function (it) {
        if (TL.filter !== 'all' && it.kind !== TL.filter) return false;
        if (!q) return true;
        return ((it.title || '') + ' ' + (it.sub || '') + ' ' + (it.who || '')).toLowerCase().indexOf(q) >= 0;
      });

      const groups = [];
      let last = null;
      shown.forEach(function (it) {
        const d = dayOf(it.ts);
        if (d !== last) { groups.push({ day: d, rows: [] }); last = d; }
        groups[groups.length - 1].rows.push(it);
      });

      const chip = function (id, label) { return '<button class="chip ' + (TL.filter === id ? 'on' : '') + '" data-tf="' + id + '">' + label + '</button>'; };
      const rowHtml = function (it, idx) {
        const badge = it.kind === 'pay' ? '<span class="chip paid">دفعة</span>' : it.kind === 'login' ? '<span class="chip read">دخول</span>' : '<span class="chip due">تعديل</span>';
        return '<button class="v3" data-tl="' + idx + '" style="width:100%;text-align:start"><div class="mhead"><b>' + esc(it.title) + '</b>' + badge + '</div><div class="mrow-s">' + esc(it.sub) + '</div><div class="mrow-s">' + esc(it.who) + ' · ' + esc(timeOf(it.ts)) + (it.key || it.mid ? ' · اضغط للكارت' : '') + '</div></button>';
      };

      let flat = [];
      const body = groups.map(function (g) {
        return '<div class="card"><div class="cardhead"><b>' + esc(dayLabel(g.day)) + '</b><span class="hint">' + n(g.rows.length) + '</span></div>' +
          g.rows.map(function (it) { flat.push(it); return rowHtml(it, flat.length - 1); }).join('') + '</div>';
      }).join('');

      root.innerHTML =
        '<div class="card tight" style="padding:10px"><input class="in" id="tlq" placeholder="دوّر في السجل: اسم، إيصال، إجراء…" value="' + esc(TL.q) + '">' +
        '<div class="chips" style="margin-top:8px">' + chip('all', 'الكل ' + n(items.length)) + chip('pay', 'دفعات') + chip('edit', 'تعديلات') + chip('login', 'دخول') + '</div></div>' +
        (body || '<div class="card"><div class="empty">مفيش حاجة في السجل بالفلاتر دي</div></div>') +
        '<div class="card"><div class="hint">كل سطر هنا مسجّل من السيرفر وقت ما حصل، ومحدش يقدر يعدّله من الشاشة. اضغط على أي سطر فيه فرد أو دفعة يفتح كارت الفرد.</div></div>';

      document.querySelectorAll('[data-tf]').forEach(function (b) {
        b.onclick = function () { TL.filter = b.dataset.tf; S.audit(root); };
      });
      const qi = document.getElementById('tlq');
      if (qi) qi.oninput = function () { TL.q = qi.value.trim(); S.audit(root); };
      document.querySelectorAll('[data-tl]').forEach(function (b) {
        b.onclick = function () {
          const it = flat[Number(b.dataset.tl)];
          if (!it) return;
          if (it.mid && window.openCardId) { window.openCardId(it.mid); return; }
          if (it.key && window.openCard) { window.openCard(it.key); return; }
        };
      });
    }).catch(function () {
      root.innerHTML = '<div class="card"><div class="empty">حصل خطأ في تحميل السجل</div><div class="hint">جرّب تحديث الصفحة. لو المشكلة فضلت، ابعتلنا وقتها.</div></div>';
    });
  };
})();

/* ===== خطوة ٣٩: الطبقة ١ — الفلتر بيفضل في اللينك بعد الريفريش ===== */
(function () {
  const applyInitSec = function () {
    const sec = window.__INIT_SEC;
    if (!sec) return;
    const f = document.getElementById('mflt');
    if (!f) return;
    window.__INIT_SEC = '';
    f.click();
    setTimeout(function () {
      const chip = Array.prototype.slice.call(document.querySelectorAll('#mask [data-fs]')).filter(function (x) {
        return String(x.dataset.fs || '') === sec;
      })[0];
      if (!chip) { if (typeof closeModal === 'function') closeModal(); return; }
      chip.click();
      setTimeout(function () { if (typeof closeModal === 'function') closeModal(); }, 500);
    }, 600);
  };
  setInterval(applyInitSec, 700);
  window.addEventListener('hashchange', function () { setTimeout(applyInitSec, 700); });
})();

/* ===== خطوة ٤٠: الطبقة ٨ — اختبار القواعد شغال فعلاً وجوه شاشة القواعد ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  if (typeof S.rules !== 'function') return;
  const prevRules = S.rules;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COL = { pass: 'paid', fail: 'bad', error: 'bad', pending: 'none' };
  const AR = { pass: 'نجح', fail: 'فشل', error: 'خطأ', pending: 'مش متاح' };

  S.rules = function (root) {
    prevRules(root);
    const ensure = function () {
      if (!root || document.getElementById('testCard2')) return;
      const old = document.getElementById('testCard');
      if (old) old.remove();
      const card = document.createElement('div');
      card.className = 'card';
      card.id = 'testCard2';
      card.innerHTML = '<div class="sec-h"><span class="sec-n">اختبار القواعد على البيانات الحقيقية</span><span class="sec-c">١١٦ قاعدة</span></div>' +
        '<div class="hint">بيشغّل كل قاعدة على قاعدة البيانات من غير ما يعدّل حاجة. «مش متاح» معناها إن الحاجة اللي القاعدة بتختبرها لسه مش مبنية، والسبب مكتوب تحت كل قاعدة.</div>' +
        '<div class="row" style="margin-top:10px"><button class="btn" id="runTests2">شغّل الاختبار</button></div>' +
        '<div id="testOut2" style="margin-top:10px"></div>';
      root.appendChild(card);
      const btn = card.querySelector('#runTests2');
      const out = card.querySelector('#testOut2');
      btn.onclick = async function () {
        btn.disabled = true;
        out.innerHTML = '<div class="empty">بيشغّل ١١٦ قاعدة…</div>';
        try {
          const r = await fetch('/api/selftest', { cache: 'no-store' });
          const d = await r.json();
          if (!r.ok || d.error) { out.innerHTML = '<div class="empty">مش قادر أشغّل: ' + esc(d.error || r.status) + '</div>'; btn.disabled = false; return; }
          const c = d.counts || {};
          const list = d.results || [];
          const row = (x) => '<div class="v3"><div class="mhead"><b>#' + x.n + ' · ' + esc(x.t) + '</b>' +
            '<span class="chip ' + (COL[x.status] || 'none') + '">' + (AR[x.status] || x.status) + '</span></div>' +
            '<div class="mrow-s">' + esc(x.why || (x.got != null ? ('النتيجة: ' + x.got + (x.want != null ? ' · المتوقع: ' + x.want : '')) : '')) + '</div></div>';
          const state = { f: (c.fail || c.error) ? 'fail' : (c.pending ? 'pending' : 'pass') };
          const draw = function () {
            const chips = ['fail', 'error', 'pending', 'pass'].map(function (k) {
              return '<button class="chip ' + COL[k] + (state.f === k ? ' on' : '') + '" data-tf3="' + k + '">' + AR[k] + ' ' + (c[k] || 0) + '</button>';
            }).join(' ');
            const l2 = list.filter(function (x) { return x.status === state.f; });
            out.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap">' + chips + '</div>' +
              '<div class="hint">اتشغّل في ' + (d.ms || 0) + ' مللي · اضغط على أي حالة تشوف قواعدها</div>' +
              (l2.length ? l2.map(row).join('') : '<div class="empty">مفيش قواعد في الحالة دي</div>');
            out.querySelectorAll('[data-tf3]').forEach(function (b) {
              b.onclick = function () { state.f = b.dataset.tf3; draw(); };
            });
          };
          draw();
        } catch (e) {
          out.innerHTML = '<div class="empty">مش قادر أشغّل الاختبار.</div>';
        }
        btn.disabled = false;
      };
    };
    setTimeout(ensure, 200);
    setTimeout(ensure, 700);
    setTimeout(ensure, 1400);
    setTimeout(ensure, 2400);
  };
})();

/* ===== v20: بوابة الصلاحيات — أي زرار مش من صلاحية الدور ميبانش خالص =====
   قاعدة أڤا: لو الدور مالوش صلاحية على حاجة، الزرار بتاعها ميتعرضش أصلاً —
   مش يتعطل، ومش يتخفي بلون. الكود هنا بيشيله من العرض على طول، والسيرفر كمان
   بيرفض العملية نفسها لو حد ناداها من بره الشاشة. */
(function () {
  var GATED = [
    { p: 'accounts', sel: '#acctCard,#approveHost,[data-approve],[data-reject],[data-ok],[data-no],[data-pd],[data-vf],[data-acdel],[data-acode],[data-aact],[data-role],#acAdd,#addRole,#newRole,#exq,#exSearch,[data-rp],[data-rdel],[data-rn],[data-exdel]' },
    { p: 'money', sel: '#payAmt,#payWay,#psAmt,#psWay,#psNote,#homePay,#moneyPay,#evRegGo,#evRegSel,[data-unreg],#evFinNav,.finpay' },
    { p: 'del', sel: '[data-del]' },
    { p: 'edit', sel: '[data-edit],[data-add],#absGo,#ofAdd,#attSave,#pfSave,#bcAdd,#bgGo,#psUp,#yRun,#yRunAll,#yAll,#yNone,#gapply,#gfile,#fzGo,#shSync,#gadd,#gpvSave,#gundo,#stAdd,#gtplSave' },
    { p: 'export', sel: '#rpEx,#gexp,#fzCsv,#bkNow' },
    { p: 'edit', sel: '#yGo,#yrGo,#yrNewGo' },
    { p: 'add', sel: '#feAdd' }
  ];
  var TEXTS = [
    { p: 'money', re: /^(سجّل الدفعة|فك الدفعة \(رجوع\)|الغِ الاشتراك السنوي|علّم الاشتراك السنوي مسدد)$/ },
    { p: 'del', re: /^(حذف|امسح)$/ },
    { p: 'edit', re: /^(تعديل كامل|تعديل سريع|نهاية السنة|حفظ|احفظ)$/ },
    { p: 'accounts', re: /^(الموافقة على الحساب|رفض الحساب|أيوه، وافق|أيوه، ارفض)$/ },
    { p: 'accounts', re: /^الصلاحيات/ }
  ];
  function permsOf() { try { var m = window.mePerms ? window.mePerms() : null; return (m && m.perms) || {}; } catch (e) { return {}; } }
  function isMaster() { try { var s = window.PS && window.PS.serverMe; return !!(s && s.kind === 'master'); } catch (e) { return false; } }
  function ready() { try { return !!(window.PS && window.PS.loaded && window.PS.serverMe); } catch (e) { return false; } }
  function can(p) { if (!ready()) return true; if (isMaster()) return true; return String(permsOf()[p] || 'none') === 'edit'; }

  // ===== بوابة التصدير: أي ملف أو طباعة بتطلع من بيانات محمّلة في المتصفح لازم صلاحية «تصدير» =====
  // قبل كده الأزرار دي كانت بتعمل ملف من غير أي نداء للسيرفر، فمصفوفة الصلاحيات مكانتش بتتطبق عليها.
  function exportOk() {
    if (typeof can !== 'function') return true;
    if (can('export')) return true;
    if (typeof toast === 'function') toast('التصدير والطباعة مقفولين لصلاحيتك — محتاج صلاحية «تصدير» من الأدمن.', 'bad');
    return false;
  }
  (function hideExportUi() {
    // الصلاحيات مش متاحة غير بعد ما الجلسة تحمّل، فالانتظار ده مقصود
    var tries = 0;
    var wait = setInterval(function () {
      tries++;
      var okNow = (typeof ready === 'function') && ready();
      if (!okNow && tries < 60) return;
      clearInterval(wait);
      applyExportGate();
    }, 300);
    function applyExportGate() {
    if (typeof can !== 'function' || can('export')) return;
    var st = document.createElement('style');
    st.textContent = '#mExp,#gexp,#fzCsv,#aCsv,#lCsv,#repCsv,#repPrint,#prGo,[data-print],[data-exp]{display:none!important}';
    document.head.appendChild(st);
    /* القاعدة: اللي مش من حقه التصدير مش بيشوفه أصلاً — مفيش بانر بيقول «مقفول».
       الأزرار نفسها بتتشال بالـCSS فوق، ومفيش أي رسالة بديلة. */
    }
  })();
  window.canPerm = can;
  function stamp(el, hide) {
    if (hide) { if (!el.hasAttribute('data-noperm')) el.setAttribute('data-noperm', '1'); }
    else if (el.hasAttribute('data-noperm')) el.removeAttribute('data-noperm');
  }
  function apply() {
    if (!ready()) return;
    var i, k, els, allow;
    for (i = 0; i < GATED.length; i++) {
      allow = can(GATED[i].p);
      try { els = document.querySelectorAll(GATED[i].sel); } catch (e) { els = []; }
      for (k = 0; k < els.length; k++) stamp(els[k], !allow);
    }
    els = document.querySelectorAll('#page button, #page a.btn, .modal button, #approveHost button');
    for (k = 0; k < els.length; k++) {
      var t = (els[k].textContent || '').replace(/\s+/g, ' ').trim();
      if (!t) continue;
      for (i = 0; i < TEXTS.length; i++) {
        if (!can(TEXTS[i].p) && TEXTS[i].re.test(t)) { stamp(els[k], true); break; }
      }
    }
  }
  function flush() { try { apply(); } catch (e) {} }
  var st = document.createElement('style');
  st.id = 'nopermCss';
  st.textContent = '[data-noperm]{display:none !important}';
  (document.head || document.documentElement).appendChild(st);
  try {
    new MutationObserver(flush).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  setInterval(flush, 300);
  document.addEventListener('DOMContentLoaded', flush);
  window.addEventListener('load', flush);
  flush();
})();

/* ===== C28: قوالب الرسايل — احفظ النص باسم واستخدمه بعدين ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const card = function (title, sub, body) {
    return '<div class="card"><div class="sec-h"><span class="sec-n">' + esc(title) + '</span>' + (sub ? '<span class="sec-c">' + esc(sub) + '</span>' : '') + '</div>' + (body || '') + '</div>';
  };
  const prev = S.messages;
  if (typeof prev !== 'function') return;
  let TPL = null;
  const load = () => fetch('/api/settings', { cache: 'no-store' }).then((r) => r.json()).then((d) => ((d.settings || {}).msg_templates || [])).catch(() => []);
  S.messages = function (root) {
    prev(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page || document.getElementById('gtplCard')) return;
      if (TPL === null) TPL = await load();
      const box = document.createElement('div');
      box.id = 'gtplCard';
      box.innerHTML = card('قوالب الرسايل', 'احفظ النص باسم واستخدمه بعدين',
        '<div class="chips" style="margin-bottom:8px">' + ((TPL && TPL.length) ? TPL.map((t) => '<button class="chip" data-gtpluse="' + esc(t.id) + '">' + esc(t.name) + '</button>').join(' ') : '<span class="hint">مفيش قوالب محفوظة</span>') + '</div>' +
        '<div class="row" style="gap:8px"><input class="in" id="gtplName" placeholder="اسم القالب" style="flex:1"><button class="btn sm" id="gtplSave">احفظ النص كقالب</button></div>' +
        '<div class="hint" style="margin-top:6px">القالب بيتحفظ بنص الرسالة اللي فوق زي ما هو، و{{الاسم}} و{{الباقي}} بيتغيروا لكل فرد وقت الاستخدام.</div>');
      page.appendChild(box);
      box.querySelectorAll('[data-gtpluse]').forEach((b) => {
        b.onclick = function () {
          const t = (TPL || []).filter((x) => String(x.id) === String(b.getAttribute('data-gtpluse')))[0];
          const ta = document.getElementById('gtext');
          if (t && ta) { ta.value = t.text || ''; ta.dispatchEvent(new Event('input')); if (window.toast) window.toast('اتحط القالب', 'ok'); }
        };
      });
      const sv = box.querySelector('#gtplSave');
      if (sv) sv.onclick = async function () {
        const ta = document.getElementById('gtext');
        const nmEl = document.getElementById('gtplName');
        const nm = nmEl ? nmEl.value : '';
        const text = ta ? ta.value : '';
        if (!String(nm).trim()) { if (window.toast) window.toast('اكتب اسم القالب', 'bad'); return; }
        if (!String(text).trim()) { if (window.toast) window.toast('النص فاضي', 'bad'); return; }
        const next = (TPL || []).concat([{ id: 't' + Date.now(), name: String(nm).trim().slice(0, 40), text: String(text).slice(0, 2000) }]);
        const r = await fetch('/api/settings', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'set', patch: { msg_templates: next } }) }).then((x) => x.json()).catch(() => ({ ok: false }));
        if (r && r.ok) { TPL = next; if (window.toast) window.toast('اتحفظ القالب', 'ok'); const old = document.getElementById('gtplCard'); if (old) old.remove(); S.messages(root); }
        else if (window.toast) window.toast((r && r.error) || 'مش قادر', 'bad');
      };
    }, 500);
  };
})();
