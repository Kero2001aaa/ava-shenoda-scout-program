/* شاشة الأنشطة والشارات — المرحلة ٦ (٦.٣.٤)
   GET /api/act -> {acts:[{id,name,kind,closed,regs[],price}]}
   POST /api/act {op:add|register|unregister|close|reopen|remove}
   GET /api/badges -> {badges:[{id,key,name,cat,ts,by}], catalog:[{id,name,stage}]}
   POST /api/badges {op:add|del|cat_add}
   التسجيل بيتخزن في نفس جدول تسجيلات المعسكر بمبلغ صفر، فمبيأثرش على فلوس المعسكر. */
(function () {
  'use strict';

  var el = function (id) { return document.getElementById(id); };
  var state = {
    acts: [], badges: [], catalog: [], sectors: [],
    canEdit: false, canView: false,
    regId: '', regMembers: [], regPicked: {},
    bMembers: [], bPicked: '', busy: false
  };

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
    return '<div class="empty"><div class="ic' + (lock ? ' lock' : '') + '">' + (lock ? '🔒' : '⭐') + '</div>' +
      '<b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
  }
  function keyOf(m) {
    return m.k || ((m.sector || '') + '|' + (m.roster_no || m.roster || ''));
  }

  /* ---------- الأنشطة ---------- */
  function actCard(a) {
    var regs = Array.isArray(a.regs) ? a.regs.length : 0;
    var acts = '';
    if (state.canEdit) {
      acts = '<div class="pacts">' +
        '<button class="act" type="button" data-reg="' + esc(a.id) + '">سجّل فرد</button>' +
        '<button class="act" type="button" data-toggle="' + esc(a.id) + '">' + (a.closed ? 'افتح' : 'اقفل') + '</button>' +
        '<button class="act" type="button" data-del="' + esc(a.id) + '">حذف</button></div>';
    }
    return '<div class="pcard"><h3>' + esc(a.name || 'بدون اسم') + '</h3>' +
      '<div class="prow"><span>النوع</span><b>' + esc(a.kind || 'نشاط') + '</b></div>' +
      '<div class="prow"><span>الحالة</span><b>' + (a.closed ? 'مقفول' : 'مفتوح') + '</b></div>' +
      '<div class="prow"><span>مسجلين</span><b>' + num(regs) + '</b></div>' +
      (Number(a.price) > 0 ? '<div class="prow"><span>سعر الفرد</span><b>' + num(a.price) + ' ج</b></div>' : '') +
      acts + '</div>';
  }
  function renderActs() {
    var list = state.acts || [];
    el('count').textContent = num(list.length);
    el('meta').textContent = num(list.length) + ' نشاط · ' + num((state.badges || []).length) + ' شارة';
    if (!list.length) {
      el('list').innerHTML = emptyBox('مفيش أنشطة لسه', state.canEdit ? 'ابدأ بنشاط جديد من فوق' : 'لسه مفيش أنشطة مسجّلة');
      return;
    }
    el('list').innerHTML = list.map(actCard).join('');
  }

  function loadActs() {
    return api('/api/act').then(function (j) {
      state.acts = j.acts || [];
      renderActs();
    }).catch(function (e) {
      if (e.message === 'unauth') return;
      el('list').innerHTML = emptyBox('حصلت مشكلة في التحميل', 'جرّب تحديث الصفحة');
    });
  }

  function addAct() {
    var name = (el('aname').value || '').trim();
    var kind = el('akind').value || 'نشاط';
    if (!name) { say('msg', 'اكتب اسم النشاط', false); return; }
    var body = { op: 'add', name: name, kind: kind };
    if (kind === 'معسكر') body.price = Number(el('aprice').value || 0);
    el('addbtn').disabled = true;
    api('/api/act', body).then(function (j) {
      state.acts = j.acts || state.acts;
      el('aname').value = '';
      say('msg', 'اتضاف النشاط', true);
      renderActs();
    }).catch(function (e) {
      if (e.status === 403) say('msg', 'مش من صلاحياتك تضيف نشاط', false);
      else say('msg', e.message || 'مش قادر أضيف النشاط', false);
    }).then(function () { el('addbtn').disabled = false; });
  }

  function toggleAct(id) {
    var a = (state.acts || []).filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    api('/api/act', { op: a.closed ? 'reopen' : 'close', id: id }).then(function (j) {
      state.acts = j.acts || state.acts;
      renderActs();
    }).catch(function (e) {
      if (e.status === 403) say('msg', 'مش من صلاحياتك تعدّل النشاط', false);
      else say('msg', e.message || 'مش قادر أعدّل النشاط', false);
    });
  }

  function delAct(id) {
    if (!window.confirm('تحذف النشاط ده؟')) return;
    api('/api/act', { op: 'remove', id: id }).then(function (j) {
      state.acts = j.acts || [];
      renderActs();
    }).catch(function (e) {
      if (e.status === 403) say('msg', 'مش من صلاحياتك تحذف النشاط', false);
      else say('msg', e.message || 'مش قادر أحذف النشاط', false);
    });
  }

  /* ---------- تسجيل أفراد في نشاط ---------- */
  function openReg(id) {
    var a = (state.acts || []).filter(function (x) { return x.id === id; })[0];
    state.regId = id;
    state.regMembers = [];
    state.regPicked = {};
    el('regname').textContent = (a && a.name) || '…';
    el('reglist').innerHTML = '';
    el('regwrap').hidden = false;
    say('rmsg', '', true);
    el('regwrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderRegList() {
    if (!state.regMembers.length) {
      el('reglist').innerHTML = emptyBox('مفيش أفراد في القطاع ده', 'اختار قطاع تاني');
      return;
    }
    el('reglist').innerHTML = state.regMembers.map(function (m) {
      var k = keyOf(m);
      var on = !!state.regPicked[k];
      return '<div class="crow"><div class="mi"><b>' + esc(m.name || 'بدون اسم') + '</b>' +
        '<small>' + esc(m.sector || '') + ' · قيد ' + esc(String(m.roster_no || m.roster || '—')) + '</small></div>' +
        '<div class="mend"><button class="act" type="button" data-pick="' + esc(k) + '">' + (on ? 'مسجّل ✓' : 'سجّل') + '</button></div></div>';
    }).join('');
  }

  function loadRegMembers() {
    var sec = el('rsector').value;
    if (!sec) { say('rmsg', 'اختار قطاع الأول', false); return; }
    el('rload').disabled = true;
    api('/api/members?limit=60&sector=' + encodeURIComponent(sec)).then(function (j) {
      state.regMembers = j.rows || [];
      state.regPicked = {};
      renderRegList();
      say('rmsg', 'الأفراد: ' + num(state.regMembers.length), true);
    }).catch(function (e) {
      say('rmsg', e.message || 'مش قادر أجيب الأفراد', false);
    }).then(function () { el('rload').disabled = false; });
  }

  function saveReg() {
    var keys = Object.keys(state.regPicked);
    if (!state.regId) return;
    if (!keys.length) { say('rmsg', 'اختار فرد واحد على الأقل', false); return; }
    state.busy = true;
    el('rsave').disabled = true;
    var ok = 0, errs = [];
    keys.reduce(function (p, k) {
      return p.then(function () {
        return api('/api/act', { op: 'register', id: state.regId, key: k }).then(function (j) {
          ok++;
          state.acts = j.acts || state.acts;
        }).catch(function (e) { errs.push(e.message || 'خطأ'); });
      });
    }, Promise.resolve()).then(function () {
      say('rmsg', 'اتسجل ' + num(ok) + (errs.length ? ' · فشل ' + num(errs.length) + ': ' + errs[0] : ''), errs.length === 0);
      state.regPicked = {};
      renderActs();
      renderRegList();
    }).then(function () { state.busy = false; el('rsave').disabled = false; });
  }

  /* ---------- الشارات ---------- */
  function renderCatalog() {
    var cat = state.catalog || [];
    el('catalog').innerHTML = cat.length
      ? cat.map(function (c) { return '<span class="chip">' + esc(c.name) + '</span>'; }).join('')
      : '<span class="chip">مفيش شارات في الكتالوج</span>';
    el('bcat').innerHTML = cat.map(function (c) {
      return '<option value="' + esc(String(c.id)) + '">' + esc(c.name) + '</option>';
    }).join('');
  }

  function renderBadges() {
    var list = state.badges || [];
    el('bcount').textContent = num(list.length);
    el('meta').textContent = num((state.acts || []).length) + ' نشاط · ' + num(list.length) + ' شارة';
    if (!list.length) {
      el('blist').innerHTML = emptyBox('مفيش شارات ممنوحة لسه', 'اختار فرد وشارة وامنحها');
      return;
    }
    el('blist').innerHTML = list.slice(0, 40).map(function (b) {
      var del = state.canEdit ? '<div class="pacts"><button class="act" type="button" data-bdel="' + esc(String(b.id)) + '">حذف</button></div>' : '';
      return '<div class="pcard"><h3>' + esc(b.name || 'شارة') + '</h3>' +
        '<div class="prow"><span>الفرد</span><b>' + esc(b.member || b.key || '') + '</b></div>' +
        '<div class="prow"><span>التاريخ</span><b>' + esc(dayOf(b.ts)) + '</b></div>' +
        '<div class="prow"><span>منحها</span><b>' + esc(b.by || '—') + '</b></div>' + del + '</div>';
    }).join('');
  }

  function loadBadges() {
    return api('/api/badges').then(function (j) {
      state.badges = j.badges || [];
      state.catalog = j.catalog || [];
      renderCatalog();
      renderBadges();
    }).catch(function (e) {
      if (e.message === 'unauth') return;
      el('blist').innerHTML = emptyBox('حصلت مشكلة في تحميل الشارات', 'جرّب تحديث الصفحة');
    });
  }

  function addCatalogBadge() {
    var nm = (el('bname').value || '').trim();
    if (!nm) { say('bmsg', 'اكتب اسم الشارة', false); return; }
    api('/api/badges', { op: 'cat_add', name: nm }).then(function (j) {
      state.catalog = j.catalog || state.catalog;
      el('bname').value = '';
      renderCatalog();
      say('bmsg', 'اتضافت الشارة للكتالوج', true);
    }).catch(function (e) {
      if (e.status === 403) say('bmsg', 'مش من صلاحياتك تضيف شارة', false);
      else say('bmsg', e.message || 'مش قادر أضيف الشارة', false);
    });
  }

  function renderBadgeMembers() {
    if (!state.bMembers.length) {
      el('bmlist').innerHTML = emptyBox('مفيش أفراد في القطاع ده', 'اختار قطاع تاني');
      return;
    }
    el('bmlist').innerHTML = state.bMembers.map(function (m) {
      var k = keyOf(m);
      var on = state.bPicked === k;
      return '<div class="crow"><div class="mi"><b>' + esc(m.name || 'بدون اسم') + '</b>' +
        '<small>' + esc(m.sector || '') + ' · قيد ' + esc(String(m.roster_no || m.roster || '—')) + '</small></div>' +
        '<div class="mend"><button class="act" type="button" data-bpick="' + esc(k) + '">' + (on ? 'مختار ✓' : 'اختار') + '</button></div></div>';
    }).join('');
  }

  function loadBadgeMembers() {
    var sec = el('bsector').value;
    if (!sec) { say('bmsg', 'اختار قطاع الأول', false); return; }
    el('bload').disabled = true;
    api('/api/members?limit=60&sector=' + encodeURIComponent(sec)).then(function (j) {
      state.bMembers = j.rows || [];
      state.bPicked = '';
      renderBadgeMembers();
      say('bmsg', 'الأفراد: ' + num(state.bMembers.length), true);
    }).catch(function (e) {
      say('bmsg', e.message || 'مش قادر أجيب الأفراد', false);
    }).then(function () { el('bload').disabled = false; });
  }

  function grantBadge() {
    var key = state.bPicked;
    var cat = Number(el('bcat').value || 0);
    if (!key) { say('bmsg', 'اختار الفرد الأول', false); return; }
    if (!cat) { say('bmsg', 'اختار الشارة', false); return; }
    el('bgrant').disabled = true;
    api('/api/badges', { op: 'add', key: key, cat: cat }).then(function (j) {
      state.badges = j.badges || state.badges;
      say('bmsg', 'اتمنحت الشارة', true);
      renderBadges();
    }).catch(function (e) {
      if (e.status === 403) say('bmsg', 'مش من صلاحياتك تمنح شارة', false);
      else say('bmsg', e.message || 'مش قادر أمنح الشارة', false);
    }).then(function () { el('bgrant').disabled = false; });
  }

  function delBadge(id) {
    api('/api/badges', { op: 'del', id: Number(id) }).then(function (j) {
      state.badges = j.badges || [];
      renderBadges();
    }).catch(function (e) {
      if (e.status === 403) say('bmsg', 'مش من صلاحياتك تحذف شارة', false);
      else say('bmsg', e.message || 'مش قادر أحذف الشارة', false);
    });
  }

  /* ---------- التحميل والصلاحيات ---------- */
  function loadSectors() {
    return api('/api/data').then(function (d) {
      var secs = [];
      ((d && d.rows) || []).forEach(function (r) {
        var s = String((r && (r.sector || r.s || r.القطاع)) || '').trim();
        if (s && secs.indexOf(s) < 0) secs.push(s);
      });
      state.sectors = secs;
      var opts = secs.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('');
      el('rsector').innerHTML = opts;
      el('bsector').innerHTML = opts;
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
      el('count').textContent = '—';
      el('bcount').textContent = '—';
      el('list').innerHTML = emptyBox('الشاشة دي مش متاحة لدورك', 'كلّم قائد القطاع لو محتاج وصول للأنشطة', true);
      el('blist').innerHTML = '';
      el('badgecard').hidden = true;
      el('sech').style.display = 'none';
      el('bsech').style.display = 'none';
      return false;
    }
    el('newcard').hidden = !state.canEdit;
    el('bcfield').hidden = !state.canEdit;
    el('baddbtn').hidden = !state.canEdit;
    el('regwrap').hidden = true;
    if (!state.canEdit) {
      /* عرض فقط: بيشوف الأنشطة والشارات الممنوحة، ومفيش أي حقل كتابة ظاهر */
      el('rload').hidden = true;
      el('rsave').hidden = true;
      el('bgrantwrap').hidden = true;
      el('bcat').disabled = true;
    }
    return true;
  }

  function boot() {
    el('akind').addEventListener('change', function () {
      el('pricefield').hidden = el('akind').value !== 'معسكر';
    });
    el('addbtn').addEventListener('click', addAct);
    el('rload').addEventListener('click', loadRegMembers);
    el('rsave').addEventListener('click', saveReg);
    el('baddbtn').addEventListener('click', addCatalogBadge);
    el('bload').addEventListener('click', loadBadgeMembers);
    el('bgrant').addEventListener('click', grantBadge);

    el('list').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('list')) {
        if (n.getAttribute && (n.getAttribute('data-reg') || n.getAttribute('data-toggle') || n.getAttribute('data-del'))) { b = n; break; }
        n = n.parentNode;
      }
      if (!b) return;
      if (b.getAttribute('data-reg')) openReg(b.getAttribute('data-reg'));
      else if (b.getAttribute('data-toggle')) toggleAct(b.getAttribute('data-toggle'));
      else delAct(b.getAttribute('data-del'));
    });

    el('reglist').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('reglist')) { if (n.getAttribute && n.getAttribute('data-pick')) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      var k = b.getAttribute('data-pick');
      if (state.regPicked[k]) delete state.regPicked[k]; else state.regPicked[k] = 1;
      renderRegList();
    });

    el('bmlist').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('bmlist')) { if (n.getAttribute && n.getAttribute('data-bpick')) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      var k = b.getAttribute('data-bpick');
      state.bPicked = state.bPicked === k ? '' : k;
      renderBadgeMembers();
    });

    el('blist').addEventListener('click', function (e) {
      var n = e.target, b = null;
      while (n && n !== el('blist')) { if (n.getAttribute && n.getAttribute('data-bdel')) { b = n; break; } n = n.parentNode; }
      if (!b) return;
      delBadge(b.getAttribute('data-bdel'));
    });

    api('/api/me').then(function (me) {
      if (applyNav(me) === false) return;
      loadSectors();
      loadActs();
      loadBadges();
    }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
