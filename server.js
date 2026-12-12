// Node web service (Render) that serves the same routes as the Cloudflare worker,
// with the document store and the KV-style key store backed by Postgres (Neon).
// No app rewrite: src/index.js is imported as-is and its fetch handler is called.
import http from 'node:http';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker, { tblDocLoad, dailyBackupIfDue } from './src/index.js';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { zipStore, walk } from './src/archive.js';

// عملية واحدة بتخدم الجميع: رفض غير ملتقط واحد (زي أمر تدقيق فشل ومحدش استناه) كان بيقفل السيرفر كله.
// بنسجّله ونكمّل بدل ما الخدمة تقع.
process.on('unhandledRejection', (e) => {
  try { console.error('[unhandledRejection]', (e && e.message) || e); } catch (x) {}
});
process.on('uncaughtException', (e) => {
  try { console.error('[uncaughtException]', (e && e.stack) || e); } catch (x) {}
});
let __writeChain = Promise.resolve();
function withWriteLock(fn) {
  const run = __writeChain.then(fn, fn);
  __writeChain = run.catch(() => {});
  return run;
}
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const PORT = Number(process.env.PORT || 10000);

/* ---------------- key/value store (document + every KV key) ----------------
   The whole key set (document included, ~1 MB) is loaded once into process
   memory at boot. Every read is served from memory. Writes go straight to
   Postgres and then update memory, and a single small version row is checked
   at most every CACHE_TTL ms so a write from anywhere else is picked up.
   Neon is therefore touched rarely: no document read per request. */
let pool = null;
// سياق المعاملة: أي أمر بيتنفذ جوه withTx بيروح على نفس الاتصال ونفس المعاملة،
// حتى لو الكود اللي جوه بيستخدم env.DB.prepare عادي.
const txCtx = new AsyncLocalStorage();
const mem = new Map();          // used only when there is no DATABASE_URL
const CACHE = new Map();        // key -> text, process memory
/* كاش ردود الشاشات: كان بيتحفظ في جدول kv، فكان بيخلّي الجدول مليان صفوف مالهاش لازمة.
   بقى في ذاكرة العملية بس — نفس السرعة، والجدول kv بيفضل فاضي. */
const RCACHE = new Map();       // response cache: key -> text (process memory only)
const RCACHE_MAX = 4000;        // سقف بسيط عشان الذاكرة ماتكبرش
function isCacheKey(k) {
  const s = String(k || '');
  return s.indexOf('c:') === 0 || s.indexOf('last:') === 0;
}
function tablesMode() {
  return String(process.env.DATA_MODE || '').toLowerCase() === 'tables';
}
/* مفاتيح داخلية البرنامج بيكتبها لوحده (سجل الدخول، سجل التدقيق القديم، عدّاد الزيارات،
   أكواد كلمة السر المؤقتة، وعدّاد محاولات «نسيت كلمة السر»). في وضع الجداول بتتحفظ
   في جدول meta بدل kv، عشان الجدول kv يفضل فاضي ومعاه نفس السلوك بالحرف. */
function isMetaKey(k) {
  const s = String(k || '');
  if (!tablesMode()) return false;
  if (s === 'logins' || s === 'audit_log' || s === 'visits') return true;
  return s.indexOf('auth:reset:') === 0 || s.indexOf('forgot:try:') === 0 || s.indexOf('auth:fail:') === 0 || s === 'edit_requests';
}
const CACHE_TTL = 5000;         // ms between version checks
let verLocal = 0;
let verChecked = 0;
let cacheHits = 0;
let cacheMisses = 0;

async function storeInit() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log('[store] DATABASE_URL not set - in-memory store (local test only)');
    return;
  }
  const pg = (await import('pg')).default;
  pool = new pg.Pool({
    connectionString: url,
    ssl: /sslmode=require|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined,
    max: 4,
  });
  // البحث في public صريح على كل اتصال: بولر Neon أحيانًا بيفتح الجلسة من غير search_path،
  // وساعتها كل استعلام بيفشل بـ «relation does not exist». البولر بيرفض options في الاتصال،
  // فبنضبطها بعد ما الاتصال يتفتح.
  pool.on('connect', (client) => { client.query('SET search_path TO public').catch(() => {}); });
  await pool.query('CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
  await pool.query('CREATE TABLE IF NOT EXISTS kvver (id int PRIMARY KEY, v bigint NOT NULL DEFAULT 0)');
  await pool.query('INSERT INTO kvver (id, v) VALUES (1, 0) ON CONFLICT (id) DO NOTHING');
  const n = await pool.query('SELECT count(*)::int AS n FROM kv');
  console.log('[store] postgres ready, keys:', n.rows[0].n);
}

