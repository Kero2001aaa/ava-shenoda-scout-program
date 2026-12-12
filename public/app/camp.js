/* شاشة المعسكرات — المرحلة ٦
   المصدر: GET /api/campfin (camps[].members[] · totals · general_payments)
   الدفعة: POST /api/pay {id, amount, way} — السيرفر بيربطها بالمعسكر لو الفرد مسجل في معسكر واحد بس
   (لو مسجل في أكتر من معسكر camp_id بيفضل فاضي — الشاشة بتقولها صريحة بدل ما تخمّن). */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { data: null, canMoney: false, canEdit: false, open: {} };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) {
    if (n === null || n === undefined || n === '') return '—';
    var v = Number(n);
    if (isNaN(v)) return '—';
    return v.toLocaleString('ar-EG', { maximumFractionDigits: 0 });
  }
  function money(n) { return (n === null || n === undefined || n === '') ? '—' : num(n) + ' ج'; }
  function capOk(cap, perms, isMaster) {
    if (isMaster) return true;
    var v = perms[cap];
    if (cap === 'edit') return v === 'edit';
    return v === 'view' || v === 'edit';
  }
  function api(path, body) {
    var opt = { headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body) {
      opt.method = 'POST';
      opt.headers['content-type'] = 'application/json';
      opt.body = JSON.stringify(body);
    }
    return fetch(path, opt).then(function (r) {
      if (r.status === 401) { location.replace('/'); throw new Error('unauth'); }
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || ('http ' + r.status)); e.status = r.status; e.body = j; throw e; }
        return j;
      });
    });
  }
  function emptyBox(title, sub, lock) {
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '⛺') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function renderTotals(d) {
    var t = (d && d.totals) || {};
    el('t-regs').textContent = num(t.regs);
    el('t-exp').textContent = money(t.expected);
    el('t-paid').textContent = money(t.paid);
    el('t-left').textContent = money(t.left);
    var g = (d && d.general_payments) || {};
    el('t-orphan').textContent = g.n ? num(g.n) + ' دفعة · ' + money(g.total) : 'مفيش';
    el('meta').textContent = num((d.camps || []).length) + ' معسكر';
  }

  function memberRow(camp, m) {
    /* الدفعة بتبعت مع رقم المعسكر صريح (campId)، والسيرفر بيرفض لو الفرد مش مسجل في المعسكر ده. */
    var acts = '';
    if (state.canMoney && state.canEdit) {
      acts = '<div class="pacts"><button class="act" type="button" data-pay="' + esc(camp.id) + '" data-mid="' + esc(m.id) + '">سجّل دفعة</button></div>';
    }
    var left = Number(m.left || 0);
    var cls = left <= 0 ? 'p-ok' : (Number(m.paid || 0) > 0 ? 'p-due' : 'p-off');
    var txt = left <= 0 ? 'مسدد' : (Number(m.paid || 0) > 0 ? 'باقي ' + money(left) : 'ما دفعش');
    return '<div class="crow"><div class="mi"><b>' + esc(m.name || 'بدون اسم') + '</b>' +
      '<small>' + esc(m.sector || '') + ' · سعر ' + money(m.price) + ' · مدفوع ' + money(m.paid) + '</small></div>' +
      '<div class="mend"><span class="pill ' + cls + '">' + txt + '</span></div>' + acts + '</div>';
  }

  function campCard(c) {
    var open = !!state.open[String(c.id)];
    var members = (c.members || []);
    var head = '<div class="pcard"><h3>' + esc(c.name || 'معسكر') + '</h3>' +
      '<div class="prow"><span>مسجلين</span><b>' + num(c.regs) + '</b></div>' +
      '<div class="prow"><span>المتوقع</span><b>' + money(c.expected) + '</b></div>' +
      '<div class="prow"><span>المحصّل</span><b>' + money(c.paid) + '</b></div>' +
      '<div class="prow"><span>الباقي</span><b>' + money(c.left) + '</b></div>' +
      '<div class="prow small"><span>سعر الفرد</span><span>' + money(c.price) + (c.days ? ' · ' + num(c.days) + ' يوم' : '') + '</span></div>' +
      '<button class="more" type="button" data-toggle="' + esc(c.id) + '">' + (open ? 'اقفل الأسماء' : 'الأسماء (' + num(members.length) + ')') + '</button>' +
      (open ? members.map(function (m) { return memberRow(c, m); }).join('') : '') +
      '</div>';
    return head;
  }

  function render() {
    var d = state.data || {};
    renderTotals(d);
    var camps = d.camps || [];
    el('count').textContent = num(camps.length) + ' معسكر';
    if (!camps.length) {
      el('list').innerHTML = emptyBox('مفيش معسكرات لسه', 'التسجيل في المعسكر بيتم من شاشة النشاط، وبعدها الأرقام تظهر هنا');
      return;
    }
    el('list').innerHTML = camps.map(campCard).join('');
  }

  function refresh() {
    return api('/api/campfin').then(function (j) { state.data = j; render(); }).catch(function (e) {
      if (e.message === 'unauth') return;
      if (e.status === 403) {
        el('totals').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول لفلوس المعسكر', true);
        el('list').innerHTML = '';
        el('count').textContent = '—';
        el('meta').textContent = '—';
        if (el('sech')) el('sech').style.display = 'none';
        return;
      }
      el('list').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    });
  }

  function payFor(campId, memberId) {
    var raw = window.prompt('المبلغ المدفوع للمعسكر');
    if (raw === null) return;
    var amt = Number(String(raw).replace(/[^\d.]/g, ''));
    if (!amt || amt <= 0) { window.alert('اكتب مبلغ أكبر من صفر'); return; }
    api('/api/pay', { id: memberId, amount: amt, way: 'Cash', campId: Number(campId) }).then(function (j) {
      window.alert('اتسجلت دفعة ' + money(amt) + (j && j.receipt ? ' · إيصال ' + j.receipt : ''));
      return refresh();
    }).catch(function (e) {
      if (e.status === 409) window.alert((e.message || 'المبلغ أكبر من الباقي') + (e.body && e.body.left != null ? ' — الباقي ' + money(e.body.left) : ''));
      else if (e.status === 403) window.alert('مش من صلاحياتك تسجّل دفعة');
      else window.alert(e.message || 'مش قادر أسجّل الدفعة');
    });
  }

  function applyNav(me) {
    var perms = (me && me.perms) || {};
    var isMaster = me && me.kind === 'master';
    state.canMoney = capOk('money', perms, isMaster);
    state.canEdit = capOk('edit', perms, isMaster);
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
  }

  function boot() {
    api('/api/me').then(applyNav).catch(function () {});
    var list = el('list');
    list.addEventListener('click', function (e) {
      var n = e.target, hit = null;
      while (n && n !== list) {
        if (n.getAttribute && (n.getAttribute('data-toggle') || n.getAttribute('data-pay'))) { hit = n; break; }
        n = n.parentNode;
      }
      if (!hit) return;
      if (hit.getAttribute('data-toggle')) {
        var id = hit.getAttribute('data-toggle');
        state.open[String(id)] = !state.open[String(id)];
        render();
        return;
      }
      payFor(hit.getAttribute('data-pay'), hit.getAttribute('data-mid'));
    });
    refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
