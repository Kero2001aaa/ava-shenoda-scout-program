/* ================= الطبقات 4 · 5 · 6 · 10 · 11 · 12 · 13 · 14 · 15 · 16 · 17 · 18 · 19 · 20 =================
   ملف واحد بيضيف الطبقات فوق الشاشات الموجودة، بنفس نمط app-live.js:
   كل طبقة بتلفّ الشاشة الأصلية أو بتستبدلها، ومفيش أي طبقة بتغيّر صلاحيات السيرفر.
*/
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const APP = (window.APP = window.APP || {});
  APP.filter = Object.assign({ sector: '', stage: '' }, APP.filter || {});
  APP.cache = APP.cache || {};
  APP.events = APP.events || new EventTarget();
  APP.me = APP.me || null;
  APP.queue = APP.queue || [];

  const esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  const nm = function (v) { return Number(v || 0).toLocaleString('en-US'); };
  const card = function (title, sub, body, id) {
    return '<div class="card"' + (id ? ' id="' + id + '"' : '') + '><div class="sec-h"><span class="sec-n">' + esc(title) + '</span>' +
      (sub ? '<span class="sec-c">' + esc(sub) + '</span>' : '') + '</div>' + (body || '') + '</div>';
  };

  /* ---------------- الحالة في الـ URL (تكملة الطبقة 1) ---------------- */
  function hashParts() {
    const raw = String(location.hash || '').replace(/^#\/?/, '');
    const qi = raw.indexOf('?');
    const tab = qi < 0 ? raw : raw.slice(0, qi);
    const q = {};
    if (qi >= 0) {
      raw.slice(qi + 1).split('&').forEach(function (kv) {
        if (!kv) return;
        const i = kv.indexOf('=');
        const k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
        q[k] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      });
    }
    return { tab: tab || 'home', q: q };
  }
  function setHash(patch) {
    const p = hashParts();
    const q = Object.assign({}, p.q, patch);
    Object.keys(q).forEach(function (k) { if (q[k] === '' || q[k] == null) delete q[k]; });
    const qs = Object.keys(q).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
    const want = '#/' + p.tab + (qs ? '?' + qs : '');
    if (String(location.hash || '') === want) return;
    location.hash = want;
  }
  const FK = 'scout_filter_v1';
  function saveFilter() {
    try { sessionStorage.setItem(FK, JSON.stringify({ sector: APP.filter.sector || '', stage: APP.filter.stage || '' })); } catch (e) {}
  }
  function readFilter() {
    // المصدر: الـ hash لو فيه فلتر (لينك مشارك)، وإلا آخر فلتر مستخدم في الجلسة
    const p = hashParts();
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem(FK) || '{}') || {}; } catch (e) { saved = {}; }
    APP.filter.sector = p.q.sec || saved.sector || '';
    APP.filter.stage = p.q.stage || saved.stage || '';
    return APP.filter;
  }
  window.readFilter = readFilter;

  /* ---------------- الطبقة 10: من أنا + قفل قطاع قائد القطاع ---------------- */
  // حساب مفعّل من غير دور: مفيش شاشات تفتح، فبنقولها له بدل ما يشوف شاشة فاضية أو أرقام مش حقيقية
  function noPermsScreen(me) {
    var box = document.createElement('div');
    box.setAttribute('dir', 'rtl');
    box.style.cssText = 'position:fixed;inset:0;background:#0f1b3d;display:flex;align-items:center;justify-content:center;padding:16px;z-index:99999;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif';
    box.innerHTML = '<div style="background:#fff;border-radius:18px;padding:22px;max-width:380px;width:100%;box-sizing:border-box;color:#12203f">' +
      '<h1 style="font-size:18px;margin:0 0 8px">حسابك شغال، بس لسه مالوش دور</h1>' +
      '<p style="font-size:13.5px;color:#5a6480;line-height:1.8;margin:0 0 10px">دخلت صح باسم <b>' + esc(me.name || me.user || '') + '</b>، لكن الأدمن لسه محدّدش صلاحياتك، فمفيش شاشات تفتح.</p>' +
      '<p style="font-size:13.5px;color:#5a6480;line-height:1.8;margin:0 0 14px">كلّم الأدمن يحدد دورك من صفحة الصلاحيات، وبعدها اعمل تحديث للصفحة.</p>' +
      '<button id="npOut" style="width:100%;padding:12px;border:0;border-radius:12px;background:#1c2f6b;color:#fff;font-size:15px">خروج</button></div>';
    document.body.appendChild(box);
    var b = document.getElementById('npOut');
    if (b) b.onclick = function () { fetch('/api/logout', { method: 'POST' }).then(function () { location.href = '/login'; }); };
  }
  async function loadMe() {
    try { APP.me = await fetch('/api/me', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { APP.me = null; }
    if (APP.me && APP.me.kind === 'public') {
      var wWho = document.getElementById('who');
      if (wWho) { wWho.textContent = 'زائر — قراءة فقط'; wWho.disabled = true; wWho.style.opacity = '.85'; }
    }
    if (APP.me && APP.me.kind === 'account') {
      var pm = APP.me.perms || {};
      var anyPerm = Object.keys(pm).some(function (k) { return pm[k] === 'view' || pm[k] === 'edit'; });
      if (!anyPerm) { noPermsScreen(APP.me); return APP.me; }
    }
    if (APP.me && APP.me.scope) {
      APP.filter.sector = APP.me.scope;
      setHash({ sec: APP.me.scope });
    }
    return APP.me;
  }
  window.loadMe = loadMe;
  function can(key) {
    if (!key) return true;
    if (!APP.me) return true;
    if (APP.me.kind === 'master') return true;
    const p = (APP.me.perms || {})[key];
    return p === 'edit' || p === 'view' || p === 'read';
  }
  function canEdit(key) {
    if (!key) return true;
    if (!APP.me) return false;
    if (APP.me.kind === 'master') return true;
    return (APP.me.perms || {})[key] === 'edit';
  }
  window.can = can;

  /* ---------------- الطبقة 5: حدث بعد كل كتابة + الطبقة 17: طابور أوفلاين ---------------- */
  APP.afterMutation = function (type, id, data) {
    APP.cache[type] = null;
    APP.events.dispatchEvent(new CustomEvent('mutation:' + type, { detail: { id: id, data: data || null, ts: Date.now() } }));
    if (type === 'payment' && window.applyMoney) { try { window.applyMoney(); } catch (e) {} }
  };
  const QK = 'scout_offline_queue_v1';
  function readQueue() {
    try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch (e) { return []; }
  }
  function writeQueue(list) {
    try { localStorage.setItem(QK, JSON.stringify(list.slice(-50))); } catch (e) {}
    paintQueueBadge();
  }
  async function flushQueue() {
    const list = readQueue();
    if (!list.length) return 0;
    let done = 0;
    const rest = [];
    for (const item of list) {
      try {
        const r = await window.__rawFetch(item.url, { method: item.method, headers: item.headers, body: item.body, credentials: 'same-origin' });
        if (r.ok) done++; else rest.push(item);
      } catch (e) { rest.push(item); }
    }
    writeQueue(rest);
    if (done && window.toast) window.toast('اتبعت ' + done + ' عملية كانت مستنية النت', 'ok');
    return done;
  }
  window.flushOfflineQueue = flushQueue;
  function paintQueueBadge() {
    const q = readQueue().length;
    let b = document.getElementById('offlineBadge');
    if (!q) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('button');
      b.id = 'offlineBadge';
      b.className = 'chip bad';
      b.style.cssText = 'position:fixed;inset-block-end:70px;inset-inline-start:12px;z-index:60';
      document.body.appendChild(b);
    }
    b.textContent = 'مستني النت: ' + q + ' عملية — اضغط للإرسال';
    b.onclick = function () { flushQueue(); };
  }

  // كل POST على /api: لو النت مقطوع يدخل الطابور، ولو نجح يبعت حدث mutation
  window.__rawFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    const isApi = url.indexOf('/api/') >= 0;
    if (isApi && method !== 'GET' && navigator.onLine === false) {
      writeQueue(readQueue().concat([{ url: url, method: method, headers: (init && init.headers) || {}, body: (init && init.body) || null, ts: Date.now() }]));
      return Promise.resolve(new Response(JSON.stringify({ ok: true, queued: true, offline: true }), { status: 202, headers: { 'content-type': 'application/json' } }));
    }
    return window.__rawFetch(input, init).then(function (res) {
      if (isApi && method !== 'GET' && res.ok) {
        const kind = url.indexOf('/api/pay') === 0 ? 'payment'
          : url.indexOf('/api/member') === 0 ? 'member'
          : url.indexOf('/api/att') === 0 ? 'attendance'
          : url.indexOf('/api/camp') === 0 ? 'camp_reg'
          : url.indexOf('/api/positions') === 0 ? 'position'
          : 'write';
        APP.afterMutation(kind, url, { url: url, at: Date.now() });
      }
      return res;
    });
  };
  window.addEventListener('online', function () { flushQueue(); });
  APP.events.addEventListener('mutation:payment', function () { refreshCurrent(); });
  APP.events.addEventListener('mutation:member', function () { refreshCurrent(); });
  APP.events.addEventListener('mutation:attendance', function () { refreshCurrent(); });

  function currentTab() { return hashParts().tab; }
  function refreshCurrent() {
    const t = currentTab();
    if (window.go && t) window.go(t);
  }

  /* ---------------- شريط الفلتر الموحد (الطبقة 4) ---------------- */
  async function lookups() {
    if (APP.cache.lookups) return APP.cache.lookups;
    let d = { sectors: [], stagesBySector: {} };
    try { d = await fetch('/api/sectors-public', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) {}
    APP.cache.lookups = d || { sectors: [], stagesBySector: {} };
    return APP.cache.lookups;
  }
  function allStages(lk) {
    const out = [];
    const src = (lk.stagesBySector && Object.keys(lk.stagesBySector).length) ? lk.stagesBySector : (lk.stageLadder || {});
    Object.keys(src || {}).forEach(function (k) {
      (src[k] || []).forEach(function (s) { if (out.indexOf(s) < 0) out.push(s); });
    });
    return out;
  }
  async function paintFilterBar() {
    const page = document.getElementById('page');
    if (!page) return;
    /* شاشات البروفايل وشاشة كلمة السر مالهاش فلتر قطاعات ومراحل — الشريط ده بتاع قوايم الأفراد والفلوس */
    const cur = String(window.__curScreen || '');
    if (cur === 'account' || cur === 'changepass') {
      const old0 = document.getElementById('filterBar');
      if (old0) old0.remove();
      return;
    }
    const lk = await lookups();
    let bar = document.getElementById('filterBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'filterBar';
      bar.className = 'card';
      bar.style.cssText = 'margin:8px 12px;padding:8px 10px';
      page.insertBefore(bar, page.firstChild);
    }
    const sectors = (lk.sectors || []).map(function (s) { return typeof s === 'string' ? s : (s.name || s.sector || ''); }).filter(Boolean);
    const stages = allStages(lk);
    const f = readFilter();
    const sig = sectors.join('|') + '#' + stages.join('|') + '#' + (APP.me && APP.me.scope ? APP.me.scope : '');
    if (bar.dataset.sig === sig && bar.querySelector('#fSec')) {
      // الشريط مبني بالفعل — نزامن القيم بس من غير ما نعيد بناء العناصر
      const s1 = bar.querySelector('#fSec');
      const s2 = bar.querySelector('#fStage');
      if (s1 && s1.value !== (f.sector || '')) s1.value = f.sector || '';
      if (s2 && s2.value !== (f.stage || '')) s2.value = f.stage || '';
      return;
    }
    bar.dataset.sig = sig;
    const locked = !!(APP.me && APP.me.scope);
    bar.innerHTML =
      '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">' +
      '<span class="hint">الفلتر:</span>' +
      '<select class="in" id="fSec" style="max-width:150px"' + (locked ? ' disabled' : '') + '>' +
      '<option value="">كل القطاعات</option>' +
      sectors.map(function (x) { return '<option value="' + esc(x) + '"' + (f.sector === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
      '</select>' +
      '<select class="in" id="fStage" style="max-width:170px">' +
      '<option value="">كل المراحل</option>' +
      stages.map(function (x) { return '<option value="' + esc(x) + '"' + (f.stage === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
      '</select>' +
      '<button class="chip' + (f.sector || f.stage ? '' : ' hide') + '" id="fClear">مسح الفلتر ×</button>' +
      (locked ? '<span class="chip on">مقفول على ' + esc(APP.me.scope) + '</span>' : '') +
      '</div>';
    if (!bar.dataset.bound) {
      bar.dataset.bound = '1';
      bar.addEventListener('change', onBarChange);
      bar.addEventListener('click', onBarClick);
    }
    function onBarChange(e) {
      const t = e.target;
      if (!t || (t.id !== 'fSec' && t.id !== 'fStage')) return;
      APP.filter.sector = bar.querySelector('#fSec').value;
      APP.filter.stage = bar.querySelector('#fStage').value;
      saveFilter();
      try { setHash({ sec: APP.filter.sector, stage: APP.filter.stage }); } catch (err) {}
      APP.events.dispatchEvent(new CustomEvent('filter:change', { detail: Object.assign({}, APP.filter) }));
      refreshCurrent();
      setTimeout(function () { try { setHash({ sec: APP.filter.sector, stage: APP.filter.stage }); } catch (e) {} }, 260);
    }
    function onBarClick(e) {
      const t = e.target;
      if (!t || t.id !== 'fClear') return;
      APP.filter.sector = '';
      APP.filter.stage = '';
      saveFilter();
      try { setHash({ sec: '', stage: '' }); } catch (err) {}
      refreshCurrent();
      setTimeout(function () { try { setHash({ sec: '', stage: '' }); } catch (e) {} }, 260);
    }
  }
  window.paintFilterBar = paintFilterBar;

  /* ---------------- الطبقة 4 + 6 + 12 + 16: شاشة الأعضاء من السيرفر ---------------- */
  async function membersData(q, sector, stage) {
    // المصدر: /api/members — بحث وفلتر من السيرفر عشان الشاشة تغطي كل الأفراد مش أول صفحة بس
    const qs = 'all=1&limit=300' + (q ? '&q=' + encodeURIComponent(q) : '') + (sector ? '&sector=' + encodeURIComponent(sector) : '') + (stage ? '&stage=' + encodeURIComponent(stage) : '');
    const alt = await fetch('/api/members?' + qs, { cache: 'no-store' }).then(function (r) { return r.json(); });
    const rows = ((alt && alt.rows) || []).map(function (m) {
      return { id: m.id, name: m.name, sector: m.sector, stage: m.stage || '', paid: m.paid, req: m.req, left: m.left_amt };
    });
    rows.total = (alt && alt.total) || rows.length;
    return rows;
  }
  S.members = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل الأفراد…</div></div>';
    /* شريط الفلتر القديم ملوش لازمة هنا — الشاشة ليها شرايط قطاعات وفلتر مرحلة بتوعها */
    const fbOld = document.getElementById('filterBar');
    if (fbOld && fbOld.parentNode) fbOld.parentNode.removeChild(fbOld);
    const f = readFilter();
    const q = String(APP.memberQ || '').trim();
    const money = can('paid');
    const mayEdit = canEdit('edit') || canEdit('people') || !!(APP.me && APP.me.kind === 'master');
    const qs = 'all=1&limit=300' + (q ? '&q=' + encodeURIComponent(q) : '') +
      (f.sector ? '&sector=' + encodeURIComponent(f.sector) : '') + (f.stage ? '&stage=' + encodeURIComponent(f.stage) : '');
    /* كاش قصير: الرجوع للشاشة يبقى فوري، والتحديث بيحصل في الخلفية */
    const cached = APP.cache.members;
    if (cached && Date.now() - cached.at < 120000) { paintMembers(cached.data, cached.lk, root); }
    Promise.all([
      fetch('/api/members?' + qs, { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch('/api/sectors-public', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (res) {
      const data = res[0];
      const lk = res[1] || { sectors: [], stagesBySector: {} };
      if (!data || !data.rows) {
        if (!cached) root.innerHTML = card('الأفراد', 'من قاعدة البيانات', '<div class="empty">مش قادر أجيب قائمة الأفراد — جرّب تاني</div>');
        return;
      }
      APP.cache.members = { data: data, lk: lk, at: Date.now() };      paintMembers(data, lk, root);
    }).catch(function () {
      root.innerHTML = card('الأفراد', 'من قاعدة البيانات', '<div class="empty">حصل خطأ في التحميل — جرّب تاني</div>');
    });
  };


  function paintMembers(data, lk, root) {
    const f = readFilter();
    const q = String(APP.memberQ || '').trim();
    const money = can('paid');
    const mayEdit = canEdit('edit') || canEdit('people') || !!(APP.me && APP.me.kind === 'master');

      const rows = data.rows.map(function (m) {
        return { id: m.id, name: m.name, sector: m.sector, stage: m.stage || '', paid: m.paid, req: m.req, left: m.left_amt };
      });
      const sectors = (lk.sectors || []).map(function (x) { return typeof x === 'string' ? x : (x.name || x.sector || ''); }).filter(Boolean);
      const stages = allStages(lk);
      const head = '<div class="row between" style="margin:0 2px 8px">' +
        '<b style="font-size:13.5px">' + nm(data.total || rows.length) + ' فرد</b>' +
        (mayEdit ? '<button class="btn" id="mAdd" style="padding:6px 12px;font-size:12px">+ إضافة فرد</button>' : '<span class="hint">قراءة فقط</span>') +
        '</div>' +
        '<input class="in" id="mq" placeholder="دوّر بالاسم أو التليفون…" value="' + esc(q) + '" style="margin-bottom:8px">' +
        '<div class="mchips">' +
        '<button class="chip' + (!f.sector ? ' on' : '') + '" data-sec="">الكل</button>' +
        sectors.map(function (x) { return '<button class="chip' + (f.sector === x ? ' on' : '') + '" data-sec="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') +
        '</div>' +
        (stages.length ? '<select class="in" id="mStage" style="margin-bottom:8px"><option value="">كل المراحل</option>' +
          stages.map(function (x) { return '<option value="' + esc(x) + '"' + (f.stage === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' : '');
      const listHtml = rows.length ? rows.map(function (m) {
        const chips = money
          ? '<span class="chip ' + (Number(m.paid || 0) > 0 ? 'paid' : 'none') + '">مدفوع ' + nm(m.paid) + '</span>' +
            ' <span class="chip none">باقي ' + nm(m.left) + '</span>'
          : '';
        return '<button class="mrow" data-m="' + m.id + '">' +
          '<span class="av">' + esc(String(m.name || '').trim().slice(0, 1)) + '</span>' +
          '<span class="who"><b>' + esc(m.name) + '</b>' +
          '<span class="hint">' + esc(m.sector) + (m.stage ? ' · ' + esc(m.stage) : '') + '</span>' +
          (chips ? '<span class="mrow-m">' + chips + '</span>' : '') + '</span>' +
          '<span class="chev">‹</span></button>';
      }).join('') : '<div class="empty">مفيش نتايج للبحث ده</div>';
      const body = head + '<div class="mlist2">' + listHtml + '</div>' +
        ((data.total || 0) > rows.length ? '<div class="hint" style="margin-top:8px">معروض أول ' + nm(rows.length) + ' من ' + nm(data.total) + ' — ضيّق بالبحث أو الفلتر</div>' : '');
      root.innerHTML = card('الأفراد', 'من قاعدة البيانات', body);

      const qi = root.querySelector('#mq');
      if (qi) qi.oninput = function (e) {
        APP.memberQ = e.target.value;
        clearTimeout(S.members._t);
        S.members._t = setTimeout(function () { refreshCurrent(); }, 350);
      };
      root.querySelectorAll('[data-sec]').forEach(function (b) {
        b.onclick = function () {
          APP.filter.sector = b.dataset.sec || '';
          saveFilter();
          try { setHash({ sec: APP.filter.sector, stage: APP.filter.stage }); } catch (e) {}
          refreshCurrent();
        };
      });
      const st = root.querySelector('#mStage');
      if (st) st.onchange = function () {
        APP.filter.stage = st.value || '';
        saveFilter();
        refreshCurrent();
      };
      root.querySelectorAll('[data-m]').forEach(function (b) {
        b.onclick = function () { location.hash = '#/card?id=' + b.dataset.m; };
      });
      const add = root.querySelector('#mAdd');
      if (add) add.onclick = function () { openAdd(root, sectors, stages, lk); };

  }

  function openAdd(root, sectors, stages, lk) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.id = 'mAddWrap';
    const box = document.createElement('div');
    box.className = 'card sheet';
    box.id = 'mAddBox';
    box.innerHTML =
      '<div class="row between" style="margin-bottom:8px"><b style="font-size:13px">فرد جديد</b>' +
      '<button class="chip" id="aCancel">إلغاء</button></div>' +
      '<input class="in" id="aName" placeholder="الاسم بالكامل" style="margin-bottom:6px">' +
      '<select class="in" id="aSec" style="margin-bottom:6px"><option value="">القطاع…</option>' +
      sectors.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select>' +
      '<select class="in" id="aStage" style="margin-bottom:6px"><option value="">المرحلة…</option>' +
      stages.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select>' +
      '<input class="in" id="aPhone" placeholder="تليفون (اختياري)" inputmode="tel" style="margin-bottom:6px">' +
      '<button class="btn" id="aSave" style="width:100%">حفظ الفرد</button>' +
      '<div class="hint" id="aMsg" style="margin-top:6px"></div>';
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    const stageSel = box.querySelector('#aStage');
    const ladder = (lk && lk.stageLadder) || {};
    function fillStages(sec) {
      const list = (ladder[sec] || []).slice();
      const use = list.length ? list : stages;
      stageSel.innerHTML = '<option value="">المرحلة…</option>' +
        use.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('');
    }
    box.querySelector('#aSec').onchange = function (e) { fillStages(e.target.value); };
    const scopeAdd = (APP.me && APP.me.scope) ? String(APP.me.scope) : '';
    if (scopeAdd) {
      /* الدور المحدود بيضيف في قطاعه بس — القطاع مقفول ومكتوب جنبه ليه */
      const selSec = box.querySelector('#aSec');
      selSec.value = scopeAdd;
      selSec.disabled = true;
      const note = document.createElement('div');
      note.className = 'hint';
      note.textContent = 'القطاع مقفول على «' + scopeAdd + '» — دورك مالوش صلاحية يضيف بره قطاعه';
      selSec.parentNode.insertBefore(note, selSec.nextSibling);
    }
    fillStages(scopeAdd || box.querySelector('#aSec').value);
    box.querySelector('#aCancel').onclick = function () { wrap.remove(); };
    box.querySelector('#aSave').onclick = async function () {
      const msg = box.querySelector('#aMsg');
      const body = {
        name: box.querySelector('#aName').value.trim(),
        sector: box.querySelector('#aSec').value,
        stage: box.querySelector('#aStage').value,
        phone1: box.querySelector('#aPhone').value.trim()
      };
      if (!body.name) { msg.textContent = 'الاسم مطلوب'; return; }
      if (!body.sector) { msg.textContent = 'القطاع مطلوب'; return; }
      if (!body.stage) { msg.textContent = 'اختار المرحلة'; return; }
      const btn = box.querySelector('#aSave');
      btn.disabled = true;
      try {
        const r = await fetch('/api/member/add', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const d = await r.json().catch(function () { return {}; });
        if (r.ok && (d.ok || d.id)) { wrap.remove(); refreshCurrent(); }
        else { msg.textContent = d.error || 'مقدرتش أحفظ'; btn.disabled = false; }
      } catch (e) { msg.textContent = 'مشكلة في الاتصال'; btn.disabled = false; }
    };
  }

  function openEdit(root, id, rows, lk) {
    const m = rows.filter(function (x) { return String(x.id) === String(id); })[0];
    const row = root.querySelector('[data-row="' + id + '"]');
    if (!m || !row) return;
    // سلم المراحل الثابت (نفس مصدر صفحة التسجيل) — مع الحفاظ على مرحلة الفرد الحالية لو مش في السلم
    let stages = ((lk.stageLadder || {})[m.sector] || []).slice();
    const curStage = String(m.stage || '').trim();
    if (curStage && stages.indexOf(curStage) < 0) stages = [curStage].concat(stages);
    const canName = canEdit('people') || canEdit('edit') || (APP.me && APP.me.kind === 'master');
    const money = can('paid');
    row.innerHTML =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
      '<input class="in" id="eName" value="' + esc(m.name) + '" style="max-width:180px"' + (canName ? '' : ' disabled') + '>' +
      '<span class="hint" id="eStageLbl">' + esc(lk.stageLabel || 'المرحلة الدراسية (المنتهية)') + '</span>' +
      '<select class="in" id="eStage" aria-label="' + esc(lk.stageLabel || 'المرحلة الدراسية (المنتهية)') + '" title="' + esc(lk.stageLabel || 'المرحلة الدراسية (المنتهية)') + '" style="max-width:150px">' +
      stages.map(function (s) { return '<option value="' + esc(s) + '"' + (String(m.stage || '').trim() === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
      '</select>' +
      (money ? '<span class="hint">المطلوب ' + (m.exempt ? 'مستثنى' : (m.req_defined === false ? 'غير محدد' : nm(m.req))) + ' · المدفوع ' + nm(m.paid) + ' · الباقي ' + nm(m.left) + '</span>' : '') +
      '<button class="btn" id="eSave">حفظ</button>' +
      '<button class="chip" id="eCancel">إلغاء</button>' +
      '</div>' +
      '<div class="hint" id="eMsg"></div>';
    row.querySelector('#eCancel').onclick = function () { refreshCurrent(); };
    row.querySelector('#eSave').onclick = async function () {
      const patch = {};
      const nmv = row.querySelector('#eName').value.trim();
      const stv = row.querySelector('#eStage').value;
      if (canName && nmv && nmv !== m.name) patch.name = nmv;
      if (stv && stv !== String(m.stage || '').trim()) patch.stage = stv;
      if (!Object.keys(patch).length) { row.querySelector('#eMsg').textContent = 'مفيش تغيير'; return; }
      const btn = row.querySelector('#eSave');
      btn.disabled = true;
      try {
        const r = await fetch('/api/member/edit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: [Number(id)], patch: patch }) });
        const d = await r.json();
        if (!r.ok || d.error) { row.querySelector('#eMsg').textContent = 'مش قادر أحفظ: ' + (d.error || r.status); btn.disabled = false; return; }
        if (window.toast) window.toast('اتحفظ — الفرد اتحدّث في كل الشاشات', 'ok');
      } catch (e) {
        row.querySelector('#eMsg').textContent = 'مش قادر أحفظ دلوقتي';
        btn.disabled = false;
      }
    };
  }

  /* ---------------- الطبقة 11: البحث المركّب ---------------- */
  S.search = function (root) {
    root.innerHTML = card('البحث', 'فرد · إيصال · معسكر · عهدة',
      '<input class="in" id="sq" placeholder="اكتب اسم أو رقم إيصال أو مبلغ…" style="margin-bottom:8px">' +
      '<div id="sres"><div class="empty">اكتب حرفين على الأقل</div></div>');
    const input = root.querySelector('#sq');
    const out = root.querySelector('#sres');
    let t = null;
    input.oninput = function () {
      const q = input.value.trim();
      clearTimeout(t);
      if (q.length < 2) { out.innerHTML = '<div class="empty">اكتب حرفين على الأقل</div>'; return; }
      t = setTimeout(async function () {
        out.innerHTML = '<div class="empty">بيدوّر…</div>';
        const d = await fetch('/api/search?q=' + encodeURIComponent(q), { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; });
        if (!d) { out.innerHTML = '<div class="empty">مش قادر أدوّر دلوقتي</div>'; return; }
        const money = can('paid');
        // الفلتر النشط بيسري على نتائج البحث كمان
        const fs = APP.filter.sector, ft = APP.filter.stage;
        if (fs) d.members = (d.members || []).filter(function (m) { return m.sector === fs; });
        if (fs) d.pays = (d.pays || []).filter(function (p2) { return !p2.sector || p2.sector === fs; });
        if (ft) d.members = (d.members || []).filter(function (m) { return String(m.stage || '').trim() === ft; });
        d.total = (d.members || []).length + (d.pays || []).length + (d.camps || []).length + (d.custody || []).length;
        let html = '<div class="hint">' + nm(d.total) + ' نتيجة' + (fs ? (' · ' + esc(fs)) : '') + '</div>';
        if (d.members && d.members.length) {
          html += '<div class="sec-h"><span class="sec-n">أفراد</span><span class="sec-c">' + d.members.length + '</span></div>' +
            d.members.map(function (m) {
              return '<a class="v3" href="#/card?id=' + m.id + '" style="display:block;text-decoration:none;color:inherit">' +
                '<div class="mhead"><b>' + esc(m.name) + '</b>' + (money ? '<span class="chip none">باقي ' + nm(m.left_amt) + '</span>' : '') + '</div>' +
                '<div class="mrow-s">' + esc(m.sector) + ' · ' + esc(m.stage || '') + ' · كشف ' + esc(m.roster_no || '') + '</div></a>';
            }).join('');
        }
        if (d.pays && d.pays.length) {
          html += '<div class="sec-h"><span class="sec-n">إيصالات</span><span class="sec-c">' + d.pays.length + '</span></div>' +
            d.pays.map(function (p) {
              const goCard = p.member_id ? ('<a class="v3" href="#/card?id=' + esc(String(p.member_id)) + '" style="display:block;text-decoration:none;color:inherit">') : '<div class="v3">';
              return goCard + '<div class="mhead"><b>' + esc(p.receipt || '') + '</b><span class="chip paid">' + nm(p.amount) + '</span></div>' +
                '<div class="mrow-s">' + esc(p.name || '') + ' · ' + esc(p.sector || '') + '</div>' + (p.member_id ? '</a>' : '</div>');
            }).join('');
        }
        if (d.camps && d.camps.length) {
          html += '<div class="sec-h"><span class="sec-n">معسكرات</span><span class="sec-c">' + d.camps.length + '</span></div>' +
            d.camps.map(function (c) { return '<a class="v3" href="#/events" style="display:block;text-decoration:none;color:inherit"><div class="mhead"><b>' + esc(c.name) + '</b><span class="chip">' + nm(c.price) + '</span></div><div class="mrow-s">افتح شاشة المعسكرات</div></a>'; }).join('');
        }
        if (d.custody && d.custody.length) {
          html += '<div class="sec-h"><span class="sec-n">عهد</span><span class="sec-c">' + d.custody.length + '</span></div>' +
            d.custody.map(function (c) { return '<a class="v3" href="#/store" style="display:block;text-decoration:none;color:inherit"><div class="mhead"><b>' + esc(c.item) + '</b><span class="chip">' + esc(c.direction) + ' ' + nm(c.qty) + '</span></div><div class="mrow-s">' + esc(c.name || '') + ' · افتح شاشة المخزن</div></a>'; }).join('');
        }
        out.innerHTML = html;
      }, 350);
    };
  };

  /* ---------------- الطبقة 13 + 18: الأسرة والإيصالات جوه كارت الفرد ---------------- */
  const prevCard = S.card;
  S.card = function (root) {
    const fbC = document.getElementById('filterBar');
    if (fbC && fbC.parentNode) fbC.parentNode.removeChild(fbC);
    if (typeof prevCard === 'function') prevCard(root);
    const p = hashParts();
    const id = p.q.id;
    if (!id) return;
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page || document.getElementById('famCard')) return;
      let d = null;
      try { d = await fetch('/api/card?id=' + encodeURIComponent(id), { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { d = null; }
      if (!d || d.error) return;
      const money = can('paid');
      const mo = d.money || null;
      const wrap = document.createElement('div');
      wrap.id = 'famCard'; /* حرس التكرار: الكارت بيرسم أكتر من مرة، فالبلوك مايتكررش */

      // الطبقة 18: إيصالات قابلة للطباعة
      let recHtml = '';
      if (money && d.pays && d.pays.length) {
        recHtml = card('الإيصالات', d.pays.length + ' إيصال', d.pays.map(function (p2, i) {
          return '<div class="v3" data-rc="' + esc(p2.receipt || ('#' + p2.id)) + '">' +
            '<div class="mhead"><b>' + esc(p2.receipt || ('#' + p2.id)) + '</b><span class="chip paid">' + nm(p2.amount) + ' جنيه</span></div>' +
            '<div class="mrow-s">' + esc(String(p2.ts || '').slice(0, 10)) + ' · ' + esc(p2.kind || '') + '</div></div>';
        }).join('') + '<div class="row" style="margin-top:8px"><button class="btn ghost" id="printRc">طباعة الإيصالات</button></div>');
      }
      // الطبقة 13: الأسرة
      let famHtml = '';
      try {
        const fam = await fetch('/api/family?member=' + encodeURIComponent(id), { cache: 'no-store' }).then(function (r) { return r.json(); });
        if (fam && fam.rows) {
          famHtml = card('الأسرة', fam.family_key ? ('نفس الأخ: ' + fam.family_key) : 'مفيش أخ مسجّل',
            (fam.note ? '<div class="hint">' + esc(fam.note) + '</div>' : '') +
            fam.rows.map(function (x) {
              return '<a class="v3" href="#/card?id=' + x.id + '" style="display:block;text-decoration:none;color:inherit">' +
                '<div class="mhead"><b>' + esc(x.name) + '</b>' + (money ? '<span class="chip none">باقي ' + nm(x.left_amt) + '</span>' : '') + '</div>' +
                '<div class="mrow-s">' + esc(x.sector) + ' · ' + esc(x.stage || '') + '</div></a>';
            }).join('') +
            (money ? '<div class="hint">إجمالي الأسرة: مطلوب ' + nm(fam.totals.req) + ' · مدفوع ' + nm(fam.totals.paid) + ' · باقي ' + nm(fam.totals.left) + '</div>' : ''));
        }
      } catch (e) {}
      if (mo && money) {
        wrap.innerHTML = card('تفصيل المدفوع', 'المدفوع من الدفعات · قيمة الشيت جنبه',
          '<div class="row between"><span>المدفوع (من الدفعات)</span><b>' + nm(mo.paid) + ' جنيه</b></div>' +
          '<div class="row between"><span>قيمة الشيت</span><b>' + nm(mo.sheet_paid) + ' جنيه</b></div>' +
          '<div class="row between"><span>المطلوب</span><b>' + (mo.exempt ? 'مستثنى' : (mo.req_defined === false ? 'غير محدد' : nm(mo.req) + ' جنيه')) + '</b></div>' +
          '<div class="row between"><span>الباقي</span><b>' + nm(mo.left) + ' جنيه</b></div>' +
          (mo.diff ? '<div class="hint">فرق بين الدفعات والشيت: ' + nm(mo.diff) + ' جنيه — الطريقة الحالية: ' + esc(mo.mode) + '</div>' : '')) +
          recHtml + famHtml;
      } else {
        wrap.innerHTML = famHtml;
      }
      /* الطبقة ١٩: بيانات الفرد الكاملة — تليفونات وميلاد ورقم قومي وأخ وملاحظات وأقساط */
      try {
        const m = d.member || {};
        const tel = function (v) {
          const t = String(v || '').trim();
          if (!t) return '';
          return '<a href="tel:' + esc(t.replace(/[^0-9+]/g, '')) + '" class="chip on" style="text-decoration:none">' + esc(t) + '</a>';
        };
        const rowD = function (k, v) { return v ? '<div class="row between" style="padding:6px 0"><span class="hint">' + k + '</span><b style="font-size:12.5px">' + v + '</b></div>' : ''; };
        const phones = [m.phone1, m.phone2, m.phone3].filter(function (x) { return String(x || '').trim(); });
        const inst = [['القسط الأول', m.p1], ['القسط التاني', m.p2], ['القسط التالت', m.p3]]
          .map(function (x) { return '<div class="row between" style="padding:4px 0"><span class="hint">' + x[0] + '</span><b>' + nm(x[1] || 0) + ' ج.م</b></div>'; }).join('');
        const det = document.createElement('div');
        det.innerHTML = card('بيانات الفرد', esc(m.status || ''), 
          (phones.length ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">' + phones.map(tel).join('') + '</div>' : '<div class="hint">مفيش تليفون مسجّل</div>') +
          rowD('تاريخ الميلاد', esc(m.birth || '')) +
          rowD('الرقم القومي', esc(m.nid || '')) +
          (m.sib_name ? rowD('الأخ/الأخت', esc(m.sib_name) + (m.sib_sector ? ' · ' + esc(m.sib_sector) : '')) : '') +
          rowD('الحالة الصحية', esc(m.health || '')) +
          rowD('ملاحظات', esc(m.notes || '')) +
          (money ? '<div style="margin-top:6px">' + inst + '</div>' : ''));
        /* مكرر: S.card بقى بيرسم «بيانات الفرد» بنفسه من المرحلة ٣ — مفيش حقن تاني فوق الكارت */
        void det;
      } catch (e) {}
      /* الكارت بيترسم أكتر من مرة في نفس اللحظة، فالفحص الأول مش كفاية — نشيل أي نسخة قبل الإضافة */
      const oldFam = document.getElementById('famCard');
      if (oldFam) oldFam.remove();
      page.appendChild(wrap);
      const pr = document.getElementById('printRc');
      if (pr) pr.onclick = function () { if (typeof can === 'function' && !can('export')) { if (window.toast) window.toast('الطباعة مقفولة لصلاحيتك — محتاج صلاحية «تصدير» من الأدمن.', 'bad'); return; } window.print(); };
    }, 500);
  };

  /* ---------------- الطبقة 14: مثلث المعسكر ---------------- */
  const prevMoney = S.money;
  S.money = function (root) {
    if (typeof prevMoney === 'function') prevMoney(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page || document.getElementById('campTri')) return;
      let d = null;
      try { d = await fetch('/api/campfin', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { d = null; }
      if (!d || !d.camps) return;
      const wrap = document.createElement('div');
      wrap.innerHTML = card('مثلث المعسكر', 'أرقام المجموعة كلها · تسجيل ↔ سعر ↔ دفعات',
        (d.camps.length ? d.camps.map(function (c) {
          return '<div class="v3"><div class="mhead"><b>' + esc(c.name) + '</b><span class="chip">' + nm(c.price) + ' للفرد</span></div>' +
            '<div class="mrow-s">مسجّل ' + nm(c.regs) + ' · متوقع ' + nm(c.expected) + ' · محصّل ' + nm(c.paid) + ' · باقي ' + nm(c.left) + '</div></div>';
        }).join('') : '<div class="empty">مفيش معسكرات</div>') +
        '<div class="hint">إجمالي: مسجّل ' + nm(d.totals.regs) + ' · متوقع ' + nm(d.totals.expected) + ' · محصّل ' + nm(d.totals.paid) + ' · باقي ' + nm(d.totals.left) +
        ' · دفعات عامة مش مربوطة بمعسكر: ' + nm(d.general_payments.total) + '</div>', 'campTri');
      /* إعادة فحص بعد الانتظار: لو رسمة تانية سبقت وأضافت الكارت، مفيش إضافة تانية */
      if (page.querySelector('#campTri')) return;
      page.appendChild(wrap);
    }, 400);
  };

  /* ---------------- الطبقة 15: معالج انتقال السنة ---------------- */
  const prevYear = S.year;
  S.year = function (root) {
    if (typeof prevYear === 'function') prevYear(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page || document.getElementById('yearWiz')) return;
      // خطوة ٧٦: المعالج ده بيخص انتقال السنة (تغيير المرحلة) — مبيظهرش تحت مسار تاني
      if (window.__yearOp && window.__yearOp !== 'stage') return;
      let d = null;
      try { d = await fetch('/api/years/plan', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { d = null; }
      if (!d || !d.plan) return;
      const admin = APP.me && (APP.me.kind === 'master' || (APP.me.perms || {}).edit === 'edit');
      const wrap = document.createElement('div');
      wrap.innerHTML = card('معالج انتقال السنة', 'معاينة الأول — مفيش تغيير من غير تأكيد',
        '<div class="hint">كل صف: المرحلة الحالية → المرحلة الجديدة بعد الانتقال، وعدد الأفراد اللي هيتأثروا.</div>' +
        d.plan.slice(0, 60).map(function (r) {
          return '<div class="v3"><div class="mhead"><b>' + esc(r.sector) + ' · ' + esc(r.stage) + '</b><span class="chip">' + nm(r.n) + '</span></div>' +
            '<div class="mrow-s">→ ' + esc(r.next || 'مفيش مرحلة بعدها') + '</div></div>';
        }).join('') +
        (admin ? '<div class="row" style="margin-top:8px"><input class="in" id="ywConfirm" placeholder="اكتب APPLY للتأكيد" style="max-width:180px"><button class="btn" id="ywGo">طبّق الانتقال</button></div><div class="hint" id="ywMsg"></div>'
          : '<div class="hint">التطبيق للأدمن بس.</div>'), 'yearWiz');
      page.appendChild(wrap);
      const go2 = document.getElementById('ywGo');
      if (go2) go2.onclick = async function () {
        const conf = (document.getElementById('ywConfirm').value || '').trim();
        const msg = document.getElementById('ywMsg');
        if (conf !== 'APPLY') { msg.textContent = 'لازم تكتب APPLY'; return; }
        go2.disabled = true;
        const r = await fetch('/api/years/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'apply', confirm: 'APPLY' }) });
        const dd = await r.json();
        msg.textContent = r.ok && !dd.error ? ('اتنقل ' + nm(dd.moved) + ' فرد') : ('مش قادر: ' + (dd.error || r.status));
        go2.disabled = false;
      };
    }, 400);
  };

  /* ---------------- الطبقة 19: المناصب ↔ الأفراد ---------------- */
  const prevOrg = S.org;
  S.org = function (root) {
    if (typeof prevOrg === 'function') prevOrg(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page || document.getElementById('posCard')) return;
      let d = null;
      try { d = await fetch('/api/positions', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { d = null; }
      if (!d || !d.positions) return;
      let mems = [];
      try {
        const dd = await fetch('/api/data', { cache: 'no-store' }).then(function (r) { return r.json(); });
        mems = (dd.rows || []).slice(0, 400).map(function (m) { return { k: String(m.k || ''), n: String(m.name || '') }; }).filter(function (m) { return m.k && m.n; });
      } catch (e) { mems = []; }
      const free = (d.stats && typeof d.stats.unassigned === 'number') ? d.stats.unassigned : d.positions.filter(function (p) { return !p.member_key; }).length;
      const wrap = document.createElement('div');
      wrap.innerHTML = card('المناصب ↔ الأفراد', nm(free) + ' منصب فاضي',
        '<div class="hint">اربط المنصب بفرد، أو فكّ الربط. كل تغيير بيتسجل في السجل.</div>' +
        d.positions.slice(0, 60).map(function (p) {
          const who = p.member_name || p.member || '';
          return '<div class="v3"><div class="mhead"><b>' + esc(p.label || p.title || ('منصب #' + p.id)) + '</b>' +
            '<span class="chip ' + (who ? 'paid' : 'none') + '">' + (who ? esc(who) : 'فاضي') + '</span></div>' +
            '<div class="mrow-s">' + esc(p.dept || '') + ' ' + esc(p.sector || '') + '</div>' +
            '<div class="row" style="gap:6px;margin-top:6px"><select class="in" data-pos-in="' + esc(String(p.id)) + '" style="max-width:190px"><option value="">— اختار فرد —</option>' +
            mems.map(function (m) { return '<option value="' + esc(m.k) + '">' + esc(m.n) + '</option>'; }).join('') + '</select>' +
            '<button class="chip" data-pos-set="' + esc(String(p.id)) + '">اربط</button>' +
            (p.member_key ? '<button class="chip" data-pos-clear="' + esc(String(p.id)) + '">فك</button>' : '') + '</div></div>';
        }).join(''), 'posCard');
      page.appendChild(wrap);
      const post = async function (body) {
        const r = await fetch('/api/positions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const dd = await r.json();
        if (window.toast) window.toast(r.ok && !dd.error ? 'اتحفظ' : ('مش قادر: ' + (dd.error || r.status)), r.ok ? 'ok' : 'bad');
        if (r.ok) setTimeout(refreshCurrent, 400);
      };
      wrap.querySelectorAll('[data-pos-set]').forEach(function (b) {
        b.onclick = function () {
          const pid = b.dataset.posSet;
          const sel = wrap.querySelector('[data-pos-in="' + pid + '"]');
          const key = sel ? String(sel.value || '') : '';
          if (!key) { if (window.toast) window.toast('اختار فرد', 'bad'); return; }
          post({ op: 'assign', id: Number(pid), key: key });
        };
      });
      wrap.querySelectorAll('[data-pos-clear]').forEach(function (b) {
        b.onclick = function () { post({ op: 'clear', id: Number(b.dataset.posClear) }); };
      });
    }, 400);
  };

  /* ---------------- الطبقة 20: الحضور → التنبيه → الإجراء ---------------- */
  const prevAtt = S.attendance;
  S.attendance = function (root) {
    if (typeof prevAtt === 'function') prevAtt(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page) return;
      page.querySelectorAll('#attChain, .attChainWrap').forEach(function (el) { el.remove(); });
      let d = null;
      try { d = await fetch('/api/att/chain', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { d = null; }
      if (!d) return;
      const wrap = document.createElement('div');
      wrap.id = 'attChain';
      wrap.className = 'attChainWrap';
      wrap.innerHTML = card('سلسلة الغياب', 'حد الغياب ' + nm(d.limit) + ' اجتماعات',
        '<div class="hint">' + nm(d.attendance_rows) + ' تسجيل حضور · ' + nm(d.meetings.length) + ' اجتماع · ' + nm(d.streaks) + ' فرد عليه غياب متصل</div>' +
        (d.flagged.length ? d.flagged.map(function (x) {
          return '<div class="v3"><div class="mhead"><b>' + esc(x.name || ('#' + x.member_id)) + '</b><span class="chip bad">' + nm(x.run) + ' غياب</span></div>' +
            '<div class="mrow-s">' + esc(x.sector || '') + ' · آخر اجتماع ' + esc(x.last || '') + (x.contacted ? (' · اتواصل ' + esc(String(x.contacted).slice(0, 10))) : ' · لسه متواصلش') + '</div>' +
            '<div class="row" style="margin-top:6px"><button class="chip" data-att-c="' + x.member_id + '">تم التواصل</button></div></div>';
        }).join('') : '<div class="empty">مفيش حد وصل حد الغياب</div>'), 'attChain');
      page.appendChild(wrap);
      // في رندرين بيلفّوا مع بعض: يفضل كارت واحد بس
      var dups = page.querySelectorAll('.attChainWrap');
      for (var di = 0; di < dups.length - 1; di++) { if (dups[di] !== wrap) dups[di].remove(); }
      wrap.querySelectorAll('[data-att-c]').forEach(function (b) {
        b.onclick = async function () {
          const r = await fetch('/api/att/chain', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ member_id: Number(b.dataset.attC), note: 'تم التواصل من شاشة الحضور' }) });
          const dd = await r.json();
          if (window.toast) window.toast(r.ok && !dd.error ? 'اتسجل إنك تواصلت' : ('مش قادر: ' + (dd.error || r.status)), r.ok ? 'ok' : 'bad');
          if (r.ok) setTimeout(refreshCurrent, 400);
        };
      });
    }, 400);
  };

  /* ---------------- تشغيل: الفلتر + من أنا ---------------- */
  function boot() {
    readFilter();
    loadMe().then(function () {
      readFilter();
      paintFilterBar();
      paintQueueBadge();
      setTimeout(function () { try { setHash({ sec: APP.filter.sector, stage: APP.filter.stage }); } catch (e) {} }, 400);
    });
    window.addEventListener('hashchange', function () {
      const before = JSON.stringify(APP.filter);
      readFilter();
      setTimeout(paintFilterBar, 60);
      if (JSON.stringify(APP.filter) !== before) setTimeout(refreshCurrent, 140);
    });
    const page = document.getElementById('page');
    if (page && window.MutationObserver) {
      let t = null;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(function () { if (!document.getElementById('filterBar')) paintFilterBar(); }, 120);
      }).observe(page, { childList: true });
    }
  }
  /* ---------------- مسؤولو الموافقات: أي حساب، ونطاق حر (قطاعات ومراحل) ---------------- */
  const prevSet2 = S.settings;
  S.settings = function (root) {
    if (typeof prevSet2 === 'function') prevSet2(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page || document.getElementById('apprCard')) return;
      let d = null, stg = {};
      try { d = await fetch('/api/approvers', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); } catch (e) { d = null; }
      if (!d || !d.approvers) return;
      try { stg = await fetch('/api/settings', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (x) { return (x && x.settings) || {}; }); } catch (e) { stg = {}; }
      let secs = [];
      try { const p2 = await fetch('/api/sectors-public').then(function (r) { return r.json(); }); secs = (p2.sectors || []); } catch (e) { secs = []; }
      const accs = d.accounts || [];
      const canEdit = d.can_edit !== false;
      const wrap = document.createElement('div');
      wrap.id = 'apprCard';
      wrap.innerHTML = card('مسؤول الموافقات', 'أي حساب تقدر تخليه يراجع، ونطاقه انت اللي بتحدده',
        '<div class="hint">اختار الحساب، وحدد القطاعات (أو كل القطاعات)، وتقدر تحدد مراحل معينة جوه القطاع. اللي مالوش مسؤول بيروح للإدارة، والتعديل بيتم في أي وقت.</div>' +
        d.approvers.map(function (a) {
          return '<div class="v3"><div class="mhead"><b>' + esc(a.name) + '</b><span class="chip">' + esc(a.scope || '') + '</span></div>' +
            '<div class="mrow-s">' + esc(a.user || '') + '</div>' +
            (canEdit ? '<button class="btn ghost" data-apdel="' + esc(a.id) + '" style="margin-top:6px">شيل</button>' : '') + '</div>';
        }).join('') +
        (canEdit ? '<div class="v3"><div class="row" style="gap:6px;flex-wrap:wrap">' +
          '<select class="in" id="apAcc">' + accs.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name || a.user) + ' — ' + esc(a.user) + '</option>'; }).join('') + '</select>' +
          '</div>' +
          '<div class="chips" style="margin-top:8px;flex-wrap:wrap" id="apSecs">' + secs.map(function (x) { return '<button class="chip" data-sec="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
          '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">' +
          '<label style="font-size:13px"><input type="checkbox" id="apAll" style="width:auto"> كل القطاعات والمراحل</label></div>' +
          '<input class="in" id="apStages" placeholder="مراحل معينة (اختياري) — مثال: خامسة ابتدائي، سادسة ابتدائي" style="margin-top:8px">' +
          '<button class="btn" id="apAdd" style="margin-top:8px">احفظ النطاق</button></div>' : '') +
        '<div class="hint" style="margin-top:6px">تأكيد التليفون: الرقم اللي الكود بيتبعت عليه <code dir="ltr">' + esc(stg.wa_number || '201282468396') + '</code> — تقدر تغيّره من كارت واتساب تحت.</div>');
      page.appendChild(wrap);
      if (!canEdit) return;
      const picked = {};
      wrap.querySelectorAll('[data-sec]').forEach(function (b) {
        b.onclick = function () {
          const v = b.dataset.sec;
          if (picked[v]) { delete picked[v]; b.classList.remove('on'); } else { picked[v] = 1; b.classList.add('on'); }
        };
      });
      const postA = function (body) {
        return fetch('/api/approvers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { return r.json(); });
      };
      const addBtn = document.getElementById('apAdd');
      if (addBtn) addBtn.onclick = async function () {
        const accEl = document.getElementById('apAcc');
        const stEl = document.getElementById('apStages');
        const allEl = document.getElementById('apAll');
        const stages = String(stEl ? stEl.value : '').split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean);
        const j = await postA({ op: 'add', account_id: accEl ? accEl.value : '', sectors: Object.keys(picked), stages: stages, all: !!(allEl && allEl.checked) });
        if (window.toast) window.toast(j && j.ok ? 'اتحفظ' : ('مش قادر: ' + ((j && j.error) || '')), j && j.ok ? 'ok' : 'bad');
        if (j && j.ok) { wrap.remove(); S.settings(root); }
      };
      wrap.querySelectorAll('[data-apdel]').forEach(function (b) {
        b.onclick = async function () {
          const j = await postA({ op: 'del', id: b.dataset.apdel });
          if (j && j.ok) { wrap.remove(); S.settings(root); }
        };
      });
    }, 400);
  };
  /* ---------------- كارت طلبات الموافقة: بيظهر لأي مسؤول عنده طلبات في نطاقه ---------------- */
  (function () {
    let timer = null, busy = false, lastAt = 0;
    const paint = async function (force) {
      const page = document.getElementById('page');
      if (!page || busy) return;
      if (!force && Date.now() - lastAt < 2500) return;
      busy = true; lastAt = Date.now();
      let d = null;
      try { const r = await fetch('/api/approvals', { cache: 'no-store' }); d = r.ok ? await r.json() : null; } catch (e) { d = null; }
      busy = false;
      const host = document.getElementById('approveHost');
      if (!d) { if (host) host.remove(); return; }
      const pend = d.pending || [], resets = d.resets || [];
      const sig = JSON.stringify([pend.map(function (a) { return a.id; }), resets.map(function (r) { return r.id; })]);
      if (!pend.length && !resets.length) { if (host) host.remove(); return; }
      if (host && host.dataset.sig === sig) return;
      const el = host || document.createElement('div');
      el.id = 'approveHost';
      el.dataset.sig = sig;
      const rows = pend.map(function (a) {
        return '<div class="v3"><div class="mhead"><b>' + esc(a.name) + '</b><span class="chip none">' + esc(a.sector || '') + ' · ' + esc(a.stage || '') + '</span></div>' +
          '<div class="mrow-s">اسم المستخدم: ' + esc(a.user) + (a.note ? ' · ' + esc(a.note) : '') + '</div>' +
          '<div class="mrow-s">التليفون: ' + esc(a.phone || '—') + ' · ' + (a.phone_verified ? '✓ موثّق على واتساب' : 'لسه مش موثّق') + '</div>' +
          '<div class="row" style="gap:6px;margin-top:6px"><button class="btn" data-ok="' + esc(a.id) + '" style="flex:1">موافقة</button>' +
          '<button class="btn ghost" data-no="' + esc(a.id) + '" style="flex:1">رفض</button></div>' +
          (a.phone_verified ? '' : '<button class="btn ghost" data-vf="' + esc(a.id) + '" style="margin-top:6px">وثّق التليفون يدوي</button>') + '</div>';
      }).join('');
      const canReset = !!(d.me && d.me.can_reset);
      const rr = resets.map(function (x) {
        const acts = canReset
          ? '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
            '<button class="btn sm" data-rc="' + esc(x.id) + '">كلمة سر مؤقتة</button>' +
            (x.code ? '<button class="btn ghost sm" data-rx="' + esc(x.id) + '">إلغاء كلمة السر المؤقتة</button>' : '') +
            '</div>' +
            (x.code ? '<div class="mrow-s">فيه كلمة سر مؤقتة شغالة للحساب ده من ' + esc(String(x.code_at || '').slice(0, 10)) + '</div>' : '')
          : '';
        const vchip = x.confirmed ? '<span class="chip paid">متأكد من البيانات</span>' : '<span class="chip request">محتاج تراجع الشخص</span>';
        return '<div class="v3"><div class="mhead"><b>' + esc(x.name || x.user) + '</b><span class="chip due">نسيت كلمة السر</span>' + vchip + '</div>' +
          '<div class="mrow-s">' + esc(x.sector || '') + ' · ' + esc(String(x.ts || '').slice(0, 10)) + '</div>' +
          (x.confirmed ? '' : '<div class="mrow-s">البيانات اللي كتبها مش مطابقة لملفه — اتأكد من الشخص بنفسك قبل ما تصدر.</div>') +
          acts +
          '<button class="btn ghost" data-pd="' + esc(x.id) + '" style="margin-top:6px">تم</button></div>';
      }).join('');
      el.innerHTML = card('طلبات في انتظار موافقتك', '', rows + rr);
      if (!host) page.insertBefore(el, page.firstChild);
      const post = function (body) {
        return fetch('/api/approvals', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { return r.json(); }).then(function (j) { if (window.toast) window.toast(j && j.ok ? 'اتعمل' : 'مش قادر', j && j.ok ? 'ok' : 'bad'); paint(true); });
      };
      const postTo = function (url, body) {
        return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { return r.json().catch(function () { return {}; }); })
          .then(function (j) { if (window.toast) window.toast(j && j.ok ? 'اتعمل' : ((j && j.error) || 'مش قادر'), j && j.ok ? 'ok' : 'bad'); return j; });
      };
      /* C91: خطوتين قبل أي موافقة أو رفض — أول ضغطة تأكيد باسم الحساب ونوع العملية، والتانية بتنفّذ.
         والتنفيذ من شاشة الصلاحيات بس (اللي فيها كارت الحسابات)، ومش من كارت مخفي. */
      const onPerms = function () { try { return hashParts().tab === 'perms'; } catch (e) { return false; } };
      const accOf = function (id) { for (let i = 0; i < pend.length; i++) { if (String(pend[i].id) === String(id)) return pend[i]; } return {}; };
      const ask = function (btn, kind) {
        const acc = accOf(kind === 'approve' ? btn.dataset.ok : btn.dataset.no);
        const rowBox = btn.closest('.row') || btn.parentNode;
        if (!rowBox || !rowBox.parentNode) return;
        const nm = (acc.name || '') + (acc.user ? ' · اسم المستخدم: ' + acc.user : '') + (acc.sector ? ' · ' + acc.sector : '');
        const lab = kind === 'approve' ? 'الموافقة على الحساب' : 'رفض الحساب';
        const need = String(acc.user || '');
        rowBox.innerHTML = '<div class="notice" style="margin:0 0 6px">تأكيد ' + esc(lab) + ': <b>' + esc(nm) + '</b>' +
          '<div class="hint">اكتب اسم المستخدم <b dir="ltr">' + esc(need || '—') + '</b> في الخانة، وزرار التنفيذ ما يفتحش غير لما يطابق بالحرف.</div></div>' +
          '<input class="in" data-conf="1" dir="ltr" inputmode="text" autocomplete="off" placeholder="اسم المستخدم" style="margin:6px 0">' +
          '<div class="row" style="gap:6px"><button class="btn" data-do="1" style="flex:1" disabled>' + (kind === 'approve' ? 'أيوه، وافق' : 'أيوه، ارفض') + '</button>' +
          '<button class="btn ghost" data-cancel="1" style="flex:1">إلغاء</button></div>';
        const inpC = rowBox.querySelector('[data-conf]'), btnDo = rowBox.querySelector('[data-do]');
        const sync = function () { const okv = !!need && String(inpC.value || '').trim() === need; btnDo.disabled = !okv; btnDo.style.opacity = okv ? '1' : '.45'; };
        inpC.oninput = sync; inpC.onchange = sync; sync();
        btnDo.onclick = function () {
          if (btnDo.disabled) return;
          if (!onPerms()) { if (window.toast) window.toast('الموافقة والرفض من شاشة الصلاحيات بس', 'bad'); paint(true); return; }
          if (!acc || acc.id == null) { if (window.toast) window.toast('الطلب اتغيّر — حدّث الشاشة', 'bad'); paint(true); return; }
          post({ op: kind, id: acc.id });
        };
        rowBox.querySelector('[data-cancel]').onclick = function () { paint(true); };
      };
      el.querySelectorAll('[data-ok]').forEach(function (b) { b.onclick = function () { ask(b, 'approve'); }; });
      el.querySelectorAll('[data-no]').forEach(function (b) { b.onclick = function () { ask(b, 'reject'); }; });
      el.querySelectorAll('[data-pd]').forEach(function (b) { b.onclick = function () { post({ op: 'passdone', id: b.dataset.pd }); }; });
      /* خطوة تأكيد واحدة قبل ما تتولد كلمة السر المؤقتة: أول ضغطة بتفتح التأكيد، والتوليد بيحصل من «أيوه، أصدر» بس. */
      el.querySelectorAll('[data-rc]').forEach(function (b) {
        b.onclick = function () {
          const id = b.dataset.rc;
          const who = resets.filter(function (r) { return String(r.id) === String(id); })[0] || {};
          const rowBox = b.closest('.row') || b.parentNode;
          if (!rowBox || !rowBox.parentNode) return;
          rowBox.innerHTML = '<div class="notice" style="margin:0 0 6px">تأكيد إصدار كلمة سر مؤقتة: <b>' + esc(who.name || who.user || '') + '</b>' +
            (who.user ? '<div class="hint">اسم المستخدم: <b dir="ltr">' + esc(who.user) + '</b> — اتأكد بنفسك إن اللي طالب الاستعادة ده هو الشخص صاحب الحساب قبل ما تصدر.</div>' : '') + '</div>' +
            '<div class="row" style="gap:6px"><button class="btn" data-ryes="' + esc(id) + '" style="flex:1">أيوه، أصدر</button>' +
            '<button class="btn ghost" data-rcancel="1" style="flex:1">إلغاء</button></div>';
          rowBox.querySelector('[data-rcancel]').onclick = function () { paint(true); };
          rowBox.querySelector('[data-ryes]').onclick = function () {
            postTo('/api/reset/code', { rid: id }).then(function (j) {
              if (j && j.ok && j.code) {
                window.prompt('كلمة سر مؤقتة لـ ' + (j.user || '') + ' — ابعتها للشخص على واتساب. يدخل بيها عادي من شاشة الدخول (بالاسم أو بالرقم القومي) والبرنامج هيوديه على طول لصفحة كلمة سر جديدة', j.code);
              }
              paint(true);
            });
          };
        };
      });
      el.querySelectorAll('[data-rx]').forEach(function (b) {
        b.onclick = function () {
          postTo('/api/reset/cancel', { rid: b.dataset.rx }).then(function () { paint(true); });
        };
      });
      el.querySelectorAll('[data-vf]').forEach(function (b) { b.onclick = function () { post({ op: 'verified', id: b.dataset.vf }); }; });
    };
    const schedule = function () { clearTimeout(timer); timer = setTimeout(function () { paint(false); }, 600); };
    const start = function () { paint(true); if (window.MutationObserver) new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  })();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* ===== C21: مالية الفعاليات — شاشة #/events_fin ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nm = (v) => Number(v || 0).toLocaleString('en-US');
  const card = function (title, sub, body, id) {
    return '<div class="card"' + (id ? ' id="' + id + '"' : '') + '><div class="sec-h"><span class="sec-n">' + esc(title) + '</span>' +
      (sub ? '<span class="sec-c">' + esc(sub) + '</span>' : '') + '</div>' + (body || '') + '</div>';
  };
  const FINF = { kind: 'all' };
  S.events_fin = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    Promise.all([
      fetch('/api/campfin', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch('/api/events', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch('/api/members', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (res) {
      const fin = res[0] || {};
      const evs = ((res[1] || {}).events) || [];
      const mems = ((res[2] || {}).members) || ((res[2] || {}).rows) || [];
      const nameOf = {};
      mems.forEach(function (m) { if (!m) return; const kk = m.k || (String(m.sector || '') + '|' + String(m.roster_no != null ? m.roster_no : '')); nameOf[kk] = m.name || kk; });
      if (!fin.camps) { root.innerHTML = card('مالية الفعاليات', 'نفس مصدر شاشة الفعاليات', '<div class="empty">مش قادر أقرأ الأرقام دلوقتي</div>', 'eventsFinCard'); return; }
      const byName = {};
      evs.forEach(function (e) { byName[e.name] = e; });
      const spend = {};
      evs.forEach(function (e) { spend[e.name] = (e.expenses || []).reduce(function (a, x) { return a + Number(x.amount || 0); }, 0); });
      const list = fin.camps.filter(function (c) {
        const e = byName[c.name] || {};
        if (FINF.kind === 'closed') return !!e.closed;
        if (FINF.kind === 'open') return !e.closed;
        return true;
      });
      const chips = [['all', 'كل الفعاليات'], ['open', 'مفتوحة'], ['closed', 'مقفولة']].map(function (k) {
        return '<button class="chip' + (FINF.kind === k[0] ? ' on' : '') + '" data-finkind="' + k[0] + '">' + k[1] + '</button>';
      }).join(' ');
      const rows = list.map(function (c) {
        const e = byName[c.name] || {};
        const sp = spend[c.name] || 0;
        const regs = e.regs || [];
        const opts = regs.map(function (k) { return '<option value="' + esc(k) + '">' + esc(nameOf[k] || k) + '</option>'; }).join('');
        return '<div class="v3"><div class="mhead"><b>' + esc(c.name) + '</b><span class="chip">' + nm(c.price) + ' للفرد</span></div>' +
          '<div class="mrow-s">مسجّل ' + nm(c.regs) + ' · متوقع ' + nm(c.expected) + ' · محصّل ' + nm(c.paid) + ' · باقي ' + nm(c.left) + '</div>' +
          '<div class="mrow-s">مصروف ' + nm(sp) + ' · صافي ' + nm(Number(c.paid || 0) - sp) + '</div>' +
          (regs.length ? '<div class="row" style="gap:8px;margin-top:8px"><select class="in finpay" id="finSel_' + esc(e.id || c.name) + '" style="flex:1">' + opts + '</select>' +
            '<button class="btn sm finpay" id="finPay_' + esc(e.id || c.name) + '">تسجيل دفع</button></div>' : '<div class="hint" style="margin-top:6px">مفيش مسجلين — سجّل حد الأول من تاب الأفراد.</div>') +
          '</div>';
      }).join('');
      const t = fin.totals || {};
      root.innerHTML = card('مالية الفعاليات', 'كل فعالية وأرقامها — نفس مصدر شاشة الفعاليات',
        '<div class="chips" style="margin-bottom:8px">' + chips + '</div>' +
        (rows || '<div class="empty">مفيش فعاليات في الفلتر ده</div>') +
        '<div class="hint" style="margin-top:8px">الإجمالي: مسجّل ' + nm(t.regs) + ' · متوقع ' + nm(t.expected) + ' · محصّل ' + nm(t.paid) + ' · باقي ' + nm(t.left) + '</div>' +
        '<div class="hint">دفعات عامة مش مربوطة بفعالية: ' + nm((fin.general_payments || {}).total) + '</div>', 'eventsFinCard');
      root.querySelectorAll('[data-finkind]').forEach(function (b) {
        b.onclick = function () { FINF.kind = b.dataset.finkind; S.events_fin(root); };
      });
      root.querySelectorAll('[id^="finPay_"]').forEach(function (b) {
        b.onclick = function () {
          const id = b.id.replace('finPay_', '');
          const sel = root.querySelector('#finSel_' + id);
          const key = sel ? sel.value : '';
          if (!key) { return; }
          if (typeof window.paySheet === 'function') window.paySheet(key);
        };
      });
    });
  };
})();

/* ===== مالية الفعاليات بقت جوه قسم الفعاليات، مش تاب في الشريط العلوي =====
   الشاشة نفسها (#/events_fin) لسه موجودة، بس مدخلها من جوه الفعاليات. */


/* ===== الخطوة ٢: الرئيسية — أرقام المجموعة، التنبيهات، آخر التعديلات =====
   البيانات بتتحفظ في كاش داخل الصفحة، فأي إعادة رسم بترسم فوراً من الكاش وبتحدّث بعده.
   أي بلوك السيرفر رفضه (403) بيتشال بالكامل — مش بيتعرض وبعدين يترفض. */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const F = function (v) { return Number(v || 0).toLocaleString('en-US'); };
  const E = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  }); };
  const day = function (ts) {
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return '';
      const p2 = function (n) { return String(n).padStart(2, '0'); };
      return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' · ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
    } catch (e) { return ''; }
  };
  /* إعادة محاولة: السيرفر المجاني بينام، وأول دفعة طلبات بترجع 502 وهي صاحية.
     من غير إعادة محاولة الصفحة بتفضل على «بيحمّل الأرقام…» للأبد. */
  const RETRY_WAIT = [3000];
  /* طلب واحد لكل عنوان: الشاشة بتترسم أكتر من مرة، وكانت بتفتح طلبات مكررة على نفس المسار
     فالسيرفر الضعيف بيتخنق والطلبات تفضل معلّقة. */
  const INFLIGHT = {};
  const keyOf = function (u) { return String(u).replace(/([?&])_t=\d+/g, '$1').replace(/[?&]$/, ''); };
  const get = function (u, left) {
    const k = keyOf(u);
    if (INFLIGHT[k]) return INFLIGHT[k];
    const p = get0(u, left);
    INFLIGHT[k] = p;
    p.then(function () { delete INFLIGHT[k]; }, function () { delete INFLIGHT[k]; });
    return p;
  };
  const get0 = function (u, left) {
    const n = left == null ? RETRY_WAIT.length : left;
    const again = function () {
      if (n <= 0) return { failed: true };
      const wait = RETRY_WAIT[RETRY_WAIT.length - n] || 10000;
      return new Promise(function (res) { setTimeout(res, wait); }).then(function () { return get0(u, n - 1); });
    };
    /* مهلة لكل طلب: طلب معلّق من غير رد كان بيخلي الرئيسية على «بيحمّل الأرقام…» للأبد */
    const ctl = (typeof AbortController === 'function') ? new AbortController() : null;
    const killer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 30000) : null;
    return fetch(u, { cache: 'no-store', credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (killer) clearTimeout(killer);
        if (r.status === 401 || r.status === 403) return { denied: true };
        if (!r.ok) return again();
        return r.json().then(function (j) { return { data: j }; }).catch(function () { return again(); });
      }).catch(function () { if (killer) clearTimeout(killer); return again(); });
  };
  const ICO = {
    user: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.3"/><path d="M5.6 20c0-3.5 2.9-5.4 6.4-5.4s6.4 1.9 6.4 5.4"/></svg>',
    money: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/></svg>'
  };
  const stat = function (label, value, cls, ic) {
    return '<div class="card stat-card"><div class="stat-tile ' + (cls || '') + '">' + (ICO[ic || 'money'] || '') + '</div>' +
      '<div class="stat-body"><div class="stat-n">' + value + '</div><div class="stat-l">' + label + '</div></div></div>';
  };
  const CACHE = {};   /* counts / summary / alarms / audit */

  function statsHtml() {
    const c = CACHE.counts;
    if (!c) return '<div class="card"><div class="hint">بيحمّل الأرقام…</div></div>';
    const moneyOk = (function () { try { return !window.canNav || canNav('money'); } catch (e) { return false; } })();
    const t = moneyOk && CACHE.summary && CACHE.summary.totals;
    const head = '<div class="row between" style="margin:0 2px 8px"><b style="font-size:13.5px">المجموعة في رقم</b>' +
      '<span class="hint">' + F(c.members) + ' فرد</span></div>';
    if (t) {
      const sm = CACHE.summary || {};
      const und = Number(t.undefined || 0);
      const emptyMsg = sm.empty_state || '';
      const noFees = Number(sm.fees_defined || 0) === 0 || !!emptyMsg;
      const reqVal = noFees ? 'غير محدد' : F(t.req);
      const note = emptyMsg
        ? '<div class="hint" style="margin:6px 2px 0">' + String(emptyMsg).replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }) + '</div>'
        : (und > 0 ? '<div class="hint" style="margin:6px 2px 0">غير محدد: ' + F(und) + ' فرد من ' + F(t.n) + ' · المطلوب فوق محسوب من الرسوم المعرّفة بس</div>' : '');
      return head + '<div class="grid2">' +
        stat('مدفوع (ج.م)', F(t.paid), 't-green') + stat('الباقي (ج.م)', F(t.left_amt), 't-amber') +
        stat('المطلوب (ج.م)', reqVal, 't-blue') + stat('فرد دفع', F(c.paid_n), 't-violet', 'user') + '</div>' + note;
    }
    const linkCard = '<div class="card" style="margin-top:12px"><button class="alarm-row" data-alarm="members" style="border-bottom:0">' +
      '<span class="alarm-t"><b>أفراد قسمك</b><span class="hint">افتح القائمة وأضف أو عدّل</span></span>' +
      '<span class="alarm-a">‹</span></button></div>';
    if (CACHE.summaryDenied) {
      return head + stat('فرد على البرنامج', F(c.members), 't-blue', 'user') + linkCard;
    }
    return head + '<div class="grid2">' + stat('فرد على البرنامج', F(c.members), 't-blue', 'user') +
      stat('فرد دفع', F(c.paid_n), 't-green', 'user') + '</div>' + linkCard;
  }

  function alertsHtml() {
    if (CACHE.alarmsDenied) return '';
    const a = CACHE.alarms;
    if (!a) return '<div class="row between" style="margin:14px 2px 8px"><b style="font-size:13.5px">التنبيهات</b></div>' +
      '<div class="card"><div class="hint">بيتحسب…</div></div>';
    const list = (a.alarms || []).filter(function (x) { return Number(x.count || 0) > 0; });
    let html = '<div class="row between" style="margin:14px 2px 8px"><b style="font-size:13.5px">التنبيهات</b>' +
      '<span class="hint">' + (list.length ? list.length + ' محتاج تصرف' : 'مفيش') + '</span></div><div class="card">';
    html += list.length ? list.map(function (x) {
      return '<button class="alarm-row" data-alarm="' + E(x.go || '') + '">' +
        '<span class="alarm-n">' + F(x.count) + '</span>' +
        '<span class="alarm-t"><b>' + E(x.title) + '</b><span class="hint">' + E(x.hint || '') + '</span></span>' +
        '<span class="alarm-a">‹</span></button>';
    }).join('') : '<div class="hint">مفيش حاجة محتاجة تصرف دلوقتي.</div>';
    return html + '</div>';
  }

  function recentHtml() {
    if (CACHE.auditDenied) return '';
    const au = CACHE.audit;
    if (!au) return '<div class="row between" style="margin:14px 2px 8px"><b style="font-size:13.5px">آخر التعديلات</b></div>' +
      '<div class="card"><div class="hint">بيحمّل…</div></div>';
    const rows = (au.rows || []).slice(0, 6);
    let html = '<div class="row between" style="margin:14px 2px 8px"><b style="font-size:13.5px">آخر التعديلات</b>' +
      '<span class="hint">' + (rows.length ? day(rows[0].ts) : '') + '</span></div><div class="card tight">';
    html += rows.length ? rows.map(function (r) {
      return '<div class="log-row"><span class="log-w">' + E(r.what || '') + '</span>' +
        '<span class="log-t">' + E(r.target || r.field || '') + '</span>' +
        '<span class="hint">' + E(r.who || '') + ' · ' + day(r.ts) + '</span></div>';
    }).join('') : '<div class="hint">مفيش تعديلات لسه.</div>';
    return html + '</div>';
  }

  function paint(root) {
    if (!root) return;
    const fb = root.querySelector('#filterBar') || document.getElementById('filterBar');
    if (fb && fb.parentNode) fb.parentNode.removeChild(fb);
    root.innerHTML = '<div id="hStats">' + statsHtml() + '</div><div id="hAlerts">' + alertsHtml() +
      '</div><div id="hRecent">' + recentHtml() + '</div>';
    root.querySelectorAll('[data-alarm]').forEach(function (b) {
      b.onclick = function () { const g = b.dataset.alarm; if (g && typeof window.go === 'function') window.go(g); };
    });
  }

  S.home = function (root) {
    paint(root);
    /* شيل شريط الفلتر القديم لو رجع يرسم نفسه فوق الرئيسية */
    let n = 0;
    const t = setInterval(function () {
      const fb = document.getElementById('filterBar');
      if (fb && fb.parentNode) fb.parentNode.removeChild(fb);
      if (++n > 8) clearInterval(t);
    }, 250);

    /* نداء واحد بدل أربعة: /api/home بيرجع نفس الأربعة من نفس كود السيرفر */
    const jobs = [
      get('/api/home').then(function (r) {
        const d = r.data;
        if (!d) { CACHE.summaryDenied = CACHE.alarmsDenied = CACHE.auditDenied = true; return; }
        const c = d.counts || {};
        if (c && !c.error) CACHE.counts = c;
        const sm = d.summary || {};
        if (sm && sm.totals) CACHE.summary = sm;
        if (sm && sm.error) CACHE.summaryDenied = true;
        const al = d.alarms || {};
        if (al && al.alarms) CACHE.alarms = al;
        if (al && al.error) CACHE.alarmsDenied = true;
        const au = d.audit || {};
        if (au && au.rows) CACHE.audit = au;
        if (au && au.error) CACHE.auditDenied = true;
      })
    ];
    Promise.all(jobs).then(function () {
      const host = document.getElementById('page');
      if (host && host.querySelector('#hStats')) paint(host);
    });
  };
})();

/* ===== المرحلة ٥ / G3: المطلوب بمصدرين (اشتراك · معسكر) في شاشة الفلوس — كارت مضاف فوق، مفيش رقم بيتغير ===== */
(function () {
  const S = (window.SCREENS = window.SCREENS || {});
  const prevSplit = S.money;
  if (typeof prevSplit !== 'function') return;
  const nmS = (v) => Number(v || 0).toLocaleString('en-US');
  S.money = function (root) {
    /* الشاشة كانت بتترسم ٤ مرات ورا بعض فيتراكم كل كارت ٤ مرات — الرسمة الواحدة كفاية */
    const tNow = Date.now();
    if (window.__moneyPaintAt && tNow - window.__moneyPaintAt < 1500) return;
    window.__moneyPaintAt = tNow;
    prevSplit(root);
    setTimeout(async function () {
      const page = document.getElementById('page');
      if (!page) return;
      /* كارت واحد بس: لو موجود مفيش إضافة، ولو الشاشة اترسمت أكتر من مرة مفيش تكرار */
      if (window.__splitLock || page.querySelector('#moneySplit')) return;
      window.__splitLock = true;
      let d = null;
      try { d = await fetch('/api/money', { cache: 'no-store' }).then((r) => r.json()); } catch (e) { d = null; }
      if (!d || !d.split) { window.__splitLock = false; return; }
      const box = document.createElement('div');
      box.id = 'moneySplit';
      box.innerHTML = '<div class="card"><div class="cardhead"><b>المطلوب بمصدرين</b><span class="hint">اشتراك · معسكر</span></div>' +
        '<div class="kv"><span>اشتراك البرنامج (فئة السعر)</span><b>' + nmS(d.split.subscription_req) + ' ج.م</b></div>' +
        '<div class="kv"><span>المعسكر (دفتره لوحده)</span><b>' + nmS(d.split.camp_req) + ' ج.م</b></div>' +
        '<div class="kv"><span>الإجمالي</span><b>' + nmS(d.split.total) + ' ج.م</b></div>' +
        '<div class="hint">كل رقم من مصدره — فلوس المعسكر مش اشتراك.</div></div>';
      const dup = page.querySelectorAll('#moneySplit');
      for (let i = 1; i < dup.length; i++) dup[i].remove();
      if (!page.querySelector('#moneySplit')) page.insertBefore(box, page.firstChild);
      window.__splitLock = false;
    }, 500);
  };
  /* ٦.٣.٣: شاشة الفلوس — شريط أرقام (مطلوب · محصّل · باقي) + دفتر المعسكر لوحده + آخر الدفعات + تسجيل دفعة */
  const prevMoney2 = S.money;
  S.money = function (root) {
    if (typeof prevMoney2 === "function") prevMoney2(root);
    setTimeout(async function () {
      const page = document.getElementById("page");
      if (!page || page.querySelector("#moneyBar")) return;
      let m = null, p = null;
      try { m = await fetch("/api/money", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)); } catch (e) { m = null; }
      try { p = await fetch("/api/pays?limit=6", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)); } catch (e) { p = null; }
      if (!m || !m.totals) return;
      const t = m.totals, sp = m.split || {};
      const bar = document.createElement("div");
      bar.id = "moneyBar";
      const paysHtml = (p && (p.pays || []).length)
        ? p.pays.map(function (x) {
            const who = x.name || x.key || x.receipt || "دفعة";
            const dt = String(x.ts || "").slice(0, 10);
            const rcp = x.receipt ? " · " + x.receipt : "";
            const href = x.memberId ? ' href="#card?id=' + x.memberId + '"' : "";
            return '<a' + href + ' class="row between" style="padding:6px 0;border-bottom:1px solid #f1f2f6;text-decoration:none;color:inherit"><span>' + esc(who) + (x.voided ? " (ملغية)" : "") + (dt ? ' <span class="hint">' + esc(dt + rcp) + "</span>" : "") + '</span><b>' + nmS(x.amount) + ' ج</b></a>';
          }).join("")
        : '<div class="empty">مفيش دفعات مسجلة</div>';
      bar.innerHTML =
        '<div class="card"><div class="stats" style="margin:0">' +
          '<div class="stat brand"><div class="v">' + nmS(t.req) + '</div><div class="l">مطلوب</div></div>' +
          '<div class="stat ok"><div class="v">' + nmS(t.paid) + '</div><div class="l">محصّل</div></div>' +
          '<div class="stat bad"><div class="v">' + nmS(t.left_amt) + '</div><div class="l">باقي</div></div>' +
        '</div>' +
        '<div class="hint" style="margin-top:8px">دفتر المعسكر لوحده' + (window.ME && window.ME.sector ? ' (قطاعك)' : '') + ': مطلوب ' + nmS(sp.camp_req || 0) + ' · محصّل ' + nmS(sp.camp_paid || 0) + ' — مايتجمعش مع الاشتراك.</div>' +
        '<div class="hint">الأرقام فوق على ' + (window.ME && window.ME.sector ? 'قطاعك' : 'المجموعة كلها') + '؛ كروت «مثلث المعسكر» تحت أرقام المجموعة كلها.</div></div>' +
        '<div class="card"><div class="cardhead"><b>آخر الدفعات</b><span class="hint">' + (p && p.total ? p.total + ' دفعة' : "") + '</span></div>' + paysHtml + '</div>' +
        '<div class="card"><div class="cardhead"><b>سجّل دفعة</b></div>' +
          '<div class="hint">دوّر على الفرد بالاسم، اختاره، واكتب المبلغ.</div>' +
          '<div style="margin-top:8px"><input class="in" id="payQ" placeholder="اسم الفرد"></div>' +
          '<div id="payRes" class="hint" style="margin-top:6px"></div>' +
          '<div style="margin-top:8px;display:flex;gap:8px"><input class="in" id="payAmt" placeholder="المبلغ" inputmode="numeric"><select class="in" id="payWay"><option>Cash</option><option>Visa</option></select></div>' +
          '<div style="margin-top:8px"><button class="btn wide" id="paySave" disabled>حفظ الدفعة</button></div></div>';
      /* شريط الأرقام أول حاجة في الشاشة (قاعدة ٣ في قواعد الشاشات) */
      page.insertBefore(bar, page.firstChild);
      let chosen = null;
      const q = document.getElementById("payQ"), res = document.getElementById("payRes");
      const amt = document.getElementById("payAmt"), save = document.getElementById("paySave");
      let tmr = null;
      q.oninput = function () {
        clearTimeout(tmr);
        const v = q.value.trim();
        if (v.length < 2) { res.innerHTML = ""; return; }
        tmr = setTimeout(async function () {
          const d = await fetch("/api/members?q=" + encodeURIComponent(v) + "&limit=5", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
          const rows = (d && (d.rows || d.members)) || [];
          res.innerHTML = rows.length
            ? rows.map(function (x) { return '<div style="padding:3px 0"><button class="chip" data-mid="' + x.id + '" data-mname="' + esc(x.name) + '">' + esc(x.name) + " · " + esc(x.sector || "") + "</button></div>"; }).join("")
            : "مفيش حد بالاسم ده";
          res.querySelectorAll("[data-mid]").forEach(function (b) {
            b.onclick = function () {
              chosen = { id: Number(b.dataset.mid), name: b.dataset.mname };
              res.innerHTML = "مختار: <b>" + esc(chosen.name) + "</b>";
              save.disabled = false;
            };
          });
        }, 350);
      };
      save.onclick = async function () {
        if (!chosen) return;
        const amount = Number(String(amt.value).replace(/[^\d.]/g, ""));
        if (!(amount > 0)) { res.innerHTML = '<span style="color:#b42318">اكتب مبلغ أكبر من صفر</span>'; return; }
        save.disabled = true;
        const r = await fetch("/api/pay", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: chosen.id, amount: amount, way: document.getElementById("payWay").value }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.error) { res.innerHTML = '<span style="color:#b42318">' + esc(j.error || "مش قادر أسجل الدفعة") + "</span>"; save.disabled = false; return; }
        if (window.toast) window.toast("الدفعة اتسجلت"); else alert("الدفعة اتسجلت");
        window.__moneyPaintAt = 0;
        if (typeof go === "function") go("money");
      };
    }, 600);
  };
  /* G-3: بلوك «طلب تعديل» في كارت الفرد — حقول من قايمة، أكتر من حقل، وتحقق قبل الإرسال */
  const REQ_F = { name: 'الاسم', phone1: 'التليفون', phone2: 'تليفون تاني', phone3: 'تليفون تالت', nid: 'الرقم القومي', birth: 'تاريخ الميلاد (سنة-شهر-يوم)', school: 'المدرسة', address: 'العنوان', area: 'المنطقة', stage: 'المرحلة', gender: 'النوع', status: 'الحالة' };
  const digitsOf = function (v) { return String(v == null ? '' : v).replace(/[^\d]/g, ''); };
  const nidBirthOf = function (v) {
    const s2 = digitsOf(v);
    if (s2.length !== 14) return '';
    const y = (s2[0] === '2' ? 1900 : 2000) + Number(s2.slice(1, 3));
    return String(y) + '-' + s2.slice(3, 5) + '-' + s2.slice(5, 7);
  };
  const reqCheck = function (k, v, md) {
    const val = String(v == null ? '' : v).trim();
    if (!val) return 'اكتب القيمة الجديدة';
    if (k === 'phone1' || k === 'phone2' || k === 'phone3') {
      if (!/^01\d{9}$/.test(val)) return 'التليفون لازم ١١ رقم ويبدأ بـ0 (زي 01012345678)';
    }
    if (k === 'nid') {
      if (digitsOf(val).length !== 14) return 'الرقم القومي لازم ١٤ رقم بالظبط';
      const s3 = digitsOf(val);
      if (s3[0] !== '2' && s3[0] !== '3') return 'الرقم القومي مش صحيح: خانة القرن لازم ٢ أو ٣';
      const mm = Number(s3.slice(3, 5)), dd = Number(s3.slice(5, 7));
      if (mm < 1 || mm > 12) return 'الرقم القومي مش صحيح: الشهر غلط';
      if (dd < 1 || dd > 31) return 'الرقم القومي مش صحيح: اليوم غلط';
      const bd = (md && md.birth) || '';
      if (bd && nidBirthOf(s3) && nidBirthOf(s3) !== bd) return 'الرقم القومي مش مطابق لتاريخ الميلاد في الكارت (' + bd + ')';
    }
    if (k === 'birth') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return 'تاريخ الميلاد شكله سنة-شهر-يوم (زي 2012-05-14)';
      const nidNow = (md && md.nid) || '';
      if (nidNow && nidBirthOf(nidNow) && nidBirthOf(nidNow) !== val) return 'تاريخ الميلاد مش مطابق للرقم القومي في الكارت (' + nidBirthOf(nidNow) + ')';
    }
    if (k === 'name' && val.length > 80) return 'الاسم طويل أوي';
    if (val.length > 300) return 'القيمة طويلة أوي';
    return '';
  };
  const prevCardReq = S.card;
  S.card = function (root) {
    const preId = String(window.__CARD_ID || "");
    if (typeof prevCardReq === "function") prevCardReq(root);
    /* الفرد من اللي اتخزن قبل الرسم أو من العنوان (#card?id=..) */
    let id2 = preId;
    if (!id2) {
      const hh = String(location.hash || "");
      const qi = hh.indexOf("?");
      const qs2 = qi >= 0 ? hh.slice(qi + 1) : "";
      const mm2 = qs2.match(/(?:^|&)id=([^&]+)/);
      if (mm2) id2 = decodeURIComponent(mm2[1]);
    }
    if (!id2) return;
    if (window.ME_PERMS && window.ME_PERMS.req_make === 'none') return;
    setTimeout(function () {
      const page = document.getElementById('page') || root;
      if (!page || page.querySelector('#reqBox')) return;
      const chips = page.querySelector('.chips');
      if (!chips) return;
      /* القرار من السيرفر: عنده تعديل مباشر؟ ولا بيفتح كارت حد تاني وهو مربوط بفرد؟ */
      fetch('/api/card?id=' + encodeURIComponent(id2) + '&x=' + Math.random(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d0) { buildBox(d0); });
    }, 500);
    function buildBox(d0) {
      if (!d0 || !d0.member) return;
      if (d0.can_edit) return;
      if (d0.me_member && String(d0.me_member) !== String(d0.member.k || "")) return;
      const page = document.getElementById('page') || root;
      if (!page || page.querySelector('#reqBox')) return;
      /* زرار «تعديل البيانات» مالوش لازمة للي مش مسموح له يعدّل */
      const ce0 = page.querySelector('#cEdit');
      if (ce0) ce0.remove();
      let MD = d0.member || null;
      const box = document.createElement('div');
      box.id = 'reqBox';
      box.className = 'card';
      box.innerHTML = '<div class="cardhead"><b>طلب تعديل</b></div>' +
        '<div class="hint">اختار الحقول اللي محتاجة تتغير. الطلب بيروح لحد بصلاحية الاعتماد، ولو وافق بيتطبق لوحده.</div>' +
        '<div style="margin-top:10px"><select class="in" id="reqField">' + Object.keys(REQ_F).map(function (k) { return '<option value="' + k + '">' + REQ_F[k] + '</option>'; }).join('') + '</select></div>' +
        '<div style="margin-top:8px"><input class="in" id="reqVal" placeholder="القيمة الجديدة"></div>' +
        '<div id="reqErr" class="hint" style="color:#b42318;margin-top:6px"></div>' +
        '<div style="margin-top:8px"><button class="btn ghost sm" id="reqAdd">أضف الحقل للطلب</button></div>' +
        '<div id="reqList" style="margin-top:10px"></div>' +
        '<div style="margin-top:8px"><input class="in" id="reqWhy" placeholder="سبب التغيير (مطلوب)"></div>' +
        '<div style="margin-top:10px"><button class="btn wide" id="reqSend">ابعت الطلب</button></div>' +
        '<div id="reqStat" class="hint" style="margin-top:8px"></div>';
      const firstCard = page.querySelector('.card');
      if (firstCard && firstCard.parentNode) firstCard.parentNode.insertBefore(box, firstCard.nextSibling);
      const changes = {};
      const drawList = function () {
        const el = document.getElementById('reqList');
        if (!el) return;
        const ks = Object.keys(changes);
        if (!ks.length) { el.innerHTML = '<div class="hint">مفيش حقول مضافة لسه.</div>'; return; }
        el.innerHTML = ks.map(function (k) {
          return '<div class="row between" style="padding:6px 0;border-bottom:1px solid #f1f2f6"><span>' + REQ_F[k] + ' ← <b>' + changes[k] + '</b></span><button class="chip" data-del="' + k + '">شيل</button></div>';
        }).join('');
        el.querySelectorAll('[data-del]').forEach(function (b) {
          b.onclick = function () { delete changes[b.dataset.del]; drawList(); };
        });
      };
      drawList();
      const errEl = function (m) { const e = document.getElementById('reqErr'); if (e) e.textContent = m || ''; };
      document.getElementById('reqAdd').onclick = function () {
        const k = document.getElementById('reqField').value;
        const v = document.getElementById('reqVal').value;
        const e = reqCheck(k, v, MD);
        if (e) { errEl(e); return; }
        errEl('');
        changes[k] = String(v).trim();
        document.getElementById('reqVal').value = '';
        drawList();
      };
      const stat = function () {
        fetch('/api/editreq/mine?member=' + encodeURIComponent(id2) + '&x=' + Math.random(), { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            const el = document.getElementById('reqStat');
            if (!el) return;
            const it = (d && d.items) || [];
            if (!it.length) { el.textContent = 'مفيش طلبات لسه على الفرد ده.'; return; }
            el.innerHTML = it.slice(0, 5).map(function (x) {
              const st = x.status === 'approved' ? 'اتوافق واتطبق' : x.status === 'rejected' ? 'اترفض' : 'مستني القرار';
              const chs = (x.changes || []).map(function (c) { return (REQ_F[c.field] || c.field) + ' ← ' + (c.value || '—'); }).join(' · ');
              return '<div style="padding:4px 0;border-bottom:1px solid #f1f2f6">' + (chs || REQ_F[x.field] || x.field) + ' · <b>' + st + '</b></div>';
            }).join('');
          });
      };
      stat();
      const send = document.getElementById('reqSend');
      send.onclick = function () {
        errEl('');
        const ks = Object.keys(changes);
        if (!ks.length) { errEl('أضف حقل واحد على الأقل للطلب'); return; }
        for (let i = 0; i < ks.length; i++) {
          const e = reqCheck(ks[i], changes[ks[i]], MD);
          if (e) { errEl(REQ_F[ks[i]] + ': ' + e); return; }
        }
        const why = document.getElementById('reqWhy').value;
        if (!String(why).trim()) { errEl('اكتب سبب التغيير'); return; }
        send.disabled = true;
        fetch('/api/editreq', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ member: Number(id2), changes: changes, reason: why }) })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            send.disabled = false;
            if (d && d.error) { errEl(d.error); return; }
            if (window.toast) window.toast('الطلب اتبعت — هتشوف الرد هنا');
            Object.keys(changes).forEach(function (k) { delete changes[k]; });
            document.getElementById('reqWhy').value = '';
            drawList();
            stat();
          });
      };
    }
  };
})();