async function dbVersion() {
  const r = await pool.query('SELECT v FROM kvver WHERE id = 1');
  return Number(r.rows[0] ? r.rows[0].v : 0);
}
async function bumpVersion() {
  const r = await pool.query('UPDATE kvver SET v = v + 1 WHERE id = 1 RETURNING v');
  verLocal = Number(r.rows[0] ? r.rows[0].v : verLocal + 1);
  verChecked = Date.now();
}

/* one bulk read at boot: the document and every key live in memory afterwards */
async function warmCache() {
  if (!pool) return;
  const r = await pool.query('SELECT k, v FROM kv');
  CACHE.clear();
  for (const row of r.rows) { if (!isCacheKey(row.k)) CACHE.set(row.k, row.v); }
  verLocal = await dbVersion();
  verChecked = Date.now();
  const bytes = r.rows.reduce((a, x) => a + (x.v ? x.v.length : 0), 0);
  console.log('[store] warmed', CACHE.size, 'keys,', Math.round(bytes / 1024), 'KB, ver', verLocal);
}

/* a write elsewhere (another process, a manual psql edit) bumps the version row */
async function refreshIfStale() {
  if (!pool) return;
  if (Date.now() - verChecked < CACHE_TTL) return;
  const v = await dbVersion();
  verChecked = Date.now();
  if (v !== verLocal) {
    verLocal = v;
    await warmCache();
    console.log('[store] reloaded from postgres, ver', v);
  }
}

async function kvGet(k) {
  if (isCacheKey(k)) return RCACHE.has(k) ? RCACHE.get(k) : null;
  if (isMetaKey(k) && pool) {
    try {
      const r = await pool.query('SELECT v FROM meta WHERE k = $1', [String(k)]);
      return r.rows[0] ? r.rows[0].v : null;
    } catch (e) { return null; }
  }
  if (!pool) return mem.has(k) ? mem.get(k) : null;
  await refreshIfStale();
  if (CACHE.has(k)) { cacheHits++; return CACHE.get(k); }
  cacheMisses++;
  const r = await pool.query('SELECT v FROM kv WHERE k = $1', [k]);
  const v = r.rows[0] ? r.rows[0].v : null;
  if (v === null) CACHE.delete(k); else CACHE.set(k, v);
  return v;
}
async function kvPut(k, v) {
  const text = typeof v === 'string' ? v : JSON.stringify(v);
  if (isCacheKey(k)) {
    if (RCACHE.size >= RCACHE_MAX) {
      const drop = Math.floor(RCACHE_MAX / 4);
      let i = 0;
      for (const kk of RCACHE.keys()) { RCACHE.delete(kk); if (++i >= drop) break; }
    }
    RCACHE.set(k, text);
    return;
  }
  if (isMetaKey(k) && pool) {
    try {
      await pool.query('INSERT INTO meta (id, k, v) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM meta), $1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v', [String(k), text]);
    } catch (e) { console.log('[store] meta put failed:', e && e.message); }
    return;
  }
  if (!pool) { mem.set(k, text); return; }
  await pool.query(
    'INSERT INTO kv (k, v, updated_at) VALUES ($1, $2, now()) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = now()',
    [k, text]
  );
  CACHE.set(k, text);
  try { const tx = txCtx.getStore(); if (tx && tx.dirty) tx.dirty.add(k); } catch (e) {}
  await bumpVersion();
}
async function kvDelete(k) {
  if (isCacheKey(k)) { RCACHE.delete(k); return; }
  if (isMetaKey(k) && pool) {
    try { await pool.query('DELETE FROM meta WHERE k = $1', [String(k)]); } catch (e) {}
    return;
  }
  if (!pool) { mem.delete(k); return; }
  await pool.query('DELETE FROM kv WHERE k = $1', [k]);
  CACHE.delete(k);
  await bumpVersion();
}
async function kvList() {
  if (!pool) return { keys: [...mem.keys()].map((name) => ({ name })), list_complete: true };
  await refreshIfStale();
  const r = await pool.query("SELECT k FROM kv WHERE k NOT LIKE 'c:%' AND k NOT LIKE 'last:%' ORDER BY k");
  return { keys: r.rows.map((x) => ({ name: x.k })), list_complete: true };
}

