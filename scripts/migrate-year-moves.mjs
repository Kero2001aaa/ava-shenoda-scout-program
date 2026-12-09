#!/usr/bin/env node
// ترحيل لمرة واحدة: بينفّذ سجل حركات نهاية السنة (year_moves) على سجلات الأفراد (db_v1).
//
// ليه؟ قبل إصلاح 8abebfd كان زرار «نفّذ» في نهاية السنة بيكتب سطر في السجل بس، والمرحلة
// في سجل الفرد ما بتتغيّرش أبداً، والشاشة كانت بتلوّن التغيير من السجل. يعني لو كيرو ضغط
// نهاية السنة على النسخة الشغالة، الشاشة قالت له إنها اتنفذت والبيانات ما اتحركتش. السكربت
// ده هو اللي بيخلّي البيانات تطابق اللي اتقال له، مرة واحدة وبس.
//
// الأمان:
// - من غير --apply مفيش أي كتابة: بيطبع قبل/بعد لكل فرد متأثر.
// - مفتاح علامة (migr_year_moves_v1): لو موجود، السكربت بيوقف فوراً، فمستحيل ينفّذ مرتين.
// - قبل الكتابة بياخد نسخة من db_v1 في مفتاح لوحده ويقراها تاني ويتأكد إنها مطابقة.
// - بعد الكتابة بيقرا db_v1 تاني ويتأكد إن عدد اللي اتغيّر مطابق، وبعدها بيكتب العلامة.
// - الحركات بتتطبّق بالترتيب، واللي واصل للهدف أصلاً بيتخطى (idempotent).
//
// المطلوب في البيئة (مش في الأمر):
//   CF_ACCOUNT_ID   رقم الحساب في Cloudflare
//   CF_API_TOKEN    توكن عنده صلاحية Workers KV Storage: Edit
// اختياري:
//   SCOUT_KV_NS     رقم الـnamespace (الافتراضي من wrangler.toml)
//   CF_API_BASE     افتراضي https://api.cloudflare.com/client/v4 (بيتغير في الاختبار بس)
//
// الاستخدام:
//   CF_ACCOUNT_ID=... CF_API_TOKEN=... node scripts/migrate-year-moves.mjs
//   CF_ACCOUNT_ID=... CF_API_TOKEN=... node scripts/migrate-year-moves.mjs --apply

