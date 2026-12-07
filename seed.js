// Loads a /api/export/full file into Postgres: the document under db_v1 and every KV key.
// Usage: DATABASE_URL=... node seed.js /path/to/scout-full.json
import fs from 'node:fs';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is required'); process.exit(1); }
const file = process.argv[2];
if (!file) { console.error('usage: node seed.js <export-full.json>'); process.exit(1); }

const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!raw.doc || !raw.doc.members) { console.error('file does not look like /api/export/full (no doc.members)'); process.exit(1); }

const pg = (await import('pg')).default;
const pool = new pg.Pool({ connectionString: url, ssl: /sslmode=require|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined, max: 4 });

await pool.query('CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');

async function put(k, v) {
  await pool.query(
    'INSERT INTO kv (k, v, updated_at) VALUES ($1, $2, now()) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = now()',
    [k, typeof v === 'string' ? v : JSON.stringify(v)]
  );
}

await put('db_v1', raw.doc);
let keys = 0;
for (const [k, v] of Object.entries(raw.kv || {})) {
  if (k === 'sessions' || k === 'db_v1') continue;
  await put(k, v);
  keys++;
}

const check = await pool.query("SELECT k, length(v) AS n FROM kv ORDER BY k");
const doc = await pool.query("SELECT v FROM kv WHERE k = 'db_v1'");
const d = JSON.parse(doc.rows[0].v);
console.log('seeded: keys=' + keys + ' rows=' + check.rows.length);
console.log('members=' + d.members.length + ' payments=' + (d.payments || []).length + ' changes=' + (d.changes || []).length + ' kvMirror=' + Object.keys(d.kv || {}).length);
await pool.end();
