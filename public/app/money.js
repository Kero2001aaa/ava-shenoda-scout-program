/* شاشة فلوس البرنامج (الاشتراك السنوي) — المرحلة ٦
   قاعدة الفصل: البرنامج والمعسكر مصدرين منفصلين.
   - مطلوب البرنامج من /api/money -> split.subscription_req
   - دفعات البرنامج = صفوف /api/pays اللي campId بتاعها فاضي (المعسكر مش هنا خالص)
   - محصّل البرنامج = مجموع دفعات البرنامج غير الملغية (مش totals.paid لأن ده بيجمع الاتنين)
   الكتابة: POST /api/pay {id, amount, way} — والسيرفر بيرفض الزيادة عن الباقي بـ409. */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { canMoney: false, canEdit: false, picks: [], picked: null, money: null, pays: [], names: {} };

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
  function money(n) {
    if (n === null || n === undefined || n === '') return '—';
    return num(n) + ' ج';
  }
  function when(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    try {
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' · ' +
        d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '—'; }
  }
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
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '🧾') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function programPays() {
    return (state.pays || []).filter(function (p) {
      return !p.voided && (p.campId === null || p.campId === undefined || p.campId === '');
    });
  }
  function campPays() {
    return (state.pays || []).filter(function (p) { return !p.voided && p.campId !== null && p.campId !== undefined && p.campId !== ''; });
  }

  function renderStats() {
    var split = (state.money && state.money.split) || {};
    var req = split.subscription_req;
    var got = programPays().reduce(function (s, p) { return s + Number(p.amount || 0); }, 0);
    var left = (req === null || req === undefined) ? null : Math.max(0, Number(req) - got);
    el('req').textContent = money(req);
    el('got').textContent = money(got);
    el('left').textContent = money(left);
    var cp = campPays().length;
    el('campnote').textContent = cp
      ? num(cp) + ' دفعة معسكر (مش محسوبة هنا)'
      : 'مفيش دفعات معسكر على النظام';
    el('meta').textContent = num(programPays().length) + ' دفعة برنامج';
  }

  function nameOf(p) {
    var k = String(p.memberId);
    if (state.names[k]) return state.names[k];
    return '';
  }

  function resolveNames(rows) {
    var need = [];
    rows.forEach(function (p) {
      var k = String(p.memberId);
      if (!state.names[k] && need.indexOf(k) < 0) need.push(k);
    });
    if (!need.length) return Promise.resolve();
    return Promise.all(need.slice(0, 25).map(function (id) {
      return api('/api/member?id=' + encodeURIComponent(id)).then(function (j) {
        var m = (j && (j.member || j.row)) || {};
        state.names[String(id)] = m.name || '';
      }).catch(function () { state.names[String(id)] = ''; });
    }));
  }

  function renderList() {
    var rows = programPays().slice(0, 20);
    el('count').textContent = num(programPays().length) + ' دفعة';
    if (!rows.length) {
      el('list').innerHTML = emptyBox('مفيش دفعات برنامج لسه', 'أول دفعة تتسجل من الفورم فوق');
      return;
    }
    el('list').innerHTML = rows.map(function (p) {
      var nm = nameOf(p) || 'فرد مش معروف';
      var extra = p.extra ? '<span class="pill p-due">دفعة زيادة</span>' : '';
      return '<div class="mrow"><div class="mi">' +
        '<b>' + esc(nm) + '</b>' +
        '<small>إيصال ' + esc(p.receipt || '—') + ' · ' + esc(p.way || '—') + ' · ' + esc(when(p.ts)) + '</small>' +
        (p.extra_reason ? '<small class="camp">' + esc(p.extra_reason) + '</small>' : '') +
        '</div><div class="mend"><div class="money">' + money(p.amount) + '</div>' + extra + '</div></div>';
    }).join('');
  }

  function refresh() {
    return Promise.all([
      api('/api/money').then(function (j) { state.money = j; }),
      api('/api/pays?limit=200').then(function (j) { state.pays = (j && j.pays) || []; })
    ]).then(function () {
      renderStats();
      return resolveNames(programPays().slice(0, 20));
    }).then(renderList).catch(function (e) {
      if (e.message === 'unauth') return;
      if (e.status === 403) {
        el('stats').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للفلوس', true);
        el('list').innerHTML = '';
        if (el('sech')) el('sech').style.display = 'none';
        if (el('paywrap')) el('paywrap').hidden = true;
        el('count').textContent = '—';
        el('meta').textContent = '—';
        return;
      }
      el('list').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    });
  }

  /* ===== اختيار الفرد ===== */
  var timer = null;
  function searchMembers(q) {
    if (!q || q.trim().length < 2) { el('mhits').innerHTML = ''; return; }
    api('/api/members?limit=8&q=' + encodeURIComponent(q.trim())).then(function (d) {
      state.picks = (d && d.rows) || [];
      el('mhits').innerHTML = state.picks.map(function (m, i) {
        return '<button type="button" class="chip" data-pick="' + i + '">' + esc(m.name || 'بدون اسم') +
          ' — ' + esc(String(m.roster_no || m.roster || '—')) + '</button>';
      }).join('') || '<span class="chip">مفيش نتيجة</span>';
    }).catch(function () { el('mhits').innerHTML = ''; });
  }

  function say(text, ok) {
    var m = el('msg');
    if (!m) return;
    m.className = 'formmsg' + (ok ? ' ok' : ' bad');
    m.textContent = text;
  }

  function pay() {
    var amt = Number(String(el('amount').value || '').replace(/[^\d.]/g, ''));
    el('merr').hidden = true; el('aerr').hidden = true;
    el('mfield').className = 'field'; el('afield').className = 'field';
    if (!state.picked) { el('merr').hidden = false; el('merr').textContent = 'اختار الفرد الأول'; el('mfield').className = 'field bad'; return; }
    if (!amt || amt <= 0) { el('aerr').hidden = false; el('aerr').textContent = 'اكتب مبلغ أكبر من صفر'; el('afield').className = 'field bad'; return; }
    el('paybtn').disabled = true;
    api('/api/pay', { id: state.picked.id, amount: amt, way: el('way').value }).then(function (j) {
      say('اتسجلت دفعة ' + money(amt) + (j && j.receipt ? ' · إيصال ' + j.receipt : ''), true);
      el('amount').value = '';
      state.picked = null; el('msearch').value = ''; el('mhits').innerHTML = '';
      return refresh();
    }).catch(function (e) {
      if (e.status === 409) {
        var left = e.body && e.body.left;
        el('aerr').hidden = false;
        el('afield').className = 'field bad';
        el('aerr').textContent = (e.message || 'المبلغ أكبر من الباقي') + (left != null ? ' — الباقي ' + money(left) : '');
        say('الدفعة ما اتسجلتش: المبلغ أكبر من الباقي. اكتب مبلغ في حدود الباقي.', false);
      } else if (e.status === 403) {
        say('مش من صلاحياتك تسجّل دفعة', false);
      } else {
        say(e.message || 'مش قادر أسجّل الدفعة', false);
      }
    }).then(function () { el('paybtn').disabled = false; });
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
    if (el('paywrap')) el('paywrap').hidden = !(state.canMoney && state.canEdit);
  }

  function boot() {
    api('/api/me').then(applyNav).catch(function () {});
    var s = el('msearch');
    s.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { searchMembers(s.value); }, 240);
    });
    el('mhits').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('mhits')) { if (n.getAttribute && n.getAttribute('data-pick')) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      var i = Number(b.getAttribute('data-pick'));
      state.picked = state.picks[i] || null;
      if (state.picked) {
        el('msearch').value = state.picked.name || '';
        el('mhits').innerHTML = '<span class="chip on">' + esc(state.picked.name || '') + '</span>';
      }
    });
    el('paybtn').addEventListener('click', pay);
    refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