const DOC = "db_v1";
const LOG = "year_moves";
const MARK = "migr_year_moves_v1";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const opt = (n, d) => {
  const i = args.indexOf("--" + n);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

const acc = process.env.CF_ACCOUNT_ID || "";
const token = process.env.CF_API_TOKEN || "";
const ns = opt("ns", process.env.SCOUT_KV_NS || "beb1933c26a44371847700b318d09c4e");
const base = (process.env.CF_API_BASE || "https://api.cloudflare.com/client/v4").replace(/\/+$/, "");

if (!acc || !token) {
  console.error("ناقص: لازم CF_ACCOUNT_ID و CF_API_TOKEN في البيئة (التوكن محتاج صلاحية Workers KV Storage: Edit).");
  process.exit(2);
}

const kvUrl = (k) => base + "/accounts/" + acc + "/storage/kv/namespaces/" + ns + "/values/" + encodeURIComponent(k);
const headers = { authorization: "Bearer " + token };

async function kvGet(k) {
  const r = await fetch(kvUrl(k), { headers });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("قراءة " + k + " فشلت: " + r.status + " " + (await r.text()).slice(0, 200));
  return await r.text();
}
async function kvPut(k, v) {
  const r = await fetch(kvUrl(k), {
    method: "PUT",
    headers: Object.assign({ "content-type": "text/plain" }, headers),
    body: v,
  });
  if (!r.ok) throw new Error("كتابة " + k + " فشلت: " + r.status + " " + (await r.text()).slice(0, 200));
}

// الحركات بتتطبّق على نسخة من المستند وبنرجّع قايمة اللي اتغيّر قبل/بعد
function replay(doc, moves) {
  const byKey = new Map();
  (doc.members || []).forEach((m) => byKey.set(String(m.k), m));
  const changed = [];
  const skipped = [];
  for (const mv of moves) {
    const op = String(mv.op || "");
    const to = String(mv.to || "");
    for (const k of mv.keys || []) {
      const m = byKey.get(String(k));
      if (!m) {
        skipped.push({ k, op, why: "مش موجود في المستند" });
        continue;
      }
      const field = op === "stage" ? "stage" : op === "sector" ? "sector" : "ps";
      const target = op === "pass" ? "مجتاز" : op === "handkerchief" ? "استلم المنديل" : to;
      if (!["stage", "sector", "pass", "handkerchief"].includes(op)) {
        skipped.push({ k, op, why: "عملية غير معروفة" });
        continue;
      }
      const before = String(m[field] || "");
      if (before === target) {
        skipped.push({ k, op, why: "واصل للهدف" });
        continue;
      }
      m[field] = target;
      changed.push({ k, op, field, before, after: target });
    }
  }
  return { changed, skipped };
}

try {
  const marker = await kvGet(MARK);
  if (marker) {
    console.log("الترحيل اتنفّذ قبل كده — العلامة موجودة:", marker.slice(0, 200));
    console.log("مفيش أي كتابة.");
    process.exit(0);
  }

  const rawLog = await kvGet(LOG);
  const moves = rawLog ? JSON.parse(rawLog) : [];
  const rawDoc = await kvGet(DOC);
  if (!rawDoc) {
    console.error("مفيش مستند (" + DOC + ") في المخزن — وقفت من غير أي كتابة.");
    process.exit(1);
  }
  const doc = JSON.parse(rawDoc);

  console.log("حركات في السجل:", moves.length);
  console.log("أفراد في المستند:", (doc.members || []).length);

  const { changed, skipped } = replay(doc, moves);
  console.log("هيتغيّر:", changed.length, "| هيتخطى:", skipped.length);
  console.log("قبل/بعد:");
  for (const c of changed) {
    console.log("  -", c.k, "|", c.op, "|", c.before || "(فاضي)", "←", c.after);
  }
  if (skipped.length) {
    console.log("اتخطى:");
    for (const s of skipped.slice(0, 20)) console.log("  -", s.k, "|", s.op, "|", s.why);
    if (skipped.length > 20) console.log("  ... و", skipped.length - 20, "كمان");
  }

  if (!apply) {
    console.log("دي تجربة بس، مفيش أي كتابة. لو عايز تنفّذ زوّد --apply.");
    process.exit(0);
  }
  if (!changed.length) {
    const mark = JSON.stringify({ at: new Date().toISOString(), moves: moves.length, changed: 0, note: "مفيش تغيير مطلوب" });
    await kvPut(MARK, mark);
    console.log("مفيش حد محتاج تغيير. العلامة اتكتبت عشان ما يتنفّذش تاني:", mark);
    process.exit(0);
  }

  const backupKey = DOC + "_backup_" + new Date().toISOString().replace(/[:.]/g, "-");
  await kvPut(backupKey, rawDoc);
  const back = await kvGet(backupKey);
  if (back !== rawDoc) {
    console.error("النسخة الاحتياطية مش مطابقة للأصل — وقفت من غير أي تغيير.");
    process.exit(1);
  }
  console.log("النسخة الاحتياطية اتحفظت واتقريت مطابقة:", backupKey);

  await kvPut(DOC, JSON.stringify(doc));
  const check = JSON.parse((await kvGet(DOC)) || "{}");
  const byKey = new Map();
  (check.members || []).forEach((m) => byKey.set(String(m.k), m));
  const bad = changed.filter((c) => String((byKey.get(c.k) || {})[c.field] || "") !== c.after);
  console.log("اتغيّر:", changed.length, "| مش مطابق بعد القراءة:", bad.length);
  if (bad.length) {
    console.error("فيه", bad.length, "فرد مش مطابق بعد الكتابة — العلامة ما اتكتبتش. النسخة الاحتياطية:", backupKey);
    process.exit(1);
  }

  const mark = JSON.stringify({ at: new Date().toISOString(), moves: moves.length, changed: changed.length, backup: backupKey });
  await kvPut(MARK, mark);
  console.log("العلامة اتكتبت:", mark);
  console.log("اتأكدت: كل اللي اتغيّر مطابق في المستند.");
} catch (e) {
  console.error("وقف: " + (e && e.message ? e.message : e));
  process.exit(1);
}
