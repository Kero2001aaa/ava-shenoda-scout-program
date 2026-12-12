/* شاشة الحضور — المرحلة ٦
   GET /api/att -> {att:[{id,key,event,ts,who,status,member}]}
   POST /api/att {op:'mark', keys:[...], event, date} · {op:'del', key, date}
   GET /api/att/chain -> {meetings, flagged, rates}
   التسجيل: بنعلّم الحاضرين بس — الغياب بيبان من إنه مش في القايمة. */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = { rows: [], chain: null, canView: false, canEdit: false, sector: '', members: [], picked: {}, busy: false };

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
  // التاريخ في الـAPI بييجي UTC، فاليوم لازم يتحسب بالتوقيت المحلي وإلا الاجتماع اللي بعد نص الليل يتحسب يوم غلط
  function localDay(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts).slice(0, 10);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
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
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '📅') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }
  function keyOf(m) {
    return m.k || ((m.sector || '') + '|' + (m.roster_no || m.roster || ''));
  }

  function meetings() {
    var map = {};
    (state.rows || []).forEach(function (r) {
      var day = localDay(r.ts);
      var k = day + '|' + String(r.event || '');
      map[k] = map[k] || { day: day, event: r.event || 'اجتماع', n: 0, ts: r.ts };
      map[k].n++;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return String(b.day).localeCompare(String(a.day)); });
  }

  function render() {
    var list = meetings();
    el('meta').textContent = num(state.rows.length) + ' تسجيل حضور · ' + num(list.length) + ' اجتماع';
    el('count').textContent = num(list.length) + ' اجتماع';
    if (!list.length) {
      el('list').innerHTML = emptyBox('مفيش حضور مسجّل لسه', 'اعمل اجتماع جديد وعلّم الحاضرين');
    } else {
      el('list').innerHTML = list.slice(0, 20).map(function (m) {
        return '<div class="pcard"><h3>' + esc(m.event) + '</h3>' +
          '<div class="prow"><span>التاريخ</span><b>' + esc(dayOf(m.day)) + '</b></div>' +
          '<div class="prow"><span>حاضرين</span><b>' + num(m.n) + '</b></div></div>';
      }).join('');
    }
    var fl = (state.chain && state.chain.flagged) || [];
    if (fl.length) {
      el('flagcard').hidden = false;
      el('flagged').innerHTML = fl.slice(0, 10).map(function (f) {
        var nm = f.member || f.name || f.key || '';
        var n = f.streak || f.missed || f.n || '';
        return '<div class="prow"><span>' + esc(nm) + '</span><b>' + (n ? num(n) + ' غياب' : '—') + '</b></div>';
      }).join('');
    } else {
      el('flagcard').hidden = true;
    }
  }

  function renderMark() {
    el('markcount').textContent = num(Object.keys(state.picked).length) + ' من ' + num(state.members.length);
    if (!state.members.length) {
      el('marklist').innerHTML = emptyBox('مفيش أفراد في القطاع ده', 'اختار قطاع تاني');
      return;
    }
    el('marklist').innerHTML = state.members.map(function (m) {
      var k = keyOf(m);
      var on = !!state.picked[k];
      return '<div class="crow"><div class="mi"><b>' + esc(m.name || 'بدون اسم') + '</b>' +
        '<small>' + esc(m.sector || '') + ' · قيد ' + esc(String(m.roster_no || m.roster || '—')) + '</small></div>' +
        '<div class="mend"><button class="act" type="button" data-mark="' + esc(k) + '">' + (on ? 'حاضر ✓' : 'غائب') + '</button></div></div>';
    }).join('');
  }

  function loadMeetings() {
    return Promise.all([api('/api/att'), api('/api/att/chain').catch(function () { return null; })])
      .then(function (res) {
        state.rows = (res[0] && res[0].att) || [];
        state.chain = res[1];
        render();
      }).catch(function (e) {
        if (e.message === 'unauth') return;
        if (e.status === 403) {
          el('meta').textContent = '—';
          el('count').textContent = '—';
          el('list').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للحضور', true);
          if (el('sech')) el('sech').style.display = 'none';
          if (el('newcard')) el('newcard').hidden = true;
          return;
        }
        el('list').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
      });
  }

  function loadSectors() {
    return api('/api/data').then(function (d) {
      var secs = [];
      ((d && d.rows) || []).forEach(function (r) {
        var s = String((r && (r.sector || r.s || r.القطاع)) || '').trim();
        if (s && secs.indexOf(s) < 0) secs.push(s);
      });
      var sel = el('asector');
      sel.innerHTML = secs.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('');
      state.sector = secs[0] || '';
    }).catch(function () {});
  }

  function loadMembers() {
    var sec = el('asector').value || state.sector;
    if (!sec) { say('اختار قطاع الأول', false); return; }
    state.sector = sec;
    el('loadbtn').disabled = true;
    api('/api/members?limit=60&sector=' + encodeURIComponent(sec)).then(function (d) {
      state.members = ((d && d.rows) || []);
      state.picked = {};
      el('markwrap').hidden = false;
      renderMark();
      say('الأفراد: ' + num(state.members.length), true);
    }).catch(function (e) {
      say(e.message || 'مش قادر أجيب الأفراد', false);
    }).then(function () { el('loadbtn').disabled = false; });
  }

  function say(text, ok) {
    var m = el('msg');
    if (!m) return;
    m.className = 'formmsg' + (ok ? ' ok' : ' bad');
    m.textContent = text;
  }

  function save() {
    var keys = Object.keys(state.picked);
    var date = el('adate').value;
    var event = (el('aevent').value || '').trim();
    if (!date) { say('اختار تاريخ الاجتماع', false); return; }
    if (!event) { say('اكتب اسم الاجتماع', false); return; }
    if (!keys.length) { say('علّم حاضر واحد على الأقل', false); return; }
    state.busy = true;
    el('savebtn').disabled = true;
    api('/api/att', { op: 'mark', keys: keys, event: event, date: date }).then(function (j) {
      say('اتسجل ' + num((j && j.marked) || keys.length) + ' حاضر', true);
      state.picked = {};
      renderMark();
      return loadMeetings();
    }).catch(function (e) {
      if (e.status === 403) say('مش من صلاحياتك تسجّل حضور', false);
      else say(e.message || 'مش قادر أسجّل الحضور', false);
    }).then(function () { state.busy = false; el('savebtn').disabled = false; });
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
    if (el('newcard')) el('newcard').hidden = !state.canEdit;
  }

  function boot() {
    var today = new Date();
    var iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    el('adate').value = iso;
    el('aevent').value = 'اجتماع أسبوعي';
    api('/api/me').then(applyNav).catch(function () {});
    loadSectors().then(function () { });
    el('loadbtn').addEventListener('click', loadMembers);
    el('savebtn').addEventListener('click', save);
    el('marklist').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('marklist')) { if (n.getAttribute && n.getAttribute('data-mark')) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      var k = b.getAttribute('data-mark');
      if (state.picked[k]) delete state.picked[k]; else state.picked[k] = 1;
      renderMark();
    });
    loadMeetings();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
