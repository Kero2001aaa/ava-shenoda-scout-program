/* شاشة المخزن — المرحلة ٦ (٦.٣.٥)
   GET /api/store -> {items:[{id,name,qty,type,out_net,balanced}], moves:[{id,itemId,name,qty,who,member,state,ts,activity,note}]}
   POST /api/store {op:item.add|item.del|out|return|approve|reject|move.del}
   المتاح = الكمية ناقص اللي بره عهدة. التسليم بيسجل حركة «خروج» حالتها عهدة، والاستلام بيسجل حركة «رجوع»،
   والصنف اللي عليه «يحتاج اعتماد» بيرجع بحالة «مستني موافقة» لحد ما حد يعتمده. */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { items: [], moves: [], sectors: [], canEdit: false, canView: false, outId: '', oMembers: [], oPicked: '' };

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
    try { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (e) { return String(ts).slice(0, 10); }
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
  function say(id, text, ok) {
    var m = el(id);
    if (!m) return;
    m.className = 'formmsg' + (ok ? ' ok' : ' bad');
    m.textContent = text;
  }
  function emptyBox(title, sub, lock) {
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '📦') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }
  function keyOf(m) { return m.k || ((m.sector || '') + '|' + (m.roster_no || m.roster || '')); }

  /* ---------- الأصناف ---------- */
  function itemCard(it) {
    var out = Number(it.out_net || 0);
    var acts = '';
    if (state.canEdit) {
      acts = '<div class="pacts">' +
        '<button class="act" type="button" data-out="' + esc(String(it.id)) + '">سلّم صنف</button>' +
        '<button class="act" type="button" data-del="' + esc(String(it.id)) + '">حذف</button></div>';
    }
    return '<div class="pcard"><h3>' + esc(it.name || 'بدون اسم') + '</h3>' +
      '<div class="prow"><span>النوع</span><b>' + esc(it.type || 'بيرجع') + '</b></div>' +
      '<div class="prow"><span>المتاح</span><b>' + num(it.available != null ? it.available : it.qty) + '</b></div>' +
      '<div class="prow"><span>الإجمالي في المخزن</span><b>' + num(it.qty) + '</b></div>' +
      '<div class="prow"><span>بره المخزن (عهد)</span><b>' + num(out) + '</b></div>' +
      (it.balanced === false ? '<div class="prow"><span>تحذير</span><b>العهد أكبر من الكمية</b></div>' : '') +
      acts + '</div>';
  }

  function renderItems() {
    var list = state.items || [];
    el('icount').textContent = num(list.length);
    if (!list.length) {
      el('items').innerHTML = emptyBox('مفيش أصناف في المخزن', state.canEdit ? 'ابدأ بصنف جديد من فوق' : 'لسه مفيش أصناف');
      return;
    }
    el('items').innerHTML = list.map(itemCard).join('');
  }

  function renderMoves() {
    var list = state.moves || [];
    var open = list.filter(function (m) { return m.state && m.state !== 'رجع سليم'; }).length;
    el('mcount').textContent = num(list.length);
    el('meta').textContent = num((state.items || []).length) + ' صنف · ' + num(open) + ' عهدة مفتوحة';
    if (!list.length) {
      el('moves').innerHTML = emptyBox('مفيش حركات مخزن', 'لما تسلّم صنف لفرد الحركة هتظهر هنا');
      return;
    }
    el('moves').innerHTML = list.slice(0, 40).map(function (m) {
      var acts = '';
      var isOut = (m.direction || 'خروج') === 'خروج';
      if (state.canEdit) {
        if (isOut && m.state === 'عهدة') acts += '<button class="act" type="button" data-ret="' + esc(String(m.id)) + '">استلمت</button>';
        if (!isOut && m.state === 'مستني موافقة') {
          acts += '<button class="act" type="button" data-ok="' + esc(String(m.id)) + '">موافقة</button>';
          acts += '<button class="act" type="button" data-no="' + esc(String(m.id)) + '">رفض</button>';
        }
        acts += '<button class="act" type="button" data-mdel="' + esc(String(m.id)) + '">حذف الحركة</button>';
      }
      var remain = m.remaining != null && isOut && m.state === 'عهدة' ? num(m.remaining) : '';
      return '<div class="pcard"><h3>' + esc(m.name || m.item || 'صنف') + '</h3>' +
        '<div class="prow"><span>الحركة</span><b>' + esc(m.direction || 'خروج') + '</b></div>' +
        '<div class="prow"><span>الكمية</span><b>' + num(m.qty) + '</b></div>' +
        (remain ? '<div class="prow"><span>الباقي بره</span><b>' + remain + '</b></div>' : '') +
        '<div class="prow"><span>الفرد</span><b>' + esc(m.member || m.who || '—') + '</b></div>' +
        '<div class="prow"><span>الحالة</span><b>' + esc(m.state || 'عهدة') + '</b></div>' +
        '<div class="prow"><span>التاريخ</span><b>' + esc(dayOf(m.ts)) + '</b></div>' +
        (m.overdue ? '<div class="prow"><span>تحذير</span><b>العهدة متأخرة</b></div>' : '') +
        (acts ? '<div class="pacts">' + acts + '</div>' : '') + '</div>';
    }).join('');
  }

  function load() {
    return api('/api/store').then(function (j) {
      state.items = j.items || [];
      state.moves = j.moves || [];
      renderItems();
      renderMoves();
    }).catch(function (e) {
      if (e.message === 'unauth') return;
      el('items').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    });
  }

  function addItem() {
    var name = (el('iname').value || '').trim();
    var qty = Number(el('iqty').value || 0);
    if (!name) { say('msg', 'اكتب اسم الصنف', false); return; }
    if (!(qty >= 0)) { say('msg', 'الكمية لازم صفر أو أكتر', false); return; }
    el('addbtn').disabled = true;
    api('/api/store', { op: 'item.add', name: name, qty: qty, type: el('itype').value }).then(function () {
      el('iname').value = ''; el('iqty').value = '';
      say('msg', 'اتضاف الصنف', true);
      return load();
    }).catch(function (e) {
      if (e.status === 403) say('msg', 'مش من صلاحياتك تضيف صنف', false);
      else say('msg', e.message || 'مش قادر أضيف الصنف', false);
    }).then(function () { el('addbtn').disabled = false; });
  }

  function delItem(id) {
    if (!window.confirm('تحذف الصنف ده؟')) return;
    api('/api/store', { op: 'item.del', id: Number(id) }).then(load).catch(function (e) {
      if (e.status === 403) say('msg', 'مش من صلاحياتك تحذف صنف', false);
      else say('msg', e.message || 'مش قادر أحذف الصنف', false);
    });
  }

  /* ---------- تسليم ---------- */
  function openOut(id) {
    var it = (state.items || []).filter(function (x) { return String(x.id) === String(id); })[0];
    state.outId = String(id);
    state.oMembers = [];
    state.oPicked = '';
    el('outname').textContent = (it && it.name) || '…';
    el('oqty').value = '1';
    el('olist').innerHTML = '';
    el('outwrap').hidden = false;
    say('omsg', '', true);
    el('outwrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderOutMembers() {
    if (!state.oMembers.length) {
      el('olist').innerHTML = emptyBox('مفيش أفراد في القطاع ده', 'اختار قطاع تاني');
      return;
    }
    el('olist').innerHTML = state.oMembers.map(function (m) {
      var k = keyOf(m);
      var on = state.oPicked === k;
      return '<div class="crow"><div class="mi"><b>' + esc(m.name || 'بدون اسم') + '</b>' +
        '<small>' + esc(m.sector || '') + ' · قيد ' + esc(String(m.roster_no || m.roster || '—')) + '</small></div>' +
        '<div class="mend"><button class="act" type="button" data-opick="' + esc(k) + '">' + (on ? 'مختار ✓' : 'اختار') + '</button></div></div>';
    }).join('');
  }

  function loadOutMembers() {
    var sec = el('osector').value;
    if (!sec) { say('omsg', 'اختار قطاع الأول', false); return; }
    el('oload').disabled = true;
    api('/api/members?limit=60&sector=' + encodeURIComponent(sec)).then(function (j) {
      state.oMembers = j.rows || [];
      state.oPicked = '';
      renderOutMembers();
      say('omsg', 'الأفراد: ' + num(state.oMembers.length), true);
    }).catch(function (e) {
      say('omsg', e.message || 'مش قادر أجيب الأفراد', false);
    }).then(function () { el('oload').disabled = false; });
  }

  function saveOut() {
    var qty = Number(el('oqty').value || 0);
    if (!state.outId) return;
    if (!(qty > 0)) { say('omsg', 'الكمية لازم أكبر من صفر', false); return; }
    if (!state.oPicked) { say('omsg', 'اختار الفرد اللي هياخد الصنف', false); return; }
    el('osave').disabled = true;
    api('/api/store', { op: 'out', id: Number(state.outId), qty: qty, key: state.oPicked }).then(function () {
      say('omsg', 'اتسلم الصنف', true);
      el('outwrap').hidden = true;
      return load();
    }).catch(function (e) {
      if (e.status === 403) say('omsg', 'مش من صلاحياتك تسلّم صنف', false);
      else say('omsg', e.message || 'مش قادر أسجّل التسليم', false);
    }).then(function () { el('osave').disabled = false; });
  }

  /* ---------- العهد ---------- */
  function moveOp(op, id, okText, extra) {
    var body = { op: op, moveId: Number(id) };
    if (extra) Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
    api('/api/store', body).then(function () {
      say('omsg', okText, true);
      return load();
    }).catch(function (e) {
      if (e.status === 403) say('omsg', 'مش من صلاحياتك تعدّل العهدة', false);
      else say('omsg', e.message || 'مش قادر أنفّذ الحركة', false);
    });
  }

  function loadSectors() {
    return api('/api/data').then(function (d) {
      var secs = [];
      ((d && d.rows) || []).forEach(function (r) {
        var s = String((r && (r.sector || r.s || r.القطاع)) || '').trim();
        if (s && secs.indexOf(s) < 0) secs.push(s);
      });
      state.sectors = secs;
      el('osector').innerHTML = secs.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('');
    }).catch(function () {});
  }

  function applyNav(me) {
    var perms = (me && me.perms) || {};
    var isMaster = me && me.kind === 'master';
    state.canView = capOk('view', perms, isMaster);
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
    if (!state.canView) {
      el('meta').textContent = '—';
      el('icount').textContent = '—';
      el('mcount').textContent = '—';
      el('items').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للمخزن', true);
      el('moves').innerHTML = '';
      el('isech').style.display = 'none';
      el('msech').style.display = 'none';
      el('newcard').hidden = true;
      return false;
    }
    el('newcard').hidden = !state.canEdit;
    el('outwrap').hidden = true;
    return true;
  }

  function boot() {
    el('addbtn').addEventListener('click', addItem);
    el('oload').addEventListener('click', loadOutMembers);
    el('osave').addEventListener('click', saveOut);

    el('items').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('items')) { if (n.getAttribute && (n.getAttribute('data-out') || n.getAttribute('data-del'))) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      if (b.getAttribute('data-out')) openOut(b.getAttribute('data-out'));
      else delItem(b.getAttribute('data-del'));
    });

    el('olist').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('olist')) { if (n.getAttribute && n.getAttribute('data-opick')) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      var k = b.getAttribute('data-opick');
      state.oPicked = state.oPicked === k ? '' : k;
      renderOutMembers();
    });

    el('moves').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('moves')) {
        if (n.getAttribute && (n.getAttribute('data-ret') || n.getAttribute('data-ok') || n.getAttribute('data-no') || n.getAttribute('data-mdel'))) { b = n; break; }
        n = n.parentNode;
      }
      if (!b) return;
      if (b.getAttribute('data-ret')) moveOp('return', b.getAttribute('data-ret'), 'اتسجل استلام العهدة', { condition: 'سليم', note: 'استلمت' });
      else if (b.getAttribute('data-ok')) moveOp('approve', b.getAttribute('data-ok'), 'اتوافق على الرجوع');
      else if (b.getAttribute('data-no')) {
        var why = window.prompt('سبب الرفض؟');
        if (why && why.trim()) moveOp('reject', b.getAttribute('data-no'), 'اترفض الرجوع', { reason: why.trim() });
      }
      else if (window.confirm('تحذف الحركة؟')) moveOp('move.del', b.getAttribute('data-mdel'), 'اتحذفت الحركة');
    });

    api('/api/me').then(function (me) {
      if (applyNav(me) === false) return;
      loadSectors();
      load();
    }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
