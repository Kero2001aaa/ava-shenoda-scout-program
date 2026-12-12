/* شاشة الإدارة والتقارير — المرحلة ٦ (٦.٣.٦)
   GET /api/summary  -> {sectors:[{sector,n,paid,req,left_amt,paid_n}], totals:{...}}
   GET /api/alarms   -> {count, alarms:[{code,title,count,hint,sample[]}]}
   GET /api/audit    -> {rows:[{ts,who,what,field,before,after,target}]}
   التصدير: /api/export/members (CSV) — بيظهر بس لو الدور عنده صلاحية التصدير. */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { canSee: {}, summary: null, alarms: [], audit: [] };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) {
    if (n === null || n === undefined || n === '') return '—';
    var v = Number(n);
    return isNaN(v) ? '—' : v.toLocaleString('ar-EG', { maximumFractionDigits: 0 });
  }
  function dayOf(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts).slice(0, 10);
    try { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return String(ts).slice(0, 16); }
  }
  function capOk(cap, perms, isMaster) {
    if (isMaster) return true;
    var v = perms[cap];
    if (cap === 'edit') return v === 'edit';
    return v === 'view' || v === 'edit';
  }
  function api(path) {
    return fetch(path, { headers: { Accept: 'application/json' }, credentials: 'same-origin' }).then(function (r) {
      if (r.status === 401) { location.replace('/'); throw new Error('unauth'); }
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || ('http ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function emptyBox(title, sub, lock) {
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '📊') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function renderSummary() {
    var t = (state.summary && state.summary.totals) || null;
    if (!t) return;
    el('s-n').textContent = num(t.n);
    el('s-paidn').textContent = num(t.paid_n);
    el('s-paid').textContent = num(t.paid) + ' ج';
    el('s-req').textContent = num(t.req) + ' ج';
    el('s-left').textContent = num(t.left_amt) + ' ج';
    var secs = (state.summary && state.summary.sectors) || [];
    el('seccount').textContent = num(secs.length);
    el('sectors').innerHTML = secs.length ? secs.map(function (s) {
      return '<div class="pcard"><h3>' + esc(s.sector || 'بدون قطاع') + '</h3>' +
        '<div class="prow"><span>أفراد</span><b>' + num(s.n) + '</b></div>' +
        '<div class="prow"><span>دفعوا</span><b>' + num(s.paid_n) + '</b></div>' +
        '<div class="prow"><span>المحصّل</span><b>' + num(s.paid) + ' ج</b></div>' +
        '<div class="prow"><span>الباقي</span><b>' + num(s.left_amt) + ' ج</b></div></div>';
    }).join('') : emptyBox('مفيش قطاعات', 'لسه مفيش بيانات');
    el('meta').textContent = num(t.n) + ' فرد · ' + num(state.audit.length) + ' تعديل';
  }

  function renderAlarms() {
    var list = state.alarms || [];
    el('alarmcount').textContent = num(list.length);
    el('alarms').innerHTML = list.length ? list.map(function (a) {
      var names = (a.sample || []).slice(0, 3).map(function (s) { return String(s.name || s.key || ''); }).join(' · ');
      return '<div class="pcard"><h3>' + esc(a.title || a.code || 'تنبيه') + '</h3>' +
        '<div class="prow"><span>العدد</span><b>' + num(a.count) + '</b></div>' +
        (a.hint ? '<div class="prow"><span>السبب</span><b>' + esc(a.hint) + '</b></div>' : '') +
        (names ? '<div class="prow"><span>أمثلة</span><b>' + esc(names) + '</b></div>' : '') + '</div>';
    }).join('') : emptyBox('مفيش تنبيهات', 'كل حاجة متظبطة');
  }

  function renderAudit() {
    var rows = state.audit || [];
    el('auditcount').textContent = num(rows.length);
    el('audit').innerHTML = rows.length ? rows.slice(0, 30).map(function (r) {
      return '<div class="pcard"><h3>' + esc(r.what || 'تعديل') + '</h3>' +
        '<div class="prow"><span>على</span><b>' + esc(r.target || '—') + '</b></div>' +
        (r.field ? '<div class="prow"><span>الحقل</span><b>' + esc(r.field) + '</b></div>' : '') +
        (r.after ? '<div class="prow"><span>بقى</span><b>' + esc(r.after) + '</b></div>' : '') +
        '<div class="prow"><span>مين</span><b>' + esc(r.who || '—') + '</b></div>' +
        '<div class="prow"><span>إمتى</span><b>' + esc(dayOf(r.ts)) + '</b></div></div>';
    }).join('') : emptyBox('مفيش تعديلات مسجلة', 'أي تعديل بيتسجل هنا');
  }

  function loadAll() {
    var jobs = [];
    if (state.canSee.money) {
      jobs.push(api('/api/summary').then(function (j) { state.summary = j; renderSummary(); }).catch(function (e) {
        if (e.status === 403) {
          el('summsg').hidden = false; el('summsg').className = 'formmsg bad';
          el('summsg').textContent = 'الأرقام المالية محتاجة صلاحية فلوس';
          el('sumcard').querySelectorAll('.prow').forEach(function (r) { r.style.display = 'none'; });
          el('secsech').style.display = 'none'; el('sectors').innerHTML = '';
        }
      }));
    } else {
      el('summsg').hidden = false; el('summsg').className = 'formmsg bad';
      el('summsg').textContent = 'الأرقام المالية محتاجة صلاحية فلوس';
      el('sumcard').querySelectorAll('.prow').forEach(function (r) { r.style.display = 'none'; });
      /* من غير صلاحية فلوس مفيش أرقام قطاعات، فالقسم كله بيتشال بدل ما يفضل فاضي */
      el('secsech').style.display = 'none';
      el('sectors').innerHTML = '';
      el('meta').textContent = '';
    }
    if (state.canSee.money) {
      jobs.push(api('/api/alarms').then(function (j) { state.alarms = j.alarms || []; renderAlarms(); }).catch(function () {
        el('alarms').innerHTML = emptyBox('التنبيهات مش متاحة لدورك', 'محتاجة صلاحية فلوس', true);
      }));
    } else {
      el('alarmsech').style.display = 'none';
    }
    if (state.canSee.audit) {
      jobs.push(api('/api/audit?limit=60').then(function (j) { state.audit = j.rows || []; renderAudit(); }).catch(function () {
        el('audit').innerHTML = emptyBox('سجل التعديلات مش متاح لدورك', 'محتاج صلاحية التدقيق', true);
      }));
    } else {
      el('auditsech').style.display = 'none';
    }
    return Promise.all(jobs);
  }

  function applyNav(me) {
    var perms = (me && me.perms) || {};
    var isMaster = me && me.kind === 'master';
    state.canSee = {
      view: capOk('view', perms, isMaster),
      money: capOk('money', perms, isMaster),
      audit: capOk('audit', perms, isMaster),
      export: capOk('export', perms, isMaster)
    };
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (a) {
      var built = a.getAttribute('data-built') !== '0';
      var cap = a.getAttribute('data-cap');
      a.style.display = (built && (!cap || capOk(cap, perms, isMaster))) ? '' : 'none';
    });
    var box = el('rolechip');
    if (box && me) {
      box.textContent = (me.name || me.user || '') + (me.role ? ' · ' + me.role : '');
      box.hidden = false;
    }
    if (!state.canSee.view) {
      el('meta').textContent = '—';
      el('sumcard').hidden = true;
      el('secsech').style.display = 'none';
      el('alarmsech').style.display = 'none';
      el('auditsech').style.display = 'none';
      el('sectors').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للتقارير', true);
      return false;
    }
    el('exportcard').hidden = !state.canSee.export;
    return true;
  }

  function loadMonth() {
    var m = (el('mmonth').value || '').slice(0, 7);
    if (!m) return;
    el('exportmonth').setAttribute('href', '/api/export/monthly?month=' + encodeURIComponent(m));
    api('/api/export/monthly?month=' + encodeURIComponent(m) + '&format=json').then(function (j) {
      var p = j.payments || {}, a = j.attendance || {};
      el('m-n').textContent = num(p.n) + ' دفعة';
      el('m-total').textContent = num(p.total) + ' ج';
      el('m-meet').textContent = num(a.meetings) + ' اجتماع · ' + num(a.records) + ' تسجيل';
    }).catch(function () {
      el('m-n').textContent = '—'; el('m-total').textContent = '—'; el('m-meet').textContent = '—';
    });
  }

  function boot() {
    var mm = el('mmonth');
    if (mm) {
      var now = new Date();
      mm.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      mm.addEventListener('change', loadMonth);
      loadMonth();
    }
    api('/api/me').then(function (me) {
      if (applyNav(me) === false) return;
      loadAll();
    }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