/* ===== D-108: حارس الطلبات — طلب واحد لكل مسار + كاش قصير =====
   الشاشة الواحدة بتعمل نفس الطلب كذا مرة (كل رسمة) والسيرفر الضعيف بيتخنق.
   الحارس ده بيلف fetch: بيشارك الطلب الجاري، وبيكاش الردود ٣ ثواني، وبيتخطى أي POST. */
(function () {
  if (typeof window.fetch !== 'function' || window.__fetchGuard) return;
  window.__fetchGuard = true;
  const orig = window.fetch.bind(window);
  const TTL = 3000;
  const inflight = {};
  const cache = {};
  const norm = function (u) {
    let s2 = String(u);
    try { const abs = new URL(s2, location.href); abs.searchParams.delete('_t'); s2 = abs.pathname + (abs.search ? abs.search : ''); } catch (e) {}
    return s2;
  };
  /* الأربعة بتوع الرئيسية بيتخدموا من نداء /api/home واحد مهما كان مين طلبهم الأول */
  const HOME_MAP = { '/api/counts': 'counts', '/api/summary': 'summary', '/api/alarms': 'alarms', '/api/audit': 'audit' };
  let homeP = null;
  const homeOnce = function () {
    if (!homeP) {
      homeP = orig('/api/home', { cache: 'no-store', credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return homeP;
  };
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (method !== 'GET' || url.indexOf('/api/') < 0) return orig(input, init);
    const k = norm(url);
    const part = HOME_MAP[k];
    if (part) {
      return homeOnce().then(function (d) {
        if (d && d[part]) return new Response(JSON.stringify(d[part]), { status: 200, headers: { 'content-type': 'application/json' } });
        return orig(input, init);
      });
    }
    const hit = cache[k];
    if (hit && Date.now() - hit.at < TTL) {
      return Promise.resolve(new Response(hit.body, { status: hit.status, headers: { 'content-type': 'application/json' } }));
    }
    if (inflight[k]) return inflight[k].then(function (r) { return r.clone(); });
    const p = orig(input, init).then(function (r) {
      if (r.ok) {
        const cl = r.clone();
        cl.text().then(function (t) { cache[k] = { at: Date.now(), body: t, status: r.status }; }).catch(function () {});
      }
      return r;
    });
    inflight[k] = p;
    p.then(function () { delete inflight[k]; }, function () { delete inflight[k]; });
    return p.then(function (r) { return r.clone(); }, function (e) { throw e; });
  };
})();

/* ===== ٦.٢.٢ (ج) — «محتاج قرار النهاردة» فوق الرئيسية (الشكل الحالي زي ما هو) ===== */
(function () {
  if (!window.SCREENS || typeof document === 'undefined') return;
  function escT(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function getJ(p) {
    return fetch(p, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  let busy = false;
  function paintDecisions() {
    if (String(window.__curScreen || '') !== 'home') return;
    const page = document.getElementById('page');
    if (!page) return;
    if (document.getElementById('todayDecisions')) return;
    if (busy) return;
    busy = true;
    const box = document.createElement('div');
    box.id = 'todayDecisions';
    box.className = 'card';
    box.innerHTML = '<div class="sec-h"><span class="sec-n">محتاج قرار النهاردة</span><span class="sec-c">بيتحسب…</span></div><div class="hint">بنجهّز اللي مستني قرارك…</div>';
    page.insertBefore(box, page.firstChild);
    Promise.all([getJ('/api/approvals'), getJ('/api/editreqs'), getJ('/api/alarms')]).then(function (res) {
      busy = false;
      const ap = res[0] || {}, er = res[1] || {}, al = res[2] || {};
      const items = [];
      const pend = (ap.pending || []).length, resets = (ap.resets || []).length;
      if (pend) items.push({ n: pend, t: 'حساب مستني موافقة', go: 'perms', ic: '👤' });
      if (resets) items.push({ n: resets, t: 'طلب كلمة سر مؤقتة', go: 'perms', ic: '🔑' });
      const reqs = (er.pending || []).length;
      if (reqs) items.push({ n: reqs, t: 'طلب تعديل بيانات', go: 'edreqs', ic: '✏️' });
      (al.alarms || []).forEach(function (a) {
        const c = Number(a && a.count || 0);
        if (c > 0) items.push({ n: c, t: a.title || 'تنبيه محتاج مراجعة', alarm: a, ic: '⚠️' });
      });
      const total = items.reduce(function (a, x) { return a + Number(x.n || 0); }, 0);
      if (!box.parentNode) return;
      box.innerHTML = '<div class="sec-h"><span class="sec-n">محتاج قرار النهاردة</span><span class="sec-c">' +
        (items.length ? String(total) + ' حاجة' : 'مفيش') + '</span></div>' +
        (items.length ? items.map(function (x, i) {
          return '<button class="row between" data-dec="' + i + '" style="width:100%;background:none;border:0;border-bottom:1px solid #f1f2f6;padding:10px 2px;font:inherit;text-align:start;cursor:pointer">' +
            '<span style="display:flex;align-items:center;gap:8px"><span>' + x.ic + '</span><span>' + escT(x.t) + '</span></span>' +
            '<span style="display:flex;align-items:center;gap:8px"><b style="color:#b42318">' + String(x.n) + '</b><span class="hint">›</span></span></button>';
        }).join('') : '<div class="empty">مفيش حاجة مستنية قرار النهاردة — كله متظبط.</div>');
      box.querySelectorAll('[data-dec]').forEach(function (b) {
        b.onclick = function () {
          const x = items[Number(b.dataset.dec)];
          if (!x) return;
          if (x.alarm) { if (typeof window.openAlarm === 'function') window.openAlarm(x.alarm); return; }
          if (x.go && window.go) window.go(x.go);
        };
      });
    });
  }
  const page = document.getElementById('page');
  if (page && window.MutationObserver) {
    let t = null;
    new MutationObserver(function () {
      clearTimeout(t);
      t = setTimeout(paintDecisions, 150);
    }).observe(page, { childList: true });
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(paintDecisions, 700); });
  setTimeout(paintDecisions, 1200);
})();
