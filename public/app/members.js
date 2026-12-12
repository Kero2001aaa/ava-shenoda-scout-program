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
    state.tab = p.get('tab') || 'members';
    state.id = p.get('id') || '';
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
    var v = Number(n);
    if (isNaN(v)) return '—';   // مش رقم (زي قيمة مش موجودة) — بنكتب شرطة مش «ليس رقمًا»
    return v.toLocaleString('ar-EG', { maximumFractionDigits: 0 });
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

  /* ===== ملف الفرد: قراءة مجمّعة من /api/card (فرد · فلوس · حضور · معسكر · عهدة · منصب · سجل) ===== */
  function moneySplit(m, moneyObj) {
    var prog = moneyObj && moneyObj.program ? moneyObj.program : null;
    var camp = moneyObj && moneyObj.camp ? moneyObj.camp : null;
    return { prog: prog, camp: camp };
  }

  function profileHtml(c) {
    var m = c.member || {};
    var mo = c.money || {};
    var mm = money(m);
    var att = c.att || {};
    var camp = c.camp || null;
    var pos = c.position || null;
    var fam = c.family || null;
    var audit = Array.isArray(c.audit) ? c.audit.slice(0, 5) : [];
    // الفصل من req_rows بتاعة السيرفر (sub = برنامج · act = معسكر) — نفس قاعدة القايمة.
    var progPaid = mm.sub.seen ? mm.sub.paid : null;
    var progDue = mm.sub.seen ? mm.sub.left : null;
    var campPaid = mm.act.seen ? mm.act.paid : null;
    var campDue = mm.act.seen ? mm.act.left : null;
    function line(k, v) { return '<div class="prow"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }
    var out = '';
    out += '<div class="phead"><a class="back" href="#tab=members">→ رجوع للقايمة</a>';
    out += '<h1>' + esc(m.name || '') + '</h1>';
    out += '<div class="psub">' + esc([m.sector, m.stage, m.roster_no ? 'قيد ' + num(m.roster_no) : ''].filter(Boolean).join(' · ')) + '</div></div>';

    out += '<div class="pcard"><h3>الفلوس</h3>';
    out += line('برنامج — مدفوع', progPaid == null ? '—' : num(progPaid) + ' ج');
    out += line('برنامج — باقي', progDue == null ? '—' : num(progDue) + ' ج');
    if (campDue != null || campPaid != null) {
      out += line('معسكر — مدفوع', campPaid == null ? '—' : num(campPaid) + ' ج');
      out += line('معسكر — باقي', campDue == null ? '—' : num(campDue) + ' ج');
    }
    out += '</div>';

    out += '<div class="pcard"><h3>الحضور</h3>';
    out += line('عدد الاجتماعات', num(att.meetings != null ? att.meetings : (Array.isArray(c.att_list) ? c.att_list.length : 0)));
    out += line('حضر', att.present == null ? '—' : num(att.present));
    out += line('غاب', att.absent == null ? '—' : num(att.absent));
    out += '</div>';

    if (camp) {
      out += '<div class="pcard"><h3>المعسكر</h3>' + line('الحالة', camp.registered ? 'مسجل' : 'مش مسجل') + '</div>';
    }
    if (pos) out += '<div class="pcard"><h3>المنصب</h3>' + line('المنصب', pos.title || pos.name || '—') + '</div>';
    if (fam && (fam.parents || fam.siblings)) {
      out += '<div class="pcard"><h3>الأسرة</h3>' + line('أخوات', String((fam.siblings || []).length)) + '</div>';
    }
    if (audit.length) {
      out += '<div class="pcard"><h3>آخر التعديلات</h3>';
      audit.forEach(function (a) { out += '<div class="prow small"><span>' + esc(a.field || a.what || '') + '</span><b>' + esc(String(a.after || '').slice(0, 24)) + '</b></div>'; });
      out += '</div>';
    }
    var editAct = state.canEdit ? '<a class="act" href="#tab=member&id=' + esc(m.id) + '&op=edit">تعديل</a>' : '';
    out += '<div class="pacts"><a class="act" href="#tab=finance&id=' + esc(m.id) + '">سجل دفعة</a>' +
           '<a class="act" href="#tab=attendance&id=' + esc(m.id) + '">شوف الحضور</a>' +
           editAct + '</div>';
    return out;
  }

  function showProfile(id) {
    var box = el('profile');
    if (!box) return;
    box.hidden = false;
    if (el('list')) el('list').hidden = true;
    if (el('more')) el('more').style.display = 'none';
    box.innerHTML = skeleton(3);
    Promise.all([
      api('/api/member?id=' + encodeURIComponent(id)),
      api('/api/card?id=' + encodeURIComponent(id)).catch(function () { return {}; })
    ]).then(function (res) {
      var c = res[1] || {};
      c.member = (res[0] && res[0].member) || c.member || {};
      c.audit = (res[0] && res[0].audit) || c.audit || [];
      box.innerHTML = profileHtml(c);
      if (el('count')) el('count').textContent = '';
    }).catch(function (e) {
      if (e && e.status === 403) { box.innerHTML = emptyBox('ملف الفرد مش متاح لدورك', 'كلّم قائد القطاع', true); return; }
      box.innerHTML = emptyBox('مش قادر أحمّل ملف الفرد', 'جرّب تاني');
    });
  }
  function hideProfile() {
    var box = el('profile');
    if (box) { box.hidden = true; box.innerHTML = ''; }
    if (el('list')) el('list').hidden = false;
  }


  /* ===== إضافة وتعديل فرد ===== */
  var FORM_FIELDS = [
    ['name', 'الاسم', 'text'],
    ['sector', 'القطاع', 'select-sector'],
    ['stage', 'المرحلة', 'select-stage'],
    ['roster_no', 'رقم القيد', 'text'],
    ['phone1', 'التليفون', 'text'],
    ['nid', 'الرقم القومي', 'text'],
    ['birth', 'تاريخ الميلاد', 'text'],
    ['notes', 'ملاحظات', 'text']
  ];

  function fieldHtml(f, val, errs, sectors) {
    var id = 'f_' + f[0];
    var label = '<label for="' + id + '">' + esc(f[1]) + '</label>';
    var input;
    if (f[2] === 'select-sector') {
      input = '<select id="' + id + '">' + sectors.map(function (s) {
        return '<option' + (s === val ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('') + '</select>';
    } else {
      input = '<input id="' + id + '" type="text" value="' + esc(val == null ? '' : val) + '" autocomplete="off">';
    }
    var err = errs && errs[f[0]] ? '<div class="ferr">' + esc(errs[f[0]]) + '</div>' : '';
    return '<div class="field' + (err ? ' bad' : '') + '">' + label + input + err + '</div>';
  }

  function formHtml(m, errs, sectors, isEdit) {
    var vals = m || {};
    var out = '<div class="phead"><a class="back" href="' + (isEdit && vals.id ? '#tab=member&id=' + esc(vals.id) : '#tab=members') + '">→ رجوع</a>' +
      '<h1>' + (isEdit ? 'تعديل بيانات الفرد' : 'إضافة فرد') + '</h1></div>';
    out += '<form id="mform" class="pcard">';
    FORM_FIELDS.forEach(function (f) {
      if (f[0] === 'stage') return; // بيتحسب من القطاع تحت
      out += fieldHtml(f, vals[f[0]], errs, sectors);
    });
    out += '<div id="formmsg" class="formmsg"></div>';
    out += '<button class="primary" type="submit">' + (isEdit ? 'حفظ التعديل' : 'إضافة الفرد') + '</button>';
    out += '</form>';
    return out;
  }

  function showForm(id, isEdit) {
    var box = el('profile');
    if (!box) return;
    box.hidden = false;
    if (el('list')) el('list').hidden = true;
    if (el('more')) el('more').style.display = 'none';
    box.innerHTML = skeleton(3);
    var sectors = (el('chips') ? Array.prototype.map.call(el('chips').querySelectorAll('.chip'), function (b) { return b.getAttribute('data-sector'); }).filter(Boolean) : []);
    var pMember = isEdit ? api('/api/member?id=' + encodeURIComponent(id)) : Promise.resolve({ member: {} });
    pMember.then(function (d) {
      var m = (d && d.member) || {};
      if (!sectors.length && m.sector) sectors = [m.sector];
      box.innerHTML = formHtml(m, null, sectors, isEdit);
      var form = el('mform');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var get = function (k) { var e = el('f_' + k); return e ? String(e.value || '').trim() : ''; };
        var body = {};
        FORM_FIELDS.forEach(function (f) { if (f[0] !== 'stage') body[f[0]] = get(f[0]); });
        if (body.roster_no === '') delete body.roster_no;
        if (isEdit) {
          // التعديل بيبعت الحقول اللي اتغيرت بس — السيرفر بيرفض أي حقل مش في MEMBER_FIELDS،
          // وإرسال كل الحقول كان بيرجّع «حقل مش مسموح» على حقول زي sector.
          var orig = m || {};
          var patchOnly = {};
          Object.keys(body).forEach(function (k) {
            var before = orig[k] == null ? '' : String(orig[k]).trim();
            if (String(body[k]) !== before) patchOnly[k] = body[k];
          });
          if (!Object.keys(patchOnly).length) {
            var msg0 = el('formmsg');
            msg0.className = 'formmsg'; msg0.textContent = 'مفيش حاجة اتغيرت';
            return;
          }
          body = patchOnly;
        }
        var msg = el('formmsg');
        msg.className = 'formmsg'; msg.textContent = 'بتحفظ…';
        var url, payload;
        if (isEdit) {
          url = '/api/member/edit';
          // مفتاح الفرد في السيرفر هو k (قطاع|قيد). لو ناقص بنبنيه من القطاع والقيد.
          var mkey = m.k || (m.sector && m.roster_no != null ? (m.sector + '|' + m.roster_no) : '');
          payload = { keys: [mkey], patch: body };
        } else {
          url = '/api/member/add';
          payload = body;
        }
        fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', Accept: 'application/json' },
          credentials: 'same-origin', body: JSON.stringify(payload) })
          .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
          .then(function (res) {
            if (res.s === 200 && res.j && res.j.ok !== false) {
              msg.className = 'formmsg ok';
              msg.textContent = isEdit ? 'اتحفظ' : 'اتضاف';
              var nid = (res.j && (res.j.id || (res.j.member && res.j.member.id))) || m.id;
              setTimeout(function () { location.hash = nid ? ('#tab=member&id=' + nid) : '#tab=members'; }, 500);
              return;
            }
            if (res.s === 403) {
              msg.className = 'formmsg bad';
              // مفيش مسار طلب تعديل في السيرفر لسه (بيخص خطوة «التجميد والطلبات»)، فالكلام بيقول الحقيقة
              // من غير ما يوعد بمسار مش موجود.
              msg.textContent = 'التعديل المباشر مش متاح لدورك — كلّم قائد القطاع';
              return;
            }
            var errs = (res.j && res.j.errors) || {};
            msg.className = 'formmsg bad';
            msg.textContent = (res.j && res.j.error) || 'فيه حقول محتاجة تصحيح';
            Object.keys(errs).forEach(function (k) {
              var e = el('f_' + k);
              if (e && e.parentNode) {
                e.parentNode.classList.add('bad');
                if (!e.parentNode.querySelector('.ferr')) {
                  var d = document.createElement('div'); d.className = 'ferr'; d.textContent = errs[k];
                  e.parentNode.appendChild(d);
                }
              }
            });
          })
          .catch(function () { msg.className = 'formmsg bad'; msg.textContent = 'مش قادر أحفظ — جرّب تاني'; });
      });
    }).catch(function () { box.innerHTML = emptyBox('مش قادر أفتح الفورم', 'جرّب تاني'); });
  }

  function route() {
    parseHash();
    var p2 = new URLSearchParams(location.hash.slice(1));
    var op = p2.get('op') || '';
    if (state.tab === 'member' && op === 'add') { showForm('', false); return; }
    if (state.tab === 'member' && op === 'edit' && state.id) { showForm(state.id, true); return; }
    if (state.tab === 'member' && state.id) showProfile(state.id);
    else { hideProfile(); load(true); }
  }

  /* ===== التنقل حسب الصلاحية =====
     قاعدتين: (١) التاب بيظهر بس لو الدور قادر يفتحه *و* الشاشة بتاعته موجودة — ممنوع زرار بيروح لشاشة مش مبنية.
     (٢) أي أداة جوه الشاشة (بحث، فلاتر، إضافة، تعديل) بتخضع لنفس الصلاحية: عرض = view، إضافة/تعديل = edit، فلوس = money. */
  /* قيمة الصلاحية في السيرفر: 'view' أو 'edit' (أي حاجة تانية = مفيش). الواجهة لازم تمشي على نفس القاعدة عشان متعرضش تاب السيرفر بيرفضه. */
  function capOk(cap, perms, isMaster) {
    if (isMaster) return true;
    var v = perms[cap];
    if (cap === 'edit') return v === 'edit';
    return v === 'view' || v === 'edit';
  }

  function applyNav(me) {
    var perms = (me && me.perms) || {};
    var isMaster = me && me.kind === 'master';
    var canView = capOk('view', perms, isMaster);
    var canEdit = capOk('edit', perms, isMaster);
    state.canMembers = canView;
    state.canEdit = canEdit;

    var hiddenTabs = 0;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (a) {
      var cap = a.getAttribute('data-cap');
      var built = a.getAttribute('data-built') !== '0';
      var ok = built && (!cap || capOk(cap, perms, isMaster));
      a.style.display = ok ? '' : 'none';
      if (!ok) hiddenTabs++;
    });

    // أي عنصر لشاشة مش مبنية بيتشال (زي جرس التنبيهات) — ممنوع زرار بيروح لشاشة مش موجودة
    Array.prototype.forEach.call(document.querySelectorAll('[data-built="0"]'), function (b) {
      b.style.display = 'none';
    });

    // أزرار الشاشة (إضافة فرد = edit) — التابات مستثناة لأنها اتظبطت فوق
    Array.prototype.forEach.call(document.querySelectorAll('a[data-cap]:not(.tab),button[data-cap]'), function (b) {
      b.style.display = capOk(b.getAttribute('data-cap'), perms, isMaster) ? '' : 'none';
    });

    // أدوات العرض (بحث، فلاتر، عدّاد النتيجة) مش بتظهر لدور مالوش عرض
    if (!canView) {
      ['searchbar', 'chips', 'filterrow', 'sech'].forEach(function (id) {
        var n = el(id);
        if (n) n.style.display = 'none';
      });
    }

    var box = el('rolechip');
    if (box && me) {
      box.textContent = (me.name || me.user || '') + (me.role ? ' · ' + me.role : '');
      box.hidden = false;
    }
    return hiddenTabs;
  }

  function boot() {
    parseHash();
    // ممنوع نكتب فوق الـhash لو الرابط جاي على ملف فرد — كان بيمسح #tab=member&id=...
    if (!(state.tab === 'member' && state.id)) pushHash(true);
    window.addEventListener('popstate', function () { syncInputs(); renderStageOptions(); route(); });
    window.addEventListener('hashchange', function () { syncInputs(); renderStageOptions(); route(); });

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

    api('/api/me').then(applyNav).catch(function () {});
    /* شرائح القطاعات لازم تبان لكل الأدوار: /api/summary محتاج صلاحية فلوس،
       فلو الدور مالوش صلاحية بنبني الشرائح من /api/data (مفتوح لكل الأدوار) بعدّاد بسيط. */
    api('/api/summary').then(renderChips).catch(function (e) {
      if (e && e.status === 403) {
        api('/api/data').then(function (d) {
          var map = {}, order = [];
          ((d && d.rows) || []).forEach(function (r) {
            var sec = String((r && (r.sector || r.s)) || '').trim();
            if (!sec) return;
            if (map[sec] == null) { map[sec] = 0; order.push(sec); }
            map[sec]++;
          });
          renderChips({ sectors: order.map(function (sec) { return { sector: sec, n: map[sec] }; }) });
        }).catch(function () { if (el('chips')) el('chips').innerHTML = ''; });
      } else if (el('chips')) el('chips').innerHTML = '';
    });
    api('/api/data').then(function (d) { buildStages(d.rows); renderStageOptions(); })
      .catch(function () { renderStageOptions(); });
    if (state.tab === 'member' && state.id) route();
    else load(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
