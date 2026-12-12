/* شاشة الأفراد — الواجهة الجديدة (المرحلة ٦)
   بتقرأ من نفس نقاط الـAPI الموجودة: /api/summary · /api/members · /api/data
   الحالة كلها في الـhash: #tab=members&q=...&sector=...&stage=...
   قاعدة الفلوس: البرنامج والمعسكر بيتحسبوا من req_rows اللي جاية من السيرفر (sub = برنامج · act = معسكر)
   وممنوع نعرض مجموع مشترك على إنه برنامج. */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var PAGE = 60;
  var state = { q: '', sector: '', stage: '', offset: 0, total: 0, rows: [], loading: false, reqId: 0, stages: {} };

  function parseHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    state.q = p.get('q') || '';
    state.sector = p.get('sector') || '';
    state.stage = p.get('stage') || '';
  }
  function hashFor() {
    var p = new URLSearchParams();
    p.set('tab', 'members');
    if (state.q) p.set('q', state.q);
    if (state.sector) p.set('sector', state.sector);
    if (state.stage) p.set('stage', state.stage);
    return '#' + p.toString();
  }
  function pushHash(replace) {
    if (replace) history.replaceState(null, '', hashFor());
    else history.pushState(null, '', hashFor());
  }

  function num(n) {
    if (n === null || n === undefined || n === '') return '٠';
    return Number(n).toLocaleString('ar-EG', { maximumFractionDigits: 0 });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function api(path) {
    return fetch(path, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) {
        if (r.status === 401) { location.replace('/'); throw new Error('unauth'); }
        if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; }
        return r.json();
      });
  }

  /* ===== الفلوس: برنامج ومعسكر منفصلين تمامًا =====
     req_rows من السيرفر: كل صف فيه kind (sub = برنامج · act = معسكر) وamount وpaid وleft.
     لو الصفوف مش موجودة بنرجع للحدود req_sub_left / req_act_left وبنسيب المدفوع «—» بدل ما نخمّنه. */
  function money(m) {
    var rows = Array.isArray(m.req_rows) ? m.req_rows : [];
    var sub = { amount: 0, paid: 0, left: 0, seen: false };
    var act = { amount: 0, paid: 0, left: 0, seen: false };
    rows.forEach(function (r) {
      var k = String(r.kind || '');
      var t = k === 'sub' ? sub : act;
      t.seen = true;
      t.amount += Number(r.amount || 0);
      t.paid += Number(r.paid || 0);
      t.left += Number(r.left || 0);
    });
    if (!sub.seen && m.req_sub_left != null) { sub.seen = true; sub.left = Number(m.req_sub_left || 0); sub.paid = null; }
    if (!act.seen && m.req_act_left != null && Number(m.req_act_left || 0) > 0) { act.seen = true; act.left = Number(m.req_act_left || 0); act.paid = null; }
    if (!act.seen && Number(m.camp_req || 0) > 0) { act.seen = true; act.amount = Number(m.camp_req || 0); act.left = Number(m.camp_req || 0); }
    return { sub: sub, act: act };
  }

  function statusOf(m) {
    var st = String(m.status || '');
    if (st && st !== 'نشط') return { cls: 'p-off', text: 'محتاج مراجعة' };
    var mo = money(m);
    if (mo.sub.seen && mo.sub.left > 0) return { cls: 'p-due', text: 'برنامج عليه ' + num(mo.sub.left) };
    return { cls: 'p-ok', text: 'برنامج مسدد' };
  }

  function row(m) {
    var p = statusOf(m);
    var mo = money(m);
    var sub = [m.sector, m.stage, m.roster_no ? 'قيد ' + num(m.roster_no) : ''].filter(Boolean).join(' · ');
    var progPaid = (mo.sub.paid == null) ? '—' : num(mo.sub.paid);
    var camp = '';
    if (mo.act.seen) {
      camp = mo.act.left > 0
        ? '<small class="camp due">معسكر عليه ' + num(mo.act.left) + '</small>'
        : '<small class="camp ok">معسكر مسدد</small>';
    }
    return '<a class="mrow" href="#tab=member&id=' + esc(m.id) + '">' +
      '<span class="av">' + esc((m.name || '؟').trim().charAt(0)) + '</span>' +
      '<span class="mi"><b>' + esc(m.name) + '</b><small>' + esc(sub) + '</small>' + camp + '</span>' +
      '<span class="mend"><span class="money">' + progPaid + ' <small>ج برنامج</small></span>' +
      '<span class="pill ' + p.cls + '">' + esc(p.text) + '</span></span>' +
      '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 6-6 6 6 6"/></svg></a>';
  }

  function skeleton(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<div class="skrow"><div class="skav"></div><div class="skl"><div class="sk" style="width:55%"></div><div class="sk" style="width:32%;margin-top:7px;height:10px"></div></div></div>';
    return out;
  }
  function emptyBox(title, sub, lock) {
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '⌕') + '</div><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function renderChips(sum) {
    var wrap = el('chips');
    if (!wrap) return;
    var html = '<button class="chip' + (state.sector ? '' : ' on') + '" data-sector="">كل القطاعات</button>';
    (sum.sectors || []).forEach(function (s) {
      html += '<button class="chip' + (state.sector === s.sector ? ' on' : '') + '" data-sector="' + esc(s.sector) + '">' +
        esc(s.sector) + ' <span class="cn">' + num(s.n) + '</span></button>';
    });
    wrap.innerHTML = html;
    wrap.querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () {
        state.sector = b.getAttribute('data-sector') || '';
        state.stage = '';
        pushHash(false);
        renderStageOptions();
        load(true);
      });
    });
  }

  function stageList() {
    var set = {};
    var src = state.stages;
    Object.keys(src).forEach(function (sec) {
      if (state.sector && sec !== state.sector) return;
      (src[sec] || []).forEach(function (st) { set[st] = true; });
    });
    return Object.keys(set);
  }

  function renderStageOptions() {
    var sel = el('stage');
    if (!sel) return;
    var list = stageList();
    var html = '<option value="">كل المراحل</option>';
    list.forEach(function (st) {
      html += '<option value="' + esc(st) + '"' + (state.stage === st ? ' selected' : '') + '>' + esc(st) + '</option>';
    });
    sel.innerHTML = html;
    sel.value = state.stage;
  }

  function load(reset) {
    var id = ++state.reqId;
    if (reset) { state.offset = 0; state.rows = []; }
    state.loading = true;
    var list = el('list');
    if (list && reset) list.innerHTML = skeleton(4);
    var qs = new URLSearchParams();
    qs.set('limit', String(PAGE));
    qs.set('offset', String(state.offset));
    if (state.q) qs.set('q', state.q);
    if (state.sector) qs.set('sector', state.sector);
    if (state.stage) qs.set('stage', state.stage);
    api('/api/members?' + qs.toString()).then(function (d) {
      if (id !== state.reqId) return;
      var rows = d.rows || [];
      state.total = Number(d.total || 0);
      state.rows = state.rows.concat(rows);
      state.offset = state.rows.length;
      el('count').textContent = num(state.total) + ' فرد';
      el('list').innerHTML = state.rows.length ? state.rows.map(row).join('') :
        emptyBox('مفيش فرد بالاسم ده', 'جرّب رقم القيد، أو شيل فلتر القطاع');
      var more = el('more');
      if (more) more.style.display = state.rows.length < state.total ? 'block' : 'none';
    }).catch(function (e) {
      if (id !== state.reqId || e.message === 'unauth') return;
      if (e.status === 403) {
        // ٤٠٣ على /api/members معناها إن عرض الأفراد نفسه مرفوض للدور — مش مشكلة فلوس.
        el('list').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للأفراد', true);
        if (el('count')) el('count').textContent = '—';
        if (el('more')) el('more').style.display = 'none';
        return;
      }
      el('list').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    }).then(function () { state.loading = false; });
  }

  function buildStages(rows) {
    var map = {};
    (rows || []).forEach(function (m) {
      // /api/data بيرجّع صفوف المستند (sector/stage) وأحيانًا الاختصارات (s/st) — بنقبل الاتنين.
      var sec = m.sector || m.s || '';
      var stg = m.stage || m.st || '';
      if (!sec || !stg) return;
      map[sec] = map[sec] || [];
      if (map[sec].indexOf(stg) < 0) map[sec].push(stg);
    });
    state.stages = map;
  }

  function syncInputs() {
    var box = el('q');
    if (box && box.value.trim() !== state.q) box.value = state.q;
    var sel = el('stage');
    if (sel && sel.value !== state.stage) sel.value = state.stage;
  }

  function boot() {
    parseHash();
    pushHash(true);
    window.addEventListener('popstate', function () { parseHash(); syncInputs(); renderStageOptions(); load(true); });
    window.addEventListener('hashchange', function () { parseHash(); syncInputs(); renderStageOptions(); load(true); });

    var box = el('q');
    if (box) {
      box.value = state.q;
      var t = null;
      box.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () { state.q = box.value.trim(); pushHash(false); load(true); }, 260);
      });
    }
    var sel = el('stage');
    if (sel) {
      sel.addEventListener('change', function () {
        state.stage = sel.value;
        pushHash(false);
        load(true);
      });
    }
    var more = el('more');
    if (more) more.addEventListener('click', function () { load(false); });

    api('/api/summary').then(renderChips).catch(function (e) {
      if (e && e.status === 403 && el('chips')) el('chips').innerHTML = '';
    });
    api('/api/data').then(function (d) { buildStages(d.rows); renderStageOptions(); })
      .catch(function () { renderStageOptions(); });
    load(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
