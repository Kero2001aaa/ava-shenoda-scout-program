/* شاشة الهيكل — المرحلة ٦ (الأقسام والمناصب، نص الهيكل)
   GET /api/structure -> { structure:{positions:[{id,label,title,dept,parent_id,member_key,name}], titles:[] }, positions:[...] }
   POST /api/structure {op:'apply', positions:[...], titles:[...]}
   القواعد: عرض = view · حفظ = edit · الشجرة بتتبني من parent_id · الرابط بيعكس الحالة (#node=..) */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { nodes: [], titles: [], flat: {}, canView: false, canEdit: false, dirty: false, focus: '' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) {
    var v = Number(n || 0);
    return isNaN(v) ? '٠' : v.toLocaleString('ar-EG');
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
        if (!r.ok) { var e = new Error(j.error || ('http ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function emptyBox(title, sub, lock) {
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '🗂') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }

  function hashState() {
    var p = new URLSearchParams(location.hash.slice(1));
    state.focus = p.get('node') || '';
  }

  function kidsOf(parentId) {
    return state.nodes.filter(function (n) {
      var p = n.parent_id === null || n.parent_id === undefined || n.parent_id === '' ? null : Number(n.parent_id);
      var want = parentId === null ? null : Number(parentId);
      return p === want;
    });
  }

  function nodeRow(n, depth) {
    var pad = 12 + depth * 16;
    var flat = state.flat[String(n.id)] || {};
    var who = flat.member_name || n.name || '';
    var focus = String(state.focus) === String(n.id);
    var head = '<div class="srow' + (focus ? ' on' : '') + '" style="padding-inline-start:' + pad + 'px" data-node="' + esc(n.id) + '">' +
      '<div class="sname">' + esc(n.label || 'بدون اسم') + '</div>' +
      '<div class="smeta">' + (n.title ? esc(n.title) : 'من غير مسمى') +
      (n.dept ? ' · ' + esc(n.dept) : '') + '</div>' +
      '<div class="smeta ' + (who ? 'ok' : '') + '">' + (who ? esc(who) : 'مش متعيّن') + '</div>' +
      '</div>';
    var form = '';
    if (state.canEdit) {
      var opts = '<option value="">بدون تابع (جذر)</option>';
      state.nodes.forEach(function (m) {
        if (String(m.id) === String(n.id)) return;
        // ممنوع يبقى تابع لنفسه أو لتابع من تابعه (دورة)
        var seen = {}, cur = n;
        while (cur) {
          seen[String(cur.id)] = 1;
          var pid = cur.parent_id;
          cur = pid === null || pid === undefined || pid === '' ? null : state.nodes.filter(function (x) { return String(x.id) === String(pid); })[0];
        }
        if (seen[String(m.id)]) return;
        opts += '<option value="' + esc(m.id) + '"' + (String(n.parent_id) === String(m.id) ? ' selected' : '') + '>' + esc(m.label) + '</option>';
      });
      form = '<div class="sform">' +
        '<div class="field"><label>المسمى</label><input data-f="title" data-id="' + esc(n.id) + '" value="' + esc(n.title || '') + '" placeholder="مثال: قائد مجموعة"></div>' +
        '<div class="field"><label>الإدارة</label><input data-f="dept" data-id="' + esc(n.id) + '" value="' + esc(n.dept || '') + '" placeholder="مثال: القيادة"></div>' +
        '<div class="field"><label>التابع لـ</label><select data-f="parent" data-id="' + esc(n.id) + '">' + opts + '</select></div>' +
        '</div>';
    }
    return head + form;
  }

  function renderTree() {
    var roots = kidsOf(null);
    var total = state.nodes.length;
    el('count').textContent = num(total) + ' عقدة';
    if (!total) {
      el('tree').innerHTML = emptyBox('مفيش هيكل محفوظ لسه', 'المناصب بتتضاف من شاشة المناصب، وبعدها بتترتب هنا');
      return;
    }
    var out = [];
    var guard = 0;
    var rendered = {};
    (function walk(list, depth) {
      list.forEach(function (n) {
        if (guard++ > 500) return;
        if (rendered[String(n.id)]) return;   // حماية من الدورة: العقدة تتعرض مرة واحدة
        rendered[String(n.id)] = 1;
        out.push(nodeRow(n, depth));
        walk(kidsOf(n.id), depth + 1);
      });
    })(roots, 0);
    // أي عقدة مش واصلة من الجذر (أبوها مش موجود أو فيها دورة) تتعرض في الآخر — ممنوع تختفي
    var left = state.nodes.filter(function (n) { return !rendered[String(n.id)]; });
    if (left.length) {
      out.push('<div class="empty"><div class="ic lock">⚠️</div><b>' + num(left.length) + ' عقدة معلّقة</b>' +
        '<span>أبوها مش موجود أو فيها دورة — ظاهرة هنا بدل ما تختفي من الشجرة</span></div>');
      left.forEach(function (n) { out.push(nodeRow(n, 0)); });
    }
    el('tree').innerHTML = out.join('');
  }

  function renderTitles() {
    var box = el('titles');
    if (!box) return;
    if (!state.titles.length) { el('titlescard').hidden = true; return; }
    el('titlescard').hidden = false;
    box.innerHTML = state.titles.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('');
  }

  function render(data) {
    var st = (data && data.structure) || {};
    state.nodes = (st.positions || []).slice();
    state.titles = (st.titles || []).slice();
    state.flat = {};
    ((data && data.positions) || []).forEach(function (p) { state.flat[String(p.id)] = p; });
    var by = st.by ? 'آخر حفظ: ' + st.by : 'لسه ما اتحفظش';
    el('meta').textContent = num(state.nodes.length) + ' عقدة · ' + num(state.titles.length) + ' مسمى · ' + by;
    if (el('savewrap')) el('savewrap').hidden = !state.canEdit;
    renderTree();
    renderTitles();
  }

  function load() {
    return api('/api/structure').then(render).catch(function (e) {
      if (e.message === 'unauth') return;
      if (e.status === 403) {
        el('meta').textContent = '—';
        el('count').textContent = '—';
        el('tree').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للهيكل', true);
        return;
      }
      el('tree').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    });
  }

  function setField(id, field, value) {
    state.nodes.forEach(function (n) {
      if (String(n.id) !== String(id)) return;
      if (field === 'parent') n.parent_id = value === '' ? null : Number(value);
      else n[field] = value;
    });
    state.dirty = true;
    var m = el('msg');
    if (m) { m.className = 'formmsg'; m.textContent = 'فيه تغييرات لسه ما اتحفظتش'; }
  }

  function save() {
    var titles = state.titles.slice();
    state.nodes.forEach(function (n) {
      var t = (n.title || '').trim();
      if (t && titles.indexOf(t) < 0) titles.push(t);
    });
    var body = {
      op: 'apply',
      positions: state.nodes.map(function (n) {
        return { id: n.id, label: n.label, title: (n.title || '').trim(), dept: (n.dept || '').trim(), parent_id: n.parent_id };
      }),
      titles: titles
    };
    var m = el('msg');
    el('savebtn').disabled = true;
    api('/api/structure', body).then(function (j) {
      state.dirty = false;
      if (m) { m.className = 'formmsg ok'; m.textContent = 'اتحفظ — ' + (j.positions || state.nodes.length) + ' عقدة'; }
      return load();
    }).catch(function (e) {
      if (m) { m.className = 'formmsg bad'; m.textContent = e.status === 403 ? 'مش من صلاحياتك تحفظ الهيكل' : (e.message || 'مش قادر أحفظ'); }
    }).then(function () { el('savebtn').disabled = false; });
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
    if (!state.canView) {
      Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (a) { a.style.display = 'none'; });
      if (el('sech')) el('sech').style.display = 'none';
    }
    var box = el('rolechip');
    if (box && me) {
      box.textContent = (me.name || me.user || '') + (me.role ? ' · ' + me.role : '');
      box.hidden = false;
    }
  }

  function boot() {
    hashState();
    window.addEventListener('hashchange', function () { hashState(); renderTree(); });
    api('/api/me').then(applyNav).catch(function () {});
    var tree = el('tree');
    tree.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.getAttribute) return;
      var f = t.getAttribute('data-f');
      if (!f || f === 'parent') return;
      setField(t.getAttribute('data-id'), f, t.value);
    });
    tree.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.getAttribute) return;
      var f = t.getAttribute('data-f');
      if (f === 'parent') setField(t.getAttribute('data-id'), 'parent', t.value);
    });
    tree.addEventListener('click', function (e) {
      var n = e.target, row = null;
      while (n && n !== tree) {
        if (n.getAttribute && n.getAttribute('data-node')) { row = n; break; }
        n = n.parentNode;
      }
      if (!row) return;
      var id = row.getAttribute('data-node');
      var p = new URLSearchParams(); p.set('node', id);
      history.replaceState(null, '', '#' + p.toString());
      state.focus = id;
      Array.prototype.forEach.call(tree.querySelectorAll('.srow'), function (r) {
        r.className = 'srow' + (r.getAttribute('data-node') === String(id) ? ' on' : '');
      });
    });
    // الشريط الثابت تحت ممكن يغطي الحقل وقت الكتابة — بنطلّع الحقل في النص
    tree.addEventListener('focusin', function (e) {
      var t = e.target;
      if (!t || !t.getBoundingClientRect) return;
      setTimeout(function () {
        try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { t.scrollIntoView(); }
      }, 120);
    });
    var saveBtn = el('savebtn');
    if (saveBtn) saveBtn.addEventListener('click', save);
    window.addEventListener('beforeunload', function (e) {
      if (state.dirty) { e.preventDefault(); e.returnValue = ''; }
    });
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