const KV = { get: kvGet, put: kvPut, delete: kvDelete, list: kvList };

/* ---------------- D1-compatible shim over Postgres ----------------
   Screens that still ask the database get their real answer when the table
   exists in Postgres, and an empty answer when it does not. Writes to a table
   that does not exist raise a clear error instead of pretending to save. */
function toPg(sql) {
  let i = 0;
  return String(sql).replace(/\?/g, () => '$' + (++i));
}
function isMissing(e) {
  const m = String((e && e.message) || '');
  return /does not exist|no such table|syntax error|column .* does not exist|relation .* does not exist/i.test(m);
}
function stmt(sql, params) {
  const run = () => {
    if (!pool) throw new Error('no database configured');
    const tx = txCtx.getStore();
    const q = (tx ? tx.client : pool).query(toPg(sql), params);
    // أي أمر بيفشل جوه معاملة بيلغي المعاملة كلها في Postgres. لو حد فوق سايب الغلط
    // وعدّى (زي سجل التعديلات اللي مش المفروض يوقف الطلب)، لازم المعاملة ماتتحفظش
    // وتقول فشل — مش تتحفظ فاضية والطلب يقول «تم».
    return q.catch((e) => { if (tx) tx.failed = tx.failed || e; throw e; });
  };
  return {
    bind: (...p) => stmt(sql, p),
    runTx: async (client) => {
      const r = await client.query(toPg(sql), params);
      return { success: true, meta: { changes: r.rowCount } };
    },
    all: async () => {
      try { const r = await run(); return { results: r.rows, success: true }; }
      catch (e) { if (isMissing(e)) return { results: [], success: true }; throw e; }
    },
    first: async () => {
      try { const r = await run(); return r.rows[0] || null; }
      catch (e) { if (isMissing(e)) return null; throw e; }
    },
    run: async () => {
      const r = await run();
      return { success: true, meta: { changes: r.rowCount } };
    },
    raw: async () => {
      const r = await run();
      return r.rows.map((o) => Object.values(o));
    },
  };
}
const DB = {
  prepare: (sql) => stmt(sql, []),
  // الأوامر بتتنفذ بالترتيب واحد ورا التاني، مش في نفس الوقت: فيه أوامر بتقرأ صف كتبه الأمر اللي قبلها
  // (زي سطر الخزنة اللي بيدور على الدفعة)، ولو اتنفذوا مع بعض الصف مابيكونش موجود لسه فالسطر بيضيع.
  // الدفعة كلها بتتنفذ في معاملة واحدة على اتصال واحد: يا كلها تتحفظ يا مفيش حاجة منها.
  // لو أي أمر فشل بنرجّع اللي قبله (ROLLBACK) وبنرمي الغلط، فالطلب يقول فشل
  // بدل ما يسيب دفعة نصها متسجل ونصها لا.
  batch: async (list) => {
    const out = [];
    if (!pool) return out;
    const ambient = txCtx.getStore();
    if (ambient) {
      for (const s of list) out.push(await s.run());
      return out;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const s of list) {
        if (s && typeof s.runTx === 'function') out.push(await s.runTx(client));
        else out.push(await s.run());
      }
      await client.query('COMMIT');
      return out;
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch (e2) {}
      throw e;
    } finally {
      try { client.release(); } catch (e3) {}
    }
  },
  exec: async (sql) => {
    const r = await pool.query(sql);
    return { count: r.rowCount };
  },
};

/* معاملة واحدة حوالين أي شغل بيكتب أكتر من صف: يا كله يتحفظ يا مفيش حاجة منه.
   لو الكود جوه رمى غلط، بنرجّع كل حاجة (ROLLBACK) وبنرمي الغلط بره عشان الطلب يقول فشل. */
