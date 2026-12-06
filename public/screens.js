// الشاشات — كل واحدة بترسم جوه #page
const SCREENS = {};

// ================= ١. المجموعة (الرئيسية) =================
SCREENS.home = function (root) {
  // هيكل فاضي لحد ما البيانات الحقيقية توصل — مفيش أرقام أو أسماء مخترعة
  root.innerHTML = `
  <div class="stats">
    <div class="stat brand"><div class="v">…</div><div class="l">عضو</div></div>
    <div class="stat ok"><div class="v">…</div><div class="l">دفعوا</div></div>
    <div class="stat bad"><div class="v">…</div><div class="l">متأخر</div></div>
    <div class="stat"><div class="v">…</div><div class="l">الخزنة</div></div>
  </div>
  <div id="alarms"></div>
  <div class="card"><div class="empty">بيحمّل البيانات…</div></div>`;
  renderAlarms();
};

// الطبقة 7 — الإنذارات: كل سطر نقطة دخول بتوّدي على الشاشة مفلترة. أعداد بس.
function renderAlarms() {
  const box = $('#alarms');
  if (!box || !window.Alarms) return;
  const items = Alarms.all();
  box.innerHTML = `
  <div class="card" style="margin-top:10px">
    <div class="cardhead"><b>محتاج انتباهك</b><span class="hint">${esc(Ctx.label())}</span></div>
    ${items.map((a) => `
      <button class="alarmrow ${a.level}" data-alarm="${a.id}" style="width:100%;text-align:start">
        <span class="av">${esc(a.icon)}</span>
        <span class="grow"><b>${esc(a.title)}</b><span class="hint" style="display:block">${esc(a.sub)}</span></span>
        <span class="chip ${a.level === 'warn' ? 'on' : ''}">${ar(a.count)}</span>
      </button>`).join('')}
  </div>`;
  $$('[data-alarm]', box).forEach((b) => (b.onclick = () => {
    const a = items.find((x) => x.id === b.dataset.alarm);
    Alarms.open(a);
  }));
}

// ================= ٢. الأعضاء =================
const MEMF = { sec: 'all', q: '' };

SCREENS.members = function (root) {
  const lv = viewerLevels();
  const canSeePrivate = lv.people === 'free';
  const q = MEMF.q.trim();
  let list = DB.members.filter((m) => (MEMF.sec === 'all' || m.section === MEMF.sec) && (!q || m.name.includes(q) || m.phone.includes(q)));
  const total = list.length;
  const shown = list.slice(0, 60);

  root.innerHTML = `
  <div class="toolbar">
    <input id="mq" placeholder="ابحث بالاسم أو التليفون…" value="${esc(MEMF.q)}">
  </div>
  <div class="chips" style="margin-bottom:10px">
    <button class="chip ${MEMF.sec === 'all' ? 'on' : ''}" data-f="all">الكل <b>${ar(DB.members.length)}</b></button>
    ${DB.sections.map((s) => `<button class="chip ${MEMF.sec === s.id ? 'on' : ''}" data-f="${s.id}">${esc(s.name)} <b>${ar(DB.members.filter((m) => m.section === s.id).length)}</b></button>`).join('')}
  </div>

  <div class="mlist">
    <div class="mhead"><span>الاسم والمرحلة</span><span style="text-align:center">المدفوع</span><span style="text-align:center">الباقي</span></div>
    ${shown.map((m) => `<button class="mrow2" data-m="${m.id}">
      <span class="who3"><span class="av">${esc(initials(m.name))}</span>
        <span style="min-width:0"><span class="nm">${esc(m.name)}</span><span class="gd">${esc(section(m.section).name)} · ${esc(m.grade)}</span></span>
      </span>
      <span class="num">${money(m.paid)}</span>
      <span class="num ${m.left ? '' : 'zero'}">${m.left ? money(m.left) : '✓'}</span>
    </button>`).join('') || '<div class="empty">مفيش نتايج</div>'}
  </div>
  <div class="hint" style="text-align:center;margin-top:10px">
    ${ar(total)} عضو${total > 60 ? ' — بيظهر أول ' + ar(60) : ''} · اضغط على أي اسم يفتح ملفه
  </div>`;

  $('#mq').oninput = (e) => {
    MEMF.q = e.target.value;
    const t = total; // placeholder
    SCREENS.members(root);
    const el = $('#mq'); el.focus(); el.setSelectionRange(el.value.length, el.value.length);
  };
  $$('[data-f]', root).forEach((b) => (b.onclick = () => {
    MEMF.sec = b.dataset.f;
    MEMF.q = '';
    Ctx.set(b.dataset.f, { route: false });
    Router.set({ sector: b.dataset.f === 'all' ? '' : b.dataset.f });
    SCREENS.members(root);
  }));
  $$('[data-m]', root).forEach((b) => (b.onclick = () => openMember(b.dataset.m, canSeePrivate)));
};

function openMember(id, canSeePrivate) {
  const m = DB.members.find((x) => x.id === id);
  if (!m) return;
  if (window.Router && !routing) Router.set({ id: id });
  const rows = [
    ['القطاع', section(m.section).name],
    ['المرحلة', m.grade],
    ['التليفون', m.phone],
    ['المطلوب', money(m.due) + ' جنيه'],
    ['المدفوع', money(m.paid) + ' جنيه'],
    ['الباقي', m.left ? money(m.left) + ' جنيه' : 'خلص'],
  ];
  if (canSeePrivate) {
    rows.push(['ملاحظات طبية', m.health || '—']);
    rows.push(['الرقم القومي', m.nid]);
  }
  modal(m.name, `رقم ${ar(m.serial)} في شيت ${section(m.section).name}`,
    rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') +
    (canSeePrivate ? '' : `<div class="notice" style="margin-top:10px">الملاحظات الطبية والرقم القومي مخفيين عن صلاحيتك (${esc(viewerName())}) — بيظهروا للأدمن وقائد قطاع الشخص بس.</div>`),
    [{ label: 'إغلاق', cls: 'btn ghost' }]);
}

