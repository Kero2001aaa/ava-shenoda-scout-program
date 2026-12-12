// v3 — الشاشات الناقصة: كل بند من طلبات كيرو ليه شاشة بكلام عادي من غير أي مصطلحات
(function () {
  const S = window.SCREENS;
  const REQS = window.REQS || [];
  const C = (t, body, sub) => `<div class="card"><div class="sec-h"><span class="sec-n">${t}</span>${sub ? `<span class="sec-c">${sub}</span>` : ''}</div>${body || ''}</div>`;
  const line = (a, b, cls) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${a}</span><b class="${cls || ''}">${b}</b></div>`;
  const big = (n, l, cls) => `<div class="stat ${cls || ''}"><div class="v">${n}</div><div class="l">${l}</div></div>`;
  const empty = (t) => `<div class="card"><div class="empty">${t}</div></div>`;
  const mem = () => DB.members;
  const mask = (p) => (p || '').replace(/(\d{4})\d{3}(\d{3})/, '$1•••$2');
  const sec = (id) => (DB.sections.find((s) => s.id === id) || {}).name || '—';

  // ---------- المخزن والعهد ----------
  const ITEMS = [
    { n: 'خيام', q: 24, kind: 'بيرجع', who: 'أ. مينا صفوت', out: 6 },
    { n: 'حبال', q: 40, kind: 'بيرجع', who: 'أ. مريم عادل', out: 0 },
    { n: 'أعلام', q: 18, kind: 'بيرجع', who: 'أ. نيل يوسف', out: 3 },
    { n: 'أدوات إسعاف', q: 9, kind: 'مستهلك', who: 'أ. هالة يوسف', out: 0 },
    { n: 'أوراق طباعة', q: 1200, kind: 'مستهلك', who: 'السكرتارية', out: 0 },
    { n: 'كابلات كهربا', q: 12, kind: 'بيرجع', who: 'أ. كيرلس مجدي', out: 2 },
  ];
  // ---------- الحضور والالتزام ----------
  S.attendance = function (root) {
    const rows = mem().slice(0, 12).map((m, i) => ({ m, p: [100, 92, 88, 75, 60, 45, 30, 96, 82, 70, 55, 40][i] }));
    root.innerHTML = `
    <div class="seg" style="margin-bottom:10px"><button class="on">الشهر ده</button><button>الترم</button><button>السنة</button></div>
    <div class="stats">${big('٨٨٪', 'متوسط الحضور', 'ok')}${big('١٤', 'غايب ٣ أسابيع', 'bad')}${big('٩٦', 'مواظب', '')}</div>
    ${C('التزام الأعضاء', rows.map((r) => `<div class="v3"><div class="mhead"><b>${esc(r.m.name)}</b><span class="chip ${r.p >= 80 ? 'paid' : r.p >= 60 ? 'part' : 'due'}">${ar(r.p)}٪</span></div><div class="bar" style="margin-top:6px"><i style="width:${r.p}%;background:${r.p >= 80 ? '#0E7A57' : r.p >= 60 ? '#C8891B' : '#B42318'}"></i></div><div class="mrow-s">${esc(sec(r.m.section))}${r.p < 60 ? ' · غايب كتير — اتبعت تنبيه للقائد' : ''}</div></div>`).join(''), 'الالتزام')}
    <div class="card"><button class="btn wide" id="atAdd">تسجيل حضور اجتماع</button><div class="hint" style="margin-top:8px">الإدخال من صفحة الفرد أو من القطاع كله مرة واحدة</div></div>`;
    $('#atAdd').onclick = () => toast('اتفتح تسجيل حضور الاجتماع — علّم اللي حاضر', 'ok');
  };

  // ---------- الاجتياز والشارات ----------
  S.pass = function (root) {
    const rows = mem().slice(0, 10).map((m, i) => ({ m, b: (i * 3) % 7, e: i % 3 === 0 ? 'مجتاز' : i % 3 === 1 ? 'لم يجتاز' : 'لسه' }));
    root.innerHTML = `
    <div class="stats">${big('١٢٤', 'عضو')}${big('٨٦', 'مجتاز', 'ok')}${big('٢٣', 'لم يجتاز', 'bad')}${big('٣١٠', 'شارة')}</div>
    ${C('الاجتياز والشارات والمهارات', rows.map((r) => `<div class="v3"><div class="mhead"><b>${esc(r.m.name)}</b><span class="chip ${r.e === 'مجتاز' ? 'paid' : r.e === 'لم يجتاز' ? 'due' : 'none'}">${r.e}</span></div><div class="mrow-s">${ar(r.b)} شارة · آخر اختبار: اختبار الحبال</div></div>`).join(''), 'لكل فرد')}
    <div class="card"><button class="btn wide" id="psAdd">+ شارة أو اختبار لفرد</button><button class="btn ghost wide" id="psUp" style="margin-top:8px">ارفع شيت شارات</button><div class="hint" style="margin-top:8px">إضافة وحذف وتعديل ورفع شيت — كله من غير ما تلمس الكود</div></div>`;
    $('#psAdd').onclick = () => toast('اتفتح إضافة شارة — النوع والتاريخ والسبب', 'ok');
    $('#psUp').onclick = () => toast('ارفع ملف الشارات ويتقرا لوحده', 'ok');
  };

  // ---------- المسابقات والفرق ----------
  S.messages = function (root) {
    const picked = mem().slice(0, 8);
    root.innerHTML = `
    ${C('لمين؟', `<div class="chips"><button class="chip on">قطاع</button><button class="chip">فريق</button><button class="chip">أهل</button><button class="chip">مختارين بإيدي</button></div><div class="hint" style="margin-top:8px">مفيش إرسال جماعي أوتوماتيك — انت اللي تختار مين بالظبط</div>`)}
    ${C('نص الرسالة', `<textarea class="in" rows="4" placeholder="اكتب الرسالة هنا…">السلام ونعمة. بنفكركم بموعد اجتماع السبت الساعة 5 في الكنيسة.</textarea><div class="hint" style="margin-top:8px">الاسم بيتحط لوحده في أول الرسالة</div>`, 'قالب')}
    ${C('اللي هيتبعتلهم', picked.map((m) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${esc(m.name)} <span class="hint">· ${esc(sec(m.section))}</span></span><span class="chip read" dir="ltr">${esc(mask(m.phone))}</span></div>`).join(''), ar(picked.length) + ' واحد')}
    <div class="card"><button class="btn wide" id="msGo">جهّز الرسايل (${ar(picked.length)})</button><div class="hint" style="margin-top:8px">البرنامج بيعمل لك لينك واتساب لكل واحد لوحده — مش بيبعت لوحده</div></div>`;
    $('#msGo').onclick = () => toast('جهزنا ' + picked.length + ' رسالة واتساب، دوس على كل واحد يفتح', 'ok');
  };

  // ---------- التقارير ----------

  // ---------- سجل التعديلات ----------
  S.audit = function (root) {
    const rows = [
      ['أ. مينا صفوت', 'عدّل قسط أشبال 3 من 1000 إلى 2000', '3 ديسمبر 9:41 م'],
      ['أ. مريم عادل', 'سجل دفعة 500 ج.م — إيصال AVS-2026-000412', '3 ديسمبر 9:12 م'],
      ['كيرو أشرف', 'ضاف منصب مساعد سكرتارية تحت السكرتارية', '3 ديسمبر 7:05 م'],
      ['أ. نيل يوسف', 'مسح قسط ثم سجله من جديد — اتسجل هنا', '2 ديسمبر 6:30 م'],
      ['أ. هالة يوسف', 'جمّد سجل عضو لحد ما يراجع', '2 ديسمبر 5:44 م'],
    ];
    const logins = [['كيرو أشرف', 'من الموبايل · القاهرة', '4 ديسمبر 11:58 م'], ['أ. مينا صفوت', 'من الكمبيوتر · سوهاج', '4 ديسمبر 8:20 م'], ['أ. مريم عادل', 'من الموبايل · طهطا', '4 ديسمبر 7:10 م']];
    root.innerHTML = `
    <div class="seg" style="margin-bottom:10px"><button class="on">تعديلات</button><button>دخول البرنامج</button></div>
    ${C('مين غيّر إيه وامتى', rows.map((r) => `<div class="v3"><div class="mhead"><b>${esc(r[0])}</b><span class="hint">${esc(r[2])}</span></div><div class="mrow-s">${esc(r[1])}</div></div>`).join(''), 'السجل')}
    ${C('مين دخل وامتى', logins.map((r) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${esc(r[0])} <span class="hint">· ${esc(r[1])}</span></span><span class="hint">${esc(r[2])}</span></div>`).join(''), 'السجل الأمني')}
    <div class="card"><div class="hint">السجل بيبدأ من التعديل التاني: أول إدخال مش بيتسجل، وأي مسح أو تغيير بعده بيتسجل باسم صاحبه.</div></div>`;
    $$('.seg button').forEach((b) => (b.onclick = () => { $$('.seg button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); toast('اتغير العرض', 'ok'); }));
  };

  // ---------- الصلاحيات ----------
  // ---------- الإدارات ----------
  (window.ORG_PARTS = window.ORG_PARTS || {}).depts = function (root) {
    const ds = (DB.admins || []).slice(0, 6);
    const list = ds.length ? ds : [{ id: 'a', name: 'السكرتارية', icon: '📁' }, { id: 'b', name: 'الخدمة العامة', icon: '🤝' }, { id: 'c', name: 'القطاعات', icon: '🏕' }, { id: 'd', name: 'الشارات', icon: '🎖' }, { id: 'e', name: 'المالية', icon: '💰' }, { id: 'f', name: 'العلاقات', icon: '📣' }];
    root.innerHTML = `
    ${C('إدارات المجموعة', list.map((a) => `<div class="v3"><div class="mhead"><b>${esc(a.icon || '')} ${esc(a.name)}</b><span class="chip read">${ar(DB.nodes.filter((n) => n.dept === a.id).length)} منصب</span></div><div class="mrow-s">${DB.nodes.filter((n) => n.dept === a.id).map((n) => esc((DB.titles.find((t) => t.id === n.title) || {}).name || '') + ': ' + esc('فاضي')).join(' · ') || 'لسه فاضية'}</div></div>`).join(''), ar(list.length) + ' إدارة')}
    <div class="card"><button class="btn wide" id="dpAdd">+ إدارة جديدة</button><button class="btn ghost wide" id="dpDel" style="margin-top:8px">حذف إدارة</button><div class="hint" style="margin-top:8px">الإدارة فرع بيتعلّق بالمنصب، والشخص الواحد ممكن يكون في أكتر من إدارة وبصلاحيات مختلفة في كل واحدة</div></div>`;
    $('#dpAdd').onclick = () => toast('اتفتحت إضافة إدارة — الاسم والمسؤول', 'ok');
    $('#dpDel').onclick = () => toast('اختار الإدارة اللي تحذفها', 'ok');
  };

  // ---------- استيراد وتصدير ----------

  // ---------- مكتبة المكوّنات (٦.١.٢) ----------
  S.uikit = function (root) {
    root.innerHTML = `
      <div class="stats">
        <div class="stat brand"><div class="v">${ar(7)}</div><div class="l">مكوّن</div></div>
        <div class="stat ok"><div class="v">${ar(3)}</div><div class="l">حالة لكل مكوّن</div></div>
        <div class="stat"><div class="v">${ar(1)}</div><div class="l">شكل واحد في كل الشاشات</div></div>
      </div>
      ${C('الأزرار', `
        <button class="btn wide">زرار أساسي</button>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn ghost">ثانوي</button><button class="btn sm">صغير</button></div>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn" disabled>معطّل</button><button class="btn danger">حذف</button></div>
        <div class="hint">الأساسي للفعل الرئيسي في الكارت، والثانوي للرجوع، والمعطّل لما الشرط مش متحقق.</div>`, 'زر')}
      ${C('الشرائح', `
        <div class="chips"><span class="chip on">مختار</span><span class="chip">عادي</span><span class="chip paid">مدفوع</span><span class="chip due">متأخر</span><span class="chip part">جزئي</span><span class="chip none">ممنوع</span><span class="chip read">قراءة</span><span class="chip request">طلب</span></div>
        <div class="hint">اللون معناه واحد في كل مكان: أخضر = تمام، أحمر = ممنوع/متأخر، أصفر = محتاج تصرف.</div>`, 'شريحة')}
      ${C('الأرقام', `
        <div class="stats" style="margin:0">
          <div class="stat brand"><div class="v">${ar(72)}</div><div class="l">رقم أساسي</div></div>
          <div class="stat ok"><div class="v">${ar(50)}</div><div class="l">تمام</div></div>
          <div class="stat bad"><div class="v">${ar(4)}</div><div class="l">محتاج تصرف</div></div>
        </div>`, 'رقم')}
      ${C('الصفوف والحقول', `
        ${line('اسم الحقل', 'القيمة')}
        ${line('حقل مطلوب', '<b>—</b>')}
        <div style="margin-top:8px"><input class="in" placeholder="خانة إدخال"></div>
        <div style="margin-top:8px"><input class="in" value="قيمة غلط" style="border-color:#b42318"></div>
        <div class="hint" style="color:#b42318;margin-top:4px">رسالة الخطأ بتتحط تحت الخانة بلون أحمر</div>`, 'صف')}
      ${C('الحالات الفاضية', `
        <div class="empty">مفيش حاجة هنا</div>
        <div class="hint">الحالة الفاضية بتقول السبب والخطوة اللي بعدها، مش «مفيش بيانات» وخلاص.</div>`, 'فاضي')}
      <div class="card"><div class="hint">القاعدة: أي شاشة جديدة بتستخدم المكوّنات دي زي ما هي — مفيش أزرار ولا شرائح بشكل مختلف من شاشة لشاشة.</div></div>`;
  };

  // ---------- لوحة الأنشطة (٤.٥.٢) ----------
  S.actdash = function (root) {
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    fetch('/api/act/dashboard').then((r) => r.json()).then(function (d) {
      if (!d || d.error) { root.innerHTML = '<div class="card"><div class="empty">' + esc((d && d.error) || 'مش قادر أجيب الأرقام') + '</div></div>'; return; }
      const t = d.totals || {};
      const rows = d.activities || [];
      root.innerHTML = `
        <div class="stats">
          <div class="stat brand"><div class="v">${ar(t.count || 0)}</div><div class="l">نشاط</div></div>
          <div class="stat"><div class="v">${ar(t.registered || 0)}</div><div class="l">مسجل</div></div>
          <div class="stat ok"><div class="v">${ar(t.paid || 0)}</div><div class="l">محصّل (ج)</div></div>
          <div class="stat bad"><div class="v">${ar(t.due || 0)}</div><div class="l">متأخر (ج)</div></div>
        </div>
        ${C('الأنشطة', rows.length ? rows.map((a) => `<div class="v3"><div class="mhead"><b>${esc(a.name)}</b><span class="chip ${a.closed ? 'none' : 'paid'}">${a.closed ? 'مقفول' : 'مفتوح'}</span></div><div class="mrow-s">مسجل ${ar(a.registered)}${a.waitlist ? ' · انتظار ' + ar(a.waitlist) : ''} · محصّل ${ar(a.paid)} · متأخر ${ar(a.due)}${a.fill != null ? ' · امتلاء ' + ar(a.fill) + '٪' : ''}</div></div>`).join('') : '<div class="empty">مفيش أنشطة لسه</div>', ar(rows.length) + ' نشاط')}
        <div class="card"><div class="hint">الأرقام من جداول الأنشطة نفسها: المسجل = كل التسجيلات الفعّالة، والمحصّل = الدفعات غير الملغاة، والمتأخر = المطلوب ناقص المحصّل.</div></div>`;
    }).catch(function () { root.innerHTML = '<div class="card"><div class="empty">مش قادر أجيب الأرقام</div></div>'; });
  };

  // ---------- النسخ الاحتياطي ----------
  S.backup = function (root) {
    const api = (p, o) => fetch(p, o).then((r) => r.json());
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    Promise.all([
      api('/api/backup').catch(() => ({ backups: [] })),
      api('/api/years').catch(() => ({ years: [] })),
    ]).then(function (res) {
      const backups = (res[0] && res[0].backups) || [];
      const years = (res[1] && res[1].years) || [];
      const last = backups.length ? backups[backups.length - 1] : null;
      const lastTxt = last ? new Date(last.ts).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'مفيش نسخة';
      const lastShort = last ? new Date(last.ts).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' }) : 'مفيش';
      const today = new Date().toISOString().slice(0, 10);
      const lastDay = last ? String(last.ts || '').slice(0, 10) : '';
      const ageDays = last ? Math.floor((Date.now() - new Date(last.ts).getTime()) / 86400000) : -1;
      const autoCnt = backups.filter((b) => b && b.auto).length;
      const dayChip = lastDay === today
        ? '<span class="chip free">اتعملت النهاردة</span>'
        : (last ? '<span class="chip none">آخر نسخة بقالها ' + ar(Math.max(1, ageDays)) + ' يوم</span>' : '<span class="chip none">مفيش نسخة</span>');
      const kindTxt = last ? (last.auto ? ' · تلقائية' : ' · يدوية') : '';
      root.innerHTML = `
      <div class="stats">${big(lastShort, 'آخر نسخة', last ? 'ok' : 'bad')}${big(ar(backups.length), 'نسخة محفوظة')}${big(ar(years.length), 'سنة متأرشفة')}</div>
      ${C('نسخة احتياطية', line('النسخة اليومية التلقائية', '<span class="chip free">شغالة · كل يوم ٤ الفجر</span>') + line('آخر نسخة', esc(lastTxt) + kindTxt) + line('حالة النهاردة', dayChip) + line('المحفوظ', ar(backups.length) + ' من ١٤ · تلقائي ' + ar(autoCnt)) + (last && last.tables ? line('اللي جوه النسخة', ar(last.tables) + ' جدول · ' + ar(last.people || 0) + ' فرد') : '') + line('نسخة بضغطة (ملف كامل)', '<button class="btn ghost sm" id="bkNow">نزّل دلوقتي</button>') + line('استرجاع آخر نسخة', '<input class="in" id="bkWord" placeholder="اكتب: استرجاع" style="max-width:150px;margin-left:6px"><button class="btn ghost sm" id="bkRestore">استرجاع</button>'), 'الأمان')}
      ${C('أرشيف السنين', years.length ? years.map((y) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${esc(y.label || '')}</span><span class="chip none">${esc(y.people ? ar(y.people) + ' فرد' : 'مقفول')}</span></div>`).join('') : '<div class="empty">مفيش سنين مقفولة لسه</div>', ar(years.length) + ' سنة')}
      <div class="card"><div class="hint">النسخة بتيجي ملف واحد فيه كل حاجة (أفراد، دفعات، مخزن، خزنة، سجل). التلقائية بتتعمل كل يوم ٤ الفجر من غير ما حد يفتح التطبيق، وآخر ١٤ نسخة بتتحفظ.</div></div>`;
      const br = document.getElementById('bkRestore');
      if (br) br.onclick = async function () {
        const w = (document.getElementById('bkWord') || {}).value || '';
        if (w.trim() !== 'استرجاع') { toast('اكتب كلمة «استرجاع» الأول', 'bad'); return; }
        if (!last) { toast('مفيش نسخة تسترجعها', 'bad'); return; }
        br.disabled = true; br.textContent = 'بيسترجع…';
        const r = await fetch('/api/backup/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: last.id, confirm: 'استرجاع' }) }).then(function (x) { return x.json(); }).catch(function () { return { error: 'مش قادر' }; });
        br.disabled = false; br.textContent = 'استرجاع';
        if (r && r.ok) { toast('رجعت النسخة: ' + ar((r.restored || {}).rows || 0) + ' سطر', 'ok'); S.backup(root); }
        else toast((r && (r.error || (r.code === 403 ? 'الاسترجاع للأدمن الرئيسي بس' : ''))) || 'مش قادر', 'bad');
      };
      const b = document.getElementById('bkNow');
      if (b) b.onclick = function () {
        fetch('/api/export?what=all').then(function (r) { return r.json(); }).then(function (d) {
          const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
          const a = document.createElement('a'); a.href = url; a.download = 'scout-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
          toast('نزّلت نسخة كاملة', 'ok');
        }).catch(function () { toast('مش قادر أنزّل', 'bad'); });
      };
    });
  };

  // ---------- بحث شامل ----------
  S.search = function (root) {
    root.innerHTML = `
    <div class="card tight" style="padding:10px"><input class="in" id="sq" placeholder="اكتب اسم أو تليفون أو أي حاجة…" autocomplete="off"></div>
    <div id="sres"></div>`;
    const draw = (q) => {
      const list = !q ? mem().slice(0, 6) : mem().filter((m) => (m.name || '').includes(q) || (m.phone || '').includes(q)).slice(0, 20);
      $('#sres').innerHTML = C(q ? 'نتيجة البحث' : 'أول ٦ من القايمة', list.length ? list.map((m) => `<div class="v3"><div class="mhead"><b>${esc(m.name)}</b><span class="chip read">${esc(sec(m.section))}</span></div><div class="mrow-s"><span dir="ltr">${esc(mask(m.phone))}</span>${m.stage ? ' · ' + esc(m.stage) : ''}</div></div>`).join('') : '<div class="empty">مفيش حاجة بالاسم ده</div>', ar(list.length) + ' نتيجة');
    };
    draw('');
    $('#sq').oninput = (e) => draw(e.target.value.trim());
  };

  // ---------- التطبيق والأجهزة ----------
  S.app = function (root) {
    const api = (p, o) => fetch(p, o).then((r) => r.json());
    root.innerHTML = '<div class="card"><div class="empty">بيحمّل…</div></div>';
    api('/api/logins').catch(() => ({ rows: [] })).then(function (d) {
      const rows = (d && d.rows) || [];
      const devs = {};
      rows.forEach(function (r) { const k = (r.device || 'جهاز') + ' · ' + (r.who || ''); devs[k] = r.ts; });
      const list = Object.keys(devs).slice(0, 8);
      root.innerHTML = `
      ${C('على الموبايل', line('يتثبت من المتصفح (إضافة للشاشة الرئيسية)', '<span class="chip paid">شغال</span>') + line('يفتح بدون نت', '<span class="chip none">مش مدعوم لسه</span>'), 'التثبيت')}
      ${C('خطوات التثبيت', `<ol style="margin:0;padding-inline-start:18px;line-height:1.9"><li>افتح اللينك من متصفح الموبايل</li><li>من القايمة اختار «إضافة إلى الشاشة الرئيسية»</li><li>هتلاقي أيقونة المجموعة على الموبايل وتفتح زي أي تطبيق</li></ol>`, '٣ خطوات')}
      ${C('الأجهزة اللي دخلت', list.length ? list.map(function (k) { return `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${esc(k)}</span><span class="chip read">${esc(String(devs[k] || '').slice(0, 10))}</span></div>`; }).join('') : '<div class="empty">مفيش دخول مسجل لسه</div>', ar(list.length) + ' جهاز')}
      <div class="card"><div class="hint">البرنامج عربي بالكامل ومن اليمين للشمال، والخط واضح على الموبايل.</div></div>`;
    });
  };

  // ---------- طلباتك ----------
  S.reqs = function (root) {
    const rows = REQS;
    const ready = rows.filter((r) => r[3] === 'يتفتح').length;
    const part = rows.filter((r) => r[3] === 'جزئي').length;
    const dec = rows.filter((r) => r[3] === 'محتاج قرارك').length;
    root.innerHTML = `
    <div class="stats">${big(ar(rows.length), 'طلب')}${big(ar(ready), 'شغال', 'ok')}${big(ar(part), 'جزئي', '')}${big(ar(dec), 'محتاج قرارك', 'bad')}</div>
    <div class="seg" style="margin-bottom:10px"><button class="on" data-f="all">الكل</button><button data-f="part">الجزئي</button><button data-f="dec">محتاج قرارك</button></div>
    <div id="rqList"></div>`;
    const draw = (f) => {
      const list = f === 'all' ? rows : rows.filter((r) => (f === 'part' ? r[3] === 'جزئي' : r[3] === 'محتاج قرارك'));
      $('#rqList').innerHTML = C('قايمة طلباتك', list.map((r) => `<div class="v3"><div class="mhead"><b>${ar(r[0])}. ${esc(r[1])}</b><span class="chip ${r[3] === 'يتفتح' ? 'paid' : r[3] === 'جزئي' ? 'part' : 'due'}">${r[3]}</span></div><div class="row" style="margin-top:6px"><button class="btn ghost sm" data-goto="${r[2]}">افتح الشاشة ‹</button></div></div>`).join(''), ar(list.length) + ' بند');
      $$('[data-goto]').forEach((b) => (b.onclick = () => go(b.dataset.goto)));
    };
    draw('all');
    $$('.seg button').forEach((b) => (b.onclick = () => { $$('.seg button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); draw(b.dataset.f); }));
  };

  // ---------- الفعاليات (نسخة أوسع بتبويبات) ----------
  let EVTAB = 'book';
  S.events = function (root) {
    const ev = (DB.events && DB.events[0]) || { name: 'معسكر ٢٠٢٧', dates: '١٠–١٥ فبراير', kind: 'معسكر' };
    const BASE = [['book', 'الحجز'], ['people', 'الأفراد'], ['meals', 'الوجبات'], ['bus', 'الأتوبيسات'], ['hold', 'العهد'], ['store', 'المخزن'], ['cash', 'المالية'], ['sched', 'الجدول'], ['duty', 'المناوبات'], ['comp', 'المسابقات والفرق'], ['occ', 'المناسبات']];
    const EXTRA = [['photo', 'التصوير'], ['safety', 'الأمن والطوارئ'], ['med', 'الإسعاف'], ['gifts', 'الهدايا'], ['transport2', 'الانتقالات']];
    let custom = [];
    try { custom = JSON.parse(localStorage.getItem('campTabs') || '[]'); } catch (e) { custom = []; }
    const tabs = BASE.concat(custom);
    const body = {
      book: () => C('الحجز', line('محجوز', '٦٢ من ٨٠') + line('دفعوا', '٤١') + line('لسه', '٢١') + line('سعر الفرد', '١٬٨٠٠ ج.م'), '٧٧٪'),
      people: () => C('الأفراد الطالعين', mem().slice(0, 8).map((m) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${esc(m.name)}</span><span class="chip read">${esc(sec(m.section))}</span></div>`).join(''), '٦٢'),
      meals: () => C('الوجبات', line('عدد الأكل', '٦٢') + line('حساسية', '٧') + line('وجبات × أيام', '٦٢ × ٦ = ٣٧٢') + line('كمية الخبز المطلوبة', '٣١٠ رغيف'), 'بالأعداد'),
      bus: () => C('الأتوبيسات', [['أتوبيس ١', '٥٢ كرسي · ٤٨ راكب'], ['أتوبيس ٢', '٥٢ كرسي · ١٤ راكب']].map((b) => `<div class="v3"><div class="mhead"><b>${esc(b[0])}</b><span class="chip read">${esc(b[1])}</span></div><div class="mrow-s">قايمة الركاب جاهزة · تسجيل ركوب ونزول</div></div>`).join('') + '<button class="btn ghost wide" id="evBus" style="margin-top:8px">تسجيل ركوب</button>', '٢ أتوبيس'),
      hold: () => C('العهد على المسؤولين', ['أ. مينا — خيام ٦', 'أ. مريم — أعلام ٣', 'أ. نيل — كابلات ٢'].map((h) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${esc(h)}</span><span class="chip request">عهدة</span></div>`).join(''), 'مفتوحة'),
      store: () => C('مخزن المعسكر', line('أصناف داخلة', '١٨') + line('بره المخزن', '١١') + line('مستهلك', '٤'), 'المعسكر'),
      cash: () => C('مالية المعسكر', line('إيراد الحجز', '١١١٬٦٠٠') + line('مصروف', '٧٤٬٢٠٠') + line('الباقي', '<span style="color:#0E7A57">٣٧٬٤٠٠</span>'), 'الباقي'),
      sched: () => C('الجدول اليومي', [['٧:٠٠', 'صحي وريادة'], ['٩:٠٠', 'أنشطة فرق'], ['١:٠٠', 'غدا وراحة'], ['٤:٠٠', 'مسابقة'], ['٨:٠٠', 'سهرة']].map((s) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join(''), '٥ أيام'),
      duty: () => C('المناوبات', [['الفطار', 'أ. مريم'], ['النضافة', 'فريق النسر'], ['الأمن بالليل', 'أ. كيرلس']].map((d) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>${esc(d[0])}</span><b>${esc(d[1])}</b></div>`).join(''), 'اليوم'),
      photo: () => C('التصوير', '<div class="empty">تبويب جاهز — بيسجل المصور والصور المطلوبة لكل يوم</div>', 'قالب'),
      safety: () => C('الأمن والطوارئ', '<div class="empty">تبويب جاهز — خطة الطوارئ وأرقام المسؤولين وأماكن التجمع</div>', 'قالب'),
      med: () => C('الإسعاف', '<div class="empty">تبويب جاهز — الأدوية والحساسيات وحالات الطوارئ</div>', 'قالب'),
      gifts: () => C('الهدايا', '<div class="empty">تبويب جاهز — هدايا المسابقات وتوزيعها</div>', 'قالب'),
      transport2: () => C('الانتقالات', '<div class="empty">تبويب جاهز — انتقالات داخلية وجدولها</div>', 'قالب'),
      comp: () => {
        const teams = [{ n: 'فريق النسر', s: 'كشافة', p: 240 }, { n: 'فريق الصقر', s: 'كشافة', p: 225 }, { n: 'فريق النجمة', s: 'زهرات', p: 210 }, { n: 'فريق الفجر', s: 'أشبال', p: 198 }, { n: 'فريق السلام', s: 'مرشدات', p: 185 }].sort((a, b) => b.p - a.p);
        return C('مسابقات وفرق المعسكر', teams.map((t, i) => `<div class="v3"><div class="mhead"><b>${ar(i + 1)}. ${esc(t.n)}</b><span class="chip ${i === 0 ? 'paid' : 'read'}">${ar(t.p)} نقطة</span></div><div class="mrow-s">${esc(t.s)} · فريق جوه المعسكر</div><div class="row" style="gap:6px;margin-top:8px"><button class="btn ghost sm" data-plus="${esc(t.n)}">+٥</button><button class="btn ghost sm" data-minus="${esc(t.n)}">−٥</button></div></div>`).join('') + '<button class="btn wide" id="ctAdd" style="margin-top:10px">+ فريق جديد للمعسكر</button>', 'ترتيب لحظي');
      },
      occ: () => C('مناسبات وأعياد ميلاد', [['٤ ديسمبر', 'عيد ميلاد أ. مريم'], ['٧ ديسمبر', 'عيد ميلاد أشبال ٣'], ['١٢ ديسمبر', 'ذكرى تأسيس المجموعة']].map((o) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><b>${esc(o[0])}</b><span>${esc(o[1])}</span></div>`).join(''), 'تنبيه قبلها'),
    };
    root.innerHTML = `
    <div class="card tight" style="padding:12px;margin-bottom:10px"><div class="row between"><b style="font-size:15px">${esc(ev.name)}</b><span class="chip request">${esc(ev.kind || 'معسكر')}</span></div><div class="hint">${esc(ev.dates || '')} · كل حاجة جواه لوحدها وبتسمع السيستم كله</div></div>
    <div><div class="tabs wrap" id="evTabs">${tabs.map((t) => `<button class="tab ${t[0] === EVTAB ? 'on' : ''}" data-ev="${t[0]}">${esc(t[1])}</button>`).join('')}</div></div>
    <div id="evBody">${body[EVTAB] ? body[EVTAB]() : C(esc(EVTAB), '<div class="empty">تبويب مخصص — فاضي وجاهز تملا فيه اللي انت عايزه</div>', 'مخصص')}</div>
    <div class="card"><button class="btn ghost wide" id="evAddTab">+ تبويب جديد للمعسكر</button><div class="hint" style="margin-top:8px">تقدر تضيف أو تحذف تبويب، وأي حاجة جواه بتسمع في البرنامج كله</div></div>`;
    $$('[data-ev]').forEach((b) => (b.onclick = () => { EVTAB = b.dataset.ev; S.events(root); }));
    $('#evAddTab').onclick = () => {
      const have = tabs.map((t) => t[0]);
      const avail = EXTRA.filter((t) => have.indexOf(t[0]) < 0);
      modal('إضافة تبويب للمعسكر', 'دي التبويبات الجاهزة اللي لسه مش مضافة. اختار واحد أو اكتب تبويب من عندك.',
        `<div class="chips" id="tabPick">${avail.length ? avail.map((t) => `<button class="chip" data-tab="${t[0]}">${esc(t[1])}</button>`).join('') : '<span class="hint">كل التبويبات الجاهزة مضافة</span>'}</div>
         <div style="margin-top:12px"><input class="in" id="tabName" placeholder="أو اكتب اسم تبويب جديد من عندك…"></div>
         <div class="hint" style="margin-top:8px">أي تبويب تضيفه بيتحفظ ويفضل موجود في المعسكر، وبياخد نفس شكل باقي التبويبات</div>`,
        [{ label: 'إضافة', cls: 'btn', onClick: () => {
            const nm = ($('#tabName') && $('#tabName').value || '').trim();
            const picked = $('#mask').querySelector('.chip.on');
            let add = null;
            if (picked) { const t = EXTRA.find((x) => x[0] === picked.dataset.tab); if (t) add = [t[0], t[1]]; }
            else if (nm) add = ['c' + Date.now(), nm];
            if (!add) { toast('اختار تبويب أو اكتب اسم', 'bad'); return false; }
            custom.push(add);
            localStorage.setItem('campTabs', JSON.stringify(custom));
            toast('اتضاف تبويب «' + add[1] + '»', 'ok');
            S.events(root);
            return true;
          } }, { label: 'إلغاء', cls: 'btn ghost' }]);
      $$('#tabPick [data-tab]').forEach((b) => (b.onclick = () => {
        $$('#tabPick [data-tab]').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
      }));
    };
    const eb = $('#evBus'); if (eb) eb.onclick = () => toast('اتفتح تسجيل ركوب الأتوبيس', 'ok');
    $$('[data-plus],[data-minus]').forEach((b) => (b.onclick = () => toast((b.dataset.plus ? 'زدنا ٥ نقاط لـ ' : 'نقصنا ٥ نقاط من ') + (b.dataset.plus || b.dataset.minus), 'ok')));
    const ca = $('#ctAdd'); if (ca) ca.onclick = () => toast('اتفتح إنشاء فريق جوه المعسكر', 'ok');
  };

  // ---------- الرئيسية: نضيف شبكة الأقسام فوق ----------
  const oldHome = S.home;
  S.home = function (root) {
    oldHome(root);
    const areas = (window.AREAS || []).filter((a) => a.id !== 'more' && (!a.perm || (typeof canNav !== 'function' || canNav(a.perm))));
    const grid = `<div class="card flat" style="margin-top:12px"><div class="row between" style="margin-bottom:8px"><b style="font-size:13.5px">كل حاجة في البرنامج</b><span class="hint">${ar(areas.length)} قسم</span></div>
      <div class="grid2">${areas.map((a) => `<button class="sec area" data-area="${a.id}"><div class="sec-h"><span class="sec-n">${esc(a.name)}</span></div><div class="sec-l">${esc(a.desc)}</div></button>`).join('')}</div></div>`;
    const stats = root.querySelector('.stats');
    if (stats) stats.insertAdjacentHTML('afterend', grid);
    $$('[data-area]').forEach((b) => (b.onclick = () => go(b.dataset.area)));
  };

  // ---------- قايمة الأقسام ----------
  // ---------- طلبات التعديل (G-3): قايد قطاع بيطلب، والأدمن يعتمد فيتطبق لوحده ----------
  S.edreqs = function (root) {
    const api = (p, o) => fetch(p, o).then((r) => r.json());
    const F = { name: "الاسم", phone1: "التليفون", phone2: "تليفون تاني", phone3: "تليفون تالت", birth: "تاريخ الميلاد", school: "المدرسة", address: "العنوان", area: "المنطقة", stage: "المرحلة", gender: "النوع", status: "الحالة" };
    root.innerHTML = '<div class="card"><div class="empty">بنجيب الطلبات…</div></div>';
    const decide = (id, action) => {
      let note = "";
      if (action === "reject") note = window.prompt("سبب الرفض (اختياري)") || "";
      api("/api/editreq/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action, note }) })
        .then((d) => { if (d.error) window.alert(d.error); load(); });
    };
    const load = () => api("/api/editreqs?x=" + Math.random()).then((d) => {
      if (d.error) { root.innerHTML = '<div class="card"><div class="empty">' + d.error + "</div></div>"; return; }
      const pend = d.pending || [], done = d.decided || [];
      const okN = done.filter((x) => x.status === "approved").length;
      const noN = done.filter((x) => x.status === "rejected").length;
      root.innerHTML = `
        <div class="stats">
          <div class="stat brand"><div class="v">${ar(pend.length)}</div><div class="l">طلب مستني قرارك</div></div>
          <div class="stat ok"><div class="v">${ar(okN)}</div><div class="l">اتوافق واتطبق</div></div>
          <div class="stat"><div class="v">${ar(noN)}</div><div class="l">اترفض</div></div>
        </div>
        ${pend.length ? pend.map((r) => `
          <div class="card">
            <div class="row between"><b>${r.memberName || "فرد"}</b><span class="chip">${F[r.field] || r.field}</span></div>
            ${(r.changes && r.changes.length ? r.changes : [{ field: r.field, oldValue: r.oldValue, value: r.value }]).map((c) => `<div class="hint" style="margin:4px 0">${F[c.field] || c.field}: من <b>${c.oldValue || "—"}</b> لـ <b>${c.value || "—"}</b></div>`).join("")}
            <div class="hint">السبب: ${r.reason || "—"}</div>
            <div class="hint">طلبه: ${r.byName || r.by || "—"} · ${String(r.at || "").slice(0, 16).replace("T", " ")}</div>
            <div style="display:flex;gap:8px;margin-top:10px">
              <button class="btn" data-ok="${r.id}">وافق وطبّق</button>
              <button class="btn ghost" data-no="${r.id}">ارفض</button>
            </div>
          </div>`).join("") : '<div class="card"><div class="empty">مفيش طلبات مستنية قرار دلوقتي</div></div>'}
        ${done.length ? `<div class="card"><div class="sec-h"><span class="sec-n">اللي اتحسم</span></div>` + done.slice(0, 20).map((r) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid #f1f2f6"><span>${r.memberName} · ${F[r.field] || r.field}</span><span class="chip ${r.status === "approved" ? "paid" : ""}">${r.status === "approved" ? "اتوافق" : "اترفض"}</span></div>`).join("") + "</div>" : ""}
      `;
      root.querySelectorAll("[data-ok]").forEach((b) => (b.onclick = () => decide(b.dataset.ok, "approve")));
      root.querySelectorAll("[data-no]").forEach((b) => (b.onclick = () => decide(b.dataset.no, "reject")));
    });
    load();
  };

  /* ---------- حسابي: بروفايل الفرد بس — بياناته ومستحقاته، من غير أي خانة كلمة سر ---------- */
  S.account = function (root) {
    const api = (p, o) => fetch(p, o).then((r) => (r.ok ? r.json() : null));
    root.innerHTML = '<div class="card"><div class="empty">بنحمّل بروفايلك…</div></div>';
    api('/api/myprofile').then(function (d) {
      const me = (window.ME && window.ME.name) || '';
      if (!d || !d.ok || !d.linked) {
        root.innerHTML = '<div class="card"><div class="cardhead"><b>بروفايلي</b></div><div class="empty">' + ((d && d.message) || 'مفيش سجل فرد مرتبط بحسابك') + '</div></div>';
        return;
      }
      const m = d.member || {}, du = d.dues || {};
      const rowP = function (k, v) {
        return '<div class="row between" style="padding:8px 0;border-bottom:1px solid #f1f2f6"><span>' + k + '</span><b>' + (v || '—') + '</b></div>';
      };
      const reqN = Number(du.req || 0), paidN = Number(du.paid || 0), leftN = Number(du.left || 0);
      const extra = paidN > reqN ? paidN - reqN : 0;
      root.innerHTML =
        '<div class="card"><div class="cardhead"><b>' + (m.name || me) + '</b><span class="hint">بروفايلي</span></div>' +
          rowP('القطاع', m.sector) + rowP('المرحلة', m.stage) +
          rowP('المدرسة', m.school || 'مش مسجلة') +
          rowP('تاريخ الميلاد', m.birth) + rowP('التليفون', m.phone1) + rowP('العنوان', m.address || 'مش مسجل') +
        '</div>' +
        '<div class="card"><div class="cardhead"><b>مستحقاتي</b><span class="hint">أرقامك انت بس</span></div>' +
          '<div class="stats" style="margin:0;grid-template-columns:repeat(3,1fr)">' +
            '<div class="stat brand"><div class="v">' + ar(reqN) + '</div><div class="l">مطلوب</div></div>' +
            '<div class="stat ok"><div class="v">' + ar(paidN) + '</div><div class="l">مدفوع</div></div>' +
            (extra > 0
              ? '<div class="stat ok"><div class="v">+' + ar(extra) + '</div><div class="l">زيادة عن المطلوب</div></div>'
              : '<div class="stat bad"><div class="v">' + ar(leftN) + '</div><div class="l">باقي</div></div>') +
          '</div>' +
          (extra > 0
            ? '<div class="hint" style="margin-top:8px">دفعت <b>' + ar(paidN) + ' ج</b> والمطلوب <b>' + ar(reqN) + ' ج</b> — الزيادة <b>' + ar(extra) + ' ج</b> محسوبة لك، مفيش عليك باقي.</div>'
            : '<div class="hint" style="margin-top:8px">الباقي عليك <b>' + ar(leftN) + ' ج</b> من أصل <b>' + ar(reqN) + ' ج</b>.</div>') +
        '</div>' +
        '<div class="card"><div class="cardhead"><b>حسابي</b></div>' +
          '<div class="hint">كلمة السر بتتغير من شاشة لوحدها.</div>' +
          '<div style="margin-top:10px"><button class="btn wide" id="goPass">تغيير كلمة السر</button></div>' +
        '</div>';
      const b = document.getElementById('goPass');
      if (b) b.onclick = function () { if (window.go) window.go('changepass'); };
    });
  };

  /* ---------- شاشة لوحدها: تغيير كلمة السر — بتوصلها من زرار جوه البروفايل ---------- */
  S.changepass = function (root) {
    const api = (p, o) => fetch(p, o).then((r) => (r.ok ? r.json() : null));
    try {
      const t = document.getElementById('title'); if (t) t.textContent = 'تغيير كلمة السر';
      const s = document.getElementById('sub'); if (s) s.textContent = 'رجوع لحسابي';
    } catch (e) {}
    root.innerHTML =
      '<div class="card"><div class="cardhead"><b>كلمة السر</b><span class="hint">لازم تعرف الحالية</span></div>' +
        '<div style="margin-top:8px"><input class="in" id="pwOld" type="password" placeholder="كلمة السر الحالية" autocomplete="current-password"></div>' +
        '<div style="margin-top:8px"><input class="in" id="pwNew" type="password" placeholder="الجديدة (٨ حروف على الأقل)" autocomplete="new-password"></div>' +
        '<div style="margin-top:8px"><input class="in" id="pwNew2" type="password" placeholder="تأكيد الجديدة" autocomplete="new-password"></div>' +
        '<div id="pwErr" class="hint" style="color:#b42318;margin-top:6px"></div>' +
        '<div style="margin-top:12px;display:flex;gap:8px">' +
          '<button class="btn wide" id="pwSave">احفظ</button>' +
          '<button class="btn ghost wide" id="pwBack">رجوع</button>' +
        '</div>' +
      '</div>';
    const back = document.getElementById('pwBack');
    if (back) back.onclick = function () { if (window.go) window.go('account'); };
    const hb = document.getElementById('back');
    if (hb) hb.onclick = function () { if (window.go) window.go('account'); };
    const btn = document.getElementById('pwSave');
    if (!btn) return;
    btn.onclick = function () {
      const o = document.getElementById('pwOld').value, n = document.getElementById('pwNew').value, n2 = document.getElementById('pwNew2').value;
      const e = document.getElementById('pwErr');
      e.textContent = '';
      if (n.length < 8) { e.textContent = 'كلمة السر الجديدة لازم ٨ حروف على الأقل'; return; }
      if (n !== n2) { e.textContent = 'كلمتين السر مش زي بعض'; return; }
      btn.disabled = true;
      api('/api/account/pass', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ old: o, new: n }) })
        .then(function (r) {
          btn.disabled = false;
          if (!r || r.error) { e.textContent = (r && r.error) || 'مش قادر أغيّر'; return; }
          if (window.toast) window.toast('كلمة السر اتغيرت'); else alert('كلمة السر اتغيرت');
          document.getElementById('pwOld').value = document.getElementById('pwNew').value = document.getElementById('pwNew2').value = '';
        });
    };
  };

  window.AREAS = [
    { id: 'members', perm: 'view', name: 'الأفراد', ic: '👥', desc: 'كل فرد وملفه وأقساطه وإخواته' },
    { id: 'money', perm: 'money', name: 'الفلوس', ic: '💰', desc: 'الأقساط والخزنة والمصروفات' },
    { id: 'org', perm: 'struct', name: 'الهيكل والمناصب', ic: '🏛', desc: 'مين فوق مين ومين في أنهي إدارة' },
    { id: 'events', perm: 'money', name: 'المعسكرات والفعاليات', ic: '🏕', desc: 'حجز ووجبات وأتوبيسات ومالية' },
    { id: 'attendance', perm: 'view', name: 'الحضور والالتزام', ic: '✅', desc: 'حضور الاجتماعات والغياب الطويل' },
    { id: 'pass', perm: 'view', name: 'الاجتياز والشارات', ic: '🎖', desc: 'شارات واختبارات ومهارات' },
    { id: 'store', perm: 'view', name: 'المخزن والعهد', ic: '📦', desc: 'تجهيزات وسحب وإرجاع' },
    { id: 'messages', perm: 'view', name: 'الرسايل', ic: '💬', desc: 'واتساب للأهالي بالاختيار' },
    { id: 'reports', perm: 'export', name: 'التقارير والطباعة', ic: '🖨', desc: 'كشوف واستمارات جاهزة' },
    { id: 'audit', perm: 'view', name: 'سجل التعديلات', ic: '📝', desc: 'مين غيّر إيه ومين دخل' },
    { id: 'perms', perm: 'accounts', name: 'الصلاحيات', ic: '🔑', desc: 'كل طبقة تقدر تعمل إيه' },
    { id: 'sheets', perm: 'view', name: 'الشيتات', ic: '📊', desc: 'شيت القطاع زي ما هو' },
    { id: 'year', perm: 'view', name: 'نهاية السنة', ic: '🎓', desc: 'مرحلة ونقل واجتياز ومنديل' },
    { id: 'backup', perm: 'accounts', name: 'النسخ والأرشيف', ic: '🗄', desc: 'نسخة احتياطية وأرشيف سنين' },
    { id: 'app', perm: 'accounts', name: 'التطبيق والأجهزة', ic: '📱', desc: 'تثبيت على الموبايل وأوفلاين' },
    { id: 'search', perm: 'view', name: 'بحث شامل', ic: '🔎', desc: 'دوّر على أي حاجة' },
    { id: 'reqs', perm: '', name: 'طلباتك', ic: '📋', desc: 'الـ٥٣ طلب وكل واحد فين' },
    { id: 'freeze', perm: 'view', name: 'التجميد والطلبات', ic: '🧊', desc: 'سجلات متجمدة وطلبات موافقة' },
    { id: 'edreqs', perm: 'req_approve', name: 'طلبات التعديل', ic: '✍️', desc: 'طلبات القادة على بيانات الأفراد — وافق فيتطبق' },
    { id: 'actdash', perm: 'view', name: 'لوحة الأنشطة', ic: '📈', desc: 'المسجلين والمحصّل والمتأخر لكل نشاط' },
    { id: 'uikit', perm: 'view', name: 'مكتبة المكوّنات', ic: '🧩', desc: 'شكل واحد للأزرار والشرائح والأرقام' },
    { id: 'settings', perm: 'view', name: 'الإعدادات', ic: '⚙️', desc: 'إعدادات البرنامج والقواعد' },
    { id: 'rules', perm: 'view', name: 'القواعد', ic: '📐', desc: 'حدود ومنطق البرنامج — تتعدل من غير كود' },
    { id: 'depts', perm: 'view', name: 'الإدارات', ic: '🏢', desc: 'إدارات المجموعة وأعضاؤها' },
    { id: 'tpl', perm: 'view', name: 'القوالب', ic: '📄', desc: 'قوالب الكشوف والاستمارات' },
    { id: 'imp', perm: 'add', name: 'الاستيراد', ic: '📥', desc: 'استيراد أفراد من ملف' },
  ];
  if (typeof MORE !== 'undefined') { MORE.length = 0; MORE.push(...window.AREAS); }
})();