async function withTx(fn) {
  if (!pool) return await fn();
  const ambient = txCtx.getStore();
  if (ambient) return await fn();
  const client = await pool.connect();
  const ctx = { client, dirty: new Set(), failed: null };
  try {
    await client.query('BEGIN');
    const out = await txCtx.run(ctx, fn);
    if (ctx.failed) throw ctx.failed;
    await client.query('COMMIT');
    return out;
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch (e2) {}
    // اللي اتكتب جوه معاملة اترجعت مبقاش في القاعدة، فلازم يتشال من الذاكرة كمان
    // عشان القراءة اللي بعدها ماتجيبش قيمة اترجعت.
    try { ctx.dirty.forEach((k) => CACHE.delete(k)); } catch (e4) {}
    throw e;
  } finally {
    try { client.release(); } catch (e3) {}
  }
}

/* ---------------- static files from public/ ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};
async function assetFetch(req) {
  const u = new URL(req.url);
  let p = decodeURIComponent(u.pathname);
  if (p === '/' || p === '') p = '/index.html';
  const rel = path.normalize(p).replace(/^([/\\])+/, '');
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC)) return new Response('not found', { status: 404 });
  try {
    const buf = await fsp.readFile(file);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' },
    });
  } catch {
    return new Response('not found', { status: 404 });
  }
}

/* ---------------- HTTP adapter around the worker ---------------- */
function envFor() {
  return {
    SCOUT_KV: KV,
    ASSETS: { fetch: assetFetch },
    DB,
    SCOUT_PASS: process.env.SCOUT_PASS || '',
    /* وضع الجداول: كان ناقص هنا، فالمتغير على Render ما كانش بيوصل للكود
       وخيار القراءة من الجداول ما كانش بيشتغل أصلاً. */
    DATA_MODE: process.env.DATA_MODE || '',
    /* معاملة واحدة للكتابات اللي بتلمس أكتر من جدول */
    __withTx: withTx,
  };
}


/* ---------------- الأرشيف الكامل (ZIP) ----------------
   لينك موقّع صالح ٢٤ ساعة، بيشتغل من غير تسجيل دخول عشان يتفتح من واتساب على الموبايل.
   التوقيع بمفتاح مشتق من هاش كلمة سر الأدمن في المخزن، والهاش نفسه مش بيتحط في الأرشيف. */
