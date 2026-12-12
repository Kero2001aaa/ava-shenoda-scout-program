/* شاشة المناصب — المرحلة ٦ (الأقسام والمناصب)
   بتقرأ وتكتب على نفس المسارات الموجودة: GET /api/positions · POST /api/positions
   العمليات: add {label} · assign {id, key} · clear {id} · del {id}
   الصلاحية: العرض بصلاحية view · أي كتابة بصلاحية edit (والسيرفر بيرفض غير كده بـ403). */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { rows: [], canView: false, canEdit: false, busy: false };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) {
    var v = Number(n || 0);
    return isNaN(v) ? '٠' : v.toLocaleString('ar-EG');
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
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '📋') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function capOk(cap, perms, isMaster) {
    if (isMaster) return true;
    var v = perms[cap];
    if (cap === 'edit') return v === 'edit';
    return v === 'view' || v === 'edit';
  }

  function applyNav(me) {
    var perms = (me && me.perms) || {};
    var isMaster = me && me.kind === 'master';
    state.canView = capOk('view', perms, isMaster);
    state.canEdit = capOk('edit', perms, isMaster);

    // التاب بيظهر بس لو الشاشة موجودة *و* الدور قادر يفتحها — نفس قاعدة شاشة الأفراد
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (a) {
      var built = a.getAttribute('data-built') !== '0';
      var cap = a.getAttribute('data-cap');
      a.style.display = (built && (!cap || capOk(cap, perms, isMaster))) ? '' : 'none';
    });
    if (!state.canView) {
      Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (a) { a.style.display = 'none'; });
    }
    var box = el('rolechip');
    if (box && me) {
      box.textContent = (me.name || me.user || '') + (me.role ? ' · ' + me.role : '');
      box.hidden = false;
    }
    if (el('addwrap')) el('addwrap').hidden = !state.canEdit;
  }

  function render(data) {
    var rows = (data && data.positions) || [];
    var st = (data && data.stats) || {};
    state.rows = rows;
    el('stats').textContent = num(st.positions || rows.length) + ' منصب · ' + num(st.assigned) + ' متعيّن · ' + num(st.unassigned) + ' فاضي';
    el('count').textContent = num(rows.length) + ' منصب';
    if (!rows.length) {
      el('list').innerHTML = emptyBox('مفيش مناصب لسه', 'أضف أول منصب من الفورم فوق');
      return;
    }
    el('list').innerHTML = rows.map(function (p) {
      var name = p.member_name || '';
      var acts = '';
      if (state.canEdit) {
        acts = '<div class="pacts">' +
          '<button class="act" type="button" data-op="assign" data-id="' + esc(p.id) + '">' + (name ? 'تغيير' : 'تعيين') + '</button>' +
          (name ? '<button class="act" type="button" data-op="clear" data-id="' + esc(p.id) + '">إفراغ</button>' : '') +
          '<button class="act" type="button" data-op="del" data-id="' + esc(p.id) + '">حذف</button>' +
          '</div>';
      }
      return '<div class="pcard" data-pos="' + esc(p.id) + '">' +
        '<h3>' + esc(p.label || 'بدون اسم') + '</h3>' +
        '<div class="prow"><span>الفرد</span><b>' + (name ? esc(name) : 'مش متعيّن') + '</b></div>' +
        acts + '</div>';
    }).join('');
  }

  function load() {
    return api('/api/positions').then(render).catch(function (e) {
      if (e.message === 'unauth') return;
      if (e.status === 403) {
        el('stats').textContent = '—';
        el('count').textContent = '—';
        el('list').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للمناصب', true);
        return;
      }
      el('list').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    });
  }

  function say(text, ok) {
    var m = el('msg');
    if (!m) return;
    m.className = 'formmsg' + (ok ? ' ok' : ' bad');
    m.textContent = text;
    setTimeout(function () { m.textContent = ''; }, 4000);
  }

  function addPosition() {
    var box = el('newlabel');
    var err = el('newerr');
    var label = (box.value || '').trim();
    err.hidden = true;
    if (!label) { err.hidden = false; err.textContent = 'اكتب اسم المنصب'; el('addfield').className = 'field bad'; return; }
    el('addfield').className = 'field';
    state.busy = true;
    api('/api/positions', { op: 'add', label: label }).then(function (j) {
      box.value = '';
      say('اتضاف: ' + label, true);
      render(j);
    }).catch(function (e) {
      if (e.status === 400) { err.hidden = false; err.textContent = e.message; el('addfield').className = 'field bad'; }
      else say(e.message || 'مش قادر أضيف', false);
    }).then(function () { state.busy = false; });
  }

  function pickMember(posId) {
    var key = window.prompt('اكتب اسم الفرد أو رقم القيد اللي هيتعيّن');
    if (key === null) return;
    key = key.trim();
    if (!key) return;
    var found = null;
    return fetch('/api/members?limit=5&q=' + encodeURIComponent(key), { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var rows = (d && d.rows) || [];
        if (!rows.length) { say('مفيش فرد بالاسم ده', false); return null; }
        found = rows[0];
        if (rows.length > 1) {
          var pick = window.prompt('فيه أكتر من فرد. اكتب رقم القيد بالظبط من: ' +
            rows.slice(0, 5).map(function (m) { return (m.name || '') + ' — ' + (m.roster_no || m.roster || ''); }).join(' · '));
          if (pick === null) return null;
          var want = pick.trim();
          var hit = rows.filter(function (m) { return String(m.roster_no || m.roster || '') === want; })[0];
          if (!hit) { say('مفيش رقم قيد مطابق', false); return null; }
          found = hit;
        }
        var k = found.k || ((found.sector || '') + '|' + (found.roster_no || found.roster || ''));
        return api('/api/positions', { op: 'assign', id: posId, key: k });
      })
      .then(function (j) {
        if (!j) return;
        say('اتعيّن: ' + (found.name || ''), true);
        render(j);
      })
      .catch(function (e) {
        if (e.status === 400 || e.status === 404) say(e.message || 'مش قادر أعيّن', false);
        else say('مش قادر أعيّن — جرّب تاني', false);
      });
  }

  function op(kind, id) {
    if (state.busy) return;
    if (kind === 'assign') return pickMember(id);
    if (kind === 'del' && !window.confirm('أحذف المنصب ده؟')) return;
    state.busy = true;
    api('/api/positions', { op: kind, id: id }).then(function (j) {
      say(kind === 'del' ? 'اتحذف' : 'اتفرّغ', true);
      render(j);
    }).catch(function (e) {
      say(e.message || 'مش قادر أنفّذ', false);
    }).then(function () { state.busy = false; });
  }

  function boot() {
    api('/api/me').then(applyNav).catch(function () {});
    var add = el('addbtn');
    if (add) add.addEventListener('click', addPosition);
    var input = el('newlabel');
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') addPosition(); });
    el('list').addEventListener('click', function (e) {
      // بلا closest() — بنطلع من العنصر لحد الزرار بإيدينا (قاعدة ٦.١.٣)
      var n = e.target, b = null;
      while (n && n !== el('list')) {
        if (n.tagName === 'BUTTON' && n.getAttribute('data-op')) { b = n; break; }
        n = n.parentNode;
      }
      if (!b) return;
      op(b.getAttribute('data-op'), b.getAttribute('data-id'));
    });
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