// ================= ٣. الفلوس =================
let MON = { tab: 'ledger' };


// ================= ٤. الهيكل التنظيمي =================
const KIND_LABEL = { leader: 'قائد المجموعة', deputy: 'نائب', admin: 'إدارة', official: 'مسؤول', assistant: 'مساعد' };
const TITLE_KIND = { t_leader: 'leader', t_deputy: 'deputy', t_lead: 'lead', t_vice: 'vice', t_official: 'official', t_assistant: 'assistant' };
let ORG_VIEW = 'cards';
const ORG_OPEN = new Set(['n0']);

function titlesSorted() { return DB.titles.slice().sort((a, b) => a.rank - b.rank); }
function titleOf(n) {
  const t = n.title && DB.titles.find((x) => x.id === n.title);
  if (t) return t;
  const byKind = { leader: 't_leader', deputy: 't_deputy', lead: 't_lead', vice: 't_vice', official: 't_official', assistant: 't_assistant' };
  return DB.titles.find((x) => x.id === byKind[n.kind]) || { id: 'x', name: KIND_LABEL[n.kind] || n.kind, rank: 99 };
}
function rankOf(n) { return titleOf(n).rank; }
function normalizeRanks() { titlesSorted().forEach((t, i) => (t.rank = i + 1)); }
function titlesUsing(id) { return DB.nodes.filter((n) => titleOf(n).id === id); }
function deptOf(n) { return n && n.dept ? admin(n.dept) : null; }
function deptUsing(id) { return DB.nodes.filter((n) => n.dept === id); }
function nodeDepth(id) { let d = 0, n = DB.nodes.find((x) => x.id === id); while (n && n.parent) { d++; n = DB.nodes.find((x) => x.id === n.parent); } return d; }
function nodeLabel(n) {
  const t = titleOf(n), d = deptOf(n);
  if (n.person) return '';
  return t.name + (d ? ' — ' + d.name : '');
}
function personLabel(n) { return (window.STRUCT && n && n.person) ? String(n.person) : 'منصب فاضي'; }
function nodeType(n) {
  if (!n.parent) return 'المجموعة';
  if (n.dept) return 'إدارة';
  return 'منصب';
}

(window.ORG_PARTS = window.ORG_PARTS || {}).lead = function (root) {
  if (!DB.nodes || !DB.nodes.length) {
    root.innerHTML = '<div class="card"><div class="empty">الهيكل فاضي — مفيش مناصب لسه. ارفع ملف Excel من «استيراد الهيكل من ملف Excel» فوق، والمناصب والأسماء هتظهر هنا.</div></div>';
    return;
  }
  const kids = (id) => DB.nodes.filter((n) => n.parent === id).sort((a, b) => rankOf(a) - rankOf(b));
  const rootNode = DB.nodes.find((n) => !n.parent);
  const depts = DB.admins.filter((a) => deptUsing(a.id).length);
  const peopleN = DB.nodes.filter((n) => n.person).length;

  const cardsHtml = `
  <div class="card">
    <div class="row between" style="margin-bottom:8px">
      <b style="font-size:13.5px">القيادة</b>
      <span class="hint">${ar(DB.nodes.length)} منصب</span>
    </div>
    <div class="orgcard" style="margin:0;box-shadow:none;border:1px solid var(--line)">
      <div class="row between">
        <div><div class="t1">${esc(personLabel(rootNode))}</div>
          <div class="t2">${esc(titleOf(rootNode).name)} · ${ar(kids(rootNode.id).length)} فرع تحته</div></div>
        <span class="chip read">المجموعة</span>
      </div>
    </div>
    ${kids(rootNode.id).filter((n) => !n.dept).map((n) => `<div class="pitem">
      <span class="av sm">${esc('؟')}</span>
      <span class="grow"><b style="font-size:13px">${esc(personLabel(n))}</b>
        <span class="hint" style="display:block">${esc(titleOf(n).name)}</span></span>
      <button class="dots" data-dots="${n.id}">⋮</button>
    </div>`).join('')}
  </div>

  <div class="row between" style="margin:2px 4px 8px">
    <b style="font-size:13.5px">الإدارات</b>
    <button class="btn ghost sm" id="addDept">+ إدارة</button>
  </div>
  <div class="grid2" style="margin-bottom:12px">
    ${depts.map((a) => {
      const nodes = deptUsing(a.id).sort((x, y) => rankOf(x) - rankOf(y));
      const head = nodes[0];
      const who = nodes.find((n) => n.person);
      return `<button class="sec" data-dept="${a.id}">
        <div class="sec-h"><span class="dot" style="background:${a.color || '#16237C'}"></span><span class="sec-n">${esc(a.name)}</span><span class="sec-c">${ar(nodes.length)}</span></div>
        <div class="sec-l">${esc(who ? personLabel(who) : 'منصب فاضي')}</div>
        <div class="sec-l">${esc(head ? titleOf(head).name : '—')}${nodes.length > 1 ? ' · ' + ar(nodes.length) + ' منصب' : ''}</div>
      </button>`;
    }).join('') || '<div class="empty">مفيش إدارات</div>'}
  </div>
  <div class="hint" style="text-align:center;margin-bottom:12px">${ar(DB.admins.length)} إدارة · ${ar(DB.titles.length)} مسمى · ${ar(peopleN)} شخص على مناصب</div>`;

  const rows = DB.nodes.map((n) => ({ n, t: titleOf(n), d: deptOf(n), parent: DB.nodes.find((x) => x.id === n.parent) }));

  const tableHtml = `
  <div class="tbl-wrap">
    <table class="ftable">
      <tr><th>المسمى / الاسم</th><th>النوع</th><th>الإدارة</th><th></th></tr>
      ${rows.map(({ n, t, d, parent }) => `<tr>
        <td><div class="nm2">${esc(personLabel(n))}</div>
          <div class="ty">${ar(t.rank)}. ${esc(t.name)}${parent ? ' ↑' + ar(titleOf(parent).rank) : ''}</div></td>
        <td><span class="chip ${nodeType(n) === 'إدارة' ? 'read' : nodeType(n) === 'المجموعة' ? 'on' : ''}">${esc(nodeType(n))}</span></td>
        <td class="ty">${esc(d ? d.name : '—')}</td>
        <td><button class="dots" data-dots="${n.id}">⋮</button></td>
      </tr>`).join('')}
    </table>
  </div>
  <div class="hint" style="text-align:center;margin-top:10px">↑ المنصب الأعلى منه · نفس البيانات كجدول: أسرع في القراءة على الكمبيوتر</div>`;

  root.innerHTML = `
  <div class="seg">
    <button class="${ORG_VIEW === 'cards' ? 'on' : ''}" data-ov="cards">كروت</button>
    <button class="${ORG_VIEW === 'table' ? 'on' : ''}" data-ov="table">جدول</button>
  </div>
  ${ORG_VIEW === 'cards' ? cardsHtml : tableHtml}
  <div class="card flat" style="margin-top:12px">
    <div class="row between">
      <b style="font-size:13px">المسميات</b>
      <button class="btn ghost sm" id="goTitles">سلم المسميات ‹</button>
    </div>
    <div class="hint" style="margin-top:6px">المسمى رتبة من السلم (قائد المجموعة ← … ← مساعد)، والإدارة فرع بيتعلّق بالمنصب جنبه. حاجتين منفصلتين.</div>
  </div>`;

  $$('[data-ov]', root).forEach((b) => (b.onclick = () => { ORG_VIEW = b.dataset.ov; SCREENS.org(root); }));
  $$('[data-dept]', root).forEach((b) => (b.onclick = () => openDept(b.dataset.dept, root)));
  $$('[data-dots]', root).forEach((b) => (b.onclick = () => nodeMenu(b.dataset.dots, root)));
  if ($('#addDept')) $('#addDept').onclick = () => addDept(root);
  if ($('#goTitles')) $('#goTitles').onclick = () => go('titles');
  setActionBar(`<button class="btn ghost" id="barTitles">سلم المسميات</button><button class="btn gold" id="barAddDept">+ إدارة</button>`);
  if ($('#barAddDept')) $('#barAddDept').onclick = () => addDept(root);
  if ($('#barTitles')) $('#barTitles').onclick = () => go('titles');
};