const ARCHIVE_TTL_MS = 24 * 60 * 60 * 1000;
async function archiveSecret() {
  /* مفتاح توقيع لينك الأرشيف: في وضع الجداول بيتشقّق من هاش كلمة سر الأدمن المحفوظة،
     فمفيش أي صف بيتكتب في kv. ولو مفيش حساب أدمن بعد، بنرجع للمخزن زي الأول. */
  if (pool) {
    try {
      const r = await pool.query("SELECT hash FROM users WHERE role_id = 'r1' AND hash IS NOT NULL AND hash <> '' ORDER BY created LIMIT 1");
      const h = r.rows[0] && r.rows[0].hash ? String(r.rows[0].hash) : '';
      if (h) return 'u:' + h;
    } catch (e) {}
  }
  let v = await kvGet('archive_secret');
  if (!v) {
    v = crypto.randomBytes(24).toString('hex');
    await kvPut('archive_secret', v);
  }
  return v;
}
function archiveSig(secret, exp) {
  return crypto.createHmac('sha256', secret).update('archive:' + exp).digest('hex').slice(0, 40);
}
function csvCell(v) {
  const t = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function toCsv(rows) {
  if (!Array.isArray(rows) || !rows.length) return '';
  const cols = [];
  rows.forEach((r) => Object.keys(r || {}).forEach((k) => { if (cols.indexOf(k) < 0) cols.push(k); }));
  const head = cols.map(csvCell).join(',');
  const body = rows.map((r) => cols.map((c) => csvCell(r ? r[c] : '')).join(',')).join('\n');
  return head + '\n' + body + '\n';
}
function htmlToMd(html) {
  let t = String(html || '');
  t = t.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  t = t.replace(/<h1[^>]*>/gi, '\n# ').replace(/<h2[^>]*>/gi, '\n## ').replace(/<h3[^>]*>/gi, '\n### ');
  t = t.replace(/<\/(h1|h2|h3|p|div|section|tr|li)>/gi, '\n');
  t = t.replace(/<li[^>]*>/gi, '- ').replace(/<br\s*\/?>/gi, '\n');
  t = t.replace(/<[^>]+>/g, '');
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  return t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
const SENSITIVE_KEY = /session|token|secret|auth|pass|otp|code/i;
async function buildArchive() {
  const files = [];
  const push = (name, data) => files.push({ name: 'scout-app/' + name, data });
  const SKIP = ['node_modules', '.git', 'archive', 'build', '.render', 'tmp', '.cache'];
  const srcFiles = await walk(HERE, '', [], SKIP);
  for (const rel of srcFiles) {
    if (/\.(bundle|pdf)$/i.test(rel)) continue;
    try { push(rel, await fsp.readFile(path.join(HERE, rel))); } catch {}
  }
  let doc = {};
  if (tablesMode()) {
    /* وضع الجداول: الأرشيف بياخد البيانات من الجداول نفسها، مش من المستند القديم في kv */
    try { doc = await tblDocLoad(envFor()); } catch (e) { console.log('[archive] tables doc failed:', e && e.message); doc = {}; }
  } else {
    const docRaw = await kvGet('db_v1');
    try { doc = JSON.parse(docRaw || '{}'); } catch {}
  }
  /* المستند فيه نسخة من كل المفاتيح، فبنشيل منها كلمات السر والجلسات والنسخ الاحتياطية */
  const scrub = (o) => {
    if (Array.isArray(o)) return o.map(scrub);
    if (o && typeof o === 'object') {
      const out = {};
      for (const k of Object.keys(o)) {
        if (k === 'salt' || k === 'hash' || k === 'verify_code' || k === 'sessions') continue;
        out[k] = scrub(o[k]);
      }
      return out;
    }
    return o;
  };
  doc = scrub(doc);
  if (doc && doc.kv && typeof doc.kv === 'object') {
    for (const k of Object.keys(doc.kv)) {
      if (k.startsWith('backup') || SENSITIVE_KEY.test(k)) delete doc.kv[k];
    }
  }
  push('data/document.json', JSON.stringify(doc, null, 1));
  const list = await kvList();
  const kvNames = tablesMode() ? [] : (list.keys || []).map((k) => k.name);
  for (const k of kvNames) {
    if (SENSITIVE_KEY.test(k)) continue;
    if (k.startsWith('backup')) continue;
    if (k === 'db_v1') continue;
    try {
      let raw = await kvGet(k);
      if (k === 'accounts') {
        try {
          const arr = JSON.parse(raw || '[]');
          raw = JSON.stringify(Array.isArray(arr) ? arr.map((a) => { const c = { ...a }; delete c.salt; delete c.hash; delete c.verify_code; return c; }) : arr, null, 1);
        } catch {}
      }
      push('data/kv/' + k.replace(/[^\w.\-:]/g, '_') + '.json', raw);
    } catch {}
  }
  const kvJson = async (k, d) => { try { return JSON.parse((await kvGet(k)) || 'null') ?? d; } catch { return d; } };
  const members = Array.isArray(doc.members) ? doc.members : [];
  const payments = Array.isArray(doc.payments) ? doc.payments : [];
  if (members.length) push('data/csv/members.csv', toCsv(members));
  if (payments.length) push('data/csv/payments.csv', toCsv(payments));
  Object.keys(doc).forEach((k) => {
    if (k === 'members' || k === 'payments') return;
    if (Array.isArray(doc[k]) && doc[k].length && typeof doc[k][0] === 'object') push('data/csv/' + k + '.csv', toCsv(doc[k]));
  });
  const accounts = await kvJson('accounts', []);
  if (Array.isArray(accounts) && accounts.length) {
    push('data/csv/accounts.csv', toCsv(accounts.map((a) => ({
      id: a.id, user: a.user, name: a.name, roleId: a.roleId, status: a.status, active: a.active,
      sector: a.sector, stage: a.stage, phone: a.phone, nid: a.nid, created: a.created, source: a.source,
      approver: a.approver, phone_verified: !!a.phone_verified,
    }))));
  }
  const approvers = await kvJson('approvers', []);
  if (Array.isArray(approvers) && approvers.length) push('data/csv/approvers.csv', toCsv(approvers));
  const log = await kvJson('log', null);
  if (Array.isArray(log) && log.length) push('data/csv/change-log.csv', toCsv(log));
  else if (Array.isArray(doc.log) && doc.log.length) push('data/csv/change-log.csv', toCsv(doc.log));
  try {
    const refRes = await worker.fetch(new Request('https://local/reference'), envFor(), {});
    const refHtml = await refRes.text();
    push('reference/reference.html', refHtml);
    push('reference/reference.md', htmlToMd(refHtml));
  } catch {}
  try {
    const shots = await walk(path.join(HERE, 'archive', 'shots'));
    for (const rel of shots) push('screenshots/' + rel, await fsp.readFile(path.join(HERE, 'archive', 'shots', rel)));
  } catch {}
  const readme = `# أرشيف برنامج مجموعة أڤا شنودة

الأرشيف ده فيه كل حاجة عن البرنامج: الكود، والبيانات، والمرجع، وصور الشاشات.

## الفولدرات
- \`server.js\` — السيرفر بتاع Render (Node). بيقرا المستند من Postgres/Neon وبيقدّم الشاشات والـAPI.
- \`src/\` — كود البرنامج: \`index.js\` فيه كل الراوتس والشاشات، و\`archive.js\` بيبني أرشيف ZIP من غير مكتبات.
- \`public/\` — ملفات الواجهة اللي المتصفح بيحمّلها (index.html, app-live.js, layers-app.js, screens2.js, style.css ...).
- \`data/document.json\` — المستند الكامل زي ما هو مخزّن (الأعضاء، المدفوعات، الإعدادات ...). في وضع الجداول بيتجاب من الجداول مباشرة.
- \`data/kv/\` — كل مفتاح في المخزن كملف JSON لوحده (من غير أي مفاتيح فيها جلسات أو كلمات سر أو توكنات). في وضع الجداول الفولدر ده بيكون فاضي.
- \`data/csv/\` — جداول CSV جاهزة تفتح في Excel: الأعضاء، المدفوعات، الحسابات، مسؤولو الموافقات، سجل التعديلات.
- \`reference/reference.html\` — صفحة المرجع زي ما بتظهر في البرنامج.
- \`reference/reference.md\` — نفس المرجع نص Markdown.
- \`screenshots/\` — صور شاشات البرنامج.
- \`docs/\` و\`templates/\` — أوراق العمل والقوالب المستخدمة في التصدير.

## التشغيل
1. \`npm install\` (محتاج Node 20 أو أحدث).
2. حط متغير البيئة \`DATABASE_URL\` لو هتشتغل على Postgres، أو سيبها فاضية وهتشتغل في الذاكرة للتجربة.
3. \`npm start\` وبعدين افتح \`http://localhost:10000\`.

## ملاحظة
الأرشيف مفيهوش أي كلمات سر ولا توكنات ولا جلسات. اللي فيه بيانات المجموعة نفسها، فخليه في مكان آمن.
`;
  push('README.md', readme);
  return { files, kvNames, doc };
}
async function handleArchive(req, res, url) {
  const u = new URL(url);
  if (u.pathname === '/api/archive/link') {
    const meRes = await worker.fetch(new Request('https://local/api/me', { headers: { cookie: req.headers.cookie || '' } }), envFor(), {});
    const me = meRes.ok ? await meRes.json().catch(() => null) : null;
    if (!me || me.kind !== 'master') {
      res.statusCode = 403;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'للأدمن بس' }));
      return;
    }
    const secret = await archiveSecret();
    if (!secret) {
      res.statusCode = 400;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'مفيش كلمة سر أدمن متسجلة — ظبطها الأول' }));
      return;
    }
    const exp = Date.now() + ARCHIVE_TTL_MS;
    const host = req.headers.host || 'localhost';
    const link = 'https://' + host + '/api/archive?t=' + exp + '.' + archiveSig(secret, exp);
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify({ ok: true, url: link, expires_at: new Date(exp).toISOString() }));
    return;
  }
  const t = u.searchParams.get('t') || '';
  const [expS, sig] = t.split('.');
  const exp = Number(expS);
  const secret = await archiveSecret();
  if (!secret || !exp || !sig || Date.now() > exp || archiveSig(secret, exp) !== sig) {
    res.statusCode = 403;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:system-ui;padding:24px">اللينك مش صالح أو انتهت مدته (٢٤ ساعة). اطلب لينك جديد من البرنامج.</body></html>');
    return;
  }
  const { files } = await buildArchive();
  const zip = zipStore(files);
  const day = new Date().toISOString().slice(0, 10);
  res.statusCode = 200;
  res.setHeader('content-type', 'application/zip');
  res.setHeader('content-disposition', 'attachment; filename="scout-app-' + day + '.zip"');
  res.setHeader('content-length', String(zip.length));
  res.setHeader('cache-control', 'no-store');
  res.end(zip);
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  try {
    const host = req.headers.host || 'localhost';
    const url = 'https://' + host + (req.url || '/');
    if ((req.url || '').startsWith('/api/archive')) {
      await handleArchive(req, res, url);
      return;
    }
    let body;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      body = Buffer.concat(chunks);
    }
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (k === 'content-length' || k === 'connection' || k === 'transfer-encoding') continue;
      headers[k] = Array.isArray(v) ? v.join(', ') : v;
    }
    const request = new Request(url, { method: req.method, headers, body });
    // ٢.٢.١: مسارات الكتابة بتقرا المستند وتعدّله وتكتبه — عمليتين متزامنتين بتضيّع واحدة (نفس الإيصال وصف واحد).
    // السيرفر عملية واحدة، فقفل في الذاكرة بيسلسل الكتابة ويحل التعارض من أصله.
    const isWrite = req.method !== 'GET' && req.method !== 'HEAD';
    const response = isWrite ? await withWriteLock(() => worker.fetch(request, envFor(), {})) : await worker.fetch(request, envFor(), {});
    res.statusCode = response.status;
    const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    response.headers.forEach((v, k) => {
      if (k.toLowerCase() === 'set-cookie') return;
      res.setHeader(k, v);
    });
    if (cookies.length) res.setHeader('set-cookie', cookies);
    /* Render puts a cache in front of the service and it kept serving an older
       JSON body for the same /api/ URL after a write. Every API answer is
       marked uncacheable in each header the edge and the browser understand. */
    if ((req.url || '').startsWith('/api/')) {
      res.setHeader('cache-control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('cdn-cache-control', 'no-store');
      res.setHeader('surrogate-control', 'no-store');
      res.setHeader('pragma', 'no-cache');
      res.setHeader('expires', '0');
    }
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('server error: ' + String((e && e.stack) || e));
  }
  if (process.env.LOG_REQUESTS) console.log(req.method, req.url, res.statusCode, Date.now() - started + 'ms');
});

