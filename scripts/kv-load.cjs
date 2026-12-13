#!/usr/bin/env node
/* نقل نسخة KV إلى قاعدة Postgres (Supabase أو محلية) — Node عشان SSL شغال (psql عندنا من غير SSL).
   الاستخدام:
     node scripts/kv-load.js --uri-file /path/password --backup /downloads/scout-kv-backup-2026-12-10.json --do init,load,verify
*/
const fs = require('fs');
const path = require('path');

function arg(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : dflt;
}

const uriFile = arg('uri-file');
const backupPath = arg('backup');
const todo = String(arg('do', 'init,load,verify')).split(',').map((s) => s.trim());

if (!uriFile) { console.error('لازم --uri-file'); process.exit(2); }

function client() {
  const { Client } = require(path.join(__dirname, '..', 'node_modules', 'pg'));
  const uri = fs.readFileSync(uriFile, 'utf8').trim();
  const cfg = { connectionTimeoutMillis: 15000 };
  if (uri.includes('host=')) {
    /* صيغة السوكيت: postgresql://user@/db?host=/tmp/... */
    const q = uri.split('?')[1] || '';
    const params = new URLSearchParams(q);
    const head = uri.split('?')[0].replace('postgresql://', '');
    const user = decodeURIComponent(head.split('@')[0].split(':')[0]);
    const db = head.split('@')[1] ? head.split('@')[1].replace(/^\//, '') : 'postgres';
    Object.assign(cfg, { host: params.get('host'), database: db, user, password: decodeURIComponent((head.split('@')[0].split(':')[1] || '')) });
  } else {
    const u = new URL(uri);
    Object.assign(cfg, { host: u.hostname, port: Number(u.port || 5432), database: u.pathname.replace(/^\//, '') || 'postgres', user: decodeURIComponent(u.username), password: decodeURIComponent(u.password) });
    const isLocal = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (!isLocal) cfg.ssl = { rejectUnauthorized: false };
  }
  return new Client(cfg);
}

const SKIP = ['c:', 'last:'];

(async () => {
  const c = client();
  await c.connect();
  console.log('متصل بـ', (await c.query('select current_database() as d, current_user as u')).rows[0]);

  if (todo.includes('init')) {
    await c.query('CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
    await c.query('CREATE TABLE IF NOT EXISTS kvver (id int PRIMARY KEY, v bigint NOT NULL DEFAULT 0)');
    await c.query('INSERT INTO kvver (id, v) VALUES (1, 0) ON CONFLICT (id) DO NOTHING');
    console.log('الجدولين جاهزين: kv · kvver');
  }

  if (todo.includes('load')) {
    const doc = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    const keys = doc.keys || {};
    const rows = [];
    let skipped = 0;
    for (const [k, v] of Object.entries(keys)) {
      if (SKIP.some((p) => k.startsWith(p))) { skipped++; continue; }
      let val = v && typeof v === 'object' ? v.v : v;
      if (val === undefined || val === null) val = '';
      if (typeof val !== 'string') val = JSON.stringify(val);
      const ts = v && typeof v === 'object' ? v.updated_at : null;
      rows.push([k, val, ts]);
    }
    console.log('مفاتيح في النسخة:', Object.keys(keys).length, '· هتترفع:', rows.length, '· كاش متخطى:', skipped);
    const t0 = Date.now();
    for (let i = 0; i < rows.length; i += 40) {
      const chunk = rows.slice(i, i + 40);
      const vals = [];
      const params = [];
      chunk.forEach((r, j) => {
        vals.push(`($${j * 3 + 1}, $${j * 3 + 2}, COALESCE($${j * 3 + 3}::timestamptz, now()))`);
        params.push(r[0], r[1], r[2]);
      });
      await c.query(`INSERT INTO kv (k, v, updated_at) VALUES ${vals.join(',')} ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at`, params);
    }
    await c.query('UPDATE kvver SET v = (SELECT COALESCE(max(extract(epoch from updated_at) * 1000), 0)::bigint FROM kv) WHERE id = 1');
    console.log('اترفع في', ((Date.now() - t0) / 1000).toFixed(1), 'ثانية');
  }

  if (todo.includes('keys')) {
    /* تحميل مفاتيح محددة بالاسم من النسخة (إعدادات مثلًا) — مفيش أي مفتاح تاني */
    const only = String(arg('only-keys', '')).split(',').map((x) => x.trim()).filter(Boolean);
    if (!only.length) { console.error('لازم --only-keys'); process.exit(1); }
    const docK = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    for (const k of only) {
      const raw = docK.keys[k];
      if (!raw) { console.error('المفتاح مش موجود في النسخة:', k); process.exit(1); }
      const val = raw && typeof raw === 'object' ? raw.v : raw;
      await c.query('INSERT INTO kv (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = now()', [k, typeof val === 'string' ? val : JSON.stringify(val)]);
      console.log('اتكتب مفتاح:', k, '·', String(typeof val === 'string' ? val : JSON.stringify(val)).length, 'بايت');
    }
    await c.query('UPDATE kvver SET v = (SELECT COALESCE(max(extract(epoch from updated_at) * 1000), 0)::bigint FROM kv) WHERE id = 1');
  }

  if (todo.includes('account')) {
    /* نطاق الانتقال المتفق عليه: الجداول + حساب Kero بس، مستند فاضي (صفر أفراد/دفعات/حضور). */
    const doc0 = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    const keys0 = doc0.keys || {};
    const onlyUser = arg('only-user');
    const accRaw = keys0.accounts && (keys0.accounts.v !== undefined ? keys0.accounts.v : keys0.accounts);
    const acc = JSON.parse(accRaw);
    const keep = onlyUser ? acc.filter((a) => String(a.user) === String(onlyUser)) : acc;
    if (!keep.length) { console.error('مفيش حساب مطابق لـ', onlyUser); process.exit(1); }
    await c.query("INSERT INTO kv (k, v) VALUES ('accounts', $1) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = now()", [JSON.stringify(keep)]);
    const old = JSON.parse(keys0.db_v1.v !== undefined ? keys0.db_v1.v : keys0.db_v1);
    const empty = {
      v: old.v || 1, season: old.season || '', source: old.source || '',
      members: [], payments: [], changes: [], att: [], meetings: [],
      seq: old.seq || 1000, kv: old.kv || {}, updated_at: new Date().toISOString()
    };
    await c.query("INSERT INTO kv (k, v) VALUES ('db_v1', $1) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = now()", [JSON.stringify(empty)]);
    await c.query('UPDATE kvver SET v = (SELECT COALESCE(max(extract(epoch from updated_at) * 1000), 0)::bigint FROM kv) WHERE id = 1');
    console.log('اتكتب: accounts (' + keep.length + ' حساب: ' + keep.map((a) => a.user).join(',') + ') + db_v1 فاضي (أفراد 0 · دفعات 0 · حضور 0)');
  }

  if (todo.includes('verify')) {
    const doc = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    const keys = doc.keys || {};
    const expected = Object.keys(keys).filter((k) => !SKIP.some((p) => k.startsWith(p)));
    const n = Number((await c.query('select count(*)::int as n from kv')).rows[0].n);
    console.log('عدد المفاتيح:', n, '· المتوقع:', expected.length, n === expected.length ? '· مطابق' : '· مختلف');
    const dbv1 = (await c.query("select v from kv where k='db_v1'")).rows[0];
    const membersDb = dbv1 ? (JSON.parse(dbv1.v).members || []).length : 0;
    const membersFile = (JSON.parse(keys.db_v1.v).members || []).length;
    console.log('أفراد db_v1: قاعدة', membersDb, '· ملف', membersFile, membersDb === membersFile ? '· مطابق' : '· مختلف');
    const acc = (await c.query("select v from kv where k='accounts'")).rows[0];
    console.log('الحسابات:', acc ? JSON.parse(acc.v).length : 0);
    const pay = Number((await c.query("select count(*)::int as n from kv where k like 'pay:%'")).rows[0].n);
    console.log('مفاتيح الدفعات:', pay);
    const mx = (await c.query('select max(updated_at)::text as m from kv')).rows[0].m;
    const ver = (await c.query('select v from kvver where id=1')).rows[0].v;
    console.log('أحدث تحديث:', mx, '· kvver:', ver);
  }

  await c.end();
})().catch((e) => { console.error('فشل:', (e && e.message) || e); process.exit(1); });
