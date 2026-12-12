/* شاشة الأفراد — الواجهة الجديدة (المرحلة ٦)
   بتقرأ من نفس نقاط الـAPI الموجودة: /api/summary · /api/members
   الحالة كلها في الـhash: #tab=members&q=...&sector=... */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { q: '', sector: '', loading: false, reqId: 0 };

  function parseHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    state.q = p.get('q') || '';
    state.sector = p.get('sector') || '';
  }
  function hashFor() {
    var p = new URLSearchParams();
    p.set('tab', 'members');
    if (state.q) p.set('q', state.q);
    if (state.sector) p.set('sector', state.sector);
    return '#' + p.toString();
  }
  // replace = أول تحميل (مش عايزين خطوة زيادة في التاريخ) · push = فعل من المستخدم (عشان الرجوع يشتغل)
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
    return fetch(path, { headers: { 'Accept': 'application/json' }, credentials: 'same-origin' })
      .then(function (r) {
        if (r.status === 401) { location.replace('/'); throw new Error('unauth'); }
        if (!r.ok) { var e = new Error('http ' + r.status); e.status = r.status; throw e; }
        return r.json();
      });
  }

  function pill(m) {
    var left = Number(m.req_left || 0);
    var st = String(m.status || '');
    if (st && st !== 'نشط') return { cls: 'p-off', text: 'محتاج مراجعة' };
    if (left <= 0) return { cls: 'p-ok', text: 'مسدد' };
    if (Number(m.paid || 0) > 0) return { cls: 'p-due', text: 'عليه ' + num(left) };
    return { cls: 'p-due', text: 'عليه ' + num(left) };
  }

  function row(m) {
    var p = pill(m);
    var camp = Number(m.camp_req || 0);
    var sub = [m.sector, m.stage, m.roster_no ? 'قيد ' + num(m.roster_no) : ''].filter(Boolean).join(' · ');
    return '<a class="mrow" href="#tab=member&id=' + esc(m.id) + '">' +
      '<span class="av">' + esc((m.name || '؟').trim().charAt(0)) + '</span>' +
      '<span class="mi"><b>' + esc(m.name) + '</b><small>' + esc(sub) + '</small>' +
      (camp > 0 ? '<small class="camp">معسكر ' + num(camp) + '</small>' : '') + '</span>' +
      '<span class="mend"><span class="money">' + num(m.paid) + ' <small>ج برنامج</small></span>' +
      '<span class="pill ' + p.cls + '">' + esc(p.text) + '</span></span>' +
      '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 6-6 6 6 6"/></svg></a>';
  }

  function skeleton(n) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<div class="skrow"><div class="skav"></div><div class="skl"><div class="sk" style="width:55%"></div><div class="sk" style="width:32%;margin-top:7px;height:10px"></div></div></div>';
    return out;
  }

  function empty(title, sub) {
    return '<div class="empty"><div class="ic">⌕</div><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function renderChips(sum) {
    var wrap = el('chips');
    if (!wrap) return;
    var total = 0;
    (sum.sectors || []).forEach(function (s) { total += Number(s.n || 0); });
    var html = '<button class="chip' + (state.sector ? '' : ' on') + '" data-sector="">كل القطاعات</button>';
    (sum.sectors || []).forEach(function (s) {
      html += '<button class="chip' + (state.sector === s.sector ? ' on' : '') + '" data-sector="' + esc(s.sector) + '">' +
        esc(s.sector) + ' <span class="cn">' + num(s.n) + '</span></button>';
    });
    wrap.innerHTML = html;
    wrap.querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () {
        state.sector = b.getAttribute('data-sector') || '';
        pushHash(false); load();
      });
    });
    if (el('total-n')) el('total-n').textContent = num(total) + ' نشط';
  }

  function load() {
    var id = ++state.reqId;
    state.loading = true;
    var list = el('list');
    if (list && !list.children.length) list.innerHTML = skeleton(4);
    var qs = new URLSearchParams();
    qs.set('limit', '60');
    if (state.q) qs.set('q', state.q);
    if (state.sector) qs.set('sector', state.sector);
    api('/api/members?' + qs.toString()).then(function (d) {
      if (id !== state.reqId) return;
      var rows = d.rows || [];
      el('count').textContent = num(d.total) + ' فرد';
      el('list').innerHTML = rows.length ? rows.map(row).join('') :
        empty('مفيش فرد بالاسم ده', 'جرّب رقم القيد، أو شيل فلتر القطاع');
    }).catch(function (e) {
      if (id !== state.reqId || e.message === 'unauth') return;
      if (e.status === 403) {
        // ٤٠٣ هنا معناها إن عرض الأفراد نفسه مرفوض للدور — مش مشكلة فلوس.
        // الرسالة لازم تقول الحقيقة، ورسالة الفلوس بتظهر بس لو اللي مرفوض هو مسار الفلوس.
        el('list').innerHTML = '<div class="empty"><div class="ic lock">🔒</div><b>الشاشة دي مش متاحة لدورك</b><span>كلّم قائد القطاع لو محتاج وصول للأفراد</span></div>';
        if (el('count')) el('count').textContent = '—';
        return;
      }
      el('list').innerHTML = empty('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    }).then(function () { state.loading = false; });
  }

  function boot() {
    parseHash();
    pushHash(true);
    window.addEventListener('popstate', function () { parseHash(); syncInputs(); load(); });
    window.addEventListener('hashchange', function () { parseHash(); syncInputs(); load(); });
    var box = el('q');
    if (box) {
      box.value = state.q;
      var t = null;
      box.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () { state.q = box.value.trim(); pushHash(false); load(); }, 260);
      });
    }
    api('/api/summary').then(renderChips).catch(function (e) {
      if (e && e.status === 403) { if (el('chips')) el('chips').innerHTML = ''; }
    });
    load();
  }

  function syncInputs() {
    var box = el('q');
    if (box && box.value.trim() !== state.q) box.value = state.q;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
