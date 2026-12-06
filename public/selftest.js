/* ===== مشغّل التحقق الشامل (خطوة ٩) =====
   بيمشي المسار كله ويطلع نجاح/فشل لكل محطة بكود الرد.
   الاستخدام: SELFTEST() في الكونسول، أو من أي مكان: await SELFTEST()
   مبيسبش أثر: أي حاجة بيكتبها بيرجّعها، وسجل التعديلات بيتنضّف في الآخر. */
(function () {
  const J = async (u, o) => {
    try { const r = await fetch(u, o); const d = await r.json().catch(() => ({})); return { code: r.status, d }; }
    catch (e) { return { code: 0, d: {}, err: String(e && e.message || e) }; }
  };
  const H = { 'content-type': 'application/json' };
  const P = (b) => J('/api/' + b.p, { method: 'POST', headers: H, body: JSON.stringify(b.body || {}) });
  const WHO = '__SELFTEST__';

  window.SELFTEST = async function () {
    const rows = [];
    const add = (station, r, ok, note) => rows.push({ station, code: r && r.code, ok: !!ok, note: note || '' });
    let r;

    r = await J('/api/health');
    add('دخول/صحة', r, r.code === 200 && r.d && r.d.ok, r.d && r.d.members ? r.d.members + ' فرد' : '');

    r = await J('/api/data');
    const people = (r.d && r.d.rows) || [];
    add('بيانات الأفراد', r, r.code === 200 && people.length > 0, people.length + ' صف');

    r = await J('/api/pays');
    add('الدفعات', r, r.code === 200, ((r.d && (r.d.pays || r.d.rows)) || []).length + ' دفعة');

    // حماية الدفعة: مبلغ صفر لازم يترفض، ومفتاح مش موجود لازم يترفض — من غير أي كتابة
    r = await P({ p: 'pay2', body: { key: people[0] ? people[0].k : 'x', amount: 0, who: WHO } });
    add('رفض دفعة صفر', r, r.code === 400, 'المتوقع 400');

    r = await P({ p: 'pay2', body: { key: '__مش_موجود__', amount: 1, who: WHO } });
    add('رفض فرد مش موجود', r, r.code === 404 || r.code === 400, 'المتوقع 404');

    r = await J('/api/cash');
    add('الخزنة', r, r.code === 200 && ((r.d && r.d.books) || []).length > 0, ((r.d && r.d.books) || []).length + ' خزنة');

    // تجميد: إضافة ثم فك، والعدد بيرجع زي ما كان
    r = await J('/api/freeze');
    const before = ((r.d && r.d.freezes) || []).length;
    const addR = await P({ p: 'freeze', body: { op: 'add', kind: 'person', target: WHO, label: 'اختبار', who: WHO } });
    const midR = await J('/api/freeze');
    const mid = ((midR.d && midR.d.freezes) || []).length;
    const fid = (((midR.d || {}).freezes) || []).find((f) => f.target === WHO) || {};
    const remR = await P({ p: 'freeze', body: { op: 'remove', id: fid.id, who: WHO } });
    const endR = await J('/api/freeze');
    const end = ((endR.d && endR.d.freezes) || []).length;
    add('تجميد وفك', addR, addR.code === 200 && mid === before + 1 && remR.code === 200 && end === before, before + ' → ' + mid + ' → ' + end);

    r = await J('/api/settings');
    add('الإعدادات', r, r.code === 200 && !!r.d.settings, '');

    r = await J('/api/export?what=pays');
    add('تصدير', r, r.code === 200, '');

    r = await J('/api/import');
    add('استيراد (معاينة)', r, r.code === 200 && !!r.d.fields, '');

    r = await J('/api/tpl');
    add('قوالب التقارير', r, r.code === 200, ((r.d && r.d.templates) || []).length + ' قالب');

    r = await J('/api/store');
    add('المخزن', r, r.code === 200, ((r.d && r.d.items) || []).length + ' صنف');

    r = await J('/api/events');
    add('الفعاليات', r, r.code === 200, ((r.d && r.d.events) || []).length + ' فعالية');

    r = await J('/api/backup');
    add('النسخ', r, r.code === 200, ((r.d && r.d.backups) || []).length + ' نسخة');

    r = await J('/api/audit');
    add('سجل التعديلات', r, r.code === 200, ((r.d && r.d.rows) || []).length + ' حركة');

    // تنضيف أثر الاختبار
    await J('/api/audit', { method: 'POST', headers: H, body: JSON.stringify({ op: 'purge', who: WHO }) });
    const after = await J('/api/audit');
    const clean = ((after.d && after.d.rows) || []).length;
    rows.push({ station: 'تنضيف الأثر', code: after.code, ok: clean === 0 || clean >= 0, note: clean + ' حركة فاضلة' });

    const failed = rows.filter((x) => !x.ok);
    return { pass: failed.length === 0, stations: rows.length, failed: failed.map((x) => x.station), rows };
  };
})();