function nodeMenu(id, root) {
  const n = DB.nodes.find((x) => x.id === id);
  if (!n) return;
  modal(nodeLabel(n), `${titleOf(n).name}${deptOf(n) ? ' · ' + deptOf(n).name : ''}${n.parent ? '' : ' · المنصب الأساسي'}`,
    `<div class="mrows">
      <button class="btn ghost wide" id="nmAdd">+ مستوى تحت المنصب</button>
      <button class="btn ghost wide" id="nmMove">نقل شخص على المنصب</button>
      ${n.parent ? '<button class="btn danger wide" id="nmDel">حذف المنصب</button>' : ''}
    </div>`,
    [{ label: 'إغلاق', cls: 'btn ghost' }]);
  $('#nmAdd').onclick = () => { closeModal(); addLevel(id, root); };
  $('#nmMove').onclick = () => { closeModal(); movePerson(id, root); };
  if ($('#nmDel')) $('#nmDel').onclick = () => { closeModal(); delNode(id, root); };
}

function addLevel(parentId, root) {
  const parent = DB.nodes.find((n) => n.id === parentId) || {};
  const pr = rankOf(parent);
  const ts = titlesSorted();
  const below = ts.filter((t) => t.rank > pr);
  const opts = below.length ? below : ts;
  const posOf = (pid) => DB.nodes.filter((x) => x.person === pid).length;
  modal('إضافة مستوى تحت: ' + nodeLabel(parent), 'المسمى من سلم المسميات، والإدارة اختيارية وبتتوارث من الأب لو سبتها',
    `<select id="mk">${opts.map((t) => `<option value="${t.id}">${t.rank}. ${esc(t.name)}</option>`).join('')}</select>
     <select id="md" style="margin-top:8px"><option value="">بدون إدارة</option>${DB.admins.map((a) => `<option value="${a.id}" ${a.id === parent.dept ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
     <select id="mp" style="margin-top:8px"><option value="">بدون شخص</option>${DB.people.map((p) => `<option value="${p.id}">${esc(p.name)} — ${esc(p.sector)}${posOf(p.id) ? ' · عنده ' + posOf(p.id) + ' منصب' : ''}</option>`).join('')}</select>`,
    [{ label: 'إلغاء', cls: 'btn ghost' }, {
      label: 'أضف', cls: 'btn gold', onClick: (m) => {
        const tt = DB.titles.find((x) => x.id === $('#mk', m).value) || ts[0];
        const did = $('#md', m).value, pid = $('#mp', m).value;
        const node = { id: 'n' + Date.now(), parent: parentId, title: tt.id, kind: TITLE_KIND[tt.id] || 'official' };
        if (did) node.dept = did;
        if (pid) node.person = pid;
        DB.nodes.push(node);
        toast('اتضاف: ' + tt.name + (did ? ' — ' + admin(did).name : ''), 'ok');
        SCREENS.org(root);
      }
    }]);
}

function movePerson(targetId, root) {
  const node = DB.nodes.find((n) => n.id === targetId);
  modal('نقل شخص إلى: ' + nodeLabel(node), 'النقل بيتسجل في السجل بتاريخه',
    `<select id="mvP">${DB.people.map((p) => `<option value="${p.id}">${esc(p.name)} — ${esc(p.sector)}</option>`).join('')}</select>`,
    [{ label: 'إلغاء', cls: 'btn ghost' }, {
      label: 'انقل', cls: 'btn', onClick: (m) => {
        node.person = $('#mvP', m).value;
        toast('اتنقل المنصب إلى ' + nodeLabel(node), 'ok');
        SCREENS.org(root);
      }
    }]);
}

function delNode(id, root) {
  const n = DB.nodes.find((x) => x.id === id);
  const inside = DB.nodes.filter((x) => x.parent === id);
  if (!n.parent) return toast('مينفعش تحذف قائد المجموعة', 'bad');
  if (inside.length) {
    return modal('مرفوض: المنصب فيها ناس', `مش هينفع نحذف «${esc(nodeLabel(n))}» وفيه ${ar(inside.length)} تحتها. انقلهم الأول.`,
      '<div class="notice bad">الحذف اترفض — مفيش أي حاجة اتغيرت.</div>', [{ label: 'تمام', cls: 'btn' }]);
  }
  modal('حذف: ' + nodeLabel(n), 'الحذف بيتسجل في السجل',
    '<div class="notice bad">مفيش رجوع بعد الحذف.</div>',
    [{ label: 'إلغاء', cls: 'btn ghost' }, {
      label: 'احذف', cls: 'btn danger', onClick: () => {
        DB.nodes.splice(DB.nodes.indexOf(n), 1);
        toast('اتحذفت: ' + nodeLabel(n), 'ok'); SCREENS.org(root);
      }
    }]);
}

function addDept(root) {
  modal('إدارة جديدة', 'الإدارة بتتضاف كفرع تحت قائد المجموعة بمسمى «قائد»، والمسمى من السلم.',
    '<input id="ndn" placeholder="اسم الإدارة (مثلاً: المالية)">',
    [{ label: 'إلغاء', cls: 'btn ghost' }, {
      label: 'أضف', cls: 'btn gold', onClick: (m) => {
        const v = $('#ndn', m).value.trim();
        if (v.length < 2) { toast('اسم الإدارة قصير', 'bad'); return false; }
        const id = 'ad' + Date.now();
        DB.admins.push({ id, name: v, icon: '•' });
        const rootNode = DB.nodes.find((n) => !n.parent);
        DB.nodes.push({ id: 'n' + Date.now(), parent: rootNode.id, title: 't_lead', kind: 'lead', dept: id });
        toast('اتضافت إدارة: ' + v, 'ok'); SCREENS.org(root);
      }
    }]);
}

function openDept(id, root) {
  const a = admin(id);
  const nodes = deptUsing(id);
  modal('إدارة: ' + a.name, nodes.length ? `${ar(nodes.length)} منصب في الإدارة دي` : 'مش مستخدمة في أي منصب',
    `<input id="dn" value="${esc(a.name)}">
     <div style="margin-top:10px">${nodes.map((n) => `<div class="pitem"><span class="av sm">${esc('؟')}</span>
       <span class="grow"><b style="font-size:13px">${esc('منصب فاضي')}</b><span class="hint" style="display:block">${esc(titleOf(n).name)}</span></span></div>`).join('')}</div>`,
    [{ label: 'إلغاء', cls: 'btn ghost' }, {
      label: 'احفظ الاسم', cls: 'btn', onClick: (m) => {
        const v = $('#dn', m).value.trim();
        if (v.length < 2) { toast('اسم الإدارة قصير', 'bad'); return false; }
        a.name = v; toast('اتسمّت: ' + v, 'ok'); SCREENS.org(root);
      }
    }]);
}

// ================= ٥. المسميات =================
(window.ORG_PARTS = window.ORG_PARTS || {}).titles = function (root) {
  const draw = () => {
    const list = titlesSorted();
    root.innerHTML = `
    <div class="card">
      <div class="row between">
        <div><b style="font-size:13.5px">سلم المسميات</b><div class="sub">قائد المجموعة ← نائب المجموعة ← قائد ← نائب ← مسؤول ← مساعد. رتب بس، مفيش إدارات.</div></div>
        <button class="btn gold sm" id="addTitle">+ مسمى</button>
      </div>
      <div style="margin-top:10px">
        ${list.map((t, i) => {
          const used = titlesUsing(t.id).length;
          return `<div class="pitem" draggable="true" data-t="${t.id}">
            <span class="av sm">${ar(i + 1)}</span>
            <span class="grow" data-rename="${t.id}" style="cursor:pointer"><b style="font-size:13px">${esc(t.name)}</b>
              <span class="hint" style="display:block">${used ? ar(used) + ' منصب' : 'مش مستخدم'}</span></span>
            <button class="btn sm ghost" data-up="${t.id}" ${i === 0 ? 'disabled' : ''}>▲</button>
            <button class="btn sm ghost" data-down="${t.id}" ${i === list.length - 1 ? 'disabled' : ''}>▼</button>
            <button class="btn sm danger" data-deltitle="${t.id}">✕</button>
          </div>`;
        }).join('')}
      </div>
      <div class="notice" style="margin-top:10px">المسميات المستخدمة مش بتتحذف. الترتيب هنا هو ترتيب الشجرة.</div>
    </div>
    <div class="card flat">
      <b style="font-size:13px">المسمى ≠ الإدارة</b>
      <div class="hint" style="margin-top:6px">المسمى رتبة من السلم ده. الإدارة (المالية، السكرتارية، القطاعات…) فرع بيتعلّق بالمنصب جنب مسمّاها — يعني منصب واحدة ممكن تكون «قائد» وإدارتها «المالية».</div>
      <button class="btn ghost sm" id="goTree" style="margin-top:10px">افتح الهيكل ‹</button>
    </div>`;
    bind();
  };

  const moveTitle = (id, dir) => {
    const arr = titlesSorted();
    const i = arr.findIndex((t) => t.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    arr.forEach((t, k) => (t.rank = k + 1));
    toast('اتغيّر الترتيب: ' + arr[j].name + ' بقى رقم ' + ar(arr[j].rank), 'ok');
    draw();
  };

  function bind() {
    $$('[data-up]', root).forEach((b) => (b.onclick = () => moveTitle(b.dataset.up, -1)));
    $$('[data-down]', root).forEach((b) => (b.onclick = () => moveTitle(b.dataset.down, 1)));
    $$('[data-rename]', root).forEach((b) => (b.onclick = () => {
      const t = DB.titles.find((x) => x.id === b.dataset.rename);
      modal('تسمية: ' + t.name, 'الاسم الجديد بيتطبق على كل العقد اللي بالمسمى ده', `<input id="tn" value="${esc(t.name)}">`,
        [{ label: 'إلغاء', cls: 'btn ghost' }, {
          label: 'احفظ', cls: 'btn', onClick: (m) => {
            const v = $('#tn', m).value.trim();
            if (v.length < 2) { toast('الاسم قصير', 'bad'); return false; }
            t.name = v; toast('اتسمّى: ' + v, 'ok'); draw();
          }
        }]);
    }));
    $$('[data-deltitle]', root).forEach((b) => (b.onclick = () => {
      const t = DB.titles.find((x) => x.id === b.dataset.deltitle);
      const used = titlesUsing(t.id);
      if (used.length) return modal('مرفوض: المسمى مستخدم', `«${esc(t.name)}» مستخدم في ${ar(used.length)} منصب. غيّر مسمّاهم الأول.`,
        '<div class="notice bad">الحذف اترفض — مفيش أي حاجة اتغيرت.</div>', [{ label: 'تمام', cls: 'btn' }]);
      modal('حذف مسمى: ' + t.name, 'المسمى مش مستخدم في أي منصب', '<div class="notice bad">مفيش رجوع بعد الحذف.</div>',
        [{ label: 'إلغاء', cls: 'btn ghost' }, {
          label: 'احذف', cls: 'btn danger', onClick: () => {
            DB.titles = DB.titles.filter((x) => x.id !== t.id); normalizeRanks(); toast('اتحذف المسمى', 'ok'); draw();
          }
        }]);
    }));
    $('#goTree').onclick = () => go('org');
    $('#addTitle').onclick = () => {
      modal('مسمى جديد', 'بيتضاف آخر السلم — بعد كده حرّكه لفوق أو تحت', '<input id="ntn" placeholder="اسم المسمى">',
        [{ label: 'إلغاء', cls: 'btn ghost' }, {
          label: 'أضف', cls: 'btn', onClick: (m) => {
            const v = $('#ntn', m).value.trim();
            if (v.length < 2) { toast('اكتب اسم المسمى', 'bad'); return false; }
            DB.titles.push({ id: 't' + Date.now(), name: v, rank: DB.titles.length + 1 });
            normalizeRanks(); toast('اتضاف: ' + v, 'ok'); draw();
          }
        }]);
    };
    let dragId = null;
    $$('.pitem[draggable]', root).forEach((row) => {
      row.ondragstart = () => { dragId = row.dataset.t; };
      row.ondragover = (e) => e.preventDefault();
      row.ondrop = (e) => {
        e.preventDefault();
        const target = row.dataset.t;
        if (!dragId || dragId === target) return;
        const arr = titlesSorted().filter((t) => t.id !== dragId);
        const moving = DB.titles.find((t) => t.id === dragId);
        arr.splice(arr.findIndex((t) => t.id === target), 0, moving);
        arr.forEach((t, k) => (t.rank = k + 1));
        toast('اتغيّر الترتيب: ' + moving.name + ' بقى رقم ' + ar(moving.rank), 'ok');
        draw();
      };
    });
  }
  draw();
};

// ================= ٦. القواعد والصلاحيات =================
SCREENS.sheets = function (root) {
  const lv = viewerLevels();
  const hide = sheetHidden();
  const canEdit = lv.sheets === 'free';
  const needReq = lv.sheets === 'request';
  const mems = DB.memberships.filter((m) => m.person === VIEW.person);

  root.innerHTML = `
  <div class="card">
    <div class="row between">
      <b style="font-size:13.5px">شيت «${esc(DB.sheet.name)}»</b>
      <span class="chip ${lv.sheets}">${levelLabel(lv.sheets)}</span>
    </div>
    <div class="sub" style="margin:4px 0 8px">نفس الشيت زي ما هو، بس الأعمدة اللي مش من حقك بتختفي. التعديل: معاينة ← تنفيذ ← تراجع.</div>
    <div class="row">
      <select id="vwP" class="grow">${DB.people.filter((p) => memsOf(p.id).length).map((p) => `<option value="${p.id}" ${p.id === VIEW.person ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <select id="vwA" class="grow">${mems.map((m) => `<option value="${m.admin}" ${m.admin === VIEW.admin ? 'selected' : ''}>${esc(admin(m.admin).name)}</option>`).join('')}</select>
    </div>
    <div class="notice" style="margin-top:10px">بتشوف كـ <b>${esc(person(VIEW.person).name)}</b> في <b>${esc(admin(VIEW.admin).name)}</b>${hide.length ? ` — أعمدة مخفية: <b>${hide.map((h) => (DB.sheet.cols.find((c) => c.key === h) || {}).label).join('، ')}</b>` : ' — بتشوف كل الأعمدة'}</div>
    <div class="scrollhint">اسحب الجدول لليسار تشوف باقي الأعمدة ←</div>
    <div class="tbl-wrap" style="margin-top:6px">
      <table id="sheetTbl">
        <tr>${DB.sheet.cols.map((c) => `<th class="${hide.includes(c.key) ? 'hidden-col' : ''}">${esc(c.label)}</th>`).join('')}</tr>
        ${DB.sheet.rows.map((r, ri) => `<tr>${DB.sheet.cols.map((c) => {
          const ch = SHEET_APPLIED.find((x) => x.row === ri && x.col === c.key);
          return `<td class="cell ${hide.includes(c.key) ? 'hidden-col' : ''} ${ch ? 'changed' : ''}" data-r="${ri}" data-c="${c.key}">${esc(r[c.key])}${ch ? ' ✎' : ''}</td>`;
        }).join('')}</tr>`).join('')}
      </table>
    </div>
    <div class="flow">
      <span class="step ${SHEET_PENDING ? 'done' : ''}">١. اختار خلية</span>
      <span class="step ${SHEET_PENDING ? 'done' : ''}">٢. معاينة</span>
      <span class="step ${SHEET_APPLIED.length ? 'done' : ''}">٣. تنفيذ</span>
      <span class="step">٤. تراجع</span>
      ${SHEET_APPLIED.length ? `<button class="btn sm ghost" id="undoAll">تراجع عن ${ar(SHEET_APPLIED.length)} تعديل</button>` : ''}
    </div>
  </div>`;

  $('#vwP').onchange = (e) => { VIEW.person = e.target.value; const m = memsOf(VIEW.person)[0]; if (m) VIEW.admin = m.admin; headerFor(CUR); SCREENS.sheets(root); };
  $('#vwA').onchange = (e) => { VIEW.admin = e.target.value; SCREENS.sheets(root); };

  $$('#sheetTbl td.cell', root).forEach((td) => (td.onclick = () => {
    if (td.classList.contains('hidden-col')) return;
    const ri = +td.dataset.r, ck = td.dataset.c;
    const col = DB.sheet.cols.find((c) => c.key === ck);
    const oldV = DB.sheet.rows[ri][ck];
    if (!canEdit && !needReq) return toast('صلاحيتك قراءة بس — مش هينفع تعدّل', 'bad');
    modal('تعديل: ' + col.label, `الصف: ${esc(DB.sheet.rows[ri].name)}`,
      `<div class="kv"><span>القيمة الحالية</span><b>${esc(oldV)}</b></div>
       <input id="nv" value="${esc(oldV)}" style="margin-top:10px">
       <div class="notice" style="margin-top:10px">${needReq ? 'صلاحيتك «طلب موافقة»: التعديل هيروح للإدارة الأعلى مش هيتنفذ على طول.' : 'صلاحيتك «تعديل مباشر»: معاينة الأول وبعدها تنفيذ.'}</div>`,
      [{ label: 'إلغاء', cls: 'btn ghost' }, {
        label: needReq ? 'ابعت طلب' : 'معاينة', cls: 'btn', onClick: (m) => {
          const nv = $('#nv', m).value;
          if (needReq) {
            DB.requests.push({ id: 'q' + Date.now(), kind: 'شيت', what: `${col.label} — ${DB.sheet.rows[ri].name}`, from: person(VIEW.person).name, oldV, newV: nv, status: 'مستني' });
            toast('الطلب اتبعت للموافقة', 'ok');
            SCREENS.sheets(root);
            return;
          }
          SHEET_PENDING = { row: ri, col: ck, oldV, newV: nv };
          previewSheet(root);
        }
      }]);
  }));

  if ($('#undoAll')) $('#undoAll').onclick = () => {
    SHEET_APPLIED.forEach((x) => { DB.sheet.rows[x.row][x.col] = x.old; });
    SHEET_APPLIED = [];
    toast('رجعنا القيم القديمة على الشيت', 'ok');
    SCREENS.sheets(root);
  };
};

function previewSheet(root) {
  const p = SHEET_PENDING;
  const col = DB.sheet.cols.find((c) => c.key === p.col);
  modal('معاينة قبل التنفيذ', 'دي بالظبط اللي هيتكتب على الشيت',
    `<div class="kv"><span>الفرد</span><b>${esc(DB.sheet.rows[p.row].name)}</b></div>
     <div class="kv"><span>العمود</span><b>${esc(col.label)}</b></div>
     <div class="kv"><span>قبل</span><b>${esc(p.oldV)}</b></div>
     <div class="kv"><span>بعد</span><b style="color:#0E7A57">${esc(p.newV)}</b></div>
     <div class="notice" style="margin-top:10px">التنفيذ بيتسجل باسمك ووقته، وينفع ترجع عنه بزرار واحد.</div>`,
    [{ label: 'إلغاء', cls: 'btn ghost' }, {
      label: 'تنفيذ', cls: 'btn gold', onClick: () => {
        SHEET_APPLIED.push({ row: p.row, col: p.col, old: p.oldV, new: p.newV });
        DB.sheet.rows[p.row][p.col] = p.newV;
        SHEET_PENDING = null;
        toast('اتنفذ — الخلية اتظللت بالأصفر', 'ok');
        SCREENS.sheets(root);
      }
    }]);
}

// ================= ٨. الفعاليات =================
let EV = { id: 'e1', tab: 'book' };

SCREENS.events = function (root) {
  const ev = DB.events.find((e) => e.id === EV.id) || DB.events[0];
  if (!ev.tabs.some((t) => t.key === EV.tab)) EV.tab = (ev.tabs[0] || {}).key;
  const data = DB.eventData[EV.tab] || { cols: [], rows: [] };

  root.innerHTML = `
  <div class="chips" style="margin-bottom:10px">
    ${DB.events.map((e) => `<button class="chip ${e.id === EV.id ? 'on' : ''}" data-ev="${e.id}">${esc(e.name)}</button>`).join('')}
    <button class="chip" id="addEv">+ فعالية</button>
  </div>
  <div class="card">
    <div class="row between">
      <div><b style="font-size:14px">${esc(ev.name)}</b><div class="hint">${esc(ev.kind)} · ${esc(ev.dates)}</div></div>
      <span class="chip">${ar(ev.tabs.length)} تبويب</span>
    </div>
    <div class="tabs" id="evTabs">
      ${ev.tabs.map((t) => `<button class="${t.key === EV.tab ? 'on' : ''}" data-tab="${t.key}">${esc(t.name)} <span style="opacity:.6" data-deltab="${t.key}">✕</span></button>`).join('')}
    </div>
    <div class="row" style="margin-bottom:10px">
      <input id="newTab" class="grow" placeholder="اسم تبويب جديد (مثلاً: تصوير)">
      <button class="btn sm" id="addTab">أضف</button>
    </div>
    <div class="tbl-wrap"><table>
      <tr>${data.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>
      ${data.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || '<tr><td class="empty">التبويب فاضي</td></tr>'}
    </table></div>
    <div class="notice" style="margin-top:12px">تبويب «عهدة/مخزن» و«مالية» هنا بيتجمّعوا في مخزن ومالية المجموعة.</div>
  </div>`;

  $$('[data-ev]', root).forEach((b) => (b.onclick = () => {
    EV.id = b.dataset.ev;
    EV.tab = (DB.events.find((e) => e.id === EV.id).tabs[0] || {}).key;
    SCREENS.events(root);
  }));
  $$('[data-tab]', root).forEach((b) => (b.onclick = (e) => {
    if (e.target.dataset.deltab) return;
    EV.tab = b.dataset.tab; SCREENS.events(root);
  }));
  $$('[data-deltab]', root).forEach((x) => (x.onclick = (e) => {
    e.stopPropagation();
    const key = x.dataset.deltab;
    const t = ev.tabs.find((y) => y.key === key);
    modal('حذف تبويب: ' + t.name, 'البيانات بتتحول لأرشيف الفعالية.',
      '<div class="notice bad">مفيش رجوع بعد الحذف إلا من الأرشيف.</div>',
      [{ label: 'إلغاء', cls: 'btn ghost' }, {
        label: 'احذف', cls: 'btn danger', onClick: () => {
          ev.tabs = ev.tabs.filter((y) => y.key !== key);
          if (EV.tab === key) EV.tab = (ev.tabs[0] || {}).key;
          toast('اتحذف التبويب', 'ok'); SCREENS.events(root);
        }
      }]);
  }));
  $('#addTab').onclick = () => {
    const n = $('#newTab').value.trim();
    if (n.length < 2) return toast('اكتب اسم التبويب', 'bad');
    const key = 'k' + Date.now();
    ev.tabs.push({ key, name: n });
    DB.eventData[key] = { cols: ['البند', 'ملاحظة'], rows: [['—', 'تبويب جديد فاضي']] };
    EV.tab = key;
    toast('اتضاف تبويب: ' + n, 'ok');
    SCREENS.events(root);
  };
  $('#addEv').onclick = () => {
    modal('فعالية جديدة', 'الفعالية بتتضاف كفرع تحت البرنامج',
      `<input id="evN" placeholder="اسم الفعالية"><input id="evK" placeholder="النوع (معسكر/مؤتمر/يوم)" style="margin-top:8px">`,
      [{ label: 'إلغاء', cls: 'btn ghost' }, {
        label: 'أضف', cls: 'btn', onClick: (m) => {
          const name = $('#evN', m).value.trim();
          if (name.length < 2) { toast('اكتب اسم', 'bad'); return false; }
          DB.events.push({ id: 'e' + Date.now(), name, kind: $('#evK', m).value || 'فعالية', dates: '—', tabs: [{ key: 'book', name: 'حجز' }, { key: 'money', name: 'مالية' }] });
          toast('اتضافت فعالية', 'ok'); SCREENS.events(root);
        }
      }]);
  };
};

// ================= ٩. ملف الفرد =================
let PROF = 'm1';

SCREENS.freeze = function (root) {
  const open = DB.requests.filter((r) => r.status === 'مستني');
  root.innerHTML = `
  <div class="card">
    <b style="font-size:13.5px">التجميد</b>
    <div class="sub" style="margin:4px 0 10px">لمّا تجمّد سجل، أي تعديل من صلاحية أقل بيتحول لطلب موافقة. التجميد والفك بيتكرروا وكل مرة بتتسجل.</div>
    <div class="row">
      <select id="fzScope" class="grow">
        <option value="global">المجموعة كلها</option>
        ${DB.sections.map((s) => `<option value="sector:${s.name}">قطاع ${esc(s.name)}</option>`).join('')}
        <option value="person:m1">ملف ${esc(DB.members[0].name)}</option>
      </select>
      <button class="btn sm" id="fzOn">جمّد</button>
    </div>
    <div class="tbl-wrap" style="margin-top:10px"><table>
      <tr><th>النطاق</th><th>الحالة</th><th></th></tr>
      ${DB.freezes.length ? DB.freezes.map((f, i) => `<tr>
        <td>${esc(f.label)}</td><td>${f.on ? '<span class="chip request">مجمّد</span>' : '<span class="chip free">مفتوح</span>'}</td>
        <td>${f.on ? `<button class="btn sm ghost" data-unfz="${i}">فك</button>` : ''}</td>
      </tr>`).join('') : '<tr><td colspan="3" class="empty">مفيش تجميد دلوقتي</td></tr>'}
    </table></div>
  </div>
  <div class="card">
    <div class="row between"><b style="font-size:13.5px">طلبات التعديل</b><span class="chip ${open.length ? 'request' : ''}">${ar(open.length)} مستني</span></div>
    ${open.length ? `<div class="tbl-wrap" style="margin-top:10px"><table>
      <tr><th>النوع</th><th>إيه</th><th>مين</th><th>قبل ← بعد</th><th></th></tr>
      ${open.map((r) => `<tr><td>${esc(r.kind)}</td><td>${esc(r.what)}</td><td>${esc(r.from)}</td>
        <td class="small">${esc(r.oldV)} ← <b>${esc(r.newV)}</b></td>
        <td><button class="btn sm" data-ok="${r.id}">موافقة</button> <button class="btn sm danger" data-no="${r.id}">رفض</button></td></tr>`).join('')}
      </table></div>` : '<div class="empty">مفيش طلبات مستنية</div>'}
  </div>`;
  const label = (v) => v === 'global' ? 'المجموعة كلها' : v.startsWith('sector:') ? 'قطاع ' + v.split(':')[1] : 'ملف ' + person(v.split(':')[1]).name;
  $('#fzOn').onclick = () => {
    const v = $('#fzScope').value;
    const type = v === 'global' ? 'global' : v.split(':')[0];
    const id = v === 'global' ? '*' : v.split(':')[1];
    if (DB.freezes.some((f) => f.on && f.scopeType === type && f.scopeId === id)) return toast('مجمّد بالفعل', 'bad');
    DB.freezes.unshift({ scopeType: type, scopeId: id, label: label(v), on: true, by: 'م. كيرو أشرف — ' + new Date().toLocaleString('ar-EG') });
    toast('اتجمّد: ' + label(v), 'ok'); SCREENS.freeze(root);
  };
  $$('[data-unfz]', root).forEach((b) => (b.onclick = () => { DB.freezes[+b.dataset.unfz].on = false; toast('اتفك التجميد', 'ok'); SCREENS.freeze(root); }));
  $$('[data-ok]', root).forEach((b) => (b.onclick = () => {
    const r = DB.requests.find((x) => x.id === b.dataset.ok);
    r.status = 'اتوافق'; toast('اتوافق — التعديل اتنفذ', 'ok'); SCREENS.freeze(root);
  }));
  $$('[data-no]', root).forEach((b) => (b.onclick = () => {
    const r = DB.requests.find((x) => x.id === b.dataset.no);
    r.status = 'اترفض'; toast('اترفض — القيمة القديمة زي ما هي', 'ok'); SCREENS.freeze(root);
  }));
};

// ================= ١١. نهاية السنة =================
SCREENS.year = function (root) {
  root.innerHTML = `
  <div class="card">
    <b style="font-size:13.5px">أربع عمليات منفصلة</b>
    <div class="sub" style="margin:4px 0 10px">مش ترقية واحدة. كل عملية ليها معاينة وتراجع لوحدها، وكلها بتتسجل في السجل.</div>
    <div class="mrows">
      ${DB.yearOps.map((o) => {
        const done = DB.yearDone.includes(o.key);
        return `<div class="mrow">
          <div class="mrow-h"><b class="grow" style="font-size:13px">${esc(o.name)}</b>${done ? '<span class="chip free">اتنفذت</span>' : '<span class="chip">لسه</span>'}</div>
          <div class="hint" style="margin:6px 0 8px">${esc(o.desc)}</div>
          <div class="row">
            <button class="btn ghost sm" data-prev="${o.key}">معاينة</button>
            <button class="btn sm" data-run="${o.key}" ${done ? 'disabled' : ''}>تنفيذ</button>
            ${done ? `<button class="btn sm danger" data-undo="${o.key}">تراجع</button>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>
  </div>`;
  const op = (k) => DB.yearOps.find((x) => x.key === k);
  $$('[data-prev]', root).forEach((b) => (b.onclick = () => {
    const o = op(b.dataset.prev);
    modal('معاينة: ' + o.name, 'أرقام تجريبية للبروتوتايب',
      `<div class="kv"><span>عدد الأفراد المتأثرين</span><b>${ar(o.n)}</b></div>
       ${o.sample.map((s) => `<div class="kv"><span>${esc(s)}</span><b></b></div>`).join('')}
       <div class="notice" style="margin-top:10px">مفيش أي حاجة اتغيرت — معاينة بس.</div>`,
      [{ label: 'تمام', cls: 'btn' }]);
  }));
  $$('[data-run]', root).forEach((b) => (b.onclick = () => {
    const k = b.dataset.run; const o = op(k);
    modal('تنفيذ: ' + o.name, 'هيتأثر ' + ar(o.n) + ' فرد',
      '<div class="notice">التنفيذ بيتسجل باسمك، وينفع ترجع عنه لوحده.</div>',
      [{ label: 'إلغاء', cls: 'btn ghost' }, {
        label: 'نفّذ', cls: 'btn gold', onClick: () => { DB.yearDone.push(k); toast('اتنفذت: ' + o.name, 'ok'); SCREENS.year(root); }
      }]);
  }));
  $$('[data-undo]', root).forEach((b) => (b.onclick = () => {
    const k = b.dataset.undo;
    DB.yearDone = DB.yearDone.filter((x) => x !== k);
    toast('اترجع عن: ' + op(k).name, 'ok'); SCREENS.year(root);
  }));
};

// ================= ١٢. التجهيزات =================
SCREENS.more = function (root) {
  root.innerHTML = `
  <div class="card">
    <div class="row between">
      <b style="font-size:13.5px">بتشوف البرنامج كـ</b>
      <button class="btn ghost sm" id="chWho">${esc(viewerName())} · تغيير</button>
    </div>
    <div class="hint" style="margin-top:6px">${esc(person(VIEW.person).name)} — ${esc(admin(VIEW.admin).name)}. كل شاشة بتتغير حسب الصلاحية.</div>
  </div>
  <div class="card tight" style="padding:0">
    ${MORE.map((m) => `<button class="pitem" data-more="${m.id}" style="width:100%;text-align:start">
      <span class="av sm">${m.ic}</span>
      <span class="grow"><b style="font-size:13.5px">${esc(m.name)}</b><span class="hint" style="display:block">${esc(m.desc)}</span></span>
      <span class="muted">‹</span>
    </button>`).join('')}
  </div>
  `;
  $$('[data-more]', root).forEach((b) => (b.onclick = () => go(b.dataset.more)));
  $('#chWho').onclick = openWho;
};

window.SCREENS = SCREENS;
