#!/usr/bin/env node
// تنضيف لمرة واحدة لسجل التعديلات (audit_log): بيشيل ملح التشفير والهاش وكلمة السر
// والتوكن من السطور القديمة اللي اتسجلت قبل ما الحجب يتضاف.
//
// ده سكربت لمرة واحدة، مش جزء من التطبيق: بيكلم مخزن KV على طول من غير أي endpoint،
// عشان ما يبقاش فيه باب في البرنامج حد يقدر يعدّل السجل منه.
//
// الأمان:
// - من غير --apply مفيش أي كتابة، بيقولك الأرقام وبس.
// - قبل أي كتابة بياخد نسخة كاملة من المفتاح في مفتاح لوحده، وبيقراها تاني ويتأكد إنها
//   طابقة. لو مش طابقة بيوقف من غير ما يكتب حاجة.
// - بعد الكتابة بيقرا المفتاح تاني ويتأكد إن مفيش سر فاضل، وبيضيف سطر في السجل نفسه
//   بيقول إن السجل اتنضف واسم النسخة الاحتياطية.
//
// المطلوب في البيئة (مش في الأمر، عشان ما تتحفظش في تاريخ الشل):
//   CF_ACCOUNT_ID   رقم الحساب في Cloudflare
//   CF_API_TOKEN    توكن عنده صلاحية Workers KV Storage: Edit
// اختياري:
//   SCOUT_KV_NS     رقم الـnamespace (الافتراضي من wrangler.toml)
//   CF_API_BASE     افتراضي https://api.cloudflare.com/client/v4 (بيتغير في الاختبار بس)
//
// الاستخدام:
//   CF_ACCOUNT_ID=... CF_API_TOKEN=... node scripts/scrub-audit-secrets.mjs
//   CF_ACCOUNT_ID=... CF_API_TOKEN=... node scripts/scrub-audit-secrets.mjs --apply

const KEY = "audit_log";
const FIELDS = ["who", "what", "target", "field", "before", "after", "note"];
const MASK = (t) =>
  String(t == null ? "" : t).replace(
    /"(salt|hash|pass|password|token|secret|pin|cvv)"\s*:\s*"[^"]*"/gi,
    '"$1":"\u2022\u2022\u2022"'
  );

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

const isDirty = (r) => FIELDS.some((f) => MASK(r[f]) !== String(r[f] == null ? "" : r[f]));

try {
  const raw = await kvGet(KEY);
  const list = raw ? JSON.parse(raw) : [];
  const dirty = list.filter(isDirty);

  console.log("سطور السجل:", list.length);
  console.log("سطور فيها أسرار:", dirty.length);
  if (dirty.length) {
    console.log("أمثلة:");
    for (const r of dirty.slice(0, 5)) {
      console.log("  -", r.what || "", "·", String(r.target || "").slice(0, 40), "·", r.ts || "");
    }
  }

  if (!apply) {
    console.log("دي تجربة بس، مفيش أي كتابة. لو عايز تنفّذ زوّد --apply.");
    process.exit(0);
  }
  if (!dirty.length) {
    console.log("مفيش سطور محتاجة تنضيف. مفيش أي كتابة.");
    process.exit(0);
  }

  const backupKey = KEY + "_backup_" + new Date().toISOString().replace(/[:.]/g, "-");
  await kvPut(backupKey, raw);
  const back = await kvGet(backupKey);
  if (back !== raw) {
    console.error("النسخة الاحتياطية مش مطابقة للأصل — وقفت من غير أي تغيير.");
    process.exit(1);
  }
  console.log("النسخة الاحتياطية اتحفظت واتقريت مطابقة:", backupKey);

  let changed = 0;
  const out = list.map((r) => {
    if (!isDirty(r)) return r;
    changed++;
    const o = Object.assign({}, r);
    for (const f of FIELDS) o[f] = MASK(r[f]);
    return o;
  });
  out.push({
    id: Date.now() * 1e3 + Math.floor(Math.random() * 1e3),
    ts: new Date().toISOString(),
    who: "سكربت تنضيف",
    what: "تنضيف السجل",
    target: KEY,
    field: "سرية",
    before: String(dirty.length),
    after: "0",
    note: "اتشال الملح والهاش وكلمة السر من سطور قديمة — نسخة احتياطية: " + backupKey,
  });

  await kvPut(KEY, JSON.stringify(out));
  const check = JSON.parse((await kvGet(KEY)) || "[]");
  const left = check.filter(isDirty).length;
  console.log("اتغيّر:", changed, "من", list.length);
  console.log("النسخة الاحتياطية:", backupKey);
  if (left) {
    console.error("لسه فيه", left, "سطر فيهم أسرار بعد الكتابة — راجع، والنسخة الاحتياطية موجودة.");
    process.exit(1);
  }
  console.log("اتأكدت: مفيش سر فاضل في السجل.");
} catch (e) {
  console.error("وقف: " + (e && e.message ? e.message : e));
  process.exit(1);
}