await storeInit();
await warmCache();
server.listen(PORT, () => console.log('[scout] listening on ' + PORT));

/* النسخة الاحتياطية اليومية: موقت كل ساعة يشوف إذا النهاردة لسه مفيش نسخة.
   من غير كده النسخة كانت بتتعمل بس لو حد فتح التطبيق، فالأيام الهادية تفوت. */
async function dailyBackupTick() {
  try {
    const r = await withWriteLock(() => dailyBackupIfDue(envFor(), { reason: 'server' }));
    if (r && r.taken) console.log('[backup] daily snapshot', r.rec.id, r.rec.bytes, 'bytes');
  } catch (e) {
    console.log('[backup] tick failed:', (e && e.message) || e);
  }
}
/* فحص صحة دوري: سطر واحد في اللوج كل ساعة، وبيقول على طول لو القاعدة أو المخزن وقعوا */
async function healthTick() {
  try {
    const r = await worker.fetch(new Request('https://local/api/health'), envFor(), {});
    const d = await r.json();
    console.log('[health]', d.status, 'db=' + d.db, 'kv=' + d.kv, 'backup_age_h=' + d.backup_age_hours, 'code=' + r.status);
  } catch (e) {
    console.log('[health] failed:', (e && e.message) || e);
  }
}
dailyBackupTick();
setInterval(dailyBackupTick, 3600000).unref();
healthTick();
setInterval(healthTick, 3600000).unref();
setInterval(() => {
  console.log('[store] memory keys:', CACHE.size, 'hits:', cacheHits, 'misses:', cacheMisses, 'ver:', verLocal);
}, 300000).unref();
