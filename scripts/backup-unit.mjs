// فحص وحدة لمنطق النسخة اليومية من غير سيرفر ولا قاعدة بيانات:
// مخزن مفاتيح وهمي في الذاكرة، ونتأكد إن النسخة بتتعمل مرة واحدة في اليوم،
// وإن الاحتفاظ بيقف عند ١٤، وإن النسخة اللي بقالها يوم بتتعوّض.
// التشغيل: node scripts/backup-unit.mjs  → بيطبع JSON فيه pass/fail
import { dailyBackupIfDue, takeSnapshot, BACKUP_KEEP } from '../src/index.js';

const store = new Map();
const KV = {
  async get(k) { return store.has(k) ? store.get(k) : null; },
  async put(k, v) { store.set(k, String(v)); },
  async delete(k) { store.delete(k); },
  async list() { return { keys: [...store.keys()].map((name) => ({ name })) }; },
};
const env = { SCOUT_KV: KV };

// بيانات مقروءة عشان النسخة تبقى أكبر من ١٠٠٠ بايت زي الحقيقية
store.set('ledger', JSON.stringify(Array.from({ length: 60 }, (_, i) => ({ k: 'm' + i, name: 'فرد تجريبي ' + i, paid: i * 10 }))));
store.set('store', JSON.stringify(Array.from({ length: 40 }, (_, i) => ({ id: i, name: 'صنف ' + i }))));
store.set('camp', JSON.stringify({ id: 1, name: 'معسكر تجريبي' }));

const R = [];
const chk = (name, cond, detail) => { R.push({ name, ok: !!cond, detail: detail === undefined ? '' : String(detail) }); };

const today = new Date().toISOString().slice(0, 10);
const list = async () => JSON.parse((await KV.get('backups')) || '[]');

// ١) أول تشغيل: بتتعمل نسخة واحدة
const a = await dailyBackupIfDue(env, { reason: 'server' });
chk('أول تشغيل بيعمل نسخة', a.taken === true && (await list()).length === 1, JSON.stringify({ taken: a.taken, n: (await list()).length }));
chk('النسخة متعلّمة تلقائية بسببها', a.rec.auto === true && a.rec.reason === 'server', a.rec.reason);
chk('تاريخ النسخة النهاردة', String(a.rec.ts).slice(0, 10) === today, a.rec.ts);
chk('حجم النسخة معقول', a.rec.bytes > 1000, a.rec.bytes);
chk('محتوى النسخة اتحفظ في مفتاح لوحده', (await KV.get('backup:' + a.rec.id)) !== null, 'backup:' + a.rec.id);

// ٢) تشغيل تاني في نفس اليوم: مفيش نسخة زيادة
const b = await dailyBackupIfDue(env, { reason: 'server' });
chk('نفس اليوم مايعملش نسخة تانية', b.taken === false && (await list()).length === 1, JSON.stringify({ taken: b.taken, n: (await list()).length }));

// ٣) زيارة في نفس اليوم كمان: مفيش نسخة زيادة (ده اللي كان بيحصل قبل كده)
const c = await dailyBackupIfDue(env, { reason: 'visit' });
chk('الزيارة في نفس اليوم مايعملش نسخة', c.taken === false && (await list()).length === 1, (await list()).length);

// ٤) نسخة يدوية بتتضاف وبتاخد علامة يدوية
const d = await takeSnapshot(env, { auto: false, reason: 'manual', who: 'أدمن' });
chk('النسخة اليدوية بتتضاف', d.list.length === 2 && d.rec.auto === false && d.rec.reason === 'manual', JSON.stringify({ n: d.list.length, auto: d.rec.auto }));

// ٥) يوم جديد (آخر نسخة بقالها يوم): بتتعمل نسخة جديدة
const lst = await list();
lst[lst.length - 1].ts = new Date(Date.now() - 86400000).toISOString();
await KV.put('backups', JSON.stringify(lst));
const e = await dailyBackupIfDue(env, { reason: 'cron' });
chk('يوم جديد بيعمل نسخة جديدة', e.taken === true && (await list()).length === 3, JSON.stringify({ taken: e.taken, n: (await list()).length }));
chk('نسخة الـ cron متعلّمة تلقائية', e.rec.auto === true && e.rec.reason === 'cron', e.rec.reason);

// ٦) الاحتفاظ: ١٤ بالكتير
for (let i = 0; i < 20; i++) {
  const l2 = await list();
  l2.push({ id: Date.now() + i, ts: new Date(Date.now() - (i + 2) * 86400000).toISOString(), bytes: 5000, auto: true, reason: 'server' });
  await KV.put('backups', JSON.stringify(l2));
}
const f = await takeSnapshot(env, { auto: true, reason: 'server' });
chk('الاحتفاظ بيقف عند ' + BACKUP_KEEP, f.list.length === BACKUP_KEEP, f.list.length);
chk('أقدم نسخة اتشالت', f.list.length === BACKUP_KEEP && f.list[0].id !== f.list[f.list.length - 1].id, f.list.length);

// ٧) النسخة فيها المفاتيح المطلوبة
const snap = JSON.parse(await KV.get('backup:' + f.rec.id));
chk('النسخة فيها سجل ومخزن ومعسكر', ['ledger', 'store', 'camp'].every((k) => k in snap), Object.keys(snap).join(','));

const pass = R.filter((x) => x.ok).length;
console.log(JSON.stringify({ pass, fail: R.length - pass, total: R.length, results: R }, null, 1));
process.exit(R.every((x) => x.ok) ? 0 : 1);
