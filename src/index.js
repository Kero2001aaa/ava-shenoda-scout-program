import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
// src/index.js
/* ٥.١.٢: نقطة واحدة لكل الردود — أي رد خطأ (٤٠٠ وفوق) لازم يكون فيه error نص وcode = كود الرد */
var json = /* @__PURE__ */ __name((o, s = 200) => {
  let body = o;
  if (s >= 400 && body && typeof body === "object" && !Array.isArray(body)) {
    if (body.code == null) body = Object.assign({}, body, { code: s });
    if (body.error == null && body.message != null) body = Object.assign({}, body, { error: String(body.message) });
  }
  return new Response(JSON.stringify(body), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}, "json");
/* ٥.١.٢: شكل واحد لكل خطأ: { error, code } — و code هو نفس كود الرد، وزيه زي field/errors لو الخطأ في حقل */
var bad = /* @__PURE__ */ __name((m, s = 400, extra) => json(Object.assign({ error: m, code: s }, extra || {}), s), "bad");
/* خطأ في حقل معيّن: نفس الشكل ومعاه اسم الحقل وخريطة الأخطاء */
var badField = /* @__PURE__ */ __name((m, field, s = 400, errors) => json({ error: m, field: field, errors: errors || (field ? { [field]: m } : {}), code: s }, s), "badField");
/* ٥.١.١: تحقق واحد لكل الحقول — نفس القواعد لكل مسار بيكتب حقل من حقول الفرد */
/* ٥.١.٣: ترقيم واحد لكل قراءة كبيرة: limit و offset مع سقف، وبيترجّع total و has_more */
/* الربط التلقائي بين الحساب وسجل الفرد بالرقم القومي — مفيش ربط يدوي ولا شاشة */
var arNum = /* @__PURE__ */ __name((n) => String(Number(n || 0)).replace(/\d/g, (d) => "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"[Number(d)]), "arNum");
/* سجل الفرد بيتعمل من التسجيل نفسه لو الرقم القومي مش مطابق لحد — مصدر حقيقة واحد */
/* الدور «أساسي»: بروفايله هو بس + يطلب تعديل عليه — مفيش قايمة أفراد ولا أي شاشة تانية */
var BASIC_ROLE_ID = "r_basic";
var ensureBasicRole = /* @__PURE__ */ __name(async (env) => {
  const stB = await kvJson(env, "settings", {});
  const rolesB = Array.isArray(stB.roles) ? stB.roles : [];
  if (rolesB.some((r) => r && r.id === BASIC_ROLE_ID)) return BASIC_ROLE_ID;
  const permsB = {};
  KNOWN_ACTS.forEach((a) => { permsB[a] = "none"; });
  permsB.req_make = "view";
  rolesB.push({ id: BASIC_ROLE_ID, name: "\u0623\u0633\u0627\u0633\u064a (\u0628\u0631\u0648\u0641\u0627\u064a\u0644\u0647 \u0628\u0633)", perms: permsB, sort: 99 });
  stB.roles = rolesB;
  await kvPut(env, "settings", stB);
  return BASIC_ROLE_ID;
}, "ensureBasicRole");
/* مستحقات الفرد: مصدر واحد للبروفايل ولصفحة «حسابي» — نفس أرقام كارت الفرد */
var memberDues = /* @__PURE__ */ __name(async (env, m, doc) => {
  let req = docReq(m), paid = docPaid(m, doc), left = docLeft(m, doc);
  if (tablesMode(env)) {
    try {
      const rD = await env.DB.prepare("SELECT m.req AS req FROM members m WHERE m.id = ?").bind(Number(m.id)).first();
      if (rD && rD.req != null) { req = Number(rD.req || 0); left = Math.max(req - paid, 0); }
    } catch (e) {}
  }
  return { req, paid, left };
}, "memberDues");
var memberFromSignup = /* @__PURE__ */ __name(async (env, o) => {
  const docS = await docLoad(env);
  const sectorS = String(o.sector || "").trim();
  if (!sectorS) return { ok: false, why: "no-sector" };
  const rosterS = docS.members.filter((x) => String(x.sector || "") === sectorS).reduce((a, x) => Math.max(a, Number(x.roster_no || 0)), 0) + 1;
  const idS = docS.members.reduce((a, x) => Math.max(a, Number(x.id || 0)), 0) + 1;
  const nowS = (/* @__PURE__ */ new Date()).toISOString();
  const mS = { id: idS, k: sectorS + "|" + rosterS, sector: sectorS, roster_no: String(rosterS), sheet_row: "",
    name: String(o.name || "").slice(0, 80), stage: String(o.stage || ""), ps: "", phone1: String(o.phone || ""),
    sib: "", sib_name: "", sib_sector: "", p1: "0", p2: "0", p3: "0", sheet_paid: "0", lf: "", req: "0",
    birth: String(o.birth || ""), health: "", notes: "اتعمل من تسجيل الحساب", nid: String(o.nid || ""), status: "\u0646\u0634\u0637",
    gender: "", school: "", confessor: "", area: "", address: "", location: "",
    birth_day: "", birth_month: "", birth_year: "", stage_year: "", hobbies: "",
    created_at: nowS, created_by: "\u0627\u0644\u062a\u0633\u062c\u064a\u0644" };
  docS.members.push(mS);
  docS.updated_at = nowS;
  docLog(docS, { at: nowS, actor: "\u0627\u0644\u062a\u0633\u062c\u064a\u0644", kind: "add", memberId: Number(idS), member: mS.name, field: "\u0641\u0631\u062f \u062c\u062f\u064a\u062f", before: "", after: [sectorS, mS.stage].join(" \u00b7 "), note: "\u0645\u0646 \u062a\u0633\u062c\u064a\u0644 \u062d\u0633\u0627\u0628" });
  await docSave(env, docS);
  return { ok: true, key: mS.k, id: idS, name: mS.name };
}, "memberFromSignup");
var memberByNid = /* @__PURE__ */ __name(async (env, nidRaw) => {
  const nd = nidDigits(nidRaw);
  if (!nd || nd.length !== 14) return { ok: false, why: "no-nid" };
  const docL = await docLoad(env);
  const hits = (docL.members || []).filter((m) => nidDigits(m.nid || "") === nd);
  if (!hits.length) return { ok: false, why: "not-found" };
  if (hits.length > 1) return { ok: false, why: "dup", n: hits.length };
  return { ok: true, key: String(hits[0].k || ""), id: Number(hits[0].id), name: String(hits[0].name || "") };
}, "memberByNid");
var pageOf = /* @__PURE__ */ __name((u, dflt, max) => {
  const lim = Math.min(Math.max(parseInt(u.searchParams.get("limit") || String(dflt), 10) || dflt, 1), max);
  const off = Math.max(parseInt(u.searchParams.get("offset") || "0", 10) || 0, 0);
  return { lim, off };
}, "pageOf");
var validateFields = /* @__PURE__ */ __name((changes, opts) => {
  const o = opts || {};
  const allow = Array.isArray(o.allow) && o.allow.length ? o.allow : null;
  const base = o.base || {};
  const errs = {};
  const out = [];
  const keys = Object.keys(changes || {});
  for (const k of keys) {
    const raw = changes[k];
    if (raw == null || String(raw).trim() === "") { errs[k] = "القيمة فاضية"; continue; }
    if (allow && allow.indexOf(k) < 0) { errs[k] = "الحقل ده مش من الحقول المسموحة"; continue; }
    const f = MEMBER_FIELDS[k];
    if (!f) { errs[k] = "حقل مش معروف"; continue; }
    const v = String(raw).trim().slice(0, 400);
    if (v.length > (f.max || 200)) { errs[k] = "القيمة طويلة أوي في «" + k + "»"; continue; }
    if (f.check) { const e = f.check(v); if (e) { errs[k] = e; continue; } }
    /* الرقم القومي وتاريخ الميلاد لازم يتطابقوا — بالنظر للطلب نفسه الأول وبعدين للسجل */
    /* قاعدة التطابق بتشتغل بس لما الطلب بيلمس الرقم القومي أو تاريخ الميلاد */
    const touchNid = k === "nid" || (changes.nid != null && String(changes.nid).trim() !== "");
    const touchBirth = k === "birth" || (changes.birth != null && String(changes.birth).trim() !== "");
    const nidV = String(k === "nid" ? v : (touchNid ? String(changes.nid).trim() : (base.nid || "")));
    const birthV = String(k === "birth" ? v : (touchBirth ? String(changes.birth).trim() : (base.birth || "")));
    if ((touchNid || touchBirth) && nidV && birthV && nidDigits(nidV).length === 14 && nidBirth(nidV) && nidBirth(nidV) !== birthV) {
      errs[k] = "الرقم القومي مش مطابق لتاريخ الميلاد (" + nidBirth(nidV) + ")";
      continue;
    }
    out.push({ field: k, value: v, oldValue: String(base[k] == null ? "" : base[k]).slice(0, 200) });
  }
  return { errors: errs, first: Object.keys(errs)[0] || "", ok: !Object.keys(errs).length, changes: out };
}, "validateFields");
var n2 = /* @__PURE__ */ __name((v) => Number(v || 0).toLocaleString("en-US"), "n2");
var redactSecrets = /* @__PURE__ */ __name((t) => String(t == null ? "" : t).replace(/"(salt|hash|pass|password|token|secret|pin|cvv)"\s*:\s*"[^"]*"/gi, '"$1":"\u2022\u2022\u2022"'), "redactSecrets");
var logVal = /* @__PURE__ */ __name((v) => {
  if (v === void 0 || v === null) return "";
  let s = typeof v === "string" ? v : JSON.stringify(v);
  if (s == null) return "";
  // ممنوع يتحفظ أو يتعرض في السجل أي سر: ملح التشفير أو الهاش أو كلمة السر أو توكن
  s = redactSecrets(s);
  return s.length <= 200 ? s : ("تغيّر " + s.length + " بايت");
}, "logVal");
var logEdit = /* @__PURE__ */ __name(async (env, rec) => {
  if (tablesMode(env)) {
    await auditInsert(env, { ts: (new Date()).toISOString(), who: rec.who, actor: rec.who, what: rec.what, field: rec.field,
      before: logVal(rec.before), after: logVal(rec.after), target: rec.target, note: rec.note });
    return;
  }
  try {
    const raw = await env.SCOUT_KV.get("audit_log");
    const list = raw ? JSON.parse(raw) : [];
    list.push({
      id: Date.now() * 1e3 + Math.floor(Math.random() * 1e3),
      ts: (/* @__PURE__ */ new Date()).toISOString(),
      who: redactSecrets(String(rec.who || "\u0627\u0644\u0646\u0638\u0627\u0645")).slice(0, 40),
      what: redactSecrets(String(rec.what || "")).slice(0, 60),
      target: redactSecrets(String(rec.target || "")).slice(0, 120),
      field: redactSecrets(String(rec.field || "")).slice(0, 40),
      before: logVal(rec.before),
      after: logVal(rec.after),
      note: redactSecrets(String(rec.note || "")).slice(0, 200)
    });
    while (list.length > 4e3) list.shift();
    await env.SCOUT_KV.put("audit_log", JSON.stringify(list));
  } catch (e) {
  }
}, "logEdit");
var loginLog = /* @__PURE__ */ __name(async (env, rec) => {
  try {
    const raw = await env.SCOUT_KV.get("logins");
    const list = raw ? JSON.parse(raw) : [];
    list.push({
      ts: (/* @__PURE__ */ new Date()).toISOString(),
      who: redactSecrets(String(rec.who || "")).slice(0, 60),
      user: redactSecrets(String(rec.user || "")).slice(0, 60),
      result: String(rec.result || "").slice(0, 20),
      ip: String(rec.ip || "").slice(0, 60),
      dev: redactSecrets(String(rec.dev || "")).slice(0, 60)
    });
    while (list.length > 2e3) list.shift();
    await env.SCOUT_KV.put("logins", JSON.stringify(list));
    return true;
  } catch (e) {
    return false;
  }
}, "loginLog");
var AUD_KIND = { edit: "تعديل فرد", add: "إضافة فرد", del: "حذف فرد", payment: "دفعة", att: "حضور", year: "انتقال سنة", store: "المخزن", att_contact: "تواصل", seed: "تهيئة", kv: "تعديل إعداد" };
var auditRows = /* @__PURE__ */ __name(async (env) => {
  const out = [];
  if (tablesMode(env)) {
    try {
      const r = await env.DB.prepare("SELECT ts, who, what, field, before, after, target, note, detail FROM audit ORDER BY id DESC LIMIT 2000").all();
      (r.results || []).forEach((x) => out.push({ ts: x.ts ? new Date(x.ts).toISOString() : "", who: x.who || "", what: x.what || "", field: x.field || "",
        before: x.before == null ? "" : x.before, after: x.after == null ? "" : x.after, target: x.target || "", note: x.note || "", detail: x.detail || "" }));
    } catch (e) {}
    return out;
  }
  let doc = null;
  try {
    doc = await docLoad(env);
  } catch (e) {
    doc = null;
  }
  let kvRows = [];
  try {
    const raw = await env.SCOUT_KV.get("audit_log");
    kvRows = raw ? JSON.parse(raw) : [];
  } catch (e) {
    kvRows = [];
  }
  const sec = (ts) => String(ts || "").slice(0, 19);
  const seen = {};
  kvRows.forEach((r) => {
    seen[String(r.who || "") + "|" + sec(r.ts)] = true;
  });
  const docCh = doc && Array.isArray(doc.changes) ? doc.changes : [];
  docCh.forEach((c) => {
    const who = String(c.actor || "");
    if (c.kind === "kv" && seen[who + "|" + sec(c.at)]) return;
    out.push({ ts: c.at || "", who, what: AUD_KIND[c.kind] || String(c.kind || ""), target: c.member || (c.memberId ? "#" + c.memberId : ""), field: c.field || "", before: c.before == null ? "" : String(c.before), after: c.after == null ? "" : String(c.after), note: c.note || "", src: "doc" });
  });
  kvRows.forEach((r) => {
    out.push({ ts: r.ts || "", who: r.who || "", what: r.what || "", target: r.target || "", field: r.field || "", before: r.before == null ? "" : String(r.before), after: r.after == null ? "" : String(r.after), note: r.note || "", src: "kv" });
  });
  out.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  // السطور القديمة ممكن تكون فيها ملح/هاش من تعديل حساب: نغطيها وقت العرض من غير ما نلمس المخزّن
  for (const r of out) for (const k of ["who", "what", "target", "field", "before", "after", "note"]) r[k] = redactSecrets(r[k]);
  return out;
}, "auditRows");
var sha256hex = /* @__PURE__ */ __name(async (v) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return Array.from(new Uint8Array(b)).map((x2) => x2.toString(16).padStart(2, "0")).join("");
}, "sha256hex");
var authCookie = /* @__PURE__ */ __name(async (env) => sha256hex("scout-v1|" + String(env.SCOUT_PASS || "")), "authCookie");
/* ===== كلمة سر الأدمن محفوظة مشفّرة (PBKDF2) + توكن إعداد لمرة واحدة ===== */
var PBKDF2_ITER = 150000;
var hexOf = /* @__PURE__ */ __name((buf) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, "0")).join(""), "hexOf");
var hexToBytes = /* @__PURE__ */ __name((h) => {
  const a = new Uint8Array(h.length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16);
  return a;
}, "hexToBytes");
var passRecord = /* @__PURE__ */ __name(async (env) => {
  try {
    const raw = await env.SCOUT_KV.get("auth:pass");
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}, "passRecord");
var passHash = /* @__PURE__ */ __name(async (pass, saltHex, iter) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pass)), { name: "PBKDF2" }, false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: hexToBytes(saltHex), iterations: Number(iter) || PBKDF2_ITER, hash: "SHA-256" }, key, 256);
  return hexOf(bits);
}, "passHash");
var masterVerify = /* @__PURE__ */ __name(async (env, pass) => {
  const rec = await passRecord(env);
  if (rec && rec.hash) {
    const got = await passHash(pass, rec.salt, rec.iter);
    return got === rec.hash;
  }
  const envPass = String(env.SCOUT_PASS || "");
  return !!envPass && String(pass) === envPass;
}, "masterVerify");
var masterCookieOk = /* @__PURE__ */ __name(async (env, got) => {
  if (!got) return false;
  const rec = await passRecord(env);
  // فيه كلمة سر محفوظة؟ يبقى هي المرجع الوحيد: كوكي متغير البيئة مبيبقاش صالح بعدها
  if (rec && rec.hash) return got === await sha256hex("scout-v1|" + rec.hash);
  if (String(env.SCOUT_PASS || "") && got === await authCookie(env)) return true;
  return false;
}, "masterCookieOk");
var masterCookieVal = /* @__PURE__ */ __name(async (env) => {
  const rec = await passRecord(env);
  if (rec && rec.hash) return sha256hex("scout-v1|" + rec.hash);
  return authCookie(env);
}, "masterCookieVal");
var setupHtml = /* @__PURE__ */ __name(() => `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#16237C">
<title>إعداد كلمة سر الأدمن — مجموعة أڤا شنودة</title>
<style>
body{margin:0;background:#f4efec;color:#251f21;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;min-height:100vh}
.wrap{max-width:460px;margin:0 auto;padding:28px 18px 60px}
.card{background:#fff;border-radius:16px;padding:20px 18px;box-shadow:0 6px 24px rgba(22,35,124,.08)}
h1{font-size:19px;margin:0 0 8px;color:#16237C}
p{font-size:14px;line-height:1.85;color:#4a4446;margin:0 0 14px}
label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px;color:#33304f}
input{width:100%;box-sizing:border-box;padding:12px 12px;border:1px solid #d9d5d2;border-radius:10px;font-size:15px;font-family:inherit;background:#fdfcfb}
input:focus{outline:2px solid #16237C33;border-color:#16237C}
button{width:100%;margin-top:18px;padding:13px;border:0;border-radius:11px;background:#16237C;color:#fff;font-size:15px;font-weight:700;font-family:inherit}
button:disabled{opacity:.6}
.msg{margin-top:14px;font-size:14px;line-height:1.8;padding:10px 12px;border-radius:10px;display:none}
.msg.err{display:block;background:#fdecea;color:#a5271c}
.msg.ok{display:block;background:#e8f5ee;color:#1c6b45}
.hint{font-size:12.5px;color:#6b6467;line-height:1.8;margin-top:10px}
a.go{display:inline-block;margin-top:12px;color:#16237C;font-weight:700;font-size:14px}
</style></head><body><div class="wrap"><div class="card">
<h1>إعداد كلمة سر الأدمن</h1>
<p>اكتب كلمة السر اللي عايز تدخل بيها البرنامج من هنا ورايح. بتتحفظ مشفّرة على السيرفر، ومحدش يقدر يشوفها بعد كده.</p>
<div id="msg" class="msg"></div>
<form id="f" autocomplete="off">
  <label for="t">كود الإعداد</label>
  <input id="t" name="t" placeholder="الصق كود الإعداد هنا" spellcheck="false" autocomplete="off">
  <label for="p1">كلمة السر الجديدة</label>
  <input id="p1" name="p1" type="password" placeholder="٦ حروف على الأقل" autocomplete="new-password">
  <label for="p2">تأكيد كلمة السر</label>
  <input id="p2" name="p2" type="password" placeholder="اكتبها تاني" autocomplete="new-password">
  <button id="b" type="submit">احفظ كلمة السر</button>
</form>
<div class="hint">الكود بيشتغل مرة واحدة بس وبينتهي بعد ٢٤ ساعة. لو الكود انتهى أو اتستخدم، لازم حد يبعتلك كود جديد.</div>
<a class="go" href="/login">الذهاب لصفحة الدخول ›</a>
</div></div>
<script>
(function(){
  var q = new URLSearchParams(location.search);
  var t = q.get("t") || "";
  var ti = document.getElementById("t");
  if (t) { ti.value = t; }
  var msg = document.getElementById("msg");
  function say(kind, text) { msg.className = "msg " + kind; msg.textContent = text; }
  document.getElementById("f").addEventListener("submit", async function(ev){
    ev.preventDefault();
    var p1 = document.getElementById("p1").value;
    var p2 = document.getElementById("p2").value;
    if (p1.length < 6) { say("err", "كلمة السر لازم ٦ حروف على الأقل"); return; }
    if (p1 !== p2) { say("err", "كلمتين السر مش زي بعض"); return; }
    var b = document.getElementById("b");
    b.disabled = true;
    try {
      var r = await fetch("/api/setup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: ti.value.trim(), pass: p1 }) });
      var j = await r.json();
      if (r.ok && j.ok) {
        say("ok", "تمام، كلمة السر اتظبطت. تقدر تدخل بيها دلوقتي.");
        document.getElementById("f").style.display = "none";
        setTimeout(function(){ location.href = "/login"; }, 2500);
      } else {
        say("err", j.error || "مش عارف أحفظ كلمة السر");
        b.disabled = false;
      }
    } catch (e) {
      say("err", "الخدمة مش بترد، جرب تاني");
      b.disabled = false;
    }
  });
})();
</script></body></html>`, "setupHtml");
var randHex = /* @__PURE__ */ __name((n = 16) => Array.from(crypto.getRandomValues(new Uint8Array(n))).map((x2) => x2.toString(16).padStart(2, "0")).join(""), "randHex");
// ===== أرقام عربية/فارسية تتحول لاتيني قبل التحقق =====
var AR_DIGITS = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";
var FA_DIGITS = "\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9";
var normDigits = /* @__PURE__ */ __name((v) => String(v == null ? "" : v).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => {
  const i = AR_DIGITS.indexOf(d);
  return i >= 0 ? String(i) : String(FA_DIGITS.indexOf(d));
}), "normDigits");
// ===== حالة الحساب الفعلية: KV + تجاوز فوري في D1 وقت الموافقة =====
var accOverride = /* @__PURE__ */ __name(async (env, user) => {
  // في وضع الجداول الحالة مصدرها users.status، فمفيش تجاوز منفصل يتعارض معاه
  if (tablesMode(env)) return "";
  try {
    const r = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind("acc:" + String(user || "")).first();
    return r && r.v != null ? String(r.v) : "";
  } catch (e) {
    return "";
  }
}, "accOverride");
var accSetOverride = /* @__PURE__ */ __name(async (env, user, status) => {
  if (tablesMode(env)) {
    try {
      const stT = String(status || "");
      const onT = stT === "active";
      await env.DB.prepare("UPDATE users SET status = ?, active = ? WHERE username = ?").bind(stT || "active", onT, String(user || "")).run();
    } catch (e) {}
    return;
  }
  try {
    await env.DB.prepare("INSERT INTO meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind("acc:" + String(user || ""), String(status || "")).run();
  } catch (e) {
  }
}, "accSetOverride");
var accEffective = /* @__PURE__ */ __name(async (env, acc) => {
  if (!acc) return "missing";
  // التجاوز في D1 هو الأحدث دايماً (الموافقة أو الإيقاف بيبان في نفس اللحظة)، وبعده KV
  const ov = await accOverride(env, acc.user);
  if (ov) return ov;
  // حساب مستني موافقة: الرسالة اللي بتوصله لازم تقول كده، مش «موقوف»
  if (String(acc.status || "") === "pending") return "pending";
  if (String(acc.status || "active") === "active" && acc.active !== false) return "active";
  return acc.active === false ? "off" : String(acc.status || "active");
}, "accEffective");
// ===== اسم المستخدم: الشخص بيختاره بنفسه، إنجليزي، والمكرر بيترفض مع اقتراح =====
var USER_RE = /^[A-Za-z][A-Za-z0-9._-]{2,19}$/;
function userNorm(u) {
  return String(u || "").trim().toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627").replace(/\u0649/g, "\u064A").replace(/\u0629/g, "\u0647")
    .replace(/\s+/g, "");
}
function userCheck(u) {
  var v = String(u || "").trim();
  if (!v) return "اكتب اسم مستخدم";
  if (!USER_RE.test(v)) return "اسم المستخدم إنجليزي بس: حروف وأرقام و . _ - ويبدأ بحرف، من ٣ لـ ٢٠ حرف";
  return "";
}
function suggestUser(accounts, base) {
  var taken = {};
  (accounts || []).forEach(function (a) { taken[userNorm(a.user)] = 1; });
  var b = String(base || "user").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 16) || "user";
  if (!/^[A-Za-z]/.test(b)) b = "u" + b;
  for (var i = 2; i < 1000; i++) { if (!taken[userNorm(b + i)]) return b + i; }
  return b + String(Date.now()).slice(-4);
}
async function waNumber(env) {
  try { const st = await kvJson(env, "settings", {}); if (st && st.wa_number) return String(st.wa_number).replace(/\D/g, ""); } catch (e) {}
  return String(env.WA_NUMBER || "201282468396").replace(/\D/g, "");
}
async function waToken(env) {
  try { const st = await kvJson(env, "settings", {}); if (st && st.wa_token) return String(st.wa_token); } catch (e) {}
  return String(env.WA_TOKEN || "");
}
async function waSecret(env) {
  try { const st = await kvJson(env, "settings", {}); if (st && st.wa_secret) return String(st.wa_secret); } catch (e) {}
  return String(env.WA_APP_SECRET || "");
}
// D-26: تحقق توقيع ميتا (X-Hub-Signature-256) لو فيه سر مسجل
async function waSigOk(env, raw, header) {
  const sec = await waSecret(env);
  if (!sec) return true;
  if (!header) return false;
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(sec), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(raw || "")));
    const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, "0")).join("");
    return String(header).trim() === "sha256=" + hex;
  } catch (e) { return false; }
}
function waInbound(body) {
  const b = body || {};
  let from = "", text = "";
  try {
    const msg = b.entry && b.entry[0] && b.entry[0].changes && b.entry[0].changes[0] && b.entry[0].changes[0].value && b.entry[0].changes[0].value.messages && b.entry[0].changes[0].value.messages[0];
    if (msg) {
      from = String(msg.from || "");
      text = String((msg.text && msg.text.body) || (msg.button && msg.button.text) || "");
    }
  } catch (e) {}
  if (!from && b.from) from = String(b.from);
  if (!text && b.text) text = String(b.text);
  const code = (String(text).match(/\d{6}/) || [""])[0];
  return { from, text, code };
}
// ===== مسؤول الموافقات لكل قطاع/مرحلة =====
// تطبيع النص العربي: همزات الألف ← ا · التشكيل يتشال · المسافات الزايدة تتشال (قرار D-08)
var arNorm = /* @__PURE__ */ __name((v) => String(v == null ? "" : v)
  .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
  .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
  .replace(/\s+/g, " ")
  .trim(), "arNorm");
var arEq = /* @__PURE__ */ __name((a, b) => arNorm(a) === arNorm(b), "arEq");
var arHas = /* @__PURE__ */ __name((list, v) => (list || []).map(arNorm).indexOf(arNorm(v)) >= 0, "arHas");
// مفتاح القطاع في STAGE_BY_SECTOR مع تطبيع الهمزات
var sectorKey = /* @__PURE__ */ __name((sec) => {
  const n = arNorm(sec);
  const k = Object.keys(STAGE_BY_SECTOR).find((x) => arNorm(x) === n);
  return k || "";
}, "sectorKey");

function coversScope(x, sector, stage) {
  const sec = String(sector || "").trim();
  const stg = String(stage || "").trim();
  if (!x) return false;
  if (x.all) return true;
  if (Array.isArray(x.sectors)) {
    if (!x.sectors.length) return false;
    if (!arHas(x.sectors, sec)) return false;
    const stgs = Array.isArray(x.stages) ? x.stages.map(String).filter(Boolean) : [];
    return !stgs.length || arHas(stgs, stg);
  }
  if (arEq(x.sector, sec) && String(x.name || "").trim()) {
    return !String(x.stage || "").trim() || arEq(x.stage, stg);
  }
  return false;
}
function scopeText(x) {
  if (!x) return "";
  if (x.all) return "كل القطاعات والمراحل";
  if (Array.isArray(x.sectors)) {
    const st = Array.isArray(x.stages) ? x.stages.filter(Boolean) : [];
    return (x.sectors.length ? x.sectors.join(" ، ") : "مفيش قطاع") + (st.length ? " · " + st.join(" ، ") : "");
  }
  return String(x.sector || "") + (x.stage ? " · " + x.stage : "");
}
async function approverFor(env, sector, stage) {
  let list = [];
  try { list = await kvJson(env, "approvers", []); } catch (e) { list = []; }
  const hit = (list || []).find((x) => String(x.name || "").trim() && coversScope(x, sector, stage));
  if (hit) return { name: String(hit.name).trim().slice(0, 60), scope: hit.all ? "all" : "scoped", sector: String(sector || ""), stage: String(stage || "") };
  return { name: "الإدارة", scope: "fallback", sector: String(sector || ""), stage: String(stage || "") };
}
function authPage(title, inner) {
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title>' +
    '<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#0f1b3d;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}' +
    '.box{width:100%;max-width:360px;padding:22px;background:#fff;color:#12203f;border-radius:18px;box-sizing:border-box}' +
    'h1{font-size:18px;margin:0 0 6px}p{font-size:13px;color:#5a6480;margin:0 0 14px}' +
    'label{display:block;font-size:12.5px;color:#5a6480;margin:10px 0 4px}' +
    'input,select{width:100%;padding:12px;border:1px solid #d5dae6;border-radius:12px;font-size:15px;box-sizing:border-box;font-family:inherit;background:#fff;color:#12203f}' +
    'button{width:100%;margin-top:14px;padding:13px;border:0;border-radius:12px;background:#1c2f6b;color:#fff;font-size:15px;font-weight:600}' +
    '.err{color:#b42318;font-size:12.5px;margin-top:10px;min-height:16px}' +
    '.ok{background:#0E7A57;border-radius:12px;padding:12px;margin-top:12px;color:#fff;font-size:13.5px;line-height:1.6}' +
    'a{color:#1c2f6b;font-size:13px}</style></head><body><div class="box">' + inner + '</div></body></html>';
}
// ===== صفحة المرجع (نفس محتوى ملف المرجع) =====
var REF_DATA = {"sections": [{"label": "القطاعات والمراحل", "heading": true, "intro": "قايمة القطاعات وقايمة المراحل لكل قطاع بتيجي من السيرفر، وصفحة التسجيل وشاشة تعديل الفرد بيقروا نفس القايمة.", "rows": [{"name": "SECTOR_ORDER", "detail": "القطاعات العشرة بترتيب ثابت: براعم، أشبال، زهرات، كشافة، مرشدات، متقدم، رائدات، جوالة، مساعدين قادة، قادة. أي قطاع تاني موجود في البيانات بيتحط بعدهم بالترتيب الأبجدي، فمينفعش يختفي من القايمة.", "value": "src/index.js"}, {"name": "STAGE_BY_SECTOR", "detail": "مراحل كل قطاع، مكتوبة بالاسم مش بمجال من سلم عام. براعم: ثالثة ابتدائي، رابعة ابتدائي.", "value": "src/index.js"}, {"name": "أشبال", "detail": "خامسة ابتدائي، سادسة ابتدائي.", "value": "قايمة ثابتة"}, {"name": "زهرات", "detail": "خامسة ابتدائي، سادسة ابتدائي.", "value": "قايمة ثابتة"}, {"name": "كشافة", "detail": "أولى اعدادي، ثانية اعدادي، ثالثة اعدادي.", "value": "قايمة ثابتة"}, {"name": "مرشدات", "detail": "أولى اعدادي، ثانية اعدادي، ثالثة اعدادي.", "value": "قايمة ثابتة"}, {"name": "متقدم", "detail": "أولى ثانوي، ثانية ثانوي.", "value": "قايمة ثابتة"}, {"name": "رائدات", "detail": "أولى ثانوي، ثانية ثانوي.", "value": "قايمة ثابتة"}, {"name": "جوالة", "detail": "ثالثة ثانوي، أولى جامعة.", "value": "قايمة ثابتة"}, {"name": "مساعدين قادة", "detail": "ثانية جامعة، ثالثة جامعة، رابعة جامعة، خامسة جامعة.", "value": "قايمة ثابتة"}, {"name": "قادة", "detail": "رابعة جامعة، خامسة جامعة، خريج. كلمة خريج موجودة في القايمة دي بس، ومش بتتضاف لوحدها على الباقي.", "value": "قايمة ثابتة"}, {"name": "stageLadderFor", "detail": "الدالة اللي بترجع القايمة لقطاع معين. لو القطاع مش من العشرة، بترجع سلم موحّد فيه ١٦ مرحلة. القرار: القايمة الموحّدة دي احتياطي عشان التسجيل ميقفش على قطاع غريب.", "value": "قرار"}, {"name": "مخزون المراحل في البيانات", "detail": "القوايم دي للاختيار بس. القيم القديمة اللي في السجلات زي ٣ ثانوي وأولى جامعة بتفضل زي ما هي، ومفيش أي كتابة عليها. في شاشة تعديل الفرد، لو مرحلة الفرد مش في القايمة بتظهر أول اختيار عشان الحفظ مغيرش مرحلة حد بالغلط.", "value": "layers-app.js"}, {"name": "فلتر المرحلة", "detail": "فلتر الشاشة الرئيسية بيعرض المراحل اللي موجودة فعلاً في البيانات، مش قايمة السلم، عشان مايدّيش نتايج فاضية. القرار: سِبناه على البيانات لحد ما يتقرر غير كده.", "value": "قرار"}]}, {"label": "عنوان المرحلة والسنة", "heading": true, "rows": [{"name": "stageLabel", "detail": "العنوان اللي فوق حقل المرحلة: «المرحلة الدراسية (المنتهية 2026)». السيرفر بيبعته مع قايمة القطاعات، وصفحة التسجيل بتستقبله جاهز ومفيش سنة مكتوبة فيها.", "value": "sectors-public"}, {"name": "مصدر السنة", "detail": "أول ٤ أرقام في اسم السنة المفتوحة. السنة 2026/2027 بتدي 2026، ولما السنة تتحول لـ 2027/2028 بتدي 2027 لوحدها من غير أي تعديل في الكود. مش من تاريخ النهارده ومش رقم ثابت.", "value": "stageLabelFromYear"}, {"name": "السنة المفتوحة", "detail": "صف lk_year اللي closed_at بتاعه فاضي، وآخر واحد بالـ id لو فيه أكتر من واحد. القرار: مفيش عمود «السنة الحالية» في الجدول، فاعتبرنا السنة المفتوحة هي الشغّالة.", "value": "قرار"}, {"name": "لو مفيش سنة مفتوحة", "detail": "العنوان بيرجع «المرحلة الدراسية (المنتهية)» من غير سنة، بدل ما يعرض سنة غلط.", "value": "احتياطي"}, {"name": "السنة وقت تعطل قاعدة البيانات", "detail": "صف السنة المفتوحة بيتحفظ في KV تحت year_open أول ما يتقرأ بنجاح، ولو القراءة فشلت بيتقرأ منه. ولو مفيش نسخة محفوظة، بياخد بداية السنة من الإعدادات (settings.yearStart) اللي في KV أصلاً. عشان كده العنوان فضل «المنتهية 2026» وقاعدة البيانات واقفة.", "value": "yearRowCached"}, {"name": "meta.season", "detail": "مفتاح في جدول meta قيمته 2027 دلوقتي. مش هو مصدر العنوان، ومسجل هنا عشان يبان الفرق بينه وبين السنة المفتوحة في lk_year.", "value": "D1: meta"}]}, {"label": "المال", "heading": true, "intro": "أربع أرقام بتتحسب في مكان واحد في السيرفر وبتظهر في كل الشاشات: المدفوع، المطلوب، الباقي، والفرق.", "rows": [{"name": "PAID_MODE", "detail": "المفتاح الوحيد اللي بيغيّر طريقة حساب المدفوع. قيمته دلوقتي payments. القرار: اخترناها عشان الدفعات المسجلة هي المصدر الحقيقي، وقيمة الشيت بتتعرض جنبها للمقارنة.", "value": "قرار"}, {"name": "PAY_SUM", "detail": "مجموع الدفعات السارية للفرد من rel_payment، يعني اللي voided بتاعها صفر. أي دفعة ملغية بتخرج من الحساب.", "value": "MONEY_EXPR"}, {"name": "SHEET_PAID", "detail": "قيمة عمود paid في جدول members، يعني اللي كان مكتوب في الشيت. بتتعرض لوحدها ومش بتتحسب في المدفوع في وضع payments.", "value": "members.paid"}, {"name": "المدفوع", "detail": "في وضع payments: مجموع الدفعات السارية. في وضع hybrid: قيمة الشيت زائد الدفعات اللي لسه مش منعكسة على الشيت، يعني اللي reflected بتاعها صفر.", "value": "MONEY_EXPR"}, {"name": "CAMP_REQ", "detail": "مجموع أسعار المعسكرات اللي الفرد مسجل فيها، من rel_camp_reg مربوط بـ rel_camp. لو مش مسجل في ولا معسكر، الرقم صفر.", "value": "CAMP_REQ"}, {"name": "المطلوب", "detail": "مبلغ الاشتراك المسجل على الفرد (members.req) زائد CAMP_REQ. فرد من غير فئة سعرية بيفضل مطلوبه صفر، والحالة دي بتطلع في تنبيه لو دفع.", "value": "REQ_EXPR"}, {"name": "الباقي", "detail": "المطلوب ناقص المدفوع، ولو الناتج سالب بيتحول لصفر. يعني مفيش باقي بالسالب في الشاشات.", "value": "MONEY_LEFT"}, {"name": "الفرق", "detail": "المدفوع ناقص قيمة الشيت. بيتبعت مع كارت الفرد عشان يبان لو الشيت والدفعات مش متساويين.", "value": "card.diff"}, {"name": "مين يشوف الأرقام", "detail": "أرقام الفلوس في كارت الفرد وكشف الأفراد بتظهر بس للي عنده صلاحية paid. غير كده الشاشة بتشتغل من غير مبالغ.", "value": "صلاحية paid"}]}, {"label": "الأدوار والصلاحيات", "heading": true, "intro": "الصلاحيات بيانات في الإعدادات مش كود، وكل تغيير فيها بيتسجل في السجل.", "rows": [{"name": "أسماء الصلاحيات", "detail": "عشرة: view، edit، add، del، money، nid، health، paid، export، accounts. كل واحدة بتاخد مستوى: none أو view أو edit.", "value": "FULL_PERMS"}, {"name": "أدمن", "detail": "كل الصلاحيات العشرة edit. بيشوف كل القطاعات وكل الشاشات.", "value": "r1 · الإعدادات"}, {"name": "قائد قطاع", "detail": "view و edit و add و money و health و paid بـ edit، و del و nid و export و accounts بـ none. بيشوف قطاعه بس، والسيرفر بيقفل كل الاستعلامات على القطاع ده.", "value": "r2 · الإعدادات"}, {"name": "قائد مجموعة", "detail": "view بس على مستوى view، والباقي كله none. يعني بيقرأ ومش بيعدل ولا بيشوف فلوس.", "value": "r3 · الإعدادات"}, {"name": "حساب الأدمن الرئيسي", "detail": "دخول بكلمة سر الأدمن (SCOUT_PASS) بيدي جلسة نوعها master بكل الصلاحيات، ومن غير صف في جدول الحسابات.", "value": "getSession"}, {"name": "ترتيب دمج الصلاحيات", "detail": "الصلاحية الفعلية = صلاحيات الدور بالاسم من settings.perms، بعدها صلاحيات الدور نفسه، وأخيراً صلاحيات الحساب. صلاحيات الحساب هي اللي بتكسب لو حصل خلاف.", "value": "getSession"}, {"name": "نطاق قائد القطاع", "detail": "لو اسم الدور فيه «قائد قطاع» والحساب عليه قطاع، السيرفر بيرجّع نطاق القطاع وبيستخدمه في قفل نتايج البحث والأفراد والدفعات والكروت. حساب من غير قطاع مابيتقفلش.", "value": "scopeSectorOf"}, {"name": "البيانات الحساسة", "detail": "الرقم القومي والتليفونات محتاجين صلاحية nid، والبيانات الصحية محتاجة health. التقارير بتطلع أعداد من غير أسماء ولا أرقام.", "value": "MEMBER_FIELDS"}, {"name": "الحساب الجديد من التسجيل", "detail": "بيتولد باسم مستخدم زي s123456 وكلمة سر بتتعرض مرة واحدة، والحساب بيقف على pending لحد موافقة الأدمن، إلا لو قاعدة signup_auto مساوية ١، أو الإعداد signupApproval متساوي مع auto.", "value": "/api/signup"}]}, {"label": "التنبيهات", "heading": true, "intro": "سبع حالات بيحسبها /api/alarms، وكل واحدة ليها وجهة بتفتحها. كلها بتقرأ صفر دلوقتي.", "rows": [{"name": "pay_no_cash", "detail": "دفعة سارية من غير حركة خزنة مربوطة بيها. الوجهة: الفلوس.", "value": "money"}, {"name": "cash_mismatch", "detail": "مجموع حركات الخزنة المربوطة بالدفعات مش مساوي لمجموع الدفعات السارية. الوجهة: الفلوس.", "value": "money"}, {"name": "voided_with_cash", "detail": "دفعة ملغية ولسه ليها قيد خزنة قديم. الوجهة: الفلوس.", "value": "money"}, {"name": "pay_no_member", "detail": "دفعة سارية مش مربوطة بفرد، يعني الاسم مش مطابق لأي حد. الوجهة: الفلوس.", "value": "money"}, {"name": "overpaid", "detail": "فرد مسجل في معسكر ودفع أكتر من قيمة المعسكرات. الوجهة: كارت الفرد.", "value": "card"}, {"name": "pay_no_req", "detail": "مدفوع موجود ومطلوب صفر، يعني إما المطلوب ناقص أو الدفعة مش مربوطة بحق. الوجهة: كارت الفرد.", "value": "card"}, {"name": "custody_old", "detail": "عهدة مفتوحة أقدم من عدد أيام قاعدة custody_days، والافتراضي ١٤ يوم. الوجهة: المخزن.", "value": "store"}]}, {"label": "السنة الدراسية", "heading": true, "rows": [{"name": "lk_year", "detail": "الأعمدة: id، label، price، starts، ends، closed_at، closed_by، people. السنة المفتوحة هي اللي closed_at فاضي، والسنة المقفولة بتتحفظ بتاريخ ومين قفلها وعدد الأفراد وقت القفل.", "value": "D1"}, {"name": "/api/years/plan", "detail": "معاينة خطة الانتقال من غير أي كتابة. التنفيذ بيحتاج طلب تاني فيه op بـ apply و confirm بـ APPLY، وساعتها بيتحرك كل الأفراد ويتقفل القديم ويتفتح الجديد.", "value": "wizard"}, {"name": "year_moves", "detail": "سجل بكل حركة في الانتقال السنوي، بيتحفظ في KV عشان يبان مين اتحرك فين.", "value": "KV"}, {"name": "الحالة دلوقتي", "detail": "سنة واحدة مفتوحة، 2026/2027، ومفيش انتقال اتنفذ. الانتقال بيحرك ٢١٧٦ فرد، فهو قراره لوحده.", "value": "D1"}]}, {"label": "التسجيل والدخول", "heading": true, "rows": [{"name": "name", "detail": "الاسم بالكامل، لازم كلمتين على الأقل، وبينزل لحد ٨٠ حرف.", "value": "التسجيل"}, {"name": "nid", "detail": "الرقم القومي، ١٤ رقم بالظبط، ومينفعش يتكرر على حساب تاني.", "value": "التسجيل"}, {"name": "phone", "detail": "التليفون، ١٠ أرقام على الأقل بعد تنظيف أي رموز.", "value": "التسجيل"}, {"name": "birth", "detail": "تاريخ الميلاد من تلات قوايم (يوم، شهر، سنة) وبيتبعت بصيغة سنة-شهر-يوم، ولو مش مظبوط بيرجع خطأ.", "value": "التسجيل"}, {"name": "sector", "detail": "القطاع من القايمة العشرة بترتيبها. أي قطاع زيادة في البيانات بيظهر بعدهم.", "value": "التسجيل"}, {"name": "stage", "detail": "المرحلة من قايمة القطاع اللي اتختار. قبل اختيار القطاع الحقل مقفول ومكتوب فيه اختار القطاع الأول.", "value": "التسجيل"}, {"name": "note", "detail": "ملاحظات اختيارية، أقصى ٢٠٠ حرف.", "value": "التسجيل"}, {"name": "الدخول", "detail": "اسم المستخدم وكلمة السر، والنجاح بيرجع كوكي scout_sid مخزن HttpOnly و Secure ومدته ٣٠ يوم، والجلسات بتتحفظ في KV تحت sessions.", "value": "/api/login"}, {"name": "الأرقام العربية", "detail": "الرقم القومي والتليفون بيتقبلوا بالأرقام العربية (٠-٩) والفارسية (۰-۹) زي الإنجليزي بالظبط. التطبيق بيحوّلهم قبل التحقق، فمفيش رفض بسبب شكل الرقم.", "value": "normDigits"}, {"name": "حالة الحساب فوراً", "detail": "لما الأدمن يوافق أو يوقف أو يحذف حساب، الحالة بتتكتب في قاعدة البيانات (meta) وبتتقرأ قبل KV، فالموافقة بتبان في نفس اللحظة من غير ما يستنى دقيقة. لو الحساب لسه مستني، رسالة الدخول بتقول له يستنى لحظة ويجرب تاني.", "value": "accEffective"}, {"name": "صفحة التسجيل من غير طلبات", "detail": "قايمة القطاعات وسلّم المراحل وعنوان المرحلة بالسنة كلهم مرسومين جوه HTML الصفحة من السيرفر. الصفحة بتشتغل حتى لو طلب sectors-public مارجعش، والطلب بيفضل موجود لتحديث القوايم في الشاشات جوه التطبيق.", "value": "/signup"}, {"name": "الخروج", "detail": "بيمسح الجلسة من KV وبيفضي الكوكي.", "value": "/api/logout"}]}, {"label": "مفتاح الفرد", "heading": true, "rows": [{"name": "key", "detail": "شكل المفتاح: القطاع، وبعده خط رأسي، وبعده رقم العضو في الكشف. لو رقم العضو فاضي بيستخدم رقم الصف في الشيت. مثال: قطاع أشبال ورقم العضو 17.", "value": "members"}, {"name": "nk", "detail": "القطاع، وخط رأسي، والاسم. بيتستخدم للمطابقة لما مفيش رقم عضو، وبيبان في كشف الأفراد.", "value": "members"}, {"name": "id", "detail": "رقم الصف في قاعدة البيانات، وهو اللي بتمشي عليه الروابط زي كارت الفرد والدفعات والتعديل.", "value": "members.id"}, {"name": "مفتاح التعديل", "detail": "التعديل من الشاشة بيمشي على id، والدفعة اللي بتتسجل من الكارت بتمشي على المفتاح النصي (القطاع ورقم الصف)، فلو اتنين ليهم نفس الاسم مبيتلخبطوش.", "value": "recordPayment"}]}, {"label": "الصفحة المرجعية", "heading": true, "intro": "نفس المرجع ده موجود جوه التطبيق على /reference، وبيحتاج تسجيل الدخول زي باقي الشاشات.", "rows": [{"name": "/reference", "detail": "صفحة جوه التطبيق فيها نفس محتوى الملف المرجعي، بنفس التقسيم والجداول والقرارات. بتفتح بعد تسجيل الدخول بس، عشان مايبقاش المرجع متاح لأي حد بيلاقي اللينك.", "value": "referenceHtml"}, {"name": "المصدر", "detail": "بيانات الصفحة نسخة جوه الـ worker (REF_DATA)، وبتتحدث مع الملف المرجعي في نفس الوقت عشان النسختين مايفترقوش.", "value": "REF_DATA"}, {"name": "الملف المرجعي", "detail": "المرجع الرسمي هو صفحة /reference جوه التطبيق، وليها تنزيل من نفس الدومين على /api/export/reference. مفيش لينكات مرجعية بره التطبيق.", "value": "/reference"}]}, {"label": "لما قاعدة البيانات ترفض", "heading": true, "intro": "لو قاعدة البيانات ردّت بخطأ، التطبيق بيقول الحقيقة بدل ما يعرض أرقام تجريبية.", "rows": [{"name": "حد القراءة اليومي", "detail": "الخطة المجانية ليها حد لعدد الصفوف المقروءة في اليوم. لما يتعدى، كل استعلام بيرجع خطأ لحد منتصف الليل UTC (٢ بالليل بتوقيت القاهرة).", "value": "D1"}, {"name": "البانر", "detail": "أول ما أي طلب يرجّع الخطأ ده، بيظهر شريط أحمر فوق الصفحة بيقول إن البيانات مش هتظهر لحد منتصف الليل، وإن أي أرقام ظاهرة مش حقيقية. الشريط بيظهر مرة واحدة ومش بيغطي الشاشة.", "value": "public/index.html"}, {"name": "ماسك واحد لكل المسارات", "detail": "كل طلب، عام أو محمي، بيمر على ماسك واحد. أي استثناء بيتحول لرد مفهوم: صفحة عربية فيها السبب ووقت الرجوع (503)، أو JSON فيه error و dbLimit لو الطلب على /api. ده اللي خلّى /map يبطل يرمي 1101.", "value": "dbFailResponse"}, {"name": "آخر نسخة سليمة", "detail": "كل رد JSON ناجح بيتحفظ نسخة دايمة (30 يوم) تحت last:<sig>:<path> مع وقت الحفظ. لو قاعدة البيانات رفضت القراءة، النسخة دي بتتقدم بدل الخطأ، والرد بيبقى 200 وفيه هيدرين: x-data-stale: 1 و x-data-saved-at بوقت الحفظ.", "value": "lastGoodGet"}, {"name": "الشريط الأصفر", "detail": "أول ما أي رد ييجي وهو نسخة محفوظة، الصفحة بتعرض شريط كهرماني فوق: «البيانات المعروضة دي آخر نسخة محفوظة من الوقت ده — القراءة الحية بترجع بعد 2 بالليل، وأي تعديل دلوقتي مش هيتحفظ». مفيش رقم قديم بيتعرض من غير الشريط ده.", "value": "public/index.html"}, {"name": "شاشة ملهاش نسخة", "detail": "لو مفيش نسخة محفوظة، الرد بيبقى 503 بصفحة عربية بتقول إن الشاشة دي ملهاش نسخة محفوظة والبيانات بترجع بعد 2 بالليل. مفيش أرقام مخترعة.", "value": "dbFailResponse"}, {"name": "الفلوس والحضور مستثنيين", "detail": "القرار: شاشات الفلوس والحضور (summary، counts، alarms، pays، cash، money، att، badges، members، card، report) مابتعرضش نسخة محفوظة خالص، وبتقف برسالة صريحة. السبب إن الكتابة على الجداول الموجودة لسه بتشتغل وقت العطل، فالنسخة المحفوظة ممكن تكون أقدم من تعديل حقيقي، ومينفعش حد يبني قرار على رقم مالي قديم.", "value": "STALE_BLOCKED"}, {"name": "الكتابة وقت العطل", "detail": "أي تعديل بيحتاج قراءة بيفشل، والرد بيبقى 503 برسالة: مش قادر أحفظ التعديل … التعديل ده ماتسجلش خالص … بترجع بعد 2 بالليل. مفيش طابور صامت ومفيش ادعاء إن التعديل اتسجل.", "value": "dbFailResponse"}, {"name": "اللي بيفضل شغال", "detail": "الدخول والخروج وصفحة المرجع مابيقرأوش البيانات. كمان الشاشات اللي بتقرأ من KV مباشرة (قايمة الأفراد والقطاعات من real_data) والإعدادات وسجل الدخول والأنشطة والفعاليات والتجميد والسنة، بترجع من نسخها المحفوظة بالشريط الأصفر.", "value": "KV"}]}, {"label": "المستند الواحد في KV", "heading": true, "intro": "الشاشات الأساسية بتقرأ وتكتب مستند واحد في KV اسمه db_v1، ومفيش أي قراءة من قاعدة البيانات على مسار الطلب.", "rows": [{"name": "db_v1", "detail": "مفتاح واحد فيه members (٢١٧٦ فرد بكل حقولهم وأقساطهم) و payments (الدفعات المسجلة من التطبيق) و seq (عدّاد الإيصالات) و season و source و updated_at. أول تحميل بيتبني تلقائياً من real_data اللي اتزامن من الشيت.", "value": "KV: db_v1"}, {"name": "القراءة", "detail": "data و counts و summary و members و money و pays كلهم بيتحسبوا من المستند في السيرفر، من غير أي استعلام على D1.", "value": "docRoute"}, {"name": "الكتابة", "detail": "تسجيل دفعة بيعدّل قسط الفرد في المستند ويضيف سطر في payments ويكتب المستند تاني. التعديل بيبان في الشاشة اللي بعدها على طول، واتأكدت منه: فرد اتسجل له ١٠٠، الرقم اتغير من ٠ لـ ١٠٠، والدفعة ظهرت في القايمة بإيصال R1001.", "value": "/api/pay"}, {"name": "الفلوس", "detail": "المدفوع = قيمة الشيت المحفوظة مع الفرد (sheet_paid) + مجموع الدفعات اللي اتسجلت من التطبيق. قيمة الشيت مبتتكتبش فوقها أبداً؛ بتفضل أساس، والدفعة الجديدة بتزيد فوقها، وسجل التغييرات بيسجل قبل وبعد.", "value": "docPaid"}, {"name": "مستخدم واحد", "detail": "التطبيق لكرو لوحده، فكل حساب داخل بيشوف ويعمل كل حاجة (canSee و canWrite بيرجعوا true لأي جلسة). السطر القديم متسجل في الكومنت لو رجع متعدد المستخدمين. مفيش شاشات اتشالت.", "value": "قرار"}, {"name": "ميزانية KV", "detail": "الخطة المجانية: ١٠٠٠ كتابة و١٠٠ ألف قراءة في اليوم. كل تعديل = كتابة واحدة للمستند كله، وكل شاشة = قراءة واحدة. الاستخدام العادي بعيد جداً عن الحدين؛ الخطر بس لو حد عمل أكتر من ١٠٠٠ تعديل في اليوم.", "value": "حساب"}, {"name": "اللي لسه على D1", "detail": "الحضور والمخزن والقواعد والمناصب لسه بيقروا من قاعدة البيانات، وبيتحولوا بعد رجوعها. الخزنة بقت من المستند، والتقارير والتنبيهات والخريطة هتتحسب من المستند.", "value": "الباقي"}, {"name": "مرآة KV", "detail": "أي كتابة على أي مفتاح في KV بتتحفظ كمان جوه المستند تحت kv، ومعاها سطر في سجل التغييرات. المستثنى: الجلسات، الكاش المؤقت، نسخ آخر رد سليم، وreal_data لأنه أصل المستند نفسه.", "value": "kvMirrorEnv"}, {"name": "سجل التغييرات", "detail": "doc.changes قايمة ملحقة مش بتتمسح: at، actor، kind، memberId، member، field، before، after، receipt. القيم الصغيرة بتتسجل بنصها، والكبيرة (أكتر من ٤٠٠ حرف) بحجمها وأول ١٦٠ حرف، عشان المستند ميكبرش بلا داعي.", "value": "docLog"}]}, {"label": "كاش القراءة", "heading": true, "intro": "نسخة من نتيجة كل قراءة تقيلة بتتحفظ في KV قدام قاعدة البيانات، ومفتاحها فيه رقم نسخة بيتغير مع كل كتابة.", "rows": [{"name": "شكل المفتاح", "detail": "c:<ver>:<sig>:<path>?<query>. ver هو رقم النسخة، sig بصمة قصيرة من كوكي الجلسة (أول ٦ بايت من SHA-256)، والباقي المسار والاستعلام. يعني كل جلسة ليها نسختها حسب صلاحياتها، ومفيش خلط بين حسابين.", "value": "cacheGet"}, {"name": "مدة الصلاحية", "detail": "ساعة (3600 ثانية). المدة مش هي اللي بتحمي من القِدم؛ رقم النسخة هو اللي بيحمي، والمدة بس بتنضف المفاتيح القديمة.", "value": "CACHE_TTL"}, {"name": "cache_stamp", "detail": "جدول صف واحد (family = all، ver). بيتقرأ قبل أي قراءة مخزنة — صف واحد بس — وبيتزوّد قبل وبعد كل طلب كتابة. أي تعديل بيلغي الكاش كله في نفس اللحظة، فمستحيل تتقدم نسخة قديمة على كتابة حصلت.", "value": "D1: cache_stamp"}, {"name": "اللي بيتخزن", "detail": "ردود JSON بس، بكود 200، وأقل من ٣٠٠ كيلوبايت، من المسارات التقيلة: summary، counts، alarms، pays، cash، money، att، badges، members، card، family، positions، structure، graph، report، store، settings، rules، year، years، camp، events، freeze، act، logins.", "value": "CACHE_PATHS"}, {"name": "nocache=1", "detail": "أي مسار من دول لو جاله nocache=1 بيتخطى الكاش ويروح لقاعدة البيانات على طول. ده اللي بنقيس بيه الفرق قبل وبعد على نفس النسخة.", "value": "قياس"}, {"name": "لو قاعدة البيانات رفضت", "detail": "لو قراءة رقم النسخة نفسها فشلت، الكاش بيتقفل للطلب ده تماماً، فمفيش نسخة قديمة بتتقدم وقت العطل، والرد بيبقى صفحة الحد اليومي.", "value": "stampVer"}, {"name": "عدّاد الصفوف", "detail": "كل رد فيه هيدر x-d1-rows بعدد الصفوف اللي اتقرأت من D1 في الطلب، وهيدر x-cache بقيمة hit أو miss أو off. ده أساس أي رقم بنقوله عن التكلفة.", "value": "instrumentDb"}, {"name": "الفلوس والحضور", "detail": "بيتخزنوا زيهم زي أي حاجة، بس رقم النسخة بيتقرأ من D1 قبل كل قراءة وبيتزوّد قبل وبعد كل كتابة، فالنسخة اللي بتتعرض عمرها ما بتكون أقدم من آخر تعديل.", "value": "قرار"}]}, {"label": "الجداول", "heading": true, "intro": "الجداول اللي الشغّال بيقرأ ويكتب فيها فعلاً، من غير الجداول القديمة اللي فضلت في قاعدة البيانات.", "rows": [{"name": "members", "detail": "الفرد وكل حقوله: القطاع، رقم العضو، رقم الصف في الشيت، الاسم، المرحلة، التليفونات التلاتة، الأخ، مبلغ الاشتراك، المدفوع من الشيت، الحالة الصحية، الملاحظات، وروابط القطاع والمرحلة والمجموعة والمنصب والحساب والفئة السعرية.", "value": "93 استعلام"}, {"name": "rel_payment", "detail": "الدفعات: الفرد، السنة، المعسكر لو فيه، المبلغ، النوع، رقم الإيصال، مين سجلها، وقتها، الإلغاء (voided و voided_by و voided_ts)، والانعكاس على الشيت (reflected).", "value": "62 استعلام"}, {"name": "rel_cash", "detail": "حركات الخزنة: الدفتر، التاريخ، الاتجاه، المبلغ، ملاحظة، الدفعة المربوطة، الحساب، ومين سجلها.", "value": "30 استعلام"}, {"name": "rel_camp و rel_camp_reg", "detail": "المعسكرات (الاسم، السنة، السعر، الأيام، التواريخ، الإقفال، الإعدادات) وتسجيلات الأفراد فيها.", "value": "34 استعلام"}, {"name": "rel_custody", "detail": "العهد: الصنف، الفرد، الاتجاه، الكمية، الحالة، تاريخ الرجوع، ومين سجلها.", "value": "16 استعلام"}, {"name": "rel_attendance و lk_meeting", "detail": "حضور الاجتماعات: الاجتماع وتاريخه وحالته، وحضور كل فرد فيه ومين سجله.", "value": "19 استعلام"}, {"name": "rel_position و lk_title و lk_dept", "detail": "الهيكل والمناصب: المسمى، الإدارة، الرئيس في الهيكل، والفرد اللي شايل المنصب.", "value": "17 استعلام"}, {"name": "rules", "detail": "القواعد القابلة للتغيير: المفتاح، القيمة، النوع، الوصف، التفعيل، ومين عدّلها وامتى. منها absence_limit و custody_days و signup_auto.", "value": "12 استعلام"}, {"name": "lk_year", "detail": "السنوات: الاسم، السعر، البداية والنهاية، الإقفال، وعدد الأفراد.", "value": "12 استعلام"}, {"name": "lk_item و cash_book", "detail": "المخزن (الصنف والكمية والنوع) ودفاتر الخزنة.", "value": "20 استعلام"}, {"name": "lk_fee_cat و lk_fee_price", "detail": "الفئات السعرية وأسعارها لكل سنة.", "value": "10 استعلامات"}, {"name": "audit", "detail": "سجل التعديلات: الوقت، الفاعل، نوع الحركة، الفرد، والتفاصيل.", "value": "20 استعلام"}]}, {"label": "الواجهات", "heading": true, "intro": "الواجهات اللي الشغّال بيرد عليها، مجمعة بالشغل اللي بتعمله. كلها تحت نفس الدومين.", "rows": [{"name": "الصحة والبيانات", "detail": "/api/health، /api/counts، /api/data، /api/summary، /api/export، /api/export/members، /api/backup.", "value": "7"}, {"name": "الأفراد", "detail": "/api/member، /api/members، /api/member/edit، /api/card، /api/search، /api/family، /api/positions، /api/graph، /api/structure، /api/struct/parse.", "value": "10"}, {"name": "المال", "detail": "/api/pay، /api/pay2، /api/pays، /api/money، /api/cash، /api/fees، /api/camp، /api/campfin، /api/alarms، /api/accounts.", "value": "10"}, {"name": "السنة", "detail": "/api/year، /api/years، /api/years/plan.", "value": "3"}, {"name": "الإعدادات والصلاحيات", "detail": "/api/settings، /api/rules، /api/me، /api/audit، /api/act، /api/visit، /api/tpl، /api/import، /api/migrate21.", "value": "9"}, {"name": "التسجيل والدخول", "detail": "/api/signup، /api/login، /api/logout، /api/logins، /api/sectors-public.", "value": "5"}, {"name": "التقارير والفحص", "detail": "/api/report، /api/selftest، /api/sub، /api/subs، /api/badges، /api/events، /api/att، /api/att/chain، /api/store، /api/freeze.", "value": "10"}, {"name": "الصفحات", "detail": "/login، /signup، /map، /reference، /data/real.json. الصفحة الرئيسية بتعرض البرنامج كله.", "value": "5"}]}, {"label": "مفاتيح KV", "heading": true, "intro": "التخزين المؤقت للقراءة السريعة. أي مفتاح ناقص بيرجع بقيمة افتراضية فاضية بدل ما يوقف الشاشة.", "rows": [{"name": "settings", "detail": "الإعدادات: الأدوار، الصلاحيات، أسعار الاشتراك، بداية السنة ونهايتها، المخزن، التقرير، وعدد أيام الغياب."}, {"name": "accounts", "detail": "حسابات المستخدمين: اسم المستخدم، الدور، الصلاحيات الخاصة، القطاع، الحالة، والرقم القومي."}, {"name": "sessions", "detail": "الجلسات الشغالة، مربوط كل واحدة بمفتاحها وتاريخ انتهائها."}, {"name": "logins", "detail": "طلبات التسجيل اللي مستنية موافقة."}, {"name": "real_data", "detail": "نسخة من صفوف الشيتات اللي اتزامنت، منها بتتقرأ قايمة القطاعات والمراحل الموجودة فعلاً."}, {"name": "years", "detail": "نسخة من السنوات وتاريخها."}, {"name": "year_open", "detail": "صف السنة المفتوحة اللي اتقرأ آخر مرة (label و starts)، عشان عنوان المرحلة يفضل فيه السنة لو قاعدة البيانات رفضت."}, {"name": "year_moves", "detail": "سجل حركات الانتقال السنوي."}, {"name": "seq", "detail": "عدّاد أرقام الإيصالات."}, {"name": "ledger", "detail": "قيود مالية مساعدة مرتبطة بالدفعات."}, {"name": "cash", "detail": "نسخة دفاتر الخزنة."}, {"name": "subs", "detail": "الاشتراكات."}, {"name": "freezes", "detail": "تجميد الأفراد، يعني وقفة مؤقتة للعضوية."}, {"name": "backups", "detail": "نسخ احتياطية بتتحفظ وتترجع منها."}, {"name": "audit_log", "detail": "سجل التعديلات في KV، جنب جدول audit."}, {"name": "events", "detail": "الفعاليات."}, {"name": "camp", "detail": "بيانات المعسكرات المساعدة."}, {"name": "badges", "detail": "الشارات والاجتياز."}, {"name": "acts", "detail": "سجل الأنشطة."}, {"name": "tpl_meta", "detail": "بيانات قوالب الاستيراد."}, {"name": "structure", "detail": "الهيكل التنظيمي."}, {"name": "imports", "detail": "سجل عمليات الاستيراد."}, {"name": "store", "detail": "المخزن: الأصناف والكميات والعهد."}, {"name": "att", "detail": "بيانات حضور مساعدة بتتقرأ مع الشارات."}]}, {"label": "الكاش", "heading": true, "rows": [{"name": "cache-control", "detail": "كل ردود الواجهات والصفحات بتتبعت بـ no-store، يعني المتصفح مبيحفظش نسخة قديمة."}, {"name": "أرقام النسخ", "detail": "ملفات الواجهة بتتحمل برقم نسخة في آخر اللينك، زي layers-app.js?v=13، وده اللي بيخلي التعديل يوصل للمستخدم من غير ما يفضي كاش بنفسه."}, {"name": "real_data", "detail": "القراءة السريعة للقطاعات والمراحل بتيجي من نسخة KV، مش من الشيت مباشرة، فالتغيير في الشيت بيظهر بعد المزامنة."}, {"name": "النسخ الاحتياطية", "detail": "قبل أي عملية كبيرة زي الاستيراد أو الانتقال السنوي بيتاخد نسخة في backups وبتترجع منها لو حصل خطأ."}]}, {"label": "التصدير والنسخة الكاملة", "heading": true, "intro": "كل حاجة في المستند بتطلع في ملف من نفس الدومين، ومحتاجة تسجيل دخول زي باقي الشاشات.", "rows": [{"name": "/api/export/doc", "detail": "المستند كله في ملف JSON واحد: الأفراد والدفعات وسجل التغييرات وكل مفاتيح KV المنسوخة.", "value": "تنزيل"}, {"name": "/api/export/csv", "detail": "جدول واحد بصيغة CSV: table=members أو payments أو changes.", "value": "تنزيل"}, {"name": "/api/export/full", "detail": "نسخة كاملة: المستند + كل مفاتيح KV الحالية، عشان مفيش حاجة تفضل بره التصدير.", "value": "تنزيل"}, {"name": "/api/export/reference", "detail": "المرجع ده نفسه كملف: HTML افتراضياً، و?format=md نسخة ماركداون. ده المرجع الرسمي بدل أي لينك بره التطبيق.", "value": "تنزيل"}, {"name": "/api/doc/seed", "detail": "طلب POST بيملا مرآة المستند من كل مفاتيح KV الموجودة مرة واحدة، وبيسجل سطر في السجل. اتنفذ مرة والمستند بقى فيه ٣٨ مفتاح.", "value": "seed"}]}], "decisions": [{"name": "PAID_MODE = payments", "detail": "المدفوع بيتحسب من الدفعات المسجلة، وقيمة الشيت بتتعرض جنبها. القرار ده اللي خلّى قواعد المال تعدي، والرجوع لـ hybrid بيتغير من مكان واحد."}, {"name": "السنة المفتوحة = السنة الشغالة", "detail": "مفيش عمود بيقول السنة الحالية، فاعتبرنا الصف اللي closed_at فاضي هو الشغّال، وهو اللي بيحدد سنة عنوان المرحلة."}, {"name": "خريج في قادة بس", "detail": "كلمة خريج اتشالت من باقي القطاعات بناءً على طلبه، ومكانتش بتتضاف لوحدها."}, {"name": "سلم احتياطي لقطاع غريب", "detail": "قطاع مش من العشرة بياخد السلم الموحّد بدل قايمة فاضية، عشان التسجيل ميقفش."}, {"name": "فلتر المرحلة من البيانات", "detail": "الفلتر بيعرض المراحل اللي في السجلات فعلاً، مش قايمة السلم، عشان مايدّيش نتايج فاضية."}, {"name": "المدفوع = الشيت + الدفعات", "detail": "قيمة الشيت هي الأساس، وأي دفعة من التطبيق بتزيد فوقها، وكل تعديل بيتسجل بقيمته قبل وبعد. الرقم ده هو اللي بيقرأه المستخدم."}, {"name": "مرجع واحد جوه التطبيق", "detail": "صفحة /reference هي المرجع، ولها تنزيل من نفس الدومين. مفيش لينكات مرجعية بره التطبيق."}]};
var escH = /* @__PURE__ */ __name((v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), "escH");
var refRow = /* @__PURE__ */ __name((r) => '<div class="row"><div class="top"><b>' + escH(r.name) + "</b>" + (r.value ? '<span class="v' + (String(r.value) === "\u0642\u0631\u0627\u0631" ? " d" : "") + '">' + escH(r.value) + "</span>" : "") + '</div><div class="d">' + escH(r.detail) + "</div></div>", "refRow");
var referenceHtml = /* @__PURE__ */ __name(() => {
  const body = (REF_DATA.sections || []).map((sec) => '<section><h2>' + escH(sec.label) + "</h2>" + (sec.intro ? '<p class="intro">' + escH(sec.intro) + "</p>" : "") + (sec.rows || []).map(refRow).join("") + "</section>").join("");
  const dec = '<section><h2>\u0642\u0631\u0627\u0631\u0627\u062a \u0645\u0634 \u062d\u0642\u0627\u0626\u0642</h2><div class="note">\u0643\u0644 \u0628\u0646\u062f \u062a\u062d\u062a \u062f\u0647 \u0627\u062e\u062a\u064a\u0627\u0631 \u0639\u0645\u0644\u0646\u0627\u0647 \u0625\u062d\u0646\u0627\u060c \u0645\u0634 \u0642\u0627\u0639\u062f\u0629 \u0645\u0641\u0631\u0648\u0636\u0629\u060c \u0648\u0645\u0645\u0643\u0646 \u064a\u062a\u063a\u064a\u0631.</div>' + (REF_DATA.decisions || []).map(refRow).join("") + "</section>";
  const css = 'body{margin:0;background:#f4efec;color:#251f21;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}' +
    '.wrap{max-width:820px;margin:0 auto;background:#fff;min-height:100vh;padding:18px 16px 44px;box-sizing:border-box}' +
    'a.back{display:inline-block;font-size:13px;color:#1c2f6b;text-decoration:none;margin-bottom:14px}' +
    'a.dl{display:inline-block;margin:0 0 14px 10px;background:#1c2f6b;color:#fff;text-decoration:none;font-size:13px;padding:8px 14px;border-radius:10px}' +
    'h1{font-size:22px;margin:0 0 6px;line-height:1.35}.fact{color:#585254;font-size:13px;margin:0 0 10px}' +
    'p.intro{color:#585254;font-size:14px;line-height:1.75;margin:0 0 16px}' +
    'h2{font-size:17px;margin:26px 0 6px;padding-top:14px;border-top:1px solid #eae9ea}' +
    '.row{padding:10px 0;border-bottom:1px solid #f1f0f0}' +
    '.top{display:flex;gap:10px;justify-content:space-between;align-items:baseline}' +
    '.top b{font-size:14px;font-weight:600;word-break:break-word}' +
    '.v{font-size:12px;color:#585254;white-space:nowrap}.v.d{color:#3f8577;font-weight:600}' +
    '.d{font-size:13.5px;line-height:1.8;color:#3d3839;margin-top:4px}' +
    '.note{background:#f4efec;border-radius:12px;padding:12px;font-size:13px;line-height:1.75;margin:8px 0 6px}' +
    '.foot{color:#585254;font-size:12px;line-height:1.8;margin-top:26px;border-top:1px solid #eae9ea;padding-top:12px}' +
    '@media(min-width:760px){.wrap{padding:28px 34px 56px}h1{font-size:26px}h2{font-size:19px}.top b{font-size:15px}.d{font-size:14px}}';
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>\u0645\u0631\u062c\u0639 \u0628\u0631\u0646\u0627\u0645\u062c \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629</title><style>' + css + '</style></head><body><div class="wrap"><a class="back" href="/">\u2192 \u0627\u0644\u0631\u062c\u0648\u0639 \u0644\u0644\u0628\u0631\u0646\u0627\u0645\u062c</a><a class="dl" href="/api/export/reference" download>تنزيل المرجع ⬇</a><h1>\u0645\u0631\u062c\u0639 \u0628\u0631\u0646\u0627\u0645\u062c \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629</h1><p class="fact">\u0622\u062e\u0631 \u0641\u062d\u0635 7 \u062f\u064a\u0633\u0645\u0628\u0631 2026</p><p class="intro">\u0643\u0644 \u0627\u0633\u0645 \u0648\u062d\u0642\u0644 \u0648\u0642\u0627\u0639\u062f\u0629 \u0641\u064a \u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062c\u060c \u0645\u0642\u0631\u0648\u0621\u0629 \u0645\u0646 \u0627\u0644\u0643\u0648\u062f \u0648\u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u0646\u0641\u0633\u0647\u0627: \u0645\u0639\u0646\u0627\u0647\u060c \u0645\u0646 \u0641\u064a\u0646 \u0628\u064a\u064a\u062c\u064a\u060c \u0648\u0625\u064a\u0647 \u0627\u0644\u0644\u064a \u0628\u064a\u062d\u0635\u0644 \u0644\u0645\u0627 \u064a\u0643\u0648\u0646 \u0646\u0627\u0642\u0635 \u0623\u0648 \u063a\u0644\u0637. \u0623\u064a \u0633\u0637\u0631 \u0645\u0643\u062a\u0648\u0628 \u062c\u0646\u0628\u0647 \u00ab\u0642\u0631\u0627\u0631\u00bb \u0647\u0648 \u0627\u062e\u062a\u064a\u0627\u0631 \u0639\u0645\u0644\u0646\u0627\u0647\u060c \u0645\u0634 \u0642\u0627\u0639\u062f\u0629 \u0645\u0641\u0631\u0648\u0636\u0629.</p>' + body + dec + '<div class="foot">\u0627\u062a\u0641\u062d\u0635\u062a 7 \u062f\u064a\u0633\u0645\u0628\u0631 2026 \u0639\u0644\u0649 \u0627\u0644\u0646\u0633\u062e\u0629 a304db1e \u0645\u0646 \u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062c. \u0623\u064a \u062a\u0639\u062f\u064a\u0644 \u062c\u0627\u064a \u0628\u064a\u062a\u062d\u062f\u0651\u062b \u0647\u0646\u0627 \u0648\u0641\u064a \u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u062c\u0639 \u0645\u0639 \u0627\u0644\u0627\u062a\u0646\u064a\u0646.</div></div></body></html>';
}, "referenceHtml");
// المرجع متاح للتنزيل من غير تسجيل دخول: وثيقة شرح بس، من غير أسماء أو أرقام أو أي بيانات شخصية.
function referenceDownload(u) {
  const fmt = String(u.searchParams.get("format") || "html").toLowerCase();
  const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  if (fmt === "md" || fmt === "markdown" || fmt === "txt") {
    const L = [];
    L.push("# مرجع برنامج مجموعة أفا شنودة");
    L.push("");
    L.push("نسخة " + stamp);
    L.push("");
    for (const sec of (REF_DATA.sections || [])) {
      L.push("## " + sec.label);
      if (sec.intro) { L.push(""); L.push(sec.intro); }
      L.push("");
      for (const r of (sec.rows || [])) {
        L.push("- **" + r.name + "**: " + r.detail + (r.value ? " (" + r.value + ")" : ""));
      }
      L.push("");
    }
    L.push("## القرارات");
    L.push("");
    for (const d of (REF_DATA.decisions || [])) L.push("- **" + d.name + "**: " + d.detail);
    L.push("");
    return new Response(L.join("\n"), { status: 200, headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": 'attachment; filename="scout-reference-' + stamp + '.md"',
      "cache-control": "no-store" } });
  }
  return new Response(referenceHtml(), { status: 200, headers: {
    "content-type": "text/html; charset=utf-8",
    "content-disposition": 'attachment; filename="scout-reference-' + stamp + '.html"',
    "cache-control": "no-store" } });
}


/* ZIP على fflate اللي المشروع بيستخدمه أصلاً — مفيش أي مكتبة جديدة، ومفيش تبعية على السيرفر */
function zipOf(files) {
  const obj = {};
  for (const [name, text] of files) obj[name] = strToU8(text);
  return zipSync(obj, { level: 6 });
}

var hashPass = /* @__PURE__ */ __name(async (pass, salt) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pass)), "PBKDF2", false, ["deriveBits"]);
  const bits2 = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(String(salt)), iterations: 1e5, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(bits2)).map((x2) => x2.toString(16).padStart(2, "0")).join("");
}, "hashPass");
var FULL_PERMS = { view: "edit", edit: "edit", add: "edit", del: "edit", money: "edit", nid: "edit", health: "edit", paid: "edit", export: "edit", accounts: "edit", req_approve: "edit", req_make: "edit" };
/* صلاحيات حساب القمة: نفس FULL_PERMS ومعاها المفاتيح اللي كانت للماستر بس (كلمة سر مؤقتة، السجل، الملاحظات، الهيكل، الإعدادات، كلمة سر الأدمن). */
var TOP_PERMS = Object.assign({}, FULL_PERMS, { resets: "edit", notes: "edit", audit: "edit", ownerpass: "edit", struct: "edit", settings: "edit" });
var BUILD_STAMP = "2026-12-09-abs-12";
var RULES_KEY = "rules_v1";
var RULE_DEFS = [
  { key: "absence_limit", value: "4", kind: "num", label: "حد الغياب", note: "عدد الاجتماعات اللي بعدها يظهر تنبيه الغياب" },
  { key: "custody_days", value: "14", kind: "num", label: "مدة العهدة (يوم)", note: "بعد كام يوم تتحول العهدة لتنبيه تأخير" },
  { key: "signup_auto", value: "0", kind: "bool", label: "قبول الحسابات الجديدة تلقائيًا", note: "0 = بانتظار موافقة، 1 = قبول تلقائي" }
];
async function rulesLoad(env) {
  if (tablesMode(env)) return await rulesBridgeLoad(env);
  try {
    const raw = await env.SCOUT_KV.get(RULES_KEY);
    const o = raw ? JSON.parse(raw) : {};
    return o && typeof o === "object" ? o : {};
  } catch (e) {
    return {};
  }
}
async function rulesSave(env, o) {
  if (tablesMode(env)) { await rulesBridgeSave(env, o); return; }
  await env.SCOUT_KV.put(RULES_KEY, JSON.stringify(o));
  try {
    for (const k of Object.keys(o || {})) {
      const r = o[k] || {};
      await env.DB.prepare("INSERT INTO rules (key, value, kind, label, note, enabled, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, kind = EXCLUDED.kind, label = EXCLUDED.label, note = EXCLUDED.note, enabled = EXCLUDED.enabled, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by").bind(k, String(r.value != null ? r.value : ""), String(r.kind || "num"), String(r.label || k), String(r.note || ""), (r.enabled === false ? 0 : 1), new Date().toISOString(), String(r.by || "app")).run();
    }
  } catch (e) {}
}

var rulesEnsured = false;
async function rulesTableEnsure(env) {
  if (rulesEnsured) return;
  rulesEnsured = true;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS rules (id SERIAL PRIMARY KEY, key TEXT UNIQUE NOT NULL, value TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'num', label TEXT NOT NULL DEFAULT '', note TEXT DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1, updated_at TEXT, updated_by TEXT)").run();
    const cur = await rulesLoad(env);
    const rows = [];
    for (const d of RULE_DEFS) {
      const r = cur[d.key] || {};
      rows.push([d.key, String(r.value != null ? r.value : d.value), String(r.kind || d.kind), String(r.label || d.label), String(r.note || d.note || ""), (r.enabled === false ? 0 : 1)]);
    }
    for (const k of Object.keys(cur)) {
      if (RULE_DEFS.some(function (d) { return d.key === k; })) continue;
      const r = cur[k] || {};
      rows.push([k, String(r.value != null ? r.value : ""), String(r.kind || "num"), String(r.label || k), String(r.note || ""), (r.enabled === false ? 0 : 1)]);
    }
    for (const row of rows) {
      await env.DB.prepare("INSERT INTO rules (key, value, kind, label, note, enabled, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (key) DO NOTHING").bind(row[0], row[1], row[2], row[3], row[4], row[5], new Date().toISOString(), "migration").run();
    }
  } catch (e) {
  }
}

async function rulesTableLoad(env) {
  try {
    const r = await env.DB.prepare("SELECT key, value, kind, label, note, enabled FROM rules").all();
    const rows = (r && r.results) || [];
    if (!rows.length) return await rulesLoad(env);
    const o = {};
    for (const x of rows) {
      o[x.key] = { value: x.value, kind: x.kind, label: x.label, note: x.note || "", enabled: x.enabled ? true : false };
    }
    return o;
  } catch (e) {
    return await rulesLoad(env);
  }
}
// ===== حالة الفرد: القواعد في الإعدادات مش في الكود =====
// ثلاثة مفاتيح يتحكم فيهم الأدمن: العدّ · الفلوس والمستحقات · تنبيهات الغياب. الافتراضي: غير النشط مستبعد.
var SI = { counts: false, money: false, absence: false };
async function loadStatusFlags(env) {
  try {
    const r = await env.DB.prepare("SELECT key, value FROM rules WHERE key IN ('inactive_counts','inactive_money','inactive_absence')").all();
    const m = {};
    (r.results || []).forEach((x) => { m[x.key] = String(x.value == null ? "" : x.value).trim(); });
    SI.counts = m.inactive_counts === "1";
    SI.money = m.inactive_money === "1";
    SI.absence = m.inactive_absence === "1";
  } catch (e) {}
}
var stKeep = /* @__PURE__ */ __name((kind) => (m) => memberStatusOf(m) === "\u0646\u0634\u0637" || SI[kind] === true, "stKeep");

var ruleVal = /* @__PURE__ */ __name(async (env, key, dflt2) => {
  try {
    const rt = await env.DB.prepare("SELECT value, enabled FROM rules WHERE key = ?").bind(key).first();
    if (rt && rt.enabled && rt.value != null && String(rt.value) !== "") return rt.value;
  } catch (e) {
  }
  try {
    const kv = await rulesLoad(env);
    const r0 = kv[key];
    if (r0 && r0.enabled !== false && r0.value != null && String(r0.value) !== "") return r0.value;
  } catch (e) {
  }
  try {
    const r = await env.DB.prepare("SELECT value, enabled FROM rules WHERE key = ?").bind(key).first();
    if (!r || !r.enabled) return dflt2;
    return r.value;
  } catch (e) {
    return dflt2;
  }
}, "ruleVal");
// ===== موديل الفلوس — المكان الوحيد اللي بيتغيّر فيه القرار =====
// القرار (تفويض المدير 07:53): المدفوع بيتحسب من صفوف الدفعات كأصل واحد، وقيمة الشيت
// بتتعرض جانبها للمقارنة مش بتتخلط معاها.
//   PAID_MODE = "payments"  → المدفوع = مجموع الدفعات السارية بس (الافتراضي)
//   PAID_MODE = "hybrid"    → المدفوع = قيمة الشيت + الدفعات اللي لسه مش منعكسة (الموديل القديم)
// تغيير القرار = تغيير السطر اللي تحت وبس. كل الشاشات والتقارير والقواعد بتقرأ من هنا.
var PAID_MODE = "payments";
var PAY_SUM = /* @__PURE__ */ __name((m) => `COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = ${m}.id AND r.voided::text = '0'), 0)`, "PAY_SUM");
var SHEET_PAID = /* @__PURE__ */ __name((m) => `${m}.paid`, "SHEET_PAID");
var MONEY_EXPR = /* @__PURE__ */ __name((m) => PAID_MODE === "payments" ? `(${PAY_SUM(m)})` : `(${m}.paid + COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = ${m}.id AND r.voided::text = '0' AND r.reflected::text = '0'), 0))`, "MONEY_EXPR");
var CAMP_REQ = /* @__PURE__ */ __name((m) => `COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = ${m}.id), 0)`, "CAMP_REQ");
var CAMP_REG = /* @__PURE__ */ __name((m) => `(SELECT COUNT(*) FROM rel_camp_reg r WHERE r.member_id = ${m}.id)`, "CAMP_REG");
// المطلوب = سعر الرسم المرتبط بالفرد (ثابت أو فئة) + سعر المعسكرات اللي هو مسجّل فيها.
// مفيش رقم مطلوب مخزّن على الفرد: المصدر الوحيد lk_fee / lk_fee_option عن طريق rel_member_fee.
var FEE_REQ = /* @__PURE__ */ __name((m) => `COALESCE((SELECT CASE WHEN f.kind = 'fixed' THEN COALESCE(f.price, 0) ELSE COALESCE(o.price, 0) END
  FROM rel_member_fee rf JOIN lk_fee f ON f.id = rf.fee_id LEFT JOIN lk_fee_option o ON o.id = rf.option_id
  WHERE rf.member_id = ${m}.id AND COALESCE(f.active, true)
    AND (f.year_label IS NULL OR f.year_label = (SELECT MAX(year_label) FROM lk_fee WHERE year_label IS NOT NULL))
    AND COALESCE(rf.exempt, false) = false), NULL)`, "FEE_REQ");
var REQ_DEFINED = /* @__PURE__ */ __name((m) => `(${FEE_REQ(m)} IS NOT NULL)`, "REQ_DEFINED");
var REQ_EXPR = /* @__PURE__ */ __name((m) => `(COALESCE(${FEE_REQ(m)}, 0) + ${CAMP_REQ(m)})`, "REQ_EXPR");
var MONEY_LEFT = /* @__PURE__ */ __name((m) => `MAX(${REQ_EXPR(m)} - ${MONEY_EXPR(m)}, 0)`, "MONEY_LEFT");
// ===== خريطة الرسوم: المصدر الوحيد للمطلوب في مسارات المستند =====
// المطلوب لكل فرد = سعر الرسم المرتبط بيه في rel_member_fee (ثابت أو فئة) + تسجيلات المعسكرات.
// عمود الشيت m.req مبقاش بيتقرأ في أي رقم بيتعرض؛ فضل في القاعدة كمرجع للمقارنة بس.
var FEE_MAP = { by: null, fees: 0 };
async function primeFees(env) {
  const out = { by: {}, fees: 0 };
  try {
    const q = await env.DB.prepare(`SELECT rf.member_id AS id, COALESCE(rf.exempt, false) AS exempt, CASE WHEN f.kind = 'fixed' THEN COALESCE(f.price, 0) ELSE COALESCE(o.price, 0) END AS fee FROM rel_member_fee rf JOIN lk_fee f ON f.id = rf.fee_id LEFT JOIN lk_fee_option o ON o.id = rf.option_id WHERE COALESCE(f.active, true) AND (f.year_label IS NULL OR f.year_label = (SELECT MAX(year_label) FROM lk_fee WHERE year_label IS NOT NULL))`).all();
    out.exempt = {};
    (q.results || []).forEach((r) => { if (r.exempt === true || String(r.exempt) === "t" || String(r.exempt) === "true") { out.exempt[Number(r.id)] = true; } else { out.by[Number(r.id)] = Number(r.fee || 0); } });
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM lk_fee WHERE COALESCE(active, true)").first();
    out.fees = Number((n && n.n) || 0);
  } catch (e) {
    return FEE_MAP;
  }
  FEE_MAP = out;
  return out;
}
function feeReqOf(m) {
  const by = FEE_MAP && FEE_MAP.by;
  if (!by) return null;
  const v = by[Number(m && m.id)];
  return v == null ? null : v;
}
function feeDefined(m) { return feeReqOf(m) != null; }
function feesDefinedCount() { return Number((FEE_MAP && FEE_MAP.fees) || 0); }
function feeExempt(m) { return !!((FEE_MAP && FEE_MAP.exempt) || {})[Number(m && m.id)]; }
var nextReceipt = /* @__PURE__ */ __name(async (env) => {
  // ٢.٢.١: تسلسل الإيصال لازم يبقى ذرّي — قراءة ثم كتابة كانت بتخلي نداءين متزامنين ياخدوا نفس الرقم
  if (tablesMode(env)) {
    try {
      const r0 = await env.DB.prepare("INSERT INTO kv (k, v, updated_at) VALUES ('seq', '1', now()) ON CONFLICT (k) DO UPDATE SET v = CAST(CAST(kv.v AS INTEGER)+1 AS TEXT), updated_at = now() RETURNING v").first();
      const seq0 = parseInt((r0 && r0.v) || "1", 10) || 1;
      try { await kvRawPut(env, "seq", String(seq0)); } catch (e) { }
      return { seq: seq0, receipt: "AVS-2026-" + String(seq0).padStart(6, "0") };
    } catch (e) { }
  }
  const c = await kvRawGet(env, "seq");
  const seq = (parseInt(c || "0", 10) || 0) + 1;
  await kvRawPut(env, "seq", String(seq));
  return { seq, receipt: "AVS-2026-" + String(seq).padStart(6, "0") };
}, "nextReceipt");
var resolveMember = /* @__PURE__ */ __name(async (env, key, name) => {
  const sec = String(key || "").split("|")[0];
  const nm = String(name || "").trim();
  if (nm) {
    const byName = await env.DB.prepare("SELECT id, name, sector, req, paid FROM members WHERE sector = ? AND name = ? LIMIT 1").bind(sec, nm).first();
    if (byName) return byName;
  }
  const rowNo = Number(String(key || "").split("|")[1] || 0);
  if (rowNo) return await env.DB.prepare("SELECT id, name, sector, req, paid FROM members WHERE sector = ? AND sheet_row = ? LIMIT 1").bind(sec, rowNo).first();
  return null;
}, "resolveMember");
var extraSetCache = { at: 0, set: /* @__PURE__ */ new Set() };
var extraReceiptSet = /* @__PURE__ */ __name(async (env) => {
  const now = Date.now();
  if (now - extraSetCache.at < 5e3) return extraSetCache.set;
  const set = /* @__PURE__ */ new Set();
  try {
    const r = await env.DB.prepare("SELECT detail FROM audit WHERE what = ? AND detail IS NOT NULL").bind("\u062F\u0641\u0639\u0629 \u0625\u0636\u0627\u0641\u064A\u0629").all();
    (r.results || []).forEach((x2) => set.add(String(x2.detail)));
  } catch (e) {
  }
  extraSetCache = { at: now, set };
  return set;
}, "extraReceiptSet");
var recordPayment = /* @__PURE__ */ __name(async (env, o) => {
  const amount = Number(o.amount || 0);
  if (!(amount > 0)) return { error: "\u0645\u0628\u0644\u063A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D", code: 400 };
  const mem = o.memberId ? await env.DB.prepare("SELECT id, name, sector, req, paid FROM members WHERE id = ?").bind(o.memberId).first() : await resolveMember(env, o.key, o.name);
  const { seq, receipt } = await nextReceipt(env);
  const ts = o.ts || (/* @__PURE__ */ new Date()).toISOString();
  const actor = String(o.actor || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
  const way = String(o.way || "Cash").slice(0, 20);
  const who = mem ? mem.name : String(o.name || "");
  const note = String(o.note || "\u062F\u0641\u0639\u0629 " + who).slice(0, 120);
  const rawId = String(Date.now());
  const buildStmts = async () => {
   const stmts = [
    env.DB.prepare("INSERT INTO rel_payment(id, member_id, amount, kind, receipt, ts, voided, raw_key, actor, reflected, camp_id, year_id, extra, extra_reason) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM rel_payment),?,?,?,?,?,0,?,?,1, (SELECT CASE WHEN COUNT(*) = 1 THEN MIN(camp_id) END FROM rel_camp_reg WHERE member_id = ?), (SELECT c.year_id FROM rel_camp c WHERE c.id = (SELECT CASE WHEN COUNT(*) = 1 THEN MIN(camp_id) END FROM rel_camp_reg WHERE member_id = ?)), ?, ?)").bind(mem ? mem.id : null, amount, way, receipt, ts, String(o.key || "").slice(0, 120), actor, mem ? mem.id : -1, mem ? mem.id : -1, o.extra ? true : false, String(o.extra_reason || "").slice(0, 200)),
    env.DB.prepare("INSERT INTO rel_cash(id, book, entry_date, direction, amount, note, payment_id, raw_id, who) SELECT (SELECT COALESCE(MAX(id),0)+1 FROM rel_cash), ?,?,?,?,?, id, ?, ? FROM rel_payment WHERE receipt = ?").bind(o.book || "camp2027", ts, "in", amount, note, rawId, actor, receipt)
  ];
  let yearId = null;
  if (o.year) {
    const yl = String(o.year).slice(0, 20);
    try {
      const y0 = await env.DB.prepare("SELECT id FROM lk_year WHERE label = ?").bind(yl).first();
      if (y0) yearId = y0.id;
      else {
        await env.DB.prepare("INSERT INTO lk_year(id, label, price, closed_at, closed_by, people) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM lk_year),?,0,NULL,'',0)").bind(yl).run();
        const y1 = await env.DB.prepare("SELECT id FROM lk_year WHERE label = ?").bind(yl).first();
        yearId = y1 ? y1.id : null;
      }
    } catch (e) {
      yearId = null;
    }
  }
  if (yearId != null) stmts.push(env.DB.prepare("UPDATE rel_payment SET year_id = ? WHERE receipt = ?").bind(yearId, receipt));
  if (mem) stmts.push(env.DB.prepare("UPDATE members SET paid = paid + ?, left_amt = CASE WHEN req > 0 THEN MAX(req - (paid + ?), 0) ELSE 0 END, updated_at = ? WHERE id = ?").bind(amount, amount, ts, mem.id));
  (o.extra || []).forEach((x2) => stmts.push(x2));
   return stmts;
  };
  await batchRetry(env, buildStmts);
  const pay = { key: String(o.key || ""), amount, way, actor, name: who, ts, receipt };
  try {
    const ledger = await kvJson(env, "ledger", []);
    ledger.push(pay);
    await env.SCOUT_KV.put("ledger", JSON.stringify(ledger));
    const books = await kvJson(env, "cash", []);
    const bk = books.find((x2) => x2.id === (o.book || "camp2027"));
    if (bk) {
      bk.entries.push({ id: Number(rawId), dir: "in", amount, note, who: actor, ts, receipt });
      await kvRawPut(env, "cash", JSON.stringify(books));
    }
  } catch (e) {
  }
  await cardDrop(env, mem ? mem.id : null);
  return { ok: true, receipt, seq, memberId: mem ? mem.id : null, name: who, amount, way, actor, ts, pay };
}, "recordPayment");
var voidPayment = /* @__PURE__ */ __name(async (env, receipt, actor) => {
  const p0 = await env.DB.prepare("SELECT * FROM rel_payment WHERE receipt = ?").bind(String(receipt || "")).first();
  if (!p0) return { error: "\u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", code: 404 };
  const who = String(actor || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
  if (p0.voided) return { ok: true, already: true, receipt, id: p0.id };
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const buildStmts = async () => {
   const stmts = [
    env.DB.prepare("UPDATE rel_payment SET voided = 1, voided_by = ?, voided_ts = ? WHERE id = ? AND voided = 0").bind(who, ts, p0.id),
    env.DB.prepare("INSERT INTO rel_cash(id, book, entry_date, direction, amount, note, payment_id, raw_id, who) SELECT (SELECT COALESCE(MAX(id),0)+1 FROM rel_cash), ?,?,?,?,?, id, ?, ? FROM rel_payment WHERE id = ?").bind("camp2027", ts, "out", p0.amount, "\u0639\u0643\u0633 \u062F\u0641\u0639\u0629 " + receipt, String(Date.now()), who, p0.id)
  ];
  const reflected = !!(p0.member_id && p0.reflected);
   if (reflected) stmts.push(env.DB.prepare("UPDATE members SET paid = MAX(paid - ?, 0), left_amt = CASE WHEN req > 0 THEN MAX(req - MAX(paid - ?, 0), 0) ELSE 0 END, updated_at = ? WHERE id = ?").bind(p0.amount, p0.amount, ts, p0.member_id));
   return stmts;
  };
  await batchRetry(env, buildStmts);
  await cardDrop(env, p0.member_id);
  try {
    const led = await kvJson(env, "ledger", []);
    const pay = led.find((x2) => x2.receipt === receipt);
    if (pay) {
      pay.voided = true;
      pay.voidWho = who;
      pay.voidTs = ts;
      await env.SCOUT_KV.put("ledger", JSON.stringify(led));
    }
    const books = await kvJson(env, "cash", []);
    const bk = books.find((x2) => x2.id === "camp2027");
    if (bk) {
      bk.entries.push({ id: Date.now(), dir: "out", amount: p0.amount, note: "\u0639\u0643\u0633 \u062F\u0641\u0639\u0629 " + receipt, who, ts, receipt });
      await kvRawPut(env, "cash", JSON.stringify(books));
    }
  } catch (e) {
  }
  return { ok: true, receipt, id: p0.id, reversed: reflected };
}, "voidPayment");
var isAdminMoney = /* @__PURE__ */ __name((sess) => !!sess && (sess.kind === "master" || (sess.perms || {}).accounts === "edit" && (sess.perms || {}).money === "edit"), "isAdminMoney");
var purgeVoid = /* @__PURE__ */ __name(async (env, receipt0, actor) => {
  const receipt = String(receipt0 || "").slice(0, 40);
  const p0 = await env.DB.prepare("SELECT * FROM rel_payment WHERE receipt = ?").bind(receipt).first();
  if (!p0) return { error: "\u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", code: 404 };
  if (!p0.voided) return { error: "\u0627\u0644\u062F\u0641\u0639\u0629 \u062F\u064A \u0645\u0634 \u0645\u0644\u063A\u064A\u0629 \u2014 \u0645\u0634 \u0647\u062A\u0645\u0633\u062D. \u0627\u0644\u063A\u064A\u0647\u0627 \u0627\u0644\u0623\u0648\u0644.", code: 400 };
  const cn = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_cash WHERE payment_id = ?").bind(p0.id).first();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM rel_cash WHERE payment_id = ?").bind(p0.id),
    env.DB.prepare("DELETE FROM rel_payment WHERE id = ? AND voided = 1").bind(p0.id)
  ]);
  const gone = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_payment WHERE id = ?").bind(p0.id).first();
  if (gone && gone.n) return { error: "\u0627\u0644\u0645\u0633\u062D \u0645\u062A\u0645\u0651\u0634", code: 500 };
  try {
    const led = await kvJson(env, "ledger", []);
    await env.SCOUT_KV.put("ledger", JSON.stringify(led.filter((x2) => x2.receipt !== receipt)));
    const books = await kvJson(env, "cash", []);
    books.forEach((bk) => {
      bk.entries = (bk.entries || []).filter((e) => e.receipt !== receipt);
    });
    await kvRawPut(env, "cash", JSON.stringify(books));
  } catch (e) {
  }
  const who = String(actor || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
  const ts1 = (/* @__PURE__ */ new Date()).toISOString();
  await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(ts1, who, "\u0645\u0633\u062D \u062D\u0631\u0643\u0629 \u0645\u0644\u063A\u064A\u0629", p0.member_id || null, `\u0625\u064A\u0635\u0627\u0644 ${receipt} \xB7 ${p0.amount} \u062C.\u0645 \xB7 \u0627\u062A\u0634\u0627\u0644 ${cn ? cn.n : 0} \u0642\u064A\u062F \u062E\u0632\u0646\u0629`).run();
  await cardDrop(env, p0.member_id);
  await logEdit(env, { who, what: "\u0645\u0633\u062D \u062D\u0631\u0643\u0629 \u0645\u0644\u063A\u064A\u0629", target: receipt, field: "\u0627\u0644\u0645\u0628\u0644\u063A", before: String(p0.amount), after: "\u0627\u062A\u0645\u0633\u062D\u062A \u0646\u0647\u0627\u0626\u064A\u064B\u0627" });
  return { ok: true, receipt, id: p0.id, amount: p0.amount, cash_removed: cn ? cn.n : 0 };
}, "purgeVoid");
var kvJson = /* @__PURE__ */ __name(async (env, k, dflt2) => {
  if (tablesMode(env)) {
    if (k === "accounts") return await accLoadTbl(env);
    if (k === "sessions") return await sessLoadTbl(env);
    if (k === "settings") return await settingsLoadTbl(env);
    if (k === "store_items") return await storeItemsLoad(env);
    if (k === "store_moves") return await storeMovesLoad(env);
    if (k === "cash") return await cashLoad(env);
    if (k === "acts") return await actsLoad(env);
    if (k === "camp") { const c = await campLoad(env); return c == null ? dflt2 : c; }
    if (k === "years") return await yearsLoad(env);
    if (k === "structure") return await structLoad(env);
    if (k === "rules_v1") return await rulesBridgeLoad(env);
    if (k === "year_moves") return await metaGet(env, "year_moves", dflt2);
    if (k === "freezes") return await metaGet(env, "freezes", dflt2);
    if (k === "approvers") return await metaGet(env, "approvers", dflt2);
    if (k === "seq") return await metaGet(env, "seq", dflt2);
    if (k === "pass_requests") return await passLoadTbl(env);
    if (k === "fees_v1") return await feesLoadTbl(env);
  }
  try {
    const v = await env.SCOUT_KV.get(k);
    return v ? JSON.parse(v) : dflt2;
  } catch (e) {
    return dflt2;
  }
}, "kvJson");

/* ===== جسر الجداول: الحسابات والجلسات والإعدادات والأدوار =====
   في وضع DATA_MODE=tables المفاتيح دي بتتقرا وتتكتب في الجداول العلائقية
   (users / sessions / settings / lk_role) بدل مستندات kv.
   الشكل اللي بيرجع للكود هو نفسه شكل المستند بالظبط، فكل المسارات القديمة
   بتكمل زي ما هي من غير أي تغيير. */
function tablesMode(env) {
  return String((env && env.DATA_MODE) || "").toLowerCase() === "tables";
}
var ACC_SELECT = "id, username, name, role_id, perms, salt, hash, active, status, nid, phone, birth, sector, stage, note, member_key, phone_verified, verify_code, approver, approver_scope, source, pass_changed, pass_via, decided_by, decided_at, created";
function accFromRow(r) {
  return {
    id: String(r.id == null ? "" : r.id),
    user: String(r.username == null ? "" : r.username),
    name: String(r.name == null ? "" : r.name),
    roleId: r.role_id == null ? "" : String(r.role_id),
    perms: r.perms && typeof r.perms === "object" ? r.perms : {},
    salt: r.salt || "",
    hash: r.hash || "",
    active: r.active === false ? false : true,
    status: r.status || "active",
    nid: r.nid || "",
    phone: r.phone || "",
    birth: r.birth || "",
    sector: r.sector || "",
    stage: r.stage || "",
    note: r.note || "",
    memberKey: r.member_key || "",
    phone_verified: !!r.phone_verified,
    verify_code: r.verify_code || "",
    approver: r.approver || "",
    approver_scope: r.approver_scope || "",
    source: r.source || "",
    pass_changed: r.pass_changed ? new Date(r.pass_changed).toISOString() : "",
    pass_via: r.pass_via || "",
    decided_by: r.decided_by || "",
    decided_at: r.decided_at ? new Date(r.decided_at).toISOString() : "",
    created: r.created ? new Date(r.created).toISOString() : ""
  };
}
function accToRow(a) {
  return [
    String(a.id || ""), String(a.user || ""), String(a.name || ""),
    a.roleId ? String(a.roleId) : null,
    JSON.stringify(a.perms && typeof a.perms === "object" ? a.perms : {}),
    a.salt || "", a.hash || "",
    a.active === false ? false : true,
    String(a.status || "active"),
    a.nid || "", a.phone || "", a.birth || "", a.sector || "", a.stage || "", a.note || "",
    a.memberKey || "", !!a.phone_verified, a.verify_code || "", a.approver || "", a.approver_scope || "",
    a.source || "", a.pass_changed || null, a.pass_via || "", a.decided_by || "", a.decided_at || null, a.created || null
  ];
}
async function accLoadTbl(env) {
  const r = await env.DB.prepare("SELECT " + ACC_SELECT + " FROM users ORDER BY created NULLS LAST, id").all();
  return (r.results || []).map(accFromRow);
}
async function accSaveTbl(env, arr) {
  const list = (Array.isArray(arr) ? arr : []).filter((a) => a && a.id);
  const sqlIns = "INSERT INTO users (" + ACC_SELECT + ") VALUES (?,?,?,?,?::jsonb,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET " +
    ACC_SELECT.split(", ").filter((c) => c !== "id").map((c) => c + " = EXCLUDED." + c).join(", ");
  for (const a of list) {
    await env.DB.prepare(sqlIns).bind.apply(null, accToRow(a)).run();
  }
  const keep = list.map((a) => String(a.id));
  const cur = await env.DB.prepare("SELECT id FROM users").all();
  for (const row of (cur.results || [])) {
    const id = String(row.id);
    if (keep.indexOf(id) >= 0) continue;
    await env.DB.prepare("DELETE FROM sessions WHERE uid = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
  }
  return true;
}
async function sessLoadTbl(env) {
  const r = await env.DB.prepare("SELECT token, uid, ts, temp, code_key FROM sessions").all();
  const out = {};
  (r.results || []).forEach((x) => {
    out[String(x.token)] = {
      uid: x.uid == null ? "" : String(x.uid),
      ts: x.ts ? new Date(x.ts).toISOString() : "",
      temp: x.temp ? 1 : 0,
      codeKey: x.code_key || ""
    };
  });
  return out;
}
async function sessSaveTbl(env, obj) {
  const o = obj && typeof obj === "object" ? obj : {};
  const toks = Object.keys(o);
  for (const t of toks) {
    const s = o[t] || {};
    await env.DB.prepare("INSERT INTO sessions (token, uid, ts, temp, code_key) VALUES (?,?,?,?,?) ON CONFLICT (token) DO UPDATE SET uid = EXCLUDED.uid, ts = EXCLUDED.ts, temp = EXCLUDED.temp, code_key = EXCLUDED.code_key")
      .bind(String(t), s.uid ? String(s.uid) : null, s.ts || null, !!s.temp, s.codeKey || "").run();
  }
  const cur = await env.DB.prepare("SELECT token FROM sessions").all();
  for (const row of (cur.results || [])) {
    if (toks.indexOf(String(row.token)) < 0) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(String(row.token)).run();
  }
  return true;
}
async function settingsLoadTbl(env) {
  const r = await env.DB.prepare("SELECT data FROM settings WHERE id = 1").first();
  const st = r && r.data && typeof r.data === "object" ? r.data : {};
  const rl = await env.DB.prepare("SELECT id, name, perms, sort FROM lk_role ORDER BY sort NULLS LAST, id").all();
  const roles = (rl.results || []).map((x) => ({ id: String(x.id), name: String(x.name || x.id), perms: x.perms && typeof x.perms === "object" ? x.perms : {}, sort: x.sort == null ? 0 : Number(x.sort) }));
  if (roles.length) st.roles = roles;
  else if (!Array.isArray(st.roles)) st.roles = [];
  return st;
}
async function settingsSaveTbl(env, st) {
  const data = Object.assign({}, st && typeof st === "object" ? st : {});
  const roles = Array.isArray(data.roles) ? data.roles.filter((r) => r && r.id) : [];
  delete data.roles;
  await env.DB.prepare("INSERT INTO settings (id, data, updated_at) VALUES (1, ?::jsonb, now()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()")
    .bind(JSON.stringify(data)).run();
  for (let i = 0; i < roles.length; i++) {
    const r = roles[i];
    await env.DB.prepare("INSERT INTO lk_role (id, name, perms, sort) VALUES (?,?,?::jsonb,?) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, perms = EXCLUDED.perms, sort = EXCLUDED.sort")
      .bind(String(r.id), String(r.name || r.id), JSON.stringify(r.perms && typeof r.perms === "object" ? r.perms : {}), i).run();
  }
  const cur = await env.DB.prepare("SELECT id FROM lk_role").all();
  for (const row of (cur.results || [])) {
    if (roles.some((r) => String(r.id) === String(row.id))) continue;
    const used = await env.DB.prepare("SELECT count(*) AS n FROM users WHERE role_id = ?").bind(String(row.id)).first();
    if (used && Number(used.n) > 0) continue;
    await env.DB.prepare("DELETE FROM lk_role WHERE id = ?").bind(String(row.id)).run();
  }
  return true;
}

/* ===== item 2: الشارات / الفعاليات / الاشتراكات / الرسوم / طلبات الاسترجاع / قوالب الطباعة =====
   نفس فكرة جسر الجداول: القراءة والكتابة الاتنين من الجداول، والشكل اللي بيرجع للكود
   هو نفسه شكل المستند القديم بالظبط، فكل الشاشات بتكمل زي ما هي. */
async function tq(env, sql, binds) {
  const r = await env.DB.prepare(sql).bind(...(binds || [])).all();
  return r.results || [];
}
async function tqRun(env, stmts) {
  if (!stmts.length) return true;
  await env.DB.batch(stmts);
  return true;
}
var BIGINT_ARR = /* @__PURE__ */ __name((ids) => "{" + ids.map((n) => String(Number(n) || 0)).join(",") + "}", "BIGINT_ARR");
var TEXT_ARR = /* @__PURE__ */ __name((ids) => "{" + ids.map((x) => '"' + String(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"').join(",") + "}", "TEXT_ARR");

async function badgesLoadTbl(env) {
  return (await tq(env, "SELECT data FROM rel_badge ORDER BY id")).map((r) => r.data).filter(Boolean);
}
async function badgesSaveTbl(env, list) {
  const rows = (Array.isArray(list) ? list : []).filter((x) => x && x.id != null);
  const stmts = [env.DB.prepare("DELETE FROM rel_badge")];
  for (const r of rows) {
    stmts.push(env.DB.prepare("INSERT INTO rel_badge (id, member_key, member_name, sector, badge, cat_id, ts, data) VALUES (?,?,?,?,?,?,?,?::jsonb)")
      .bind(Number(r.id) || 0, String(r.key || ""), String(r.member || ""), String(r.sector || ""), String(r.name || ""), Number(r.cat || 0), r.date || r.ts || null, JSON.stringify(r)));
  }
  return tqRun(env, stmts);
}
async function badgeCatLoadTbl(env) {
  return (await tq(env, "SELECT data FROM lk_badge_cat ORDER BY id")).map((r) => r.data).filter(Boolean);
}
async function badgeCatSaveTbl(env, list) {
  const rows = (Array.isArray(list) ? list : []).filter((x) => x && x.id != null);
  const stmts = [env.DB.prepare("DELETE FROM lk_badge_cat")];
  for (const r of rows) {
    stmts.push(env.DB.prepare("INSERT INTO lk_badge_cat (id, name, stage, note, by_who, ts, data) VALUES (?,?,?,?,?,?,?::jsonb)")
      .bind(Number(r.id) || 0, String(r.name || ""), String(r.stage || ""), String(r.note || ""), String(r.by || ""), r.ts || null, JSON.stringify(r)));
  }
  return tqRun(env, stmts);
}
async function eventsLoadTbl(env) {
  return (await tq(env, "SELECT data FROM lk_event ORDER BY ord NULLS LAST, id")).map((r) => r.data).filter(Boolean);
}
async function eventsSaveTbl(env, list) {
  const rows = (Array.isArray(list) ? list : []).filter((x) => x && x.id != null);
  const stmts = [env.DB.prepare("DELETE FROM lk_event")];
  let i = 0;
  for (const r of rows) {
    stmts.push(env.DB.prepare("INSERT INTO lk_event (id, name, kind, closed, ord, data) VALUES (?,?,?,?,?,?::jsonb)")
      .bind(String(r.id), String(r.name || ""), String(r.kind || ""), !!r.closed, i++, JSON.stringify(r)));
  }
  return tqRun(env, stmts);
}
async function subsLoadTbl(env) {
  const out = {};
  for (const r of await tq(env, "SELECT key, on_, name, ts FROM rel_sub")) {
    if (!r.on_) continue;
    out[String(r.key)] = { on: true, ts: r.ts ? new Date(r.ts).toISOString() : "", name: String(r.name || "") };
  }
  return out;
}
async function subsSaveTbl(env, obj) {
  const stmts = [env.DB.prepare("DELETE FROM rel_sub")];
  for (const k of Object.keys(obj && typeof obj === "object" ? obj : {})) {
    const v = obj[k] || {};
    if (!v.on) continue;
    stmts.push(env.DB.prepare("INSERT INTO rel_sub (key, on_, name, ts) VALUES (?,?,?,?)")
      .bind(String(k).slice(0, 200), true, String(v.name || "").slice(0, 80), v.ts || null));
  }
  return tqRun(env, stmts);
}
async function feesLoadTbl(env) {
  const cats = (await tq(env, "SELECT id, name, active, sort, created_at FROM lk_fee_cat ORDER BY sort NULLS LAST, id"))
    .map((r) => ({ id: Number(r.id), name: String(r.name || ""), active: r.active !== false, sort: Number(r.sort || 0), created_at: r.created_at ? new Date(r.created_at).toISOString() : "" }));
  const prices = (await tq(env, "SELECT cat_id, year_label, price FROM lk_fee_price ORDER BY year_label, cat_id"))
    .map((r) => ({ cat_id: Number(r.cat_id || 0), year: String(r.year_label || ""), price: Number(r.price || 0) }));
  const pays = (await tq(env, "SELECT data FROM rel_fee_pay ORDER BY id")).map((r) => r.data).filter(Boolean);
  return { cats, prices, pays };
}
async function feesSaveTbl(env, f) {
  const cats = (Array.isArray(f && f.cats) ? f.cats : []).filter((c) => c && c.id != null);
  const prices = (Array.isArray(f && f.prices) ? f.prices : []).filter((x) => x && x.cat_id != null && x.year);
  const pays = (Array.isArray(f && f.pays) ? f.pays : []).filter((x) => x && x.id != null);
  // children first: the price row is tied to the category by a foreign key
  const stmts = [env.DB.prepare("DELETE FROM rel_fee_pay"), env.DB.prepare("DELETE FROM lk_fee_price"), env.DB.prepare("DELETE FROM lk_fee_cat")];
  for (const c of cats) {
    stmts.push(env.DB.prepare("INSERT INTO lk_fee_cat (id, name, sort, active, created_at) VALUES (?,?,?,?,?)")
      .bind(Number(c.id) || 0, String(c.name || ""), Number(c.sort || 0), c.active !== false, c.created_at || null));
  }
  for (const x of prices) {
    stmts.push(env.DB.prepare("INSERT INTO lk_fee_price (cat_id, year_label, price) VALUES (?,?,?)")
      .bind(Number(x.cat_id) || 0, String(x.year), Number(x.price || 0)));
  }
  for (const y of pays) {
    stmts.push(env.DB.prepare("INSERT INTO rel_fee_pay (id, member_key, member_id, cat_id, year_label, amount, ts, who, voided, note, data) VALUES (?,?,?,?,?,?,?,?,?,?,?::jsonb)")
      .bind(Number(y.id) || 0, String(y.key || ""), Number(y.member_id || 0), Number(y.cat_id || 0), String(y.year || ""), Number(y.amount || 0), y.ts || null, String(y.who || ""), !!y.voided, String(y.note || ""), JSON.stringify(y)));
  }
  for (const st of stmts) await st.run();
  return true;
}
async function passLoadTbl(env) {
  return (await tq(env, "SELECT id, username, name, sector, stage, ts, done, confirmed, matched, checked, by_nid, checked_at, decided_by, decided_at FROM pass_requests ORDER BY ts NULLS LAST, id"))
    .map((r) => ({
      id: String(r.id), user: String(r.username || ""), name: r.name || "", sector: r.sector || "", stage: r.stage || "",
      ts: r.ts ? new Date(r.ts).toISOString() : "", done: !!r.done,
      confirmed: r.confirmed == null ? null : !!r.confirmed, matched: r.matched == null ? 0 : Number(r.matched),
      checked: Array.isArray(r.checked) ? r.checked : [], by_nid: !!r.by_nid,
      checked_at: r.checked_at ? new Date(r.checked_at).toISOString() : "",
      decided_by: r.decided_by || "", decided_at: r.decided_at ? new Date(r.decided_at).toISOString() : ""
    }));
}
async function passSaveTbl(env, list) {
  const rows = (Array.isArray(list) ? list : []).filter((x) => x && x.id);
  const stmts = [env.DB.prepare("DELETE FROM pass_requests")];
  for (const r of rows) {
    stmts.push(env.DB.prepare("INSERT INTO pass_requests (id, username, name, sector, stage, ts, done, confirmed, matched, checked, by_nid, checked_at, decided_by, decided_at) VALUES (?,?,?,?,?,?,?,?,?,?::jsonb,?,?,?,?)")
      .bind(String(r.id), String(r.user || ""), String(r.name || ""), String(r.sector || ""), String(r.stage || ""), r.ts || null,
        !!r.done, r.confirmed == null ? null : !!r.confirmed, r.matched == null ? null : Number(r.matched),
        JSON.stringify(Array.isArray(r.checked) ? r.checked : []), !!r.by_nid, r.checked_at || null, String(r.decided_by || ""), r.decided_at || null));
  }
  return tqRun(env, stmts);
}
async function docTplGet(env, key) {
  const r = await env.DB.prepare("SELECT body FROM doc_tpl WHERE key = ?").bind(String(key)).first();
  return r && r.body != null ? String(r.body) : null;
}
async function docTplPut(env, key, body) {
  await env.DB.prepare("INSERT INTO doc_tpl (key, body, updated_at) VALUES (?,?,now()) ON CONFLICT (key) DO UPDATE SET body = EXCLUDED.body, updated_at = now()")
    .bind(String(key), body == null ? "" : String(body)).run();
  return true;
}
/* نفس واجهة kv القديمة (نص JSON أو null) بس على الجداول في وضع الجداول */
async function kvRawGet(env, k) {
  if (tablesMode(env)) {
    try {
      if (k === "badges") return JSON.stringify(await badgesLoadTbl(env));
      if (k === "badge_cat_v1") return JSON.stringify(await badgeCatLoadTbl(env));
      if (k === "events") return JSON.stringify(await eventsLoadTbl(env));
      if (k === "subs") return JSON.stringify(await subsLoadTbl(env));
      if (k === "pass_requests") return JSON.stringify(await passLoadTbl(env));
      if (k === "fees_v1") return JSON.stringify(await feesLoadTbl(env));
      if (k === "freezes") return JSON.stringify(await metaGet(env, "freezes", []));
      if (k === "tpl_meta" || k.indexOf("tpl:") === 0) return await docTplGet(env, k);
      if (k === "structure" || k === "acts" || k === "camp" || k === "years" || k === "cash" || k === "store_items" || k === "store_moves" || k === "accounts" || k === "approvers" || k === "seq" || k === "year_moves" || k === "rules_v1" || k === "settings" || k === "sessions") {
        const v0 = await kvJson(env, k, null);
        return v0 == null ? null : JSON.stringify(v0);
      }
    } catch (e) {
      return null;
    }
  }
  return env.SCOUT_KV.get(k);
}
async function kvRawPut(env, k, val, opts) {
  if (tablesMode(env)) {
    const j = (d) => {
      try { return JSON.parse(d); } catch (e) { return null; }
    };
    if (k === "badges") return badgesSaveTbl(env, j(val) || []);
    if (k === "badge_cat_v1") return badgeCatSaveTbl(env, j(val) || []);
    if (k === "events") return eventsSaveTbl(env, j(val) || []);
    if (k === "subs") return subsSaveTbl(env, j(val) || {});
    if (k === "pass_requests") return passSaveTbl(env, j(val) || []);
    if (k === "fees_v1") return feesSaveTbl(env, j(val) || {});
    if (k === "freezes") return metaSet(env, "freezes", j(val) || []);
    if (k === "tpl_meta" || k.indexOf("tpl:") === 0) return docTplPut(env, k, val);
    if (k === "structure" || k === "acts" || k === "camp" || k === "years" || k === "cash" || k === "store_items" || k === "store_moves" || k === "accounts" || k === "approvers" || k === "seq" || k === "year_moves" || k === "rules_v1" || k === "settings" || k === "sessions") {
      return kvPut(env, k, j(val));
    }
  }
  return env.SCOUT_KV.put(k, val, opts);
}

async function kvPut(env, k, obj) {
  if (tablesMode(env)) {
    if (k === "accounts") return accSaveTbl(env, obj);
    if (k === "sessions") return sessSaveTbl(env, obj);
    if (k === "settings") return settingsSaveTbl(env, obj);
    if (k === "store_items") return storeItemsSave(env, obj);
    if (k === "store_moves") return storeMovesSave(env, obj);
    if (k === "cash") return cashSave(env, obj);
    if (k === "acts") return actsSave(env, obj);
    if (k === "camp") return campSave(env, obj);
    if (k === "years") return yearsSave(env, obj);
    if (k === "structure") return structSave(env, obj);
    if (k === "rules_v1") return rulesBridgeSave(env, obj);
    if (k === "year_moves" || k === "freezes" || k === "approvers" || k === "seq" || k === "edit_requests") return metaSet(env, k, obj);
    if (k === "pass_requests") return passSaveTbl(env, obj);
    if (k === "fees_v1") return feesSaveTbl(env, obj);
  }
  await env.SCOUT_KV.put(k, JSON.stringify(obj));
  return true;
}

var cardDrop = /* @__PURE__ */ __name(async (env, id) => {
  const k = Number(id || 0);
  if (!k) return;
  try {
    await env.SCOUT_KV.delete("card:v1:" + k);
  } catch (e) {
  }
}, "cardDrop");
/* جلسة قراءة عامة: أي GET من غير تسجيل دخول بياخدها، وكل الكتابة محتاجة جلسة حقيقية */
var PUBLIC_SESSION = {
  kind: "public", uid: "guest", user: "guest", name: "\u0632\u0627\u0626\u0631", role: "\u0642\u0631\u0627\u0621\u0629 \u0641\u0642\u0637", roleId: "", sector: "",
  // nid = التليفونات والرقم القومي، health = الأمراض: الاتنين مش قراءة عامة. الباقي زي ما هو.
  perms: { view: "view", edit: "view", add: "view", del: "view", money: "view", paid: "view", export: "none", nid: "none", health: "none", accounts: "none", resets: "none", struct: "view", settings: "view" }
};
function publicSessionFor(req) {
  return req && req.method === "GET" ? PUBLIC_SESSION : null;
}
var getSession = /* @__PURE__ */ __name(async (req, env) => {
  const want = await authCookie(env);
  const got = readCookie(req, "scout_auth");
  if (got && await masterCookieOk(env, got)) return { kind: "master", uid: "master", name: "\u0623\u062F\u0645\u0646", user: "admin", role: "\u0623\u062F\u0645\u0646", perms: FULL_PERMS };
  const tok = req.headers.get("x-scout-session") || readCookie(req, "scout_sid");
  if (!tok) return publicSessionFor(req);
  const sessions = await kvJson(env, "sessions", {});
  const rec = sessions[tok];
  if (!rec) return null;
  if (rec.ts && Date.now() - new Date(rec.ts).getTime() > 30 * 864e5) return null;
  const accounts = await kvJson(env, "accounts", []);
  const cand = accounts.find((a) => a.id === rec.uid);
  if (!cand) return null;
  if (await accEffective(env, cand) !== "active") return null;
  const acc = cand;
  const st = await kvJson(env, "settings", {});
  const role = (st.roles || []).find((r) => r.id === acc.roleId) || { name: "\u0628\u062F\u0648\u0646 \u062F\u0648\u0631", perms: {} };
  const byName = (st.perms || {})[role.name] || {};
  let eff = Object.assign({}, byName, role.perms || {}, acc.perms || {});
  const exs = Array.isArray(st.exceptions) ? st.exceptions : [];
  const ex = exs.find((x) => !!x && (x.key === "account:" + acc.id || (acc.memberKey && x.key === "person:" + acc.memberKey) || (x.user && x.user === acc.user) || (x.name && (x.name === acc.name || x.name === acc.user))));
  if (ex && ex.perms) eff = Object.assign(eff, ex.perms);
  if (!eff.notes) eff.notes = eff.edit || "none";
  // audit is admin-only (accounts) or granted explicitly from the matrix; no implicit view level
  return { kind: "account", uid: acc.id, name: acc.name, user: acc.user, role: role.name, roleId: acc.roleId || "", sector: acc.sector || "", memberKey: acc.memberKey || "", perms: eff, temp: !!rec.temp, codeKey: rec.codeKey || "" };
}, "getSession");
// ===== Layer 10: نطاق قائد القطاع — السياق بيتقفل على قطاعه على السيرفر =====
var NO_SCOPE_SECTOR = "__no_sector__";
var scopeSectorOf = /* @__PURE__ */ __name((sess) => {
  if (!sess || sess.kind !== "account") return "";
  const sec = String(sess.sector || "").trim();
  if (sec) return sec;
  // حساب من غير قطاع: يفضل مفتوح بس لو دوره مش دور قيادة (قائد قطاع/مجموعة/مرحلة).
  // دور قيادة من غير قطاع بيتقفل على صفر صفوف، عشان مايشوفش كل القطاعات بالغلط.
  const r = String(sess.role || "");
  if (r.indexOf("قائد") >= 0) return NO_SCOPE_SECTOR;
  return "";
}, "scopeSectorOf");
var lv = /* @__PURE__ */ __name((sess, act) => {
  if (!sess) return "none";
  if (sess.kind === "master") return "edit";
  const pv = (sess.perms || {})[act];
  if (pv) return pv;
  // الملاحظات: لو الدور مش محدد لها صلاحية صريحة، تاخد نفس مستوى «edit» بتاعه — يعني
  // مفيش تغيير في السلوك لحد ما حد يظبطها بنفسه من المصفوفة.
  if (act === "notes") return (sess.perms || {}).edit || "none";
  // السجل: لو الدور مش محدد له صلاحية صريحة، ياخد مستوى «view» بتاعه — مفيش حد بيفقد وصوله.
  // audit is granted explicitly from the matrix, or through the accounts permission
  return "none";
}, "lv");
// وضع المستخدم الواحد: التطبيق لكرو لوحده، فكل حساب داخل بيشوف ويعمل كل حاجة.
// ده مقصود ومش بيحذف شاشات؛ لو رجع متعدد المستخدمين يرجع السطر القديم:
// lv(sess, act) === "view" || lv(sess, act) === "edit"
// الصلاحيات بتتفرض على السيرفر: none ممنوع، view قراءة، edit تعديل كامل.
// جلسة الزائر (قراءة عامة) بتفضل بتقرا زي ما هي بالظبط، ومبتكتبش.
var KNOWN_ACTS = ["view", "edit", "add", "del", "money", "paid", "export", "nid", "health", "accounts", "notes", "audit", "ownerpass", "resets", "store_approve", "req_approve", "req_make"];
var canSee = /* @__PURE__ */ __name((sess, act) => {
  if (!sess) return false;
  // الزائر بياخد صلاحياته من perms بتاعته بالظبط، مش "أي حاجة": التليفونات والرقم القومي
  // والأمراض والتصدير مش قراءة عامة. (قبل كده كان أي حد من غير تسجيل دخول بيشوف كل حاجة.)
  if (sess.kind === "public") {
    const p0 = (sess.perms || {})[KNOWN_ACTS.indexOf(act) >= 0 ? act : "view"] || "none";
    return p0 === "view" || p0 === "edit";
  }
  const a0 = KNOWN_ACTS.indexOf(act) >= 0 ? act : "view";
  const l0 = lv(sess, a0);
  return l0 === "view" || l0 === "edit";
}, "canSee");
var canWrite = /* @__PURE__ */ __name((sess, act) => {
  if (!sess) return false;
  if (sess.kind === "public") return false;
  const a0 = KNOWN_ACTS.indexOf(act) >= 0 ? act : "view";
  return lv(sess, a0) === "edit";
}, "canWrite");

/* الاعتماد على طلبات التعديل: صلاحية «req_approve» للناس اللي الأدمن يديهالهم، والأدمن نفسه داخل بالحكم */
var canApproveReqs = /* @__PURE__ */ __name((sess) => !!(canWrite(sess, "req_approve") || canWrite(sess, "accounts")), "canApproveReqs");// فحص على مستوى الحقل: التليفونات والرقم القومي محتاجين nid، الصحة محتاجة health، والفلوس محتاجة paid.
var maskMember = /* @__PURE__ */ __name((sess, o) => {
  if (!o) return o;
  const c = Object.assign({}, o);
  if (c.ph == null && c.phone1 != null) c.ph = c.phone1;
  if (!canSee(sess, "nid")) { delete c.phone1; delete c.phone2; delete c.phone3; delete c.nid; delete c.ph; delete c.birth; }
  if (!canSee(sess, "notes")) { delete c.notes; delete c.nt; }
  if (!canSee(sess, "health")) { delete c.health; delete c.h; }
  if (!canSee(sess, "paid")) {
    delete c.paid;
    delete c.req;
    delete c.left_amt;
    delete c.sheet_paid;
    delete c.pd;
    delete c.lf;
    delete c.rq;
    /* ٩.٢.١: الأسماء الطويلة (مبالغ كل فرد وأقساطه) كانت بتوصل لدور العرض */
    ["amount", "req_rows", "req_total", "req_left", "req_sub_left", "req_act_left", "req_year", "req_has_act", "camp_req", "overpaid", "extra", "extra_reason", "total_paid", "paid_n"].forEach((k) => {
      delete c[k];
    });
  }
  // أقساط الفرد (p1/p2/p3) أرقام فلوس: بتتشال من أي دور من غير صلاحية فلوس، من السيرفر مش من الواجهة بس.
  if (!canSee(sess, "money") && !canSee(sess, "paid")) { delete c.p1; delete c.p2; delete c.p3; }
  return c;
}, "maskMember");
var actFor = /* @__PURE__ */ __name((p, method, sess) => {
  const isW = method !== "GET";
  let act = "view", writeNeedsEdit = isW;
  if (p === "/api/pays" && method === "GET") {
    act = "paid";
    if (!canSee(sess, "paid") && canSee(sess, "money")) act = "money";
  } else if (p === "/api/pays" || p === "/api/cash" || p === "/api/pay" || p === "/api/pay2") act = "money";
  else if (p === "/api/visit") {
    act = "view";
    writeNeedsEdit = false;
  } else if (p === "/api/store") {
    act = "view";
    writeNeedsEdit = isW;
  } else if (p === "/api/import") {
    act = "edit";
    writeNeedsEdit = true;
  } else if (p === "/api/settings" || p === "/api/tpl" || p === "/api/backup" || p === "/api/freeze" || p === "/api/year" || p === "/api/years") {
    act = "view";
    writeNeedsEdit = isW;
  } else if (p === "/api/audit") {
    act = "view";
    writeNeedsEdit = isW;
  } else if (p === "/api/structure") {
    act = "view";
    writeNeedsEdit = isW;
  } else if (p === "/api/rules") {
    act = "view";
    writeNeedsEdit = isW;
  } else if (p === "/api/member" || p === "/api/member/edit" || p === "/api/member/move" || p === "/api/card") {
    act = "edit";
    writeNeedsEdit = method !== "GET";
  } else if (p === "/api/fees") {
    act = "money";
    writeNeedsEdit = method !== "GET";
  } else if (p === "/api/graph") {
    act = "struct";
    writeNeedsEdit = false;
  } else if (p === "/api/export/members") {
    act = "export";
    writeNeedsEdit = false;
  } else if (p === "/api/struct/parse") {
    act = "edit";
    writeNeedsEdit = true;
  } else if (p === "/api/data") {
    act = "view";
    writeNeedsEdit = false;
  } else if (p === "/api/export") {
    act = "export";
    writeNeedsEdit = false;
  }
  return { act, writeNeedsEdit };
}, "actFor");
// ===== بوابة صلاحيات واحدة لكل مسار: القراءة والكتابة بتتحدد قبل تنفيذ أي مسار =====
// قبل كده كان فيه مسارات كتابة بتتنفذ قبل بوابة الصلاحيات القديمة (فلوس الخزنة، الاشتراك السنوي، النسخة الاحتياطية، seed المستند)،
// فأي حساب داخل — حتى حساب قراءة فقط — كان يقدر يكتب فيها. الخريطة دي بتغطي كل مسار،
// واللي مش مذكور فيها بياخد الافتراضي: قراءة view، وكتابة edit (يعني مفيش مسار كتابة من غير صلاحية).
var ROUTE_ACT = {
  "/api/members": "view", "/api/family": "view", "/api/search": "view", "/api/positions": "view", "/api/summary": "view",
  "/api/counts": "view", "/api/alarms": "view", "/api/report": "view", "/api/badges": "view", "/api/act": "view", "/api/data": "view",
  "/api/card": "view", "/api/member": "view", "/api/member/edit": "edit", "/api/member/move": "edit", "/api/member/add": "edit", "/api/member/del": "edit",
  "/api/pays": "money", "/api/pay": "money", "/api/pay2": "money", "/api/cash": "money", "/api/money": "money",
  "/api/fees": "money", "/api/subs": "money", "/api/sub": "money", "/api/campfin": "money", "/api/camp": "money", "/api/events": "money",
  "/api/export": "export", "/api/export/full": "export", "/api/export/csv": "export", "/api/export/doc": "export",
  "/api/export/members": "export", "/api/export/reference": "export", "/api/import": "accounts",
  "/api/pass": "view",
  "/api/accounts": "accounts", "/api/master-pass": "accounts", "/api/reset/code": "resets", "/api/reset/cancel": "resets", "/api/approvals": "accounts", "/api/approvers": "accounts", "/api/audit": "view", "/api/logins": "accounts",
  "/api/backup": "accounts", "/api/backup/restore": "accounts", "/api/doc/seed": "accounts", "/api/migrate21": "accounts",
  "/api/settings": "view", "/api/tpl": "view", "/api/rules": "view",
  "/api/structure": "view", "/api/graph": "struct", "/api/struct/parse": "edit",
  "/api/year": "view", "/api/years": "view", "/api/years/plan": "edit", "/api/freeze": "view",
  "/api/myprofile": "view", "/api/editreq": "view", "/api/editreqs": "req_approve", "/api/editreq/mine": "view", "/api/editreq/decide": "req_approve",
  "/api/store": "view", "/api/att": "view", "/api/att/report": "view", "/api/act/dashboard": "view",
  "/api/att/chain": "view", "/api/camptiers": "view", "/api/export/monthly": "export", "/api/books/recon": "money", "/api/account/pass": "accounts",
  "/api/export/word": "export", "/api/fees2": "money", "/api/selftest": "view"
};
// مسارات الدخول نفسها: مبتتحسبش على البوابة (مفيش جلسة قبلها)
/* ===== أول مرة: كارت إنشاء أول حساب أدمن =====
   بيظهر في شاشة الدخول بس لما مفيش أي حساب في القاعدة. المسار نفسه بيقفل
   بمجرد ما يبقى فيه حساب واحد، فمش باب خلفي دائم. */
var FIRST_RUN_CARD = '<div id="firstRun" style="background:#f6f8fb;border:1px solid #d5dae6;border-radius:12px;padding:12px;margin-bottom:14px;text-align:start">'
  + '<div style="font-weight:700;margin-bottom:6px;font-size:16px">أول مرة: إنشاء حساب الأدمن</div>'
  + '<div style="color:#5b6673;font-size:13px;line-height:1.7;margin-bottom:12px">مفيش أي حساب على البرنامج لسه. اكتب اسم مستخدم واسم وكلمة سر، وده يبقى أول حساب وأدمن كامل.</div>'
  + '<input id="frUser" placeholder="اسم المستخدم (حروف إنجليزي)" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;border:1px solid #cfd8e3;border-radius:10px;font:inherit">'
  + '<input id="frName" placeholder="الاسم" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;border:1px solid #cfd8e3;border-radius:10px;font:inherit">'
  + '<input id="frPass" type="password" placeholder="كلمة السر (٨ حروف على الأقل)" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:10px;border:1px solid #cfd8e3;border-radius:10px;font:inherit">'
  + '<button id="frGo" style="width:100%;padding:11px;border:0;border-radius:10px;background:#0f6b4f;color:#fff;font-weight:700;font:inherit">إنشاء الحساب</button>'
  + '<div id="frMsg" style="margin-top:10px;font-size:13px;color:#b3261e"></div>'
  + '<scr' + 'ipt>(function(){var g=document.getElementById("frGo");if(!g)return;g.onclick=async function(){var u=document.getElementById("frUser").value.trim(),n=document.getElementById("frName").value.trim(),p=document.getElementById("frPass").value,m=document.getElementById("frMsg");m.style.color="#b3261e";try{var r=await fetch("/api/first-run",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({user:u,name:n,pass:p})});var j=await r.json();if(!r.ok){m.textContent=j.error||"مش عارف أعمل الحساب";return}var l=await fetch("/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({user:u,pass:p})});if(l.ok){location.href="/"}else{m.style.color="#0f6b4f";m.textContent="اتعمل الحساب — سجّل دخول بيه دلوقتي"}}catch(e){m.textContent="حصلت مشكلة في الاتصال"}}})();</scr' + 'ipt>'
  + '</div>';
async function loginHtmlFor(env) {
  var html = LOGIN_HTML;
  try {
    if ((await kvJson(env, "accounts", [])).length === 0) html = html.replace('<body><div class="box">', '<body><div class="box">' + FIRST_RUN_CARD);
  } catch (e) {}
  return html;
}

var PUBLIC_API = ["/api/first-run", "/api/login", "/api/forgot", "/api/setup", "/api/signup", "/api/verify/status", "/api/logout", "/api/me", "/api/health", "/api/sectors-public", "/api/visit", "/api/wa/inbound", "/api/reset/use"];
// ===== كلمة السر المؤقتة: صلاحية لوحدها (resets) + بتشتغل مرة واحدة بالعد مش بالوقت =====
var RESET_ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
var resetCanEdit = /* @__PURE__ */ __name((sess) => lv(sess, "resets") === "edit", "resetCanEdit");
var resetCodeNew = /* @__PURE__ */ __name(() => {
  const b = crypto.getRandomValues(new Uint8Array(8));
  let t = "";
  for (let i = 0; i < 8; i++) t += RESET_ALPHA[b[i] % RESET_ALPHA.length];
  return t.slice(0, 4) + "-" + t.slice(4);
}, "resetCodeNew");
var resetCodeKey = /* @__PURE__ */ __name(async (code) => {
  const c = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return "auth:reset:code:" + await sha256hex("resetch|" + c);
}, "resetCodeKey");
var resetFind = /* @__PURE__ */ __name(async (env, user, code) => {
  const u0 = String(user || "").trim();
  const c0 = String(code || "").trim();
  if (!u0 || !c0) return null;
  const key = await resetCodeKey(c0);
  const raw = await env.SCOUT_KV.get(key);
  if (!raw) return null;
  let rec = null;
  try { rec = JSON.parse(raw); } catch (e) { return null; }
  if (!rec || !rec.acc) return null;
  const accs = await kvJson(env, "accounts", []);
  const acc = accs.find((a) => a.id === rec.acc);
  if (!acc) return null;
  if (String(acc.user) !== u0 && userNorm(acc.user) !== userNorm(u0)) return null;
  return { key, rec, acc, accs };
}, "resetFind");
/* ===== تأكيد بيانات طلب الاستعادة: تليفون الفرد + تاريخ الميلاد + الرقم القومي =====
   المقارنة على صيغة موحّدة، ومفيش أي قيمة من اللي بيكتبها الشخص بتتخزن — بس عدد المطابقات وأسماء الحقول. */
var resetPhoneKey = /* @__PURE__ */ __name((v) => String(v || "").replace(/\D/g, "").replace(/^0+/, "").slice(-9), "resetPhoneKey");
/* تاريخ الميلاد بيتخزن ويتعرض يوم/شهر/سنة. المقارنة بتتحول لصيغة واحدة في الآخر. */
var birthParts = /* @__PURE__ */ __name((v) => {
  const x = String(v || "").trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(x);
  if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(x);
  if (m) return { y: Number(m[3]), m: Number(m[2]), d: Number(m[1]) };
  return null;
}, "birthParts");
var birthNorm = /* @__PURE__ */ __name((v) => {
  const p = birthParts(v);
  if (!p) return String(v || "").trim();
  return ("0" + p.d).slice(-2) + "/" + ("0" + p.m).slice(-2) + "/" + p.y;
}, "birthNorm");
var birthOk = /* @__PURE__ */ __name((v) => {
  if (!String(v || "").trim()) return true;
  const p = birthParts(v);
  if (!p) return false;
  if (p.y < 1900 || p.y > 2100) return false;
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
  return dt.getUTCFullYear() === p.y && dt.getUTCMonth() === p.m - 1 && dt.getUTCDate() === p.d;
}, "birthOk");
var resetBirthKey = /* @__PURE__ */ __name((v) => {
  const p = birthParts(v);
  return p ? p.y + "-" + ("0" + p.m).slice(-2) + "-" + ("0" + p.d).slice(-2) : "";
}, "resetBirthKey");
var resetNidKey = /* @__PURE__ */ __name((v) => String(v || "").replace(/\D/g, "").slice(0, 14), "resetNidKey");
var resetCheckMember = /* @__PURE__ */ __name((doc, acc, b) => {
  const want = { phone: resetPhoneKey(b && b.phone), birth: resetBirthKey(b && b.birth), nid: resetNidKey(b && b.nid) };
  if (!want.phone && !want.birth && !want.nid) return { matched: 0, fields: [] };
  const nm = String((acc && acc.name) || "").replace(/\s+/g, " ").trim();
  const cands = (doc && Array.isArray(doc.members) ? doc.members : []).filter((m) => String(m.name || "").replace(/\s+/g, " ").trim() === nm);
  let best = 0, bestF = [];
  for (const m of cands) {
    let n = 0;
    const f = [];
    const ph = resetPhoneKey(m.phone1 || m.phone2 || m.phone3 || "");
    if (want.phone && ph && ph === want.phone) { n++; f.push("phone"); }
    const bd = resetBirthKey(m.birth || "");
    if (want.birth && bd && bd === want.birth) { n++; f.push("birth"); }
    const nd = resetNidKey(m.nid || "");
    if (want.nid && nd && nd === want.nid) { n++; f.push("nid"); }
    if (n > best) { best = n; bestF = f; }
  }
  return { matched: best, fields: bestF };
}, "resetCheckMember");

var ACT_AR = { resets: "كلمة سر مؤقتة" };
/* مسارات بيكتب فيها أي حد شايف بس: طلب تعديل مش كتابة بيانات، هو طلب مستني اعتماد */
var WRITE_AT_VIEW = ["/api/editreq"];
var SESSION_ONLY = ["/api/myprofile"];
var permGate = /* @__PURE__ */ __name((sess, p, method) => {
  if (String(p).indexOf("/api/") !== 0) return null;
  if (PUBLIC_API.indexOf(p) >= 0) return null;
  const isW = method !== "GET" && method !== "HEAD";
  /* حساب الفرد: طلب التعديل على سجله هو بصلاحية «req_make» — مش محتاج «view» على كل البرنامج */
  if (p === "/api/editreq" || p === "/api/editreq/mine") {
    if (canSee(sess, "req_make") || canSee(sess, "view")) return null;
    return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0637\u0644\u0628 \u062a\u0639\u062f\u064a\u0644 \u0645\u062d\u062a\u0627\u062c \u0635\u0644\u0627\u062d\u064a\u0629 \u00ab\u064a\u0637\u0644\u0628 \u062a\u0639\u062f\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a\u00bb", need: "req_make", code: 403 }, 403);
  }
  const act = ROUTE_ACT[p] || (isW ? "edit" : "view");
  /* «req_approve» صلاحية يديهالها الأدمن لأي حساب، والأدمن نفسه بيملكها بحكم إنه بيدير الحسابات */
  if (SESSION_ONLY.indexOf(p) >= 0) return null;
  const seeOk = (a) => (a === "req_approve" ? (canSee(sess, "req_approve") || canWrite(sess, "accounts")) : canSee(sess, a));
  const writeOk = (a) => (a === "req_approve" ? (canWrite(sess, "req_approve") || canWrite(sess, "accounts")) : canWrite(sess, a));
  if (!isW) {
    if (act === "money" && (canSee(sess, "money") || canSee(sess, "paid"))) return null;
    if (seeOk(act)) return null;
    return json({ error: "ممنوع — مالكش صلاحية «" + (ACT_AR[act] || act) + "»", need: act, code: 403 }, 403);
  }
  if (WRITE_AT_VIEW.indexOf(p) >= 0) {
    if (seeOk(act)) return null;
    return json({ error: "ممنوع — مالكش صلاحية «" + (ACT_AR[act] || act) + "»", need: act, code: 403 }, 403);
  }
  if (writeOk(act)) return null;
  return json({ error: "ممنوع — التعديل محتاج صلاحية تعديل على «" + (ACT_AR[act] || act) + "»", need: act, code: 403 }, 403);
}, "permGate");

// ===== فئات الأسعار والاشتراك السنوي: كيان لوحده، بيتخزن في مفتاح جديد، ومابيكتبش فوق أي قيمة موجودة =====
// الفئة: اسمها وسعرها في كل سنة. الفرد مربوط بفئة بحقل fee_cat_id (بيتضاف على سجله وقت الربط).
// دفعات الاشتراك بتتخزن لوحدها تماماً عن دفعات المعسكر: مفيش كتابة في rel_payment ولا في الخزنة.
var FEES_KEY = "fees_v1";
var feesLoad = /* @__PURE__ */ __name(async (env) => {
  let f = null;
  try {
    const raw = tablesMode(env) ? JSON.stringify(await feesLoadTbl(env)) : await env.SCOUT_KV.get(FEES_KEY);
    f = raw ? JSON.parse(raw) : null;
  } catch (e) {
    f = null;
  }
  if (!f || typeof f !== "object") f = {};
  if (!Array.isArray(f.cats)) f.cats = [];
  if (!Array.isArray(f.prices)) f.prices = [];
  if (!Array.isArray(f.pays)) f.pays = [];
  return f;
}, "feesLoad");
var feesSave = /* @__PURE__ */ __name(async (env, f) => {
  if (tablesMode(env)) return feesSaveTbl(env, f);
  await env.SCOUT_KV.put(FEES_KEY, JSON.stringify(f));
}, "feesSave");
// ===== الشارات والاجتياز: التعريف والأوزان ودرجة الاجتياز كلها بيانات في القاعدة =====
var badgeRoute = /* @__PURE__ */ __name(async (p, req, env, sess, u) => {
  if (p !== "/api/badges2") return null;
  if (!sess || sess.kind === "public") return json({ error: "محتاج تسجيل دخول", code: 401 }, 401);
  const nextId = async (tbl) => Number((await env.DB.prepare("SELECT COALESCE(MAX(id),0) AS m FROM " + tbl).first() || {}).m || 0) + 1;
  const loadWeights = async (badgeId) => (await tq(env, "SELECT component, label, weight, max_raw, active FROM badge_weight WHERE badge_id = ? ORDER BY id", [Number(badgeId)]));
  const loadDef = async (badgeId) => env.DB.prepare("SELECT id, name, sector, pass_mark, days, active, note FROM badge_def WHERE id = ?").bind(Number(badgeId)).first();
  const attTotal = async (badgeId, memberId) => Number((await env.DB.prepare("SELECT COALESCE(SUM(COALESCE(present,0)+COALESCE(interact,0)),0) AS t FROM badge_att WHERE badge_id = ? AND member_id = ?").bind(Number(badgeId), Number(memberId)).first() || {}).t || 0);
  const rawRow = async (badgeId, memberId) => (await env.DB.prepare("SELECT submission, discussion, memorisation, practical, exam FROM badge_raw WHERE badge_id = ? AND member_id = ?").bind(Number(badgeId), Number(memberId)).first()) || {};
  // كل الحساب من الأوزان اللي في القاعدة: مفيش أي رقم ثابت في الكود
  const evaluate = async (badgeId, memberId, preDef, preWs) => {
    const def = preDef || await loadDef(badgeId);
    if (!def) return null;
    const allWs = preWs || await loadWeights(badgeId);
    const ws = allWs.filter((w) => w.active !== false && String(w.active) !== "f");
    const daysN = Number(def.days || 0);
    const att = await attTotal(badgeId, memberId);
    const rr = await rawRow(badgeId, memberId);
    const raws = { attendance: att, submission: Number(rr.submission || 0), discussion: Number(rr.discussion || 0),
      memorisation: Number(rr.memorisation || 0), practical: Number(rr.practical || 0), exam: Number(rr.exam || 0) };
    const parts = ws.map((w) => {
      const raw = Number(raws[w.component] || 0);
      // أقصى درجات الحضور بتتحسب من عدد مرات الحضور اللي في القاعدة (١٠ لكل مرة)
      const maxRaw = w.component === "attendance" ? daysN * 10 : Number(w.max_raw || 0);
      const got = maxRaw > 0 ? raw * Number(w.weight || 0) / maxRaw : 0;
      return { component: w.component, label: w.label, raw: raw, max_raw: maxRaw, weight: Number(w.weight || 0), got: Math.round(got * 100) / 100 };
    });
    const total = Math.round(parts.reduce((a, x) => a + x.got, 0) * 100) / 100;
    const passMark = Number(def.pass_mark || 0);
    return { badge: { id: Number(def.id), name: def.name, sector: def.sector, pass_mark: passMark, days: daysN },
      active_total_weight: Math.round(ws.reduce((a, x) => a + Number(x.weight || 0), 0) * 100) / 100,
      member_id: Number(memberId), parts: parts, total: total, pass_mark: passMark, passed: total >= passMark, verdict: total >= passMark ? "إجتاز" : "لم يجتز" };
  };
  const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const op = String(b.op || (req.method === "GET" ? "list" : ""));
  if (op === "list") {
    const defs = await tq(env, "SELECT id, name, sector, pass_mark, days, active, note FROM badge_def ORDER BY sector, name");
    const ws = await tq(env, "SELECT badge_id, component, label, weight, max_raw, active FROM badge_weight ORDER BY badge_id, id");
    const byId = {};
    ws.forEach((w) => { (byId[w.badge_id] = byId[w.badge_id] || []).push({ component: w.component, label: w.label, weight: Number(w.weight), max_raw: Number(w.max_raw) }); });
    return json({ ok: true, badges: defs.map((d) => ({ id: Number(d.id), name: d.name, sector: d.sector, pass_mark: Number(d.pass_mark), days: Number(d.days), active: d.active !== false, weights: byId[d.id] || [] })) });
  }
  if (op === "save_badge") {
    const nm = String(b.name || "").trim().slice(0, 60);
    const sec = String(b.sector || "").trim().slice(0, 40);
    if (!nm || !sec) return bad("محتاج اسم الشارة والقطاع", 400);
    const pm = b.pass_mark == null ? 60 : Number(b.pass_mark);
    if (!(pm >= 0)) return bad("درجة الاجتياز غير صحيحة", 400);
    const found = await env.DB.prepare("SELECT id FROM badge_def WHERE name = ? AND sector = ?").bind(nm, sec).first();
    if (found) {
      await env.DB.prepare("UPDATE badge_def SET pass_mark = ? WHERE id = ?").bind(pm, Number(found.id)).run();
      return json({ ok: true, id: Number(found.id), updated: true });
    }
    const idB = await nextId("badge_def");
    await env.DB.prepare("INSERT INTO badge_def (id, name, sector, pass_mark, days, created_by) VALUES (?,?,?,?,?,?)").bind(idB, nm, sec, pm, 4, String(sess.name || "app").slice(0, 40)).run();
    let wid = await nextId("badge_weight");
    const defaults = [["attendance", "درجات الحضور", 15, 40], ["submission", "درجات التسليم", 10, 40], ["discussion", "درجات المناقشة", 10, 40],
      ["memorisation", "درجات الحفظ", 10, 40], ["practical", "درجات العملي", 35, 50], ["exam", "درجات الامتحان", 20, 100]];
    for (const d of defaults) {
      await env.DB.prepare("INSERT INTO badge_weight (id, badge_id, component, label, weight, max_raw) VALUES (?,?,?,?,?,?)").bind(wid++, idB, d[0], d[1], d[2], d[3]).run();
    }
    return json({ ok: true, id: idB, created: true });
  }
  if (op === "save_weights") {
    const idB = Number(b.badge_id || 0);
    const def = await loadDef(idB);
    if (!def) return bad("الشارة مش موجودة", 404);
    const ws = await loadWeights(idB);
    const incoming = Array.isArray(b.weights) ? b.weights : [];
    const next = ws.map((w) => {
      const hit = incoming.find((x) => String(x.component) === String(w.component));
      if (!hit) return { component: w.component, weight: Number(w.weight || 0), active: w.active !== false };
      return { component: w.component, weight: hit.weight == null ? Number(w.weight || 0) : Number(hit.weight), active: hit.active === void 0 ? (w.active !== false) : hit.active === true };
    });
    const sum = Math.round(next.filter((x) => x.active).reduce((a, x) => a + Number(x.weight || 0), 0) * 100) / 100;
    if (sum !== 100) {
      const diff = Math.round((100 - sum) * 100) / 100;
      return bad(diff > 0 ? ("مجموع الأوزان الشغالة ناقص " + diff) : ("مجموع الأوزان الشغالة زيادة " + Math.abs(diff)), 400);
    }
    for (const x of next) {
      await env.DB.prepare("UPDATE badge_weight SET weight = ?, active = ? WHERE badge_id = ? AND component = ?").bind(Number(x.weight || 0), x.active === true, idB, String(x.component)).run();
    }
    if (b.days != null) {
      const dn = Number(b.days);
      if (!(dn >= 1 && dn <= 60)) return bad("عدد مرات الحضور غير صحيح", 400);
      await env.DB.prepare("UPDATE badge_def SET days = ? WHERE id = ?").bind(dn, idB).run();
    }
    if (b.pass_mark != null) {
      const pm2 = Number(b.pass_mark);
      if (!(pm2 >= 0)) return bad("درجة الاجتياز غير صحيحة", 400);
      await env.DB.prepare("UPDATE badge_def SET pass_mark = ? WHERE id = ?").bind(pm2, idB).run();
    }
    return json({ ok: true, badge_id: idB, active_sum: sum, days: b.days == null ? Number(def.days || 0) : Number(b.days) });
  }
  if (op === "set_pass") {
    const idB = Number(b.badge_id || 0);
    const pm = Number(b.pass_mark);
    if (!idB || !(pm >= 0)) return bad("محتاج الشارة ودرجة الاجتياز", 400);
    const def = await loadDef(idB);
    if (!def) return bad("الشارة مش موجودة", 404);
    await env.DB.prepare("UPDATE badge_def SET pass_mark = ? WHERE id = ?").bind(pm, idB).run();
    return json({ ok: true, badge_id: idB, pass_mark: pm });
  }
  if (op === "set_weight") {
    const idB = Number(b.badge_id || 0);
    const comp = String(b.component || "");
    const w = Number(b.weight);
    if (!idB || !comp || !(w >= 0)) return bad("محتاج الشارة والمكوّن والوزن", 400);
    const row = await env.DB.prepare("SELECT id FROM badge_weight WHERE badge_id = ? AND component = ?").bind(idB, comp).first();
    if (!row) return bad("المكوّن مش موجود", 404);
    const all = await loadWeights(idB);
    const sum = Math.round(all.map((x) => (String(x.component) === comp ? w : Number(x.weight || 0))).filter((x, i) => all[i].active !== false && String(all[i].active) !== "f").reduce((a, x) => a + Number(x || 0), 0) * 100) / 100;
    if (sum !== 100) {
      const diff = Math.round((100 - sum) * 100) / 100;
      return bad(diff > 0 ? ("مجموع الأوزان الشغالة ناقص " + diff) : ("مجموع الأوزان الشغالة زيادة " + Math.abs(diff)), 400);
    }
    await env.DB.prepare("UPDATE badge_weight SET weight = ? WHERE id = ?").bind(w, Number(row.id)).run();
    if (b.max_raw != null) await env.DB.prepare("UPDATE badge_weight SET max_raw = ? WHERE id = ?").bind(Number(b.max_raw), Number(row.id)).run();
    return json({ ok: true, badge_id: idB, component: comp, weight: w });
  }
  if (op === "score_save") {
    const idB = Number(b.badge_id || 0);
    const mid = Number(b.member_id || 0);
    if (!idB || !mid) return bad("محتاج الشارة والفرد", 400);
    const def = await loadDef(idB);
    if (!def) return bad("الشارة مش موجودة", 404);
    const days = Array.isArray(b.days) ? b.days : [];
    await env.DB.prepare("DELETE FROM badge_att WHERE badge_id = ? AND member_id = ?").bind(idB, mid).run();
    let aid = await nextId("badge_att");
    for (let i = 0; i < days.length; i++) {
      const d = days[i] || {};
      await env.DB.prepare("INSERT INTO badge_att (id, badge_id, member_id, day_no, present, interact) VALUES (?,?,?,?,?,?)")
        .bind(aid++, idB, mid, i + 1, Number(d.present || 0), Number(d.interact || 0)).run();
    }
    const have = await env.DB.prepare("SELECT id FROM badge_raw WHERE badge_id = ? AND member_id = ?").bind(idB, mid).first();
    const vals = [Number(b.submission || 0), Number(b.discussion || 0), Number(b.memorisation || 0), Number(b.practical || 0), Number(b.exam || 0)];
    if (have) {
      await env.DB.prepare("UPDATE badge_raw SET submission = ?, discussion = ?, memorisation = ?, practical = ?, exam = ?, ts = now() WHERE id = ?").bind(...vals, Number(have.id)).run();
    } else {
      const rid = await nextId("badge_raw");
      await env.DB.prepare("INSERT INTO badge_raw (id, badge_id, member_id, submission, discussion, memorisation, practical, exam) VALUES (?,?,?,?,?,?,?,?)").bind(rid, idB, mid, ...vals).run();
    }
    return json(Object.assign({ ok: true }, await evaluate(idB, mid)));
  }
  if (op === "eval") {
    const r = await evaluate(Number(b.badge_id || 0), Number(b.member_id || 0));
    if (!r) return bad("الشارة مش موجودة", 404);
    return json(Object.assign({ ok: true }, r));
  }
  if (op === "roster") {
    const idB = Number(b.badge_id || 0);
    const def = await loadDef(idB);
    if (!def) return bad("الشارة مش موجودة", 404);
    const ms = await tq(env, "SELECT id, name, roster_no FROM members WHERE sector = ? ORDER BY roster_no NULLS LAST, id LIMIT 15", [String(def.sector || "")]);
    const ws = await loadWeights(idB);
    const out = [];
    for (const m of ms) out.push(await evaluate(idB, m.id, def, ws));
    return json({ ok: true, badge: { id: Number(def.id), name: def.name, sector: def.sector, pass_mark: Number(def.pass_mark) }, rows: out.map((x, i) => Object.assign({ name: ms[i].name, roster_no: ms[i].roster_no }, x)) });
  }
  return bad("عملية غير معروفة", 400);
}, "badgeRoute");
// ===== كيان النشاط (قاعدة ٢٤) =====
var ACT_CAPS = ["registration", "payment", "attendance", "transport", "accommodation", "store", "permissions", "budget", "safety", "volunteers", "badges", "evaluation", "certificates", "media", "report"];
var actRoute = /* @__PURE__ */ __name(async (p, req, env, sess, u) => {
  if (p !== "/api/act2") return null;
  if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
  const nextId = async (tbl) => Number((await env.DB.prepare("SELECT COALESCE(MAX(id),0) AS m FROM " + tbl).first() || {}).m || 0) + 1;
  const CLOSED_MSG = "النشاط مقفول — مفيش تعديل بعد الإقفال";
  const isOpen = async (id) => { const a = await env.DB.prepare("SELECT closed_at FROM act_activity WHERE id = ?").bind(Number(id)).first(); return !(a && a.closed_at); };
  const audWhere = (f) => {
    const w = [];
    const a = [];
    if (String(f.sector || "").trim()) { w.push("m.sector = ?"); a.push(String(f.sector).trim()); }
    if (String(f.stage || "").trim()) { w.push("m.stage = ?"); a.push(String(f.stage).trim()); }
    if (String(f.gender || "").trim()) { w.push("m.gender = ?"); a.push(String(f.gender).trim()); }
    if (f.group_id) { w.push("m.group_id = ?"); a.push(Number(f.group_id)); }
    const ids = Array.isArray(f.member_ids) ? f.member_ids.map((x) => Number(x)).filter((x) => x > 0) : [];
    if (ids.length) { w.push("m.id = ANY(?)"); a.push(ids); }
    return { sql: w.length ? w.join(" AND ") : "true", args: a };
  };
  const actOne = async (id) => {
    const a = await env.DB.prepare("SELECT id, name, kind, year_label, place, starts, ends, reg_deadline, pay_deadline, capacity, waitlist, cash_book_id, closed_at, data FROM act_activity WHERE id = ?").bind(id).first();
    if (!a) return null;
    const prices = (await env.DB.prepare("SELECT id, name, price, sort FROM act_price WHERE activity_id = ? ORDER BY COALESCE(sort,999), id").bind(id).all()).results || [];
    const plan = (await env.DB.prepare("SELECT id, mode, deposit, balance_due, dates FROM act_plan WHERE activity_id = ?").bind(id).all()).results || [];
    const aud = (await env.DB.prepare("SELECT id, sector, stage, gender, group_id, member_ids FROM act_audience WHERE activity_id = ?").bind(id).all()).results || [];
    const regs = (await env.DB.prepare("SELECT r.id, r.member_id, m.name, m.sector, r.price_id, r.amount_due, r.exempt, r.exempt_reason, r.status, COALESCE((SELECT SUM(x.amount) FROM act_pay x WHERE x.reg_id = r.id AND NOT x.voided),0) AS paid FROM act_reg r JOIN members m ON m.id = r.member_id WHERE r.activity_id = ? ORDER BY r.id").bind(id).all()).results || [];
    const counts = { registered: 0, waitlist: 0, cancelled: 0, exempt: 0, due: 0, paid: 0 };
    regs.forEach((r) => {
      if (r.status === "waitlist") counts.waitlist += 1;
      else if (r.status === "cancelled") counts.cancelled += 1;
      else counts.registered += 1;
      if (r.exempt) counts.exempt += 1;
      counts.paid += Number(r.paid || 0);
      counts.due += Math.max(0, Number(r.amount_due || 0) - Number(r.paid || 0));
    });
    const mods = (await tq(env, "SELECT module, enabled FROM act_module WHERE activity_id = ? ORDER BY id", [Number(a.id)])).map((x) => ({ module: x.module, enabled: x.enabled !== false }));
    const onMod = (k) => !mods.length || mods.some((x) => (x.module === k || (k === "registration" && x.module === "reg_pay") || (k === "payment" && x.module === "reg_pay")) && x.enabled);
    const regOn = onMod("registration"), payOn = onMod("payment");
    if (!regOn) { counts.registered = 0; counts.waitlist = 0; counts.cancelled = 0; counts.exempt = 0; }
    if (!payOn) { counts.due = 0; counts.paid = 0; }
    return { modules: mods, id: Number(a.id), name: a.name, kind: a.kind || "", year_label: a.year_label || "", place: a.place || "", starts: a.starts, ends: a.ends, reg_deadline: a.reg_deadline, pay_deadline: a.pay_deadline, capacity: a.capacity == null ? null : Number(a.capacity), waitlist: !!a.waitlist, cash_book_id: a.cash_book_id || "", closed: !!a.closed_at, data: a.data || {}, prices: prices.map((x) => ({ id: Number(x.id), name: x.name || "", price: x.price == null ? null : Number(x.price), sort: x.sort })), plan: plan.map((x) => ({ id: Number(x.id), mode: x.mode, deposit: x.deposit == null ? null : Number(x.deposit), balance_due: x.balance_due, dates: x.dates || [] })), audience: aud.map((x) => ({ id: Number(x.id), sector: x.sector || "", stage: x.stage || "", gender: x.gender || "", group_id: x.group_id, member_ids: x.member_ids || [] })), regs: regs.map((r) => ({ id: Number(r.id), member_id: Number(r.member_id), name: r.name, sector: r.sector, price_id: r.price_id == null ? null : Number(r.price_id), amount_due: Number(r.amount_due || 0), paid: Number(r.paid || 0), exempt: !!r.exempt, exempt_reason: r.exempt_reason || "", status: r.status })), counts };
  };
  if (req.method === "GET") {
    const one = Number(u.searchParams.get("activity") || 0);
    if (one) { const a = await actOne(one); return a ? json({ activity: a }) : bad("\u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404); }
    const rows = (await env.DB.prepare("SELECT a.id, a.name, a.kind, a.year_label, a.starts, a.ends, a.capacity, a.closed_at, (SELECT COUNT(*) FROM act_reg r WHERE r.activity_id = a.id AND r.status = 'registered') AS regs, (SELECT COUNT(*) FROM act_reg r WHERE r.activity_id = a.id AND r.status = 'waitlist') AS waits FROM act_activity a ORDER BY a.id DESC").all()).results || [];
    return json({ activities: rows.map((x) => ({ id: Number(x.id), name: x.name, kind: x.kind || "", year_label: x.year_label || "", starts: x.starts, ends: x.ends, capacity: x.capacity == null ? null : Number(x.capacity), closed: !!x.closed_at, registered: Number(x.regs || 0), waitlist: Number(x.waits || 0) })) });
  }
  const b = await req.json().catch(() => ({}));
  const op = String(b.op || "");
  const needWrite = () => !(canWrite(sess, "money") || canWrite(sess, "edit"));
  if (op === "audience_preview") {
    const f = b.filter && typeof b.filter === "object" ? b.filter : {};
    const w = audWhere(f);
    const n = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM members m WHERE " + w.sql).bind(...w.args).first() || {}).n || 0);
    const bySec = (await env.DB.prepare("SELECT m.sector, COUNT(*) AS n FROM members m WHERE " + w.sql + " GROUP BY m.sector ORDER BY m.sector").bind(...w.args).all()).results || [];
    return json({ ok: true, matched: n, by_sector: bySec.map((x) => ({ sector: x.sector, n: Number(x.n) })) });
  }
  if (needWrite()) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644", code: 403 }, 403);
  if (op === "save") {
    const name = String(b.name || "").trim();
    if (!name) return json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0637\u0644\u0648\u0628", field: "name", code: 400 }, 400);
    const id = Number(b.id || 0);
    const vals = [name, String(b.kind || "").trim() || null, String(b.year_label || "").trim() || null, String(b.place || "").trim() || null, b.starts || null, b.ends || null, b.reg_deadline || null, b.pay_deadline || null, b.capacity == null || b.capacity === "" ? null : Number(b.capacity), b.waitlist === false ? false : true, String(b.cash_book_id || "").trim() || null];
    let actId = id;
    if (id) {
      const cur = await env.DB.prepare("SELECT id, closed_at FROM act_activity WHERE id = ?").bind(id).first();
      if (!cur) return bad("\u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
      if (cur.closed_at) return bad("\u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0642\u0641\u0648\u0644 \u2014 \u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u064A\u0644 \u0628\u0639\u062F \u0627\u0644\u0625\u0642\u0641\u0627\u0644", 409);
      await env.DB.prepare("UPDATE act_activity SET name=?, kind=?, year_label=?, place=?, starts=?, ends=?, reg_deadline=?, pay_deadline=?, capacity=?, waitlist=?, cash_book_id=? WHERE id=?").bind(...vals, id).run();
    } else {
      actId = await nextId("act_activity");
      await env.DB.prepare("INSERT INTO act_activity (name, kind, year_label, place, starts, ends, reg_deadline, pay_deadline, capacity, waitlist, cash_book_id, created_by, id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...vals, sess.user || "app", actId).run();
    }
    if (Array.isArray(b.modules)) {
      for (const m of b.modules) {
        if (String(m || "").trim() && ACT_CAPS.indexOf(String(m).trim()) < 0) return bad("وحدة غير معروفة في قايمة القدرات: " + String(m), 400);
      }
      let nid = await nextId("act_module");
      for (const m of b.modules) {
        const mod = String(m || "").trim();
        if (!mod) continue;
        const have = await env.DB.prepare("SELECT id FROM act_module WHERE activity_id = ? AND module = ?").bind(actId, mod).first();
        if (have) await env.DB.prepare("UPDATE act_module SET enabled = true WHERE id = ?").bind(Number(have.id)).run();
        else await env.DB.prepare("INSERT INTO act_module (id, activity_id, module, enabled) VALUES (?,?,?,true)").bind(nid++, actId, mod).run();
      }
    }
    if (Array.isArray(b.prices)) {
      await env.DB.prepare("DELETE FROM act_price WHERE activity_id = ?").bind(actId).run();
      let pid = await nextId("act_price");
      for (const pr of b.prices) {
        await env.DB.prepare("INSERT INTO act_price (id, activity_id, name, price, sort) VALUES (?,?,?,?,?)").bind(pid++, actId, String(pr.name || "").trim() || null, pr.price == null || pr.price === "" ? null : Number(pr.price), pr.sort == null ? null : Number(pr.sort)).run();
      }
    }
    if (Array.isArray(b.plan)) {
      await env.DB.prepare("DELETE FROM act_plan WHERE activity_id = ?").bind(actId).run();
      let plid = await nextId("act_plan");
      for (const pl of b.plan) {
        await env.DB.prepare("INSERT INTO act_plan (id, activity_id, mode, deposit, balance_due, dates) VALUES (?,?,?,?,?,?)").bind(plid++, actId, String(pl.mode || "full"), pl.deposit == null || pl.deposit === "" ? null : Number(pl.deposit), pl.balance_due || null, JSON.stringify(Array.isArray(pl.dates) ? pl.dates : [])).run();
      }
    }
    if (b.audience && typeof b.audience === "object") {
      await env.DB.prepare("DELETE FROM act_audience WHERE activity_id = ?").bind(actId).run();
      const f = b.audience;
      await env.DB.prepare("INSERT INTO act_audience (id, activity_id, sector, stage, gender, group_id, member_ids) VALUES (?,?,?,?,?,?,?)").bind(await nextId("act_audience"), actId, String(f.sector || "").trim() || null, String(f.stage || "").trim() || null, String(f.gender || "").trim() || null, f.group_id ? Number(f.group_id) : null, JSON.stringify(Array.isArray(f.member_ids) ? f.member_ids : [])).run();
    }
    await logEdit(env, { who: sess.user || "app", what: id ? "\u062A\u0639\u062F\u064A\u0644 \u0646\u0634\u0627\u0637" : "\u0625\u0636\u0627\u0641\u0629 \u0646\u0634\u0627\u0637", target: name, field: "", before: "", after: "" });
    return json({ ok: true, id: actId, activity: await actOne(actId) });
  }
  if (op === "module_toggle") {
    const idM = Number(b.activity_id || 0);
    const mod = String(b.module || "").trim();
    if (!idM || !mod) return bad("محتاج النشاط والوحدة", 400);
    if (ACT_CAPS.indexOf(mod) < 0) return bad("وحدة غير معروفة في قايمة القدرات: " + mod, 400);
    const act = await env.DB.prepare("SELECT id, closed_at FROM act_activity WHERE id = ?").bind(idM).first();
    if (!act) return bad("النشاط مش موجود", 404);
    if (act.closed_at) return bad("النشاط مقفول — مفيش إضافة أو شيل أو تعديل بعد الإقفال", 409);
    const on = b.enabled !== false;
    const row = await env.DB.prepare("SELECT id FROM act_module WHERE activity_id = ? AND module = ?").bind(idM, mod).first();
    if (row) await env.DB.prepare("UPDATE act_module SET enabled = ? WHERE id = ?").bind(on, Number(row.id)).run();
    else {
      const nid = await nextId("act_module");
      await env.DB.prepare("INSERT INTO act_module (id, activity_id, module, enabled) VALUES (?,?,?,?)").bind(nid, idM, mod, on).run();
    }
    if (b.light) return json({ ok: true, activity_id: idM, module: mod, enabled: on });
    return json({ ok: true, activity_id: idM, module: mod, enabled: on, activity: await actOne(idM) });
  }
  if (op === "close" || op === "reopen") {
    const id = Number(b.id || 0);
    if (!id) return bad("\u0645\u062D\u062A\u0627\u062C \u0631\u0642\u0645 \u0627\u0644\u0646\u0634\u0627\u0637");
    await env.DB.prepare(op === "close" ? "UPDATE act_activity SET closed_at = now() WHERE id = ?" : "UPDATE act_activity SET closed_at = NULL WHERE id = ?").bind(id).run();
    return json({ ok: true, id, closed: op === "close" });
  }
  if (op === "register") {
    const id = Number(b.activity_id || 0);
    const ids = Array.isArray(b.member_ids) ? b.member_ids.map((x) => Number(x)).filter((x) => x > 0) : (b.member_id ? [Number(b.member_id)] : []);
    if (!id || !ids.length) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0646\u0634\u0627\u0637 \u0648\u0627\u0644\u0623\u0641\u0631\u0627\u062F");
    const a = await env.DB.prepare("SELECT id, capacity, waitlist, closed_at, reg_deadline FROM act_activity WHERE id = ?").bind(id).first();
    if (!a) return bad("\u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
    if (a.closed_at) return json({ error: "\u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0642\u0641\u0648\u0644 \u2014 \u0645\u0641\u064A\u0634 \u062A\u0633\u062C\u064A\u0644 \u062C\u062F\u064A\u062F", code: 409 }, 409);
    const modsR = await tq(env, "SELECT module, enabled FROM act_module WHERE activity_id = ?", [id]);
    const regOnR = !modsR.length || modsR.some((x) => (x.module === "registration" || x.module === "reg_pay") && x.enabled !== false);
    if (!regOnR) return json({ error: "وحدة التسجيل مشغّلة في النشاط ده — فعّلها الأول", code: 409 }, 409);
    if (a.reg_deadline) {
      const dl = await env.DB.prepare("SELECT (reg_deadline < CURRENT_DATE) AS late FROM act_activity WHERE id = ?").bind(id).first();
      if (dl && (dl.late === true || String(dl.late) === "t")) return json({ error: "\u0645\u0648\u0639\u062F \u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0627\u0646\u062A\u0647\u0649", code: 409 }, 409);
    }
    const cap = a.capacity == null ? null : Number(a.capacity);
    let cur = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM act_reg WHERE activity_id = ? AND status = 'registered'").bind(id).first() || {}).n || 0);
    const aud = (await env.DB.prepare("SELECT sector, stage, gender, group_id, member_ids FROM act_audience WHERE activity_id = ?").bind(id).all()).results || [];
    const inAud = async (mid) => {
      if (!aud.length) return true;
      const m = await env.DB.prepare("SELECT id, sector, stage, gender, group_id FROM members WHERE id = ?").bind(mid).first();
      if (!m) return false;
      return aud.some((f) => {
        const idsA = Array.isArray(f.member_ids) ? f.member_ids.map(Number) : [];
        if (idsA.length) return idsA.indexOf(Number(mid)) >= 0;
        if (f.sector && String(m.sector || "") !== String(f.sector)) return false;
        if (f.stage && String(m.stage || "") !== String(f.stage)) return false;
        if (f.gender && String(m.gender || "") !== String(f.gender)) return false;
        if (f.group_id && Number(m.group_id || 0) !== Number(f.group_id)) return false;
        return true;
      });
    };
    const prices = (await env.DB.prepare("SELECT id, price FROM act_price WHERE activity_id = ? ORDER BY COALESCE(sort,999), id").bind(id).all()).results || [];
    const defaultPrice = prices.length ? prices[0] : null;
    let added = 0, waited = 0, skipped = 0;
    let rid = await nextId("act_reg");
    for (const mid of ids) {
      const have = await env.DB.prepare("SELECT id FROM act_reg WHERE activity_id = ? AND member_id = ?").bind(id, mid).first();
      if (have) { skipped += 1; continue; }
      if (!(await inAud(mid))) { skipped += 1; continue; }
      let status = "registered";
      if (cap != null && cur >= cap) {
        if (!a.waitlist) { skipped += 1; continue; }
        status = "waitlist";
      } else { cur += 1; }
      await env.DB.prepare("INSERT INTO act_reg (id, activity_id, member_id, price_id, amount_due, status, who) VALUES (?,?,?,?,?,?,?)").bind(rid++, id, mid, defaultPrice ? Number(defaultPrice.id) : null, defaultPrice ? Number(defaultPrice.price || 0) : null, status, sess.user || "app").run();
      if (status === "waitlist") waited += 1; else added += 1;
    }
    return json({ ok: true, activity_id: id, registered: added, waitlist: waited, skipped, activity: await actOne(id) });
  }
  if (op === "unregister") {
    const id = Number(b.activity_id || 0);
    if (id && !(await isOpen(id))) return bad(CLOSED_MSG, 409);
    const ids = Array.isArray(b.member_ids) ? b.member_ids.map((x) => Number(x)).filter((x) => x > 0) : (b.member_id ? [Number(b.member_id)] : []);
    if (!id || !ids.length) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0646\u0634\u0627\u0637 \u0648\u0627\u0644\u0623\u0641\u0631\u0627\u062F");
    let n = 0;
    for (const mid of ids) {
      const r = await env.DB.prepare("SELECT id, status FROM act_reg WHERE activity_id = ? AND member_id = ?").bind(id, mid).first();
      if (!r) continue;
      // الفلوس ما بتتمسحش: لو على التسجيل دفعة، الصف بيفضل بحالة «ملغي» بدل الحذف
      const paidN = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM act_pay WHERE reg_id = ?").bind(r.id).first() || {}).n || 0);
      if (paidN > 0) await env.DB.prepare("UPDATE act_reg SET status = 'cancelled' WHERE id = ?").bind(r.id).run();
      else await env.DB.prepare("DELETE FROM act_reg WHERE id = ?").bind(r.id).run();
      n += 1;
      if (r.status === "registered") {
        const nxt = await env.DB.prepare("SELECT id FROM act_reg WHERE activity_id = ? AND status = 'waitlist' ORDER BY id LIMIT 1").bind(id).first();
        if (nxt) await env.DB.prepare("UPDATE act_reg SET status = 'registered' WHERE id = ?").bind(nxt.id).run();
      }
    }
    return json({ ok: true, removed: n, activity: await actOne(id) });
  }
  if (op === "exempt") {
    const id = Number(b.activity_id || 0);
    if (id && !(await isOpen(id))) return bad(CLOSED_MSG, 409);
    const on = b.exempt !== false;
    const reason = String(b.reason || "").trim().slice(0, 200);
    const ids = Array.isArray(b.member_ids) ? b.member_ids.map((x) => Number(x)).filter((x) => x > 0) : (b.member_id ? [Number(b.member_id)] : []);
    if (!id || !ids.length) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0646\u0634\u0627\u0637 \u0648\u0627\u0644\u0623\u0641\u0631\u0627\u062F");
    if (on && !reason) return json({ error: "\u0627\u0644\u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u0645\u062D\u062A\u0627\u062C \u0633\u0628\u0628 \u0645\u0643\u062A\u0648\u0628", field: "reason", code: 400 }, 400);
    let n = 0;
    for (const mid of ids) {
      await env.DB.prepare("UPDATE act_reg SET exempt = ?, exempt_reason = ?, amount_due = CASE WHEN ? THEN 0 ELSE amount_due END WHERE activity_id = ? AND member_id = ?").bind(on, on ? reason : null, on, id, mid).run();
      n += 1;
    }
    return json({ ok: true, applied: n, activity: await actOne(id) });
  }
  if (op === "meeting_link") {
    const aid2 = Number(b.activity_id || 0);
    const mid2 = Number(b.meeting_id || 0);
    if (!aid2 || !mid2) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0646\u0634\u0627\u0637 \u0648\u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639");
    await env.DB.prepare("UPDATE lk_meeting SET activity_id = ? WHERE id = ?").bind(aid2, mid2).run();
    return json({ ok: true, activity_id: aid2, meeting_id: mid2 });
  }
  if (op === "attendance_sheet") {
    const aid3 = Number(b.activity_id || 0);
    const mid3 = Number(b.meeting_id || 0);
    if (!aid3) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0646\u0634\u0627\u0637");
    const rowsA = (await env.DB.prepare("SELECT r.member_id AS id, m.name, m.sector, r.status AS reg_status, (SELECT a.status FROM rel_attendance a WHERE a.meeting_id = ? AND a.member_id = r.member_id LIMIT 1) AS att FROM act_reg r JOIN members m ON m.id = r.member_id WHERE r.activity_id = ? AND r.status IN ('registered','waitlist') ORDER BY m.name").bind(mid3 || 0, aid3).all()).results || [];
    const meetings = (await env.DB.prepare("SELECT id, sector, meeting_date, name FROM lk_meeting WHERE activity_id = ? ORDER BY meeting_date").bind(aid3).all()).results || [];
    return json({ ok: true, activity_id: aid3, meeting_id: mid3 || null, meetings, rows: rowsA.map((x) => ({ member_id: Number(x.id), name: x.name, sector: x.sector, reg_status: x.reg_status, attendance: x.att || "" })) });
  }
  if (op === "pay") {
    const id = Number(b.activity_id || 0);
    const mid = Number(b.member_id || 0);
    const amount = Number(b.amount || 0);
    if (!id || !mid) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0646\u0634\u0627\u0637 \u0648\u0627\u0644\u0641\u0631\u062F");
    if (!(amount > 0)) return bad("\u0645\u0628\u0644\u063A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
    if (!(await isOpen(id))) return bad(CLOSED_MSG, 409);
    const modsP = await tq(env, "SELECT module, enabled FROM act_module WHERE activity_id = ?", [id]);
    const payOnP = !modsP.length || modsP.some((x) => (x.module === "payment" || x.module === "reg_pay") && x.enabled !== false);
    if (!payOnP) return json({ error: "\u0648\u062D\u062F\u0629 \u0627\u0644\u062F\u0641\u0639 \u0645\u0634\u063A\u0651\u0644\u0629 \u0641\u064A \u0627\u0644\u0646\u0634\u0627\u0637 \u062F\u0647", code: 409 }, 409);
    const reg = await env.DB.prepare("SELECT r.id, r.amount_due, r.exempt, a.cash_book_id FROM act_reg r JOIN act_activity a ON a.id = r.activity_id WHERE r.activity_id = ? AND r.member_id = ?").bind(id, mid).first();
    if (!reg) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u0646\u0634\u0627\u0637", 404);
    if (reg.exempt) return json({ error: "\u0627\u0644\u0641\u0631\u062F \u0645\u0633\u062A\u062B\u0646\u0649 \u0645\u0646 \u0627\u0644\u0646\u0634\u0627\u0637 \u2014 \u0645\u0641\u064A\u0634 \u0645\u0628\u0644\u063A \u0645\u0637\u0644\u0648\u0628", code: 400 }, 400);
    const paid = Number((await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM act_pay WHERE reg_id = ? AND NOT voided").bind(reg.id).first() || {}).s || 0);
    const due = Math.max(0, Number(reg.amount_due || 0) - paid);
    if (amount > due + 0.001) return json({ error: "\u0627\u0644\u0645\u0628\u0644\u063A \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0628\u0627\u0642\u064A (" + due + ")", need_over_reason: true, left: due, code: 409 }, 409);
    const payId = await nextId("act_pay");
    const receipt = "A-" + String(payId).padStart(6, "0");
    await env.DB.prepare("INSERT INTO act_pay (id, reg_id, amount, receipt, who) VALUES (?,?,?,?,?)").bind(payId, reg.id, amount, receipt, sess.user || "app").run();
    let cash = 0;
    if (reg.cash_book_id) {
      const cashId = await nextId("rel_cash");
      await env.DB.prepare("INSERT INTO rel_cash (id, book, entry_date, direction, amount, note, payment_id, who) VALUES (?,?,now(),'in',?,?,NULL,?)").bind(cashId, reg.cash_book_id, amount, "\u062F\u0641\u0639\u0629 \u0646\u0634\u0627\u0637 \u2014 \u0625\u064A\u0635\u0627\u0644 " + receipt, sess.user || "app").run();
      cash = 1;
    }
    return json({ ok: true, receipt, amount, cash, activity: await actOne(id) });
  }
  return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
}, "actRoute");

var feesRoute = /* @__PURE__ */ __name(async (p, req, env, sess, u) => {
  await loadStatusFlags(env);
  const f = await feesLoad(env);
  const doc = await docLoad(env);
  // المحذوف/المؤرشف مش بيتحسب في فئات الأسعار — بيظهر في الأرشيف بس.
  const members = (Array.isArray(doc.members) ? doc.members : []).filter(stKeep("money"));
  const catById = (id) => f.cats.find((c) => Number(c.id) === Number(id)) || null;
  const priceOf = (catId, year) => {
    const r = f.prices.find((x) => Number(x.cat_id) === Number(catId) && String(x.year) === String(year));
    return r ? Number(r.price) : null;
  };
  const keyOf = (m) => String(m && m.k ? m.k : m ? "m" + m.id : "");
  const paysOf = (key, year) => f.pays.filter((x) => !x.voided && String(x.key) === String(key) && String(x.year) === String(year)).reduce((a, x) => a + Number(x.amount || 0), 0);
  if (req.method === "GET") {
    const years = Array.from(new Set(f.prices.map((x) => String(x.year)))).sort();
    // سنة البرنامج: القايمة فوق معناها «سنين ليها سعر متسجل»، فقبل أول سعر بتفضل فاضية
    // والشاشة تقرا «مفيش سنة» ومحدش يعرف يبدأ منين. لو مفيش سعر لسه، بناخد سنة البرنامج
    // من الإعدادات مباشرة (من غير استعلام lk_year اللي بيرمي في وضع المستند)،
    // وبعدها بس نرجع لدالة السنة الموجودة yearRowCached كخط أخير.
    if (!years.length) {
      let prog = "";
      try {
        const st = await kvJson(env, "settings", {});
        const m = /(\d{4})/.exec(String((st && st.yearStart) || ""));
        if (m) prog = m[1];
      } catch (e) {}
      if (!prog) {
        const yr = await yearRowCached(env);
        const m = /(\d{4})/.exec(String((yr && (yr.label || yr.starts)) || ""));
        if (m) prog = m[1];
      }
      if (prog) years.push(prog);
    }
    const qYear = String(u.searchParams.get("year") || (years.length ? years[years.length - 1] : ""));
    const counts = {};
    let noCat = 0, noPrice = 0;
    members.forEach((m) => {
      const c = catById(m.fee_cat_id);
      if (!c) {
        noCat++;
        return;
      }
      if (priceOf(c.id, qYear) == null) {
        noPrice++;
        return;
      }
      counts[Number(c.id)] = (counts[Number(c.id)] || 0) + 1;
    });
    const cats = f.cats.slice().sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0) || Number(a.id) - Number(b.id)).map((c) => ({
      id: Number(c.id),
      name: c.name,
      active: c.active !== false,
      price: priceOf(c.id, qYear),
      members: counts[Number(c.id)] || 0
    }));
    const out = { year: qYear, years, cats, no_cat: noCat, no_price: noPrice, members: members.length, price_set: f.prices.length > 0, src: tablesMode(env) ? "tables" : "kv-fees" };
    if (u.searchParams.get("summary") === "1") {
      const latest = years.length ? years[years.length - 1] : "";
      let feeMembers = 0, feeTotal = 0;
      members.forEach((m) => {
        const c = catById(m.fee_cat_id);
        if (!c || c.active === false) return;
        const pr = priceOf(c.id, latest);
        if (pr == null) return;
        feeMembers++;
        feeTotal += pr;
      });
      let feePaid = 0;
      f.pays.forEach((x) => {
        if (!x.voided && String(x.year) === String(latest)) feePaid += Number(x.amount || 0);
      });
      out.summary = {
        fee_year: latest,
        fee_members: feeMembers,
        fee_total: feeMembers ? feeTotal : null,
        fee_paid: feePaid,
        fee_left: feeMembers ? Math.max(feeTotal - feePaid, 0) : null,
        fee_missing: members.length - feeMembers,
        active: feeMembers ? "fee" : "camp",
        price_set: f.prices.length > 0
      };
    }
    const mId = Number(u.searchParams.get("member") || 0);
    if (mId) {
      const m = members.find((x) => Number(x.id) === mId);
      if (m) {
        const c = catById(m.fee_cat_id);
        const pr = c ? priceOf(c.id, qYear) : null;
        const pd = paysOf(keyOf(m), qYear);
        out.member = {
          id: m.id, cat: c ? c.name : null, cat_active: c ? c.active !== false : false,
          price: pr, paid: pd, left: pr == null ? null : Math.max(pr - pd, 0),
          has_fee: !!(c && pr != null), price_set: pr != null, year: qYear
        };
      }
    }
    return json(out);
  }
  const b = await req.json().catch(() => ({}));
  const op = String(b.op || "");
  const who = String(sess.name || "النظام").slice(0, 40);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (op === "add") {
    const name = String(b.name || "").trim().slice(0, 40);
    if (!name) return bad("اكتب اسم الفئة");
    if (f.cats.some((c) => String(c.name) === name)) return bad("فيه فئة بنفس الاسم");
    const id = Date.now() % 1e7;
    f.cats.push({ id, name, active: true, sort: f.cats.length + 1, created_at: now });
    await feesSave(env, f);
    await logEdit(env, { who, what: "إضافة فئة سعر", target: name, field: "الفئة", before: "", after: name });
    return json({ ok: true, id });
  }
  const id = Number(b.id || 0);
  const cat = id ? catById(id) : null;
  if (op !== "add" && op !== "assign" && op !== "pay" && op !== "void" && !cat) return bad("الفئة مش موجودة", 404);
  if (op === "rename") {
    const name = String(b.name || "").trim().slice(0, 40);
    if (!name) return bad("اكتب اسم الفئة");
    if (f.cats.some((c) => Number(c.id) !== id && String(c.name) === name)) return bad("فيه فئة بنفس الاسم");
    const before = String(cat.name);
    cat.name = name;
    await feesSave(env, f);
    await logEdit(env, { who, what: "تعديل اسم فئة سعر", target: name, field: "الاسم", before, after: name });
    return json({ ok: true, id });
  }
  if (op === "price") {
    const year = String(b.year || "").slice(0, 10).trim();
    const price = Number(b.price);
    if (!year) return bad("اكتب السنة");
    if (!(price >= 0)) return bad("السعر لازم صفر أو أكتر");
    const row = f.prices.find((x) => Number(x.cat_id) === id && String(x.year) === year);
    const before = row ? String(row.price) : "";
    if (row) row.price = price;
    else f.prices.push({ cat_id: id, year, price, ts: now, who });
    await feesSave(env, f);
    await logEdit(env, { who, what: "سعر فئة", target: cat.name, field: "سعر " + year, before, after: String(price) });
    return json({ ok: true, id, year, price });
  }
  if (op === "toggle") {
    const before = cat.active === false ? "موقوفة" : "شغالة";
    cat.active = cat.active === false;
    await feesSave(env, f);
    await logEdit(env, { who, what: "تغيير حالة فئة سعر", target: cat.name, field: "الحالة", before, after: cat.active ? "شغالة" : "موقوفة" });
    return json({ ok: true, id, active: cat.active });
  }
  if (op === "assign") {
    const catId = Number(b.cat_id || 0);
    const catRow = catId ? catById(catId) : null;
    if (catId && !catRow) return bad("الفئة مش موجودة", 404);
    const keys = Array.isArray(b.keys) ? b.keys.slice(0, 200) : b.key ? [b.key] : [];
    const ids = Array.isArray(b.ids) ? b.ids.slice(0, 200) : b.id ? [Number(b.id)] : [];
    if (!keys.length && !ids.length) return bad("محتاج تحدد فرد واحد على الأقل");
    const sc = scopeSectorOf(sess);
    const hits = members.filter((m) => ids.indexOf(Number(m.id)) >= 0 || keys.indexOf(String(m.k)) >= 0);
    if (!hits.length) return bad("الفرد مش موجود", 404);
    if (sc && hits.some((m) => String(m.sector || "") !== sc)) return bad("ممنوع — فيه أفراد بره قطاعك", 403);
    let n = 0;
    hits.forEach((m) => {
      const before = m.fee_cat_id == null || m.fee_cat_id === "" ? "" : String(m.fee_cat_id);
      const after = catId ? String(catId) : "";
      if (before === after) return;
      m.fee_cat_id = catId ? catId : null;
      docLog(doc, { at: now, actor: who, kind: "edit", memberId: m.id, member: m.name, field: "فئة السعر", before, after: catRow ? String(catRow.name) : "بدون", note: "ربط فئة سعر" });
      n++;
    });
    if (n) await docSave(env, doc);
    await logEdit(env, { who, what: "ربط فئة سعر", target: catRow ? catRow.name : "بدون فئة", field: "الفئة", before: "", after: String(n) + " فرد" });
    return json({ ok: true, updated: n });
  }
  if (op === "pay") {
    const amount = Number(b.amount || 0);
    const year = String(b.year || "").slice(0, 10).trim();
    const m = members.find((x) => (b.key && String(x.k) === String(b.key)) || (b.member && Number(x.id) === Number(b.member)));
    if (!m) return bad("الفرد مش موجود", 404);
    if (!(amount > 0)) return bad("المبلغ لازم أكبر من صفر");
    if (!year) return bad("محتاج السنة");
    const sc = scopeSectorOf(sess);
    if (sc && String(m.sector || "") !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
    const c = catById(m.fee_cat_id);
    f.pays.push({ id: Date.now(), key: keyOf(m), member_id: m.id, cat_id: c ? Number(c.id) : null, year, amount, ts: now, who, voided: false, note: String(b.note || "").slice(0, 120) });
    await feesSave(env, f);
    await logEdit(env, { who, what: "دفعة اشتراك سنوي", target: m.name || keyOf(m), field: "الاشتراك " + year, before: "", after: String(amount) });
    const pr = c ? priceOf(c.id, year) : null;
    return json({ ok: true, paid: paysOf(keyOf(m), year), required: pr, left: pr == null ? null : Math.max(pr - paysOf(keyOf(m), year), 0) });
  }
  if (op === "void") {
    const payId = Number(b.pay || 0);
    const row = f.pays.find((x) => Number(x.id) === payId);
    if (!row) return bad("الدفعة مش موجودة", 404);
    if (row.voided) return bad("الدفعة ملغية خلاص");
    row.voided = true;
    row.void_who = who;
    row.void_ts = now;
    await feesSave(env, f);
    await logEdit(env, { who, what: "إلغاء دفعة اشتراك", target: String(row.key), field: "الاشتراك " + String(row.year), before: String(row.amount), after: "ملغية" });
    return json({ ok: true, id: payId });
  }
  return bad("عملية غير معروفة");
}, "feesRoute");
// ===== سلم المراحل الثابت (مصدر واحد للقوايم) =====
var STAGE_BY_SECTOR = {
  "براعم": ["أولى ابتدائي", "ثانية ابتدائي", "ثالثة ابتدائي", "رابعة ابتدائي"],
  "أشبال": ["رابعة ابتدائي", "خامسة ابتدائي", "سادسة ابتدائي"],
  "زهرات": ["رابعة ابتدائي", "خامسة ابتدائي", "سادسة ابتدائي"],
  "كشافة": ["أولى إعدادي", "ثانية إعدادي", "ثالثة إعدادي"],
  "مرشدات": ["أولى إعدادي", "ثانية إعدادي", "ثالثة إعدادي"],
  "متقدم": ["أولى ثانوي", "ثانية ثانوي"],
  "رائدات": ["أولى ثانوي", "ثانية ثانوي"],
  "جوالة": ["ثالثة ثانوي", "٣ ثانوي", "أولى جامعة"],
  "اعداد قادة": ["ثالثة ثانوي", "أولى جامعة"],
  "مساعدين قادة": ["ثانية جامعة", "ثالثة جامعة", "رابعة جامعة", "خامسة جامعة"],
  "قادة": ["رابعة جامعة", "خامسة جامعة", "خريج"]
};
// اتحاد المراحل بترتيب السلم — بيستخدم بس لقطاع مش في العشرة (مش بيضيف خريج لوحده)
var STAGE_LADDER = ["أولى ابتدائي", "ثانية ابتدائي", "ثالثة ابتدائي", "رابعة ابتدائي", "خامسة ابتدائي", "سادسة ابتدائي", "أولى إعدادي", "ثانية إعدادي", "ثالثة إعدادي", "أولى ثانوي", "ثانية ثانوي", "ثالثة ثانوي", "أولى جامعة", "ثانية جامعة", "ثالثة جامعة", "رابعة جامعة", "خامسة جامعة", "خريج"];
var stageLadderFor = /* @__PURE__ */ __name((sec) => {
  const l = STAGE_BY_SECTOR[sectorKey(sec)];
  return l ? l.slice() : STAGE_LADDER.slice();
}, "stageLadderFor");
// السنة الدراسية الجارية: صف lk_year المفتوح (closed_at فاضي) — مش من تاريخ النهارده ولا ثابت
var currentYearRow = /* @__PURE__ */ __name(async (env) => {
  try {
    return await env.DB.prepare("SELECT label, starts, closed_at FROM lk_year WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1").first();
  } catch (e) {
    return null;
  }
}, "currentYearRow");
var stageLabelFromYear = /* @__PURE__ */ __name((row) => {
  const base = "\u0627\u0644\u0645\u0631\u062d\u0644\u0629 \u0627\u0644\u062f\u0631\u0627\u0633\u064a\u0629 (\u0627\u0644\u0645\u0646\u062a\u0647\u064a\u0629)";
  if (!row) return base;
  const m = /(\d{4})/.exec(String(row.label || "")) || /(\d{4})/.exec(String(row.starts || ""));
  return m ? "\u0627\u0644\u0645\u0631\u062d\u0644\u0629 \u0627\u0644\u062f\u0631\u0627\u0633\u064a\u0629 (\u0627\u0644\u0645\u0646\u062a\u0647\u064a\u0629 " + m[1] + ")" : base;
}, "stageLabelFromYear");
// ===== السنة الدراسية من غير ما نعتمد على قاعدة البيانات =====
// بنحفظ صف السنة المفتوحة في KV أول ما يتقرأ بنجاح، ولو قاعدة البيانات رفضت بنقرأ منه.
// ولو مفيش نسخة محفوظة، بنستخدم بداية السنة من الإعدادات (settings.yearStart) اللي في KV أصلاً.
var YEAR_KV_KEY = "year_open";
var SECTOR_ORDER = ["براعم", "أشبال", "زهرات", "كشافة", "مرشدات", "متقدم", "رائدات", "جوالة", "مساعدين قادة", "قادة"];
var yearRowCached = /* @__PURE__ */ __name(async (env) => {
  const row = await currentYearRow(env);
  if (row && (row.label || row.starts)) {
    try { await env.SCOUT_KV.put(YEAR_KV_KEY, JSON.stringify({ label: row.label || "", starts: row.starts || "", at: (/* @__PURE__ */ new Date()).toISOString() })); } catch (e) {}
    return row;
  }
  try {
    const raw = await env.SCOUT_KV.get(YEAR_KV_KEY);
    if (raw) {
      const k = JSON.parse(raw);
      if (k && (k.label || k.starts)) return { label: k.label || "", starts: k.starts || "", cached: true };
    }
  } catch (e) {}
  try {
    const st = await kvJson(env, "settings", {});
    if (st && st.yearStart) return { label: "", starts: String(st.yearStart), cached: true };
  } catch (e) {}
  return null;
}, "yearRowCached");
// قايمة القطاعات للتسجيل: القايمة الثابتة + أي قطاع موجود في البيانات، من غير أي استعلام على D1
var signupSectorList = /* @__PURE__ */ __name(async (env) => {
  const out = SECTOR_ORDER.slice();
  try {
    const raw = await env.SCOUT_KV.get("real_data");
    const d = raw ? JSON.parse(raw) : null;
    const set = {};
    (d && d.rows || []).forEach((r) => { if (r.s) set[r.s] = 1; });
    Object.keys(set).forEach((x) => { if (out.indexOf(x) < 0) out.push(x); });
  } catch (e) {}
  return out;
}, "signupSectorList");
// ===== تحقق واحد للتسجيل وتعديل الفرد: نفس القواعد على السيرفر =====
var NID_GOVS = { "01": 1, "02": 1, "03": 1, "04": 1, "11": 1, "12": 1, "13": 1, "14": 1, "15": 1, "16": 1, "17": 1, "18": 1, "19": 1, "21": 1, "22": 1, "23": 1, "24": 1, "25": 1, "26": 1, "27": 1, "28": 1, "29": 1, "31": 1, "32": 1, "33": 1, "34": 1, "35": 1, "88": 1 };
var nidDigits = /* @__PURE__ */ __name((v) => normDigits(v).replace(/\D/g, ""), "nidDigits");
var nidCheck = /* @__PURE__ */ __name((v) => {
  const s = nidDigits(v);
  if (s.length !== 14) return "الرقم القومي لازم ١٤ رقم بالظبط";
  const c = s[0];
  if (c !== "2" && c !== "3") return "الرقم القومي مش صحيح: خانة القرن لازم ٢ أو ٣";
  const yy = Number(s.slice(1, 3)), mm = Number(s.slice(3, 5)), dd = Number(s.slice(5, 7));
  if (mm < 1 || mm > 12) return "الرقم القومي مش صحيح: الشهر غلط";
  const year = (c === "2" ? 1900 : 2000) + yy;
  const dt = new Date(Date.UTC(year, mm - 1, dd));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== mm - 1 || dt.getUTCDate() !== dd) return "الرقم القومي مش صحيح: التاريخ اللي جواه مش موجود";
  if (!NID_GOVS[s.slice(7, 9)]) return "الرقم القومي مش صحيح: كود المحافظة غلط";
  return "";
}, "nidCheck");
var nidBirth = /* @__PURE__ */ __name((v) => {
  const s = nidDigits(v);
  if (s.length !== 14) return "";
  const year = (s[0] === "2" ? 1900 : 2000) + Number(s.slice(1, 3));
  return String(year) + "-" + s.slice(3, 5) + "-" + s.slice(5, 7);
}, "nidBirth");
var dateOk = /* @__PURE__ */ __name((v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}, "dateOk");
var nameCheck = /* @__PURE__ */ __name((v) => {
  const s = String(v || "").trim();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return "اكتب الاسم كلمتين على الأقل";
  if (s.length > 80) return "الاسم أقصى ٨٠ حرف";
  if (/\d/.test(s)) return "الاسم مش فيه أرقام";
  return "";
}, "nameCheck");
var phoneCheck = /* @__PURE__ */ __name((v) => {
  const s = nidDigits(v);
  if (!/^\d{10,15}$/.test(s)) return "التليفون لازم ١٠ أرقام على الأقل";
  return "";
}, "phoneCheck");
var stageAllowed = /* @__PURE__ */ __name((sec, stg) => {
  if (!stg) return false;
  if (stg === "خريج") return true;
  const list = STAGE_BY_SECTOR[sectorKey(sec)] || [];
  if (!list.length) return true;
  return arHas(list, stg);
}, "stageAllowed");
// المرحلة معروفة لو موجودة في سلم أي قطاع (الصفوف القديمة فيها مراحل بره سلم قطاعها، ودي بتتحفظ بتحذير مش بمنع)
var stageKnown = /* @__PURE__ */ __name((stg) => {
  const s = String(stg || "").trim();
  if (!s) return false;
  if (s === "خريج") return true;
  if (arHas(STAGE_LADDER, s)) return true;
  return Object.keys(STAGE_BY_SECTOR).some((k) => arHas(STAGE_BY_SECTOR[k], s));
}, "stageKnown");
// خطوة ٤: حالة الفرد. الصفوف القديمة اللي جاية من الشيت ملهاش حالة، وبتتعامل نشطة لحد ما تتغير.
var MEMBER_STATUS = ["نشط", "غير نشط"];
var MEMBER_STATUS_ALIAS = { "مجمد": "غير نشط", "محذوف": "غير نشط" };
async function freezeHitFor(env, key) {
  try {
    const raw = await kvRawGet(env, "freezes");
    const list = raw ? JSON.parse(raw) : [];
    const sec = String(key || "").split("|")[0];
    return list.find((f) => f.kind === "person" && f.target === key || (f.kind === "sector" || f.kind === "sheet") && f.target === sec || f.kind === "global") || null;
  } catch (e) {
    return null;
  }
}
var memberStatusOf = /* @__PURE__ */ __name((m) => {
  const s = String((m && m.status) || "").trim();
  const t = MEMBER_STATUS_ALIAS[s] || s;
  return MEMBER_STATUS.indexOf(t) >= 0 ? t : "نشط";
}, "memberStatusOf");
var signupCheck = /* @__PURE__ */ __name(async (env, d) => {
  const errs = {};
  const eName = nameCheck(d.name);
  if (eName) errs.name = eName;
  const eNid = nidCheck(d.nid);
  if (eNid) errs.nid = eNid;
  const ePhone = phoneCheck(d.phone);
  if (ePhone) errs.phone = ePhone;
  if (!dateOk(d.birth)) errs.birth = "اختار تاريخ الميلاد كامل: يوم وشهر وسنة";
  else if (!eNid && nidBirth(d.nid) !== d.birth) errs.birth = "تاريخ الميلاد مش مطابق للرقم القومي";
  const secs = await signupSectorList(env);
  if (!d.sector) errs.sector = "اختار القطاع";
  else if (secs.indexOf(d.sector) < 0) errs.sector = "القطاع مش من القايمة";
  else if (!d.stage) errs.stage = "اختار المرحلة";
  else if (!stageAllowed(d.sector, d.stage)) errs.stage = "المرحلة دي مش من قطاع " + d.sector;
  return errs;
}, "signupCheck");
var memberPatchCheck = /* @__PURE__ */ __name((patch) => {
  const errs = {};
  if (patch.name != null) { const e = nameCheck(patch.name); if (e) errs.name = e; }
  ["phone1", "phone2", "phone3"].forEach((k) => {
    if (patch[k] != null && String(patch[k]).trim()) { const e = phoneCheck(patch[k]); if (e) errs[k] = e; }
  });
  if (patch.stage != null) {
    const stg = String(patch.stage || "").trim();
    if (!stg) errs.stage = "المرحلة مطلوبة";
    else if (!Object.keys(STAGE_BY_SECTOR).some((s) => stageAllowed(s, stg))) errs.stage = "المرحلة دي مش من مراحل المجموعة";
  }
  return errs;
}, "memberPatchCheck");
/* G-3: طلبات التعديل من الأدوار المحدودة — قرار صاحب المشروع: قايمة طلبات جوه التطبيق،
   الاعتماد بيتطبق لوحده على كارت الفرد، وصاحب الطلب بيشوف الرد في الكارت. */
var REQ_FIELDS = ["name", "phone1", "phone2", "phone3", "nid", "birth", "school", "address", "area", "stage", "gender", "status"];
async function editReqLoad(env) { try { const v = await kvJson(env, "edit_requests", []); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
async function editReqSave(env, list) { return kvPut(env, "edit_requests", Array.isArray(list) ? list : []); }
var MEMBER_FIELDS = {
  name: { max: 80, check: /* @__PURE__ */ __name((v) => nameCheck(v), "check") },
  nid: { max: 20, perm: "nid", check: /* @__PURE__ */ __name((v) => (!String(v || "").trim() ? "" : nidCheck(v)), "check") },
  birth: { max: 20, perm: "nid" },
  status: { max: 20, check: /* @__PURE__ */ __name((v) => (MEMBER_STATUS.indexOf(String(v || "").trim()) >= 0 ? "" : "الحالة لازم تكون: نشط أو غير نشط"), "check") },
  gender: { max: 20 },
  birth_day: { max: 10 },
  birth_month: { max: 10 },
  birth_year: { max: 10 },
  stage_year: { max: 10 },
  hobbies: { max: 300 },
  school: { max: 120 },
  confessor: { max: 80 },
  area: { max: 80 },
  address: { max: 400 },
  location: { max: 400 },
  stage: { max: 20, check: /* @__PURE__ */ __name((v) => String(v || "").trim() ? "" : "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0645\u0637\u0644\u0648\u0628\u0629", "check") },
  phone1: { max: 15, perm: "nid", check: /* @__PURE__ */ __name((v) => !v || /^01\d{9}$/.test(String(v)) ? "" : "\u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0644\u0627\u0632\u0645 \u0661\u0661 \u0631\u0642\u0645 \u0648\u064A\u0628\u062F\u0623 \u0628\u0640\u0660\u0661", "check") },
  phone2: { max: 15, perm: "nid", check: /* @__PURE__ */ __name((v) => !v || /^01\d{9}$/.test(String(v)) ? "" : "\u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0644\u0627\u0632\u0645 \u0661\u0661 \u0631\u0642\u0645 \u0648\u064A\u0628\u062F\u0623 \u0628\u0640\u0660\u0661", "check") },
  phone3: { max: 15, perm: "nid", check: /* @__PURE__ */ __name((v) => !v || /^01\d{9}$/.test(String(v)) ? "" : "\u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0644\u0627\u0632\u0645 \u0661\u0661 \u0631\u0642\u0645 \u0648\u064A\u0628\u062F\u0623 \u0628\u0640\u0660\u0661", "check") },
  notes: { max: 200, perm: "notes" },
  sib_name: { max: 60 },
  has_sib: { max: 10 },
  req: { perm: "paid", check: /* @__PURE__ */ __name((v) => Number(v) >= 0 ? "" : "\u0627\u0644\u0645\u0628\u0644\u063A \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0635\u0641\u0631 \u0623\u0648 \u0623\u0643\u062A\u0631", "check") },
  fee_cat_id: { perm: "paid", check: /* @__PURE__ */ __name((v) => v === "" || v == null || Number(v) >= 0 ? "" : "\u0641\u0626\u0629 \u0633\u0639\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629", "check") },
  health: { max: 200, perm: "health" },
  p1: { max: 20, perm: "money", check: /* @__PURE__ */ __name((v) => (v === "" || v == null || (isFinite(Number(v)) && Number(v) >= 0) ? "" : "\u0627\u0644\u0645\u0628\u0644\u063A \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0635\u0641\u0631 \u0623\u0648 \u0623\u0643\u062A\u0631"), "check") },
  p2: { max: 20, perm: "money", check: /* @__PURE__ */ __name((v) => (v === "" || v == null || (isFinite(Number(v)) && Number(v) >= 0) ? "" : "\u0627\u0644\u0645\u0628\u0644\u063A \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0635\u0641\u0631 \u0623\u0648 \u0623\u0643\u062A\u0631"), "check") },
  p3: { max: 20, perm: "money", check: /* @__PURE__ */ __name((v) => (v === "" || v == null || (isFinite(Number(v)) && Number(v) >= 0) ? "" : "\u0627\u0644\u0645\u0628\u0644\u063A \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0635\u0641\u0631 \u0623\u0648 \u0623\u0643\u062A\u0631"), "check") }
};
var MEMBER_NUM_FIELDS = { req: 1, p1: 1, p2: 1, p3: 1 };
// D-25: مسار نقل القطاع — مسار واحد بيتنادى من الشاشة ومن الاستيراد
var transferMember = /* @__PURE__ */ __name(async (env, sess, o) => {
  const sectorNew = String(o.sector || "").trim().slice(0, 40);
  const stageNew = String(o.stage || "").trim().slice(0, 40);
  const reason = String(o.reason || "").trim().slice(0, 200);
  if (!sectorNew) return { error: "\u0644\u0627\u0632\u0645 \u062A\u062D\u062F\u062F \u0627\u0644\u0642\u0637\u0627\u0639 \u0627\u0644\u062C\u062F\u064A\u062F", code: 400 };
  if (!stageNew) return { error: "\u0644\u0627\u0632\u0645 \u062A\u062D\u062F\u062F \u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629", code: 400 };
  const listStages = STAGE_BY_SECTOR[sectorKey(sectorNew)] || [];
  if (!listStages.length) return { error: "\u0627\u0644\u0642\u0637\u0627\u0639 \u00AB" + sectorNew + "\u00BB \u0645\u0634 \u0645\u0639\u0631\u0648\u0641", code: 400, field: "sector" };
  if (!stageAllowed(sectorNew, stageNew)) return { error: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u00AB" + stageNew + "\u00BB \u0645\u0634 \u0645\u0646 \u0642\u0637\u0627\u0639 " + sectorNew, code: 400, field: "stage" };
  if (sess && !canWrite(sess, "edit")) return { error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0646\u0642\u0644 \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644", code: 403, need: "edit" };
  const mrow = o.id ? await env.DB.prepare("SELECT id, name, sector, stage FROM members WHERE id = ?").bind(Number(o.id)).first()
                    : await env.DB.prepare("SELECT id, name, sector, stage FROM members WHERE k = ?").bind(String(o.key || "")).first();
  if (!mrow) return { error: "\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", code: 404 };
  const fromSec = String(mrow.sector || ""), fromStage = String(mrow.stage || "");
  if (fromSec === sectorNew && fromStage === stageNew) return { error: "\u0627\u0644\u0641\u0631\u062F \u0623\u0635\u0644\u0627\u064B \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0642\u0637\u0627\u0639 \u0648\u0627\u0644\u0645\u0631\u062D\u0644\u0629", code: 400 };
  const tsT = (/* @__PURE__ */ new Date()).toISOString();
  await env.DB.prepare("UPDATE members SET sector = ?, stage = ?, updated_at = ? WHERE id = ?").bind(sectorNew, stageNew, tsT, Number(mrow.id)).run();
  await logEdit(env, { who: String(sess && sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), what: "\u0646\u0642\u0644 \u0642\u0637\u0627\u0639", target: String(mrow.name || mrow.id), field: "\u0627\u0644\u0642\u0637\u0627\u0639", note: "\u0645\u0646 " + fromSec + " \u2192 " + sectorNew + " \u00B7 \u0627\u0644\u0645\u0631\u062D\u0644\u0629 " + fromStage + " \u2192 " + stageNew + (reason ? " \u00B7 \u0627\u0644\u0633\u0628\u0628: " + reason : ""), before: fromSec, after: sectorNew });
  try { await cardDrop(env, Number(mrow.id)); } catch (e) {
  }
  return { ok: true, id: Number(mrow.id), from: { sector: fromSec, stage: fromStage }, to: { sector: sectorNew, stage: stageNew } };
}, "transferMember");

var applyMemberEdit = /* @__PURE__ */ __name(async (env, sess, ids, patch, actor, dry) => {
  const keys = Object.keys(patch || {});
  if (!keys.length) return { error: "\u0645\u0641\u064A\u0634 \u062D\u0642\u0644 \u0627\u062A\u0639\u062F\u0644", code: 400 };
  for (const k of keys) {
    const f = MEMBER_FIELDS[k];
    if (!f) return { error: "\u062D\u0642\u0644 \u0645\u0634 \u0645\u0633\u0645\u0648\u062D: " + k, code: 400 };
    if (f.perm && !canWrite(sess, f.perm)) return { error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u062A\u0639\u062F\u064A\u0644 \xAB" + k + "\xBB \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \xAB" + f.perm + "\xBB", code: 403 };
    const v = patch[k];
    if (v != null && String(v).length > (f.max || 200)) return { error: "\u0642\u064A\u0645\u0629 \u0637\u0648\u064A\u0644\u0629 \u0623\u0648\u064A \u0641\u064A \xAB" + k + "\xBB", code: 400 };
    if (f.check) {
      const e = f.check(v);
      if (e) return { error: e, code: 400 };
    }
  }
  const out = { ok: true, dry: !!dry, updated: 0, scanned: 0, changed: [] };
  const who = String(actor || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
  for (const id0 of ids) {
    const id = Number(id0);
    if (!id) continue;
    out.scanned++;
    const m = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
    if (!m) {
      out.changed.push({ id, skip: "\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" });
      continue;
    }
    const sets = [], binds = [], ch = [];
    for (const k of keys) {
      const before = m[k] == null ? "" : String(m[k]);
      const raw = patch[k];
      const rawV = k === "birth" ? birthNorm(raw) : raw;
      const after = MEMBER_NUM_FIELDS[k] ? String(Number(raw || 0)) : rawV == null ? "" : String(rawV);
      if (before === after) continue;
      sets.push(k + " = ?");
      binds.push(MEMBER_NUM_FIELDS[k] ? Number(raw || 0) : rawV);
      ch.push({ field: k, before, after });
    }
    if (!ch.length) continue;
    out.updated++;
    out.changed.push({ id, fields: ch });
    if (dry) continue;
    const ts = (/* @__PURE__ */ new Date()).toISOString();
    await env.DB.prepare("UPDATE members SET " + sets.join(", ") + ", updated_at = ? WHERE id = ?").bind(...binds, ts, id).run();
    for (const c of ch) {
            await logEdit(env, { who, what: "\u062A\u0639\u062F\u064A\u0644 \u0641\u0631\u062F", target: String(id), field: c.field, before: c.before, after: c.after });
    }
    await cardDrop(env, id);
  }
  return out;
}, "applyMemberEdit");
var gateOf = /* @__PURE__ */ __name((sess, p, method) => {
  const g = actFor(p, method, sess);
  if (g.act && !canSee(sess, g.act)) return 403;
  if (g.writeNeedsEdit && !canWrite(sess, g.act)) return 403;
  return 200;
}, "gateOf");
var stripRow = /* @__PURE__ */ __name((sess, r) => {
  const o = Object.assign({}, r);
  if (!canSee(sess, "nid")) {
    o.ph = "";
    o.p1 = "";
    o.p2 = "";
    o.p3 = "";
  }
  if (!canSee(sess, "health")) {
    delete o.h;
  }
  if (!canSee(sess, "paid")) {
    delete o.pd;
    delete o.rq;
    delete o.lf;
    /* ٩.٢.١: الأسماء الطويلة كانت بتتسرب لدور العرض (مبالغ كل فرد ودفعاته) */
    ["paid", "paid_n", "left_amt", "amount", "req", "req_sheet", "req_total", "req_left", "req_sub_left", "req_act_left", "req_rows", "camp_req", "overpaid", "extra", "extra_reason", "total_paid"].forEach((k) => {
      delete o[k];
    });
  }
  return o;
}, "stripRow");
var canAccounts = /* @__PURE__ */ __name((sess) => !!sess && (sess.kind === "master" || (sess.perms || {}).accounts === "edit"), "canAccounts");
// حساب القمة في الهيكل: الأدمن الرئيسي بالدخول الفاضي، أو حساب دوره هو أول دور في القايمة، أو دور أخد صلاحية «كلمة سر الأدمن» صريحة
var isTopAdmin = /* @__PURE__ */ __name(async (env, sess) => {
  if (!sess) return false;
  if (sess.kind === "master") return true;
  if (sess.kind !== "account") return false;
  if (lv(sess, "ownerpass") === "edit") return true;
  try {
    const st = await kvJson(env, "settings", {});
    const roles = (st && st.roles) || [];
    if (!roles.length || !sess.roleId) return false;
    return sess.roleId === roles[0].id;
  } catch (e) {
    return false;
  }
}, "isTopAdmin");
var xmlUnesc = /* @__PURE__ */ __name((v) => String(v == null ? "" : v).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&"), "xmlUnesc");
var xlsxSheets = /* @__PURE__ */ __name((u82) => {
  const files = unzipSync(u82);
  const dec = /* @__PURE__ */ __name((p) => files[p] ? strFromU8(files[p]) : "", "dec");
  const shared = [];
  const ss = dec("xl/sharedStrings.xml");
  String(ss).replace(/<si>([\s\S]*?)<\/si>/g, (m, inner) => {
    const parts = inner.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
    shared.push(xmlUnesc(parts.map((x2) => x2.replace(/<[^>]+>/g, "")).join("")));
    return m;
  });
  const rels = dec("xl/_rels/workbook.xml.rels");
  const relMap = {};
  String(rels).replace(/<Relationship[^>]*>/g, (tag) => {
    const id = (tag.match(/Id="([^"]+)"/) || [])[1];
    const tgt = (tag.match(/Target="([^"]+)"/) || [])[1];
    if (id && tgt) relMap[id] = tgt.replace(/^\.\//, "").replace(/^\/?xl\//, "");
    return tag;
  });
  const sheets = [];
  String(dec("xl/workbook.xml")).replace(/<sheet[^>]*>/g, (tag) => {
    const name = xmlUnesc((tag.match(/name="([^"]*)"/) || [])[1] || "");
    const rid = (tag.match(/r:id="([^"]+)"/) || [])[1] || "";
    const target = relMap[rid];
    if (!target) return tag;
    const xml = dec("xl/" + target);
    const rows = [];
    String(xml).replace(/<row[^>]*>([\s\S]*?)<\/row>/g, (rm, cells) => {
      const row = [];
      String(cells).replace(/<c([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g, (cm, attrs, body) => {
        const ref = (attrs.match(/r="([A-Z]+)\d+"/) || [])[1] || "";
        const col = ref ? Array.from(ref).reduce((a, ch) => a * 26 + (ch.charCodeAt(0) - 64), 0) - 1 : row.length;
        const t = (attrs.match(/t="([^"]+)"/) || [])[1] || "";
        let v = "";
        const b = body || "";
        if (t === "s") v = shared[Number((b.match(/<v>([\s\S]*?)<\/v>/) || [])[1])] || "";
        else if (t === "inlineStr") v = (b.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || "";
        else v = (b.match(/<v>([\s\S]*?)<\/v>/) || [])[1] || "";
        row[col] = xmlUnesc(v);
        return cm;
      });
      rows.push(row);
      return rm;
    });
    sheets.push({ name, rows });
    return tag;
  });
  return sheets;
}, "xlsxSheets");
var readCookie = /* @__PURE__ */ __name((req, name) => {
  const c = req.headers.get("cookie") || "";
  const hit = c.split(";").map((x2) => x2.trim()).find((x2) => x2.indexOf(name + "=") === 0);
  return hit ? hit.slice(name.length + 1) : "";
}, "readCookie");
var SIGNUP_HTML = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>حساب جديد — برنامج المجموعة</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#0f1b3d;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}
.box{width:100%;max-width:380px;padding:22px;background:#fff;color:#12203f;border-radius:18px;box-sizing:border-box}
h1{font-size:18px;margin:0 0 6px}p{font-size:13px;color:#5a6480;margin:0 0 14px}
label{display:block;font-size:12.5px;color:#5a6480;margin:10px 0 4px}
input,select,textarea{width:100%;padding:12px;border:1px solid #d5dae6;border-radius:12px;font-size:15px;box-sizing:border-box;font-family:inherit;background:#fff}
.row3{display:grid;grid-template-columns:1fr 1.3fr 1.1fr;gap:8px}
.row3 select{padding:12px 6px}
button{width:100%;margin-top:14px;padding:13px;border:0;border-radius:12px;background:#1c2f6b;color:#fff;font-size:15px;font-weight:600}
.err{color:#b42318;font-size:12.5px;margin-top:10px;min-height:16px}
.ok{background:#0E7A57;border-radius:12px;padding:14px;margin-top:12px;color:#fff;font-size:14px}.ferr{color:#b42318;font-size:12px;margin:5px 0 0;line-height:1.5}.bad{border-color:#b42318 !important;background:#fff6f5 !important}
code{display:block;background:#f3f5fa;color:#12203f;border-radius:10px;padding:10px;margin:6px 0;font-size:18px;letter-spacing:1px;text-align:center;font-weight:700}
a{color:#1c2f6b;font-size:13px}</style></head>
<body><div class="box" id="box">
<h1>حساب جديد</h1><p>اكتب بياناتك، وهنطلعلك اسم مستخدم وكلمة سر. الحساب بيشتغل بعد موافقة الأدمن.</p>
<label>الاسم بالكامل</label><input id="name" autocomplete="name" placeholder="الاسم الرباعي"><div class="ferr" id="e_name"></div>
<label>اسم المستخدم (إنجليزي)</label><input id="user" autocomplete="username" dir="ltr" placeholder="مثال: ahmed.ali"><div class="ferr" id="e_user"></div>
<label>الرقم القومي</label><input id="nid" inputmode="numeric" maxlength="14" placeholder="١٤ رقم"><div class="ferr" id="e_nid"></div>
<label>التليفون</label><input id="phone" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx"><div class="ferr" id="e_phone"></div>
<label>تاريخ الميلاد</label>
<div class="row3"><select id="bd"></select><select id="bm"></select><select id="by"></select></div><div class="ferr" id="e_birth"></div>
<label>القطاع</label><select id="sector"><option value="">اختار القطاع</option>{{SECTOR_OPTIONS}}</select><div class="ferr" id="e_sector"></div>
<label id="stageLbl">{{STAGELABEL}}</label><select id="stage" disabled><option value="">اختار القطاع الأول</option></select><div class="ferr" id="e_stage"></div>
<label>ملاحظات (اختياري)</label><textarea id="note" rows="2" placeholder="أي حاجة تحب تقولها"></textarea>
<button id="go">سجّل</button><div class="err" id="e"></div>
<div style="margin-top:12px;text-align:center"><a href="/login">عندك حساب؟ ادخل</a></div>
</div>
<script>
var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var GRAD='خريج';
var STAGE_LADDER_BY_SECTOR={{STAGE_JSON}};
var STAGE_FALLBACK={{LADDER_JSON}};
function fill(sel,items){sel.innerHTML='';items.forEach(function(v){var o=document.createElement('option');o.value=v;o.textContent=v;sel.appendChild(o);});}
(function(){
  var bd=document.getElementById('bd'),bm=document.getElementById('bm'),by=document.getElementById('by');
  var days=[];for(var d=1;d<=31;d++)days.push(String(d));
  fill(bd,['يوم'].concat(days));fill(bm,['شهر'].concat(MONTHS));
  var years=[];var now=new Date().getFullYear();
  for(var y=now-6;y>=1940;y--)years.push(String(y));
  fill(by,['سنة'].concat(years));
  bd.value='يوم';bm.value='شهر';by.value='سنة';
})();
function stageList(sec){
  // سلم ثابت واحد بييجي من السيرفر — مفيش مراحل مخترعة ولا مشتقة من البيانات
  return ((STAGE_LADDER_BY_SECTOR||{})[sec]||STAGE_FALLBACK||[]).slice();
}
// القطاعات والمراحل والسنة بتيجي مرسومة في الصفحة نفسها من السيرفر،
// فالاختيار بيشتغل حتى لو الطلب ده ما اشتغلش.
(function(){
  var sel=document.getElementById('sector');
  sel.onchange=function(){
    var st=document.getElementById('stage');
    var list=stageList(sel.value);
    if(!sel.value||!list.length){st.innerHTML='<option value="">اختار القطاع الأول</option>';st.disabled=true;return;}
    fill(st,['اختار المرحلة'].concat(list));st.disabled=false;
  };
})();
fetch('/api/sectors-public').then(function(r){return r.json();}).then(function(d){
  if(d&&d.stageLadder)STAGE_LADDER_BY_SECTOR=d.stageLadder;
  var lblEl=document.getElementById('stageLbl');if(lblEl&&d&&d.stageLabel)lblEl.textContent=d.stageLabel;
  var sel=document.getElementById('sector');
  (d.sectors||[]).forEach(function(s){if(!sel.querySelector('option[value="'+s.replace(/"/g,'')+'"]')){var o=document.createElement('option');o.value=s;o.textContent=s;sel.appendChild(o);}});
}).catch(function(){});
document.getElementById('go').onclick=async function(){
  var e=document.getElementById('e'); e.textContent='';
  var bd=document.getElementById('bd').value,bm=document.getElementById('bm').value,by=document.getElementById('by').value;
  if(bd==='يوم'||bm==='شهر'||by==='سنة'){e.textContent='اختار تاريخ الميلاد من يوم وشهر وسنة';return;}
  var mi=MONTHS.indexOf(bm)+1;
  var birth=by+'-'+('0'+mi).slice(-2)+'-'+('0'+bd).slice(-2);
  var stageEl=document.getElementById('stage');
  var b={user:document.getElementById('user').value,name:document.getElementById('name').value,nid:document.getElementById('nid').value,phone:document.getElementById('phone').value,
         birth:birth,sector:document.getElementById('sector').value,
         stage:stageEl.value,note:document.getElementById('note').value};
  var r=await fetch('/api/signup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});
  var j={}; try{j=await r.json();}catch(x){}
  if(!r.ok){
    var FIELDS=['user','name','nid','phone','birth','sector','stage'];
    FIELDS.forEach(function(k){var el=document.getElementById('e_'+k);if(el)el.textContent='';});
    ['user','name','nid','phone','bd','bm','by','sector','stage'].forEach(function(k){var inp=document.getElementById(k);if(inp)inp.classList.remove('bad');});
    var errs=j.errors||{},first=null;
    Object.keys(errs).forEach(function(k){
      var el=document.getElementById('e_'+k);
      if(el){el.textContent=errs[k];if(!first)first=el;}
      if(k==='birth'){['bd','bm','by'].forEach(function(x){var q=document.getElementById(x);if(q)q.classList.add('bad');});}
      else{var inp=document.getElementById(k);if(inp)inp.classList.add('bad');}
    });
    if(j.suggestion){var uf=document.getElementById('user');if(uf)uf.value=j.suggestion;}
    e.textContent=first?'':' '+(j.error||'مش قادر أسجّل');
    if(first&&first.scrollIntoView)first.scrollIntoView({block:'center'});
    return;
  }
  document.getElementById('box').innerHTML='<h1>حسابك اتعمل</h1>'+
    (j.pending?'<p>طلبك وصل وهو في انتظار موافقة '+(j.approver||'الإدارة')+'. احفظ البيانات دي، وهتستخدمها للدخول بعد ما يتفعّل.</p>':'<p>حسابك شغال. احفظ البيانات دي للدخول.</p>')+
    '<label>اسم المستخدم</label><code>'+j.user+'</code><label>كلمة السر</label><code>'+j.pass+'</code>'+
    '<div class="ok">صوّر الشاشة دي أو اكتبهم في مكان آمن — مش هتظهر تاني.</div>'+
    (j.verify&&j.verify.code?'<div style="margin-top:14px;border-top:1px solid #e7ebf3;padding-top:12px">'+
      '<label>تأكيد التليفون على واتساب (اختياري)</label>'+
      '<p style="font-size:12.5px;color:#5a6480;margin:4px 0 8px">ابعت الكود ده من واتساب رقمك على '+j.verify.number+' — أول ما يوصل، تليفونك بيتوثّق لوحده.</p>'+
      '<code>'+j.verify.code+'</code>'+
      '<a href="'+j.verify.link+'" target="_blank" rel="noopener" style="display:block;text-align:center;background:#25D366;color:#fff;border-radius:12px;padding:12px;margin-top:8px;font-weight:600;text-decoration:none">افتح واتساب وابعت الكود</a>'+
      '<div id="vf" style="margin-top:8px;font-size:12.5px;color:#5a6480">مستني التأكيد…</div></div>':'')+
    '<div style="margin-top:14px;text-align:center"><a href="/login">روح لشاشة الدخول</a></div>';
  if(j.verify&&j.verify.code){
    var triesV=0;
    var tV=setInterval(function(){
      triesV++;
      fetch('/api/verify/status?user='+encodeURIComponent(j.user)).then(function(r){return r.json();}).then(function(q){
        var d=document.getElementById('vf');
        if(q&&q.verified){clearInterval(tV);if(d){d.textContent='✓ التليفون اتأكد';d.style.color='#0E7A57';}}
      }).catch(function(){});
      if(triesV>60)clearInterval(tV);
    },5000);
  }
};
<\/script></body></html>`;
var LOGIN_HTML = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>\u062F\u062E\u0648\u0644 \u2014 \u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#0f1b3d;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center}
.box{width:100%;max-width:340px;padding:22px;background:#fff;color:#12203f;border-radius:18px;margin:16px}
h1{font-size:18px;margin:0 0 6px}p{font-size:13px;color:#5a6480;margin:0 0 14px}
input{width:100%;padding:13px;border:1px solid #d5dae6;border-radius:12px;font-size:16px;box-sizing:border-box}
button{width:100%;margin-top:12px;padding:13px;border:0;border-radius:12px;background:#1c2f6b;color:#fff;font-size:15px;font-weight:600}
.err{color:#b42318;font-size:12.5px;margin-top:10px;min-height:16px}</style></head>
<body><div class="box"><h1>\u0628\u0631\u0646\u0627\u0645\u062C \u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629</h1><p>\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C \u0645\u0642\u0641\u0648\u0644 \u2014 \u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631.</p>
<input id="u" type="text" placeholder="\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 (\u0633\u064A\u0628\u0647 \u0641\u0627\u0636\u064A \u0644\u0644\u0623\u062F\u0645\u0646)" autocomplete="username" style="margin-bottom:8px">
<input id="p" type="password" placeholder="\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631" autocomplete="current-password">
<button id="b">\u062F\u062E\u0648\u0644</button><div class="err" id="e"></div><div style="margin-top:12px;text-align:center"><a href="/signup" style="color:#1c2f6b;font-size:13px">\u0645\u0639\u0646\u062F\u0643\u0634 \u062D\u0633\u0627\u0628\u061F \u0633\u062C\u0651\u0644 \u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F</a><div style="margin-top:8px;color:#5a6480;font-size:12.5px">\u0628\u0639\u062F \u0627\u0644\u062F\u062E\u0648\u0644: \u062A\u063A\u064A\u064A\u0631 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0645\u0646 <a href="/account" style="color:#1c2f6b;font-size:12.5px">\u0634\u0627\u0634\u0629 \u0627\u0644\u062D\u0633\u0627\u0628</a></div> \u00B7 <a href="/forgot" style="color:#1c2f6b;font-size:13px">\u0646\u0633\u064A\u062A \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631</a></div></div>
<script>
document.getElementById('b').onclick=async function(){
  var v=document.getElementById('p').value;
  var us=document.getElementById('u').value.trim();
  var r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({user:us,pass:v})});
  if(r.ok){var jj={};try{jj=await r.json();}catch(e){}location.href=(jj&&jj.next)||'/';}else{var j={};try{j=await r.json();}catch(e){}document.getElementById('e').textContent=j.error||'\u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u0634 \u0645\u0638\u0628\u0648\u0637';}
};
document.getElementById('p').addEventListener('keydown',function(e){if(e.key==='Enter')document.getElementById('b').click();});
document.getElementById('u').addEventListener('keydown',function(e){if(e.key==='Enter')document.getElementById('p').focus();});
<\/script></body></html>`;
// ===== خريطة العلاقات: قراءة واحدة من sqlite_master + كاش في KV =====
// الجداول والعلاقات بتتقرأ من تعريف الجداول نفسه (DDL) بدل استعلامين لكل جدول،
// والعدد بيتحسب مرة كل ساعة ويتخزن، ففتح شاشة الخريطة مش بيكلف D1 كل مرة.
// ===== خريطة العلاقات: بتتحسب من النسخة الواحدة في KV، من غير أي قراءة من D1 =====
// العُقد = أقسام المستند نفسه، والعلاقات = الحقول اللي بتربط الأقسام، والأعداد من المستند.
const MAP_SKIP = [];
function mapNum(v) {
  try {
    const a = typeof v === "string" ? JSON.parse(v) : v;
    if (Array.isArray(a)) return a.length;
    if (a && typeof a === "object") return Object.keys(a).length;
    return 0;
  } catch (e) {
    return 0;
  }
}
async function mapGraph(env) {
  const doc = await docLoad(env);
  const kv = doc && doc.kv && typeof doc.kv === "object" ? doc.kv : {};
  // خريطة العلاقات بتعد النشطين بس — المحذوف بيظهر في الأرشيف.
  const mem = (Array.isArray(doc && doc.members) ? doc.members : []).filter(stKeep("money"));
  const sibN = mem.filter((m) => {
    const v = String((m && m.sib) || "").trim().toLowerCase();
    return v && v !== "no" && v !== "0" && v !== "false";
  }).length;
  const secN = new Set(mem.map((m) => String((m && m.sector) || "").trim()).filter(Boolean)).size;
  const stgN = new Set(mem.map((m) => String((m && m.stage) || "").trim()).filter(Boolean)).size;
  const books = Array.isArray(kv.cash) ? kv.cash : [];
  let cashEntries = 0;
  books.forEach((b) => { cashEntries += b && Array.isArray(b.entries) ? b.entries.length : 0; });
  let payN = Array.isArray(doc && doc.payments) ? doc.payments.length : 0;
  Object.keys(kv).forEach((k) => { if (k.indexOf("pay:") === 0) payN++; });
  const kvN = Object.keys(kv).filter((k) => k.indexOf("backup") !== 0).length;
  const counts = {
    members: mem.length,
    lk_sector: secN,
    lk_stage: stgN,
    sib: sibN,
    rel_payment: payN,
    rel_cash: cashEntries,
    cash_book: books.length,
    ledger: mapNum(kv.ledger),
    rel_attendance: mapNum(kv.att),
    rel_camp: mapNum(kv.camp),
    rel_account: mapNum(kv.accounts),
    doc_changes: Array.isArray(doc && doc.changes) ? doc.changes.length : 0,
    doc_kv: kvN,
    audit_log: mapNum(kv.audit_log)
  };
  const nodes = Object.keys(counts).map((id) => ({ id }));
  const edges = [];
  const seen = new Set();
  const addEdge = (from, to, col, kind) => {
    if (!(from in counts) || !(to in counts) || from === to) return;
    const k = from + "|" + to + "|" + col;
    if (seen.has(k)) return;
    seen.add(k);
    edges.push({ from, to, col, kind: kind || "col" });
  };
  addEdge("members", "lk_sector", "sector", "col");
  addEdge("members", "lk_stage", "stage", "col");
  addEdge("members", "sib", "sib", "col");
  addEdge("members", "rel_payment", "memberId", "fk");
  addEdge("rel_payment", "rel_cash", "amount", "fk");
  addEdge("rel_cash", "cash_book", "book", "fk");
  addEdge("rel_payment", "ledger", "entry", "fk");
  addEdge("members", "rel_attendance", "memberId", "fk");
  addEdge("members", "rel_camp", "memberId", "fk");
  addEdge("members", "rel_account", "name", "col");
  addEdge("members", "doc_changes", "memberId", "fk");
  addEdge("doc_changes", "doc_kv", "change", "col");
  addEdge("doc_kv", "audit_log", "audit_log", "col");
  addEdge("doc_kv", "cash_book", "cash", "col");
  addEdge("doc_kv", "rel_attendance", "att", "col");
  const chains = [
    { id: "pay", label: "الدفعة", note: "دفعة بتتسجل → الدفعات → حركة الخزنة → الخزنة", steps: ["members", "rel_payment", "rel_cash", "cash_book"] },
    { id: "log", label: "التعديل", note: "تعديل على عضو → سجل التغييرات → نسخة المفاتيح", steps: ["members", "doc_changes", "doc_kv"] },
    { id: "att", label: "الحضور", note: "حضور اجتماع → العضو", steps: ["members", "rel_attendance"] },
    { id: "money", label: "القيود", note: "دفعة → قيد مالي", steps: ["rel_payment", "ledger"] }
  ].filter((c) => c.steps.length > 1 && c.steps.every((s) => s in counts));
  return { nodes, edges, chains, counts };
}
async function mapCounts(env) {
  const g = await mapGraph(env);
  return g.counts;
}

// ===== أي خطأ من قاعدة البيانات بيتحول لصفحة مفهومة بدل 1101 =====
// أهم حالة: حد القراءة اليومي في الخطة المجانية، اللي كان بيخلي /map يرمي استثناء غير ملتقط.
function isDbLimit(e) {
  var m = String((e && e.message) || e || "");
  return m.indexOf("row read limit") >= 0;
}
/* كود قصير للخطأ: بيتطبع في اللوج وبيظهر للمستخدم، فأي حد يقول «كود ABC123» نلاقي السطر بالظبط */
function errorRef() {
  try {
    return (Date.now().toString(36).slice(-4) + Math.floor(Math.random() * 1296).toString(36)).toUpperCase();
  } catch (x) {
    return "ERR000";
  }
}
__name(errorRef, "errorRef");
function dbFailResponse(e, req) {
  var path = "";
  try { path = new URL(req.url).pathname; } catch (x) { path = ""; }
  var isApi = path.indexOf("/api/") === 0;
  /* ٨.٢.٢: كل خطأ بيتسجل سطر واحد مفهوم فيه الكود والمسار والسبب — قبل كده كان بيتبلع في صمت */
  var ref = errorRef();
  try {
    var kindL = isDbLimit(e) ? "db-limit" : "unexpected";
    var msgL = String((e && e.message) || e || "").replace(/\s+/g, " ").slice(0, 300);
    console.log("[error] " + JSON.stringify({
      ref,
      kind: kindL,
      method: String((req && req.method) || ""),
      path,
      msg: msgL,
      ts: (/* @__PURE__ */ new Date()).toISOString()
    }));
  } catch (x) {}
  var limit = isDbLimit(e);
  var isWrite = req && req.method && req.method !== "GET" && req.method !== "HEAD";
  var msg = limit
    ? (isWrite
      ? "مش قادر أحفظ التعديل: قاعدة البيانات وصلت حدها اليومي المجاني للقراءة، فالتعديل ده ماتسجلش خالص. الكتابة بترجع تشتغل بعد منتصف الليل UTC، يعني 2 بالليل بتوقيت القاهرة. أعد المحاولة بعدها."
      : "قاعدة البيانات وصلت الحد اليومي المجاني للقراءة، فالصفحة دي مش قادرة تجيب بياناتها دلوقتي. الحد بيرجع منتصف الليل UTC، يعني 2 بالليل بتوقيت القاهرة، وبعدها كل حاجة بترجع طبيعي من غير أي تصرف.")
    : "حصل خطأ غير متوقع في السيرفر والصفحة مش قادرة تكمل. جرّب تحديث الصفحة بعد شوية.";
  var code = limit ? 503 : 500;
  if (isApi) {
    return json({ error: msg, dbLimit: limit, writeBlocked: limit && isWrite, retryAfter: limit ? "midnight UTC (02:00 Cairo)" : "", ref, code }, code);
  }
  var title = limit ? "قاعدة البيانات وصلت حدها اليومي" : "حصل خطأ مؤقت";
  var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + title + '</title><style>'
    + 'html,body{margin:0;padding:0;background:#F4F6FB;font-family:system-ui,-apple-system,Tahoma,sans-serif;color:#141A2E}'
    + '.box{max-width:560px;margin:0 auto;padding:40px 22px 60px;text-align:center}'
    + '.ic{width:64px;height:64px;border-radius:20px;background:#FDECEC;color:#B42318;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:700;margin:24px auto 18px}'
    + 'h1{font-size:21px;margin:0 0 12px;line-height:1.6}'
    + 'p{font-size:15px;line-height:1.9;color:#3A435C;margin:0 0 22px}'
    + '.meta{font-size:13px;color:#6B7390;margin:0 0 26px}'
    + 'a.btn{display:inline-block;background:#16237C;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-size:15px;font-weight:600}'
    + 'a.lnk{display:inline-block;margin-top:16px;color:#16237C;font-size:14px;text-decoration:none}'
    + '</style></head><body><div class="box"><div class="ic">!</div><h1>' + title + '</h1><p>' + msg + '</p>'
    + '<p class="meta">الصفحة: ' + (path || "/") + ' · كود المشكلة: ' + ref + '</p>'
    + '<a class="btn" href="' + (path || "/") + '">جرّب تاني</a><br><a class="lnk" href="/">الرجوع للتطبيق</a></div></body></html>';
  return new Response(html, { status: code, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": limit ? "21600" : "60" } });
}
__name(isDbLimit, "isDbLimit");
__name(dbFailResponse, "dbFailResponse");

// ===== كاش قراءة في KV قدام الاستعلامات التقيلة =====
// الفكرة: نسخة واحدة من نتيجة كل قراءة تقيلة بتتحفظ في KV، ومفتاحها فيه رقم نسخة (ver).
// رقم النسخة بيتقرأ من صف واحد في D1 (cache_stamp) وبيتزوّد قبل وبعد أي طلب كتابة،
// فالنسخة القديمة عمرها ما بتتقدم بعد كتابة، حتى لو KV لسه مبيوصلش التحديث لكل الأماكن.
var FEE_PATHS = ["/api/summary", "/api/counts", "/api/card", "/api/member", "/api/members", "/api/members/csv", "/api/alarms", "/api/family", "/api/pay", "/api/pays", "/api/money", "/api/att/chain", "/api/search", "/api/report", "/api/camp", "/api/act", "/api/store", "/api/badges", "/api/doc/export"];
var CACHE_TTL = 3600;
var CACHE_PATHS = [
  "/api/summary", "/api/counts", "/api/alarms", "/api/pays", "/api/cash", "/api/money",
  "/api/att", "/api/badges", "/api/members", "/api/card", "/api/family", "/api/positions",
  "/api/structure", "/api/graph", "/api/report", "/api/store", "/api/settings", "/api/rules",
  "/api/year", "/api/years", "/api/camp", "/api/events", "/api/freeze", "/api/act"
];
var stampReady = false;
async function ensureStamp(env) {
  if (stampReady) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS cache_stamp(family TEXT PRIMARY KEY, ver INTEGER)").run();
    stampReady = true;
  } catch (e) {}
}
// بيرجع رقم النسخة الحالي، أو null لو قاعدة البيانات مش قادرة تقرأ (وساعتها مفيش كاش خالص)
async function stampVer(env) {
  await ensureStamp(env);
  try {
    const r = await env.DB.prepare("SELECT ver FROM cache_stamp WHERE family = 'all'").first();
    return r && r.ver != null ? String(r.ver) : "0";
  } catch (e) {
    return null;
  }
}
async function bumpStamp(env) {
  await ensureStamp(env);
  try {
    await env.DB.prepare("INSERT INTO cache_stamp(family, ver) VALUES('all', ?) ON CONFLICT(family) DO UPDATE SET ver = excluded.ver").bind(Date.now()).run();
  } catch (e) {}
}
// هوية الكاش: بتتحسب من الجلسة نفسها بعد ما الصلاحيات تتقرر، مش من وجود كوكي.
// مفيش جلسة صحيحة (كوكي غلط، جلسة خلصت، حد خرج، زائر) = مفيش كاش خالص.
// الصلاحيات الفعلية داخلة في الهوية، فأي تغيير في دور أو صلاحية بيعمل مفتاح جديد ومش بيقرا رد قديم.
async function cacheId(req, env) {
  let s = null;
  try { s = await getSession(req, env); } catch (e) { return null; }
  if (!s) return null;
  if (s.kind === "public") return null;
  if (s.temp) return null;
  if (s.kind === "master") return "master";
  const p = s.perms || {};
  const pk = Object.keys(p).sort().map((k) => k + "=" + p[k]).join("&");
  let ph = "";
  try { ph = String(await sha256hex("perms|" + pk)).slice(0, 12); } catch (e) { return null; }
  return String(s.uid || "") + "|" + String(s.roleId || "") + "|" + ph;
}
async function sigOf(req) {
  const c = req.headers.get("cookie") || req.headers.get("x-scout-session") || "";
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(c));
    return Array.from(new Uint8Array(buf)).slice(0, 6).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    return "anon";
  }
}
async function cacheGet(req, env, cid) {
  if (tablesMode(env)) return null;
  const u = new URL(req.url);
  if (CACHE_PATHS.indexOf(u.pathname) < 0) return null;
  const id = cid === void 0 ? await cacheId(req, env) : cid;
  if (!id) return null;
  if (u.searchParams.get("nocache") === "1") return null;
  const ver = await stampVer(env);
  if (ver == null) return null;
  const key = "c:" + ver + ":" + id + ":" + u.pathname + (u.search || "");
  try {
    const hit = await env.SCOUT_KV.get(key);
    if (hit) return new Response(hit, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-cache": "hit" } });
  } catch (e) {}
  return null;
}
async function cachePut(req, env, res, cid) {
  if (tablesMode(env)) return;
  const u = new URL(req.url);
  if (CACHE_PATHS.indexOf(u.pathname) < 0) return;
  const id = cid === void 0 ? await cacheId(req, env) : cid;
  if (!id) return;
  if (u.searchParams.get("nocache") === "1") return;
  if (!res || res.status !== 200) return;
  const ct = res.headers.get("content-type") || "";
  if (ct.indexOf("json") < 0) return;
  await lastGoodPut(req, env, res, id);
  const ver = await stampVer(env);
  if (ver == null) return;
  try {
    const body = await res.clone().text();
    if (!body || body.length > 300000) return;
    const key = "c:" + ver + ":" + id + ":" + u.pathname + (u.search || "");
    await env.SCOUT_KV.put(key, body, { expirationTtl: CACHE_TTL });
  } catch (e) {}
}
// ===== آخر نسخة سليمة =====
// كل رد JSON ناجح بيتحفظ نسخة دايمة (30 يوم) تحت last:<sig>:<path>?<query> مع وقت الحفظ.
// لو قاعدة البيانات رفضت القراءة، بنقدم النسخة دي ومعاها وقتها في هيدر، والصفحة بتعرض شريط.
// الفلوس والحضور مستثنيين: الكتابة لسه شغالة وقت العطل، فنسخة محفوظة ممكن تكون أقدم من تعديل حصل،
// ومينفعش حد يبني قرار على رقم مالي قديم. الشاشات دي بتقف برسالة صريحة بدل نسخة قديمة.
var STALE_BLOCKED = ["/api/summary", "/api/counts", "/api/alarms", "/api/pays", "/api/cash", "/api/money", "/api/att", "/api/badges", "/api/members", "/api/card", "/api/report"];
function normSearch(search) {
  var q = String(search || "");
  if (!q) return "";
  var parts = q.replace(/^\?/, "").split("&").filter(function (x) { return x && x !== "stale=1" && x !== "nocache=1"; });
  return parts.length ? "?" + parts.join("&") : "";
}
function lastKey(path, search, sig) { return "last:" + sig + ":" + path + normSearch(search); }
async function lastGoodPut(req, env, res, cid) {
  const u = new URL(req.url);
  if (CACHE_PATHS.indexOf(u.pathname) < 0) return;
  const ct = res.headers.get("content-type") || "";
  if (res.status !== 200 || ct.indexOf("json") < 0) return;
  const id = cid === void 0 ? await cacheId(req, env) : cid;
  if (!id) return;
  try {
    const body = await res.clone().text();
    if (!body || body.length > 300000) return;
    await env.SCOUT_KV.put(lastKey(u.pathname, u.search, id), JSON.stringify({ at: (/* @__PURE__ */ new Date()).toISOString(), body }), { expirationTtl: 2592000 });
  } catch (e) {}
}
async function lastGoodGet(req, env) {
  const u = new URL(req.url);
  if (STALE_BLOCKED.indexOf(u.pathname) >= 0) return null;
  const id = await cacheId(req, env);
  if (!id) return null;
  try {
    const raw = await env.SCOUT_KV.get(lastKey(u.pathname, u.search, id));
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || !o.body) return null;
    return o;
  } catch (e) {
    return null;
  }
}
function staleResponse(o) {
  return new Response(o.body, { status: 200, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-cache": "stale",
    "x-data-stale": "1",
    "x-data-saved-at": String(o.at || "")
  } });
}
// ===== عدّاد الصفوف المقروءة من D1 لكل طلب =====
var dbSeen = /* @__PURE__ */ new WeakSet();
function instrumentDb(env) {
  try {
    if (!env || !env.DB || dbSeen.has(env.DB)) return env;
    dbSeen.add(env.DB);
    const meta = { rows: 0, q: 0 };
    const addMeta = (r) => { try { if (r && r.meta && r.meta.rows_read != null) meta.rows += Number(r.meta.rows_read); } catch (e) {} meta.q++; };
    const wrapStmt = (stmt) => new Proxy(stmt, {
      get(t, prop) {
        if (prop === "all" || prop === "first" || prop === "run" || prop === "raw") {
          return async (...a) => { const r = await t[prop](...a); addMeta(r); return r; };
        }
        if (prop === "bind") return (...a) => wrapStmt(t.bind(...a));
        const v = t[prop];
        return typeof v === "function" ? v.bind(t) : v;
      }
    });
    const DB = new Proxy(env.DB, {
      get(t, prop) {
        if (prop === "prepare") return (sql) => wrapStmt(t.prepare(sql));
        if (prop === "batch") return async (stmts) => { const r = await t.batch(stmts); (r || []).forEach(addMeta); return r; };
        const v = t[prop];
        return typeof v === "function" ? v.bind(t) : v;
      }
    });
    const env2 = Object.create(env);
    env2.DB = DB;
    env2.__dbMeta = meta;
    return env2;
  } catch (e) {
    return env;
  }
}
function withHeaders(res, extra) {
  const h = new Headers(res.headers);
  if (typeof res.headers.getSetCookie === "function") {
    const cs = res.headers.getSetCookie();
    if (cs && cs.length) { h.delete("set-cookie"); cs.forEach((c) => h.append("set-cookie", c)); }
  }
  Object.keys(extra).forEach((k) => { if (extra[k] != null) h.set(k, extra[k]); });
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
// ===== المستند الواحد في KV: كل الشاشات الأساسية بتقرأ وتكتب من هنا =====
// مفيش أي قراءة من D1 على مسار الطلب. الكتابة بتعدل المستند وترجع تكتبه، فالتعديل بيثبت
// وبيبان في الشاشة اللي بعدها. مفتاح واحد: db_v1.
var DOC_KEY = "db_v1";
/* كاش المستند في الذاكرة: قراءة المستند (١ ميجا وأكتر) وJSON.parse كانت بتتعمل مع كل طلب،
   فـ/api/counts لوحده كان بياخد ثواني. الكاش قصير (٢ ثانية) وبيتلغى مع أي كتابة. */
var DOC_MEM = { env: null, at: 0, doc: null };
var DOC_MEM_MS = 2000;
function docMemDrop() { DOC_MEM.env = null; DOC_MEM.doc = null; DOC_MEM.at = 0; }
async function docLoad(env) {
  if (tablesMode(env)) { try { const __d = await tblDocLoad(env); __d.__loaded = true; return __d; } catch (e) {} }
  const __now = Date.now();
  if (DOC_MEM.doc && DOC_MEM.env === env && (__now - DOC_MEM.at) < DOC_MEM_MS) return DOC_MEM.doc;
  try {
    const raw = await env.SCOUT_KV.get(DOC_KEY);
    if (raw) { const __p = JSON.parse(raw); DOC_MEM.env = env; DOC_MEM.doc = __p; DOC_MEM.at = __now; return __p; }
  } catch (e) {}
  const rd = await env.SCOUT_KV.get("real_data");
  const d = rd ? JSON.parse(rd) : { rows: [] };
  const members = (d.rows || []).map((r, i) => ({
    id: i + 1,
    k: r.k || (r.s || "") + "|" + (r.n || ""),
    sector: r.s || "",
    roster_no: r.n || 0,
    sheet_row: r.n || 0,
    name: r.name || "",
    stage: r.st || "",
    ps: r.ps || "",
    phone1: r.ph || "",
    birth: String(r.bd || r.birth || "").trim(),
    nid: nidDigits(r.nid || ""),
    sib: r.sib || "",
    sib_name: r.sibn || "",
    sib_sector: r.sibs || "",
    p1: Number(r.p1 || 0), p2: Number(r.p2 || 0), p3: Number(r.p3 || 0),
    sheet_paid: Number(r.pd || 0),
    lf: Number(r.lf || 0),
    req: Number(r.rq || 0),
    health: r.h || "",
    notes: r.nt || ""
  }));
  const doc = { v: 1, season: d.season || "", source: d.source || "", members, payments: [], seq: 1000, updated_at: (/* @__PURE__ */ new Date()).toISOString() };
  try { await env.SCOUT_KV.put(DOC_KEY, JSON.stringify(doc)); } catch (e) {}
  DOC_MEM.env = env; DOC_MEM.doc = doc; DOC_MEM.at = Date.now();
  return doc;
}
async function docSave(env, doc) {
  doc.updated_at = (/* @__PURE__ */ new Date()).toISOString();
  if (tablesMode(env)) {
    // حفظ المستند بيمس أكتر من جدول (دفعة + سطر خزنة + رصيد الفرد + الحضور ...).
    // بنلفّه في معاملة واحدة: يا كله يتحفظ يا مفيش حاجة، وأي غلط يطلع للطلب عشان يقول فشل
    // بدل ما يسيب نصف الحفظ ويقول «تم».
    const run = () => tblDocSave(env, doc);
    if (typeof env.__withTx === "function") await env.__withTx(run);
    else await run();
    return;
  }
  await env.SCOUT_KV.put(DOC_KEY, JSON.stringify(doc));
  DOC_MEM.env = env; DOC_MEM.doc = doc; DOC_MEM.at = Date.now();
}

var extraColsDone = false;
var ensureExtraCols = /* @__PURE__ */ __name(async (env) => {
  if (extraColsDone) return;
  extraColsDone = true;
  try {
    await env.DB.prepare("ALTER TABLE rel_payment ADD COLUMN IF NOT EXISTS extra boolean NOT NULL DEFAULT false").run();
  } catch (e) {
  }
  try {
    await env.DB.prepare("ALTER TABLE rel_payment ADD COLUMN IF NOT EXISTS extra_reason text DEFAULT ''").run();
  } catch (e) {
  }
}, "ensureExtraCols");

// ===== وضع الجداول: الشاشات بتقرا من الجداول العلائقية بدل صف JSON واحد =====
// env.DATA_MODE = "tables" بيشغل القراءة من الجداول، وأي قيمة تانية (أو مفيش) بيرجع للمستند.
// الشكل اللي بيرجع هو نفس شكل المستند بالظبط، فكل الشاشات بتكمل من غير أي تغيير.
async function tableDoc(env) {
  await ensureExtraCols(env);
  const out = { v: 2, season: "", source: "tables", members: [], payments: [], seq: 1000, updated_at: (/* @__PURE__ */ new Date()).toISOString() };
  try {
    const rm = await env.DB.prepare("SELECT id, k, name, sector, stage, group_id, roster_no, sheet_row, ps, phone1, phone2, phone3, birth, nid, sib, sib_name, sib_sector, fee_cat_id, p1, p2, p3, sheet_paid, lf, paid, req, left_amt, health, notes, status, updated_at FROM members").all();
    const NUMF = ["p1", "p2", "p3", "sheet_paid", "lf", "paid", "req", "left_amt"];
    out.members = (rm.results || []).map((r) => {
      const o = Object.assign({}, r, { id: Number(r.id) });
      NUMF.forEach((k2) => { o[k2] = Number(r[k2] || 0); });
      return o;
    });
  } catch (e) {}
  try {
    const rp = await env.DB.prepare("SELECT id, member_id, amount, voided, ts, receipt, kind, camp_id, camp_key, extra, extra_reason FROM rel_payment").all();
    out.payments = (rp.results || []).map((p) => ({
      id: Number(p.id), memberId: Number(p.member_id), amount: Number(p.amount || 0),
      extra: p.extra === true || String(p.extra) === "true" || String(p.extra) === "1", extra_reason: p.extra_reason || "",
      voided: p.voided === true || String(p.voided == null ? "" : p.voided) === "1" || String(p.voided) === "true",
      ts: p.ts, receipt: p.receipt, kind: p.kind, camp_id: p.camp_id, campId: p.camp_key || (p.camp_id == null ? "" : String(p.camp_id))
    }));
  } catch (e) {}
  try {
    const rc = await env.DB.prepare("SELECT r.member_id, r.camp_id, c.name AS camp_name, c.price AS camp_price FROM rel_camp_reg r LEFT JOIN rel_camp c ON c.id = r.camp_id").all();
    const by = {};
    (rc.results || []).forEach((x) => {
      const id = Number(x.member_id);
      by[id] = by[id] || [];
      by[id].push({ id: x.camp_id, name: x.camp_name || "", amount: Number(x.camp_price || 0) });
    });
    out.members.forEach((m) => { if (by[m.id]) m.camp_charges = by[m.id]; });
  } catch (e) {}
  return out;
}
async function dataDoc(env) {
  return String((env && env.DATA_MODE) || "kv").toLowerCase() === "tables" ? tableDoc(env) : docLoad(env);
}
// ===== مرآة المستند: أي كتابة على أي مفتاح KV بتتحفظ جوه المستند وبتتسجل في سجل التغييرات =====
var MIR = { actor: "app" };
// مفاتيح داخلية البرنامج بيكتبها لوحده (عداد الزيارات، سجل الدخول، فهرس النسخ، سجل التدقيق القديم).
// مش تعديلات بيعملها حد، فمش بتتحفظ في المستند ولا بتظهر كـ«تعديل إعداد» في سجل التعديلات.
var MIR_INTERNAL = ["visits", "logins", "backups", "audit_log"];
function mirSkip(k) {
  if (k === DOC_KEY || k === "real_data" || k === "sessions") return true;
  if (MIR_INTERNAL.indexOf(k) >= 0) return true;
  if (k.indexOf("backup:") === 0) return true;
  if (k.indexOf("auth:") === 0) return true;
  if (k.indexOf("c:") === 0 || k.indexOf("last:") === 0 || k.indexOf("map:") === 0) return true;
  return false;
}
function mirBrief(v) {
  if (v === void 0 || v === null) return "";
  var t = typeof v === "string" ? v : JSON.stringify(v);
  if (t == null) return "";
  return t.length <= 400 ? t : ("تغيّر " + t.length + " بايت");
}
function kvMirrorEnv(env0) {
  var st = { loaded: false, doc: null };
  async function load() {
    if (st.loaded) return st.doc;
    st.loaded = true;
    try {
      var raw = await env0.SCOUT_KV.get(DOC_KEY);
      if (raw) st.doc = JSON.parse(raw);
    } catch (e) { st.doc = null; }
    return st.doc;
  }
  var kv = {
    get: function (k, o) { return env0.SCOUT_KV.get(k, o); },
    delete: function (k) { return env0.SCOUT_KV.delete(k); },
    list: function (o) { return env0.SCOUT_KV.list(o); },
    put: async function (k, v, o) {
      var r = await env0.SCOUT_KV.put(k, v, o);
      docMemDrop();
      if (!mirSkip(k)) {
        try {
          var doc = await load();
          if (doc) {
            doc.kv = doc.kv || {};
            var before = mirBrief(doc.kv[k]);
            var parsed = null;
            try { parsed = JSON.parse(v); } catch (e) { parsed = String(v); }
            doc.kv[k] = parsed;
            docLog(doc, { at: (/* @__PURE__ */ new Date()).toISOString(), actor: MIR.actor, kind: "kv", field: k, before: before, after: mirBrief(parsed) });
            doc.updated_at = (/* @__PURE__ */ new Date()).toISOString();
            await env0.SCOUT_KV.put(DOC_KEY, JSON.stringify(doc));
          }
        } catch (e) {}
      }
      return r;
    }
  };
  return new Proxy(env0, { get: function (t, prop) { return prop === "SCOUT_KV" ? kv : t[prop]; } });
}
// المدفوع = قيمة الشيت (اللي اتستوردت) + أي دفعة اتسجلت من التطبيق.
// كده الرقم الحالي هو رقم الشيت بالظبط، والدفعات الجديدة بتزيد فوقه، ولما يتدمج سجل D1
// القديم بيتحط في الدفعات بس من غير ما يتحسب مرتين.
function docAppPaid(doc, m) {
  let t = 0;
  (doc && doc.payments || []).forEach((p) => { if (!p.voided && p.memberId === m.id) t += Number(p.amount || 0); });
  return t;
}
function docCampCharge(m) { return (Array.isArray(m.camp_charges) ? m.camp_charges : []).reduce((a, c) => a + Number(c.amount || 0), 0); }
function docReq(m) { const f = feeReqOf(m); return (f == null ? 0 : f) + docCampCharge(m); }
async function campCharge(env, a, key, op, actor, amt) {
  const doc = await docLoad(env);
  const m = doc.members.find((x) => x.k === key);
  if (!m) return;
  let price = amt != null ? amt : (a && a.price != null && Number(a.price) > 0 ? a.price : null);
  if (price == null) { try { const rc = await kvJson(env, "camp", null); price = rc ? Number(rc.price || 1800) : 1800; } catch (e) { price = 1800; } }
  m.camp_charges = Array.isArray(m.camp_charges) ? m.camp_charges : [];
  const cur = m.camp_charges.find((c) => String(c.id) === String(a.id)) || null;
  const oldAmt = cur ? Number(cur.amount || 0) : null;
  if (op === "add" && !cur) m.camp_charges.push({ id: a.id, name: a.name, amount: Number(price || 0) });
  else if (op === "del" && cur) { m.camp_charges = m.camp_charges.filter((c) => c.id !== a.id); doc.__del = true; }
  // set: بيغير المبلغ لو التسجيل موجود، ولو الفرد متسجل من غير مبلغ بيكتبله واحد — مش بينجح من غير ما يعمل حاجة
  else if (op === "set") {
    if (cur) cur.amount = Number(price || 0);
    else m.camp_charges.push({ id: a.id, name: a.name, amount: Number(price || 0) });
  }
  else return;
  docLog(doc, { at: (new Date()).toISOString(), actor, kind: "campcharge", memberId: m.id, member: m.name, field: "مطلوب المعسكر", before: op === "set" ? String(oldAmt) : "", after: op === "set" ? String(price) : (op === "add" ? "+" : "-") + String(price) + " " + a.name, note: op === "set" ? "تغيير سعر الفرد في المعسكر" : "تسجيل في معسكر" });
  await docSave(env, doc);
}
// سعر المعسكر لكل فرد: المبلغ المسجّل في تسجيله هو سعره، مفيش سعر واحد للكل.
// اللي اتسجل ومفيش له مبلغ مسجّل بيتحسب بسعر المعسكر الافتراضي، وعدده بيطلع في «بدون سعر»
// عشان الشاشة تقول الحقيقة بدل ما تختفي في الإجمالي.
function docCampAmt(m, actId) {
  const list = Array.isArray(m && m.camp_charges) ? m.camp_charges : [];
  const hit = list.find((c) => String(c.id) === String(actId));
  return hit ? Number(hit.amount || 0) : null;
}
// الحالات: كل نشاط بيعرّف حالاته هو (اسم + سعر)، والفرد بيتحط على حالة، وسعره بييجي منها.
// مفيش سعر بيتكتب لفرد لوحده. المطلوب = مجموع (سعر الحالة × عدد اللي عليها).
function campCasesOf(act) {
  return (Array.isArray(act && act.cases) ? act.cases : []).filter((c) => c && c.id != null && String(c.id) !== "").map((c) => ({ id: String(c.id), name: String(c.name || ""), price: Number(c.price || 0) }));
}
function campTiersOf(doc, act, defPrice) {
  const regs = Array.isArray(act && act.regs) ? act.regs.slice() : [];
  const byKey = {};
  (doc && doc.members ? doc.members : []).forEach((m) => { byKey[m.k] = m; });
  const cs = campCasesOf(act);
  const caseOf = (act && act.caseOf) || {};
  const map = {};
  const items = [];
  let total = 0, noRow = 0, noCase = 0, noPrice = 0;
  if (!cs.length) {
    // نشاط لسه مفيش فيه حالات: السعر المسجّل على تسجيل الفرد، وإلا السعر الافتراضي للنشاط
    regs.forEach((k) => {
      const m = byKey[k];
      if (!m) noRow++;
      const rec = m ? docCampAmt(m, act.id) : null;
      const isSet = rec != null;
      const amt = isSet ? rec : Number(defPrice || 0);
      if (!isSet) noPrice++;
      const kk = String(amt);
      if (!map[kk]) map[kk] = { amount: amt, count: 0 };
      map[kk].count++;
      total += amt;
      items.push({ k: k, amount: amt, set: isSet, caseId: null, caseName: "" });
    });
    const tiers = Object.keys(map).map((k) => map[k]).sort((a, b) => a.amount - b.amount);
    return { id: String(act && act.id || ""), regs: regs.length, has_cases: false, cases: [], no_case: 0, no_price: noPrice, no_row: noRow, total, tiers, items };
  }
  const byCase = {};
  cs.forEach((c) => { byCase[c.id] = 0; });
  regs.forEach((k) => {
    const m = byKey[k];
    if (!m) noRow++;
    const cid = String(caseOf[k] || "");
    const c = cs.find((x) => x.id === cid) || null;
    if (!c) { noCase++; items.push({ k: k, amount: null, set: false, caseId: null, caseName: "" }); return; }
    byCase[c.id] = (byCase[c.id] || 0) + 1;
    total += c.price;
    const kk = String(c.price);
    if (!map[kk]) map[kk] = { amount: c.price, count: 0 };
    map[kk].count++;
    items.push({ k: k, amount: c.price, set: true, caseId: c.id, caseName: c.name });
  });
  const casesOut = cs.map((c) => ({ id: c.id, name: c.name, price: c.price, count: byCase[c.id] || 0, sum: c.price * (byCase[c.id] || 0) }));
  const tiers = Object.keys(map).map((k) => map[k]).sort((a, b) => a.amount - b.amount);
  return { id: String(act && act.id || ""), regs: regs.length, has_cases: true, cases: casesOut, no_case: noCase, no_price: 0, no_row: noRow, total, tiers, items };
}
// D1/D3: rows for "required amount" - one row for the year's subscription, one per registered activity.
// Subscription and camp stay separate entities: no row overwrites another, and the year lives on the row
// so any unpaid past year stays visible and renewal is automatic.
function docReqRows(m, doc) {
  const year = String((doc && doc.season) || (/* @__PURE__ */ new Date()).getFullYear());
  const rows = [];
  let paidLeft = docPaid(m, doc);
  const take = (amt) => { const p = Math.min(Math.max(paidLeft, 0), amt); paidLeft -= p; return p; };
  const feeR = feeReqOf(m);
  const sub = feeR == null ? 0 : feeR;
  if (sub > 0) rows.push({ kind: "sub", year: year, label: "\u0627\u0634\u062a\u0631\u0627\u0643 \u0633\u0646\u0648\u064a " + year, amount: sub, paid: take(sub) });
  (Array.isArray(m.camp_charges) ? m.camp_charges : []).forEach((c) => {
    const amt = Number(c.amount || 0);
    if (amt > 0) rows.push({ kind: "act", id: c.id, year: year, label: String(c.name || "\u0646\u0634\u0627\u0637"), amount: amt, paid: take(amt) });
  });
  rows.forEach((r) => { r.left = Math.max(0, Math.round((r.amount - r.paid) * 100) / 100); });
  const sum = (arr, f) => arr.reduce((a, r) => a + Number(r[f] || 0), 0);
  const subRows = rows.filter((r) => r.kind === "sub");
  const actRows = rows.filter((r) => r.kind !== "sub");
  return { year: year, rows: rows, total: sum(rows, "amount"), paid_total: sum(rows, "paid"),
    left_total: sum(rows, "left"), sub_left: sum(subRows, "left"), act_left: sum(actRows, "left"),
    has_act: actRows.length > 0 };
}
function docPaid(m, doc) { return Number(m.sheet_paid || 0) + docAppPaid(doc, m); }
function docLeft(m, doc) { const l = docReq(m) - docPaid(m, doc); return l > 0 ? l : 0; }
function docRowOut(m, doc) {
  return { k: m.k, s: m.sector, n: m.roster_no, name: m.name, st: m.stage, ps: m.ps, ph: m.phone1,
    sib: m.sib, sibn: m.sib_name, sibs: m.sib_sector,
    p1: m.p1, p2: m.p2, p3: m.p3, pd: docPaid(m, doc), lf: m.lf, rq: docReq(m), h: m.health, nt: m.notes };
}
function docMemberOut(m, doc) {
  return { id: m.id, sector: m.sector, roster_no: m.roster_no, sheet_row: m.sheet_row, name: m.name, stage: m.stage,
    gender: m.gender || "", school: m.school || "", confessor: m.confessor || "", area: m.area || "",
    address: m.address || "", location: m.location || "",
    birth_day: m.birth_day || "", birth_month: m.birth_month || "", birth_year: m.birth_year || "", stage_year: m.stage_year || "",
    hobbies: m.hobbies || "",
    phone1: m.phone1, birth: m.birth || "", notes: m.notes || "", p1: m.p1, p2: m.p2, p3: m.p3, paid: docPaid(m, doc), req: docReq(m), camp_req: docCampCharge(m), left_amt: docLeft(m, doc), sheet_paid: m.sheet_paid,
    overpaid: docReq(m) > 0 ? Math.max(0, Number((docPaid(m, doc) - docReq(m)).toFixed(2))) : 0,
    req_rows: docReqRows(m, doc).rows, req_year: docReqRows(m, doc).year, req_total: docReqRows(m, doc).total,
    req_left: docReqRows(m, doc).left_total, req_sub_left: docReqRows(m, doc).sub_left, req_act_left: docReqRows(m, doc).act_left,
    req_has_act: docReqRows(m, doc).has_act };
}
// أسرة الفرد: الإخوات المسجلين بنفس اسم الأخ أو بنفس المفتاح المربوط.
function famList(m, doc) {
  const out = [];
  const seen = {};
  const sibName = String(m.sib_name || "").trim();
  const push = (x) => {
    if (!x || x.k === m.k || seen[x.k]) return;
    seen[x.k] = 1;
    out.push({ id: x.id, key: x.k, name: x.name, sector: x.sector, stage: x.stage, roster_no: x.roster_no });
  };
  (doc && doc.members || []).forEach((x) => {
    if (sibName && (x.name || "").indexOf(sibName) === 0) push(x);
    else if (m.sib && x.k === m.sib) push(x);
  });
  return out.slice(0, 20);
}
function docSectorAgg(list, doc) {
  const by = {};
  list.forEach((m) => {
    const k = m.sector || "";
    by[k] = by[k] || { sector: k, n: 0, paid: 0, req: 0, left_amt: 0, paid_n: 0, undefined: 0, exempt: 0 };
    const o = by[k];
    o.n++; o.paid += docPaid(m, doc); o.req += docReq(m); o.left_amt += docLeft(m, doc);
    if (feeExempt(m)) o.exempt++;
    else if (!feeDefined(m)) o.undefined++;
    if (docPaid(m, doc) > 0) o.paid_n++;
  });
  return Object.keys(by).map((k) => by[k]);
}
// سجل تغييرات ملحق (append-only) جوه المستند نفسه: مين عدّل، الحقل، القيمة قبل وبعد، وامتى.
// القيمة الأصلية اللي جت من الشيت بتتحفظ في m.orig أول مرة الحقل يتعدل، فمفيش حاجة بتضيع.
function docLog(doc, entry) {
  doc.changes = doc.changes || [];
  doc.changes.push(entry);
  if (doc.changes.length > 5000) doc.changes = doc.changes.slice(-5000);
}
function csvCell(v) {
  const t = v == null ? "" : String(v);
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function csvOf(rows, cols) {
  const head = cols.join(",");
  const body = rows.map((r) => cols.map((c) => csvCell(r[c])).join(",")).join("\n");
  return head + "\n" + body + "\n";
}
// بيرجع رد أو null لو المسار مش من بتاعه
async function docRoute(p, req, env, sess, u) {
  if (p === "/api/doc/seed" && req.method === "POST") {
    const doc = await docLoad(env);
    doc.kv = doc.kv || {};
    const names = [];
    let cursor = null;
    for (let i = 0; i < 30; i++) {
      const page = await env.SCOUT_KV.list(cursor ? { cursor } : {});
      for (const k of (page.keys || [])) names.push(k.name);
      if (page.list_complete) break;
      cursor = page.cursor;
    }
    let n = 0;
    for (const k of names) {
      if (mirSkip(k)) continue;
      try {
        const raw = await env.SCOUT_KV.get(k);
        let v = raw;
        try { v = JSON.parse(raw); } catch (e) {}
        doc.kv[k] = v;
        n++;
      } catch (e) {}
    }
    docLog(doc, { at: (/* @__PURE__ */ new Date()).toISOString(), actor: MIR.actor, kind: "seed", field: "kv", before: "", after: n + " keys" });
    await docSave(env, doc);
    return json({ ok: true, keys: names.length, mirrored: n, total: Object.keys(doc.kv).length });
  }
  if (p === "/api/export/reference") return referenceDownload(u);
  if (p === "/api/cash") {
    if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
    let books = await kvJson(env, "cash", []);
    if (!Array.isArray(books)) books = [];
    if (!Array.isArray(books) || !books.length) {
      books = [
        { id: "camp2027", name: "خزنة معسكر ٢٠٢٧", kind: "معسكر", entries: [] },
        { id: "sub", name: "خزنة الاشتراك السنوي", kind: "سنوي", entries: [] },
        { id: "general", name: "خزنة عامة", kind: "عام", entries: [] }
      ];
    }
    books.forEach((b) => { b.entries = b.entries || []; });
    if (req.method === "GET") return json({ books, src: "kv-doc" });
    const b = await req.json().catch(() => ({}));
    const who = String(sess.name || "النظام").slice(0, 40);
    const op = String(b.op || "");
    if (op === "addbook") {
      books.push({ id: "b" + Date.now(), name: String(b.name || "خزنة").slice(0, 60), kind: String(b.kind || "عام").slice(0, 20), entries: [] });
    } else {
      const bk = books.find((x) => x.id === String(b.id || ""));
      if (!bk) return bad("الخزنة مش موجودة", 404);
      if (op === "entry") {
        const amt = Number(b.amount || 0);
        if (!(amt > 0)) return bad("مبلغ غير صحيح");
        bk.entries.push({ id: Date.now(), dir: b.dir === "out" ? "out" : "in", amount: amt, note: String(b.note || "").slice(0, 120), who, ts: (/* @__PURE__ */ new Date()).toISOString() });
      } else if (op === "del") {
        const before = bk.entries.length;
        bk.entries = bk.entries.filter((e) => String(e.id) !== String(b.entry));
        if (bk.entries.length === before) return bad("الحركة مش موجودة", 404);
      } else return bad("عملية غير معروفة");
    }
    try { await kvPut(env, "cash", books); } catch (e) { return bad("الحركة ما اتسجلتش — مخزن البيانات مش متاح دلوقتي. جرّب تاني.", 503); }
    await logEdit(env, { who, what: op === "del" ? "حذف حركة خزنة" : op === "addbook" ? "إضافة خزنة" : "حركة خزنة", target: String(b.id || b.name || ""), field: "cash", before: "", after: String(b.amount || "") });
    return json({ ok: true, books, src: "kv-doc" });
  }
  if (p.startsWith("/api/export") && !canSee(sess, "export")) {
    return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062d\u064a\u0629 \u00abexport\u00bb", need: "export", code: 403 }, 403);
  }
  if (p === "/api/export/full") {
    const doc = await docLoad(env);
    const names = [];
    let cursor = null;
    for (let i = 0; i < 30; i++) {
      const page = await env.SCOUT_KV.list(cursor ? { cursor } : {});
      for (const k of (page.keys || [])) names.push(k.name);
      if (page.list_complete) break;
      cursor = page.cursor;
    }
    const out = { exported_at: (/* @__PURE__ */ new Date()).toISOString(), doc, kv: {}, kv_keys: [] };
    for (const k of names) {
      if (k === DOC_KEY || k === "sessions") continue;
      if (k.indexOf("c:") === 0 || k.indexOf("last:") === 0 || k.indexOf("map:") === 0) continue;
      out.kv_keys.push(k);
      try {
        const raw = await env.SCOUT_KV.get(k);
        let v = raw;
        try { v = JSON.parse(raw); } catch (e) {}
        out.kv[k] = v;
      } catch (e) { out.kv[k] = null; }
    }
    return new Response(JSON.stringify(out), { status: 200, headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="scout-full-' + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + '.json"',
      "cache-control": "no-store" } });
  }
  if (p === "/api/export/doc") {
    const doc = await docLoad(env);
    return new Response(JSON.stringify(doc, null, 1), { status: 200, headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="scout-doc-' + doc.updated_at.slice(0, 10) + '.json"',
      "cache-control": "no-store" } });
  }
  if (p === "/api/export/monthly") {
    /* التقرير الشهري المجمّع: نفس تعبيرات الشاشة (sheet_paid + دفعات التطبيق) ونفس مصادر الحضور.
       بيرجّع JSON للمعاينة، أو .docx للتنزيل. */
    const monthRaw = String(u.searchParams.get("month") || "").trim().slice(0, 7);
    const monthOk = /^\d{4}-\d{2}$/.test(monthRaw) && Number(monthRaw.slice(5, 7)) >= 1 && Number(monthRaw.slice(5, 7)) <= 12;
    if (u.searchParams.get("month") && !monthOk) return bad("الشهر لازم يكون بصيغة YYYY-MM", 400);
    const month = monthOk ? monthRaw : (new Date()).toISOString().slice(0, 7);
    const scM2 = scopeSectorOf(sess);
    const wM = scM2 ? " AND m.sector = ? " : " ";
    const bM = scM2 ? [scM2] : [];
    const startM = month + "-01";
    const endM = (() => { const d = new Date(month + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); })();
    let payBy = [], payTot = { n: 0, total: 0 }, attBy = [], attTot = { meetings: 0, records: 0 }, memTot = { n: 0 };
    if (tablesMode(env)) {
      payBy = ((await env.DB.prepare("SELECT COALESCE(m.sector,'بدون قطاع') AS sector, COUNT(*) AS n, COALESCE(SUM(p.amount),0) AS total FROM rel_payment p LEFT JOIN members m ON m.id = p.member_id WHERE p.voided::text = '0' AND p.ts >= ? AND p.ts < ? " + wM + " GROUP BY 1 ORDER BY total DESC").bind(startM, endM, ...bM).all()).results) || [];
      payTot = (await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(p.amount),0) AS total FROM rel_payment p LEFT JOIN members m ON m.id = p.member_id WHERE p.voided::text = '0' AND p.ts >= ? AND p.ts < ? " + wM).bind(startM, endM, ...bM).first()) || { n: 0, total: 0 };
      attBy = ((await env.DB.prepare("SELECT COALESCE(m.sector,'بدون قطاع') AS sector, COUNT(DISTINCT a.meeting_date) AS meetings, COUNT(*) AS records FROM rel_attendance a LEFT JOIN members m ON m.id = a.member_id WHERE a.meeting_date >= ? AND a.meeting_date < ? " + wM + " GROUP BY 1 ORDER BY records DESC").bind(startM, endM, ...bM).all()).results) || [];
      attTot = (await env.DB.prepare("SELECT COUNT(DISTINCT a.meeting_date) AS meetings, COUNT(*) AS records FROM rel_attendance a LEFT JOIN members m ON m.id = a.member_id WHERE a.meeting_date >= ? AND a.meeting_date < ? " + wM).bind(startM, endM, ...bM).first()) || { meetings: 0, records: 0 };
      memTot = (await env.DB.prepare("SELECT COUNT(*) AS n FROM members m WHERE 1=1 " + wM).bind(...bM).first()) || { n: 0 };
    } else {
      const docM = await dataDoc(env);
      const memM = (docM.members || []).filter((m) => !scM2 || String(m.sector || "") === scM2);
      memTot = { n: memM.length };
      (docM.payments || []).forEach((pm) => {
        if (pm.voided) return;
        const t = String(pm.ts || "").slice(0, 10);
        if (!(t >= startM && t < endM)) return;
        const mem = memM.find((m) => Number(m.id) === Number(pm.memberId));
        if (!mem) return;
        const sec = String(mem.sector || "بدون قطاع");
        let row = payBy.find((x) => x.sector === sec);
        if (!row) { row = { sector: sec, n: 0, total: 0 }; payBy.push(row); }
        row.n++; row.total += Number(pm.amount || 0);
        payTot.n++; payTot.total += Number(pm.amount || 0);
      });
    }
    const payload = {
      month,
      members: { n: Number(memTot.n || 0) },
      payments: { n: Number(payTot.n || 0), total: Number(payTot.total || 0), bySector: payBy.map((x) => ({ sector: x.sector, n: Number(x.n || 0), total: Number(x.total || 0) })) },
      attendance: { meetings: Number(attTot.meetings || 0), records: Number(attTot.records || 0), bySector: attBy.map((x) => ({ sector: x.sector, meetings: Number(x.meetings || 0), records: Number(x.records || 0) })) },
      src: tablesMode(env) ? "tables" : "doc"
    };
    if (String(u.searchParams.get("format") || "") === "json") return json(payload);
    const xh2 = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const para2 = (txt, bold) => '<w:p><w:pPr><w:bidi/>' + (bold ? '<w:rPr><w:b/></w:rPr>' : "") + '</w:pPr><w:r>' + (bold ? '<w:rPr><w:b/></w:rPr>' : "") + '<w:t xml:space="preserve">' + xh2(txt) + "</w:t></w:r></w:p>";
    const cell2 = (txt, bold, w) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/></w:tcPr>' + para2(txt, bold) + "</w:tc>";
    const row2 = (cells, head, widths) => "<w:tr>" + cells.map((c, i) => cell2(c, head, widths[i])).join("") + "</w:tr>";
    const tbl2 = (rows, widths) => '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + widths.reduce((a, b) => a + b, 0) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' +
      ["top", "left", "bottom", "right", "insideH", "insideV"].map((b) => '<w:' + b + ' w:val="single" w:sz="6" w:color="C9CFCB"/>').join("") +
      "</w:tblBorders></w:tblPr><w:tblGrid>" + widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join("") + "</w:tblGrid>" + rows.join("") + "</w:tbl>";
    const n2 = (v) => String(Math.round(Number(v || 0)));
    const W3 = [3400, 2000, 2200];
    let body2 = para2("برنامج مجموعة أڤا شنودة", true) + para2("التقرير الشهري — " + month) + para2("");
    body2 += para2("ملخّص الشهر", true);
    body2 += para2("عدد الأفراد المسجّلين: " + n2(payload.members.n));
    body2 += para2("عدد الدفعات: " + n2(payload.payments.n) + " · إجمالي المحصّل: " + n2(payload.payments.total) + " جنيه");
    body2 += para2("الاجتماعات: " + n2(payload.attendance.meetings) + " · تسجيلات الحضور: " + n2(payload.attendance.records));
    body2 += para2("");
    body2 += para2("الدفعات حسب القطاع", true);
    body2 += tbl2([row2(["القطاع", "عدد الدفعات", "الإجمالي"], true, W3)].concat(
      payload.payments.bySector.map((x) => row2([String(x.sector), n2(x.n), n2(x.total)], false, W3))
    ).concat([row2(["الإجمالي", n2(payload.payments.n), n2(payload.payments.total)], true, W3)]), W3);
    body2 += para2("");
    body2 += para2("الحضور حسب القطاع", true);
    body2 += tbl2([row2(["القطاع", "اجتماعات", "تسجيلات"], true, W3)].concat(
      payload.attendance.bySector.map((x) => row2([String(x.sector), n2(x.meetings), n2(x.records)], false, W3))
    ).concat([row2(["الإجمالي", n2(payload.attendance.meetings), n2(payload.attendance.records)], true, W3)]), W3);
    const docXml2 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body2 +
      '<w:sectPr><w:bidi/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
    const ct2 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
    const rels2 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    return new Response(zipOf([["[Content_Types].xml", ct2], ["_rels/.rels", rels2], ["word/document.xml", docXml2]]), { status: 200, headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "content-disposition": 'attachment; filename="scout-monthly-' + month + '.docx"',
      "cache-control": "no-store" } });
  }
  if (p === "/api/export/word") {
    /* مستند Word حقيقي (.docx) من غير أي مكتبة خارجية: ZIP مبني بـzlib المدمج في Node،
       والمحتوى XML بسيط. مفيش تبعيات على السيرفر خالص. */
    /* نفس مصدر شاشة الأرقام (dataDoc) مش مستند KV القديم — عشان التقرير يطابق الشاشة بالقرش.
       loadStatusFlags لازم قبلها: من غيرها الرسوم المتغيّرة/الاستثناءات مش محمّلة والمطلوب بيطلع ناقص. */
    await loadStatusFlags(env);
    const scW = scopeSectorOf(sess);
    /* نفس مصدر وتعبيرات شاشة الأرقام بالظبط (نفس SQL) — عشان التقرير يطابق الشاشة بالقرش */
    let secsW = [];
    let memW = [];
    if (tablesMode(env)) {
      /* المدفوع = قيمة الشيت المحفوظة + دفعات التطبيق (نفس قاعدة المستند المرجعي) */
      const PAID_W = "(m.sheet_paid + COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0'), 0))";
      const wW = scW ? "WHERE m.sector = ?" : "";
      const bW = scW ? [scW] : [];
      secsW = ((await env.DB.prepare("SELECT m.sector, COUNT(*) AS n, SUM(" + PAID_W + ") AS paid, SUM(" + REQ_EXPR("m") + ") AS req, SUM(GREATEST(" + REQ_EXPR("m") + " - " + PAID_W + ", 0)) AS left_amt FROM members m " + wW + " GROUP BY m.sector ORDER BY n DESC").bind(...bW).all()).results) || [];
      memW = ((await env.DB.prepare("SELECT m.name, m.sector, m.stage, m.roster_no, " + PAID_W + " AS paid, " + REQ_EXPR("m") + " AS req, GREATEST(" + REQ_EXPR("m") + " - " + PAID_W + ", 0) AS left_amt FROM members m " + wW + " ORDER BY m.sector, m.roster_no").bind(...bW).all()).results) || [];
    } else {
      const docW = await dataDoc(env);
      memW = (docW.members || []).filter((m) => !scW || String(m.sector || "") === scW);
      secsW = docSectorAgg(memW, docW);
    }
    const xh = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const para = (txt, bold) => '<w:p><w:pPr><w:bidi/>' + (bold ? '<w:rPr><w:b/></w:rPr>' : "") + '</w:pPr><w:r>' + (bold ? '<w:rPr><w:b/></w:rPr>' : "") + '<w:t xml:space="preserve">' + xh(txt) + "</w:t></w:r></w:p>";
    /* عرض كل عمود بالـtwips: من غير tblGrid وأعمدة بعرض صريح، Word/LibreOffice بيرندروا الجدول فاضي */
    const cell = (txt, bold, w) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/></w:tcPr>' + para(txt, bold) + "</w:tc>";
    const rowW = (cells, head, widths) => "<w:tr>" + cells.map((c, i) => cell(c, head, widths[i])).join("") + "</w:tr>";
    const table = (rows, widths) => '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + widths.reduce((a, b) => a + b, 0) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' +
      ["top", "left", "bottom", "right", "insideH", "insideV"].map((b) => '<w:' + b + ' w:val="single" w:sz="6" w:color="C9CFCB"/>').join("") +
      "</w:tblBorders></w:tblPr><w:tblGrid>" + widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join("") + "</w:tblGrid>" + rows.join("") + "</w:tbl>";
    const today = (new Date()).toISOString().slice(0, 10);
    /* الأرقام بتتقرب قبل الكتابة: جمع الفلوس بيرجّع كسور عشرية، والتقرير بيتقري بأرقام صحيحة */
    const n0 = (v) => String(Math.round(Number(v || 0)));
    let body = para("برنامج مجموعة أڤا شنودة", true) + para("تقرير مجمّع — " + today) + para("");
    body += para("الأرقام العامة", true);
    const W5 = [2400, 1300, 1700, 1700, 1700];
    const W7 = [2500, 1300, 1700, 900, 1000, 1100, 1100];
    body += table([
      rowW(["القطاع", "أفراد", "المحصّل", "المطلوب", "الباقي"], true, W5),
      ...secsW.map((x) => rowW([String(x.sector || "بدون قطاع"), n0(x.n), n0(x.paid), n0(x.req), n0(x.left_amt)], false, W5)),
      rowW(["الإجمالي", n0(secsW.reduce((a, x) => a + Number(x.n || 0), 0)), n0(secsW.reduce((a, x) => a + Number(x.paid || 0), 0)),
        n0(secsW.reduce((a, x) => a + Number(x.req || 0), 0)), n0(secsW.reduce((a, x) => a + Number(x.left_amt || 0), 0))], true, W5)
    ], W5);
    body += para("");
    body += para("الأفراد (" + memW.length + ")", true);
    body += table([rowW(["الاسم", "القطاع", "المرحلة", "قيد", "دفع", "مطلوب", "باقي"], true, W7)].concat(
      memW.slice(0, 2000).map((m) => rowW([String(m.name || ""), String(m.sector || ""), String(m.stage || ""), String(m.roster_no || ""),
        n0(m.paid), n0(m.req), n0(m.left_amt)], false, W7))
    ), W7);
    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body +
      '<w:sectPr><w:bidi/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    const files = [["[Content_Types].xml", contentTypes], ["_rels/.rels", rels], ["word/document.xml", documentXml]];
    return new Response(zipOf(files), { status: 200, headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "content-disposition": 'attachment; filename="scout-report-' + today + '.docx"',
      "cache-control": "no-store" } });
  }
  if (p === "/api/export/csv") {
    const doc = await docLoad(env);
    const t = String(u.searchParams.get("table") || "members");
    let body = "";
    if (t === "payments") {
      body = csvOf(doc.payments || [], ["id", "receipt", "ts", "memberId", "name", "sector", "amount", "way", "actor", "voided"]);
    } else if (t === "changes") {
      body = csvOf(doc.changes || [], ["at", "actor", "kind", "memberId", "member", "field", "before", "after", "receipt"]);
    } else {
      const rows = (doc.members || []).map((r) => ({ id: r.id, key: r.k, sector: r.sector, roster_no: r.roster_no, name: r.name,
        stage: r.stage, phone1: r.phone1, sheet_paid: r.sheet_paid, paid: docPaid(r, doc), req: (feeReqOf(r) == null ? "" : feeReqOf(r)), left: docLeft(r, doc),
        health: r.health, notes: r.notes }));
      body = csvOf(rows, ["id", "key", "sector", "roster_no", "name", "stage", "phone1", "sheet_paid", "paid", "req", "left", "health", "notes"]);
    }
    return new Response("\uFEFF" + body, { status: 200, headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="scout-' + t + '-' + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + '.csv"',
      "cache-control": "no-store" } });
  }
  const paid = canSee(sess, "paid");
  const money = canSee(sess, "money");
  const sc = scopeSectorOf(sess);
  const scoped = (list) => (sc ? list.filter((m) => m.sector === sc) : list);
  // قفل القراءة العامة على مسار المستند: نفس سلوك مسار الجداول (الحي) — أي قراءة
  // من غير جلسة بتترفض 401، ما عدا مسارات الدخول والتسجيل اللي لازم تفضل مفتوحة.
  const PUB_OK = ["/api/me", "/api/first-run", "/api/login", "/api/logout", "/api/signup", "/api/sectors-public", "/api/health", "/api/version"];
  if ((!sess || sess.kind === "public") && p.indexOf("/api/") === 0 && PUB_OK.indexOf(p) < 0) {
    return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
  }
  // بوابة الصلاحيات لمسارات المستند: الشاشات دي بتتنفذ قبل بوابة المسارات القديمة،
  // فبتقفل هنا بنفس القاعدة: none ممنوع، view قراءة، edit تعديل.
  const moneyRead = () => canSee(sess, "money") || canSee(sess, "paid");
  const denyP = (act) => json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062d\u064a\u0629 \u00ab" + act + "\u00bb", need: act, code: 403 }, 403);
  if ((p === "/api/card" || p === "/api/member") && !canSee(sess, "view")) return denyP("view");
  if ((p === "/api/card" || p === "/api/member") && req.method !== "GET" && !canWrite(sess, "edit")) return denyP("edit");
  if (req.method !== "GET") {
    if ((p === "/api/member/edit" || p === "/api/att" || p === "/api/store" || p === "/api/structure" || p === "/api/years/plan" || p === "/api/att/chain") && !canWrite(sess, "edit")) return denyP("edit");
    if (p === "/api/pay" && !canWrite(sess, "money")) return denyP("money");
  } else if ((p === "/api/pays" || p === "/api/campfin" || p === "/api/money" || p === "/api/summary") && !moneyRead()) {
    return denyP("paid");
  }
  // تفصيل مطلوب المعسكر بالسعر: كل مسجل بسعره، والإجمالي = مجموع (سعر × عدده).
  // مفيش قاعدة توزيع مخترعة هنا — السعر هو المبلغ المسجل لكل فرد.
  if (p === "/api/camptiers" && req.method === "GET") {
    if (!moneyRead()) return denyP("paid");
    const docT = await docLoad(env);
    let actsT = [];
    try { const raT = await kvJson(env, "acts", []); actsT = Array.isArray(raT) ? raT : []; } catch (e) {}
    let defT = 1800;
    try { const rcT = await kvJson(env, "camp", null); if (rcT) defT = Number(rcT.price || 1800); } catch (e) {}
    const idT = String(u.searchParams.get("id") || "camp2027");
    const actT = actsT.find((x) => String(x.id) === idT) || { id: idT, regs: [] };
    const outT = campTiersOf(docT, actT, actT.price != null ? actT.price : defT);
    return json(Object.assign({ ok: true, src: "kv-doc" }, outT));
  }
  if (p === "/api/data") {
    await loadStatusFlags(env);
    const doc = await dataDoc(env);
    const stD = String(u.searchParams.get("status") || "").trim();
    let listD = scoped(doc.members);
    if (stD && stD !== "الكل") listD = listD.filter((m) => memberStatusOf(m) === stD);
    else if (!stD) listD = listD.filter((m) => memberStatusOf(m) === "نشط");
    let rows = listD.map((m) => docRowOut(m, doc));
    if (!canSee(sess, "nid")) rows = rows.map((r) => Object.assign({}, r, { ph: "" }));
    if (!canSee(sess, "health")) rows = rows.map((r) => Object.assign({}, r, { h: "" }));
    if (!paid) rows = rows.map((r) => Object.assign({}, r, { pd: 0, rq: 0, p1: 0, p2: 0, p3: 0 }));
    return json({ season: doc.season, source: doc.source, rows, src: "kv-doc", at: doc.updated_at });
  }
  /* D-113: نداء واحد للرئيسية — بيرجع نفس نتايج المسارات الأربعة من نفس الكود بالظبط
     (بينادي نفس الراوتر)، فمفيش منطق مكرر ومفيش كاش ممكن يعرض رقم قديم. */
  if (p === "/api/home") {
    const sub = (path) => new Request(new URL(path, req.url).toString(), { method: "GET", headers: req.headers });
    const parts = await Promise.all([
      index_default.__fetch(sub("/api/counts"), env),
      index_default.__fetch(sub("/api/summary"), env),
      index_default.__fetch(sub("/api/alarms"), env),
      index_default.__fetch(sub("/api/audit?limit=6"), env)
    ]);
    const grab = async (r) => {
      try {
        const j = await r.json();
        if (r.ok) return j;
        return { error: (j && j.error) || "failed", code: (j && j.code) || r.status };
      } catch (e) { return { error: "failed", code: r.status }; }
    };
    const out = { counts: await grab(parts[0]), summary: await grab(parts[1]), alarms: await grab(parts[2]), audit: await grab(parts[3]), src: "kv-doc" };
    return json(out);
  }
  if (p === "/api/counts") {
    await loadStatusFlags(env);
    const doc = await dataDoc(env);
    const list = scoped(doc.members).filter(stKeep("counts"));
    const out = { members: list.length, paid_n: 0, req: 0, no_reg: 0, src: "kv-doc", at: doc.updated_at };
    list.forEach((m) => { if (docPaid(m, doc) > 0) out.paid_n++; out.req += docReq(m); });
    if (!paid) { out.paid_n = 0; out.req = 0; }
    return json(out);
  }
  if (p === "/api/summary") {
    await loadStatusFlags(env);
    const doc = await dataDoc(env);
    const moneyList = scoped(doc.members).filter(stKeep("money"));
    const secs = docSectorAgg(moneyList, doc);
    const tot = { n: 0, paid: 0, req: 0, left_amt: 0, paid_n: 0, undefined: 0, exempt: 0 };
    secs.forEach((x) => { tot.n += x.n; tot.paid += x.paid; tot.req += x.req; tot.left_amt += x.left_amt; tot.paid_n += x.paid_n; tot.undefined += x.undefined; tot.exempt += x.exempt; });
    tot.n = scoped(doc.members).filter(stKeep("counts")).length;  // العدّ بيتبع مفتاح العدّ، والفلوس بتتبع مفتاح الفلوس
    const undefAll = moneyList.filter((m) => !feeExempt(m) && !feeDefined(m)).length;
    const exemptAll = moneyList.filter((m) => feeExempt(m)).length;
    const linkedN = moneyList.length - undefAll - exemptAll;
    const feesN = feesDefinedCount();
    const emptyState = feesN === 0 ? "\u0639\u0631\u0651\u0641 \u0627\u0644\u0631\u0633\u0648\u0645 \u0627\u0644\u0623\u0648\u0644 (\u0633\u0639\u0631 \u062b\u0627\u0628\u062a \u0623\u0648 \u0641\u0626\u0627\u062a) \u0648\u0627\u0631\u0628\u0637\u0647\u0627 \u0628\u0627\u0644\u0623\u0641\u0631\u0627\u062f \u2014 \u0645\u0646 \u063a\u064a\u0631 \u0643\u062f\u0647 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063a\u064a\u0631 \u0645\u062d\u062f\u062f" : (linkedN === 0 ? "\u0627\u0644\u0631\u0633\u0648\u0645 \u0645\u0639\u0631\u0651\u0641\u0629 \u0628\u0633 \u0645\u0634 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0623\u0641\u0631\u0627\u062f \u2014 \u0627\u0631\u0628\u0637 \u0643\u0644 \u0641\u0631\u062f \u0628\u0631\u0633\u0645\u0647 \u0639\u0634\u0627\u0646 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u064a\u062a\u062d\u0633\u0628" : null);
    if (!paid) return json({ sectors: secs.map((x) => ({ sector: x.sector, n: x.n })), totals: { n: tot.n }, edits: 0, moneyHidden: true, src: "kv-doc" });
    return json({ sectors: secs, totals: tot, edits: 0, undefined_members: undefAll, exempt_members: exemptAll, fees_defined: feesN, empty_state: emptyState, src: "kv-doc", at: doc.updated_at });
  }
  /* بروفايل الفرد: بيقرا من سجل الفرد المرتبط بالرقم القومي — بياناته ومستحقاته هو بس */
  if (p === "/api/myprofile" && req.method === "GET") {
    if (!sess || sess.kind !== "account") return json({ error: "محتاج تسجيل دخول", code: 401 }, 401);
    if (!sess.memberKey) return json({ ok: false, linked: false, why: "no-link", message: "رقمك القومي مش مطابق لسجل فرد في البرنامج — كلّم الإدارة" });
    const docPf = await dataDoc(env);
    const mPf = (docPf.members || []).find((x) => String(x.k || "") === String(sess.memberKey));
    if (!mPf) return json({ ok: false, linked: false, why: "gone", message: "سجل الفرد المرتبط مش موجود — كلّم الإدارة" });
    /* نفس حساب الكارت بالظبط: في وضع الجداول بنقرا بنفس تعبيرات الكارت */
    const dPf = await memberDues(env, mPf, docPf);
    const reqPf = dPf.req, paidPf = dPf.paid, leftPf = dPf.left;
    return json({ ok: true, linked: true,
      member: { id: Number(mPf.id), name: String(mPf.name || ""), sector: String(mPf.sector || ""), stage: String(mPf.stage || ""),
        phone1: String(mPf.phone1 || ""), phone2: String(mPf.phone2 || ""), birth: String(mPf.birth || ""),
        school: String(mPf.school || ""), address: String(mPf.address || ""), notes: String(mPf.notes || "") },
      dues: { req: reqPf, paid: paidPf, left: leftPf, defined: feeDefined(mPf), exempt: feeExempt(mPf) } });
  }
  if (p === "/api/members") {
    const doc = await dataDoc(env);
    /* حساب الفرد: مفيش قايمة أفراد خالص — بروفايله من /api/myprofile */
    if (sess.memberKey) return json({ error: "ممنوع — حسابك بيشوف بروفايله هو بس", need: "profile", code: 403 }, 403);
    const q = String(u.searchParams.get("q") || "").trim();
    const sec = String(u.searchParams.get("sector") || "").trim();
    const lim = Math.min(parseInt(u.searchParams.get("limit") || "60", 10) || 60, 300);
    const off = Math.max(parseInt(u.searchParams.get("offset") || "0", 10) || 0, 0);
    const stq = String(u.searchParams.get("status") || "").trim();
    const stageQ = String(u.searchParams.get("stage") || "").trim();
    let list = scoped(doc.members);
    if (sec) list = list.filter((m) => arEq(m.sector, sec));
    if (stageQ) list = list.filter((m) => arEq(m.stage, stageQ));
    if (stq && stq !== "الكل") list = list.filter((m) => memberStatusOf(m) === stq);
    else if (!stq) list = list.filter((m) => memberStatusOf(m) === "نشط");
    if (q) list = list.filter((m) => (m.name || "").indexOf(q) >= 0 || String(m.phone1 || "").indexOf(q) >= 0 || String(m.nid || "").indexOf(q) >= 0);
    const showHealth = !!(sess && sess.kind !== "public" && canSee(sess, "health"));
    const rows = list.slice(off, off + lim).map((m) => {
      const o = maskMember(sess, Object.assign(docMemberOut(m, doc), { nid: m.nid || "", status: memberStatusOf(m) }));
      if (showHealth) o.h = m.health || "";
      return o;
    });
    return json({ total: list.length, rows, src: "kv-doc" });
  }
  /* ===== طلبات التعديل (G-3) — قرار صاحب المشروع: الخيار ١ + متطلباته ===== */
  if (p === "/api/editreq" && req.method === "POST") {
    const bQ = await req.json().catch(() => ({}));
    const memQ = Number(bQ.member || bQ.id || 0);
    const whyQ = String(bQ.reason || "").trim().slice(0, 300);
    /* الطلب بياخد أكتر من حقل: changes = {حقل: قيمة}. والشكل القديم (field + value) بيتفهم برضه */
    let chQ = bQ.changes && typeof bQ.changes === "object" ? bQ.changes : null;
    if (!chQ && bQ.field) { chQ = {}; chQ[String(bQ.field)] = bQ.value; }
    chQ = chQ || {};
    const keysQ = Object.keys(chQ).filter((k) => chQ[k] != null && String(chQ[k]).trim() !== "");
    if (!memQ) return bad("محتاج تحدد الفرد");
    if (!keysQ.length) return json({ error: "اختار حقل واحد على الأقل", field: "changes", code: 400 }, 400);
    if (!whyQ) return json({ error: "اكتب سبب التغيير", field: "reason", code: 400 }, 400);
    if (keysQ.length > 8) return json({ error: "الطلب أقصاه ٨ حقول", field: "changes", code: 400 }, 400);
    if (canWrite(sess, "edit")) return json({ error: "عندك صلاحية تعديل مباشر — عدّل من كارت الفرد على طول", code: 400 }, 400);
    /* صلاحية «طلب تعديل»: تتوزع زي أي صلاحية. الأدمن بيملكها بحكم إنه بيدير الحسابات */
    const canAsk = canSee(sess, "req_make") || canWrite(sess, "req_make") || canWrite(sess, "accounts");
    if (!canAsk) return json({ error: "ممنوع — طلب تعديل محتاج صلاحية «يطلب تعديل بيانات»", need: "req_make", code: 403 }, 403);
    const docQ = await docLoad(env);
    const mQ = docQ.members.find((x) => Number(x.id) === memQ);
    if (!mQ) return bad("الفرد مش موجود", 404);
    if (sc && String(mQ.sector || "") !== sc) return json({ error: "ممنوع — الفرد ده بره قطاعك", code: 403 }, 403);
    /* صاحب الكارت: الحساب المرتبط بفرد بيطلب على كارته هو بس */
    if (sess.memberKey && String(sess.memberKey) !== String(mQ.k)) {
      return json({ error: "تقدر تطلب تعديل كارتك انت بس", code: 403 }, 403);
    }
    /* ٥.١.١: تحقق واحد لكل الحقول — نفس الدالة اللي بتستخدم في أي مسار بيكتب حقل من حقول الفرد */
    const vq = validateFields(chQ, { allow: REQ_FIELDS, base: mQ });
    if (!vq.ok) return json({ error: vq.errors[vq.first], field: vq.first, errors: vq.errors, code: 400 }, 400);
    const chOut = vq.changes;
    const listQ = await editReqLoad(env);
    const dupQ = listQ.find((x) => x.status === "pending" && Number(x.member) === memQ && (x.changes || []).some((c) => chOut.some((n) => n.field === c.field)));
    if (dupQ) return json({ error: "فيه طلب معلّق بالفعل على واحد من الحقول دي للفرد", code: 409, id: dupQ.id }, 409);
    const rowQ = { id: "er" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), member: memQ, memberName: String(mQ.name || ""), key: String(mQ.k || ""), field: chOut[0].field, changes: chOut, reason: whyQ, by: String(sess.user || ""), byName: String(sess.name || sess.user || ""), at: (new Date()).toISOString(), status: "pending", decidedBy: "", decidedAt: "", note: "", applied: false };
    listQ.push(rowQ);
    await editReqSave(env, listQ);
    return json({ ok: true, request: rowQ });
  }
  if (p === "/api/editreq/mine" && req.method === "GET") {
    const memM = Number(new URL(req.url).searchParams.get("member") || 0);
    const canAp = canApproveReqs(sess);
    const listM = await editReqLoad(env);
    const itemsM = listM.filter((x) => Number(x.member) === memM && (canAp || String(x.by) === String(sess.user || "")))
      .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 20);
    return json({ ok: true, items: itemsM });
  }
  if (p === "/api/editreqs" && req.method === "GET") {
    if (!canApproveReqs(sess)) return json({ error: "ممنوع — قايمة طلبات التعديل محتاجة صلاحية الاعتماد", code: 403 }, 403);
    const listA = await editReqLoad(env);
    const pendA = listA.filter((x) => x.status === "pending").sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const doneA = listA.filter((x) => x.status !== "pending").sort((a, b) => String(b.decidedAt || b.at).localeCompare(String(a.decidedAt || a.at))).slice(0, 100);
    return json({ ok: true, pending: pendA, decided: doneA, count: pendA.length });
  }
  if (p === "/api/editreq/decide" && req.method === "POST") {
    if (!canApproveReqs(sess)) return json({ error: "ممنوع — اعتماد طلب تعديل محتاج صلاحية الاعتماد", code: 403 }, 403);
    const bD = await req.json().catch(() => ({}));
    const idD = String(bD.id || "");
    const actD = String(bD.action || "");
    if (actD !== "approve" && actD !== "reject") return json({ error: "الإجراء لازم يكون approve أو reject", code: 400 }, 400);
    const listD = await editReqLoad(env);
    const rowD = listD.find((x) => String(x.id) === idD);
    if (!rowD) return bad("الطلب مش موجود", 404);
    if (rowD.status !== "pending") return json({ error: "الطلب ده اتحسم قبل كده", code: 409, status: rowD.status }, 409);
    const atD = (new Date()).toISOString();
    const whoD = String(sess.name || sess.user || "");
    if (actD === "reject") {
      rowD.status = "rejected"; rowD.decidedBy = whoD; rowD.decidedAt = atD; rowD.note = String(bD.note || "").slice(0, 300);
      await editReqSave(env, listD);
      return json({ ok: true, request: rowD });
    }
    const docD = await docLoad(env);
    const mD = docD.members.find((x) => Number(x.id) === Number(rowD.member));
    if (!mD) return json({ error: "الفرد مش موجود دلوقتي — ارفض الطلب", code: 404 }, 404);
    const fzD = await freezeHitFor(env, mD.k);
    if (fzD) return json({ error: "سجل الفرد متجمّد — لازم فك التجميد الأول", code: 409 }, 409);
    const chD = Array.isArray(rowD.changes) && rowD.changes.length ? rowD.changes : [{ field: rowD.field, value: rowD.value, oldValue: rowD.oldValue }];
    /* تحقق تاني وقت الاعتماد — البيانات ممكن تكون اتغيرت من ساعة الطلب */
    const errsD = {};
    for (const c of chD) {
      const fD = MEMBER_FIELDS[c.field];
      if (!fD) { errsD[c.field] = "حقل مش معروف"; continue; }
      if (fD.check) { const eD = fD.check(c.value); if (eD) { errsD[c.field] = eD; continue; } }
      const chNid = (chD.find((x) => x.field === "nid") || {}).value;
      const chBirth = (chD.find((x) => x.field === "birth") || {}).value;
      const nidD2 = String(chNid != null && String(chNid).trim() !== "" ? chNid : mD.nid || "");
      const birthD2 = String(chBirth != null && String(chBirth).trim() !== "" ? chBirth : mD.birth || "");
      if (nidD2 && birthD2 && nidDigits(nidD2).length === 14 && nidBirth(nidD2) && nidBirth(nidD2) !== birthD2) { errsD[c.field] = "الرقم القومي مش مطابق لتاريخ الميلاد"; }
    }
    if (Object.keys(errsD).length) {
      const firstD = Object.keys(errsD)[0];
      return json({ error: "القيمة الجديدة مرفوضة: " + errsD[firstD], field: firstD, errors: errsD, code: 400 }, 400);
    }
    for (const c of chD) {
      const beforeD = String(mD[c.field] == null ? "" : mD[c.field]).slice(0, 200);
      mD[c.field] = c.value;
      c.appliedValue = c.value;
      docLog(docD, { at: atD, actor: whoD, kind: "editreq", field: c.field, before: beforeD, after: String(c.value).slice(0, 200) });
    }
    await docSave(env, docD);
    rowD.status = "approved"; rowD.applied = true; rowD.decidedBy = whoD; rowD.decidedAt = atD; rowD.note = String(bD.note || "").slice(0, 300);
    await editReqSave(env, listD);
    return json({ ok: true, request: rowD, member: { id: mD.id, name: mD.name } });
  }
  if (p === "/api/member/edit" && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const patch = b.patch && typeof b.patch === "object" ? b.patch : {};
    const keysE = Object.keys(patch);
    if (!keysE.length) return bad("مفيش حقل اتعدل");
    const errsE = {};
    for (const k of keysE) {
      const f = MEMBER_FIELDS[k];
      if (!f) return bad("حقل مش مسموح: " + k);
      if (f.perm && !canWrite(sess, f.perm)) return json({ error: "ممنوع — تعديل «" + k + "» محتاج صلاحية" }, 403);
      const v = patch[k];
      if (v != null && String(v).length > (f.max || 200)) errsE[k] = "القيمة طويلة أوي في «" + k + "»";
      else if (f.check) {
        const e = f.check(v);
        if (e) errsE[k] = e;
      }
    }
    /* ٥.١.١: نفس دالة التحقق الموحّدة — بتضيف قواعد الحقول المشتركة (زي تطابق الرقم القومي مع الميلاد) */
    const nonEmpty = {};
    keysE.forEach((k) => { const v = patch[k]; if (v != null && String(v).trim() !== "") nonEmpty[k] = v; });
    const vvE = validateFields(nonEmpty);
    Object.keys(vvE.errors).forEach((k) => { if (!errsE[k]) errsE[k] = vvE.errors[k]; });
    const more = memberPatchCheck(patch);
    Object.keys(more).forEach((k) => { if (!errsE[k]) errsE[k] = more[k]; });
    if (Object.keys(errsE).length) {
      const firstE = Object.keys(errsE)[0];
      return json({ error: errsE[firstE], field: firstE, errors: errsE }, 400);
    }
    const doc = await docLoad(env);
    let idsE = Array.isArray(b.ids) ? b.ids.slice(0, 200) : b.id ? [b.id] : [];
    const keysIn = Array.isArray(b.keys) ? b.keys.slice(0, 200) : b.key ? [b.key] : [];
    for (const kk of keysIn) {
      const hit = doc.members.find((x) => x.k === String(kk));
      if (hit) idsE.push(hit.id);
    }
    idsE = idsE.map(Number).filter(Boolean);
    if (!idsE.length) return bad("محتاج تحدد فرد واحد على الأقل");
    if (idsE.length > 200) return bad("التعديل الجماعي أقصى ٢٠٠ فرد");
    for (const idF of idsE) {
      const mF = doc.members.find((x) => x.id === idF);
      const fzE = mF ? await freezeHitFor(env, mF.k) : null;
      if (fzE) return json({ error: "السجل متجمّد (" + String(fzE.label || "") + ") — لازم حد بصلاحية يفك التجميد الأول", code: 403 }, 403);
    }

    if (sc) {
      const outSec = idsE.filter((id) => { const mm0 = doc.members.find((x) => x.id === id); return !mm0 || mm0.sector !== sc; });
      if (outSec.length) return json({ error: "ممنوع — فيه أفراد بره قطاعك", code: 403 }, 403);
    }
    // خطوة ٤: المرحلة معروفة، ولو الصف لسه متسق مع سلم قطاعه الجديدة لازم تفضل جواه.
    // الصفوف القديمة اللي مرحلتها أصلاً بره سلم القطاع بتتحفظ بتحذير مش بمنع (زي أشبال/رابعة ابتدائي في البيانات الحقيقية).
    if (patch.stage != null) {
      const stgE = String(patch.stage || "").trim();
      if (!stageKnown(stgE)) return json({ error: "المرحلة «" + stgE + "» مش من مراحل المجموعة", field: "stage", code: 400 }, 400);
      const badStage = idsE.map((id) => doc.members.find((x) => x.id === id)).filter((m) => m && String(m.stage || "") !== stgE && stageAllowed(m.sector, m.stage) && !stageAllowed(m.sector, stgE));
      if (badStage.length) return json({ error: "المرحلة «" + stgE + "» مش من قطاع " + badStage[0].sector, field: "stage", code: 400 }, 400);
    }
    const nidE = nidDigits(patch.nid == null ? "" : patch.nid);
    if (nidE) {
      const dup = doc.members.find((x) => idsE.indexOf(Number(x.id)) < 0 && nidDigits(x.nid || "") === nidE);
      if (dup) return json({ error: "الرقم القومي ده مسجل بالفعل لفرد تاني في «" + dup.sector + "»", field: "nid", code: 400 }, 400);
    }
    const whoE = String(sess.name || "الادمن").slice(0, 40);
    const nowE = (/* @__PURE__ */ new Date()).toISOString();
    const outE = { ok: true, updated: 0, scanned: 0, changed: [], src: "kv-doc" };
    for (const id of idsE) {
      const m = doc.members.find((x) => x.id === id);
      outE.scanned++;
      if (!m) { outE.changed.push({ id, skip: "الفرد مش موجود" }); continue; }
      const ch = [];
      for (const k of keysE) {
        const before = m[k] == null ? "" : String(m[k]);
        const rawE = k === "birth" ? birthNorm(patch[k]) : patch[k];
        const after = k === "req" ? String(Number(patch[k] || 0)) : rawE == null ? "" : String(rawE);
        if (before === after) continue;
        m[k] = k === "req" ? Number(patch[k] || 0) : rawE;
        ch.push({ field: k, before, after });
      }
      if (!ch.length) continue;
      outE.updated++;
      outE.changed.push({ id, fields: ch });
      for (const c of ch) {
        docLog(doc, { at: nowE, actor: whoE, kind: "edit", memberId: id, member: m.name, field: c.field, before: c.before, after: c.after, note: "تعديل من التطبيق" });
      }
    }
    if (outE.updated) await docSave(env, doc);
    return json(outE);
  }
  if (p === "/api/att" && !tablesMode(env)) {
    const doc = await docLoad(env);
    if (!Array.isArray(doc.att)) doc.att = [];
    if (!Array.isArray(doc.meetings)) doc.meetings = [];
    const attOut = () => doc.att.slice().filter((a) => !sc || String(a.key || "").split("|")[0] === sc).sort((a, b) => String(b.ts || "").localeCompare(String(a.ts || "")) || (b.id - a.id)).map((a) => ({ id: a.id, key: a.key, event: a.event || "اجتماع", ts: a.ts || "", who: a.by || "", status: a.status || "present", member: a.member || "" }));
    if (req.method === "GET") return json({ att: attOut(), src: "kv-doc" });
    const b = await req.json().catch(() => ({}));
    const whoA = String(sess.name || "النظام").slice(0, 40);
    const opA = String(b.op || "");
    const meetFor = (ev, date) => {
      let m = doc.meetings.find((x) => x.name === ev && x.date === date);
      if (!m) {
        m = { id: ++doc.seq, name: ev, date, by: whoA, ts: (/* @__PURE__ */ new Date()).toISOString() };
        doc.meetings.push(m);
      }
      return m;
    };
    if (opA === "mark") {
      const keysA = Array.isArray(b.keys) ? b.keys.slice(0, 3000) : [];

      const keysOut = keysA.filter((kk) => sc && String(kk).split("|")[0] !== sc);
      if (keysOut.length) return bad("ممنوع — فيه أفراد بره قطاعك", 403);      const ev = String(b.event || "اجتماع").slice(0, 60);
      const date = String(b.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 20);
      const mk = meetFor(ev, date);
      const unresolved = [];
      let marked = 0;
      for (const kk of keysA) {
        const m = doc.members.find((x) => x.k === String(kk));
        if (!m) { unresolved.push(String(kk)); continue; }
        const ex = doc.att.find((a) => a.key === m.k && a.ts === date);
        if (ex) { ex.status = "present"; ex.event = ev; ex.by = whoA; }
        else doc.att.push({ id: ++doc.seq, key: m.k, member: m.name, event: ev, ts: date, status: "present", by: whoA });
        marked++;
      }
      docLog(doc, { at: (/* @__PURE__ */ new Date()).toISOString(), actor: whoA, kind: "att", field: "حضور", before: "", after: ev + " · " + date, note: "تسجيل حضور " + marked });
      await docSave(env, doc);
      return json({ ok: true, marked, unresolved, meetingId: mk.id, att: attOut().slice(0, 20), src: "kv-doc" });
    }
    if (opA === "del") {
      const keyD = String(b.key || "");
      const dateD = String(b.date || "").slice(0, 20);
      const beforeN = doc.att.length;
      doc.att = doc.att.filter((a) => !(a.key === keyD && (!dateD || a.ts === dateD)));
      doc.__del = true;
      if (doc.att.length === beforeN) return bad("مفيش حضور مسجل بالاسم ده", 404);
      docLog(doc, { at: (/* @__PURE__ */ new Date()).toISOString(), actor: whoA, kind: "att", field: "حضور", before: keyD + (dateD ? " · " + dateD : ""), after: "محذوف", note: "حذف حضور" });
      await docSave(env, doc);
      return json({ ok: true, att: attOut().slice(0, 20), src: "kv-doc" });
    }
    if (opA === "meeting.add") {
      const ev = String(b.event || b.name || "اجتماع").slice(0, 60);
      const date = String(b.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 20);
      const mk = meetFor(ev, date);
      await docSave(env, doc);
      return json({ ok: true, meetingId: mk.id, src: "kv-doc" });
    }
    if (opA === "meeting.del") {
      const idM = parseInt(b.id || "0", 10);
      const mm = doc.meetings.find((x) => x.id === idM);
      if (!mm) return bad("الاجتماع مش موجود", 404);
      if (doc.att.some((x) => x.event === mm.name && x.ts === mm.date)) return bad("الاجتماع عليه حضور مسجل — امسح الحضور الأول", 409);
      doc.meetings = doc.meetings.filter((x) => x.id !== idM);
      doc.__del = true;
      docLog(doc, { at: (/* @__PURE__ */ new Date()).toISOString(), actor: whoA, kind: "att", field: "اجتماع", before: mm.name + " · " + mm.date, after: "محذوف", note: "حذف اجتماع فاضي" });
      await docSave(env, doc);
      return json({ ok: true, src: "kv-doc" });
    }
    if (opA === "meetings") {
      const ms = doc.meetings.slice().sort((a, b2) => String(b2.date || "").localeCompare(String(a.date || ""))).map((m) => ({ id: m.id, name: m.name, meeting_date: m.date, n: doc.att.filter((a) => a.event === m.name && a.ts === m.date).length }));
      return json({ meetings: ms, src: "kv-doc" });
    }
    return bad("عملية غير معروفة");
  }
  if (p === "/api/member/add" && req.method === "POST") {
    if (!canWrite(sess, "edit")) return denyP("edit");
    const b = await req.json().catch(() => ({}));
    const doc = await docLoad(env);
    const nameN = String(b.name || "").trim();
    const sectorN = String(b.sector || "").trim();
    const stageN = String(b.stage || "").trim();
    const nidN = nidDigits(b.nid || "");
    const birthN = birthNorm(String(b.birth || "").trim());
    const notesN = String(b.notes || "");
    const statusN = String(b.status || "نشط").trim();
    const errsN = {};
    const eName = nameCheck(nameN); if (eName) errsN.name = eName;
    ["phone1", "phone2", "phone3"].forEach((k) => { const v = String(b[k] || "").trim(); if (v) { const e = phoneCheck(v); if (e) errsN[k] = e; } });
    if (nidN) { const eNid = nidCheck(nidN); if (eNid) errsN.nid = eNid; }
    if (!sectorN) errsN.sector = "اختار القطاع";
    else if (!sectorKey(sectorN)) errsN.sector = "القطاع مش من قايمة القطاعات";
    else if (stageN && !stageAllowed(sectorN, stageN)) errsN.stage = "المرحلة دي مش من قطاع " + sectorN;
    const birthRawN = String(b.birth || "").trim();
    if (birthRawN && !birthOk(birthRawN)) errsN.birth = "تاريخ الميلاد مش صالح";
    if (notesN.length > 200) errsN.notes = "الملاحظات أقصى ٢٠٠ حرف";
    if (MEMBER_STATUS.indexOf(statusN) < 0) errsN.status = "الحالة لازم تكون: نشط أو غير نشط";
    if (nidN && doc.members.some((x) => nidDigits(x.nid || "") === nidN)) errsN.nid = "الرقم القومي ده مسجل بالفعل لفرد تاني";
    if (sc && sectorN && sectorN !== sc) errsN.sector = "ممنوع — بتضيف بره قطاعك";
    const reqN = Number(b.req == null || b.req === "" ? 0 : b.req);
    if (!isFinite(reqN) || reqN < 0) errsN.req = "المطلوب لازم يكون صفر أو أكتر";
    if (Object.keys(errsN).length) {
      const fN = Object.keys(errsN)[0];
      return json({ error: errsN[fN], field: fN, errors: errsN }, 400);
    }
    const nowN = (/* @__PURE__ */ new Date()).toISOString();
    const whoN = String(sess.name || "الادمن").slice(0, 40);
    const rosterN = doc.members.filter((x) => x.sector === sectorN).reduce((a, x) => Math.max(a, Number(x.roster_no || 0)), 0) + 1;
    const idN = doc.members.reduce((a, x) => Math.max(a, Number(x.id || 0)), 0) + 1;
    const mN = { id: idN, k: sectorN + "|" + rosterN, sector: sectorN, roster_no: String(rosterN), sheet_row: "",
      name: nameN, stage: stageN, ps: "", phone1: String(b.phone1 || ""), sib: String(b.has_sib || ""), sib_name: String(b.sib_name || ""),
      sib_sector: String(b.sib_sector || ""), p1: "0", p2: "0", p3: "0", sheet_paid: "0", lf: "", req: reqN,
      birth: birthN, health: String(b.health || ""), notes: notesN, nid: nidN, status: statusN,
      gender: String(b.gender || ""), school: String(b.school || ""), confessor: String(b.confessor || ""),
      area: String(b.area || ""), address: String(b.address || ""), location: String(b.location || ""),
      birth_day: String(b.birth_day || ""), birth_month: String(b.birth_month || ""), birth_year: String(b.birth_year || ""), stage_year: String(b.stage_year || ""),
      hobbies: String(b.hobbies || ""),
      created_at: nowN, created_by: whoN };
    doc.members.push(mN);
    doc.updated_at = nowN;
    docLog(doc, { at: nowN, actor: whoN, kind: "add", memberId: Number(idN), member: nameN, field: "فرد جديد",
      before: "", after: [sectorN, stageN, statusN].join(" · "), note: "إضافة من التطبيق" });
    await docSave(env, doc);
    const warnN = sectorN && stageN && !stageAllowed(sectorN, stageN) ? ["المرحلة «" + stageN + "» مش في سلم قطاع " + sectorN + " — اتسجلت زي ما هي وبتظهر في فحص البيانات"] : [];
    return json({ ok: true, id: mN.id, key: mN.k, member: mN, warnings: warnN, src: "kv-doc" });
  }
  if (p === "/api/member/del" && req.method === "POST") {
    if (!canWrite(sess, "edit")) return denyP("edit");
    const b = await req.json().catch(() => ({}));
    const doc = await docLoad(env);
    const idD = Number(b.id || 0);
    const keyD = String(b.key || "").trim();
    const mD = idD ? doc.members.find((x) => Number(x.id) === idD) : keyD ? doc.members.find((x) => x.k === keyD) : null;
    if (!mD) return bad("الفرد مش موجود", 404);
    if (sc && mD.sector !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
    const beforeD = memberStatusOf(mD);
    // الحالة الخام مش المطبّعة: memberStatusOf بتحوّل «محذوف» لـ«غير نشط»، فالفحص القديم
    // كان مستحيل يشتغل، والحذف التاني كان بيرجع نجاح كامل ويكتب سطر تدقيق مكرر.
    if (String(mD.status || "").trim() === "محذوف") return json({ ok: true, already: true, id: mD.id, status: "محذوف" });
    const nowD = (/* @__PURE__ */ new Date()).toISOString();
    const whoD = String(sess.name || "الادمن").slice(0, 40);
    mD.status = "محذوف";
    mD.deleted_at = nowD;
    mD.deleted_by = whoD;
    doc.updated_at = nowD;
    docLog(doc, { at: nowD, actor: whoD, kind: "del", memberId: Number(mD.id), member: mD.name, field: "الحالة",
      before: beforeD, after: "محذوف", note: "حذف من التطبيق — البيانات متسجلة والأثر باقي" });
    await docSave(env, doc);
    return json({ ok: true, id: mD.id, key: mD.k, status: "محذوف", soft: true, src: "kv-doc" });
  }
  if (p === "/api/family") {
    const doc = await docLoad(env);
    const qFam = String(u.searchParams.get("q") || "").trim();
    if (qFam) {
      // بحث الأسرة: بيدور في اسم الفرد وفي اسم الأخ/الأسرة وبيرجع كل مطابق.
      const hitF = scoped(doc.members).filter((m) => memberStatusOf(m) === "نشط" && ((m.name || "").indexOf(qFam) >= 0 || (m.sib_name || "").indexOf(qFam) >= 0));
      const outF = hitF.slice(0, 200).map((m) => ({ id: m.id, key: m.k, name: m.name, sector: m.sector, stage: m.stage, roster_no: m.roster_no, sib_name: m.sib_name || "", status: memberStatusOf(m) }));
      return json({ q: qFam, total: hitF.length, rows: outF, src: "kv-doc" });
    }
    const idF = Number(u.searchParams.get("member") || u.searchParams.get("id") || 0);
    const keyF = String(u.searchParams.get("key") || "").trim();
    const m = idF ? doc.members.find((x) => x.id === idF) : keyF ? doc.members.find((x) => x.k === keyF) : null;
    if (!m) return bad("محتاج رقم الفرد", 400);
    if (sc && m.sector !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
    const famKey = String(m.sib_name || "").trim();
    const sibSec = String(m.sib_sector || "").trim();
    let rows = [m];
    if (famKey) {
      const sibs = doc.members.filter((x) => x.id !== m.id && ((x.name || "").indexOf(famKey) === 0 || (m.sib && x.k === m.sib)));
      const pick = sibSec ? sibs.filter((x) => x.sector === sibSec) : sibs;
      rows = rows.concat(pick.length ? pick : sibs);
    }
    rows = scoped(rows);
    const out = rows.map((x) => ({ id: x.id, key: x.k, name: x.name, sector: x.sector, stage: x.stage, roster_no: x.roster_no,
      req: feeReqOf(x), paid: docPaid(x, doc), left_amt: docLeft(x, doc) }));
    const tot = out.reduce((a, x) => ({ n: a.n + 1, req: a.req + x.req, paid: a.paid + x.paid, left: a.left + x.left_amt }), { n: 0, req: 0, paid: 0, left: 0 });
    return json({ family_key: famKey, rows: out, totals: tot, src: "kv-doc",
      note: famKey ? (out.length > 1 ? "" : "مفيش فرد تاني في الشيت بنفس اسم الأخ (" + famKey + ") — راجع اسم الأخ في بيانات الفرد") : "الفرد ده مش مسجّل عليه أخ في الشيت — سجّل اسم الأخ عشان الأسرة تتجمّع" });
  }
  if (p === "/api/report") {
    const doc = await docLoad(env);
    const F = {
      sector: String(u.searchParams.get("sector") || "").trim(),
      stage: String(u.searchParams.get("stage") || "").trim(),
      pay: String(u.searchParams.get("pay") || "").trim(),
      att: String(u.searchParams.get("att") || "").trim()
    };
    const attKeys = {};
    (doc.att || []).forEach((a) => { attKeys[a.key] = 1; });
    const pick = (skip) => scoped(doc.members).filter((m) => {
      if (F.sector && skip !== "sector" && m.sector !== F.sector) return false;
      if (F.stage && skip !== "stage" && m.stage !== F.stage) return false;
      const pd = docPaid(m, doc);
      if (F.pay === "paid" && !(pd > 0)) return false;
      if (F.pay === "unpaid" && pd > 0) return false;
      if (F.att === "has" && !attKeys[m.k]) return false;
      if (F.att === "none" && attKeys[m.k]) return false;
      return true;
    });
    const n = pick("").length;
    const secMap = {}, stMap = {};
    pick("sector").forEach((m) => { const k = m.sector || ""; secMap[k] = (secMap[k] || 0) + 1; });
    pick("stage").forEach((m) => { const k = m.stage || ""; stMap[k] = (stMap[k] || 0) + 1; });
    const sectors = Object.keys(secMap).map((k) => ({ sector: k, n: secMap[k] })).sort((a, b) => b.n - a.n);
    const stages = Object.keys(stMap).map((k) => ({ stage: k, n: stMap[k] })).sort((a, b) => b.n - a.n);
    const out = { n, base: doc.members.length, filters: { sector: F.sector, stage: F.stage, pay: F.pay || "all", att: F.att || "all" },
      applied: ["sector", "stage", "pay", "att"].filter((k) => F[k] && F[k] !== "all"),
      sectors, stages, groups: [], src: "kv-doc", at: doc.updated_at,
      rule: "التقرير أعداد بس — مفيش أسماء ولا أرقام تليفونات في الرد" };
    if (paid) {
      out.paid_n = pick("").filter((m) => docPaid(m, doc) > 0).length;
    } else out.moneyHidden = true;
    return json(out);
  }
  if (p === "/api/alarms") {
    if (!money && !paid) return json({ error: "ممنوع — مالكش صلاحية الفلوس", need: "money", code: 403 }, 403);
    const doc = await docLoad(env);
    const days = Number(await ruleVal(env, "custody_days", 14)) || 14;
    const list = scoped(doc.members);
    const alarms = [];
    const over = list.filter((m) => { const r0 = feeReqOf(m); return r0 != null && r0 > 0 && docPaid(m, doc) > r0; });
    alarms.push({ code: "overpaid", go: "card", title: "فرد دفع أكتر من المطلوب", count: over.length,
      sample: over.slice(0, 10).map((m) => ({ id: m.id, name: m.name, sector: m.sector, roster_no: m.roster_no, req: feeReqOf(m), paid: docPaid(m, doc) })),
      hint: "المدفوع أكبر من المطلوب — يا إما المطلوب ناقص يا إما الدفعة غلط" });
    const noReq = list.filter((m) => docPaid(m, doc) > 0 && !feeDefined(m));
    alarms.push({ code: "pay_no_req", go: "card", title: "دفعات مسجلة على فرد من غير رسم معرّف", count: noReq.length,
      sample: noReq.slice(0, 10).map((m) => ({ id: m.id, name: m.name, sector: m.sector, roster_no: m.roster_no, paid: docPaid(m, doc) })),
      hint: "المدفوع موجود والفرد من غير رسم معرّف — يا إما الربط بالرسوم ناقص يا إما الدفعة مش مربوطة بحق" });
    const byId = {};
    doc.members.forEach((m) => { byId[m.id] = 1; });
    const orphans = (doc.payments || []).filter((x) => !x.voided && !byId[x.memberId]);
    alarms.push({ code: "pay_no_member", go: "money", title: "دفعة من غير فرد مربوط", count: orphans.length,
      sample: orphans.slice(0, 10).map((x) => ({ receipt: x.receipt, amount: x.amount })),
      hint: "دفعة سارية مش مربوطة بعضو — الاسم مش مطابق لأي فرد" });
    const moves = Array.isArray(doc.kv && doc.kv.store_moves) ? doc.kv.store_moves : [];
    const cutoff = Date.now() - days * 864e5;
    const oldCustody = moves.filter((c) => {
      const st = String(c.state || "");
      if (st !== "عهدة" && st !== "مستني موافقة") return false;
      const t = c.ts ? new Date(c.ts).getTime() : 0;
      return t && t < cutoff;
    });
    alarms.push({ code: "custody_old", go: "store", title: "عهدة قديمة لسه ما رجعتش", count: oldCustody.length, days,
      hint: "عهد مفتوحة أقدم من " + days + " يوم — القاعدة «custody_days»" });
    let unavailable = [];
    let cashSrc = "d1";
    try {
      const q1 = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_payment r WHERE r.voided::text = '0' AND NOT EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id)").first();
      const q3 = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_payment r WHERE r.voided = 1 AND EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id)").first();
      const qp = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM rel_payment WHERE voided = 0").first();
      const qc = await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN direction = 'in' THEN amount ELSE -amount END),0) AS s FROM rel_cash WHERE payment_id IS NOT NULL").first();
      const nNoCash = q1 ? Number(q1.n || 0) : 0;
      const nVoidCash = q3 ? Number(q3.n || 0) : 0;
      const sumP = qp ? Number(qp.s || 0) : 0;
      const sumC = qc ? Number(qc.s || 0) : 0;
      const diff = Math.round((sumP - sumC) * 100) / 100;
      alarms.push({ code: "pay_no_cash", go: "money", title: "دفعة مسجلة من غير قيد في الخزنة", count: nNoCash,
        hint: "كل دفعة سارية لازم يكون لها حركة في الخزنة — اللي من غير حركة بيبان هنا" });
      alarms.push({ code: "cash_mismatch", go: "cash", title: "حركات الخزنة المربوطة مش مساوية للدفعات", count: diff === 0 ? 0 : 1,
        sum_payments: sumP, sum_cash: sumC, diff, hint: "الفرق بين مجموع الدفعات السارية ومجموع الحركات المربوطة بيها" });
      alarms.push({ code: "voided_with_cash", go: "money", title: "دفعة ملغية ولسه ليها قيد خزنة", count: nVoidCash,
        hint: "الدفعة اتلغت والقيد لسه موجود — لازم يتشال أو يتعاد" });
    } catch (e) {
      cashSrc = "unavailable";
      unavailable = [
        { code: "pay_no_cash", title: "دفعة مسجلة من غير قيد في الخزنة", why: "قاعدة بيانات الدفعات مش متاحة من المسار ده دلوقتي، فالفحص مش ممكن." },
        { code: "cash_mismatch", title: "حركات الخزنة المربوطة مش مساوية للدفعات", why: "نفس السبب — من غير بيانات الدفعات مفيش مقارنة." },
        { code: "voided_with_cash", title: "دفعة ملغية ولسه ليها قيد خزنة", why: "نفس السبب — الإلغاء والقيد مش متاحين للمقارنة." }
      ];
    }
    let legacyCash = 0;
    try {
      const rawC3 = await kvRawGet(env, "cash");
      const books3 = rawC3 ? JSON.parse(rawC3) : [];
      (books3 || []).forEach((b) => (b.entries || []).forEach((e) => { if (!e.receipt) legacyCash++; }));
    } catch (e) {
    }
    /* تنبيه الرئيسية = اللي المستخدم يقدر يعمل منه حاجة. عيوب البيانات بتترجع في data_quality
       لشاشة فحص البيانات (أدمن) — مش بتتحسب ضمن تنبيهات الرئيسية ولا عدّادها. */
    try {
      const nNoNid = await env.DB.prepare("SELECT COUNT(*) AS n FROM members WHERE (nid IS NULL OR btrim(nid) = '') AND COALESCE(status,'') <> '\u063A\u064A\u0631 \u0646\u0634\u0637'").first();
      alarms.push({ code: "no_nid", go: "members", title: "\u0641\u0631\u062F \u0645\u0646 \u063A\u064A\u0631 \u0631\u0642\u0645 \u0642\u0648\u0645\u064A", count: Number((nNoNid || {}).n || 0), hint: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u0648\u0645\u064A \u0647\u0648 \u0647\u0648\u064A\u0629 \u0627\u0644\u0641\u0631\u062F \u2014 \u0627\u0644\u0644\u064A \u0645\u0646\u063A\u064A\u0631\u0647 \u0628\u064A\u0628\u0627\u0646 \u0647\u0646\u0627 \u0644\u062D\u062F \u0645\u0627 \u064A\u062A\u0645\u0644\u0649" });
      const nDup = await env.DB.prepare("SELECT COUNT(*) AS n FROM (SELECT nid FROM members WHERE COALESCE(btrim(nid),'') <> '' GROUP BY nid HAVING COUNT(*) > 1) t").first();
      alarms.push({ code: "dup_nid", go: "members", title: "\u0631\u0642\u0645 \u0642\u0648\u0645\u064A \u0645\u0643\u0631\u0631", count: Number((nDup || {}).n || 0), hint: "\u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0639\u0644\u0649 \u0623\u0643\u062A\u0631 \u0645\u0646 \u0641\u0631\u062F \u2014 \u063A\u0627\u0644\u0628\u0627\u064B \u062E\u0637\u0623 \u0625\u062F\u062E\u0627\u0644" });
      const allS = (await env.DB.prepare("SELECT sector, stage FROM members").all()).results || [];
      const off = allS.filter((r) => r.stage && !stageAllowed(String(r.sector || ""), String(r.stage || ""))).length;
      alarms.push({ code: "stage_off_ladder", go: "members", title: "\u0645\u0631\u062D\u0644\u0629 \u0645\u0634 \u0645\u0646 \u0633\u0644\u0645 \u0627\u0644\u0642\u0637\u0627\u0639", count: off, hint: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u062A\u0633\u062C\u0644\u062A \u0632\u064A \u0645\u0627 \u0647\u064A \u0648\u0645\u0627\u062A\u0639\u062F\u0644\u062A\u0634 \u2014 \u0628\u062A\u0628\u0627\u0646 \u0647\u0646\u0627 \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629" });
    } catch (e) {}
    const ACTIONABLE = { overpaid: 1, pay_no_req: 1, custody_old: 1 };
    alarms.forEach((a) => { a.actionable = !!ACTIONABLE[a.code]; });
    const dqAlarms = alarms.filter((a) => !a.actionable);
    const actAlarms = alarms.filter((a) => a.actionable);
    const badN = actAlarms.filter((x) => x.count > 0).length;
    return json({ ok: badN === 0, count: badN, alarms: actAlarms, data_quality: dqAlarms, unavailable, cash_src: cashSrc, legacy_cash_no_receipt: legacyCash, rules: { custody_days: days },
      checked_at: (new Date()).toISOString(), src: "kv-doc", note: unavailable.length
        ? "في " + unavailable.length + " فحوص مش ممكنة دلوقتي ومكتوب سببها في unavailable."
        : "كل الفحوص اتحسبت: الأربعة الأساسية وثلاثة فحوص الخزنة." });
  }
  if (p === "/api/search") {
    const doc = await docLoad(env);
    const q = String(u.searchParams.get("q") || "").trim();
    const out = { q, members: [], pays: [], camps: [], custody: [], total: 0, scope: sc, src: "kv-doc" };
    if (q.length >= 2) {
      out.members = scoped(doc.members).filter((m) => (m.name || "").indexOf(q) >= 0 || String(m.roster_no) === q || String(m.phone1 || "").indexOf(q) >= 0)
        .slice(0, 25).map((m) => maskMember(sess, Object.assign(docMemberOut(m, doc), { name: m.name, sector: m.sector, stage: m.stage, phone1: m.phone1 })));
      out.pays = (doc.payments || []).filter((x) => !x.voided && ((x.receipt || "").indexOf(q) >= 0 || (x.name || "").indexOf(q) >= 0))
        .slice(-15).reverse().filter((x) => !sc || x.sector === sc)
        .map((x) => ({ id: x.id, receipt: x.receipt, amount: x.amount, ts: x.ts, member_id: x.memberId, name: x.name, sector: x.sector }));
      const camps = Array.isArray(doc.kv && doc.kv.events) ? doc.kv.events : [];
      out.camps = camps.filter((c) => (c.name || "").indexOf(q) >= 0).slice(0, 10).map((c) => ({ id: c.id, name: c.name, price: Number(c.price || 0), days: Number(c.days || 0) }));
      const moves = Array.isArray(doc.kv && doc.kv.store_moves) ? doc.kv.store_moves : [];
      out.custody = moves.filter((c) => (c.item_name || c.item || "").indexOf(q) >= 0 || (c.member || c.who || "").indexOf(q) >= 0)
        .slice(-10).reverse().filter((c) => !sc || !c.sector || c.sector === sc)
        .map((c) => ({ id: c.id, item: c.item_name || c.item || "", qty: c.qty, direction: c.direction || c.state || "", ts: c.ts, name: c.member || c.who || "", sector: c.sector || "" }));
      if (!(canSee(sess, "money") || canSee(sess, "paid"))) { out.pays = []; out.total = out.members.length + out.camps.length + out.custody.length; }      out.total = out.members.length + out.pays.length + out.camps.length + out.custody.length;
    }
    return json(out);
  }
  if (p === "/api/member" && req.method === "GET") {
    const docM = await dataDoc(env);
    const kkM = String(u.searchParams.get("key") || "");
    const cidM = parseInt(u.searchParams.get("id") || "0", 10);
    let mM = cidM ? docM.members.find((x) => x.id === cidM) : null;
    if (!mM && kkM) {
      mM = docM.members.find((x) => x.k === kkM);
      if (!mM) {
        const pM = kkM.split("|");
        const sM = pM[0] || "";
        const rM = Number(pM[1] || 0);
        mM = docM.members.find((x) => x.sector === sM && (x.roster_no === rM || x.sheet_row === rM));
      }
    }
    if (!mM) return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
    if (sc && mM.sector !== sc) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062F \u062F\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
    const audM = (docM.changes || []).filter((c) => c.memberId === mM.id).slice(-20).reverse()
      .map((c) => ({ ts: c.at, actor: c.actor, field: c.field || "", before: c.before || "", after: c.after == null ? "" : String(c.after), what: c.note || c.kind || "" }));
    return json({ member: maskMember(sess, docMemberOut(mM, docM)), audit: audM, src: "kv-doc" });
  }
  if (p === "/api/card" && req.method === "GET") {
    const doc = await docLoad(env);
    const ckk = String(u.searchParams.get("key") || "");
    let cid = parseInt(u.searchParams.get("id") || "0", 10);
    /* صاحب الكارت بيشوف كارته هو بس */
    if (sess.memberKey && cid) {
      const mm0 = doc.members.find((x) => Number(x.id) === cid);
      if (!mm0 || String(mm0.k || "") !== String(sess.memberKey)) return json({ error: "ممنوع — ده مش كارته", code: 403 }, 403);
    }
    let m = cid ? doc.members.find((x) => x.id === cid) : null;
    if (!m && ckk) {
      m = doc.members.find((x) => x.k === ckk);
      if (!m) {
        const parts = ckk.split("|");
        const csec = parts[0] || "";
        const crest = Number(parts[1] || 0);
        m = doc.members.find((x) => x.sector === csec && (x.roster_no === crest || x.sheet_row === crest));
      }
    }
    if (!m) return bad("مش موجود", 404);
    if (sc && m.sector !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
    const myPays = (doc.payments || []).filter((x) => x.memberId === m.id && !x.voided);
    const pays = myPays.slice(-12).reverse().map((x) => ({ id: x.id, receipt: x.receipt, amount: x.amount, ts: x.ts, kind: x.way || "", extra: !!x.extra, extra_reason: x.extra_reason || "" }));
    const paySum = myPays.reduce((a, x) => a + Number(x.amount || 0), 0);
    const myAtt = (doc.att || []).filter((a) => a.key === m.k);
    // D-14: تفاصيل الحضور والعهدة على الكارت (حقول مضافة، مفيش حقل قديم بيتغير)
    const attList = myAtt.slice(-24).reverse().map((a) => ({
      date: String(a.ts || "").slice(0, 10), event: a.event || "اجتماع",
      status: (["present", "\u062D\u0636\u0631", "P"].indexOf(String(a.status)) >= 0) ? "حضر" : "غاب"
    }));
    let custodyList = [];
    try {
      if (tablesMode(env)) {
        const cl = await env.DB.prepare("SELECT c.id, c.qty, c.ts, c.return_ts, c.state, c.expected_return, i.name AS iname FROM rel_custody c LEFT JOIN lk_item i ON i.id = c.item_id WHERE c.member_id = ? ORDER BY c.id DESC LIMIT 24").bind(m.id).all();
        custodyList = (cl.results || []).map((x) => ({
          id: Number(x.id), item: x.iname || "", qty: Number(x.qty || 0),
          out_date: x.ts ? String(x.ts).slice(0, 10) : "",
          expected_return: x.expected_return ? String(x.expected_return).slice(0, 10) : "",
          state: (x.return_ts || String(x.state || "").indexOf("رجوع") >= 0) ? "مرتجع" : "معاه"
        }));
      }
    } catch (e) {}
    const myLog = (doc.changes || []).filter((c) => c.memberId === m.id).slice(-10).reverse()
      .map((c) => ({ ts: c.at, who: c.actor, what: c.note || c.kind || "", field: c.field || "", before: c.before || "", after: c.after == null ? "" : String(c.after) }));
    const pd = docPaid(m, doc);
    const reqD = docReqRows(m, doc);
    const member = maskMember(sess, Object.assign({}, m, { num: m.roster_no, paid: pd, left_amt: docLeft(m, doc), sheet_paid: m.sheet_paid, status: memberStatusOf(m), nid: m.nid || "",
      req_rows: reqD.rows, req_year: reqD.year, req_total: reqD.total, req_left: reqD.left_total, req_sub_left: reqD.sub_left,
      req_act_left: reqD.act_left, req_has_act: reqD.has_act, req_defined: feeDefined(m), exempt: feeExempt(m) }));
    const famCard = famList(m, doc);
    const out = {
      member,
      can_edit: canWrite(sess, "edit"),
      me_member: String(sess.memberKey || ""),
      family: famCard,
      money: { paid: pd, req: docReq(m), req_defined: feeDefined(m), exempt: feeExempt(m), left: docLeft(m, doc), sheet_paid: Number(m.sheet_paid || 0), pay_sum: paySum, mode: "kv-doc", diff: pd - Number(m.sheet_paid || 0) },
      pays, paySum, camp: null,
      att: myAtt.length ? { total: myAtt.length, present: myAtt.filter((a) => a.status === "present").length } : null,
      att_list: attList, custody_list: custodyList,
      audit: myLog, at: doc.updated_at, cached: false, src: "kv-doc"
    };
    /* D-004: المنصب حقل مضاف جوه رد الكارت (وضع kv) — مفيش أي حقل قديم بيتغير */
    try {
      const stR = await kvRawGet(env, "structure");
      const stO = stR ? JSON.parse(stR) : {};
      const mkP = (out.member && out.member.k) ? String(out.member.k) : "";
      const mpP = (stO.positions || []).filter(function (x) { return String(x.member_key || "") === mkP; })[0];
      out.position = mpP ? { id: mpP.id, label: mpP.label || "", title: mpP.title || "", dept: mpP.dept || "" } : null;
    } catch (e) { out.position = null; }
    if (!paid) { delete out.money; out.pays = []; out.paySum = 0; }
    return json(out);
  }
  if (p === "/api/campfin" && !tablesMode(env)) {
    const doc = await docLoad(env);
    let actsL = [];
    try { const ra = await kvJson(env, "acts", []); actsL = Array.isArray(ra) ? ra : []; } catch (e) {}
    let campPrice = 1800;
    try { const rc = await kvJson(env, "camp", null); if (rc) campPrice = Number(rc.price || 1800); } catch (e) {}
    if (!actsL.length) actsL = [{ id: "camp2027", name: "معسكر ٢٠٢٧", kind: "معسكر", regs: [] }];
    // المعسكر بيتقري من نفس السجل اللي فيه الحالات (acts) — عشان المطلوب هنا يطابق شاشة المعسكر بالحرف
    const campList = actsL.filter((a) => a.kind === "معسكر");
    const camps = campList.map((c) => {
      const regs = Array.isArray(c.regs) ? c.regs.length : 0;
      const price = Number(c.price != null ? c.price : campPrice);
      const tierO = campTiersOf(doc, c, price);
      const expected = tierO.total;
      const linked = (doc.payments || []).filter((x) => !x.voided && x.campId === c.id);
      const paid = linked.reduce((a, x) => a + Number(x.amount || 0), 0);
      return { id: c.id, name: c.name, price, days: Number(c.days || 0), regs, expected, paid, left: Math.max(expected - paid, 0),
        paid_direct: paid, year_id: null, tiers: tierO.tiers, no_price: tierO.no_price,
        has_cases: tierO.has_cases, cases: tierO.cases, no_case: tierO.no_case };
    });
    const totals = camps.reduce((a, c) => ({ regs: a.regs + c.regs, expected: a.expected + c.expected, paid: a.paid + c.paid, left: a.left + c.left }), { regs: 0, expected: 0, paid: 0, left: 0 });
    const general = (doc.payments || []).filter((x) => !x.voided && !x.campId);
    return json({ camps, totals, general_payments: { n: general.length, total: general.reduce((a, x) => a + Number(x.amount || 0), 0) },
      src: "kv-doc", note: "التسجيلات بتيجي من شاشة المعسكر في النظام الجديد، والدفعات المربوطة بمعسكر ليها campId على الدفعة. اللي مش مربوط بيظهر في «دفعات عامة»." });
  }
  if (p === "/api/years/plan") {
    const doc = await docLoad(env);
    const grp = {};
    doc.members.forEach((m) => {
      const k = (m.sector || "") + "|" + (m.stage || "");
      grp[k] = grp[k] || { sector: m.sector || "", stage: m.stage || "", n: 0 };
      grp[k].n++;
    });
    const plan = Object.keys(grp).map((k) => {
      const r = grp[k];
      const lad = stageLadderFor(r.sector);
      const i = lad.indexOf(r.stage);
      const next = i < 0 ? null : i + 1 < lad.length ? lad[i + 1] : "خريج";
      return { sector: r.sector, stage: r.stage, n: r.n, next: next === r.stage ? null : next };
    }).sort((a, b) => String(a.sector).localeCompare(String(b.sector)) || String(a.stage).localeCompare(String(b.stage)));
    if (req.method === "GET") return json({ plan, stages: STAGE_LADDER, applied: false, src: "kv-doc", at: doc.updated_at });
    const b = await req.json().catch(() => ({}));
    const op = String(b.op || "");
    const who = String(sess.name || "الادمن").slice(0, 40);
    if (op === "apply") {
      if (String(b.confirm || "") !== "APPLY") return bad("التطبيق محتاج تأكيد صريح: اكتب APPLY", 400);
      // بناخد صورة للمراحل قبل أي حركة، وبنحسب الانتقال من الصورة دي مش من الحقل اللي بيتغير،
      // عشان فرد ما يتنقلش مرتين لو مرحلته الجديدة ليها صف تاني في نفس الخطة.
      const before = doc.members.map((m) => ({ id: m.id, sector: m.sector || "", stage: m.stage || "" }));
      const nextOf = {};
      plan.forEach((r) => { nextOf[r.sector + "|" + r.stage] = r.next || r.stage; });
      const restore = [];
      let moved = 0;
      for (const b0 of before) {
        const to = nextOf[b0.sector + "|" + b0.stage];
        if (!to || to === b0.stage) continue;
        const m = doc.members.find((x) => x.id === b0.id);
        if (!m) continue;
        restore.push({ id: b0.id, stage: b0.stage });
        m.stage = to;
        moved++;
      }
      docLog(doc, { at: (new Date()).toISOString(), actor: who, kind: "year", field: "المرحلة", before: "", after: "انتقال سنة: " + moved + " فرد", note: "انتقال سنة", restore });
      await docSave(env, doc);
      return json({ ok: true, applied: true, moved, plan, undo: restore.length, src: "kv-doc" });
    }
    if (op === "revert") {
      const ch = doc.changes || [];
      let ent = null;
      for (let i = ch.length - 1; i >= 0; i--) { if (ch[i] && ch[i].kind === "year" && Array.isArray(ch[i].restore) && !ch[i].reverted) { ent = ch[i]; break; } }
      if (!ent) return bad("مفيش انتقال سنة اتعمل عشان يترجع", 404);
      let back = 0;
      const seen = {};
      ent.restore.forEach((r) => {
        if (seen[r.id]) return;
        seen[r.id] = 1;
        const m = doc.members.find((x) => x.id === r.id);
        if (m && m.stage !== r.stage) { m.stage = r.stage; back++; }
      });
      ent.reverted = true;
      docLog(doc, { at: (new Date()).toISOString(), actor: who, kind: "year", field: "المرحلة", before: "رجوع انتقال سنة", after: back + " فرد", note: "رجوع انتقال سنة" });
      await docSave(env, doc);
      return json({ ok: true, reverted: true, restored: back, src: "kv-doc" });
    }
    return bad("عملية غير معروفة", 400);
  }
  if (p === "/api/store") {
    /* المخزن والعهدة على الجداول بس: lk_item + rel_custody هي المصدر الوحيد.
       kv.store_items / kv.store_moves اتشالوا خلاص ومفيش قراءة ليهم هنا. */
    const daysS = Number(await ruleVal(env, "custody_days", 14)) || 14;
    const whoS = String(sess.name || "النظام").slice(0, 40);
    const scS = scopeSectorOf(sess);
    let items = [];
    let moves = [];
    let outs = [];
    let rets = [];
    const reload = async () => {
    const itemRows = await tq(env, "SELECT id, name, qty, type, needs_approval, unit, opening, min_alert, place, notes FROM lk_item ORDER BY id");
    const mvRows = await tq(env, "SELECT id, item_id, member_id, direction, qty, type, state, activity, ts, return_ts, return_note, note, name, sector, item, recorded_by, out_id, photo_out, photo_in, expected_return, returned_by, decided_by, decided_at, reject_reason FROM rel_custody ORDER BY id");
    items = itemRows.map((x) => ({ id: Number(x.id), name: x.name || "", qty: Number(x.qty || 0), type: x.type || "بيرجع",
      needs_approval: x.needs_approval === true || String(x.needs_approval) === "t" || String(x.needs_approval) === "true",
      unit: x.unit || "", opening: x.opening == null ? null : Number(x.opening), min_alert: x.min_alert == null ? null : Number(x.min_alert),
      place: x.place || "", notes: x.notes || "" }));
    moves = mvRows.map((x) => ({ id: Number(x.id), itemId: x.item_id == null ? null : Number(x.item_id), memberId: x.member_id == null ? null : Number(x.member_id),
      direction: x.direction || "خروج", qty: Number(x.qty || 0), state: x.state || "", type: x.type || "", activity: x.activity || "",
      ts: x.ts, returnTs: x.return_ts || "", returnNote: x.return_note || "", note: x.note || "", name: x.item || "",
      member: x.name || "", sector: x.sector || "", who: x.recorded_by || "", outId: x.out_id == null ? null : Number(x.out_id),
      photoOut: x.photo_out || "", photoIn: x.photo_in || "", expectedReturn: x.expected_return || "", returnedBy: x.returned_by == null ? null : Number(x.returned_by),
      decidedBy: x.decided_by || "", decidedAt: x.decided_at || "", rejectReason: x.reject_reason || "" }));
    outs = moves.filter((m) => m.direction === "خروج");
    rets = moves.filter((m) => m.direction === "رجوع");
    };
    await reload();
    const returnedOf = (oid) => rets.filter((r) => Number(r.outId) === Number(oid) && (r.state === "رجوع سليم" || r.state === "رجوع ناقص")).reduce((a, r) => a + Number(r.qty || 0), 0);
    const remainingOf = (o) => Math.max(0, Number(o.qty || 0) - returnedOf(o.id));
    const openOutOf = (iid) => outs.filter((o) => Number(o.itemId) === Number(iid) && o.state === "عهدة").reduce((a, o) => a + remainingOf(o), 0);
    const daysOutOf = (x) => { const t = x && x.ts ? new Date(x.ts).getTime() : 0; if (!t) return 0; return Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
    const outS = () => ({
      items: items.map((x) => {
        const o = x.type === "مستهلك" ? 0 : openOutOf(x.id);
        return { id: x.id, name: x.name, qty: x.qty, type: x.type, out_net: o, available: Math.max(0, x.qty - o), balanced: x.qty - o,
          needs_approval: x.needs_approval === true, unit: x.unit, opening: x.opening, min_alert: x.min_alert, place: x.place, notes: x.notes };
      }),
      moves: moves.map((m) => Object.assign({}, m, { daysOut: daysOutOf(m), overdue: m.state === "عهدة" && daysOutOf(m) >= daysS, remaining: m.direction === "خروج" ? remainingOf(m) : 0 })),
      days: daysS, src: "tables"
    });
    if (req.method === "GET") return json(outS());
    const bS = await req.json().catch(() => ({}));
    const opS = String(bS.op || "");
    const tsS = (new Date()).toISOString();
    const nextIdOf = async (tbl) => Number((await env.DB.prepare("SELECT COALESCE(MAX(id),0) AS m FROM " + tbl).first() || {}).m || 0) + 1;
    const findItem = (id) => items.find((x) => Number(x.id) === Number(id));
    const savePhoto = async (custodyId, kind, ph) => {
      if (!ph || !ph.data) return null;
      const mime = String(ph.mime || "image/jpeg");
      if (mime.indexOf("image/") !== 0) return "bad-mime";
      const data = String(ph.data);
      if (data.length < 16 || data.length > 4000000) return "bad-size";
      const idP = Number((await env.DB.prepare("SELECT COALESCE(MAX(id),0) AS m FROM store_photo").first() || {}).m || 0) + 1;
      await env.DB.prepare("INSERT INTO store_photo (id, custody_id, kind, mime, data, ts, by_who) VALUES (?,?,?,?,?,now(),?)").bind(idP, Number(custodyId), kind, mime, data, whoS).run();
      return String(idP);
    };
    const addMove = async (row) => {
      const idM = await nextIdOf("rel_custody");
      await env.DB.prepare("INSERT INTO rel_custody (id, item_id, member_id, direction, qty, type, state, activity, ts, return_ts, return_note, note, name, sector, item, recorded_by, out_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(idM, row.item_id == null ? null : Number(row.item_id), row.member_id == null ? null : Number(row.member_id), row.direction, Number(row.qty || 0), row.type || null, row.state || null,
          row.activity || null, row.ts || tsS, row.return_ts || null, row.return_note || null, row.note || null, row.name || null, row.sector || null, row.item || null, whoS, row.out_id == null ? null : Number(row.out_id)).run();
      if (row.member_id != null) await cardDrop(env, Number(row.member_id));
      return idM;
    };
    if (opS === "item.add") {
      if (!bS.name) return bad("اسم الصنف ناقص", 400);
      const idI = await nextIdOf("lk_item");
      const tyI = bS.type === "مستهلك" ? "مستهلك" : "بيرجع";
      const qI = Number(bS.qty || 0);
      if (!(qI >= 0)) return bad("كمية غير صحيحة", 400);
      const apI = bS.needs_approval === true;
      if (apI && !canWrite(sess, "store_approve")) return bad("ممنوع — علم «يحتاج اعتماد عند الإرجاع» محتاج صلاحية الاعتماد", 403);
      await env.DB.prepare("INSERT INTO lk_item (id, name, qty, type, needs_approval, unit, opening, min_alert, place, notes) VALUES (?,?,?,?,?,?,?,?,?,?)")
        .bind(idI, String(bS.name).slice(0, 60), qI, tyI, apI, bS.unit ? String(bS.unit).slice(0, 20) : null,
          bS.opening == null ? qI : Number(bS.opening || 0), bS.min_alert == null ? null : Number(bS.min_alert || 0),
          bS.place ? String(bS.place).slice(0, 60) : null, bS.notes ? String(bS.notes).slice(0, 200) : null).run();
    } else if (opS === "item.edit") {
      const it = findItem(bS.id);
      if (!it) return bad("الصنف مش موجود", 404);
      const nmI = bS.name ? String(bS.name).slice(0, 60) : it.name;
      const tyI = bS.type ? (bS.type === "مستهلك" ? "مستهلك" : "بيرجع") : it.type;
      const qI = bS.qty === void 0 ? it.qty : Number(bS.qty || 0);
      if (!(qI >= 0)) return bad("كمية غير صحيحة", 400);
      if (qI < openOutOf(it.id)) return bad("الكمية أقل من اللي برا عهدة", 409);
      let apI2 = it.needs_approval === true;
      if (bS.needs_approval !== void 0 && bS.needs_approval !== apI2) {
        if (!canWrite(sess, "store_approve")) return bad("ممنوع — تغيير علم الاعتماد محتاج صلاحية الاعتماد", 403);
        apI2 = bS.needs_approval === true;
      }
      const unI = bS.unit === void 0 ? it.unit : String(bS.unit).slice(0, 20);
      const opI = bS.opening === void 0 ? it.opening : Number(bS.opening || 0);
      const mnI = bS.min_alert === void 0 ? it.min_alert : (bS.min_alert === null ? null : Number(bS.min_alert || 0));
      const plI = bS.place === void 0 ? it.place : String(bS.place).slice(0, 60);
      const ntI = bS.notes === void 0 ? it.notes : String(bS.notes).slice(0, 200);
      await env.DB.prepare("UPDATE lk_item SET name = ?, qty = ?, type = ?, needs_approval = ?, unit = ?, opening = ?, min_alert = ?, place = ?, notes = ? WHERE id = ?")
        .bind(nmI, qI, tyI, apI2, unI || null, opI, mnI, plI || null, ntI || null, Number(it.id)).run();
    } else if (opS === "item.del") {
      const it = findItem(bS.id);
      if (!it) return bad("الصنف مش موجود", 404);
      const openN = it.type === "مستهلك" ? 0 : outs.filter((o) => Number(o.itemId) === Number(it.id) && o.state === "عهدة").length;
      if (openN) return bad("الصنف عليه عهدة مفتوحة — استلمها الأول", 400);
      await env.DB.prepare("DELETE FROM rel_custody WHERE item_id = ?").bind(Number(it.id)).run();
      await env.DB.prepare("DELETE FROM lk_item WHERE id = ?").bind(Number(it.id)).run();
    } else if (opS === "out") {
      const it = findItem(bS.id);
      if (!it) return bad("الصنف مش موجود", 404);
      const q = Number(bS.qty || 0);
      if (!(q > 0)) return bad("كمية غير صحيحة", 400);
      if (q > Math.max(0, it.qty - openOutOf(it.id))) return bad("الكمية أكبر من المتاح", 409);
      let mM = null;
      if (bS.member_id) mM = await env.DB.prepare("SELECT id, name, sector FROM members WHERE id = ?").bind(Number(bS.member_id)).first();
      else if (bS.key) {
        mM = await env.DB.prepare("SELECT id, name, sector FROM members WHERE k = ?").bind(String(bS.key)).first();
        /* مفتاح الفرد ممكن ييجي «قطاع|قيد» لو الفرد مالوش k — بنحلّه من الجدول بدل ما التسليم يضيع بلا اسم */
        if (!mM) {
          const secK2 = String(bS.key).split("|")[0];
          const noK2 = Number(String(bS.key).split("|")[1] || 0);
          if (secK2 && noK2) mM = await env.DB.prepare("SELECT id, name, sector FROM members WHERE sector = ? AND roster_no = ?").bind(secK2, noK2).first();
        }
      }
      /* تسليم بمفتاح مش موجود = عهدة بلا صاحب، فبنرفضه بدل ما نسجله بلا اسم */
      if (bS.key && !mM) return bad("الفرد مش موجود", 404);
      if (mM && scS && String(mM.sector || "") !== String(scS)) return bad("ممنوع — الفرد ده بره قطاعك", 403);
      const nmM = mM ? String(mM.name || "") : String(bS.who || "").slice(0, 60);
      const scM = mM ? String(mM.sector || "") : String(bS.sector || "").slice(0, 40);
      const outId = await addMove({ item_id: it.id, member_id: mM ? mM.id : null, direction: "خروج", qty: q, type: it.type, state: "عهدة",
        activity: String(bS.activity || "").slice(0, 60), note: String(bS.note || "").slice(0, 120), name: nmM, sector: scM, item: it.name, ts: tsS });
      const phOut = await savePhoto(outId, "خروج", bS.photo);
      if (phOut === "bad-mime") return bad("صورة التسليم لازم تكون صورة", 400);
      if (phOut === "bad-size") return bad("حجم صورة التسليم غير مقبول", 400);
      if (phOut) await env.DB.prepare("UPDATE rel_custody SET photo_out = ? WHERE id = ?").bind(String(phOut), Number(outId)).run();
      if (it.type === "مستهلك") await env.DB.prepare("UPDATE lk_item SET qty = ? WHERE id = ?").bind(Number(it.qty || 0) - q, Number(it.id)).run();
    } else if (opS === "return") {
      const mv = outs.find((x) => Number(x.id) === Number(bS.moveId));
      if (!mv) return bad("الحركة مش موجودة", 404);
      if (mv.state !== "عهدة") return bad("العهدة دي متسجلة مرجوعة بالفعل", 409);
      const q = bS.qty === void 0 ? remainingOf(mv) : Number(bS.qty || 0);
      const rem = remainingOf(mv);
      if (!(q > 0) || q > rem) return bad("كمية الرجوع غير صحيحة", 409);
      const cond = bS.condition === "ناقص" ? "ناقص" : "سليم";
      const itR = findItem(mv.itemId);
      const needsAp = !!(itR && itR.needs_approval === true);
      // اللي بيرجّع مش لازم يكون اللي استلم، بشرط يكون مسجل في نفس نشاط الخروج
      let backId = null;
      if (bS.member_id) backId = Number(bS.member_id);
      else if (bS.key) {
        const mmB = await env.DB.prepare("SELECT id FROM members WHERE k = ?").bind(String(bS.key)).first();
        backId = mmB ? Number(mmB.id) : null;
      }
      if (backId && mv.activity) {
        const inAct = await env.DB.prepare("SELECT COUNT(*) AS n FROM act_reg WHERE activity_id = (SELECT id FROM act_activity WHERE name = ? ORDER BY id DESC LIMIT 1) AND member_id = ? AND status IN ('registered','waitlist')").bind(String(mv.activity), backId).first();
        const isHolder = mv.memberId && Number(mv.memberId) === Number(backId);
        if (!isHolder && !Number((inAct || {}).n || 0)) return bad("ممنوع — اللي بيرجّع لازم يكون مسجل في نفس نشاط الخروج", 409);
      }
      const retId = await addMove({ item_id: mv.itemId, member_id: mv.memberId, direction: "رجوع", qty: q, type: cond,
        state: needsAp ? "مستني موافقة" : (cond === "ناقص" ? "رجوع ناقص" : "رجوع سليم"),
        activity: mv.activity, note: String(bS.note || "").slice(0, 120), return_note: String(bS.note || "").slice(0, 120),
        name: mv.member, sector: mv.sector, item: mv.name, ts: tsS, return_ts: tsS, out_id: mv.id });
      const phIn = await savePhoto(retId, "رجوع", bS.photo);
      if (phIn === "bad-mime") return bad("صورة الرجوع لازم تكون صورة", 400);
      if (phIn === "bad-size") return bad("حجم صورة الرجوع غير مقبول", 400);
      if (phIn) await env.DB.prepare("UPDATE rel_custody SET photo_in = ? WHERE id = ?").bind(String(phIn), Number(retId)).run();
      if (backId) await env.DB.prepare("UPDATE rel_custody SET returned_by = ? WHERE id = ?").bind(backId, Number(retId)).run();
      if (!needsAp) {
        const rest0 = Math.max(0, Number(mv.qty || 0) - (returnedOf(mv.id) + q));
        const anyShort0 = cond === "ناقص" || rets.some((r) => Number(r.outId) === Number(mv.id) && r.state === "رجوع ناقص");
        await env.DB.prepare("UPDATE rel_custody SET state = ? WHERE id = ?").bind(rest0 > 0 ? "عهدة" : (anyShort0 ? "رجوع ناقص" : "رجوع سليم"), Number(mv.id)).run();
      }
    } else if (opS === "approve") {
      if (!canWrite(sess, "store_approve")) return bad("ممنوع — اعتماد الرجوع محتاج صلاحية الاعتماد", 403);
      const rv = rets.find((x) => Number(x.id) === Number(bS.moveId));
      if (!rv) return bad("الحركة مش موجودة", 404);
      if (rv.state !== "مستني موافقة") return bad("الرجوع ده اتراجع بالفعل", 409);
      const stR = rv.type === "ناقص" ? "رجوع ناقص" : "رجوع سليم";
      await env.DB.prepare("UPDATE rel_custody SET state = ?, return_ts = now(), decided_by = ?, decided_at = now() WHERE id = ?").bind(stR, whoS, Number(rv.id)).run();
      const oR = outs.find((o) => Number(o.id) === Number(rv.outId));
      if (oR) {
        const rest = Math.max(0, Number(oR.qty || 0) - (returnedOf(oR.id) + Number(rv.qty || 0)));
        const anyShort = rets.some((r) => Number(r.outId) === Number(oR.id) && (Number(r.id) === Number(rv.id) ? rv.type === "ناقص" : r.state === "رجوع ناقص"));
        const stO = rest > 0 ? "عهدة" : (anyShort ? "رجوع ناقص" : "رجوع سليم");
        await env.DB.prepare("UPDATE rel_custody SET state = ? WHERE id = ?").bind(stO, Number(oR.id)).run();
      }
    } else if (opS === "reject") {
      if (!canWrite(sess, "store_approve")) return bad("ممنوع — رفض الرجوع محتاج صلاحية الاعتماد", 403);
      const rv = rets.find((x) => Number(x.id) === Number(bS.moveId));
      if (!rv) return bad("الحركة مش موجودة", 404);
      if (rv.state !== "مستني موافقة") return bad("الرجوع ده اتراجع بالفعل", 409);
      const why = String(bS.reason || "").trim().slice(0, 200);
      if (!why) return bad("لازم سبب للرفض", 400);
      await env.DB.prepare("UPDATE rel_custody SET state = ?, decided_by = ?, decided_at = now(), reject_reason = ? WHERE id = ?").bind("مرفوض", whoS, why, Number(rv.id)).run();
    } else if (opS === "inbox") {
      if (!canWrite(sess, "store_approve")) return bad("ممنوع — صندوق الاعتماد محتاج صلاحية الاعتماد", 403);
      const pend = rets.filter((r) => r.state === "مستني موافقة");
      return json({ ok: true, pending: pend.map((r) => ({ id: r.id, outId: r.outId, item: r.name, member: r.member, sector: r.sector,
        qty: r.qty, condition: r.type, photo: r.photoIn, note: r.note, ts: r.ts, who: r.who })), count: pend.length });
    } else if (opS === "sent") {
      const mine = rets.filter((r) => String(r.who || "") === whoS);
      return json({ ok: true, sent: mine.map((r) => ({ id: r.id, outId: r.outId, item: r.name, member: r.member, qty: r.qty,
        state: r.state, reason: r.rejectReason, decidedBy: r.decidedBy, decidedAt: r.decidedAt, ts: r.ts })), count: mine.length });
    } else if (opS === "photo_get") {
      const ph = await env.DB.prepare("SELECT id, custody_id, kind, mime, data, ts FROM store_photo WHERE id = ?").bind(Number(bS.photo_id || 0)).first();
      if (!ph) return bad("الصورة مش موجودة", 404);
      return json({ ok: true, photo: { id: Number(ph.id), custody_id: Number(ph.custody_id), kind: ph.kind, mime: ph.mime, data: ph.data, ts: ph.ts } });
    } else if (opS === "move.del") {
      const mv = moves.find((x) => Number(x.id) === Number(bS.moveId));
      if (!mv) return bad("الحركة مش موجودة", 404);
      if (mv.direction === "خروج") await env.DB.prepare("DELETE FROM rel_custody WHERE out_id = ?").bind(Number(mv.id)).run();
      await env.DB.prepare("DELETE FROM rel_custody WHERE id = ?").bind(Number(mv.id)).run();
    } else return bad("عملية غير معروفة", 400);
    await reload();
    return json(Object.assign({ ok: true }, outS()));
  }
  if (p === "/api/att/chain" && !tablesMode(env)) {
    const doc = await docLoad(env);
    const limit = Number(await ruleVal(env, "absence_limit", 4)) || 4;
    if (req.method === "POST") {
      const bC = await req.json().catch(() => ({}));
      const mid = parseInt(bC.member_id || "0", 10);
      if (!mid) return bad("محتاج الفرد", 400);
      const mC = doc.members.find((x) => x.id === mid);
      if (!mC) return bad("الفرد مش موجود", 404);
      docLog(doc, { at: (new Date()).toISOString(), actor: String(sess.name || "الادمن").slice(0, 40), kind: "att_contact", memberId: mid,
        member: mC.name, field: "تواصل", before: "", after: String(bC.note || "تم التواصل").slice(0, 120), note: "تواصل مع فرد غايب" });
      await docSave(env, doc);
      return json({ ok: true, member_id: mid, src: "kv-doc" });
    }
    const attC = (doc.att || []).slice().sort((a, b) => String(b.ts || "").localeCompare(String(a.ts || "")));
    const datesC = [];
    attC.forEach((a) => { if (a.ts && datesC.indexOf(a.ts) < 0) datesC.push(a.ts); });
    datesC.sort((x, y) => String(y).localeCompare(String(x)));
    const presentBy = {};
    attC.forEach((a) => { if (String(a.status) === "present") (presentBy[a.key] = presentBy[a.key] || {})[a.ts] = 1; });
    const contacts = {};
    (doc.changes || []).forEach((c) => { if (c.kind === "att_contact" && c.memberId) contacts[c.memberId] = c.at; });
    // في وضع الجداول سجل التواصل بيتحفظ في جدول التدقيق مش في المستند، فبنقراه من هناك
    // عشان عمود «اتواصل معاه» يفضل ظاهر بعد إعادة التحميل بدل ما يرجع فاضي.
    try {
      if (tablesMode(env)) {
        const raC = await env.DB.prepare("SELECT member_id, MAX(ts) AS last FROM audit WHERE what IN (?, ?) AND member_id IS NOT NULL GROUP BY member_id").bind("att_contact", "تواصل").all();
        (raC.results || []).forEach((c) => { if (c.member_id != null) contacts[c.member_id] = c.last; });
      }
    } catch (e) {}
    const streaks = [];
    // الغياب = اجتماع متسجل مفيش للفرد فيه حضور. بنعدّ الاجتماعات المتتالية الأخيرة اللي فاتته لحد أول حضور.
    if (datesC.length) doc.members.forEach((m) => {
      if (memberStatusOf(m) !== "نشط" && !SI.absence) return;
      const pb = presentBy[m.k] || {};
      let run = 0;
      for (const d of datesC) { if (pb[d]) break; run++; }
      if (run > 0) streaks.push({ key: m.k, run, last: datesC[0] || "" });
    });
    // E5: العدد الحقيقي بالكامل، والاسم بصفحات — مفيش سقف صامت على 40.
    const allFlagged = streaks.filter((x) => x.run >= limit && (!sc || String(x.key || "").split("|")[0] === sc)).map((x) => {
      const mF = doc.members.find((y) => y.k === x.key) || {};
      return { member_id: mF.id || 0, key: x.key, run: x.run, last: x.last, name: mF.name || "", sector: mF.sector || "",
        roster_no: mF.roster_no || 0, contacted: contacts[mF.id] || "" };
    });
    const fOff = Math.max(parseInt(u.searchParams.get("offset") || "0", 10) || 0, 0);
    const fLim = Math.min(Math.max(parseInt(u.searchParams.get("limit") || "40", 10) || 40, 1), 200);
    const flagged = allFlagged.slice(fOff, fOff + fLim);
    return json({ limit, meetings: datesC.slice(0, 12), flagged, flagged_total: allFlagged.length, offset: fOff, page_size: fLim,
      streaks: streaks.length, attendance_rows: attC.length, src: "kv-doc" });
  }
  if (p === "/api/structure") {
    const doc = await docLoad(env);
    // مصدر واحد للمناصب: نفس المفتاح اللي /api/positions بيقرا منه. قبل كده القراءة دي كانت بترجع قايمة فاضية عن قصد
    // والمحتوى في حقل تاني، فأي تقرير أو تصدير كان هيقرا صفر مناصب على مجموعة فيها مناصب.
    let stS = null;
    try {
      const rawSt = await kvRawGet(env, "structure");
      stS = rawSt ? JSON.parse(rawSt) : null;
    } catch (e) { stS = null; }
    if (!stS && doc.kv && doc.kv.structure) stS = doc.kv.structure;
    if (req.method === "GET") {
      const listS = stS && Array.isArray(stS.positions) ? stS.positions : [];
      const byKeyS = {};
      ((doc && doc.members) || []).forEach((m) => { byKeyS[String(m.k)] = m; });
      const posRowsS = listS.map((x) => {
        const mk = String(x.member_key || "");
        const mm = mk ? byKeyS[mk] : null;
        return { id: x.id, label: String(x.label || ""), title: String(x.title || ""), dept: String(x.dept || ""),
          parent_id: x.parent_id || null, member_key: mk, member_name: mm ? String(mm.name || "") : "" };
      });
      return json({ structure: stS, positions: posRowsS, titles: (stS && Array.isArray(stS.titles)) ? stS.titles : [],
        stats: { positions: posRowsS.length, assigned: posRowsS.filter((r) => r.member_key).length, unassigned: posRowsS.filter((r) => !r.member_key).length },
        src: "kv-structure", note: stS ? "" : "مفيش هيكل محفوظ لسه — ابنيه من الشاشة وهيتحفظ" });
    }
    const bSt = await req.json().catch(() => ({}));
    if (String(bSt.op || "") !== "apply") return bad("عملية غير معروفة", 400);
    const positions = Array.isArray(bSt.positions) ? bSt.positions.slice(0, 400) : [];
    const titles = Array.isArray(bSt.titles) ? bSt.titles.slice(0, 200) : [];
      // تحقق هيكلي على السيرفر: ممنوع دورة، وممنوع عقدة تابع لنفسها، وممنوع أب مش موجود.
      // الشاشة بتمنع الدورة من القايمة، لكن السيرفر مش بيعتمد على الشاشة.
      const _sErr = (() => {
        const ids = new Set(positions.map((x) => String(x && x.id)));
        const par = {};
        for (const x of positions) par[String(x && x.id)] = (x && x.parent_id !== null && x.parent_id !== undefined && x.parent_id !== "") ? String(x.parent_id) : null;
        for (const id of ids) {
          const p0 = par[id];
          if (p0 === null) continue;
          if (p0 === id) return "الهيكل مرفوض: منصب " + id + " تابع لنفسه";
          if (!ids.has(p0)) return "الهيكل مرفوض: منصب " + id + " تابع لمنصب مش موجود (" + p0 + ")";
          const seen = new Set([id]);
          let cur = p0, hops = 0;
          while (cur !== null && hops++ < 1000) {
            if (seen.has(cur)) return "الهيكل مرفوض: فيه دورة بين المناصب (" + id + ")";
            seen.add(cur);
            cur = par[cur] === undefined ? null : par[cur];
          }
        }
        return "";
      })();
      if (_sErr) return bad(_sErr, 400);
    const payload = { positions, titles, source: String(bSt.source || "").slice(0, 80), updated: (new Date()).toISOString(), by: String(sess.name || "") };
    await kvPut(env, "structure", payload);
    let rolesN = 0, rolesNew = 0;
    if (Array.isArray(bSt.roleAssignments) && bSt.roleAssignments.length) {
      const settings = await kvJson(env, "settings", {});
      const ex = Array.isArray(settings.exceptions) ? settings.exceptions : [];
      const rl = Array.isArray(settings.roles) ? settings.roles : [];
      bSt.roleAssignments.slice(0, 400).forEach((x) => {
        if (!x || !x.key || !x.role) return;
        const rname = String(x.role).trim();
        let role = rl.find((r) => r.id === rname || r.name === rname);
        if (!role) { role = { id: "r" + Date.now() + Math.floor(Math.random() * 100), name: rname, perms: {} }; rl.push(role); rolesNew++; }
        const found = ex.find((e) => e.key === x.key);
        if (found) { found.role = role.id; found.name = x.name || found.name; }
        else ex.push({ key: x.key, name: x.name || "", role: role.id, perms: {} });
        rolesN++;
      });
      settings.exceptions = ex;
      settings.roles = rl;
      await kvPut(env, "settings", settings);
    }
    return json({ ok: true, saved: true, positions: positions.length, titles: titles.length, roles: rolesN, roles_new: rolesNew, src: "kv-doc",
      note: "الهيكل والقايمة اتحفظوا. ربط المناصب بالأفراد من شاشة المناصب." });
  }
  if (p === "/api/export/members") {
    const doc = await docLoad(env);
    const stX = String(u.searchParams.get("status") || "").trim();
    let baseX = scoped(doc.members);
    if (stX && stX !== "الكل") baseX = baseX.filter((m) => memberStatusOf(m) === stX);
    else if (!stX) baseX = baseX.filter((m) => memberStatusOf(m) === "نشط");
    const rowsX = baseX.slice().sort((a, b) => String(a.sector).localeCompare(String(b.sector)) || Number(a.roster_no || 0) - Number(b.roster_no || 0));
    const phX = canSee(sess, "nid");
    const pdX = canSee(sess, "paid");
    const headX = ["id", "sector", "sheet_row", "roster_no", "name", "stage"].concat(phX ? ["phone1"] : []).concat(pdX ? ["req", "paid", "left_amt"] : []).concat(["notes"]);
    const bodyX = rowsX.map((m) => {
      const o = { id: m.id, sector: m.sector, sheet_row: m.sheet_row, roster_no: m.roster_no, name: m.name, stage: m.stage,
        phone1: m.phone1, req: (feeReqOf(m) == null ? "" : feeReqOf(m)), paid: docPaid(m, doc), left_amt: docLeft(m, doc), notes: m.notes };
      return headX.map((h) => '"' + String(o[h] == null ? "" : o[h]).replace(/"/g, '""') + '"').join(",");
    }).join("\n");
    return new Response("\uFEFF" + headX.join(",") + "\n" + bodyX + "\n", { status: 200, headers: {
      "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="members.csv"', "cache-control": "no-store" } });
  }
  if (p === "/api/money") {
    if (!money && !paid) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629" }, 403);
    await loadStatusFlags(env);
    const rule = "\u0627\u0644\u0645\u0637\u0644\u0648\u0628 = \u0633\u0639\u0631 \u0627\u0644\u0631\u0633\u0645 \u0627\u0644\u0645\u0631\u062A\u0628\u0637 \u0628\u0627\u0644\u0641\u0631\u062F + \u0633\u0639\u0631 \u0645\u0639\u0633\u0643\u0631\u0627\u062A\u0647";
    const stWhere = SI.money ? "1=1" : "m.status = '\u0646\u0634\u0637'";
    const one = Number(u.searchParams.get("member") || 0);
    const byKey = String(u.searchParams.get("key") || "").trim();
    if (one || byKey) {
      const doc = await dataDoc(env);
      const m = one ? doc.members.find((x) => x.id === one) : doc.members.find((x) => x.k === byKey);
      if (!m) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
      const q = await env.DB.prepare("SELECT " + REQ_EXPR("m") + " AS req, " + FEE_REQ("m") + " AS fee_req, " + MONEY_EXPR("m") + " AS paid, " + REQ_DEFINED("m") + " AS defined FROM members m WHERE m.id = ?").bind(m.id).first();
      const feeReq = q && q.fee_req != null ? Number(q.fee_req) : null;
      return json({ member: Object.assign(docMemberOut(m, doc), { req: q ? Number(q.req || 0) : 0, req_defined: !!(q && q.defined), req_display: feeReq == null ? "\u063A\u064A\u0631 \u0645\u062D\u062F\u062F" : String(feeReq), paid: q ? Number(q.paid || 0) : 0 }), rule, src: "tables" });
    }
    const scArg = sc ? [sc] : [];
    const rows = (await env.DB.prepare("SELECT m.sector AS sector, COUNT(*) AS n, COALESCE(SUM(" + MONEY_EXPR("m") + "),0) AS paid, COUNT(*) FILTER (WHERE " + MONEY_EXPR("m") + " > 0) AS paid_n, COALESCE(SUM(" + FEE_REQ("m") + "),0) AS sub_req, COALESCE(SUM(" + CAMP_REQ("m") + "),0) AS camp_req, COALESCE(SUM(" + REQ_EXPR("m") + "),0) AS req, COALESCE(SUM(GREATEST(" + REQ_EXPR("m") + " - " + MONEY_EXPR("m") + ", 0)),0) AS left_amt, COUNT(*) FILTER (WHERE NOT " + REQ_DEFINED("m") + ") AS undefined FROM members m WHERE " + stWhere + (sc ? " AND m.sector = ?" : "") + " GROUP BY m.sector ORDER BY m.sector").bind(...scArg).all()).results || [];
    const secs = rows.map((r) => ({ sector: r.sector, n: Number(r.n || 0), paid: Number(r.paid || 0), paid_n: Number(r.paid_n || 0), req: Number(r.req || 0), left_amt: Number(r.left_amt || 0), undefined: Number(r.undefined || 0) }));
    const tot = { n: 0, paid: 0, paid_n: 0, req: 0, left_amt: 0, undefined: 0 };
    secs.forEach((x) => { tot.n += x.n; tot.paid += x.paid; tot.paid_n += x.paid_n; tot.req += x.req; tot.left_amt += x.left_amt; tot.undefined += x.undefined; });
    const subReq = secs.reduce((a, x) => a, 0);
    const splitRow = (await env.DB.prepare("SELECT COALESCE(SUM(" + FEE_REQ("m") + "),0) AS sub_req, COALESCE(SUM(" + CAMP_REQ("m") + "),0) AS camp_req FROM members m WHERE " + stWhere + (sc ? " AND m.sector = ?" : "")).bind(...scArg).first()) || {};
    const split = { subscription_req: Number(splitRow.sub_req || 0), camp_req: Number(splitRow.camp_req || 0), total: Number(splitRow.sub_req || 0) + Number(splitRow.camp_req || 0), undefined_members: tot.undefined, note: "\u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0645\u0646 \u0627\u0644\u0631\u0633\u0648\u0645 \u0627\u0644\u0645\u0639\u0631\u0651\u0641\u0629 \u0628\u0633" };
    const noFees = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM lk_fee WHERE COALESCE(active, true)").first() || {}).n || 0);
    const linkedAll = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_member_fee").first() || {}).n || 0);
    const exemptAll = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_member_fee WHERE COALESCE(exempt, false)").first() || {}).n || 0);
    return json({ sectors: secs, totals: sc ? (secs[0] || tot) : tot, split, undefined_members: tot.undefined, exempt_members: exemptAll, fees_defined: noFees, empty_state: noFees === 0 ? "\u0639\u0631\u0651\u0641 \u0627\u0644\u0631\u0633\u0648\u0645 \u0627\u0644\u0623\u0648\u0644 (\u0633\u0639\u0631 \u062b\u0627\u0628\u062a \u0623\u0648 \u0641\u0626\u0627\u062a) \u0648\u0627\u0631\u0628\u0637\u0647\u0627 \u0628\u0627\u0644\u0623\u0641\u0631\u0627\u062f \u2014 \u0645\u0646 \u063A\u064A\u0631 \u0643\u062F\u0647 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0645\u062D\u062F\u062F" : (linkedAll === 0 ? "\u0627\u0644\u0631\u0633\u0648\u0645 \u0645\u0639\u0631\u0651\u0641\u0629 \u0628\u0633 \u0645\u0634 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0623\u0641\u0631\u0627\u062f \u2014 \u0627\u0631\u0628\u0637 \u0643\u0644 \u0641\u0631\u062f \u0628\u0631\u0633\u0645\u0647 \u0639\u0634\u0627\u0646 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u064a\u062a\u062d\u0633\u0628" : null), recon: null, rule, src: "tables" });
  }
  if (p === "/api/pays" && req.method === "GET") {
    const doc = await docLoad(env);
    const all = (doc.payments || []).slice().reverse().filter((x) => !sc || x.sector === sc);
    const out = all.filter((x) => !x.voided);
    const exP = await extraReceiptSet(env);
    all.forEach((x2) => { if (exP.has(String(x2.receipt || ""))) x2.extra = true; });
    /* ٥.١.٣: ترقيم صفحات — نفس الباراميترز ونفس الشكل على المسارين */
    const pgK = pageOf(u, 300, 1000);
    const pageK = out.slice(pgK.off, pgK.off + pgK.lim);
    return json({ count: out.length, total: out.length, limit: pgK.lim, offset: pgK.off, has_more: pgK.off + pageK.length < out.length, pays: pageK, voids: all.filter((x) => x.voided), src: "kv-doc" });
  }
  if (p === "/api/pay" && req.method === "POST") {
    if (!money) return json({ error: "ممنوع — مالكش صلاحية" }, 403);
    const b = await req.json().catch(() => ({}));
    const id = parseInt(b.id || 0, 10);
    const amount = Number(b.amount || 0);
    const way = String(b.way || "Cash").slice(0, 20);
    if (!id || !(amount > 0)) return bad("مبلغ غير صحيح");
    const doc = await docLoad(env);
    const m = doc.members.find((x) => x.id === id);
    if (!m) return bad("العضو مش موجود", 404);

    if (sc && m.sector !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
    // G-6: الدفعة ممكن تاخد معسكر صريح من الشاشة (رقم أو مفتاح). بنحوّل وناخد اللي اتسجل بيه الفرد.
    const campRaw = b.campId != null && b.campId !== "" ? b.campId : (b.camp_key != null ? b.camp_key : b.campKey);
    let campIdReq = null;
    let campRegAmt = 0;
    if (campRaw != null && String(campRaw).trim() !== "") {
      if (/^\d+$/.test(String(campRaw).trim())) campIdReq = intOrNull(campRaw);
      else {
        try {
          const cRow = await env.DB.prepare("SELECT id FROM rel_camp WHERE kid = ?").bind(String(campRaw).slice(0, 60)).first();
          campIdReq = cRow && cRow.id != null ? Number(cRow.id) : null;
        } catch (eC) { campIdReq = null; }
      }
      if (campIdReq == null) return bad("المعسكر مش موجود", 404);
      let rrC = null;
      try {
        rrC = await env.DB.prepare("SELECT COALESCE(amount,0) AS amt FROM rel_camp_reg WHERE member_id = ? AND camp_id = ?").bind(id, campIdReq).first();
      } catch (eR) { rrC = null; }
      if (!rrC) return bad("الفرد مش مسجل في المعسكر ده", 400);
      campRegAmt = Number(rrC.amt || 0);
    }
    // G-5 (قرار صاحب المشروع): ممنوع دفعة قبل ما الرسم يتحدد — في البرنامج أو في المعسكر.
    if (campIdReq != null) {
      if (!(campRegAmt > 0)) return bad("حدّد رسم الفرد الأول", 400);
    } else if (!feeDefined(m)) {
      return bad("حدّد رسم الفرد الأول", 400);
    }
    // D5: أي مبلغ أكبر من الباقي بيتوقف ويطلب تأكيد + سبب مكتوب، والسبب بيتحفظ مع الدفعة وفي السجل.
    const leftP = Number(docLeft(m, doc) || 0);
    const overP = String(b.over_reason || "").trim().slice(0, 200);
    const isOver = feeDefined(m) && amount > leftP + 0.001;
    if (isOver && !overP) return json({ error: "المبلغ أكبر من الباقي (" + leftP + " ج.م) — محتاج تأكيد وسبب مكتوب", need_over_reason: true, left: leftP, over: Number((amount - leftP).toFixed(2)), code: 409 }, 409);
    let slot = !(m.p1 > 0) ? 1 : !(m.p2 > 0) ? 2 : !(m.p3 > 0) ? 3 : 0;
    // D-15: لو الأقساط التلاتة مليت، المبلغ بيتسجل «دفعة إضافية» بسبب إلزامي — مش قسط رابع
    const isExtra = !slot;
    if (isExtra && !overP) return json({ error: "التلاتة أقساط مليانين — الدفعة الإضافية محتاجة سبب مكتوب", need_over_reason: true, extra: true, code: 409 }, 409);
    const now = (/* @__PURE__ */ new Date());
    const dateStr = String(now.getDate()).padStart(2, "0") + "/" + String(now.getMonth() + 1).padStart(2, "0") + "/" + now.getFullYear();
    if (!isExtra) {
      m["p" + slot] = amount;
      m["p" + slot + "w"] = way;
      m["p" + slot + "d"] = dateStr;
    }
    const receipt = "R" + String(++doc.seq);
    docLog(doc, { at: now.toISOString(), actor: String(sess.name || "أدمن"), kind: "payment", memberId: id, member: m.name,
      field: isExtra ? "دفعة إضافية" : "p" + slot, before: 0, after: amount, receipt, way,
      note: isExtra ? ("دفعة إضافية — السبب: " + overP) : "دفعة مسجلة من التطبيق" });
    const pay = { id: ++doc.seq, key: m.k, memberId: id, name: m.name, sector: m.sector, amount, way,
      actor: String(sess.name || "أدمن"), ts: now.toISOString(), receipt, voided: false,
      slot: isExtra ? 0 : slot, extra: isExtra, extra_reason: isExtra ? overP : "",
      over_reason: isOver ? overP : "", over_amount: isOver ? Number((amount - leftP).toFixed(2)) : 0 };
    if (isOver) docLog(doc, { at: now.toISOString(), actor: String(sess.name || "أدمن"), kind: "overpay", memberId: id, member: m.name,
      field: "دفعة أكبر من الباقي", before: leftP, after: amount, receipt, note: "سبب الزيادة: " + overP });
    if (campIdReq != null) pay.campId = campIdReq;
    doc.payments.push(pay);
    await docSave(env, doc);
    /* الثابت: الدفعة وقيدها في نفس المعاملة. مسار المستند بيكتب الدفعة في الجداول، فلازم يكتب قيد الخزنة كمان
       ويربطه بالدفعة. لو القيد فشل، الدفعة بتترجّع (الـbatch بيعمل ROLLBACK) والطلب بيرجّع خطأ بدل ما يسيب دفعة بلا قيد. */
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO rel_cash(id, book, entry_date, direction, amount, note, payment_id, raw_id, who) SELECT (SELECT COALESCE(MAX(id),0)+1 FROM rel_cash), ?,?,?,?,?, id, ?, ? FROM rel_payment WHERE receipt = ?")
          .bind(campIdReq != null ? "camp2027" : "sub", now.toISOString().slice(0, 10), "in", amount, (campIdReq != null ? "دفعة معسكر" : (isExtra ? "دفعة إضافية" : "قسط " + String(slot))) + " — " + String(m.name || ""), String(now.getTime()), String(sess.name || "أدمن"), receipt)
      ]);
    } catch (eLed) {
      try { doc.payments.pop(); await docSave(env, doc); } catch (e2) {}
      return json({ error: "الدفعة اتلغت — قيد الخزنة ماتكتبش: " + String(eLed && eLed.message || eLed) }, 500);
    }
    return json({ ok: true, member: docMemberOut(m, doc), receipt, slot: isExtra ? 0 : slot, extra: isExtra, extra_reason: isExtra ? overP : "", memberId: id, src: "kv-doc" });
  }
  return null;
}
/* ===== جسر الكتابة (slice 2): المستند والمفاتيح بتتقرا وتتكتب في الجداول العلائقية =====
   في وضع DATA_MODE=tables الشكل اللي بيرجع للكود هو نفس شكل المستند بالظبط،
   فكل المسارات القديمة بتكمل من غير تغيير — بس اللي بيتحفظ بقى صفوف في الجداول. */
function dOrNull(v) { const s = String(v == null ? "" : v).trim(); return s ? s : null; }
function d10(v) {
  if (v == null || v === "") return "";
  if (v instanceof Date) { if (isNaN(v.getTime())) return ""; const p2 = (n) => String(n).padStart(2, "0"); return v.getFullYear() + "-" + p2(v.getMonth() + 1) + "-" + p2(v.getDate()); }
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d.getTime()) ? s.slice(0, 10) : d.toISOString().slice(0, 10);
}
function numOr0(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function intOrNull(v) { const n = Number(v); return isFinite(n) && String(v == null ? "" : v).trim() !== "" ? Math.trunc(n) : null; }

async function metaGet(env, k, dflt) {
  try {
    const r = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(String(k)).first();
    if (!r || r.v == null) return dflt;
    try { return JSON.parse(r.v); } catch (e) { return r.v; }
  } catch (e) { return dflt; }
}
async function metaSet(env, k, v) {
  try {
    const txt = typeof v === "string" ? v : JSON.stringify(v);
    await env.DB.prepare("INSERT INTO meta (id, k, v) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM meta), ?,?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v").bind(String(k), txt).run();
    return true;
  } catch (e) { return false; }
}
async function metaDel(env, k) {
  try { await env.DB.prepare("DELETE FROM meta WHERE k = ?").bind(String(k)).run(); return true; } catch (e) { return false; }
}

/* ===== سجل التعديلات في جدول audit ===== */
var AUDIT_WHAT = {
  edit: "تعديل فرد", payment: "تسجيل دفعة", payment_extra: "دفعة إضافية", del: "حذف فرد", att: "حضور", store: "حركة مخزن",
  year: "انتقال سنة", campcharge: "مطلوب معسكر", kv: "تعديل إعداد", overpay: "دفعة أكبر من الباقي",
  add: "إضافة فرد", import: "استيراد", undo: "رجوع عن تعديل"
};
// ٢.٢.١ — تخصيص id موحّد: دالة واحدة للجداول الساخنة + إعادة محاولة واحدة عند تعارض المفتاح.
// الجداول الساخنة الأربعة اللي عليها كتابة متكررة: rel_payment · rel_cash · audit · rel_attendance.
var HOT_TABLES = { rel_payment: 1, rel_cash: 1, audit: 1, rel_attendance: 1 };
var nextId = /* @__PURE__ */ __name(async (env, table) => {
  if (!HOT_TABLES[table]) throw new Error("nextId: جدول مش ساخن — " + table);
  const r0 = await env.DB.prepare("SELECT COALESCE(MAX(id),0)+1 AS n FROM " + table).first();
  return Number((r0 && r0.n) || 1);
}, "nextId");
var isDupErr = /* @__PURE__ */ __name((e) => /duplicate|unique|conflict|23505|UNIQUE/i.test(String((e && e.message) || e || "")), "isDupErr");
// نفس الفكرة للـbatch: الجمل بتحسب الـid جواها، فإعادة بناءها بعد تعارض بتجيب id جديد
async function batchRetry(env, makeStmts, tries = 2) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    try { return await env.DB.batch(await makeStmts()); } catch (e) { last = e; if (!isDupErr(e)) throw e; }
  }
  throw last;
}
async function insertWithNextId(env, table, makeStmt, tries = 2) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    const id = await nextId(env, table);
    try { return await makeStmt(id).run(); } catch (e) { last = e; if (!isDupErr(e)) throw e; }
  }
  throw last;
}
async function auditInsert(env, r) {
  try {
    // الـid بيتحسب جوه نفس الجملة (ذرّي)، وإعادة المحاولة بتحمي من التعارض تحت الضغط
    const mkAudit = () => env.DB.prepare("INSERT INTO audit (id, ts, who, actor, what, field, before, after, member_id, detail, target, note) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM audit), ?,?,?,?,?,?,?,?,?,?,?)")
      .bind(dOrNull(r.ts) || (new Date()).toISOString(), String(r.who || "").slice(0, 60), String(r.actor || "").slice(0, 60),
        String(r.what || "").slice(0, 60), String(r.field || "").slice(0, 40), String(r.before == null ? "" : r.before).slice(0, 400),
        String(r.after == null ? "" : r.after).slice(0, 400), intOrNull(r.member_id), String(r.detail || "").slice(0, 400),
        String(r.target || "").slice(0, 120), String(r.note || "").slice(0, 400));
    for (let i2 = 0; i2 < 3; i2++) {
      try { await mkAudit().run(); return true; } catch (e2) { if (!isDupErr(e2) || i2 === 2) return false; }
    }
    return true;
  } catch (e) { return false; }
}

/* ===== المستند: أعضاء + دفعات + حضور + اجتماعات + تسجيل معسكرات ===== */
var MEM_COLS = "id, k, name, sector, stage, group_id, roster_no, sheet_row, ps, phone1, phone2, phone3, birth, nid, sib, sib_name, sib_sector, fee_cat_id, p1, p2, p3, sheet_paid, lf, paid, req, left_amt, health, notes, status, gender, school, confessor, area, address, location, birth_day, birth_month, birth_year, stage_year, hobbies";
var MEM_NUM = ["p1", "p2", "p3", "sheet_paid", "lf", "paid", "req", "left_amt"];
var MEM_INT = ["group_id", "roster_no", "sheet_row", "fee_cat_id"];
var MEM_TXT = ["k", "name", "sector", "stage", "ps", "phone1", "phone2", "phone3", "birth", "nid", "sib", "sib_name", "sib_sector", "health", "notes", "status", "gender", "school", "confessor", "area", "address", "location", "birth_day", "birth_month", "birth_year", "stage_year", "hobbies"];
function memFromRow(r) {
  const o = { id: Number(r.id) };
  MEM_TXT.forEach((k) => { o[k] = r[k] == null ? "" : String(r[k]); });
  MEM_NUM.forEach((k) => { o[k] = Number(r[k] || 0); });
  MEM_INT.forEach((k) => { o[k] = r[k] == null ? null : Number(r[k]); });
  if (r.updated_at) o.updated_at = new Date(r.updated_at).toISOString();
  return o;
}
function memNorm(m) {
  const o = { id: Number(m.id) };
  MEM_TXT.forEach((k) => { o[k] = String(m[k] == null ? "" : m[k]); });
  MEM_NUM.forEach((k) => { o[k] = numOr0(m[k]); });
  MEM_INT.forEach((k) => { o[k] = intOrNull(m[k]); });
  return o;
}
function memRow(m) {
  const n = memNorm(m);
  const out = [n.id, n.k, n.name, n.sector, n.stage, n.group_id, n.roster_no, n.sheet_row, n.ps, n.phone1, n.phone2, n.phone3,
    n.birth, n.nid, n.sib, n.sib_name, n.sib_sector, n.fee_cat_id];
  MEM_NUM.forEach((k) => out.push(n[k]));
  out.push(n.health, n.notes, n.status, n.gender, n.school, n.confessor, n.area, n.address, n.location,
    n.birth_day, n.birth_month, n.birth_year, n.stage_year, n.hobbies);
  return out;
}
function memSame(r, m) {
  const a = memNorm(memFromRow(r)), b = memNorm(m);
  for (const k of MEM_TXT) if (a[k] !== b[k]) return false;
  for (const k of MEM_NUM) if (a[k] !== b[k]) return false;
  for (const k of MEM_INT) if (a[k] !== b[k]) return false;
  return true;
}
var MEM_INS = "INSERT INTO members (" + MEM_COLS + ", updated_at) VALUES (" +
  new Array(MEM_COLS.split(", ").length).fill("?").join(",") + ", now()) ON CONFLICT (id) DO UPDATE SET " +
  MEM_COLS.split(", ").filter((c) => c !== "id").map((c) => c + " = EXCLUDED." + c).join(", ") + ", updated_at = now()";

async function tblDocLoad(env) {
  await ensureExtraCols(env);
  const doc = { v: 2, season: "", source: "tables", members: [], payments: [], att: [], meetings: [], changes: [], seq: 1000, updated_at: (new Date()).toISOString() };
  let maxId = 1000;
  try {
    const rm = await env.DB.prepare("SELECT " + MEM_COLS + ", updated_at FROM members").all();
    doc.members = (rm.results || []).map(memFromRow);
    doc.members.forEach((m) => { if (m.id > maxId) maxId = m.id; });
  } catch (e) {}
  try {
    const rp = await env.DB.prepare("SELECT p.id, p.member_id, p.camp_id, p.camp_key, p.amount, p.kind, p.receipt, p.sector, p.raw_key, p.actor, p.ts, p.voided, p.voided_by, p.voided_ts, p.extra, p.extra_reason, m.name AS member_name FROM rel_payment p LEFT JOIN members m ON m.id = p.member_id").all();
    doc.payments = (rp.results || []).map((p) => {
      const o = {
        id: Number(p.id), memberId: Number(p.member_id), campId: p.camp_key ? String(p.camp_key) : (p.camp_id == null ? null : Number(p.camp_id)),
        amount: Number(p.amount || 0), way: p.kind || "", receipt: p.receipt || "", sector: p.sector || "",
        extra: p.extra === true || String(p.extra) === "true" || String(p.extra) === "1", extra_reason: p.extra_reason || "",
        key: p.raw_key || "", name: p.member_name || "", actor: p.actor || "", ts: p.ts ? new Date(p.ts).toISOString() : "",
        voided: String(p.voided == null ? "0" : p.voided) === "1" || p.voided === true
      };
      if (o.voided) { o.voided_by = p.voided_by || ""; o.voided_ts = p.voided_ts ? new Date(p.voided_ts).toISOString() : ""; }
      return o;
    });
    doc.payments.forEach((p) => { if (p.id > maxId) maxId = p.id; });
  } catch (e) {}
  try {
    const rr = await env.DB.prepare("SELECT r.camp_id, c.kid, c.name, r.member_id, r.amount FROM rel_camp_reg r LEFT JOIN rel_camp c ON c.id = r.camp_id").all();
    const byMem = {};
    (rr.results || []).forEach((x) => {
      const id = Number(x.member_id);
      byMem[id] = byMem[id] || [];
      byMem[id].push({ id: x.kid || String(x.camp_id || ""), name: x.name || "", amount: Number(x.amount || 0) });
    });
    doc.members.forEach((m) => { if (byMem[m.id]) m.camp_charges = byMem[m.id]; });
  } catch (e) {}
  try {
    const rme = await env.DB.prepare("SELECT id, name, meeting_date, created_at, created_by FROM lk_meeting ORDER BY id").all();
    doc.meetings = (rme.results || []).map((x) => ({
      id: Number(x.id), name: x.name || "", date: d10(x.meeting_date),
      by: x.created_by || "", ts: x.created_at ? new Date(x.created_at).toISOString() : ""
    }));
    doc.meetings.forEach((x) => { if (x.id > maxId) maxId = x.id; });
  } catch (e) {}
  try {
    const ra = await env.DB.prepare("SELECT a.id, a.meeting_id, a.meeting_date, a.member_id, a.name, a.status, a.recorded_by, m.k, m.name AS pname, me.name AS mname FROM rel_attendance a LEFT JOIN members m ON m.id = a.member_id LEFT JOIN lk_meeting me ON me.id = a.meeting_id").all();
    doc.att = (ra.results || []).map((x) => ({
      id: Number(x.id), key: x.k || "", member: x.name || x.pname || "", event: x.mname || "اجتماع",
      ts: d10(x.meeting_date), status: x.status || "present", by: x.recorded_by || ""
    }));
    doc.att.forEach((x) => { if (x.id > maxId) maxId = x.id; });
  } catch (e) {}
  const seq = await metaGet(env, "seq", 0);
  doc.seq = Math.max(maxId, numOr0(seq));
  return doc;
}

async function tblDocSave(env, doc) {
  doc = doc || {};
  doc.updated_at = (new Date()).toISOString();
  const members = Array.isArray(doc.members) ? doc.members : [];
  let curM = [];
  try { curM = ((await env.DB.prepare("SELECT " + MEM_COLS + " FROM members").all()).results) || []; } catch (e) { curM = []; }
  const curMap = {};
  curM.forEach((r) => { curMap[Number(r.id)] = r; });
  for (const m of members) {
    const id = Number(m.id || 0);
    if (!id) continue;
    const old = curMap[id];
    if (old && memSame(old, m)) continue;
    try { await env.DB.prepare(MEM_INS).bind.apply(null, memRow(m)).run(); } catch (e) { throw e; }
  }
  const pays = Array.isArray(doc.payments) ? doc.payments : [];
  let curP = [];
  try { curP = ((await env.DB.prepare("SELECT id, amount, voided, camp_id, camp_key, kind, receipt FROM rel_payment").all()).results) || []; } catch (e) { curP = []; }
  const curPmap = {};
  curP.forEach((p) => { curPmap[Number(p.id)] = p; });
  const PAY_INS = "INSERT INTO rel_payment (id, member_id, camp_id, camp_key, amount, kind, receipt, sector, sheet_row, raw_key, actor, ts, reflected, voided, voided_by, voided_ts, extra, extra_reason) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET member_id = EXCLUDED.member_id, camp_id = EXCLUDED.camp_id, camp_key = EXCLUDED.camp_key, amount = EXCLUDED.amount, kind = EXCLUDED.kind, receipt = EXCLUDED.receipt, sector = EXCLUDED.sector, raw_key = EXCLUDED.raw_key, actor = EXCLUDED.actor, ts = EXCLUDED.ts, voided = EXCLUDED.voided, voided_by = EXCLUDED.voided_by, voided_ts = EXCLUDED.voided_ts, extra = EXCLUDED.extra, extra_reason = EXCLUDED.extra_reason";
  for (const p of pays) {
    const id = Number(p.id || 0);
    if (!id) continue;
    const vd = p.voided ? "1" : "0";
    const campId = p.campId != null ? p.campId : p.camp_id;
    const old = curPmap[id];
    if (old && numOr0(old.amount) === numOr0(p.amount) && String(old.voided == null ? "0" : old.voided) === vd &&
        intOrNull(old.camp_id) === intOrNull(campId) && String(old.camp_key || "") === String(campId || "") && String(old.receipt || "") === String(p.receipt || "") &&
        String(old.kind || "") === String(p.way || p.kind || "")) continue;
    try {
      await env.DB.prepare(PAY_INS).bind(id, intOrNull(p.memberId != null ? p.memberId : p.member_id),
        intOrNull(campId), String(campId == null ? "" : campId).slice(0, 60), numOr0(p.amount), String(p.way || p.kind || "").slice(0, 40),
        String(p.receipt || "").slice(0, 40), String(p.sector || ""), intOrNull(p.sheet_row),
        String(p.key || p.raw_key || "").slice(0, 120), String(p.actor || "").slice(0, 60),
        dOrNull(p.ts), "0", vd, p.voided ? String(p.voided_by || "").slice(0, 60) : null, p.voided ? dOrNull(p.voided_ts) : null,
        p.extra ? true : false, String(p.extra_reason || "").slice(0, 200)).run();
    } catch (e) { throw e; }
  }
  const meetings = Array.isArray(doc.meetings) ? doc.meetings : [];
  let curMe = [];
  try { curMe = ((await env.DB.prepare("SELECT id, name, meeting_date FROM lk_meeting").all()).results) || []; } catch (e) { curMe = []; }
  const keepMe = {};
  for (const x of meetings) {
    const id = Number(x.id || 0);
    if (!id) continue;
    keepMe[id] = 1;
    const old = curMe.find((y) => Number(y.id) === id);
    const dt = dOrNull(String(x.date || "").slice(0, 10));
    if (old && String(old.name || "") === String(x.name || "") && String(old.meeting_date || "").slice(0, 10) === String(dt || "")) continue;
    try {
      await env.DB.prepare("INSERT INTO lk_meeting (id, name, meeting_date, created_at, created_by) VALUES (?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, meeting_date = EXCLUDED.meeting_date")
        .bind(id, String(x.name || "").slice(0, 60), dt, dOrNull(x.ts) || (new Date()).toISOString(), String(x.by || "").slice(0, 60)).run();
    } catch (e) { throw e; }
  }
  for (const old of curMe) {
    if (keepMe[Number(old.id)]) continue;
    try { if (doc.__del === true) await env.DB.prepare("DELETE FROM lk_meeting WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
  }
  const att = Array.isArray(doc.att) ? doc.att : [];
  const byKey = {};
  members.forEach((m) => { byKey[String(m.k)] = m; });
  const meetId = {};
  meetings.forEach((x) => { meetId[String(x.name) + "|" + String(x.date).slice(0, 10)] = Number(x.id); });
  let curA = [];
  try { curA = ((await env.DB.prepare("SELECT id, member_id, meeting_date, status FROM rel_attendance").all()).results) || []; } catch (e) { curA = []; }
  const keepA = {};
  for (const a of att) {
    const m = byKey[String(a.key || "")];
    const mid = intOrNull(m && m.id);
    const dt = dOrNull(String(a.ts || "").slice(0, 10));
    if (!mid || !dt) continue;
    // D-24: صف بتاريخ بعد النهارده ما يتكتبش من المزامنة كمان
    const dtD = new Date(String(dt).slice(0, 10) + "T00:00:00");
    const tD = /* @__PURE__ */ new Date();
    tD.setHours(23, 59, 59, 999);
    if (!isNaN(dtD.getTime()) && dtD.getTime() > tD.getTime()) continue;
    keepA[mid + "|" + dt] = 1;
    const old = curA.find((x) => Number(x.member_id) === mid && String(x.meeting_date || "").slice(0, 10) === dt);
    if (old && String(old.status || "") === String(a.status || "present")) continue;
    try {
      await env.DB.prepare("INSERT INTO rel_attendance (id, meeting_id, meeting_date, member_id, name, sector, status, recorded_by) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET meeting_id = EXCLUDED.meeting_id, meeting_date = EXCLUDED.meeting_date, member_id = EXCLUDED.member_id, status = EXCLUDED.status, recorded_by = EXCLUDED.recorded_by")
        .bind(Number(a.id || 0) || (Date.now() % 2000000000), intOrNull(meetId[String(a.event || "") + "|" + dt]), dt, mid,
          String((m && m.name) || a.member || ""), String((m && m.sector) || ""),
          String(a.status || "present"), String(a.by || "").slice(0, 60)).run();
    } catch (e) { throw e; }
  }
  for (const old of curA) {
    if (old.member_id == null) continue;
    const kk = Number(old.member_id) + "|" + String(old.meeting_date || "").slice(0, 10);
    if (keepA[kk]) continue;
    try { if (doc.__del === true) await env.DB.prepare("DELETE FROM rel_attendance WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
  }
  let curR = [];
  try { curR = ((await env.DB.prepare("SELECT id, camp_id, member_id, amount FROM rel_camp_reg").all()).results) || []; } catch (e) { curR = []; }
  const campByKid = {};
  try {
    const rc = await env.DB.prepare("SELECT id, kid FROM rel_camp").all();
    (rc.results || []).forEach((x) => { if (x.kid) campByKid[String(x.kid)] = Number(x.id); });
  } catch (e) {}
  const wantReg = {};
  const campName = {};
  for (const m of members) {
    const list = Array.isArray(m.camp_charges) ? m.camp_charges : [];
    for (const c of list) {
      const kid = String(c.id || "");
      if (!kid) continue;
      if (c.name && !campName[kid]) campName[kid] = String(c.name).slice(0, 60);
      if (!campByKid[kid]) {
        try {
          const ex2 = await env.DB.prepare("SELECT id FROM rel_camp WHERE kid = ?").bind(kid).first();
          if (ex2 && ex2.id != null) campByKid[kid] = Number(ex2.id);
          else {
            await env.DB.prepare("INSERT INTO rel_camp (id, kid, name, price, days) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM rel_camp), ?,?,?,?)")
              .bind(kid, campName[kid] || kid, 0, 0).run();
            const rr2 = await env.DB.prepare("SELECT id, kid FROM rel_camp").all();
            (rr2.results || []).forEach((x2) => { if (x2.kid) campByKid[String(x2.kid)] = Number(x2.id); });
          }
        } catch (e) { console.error("REG_ENSURE", kid, e && e.message); }
      }
      const cid = campByKid[kid];
      if (!cid) continue;
      wantReg[Number(m.id) + "|" + cid] = { amount: numOr0(c.amount) };
    }
  }
  for (const key of Object.keys(wantReg)) {
    const parts = key.split("|");
    const mid = Number(parts[0]), cid = Number(parts[1]);
    const old = curR.find((x) => Number(x.member_id) === mid && Number(x.camp_id) === cid);
    if (old && numOr0(old.amount) === wantReg[key].amount) continue;
    try {
      if (old) await env.DB.prepare("UPDATE rel_camp_reg SET amount = ? WHERE id = ?").bind(wantReg[key].amount, Number(old.id)).run();
      else await env.DB.prepare("INSERT INTO rel_camp_reg (id, camp_id, member_id, ts, amount) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM rel_camp_reg), ?,?,?,?) ON CONFLICT (camp_id, member_id) DO UPDATE SET amount = EXCLUDED.amount").bind(cid, mid, (new Date()).toISOString(), wantReg[key].amount).run();
    } catch (e) { throw e; }
  }
  for (const old of curR) {
    if (wantReg[Number(old.member_id) + "|" + Number(old.camp_id)]) continue;
    try { if (doc.__del === true) await env.DB.prepare("DELETE FROM rel_camp_reg WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
  }
  const ch = Array.isArray(doc.changes) ? doc.changes : [];
  for (const c of ch) {
    await auditInsert(env, {
      ts: c.at, who: c.actor, actor: c.actor, what: AUDIT_WHAT[c.kind] || String(c.kind || "تعديل"),
      field: c.field, before: c.before, after: c.after, member_id: c.memberId, detail: c.receipt || "", target: c.member || "", note: c.note || ""
    });
  }
  doc.changes = [];
  if (doc.seq) await metaSet(env, "seq", String(doc.seq));
  return true;
}

/* ===== جسر المفاتيح: المخزن، الخزنة، المعسكرات، السنوات، الهيكل، القواعد ===== */
async function storeItemsLoad(env) {
  try {
    const r = await env.DB.prepare("SELECT id, name, qty, type FROM lk_item ORDER BY id").all();
    return (r.results || []).map((x) => ({ id: Number(x.id), name: x.name || "", qty: Number(x.qty || 0), type: x.type || "بيرجع" }));
  } catch (e) { return []; }
}
async function storeMovesLoad(env) {
  try {
    const r = await env.DB.prepare("SELECT id, item_id, member_id, qty, type, state, activity, ts, return_ts, return_note, note, name, sector, item, recorded_by FROM rel_custody ORDER BY id").all();
    return (r.results || []).map((x) => ({
      id: Number(x.id), itemId: x.item_id == null ? null : Number(x.item_id), name: x.item || "",
      qty: Number(x.qty || 0), memberId: x.member_id == null ? null : Number(x.member_id), member: x.name || "",
      sector: x.sector || "", activity: x.activity || "", note: x.note || "",
      ts: x.ts ? new Date(x.ts).toISOString() : "", state: x.state || "عهدة", type: x.type || "",
      who: x.recorded_by || "", returnTs: x.return_ts ? new Date(x.return_ts).toISOString() : "", returnNote: x.return_note || ""
    }));
  } catch (e) { return []; }
}
async function storeItemsSave(env, arr) {
  const list = Array.isArray(arr) ? arr : [];
  let cur = [];
  try { cur = ((await env.DB.prepare("SELECT id, name, qty, type FROM lk_item").all()).results) || []; } catch (e) { cur = []; }
  const keep = {};
  for (const x of list) {
    const id = Number(x.id || 0);
    if (!id) continue;
    keep[id] = 1;
    const old = cur.find((y) => Number(y.id) === id);
    if (old && String(old.name || "") === String(x.name || "") && numOr0(old.qty) === numOr0(x.qty) && String(old.type || "") === String(x.type || "بيرجع")) continue;
    try {
      await env.DB.prepare("INSERT INTO lk_item (id, name, qty, type) VALUES (?,?,?,?) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, qty = EXCLUDED.qty, type = EXCLUDED.type")
        .bind(id, String(x.name || "").slice(0, 60), numOr0(x.qty), String(x.type || "بيرجع").slice(0, 20)).run();
    } catch (e) { throw e; }
  }
  for (const old of cur) {
    if (keep[Number(old.id)]) continue;
    // الحذف بيتنفذ فعلاً: الصف بيتشال من الأصناف، وأي حركة عهدة كانت عليه بتتفك من غير ما تتمسح
    try { await env.DB.prepare("UPDATE rel_custody SET item_id = NULL WHERE item_id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
    try { await env.DB.prepare("DELETE FROM lk_item WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
  }
  return true;
}
async function storeMovesSave(env, arr) {
  const list = Array.isArray(arr) ? arr : [];
  let cur = [];
  try { cur = ((await env.DB.prepare("SELECT id, state, item_id, qty, return_ts, return_note, note FROM rel_custody").all()).results) || []; } catch (e) { cur = []; }
  const keep = {};
  for (const x of list) {
    const id = Number(x.id || 0);
    if (!id) continue;
    keep[id] = 1;
    const old = cur.find((y) => Number(y.id) === id);
    if (old && String(old.state || "") === String(x.state || "") && intOrNull(old.item_id) === intOrNull(x.itemId) &&
        numOr0(old.qty) === numOr0(x.qty) && String(old.return_note || "") === String(x.returnNote || "")) continue;
    try {
      await env.DB.prepare("INSERT INTO rel_custody (id, item_id, member_id, direction, qty, type, state, activity, ts, return_ts, return_note, note, name, sector, item, recorded_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET item_id = EXCLUDED.item_id, member_id = EXCLUDED.member_id, qty = EXCLUDED.qty, state = EXCLUDED.state, activity = EXCLUDED.activity, return_ts = EXCLUDED.return_ts, return_note = EXCLUDED.return_note, note = EXCLUDED.note, name = EXCLUDED.name, sector = EXCLUDED.sector, item = EXCLUDED.item")
        .bind(id, intOrNull(x.itemId), intOrNull(x.memberId), String(x.state || "") === "عهدة" ? "out" : "return",
          numOr0(x.qty), String(x.type || "").slice(0, 20), String(x.state || "عهدة").slice(0, 30), String(x.activity || "").slice(0, 60),
          dOrNull(x.ts), dOrNull(x.returnTs), String(x.returnNote || "").slice(0, 120), String(x.note || "").slice(0, 120),
          String(x.member || "").slice(0, 80), String(x.sector || ""), String(x.name || "").slice(0, 60), String(x.who || "").slice(0, 60)).run();
    } catch (e) { throw e; }
  }
  for (const old of cur) {
    if (keep[Number(old.id)]) continue;
    try { await env.DB.prepare("DELETE FROM rel_custody WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
  }
  return true;
}

/* ===== الخزنة ===== */
async function cashLoad(env) {
  let books = [];
  try {
    const rb = await env.DB.prepare("SELECT id, kid, name, kind, sort FROM cash_book ORDER BY sort NULLS LAST, id").all();
    books = (rb.results || []).map((b) => ({ id: b.kid || String(b.id), name: b.name || "", kind: b.kind || "عام", entries: [], _nid: Number(b.id) }));
  } catch (e) { books = []; }
  if (!books.length) {
    books = [
      { id: "camp2027", name: "خزنة معسكر ٢٠٢٧", kind: "معسكر", entries: [] },
      { id: "sub", name: "خزنة الاشتراك السنوي", kind: "سنوي", entries: [] },
      { id: "general", name: "خزنة عامة", kind: "عام", entries: [] }
    ];
    return books;
  }
  try {
    const re = await env.DB.prepare("SELECT c.id, c.book, c.entry_date, c.direction, c.amount, c.note, c.raw_id, c.who, c.payment_id, p.receipt FROM rel_cash c LEFT JOIN rel_payment p ON p.id = c.payment_id ORDER BY c.id").all();
    const byBook = {};
    (re.results || []).forEach((x) => {
      const key = String(x.book || "");
      byBook[key] = byBook[key] || [];
      byBook[key].push({ id: x.raw_id ? Number(x.raw_id) : Number(x.id), dir: x.direction === "out" ? "out" : "in", amount: Number(x.amount || 0), note: x.note || "", who: x.who || "", ts: d10(x.entry_date), receipt: x.receipt || "", paymentId: x.payment_id == null ? null : Number(x.payment_id) });
    });
    books.forEach((b) => { b.entries = byBook[String(b.id)] || []; delete b._nid; });
  } catch (e) { }
  return books;
}
async function cashSave(env, arr) {
  const books = Array.isArray(arr) ? arr : [];
  let curB = [];
  try { curB = ((await env.DB.prepare("SELECT id, kid, name, kind FROM cash_book").all()).results) || []; } catch (e) { curB = []; }
  let curE = [];
  try { curE = ((await env.DB.prepare("SELECT id, book, raw_id FROM rel_cash").all()).results) || []; } catch (e) { curE = []; }
  const keepE = {};
  for (let i = 0; i < books.length; i++) {
    const b = books[i] || {};
    const kid = String(b.id || "");
    if (!kid) continue;
    const old = curB.find((x) => String(x.kid || "") === kid);
    if (!old) {
      try {
        await env.DB.prepare("INSERT INTO cash_book (id, kid, name, kind, sort) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM cash_book), ?,?,?,?)")
          .bind(kid, String(b.name || "").slice(0, 60), String(b.kind || "عام").slice(0, 20), i).run();
      } catch (e) { throw e; }
    } else if (String(old.name || "") !== String(b.name || "") || String(old.kind || "") !== String(b.kind || "")) {
      try { await env.DB.prepare("UPDATE cash_book SET name = ?, kind = ? WHERE id = ?").bind(String(b.name || "").slice(0, 60), String(b.kind || "عام").slice(0, 20), Number(old.id)).run(); } catch (e) { throw e; }
    }
    for (const e of (Array.isArray(b.entries) ? b.entries : [])) {
      const rid = String(e.id || "");
      if (!rid) continue;
      keepE[kid + "|" + rid] = 1;
      if (curE.some((x) => String(x.raw_id || "") === rid && String(x.book || "") === kid)) continue;
      try {
        await env.DB.prepare("INSERT INTO rel_cash (id, book, entry_date, direction, amount, note, raw_id, who, payment_id) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM rel_cash), ?,?,?,?,?,?,?, (SELECT id FROM rel_payment WHERE receipt = ? LIMIT 1))")
          .bind(kid, dOrNull(String(e.ts || "").slice(0, 10)) || (new Date()).toISOString().slice(0, 10), e.dir === "out" ? "out" : "in",
            numOr0(e.amount), String(e.note || "").slice(0, 120), rid, String(e.who || "").slice(0, 60), String(e.receipt || "")).run();
      } catch (err) { throw err; }
    }
  }
  for (const old of curE) {
    const kk = String(old.book || "") + "|" + String(old.raw_id || "");
    if (keepE[kk]) continue;
    try { await env.DB.prepare("DELETE FROM rel_cash WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { throw e; }
  }
  return true;
}

/* ===== المعسكرات والفعاليات (rel_camp + rel_camp_reg) ===== */
function campCfg(row) {
  let cfg = {};
  try { cfg = row && row.config ? (typeof row.config === "string" ? JSON.parse(row.config) : row.config) : {}; } catch (e) { cfg = {}; }
  return cfg && typeof cfg === "object" ? cfg : {};
}
async function actsLoad(env) {
  let rows = [];
  try { rows = ((await env.DB.prepare("SELECT id, kid, name, price, days, closed_at, config FROM rel_camp ORDER BY id").all()).results) || []; } catch (e) { rows = []; }
  if (!rows.length) return null;
  let regs = [];
  try { regs = ((await env.DB.prepare("SELECT r.camp_id, m.k FROM rel_camp_reg r LEFT JOIN members m ON m.id = r.member_id").all()).results) || []; } catch (e) { regs = []; }
  const byCamp = {};
  regs.forEach((x) => { const id = Number(x.camp_id); byCamp[id] = byCamp[id] || []; if (x.k) byCamp[id].push(String(x.k)); });
  return rows.map((r) => {
    const cfg = campCfg(r);
    const o = Object.assign({}, cfg, {
      id: r.kid || String(r.id), name: r.name || "", kind: cfg.kind || "معسكر",
      closed: !!r.closed_at, price: Number(r.price || 0), days: Number(r.days || 0), regs: byCamp[Number(r.id)] || []
    });
    if (!Array.isArray(o.cases)) o.cases = [];
    if (!o.caseOf || typeof o.caseOf !== "object") o.caseOf = {};
    return o;
  });
}
async function actsSave(env, arr) {
  const list = Array.isArray(arr) ? arr : [];
  let cur = [];
  try { cur = ((await env.DB.prepare("SELECT id, kid FROM rel_camp").all()).results) || []; } catch (e) { cur = []; }
  const keep = {};
  for (const a of list) {
    const kid = String(a.id || "");
    if (!kid) continue;
    keep[kid] = 1;
    const cfg = Object.assign({}, a);
    delete cfg.id; delete cfg.name; delete cfg.regs;
    try {
      const old = cur.find((x) => String(x.kid || "") === kid);
      if (old) {
        await env.DB.prepare("UPDATE rel_camp SET name = ?, price = ?, days = ?, closed_at = ?, config = ?::jsonb WHERE id = ?")
          .bind(String(a.name || "").slice(0, 60), numOr0(a.price), intOrNull(a.days) || 0, a.closed ? (new Date()).toISOString() : null, JSON.stringify(cfg), Number(old.id)).run();
      } else {
        await env.DB.prepare("INSERT INTO rel_camp (id, kid, name, price, days, closed_at, config) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM rel_camp), ?,?,?,?,?,?::jsonb)")
          .bind(kid, String(a.name || "").slice(0, 60), numOr0(a.price), intOrNull(a.days) || 0, a.closed ? (new Date()).toISOString() : null, JSON.stringify(cfg)).run();
      }
    } catch (e) { }
  }
  for (const old of cur) {
    if (keep[String(old.kid || "")]) continue;
    try {
      await env.DB.prepare("DELETE FROM rel_camp_reg WHERE camp_id = ?").bind(Number(old.id)).run();
      await env.DB.prepare("DELETE FROM rel_camp WHERE id = ?").bind(Number(old.id)).run();
    } catch (e) { }
  }
  return true;
}
async function campLoad(env) {
  let row = null;
  try { row = await env.DB.prepare("SELECT id, kid, name, price, days, config FROM rel_camp ORDER BY (kid = 'camp2027') DESC, id LIMIT 1").first(); } catch (e) { row = null; }
  if (!row) return null;
  const cfg = campCfg(row);
  const out = Object.assign({ price: Number(row.price || 1800), days: Number(row.days || 5) }, cfg);
  out.price = Number(row.price || 1800);
  out.days = Number(row.days || 5);
  return out;
}
async function campSave(env, obj) {
  const c = obj && typeof obj === "object" ? obj : {};
  let row = null;
  try { row = await env.DB.prepare("SELECT id, kid FROM rel_camp ORDER BY (kid = 'camp2027') DESC, id LIMIT 1").first(); } catch (e) { row = null; }
  const cfg = Object.assign({}, c);
  delete cfg.price; delete cfg.days;
  try {
    // D-24: مفيش معسكر من غير سنة — بنربطه بالسنة الحالية وقت الحفظ
    const yrCamp = await env.DB.prepare("SELECT id FROM lk_year ORDER BY id DESC LIMIT 1").first().catch(() => null);
    const yrId = yrCamp ? Number(yrCamp.id) : null;
    if (row) await env.DB.prepare("UPDATE rel_camp SET price = ?, days = ?, year_id = COALESCE(year_id, ?), config = ?::jsonb WHERE id = ?").bind(numOr0(c.price) || 1800, intOrNull(c.days) || 5, yrId, JSON.stringify(cfg), row.id).run();
    else await env.DB.prepare("INSERT INTO rel_camp (id, kid, name, price, days, year_id, config) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM rel_camp), 'camp2027', 'معسكر ٢٠٢٧', ?,?,?,?::jsonb)").bind(numOr0(c.price) || 1800, intOrNull(c.days) || 5, yrId, JSON.stringify(cfg)).run();
  } catch (e) { }
  return true;
}

/* ===== السنوات ===== */
/* حدود السنة: لو التاريخ سايب فاضي بنستنبطها من اسم السنة نفسها (سبتمبر ← أغسطس)،
   ولو الاسم مفيهوش سنة بناخد الموسم الحالي. الحفظ مايفشلش أبداً بسبب تاريخ فاضي. */
function yearBounds(label, starts, ends) {
  const nums = String(label || "").match(/\d{4}/g) || [];
  const now = new Date();
  let y1 = nums.length ? Number(nums[0]) : 0;
  if (!y1) y1 = now.getMonth() + 1 >= 9 ? now.getFullYear() : now.getFullYear() - 1;
  const y2 = nums.length > 1 ? Number(nums[1]) : y1 + 1;
  const st = dOrNull(String(starts || "").slice(0, 20)) || (y1 + "-09-01");
  const en = dOrNull(String(ends || "").slice(0, 20)) || (y2 + "-08-31");
  return { starts: st, ends: en };
}
async function yearsLoad(env) {
  let years = [];
  try {
    const r = await env.DB.prepare("SELECT id, label, price, starts, ends, closed_at, closed_by, people FROM lk_year ORDER BY id").all();
    years = (r.results || []).map((y) => ({ id: Number(y.id), label: y.label || "", price: Number(y.price || 0), starts: d10(y.starts), ends: d10(y.ends), closedAt: y.closed_at ? new Date(y.closed_at).toISOString() : "", who: y.closed_by || "", people: Number(y.people || 0) }));
  } catch (e) { years = []; }
  const history = await metaGet(env, "years_history", {});
  return { years, history: history && typeof history === "object" ? history : {} };
}
async function yearsSave(env, obj) {
  const o = obj && typeof obj === "object" ? obj : {};
  const list = Array.isArray(o.years) ? o.years : [];
  for (const y of list) {
    const label = String(y.label || "").trim().slice(0, 20);
    if (!label) continue;
    const yb = yearBounds(label, y.starts, y.ends);
    try {
      await env.DB.prepare("INSERT INTO lk_year (id, label, price, starts, ends, closed_at, closed_by, people) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM lk_year), ?,?,?,?,?,?,?) ON CONFLICT (label) DO UPDATE SET price = EXCLUDED.price, starts = COALESCE(EXCLUDED.starts, lk_year.starts), ends = COALESCE(EXCLUDED.ends, lk_year.ends), closed_at = COALESCE(EXCLUDED.closed_at, lk_year.closed_at), closed_by = COALESCE(EXCLUDED.closed_by, lk_year.closed_by), people = COALESCE(EXCLUDED.people, lk_year.people)")
        .bind(label, numOr0(y.price), yb.starts, yb.ends, dOrNull(y.closedAt), y.who ? String(y.who).slice(0, 60) : null, intOrNull(y.people)).run();
    } catch (e) { }
  }
  await metaSet(env, "years_history", o.history && typeof o.history === "object" ? o.history : {});
  return true;
}

/* ===== الهيكل والمناصب ===== */
async function structLoad(env) {
  let rows = [];
  try { rows = ((await env.DB.prepare("SELECT p.id, p.label, p.parent_id, p.member_id, p.sector, t.name AS title, d.name AS dept, m.k AS mkey FROM rel_position p LEFT JOIN lk_title t ON t.id = p.title_id LEFT JOIN lk_dept d ON d.id = p.dept_id LEFT JOIN members m ON m.id = p.member_id ORDER BY p.id").all()).results) || []; } catch (e) { rows = []; }
  if (!rows.length) return null;
  const positions = rows.map((p) => ({ id: Number(p.id), label: p.label || "", title: p.title || "", dept: p.dept || "", parent_id: p.parent_id == null ? null : Number(p.parent_id), member_key: p.mkey || "", name: "" }));
  const titles = await metaGet(env, "structure_titles", []);
  return { positions, titles: Array.isArray(titles) ? titles : [], source: (await metaGet(env, "structure_source", "")) || "", updated: (await metaGet(env, "structure_updated", "")) || "", by: (await metaGet(env, "structure_by", "")) || "" };
}
async function structSave(env, obj) {
  const o = obj && typeof obj === "object" ? obj : {};
  const positions = Array.isArray(o.positions) ? o.positions.slice(0, 400) : [];
  const titles = Array.isArray(o.titles) ? o.titles.slice(0, 200) : [];
  const depts = [], tits = [];
  positions.forEach((p) => {
    const d = String(p.dept || "").trim(), t = String(p.title || "").trim();
    if (d && depts.indexOf(d) < 0) depts.push(d);
    if (t && tits.indexOf(t) < 0) tits.push(t);
  });
  const deptId = {}, titleId = {};
  try {
    for (const d of depts) {
      const ex = await env.DB.prepare("SELECT id FROM lk_dept WHERE name = ?").bind(d).first();
      if (ex) { deptId[d] = Number(ex.id); continue; }
      const ins = await env.DB.prepare("INSERT INTO lk_dept (id, name) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM lk_dept), ?) RETURNING id").bind(d).first();
      deptId[d] = Number(ins && ins.id);
    }
    for (const t of tits) {
      const ex = await env.DB.prepare("SELECT id FROM lk_title WHERE name = ?").bind(t).first();
      if (ex) { titleId[t] = Number(ex.id); continue; }
      const ins = await env.DB.prepare("INSERT INTO lk_title (id, name, rank) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM lk_title), ?, ?) RETURNING id").bind(t, tits.indexOf(t)).first();
      titleId[t] = Number(ins && ins.id);
    }
  } catch (e) { }
  let memId = {};
  try {
    const rm = await env.DB.prepare("SELECT id, k FROM members").all();
    (rm.results || []).forEach((x) => { memId[String(x.k)] = Number(x.id); });
  } catch (e) { memId = {}; }
  let cur = [];
  try { cur = ((await env.DB.prepare("SELECT id FROM rel_position").all()).results) || []; } catch (e) { cur = []; }
  const keep = {};
  let nextId = 1;
  cur.forEach((x) => { if (Number(x.id) >= nextId) nextId = Number(x.id) + 1; });
  for (const p of positions) {
    let id = intOrNull(p.id);
    if (!id || id > 2147483647 || cur.some((x) => Number(x.id) === id) && keep[id]) id = nextId++;
    keep[id] = 1;
    try {
      await env.DB.prepare("INSERT INTO rel_position (id, title_id, dept_id, member_id, parent_id, label, name, sector) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET title_id = EXCLUDED.title_id, dept_id = EXCLUDED.dept_id, member_id = EXCLUDED.member_id, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label")
        .bind(id, intOrNull(titleId[String(p.title || "").trim()]), intOrNull(deptId[String(p.dept || "").trim()]),
          intOrNull(memId[String(p.member_key || "")]), intOrNull(p.parent_id), String(p.label || "").slice(0, 120), "", "").run();
    } catch (e) { }
  }
  for (const old of cur) {
    if (keep[Number(old.id)]) continue;
    try { await env.DB.prepare("DELETE FROM rel_position WHERE id = ?").bind(Number(old.id)).run(); } catch (e) { }
  }
  await metaSet(env, "structure_titles", titles);
  await metaSet(env, "structure_source", String(o.source || ""));
  await metaSet(env, "structure_updated", String(o.updated || ""));
  await metaSet(env, "structure_by", String(o.by || ""));
  return true;
}

/* ===== القواعد ===== */
async function rulesBridgeLoad(env) {
  const o = {};
  try {
    const r = await env.DB.prepare("SELECT key, value, kind, label, note, enabled, updated_at, updated_by FROM rules").all();
    (r.results || []).forEach((x) => { o[x.key] = { value: x.value, kind: x.kind, label: x.label, note: x.note || "", enabled: x.enabled === false ? false : (x.enabled ? true : false), at: x.updated_at || "", by: x.updated_by || "" }; });
  } catch (e) { }
  return o;
}
async function rulesBridgeSave(env, o) {
  const src = o && typeof o === "object" ? o : {};
  for (const k of Object.keys(src)) {
    const r = src[k] || {};
    try {
      await env.DB.prepare("INSERT INTO rules (id, key, value, kind, label, note, enabled, updated_at, updated_by) VALUES ((SELECT COALESCE(MAX(id),0)+1 FROM rules), ?,?,?,?,?,?,?,?) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, kind = EXCLUDED.kind, label = EXCLUDED.label, note = EXCLUDED.note, enabled = EXCLUDED.enabled, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by")
        .bind(k, String(r.value == null ? "" : r.value), String(r.kind || "num"), String(r.label || k), String(r.note || ""), r.enabled === false ? false : true, dOrNull(r.at) || (new Date()).toISOString(), String(r.by || "app")).run();
    } catch (e) { }
  }
  return true;
}

/* ---------------- النسخة الاحتياطية اليومية ----------------
   نسخة واحدة كل يوم من غير ما حد يفتح التطبيق: الـ cron في Cloudflare،
   وموقت الساعة في سيرفر Node، وأول زيارة في اليوم كخط أخير لو الاتنين وقفوا. */
var BACKUP_KEEP = 14;
/* جداول مش بتتحفظ في النسخة: الجلسات (لو رجعت ترجع معاها كوكيز مفتوحة)،
   وكاش الردود، وعدّاد النسخة، وجدول kv (بيتحفظ مفتاح مفتاح لوحده). */
var BACKUP_SKIP_TABLES = { sessions: 1, cache_stamp: 1, kvver: 1, kv: 1 };
var BACKUP_FALLBACK_TABLES = ["members", "rel_payment", "rel_attendance", "lk_meeting", "rel_camp", "rel_camp_reg", "rel_custody", "rel_cash", "store_photo", "lk_item", "lk_fee", "lk_fee_cat", "lk_fee_price", "lk_fee_option", "rel_member_fee", "rel_fee_pay", "act_activity", "act_pay", "act_reg", "act_plan", "act_price", "act_module", "act_audience", "badge_def", "badge_raw", "badge_att", "badge_weight", "badge_cat", "lk_badge_cat", "rel_badge", "rel_position", "lk_role", "lk_sector", "lk_stage", "lk_title", "lk_dept", "lk_event", "lk_year", "lk_meeting", "users", "audit", "settings", "ledger", "cash_book", "rules", "doc_tpl", "pass_requests"];
/* في وضع الجداول البيانات الحقيقية في الجداول مش في kv، فالنسخة من غير الجداول كانت بتطلع فاضية. */
async function dumpTables(env) {
  let names = [];
  try {
    const r = await env.DB.prepare("SELECT tablename AS t FROM pg_tables WHERE schemaname='public' ORDER BY tablename").all();
    names = (r.results || []).map((x) => String(x.t || "")).filter(Boolean);
  } catch (e) {
    names = [];
  }
  if (!names.length) names = BACKUP_FALLBACK_TABLES.slice();
  const out = {};
  const counts = {};
  for (const t of names) {
    if (BACKUP_SKIP_TABLES[t] || !/^[a-z_][a-z0-9_]*$/.test(t)) continue;
    try {
      const r = await env.DB.prepare("SELECT * FROM " + t + " LIMIT 50000").all();
      const rows = r.results || [];
      out[t] = rows;
      counts[t] = rows.length;
    } catch (e) {
      counts[t] = -1;
    }
  }
  return { rows: out, counts };
}
__name(dumpTables, "dumpTables");
async function backupKeyList(env) {
  const keysB = ["ledger", "subs", "logins", "freezes", "acts", "camp", "seq", "store", "cash", "events", "audit_log", DOC_KEY];
  try {
    const docB = await docLoad(env);
    Object.keys(docB.kv || {}).forEach((kk) => { if (keysB.indexOf(kk) < 0 && !mirSkip(kk)) keysB.push(kk); });
  } catch (e) {
  }
  return keysB;
}
__name(backupKeyList, "backupKeyList");
async function takeSnapshot(env, opts) {
  const o = opts || {};
  const raw = await env.SCOUT_KV.get("backups");
  const list = raw ? JSON.parse(raw) : [];
  const keysB = await backupKeyList(env);
  const snap = {};
  for (const k of keysB) snap[k] = await env.SCOUT_KV.get(k);
  /* نسخة الجداول كاملة (أفراد، دفعات، حضور، مخزن، خزنة، حسابات...) */
  let tcount = 0;
  let people = 0;
  try {
    const dump = await dumpTables(env);
    if (dump && Object.keys(dump.rows).length) {
      snap.__tables = dump.rows;
      tcount = Object.keys(dump.rows).length;
      people = Number((dump.counts || {}).members || 0);
    }
  } catch (e) {
  }
  snap.__meta = {
    app: "scout",
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    mode: String(env.DATA_MODE || "kv"),
    tables: tcount,
    members: people
  };
  const rec = {
    id: Date.now(),
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    bytes: JSON.stringify(snap).length,
    auto: !!o.auto,
    reason: String(o.reason || (o.auto ? "daily" : "manual")),
    who: String(o.who || ""),
    tables: tcount,
    people
  };
  list.push(rec);
  while (list.length > BACKUP_KEEP) list.shift();
  await env.SCOUT_KV.put("backups", JSON.stringify(list));
  await env.SCOUT_KV.put("backup:" + rec.id, JSON.stringify(snap));
  return { rec, list };
}
__name(takeSnapshot, "takeSnapshot");
function backupDay(ts) {
  return String(ts || "").slice(0, 10);
}
__name(backupDay, "backupDay");
/* لو فيه نسخة بتاريخ النهاردة مايعملش تانية، إلا لو اتطلب force صريح */
async function dailyBackupIfDue(env, opts) {
  const o = opts || {};
  const raw = await env.SCOUT_KV.get("backups");
  const list = raw ? JSON.parse(raw) : [];
  const last = list.length ? list[list.length - 1] : null;
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  if (last && !o.force && backupDay(last.ts) === today) return { taken: false, rec: last, count: list.length };
  const r = await takeSnapshot(env, { auto: true, reason: o.reason || "daily", who: o.who || "تلقائي" });
  return { taken: true, rec: r.rec, count: r.list.length };
}
__name(dailyBackupIfDue, "dailyBackupIfDue");
/* استرجاع نسخة: بترجّع الجداول والمفاتيح زي ما كانت في النسخة.
   الجداول اللي في النسخة بس هي اللي بتتمسح وتترجع — أي جدول مش في النسخة مايتلمسش. */
async function restoreSnapshot(env, snap) {
  if (!snap || typeof snap !== "object") throw new Error("النسخة مش سليمة");
  const tables = snap.__tables && typeof snap.__tables === "object" ? snap.__tables : null;
  const work = async () => {
    let tcount = 0;
    let rows = 0;
    if (tables) {
      for (const t of Object.keys(tables)) {
        if (BACKUP_SKIP_TABLES[t] || !/^[a-z_][a-z0-9_]*$/.test(t)) continue;
        const list = Array.isArray(tables[t]) ? tables[t] : [];
        await env.DB.prepare("DELETE FROM " + t).run();
        /* صف واحد لكل أمر بطيء جدًا على جداول كبيرة: بنجمع ٥٠ سطر في أمر واحد */
        const CH = 50;
        for (let i = 0; i < list.length; i += CH) {
          const part = list.slice(i, i + CH).filter((r2) => r2 && Object.keys(r2).length);
          if (!part.length) continue;
          const cols = Object.keys(part[0]).filter((c) => /^[a-z_][a-z0-9_]*$/.test(c));
          if (!cols.length) continue;
          const one = "(" + cols.map(() => "?").join(",") + ")";
          const sql = "INSERT INTO " + t + " (" + cols.join(",") + ") VALUES " + part.map(() => one).join(",");
          const vals = [];
          part.forEach((row) => cols.forEach((c) => {
            const v = row[c];
            vals.push(v === void 0 || v === null ? null : typeof v === "object" ? JSON.stringify(v) : v);
          }));
          await env.DB.prepare(sql).bind(...vals).run();
        }
        tcount++;
        rows += list.length;
      }
    }
    for (const k of Object.keys(snap)) {
      if (k.indexOf("__") === 0 || k === "backups" || k.indexOf("backup:") === 0) continue;
      const v = snap[k];
      if (v == null) continue;
      await env.SCOUT_KV.put(k, typeof v === "string" ? v : JSON.stringify(v));
    }
    return { tables: tcount, rows };
  };
  return await work();
}
__name(restoreSnapshot, "restoreSnapshot");

var index_default = {

  /* الـ cron في Cloudflare: بيشتغل من غير أي زيارة للتطبيق */
  async scheduled(event, env, ctx) {
    const p = dailyBackupIfDue(env, { reason: "cron" }).catch((e) => {
      console.log("[backup] cron failed:", e && e.message);
    });
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p);
    return p;
  },

  // الغلاف ده بيمسك أي استثناء من أي مسار، عام أو محمي، ويحوله لرد مفهوم.
  async fetch(req, env) {
    try {
      env = kvMirrorEnv(instrumentDb(env));
      const isWrite = req.method !== "GET" && req.method !== "HEAD";
      if (isWrite) await bumpStamp(env);
      let res = null;
      let cacheState = "off";
      let cid = null;
      if (!isWrite) {
        cid = await cacheId(req, env);
        const hit = await cacheGet(req, env, cid);
        if (hit) { res = hit; cacheState = "hit"; }
      }
      const u2 = new URL(req.url);
      if (!res && !isWrite && u2.searchParams.get("stale") === "1") {
        const o = await lastGoodGet(req, env);
        if (o) { res = staleResponse(o); cacheState = "stale"; }
        else { res = dbFailResponse(new Error("D1_ERROR: stale copy requested and none saved"), req); cacheState = "off"; }
      }
      if (!res) {
        let failed = null;
        try {
          // مسارات الفلوس: الدفعة وسطر الخزنة والرصيد بيتكتبوا في أكتر من جدول.
          // بنلف الطلب كله في معاملة واحدة عشان مايفضلش دفعة مسجلة من غير سطر خزنة،
          // ولو أي كتابة فشلت الطلب يقول فشل بدل «تم».
          const pTx = u2.pathname;
          const inMoneyTx = isWrite && (pTx === "/api/pay" || pTx === "/api/pay2" || pTx === "/api/cash") && typeof env.__withTx === "function";
          res = inMoneyTx ? await env.__withTx(() => index_default.__fetch(req, env)) : await index_default.__fetch(req, env);
        } catch (e) {
          failed = e;
        }
        if (failed) {
          if (isDbLimit(failed) && !isWrite) {
            const o = await lastGoodGet(req, env);
            if (o) { res = staleResponse(o); cacheState = "stale"; }
          }
          if (!res) throw failed;
        }
        if (res && res.status >= 500) {
          let limitBody = false;
          try { limitBody = String(await res.clone().text()).indexOf("row read limit") >= 0; } catch (e) {}
          if (limitBody) {
            if (isWrite) {
              // الكتابة اترفضت: رسالة واضحة إن مفيش حاجة اتسجلت
              res = dbFailResponse(new Error("D1_ERROR: row read limit"), req);
              cacheState = "off";
            } else {
              const o2 = await lastGoodGet(req, env);
              if (o2) { res = staleResponse(o2); cacheState = "stale"; }
              else { res = dbFailResponse(new Error("D1_ERROR: row read limit"), req); cacheState = "off"; }
            }
          }
        }
        if (!isWrite && res) {
          const ct = res.headers.get("content-type") || "";
          if (res.status === 200 && ct.indexOf("json") >= 0) cacheState = "miss";
          await cachePut(req, env, res, cid);
        }
      }
      if (isWrite) await bumpStamp(env);
      const rows = env.__dbMeta ? String(env.__dbMeta.rows) : null;
      return withHeaders(res, { "x-cache": cacheState, "x-d1-rows": rows });
    } catch (e) {
      return dbFailResponse(e, req);
    }
  },

  async __fetch(req, env) {
    const u = new URL(req.url);
    const p = u.pathname;
    // ===== جلسة كلمة سر مؤقتة: مسموح لها بس تحط كلمة سر جديدة، مش أي حاجة تانية =====
    if (p !== "/reset" && p !== "/api/reset/use" && p !== "/api/logout" && p !== "/api/me" && p !== "/api/login" && !/\.(js|css|png|jpe?g|svg|ico|webmanifest|woff2?)$/i.test(p)) {
      const tokT = req.headers.get("x-scout-session") || readCookie(req, "scout_sid");
      if (tokT) {
        const allT = await kvJson(env, "sessions", {});
        const recT = allT[tokT];
        if (recT && recT.temp) {
          if (p.indexOf("/api/") === 0) return json({ error: "\u0644\u0627\u0632\u0645 \u062A\u062D\u0637 \u0643\u0644\u0645\u0629 \u0633\u0631 \u062C\u062F\u064A\u062F\u0629 \u0627\u0644\u0623\u0648\u0644", need: "newpass", code: 403 }, 403);
          return Response.redirect(u.origin + "/reset", 302);
        }
      }
    }
    // التصدير الكامل وملفات CSV مش مفتوحين للقراءة العامة: محتاجين تسجيل دخول
    if (p.startsWith("/api/export")) {
      const sExp = await getSession(req, env);
      if (!sExp || sExp.kind === "public") return json({ error: "\u0645\u062d\u062a\u0627\u062c \u062a\u0633\u062c\u064a\u0644 \u062f\u062e\u0648\u0644" }, 401);
      if (!canSee(sExp, "export")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u062a\u0635\u062f\u064a\u0631 \u0645\u0634 \u0645\u0633\u0645\u0648\u062d \u0644\u062f\u0648\u0631\u0643" }, 403);
    }
    if (p === "/api/export/reference") {
      /* مستند المرجع وراء صلاحية التصدير زي باقي مسارات التصدير — الخريطة هي المرجع */
      const sRef = await getSession(req, env);
      if (!sRef || sRef.kind === "public") return json({ error: "محتاج تسجيل دخول", code: 401 }, 401);
      if (!canSee(sRef, "export")) return json({ error: "ممنوع — مالكش صلاحية «التصدير»", need: "export", code: 403 }, 403);
      return referenceDownload(u);
    }
    if (p === "/api/first-run") {
      const accsFR = await kvJson(env, "accounts", []);
      if (req.method === "GET") return json({ needed: accsFR.length === 0 });
      if (req.method !== "POST") return json({ error: "طريقة غير مسموحة" }, 405);
      if (accsFR.length) return json({ error: "في حسابات بالفعل — إنشاء أول حساب مقفول" }, 409);
      const bFR = await req.json().catch(() => ({}));
      const userFR = String(bFR.user || "").trim().toLowerCase();
      const nameFR = String(bFR.name || "").trim();
      const passFR = String(bFR.pass || "");
      if (!/^[a-z0-9._-]{3,30}$/.test(userFR)) return bad("اسم المستخدم: حروف إنجليزي وأرقام من ٣ لـ ٣٠ حرف");
      if (nameFR.length < 2) return bad("الاسم مطلوب");
      if (passFR.length < 8) return bad("كلمة السر ٨ حروف على الأقل");
      const stFR = await kvJson(env, "settings", {});
      let rolesFR = Array.isArray(stFR.roles) ? stFR.roles.filter((r) => r && r.id) : [];
      if (!rolesFR.length) {
        rolesFR = [{ id: "r_top", name: "أدمن", perms: Object.assign({}, FULL_PERMS), sort: 0 }];
        stFR.roles = rolesFR;
        await kvPut(env, "settings", stFR);
      }
      const saltFR = randHex(16);
      const nowFR = (new Date()).toISOString();
      const accFR = {
        id: "u" + Date.now(), user: userFR, name: nameFR, roleId: String(rolesFR[0].id), perms: Object.assign({}, TOP_PERMS),
        salt: saltFR, hash: await hashPass(passFR, saltFR), active: true, status: "active",
        nid: "", phone: "", birth: "", sector: "", stage: "", note: "", memberKey: "",
        phone_verified: true, verify_code: "", approver: "", approver_scope: "", source: "first-run",
        pass_changed: nowFR, pass_via: "self", decided_by: "first-run", decided_at: nowFR, created: nowFR
      };
      await kvPut(env, "accounts", accsFR.concat([accFR]));
      await logEdit(env, { who: nameFR, what: "إنشاء أول حساب أدمن", target: userFR, field: "الحساب", before: "", after: "أدمن" });
      return json({ ok: true, user: userFR });
    }
    /* ٣.١.٢: قفل المحاولات — ٥ محاولات غلط على نفس الحساب = قفل ١٥ دقيقة */
    const LOCK_AFTER = 5;
    const LOCK_MS = 15 * 60 * 1000;
    const lockKey = (u2) => "auth:fail:" + String(u2 || "").toLowerCase().slice(0, 60);
    const lockState = async (u2) => {
      try {
        const raw = await env.SCOUT_KV.get(lockKey(u2));
        const o = raw ? JSON.parse(raw) : null;
        if (!o || !o.n) return null;
        if (Date.now() - Number(o.ts || 0) > LOCK_MS) return null;
        return o;
      } catch (e) { return null; }
    };
    const lockHit = async (u2) => {
      const o = await lockState(u2);
      if (!o || Number(o.n) < LOCK_AFTER) return null;
      return Math.max(1, Math.ceil((LOCK_MS - (Date.now() - Number(o.ts || 0))) / 60000));
    };
    const lockFail = async (u2) => {
      try {
        const o = (await lockState(u2)) || { n: 0, ts: Date.now() };
        o.n = Number(o.n || 0) + 1;
        o.ts = Date.now();
        await env.SCOUT_KV.put(lockKey(u2), JSON.stringify(o));
      } catch (e) {}
    };
    const lockClear = async (u2) => { try { await env.SCOUT_KV.delete(lockKey(u2)); } catch (e) {} };
    if (p === "/api/login" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const pass = String(b.pass || "");
      const user = String(b.user || "").trim();
      const ipL = String(req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").slice(0, 60);
      const uaL = String(req.headers.get("user-agent") || "").slice(0, 60);
      if (user) {
        const accounts = await kvJson(env, "accounts", []);
        let acc = accounts.find((a) => a.user === user) || accounts.find((a) => userNorm(a.user) === userNorm(user));
        if (!acc) {
          const digitsIn = String(user).replace(/\D/g, "");
          if (digitsIn.length === 14) acc = accounts.find((a) => String(a.nid || "").replace(/\D/g, "") === digitsIn);
        }
        if (!acc) { await loginLog(env, { who: user, user: user, result: "unknown", ip: ipL, dev: uaL }); return json({ error: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }, 401);; }
        const eff = await accEffective(env, acc);
        if (eff === "pending") { await loginLog(env, { who: acc.name || acc.user, user: acc.user, result: "pending", ip: ipL, dev: uaL }); return json({ error: "\u062D\u0633\u0627\u0628\u0643 \u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629 \u0627\u0644\u0623\u062F\u0645\u0646 \u2014 \u0644\u0648 \u0627\u0644\u0623\u062F\u0645\u0646 \u0641\u0639\u0651\u0644\u0643 \u0644\u0633\u0647\u060C \u0627\u0633\u062A\u0646\u0649 \u0644\u062D\u0638\u0629 \u0648\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A" }, 403);; }
        if (eff === "off" || eff === "deleted") { await loginLog(env, { who: acc.name || acc.user, user: acc.user, result: "off", ip: ipL, dev: uaL }); return json({ error: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0648\u0642\u0648\u0641" }, 403);; }
        const waitAcc = await lockHit(user);
        if (waitAcc) {
          await loginLog(env, { who: acc.name || acc.user, user: acc.user, result: "locked", ip: ipL, dev: uaL });
          return json({ error: "\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0643\u062A\u064A\u0631 \u063A\u0644\u0637 \u2014 \u0627\u0633\u062A\u0646\u0649 " + waitAcc + " \u062F\u0642\u064A\u0642\u0629 \u0648\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A", locked: true, retry_min: waitAcc, code: 429 }, 429);
        }
        const h = await hashPass(pass, acc.salt || "");
        let tempIn = false, codeKeyIn = "";
        if (h !== acc.hash) {
          const rawT = await env.SCOUT_KV.get("auth:reset:acc:" + acc.id);
          if (rawT) {
            try {
              const oT = JSON.parse(rawT) || {};
              /* الكود المؤقت بيتقبل مرة واحدة بس للدخول (قرار Kero — D-002، الخيار الأول).
                 مفتاح الكود بيفضل موجود لحد ما صاحب الحساب يحط كلمة سر جديدة، عشان الجلسة المؤقتة تقدر تكمل. */
              if (!oT.used && oT.k && String(await resetCodeKey(pass)) === String(oT.k) && await env.SCOUT_KV.get(oT.k)) { tempIn = true; codeKeyIn = String(oT.k); }
            } catch (e) {}
          }
        }
        if (h !== acc.hash && !tempIn) {
          await lockFail(user);
          const stL = (await lockState(user)) || {};
          const leftTry = Math.max(0, LOCK_AFTER - Number(stL.n || 0));
          await loginLog(env, { who: acc.name || acc.user, user: acc.user, result: "wrong", ip: ipL, dev: uaL });
          return json({ error: "كلمة السر غلط" + (leftTry > 0 && leftTry <= 2 ? " — فاضل " + leftTry + " محاولة" : ""), left_tries: leftTry, locked: leftTry === 0 }, 401);
        }
        await lockClear(user);
        /* بعد أول دخول ناجح بالكود المؤقت: بنعلّمه «اتستخدم» فمينفعش تاني للدخول،
           ومفتاح الكود بيفضل لحد ما كلمة السر الجديدة تتحط (وبعدها بيتحذف في /reset/use). */
        if (tempIn) {
          try {
            const rawMark = await env.SCOUT_KV.get("auth:reset:acc:" + acc.id);
            const oMark = rawMark ? (JSON.parse(rawMark) || {}) : {};
            oMark.k = String(codeKeyIn);
            oMark.used = (new Date()).toISOString();
            await env.SCOUT_KV.put("auth:reset:acc:" + acc.id, JSON.stringify(oMark));
          } catch (e) {}
        }
        const tok = randHex(24);
        const sessions = await kvJson(env, "sessions", {});
        sessions[tok] = { uid: acc.id, ts: (/* @__PURE__ */ new Date()).toISOString(), temp: tempIn ? 1 : 0, codeKey: tempIn ? codeKeyIn : "" };
        Object.keys(sessions).forEach((k) => {
          if (sessions[k] && sessions[k].ts && Date.now() - new Date(sessions[k].ts).getTime() > 30 * 864e5) delete sessions[k];
        });
        await kvPut(env, "sessions", sessions);
        await logEdit(env, { who: acc.name || acc.user, what: "\u062F\u062E\u0648\u0644 \u062D\u0633\u0627\u0628", target: acc.user, field: "\u062F\u0648\u0631", before: "", after: acc.roleId || "" });
        await loginLog(env, { who: acc.name || acc.user, user: acc.user, result: "ok", ip: ipL, dev: uaL });
        return new Response(JSON.stringify({ ok: true, name: acc.name, role: acc.roleId || "", temp: tempIn, next: tempIn ? "/reset" : "/" }), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "set-cookie": "scout_sid=" + tok + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000" } });
      }
      const recPass0 = await passRecord(env);
      if (!recPass0 && !String(env.SCOUT_PASS || "")) return json({ error: "\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C \u0645\u0634 \u0645\u062A\u0638\u0628\u0637 \u2014 \u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0645\u0634 \u0645\u062A\u0633\u062C\u0644\u0629" }, 503);
      const waitM = await lockHit("master");
      if (waitM) {
        await loginLog(env, { who: "الأدمن", user: "master", result: "locked", ip: ipL, dev: uaL });
        return json({ error: "محاولات كتير غلط — استنى " + waitM + " دقيقة وجرب تاني", locked: true, retry_min: waitM, code: 429 }, 429);
      }
      if (!(await masterVerify(env, pass))) { await lockFail("master"); await loginLog(env, { who: "الأدمن", user: "master", result: "master-fail", ip: ipL, dev: uaL }); return json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u063A\u0644\u0637" }, 401);; }
      await lockClear("master");
      const val = await masterCookieVal(env);
      await loginLog(env, { who: "الأدمن", user: "master", result: "master-ok", ip: ipL, dev: uaL });
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "set-cookie": "scout_auth=" + val + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000" } });
    }
    if (p === "/api/logout") {
      const sid = req.headers.get("x-scout-session") || readCookie(req, "scout_sid");
      if (sid) {
        const sessions = await kvJson(env, "sessions", {});
        if (sessions[sid]) {
          const uidL = sessions[sid].uid;
          delete sessions[sid];
          await kvPut(env, "sessions", sessions);
          try {
            const accsL = await kvJson(env, "accounts", []);
            const aL = (accsL || []).find((a) => a.id === uidL);
            await loginLog(env, { who: aL ? aL.name || aL.user || "" : "", user: aL ? aL.user || "" : "", result: "logout", ip: String(req.headers.get("cf-connecting-ip") || "").slice(0, 60), dev: String(req.headers.get("user-agent") || "").slice(0, 60) });
          } catch (e) {
          }
        }
      }
      const h = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      h.append("set-cookie", "scout_auth=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
      h.append("set-cookie", "scout_sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: h });
    }
    if (p === "/reset" && req.method === "GET") {
      const sessR0 = await getSession(req, env);
      if (!sessR0 || sessR0.kind !== "account" || !sessR0.temp) return Response.redirect(u.origin + "/login", 302);
      const innerR = '<h1>كلمة سر جديدة</h1><p>انت داخل بكلمة السر المؤقتة اللي وصلك من الإدارة. حطّ كلمة سر جديدة بتاعتك، وبعدها هتكمل في البرنامج عادي.</p>' +
        '<div class="ok" id="rwho">الحساب: ' + escH(sessR0.name || sessR0.user || "") + '</div>' +
        '<label>كلمة السر الجديدة (٨ حروف على الأقل)</label><input id="rn" type="password" autocomplete="new-password">' +
        '<label>تأكيد كلمة السر</label><input id="rn2" type="password" autocomplete="new-password">' +
        '<button id="r2">احفظ كلمة السر</button><div class="err" id="re2"></div>' +
        '<div class="ok" id="rdone" style="display:none"></div>' +
        '<script>document.getElementById("r2").onclick=async function(){var e=document.getElementById("re2");e.textContent="";var n=document.getElementById("rn").value,n2=document.getElementById("rn2").value;if(n.length<8){e.textContent="كلمة السر الجديدة لازم ٨ حروف على الأقل";return;}if(n!==n2){e.textContent="كلمتين السر مش زي بعض";return;}var r=await fetch("/api/reset/use",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({next:n})});var j={};try{j=await r.json()}catch(x){}if(!r.ok){e.textContent=j.error||"مش قادر";return;}document.getElementById("rn").style.display="none";document.getElementById("rn2").style.display="none";document.getElementById("r2").style.display="none";var d=document.getElementById("rdone");d.style.display="block";d.textContent="اتظبطت. كلمة السر الجديدة شغالة — ادخل البرنامج.";setTimeout(function(){location.href="/";},1400);};<\/script>';
      return new Response(authPage("كلمة سر جديدة", innerR), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/forgot" && req.method === "GET") {
      const bdD = Array.from({ length: 31 }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + '</option>').join('');
      const bdM = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"].map((mn, i) => '<option value="' + (i + 1) + '">' + mn + '</option>').join('');
      const bdY = (() => { const o = []; const y0 = (/* @__PURE__ */ new Date()).getFullYear(); for (let y = y0; y >= 1930; y--) o.push('<option value="' + y + '">' + y + '</option>'); return o.join(''); })();
      const innerF = '<h1>نسيت كلمة السر</h1><p>اكتب اسم المستخدم أو رقمك القومي، وثلاث حاجات عنك انت: تليفونك انت (مش تليفون ولي الأمر)، تاريخ ميلادك، ورقمك القومي. لو دخلت باسم المستخدم، أي اتنين من التلاتة لازم يطابقوا ملفك. ولو دخلت بالرقم القومي، الرقم القومي نفسه مش بيتحسب — لازم تليفونك وتاريخ ميلادك يطابقوا الاتنين. ولو مش مطابقين، الطلب بيوصل للإدارة برضه والمسؤول بيتأكد منك بنفسه قبل ما يطلعلك كلمة سر مؤقتة. مش بنقول إذا كان الحساب موجود ولا لأ.</p>' +
        '<label>اسم المستخدم أو الرقم القومي</label><input id="u" placeholder="اسم المستخدم أو ١٤ رقم" autocomplete="username">' +
        '<label>تليفونك انت (مش تليفون ولي الأمر)</label><input id="p" inputmode="numeric" autocomplete="off" placeholder="01xxxxxxxxx">' +
        '<label>تاريخ الميلاد (يوم / شهر / سنة)</label><div style="display:flex;gap:6px"><select id="bd" style="flex:1"><option value="">يوم</option>' + bdD + '</select><select id="bm" style="flex:1.35"><option value="">شهر</option>' + bdM + '</select><select id="by" style="flex:1.1"><option value="">سنة</option>' + bdY + '</select></div>' +
        '<div id="nwrap"><label>الرقم القومي</label><input id="n" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="١٤ رقم"></div>' +
        '<button id="b">ابعت الطلب</button><div class="err" id="e"></div>' +
        '<div class="ok" id="okC" style="display:none"></div>' +
        '<div id="okU" style="display:none;margin-top:10px;padding:10px;border-radius:10px;background:#fff4e5;color:#8a4b00;font-size:13.5px;line-height:1.7"></div>' +
        '<div style="margin-top:12px;text-align:center"><a href="/login">رجوع للدخول</a></div>' +
        '<div style="margin-top:10px;text-align:center;font-size:12.5px;color:#5a6480">لما الإدارة تبعتلك كلمة سر مؤقتة، ادخل بيها عادي من شاشة الدخول بالاسم أو بالرقم القومي، والبرنامج هيوديك على طول لصفحة كلمة سر جديدة.</div>' +
        '<script>var UW=document.getElementById("nwrap"),UN=document.getElementById("n");' +
        'document.getElementById("u").oninput=function(){var q=String(this.value||"").replace(/\\s/g,"");var isNid=/^\\d{14}$/.test(q);if(UW)UW.style.display=isNid?"none":"block";if(UN)UN.disabled=isNid;};' +
        'document.getElementById("b").onclick=async function(){var e=document.getElementById("e");e.textContent="";' +
        'var u=document.getElementById("u").value.trim();if(!u){e.textContent="اكتب اسم المستخدم أو الرقم القومي";return;}' +
        'var p=document.getElementById("p").value.trim(),n=(UN&&!UN.disabled)?UN.value.trim():"";' +
        'var d1=document.getElementById("bd").value,d2=document.getElementById("bm").value,d3=document.getElementById("by").value;' +
        'var d=(d1&&d2&&d3)?(("0"+d1).slice(-2)+"/"+("0"+d2).slice(-2)+"/"+d3):"";' +
        'var c=document.getElementById("okC"),w=document.getElementById("okU");c.style.display="none";w.style.display="none";' +
        'var r=await fetch("/api/forgot",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({user:u,phone:p,birth:d,nid:n})});' +
        'var j={};try{j=await r.json();}catch(x){}' +
        'if(j.state==="confirmed"){c.style.display="block";c.textContent=j.message||"تم التأكيد — الطلب وصل للإدارة.";}' +
        'else{w.style.display="block";w.textContent=j.message||"لا أستطيع التأكيد — الطلب وصل للإدارة برضه.";}};<\/script>';
      return new Response(authPage("نسيت كلمة السر", innerF), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/api/wa/inbound") {
      const uq = new URL(req.url);
      const tok = await waToken(env);
      if (req.method === "GET") {
        const mode = uq.searchParams.get("hub.mode");
        const vt = uq.searchParams.get("hub.verify_token") || "";
        if (mode === "subscribe" && (!tok || vt === tok)) return new Response(String(uq.searchParams.get("hub.challenge") || ""), { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
        return json({ error: "\u0627\u0644\u062a\u062d\u0642\u0642 \u0645\u0634 \u0645\u0638\u0628\u0648\u0637" }, 403);
      }
      // D-26: مسار واتساب الوارد مقفول — مفيش توكن أو توكن غلط = ٤٠٣ من غير أي معالجة
      const ipSrc = String(req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").slice(0, 60);
      const rejectWa = async (why) => {
        try { await logEdit(env, { who: "\u0648\u0627\u062A\u0633\u0627\u0628", what: "\u0631\u0641\u0636 \u0648\u0627\u062A\u0633\u0627\u0628 \u0627\u0644\u0648\u0627\u0631\u062F", target: "wa", field: why.slice(0, 40), note: "\u0627\u0644\u0645\u0635\u062F\u0631: " + (ipSrc || "\u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641") + " \u00B7 \u0627\u0644\u0633\u0628\u0628: " + why }); } catch (e) {
        }
        return json({ error: "\u0645\u0645\u0646\u0648\u0639" }, 403);
      };
      if (!tok) return rejectWa("\u0627\u0644\u062A\u0648\u0643\u0646 \u0645\u0634 \u0645\u0638\u0628\u0648\u0637 \u0641\u064A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A");
      if (uq.searchParams.get("token") !== tok) return rejectWa("\u062A\u0648\u0643\u0646 \u063A\u0644\u0637");
      const rawWa = await req.text().catch(() => "");
      if (!(await waSigOk(env, rawWa, req.headers.get("x-hub-signature-256")))) return rejectWa("\u062A\u0648\u0642\u064A\u0639 \u063A\u0644\u0637");
      let bIn = {};
      try { bIn = rawWa ? JSON.parse(rawWa) : {}; } catch (e) { bIn = {}; }
      const inc = waInbound(bIn);
      if (!inc.code) return json({ ok: true, matched: 0, reason: "\u0645\u0641\u064a\u0634 \u0643\u0648\u062f" });
      const accountsIn = await kvJson(env, "accounts", []);
      const hit = accountsIn.find((a) => String(a.verify_code || "") === inc.code);
      if (!hit) return json({ ok: true, matched: 0, reason: "\u0627\u0644\u0643\u0648\u062f \u0645\u0634 \u0645\u0639\u0631\u0648\u0641" });
      const ph = (x) => String(x || "").replace(/\D/g, "").slice(-9);
      if (inc.from && ph(inc.from) !== ph(hit.phone)) return json({ ok: true, matched: 0, reason: "\u0627\u0644\u0631\u0642\u0645 \u0645\u0634 \u0645\u0637\u0627\u0628\u0642" });
      hit.phone_verified = true;
      hit.verified_at = (/* @__PURE__ */ new Date()).toISOString();
      hit.verify_code = "";
      await kvPut(env, "accounts", accountsIn);
      await logEdit(env, { who: "\u0648\u0627\u062a\u0633\u0627\u0628", what: "\u062a\u0623\u0643\u064a\u062f \u062a\u0644\u064a\u0641\u0648\u0646", target: hit.user, field: "\u0627\u0644\u062a\u062d\u0642\u0642", before: "", after: "\u0645\u0648\u062b\u0651\u0642" });
      return json({ ok: true, matched: 1, user: hit.user });
    }
    if (p === "/api/verify/status") {
      const accountsV = await kvJson(env, "accounts", []);
      const whoV = new URL(req.url).searchParams.get("user") || "";
      const aV = accountsV.find((x) => userNorm(x.user) === userNorm(whoV));
      return json({ verified: !!(aV && aV.phone_verified) });
    }
    if (p === "/api/forgot" && req.method === "POST") {
      const bF = await req.json().catch(() => ({}));
      const uF = String(bF.user || "").trim().slice(0, 60);
      const noF = { ok: true, state: "unconfirmed", message: "لا أستطيع التأكيد — البيانات اللي كتبتها مش مطابقة للي عندنا، أو مش مكتملة. طلبك وصل للإدارة برضه، والمسؤول هيتأكد منك بنفسه قبل ما يطلعلك كلمة سر مؤقتة." };
      const yesF = { ok: true, state: "confirmed", message: "تم التأكيد — البيانات مطابقة. طلبك وصل للإدارة، والمسؤول هيطلعلك كلمة سر مؤقتة." };
      if (!uF) return json(noF);
      const accsF = await kvJson(env, "accounts", []);
      let accF = accsF.find((a) => a.user === uF) || accsF.find((a) => userNorm(a.user) === userNorm(uF)) || null;
      let byNidF = false;
      if (!accF) {
        const dgF = String(uF).replace(/\D/g, "");
        if (dgF.length === 14) { accF = accsF.find((a) => String(a.nid || "").replace(/\D/g, "") === dgF) || null; byNidF = !!accF; }
      }
      if (!accF) return json(noF);
      const tkF = "forgot:try:" + userNorm(uF);
      let triesF = [];
      try { triesF = JSON.parse((await env.SCOUT_KV.get(tkF)) || "[]") || []; } catch (e) { triesF = []; }
      const nowF = Date.now();
      triesF = (Array.isArray(triesF) ? triesF : []).filter((t) => nowF - Number(t) < 3600 * 1e3);
      const manyF = triesF.length >= 10;
      if (!manyF) await env.SCOUT_KV.put(tkF, JSON.stringify(triesF.concat([nowF]).slice(-10)));
      /* اللي بيدخل بالرقم القومي: الرقم نفسه مش بيتحسب مطابقة، فالمطلوب تليفون + تاريخ ميلاد الاتنين */
      const chkF = manyF ? { matched: 0, fields: [] } : resetCheckMember(await docLoad(env), accF, byNidF ? { phone: bF.phone, birth: bF.birth, nid: "" } : bF);
      const okF = chkF.matched >= 2;
      const reqsF = await kvJson(env, "pass_requests", []);
      const atF = (/* @__PURE__ */ new Date()).toISOString();
      const iF = reqsF.findIndex((r) => r.user === accF.user && !r.done);
      const wasF = iF >= 0 ? !!reqsF[iF].confirmed : null;
      const recF = { confirmed: okF, matched: chkF.matched, checked: chkF.fields, by_nid: byNidF, checked_at: atF };
      if (iF >= 0) Object.assign(reqsF[iF], recF);
      else reqsF.push(Object.assign({ id: "p" + nowF, user: accF.user, name: accF.name || "", sector: accF.sector || "", stage: accF.stage || "", ts: atF, done: false }, recF));
      if (reqsF.length > 500) reqsF.splice(0, reqsF.length - 500);
      await kvRawPut(env, "pass_requests", JSON.stringify(reqsF));
      if (iF < 0 || wasF !== okF) {
        await logEdit(env, { who: accF.name || accF.user, what: "طلب استرجاع كلمة سر", target: accF.user, field: "الحالة", before: "", after: okF ? "متأكد من البيانات" : "محتاج مراجعة الشخص" });
      }
      return json(okF ? yesF : noF);
    }
    if (p === "/account" && req.method === "GET") {
      const sessAcc0 = await getSession(req, env);
      if (!sessAcc0 || sessAcc0.kind !== "account") return Response.redirect(u.origin + "/login", 302);
      /* «حسابي» بقت شاشة جوه التطبيق بنفس الهيدر والشريط — الرابط القديم بيحوّل عليها */
      return Response.redirect(u.origin + "/#account", 302);
      /* بروفايل الفرد: من سجل الفرد المرتبط — بياناته ومستحقاته هو بس */
      let profA = "";
      try {
        if (!sessAcc0.memberKey) {
          profA = '<div style="background:#fff;border:1px solid #e3e3ee;border-radius:12px;padding:12px;margin:10px 0"><b>مفيش سجل فرد مرتبط بحسابك</b><div style="color:#5a6480;font-size:12.5px;margin-top:6px">رقمك القومي مش مطابق لسجل فرد في البرنامج. كلّم الإدارة لو ده مش صح.</div></div>';
        } else {
          const docA0 = await dataDoc(env);
          const mA0 = (docA0.members || []).find((x) => String(x.k || "") === String(sessAcc0.memberKey));
          if (!mA0) {
            profA = '<div style="background:#fff;border:1px solid #e3e3ee;border-radius:12px;padding:12px;margin:10px 0"><b>سجل الفرد مش موجود</b><div style="color:#5a6480;font-size:12.5px;margin-top:6px">كلّم الإدارة.</div></div>';
          } else {
            const dA0 = await memberDues(env, mA0, docA0);
            const reqA0 = dA0.req, paidA0 = dA0.paid, leftA0 = dA0.left;
            const rowA = (k, v) => v ? '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f1f7"><span>' + escH(k) + '</span><b>' + escH(v) + '</b></div>' : "";
            profA = '<div style="background:#fff;border:1px solid #e3e3ee;border-radius:12px;padding:12px;margin:10px 0"><b>' + escH(mA0.name || "") + '</b>' +
              rowA("القطاع", String(mA0.sector || "")) + rowA("المرحلة", String(mA0.stage || "")) +
              rowA("التليفون", String(mA0.phone1 || "")) + rowA("تليفون تاني", String(mA0.phone2 || "")) +
              rowA("تاريخ الميلاد", String(mA0.birth || "")) + rowA("المدرسة", String(mA0.school || "")) +
              '</div>' +
              '<div style="background:#fff;border:1px solid #e3e3ee;border-radius:12px;padding:12px;margin:10px 0"><b>مستحقاتك</b>' +
              '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f1f7"><span>المطلوب</span><b>' + (feeExempt(mA0) ? "مستثنى" : (feeDefined(mA0) ? arNum(reqA0) + " ج" : "مش محدد")) + '</b></div>' +
              '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f1f7"><span>المدفوع</span><b>' + arNum(paidA0) + ' ج</b></div>' +
              '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f1f7"><span>الباقي</span><b>' + (feeExempt(mA0) ? "—" : arNum(leftA0) + " ج") + '</b></div>' +
              '<div style="color:#5a6480;font-size:12.5px;margin-top:6px">أرقامك انت بس — مش أرقام حد تاني.</div></div>';
          }
        }
      } catch (e) { profA = ""; }
      const innerA = '<h1>حسابي</h1><p>' + escH(sessAcc0.name || sessAcc0.user || "") + ' — بروفايلك وكلمة السر.</p>' + profA +
        '<label>كلمة السر الحالية</label><input id="o" type="password" autocomplete="current-password">' +
        '<label>كلمة السر الجديدة (٨ حروف على الأقل)</label><input id="n" type="password" autocomplete="new-password">' +
        '<label>تأكيد الجديدة</label><input id="n2" type="password" autocomplete="new-password">' +
        '<button id="b">احفظ</button><div class="err" id="e"></div><div class="ok" id="ok" style="display:none"></div>' +
        '<div style="margin-top:12px;text-align:center"><a href="/">رجوع للبرنامج</a></div>' +
        '<script>document.getElementById("b").onclick=async function(){var e=document.getElementById("e");e.textContent="";' +
        'var o=document.getElementById("o").value,n=document.getElementById("n").value,n2=document.getElementById("n2").value;' +
        'if(n.length<8){e.textContent="كلمة السر الجديدة لازم ٨ حروف على الأقل";return;}' +
        'if(n!==n2){e.textContent="كلمتين السر مش زي بعض";return;}' +
        'var r=await fetch("/api/account/pass",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({old:o,new:n})});' +
        'var j={};try{j=await r.json();}catch(x){}' +
        'if(!r.ok){e.textContent=j.error||"مش قادر أغيّر";return;}' +
        'var ok=document.getElementById("ok");ok.style.display="block";ok.textContent="كلمة السر اتغيرت. استخدمها في الدخول من دلوقتي.";};<\/script>';
      const topA = await isTopAdmin(env, sessAcc0);
      // كلمة سر الأدمن الرئيسي: الشاشة دي بتبان لحساب القمة بس
      const masterA = topA ? `
      <hr style="margin:24px 0 0;border:0;border-top:1px solid #e3e3ee">
      <h2 style="font-size:15px;margin:14px 0 4px">كلمة سر الأدمن الرئيسي</h2>
      <p style="font-size:12.5px;color:#5a6480;margin:0 0 10px">دي كلمة سر الأدمن الرئيسي للبرنامج. انت حساب القمة في الهيكل، فالشاشة دي بتظهرلك انت بس. مش بتغيّر كلمة سر حسابك — دي من الفورم اللي فوق. تغييرها بيلغي أي دخول أدمن قديم.</p>
      <label>كلمة السر الحالية بتاعتك</label><input id="mo" type="password" autocomplete="current-password">
      <label>كلمة سر الأدمن الجديدة (٨ حروف على الأقل)</label><input id="mn" type="password" autocomplete="new-password">
      <label>تأكيدها</label><input id="mn2" type="password" autocomplete="new-password">
      <button id="mb">غيّر كلمة سر الأدمن الرئيسي</button>
      <div class="err" id="me2"></div><div class="ok" id="mok" style="display:none"></div>
      <script>document.getElementById('mb').onclick=async function(){var e=document.getElementById('me2');e.textContent='';var o=document.getElementById('mo').value,n=document.getElementById('mn').value,n2=document.getElementById('mn2').value;if(n.length<8){e.textContent='كلمة السر الجديدة لازم ٨ حروف على الأقل';return;}if(n!==n2){e.textContent='كلمتين السر مش زي بعض';return;}var r=await fetch('/api/master-pass',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({old:o,next:n})});var j={};try{j=await r.json();}catch(x){}if(!r.ok){e.textContent=j.error||'مش قادر أغيّر';return;}var ok=document.getElementById('mok');ok.style.display='block';ok.textContent='اتغيرت. استخدم كلمة السر الجديدة من المرة الجاية.';};<\/script>` : '';
      return new Response(authPage("حسابي", innerA + masterA), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/api/account/pass" && req.method === "POST") {
      const sessA = await getSession(req, env);
      if (!sessA || sessA.kind !== "account") return json({ error: "محتاج تسجيل دخول بحساب" }, 401);
      const bA = await req.json().catch(() => ({}));
      const oldA = String(bA.old || "");
      const newA = String(bA.new || "");
      if (newA.length < 8) return json({ error: "كلمة السر الجديدة لازم ٨ حروف على الأقل", field: "new" }, 400);
      const accsA = await kvJson(env, "accounts", []);
      const accA = accsA.find((a) => a.id === sessA.uid);
      if (!accA) return json({ error: "الحساب مش موجود" }, 404);
      const effA = await accEffective(env, accA);
      if (effA === "pending") return json({ error: "الحساب لسه مستني موافقة" }, 403);
      const hA = await hashPass(oldA, accA.salt || "");
      if (hA !== accA.hash) return json({ error: "كلمة السر الحالية غلط", field: "old" }, 401);
      accA.salt = randHex(16);
      accA.hash = await hashPass(newA, accA.salt);
      accA.pass_changed = (new Date()).toISOString();
      await kvPut(env, "accounts", accsA);
      const reqsA = await kvJson(env, "pass_requests", []);
      let closedA = 0;
      reqsA.forEach((r) => { if (r.user === accA.user && !r.done) { r.done = true; r.done_at = (new Date()).toISOString(); closedA++; } });
      if (closedA) await kvRawPut(env, "pass_requests", JSON.stringify(reqsA));
      await logEdit(env, { who: accA.name || accA.user, what: "تغيير كلمة السر", target: accA.user, field: "كلمة السر", before: "", after: "اتغيرت" });
      return json({ ok: true });
    }
    if (p === "/api/approvers") {
      const sessV = await getSession(req, env);
      if (!sessV || sessV.kind === "public") return json({ error: "محتاج تسجيل دخول", code: 401 }, 401);
      if (!canSee(sessV, "accounts")) return json({ error: "ممنوع — مالكش صلاحية «accounts»", need: "accounts", code: 403 }, 403);
      const listV = await kvJson(env, "approvers", []);
      const canV = sessV.kind === "master" || (sessV.perms || {}).edit === "edit";
      if (req.method === "GET") {
        const accsV = canV ? await kvJson(env, "accounts", []) : [];
        return json({
          approvers: listV.map((x) => ({ id: x.id, account_id: x.account_id || "", user: x.user || "", name: x.name || "", sectors: Array.isArray(x.sectors) ? x.sectors : (x.sector ? [x.sector] : []), stages: Array.isArray(x.stages) ? x.stages : (x.stage ? [x.stage] : []), all: !!x.all, scope: scopeText(x), note: x.note || "" })),
          accounts: accsV.map((a) => ({ id: a.id, name: a.name || "", user: a.user || "", status: a.status || "active" })),
          can_edit: canV,
          src: "kv-doc"
        });
      }
      if (!canV) return json({ error: "ممنوع — المسؤولين بيتعدلوا من الأدمن" }, 403);
      const bV = await req.json().catch(() => ({}));
      const opV = String(bV.op || "");
      if (opV === "add") {
        const accId = String(bV.account_id || "").trim();
        const secs = Array.isArray(bV.sectors) ? bV.sectors.map((x) => String(x).trim().slice(0, 40)).filter(Boolean) : [];
        const stgs = Array.isArray(bV.stages) ? bV.stages.map((x) => String(x).trim().slice(0, 40)).filter(Boolean) : [];
        const allV = !!bV.all;
        if (!accId) return bad("اختار الحساب اللي هيراجع", 400);
        if (!allV && !secs.length) return bad("اختار قطاع أو كل القطاعات", 400);
        const accsA = await kvJson(env, "accounts", []);
        const accA = accsA.find((a) => a.id === accId);
        if (!accA) return bad("الحساب مش موجود", 404);
        const iA = listV.findIndex((x) => x.account_id === accId);
        const before = iA >= 0 ? scopeText(listV[iA]) : "";
        const row = { id: iA >= 0 ? listV[iA].id : "a" + Date.now(), account_id: accId, user: accA.user || "", name: accA.name || accA.user || "", sectors: allV ? [] : secs, stages: allV ? [] : stgs, all: allV, note: String(bV.note || "").slice(0, 120) };
        if (iA >= 0) listV[iA] = row; else listV.push(row);
        await kvRawPut(env, "approvers", JSON.stringify(listV));
        await logEdit(env, { who: sessV.name || sessV.user || "", what: "مسؤول موافقات", target: row.name, field: "النطاق", before, after: scopeText(row) });
        return json({ ok: true, approvers: listV });
      }
      if (opV === "del") {
        const iV = listV.findIndex((x) => x.id === String(bV.id || ""));
        if (iV < 0) return bad("المسؤول مش موجود", 404);
        listV.splice(iV, 1);
        await kvRawPut(env, "approvers", JSON.stringify(listV));
        return json({ ok: true, approvers: listV });
      }
      return bad("عملية غير معروفة", 400);
    }
    if (p === "/api/approvals") {
      const sessP = await getSession(req, env);
      if (!sessP || sessP.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
      if (!canSee(sessP, "accounts")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \u00ABaccounts\u00BB", need: "accounts", code: 403 }, 403);
      if (!sessP) return json({ error: "محتاج تسجيل دخول" }, 401);
      const accsP = await kvJson(env, "accounts", []);
      const listP = await kvJson(env, "approvers", []);
      const masterP = sessP.kind === "master";
      const mineP = listP.filter((x) => (x.account_id && x.account_id === sessP.uid) || (!x.account_id && String(x.name || "").trim() && (x.name === sessP.name || x.name === sessP.user)));
      const coversP = (acc) => {
        if (masterP) return true;
        // اللي معاه صلاحية الحسابات بيوافق على أي حساب — نفس اللي بيقدر يعمله من شاشة الحسابات
        if (canAccounts(sessP)) return true;
        return mineP.some((x) => coversScope(x, acc.sector, acc.stage));
      };
      const pendP = accsP.filter((a) => String(a.status || "") === "pending" && coversP(a));
      const reqsP = (await kvJson(env, "pass_requests", [])).filter((r) => !r.done && (masterP || resetCanEdit(sessP) || mineP.some((x) => coversScope(x, r.sector, r.stage))));
      if (req.method === "GET") {
        const accByUserP = {};
        accsP.forEach((a) => { accByUserP[a.user] = a; });
        const resetsOut = [];
        for (const r of reqsP) {
          const aP = accByUserP[r.user];
          let hasCode = false, codeAt = "";
          if (aP) {
            const rawC = await env.SCOUT_KV.get("auth:reset:acc:" + aP.id);
            if (rawC) { hasCode = true; try { codeAt = (JSON.parse(rawC) || {}).at || ""; } catch (e) { codeAt = ""; } }
          }
          resetsOut.push({ id: r.id, user: r.user, name: r.name || "", sector: r.sector || "", ts: r.ts, code: hasCode, code_at: codeAt, confirmed: !!r.confirmed, matched: Number(r.matched || 0), checked: Array.isArray(r.checked) ? r.checked : [] });
        }
        return json({
          pending: pendP.map((a) => ({ id: a.id, name: a.name || "", sector: a.sector || "", stage: a.stage || "", user: a.user || "", created: a.created || "", note: a.note || "", approver: a.approver || "", phone: a.phone || "", phone_verified: !!a.phone_verified })),
          resets: resetsOut,
          me: { name: sessP.name || sessP.user || "", master: masterP, can_reset: resetCanEdit(sessP), scope: masterP ? "الكل" : mineP.map((x) => scopeText(x)).join(" ، ") }
        });
      }
      const bP = await req.json().catch(() => ({}));
      const opP = String(bP.op || "");
      if (opP === "approve" || opP === "reject") {
        const accP = accsP.find((a) => a.id === String(bP.id || ""));
        if (!accP) return bad("الطلب مش موجود", 404);
        if (!coversP(accP)) return json({ error: "ممنوع — الطلب ده بره نطاقك" }, 403);
        if (String(accP.status || "") !== "pending") return bad("الطلب ده اتحسم خلاص", 400);
        accP.status = opP === "approve" ? "active" : "rejected";
        accP.active = opP === "approve";
        accP.decided_by = sessP.name || sessP.user || "";
        accP.decided_at = (new Date()).toISOString();
        await kvPut(env, "accounts", accsP);
        try { await accSetOverride(env, accP.user, accP.status); } catch (e) {}
        await logEdit(env, { who: sessP.name || sessP.user || "", what: opP === "approve" ? "موافقة على حساب" : "رفض حساب", target: accP.user, field: "الحالة", before: "pending", after: accP.status });
        return json({ ok: true, id: accP.id, status: accP.status });
      }
      if (opP === "verified") {
        const accV = accsP.find((a) => a.id === String(bP.id || ""));
        if (!accV) return bad("\u0627\u0644\u0637\u0644\u0628 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
        if (!coversP(accV)) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0637\u0644\u0628 \u062f\u0647 \u0628\u0631\u0647 \u0646\u0637\u0627\u0642\u0643" }, 403);
        accV.phone_verified = true;
        accV.verified_at = (new Date()).toISOString();
        accV.verified_by = sessP.name || sessP.user || "";
        await kvPut(env, "accounts", accsP);
        return json({ ok: true, phone_verified: true });
      }
      if (opP === "passdone") {
        const allP = await kvJson(env, "pass_requests", []);
        const tP = allP.find((x) => x.id === String(bP.id || ""));
        if (!tP) return bad("الطلب مش موجود", 404);
        if (!masterP && !mineP.some((x) => coversScope(x, tP.sector, tP.stage))) return json({ error: "ممنوع" }, 403);
        tP.done = true;
        tP.done_at = (new Date()).toISOString();
        await kvRawPut(env, "pass_requests", JSON.stringify(allP));
        return json({ ok: true });
      }
      return bad("عملية غير معروفة", 400);
    }
    if (p === "/signup") {
      const yRowSignup = await yearRowCached(env);
      const secsSignup = await signupSectorList(env);
      const optsSignup = secsSignup.map((x) => '<option value="' + escH(x) + '">' + escH(x) + "</option>").join("");
      const htmlSignup = SIGNUP_HTML
        .split("{{STAGELABEL}}").join(escH(stageLabelFromYear(yRowSignup)))
        .split("{{SECTOR_OPTIONS}}").join(optsSignup)
        .split("{{STAGE_JSON}}").join(JSON.stringify(STAGE_BY_SECTOR))
        .split("{{LADDER_JSON}}").join(JSON.stringify(STAGE_LADDER));
      return new Response(htmlSignup, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/api/sectors-public") {
      const raw = await env.SCOUT_KV.get("real_data");
      let secs = [];
      const stagesBySector = {};
      try {
        const d = raw ? JSON.parse(raw) : null;
        const set = {};
        (d && d.rows || []).forEach((r) => {
          if (r.s) set[r.s] = 1;
          const stg = String(r.st || r.stage || "").trim();
          if (r.s && stg) {
            stagesBySector[r.s] = stagesBySector[r.s] || [];
            if (stagesBySector[r.s].indexOf(stg) < 0) stagesBySector[r.s].push(stg);
          }
        });
        secs = Object.keys(set);
      } catch (e) {
      }
      let roles = [];
      try {
        const stg2 = await kvJson(env, "settings", {});
        roles = (Array.isArray(stg2.roles) ? stg2.roles : []).map((r) => String(r && r.name || "")).filter(Boolean);
      } catch (e) {
      }
      ["مساعد قائد", "قائد"].forEach((extraRole) => {
        if (roles.indexOf(extraRole) < 0) roles.push(extraRole);
      });
      const SECTOR_ORDER = ["براعم", "أشبال", "زهرات", "كشافة", "مرشدات", "متقدم", "رائدات", "جوالة", "مساعدين قادة", "قادة"];
      const extra = secs.filter((x) => SECTOR_ORDER.indexOf(x) < 0).sort();
      const ordered = SECTOR_ORDER.concat(extra);
      const stageLadder = {};
      ordered.forEach((sec) => { stageLadder[sec] = stageLadderFor(sec); });
      const yRowPub = await yearRowCached(env);
      return json({ sectors: ordered, sectorOrder: SECTOR_ORDER, stagesBySector, stageLadder, roles, stageLabel: stageLabelFromYear(yRowPub), yearLabel: yRowPub ? String(yRowPub.label || "") : "" });
    }
    if (p === "/api/signup" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const name = String(b.name || "").trim().slice(0, 80);
      const nid = normDigits(b.nid).replace(/\D/g, "").slice(0, 20);
      const phone = normDigits(b.phone).replace(/[^\d+]/g, "").slice(0, 20);
      const birth = String(b.birth || "").trim().slice(0, 20);
      const sector = String(b.sector || "").trim().slice(0, 40);
      const stage = String(b.stage || "").trim().slice(0, 40);
      const note = String(b.note || "").trim().slice(0, 200);
      const wantUser = String(b.user || "").trim().slice(0, 20);
      const errsSignup = await signupCheck(env, { name, nid, phone, birth, sector, stage });
      if (Object.keys(errsSignup).length) {
        const firstF = Object.keys(errsSignup)[0];
        return json({ error: errsSignup[firstF], field: firstF, errors: errsSignup }, 400);
      }
      const accounts = await kvJson(env, "accounts", []);
      if (accounts.some((a) => a.nid && a.nid === nid)) return bad("\u0641\u064A\u0647 \u062D\u0633\u0627\u0628 \u0645\u0642\u062F\u0645 \u0628\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u0648\u0645\u064A \u062F\u0647 \u0628\u0627\u0644\u0641\u0639\u0644");
      const eUser = userCheck(wantUser);
      if (eUser) return json({ error: eUser, field: "user", errors: { user: eUser } }, 400);
      if (accounts.some((a) => userNorm(a.user) === userNorm(wantUser))) {
        const sug = suggestUser(accounts, wantUser);
        return json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645 \u062f\u0647 \u0645\u062a\u0627\u062e\u062f \u2014 \u062c\u0631\u0651\u0628 " + sug, field: "user", errors: { user: "\u0645\u062a\u0627\u062e\u062f \u2014 \u062c\u0631\u0651\u0628 " + sug }, suggestion: sug }, 400);
      }
      const st = await kvJson(env, "settings", {});
      const autoActive = String(await ruleVal(env, "signup_auto", "0")) === "1" || String(st.signupApproval || "pending") === "auto";
      const user = wantUser;
      const appr = await approverFor(env, sector, stage);
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      let pass = "";
      const rnd = crypto.getRandomValues(new Uint8Array(10));
      for (let i2 = 0; i2 < 10; i2++) pass += chars[rnd[i2] % chars.length];
      const salt = randHex(16);
      const hash = await hashPass(pass, salt);
      const vcode = String(Math.floor(1e5 + Math.random() * 9e5));
      const waNum = await waNumber(env);
      const acc = {
        id: "u" + Date.now(),
        user,
        name,
        roleId: "",
        salt,
        hash,
        perms: {},
        active: autoActive,
        status: autoActive ? "active" : "pending",
        nid,
        phone,
        birth,
        sector,
        stage,
        note,
        approver: appr.name,
        approver_scope: appr.scope,
        verify_code: vcode,
        phone_verified: false,
        created: (/* @__PURE__ */ new Date()).toISOString(),
        source: "signup"
      };
      /* الربط التلقائي بسجل الفرد بالرقم القومي (مفيش خطوة يدوية) */
      let lnk = await memberByNid(env, nid);
      if (!lnk.ok && (lnk.why === "not-found" || lnk.why === "dup")) {
        /* مفيش سجل مطابق (أو فيه أكتر من واحد): نعمل سجل الفرد من بيانات التسجيل نفسه */
        const madeS = await memberFromSignup(env, { name, nid, phone, birth, sector, stage });
        if (madeS.ok) { lnk = { ok: true, key: madeS.key, id: madeS.id, made: true }; }
      }
      if (lnk.ok) { acc.memberKey = lnk.key; acc.roleId = await ensureBasicRole(env); }
      accounts.push(acc);
      await kvPut(env, "accounts", accounts);
      await logEdit(env, { who: name, what: "\u0637\u0644\u0628 \u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F", target: user, field: "\u0627\u0644\u062D\u0627\u0644\u0629", before: "", after: acc.status });
      return json({ ok: true, user, pass, status: acc.status, pending: !autoActive, member_linked: !!acc.memberKey, member_why: lnk.ok ? "linked" : lnk.why, approver: appr.name, approver_scope: appr.scope, verify: { code: vcode, number: waNum, link: "https://wa.me/" + waNum + "?text=" + encodeURIComponent(vcode) } });
    }
    if (p === "/map" && req.method === "GET") {
      const gP = await mapGraph(env);
      const nodesP = gP.nodes;
      const edgesP = gP.edges;
      const chainsP = gP.chains;
      const wantExport = new URL(req.url).searchParams.get("export") === "1";
      if (wantExport) {
        const LBLP = { members: "\u0627\u0644\u0623\u0639\u0636\u0627\u0621", sectors: "\u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A", teams: "\u0627\u0644\u0641\u0631\u0642", users: "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646", audit: "\u0627\u0644\u0633\u062C\u0644", audit_log: "\u0633\u062C\u0644 \u0627\u0644\u062A\u0639\u062F\u064A\u0644\u0627\u062A", rel_payment: "\u0627\u0644\u062F\u0641\u0639\u0627\u062A", rel_cash: "\u062D\u0631\u0643\u0629 \u0627\u0644\u062E\u0632\u0646\u0629", cash_book: "\u0627\u0644\u062E\u0632\u0646\u0629", rel_camp: "\u0627\u0644\u0645\u0639\u0633\u0643\u0631\u0627\u062A", rel_camp_reg: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0645\u0639\u0633\u0643\u0631", rel_attendance: "\u0627\u0644\u062D\u0636\u0648\u0631", rel_custody: "\u0627\u0644\u0639\u064F\u0647\u062F\u0629", rel_position: "\u0627\u0644\u0645\u0646\u0627\u0635\u0628", rel_account: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A", lk_fee_cat: "\u0627\u0644\u0641\u0626\u0627\u062A \u0627\u0644\u0633\u0639\u0631\u064A\u0629", lk_fee_price: "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0641\u0626\u0627\u062A", lk_sector: "\u0642\u0637\u0627\u0639\u0627\u062A (\u0642\u0627\u064A\u0645\u0629)", lk_group: "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A", lk_dept: "\u0627\u0644\u0625\u062F\u0627\u0631\u0627\u062A", lk_item: "\u0627\u0644\u0645\u062E\u0632\u0646", lk_meeting: "\u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A", lk_role: "\u0627\u0644\u0623\u062F\u0648\u0627\u0631", lk_stage: "\u0627\u0644\u0645\u0631\u0627\u062D\u0644", sib: "روابط الأخوات", doc_changes: "سجل التغييرات", doc_kv: "نسخة المفاتيح", ledger: "القيود المالية", lk_title: "\u0627\u0644\u0645\u0633\u0645\u064A\u0627\u062A", lk_year: "\u0627\u0644\u0633\u0646\u0648\u0627\u062A", rules: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F", sheet_sources: "\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0634\u064A\u062A\u0627\u062A", meta: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A", sync_changes: "\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629", sync_runs: "\u062A\u0634\u063A\u064A\u0644\u0627\u062A \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629" };
        const svg = exportMapSvg({ nodes: nodesP, edges: edgesP }, LBLP);
        return new Response('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#F7F9FD}svg{display:block}</style></head><body>' + svg + "</body></html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      }
      return new Response(publicMapHtml({ nodes: nodesP, edges: edgesP, chains: chainsP }), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" } });
    }
    if (p === "/api/positions") {
      const sessP = await getSession(req, env);
      if (!sessP || sessP.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
      if (!canSee(sessP, "view")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \u00ABview\u00BB", need: "view", code: 403 }, 403);
      const stLoad = /* @__PURE__ */ __name(async () => {
        let st = { positions: [], titles: [], source: "", updated: "", by: "" };
        try {
          const r0 = await kvRawGet(env, "structure");
          const o0 = r0 ? JSON.parse(r0) : {};
          st.positions = Array.isArray(o0.positions) ? o0.positions : [];
          st.titles = Array.isArray(o0.titles) ? o0.titles : [];
          st.source = String(o0.source || "");
          st.updated = String(o0.updated || "");
          st.by = String(o0.by || "");
        } catch (e) { st = { positions: [], titles: [], source: "", updated: "", by: "" }; }
        return st;
      }, "stLoad");
      const st = await stLoad();
      const docP2 = await docLoad(env);
      const byKey = {};
      (docP2.members || []).forEach((m) => { byKey[String(m.k)] = m; });
      const outPos = () => st.positions.map((x) => {
        const m = x.member_key ? byKey[String(x.member_key)] : null;
        return { id: x.id, label: String(x.label || ""), title: String(x.title || ""), dept: String(x.dept || ""), parent_id: x.parent_id || null, member_key: String(x.member_key || ""), member_name: m ? String(m.name || "") : "", sector: m ? String(m.sector || "") : String(x.sector || "") };
      });
      const statsOf = (rows) => ({ positions: rows.length, assigned: rows.filter((r) => r.member_key).length, unassigned: rows.filter((r) => !r.member_key).length });
      if (req.method === "GET") {
        const rowsG = outPos();
        return json({ positions: rowsG, stats: statsOf(rowsG), titles: st.titles, source: st.source, updated: st.updated, src: "kv-structure" });
      }
      if (!canWrite(sessP, "edit")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u0647\u064a\u0643\u0644 \u0645\u062d\u062a\u0627\u062c \u0635\u0644\u0627\u062d\u064a\u0629 \u062a\u0639\u062f\u064a\u0644", need: "edit", code: 403 }, 403);
      const bP2 = await req.json().catch(() => ({}));
      const opP2 = String(bP2.op || "");
      const whoP2 = String(sessP && sessP.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
      const scP2 = scopeSectorOf(sessP);
      const save = async () => {
        st.updated = (/* @__PURE__ */ new Date()).toISOString();
        st.by = whoP2;
        await kvRawPut(env, "structure", JSON.stringify(st));
      };
      if (opP2 === "add") {
        const label = String(bP2.label || "").trim().slice(0, 80);
        if (!label) return bad("\u0627\u0643\u062a\u0628 \u0627\u0633\u0645 \u0627\u0644\u0645\u0646\u0635\u0628", 400);
        if (st.positions.some((x) => String(x.label) === label && String(x.parent_id || "") === String(bP2.parent_id || ""))) return bad("\u0627\u0644\u0645\u0646\u0635\u0628 \u062f\u0647 \u0645\u0648\u062c\u0648\u062f \u0628\u0627\u0644\u0641\u0639\u0644 \u062a\u062d\u062a \u0646\u0641\u0633 \u0627\u0644\u0623\u0628", 400);
        const pid = st.positions.reduce((mx, x) => Math.max(mx, Number(x.id) || 0), 0) + 1;
        st.positions.push({ id: pid, label: label, title: String(bP2.title || "").trim().slice(0, 80), dept: String(bP2.dept || "").trim().slice(0, 80), parent_id: bP2.parent_id ? Number(bP2.parent_id) : null, member_key: "", sector: "" });
        await save();
        await logEdit(env, { who: whoP2, what: "\u0625\u0636\u0627\u0641\u0629 \u0645\u0646\u0635\u0628", target: label, field: "\u0627\u0644\u0647\u064a\u0643\u0644", before: "", after: label });
        const rowsA = outPos();
        return json({ ok: true, id: pid, positions: rowsA, stats: statsOf(rowsA), src: "kv-structure" });
      }
      if (opP2 === "rename") {
        const idR = Number(bP2.id || 0);
        const xR = st.positions.find((x) => Number(x.id) === idR);
        if (!xR) return bad("\u0627\u0644\u0645\u0646\u0635\u0628 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
        const label = String(bP2.label || "").trim().slice(0, 80);
        if (!label) return bad("\u0627\u0643\u062a\u0628 \u0627\u0633\u0645 \u0627\u0644\u0645\u0646\u0635\u0628", 400);
        const beforeR = String(xR.label || "");
        xR.label = label;
        if (bP2.title !== void 0) xR.title = String(bP2.title || "").trim().slice(0, 80);
        if (bP2.dept !== void 0) xR.dept = String(bP2.dept || "").trim().slice(0, 80);
        if (bP2.parent_id !== void 0) xR.parent_id = bP2.parent_id ? Number(bP2.parent_id) : null;
        await save();
        await logEdit(env, { who: whoP2, what: "\u062a\u0639\u062f\u064a\u0644 \u0645\u0646\u0635\u0628", target: label, field: "\u0627\u0644\u0647\u064a\u0643\u0644", before: beforeR, after: label });
        const rowsR = outPos();
        return json({ ok: true, positions: rowsR, stats: statsOf(rowsR), src: "kv-structure" });
      }
      if (opP2 === "del") {
        const idD = Number(bP2.id || 0);
        const xD = st.positions.find((x) => Number(x.id) === idD);
        if (!xD) return bad("\u0627\u0644\u0645\u0646\u0635\u0628 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
        const kids = st.positions.filter((x) => Number(x.parent_id) === idD).length;
        if (kids) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u062a\u062d\u062a\u0647 " + kids + " \u0645\u0646\u0635\u0628 \u0641\u0631\u0639\u064a\u060c \u0627\u0634\u064a\u0644\u0647\u0645 \u0627\u0644\u0623\u0648\u0644", 400);
        st.positions = st.positions.filter((x) => Number(x.id) !== idD);
        await save();
        await logEdit(env, { who: whoP2, what: "\u062d\u0630\u0641 \u0645\u0646\u0635\u0628", target: String(xD.label || ""), field: "\u0627\u0644\u0647\u064a\u0643\u0644", before: String(xD.label || ""), after: "\u0645\u062d\u0630\u0648\u0641" });
        const rowsD = outPos();
        return json({ ok: true, positions: rowsD, stats: statsOf(rowsD), src: "kv-structure" });
      }
      if (opP2 === "assign" || opP2 === "clear") {
        const idA = Number(bP2.id || 0);
        if (!idA) return bad("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0645\u0646\u0635\u0628", 400);
        const xA = st.positions.find((x) => Number(x.id) === idA);
        if (!xA) return bad("\u0627\u0644\u0645\u0646\u0635\u0628 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
        const kkA = opP2 === "clear" ? "" : String(bP2.key || "").slice(0, 120);
        if (opP2 === "assign") {
          if (!kkA) return bad("\u0627\u062e\u062a\u0627\u0631 \u0627\u0644\u0641\u0631\u062f", 400);
          const mA = byKey[kkA];
          if (!mA) return bad("\u0627\u0644\u0641\u0631\u062f \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
          if (scP2 && String(mA.sector || "") !== scP2) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062f \u062f\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
          const other = st.positions.filter((x) => String(x.member_key || "") === kkA && Number(x.id) !== idA);
          if (other.length) return bad("\u0627\u0644\u0641\u0631\u062f \u062f\u0647 \u0645\u0639\u064a\u0651\u0646 \u0641\u064a \u0645\u0646\u0635\u0628 \u062a\u0627\u0646\u064a \u2014 \u0627\u0634\u064a\u0644\u0647 \u0645\u0646\u0647 \u0627\u0644\u0623\u0648\u0644", 400);
        }
        const beforeA = String(xA.member_key || "");
        xA.member_key = kkA;
        xA.sector = kkA && byKey[kkA] ? String(byKey[kkA].sector || "") : "";
        await save();
        await logEdit(env, { who: whoP2, what: kkA ? "\u062a\u0639\u064a\u064a\u0646 \u0641\u0631\u062f \u0641\u064a \u0645\u0646\u0635\u0628" : "\u0625\u0632\u0627\u0644\u0629 \u0641\u0631\u062f \u0645\u0646 \u0645\u0646\u0635\u0628", target: String(xA.label || ""), field: "\u0627\u0644\u0647\u064a\u0643\u0644", before: beforeA, after: kkA });
        const rowsS = outPos();
        return json({ ok: true, positions: rowsS, stats: statsOf(rowsS), src: "kv-structure" });
      }
      return bad("\u0639\u0645\u0644\u064a\u0629 \u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641\u0629", 400);
    }
    let sess = await getSession(req, env);
    MIR.actor = String(sess && sess.name || "app");
    let ok = !!sess;
    // ===== البرنامج مفتوح للقراءة للكل: أي GET بيقرا، وأي كتابة لسه محتاجة تسجيل دخول =====
    const PUB_BLOCK = /^\/api\/(export(?!\/reference)|accounts|archive|wa\/inbound|setup)/;
    const isPublicRead = !ok && req.method === "GET" && !PUB_BLOCK.test(p) && p !== "/data/real.json";
    if (isPublicRead) {
      sess = {
        kind: "public", uid: "guest", user: "guest", name: "\u0632\u0627\u0626\u0631", role: "\u0642\u0631\u0627\u0621\u0629 \u0641\u0642\u0637", roleId: "", sector: "",
        perms: { view: "view", edit: "view", add: "view", del: "view", money: "view", paid: "view", export: "none", nid: "none", health: "none", accounts: "none", resets: "none", struct: "view", settings: "view" }
      };
      ok = true;
    }
    // ===== v3: سجل الدخول وسجل التدقيق بيانات إدارية — مش جزء من القراءة العامة =====
    // نفس نموذج الصلاحيات: جلسة الماستر أو حساب بصلاحية accounts=edit. الزائر 401، وأي حساب تاني 403.
    // السجل وسجل الدخول بيانات إدارية: الماستر أو حساب بصلاحية accounts=edit بس.
    // قبل كده الشرط كان canSee(sess,"audit") و«audit» بيرجع لمستوى view لو الدور مش محددها،
    // فكان أي حساب بصلاحية قراءة بيقرا سجل الدخول (أسماء وأجهزة وIP).
    if ((p === "/api/audit" || p === "/api/logins") && !canAccounts(sess) && lv(sess, "audit") === "none") {
      if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644" }, 401);
      return json({ error: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0644\u0644\u0623\u062F\u0645\u0646 \u0628\u0633", need: "accounts", code: 403 }, 403);
    }
    if (p === "/setup" && req.method === "GET") {
      return new Response(setupHtml(), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/api/setup" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const tokRaw = String(b.t || "").trim();
      const passNew = String(b.pass || "");
      const recSet = await passRecord(env);
      if (recSet && recSet.hash) return json({ error: "كلمة السر متظبطة خلاص — صفحة الإعداد مقفولة" }, 409);
      if (!tokRaw || tokRaw.length < 20) return json({ error: "كود الإعداد مطلوب" }, 400);
      const tkey = "auth:token:" + await sha256hex("setup|" + tokRaw);
      const traw = await env.SCOUT_KV.get(tkey);
      if (!traw) return json({ error: "الكود غلط أو اتستخدم قبل كده" }, 401);
      let trec = {};
      try { trec = JSON.parse(traw) || {}; } catch (e) { trec = {}; }
      if (!trec.exp || Date.now() > new Date(trec.exp).getTime()) {
        await env.SCOUT_KV.delete(tkey);
        return json({ error: "مدة الكود خلصت" }, 401);
      }
      if (passNew.length < 6 || passNew.length > 200) return json({ error: "كلمة السر لازم ٦ حروف على الأقل" }, 400);
      const saltNew = randHex(16);
      const hashNew = await passHash(passNew, saltNew, PBKDF2_ITER);
      await env.SCOUT_KV.put("auth:pass", JSON.stringify({ v: 1, alg: "pbkdf2-sha256", iter: PBKDF2_ITER, salt: saltNew, hash: hashNew, at: (/* @__PURE__ */ new Date()).toISOString() }));
      await env.SCOUT_KV.delete(tkey);
      await logEdit(env, { who: "إعداد أول مرة", what: "ضبط كلمة سر الأدمن", target: "admin", field: "auth", before: "", after: "hash" });
      return json({ ok: true });
    }
    if (p === "/login") {
      // الجلسة العامة (قراءة فقط) مش بتتحسب: لازم الزائر يشوف شاشة الدخول نفسها
      if (ok && sess && sess.kind !== "public") return Response.redirect(u.origin + "/", 302);
      return new Response(await loginHtmlFor(env), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    // المسارات المفتوحة (زي صفحة كلمة السر المؤقتة) بتعدي من غير جلسة، والباقي زي ما هو
    if (!ok && PUBLIC_API.indexOf(p) < 0) {
      if (p.startsWith("/api/")) return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644" }, 401);
      return new Response(await loginHtmlFor(env), { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/data/real.json" || p.startsWith("/data/")) return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
    // ===== بوابة واحدة لكل المسارات: الصلاحية بتتقرر قبل تنفيذ أي مسار (قراءة أو كتابة) =====
    {
      const gateRes = permGate(sess, p, req.method);
      if (gateRes) return gateRes;
    }
if (p === "/api/master-pass" && req.method === "POST") {
        // كلمة سر الأدمن الرئيسي (auth:pass) تتغير من جوه البرنامج للأدمن الرئيسي أو لحساب القمة في الهيكل.
        // التأكيد بكلمة سر اللي بيغير نفسه، والطريق المباشر في قاعدة البيانات بيفضل زي ما هو.
        if (!(await isTopAdmin(env, sess))) return json({ error: "كلمة سر الأدمن الرئيسي لحساب القمة بس", need: "top", code: 403 }, 403);
        const bM = await req.json().catch(() => ({}));
        const oldM = String(bM.old || "");
        const nextM = String(bM.next || "");
        if (!oldM) return bad("اكتب كلمة السر الحالية بتاعتك");
        if (nextM.length < 8 || nextM.length > 200) return bad("كلمة السر الجديدة لازم ٨ حروف على الأقل");
        if (nextM === oldM) return bad("الجديدة زي القديمة — اكتب واحدة تانية");
        // التأكيد بكلمة سر اللي بيعمل التغيير نفسه
        let okWho = false;
        if (sess.kind === "master") {
          okWho = await masterVerify(env, oldM);
        } else {
          const accsM = await kvJson(env, "accounts", []);
          const meM = accsM.find((a) => a.id === sess.uid) || accsM.find((a) => a.user === sess.user);
          okWho = !!(meM && (await hashPass(oldM, meM.salt || "")) === meM.hash);
        }
        if (!okWho) return json({ error: "كلمة السر الحالية غلط", field: "old" }, 401);
        const saltM = randHex(16);
        const hashM = await passHash(nextM, saltM, PBKDF2_ITER);
        await env.SCOUT_KV.put("auth:pass", JSON.stringify({ v: 1, alg: "pbkdf2-sha256", iter: PBKDF2_ITER, salt: saltM, hash: hashM, at: (/* @__PURE__ */ new Date()).toISOString() }));
        // السجل بالحدث بس، من غير أي قيمة من كلمة السر
        await logEdit(env, { who: String(sess.name || sess.user || "الأدمن"), what: "تغيير كلمة سر الأدمن الرئيسي", target: "admin", field: "كلمة السر", before: "قديمة", after: "جديدة", note: sess.kind === "master" ? "من دخول الأدمن الرئيسي" : "من حساب القمة في الهيكل" });
        const hdrM = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
        // الجلسة القديمة للأدمن الرئيسي بتبقى لاغية لأن الكوكي مشتق من الكلمة؛ بنجددها لو اللي بيغير هو نفسه
        if (sess.kind === "master") hdrM["set-cookie"] = "scout_auth=" + (await masterCookieVal(env)) + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000";
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: hdrM });
      }
      if (p === "/api/reset/code" && req.method === "POST") {
        if (!resetCanEdit(sess)) return json({ error: "محتاج صلاحية «كلمة سر مؤقتة»", need: "resets", code: 403 }, 403);
        const bRC = await req.json().catch(() => ({}));
        const accsRC = await kvJson(env, "accounts", []);
        let aRC = null;
        if (bRC.id) {
          aRC = accsRC.find((a) => a.id === String(bRC.id)) || null;
          if (!aRC) return bad("الحساب مش موجود", 404);
        } else {
          const reqsRC = await kvJson(env, "pass_requests", []);
          const rRC = reqsRC.find((r) => String(r.id) === String(bRC.rid || ""));
          if (!rRC) return bad("الطلب مش موجود", 404);
          aRC = accsRC.find((a) => a.user === rRC.user) || null;
          if (!aRC) return bad("الحساب مش موجود", 404);
        }
        const whoRC = String(sess.name || sess.user || "");
        const oldRC = await env.SCOUT_KV.get("auth:reset:acc:" + aRC.id);
        if (oldRC) { try { const oO = JSON.parse(oldRC); if (oO && oO.k) await env.SCOUT_KV.delete(oO.k); } catch (e) {} }
        const codeRC = resetCodeNew();
        const keyRC = await resetCodeKey(codeRC);
        const atRC = (/* @__PURE__ */ new Date()).toISOString();
        await env.SCOUT_KV.put(keyRC, JSON.stringify({ acc: aRC.id, user: aRC.user, by: whoRC, at: atRC }));
        await env.SCOUT_KV.put("auth:reset:acc:" + aRC.id, JSON.stringify({ k: keyRC, by: whoRC, at: atRC }));
        await logEdit(env, { who: whoRC, what: "إصدار كلمة سر مؤقتة", target: aRC.user, field: "كلمة السر المؤقتة", before: oldRC ? "مؤقتة قديمة" : "", after: "مؤقتة جديدة", note: "الحدث بس في السجل — كلمة السر المؤقتة نفسها مش بتتخزن" });
        return json({ ok: true, code: codeRC, user: aRC.user, name: aRC.name || "" });
      }
      if (p === "/api/reset/cancel" && req.method === "POST") {
        if (!resetCanEdit(sess)) return json({ error: "محتاج صلاحية «كلمة سر مؤقتة»", need: "resets", code: 403 }, 403);
        const bRX = await req.json().catch(() => ({}));
        const reqsRX = await kvJson(env, "pass_requests", []);
        const rRX = reqsRX.find((r) => String(r.id) === String(bRX.rid || ""));
        if (!rRX) return bad("الطلب مش موجود", 404);
        const accsRX = await kvJson(env, "accounts", []);
        const aRX = accsRX.find((a) => a.user === rRX.user);
        if (!aRX) return bad("الحساب مش موجود", 404);
        const pvRX = await env.SCOUT_KV.get("auth:reset:acc:" + aRX.id);
        if (!pvRX) return bad("مفيش كلمة سر مؤقتة شغالة للحساب ده", 400);
        try { const oX = JSON.parse(pvRX); if (oX && oX.k) await env.SCOUT_KV.delete(oX.k); } catch (e) {}
        await env.SCOUT_KV.delete("auth:reset:acc:" + aRX.id);
        await logEdit(env, { who: String(sess.name || sess.user || ""), what: "إلغاء كلمة سر مؤقتة", target: aRX.user, field: "كلمة السر المؤقتة", before: "شغالة", after: "ملغية" });
        return json({ ok: true });
      }
      if (p === "/api/reset/use" && req.method === "POST") {
        if (!sess || sess.kind !== "account" || !sess.temp) return json({ error: "لازم تدخل بكلمة السر المؤقتة الأول", code: 401 }, 401);
        const bRU = await req.json().catch(() => ({}));
        const nextRU = String(bRU.next || "");
        if (nextRU.length < 8 || nextRU.length > 200) return bad("كلمة السر الجديدة لازم ٨ حروف على الأقل");
        const keyRU = String(sess.codeKey || "");
        const rawRU = keyRU ? await env.SCOUT_KV.get(keyRU) : null;
        if (!rawRU) return bad("كلمة السر المؤقتة اتستخدمت أو اتلغت — اطلب واحدة جديدة من الإدارة", 400);
        const accsRU = await kvJson(env, "accounts", []);
        const accRU = accsRU.find((a) => a.id === sess.uid);
        if (!accRU) return bad("الحساب مش موجود", 404);
        accRU.salt = randHex(16);
        accRU.hash = await hashPass(nextRU, accRU.salt);
        accRU.pass_changed = (/* @__PURE__ */ new Date()).toISOString();
        accRU.pass_via = "temp";
        await kvPut(env, "accounts", accsRU);
        await env.SCOUT_KV.delete(keyRU);
        await env.SCOUT_KV.delete("auth:reset:acc:" + accRU.id);
        const reqsRU = await kvJson(env, "pass_requests", []);
        let closedRU = 0;
        reqsRU.forEach((r) => { if (r.user === accRU.user && !r.done) { r.done = true; r.done_at = (/* @__PURE__ */ new Date()).toISOString(); r.done_by = "كلمة سر مؤقتة"; closedRU++; } });
        if (closedRU) await kvRawPut(env, "pass_requests", JSON.stringify(reqsRU));
        const tokRU = req.headers.get("x-scout-session") || readCookie(req, "scout_sid");
        const sessAll = await kvJson(env, "sessions", {});
        if (tokRU && sessAll[tokRU]) { sessAll[tokRU].temp = 0; sessAll[tokRU].codeKey = ""; await kvPut(env, "sessions", sessAll); }
        await logEdit(env, { who: accRU.name || accRU.user, what: "دخول بكلمة سر مؤقتة", target: accRU.user, field: "كلمة السر", before: "", after: "اتغيرت", note: "كلمة السر المؤقتة اتستخدمت مرة واحدة واتشالت" });
        return json({ ok: true, done: true, next: "/" });
      }
          /* ===== المرحلة ٥ / G1: كيان الاشتراك — مطلوب ومدفوع وباقي من مصدر الاشتراك بس ===== */
      if (p === "/api/sub" && req.method === "GET") {
        if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
        if (!(canSee(sess, "money") || canSee(sess, "paid"))) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \u0641\u0644\u0648\u0633" }, 403);
        const usS = new URL(req.url);
        const midS = Number(usS.searchParams.get("member") || 0);
        if (!midS) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0641\u0631\u062F", 400);
        const mS = await env.DB.prepare("SELECT id, name, sector, fee_cat_id, p1, p2, p3, req, paid, left_amt, status FROM members WHERE id = ?").bind(midS).first();
        if (!mS) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
        const scS = scopeSectorOf(sess);
        if (scS && String(mS.sector || "") !== scS) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062F \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643" }, 403);
        let yearS = String(usS.searchParams.get("year") || "").trim();
        let yRow = null;
        if (!yearS) {
          const y1 = await env.DB.prepare("SELECT year_label FROM lk_fee_price ORDER BY year_label DESC LIMIT 1").first();
          if (y1) yearS = String(y1.year_label);
        }
        if (yearS) yRow = await env.DB.prepare("SELECT id, label FROM lk_year WHERE label = ? LIMIT 1").bind(yearS).first();
        if (!yearS) {
          yRow = await env.DB.prepare("SELECT id, label FROM lk_year WHERE starts <= now() AND ends >= now() ORDER BY starts DESC LIMIT 1").first();
          if (yRow) yearS = String(yRow.label);
        }
        const catS = mS.fee_cat_id != null ? await env.DB.prepare("SELECT id, name, active FROM lk_fee_cat WHERE id = ?").bind(mS.fee_cat_id).first() : null;
        const prS = catS && yearS ? await env.DB.prepare("SELECT price FROM lk_fee_price WHERE cat_id = ? AND year_label = ?").bind(catS.id, yearS).first() : null;
        const priceS = prS && prS.price != null ? Number(prS.price) : null;
        const paidRow = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS s, COUNT(*) AS n FROM rel_payment WHERE member_id = ? AND COALESCE(voided,'0') <> '1' AND camp_id IS NULL AND COALESCE(camp_key,'') = ''").bind(midS).first();
        const paidS = paidRow ? Number(paidRow.s || 0) : 0;
        const campRow = await env.DB.prepare("SELECT COALESCE(SUM(c.price),0) AS req, COALESCE(SUM(r.amount),0) AS paid, COUNT(*) AS n FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = ?").bind(midS).first();
        const campReqS = campRow ? Number(campRow.req || 0) : 0;
        const campPaidS = campRow ? Number(campRow.paid || 0) : 0;
        const storedS = Number(mS.req || 0);
        const reqS = priceS != null ? priceS : storedS;
        const srcS = priceS != null ? "fee_price" : (storedS > 0 ? "member_req" : "none");
        return json({ ok: true, src: "tables", member: { id: mS.id, name: mS.name, sector: mS.sector, status: mS.status }, year: yearS, year_id: yRow ? yRow.id : null,
          cat: catS ? { id: catS.id, name: catS.name, active: !!catS.active } : null, price: priceS,
          required: reqS, required_source: srcS, stored_required: storedS, diff: priceS != null ? priceS - storedS : 0,
          paid: paidS, paid_rows: paidRow ? Number(paidRow.n || 0) : 0, remaining: reqS - paidS,
          camp: { required: campReqS, paid: campPaidS, remaining: campReqS - campPaidS, rows: campRow ? Number(campRow.n || 0) : 0, source: "rel_camp_reg + rel_camp" },
          total_required: reqS + campReqS,
          total_sources: { subscription: reqS, camp: campReqS },
          total_rule: "\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A = \u0627\u0634\u062A\u0631\u0627\u0643 + \u0645\u0639\u0633\u0643\u0631\u060C \u0643\u0644 \u0648\u0627\u062D\u062F \u0645\u0646 \u0645\u0635\u062F\u0631\u0647 \u0648\u0645\u0641\u064A\u0634 \u0637\u0645\u0633 \u0644\u0623\u064A \u0645\u0646\u0647\u0645",
          installments: [Number(mS.p1 || 0), Number(mS.p2 || 0), Number(mS.p3 || 0)],
          rule: "\u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0645\u0646 \u0633\u0639\u0631 \u0627\u0644\u0641\u0626\u0629 \u0644\u0648 \u0645\u0648\u062C\u0648\u062F\u060C \u0648\u0625\u0644\u0627 \u0645\u0646 \u0642\u064A\u0645\u0629 \u0627\u0644\u0634\u064A\u062A \u0632\u064A \u0645\u0627 \u0647\u064A\u0629 \u2014 \u0645\u0641\u064A\u0634 \u0643\u062A\u0627\u0628\u0629 \u0641\u0648\u0642 \u0623\u064A \u0642\u064A\u0645\u0629" });
      }
      /* ===== المرحلة ٥ / G7: مطابقة كل دفتر خزنة مع مدفوعاته — قراءة بس ===== */
      if (p === "/api/books/recon" && req.method === "GET") {
        if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
        if (!(canSee(sess, "money") || canSee(sess, "paid"))) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \u0641\u0644\u0648\u0633" }, 403);
        const rowsB = (await env.DB.prepare("SELECT c.book, COUNT(*) AS entries, COALESCE(SUM(CASE WHEN c.direction = 'out' THEN -c.amount ELSE c.amount END),0) AS book_sum, COALESCE(SUM(CASE WHEN c.direction = 'in' THEN c.amount ELSE 0 END),0) AS in_sum, COALESCE(SUM(CASE WHEN c.direction = 'out' THEN c.amount ELSE 0 END),0) AS out_sum, COUNT(*) FILTER (WHERE c.payment_id IS NOT NULL) AS linked, COALESCE(SUM(CASE WHEN c.direction = 'out' THEN -c.amount ELSE c.amount END) FILTER (WHERE c.payment_id IS NOT NULL),0) AS linked_sum, COUNT(*) FILTER (WHERE c.payment_id IS NULL) AS unlinked, COALESCE(SUM(CASE WHEN c.direction = 'out' THEN -c.amount ELSE c.amount END) FILTER (WHERE c.payment_id IS NULL),0) AS unlinked_sum FROM rel_cash c GROUP BY c.book ORDER BY c.book").all()).results || [];
        const un = (await env.DB.prepare("SELECT id, book, amount, note FROM rel_cash WHERE payment_id IS NULL ORDER BY book, id").all()).results || [];
        const payVoid = await env.DB.prepare("SELECT COALESCE(SUM(amount) FILTER (WHERE COALESCE(voided,'0') <> '1'),0) AS live, COALESCE(SUM(amount) FILTER (WHERE COALESCE(voided,'0') = '1'),0) AS voided FROM rel_payment").first();
        const books = rowsB.map(function (r) { return { book: r.book, entries: Number(r.entries), book_sum: Number(r.book_sum), in_sum: Number(r.in_sum), out_sum: Number(r.out_sum), linked: Number(r.linked), linked_sum: Number(r.linked_sum), unlinked: Number(r.unlinked), unlinked_sum: Number(r.unlinked_sum), diff_linked_vs_book: Number(r.book_sum) - Number(r.linked_sum) }; });
        return json({ ok: true, books, unlinked: un.map(function (x) { return { id: x.id, book: x.book, amount: Number(x.amount), note: String(x.note || "") }; }),
          payments: { live: payVoid ? Number(payVoid.live || 0) : 0, voided: payVoid ? Number(payVoid.voided || 0) : 0 },
          note: "\u0627\u0644\u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0643\u0644 \u062F\u0641\u062A\u0631 \u0644\u0648\u062D\u062F\u0647\u061B \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0627\u062A \u0627\u0644\u0645\u0644\u063A\u064A\u0629 \u0645\u0628\u062A\u062A\u0634\u0627\u0644\u0634 \u0645\u0646 \u0627\u0644\u062F\u0641\u062A\u0631 \u062D\u0627\u0644\u064A\u0627\u064B" });
      }
      {
        const actRes = await actRoute(p, req, env, sess, u);
        if (actRes) return actRes;
      }
      {
        const badgeRes = await badgeRoute(p, req, env, sess, u);
        if (badgeRes) return badgeRes;
      }
      if (p === "/api/fees2") {
        if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
        const listFees = async () => {
          const rows = (await env.DB.prepare("SELECT id, name, kind, year_label, price, active, sort, COALESCE(recurring, false) AS recurring FROM lk_fee ORDER BY COALESCE(sort, 999), id").all()).results || [];
          const links = (await env.DB.prepare("SELECT fee_id, COUNT(*) AS n, COUNT(*) FILTER (WHERE COALESCE(exempt, false)) AS ex FROM rel_member_fee GROUP BY fee_id").all()).results || [];
          const opts = (await env.DB.prepare("SELECT fee_id, COUNT(*) AS n FROM lk_fee_option GROUP BY fee_id").all()).results || [];
          const lm = {}, om = {};
          const ex = {};
          links.forEach((r) => { lm[r.fee_id] = Number(r.n || 0); ex[r.fee_id] = Number(r.ex || 0); });
          opts.forEach((r) => { om[r.fee_id] = Number(r.n || 0); });
          return rows.map((f) => ({ id: f.id, name: f.name, kind: f.kind, year_label: f.year_label || "", price: f.price == null ? null : Number(f.price), active: !!f.active, sort: f.sort == null ? null : Number(f.sort), members: lm[f.id] || 0, exempt: ex[f.id] || 0, options: om[f.id] || 0, recurring: !!f.recurring }));
        };
        if (req.method === "GET") return json({ fees: await listFees(), src: "d1" });
        if (!(canWrite(sess, "money") || canWrite(sess, "edit"))) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0631\u0633\u0648\u0645 \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629", code: 403 }, 403);
        const b = await req.json().catch(() => ({}));
        const op = String(b.op || "save");
        if (op === "link") {
          const fid = String(b.fee_id || "").trim();
          if (!fid) return bad("\u0645\u062D\u062A\u0627\u062C \u0631\u0642\u0645 \u0627\u0644\u0631\u0633\u0645");
          const feeRow = await env.DB.prepare("SELECT id FROM lk_fee WHERE id = ?").bind(fid).first();
          if (!feeRow) return bad("\u0627\u0644\u0631\u0633\u0645 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const secL = String(b.sector || "").trim();
          const idsL = Array.isArray(b.member_ids) ? b.member_ids.map((x) => Number(x)).filter((x) => x > 0) : [];
          let membersL = [];
          if (idsL.length) membersL = (await env.DB.prepare("SELECT id FROM members WHERE id = ANY(?)").bind(idsL).all()).results || [];
          else if (secL) membersL = (await env.DB.prepare("SELECT id FROM members WHERE sector = ?").bind(secL).all()).results || [];
          else membersL = (await env.DB.prepare("SELECT id FROM members").all()).results || [];
          const have = new Set(((await env.DB.prepare("SELECT member_id FROM rel_member_fee WHERE fee_id = ?").bind(fid).all()).results || []).map((r) => Number(r.member_id)));
          let seqL = Number((await env.DB.prepare("SELECT COALESCE(MAX(id),0) AS m FROM rel_member_fee").first() || {}).m || 0);
          let addedL = 0;
          for (const mm of membersL) {
            if (have.has(Number(mm.id))) continue;
            seqL += 1;
            await env.DB.prepare("INSERT INTO rel_member_fee (id, member_id, fee_id, ts, who) VALUES (?,?,?,now(),?)").bind(seqL, Number(mm.id), fid, sess.user || "app").run();
            addedL += 1;
          }
          await logEdit(env, { who: sess.user || "app", what: "\u0631\u0628\u0637 \u0623\u0641\u0631\u0627\u062f \u0628\u0631\u0633\u0645", target: fid, field: "\u0639\u062F\u062F", before: "", after: String(addedL) });
          return json({ ok: true, fee_id: fid, in_scope: membersL.length, added: addedL, fees: await listFees() });
        }
        if (op === "rollover_preview" || op === "rollover" || op === "review_list" || op === "review_clear") {
          const fromId = String(b.from_fee_id || b.fee_id || "").trim();
          if (op === "review_list") {
            const rowsR = (await env.DB.prepare("SELECT rf.member_id AS id, m.name, m.sector, m.stage, rf.exempt_reason, rf.exempt_by, rf.exempt_at, rf.fee_id FROM rel_member_fee rf JOIN members m ON m.id = rf.member_id WHERE COALESCE(rf.exempt_review, false) ORDER BY m.sector, m.name").all()).results || [];
            return json({ ok: true, count: rowsR.length, rows: rowsR });
          }
          if (op === "review_clear") {
            const idsR = Array.isArray(b.member_ids) ? b.member_ids.map((x) => Number(x)).filter((x) => x > 0) : [];
            const fidR = String(b.fee_id || "").trim();
            if (!fidR) return bad("\u0645\u062D\u062A\u0627\u062C \u0631\u0642\u0645 \u0627\u0644\u0631\u0633\u0645");
            if (!idsR.length) await env.DB.prepare("UPDATE rel_member_fee SET exempt_review = false WHERE fee_id = ?").bind(fidR).run();
            else for (const idR of idsR) await env.DB.prepare("UPDATE rel_member_fee SET exempt_review = false WHERE fee_id = ? AND member_id = ?").bind(fidR, idR).run();
            return json({ ok: true, cleared: idsR.length || "all" });
          }
          const src = await env.DB.prepare("SELECT id, name, kind, year_label, price, sort, COALESCE(recurring, false) AS recurring FROM lk_fee WHERE id = ?").bind(fromId).first();
          if (!src) return bad("\u0627\u0644\u0631\u0633\u0645 \u0627\u0644\u0645\u0635\u062F\u0631 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          if (!src.recurring) return json({ error: "\u0627\u0644\u0631\u0633\u0645 \u062F\u0647 \u0645\u0634 \u0645\u062A\u0643\u0631\u0631 \u2014 \u0627\u0644\u062A\u062C\u062F\u064A\u062F \u0644\u0644\u0631\u0633\u0648\u0645 \u0627\u0644\u0645\u062A\u0643\u0631\u0631\u0629 \u0628\u0633", field: "recurring", code: 400 }, 400);
          const toYear = String(b.to_year || "").trim();
          if (!/^[0-9]{4}$/.test(toYear)) return json({ error: "\u0627\u0644\u0633\u0646\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u0644\u0627\u0632\u0645 ٤ \u0623\u0631\u0642\u0627\u0645", field: "to_year", code: 400 }, 400);
          const newId = fromId + "-" + toYear;
          const exists = await env.DB.prepare("SELECT id FROM lk_fee WHERE id = ?").bind(newId).first();
          // الفرد المحذوف (أرشيف) مابيتجددش عليه رسم — بنستثنيه من العد ومن النسخ
          const NOT_DEL = " AND COALESCE(m.status,'') <> 'محذوف'";
          const linked = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_member_fee rf JOIN members m ON m.id = rf.member_id WHERE rf.fee_id = ?" + NOT_DEL).bind(fromId).first() || {}).n || 0);
          const carried = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_member_fee rf JOIN members m ON m.id = rf.member_id WHERE rf.fee_id = ? AND COALESCE(rf.exempt,false)" + NOT_DEL).bind(fromId).first() || {}).n || 0);
          const priceNew = b.price == null || b.price === "" ? null : Number(b.price);
          if (op === "rollover_preview") return json({ ok: true, preview: true, from: fromId, to: newId, exists: !!exists, to_year: toYear, members: linked, exemptions_carried: carried, price: priceNew, note: "\u0627\u0644\u0633\u0639\u0631 \u0641\u0627\u0636\u064A \u0644\u062D\u062F \u0645\u0627 \u062A\u062D\u062F\u062F\u0647 \u2014 \u0645\u0646 \u063A\u064A\u0631\u0647 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0645\u062D\u062F\u062F" });
          if (b.apply !== true) return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0623\u0643\u064A\u062F \u062A\u0646\u0641\u064A\u0630 \u0635\u0631\u064A\u062D", need_apply: true, members: linked, exemptions_carried: carried, code: 409 }, 409);
          if (exists) return json({ error: "\u0631\u0633\u0645 \u0627\u0644\u0633\u0646\u0629 \u062F\u064A \u0645\u0648\u062C\u0648\u062F \u0628\u0627\u0644\u0641\u0639\u0644", code: 409 }, 409);
          await env.DB.prepare("INSERT INTO lk_fee (id, name, kind, year_label, price, active, sort, recurring, data) VALUES (?,?,?,?,?,true,?,true,'{}'::jsonb)").bind(newId, src.name, src.kind, toYear, priceNew, src.sort == null ? null : Number(src.sort)).run();
          await env.DB.prepare("INSERT INTO rel_member_fee (id, member_id, fee_id, ts, who, exempt, exempt_reason, exempt_by, exempt_at, exempt_batch, exempt_review, review_note) SELECT (SELECT COALESCE(MAX(id),0) FROM rel_member_fee) + row_number() OVER (ORDER BY rf.member_id), rf.member_id, ?, now(), ?, COALESCE(rf.exempt,false), rf.exempt_reason, rf.exempt_by, rf.exempt_at, NULL, COALESCE(rf.exempt,false), CASE WHEN COALESCE(rf.exempt,false) THEN '\u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u0645\u0646 \u0633\u0646\u0629 ' || ? || ' \u2014 \u0645\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629' ELSE NULL END FROM rel_member_fee rf JOIN members m ON m.id = rf.member_id WHERE rf.fee_id = ? AND COALESCE(m.status,'') <> 'محذوف'").bind(newId, sess.user || "app", String(src.year_label || ""), fromId).run();
          await logEdit(env, { who: sess.user || "app", what: "\u062A\u062C\u062F\u064A\u062F \u0633\u0646\u0648\u064A", target: src.name, field: "\u0627\u0644\u0633\u0646\u0629", before: String(src.year_label || ""), after: toYear });
          return json({ ok: true, from: fromId, to: newId, members: linked, exemptions_carried: carried, price: priceNew, fees: await listFees() });
        }
        if (op === "preview" || op === "exempt_bulk" || op === "undo_exempt") {
          const fid = String(b.fee_id || "").trim();
          if (!fid) return bad("\u0645\u062D\u062A\u0627\u062C \u0631\u0642\u0645 \u0627\u0644\u0631\u0633\u0645");
          if (op === "undo_exempt") {
            const bid = String(b.batch_id || "").trim();
            if (!bid) return bad("\u0645\u062D\u062A\u0627\u062C \u0631\u0642\u0645 \u0627\u0644\u062F\u0641\u0639\u0629");
            const before = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_member_fee WHERE fee_id = ? AND exempt_batch = ? AND COALESCE(exempt,false)").bind(fid, bid).first() || {}).n || 0);
            if (b.apply !== true) return json({ ok: true, preview: true, batch_id: bid, would_change: before });
            await env.DB.prepare("UPDATE rel_member_fee SET exempt = false, exempt_reason = NULL, exempt_by = NULL, exempt_at = NULL, exempt_batch = NULL WHERE fee_id = ? AND exempt_batch = ?").bind(fid, bid).run();
            await logEdit(env, { who: sess.user || "app", what: "\u0625\u0644\u063A\u0627\u0621 \u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u062C\u0645\u0627\u0639\u064A", target: fid, field: "\u0627\u0644\u062F\u0641\u0639\u0629", before: bid, after: String(before) });
            return json({ ok: true, batch_id: bid, changed: before, fees: await listFees() });
          }
          const f2 = b.filter && typeof b.filter === "object" ? b.filter : {};
          const w = ["rf.fee_id = ?"];
          const args = [fid];
          if (String(f2.sector || "").trim()) { w.push("m.sector = ?"); args.push(String(f2.sector).trim()); }
          if (String(f2.stage || "").trim()) { w.push("m.stage = ?"); args.push(String(f2.stage).trim()); }
          if (String(f2.status || "").trim()) { w.push("COALESCE(m.status,'') = ?"); args.push(String(f2.status).trim()); }
          const on2 = b.exempt !== false;
          const base = "FROM rel_member_fee rf JOIN members m ON m.id = rf.member_id WHERE " + w.join(" AND ");
          const tot2 = Number((await env.DB.prepare("SELECT COUNT(*) AS n " + base).bind(...args).first() || {}).n || 0);
          const chg = Number((await env.DB.prepare("SELECT COUNT(*) AS n " + base + " AND COALESCE(rf.exempt,false) = ?").bind(...args, !on2).first() || {}).n || 0);
          const why = [];
          if (String(f2.sector || "").trim()) why.push("\u0642\u0637\u0627\u0639 " + String(f2.sector).trim());
          if (String(f2.stage || "").trim()) why.push("\u0645\u0631\u062D\u0644\u0629 " + String(f2.stage).trim());
          if (String(f2.status || "").trim()) why.push("\u062D\u0627\u0644\u0629 " + String(f2.status).trim());
          const label = why.length ? why.join(" \u00B7 ") : "\u0643\u0644 \u0627\u0644\u0623\u0641\u0631\u0627\u062F";
          if (op === "preview") return json({ ok: true, preview: true, matched: tot2, would_change: chg, filter_label: label, exempt: on2 });
          if (b.apply !== true) return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0623\u0643\u064A\u062F \u062a\u0646\u0641\u064A\u0630 \u0635\u0631\u064A\u062D", need_apply: true, matched: tot2, would_change: chg, code: 409 }, 409);
          const reason = String(b.reason || "").trim().slice(0, 200);
          if (on2 && !reason) return json({ error: "\u0627\u0644\u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u0645\u062D\u062A\u0627\u062C \u0633\u0628\u0628 \u0645\u0643\u062A\u0648\u0628", field: "reason", code: 400 }, 400);
          const batch = "bx" + Date.now().toString(36);
          const now2 = new Date().toISOString();
          const mw = [];
          const margs = [];
          if (String(f2.sector || "").trim()) { mw.push("m.sector = ?"); margs.push(String(f2.sector).trim()); }
          if (String(f2.stage || "").trim()) { mw.push("m.stage = ?"); margs.push(String(f2.stage).trim()); }
          if (String(f2.status || "").trim()) { mw.push("COALESCE(m.status,'') = ?"); margs.push(String(f2.status).trim()); }
          const sub = mw.length ? " AND member_id IN (SELECT m.id FROM members m WHERE " + mw.join(" AND ") + ")" : "";
          await env.DB.prepare("UPDATE rel_member_fee SET exempt = ?, exempt_reason = ?, exempt_by = ?, exempt_at = ?, exempt_batch = ? WHERE fee_id = ?" + sub).bind(on2, on2 ? reason : null, on2 ? (sess.user || "app") : null, on2 ? now2 : null, on2 ? batch : null, fid, ...margs).run();
          await logEdit(env, { who: sess.user || "app", what: on2 ? "\u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u062C\u0645\u0627\u0639\u064A" : "\u0625\u0644\u063A\u0627\u0621 \u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u062C\u0645\u0627\u0639\u064A", target: fid, field: label, before: "", after: String(chg) });
          return json({ ok: true, batch_id: on2 ? batch : null, matched: tot2, changed: chg, filter_label: label, fees: await listFees() });
        }
        if (op === "exempt") {
          const fid = String(b.fee_id || "").trim();
          const on = b.exempt === true;
          const reason = String(b.reason || "").trim().slice(0, 200);
          const idsE = Array.isArray(b.member_ids) ? b.member_ids.map((x) => Number(x)).filter((x) => x > 0) : (b.member_id ? [Number(b.member_id)] : []);
          if (!fid || !idsE.length) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0631\u0633\u0645 \u0648\u0627\u0644\u0641\u0631\u062F");
          if (on && !reason) return json({ error: "\u0627\u0644\u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u0645\u062D\u062A\u0627\u062C \u0633\u0628\u0628 \u0645\u0643\u062A\u0648\u0628", field: "reason", code: 400 }, 400);
          const nowE = new Date().toISOString();
          for (const idE of idsE) {
            await env.DB.prepare("UPDATE rel_member_fee SET exempt = ?, exempt_reason = ?, exempt_by = ?, exempt_at = ? WHERE fee_id = ? AND member_id = ?").bind(on, on ? reason : null, on ? (sess.user || "app") : null, on ? nowE : null, fid, idE).run();
          }
          const changedE = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_member_fee WHERE fee_id = ? AND COALESCE(exempt, false) = ?").bind(fid, on).first() || {}).n || 0);
          await logEdit(env, { who: sess.user || "app", what: on ? "\u0627\u0633\u062A\u062B\u0646\u0627\u0621 \u0645\u0646 \u0631\u0633\u0645" : "\u0625\u0644\u063A\u0627\u0621 \u0627\u0633\u062A\u062B\u0646\u0627\u0621", target: fid, field: "\u0639\u062F\u062F", before: "", after: String(idsE.length) });
          return json({ ok: true, fee_id: fid, exempt: on, applied: idsE.length, exempt_total: changedE, fees: await listFees() });
        }
        if (op === "del") {
          const fid = String(b.id || "").trim();
          if (!fid) return bad("\u0645\u062D\u062A\u0627\u062C \u0631\u0642\u0645 \u0627\u0644\u0631\u0633\u0645");
          await env.DB.prepare("UPDATE lk_fee SET active = false WHERE id = ?").bind(fid).run();
          return json({ ok: true, fees: await listFees() });
        }
        const name = String(b.name || "").trim();
        const kind = String(b.kind || "fixed").trim() === "cats" ? "cats" : "fixed";
        const year = String(b.year_label || "").trim();
        const priceRaw = b.price;
        const price = priceRaw === "" || priceRaw == null ? null : Number(priceRaw);
        if (!name) return json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0631\u0633\u0645 \u0645\u0637\u0644\u0648\u0628", field: "name", code: 400 }, 400);
        if (kind === "fixed" && (price == null || !(price >= 0))) return json({ error: "\u0633\u0639\u0631 \u0627\u0644\u0631\u0633\u0645 \u0644\u0627\u0632\u0645 \u0631\u0642\u0645 \u0645\u0646 \u0635\u0641\u0631 \u0648\u0637\u0627\u0644\u0639", field: "price", code: 400 }, 400);
        const active = b.active === false ? false : true;
        const fid = String(b.id || "").trim();
        if (fid) {
          const cur = await env.DB.prepare("SELECT id FROM lk_fee WHERE id = ?").bind(fid).first();
          if (!cur) return bad("\u0627\u0644\u0631\u0633\u0645 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          await env.DB.prepare("UPDATE lk_fee SET name = ?, kind = ?, year_label = ?, price = ?, active = ? WHERE id = ?").bind(name, kind, year || null, price, active, fid).run();
          await logEdit(env, { who: sess.user || "app", what: "\u062A\u0639\u062F\u064A\u0644 \u0631\u0633\u0645", target: name, field: "\u0627\u0644\u0633\u0639\u0631", before: "", after: String(price) });
          return json({ ok: true, id: fid, fees: await listFees() });
        }
        const nid = "fee-" + Date.now().toString(36);
        await env.DB.prepare("INSERT INTO lk_fee (id, name, kind, year_label, price, active, sort, data) VALUES (?,?,?,?,?,?,?, '{}'::jsonb)").bind(nid, name, kind, year || null, price, active, Date.now() % 100000).run();
        await logEdit(env, { who: sess.user || "app", what: "\u0625\u0636\u0627\u0641\u0629 \u0631\u0633\u0645", target: name, field: "\u0627\u0644\u0633\u0639\u0631", before: "", after: String(price) });
        return json({ ok: true, id: nid, fees: await listFees() });
      }
      if (p === "/api/fees") {
      if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
      const feeRes = await feesRoute(p, req, env, sess, u);
      if (feeRes) return feeRes;
    }
    {
      if (FEE_PATHS.indexOf(p) >= 0) { try { await primeFees(env); } catch (e) {} }
      const docRes = await docRoute(p, req, env, sess, u);
      if (docRes) return docRes;
    }
    if (p === "/reference") {
      return new Response(referenceHtml(), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (p === "/api/me") return json({ user: sess.user, name: sess.name, role: sess.role, kind: sess.kind, perms: sess.perms, memberKey: sess.memberKey || "", sector: sess.sector || "", roleId: sess.roleId || "", scope: scopeSectorOf(sess), top: await isTopAdmin(env, sess) });

      // ===== Layer 11: البحث المركّب (فرد + إيصال + معسكر + عهدة في ضربة واحدة) =====
      if (p === "/api/search") {
        const q = String(u.searchParams.get("q") || "").trim();
        const sc = scopeSectorOf(sess);
        const out = { q, members: [], pays: [], camps: [], custody: [], total: 0, scope: sc };
        if (q.length >= 2) {
          const like = "%" + q + "%";
          const mq = `SELECT m.id, m.name, m.sector, m.roster_no, m.stage, m.phone1, ${MONEY_EXPR("m")} AS paid, ${REQ_EXPR("m")} AS req, ${MONEY_LEFT("m")} AS left_amt FROM members m WHERE (m.name LIKE ? OR CAST(m.roster_no AS TEXT) = ? OR m.phone1 LIKE ?) ORDER BY m.name LIMIT 25`;
          const mem = await env.DB.prepare(mq).bind(like, q, like).all();
          out.members = (mem.results || []).filter((r) => !sc || r.sector === sc);
          const pays = await env.DB.prepare("SELECT p.id, p.receipt, p.amount, p.ts, p.member_id, m.name, m.sector FROM rel_payment p LEFT JOIN members m ON m.id = p.member_id WHERE p.voided = 0 AND (p.receipt LIKE ? OR m.name LIKE ?) ORDER BY p.id DESC LIMIT 15").bind(like, like).all();
          out.pays = (pays.results || []).filter((r) => !sc || r.sector === sc);
          const camps = await env.DB.prepare("SELECT id, name, price, days FROM rel_camp WHERE name LIKE ? LIMIT 10").bind(like).all();
          out.camps = camps.results || [];
          const cus = await env.DB.prepare("SELECT c.id, c.item, c.qty, c.direction, c.ts, m.name, m.sector FROM rel_custody c LEFT JOIN members m ON m.id = c.member_id WHERE c.item LIKE ? OR m.name LIKE ? ORDER BY c.id DESC LIMIT 10").bind(like, like).all();
          out.custody = (cus.results || []).filter((r) => !sc || !r.sector || r.sector === sc);
          out.total = out.members.length + out.pays.length + out.camps.length + out.custody.length;
        }
        return json(out);
      }

      // ===== Layer 13: شاشة الأسرة (نفس sib_name) =====
      if (p === "/api/family") {
        const mid = parseInt(u.searchParams.get("member") || "0", 10);
        if (!mid) return bad("محتاج رقم الفرد", 400);
        const m = await env.DB.prepare("SELECT id, name, sector, sib_name FROM members WHERE id = ?").bind(mid).first();
        if (!m) return bad("مش موجود", 404);
        const sc = scopeSectorOf(sess);
        if (sc && m.sector !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
        const key = String(m.sib_name || "").trim();
        let rows = [];
        if (key) {
          const r = await env.DB.prepare(`SELECT m.id, m.name, m.sector, m.roster_no, m.stage, m.sib_name, ${MONEY_EXPR("m")} AS paid, ${REQ_EXPR("m")} AS req, ${MONEY_LEFT("m")} AS left_amt FROM members m WHERE (m.sib_name = ? OR m.name = ? OR m.id = ?) ORDER BY m.id`).bind(key, key, mid).all();
          rows = (r.results || []).filter((x) => !sc || x.sector === sc);
        }
        if (!rows.length) rows = [{ id: m.id, name: m.name, sector: m.sector, sib_name: key, paid: 0, req: 0, left_amt: 0 }];
        const tot = rows.reduce((a, x) => ({ n: a.n + 1, req: a.req + Number(x.req || 0), paid: a.paid + Number(x.paid || 0), left: a.left + Number(x.left_amt || 0) }), { n: 0, req: 0, paid: 0, left: 0 });
        return json({ family_key: key, rows, totals: tot, note: key ? "" : "الفرد ده مش مسجّل عليه أخ في الشيت — سجّل اسم الأخ عشان الأسرة تتجمّع" });
      }

      // ===== Layer 14: مثلث المعسكر (تسجيل ↔ سعر ↔ دفعات) =====
      if (p === "/api/campfin") {
        // في وضع الجداول كل الأرقام من الجداول نفسها اللي شاشة المعسكر بتكتب فيها:
        // التسجيلات من rel_camp_reg، والدفعات المربوطة بالمعسكر من rel_payment.camp_id،
        // والمبلغ المسجّل على كل فرد من rel_camp_reg.amount.
        const rows = await env.DB.prepare(`SELECT c.id, c.kid, c.name, c.price, c.days, c.year_id, (SELECT COUNT(*) FROM rel_camp_reg r WHERE r.camp_id = c.id) AS regs, (SELECT COALESCE(SUM(p.amount),0) FROM rel_payment p WHERE (p.camp_id = c.id OR p.camp_key = c.kid) AND COALESCE(p.voided,'0') NOT IN ('1','true','t')) AS paid_direct, (SELECT COALESCE(SUM(p2.amount),0) FROM rel_payment p2 JOIN rel_camp_reg rr ON rr.member_id = p2.member_id AND rr.camp_id = c.id WHERE (p2.camp_id = c.id OR p2.camp_key = c.kid) AND COALESCE(p2.voided,'0') NOT IN ('1','true','t')) AS paid_reg FROM rel_camp c ORDER BY c.id`).all();
        const camps = [];
        for (const r of (rows.results || [])) {
          const regsN = Number(r.regs || 0);
          const paid = Number(r.paid_direct || 0); /* C3: المحصّل = دفعات المعسكر الموسومة، من دفتره هو */
          const mrows = await env.DB.prepare(`SELECT m.id, m.k AS key, m.name, m.sector, r.amount, COALESCE((SELECT SUM(p.amount) FROM rel_payment p WHERE p.member_id = m.id AND (p.camp_id = r.camp_id OR p.camp_key = ?) AND COALESCE(p.voided,'0') NOT IN ('1','true','t')),0) AS paid FROM rel_camp_reg r JOIN members m ON m.id = r.member_id WHERE r.camp_id = ? ORDER BY m.name`).bind(r.kid || "", r.id).all();
          const members = (mrows.results || []).map((m) => ({ key: m.key || ("m" + m.id), id: m.id, name: m.name, sector: m.sector || "", price: Number(m.amount || 0), paid: Number(m.paid || 0), left: Math.max(Number(m.amount || 0) - Number(m.paid || 0), 0) }));
          const prows = await env.DB.prepare(`SELECT p.receipt, p.amount, p.ts, m.k AS key, m.name FROM rel_payment p LEFT JOIN members m ON m.id = p.member_id WHERE (p.camp_id = ? OR p.camp_key = ?) AND COALESCE(p.voided,'0') NOT IN ('1','true','t') ORDER BY p.id DESC`).bind(r.id, r.kid || "").all();
          const payments = (prows.results || []).map((x) => ({ receipt: x.receipt || "", key: x.key || "", name: x.name || "", amount: Number(x.amount || 0), ts: x.ts || "" }));
          camps.push({ id: r.kid || String(r.id), num_id: Number(r.id), name: r.name, price: Number(r.price || 0), days: Number(r.days || 0), year_id: r.year_id, regs: regsN, expected: regsN * Number(r.price || 0), paid, left: Math.max(regsN * Number(r.price || 0) - paid, 0), paid_direct: Number(r.paid_direct || 0), members, payments });
        }
        const totals = camps.reduce((a, c) => ({ regs: a.regs + c.regs, expected: a.expected + c.expected, paid: a.paid + c.paid, left: a.left + c.left }), { regs: 0, expected: 0, paid: 0, left: 0 });
        const orphans = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(p.amount),0) AS total FROM rel_payment p WHERE COALESCE(p.voided,'0') NOT IN ('1','true','t') AND (p.camp_id IS NOT NULL OR COALESCE(p.camp_key,'') <> '') AND NOT EXISTS (SELECT 1 FROM rel_camp_reg r WHERE r.member_id = p.member_id AND (r.camp_id = p.camp_id OR r.camp_id = (SELECT id FROM rel_camp WHERE kid = p.camp_key LIMIT 1)))").first();
        return json({ camps, totals, general_payments: { n: orphans ? orphans.n : 0, total: orphans ? orphans.total : 0 }, src: "tables" });
      }

      // ===== Layer 15: معالج انتقال السنة (معاينة الأول، والتطبيق بأمر صريح) =====
      if (p === "/api/years/plan") {
        const stages = (await env.DB.prepare("SELECT name, sort FROM lk_stage ORDER BY sort, id").all()).results || [];
        const order = stages.map((x) => x.name);
        const nextOf = (st) => {
          const i = order.indexOf(st);
          if (i < 0) return null;
          return i + 1 < order.length ? order[i + 1] : "خريج";
        };
        const rows = (await env.DB.prepare("SELECT sector, stage, COUNT(*) AS n FROM members GROUP BY sector, stage ORDER BY sector, stage").all()).results || [];
        const plan = rows.map((r) => ({ sector: r.sector, stage: r.stage, n: r.n, next: nextOf(r.stage) }));
        if (req.method === "GET") return json({ plan, stages: order, applied: false });
        const b = await req.json().catch(() => ({}));
        if (String(b.op || "") !== "apply") return bad("عملية غير معروفة", 400);
        if (String(b.confirm || "") !== "APPLY") return bad("التطبيق محتاج تأكيد صريح: اكتب APPLY", 400);
        if (!(sess.kind === "master" || lv(sess, "edit") === "edit")) return bad("ممنوع", 403);
        const stmts = [];
        let changed = 0;
        for (const r of plan) {
          if (!r.next) continue;
          stmts.push(env.DB.prepare("UPDATE members SET stage = ?, updated_at = now() WHERE sector = ? AND stage = ?").bind(r.next, r.sector, r.stage));
          changed += Number(r.n || 0);
        }
        if (stmts.length) await env.DB.batch(stmts);
        await env.DB.prepare("INSERT INTO audit(id, ts, actor, action, member_id, detail) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM audit), now(), ?, 'year_transition', NULL, ?)").bind(sess.name || sess.user || "?", JSON.stringify(plan)).run();
        return json({ ok: true, applied: true, moved: changed, plan });
      }

      // ===== Layer 19: المناصب ↔ الأفراد =====
      if (p === "/api/positions") {
        if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
        const sc = scopeSectorOf(sess);
        if (req.method === "GET") {
          const pos = (await env.DB.prepare("SELECT p.id, p.label, p.title_id, p.dept_id, p.parent_id, p.member_id, t.name AS title, d.name AS dept, m.name AS member, m.sector FROM rel_position p LEFT JOIN lk_title t ON t.id = p.title_id LEFT JOIN lk_dept d ON d.id = p.dept_id LEFT JOIN members m ON m.id = p.member_id ORDER BY p.id").all()).results || [];
          const rows = pos.filter((x) => !sc || !x.sector || x.sector === sc);
          const unassigned = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_position WHERE member_id IS NULL").first();
          return json({ positions: rows, empty: unassigned ? unassigned.n : 0 });
        }
        const b = await req.json().catch(() => ({}));
        if (!(sess.kind === "master" || lv(sess, "edit") === "edit")) return bad("ممنوع", 403);
        const op = String(b.op || "");
        if (op === "assign") {
          const pid = parseInt(b.position_id || "0", 10);
          const mid = parseInt(b.member_id || "0", 10);
          if (!pid) return bad("محتاج المنصب", 400);
          const before = await env.DB.prepare("SELECT member_id FROM rel_position WHERE id = ?").bind(pid).first();
          if (mid) {
            const mm = await env.DB.prepare("SELECT id, name, sector FROM members WHERE id = ?").bind(mid).first();
            if (!mm) return bad("الفرد مش موجود", 404);
            if (sc && mm.sector !== sc) return bad("ممنوع — الفرد بره قطاعك", 403);
          }
          await env.DB.prepare("UPDATE rel_position SET member_id = ? WHERE id = ?").bind(mid || null, pid).run();
          await env.DB.prepare("INSERT INTO audit(id, ts, actor, action, member_id, detail) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM audit), now(), ?, ?, ?, ?)").bind(sess.name || "?", mid ? "position_assign" : "position_clear", mid || null, JSON.stringify({ position_id: pid, before: before ? before.member_id : null })).run();
          return json({ ok: true, position_id: pid, member_id: mid || null });
        }
        return bad("عملية غير معروفة", 400);
      }

      // ===== Layer 20: سلسلة الحضور → التنبيه → الإجراء =====
      if (p === "/api/att/chain") {
        await loadStatusFlags(env);
        const limit = Number(await ruleVal(env, "absence_limit", 4)) || 4;
        if (req.method === "POST") {
          const b = await req.json().catch(() => ({}));
          const mid = parseInt(b.member_id || "0", 10);
          if (!mid) return bad("محتاج الفرد", 400);
          if (!(sess.kind === "master" || lv(sess, "edit") === "edit")) return bad("ممنوع", 403);
          const mC2 = await env.DB.prepare("SELECT id FROM members WHERE id = ?").bind(mid).first();
          if (!mC2) return bad("الفرد مش موجود", 404);
          await env.DB.prepare("INSERT INTO audit(id, ts, actor, what, action, member_id, detail) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM audit), now(), ?, 'att_contact', 'att_contact', ?, ?)").bind(sess.name || "?", mid, String(b.note || "تم التواصل")).run();
          return json({ ok: true, member_id: mid });
        }
        // النِسب وسلسلة الغياب من rel_attendance بس، ومرتبة بتاريخ الاجتماع (مش بمعرّف الصف).
        const isP = (st) => ["present", "\u062D\u0636\u0631", "P"].indexOf(String(st)) >= 0;
        const attRows = (await env.DB.prepare("SELECT a.member_id, a.meeting_date, a.status, m.sector, m.status AS mstatus FROM rel_attendance a LEFT JOIN members m ON m.id = a.member_id ORDER BY a.meeting_date DESC, a.id DESC").all()).results || [];
        const day = (v) => {
          if (v == null || v === "") return "";
          if (v instanceof Date) { const p2 = (n) => String(n).padStart(2, "0"); return v.getFullYear() + "-" + p2(v.getMonth() + 1) + "-" + p2(v.getDate()); }
          const m2 = String(v).match(/^\d{4}-\d{2}-\d{2}/);
          return m2 ? m2[0] : String(v).slice(0, 10);
        };
        const secDates = {};
        attRows.forEach((a) => { const sc0 = String(a.sector || ""); (secDates[sc0] = secDates[sc0] || new Set()).add(day(a.meeting_date)); });
        const dates = Array.from(new Set(attRows.map((a) => day(a.meeting_date)))).filter(Boolean).sort().reverse().slice(0, 12);
        const byM = {};
        attRows.forEach((a) => { (byM[a.member_id] = byM[a.member_id] || []).push(a); });
        const contacts = (await env.DB.prepare("SELECT member_id, MAX(ts) AS last FROM audit WHERE action = 'att_contact' GROUP BY member_id").all()).results || [];
        const cMap = {};
        contacts.forEach((c) => { cMap[c.member_id] = c.last; });
        const streak = [];
        const secAgg = {};
        Object.keys(byM).forEach((k) => {
          const list = byM[k].slice().sort((a, b) => day(b.meeting_date).localeCompare(day(a.meeting_date)));
          const sc0 = String((list[0] || {}).sector || "");
          const total = secDates[sc0] ? secDates[sc0].size : 0;
          const present = list.filter((a) => isP(a.status)).length;
          const ag = (secAgg[sc0] = secAgg[sc0] || { present: 0, rows: 0 });
          ag.present += present; ag.rows += list.length;
          let run = 0;
          for (const a of list) { if (isP(a.status)) break; run++; }
          if (run > 0) streak.push({ member_id: Number(k), run, last: list[0] ? day(list[0].meeting_date) : "",
            present, total, rate: total ? Math.round(present / total * 100) : null });
        });
        const rates = {};
        Object.keys(secAgg).forEach((sc0) => { const a = secAgg[sc0]; rates[sc0] = { present: a.present, rows: a.rows, pct: a.rows ? Math.round(a.present / a.rows * 100) : null }; });
        const flagged = streak.filter((x) => x.run >= limit);
        const ids = flagged.slice(0, 40).map((x) => x.member_id);
        let people = [];
        if (ids.length) {
          const qs = ids.map(() => "?").join(",");
          people = (await env.DB.prepare(`SELECT id, name, sector, roster_no, status FROM members WHERE id IN (${qs})`).bind(...ids).all()).results || [];
        }
        const pMap = {};
        people.forEach((p) => { pMap[p.id] = p; });
        const rows = flagged.slice(0, 40).map((x) => Object.assign({}, x, pMap[x.member_id] || {}, { key: pMap[x.member_id] ? String(pMap[x.member_id].sector || "") + "|" + String(pMap[x.member_id].roster_no == null ? "" : pMap[x.member_id].roster_no) : "", contacted: cMap[x.member_id] || "" }))
          .filter((r) => memberStatusOf(r) === "\u0646\u0634\u0637" || SI.absence);
        return json({ limit, meetings: dates, flagged: rows, streaks: streak.length, attendance_rows: attRows.length, rates, all_streaks: streak });
      }

    if (p === "/api/accounts") {
      if (!canAccounts(sess)) return json({ error: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0644\u0644\u0623\u062F\u0645\u0646 \u0628\u0633", need: "accounts", code: 403 }, 403);
      const accounts = await kvJson(env, "accounts", []);
      if (req.method === "GET") return json({ accounts: accounts.map((a) => ({ id: a.id, user: a.user, name: a.name, roleId: a.roleId, memberKey: a.memberKey || "", active: a.active !== false, status: a.status || "active", perms: a.perms || {}, created: a.created || "", nid: a.nid || "", phone: a.phone || "", sector: a.sector || "", stage: a.stage || "", note: a.note || "", roleReq: a.roleReq || "", source: a.source || "" })), can_reset: resetCanEdit(sess) });
      const b = await req.json().catch(() => ({}));
      const op = String(b.op || "");
      if (op === "add") {
        const user = String(b.user || "").trim().slice(0, 40);
        const name = String(b.name || "").trim().slice(0, 60);
        const pass = String(b.pass || "");
        const roleId = String(b.roleId || "").slice(0, 40);
        if (roleId) {
          const stR = await kvJson(env, "settings", {});
          if (!(stR.roles || []).some((r) => r.id === roleId)) return bad("\u0627\u0644\u062F\u0648\u0631 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F \u2014 \u0627\u062E\u062A\u0627\u0631 \u062F\u0648\u0631 \u0645\u0646 \u0627\u0644\u0642\u0627\u064A\u0645\u0629");
        }
        if (!user || !name || pass.length < 8) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0633\u0645 \u0648\u0645\u0633\u062A\u062E\u062F\u0645 \u0648\u0643\u0644\u0645\u0629 \u0633\u0631 \u0668 \u062D\u0631\u0648\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644");
        if (accounts.some((a) => a.user === user)) return bad("\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0633\u062A\u0639\u0645\u0644");
        const salt = randHex(16);
        const hash = await hashPass(pass, salt);
        const acc = { id: "u" + Date.now(), user, name, roleId, salt, hash, perms: b.perms || {}, active: true, created: (/* @__PURE__ */ new Date()).toISOString() };

        acc.sector = String(b.sector || "").slice(0, 40);
        acc.stage = String(b.stage || "").slice(0, 40);
        acc.memberKey = String(b.memberKey || "").slice(0, 120);        accounts.push(acc);
        await kvPut(env, "accounts", accounts);
        await accSetOverride(env, user, "active");
        await logEdit(env, { who: sess.name, what: "\u0625\u0646\u0634\u0627\u0621 \u062D\u0633\u0627\u0628", target: user, field: "\u0627\u0644\u062F\u0648\u0631", before: "", after: roleId });
        return json({ ok: true, account: { id: acc.id, user, name, roleId } });
      }
      const id = String(b.id || "");
      const i2 = accounts.findIndex((a) => a.id === id);
      if (i2 < 0) return bad("\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
      if (op === "del") {
        const delUser = accounts[i2].user;
        accounts.splice(i2, 1);
        await kvPut(env, "accounts", accounts);
        await accSetOverride(env, delUser, "deleted");
        await logEdit(env, { who: sess.name, what: "\u062D\u0630\u0641 \u062D\u0633\u0627\u0628", target: delUser, field: "", before: id, after: "" });
        return json({ ok: true });
      }
      if (op === "pass") {
        // كلمة السر مابقتش تتغير بالإيد من الشاشة: الطريق الوحيد كلمة سر مؤقتة
        if (!resetCanEdit(sess)) return json({ error: "محتاج صلاحية «كلمة سر مؤقتة»", need: "resets", code: 403 }, 403);
        return bad("كلمة السر بتتغير بكلمة سر مؤقتة بس — أصدر واحدة وابعتها للشخص");
      }
      if (op === "scope") {
        accounts[i2].sector = String(b.sector || "").slice(0, 40);
        accounts[i2].stage = String(b.stage || "").slice(0, 40);
        await kvPut(env, "accounts", accounts);
        await logEdit(env, { who: sess.name, what: "تحديد نطاق حساب", target: accounts[i2].user, field: "القطاع", before: "", after: accounts[i2].sector + (accounts[i2].stage ? " / " + accounts[i2].stage : "") });
        return json({ ok: true, sector: accounts[i2].sector, stage: accounts[i2].stage });
      }
      if (op === "member") {
        /* الفرد المرتبط: الحساب بيتقفل على كارت فرد واحد */
        const wantK = String(b.memberKey || "").trim().slice(0, 120);
        let setK = "";
        if (wantK) {
          const docA = await docLoad(env);
          const hitA = docA.members.find((x) => String(x.k || "") === wantK || String(x.id) === wantK);
          if (!hitA) return json({ error: "مفيش فرد بالمعرّف ده", code: 404 }, 404);
          setK = String(hitA.k || "");
        }
        const beforeM = String(accounts[i2].memberKey || "");
        accounts[i2].memberKey = setK;
        await kvPut(env, "accounts", accounts);
        await logEdit(env, { who: sess.name, what: "ربط حساب بفرد", target: accounts[i2].user, field: "الفرد المرتبط", before: beforeM, after: setK });
        return json({ ok: true, memberKey: setK });
      }
      if (op === "perms") {
        const src = b.perms && typeof b.perms === "object" ? b.perms : {};
        const clean = {};
        /* كل القدرات المعروفة قابلة للمنح — القايمة القديمة كانت ١٠ بس، فقدرات زي «اعتماد رجوع العهدة»
           والسجل وكلمة السر المؤقتة مكانش ينفع تمنحها لأي حد. */
        KNOWN_ACTS.forEach((a) => {
          const v = src[a];
          if (v === "none" || v === "view" || v === "edit") clean[a] = v;
        });
        const beforeP = JSON.stringify(accounts[i2].perms || {});
        accounts[i2].perms = clean;
        await kvPut(env, "accounts", accounts);
        await logEdit(env, { who: sess.name, what: "تعديل صلاحيات حساب", target: accounts[i2].user, field: "الصلاحيات", before: beforeP, after: JSON.stringify(clean) });
        return json({ ok: true, perms: clean });
      }
      if (op === "role") {
        const roleNew = String(b.roleId || "").slice(0, 40);
        // D-16: ممنوع مسح دور صامت — الطلب من غير دور أو بدور مش موجود يترفض والدور الحالي يفضل زي ما هو
        if (!roleNew) return json({ error: "\u0644\u0627\u0632\u0645 \u062A\u062E\u062A\u0627\u0631 \u0627\u0644\u062F\u0648\u0631 \u2014 \u0645\u0645\u0646\u0648\u0639 \u0645\u0633\u062D \u0627\u0644\u062F\u0648\u0631 \u0645\u0646 \u063A\u064A\u0631 \u0627\u062E\u062A\u064A\u0627\u0631", field: "roleId", code: 400 }, 400);
        if (roleNew) {
          const stR2 = await kvJson(env, "settings", {});
          if (!(stR2.roles || []).some((r) => r.id === roleNew)) return bad("\u0627\u0644\u062F\u0648\u0631 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F \u2014 \u0627\u062E\u062A\u0627\u0631 \u062F\u0648\u0631 \u0645\u0646 \u0627\u0644\u0642\u0627\u064A\u0645\u0629");
        }
        accounts[i2].roleId = roleNew;
        await kvPut(env, "accounts", accounts);
        await logEdit(env, { who: sess.name, what: "\u062A\u063A\u064A\u064A\u0631 \u062F\u0648\u0631 \u062D\u0633\u0627\u0628", target: accounts[i2].user, field: "\u0627\u0644\u062F\u0648\u0631", before: "", after: accounts[i2].roleId });
        return json({ ok: true });
      }
      if (op === "approve") {
        accounts[i2].active = true;
        accounts[i2].status = "active";
        await kvPut(env, "accounts", accounts);
        await accSetOverride(env, accounts[i2].user, "active");
        await logEdit(env, { who: sess.name, what: "\u062A\u0641\u0639\u064A\u0644 \u062D\u0633\u0627\u0628", target: accounts[i2].user, field: "\u0627\u0644\u062D\u0627\u0644\u0629", before: "pending", after: "active" });
        return json({ ok: true });
      }
      if (op === "pending") {
        accounts[i2].active = false;
        accounts[i2].status = "pending";
        await kvPut(env, "accounts", accounts);
        await accSetOverride(env, accounts[i2].user, "pending");
        await logEdit(env, { who: sess.name, what: "\u0625\u0631\u062C\u0627\u0639 \u062D\u0633\u0627\u0628 \u0644\u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629 (\u062A\u0635\u062D\u064A\u062D \u062E\u0637\u0623 \u0641\u062D\u0635: \u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u062A\u0641\u0639\u0651\u0644 \u0628\u0627\u0644\u063A\u0644\u0637 \u0648\u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0625\u0631\u062C\u0627\u0639\u0647 \u0644\u062D\u0627\u0644\u062A\u0647 \u0627\u0644\u0623\u0635\u0644\u064A\u0629)", target: accounts[i2].user, field: "\u0627\u0644\u062D\u0627\u0644\u0629", before: "active", after: "pending" });
        return json({ ok: true });
      }
      if (op === "reject") {
        const u2 = accounts[i2].user;
        accounts.splice(i2, 1);
        await kvPut(env, "accounts", accounts);
        await accSetOverride(env, u2, "deleted");
        await logEdit(env, { who: sess.name, what: "\u0631\u0641\u0636 \u062D\u0633\u0627\u0628", target: u2, field: "\u0627\u0644\u062D\u0627\u0644\u0629", before: "pending", after: "\u0645\u062D\u0630\u0648\u0641" });
        return json({ ok: true });
      }
      if (op === "active") {
        accounts[i2].active = b.active !== false;
        await kvPut(env, "accounts", accounts);
        await accSetOverride(env, accounts[i2].user, b.active !== false ? "active" : "off");
        await logEdit(env, { who: sess.name, what: b.active !== false ? "\u062A\u0641\u0639\u064A\u0644 \u062D\u0633\u0627\u0628" : "\u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628", target: accounts[i2].user, field: "", before: "", after: "" });
        return json({ ok: true });
      }
      return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
    }
    {
      const isW = req.method !== "GET";
      // ملفات الواجهة الثابتة (HTML/CSS/JS/صور) مش بيانات: البوابة بتتحكم في الـAPI بس.
      // من غير الاستثناء ده أي دور من غير «view» مبيقدرش يحمّل الواجهة أصلاً — كان بياخد 403 على members.js
      // قبل ما يشوف أي رسالة. الصلاحيات على البيانات نفسها زي ما هي في الـAPI.
      const isAssetPath = !p.startsWith("/api/") && (p === "/" || /\.(js|css|html|png|jpe?g|svg|ico|webmanifest|woff2?)$/i.test(p));
      if (!isAssetPath) {
        const g0 = actFor(p, req.method, sess);
        let act = g0.act, writeNeedsEdit = g0.writeNeedsEdit;
        if (act && !canSee(sess, act)) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \xAB" + act + "\xBB", need: act, code: 403 }, 403);
        if (writeNeedsEdit && !canWrite(sess, act)) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u062A\u0639\u062F\u064A\u0644 \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644 \u0639\u0644\u0649 \xAB" + act + "\xBB", need: act, code: 403 }, 403);
      }
    }
    if (!p.startsWith("/api/")) {
      // أي مسار مش أصل حقيقي بيرجع 404 حقيقي — قبل كده كان بيرمي استثناء 1101
      const NF = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>مش موجود</title></head><body style="font-family:system-ui;padding:32px;text-align:center"><h2>الصفحة دي مش موجودة</h2><p><a href="/">ارجع للبرنامج</a></p></body></html>';
      try {
        const r = await env.ASSETS.fetch(req);
        if (r && r.status !== 404) return r;
      } catch (e) {
      }
      return new Response(NF, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    try {
      if (p === "/api/data") {
        await loadStatusFlags(env);
        const raw = await env.SCOUT_KV.get("real_data");
        if (!raw) return bad("\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
        if (sess.kind === "master") return new Response(raw, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, private" } });
        const d = JSON.parse(raw);
        const ph = canSee(sess, "nid");
        const hl = canSee(sess, "health");
        const pd = canSee(sess, "paid");
        const dsc = scopeSectorOf(sess);
        d.rows = (d.rows || []).map((r) => stripRow(sess, r)).filter((r) => !dsc || String(r.s || r.sector || "") === dsc);
        d.filtered = { phones: !ph, health: !hl, paid: !pd };
        return json(d);
      }
      if (p === "/api/health") {
        const hTbl = String((env && env.DATA_MODE) || "kv").toLowerCase() === "tables";
        let hDoc = null;
        try { hDoc = await dataDoc(env); } catch (e) { hDoc = null; }
        /* ٨.٢.١: فحص صحة أوسع — القاعدة والمخزن وآخر نسخة احتياطية، وحالة واحدة مفهومة */
        let dbOk = false;
        let kvOk = false;
        let writeOk = false;
        let backupAgeH = null;
        let bcount = 0;
        /* الفحص بيقيس المخزن اللي البرنامج شغال عليه فعلاً:
           وضع الجداول = جدول members · وضع المستند = المستند نفسه.
           الفحص القديم كان بيطلب جدول members في الحالتين، فكان بيرجع down على وضع kv. */
        if (hTbl) {
          try {
            const rH = await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first();
            dbOk = !!rH;
          } catch (e) { dbOk = false; }
        } else {
          dbOk = !!(hDoc && Array.isArray(hDoc.members));
        }
        try {
          const rawH = await env.SCOUT_KV.get("backups");
          kvOk = true;
          const blH = rawH ? JSON.parse(rawH) : [];
          bcount = blH.length;
          const lastH = blH.length ? blH[blH.length - 1] : null;
          if (lastH && lastH.ts) backupAgeH = Math.round((Date.now() - new Date(lastH.ts).getTime()) / 36e5);
        } catch (e) { kvOk = false; }
        /* قراءة وكتابة حقيقية على المخزن — مفتاح واحد بيتكتب فوق نفسه */
        try {
          const pingH = "ok:" + Date.now();
          await env.SCOUT_KV.put("health:ping", pingH);
          const backH = await env.SCOUT_KV.get("health:ping");
          writeOk = backH === pingH;
        } catch (e) { writeOk = false; }
        const backupOk = backupAgeH != null && backupAgeH <= 36;
        const status = !dbOk || !kvOk || !writeOk ? "down" : backupOk && hDoc ? "ok" : "degraded";
        return json({
          ok: !!hDoc,
          status,
          db: dbOk,
          kv: kvOk,
          write: writeOk,
          store: hTbl ? "tables" : "kv",
          backup_age_hours: backupAgeH,
          backups: bcount,
          backup_ok: backupOk,
          members: hDoc ? hDoc.members.filter(function (m) { return memberStatusOf(m) !== "\u0645\u062D\u0630\u0648\u0641"; }).length : 0,
          src: hTbl ? "tables" : "kv-doc",
          mode: hTbl ? "tables" : "kv",
          at: hDoc ? hDoc.updated_at : "",
          ts: (/* @__PURE__ */ new Date()).toISOString()
        }, status === "down" ? 503 : 200);
      }
      if (p === "/api/summary") {
        await loadStatusFlags(env);
        const rows = await env.DB.prepare(
          `SELECT m.sector, COUNT(*) AS n, SUM(${MONEY_EXPR("m")}) AS paid, SUM(${MONEY_LEFT("m")}) AS left_amt, SUM(${REQ_EXPR("m")}) AS req, SUM(m.req) AS req_sheet, SUM(CASE WHEN ${MONEY_EXPR("m")} > 0 THEN 1 ELSE 0 END) AS paid_n FROM members m GROUP BY m.sector ORDER BY n DESC`
        ).all();
        const t = await env.DB.prepare(`SELECT COUNT(*) AS n, SUM(${MONEY_EXPR("m")}) AS paid, SUM(${MONEY_LEFT("m")}) AS left_amt, SUM(${REQ_EXPR("m")}) AS req, SUM(m.req) AS req_sheet, SUM(CASE WHEN ${MONEY_EXPR("m")} > 0 THEN 1 ELSE 0 END) AS paid_n, SUM(CASE WHEN m.health <> "" THEN 1 ELSE 0 END) AS health_n, SUM(CASE WHEN m.has_sib LIKE "Y%" THEN 1 ELSE 0 END) AS sib_n FROM members m`).first();
        const a = await env.DB.prepare("SELECT COUNT(*) AS n FROM audit").first();
        const secs = rows.results || [];
        const tot = t || {};
        if (!canSee(sess, "paid")) {
          const strip = /* @__PURE__ */ __name((o) => {
            const c = Object.assign({}, o);
            ["paid", "left_amt", "req", "paid_n"].forEach((k) => {
              delete c[k];
            });
            return c;
          }, "strip");
          return json({ sectors: secs.map(strip), totals: strip(tot), edits: a ? a.n : 0, moneyHidden: true });
        }
        return json({ sectors: secs, totals: tot, edits: a ? a.n : 0 });
      }
      if (p === "/api/graph") {
        const gG = await mapGraph(env);
        const cntG = gG.counts || {};
        const nodes = gG.nodes.map((n) => ({ id: n.id, n: cntG[n.id] == null ? null : cntG[n.id] }));
        const edges = gG.edges;
        const chains = gG.chains;
        const tbls = nodes.map((n) => n.id);
        return json({ nodes, edges, chains, tables: tbls.length, at: (/* @__PURE__ */ new Date()).toISOString(), src: "doc" });
      }
      if (p === "/api/fees") {
        if (!sess || sess.kind === "public") return json({ error: "\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u062F\u062E\u0648\u0644", code: 401 }, 401);
        if (req.method === "GET") {
          const u2 = new URL(req.url);
          const mId = Number(u2.searchParams.get("member") || 0);
          const cats = (await env.DB.prepare("SELECT id, name, active, sort FROM lk_fee_cat ORDER BY sort, id").all()).results || [];
          const prices = (await env.DB.prepare("SELECT cat_id, year_label, price FROM lk_fee_price").all()).results || [];
          const years = [...new Set(prices.map((x2) => x2.year_label))].sort();
          const year = String(u2.searchParams.get("year") || (years.length ? years[years.length - 1] : ""));
          const cnt = (await env.DB.prepare("SELECT fee_cat_id AS c, COUNT(*) AS n FROM members GROUP BY fee_cat_id").all()).results || [];
          const byCat = {};
          let noCat = 0;
          cnt.forEach((r) => {
            if (r.c == null) noCat = r.n;
            else byCat[r.c] = r.n;
          });
          const tot = await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first();
          const out = { year, years, cats: cats.map((c) => {
            const pr = prices.find((x2) => x2.cat_id === c.id && x2.year_label === year);
            return { id: c.id, name: c.name, active: !!c.active, price: pr ? pr.price : null, members: byCat[c.id] || 0 };
          }), no_cat: noCat, members: tot ? tot.n : 0, src: "d1" };
          if (u2.searchParams.get("summary") === "1") {
            const latest = years.length ? years[years.length - 1] : "";
            const ft = latest ? await env.DB.prepare("SELECT COUNT(*) AS n, SUM(p.price) AS total FROM members m JOIN lk_fee_price p ON p.cat_id = m.fee_cat_id AND p.year_label = ?").bind(latest).first() : null;
            const camp = await env.DB.prepare("SELECT SUM(" + CAMP_REQ("m") + ") AS total, SUM(CASE WHEN " + CAMP_REQ("m") + " > 0 THEN 1 ELSE 0 END) AS n, COUNT(*) AS all_n FROM members m").first();
            out.summary = {
              fee_year: latest,
              fee_members: ft ? ft.n || 0 : 0,
              fee_total: ft && ft.n ? ft.total || 0 : null,
              fee_missing: (tot ? tot.n : 0) - (ft ? ft.n || 0 : 0),
              camp_total: camp ? camp.total || 0 : 0,
              camp_members: camp ? camp.n || 0 : 0,
              members_all: camp ? camp.all_n || 0 : 0,
              active: ft && ft.n ? "fee" : "camp"
            };
          }
          if (mId) {
            const m = await env.DB.prepare("SELECT id, name, fee_cat_id FROM members WHERE id = ?").bind(mId).first();
            if (m) {
              const cat2 = cats.find((c) => c.id === m.fee_cat_id) || null;
              const pr = prices.find((x2) => x2.cat_id === m.fee_cat_id && x2.year_label === year) || null;
              out.member = { id: m.id, cat: cat2 ? cat2.name : null, cat_active: cat2 ? !!cat2.active : false, price: pr ? pr.price : null, has_fee: !!(cat2 && pr), year };
            }
          }
          return json(out);
        }
        const b = await req.json().catch(() => ({}));
        const who = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        const nowTs = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "nowTs");
        if (b.op === "add") {
          const name = String(b.name || "").trim().slice(0, 40);
          if (!name) return bad("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0641\u0626\u0629");
          const dup = await env.DB.prepare("SELECT id FROM lk_fee_cat WHERE name = ?").bind(name).first();
          if (dup) return bad("\u0641\u064A\u0647 \u0641\u0626\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u0627\u0633\u0645");
          const r = await env.DB.prepare("INSERT INTO lk_fee_cat(name, active, sort, created_at) VALUES(?,1,?,?)").bind(name, Date.now() % 1e5, nowTs()).run();
          await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(nowTs(), who, "\u0625\u0636\u0627\u0641\u0629 \u0641\u0626\u0629 \u0633\u0639\u0631", null, name).run();
          await logEdit(env, { who, what: "\u0625\u0636\u0627\u0641\u0629 \u0641\u0626\u0629 \u0633\u0639\u0631", target: name, field: "\u0627\u0644\u0641\u0626\u0629", before: "", after: name });
          return json({ ok: true, id: r.meta ? r.meta.last_row_id : null });
        }
        const id = Number(b.id || 0);
        const cat = id ? await env.DB.prepare("SELECT * FROM lk_fee_cat WHERE id = ?").bind(id).first() : null;
        if (!cat) return bad("\u0627\u0644\u0641\u0626\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
        if (b.op === "rename") {
          const name = String(b.name || "").trim().slice(0, 40);
          if (!name) return bad("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0641\u0626\u0629");
          await env.DB.prepare("UPDATE lk_fee_cat SET name = ? WHERE id = ?").bind(name, id).run();
          await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(nowTs(), who, "\u062A\u0639\u062F\u064A\u0644 \u0627\u0633\u0645 \u0641\u0626\u0629", null, cat.name + " \u2192 " + name).run();
          await logEdit(env, { who, what: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0633\u0645 \u0641\u0626\u0629", target: String(id), field: "\u0627\u0644\u0627\u0633\u0645", before: cat.name, after: name });
          return json({ ok: true });
        }
        if (b.op === "price") {
          const year = String(b.year || "").trim().slice(0, 20);
          const price = Number(b.price);
          if (!year) return bad("\u0627\u0643\u062A\u0628 \u0627\u0644\u0633\u0646\u0629");
          if (!(price >= 0)) return bad("\u0633\u0639\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
          const before = await env.DB.prepare("SELECT price FROM lk_fee_price WHERE cat_id = ? AND year_label = ?").bind(id, year).first();
          await env.DB.prepare("INSERT INTO lk_fee_price(cat_id, year_label, price, updated_at) VALUES(?,?,?,?) ON CONFLICT(cat_id, year_label) DO UPDATE SET price = excluded.price, updated_at = excluded.updated_at").bind(id, year, price, nowTs()).run();
          await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(nowTs(), who, "\u0633\u0639\u0631 \u0641\u0626\u0629", null, cat.name + " \xB7 " + year + ": " + (before ? before.price : "\u0645\u0641\u064A\u0634") + " \u2192 " + price).run();
          await logEdit(env, { who, what: "\u0633\u0639\u0631 \u0641\u0626\u0629", target: cat.name + " \xB7 " + year, field: "\u0627\u0644\u0633\u0639\u0631", before: before ? String(before.price) : "", after: String(price) });
          return json({ ok: true, year, price });
        }
        if (b.op === "toggle") {
          const nv = cat.active ? 0 : 1;
          await env.DB.prepare("UPDATE lk_fee_cat SET active = ? WHERE id = ?").bind(nv, id).run();
          await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(nowTs(), who, nv ? "\u062A\u0641\u0639\u064A\u0644 \u0641\u0626\u0629" : "\u0625\u064A\u0642\u0627\u0641 \u0641\u0626\u0629", null, cat.name).run();
          await logEdit(env, { who, what: nv ? "\u062A\u0641\u0639\u064A\u0644 \u0641\u0626\u0629" : "\u0625\u064A\u0642\u0627\u0641 \u0641\u0626\u0629", target: cat.name, field: "\u0627\u0644\u062D\u0627\u0644\u0629", before: cat.active ? "\u0634\u063A\u0627\u0644\u0629" : "\u0645\u0648\u0642\u0648\u0641\u0629", after: nv ? "\u0634\u063A\u0627\u0644\u0629" : "\u0645\u0648\u0642\u0648\u0641\u0629" });
          return json({ ok: true, active: !!nv });
        }
        return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/counts") {
        await loadStatusFlags(env);
        const t = await env.DB.prepare(`SELECT COUNT(*) AS n, SUM(CASE WHEN (${MONEY_EXPR("m")}) > 0 THEN 1 ELSE 0 END) AS paid_n, SUM(${REQ_EXPR("m")}) AS req, SUM(CASE WHEN ${CAMP_REG("m")} = 0 THEN 1 ELSE 0 END) AS no_reg FROM members m`).first();
        return json({ members: t ? t.n : 0, paid_n: t ? t.paid_n || 0 : 0, req: t ? t.req || 0 : 0, no_reg: t ? t.no_reg || 0 : 0, src: "d1", at: (/* @__PURE__ */ new Date()).toISOString() });
      }
      if (p === "/api/selftest") {
        const t0 = Date.now();
        const r = await runTests(env, { gateOf, stripRow, ruleVal, recordPayment, purgeVoid, isAdminMoney, applyMemberEdit, write: sess.kind === "master" && new URL(req.url).searchParams.get("write") === "1" });
        return json(Object.assign({ ok: r.counts.fail === 0 && r.counts.error === 0, ms: Date.now() - t0, src: "d1" }, r));
      }
      if (p === "/api/report") {
        const uu = new URL(req.url);
        const F = {
          sector: (uu.searchParams.get("sector") || "").trim(),
          group: (uu.searchParams.get("group") || "").trim(),
          stage: (uu.searchParams.get("stage") || "").trim(),
          pay: (uu.searchParams.get("pay") || "").trim(),
          att: (uu.searchParams.get("att") || "").trim()
        };
        const mk = /* @__PURE__ */ __name((before) => {
          const W = [];
          const B = [];
          if (F.sector && before > 1) {
            W.push("m.sector = ?");
            B.push(F.sector);
          }
          if (F.group && before > 2) {
            W.push("m.group_id = ?");
            B.push(Number(F.group) || 0);
          }
          if (F.stage && before > 3) {
            W.push("m.stage = ?");
            B.push(F.stage);
          }
          if (before > 4) {
            if (F.pay === "paid") W.push(`(${MONEY_EXPR("m")}) > 0`);
            if (F.pay === "unpaid") W.push(`(${MONEY_EXPR("m")}) = 0`);
          }
          if (before > 5) {
            if (F.att === "has") W.push("EXISTS (SELECT 1 FROM rel_attendance a WHERE a.member_id = m.id)");
            if (F.att === "none") W.push("NOT EXISTS (SELECT 1 FROM rel_attendance a WHERE a.member_id = m.id)");
          }
          return { sql: W.length ? "WHERE " + W.join(" AND ") : "", b: B };
        }, "mk");
        const run = /* @__PURE__ */ __name(async (before, col) => {
          const q = mk(before);
          const r = await env.DB.prepare(`SELECT ${col} AS k, COUNT(*) AS n FROM members m ${q.sql} GROUP BY ${col} ORDER BY n DESC`).bind(...q.b).all();
          return (r.results || []).map((x2) => ({ k: x2.k, n: x2.n }));
        }, "run");
        const q0 = mk(6);
        const tot = await env.DB.prepare(`SELECT COUNT(*) AS n, SUM(CASE WHEN (${MONEY_EXPR("m")}) > 0 THEN 1 ELSE 0 END) AS paid_n FROM members m ${q0.sql}`).bind(...q0.b).first();
        const base = await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first();
        const sectors = (await run(1, "m.sector")).map((x2) => ({ sector: x2.k, n: x2.n }));
        const stages = (await run(3, "m.stage")).map((x2) => ({ stage: x2.k, n: x2.n }));
        const gq = mk(2);
        const gW = (gq.sql ? gq.sql + " AND " : "WHERE ") + "m.group_id IS NOT NULL";
        const groups = await env.DB.prepare(`SELECT m.group_id AS gid, COUNT(*) AS n FROM members m ${gW} GROUP BY m.group_id ORDER BY n DESC`).bind(...gq.b).all().then((r) => (r.results || []).map((x2) => ({ gid: x2.gid, n: x2.n })));
        const shown = { sector: !!F.sector, group: !!F.group, stage: !!F.stage, pay: !!F.pay && F.pay !== "all", att: !!F.att && F.att !== "all" };
        const out = {
          n: tot ? tot.n : 0,
          base: base ? base.n : 0,
          filters: { sector: F.sector, group: F.group, stage: F.stage, pay: F.pay || "all", att: F.att || "all" },
          applied: Object.keys(shown).filter((k) => shown[k]),
          sectors,
          stages,
          groups,
          rule: "\u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0623\u0639\u062F\u0627\u062F \u0628\u0633 \u2014 \u0645\u0641\u064A\u0634 \u0623\u0633\u0645\u0627\u0621 \u0648\u0644\u0627 \u0623\u0631\u0642\u0627\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0627\u062A \u0641\u064A \u0627\u0644\u0631\u062F",
          src: "d1"
        };
        if (canSee(sess, "paid")) out.paid_n = tot ? tot.paid_n || 0 : 0;
        else out.moneyHidden = true;
        return json(out);
      }
      if (p === "/api/money") {
        const sc = scopeSectorOf(sess);
        if (!canSee(sess, "money") && !canSee(sess, "paid")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0641\u0644\u0648\u0633", need: "money", code: 403 }, 403);
        const u2 = new URL(req.url);
        const one = Number(u2.searchParams.get("member") || 0);
        const byKey = (u2.searchParams.get("key") || "").trim();
        const rule = "\u0627\u0644\u0645\u062F\u0641\u0648\u0639 = \u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0633\u0627\u0631\u064A\u0629 (\u0645\u0635\u062F\u0631 \u0648\u0627\u062D\u062F) \u00B7 \u0642\u064A\u0645\u0629 \u0627\u0644\u0634\u064A\u062A \u062C\u0646\u0628\u0647 \u0644\u0644\u0645\u0642\u0627\u0631\u0646\u0629 \u00B7 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 = \u0645\u0637\u0644\u0648\u0628 \u0627\u0644\u0641\u0631\u062F + \u0633\u0639\u0631 \u0627\u0644\u0645\u0639\u0633\u0643\u0631\u0627\u062A \u0627\u0644\u0645\u0633\u062C\u0644\u0629 \u00B7 \u0627\u0644\u0628\u0627\u0642\u064A = \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u2212 \u0627\u0644\u0645\u062F\u0641\u0648\u0639";
        if (u2.searchParams.get("all")) {
          const rows = await env.DB.prepare(`SELECT m.id, m.sector, m.sheet_row, m.roster_no, m.name, m.stage, ${CAMP_REQ("m")} AS req, m.req AS req_sheet, ${CAMP_REG("m")} AS reg, ${MONEY_EXPR("m")} AS paid, ${MONEY_LEFT("m")} AS left_amt, (SELECT COUNT(*) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0') AS pays_n FROM members m`).all();
          return json({ rows: (rows.results || []).map((r) => ({ id: r.id, key: r.sector + "|" + (r.roster_no == null ? r.sheet_row : r.roster_no), nk: r.sector + "|" + r.name, name: r.name, sector: r.sector, stage: r.stage || "", paid: r.paid, left: r.left_amt, req: r.req, pays: r.pays_n, reg: r.reg, req: r.req, req_sheet: r.req_sheet })).filter((r) => !sc || r.sector === sc), rule, src: "d1" });
        }
        const MEMQ = `SELECT m.id, m.sector, m.name, ${CAMP_REQ("m")} AS req, m.req AS req_sheet, ${CAMP_REG("m")} AS reg, m.paid AS sheet_paid, ${MONEY_EXPR("m")} AS paid, ${MONEY_LEFT("m")} AS left_amt, (SELECT COUNT(*) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0') AS pays_n FROM members m`;
        if (one) {
          const r = await env.DB.prepare(MEMQ + " WHERE m.id = ?").bind(one).first();
          if (!r) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          return json({ member: r, rule, src: "d1" });
        }
        if (byKey) {
          const parts = byKey.split("|");
          const sec = parts[0] || "";
          const rn = Number(parts[1] || 0);
          const r = rn ? await env.DB.prepare(MEMQ + " WHERE m.sector = ? AND m.roster_no = ?").bind(sec, rn).first() : await env.DB.prepare(MEMQ + " WHERE m.sector = ? AND m.name = ?").bind(sec, parts[1] || "").first();
          if (!r) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          return json({ member: r, rule, src: "d1" });
        }
        const secs = await env.DB.prepare(`SELECT m.sector, COUNT(*) AS n, SUM(${MONEY_EXPR("m")}) AS paid, SUM(${MONEY_LEFT("m")}) AS left_amt, SUM(${REQ_EXPR("m")}) AS req, SUM(m.req) AS req_sheet, SUM(CASE WHEN ${MONEY_EXPR("m")} > 0 THEN 1 ELSE 0 END) AS paid_n FROM members m GROUP BY m.sector ORDER BY n DESC`).all();
        const tot = await env.DB.prepare(`SELECT COUNT(*) AS n, SUM(${MONEY_EXPR("m")}) AS paid, SUM(${MONEY_LEFT("m")}) AS left_amt, SUM(${REQ_EXPR("m")}) AS req, SUM(m.req) AS req_sheet, SUM(CASE WHEN ${CAMP_REG("m")} = 0 THEN 1 ELSE 0 END) AS no_reg, SUM(CASE WHEN ${MONEY_EXPR("m")} > 0 THEN 1 ELSE 0 END) AS paid_n FROM members m`).first();
        let recon = null;
        if (u2.searchParams.get("recon")) {
          const both = await env.DB.prepare(`SELECT COUNT(*) AS n FROM members m WHERE m.paid > 0 AND EXISTS (SELECT 1 FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0')`).first();
          const orphanPay = await env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount),0) AS total FROM rel_payment WHERE voided = 0 AND member_id IS NULL`).first();
          const sheetOnly = await env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(m.paid),0) AS total FROM members m WHERE m.paid > 0 AND NOT EXISTS (SELECT 1 FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0')`).first();
          recon = { both_sources: both ? both.n : 0, orphan_payments: orphanPay ? orphanPay.n : 0, orphan_total: orphanPay ? orphanPay.total : 0, sheet_only_people: sheetOnly ? sheetOnly.n : 0, sheet_only_total: sheetOnly ? sheetOnly.total : 0 };
        }
        const sl = (secs.results || []).filter((x) => !sc || x.sector === sc);
        const tt = sc ? (sl[0] || {}) : (tot || {});
        return json({ sectors: sl, totals: tt, recon, rule, src: "d1" });
      }
      if (p === "/api/alarms") {
        if (!canSee(sess, "money") && !canSee(sess, "paid")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0627\u0644\u0643\u0634 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0641\u0644\u0648\u0633", need: "money", code: 403 }, 403);
        const days = Number(await ruleVal(env, "custody_days", 14)) || 14;
        const alarms = [];
        const a1 = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(r.amount),0) AS total FROM rel_payment r WHERE r.voided::text = '0' AND NOT EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id)").first();
        const a1s = await env.DB.prepare("SELECT r.receipt, r.amount FROM rel_payment r WHERE r.voided::text = '0' AND NOT EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id) ORDER BY r.id DESC LIMIT 10").all();
        alarms.push({ code: "pay_no_cash", go: "money", sample: a1s.results || [], title: "\u062F\u0641\u0639\u0629 \u0645\u0633\u062C\u0644\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0642\u064A\u062F \u0641\u064A \u0627\u0644\u062E\u0632\u0646\u0629", count: a1 ? a1.n : 0, total: a1 ? a1.total : 0, hint: "\u0643\u0644 \u062F\u0641\u0639\u0629 \u0633\u0627\u0631\u064A\u0629 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 \u0645\u0639\u0627\u0647\u0627 \u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u064A\u0647\u0627" });
        const a2 = await env.DB.prepare(`SELECT COUNT(*) AS n FROM members m WHERE ${CAMP_REQ("m")} > 0 AND ${MONEY_EXPR("m")} > ${CAMP_REQ("m")}`).first();
        const a2l = await env.DB.prepare(`SELECT m.id, m.name, m.sector, m.roster_no, ${CAMP_REQ("m")} AS req, ${MONEY_EXPR("m")} AS paid FROM members m WHERE ${CAMP_REQ("m")} > 0 AND ${MONEY_EXPR("m")} > ${CAMP_REQ("m")} LIMIT 10`).all();
        alarms.push({ code: "overpaid", go: "card", title: "\u0641\u0631\u062F \u062F\u0641\u0639 \u0623\u0643\u062A\u0631 \u0645\u0646 \u0627\u0644\u0645\u0637\u0644\u0648\u0628", count: a2 ? a2.n : 0, sample: a2l.results || [], hint: "\u0627\u0644\u0645\u062F\u0641\u0648\u0639 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u2014 \u064A\u0627 \u0625\u0645\u0627 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0646\u0627\u0642\u0635 \u064A\u0627 \u0625\u0645\u0627 \u0627\u0644\u062F\u0641\u0639\u0629 \u063A\u0644\u0637" });
        const a8 = await env.DB.prepare(`SELECT COUNT(*) AS n FROM members m WHERE ${MONEY_EXPR("m")} > 0 AND ${REQ_EXPR("m")} = 0`).first();
        const a8l = await env.DB.prepare(`SELECT m.id, m.name, m.sector, m.roster_no, ${MONEY_EXPR("m")} AS paid FROM members m WHERE ${MONEY_EXPR("m")} > 0 AND ${REQ_EXPR("m")} = 0 LIMIT 10`).all();
        alarms.push({ code: "pay_no_req", go: "card", title: "\u062F\u0641\u0639\u0627\u062A \u0645\u0633\u062C\u0644\u0629 \u0639\u0644\u0649 \u0641\u0631\u062F \u0645\u0646 \u063A\u064A\u0631 \u0645\u0637\u0644\u0648\u0628 \u0645\u0633\u062C\u0651\u0644", count: a8 ? a8.n : 0, sample: a8l.results || [], hint: "\u0627\u0644\u0645\u062F\u0641\u0648\u0639 \u0645\u0648\u062C\u0648\u062F \u0648\u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0635\u0641\u0631 \u2014 \u064A\u0627 \u0625\u0645\u0627 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0646\u0627\u0642\u0635 \u064A\u0627 \u0625\u0645\u0627 \u0627\u0644\u062F\u0641\u0639\u0629 \u0645\u0634 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u062D\u0642" });
        const linked = await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN c.direction = 'in' THEN c.amount ELSE -c.amount END),0) AS net FROM rel_cash c JOIN rel_payment r ON r.id = c.payment_id WHERE r.voided::text = '0'").first();
        const pays = await env.DB.prepare("SELECT COALESCE(SUM(r.amount),0) AS total FROM rel_payment r WHERE r.voided::text = '0' AND EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id)").first();
        const diff = Number(linked && linked.net || 0) - Number(pays && pays.total || 0);
        alarms.push({ code: "cash_mismatch", go: "money", title: "\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u062E\u0632\u0646\u0629 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629 \u0645\u0634 \u0645\u0633\u0627\u0648\u064A\u0629 \u0644\u0644\u062F\u0641\u0639\u0627\u062A", count: diff === 0 ? 0 : 1, diff, hint: "\u0641\u0631\u0642 \u0628\u064A\u0646 \u062D\u0631\u0643\u0627\u062A \u0627\u0644\u062E\u0632\u0646\u0629 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0633\u0627\u0631\u064A\u0629 \u0648\u0645\u062C\u0645\u0648\u0639\u0647\u0627" });
        const vc = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_payment r WHERE r.voided = 1 AND EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id) AND COALESCE((SELECT SUM(CASE WHEN c.direction = 'in' THEN c.amount ELSE -c.amount END) FROM rel_cash c WHERE c.payment_id = r.id),0) <> 0").first();
        const vcs = await env.DB.prepare("SELECT r.receipt, r.amount FROM rel_payment r WHERE r.voided = 1 AND EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id) AND COALESCE((SELECT SUM(CASE WHEN c.direction = 'in' THEN c.amount ELSE -c.amount END) FROM rel_cash c WHERE c.payment_id = r.id),0) <> 0 ORDER BY r.id DESC LIMIT 10").all();
        alarms.push({ code: "voided_with_cash", go: "money", sample: vcs.results || [], title: "\u062F\u0641\u0639\u0629 \u0645\u0644\u063A\u064A\u0629 \u0648\u0644\u0633\u0647 \u0644\u064A\u0647\u0627 \u0642\u064A\u062F \u062E\u0632\u0646\u0629", count: vc ? vc.n : 0, hint: "\u0627\u0644\u0625\u0644\u063A\u0627\u0621 \u0644\u0627\u0632\u0645 \u064A\u0639\u0645\u0644 \u0642\u064A\u062F \u0639\u0643\u0633 \u2014 \u0627\u0644\u0642\u064A\u062F \u0627\u0644\u0642\u062F\u064A\u0645 \u0644\u0633\u0647 \u0645\u0648\u062C\u0648\u062F" });
        const a4 = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_custody WHERE state IN ('\u0639\u0647\u062F\u0629','\u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629') AND ts IS NOT NULL AND datetime(ts) < datetime('now', ?)").bind("-" + days + " days").first();
        alarms.push({ code: "custody_old", go: "store", title: "\u0639\u0647\u062F\u0629 \u0642\u062F\u064A\u0645\u0629 \u0644\u0633\u0647 \u0645\u0627 \u0631\u062C\u0639\u062A\u0634", count: a4 ? a4.n : 0, days, hint: "\u0639\u0647\u062F \u0645\u0641\u062A\u0648\u062D\u0629 \u0623\u0642\u062F\u0645 \u0645\u0646 " + days + " \u064A\u0648\u0645 \u2014 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \xABcustody_days\xBB" });
        const a5 = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_payment WHERE voided = 0 AND member_id IS NULL").first();
        const a5s = await env.DB.prepare("SELECT receipt, amount FROM rel_payment WHERE voided = 0 AND member_id IS NULL ORDER BY id DESC LIMIT 10").all();
        alarms.push({ code: "pay_no_member", go: "money", sample: a5s.results || [], title: "\u062F\u0641\u0639\u0629 \u0645\u0646 \u063A\u064A\u0631 \u0641\u0631\u062F \u0645\u0631\u0628\u0648\u0637", count: a5 ? a5.n : 0, hint: "\u062F\u0641\u0639\u0629 \u0633\u0627\u0631\u064A\u0629 \u0645\u0634 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0639\u0636\u0648 \u2014 \u0627\u0644\u0627\u0633\u0645 \u0645\u0634 \u0645\u0637\u0627\u0628\u0642 \u0644\u0623\u064A \u0641\u0631\u062F" });
        const bad2 = alarms.filter((x2) => x2.count > 0).length;
        return json({ ok: bad2 === 0, count: bad2, alarms, rules: { custody_days: days }, checked_at: (/* @__PURE__ */ new Date()).toISOString(), src: "d1" });
      }
      if (p === "/api/members") {
        const sc = scopeSectorOf(sess);
        const q = (u.searchParams.get("q") || "").trim();
        if (sess.memberKey) return json({ error: "ممنوع — حسابك بيشوف بروفايله هو بس", need: "profile", code: 403 }, 403);
        const sec = (u.searchParams.get("sector") || "").trim();
        const lim = Math.min(parseInt(u.searchParams.get("limit") || "60", 10) || 60, 300);
        const off = Math.max(parseInt(u.searchParams.get("offset") || "0", 10) || 0, 0);
        let w = [], b = [];
        if (q) {
          w.push("(name LIKE ? OR phone1 LIKE ? OR phone2 LIKE ?)");
          b.push("%" + q + "%", "%" + q + "%", "%" + q + "%");
        }
        if (sec) {
          w.push("sector = ?");
          b.push(sec);
        }
        const where = w.length ? " WHERE " + w.join(" AND ") : "";
        const cnt = await env.DB.prepare("SELECT COUNT(*) AS n FROM members" + where).bind(...b).first();
        const rows = await env.DB.prepare("SELECT * FROM members" + where + " ORDER BY sector, num LIMIT ? OFFSET ?").bind(...b, lim, off).all();
        return json({ total: cnt ? cnt.n : 0, rows: rows.results || [] });
      }
      if (p === "/api/card" && req.method === "GET") {
        const ckk = String(u.searchParams.get("key") || "");
        let cid = parseInt(u.searchParams.get("id") || "0", 10);
        if (!cid && ckk) {
          const csec = ckk.split("|")[0];
          const crest = Number(ckk.split("|")[1] || 0);
          let cmm = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND roster_no = ? LIMIT 1").bind(csec, crest).first();
          if (!cmm) cmm = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND sheet_row = ? LIMIT 1").bind(csec, crest).first();
          cid = cmm ? cmm.id : 0;
        }
        if (!cid) return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
        /* صاحب الكارت: الحساب المرتبط بفرد بيشوف كارته هو بس */
        if (sess.memberKey) {
          const mkC = await env.DB.prepare("SELECT k FROM members WHERE id = ?").bind(cid).first();
          if (!mkC || String(mkC.k || "") !== String(sess.memberKey)) return json({ error: "ممنوع — ده مش كارته", code: 403 }, 403);
        }
        const CK = "card:v2:" + cid;
        let card = null;
        try { card = await kvJson(env, CK, null); } catch (e) { card = null; }
        if (!card || !card.member || !card.member.id) {
          const m = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(cid).first();
          if (!m) return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          let pays = [];
          try {
            const pr = await env.DB.prepare("SELECT id, receipt, amount, ts, kind FROM rel_payment WHERE member_id = ? AND voided = 0 ORDER BY id DESC LIMIT 12").bind(cid).all();
            pays = pr.results || [];
          } catch (e) {
            pays = [];
          }
          let paySum = 0;
          try {
            const ps = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM rel_payment WHERE member_id = ? AND voided = 0").bind(cid).first();
            paySum = ps ? Number(ps.s || 0) : 0;
          } catch (e) {
            paySum = 0;
          }
          let camp = null;
          try {
            camp = await env.DB.prepare("SELECT r.*, c.name AS camp_name, c.price AS camp_price FROM rel_camp_reg r LEFT JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = ? ORDER BY r.id DESC LIMIT 1").bind(cid).first();
          } catch (e) {
            camp = null;
          }
          let att = null;
          try {
            const a = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN status IN ('present','\u062D\u0636\u0631','P') THEN 1 ELSE 0 END) AS p FROM rel_attendance WHERE member_id = ?").bind(cid).first();
            att = a ? { total: Number(a.n || 0), present: Number(a.p || 0) } : null;
          } catch (e) {
            att = null;
          }
          let log = [];
          try {
            const lg = await env.DB.prepare("SELECT id, ts, who, what, field, before, after FROM audit WHERE member_id = ? ORDER BY id DESC LIMIT 10").bind(cid).all();
            log = lg.results || [];
          } catch (e) {
            log = [];
          }
          let money = null;
          try {
            const mm = await env.DB.prepare(`SELECT ${MONEY_EXPR("m")} AS paid, ${REQ_EXPR("m")} AS req, ${MONEY_LEFT("m")} AS left_amt, m.paid AS sheet_paid FROM members m WHERE m.id = ?`).bind(cid).first();
            if (mm) money = { paid: Number(mm.paid || 0), req: Number(mm.req || 0), left: Number(mm.left_amt || 0), sheet_paid: Number(mm.sheet_paid || 0), pay_sum: paySum, mode: PAID_MODE, diff: Number(mm.paid || 0) - Number(mm.sheet_paid || 0) };
          } catch (e) {
            money = null;
          }
          let attList = [];
          try {
            const al = await env.DB.prepare("SELECT a.meeting_date, a.status, me.name AS mname FROM rel_attendance a LEFT JOIN lk_meeting me ON me.id = a.meeting_id WHERE a.member_id = ? ORDER BY a.meeting_date DESC LIMIT 24").bind(cid).all();
            attList = (al.results || []).map((x) => ({ date: String(x.meeting_date || "").slice(0, 10), event: x.mname || "اجتماع", status: (["present", "\u062D\u0636\u0631", "P"].indexOf(String(x.status)) >= 0) ? "حضر" : "غاب" }));
          } catch (e) {}
          let custodyList = [];
          try {
            const cl = await env.DB.prepare("SELECT c.id, c.qty, c.ts, c.return_ts, c.state, c.expected_return, i.name AS iname FROM rel_custody c LEFT JOIN lk_item i ON i.id = c.item_id WHERE c.member_id = ? ORDER BY c.id DESC LIMIT 24").bind(cid).all();
            custodyList = (cl.results || []).map((x) => ({ id: Number(x.id), item: x.iname || "", qty: Number(x.qty || 0), out_date: x.ts ? String(x.ts).slice(0, 10) : "", expected_return: x.expected_return ? String(x.expected_return).slice(0, 10) : "", state: (x.return_ts || String(x.state || "").indexOf("رجوع") >= 0) ? "مرتجع" : "معاه" }));
          } catch (e) {}
          card = { member: m, money, pays, paySum, camp, att, att_list: attList, custody_list: custodyList, audit: log, at: (/* @__PURE__ */ new Date()).toISOString() };
          card.can_edit = canWrite(sess, "edit");
          card.me_member = String(sess.memberKey || "");
          try {
            await env.SCOUT_KV.put(CK, JSON.stringify(card), { expirationTtl: 120 });
          } catch (e) {
          }
        }
        const csc = scopeSectorOf(sess);
        if (csc && card && card.member && String(card.member.sector || "") !== csc) return bad("ممنوع — الفرد ده بره قطاعك", 403);
        const out = JSON.parse(JSON.stringify(card));
        if (!canSee(sess, "paid")) delete out.member.paid;
        if (!canSee(sess, "nid")) delete out.member.nid;
        if (!canSee(sess, "health")) delete out.member.health;
        if (!canSee(sess, "money")) {
          delete out.pays;
          delete out.paySum;
          delete out.money;
        }
        /* D-004: المنصب حقل مضاف جوه رد الكارت نفسه — قراءة واحدة على rel_position،
           عشان الكارت يرسمه من أول رسمة بدل حقن بعد الرسم (كان بيتمسح مع إعادة الرسم).
           مفيش أي حقل قديم بيتغير أو بيتشال. */
        try {
          const rpP = await env.DB.prepare(
            "SELECT p.id, p.label, p.member_id, t.name AS title_name, d.name AS dept_name " +
            "FROM rel_position p LEFT JOIN lk_title t ON t.id = p.title_id LEFT JOIN lk_dept d ON d.id = p.dept_id " +
            "WHERE p.member_id = ? LIMIT 1"
          ).bind(cid).first();
          out.position = rpP ? { id: rpP.id, label: rpP.label || "", title: rpP.title_name || "", dept: rpP.dept_name || "" } : null;
        } catch (e) { out.position = null; }
        out.cached = !!card && !!card.at;
        return json(out);
      }
      if (p === "/api/member" && req.method === "GET") {
        const kk = String(u.searchParams.get("key") || "");
        let id = parseInt(u.searchParams.get("id") || "0", 10);
        if (!id && kk) {
          const sec = kk.split("|")[0];
          const rest = Number(kk.split("|")[1] || 0);
          const mm = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND (roster_no = ? OR sheet_row = ?) LIMIT 1").bind(sec, rest, rest).first();
          id = mm ? mm.id : 0;
        }
        const m = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
        if (!m) return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
        const log = await env.DB.prepare("SELECT * FROM audit WHERE member_id = ? ORDER BY id DESC LIMIT 20").bind(id).all();
        return json({ member: m, audit: log.results || [] });
      }
      if (p === "/api/pay" && req.method === "POST") {
        const body = await req.json().catch(() => ({}));
        const id = parseInt(body.id || 0, 10);
        const amount = Number(body.amount || 0);
        const way = String(body.way || "Cash").slice(0, 20);
        const actor = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        if (!id || !(amount > 0)) return bad("\u0645\u0628\u0644\u063A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
        const m = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
        if (!m) return bad("\u0627\u0644\u0639\u0636\u0648 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
        const slot = !(m.p1 > 0) ? 1 : !(m.p2 > 0) ? 2 : !(m.p3 > 0) ? 3 : 0;
        if (!slot) return bad("\u0627\u0644\u062A\u0644\u0627\u062A\u0629 \u0623\u0642\u0633\u0627\u0637 \u0645\u0644\u064A\u0627\u0646\u064A\u0646 \u2014 \u0645\u062D\u062A\u0627\u062C \u0645\u0648\u0627\u0641\u0642\u0629 \u0627\u0644\u0623\u062F\u0645\u0646");
        const now = /* @__PURE__ */ new Date();
        const dateStr = String(now.getDate()).padStart(2, "0") + "/" + String(now.getMonth() + 1).padStart(2, "0") + "/" + now.getFullYear();
        const slotStmt = env.DB.prepare(`UPDATE members SET p${slot} = ?, p${slot}w = ?, p${slot}d = ? WHERE id = ?`).bind(amount, way, dateStr, id);
        const res = await recordPayment(env, { memberId: id, key: (m.sector || "") + "|" + (m.sheet_row || ""), amount, way, actor, note: "\u0642\u0633\u0637 " + slot + " \xB7 " + amount + " \u062C.\u0645 \xB7 " + way, extra: [slotStmt] });
        if (res.error) return bad(res.error, res.code || 400);
        await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(now.toISOString(), actor, "\u062F\u0641\u0639\u0629", id, `\u0642\u0633\u0637 ${slot} \xB7 ${amount} \u062C.\u0645 \xB7 ${way} \xB7 ${res.receipt}`).run();
        const fresh = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
        return json({ ok: true, member: fresh, receipt: res.receipt, slot, memberId: id });
      }
      if (p === "/api/migrate21" && req.method === "POST") {
        if (!(sess.kind === "master" || String(sess.role || "") === "\u0623\u062F\u0645\u0646")) return json({ error: "\u0623\u062F\u0645\u0646 \u0628\u0633", code: 403 }, 403);
        const rep = { pays: { inserted: [], existed: [], fixed: [], noFk: [] }, cash: { books: [], entries: 0, existed: 0, unresolved: [] }, camp: null, years: { inserted: [], existed: [] } };
        const books = await kvJson(env, "cash", []);
        for (let i2 = 0; i2 < books.length; i2++) {
          const b = books[i2];
          const id = String(b.id || "").slice(0, 40);
          if (!id) continue;
          const ex = await env.DB.prepare("SELECT id FROM cash_book WHERE id = ?").bind(id).first();
          if (ex) rep.cash.existed++;
          else {
            await env.DB.prepare("INSERT INTO cash_book(id,name,kind,sort) VALUES(?,?,?,?)").bind(id, String(b.name || id).slice(0, 60), String(b.kind || "\u0639\u0627\u0645").slice(0, 20), i2 + 1).run();
            rep.cash.books.push(id);
          }
        }
        const ledger = await kvJson(env, "ledger", []);
        for (const x2 of ledger) {
          const receipt = String(x2.receipt || "").slice(0, 40);
          if (!receipt) {
            rep.pays.noFk.push({ receipt: null, why: "\u0628\u062F\u0648\u0646 \u0625\u064A\u0635\u0627\u0644" });
            continue;
          }
          const key = String(x2.key || "").slice(0, 120);
          const sec = key.split("|")[0];
          const rowNo = Number(key.split("|")[1] || 0);
          const nm = String(x2.name || "").trim();
          let mem = null;
          let how = "no-key";
          if (nm) {
            mem = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND name = ? LIMIT 1").bind(sec, nm).first();
            how = mem ? "name" : "name-not-member";
          } else if (rowNo) {
            mem = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND sheet_row = ? LIMIT 1").bind(sec, rowNo).first();
            how = mem ? "row" : "no-row";
          }
          const mid = mem ? mem.id : null;
          const ex = await env.DB.prepare("SELECT id, member_id FROM rel_payment WHERE receipt = ?").bind(receipt).first();
          if (ex) {
            rep.pays.existed.push(receipt);
            if (mid == null && ex.member_id != null) {
              await env.DB.prepare("UPDATE rel_payment SET member_id = NULL WHERE id = ?").bind(ex.id).run();
              rep.pays.fixed.push(receipt);
            }
            continue;
          }
          await env.DB.prepare("INSERT INTO rel_payment(id, member_id, amount, kind, receipt, ts, voided, raw_key, actor, voided_by, voided_ts, extra, extra_reason) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM rel_payment),?,?,?,?,?,?,?,?,?,?,?,?)").bind(mid, Number(x2.amount || 0), String(x2.way || "Cash").slice(0, 20), receipt, x2.ts || null, x2.voided ? 1 : 0, key, String(x2.actor || "\u0623\u062F\u0645\u0646").slice(0, 40), String(x2.voidWho || "") || null, String(x2.voidTs || "") || null, x2.extra ? true : false, String(x2.extra_reason || "").slice(0, 200)).run();
          rep.pays.inserted.push({ receipt, memberId: mid, by: how, amount: x2.amount, voided: !!x2.voided });
          if (mid == null) rep.pays.noFk.push({ receipt, key, why: how });
        }
        for (const b of books) {
          for (const e of b.entries || []) {
            const rawId = String(e.id == null ? "" : e.id);
            if (!rawId) continue;
            const ex = await env.DB.prepare("SELECT id, payment_id FROM rel_cash WHERE raw_id = ?").bind(rawId).first();
            let pid = null;
            if (e.receipt) {
              const pr = await env.DB.prepare("SELECT id FROM rel_payment WHERE receipt = ?").bind(String(e.receipt)).first();
              pid = pr ? pr.id : null;
            }
            if (ex) {
              rep.cash.existed++;
              if (pid != null && ex.payment_id == null) {
                await env.DB.prepare("UPDATE rel_cash SET payment_id = ? WHERE id = ?").bind(pid, ex.id).run();
                rep.cash.relinked = (rep.cash.relinked || 0) + 1;
              }
              continue;
            }
            await env.DB.prepare("INSERT INTO rel_cash(book, entry_date, direction, amount, note, payment_id, raw_id, who) VALUES(?,?,?,?,?,?,?,?)").bind(String(b.id), e.ts || null, e.dir === "out" ? "out" : "in", Number(e.amount || 0), String(e.note || "").slice(0, 120), pid, rawId, String(e.who || "").slice(0, 40)).run();
            rep.cash.entries++;
            if (e.receipt && !pid) rep.cash.unresolved.push({ entry: rawId, receipt: e.receipt });
          }
        }
        const camp = await kvJson(env, "camp", null);
        if (camp) {
          let row = await env.DB.prepare("SELECT * FROM rel_camp WHERE name = '\u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667' LIMIT 1").first();
          if (!row) {
            const cfg = Object.assign({}, camp);
            delete cfg.price;
            delete cfg.days;
            await env.DB.prepare("INSERT INTO rel_camp(name, price, days, config) VALUES('\u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667', ?, ?, ?)").bind(Number(camp.price || 0), Number(camp.days || 5), JSON.stringify(cfg)).run();
            row = await env.DB.prepare("SELECT * FROM rel_camp WHERE name = '\u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667' LIMIT 1").first();
          }
          rep.camp = { id: row.id, price: row.price, days: row.days };
        }
        const yrs = await kvJson(env, "years", { years: [] });
        for (const y of yrs.years || []) {
          const label = String(y.label || "").slice(0, 20);
          if (!label) continue;
          const ex = await env.DB.prepare("SELECT id FROM lk_year WHERE label = ?").bind(label).first();
          if (ex) {
            rep.years.existed.push(label);
            continue;
          }
          await env.DB.prepare("INSERT INTO lk_year(label, price, closed_at, closed_by, people) VALUES(?,?,?,?,?)").bind(label, 0, y.closedAt || null, String(y.who || "").slice(0, 40), Number(y.people || 0)).run();
          rep.years.inserted.push(label);
        }
        await logEdit(env, { who: sess.name, what: "\u062A\u0631\u062D\u064A\u0644 \u062E\u0637\u0648\u0629 \u0662\u0661", target: "D1", field: "\u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0648\u0627\u0644\u062E\u0632\u0646\u0629 \u0648\u0627\u0644\u0645\u0639\u0633\u0643\u0631 \u0648\u0627\u0644\u0633\u0646\u0648\u0627\u062A", before: "KV", after: rep.pays.inserted.length + " \u062F\u0641\u0639\u0629 \xB7 " + rep.cash.entries + " \u062D\u0631\u0643\u0629" });
        return json({ ok: true, rep });
      }
      if (p === "/api/pays" && req.method === "GET") {
        let all = [];
        let src = "d1";
        try {
          const rows = await env.DB.prepare("SELECT r.id, r.member_id, r.amount, r.kind, r.receipt, r.ts, r.voided, r.raw_key, r.actor, r.voided_by, r.voided_ts, m.name, m.sector, m.sheet_row FROM rel_payment r LEFT JOIN members m ON m.id = r.member_id ORDER BY r.id").all();
          all = (rows.results || []).map((x2) => ({
            id: x2.id,
            key: x2.raw_key || (x2.sector ? x2.sector + "|" + (x2.sheet_row == null ? "" : x2.sheet_row) : ""),
            memberId: x2.member_id,
            name: x2.name || "\u2014",
            sector: x2.sector || "",
            amount: x2.amount,
            way: x2.kind || "Cash",
            actor: x2.actor || "\u0623\u062F\u0645\u0646",
            ts: x2.ts,
            receipt: x2.receipt,
            voided: !!x2.voided,
            voidWho: x2.voided_by || "",
            voidTs: x2.voided_ts || ""
          }));
        } catch (e) {
          src = "kv";
          const raw = await env.SCOUT_KV.get("ledger");
          all = raw ? JSON.parse(raw) : [];
        }
        if (!all.length) {
          try {
            const docP2 = await docLoad(env);
            const dp = (docP2.payments || []).slice().reverse().filter(function (x) { return !sc || x.sector === sc; });
            all = dp.map(function (x) {
              return { id: x.id, key: x.key || "", memberId: x.memberId, name: x.name || "\u2014", sector: x.sector || "", amount: x.amount, way: x.way || "Cash", actor: x.actor || "\u0623\u062F\u0645\u0646", ts: x.ts, receipt: x.receipt, voided: !!x.voided, voidWho: "", voidTs: "" };
            });
            src = "kv-doc";
          } catch (e) {
          }
        }
        if (src === "d1" && all.length) {
          const ymap = {};
          try {
            const yr = await env.DB.prepare("SELECT r.id AS pid, (SELECT yy.label FROM lk_year yy WHERE yy.id = r.year_id) AS ylabel, (SELECT c.book FROM rel_cash c WHERE c.payment_id = r.id LIMIT 1) AS book FROM rel_payment r").all();
            (yr.results || []).forEach((x) => { ymap[x.pid] = { year: x.ylabel || "", book: x.book || "" }; });
          } catch (e) {
          }
          let bookName = {};
          try {
            const rawC2 = await kvRawGet(env, "cash");
            const books2 = rawC2 ? JSON.parse(rawC2) : [];
            (books2 || []).forEach((b) => { bookName[String(b.id)] = String(b.name || b.id); });
          } catch (e) {
          }
          all.forEach((x2) => {
            const m2 = ymap[x2.id] || {};
            x2.year = m2.year || "";
            x2.book = m2.book || "";
            x2.bookName = x2.book ? (bookName[x2.book] || x2.book) : "";
          });
        }
        const out = all.filter((x2) => !x2.voided);
        const voids = all.filter((x2) => x2.voided);
        const pg = pageOf(u, 300, 1000);
        const pageRows = out.slice(pg.off, pg.off + pg.lim);
        return json({ count: out.length, total: out.length, limit: pg.lim, offset: pg.off, has_more: pg.off + pageRows.length < out.length, pays: pageRows, voids, src });
      }
      if (p === "/api/member/move" && req.method === "POST") {
        const bMv = await req.json().catch(() => ({}));
        const rMv = await transferMember(env, sess, { id: bMv.id, key: bMv.key, sector: bMv.sector, stage: bMv.stage, reason: bMv.reason });
        if (rMv && rMv.error) return json({ error: rMv.error, field: rMv.field || "", need: rMv.need || "", code: rMv.code || 400 }, rMv.code || 400);
        return json(Object.assign({ src: "tables" }, rMv));
      }
      if (p === "/api/member/edit" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        let ids = Array.isArray(b.ids) ? b.ids.slice(0, 200) : b.id ? [b.id] : [];
        const keysIn = Array.isArray(b.keys) ? b.keys.slice(0, 200) : b.key ? [b.key] : [];
        for (const k of keysIn) {
          const sec = String(k).split("|")[0];
          const rest = String(k).split("|")[1] || "";
          const m = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND (roster_no = ? OR sheet_row = ?) LIMIT 1").bind(sec, Number(rest) || 0, Number(rest) || 0).first();
          if (m) ids.push(m.id);
        }
        ids = ids.map(Number).filter(Boolean);
        if (!ids.length) return bad("\u0645\u062D\u062A\u0627\u062C \u062A\u062D\u062F\u062F \u0641\u0631\u062F \u0648\u0627\u062D\u062F \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644");
        if (ids.length > 200) return bad("\u0627\u0644\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u062C\u0645\u0627\u0639\u064A \u0623\u0642\u0635\u0649 \u0662\u0660\u0660 \u0641\u0631\u062F \u0641\u064A \u0627\u0644\u0645\u0631\u0629");
        const res = await applyMemberEdit(env, sess, ids, b.patch || {}, String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645"), !!b.dry);
        if (res.error) return bad(res.error, res.code || 400);
        return json(res);
      }
      if (p === "/api/export/members") {
        const r = await env.DB.prepare("SELECT id, sector, sheet_row, roster_no, name, stage, phone1, phone2, phone3, req, paid, left_amt, notes FROM members ORDER BY sector, roster_no").all();
        const rowsM = r.results || [];
        const ph = canSee(sess, "nid");
        const pd = canSee(sess, "paid");
        const head = ["id", "sector", "sheet_row", "roster_no", "name", "stage"].concat(ph ? ["phone1", "phone2", "phone3"] : []).concat(pd ? ["req", "paid", "left_amt"] : []).concat(["notes"]);
        const esc0 = /* @__PURE__ */ __name((v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"', "esc0");
        const body = rowsM.map((m) => head.map((h) => esc0(m[h])).join(",")).join("\n");
        return new Response("\uFEFF" + head.join(",") + "\n" + body, { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="members.csv"', "cache-control": "no-store" } });
      }
      if (p === "/api/member" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        const actor = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        const admin = sess.kind === "master" || (sess.perms || {}).accounts === "edit" && (sess.perms || {}).edit === "edit";
        if (!admin) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u062F\u064A \u0644\u0644\u0623\u062F\u0645\u0646 \u0628\u0633", code: 403 }, 403);
        if (b.op === "reset_sheet_paid") {
          const id = parseInt(b.id || 0, 10);
          const m = await env.DB.prepare("SELECT id, name, paid, left_amt, req FROM members WHERE id = ?").bind(id).first();
          if (!m) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const pn = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_payment WHERE member_id = ? AND voided = 0").bind(id).first();
          if (b.only_if_no_payment !== false && pn && pn.n > 0) return bad("\u0639\u0644\u064A\u0647 \u062F\u0641\u0639\u0629 \u0645\u0633\u062C\u0644\u0629 \u2014 \u0645\u0634 \u0647\u0635\u0641\u0651\u0631 \u0646\u0633\u062E\u0629 \u0627\u0644\u0634\u064A\u062A \u0645\u0646 \u063A\u064A\u0631 \u0645\u0631\u0627\u062C\u0639\u0629", 400);
          const ts = (/* @__PURE__ */ new Date()).toISOString();
          await env.DB.prepare("UPDATE members SET paid = 0, left_amt = 0, updated_at = ? WHERE id = ?").bind(ts, id).run();
          await env.DB.prepare("INSERT INTO audit(ts, actor, action, member_id, detail) VALUES(?,?,?,?,?)").bind(ts, actor, "\u062A\u0635\u0641\u064A\u0631 \u0646\u0633\u062E\u0629 \u0627\u0644\u0634\u064A\u062A", id, `\u0627\u0644\u0645\u062F\u0641\u0648\u0639 ${m.paid} \u2192 0 \xB7 \u0627\u0644\u0628\u0627\u0642\u064A ${m.left_amt} \u2192 0 \xB7 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0641\u064A \u0627\u0644\u0634\u064A\u062A ${m.req}`).run();
          await logEdit(env, { who: actor, what: "\u062A\u0635\u0641\u064A\u0631 \u0646\u0633\u062E\u0629 \u0627\u0644\u0634\u064A\u062A", target: String(id), field: "\u0627\u0644\u0645\u062F\u0641\u0648\u0639", before: String(m.paid), after: "0" });
          return json({ ok: true, id, before: { paid: m.paid, left_amt: m.left_amt }, after: { paid: 0, left_amt: 0 } });
        }
        return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/pay2" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        const actor = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        if (b.docpurge) {
          if (!isAdminMoney(sess)) return json({ error: "\u0645\u0645\u0646\u0648\u0639" }, 403);
          const docQ = await docLoad(env);
          const idxQ = (docQ.payments || []).findIndex(function (x) { return String(x.receipt) === String(b.docpurge); });
          if (idxQ < 0) return bad("\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          const payQ = docQ.payments[idxQ];
          docQ.payments.splice(idxQ, 1);
          let cashRemoved = 0;
          try {
            const rawC = await kvRawGet(env, "cash");
            const booksC = rawC ? JSON.parse(rawC) : [];
            let changed = false;
            (booksC || []).forEach(function (bk2) {
              const bfr = (bk2.entries || []).length;
              bk2.entries = (bk2.entries || []).filter(function (e2) { return String(e2.receipt || "") !== String(payQ.receipt); });
              cashRemoved += bfr - bk2.entries.length;
              if (bfr !== bk2.entries.length) changed = true;
            });
            if (changed) await kvRawPut(env, "cash", JSON.stringify(booksC));
          } catch (e) {
          }
          docLog(docQ, { at: (/* @__PURE__ */ new Date()).toISOString(), actor: String(sess.name || "\u0623\u062F\u0645\u0646"), kind: "paypurge", memberId: payQ.memberId, member: payQ.name, field: "\u062D\u0631\u0643\u0629 \u062F\u0641\u0639", before: String(payQ.receipt) + " " + String(payQ.amount), after: "", note: "\u0645\u0633\u062D \u062D\u0631\u0643\u0629 \u062F\u0641\u0639 \u062A\u062C\u0631\u064A\u0628\u064A\u0629 \u2014 \u062A\u0635\u062D\u064A\u062D \u0641\u062D\u0635" });
          await docSave(env, docQ);
          return json({ ok: true, removed: payQ.receipt, amount: payQ.amount, cash_removed: cashRemoved, src: "kv-doc" });
        }
        if (b.purge) {
          if (!isAdminMoney(sess)) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0645\u0633\u062D \u062D\u0631\u0643\u0629 \u0645\u0644\u063A\u064A\u0629 \u0644\u0644\u0623\u062F\u0645\u0646 \u0628\u0633", code: 403 }, 403);
          const res2 = await purgeVoid(env, String(b.purge), actor);
          if (res2.error) return bad(res2.error, res2.code || 400);
          return json(res2);
        }
        if (b.void) {
          const docV = await docLoad(env);
          const pV = (docV.payments || []).find(function (x) { return String(x.receipt) === String(b.void); });
          if (pV) {
            if (!isAdminMoney(sess)) return json({ error: "ممنوع" }, 403);
            if (pV.voided) return json({ ok: true, already: true, receipt: pV.receipt, src: "kv-doc" });
            const tsV = new Date().toISOString();
            // D6: void clears the instalment slot the payment filled, and issues a refund receipt
            // (same shape as a payment receipt) that is written to the audit log. Nothing is overwritten.
            let clearedSlot = 0;
            const mV = (docV.members || []).find(function (x) { return x.id === pV.memberId || (pV.key && x.k === pV.key); });
            if (mV) {
              const wantSlot = Number(pV.slot || 0);
              const trySlot = (n0) => Number(mV['p' + n0] || 0) > 0 && Math.abs(Number(mV['p' + n0]) - Number(pV.amount || 0)) < 0.005;
              let slotV = wantSlot && trySlot(wantSlot) ? wantSlot : 0;
              if (!slotV) { for (const n2 of [1, 2, 3]) { if (trySlot(n2)) { slotV = n2; break; } } }
              if (slotV) { mV['p' + slotV] = 0; delete mV['p' + slotV + 'w']; delete mV['p' + slotV + 'd']; clearedSlot = slotV; }
            }
            const refundReceipt = 'RF' + String(++docV.seq);
            pV.voided = true; pV.voidedBy = actor; pV.voidedAt = tsV;
            pV.refundReceipt = refundReceipt; pV.refundAt = tsV; pV.refundAmount = Number(pV.amount || 0);
            let reversed = 0;
            try {
              const rawV = await kvRawGet(env, "cash");
              const booksV = rawV ? JSON.parse(rawV) : [];
              let doneV = false;
              (booksV || []).forEach(function (bk3) {
                if (doneV) return;
                const hitR = String(pV.receipt || "");
                const sameRec = function (e) { return String(e.receipt || "") === hitR || String(e.note || "").indexOf(hitR) >= 0; };
                const alreadyOut = (bk3.entries || []).some(function (e) { return e.dir === "out" && sameRec(e); });
                const e3 = alreadyOut ? null : (bk3.entries || []).find(function (e) { return e.dir === "in" && sameRec(e); });
                if (!e3) return;
                bk3.entries.push({ id: Date.now(), dir: "out", amount: Number(e3.amount || 0), note: "عكس دفعة " + pV.receipt, who: actor, ts: tsV, receipt: pV.receipt, memberId: pV.memberId, reversal: true });
                reversed = Number(e3.amount || 0); doneV = true;
              });
              if (reversed) await kvRawPut(env, "cash", JSON.stringify(booksV));
            } catch (e) {
              throw e;
            }
            docLog(docV, { at: tsV, actor: actor, kind: "refund", memberId: pV.memberId, member: pV.name, field: "\u0625\u064a\u0635\u0627\u0644 \u0627\u0633\u062a\u0631\u062f\u0627\u062f", before: pV.receipt, after: refundReceipt, receipt: refundReceipt, amount: Number(pV.amount || 0), note: "\u0627\u0633\u062a\u0631\u062f\u0627\u062f \u062f\u0641\u0639\u0629 " + pV.receipt + " \u2014 " + Number(pV.amount || 0) + " \u062c.\u0645" + (clearedSlot ? " \u00b7 \u0641\u0636\u064a \u062e\u0627\u0646\u0629 \u0627\u0644\u0642\u0633\u0637 " + clearedSlot : "") });
            docLog(docV, { at: tsV, actor: actor, kind: "payvoid", memberId: pV.memberId, member: pV.name, field: "الإيصال", before: pV.receipt, after: "ملغي", receipt: pV.receipt, note: "إلغاء دفعة (الإيصال فاضل ظاهر ملغي)" });
            await docSave(env, docV);
            return json({ ok: true, voided: pV.receipt, amount: pV.amount, cash_reversed: reversed, refund_receipt: refundReceipt, slot_cleared: clearedSlot, src: "kv-doc" });
          }
          const res2 = await voidPayment(env, String(b.void), actor);
          if (res2.error) return bad(res2.error, res2.code || 400);
          await logEdit(env, { who: actor, what: "\u0625\u0644\u063A\u0627\u0621 \u062F\u0641\u0639\u0629", target: String(b.void), field: "\u0627\u0644\u0625\u064A\u0635\u0627\u0644", before: String(b.void), after: res2.already ? "\u0645\u0644\u063A\u064A\u0629 \u0623\u0635\u0644\u0627\u064B" : "\u0645\u0644\u063A\u064A\u0629 + \u0639\u0643\u0633 \u0641\u064A \u0627\u0644\u062E\u0632\u0646\u0629" });
          return json(res2);
        }
        const key = String(b.key || "").slice(0, 120);
        const amount = Number(b.amount || 0);
        const way = String(b.way || "Cash").slice(0, 20);
        const name = String(b.name || "").slice(0, 80);
        const year = String(b.year || "").slice(0, 20).trim();
        const book = String(b.book || "").slice(0, 40).trim();
        const sc = scopeSectorOf(sess);
        if (!key || !(amount > 0)) return bad("\u0645\u0628\u0644\u063A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
        const fzP = await freezeHitFor(env, key);
        if (fzP) return bad("السجل متجمّد (" + String(fzP.label || "") + ") — لازم حد بصلاحية يفك التجميد الأول", 403);
        try {
          const docP = await docLoad(env);
          const mP = docP.members.find(function (x) { return x.k === key && memberStatusOf(x) !== "\u0645\u062D\u0630\u0648\u0641"; });
          if (mP) {
            if (sc && mP.sector !== sc) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062F \u062F\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
            if (b.campId) {
              const rawA = await kvRawGet(env, "acts");
              const actA = (rawA ? JSON.parse(rawA) : []).find(function (x) { return x.id === String(b.campId); });
              if (!actA || (actA.regs || []).indexOf(mP.k) < 0) return bad("الفرد مش مسجل في المعسكر ده", 400);
              const nowC = new Date();
              let campRowC = null;
              try { campRowC = await env.DB.prepare("SELECT id FROM rel_camp ORDER BY id LIMIT 1").first(); } catch (e) { campRowC = null; }
              const receiptC = "R" + String(++docP.seq);
              docLog(docP, { at: nowC.toISOString(), actor: actor, kind: "payment", memberId: mP.id, member: mP.name, field: "معسكر", before: 0, after: amount, receipt: receiptC, way: way, note: "دفعة معسكر " + actA.name });
              docP.payments.push({ id: ++docP.seq, key: mP.k, memberId: mP.id, name: mP.name, sector: mP.sector, amount: amount, way: way, actor: actor, ts: nowC.toISOString(), receipt: receiptC, voided: false, campId: actA.id });
              await docSave(env, docP);
              /* الثابت: دفعة المعسكر لازم تتعلّم إنها معسكر، وإلا بتتحسب اشتراك. الربط بالمعسكر بيتم هنا صراحةً. */
              try {
                await env.DB.batch([
                  env.DB.prepare("UPDATE rel_payment SET camp_id = (SELECT id FROM rel_camp ORDER BY id LIMIT 1) WHERE id = (SELECT id FROM rel_payment WHERE member_id = ? ORDER BY id DESC LIMIT 1)").bind(mP.id)
                ]);
              } catch (eCampTag) {
                return json({ error: "الدفعة اتلغت — ماقدرتش أعلّمها كدفعة معسكر: " + String(eCampTag && eCampTag.message || eCampTag) }, 500);
              }
              let cashC = 0;
              try {
                const rawK = await kvRawGet(env, "cash");
                let bks = rawK ? JSON.parse(rawK) : [];
                let bkK = bks.find(function (x) { return String(x.id) === "camp2027"; }) || bks.find(function (x) { return String(x.kind) === "معسكر"; });
                if (!bkK) { bkK = { id: "camp2027", name: "خزنة المعسكر", kind: "معسكر", entries: [] }; bks.push(bkK); }
                bkK.entries = bkK.entries || [];
                bkK.entries.push({ id: Date.now(), dir: "in", amount: amount, note: "دفعة معسكر " + mP.name + " — إيصال " + receiptC, who: actor, ts: nowC.toISOString(), receipt: receiptC, memberId: mP.id, campId: actA.id });
                await kvRawPut(env, "cash", JSON.stringify(bks));
                cashC = 1;
              } catch (e) { throw e; }
              return json({ ok: true, receipt: receiptC, camp: actA.id, memberId: mP.id, member: docMemberOut(mP, docP), cash: cashC, src: "kv-doc" });
            }
            // D5: مفيش دفع زيادة من غير تأكيد وسبب مكتوب. الباقي بيتحسب من نفس مصدر المطلوب.
            const leftP = Number(docLeft(mP, docP) || 0);
            const overP = String(b.over_reason || "").trim().slice(0, 200);
            const isOverP = feeDefined(mP) && amount > leftP + 0.001;
            if (isOverP && !overP) return json({ error: "المبلغ أكبر من الباقي (" + leftP + " ج.م) — محتاج تأكيد وسبب مكتوب", need_over_reason: true, left: leftP, over: Number((amount - leftP).toFixed(2)), code: 409 }, 409);
            let slotP = !(mP.p1 > 0) ? 1 : !(mP.p2 > 0) ? 2 : !(mP.p3 > 0) ? 3 : 0;
            // D-15: الأقساط مليت → دفعة إضافية بسبب إلزامي (مش قسط رابع)
            const isExtraP = !slotP;
            if (isExtraP && !overP) return json({ error: "التلاتة أقساط مليانين — الدفعة الإضافية محتاجة سبب مكتوب", need_over_reason: true, extra: true, code: 409 }, 409);
            const nowP = /* @__PURE__ */ new Date();
            const dateP = String(nowP.getDate()).padStart(2, "0") + "/" + String(nowP.getMonth() + 1).padStart(2, "0") + "/" + nowP.getFullYear();
            if (!isExtraP) {
              mP["p" + slotP] = amount;
              mP["p" + slotP + "w"] = way;
              mP["p" + slotP + "d"] = dateP;
            }
            const receiptP = "R" + String(++docP.seq);
            docLog(docP, { at: nowP.toISOString(), actor: actor, kind: isExtraP ? "payment_extra" : "payment", memberId: mP.id, member: mP.name, field: isExtraP ? "دفعة إضافية" : "p" + slotP, before: 0, after: amount, receipt: receiptP, way: way, note: "\u062F\u0641\u0639\u0629 \u0645\u0633\u062C\u0644\u0629 \u0645\u0646 \u0627\u0644\u062A\u0637\u0628\u064A\u0642" });
            docP.payments.push({ id: ++docP.seq, key: mP.k, memberId: mP.id, name: mP.name, sector: mP.sector, amount: amount, way: way, actor: actor, ts: nowP.toISOString(), receipt: receiptP, slot: slotP, voided: false,
              slot: isExtraP ? 0 : slotP, extra: isExtraP, extra_reason: isExtraP ? overP : "",
              over_reason: isOverP ? overP : "", over_amount: isOverP ? Number((amount - leftP).toFixed(2)) : 0 });
            if (isOverP) docLog(docP, { at: nowP.toISOString(), actor: actor, kind: "overpay", memberId: mP.id, member: mP.name, field: "دفعة أكبر من الباقي", before: leftP, after: amount, receipt: receiptP, note: "سبب الزيادة: " + overP });
            try { await docSave(env, docP); } catch (e) { return bad("الدفعة ما اتسجلتش — مخزن البيانات مش متاح دلوقتي. جرّب تاني.", 503); }
            let cashAdded = 0;
            try {
              const rawC = await kvRawGet(env, "cash");
              let booksC = rawC ? JSON.parse(rawC) : [];
              if (!Array.isArray(booksC)) booksC = [];
              let bkC = booksC.find(function (x) { return String(x.id) === "sub"; }) || booksC.find(function (x) { return String(x.kind) === "\u0633\u0646\u0648\u064A"; });
              if (!bkC) { bkC = { id: "sub", name: "\u062E\u0632\u0646\u0629 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0633\u0646\u0648\u064A", kind: "\u0633\u0646\u0648\u064A", entries: [] }; booksC.push(bkC); }
              bkC.entries = bkC.entries || [];
              bkC.entries.push({ id: Date.now(), dir: "in", amount: amount, extra: isExtraP, note: (isExtraP ? "\u062F\u0641\u0639\u0629 \u0625\u0636\u0627\u0641\u064A\u0629 " : "\u062F\u0641\u0639\u0629 ") + mP.name + " \u2014 \u0625\u064A\u0635\u0627\u0644 " + receiptP, who: actor, ts: nowP.toISOString(), receipt: receiptP, memberId: mP.id });
              await kvRawPut(env, "cash", JSON.stringify(booksC));
              cashAdded = 1;
            } catch (e) {
              throw e;
            }
            return json({ ok: true, receipt: receiptP, slot: isExtraP ? 0 : slotP, extra: isExtraP, extra_reason: isExtraP ? overP : "", memberId: mP.id, member: docMemberOut(mP, docP), cash: cashAdded, src: "kv-doc" });
          }
        } catch (e) {
        }


        if (sc && String(key).split("|")[0] !== sc) return bad("ممنوع — الفرد ده بره قطاعك", 403);        try {
          const fz = await kvJson(env, "freezes", []);
          const sec0 = key.split("|")[0];
          const hit = fz.find((f) => f.kind === "person" && f.target === key || (f.kind === "sector" || f.kind === "sheet") && f.target === sec0 || f.kind === "global");
          if (hit) return bad("\u0627\u0644\u0633\u062C\u0644 \u0645\u062A\u062C\u0645\u0651\u062F (" + String(hit.label || "") + ") \u2014 \u0644\u0627\u0632\u0645 \u062D\u062F \u0628\u0635\u0644\u0627\u062D\u064A\u0629 \u064A\u0641\u0643 \u0627\u0644\u062A\u062C\u0645\u064A\u062F \u0627\u0644\u0623\u0648\u0644", 403);
        } catch (e) {
        }
        try {
          const rd = await env.SCOUT_KV.get("real_data");
          if (rd) {
            const rows = JSON.parse(rd).rows || [];
            if (!rows.some((r) => r.k === key)) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F \u0641\u064A \u0642\u0627\u064A\u0645\u0629 \u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629", 404);
          }
        } catch (e) {
        }
        // D5 (دفعة سريعة / مسار d1): نفس قاعدة الباقي — مفيش زيادة من غير سبب مكتوب، والحساب من نفس مصدر المطلوب
        let knownQ = false;
        try {
          const dkQ = await docLoad(env);
          knownQ = (dkQ.members || []).some((x) => String(x.k) === String(key));
        } catch (e) {}
        if (!knownQ) {
          try {
            const rdQ = await env.SCOUT_KV.get("real_data");
            if (rdQ) knownQ = (JSON.parse(rdQ).rows || []).some((r) => r.k === key);
          } catch (e) {}
        }
        if (!knownQ) return bad("الفرد مش موجود في قايمة الأفراد", 400);
        const overReasonQ = String(b.over_reason || "").trim().slice(0, 200);
        let leftQ = 0;
        let reqKnownQ = false;
        try {
          const dq = await docLoad(env);
          const mq = (dq.members || []).find((x) => String(x.k) === String(key));
          if (mq) { leftQ = Number(docLeft(mq, dq) || 0); reqKnownQ = feeDefined(mq); }
        } catch (e) {
        }
        if (reqKnownQ && amount > leftQ + 0.001 && !overReasonQ) return json({ error: "المبلغ أكبر من الباقي (" + leftQ + " ج.م) — محتاج تأكيد وسبب مكتوب", need_over_reason: true, left: leftQ, over: Number((amount - leftQ).toFixed(2)), code: 409 }, 409);
        const res = await recordPayment(env, { key, name, amount, way, actor, year, book });
        if (res.error) return bad(res.error, res.code || 400);
        await logEdit(env, { who: actor, what: "\u062F\u0641\u0639\u0629", target: res.name || name, field: "\u0627\u0644\u0645\u0628\u0644\u063A", before: "", after: amount + " \u062C.\u0645 \xB7 " + way + " \xB7 " + res.receipt, note: overReasonQ ? "سبب الزيادة: " + overReasonQ : "" });
        return json({ ok: true, receipt: res.receipt, pay: res.pay, memberId: res.memberId, src: "d1" });
      }
      if (p === "/api/visit" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        try {
          await dailyBackupIfDue(env, { reason: "visit" });
        } catch (e) {
        }
        const who = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        const dev = String(b.device || "").slice(0, 60);
        const raw = await env.SCOUT_KV.get("visits");
        const arr = raw ? JSON.parse(raw) : [];
        arr.push({ who, dev, ts: (/* @__PURE__ */ new Date()).toISOString() });
        while (arr.length > 500) arr.shift();
        await env.SCOUT_KV.put("visits", JSON.stringify(arr));
        return json({ ok: true, count: arr.length });
      }
      if (p === "/api/logins") {
        const q = new URL(req.url).searchParams;
        const from = q.get("from") || "";
        const to = q.get("to") || "";
        const who = q.get("who") || "";
        const result = q.get("result") || "";
        const text = q.get("q") || "";
        const lim = Math.min(Number(q.get("limit") || 300), 1e3);
        const raw = await env.SCOUT_KV.get("logins");
        const all = raw ? JSON.parse(raw) : [];
        const day = (ts) => String(ts || "").slice(0, 10);
        let list = all;
        if (from) list = list.filter((r) => day(r.ts) >= from);
        if (to) list = list.filter((r) => day(r.ts) <= to);
        if (who) list = list.filter((r) => r.who === who);
        if (result) list = list.filter((r) => String(r.result || "") === result);
        if (text) {
          const t = text.toLowerCase();
          list = list.filter((r) => (r.who + " " + r.user + " " + r.result + " " + r.dev + " " + r.ip).toLowerCase().indexOf(t) >= 0);
        }
        const whos = Array.from(new Set(all.map((r) => r.who))).filter(Boolean).sort();
        const results = Array.from(new Set(all.map((r) => String(r.result || "")))).filter(Boolean).sort();
        // الـIP بيتخزن كامل لكن مبيطلعش في أي صف: بنقنّعه في الرد نفسه (الشاشة والCSV الاتنين بيقروا من هنا)
        const maskIp = /* @__PURE__ */ __name((v) => {
          const t = String(v == null ? "" : v).trim();
          if (!t) return "";
          const m = t.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
          if (m) return m[1] + "." + m[2] + ".\u2022\u2022\u2022.\u2022\u2022\u2022";
          if (t.indexOf(":") >= 0) return t.split(":").slice(0, 2).join(":") + ":\u2022\u2022\u2022\u2022";
          return "\u2022\u2022\u2022";
        }, "maskIp");
        const rowsOut = list.slice(-lim).reverse().map((r) => Object.assign({}, r, { ip: maskIp(r.ip) }));
        return json({ rows: rowsOut, total: list.length, all: all.length, whos, results });
      }
      if (p === "/api/subs") {
        const raw = await kvRawGet(env, "subs");
        return json({ subs: raw ? JSON.parse(raw) : {} });
      }
      if (p === "/api/sub" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        const key = String(b.key || "").slice(0, 120);
        const on = !!b.on;
        const name = String(b.name || "").slice(0, 80);
        if (!key) return bad("\u0645\u0641\u062A\u0627\u062D \u0646\u0627\u0642\u0635");
        try {
          const fzRaw0 = await kvRawGet(env, "freezes");
          const fz0 = fzRaw0 ? JSON.parse(fzRaw0) : [];
          const sec0 = key.split("|")[0];
          const hit0 = fz0.find((f) => f.kind === "person" && f.target === key || (f.kind === "sector" || f.kind === "sheet") && f.target === sec0 || f.kind === "global");
          if (hit0) return bad("\u0627\u0644\u0633\u062C\u0644 \u0645\u062A\u062C\u0645\u0651\u062F (" + String(hit0.label || "") + ") \u2014 \u0644\u0627\u0632\u0645 \u062D\u062F \u0628\u0635\u0644\u0627\u062D\u064A\u0629 \u064A\u0641\u0643 \u0627\u0644\u062A\u062C\u0645\u064A\u062F \u0627\u0644\u0623\u0648\u0644", 403);
        } catch (e) {
        }
        const raw = await kvRawGet(env, "subs");
        const subs = raw ? JSON.parse(raw) : {};
        if (on) subs[key] = { on: true, ts: (/* @__PURE__ */ new Date()).toISOString(), name };
        else delete subs[key];
        await kvRawPut(env, "subs", JSON.stringify(subs));
        const rawL = await env.SCOUT_KV.get("ledger");
        const ledger = rawL ? JSON.parse(rawL) : [];
        ledger.push({ key, amount: 0, way: on ? "\u0627\u0634\u062A\u0631\u0627\u0643 \u0633\u0646\u0648\u064A: \u0627\u062A\u0633\u062F\u062F" : "\u0627\u0634\u062A\u0631\u0627\u0643 \u0633\u0646\u0648\u064A: \u0627\u062A\u0644\u063A\u0649", actor: "\u0623\u062F\u0645\u0646", name, ts: (/* @__PURE__ */ new Date()).toISOString(), receipt: "\u0627\u0634\u062A\u0631\u0627\u0643" });
        await env.SCOUT_KV.put("ledger", JSON.stringify(ledger));
        await logEdit(env, { who: sess.name, what: on ? "\u062A\u0633\u062F\u064A\u062F \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0633\u0646\u0648\u064A" : "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0633\u0646\u0648\u064A", target: name || key, field: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0633\u0646\u0648\u064A", before: on ? "\u0644\u0633\u0647" : "\u0645\u0633\u062F\u062F", after: on ? "\u0645\u0633\u062F\u062F" : "\u0644\u0633\u0647" });
        return json({ ok: true, count: Object.keys(subs).length });
      }
      if (p === "/api/store") {
        const readStore = /* @__PURE__ */ __name(async () => {
          const its = await env.DB.prepare("SELECT id, name, qty, type FROM lk_item ORDER BY id").all();
          const mvs = await env.DB.prepare("SELECT c.id, c.item_id, c.qty, c.state, c.note, c.activity, c.ts, c.return_ts, c.return_note, c.recorded_by, i.name AS item_name, i.type AS item_type, m.name AS member_name, m.sector FROM rel_custody c LEFT JOIN lk_item i ON i.id = c.item_id LEFT JOIN members m ON m.id = c.member_id ORDER BY c.id").all();
          const balRows = await env.DB.prepare("SELECT item_id, COALESCE(SUM(CASE WHEN direction = 'out' THEN qty WHEN direction = 'in' THEN -qty ELSE 0 END),0) AS out_net FROM rel_custody WHERE item_id IS NOT NULL GROUP BY item_id").all();
          const balMap = {};
          (balRows.results || []).forEach((b2) => { balMap[Number(b2.item_id)] = Number(b2.out_net || 0); });
          const items = (its.results || []).map((x2) => ({ id: x2.id, name: x2.name, qty: x2.qty, type: x2.type, out_net: balMap[Number(x2.id)] || 0, balanced: (Number(x2.qty || 0) + (balMap[Number(x2.id)] || 0)) >= 0 }));
          const moves = (mvs.results || []).map((x2) => ({ id: x2.id, itemId: x2.item_id, name: x2.item_name || "", qty: x2.qty, who: x2.member_name || x2.recorded_by || "", member: x2.member_name || "", sector: x2.sector || "", activity: x2.activity || "", note: x2.note || "", ts: x2.ts, state: x2.state, type: x2.item_type, returnTs: x2.return_ts, returnNote: x2.return_note }));
          return { items, moves };
        }, "readStore");
        if (req.method === "GET") {
          const d0 = await readStore();
          return json({ items: d0.items, moves: d0.moves, src: "d1" });
        }
        const b = await req.json().catch(() => ({}));
        const op = String(b.op || "");
        const ts = (/* @__PURE__ */ new Date()).toISOString();
        const who = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        if (op === "item.add") {
          if (!b.name) return bad("\u0627\u0633\u0645 \u0627\u0644\u0635\u0646\u0641 \u0646\u0627\u0642\u0635");
          await env.DB.prepare("INSERT INTO lk_item(name, qty, type) VALUES(?,?,?)").bind(String(b.name).slice(0, 60), Number(b.qty || 0), b.type === "\u0645\u0633\u062A\u0647\u0644\u0643" ? "\u0645\u0633\u062A\u0647\u0644\u0643" : "\u0628\u064A\u0631\u062C\u0639").run();
        } else if (op === "item.edit") {
          const it = await env.DB.prepare("SELECT * FROM lk_item WHERE id = ?").bind(Number(b.id)).first();
          if (!it) return bad("\u0627\u0644\u0635\u0646\u0641 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          await env.DB.prepare("UPDATE lk_item SET name = ?, qty = ?, type = ? WHERE id = ?").bind(b.name ? String(b.name).slice(0, 60) : it.name, b.qty !== void 0 ? Number(b.qty) : it.qty, b.type ? b.type === "\u0645\u0633\u062A\u0647\u0644\u0643" ? "\u0645\u0633\u062A\u0647\u0644\u0643" : "\u0628\u064A\u0631\u062C\u0639" : it.type, it.id).run();
        } else if (op === "item.del") {
          const it = await env.DB.prepare("SELECT * FROM lk_item WHERE id = ?").bind(Number(b.id)).first();
          if (!it) return bad("\u0627\u0644\u0635\u0646\u0641 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const open = await env.DB.prepare("SELECT COUNT(*) AS n FROM rel_custody WHERE item_id = ? AND state <> '\u0631\u062C\u0639 \u0633\u0644\u064A\u0645'").bind(it.id).first();
          if (open && open.n) return bad("\u0627\u0644\u0635\u0646\u0641 \u0639\u0644\u064A\u0647 \u0639\u0647\u062F\u0629 \u0645\u0641\u062A\u0648\u062D\u0629 \u2014 \u0627\u0633\u062A\u0644\u0645\u0647\u0627 \u0627\u0644\u0623\u0648\u0644");
          await env.DB.batch([
            env.DB.prepare("UPDATE rel_custody SET item_id = NULL WHERE item_id = ?").bind(it.id),
            env.DB.prepare("DELETE FROM lk_item WHERE id = ?").bind(it.id)
          ]);
        } else if (op === "out") {
          const it = await env.DB.prepare("SELECT * FROM lk_item WHERE id = ?").bind(Number(b.id)).first();
          if (!it) return bad("\u0627\u0644\u0635\u0646\u0641 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const q = Number(b.qty || 0);
          if (!(q > 0) || q > it.qty) return bad("\u0643\u0645\u064A\u0629 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629");
          let mid = null;
          if (b.key) {
            const sec = String(b.key).split("|")[0];
            const no = Number(String(b.key).split("|")[1] || 0);
            const mm = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND roster_no = ?").bind(sec, no).first();
            /* عهدة من غير فرد مش عهدة: لو المفتاح مش موجود بنرفض بدل ما نسجلها بلا اسم */
            if (!mm) return bad("الفرد مش موجود", 404);
            mid = mm.id;
          } else if (b.who) {
            const mm = await env.DB.prepare("SELECT id FROM members WHERE name = ? LIMIT 1").bind(String(b.who)).first();
            mid = mm ? mm.id : null;
          }
          await env.DB.batch([
            env.DB.prepare("UPDATE lk_item SET qty = qty - ? WHERE id = ? AND qty >= ?").bind(q, it.id, q),
            env.DB.prepare("INSERT INTO rel_custody(item, item_id, member_id, direction, qty, ts, state, note, activity, recorded_by) VALUES(?,?,?,'out',?,?,?,?,?,?)").bind(it.name, it.id, mid, q, ts, "\u0639\u0647\u062F\u0629", String(b.note || "").slice(0, 120), String(b.activity || "").slice(0, 60), who)
          ]);
        } else if (op === "return") {
          const mv = await env.DB.prepare("SELECT * FROM rel_custody WHERE id = ?").bind(Number(b.moveId)).first();
          if (!mv) return bad("\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          await env.DB.prepare("UPDATE rel_custody SET state = '\u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629', return_ts = ?, return_note = ? WHERE id = ?").bind(ts, String(b.note || "").slice(0, 120), mv.id).run();
        } else if (op === "approve") {
          const mv = await env.DB.prepare("SELECT c.*, i.type AS item_type FROM rel_custody c LEFT JOIN lk_item i ON i.id = c.item_id WHERE c.id = ?").bind(Number(b.moveId)).first();
          if (!mv) return bad("\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          const stmts = [env.DB.prepare("UPDATE rel_custody SET state = '\u0631\u062C\u0639 \u0633\u0644\u064A\u0645' WHERE id = ?").bind(mv.id)];
          if (mv.item_id && mv.item_type !== "\u0645\u0633\u062A\u0647\u0644\u0643") stmts.push(env.DB.prepare("UPDATE lk_item SET qty = qty + ? WHERE id = ?").bind(Number(mv.qty || 0), mv.item_id));
          await env.DB.batch(stmts);
        } else if (op === "reject") {
          const mv = await env.DB.prepare("SELECT * FROM rel_custody WHERE id = ?").bind(Number(b.moveId)).first();
          if (!mv) return bad("\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          await env.DB.prepare("UPDATE rel_custody SET state = '\u0639\u0647\u062F\u0629' WHERE id = ?").bind(mv.id).run();
        } else if (op === "move.del") {
          const mv = await env.DB.prepare("SELECT * FROM rel_custody WHERE id = ?").bind(Number(b.moveId)).first();
          if (!mv) return bad("\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          await env.DB.prepare("DELETE FROM rel_custody WHERE id = ?").bind(mv.id).run();
        } else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        const d = await readStore();
        await logEdit(env, { who, what: "\u062D\u0631\u0643\u0629 \u0645\u062E\u0632\u0646: " + op, target: b.name || String(b.id || ""), field: "\u0627\u0644\u0643\u0645\u064A\u0629", before: "", after: String(b.qty == null ? "" : b.qty) });
        return json({ ok: true, items: d.items, moves: d.moves, src: "d1" });
      }
      if (p === "/api/year") {
        if (req.method === "GET") {
          const raw2 = await kvRawGet(env, "year_moves");
          return json({ moves: raw2 ? JSON.parse(raw2) : [] });
        }
        const b = await req.json().catch(() => ({}));
        const op = String(b.op || "");
        const keys = Array.isArray(b.keys) ? b.keys.slice(0, 3e3).map(String) : [];
        const to = String(b.to || "").slice(0, 60);
        if (!op || !keys.length) return bad("\u0645\u0641\u064A\u0634 \u0646\u0627\u0633 \u0645\u062E\u062A\u0627\u0631\u0629");
        const OPS_Y = { stage: 1, sector: 1, pass: 1, handkerchief: 1 };
        if (!OPS_Y[op]) return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        if ((op === "stage" || op === "sector") && !to) return bad("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0647\u062F\u0641 \u0627\u0644\u0623\u0648\u0644");
        const docY = await docLoad(env);
        const byKeyY = /* @__PURE__ */ new Map();
        (docY.members || []).forEach((m) => byKeyY.set(String(m.k), m));
        const moved = [];
        const skipped = [];
        const targetPs = op === "pass" ? "\u0645\u062C\u062A\u0627\u0632" : "\u0627\u0633\u062A\u0644\u0645 \u0627\u0644\u0645\u0646\u062F\u064A\u0644";
        keys.forEach((k) => {
          const m = byKeyY.get(k);
          if (!m) { skipped.push({ k, why: "\u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }); return; }
          if (op === "stage") {
            if (String(m.stage || "") === to) { skipped.push({ k, why: "\u0648\u0627\u0635\u0644" }); return; }
            moved.push({ k, from: String(m.stage || ""), to });
            m.stage = to;
            return;
          }
          if (op === "sector") {
            if (String(m.sector || "") === to) { skipped.push({ k, why: "\u0648\u0627\u0635\u0644" }); return; }
            moved.push({ k, from: String(m.sector || ""), to });
            m.sector = to;
            return;
          }
          if (String(m.ps || "") === targetPs) { skipped.push({ k, why: "\u0648\u0627\u0635\u0644" }); return; }
          moved.push({ k, from: String(m.ps || ""), to: targetPs });
          m.ps = targetPs;
        });
        const raw = await kvRawGet(env, "year_moves");
        const moves = raw ? JSON.parse(raw) : [];
        if (!moved.length) return json({ ok: true, count: 0, moved: [], skipped, moves, message: "\u0645\u0641\u064A\u0634 \u062D\u062F \u0627\u062A\u063A\u064A\u0631 \u2014 \u0643\u0644 \u0627\u0644\u0645\u062E\u062A\u0627\u0631\u064A\u0646 \u0648\u0627\u0635\u0644\u064A\u0646 \u0644\u0644\u0647\u062F\u0641 \u062F\u0647" });
        await docSave(env, docY);
        moves.push({ id: Date.now(), op, keys: moved.map((x) => x.k), to, ts: (/* @__PURE__ */ new Date()).toISOString(), by: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40) });
        await kvRawPut(env, "year_moves", JSON.stringify(moves));
        await logEdit(env, { who: sess.name, what: "\u062D\u0631\u0643\u0629 \u0646\u0647\u0627\u064A\u0629 \u0633\u0646\u0629: " + op, target: n2(moved.length) + " \u0641\u0631\u062F", field: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629/\u0627\u0644\u0642\u0637\u0627\u0639", before: moved.map((x) => x.from).filter((v, i, a) => a.indexOf(v) === i).join("\u060C ").slice(0, 120), after: to });
        return json({ ok: true, count: moved.length, moved, skipped, moves });
      }
      if (p === "/api/freeze") {
        const raw = await kvRawGet(env, "freezes");
        const list = raw ? JSON.parse(raw) : [];
        if (req.method === "GET") return json({ freezes: list });
        const b = await req.json().catch(() => ({}));
        if (b.op === "add") {
          if (!b.target) return bad("\u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u062D\u0627\u062C\u0629 \u0627\u0644\u0644\u064A \u062A\u062A\u062C\u0645\u062F");
          if (list.some((f) => f.kind === b.kind && f.target === b.target)) return bad("\u0645\u062A\u062C\u0645\u062F\u0629 \u0623\u0635\u0644\u0627\u064B");
          list.push({ id: Date.now(), kind: String(b.kind || "").slice(0, 30), target: String(b.target).slice(0, 80), label: String(b.label || b.target).slice(0, 100), note: String(b.note || "").slice(0, 160), who: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), ts: (/* @__PURE__ */ new Date()).toISOString() });
        } else if (b.op === "remove") {
          const i2 = list.findIndex((f) => f.id === Number(b.id));
          if (i2 < 0) return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          list.splice(i2, 1);
        } else if (b.op === "bulk") {
          const tg = Array.isArray(b.targets) ? b.targets.slice(0, 4e3) : [];
          if (!tg.length) return bad("\u0645\u0641\u064A\u0634 \u0646\u0627\u0633 \u0645\u062E\u062A\u0627\u0631\u0629");
          if (list.length + tg.length > 8e3) return bad("\u0627\u0644\u062A\u062C\u0645\u064A\u062F \u0643\u0628\u0631 \u0623\u0648\u064A \u2014 \u0641\u0643 \u062F\u0641\u0639\u0629 \u0642\u062F\u064A\u0645\u0629 \u0627\u0644\u0623\u0648\u0644");
          const kind = String(b.kind || "person").slice(0, 30);
          const batch = "bz" + Date.now();
          const ts = (/* @__PURE__ */ new Date()).toISOString();
          const who = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
          const filter = String(b.filter || "").slice(0, 200);
          const note = String(b.note || "").slice(0, 160);
          let added = 0;
          tg.forEach((t) => {
            const target = String(t && t.target || t || "").slice(0, 80);
            if (!target) return;
            if (list.some((f) => f.kind === kind && f.target === target)) return;
            list.push({ id: Date.now() + added, kind, target, label: String(t && t.label || target).slice(0, 100), note, who, ts, batch, filter });
            added++;
          });
          await kvRawPut(env, "freezes", JSON.stringify(list));
          await logEdit(env, { who, what: "\u062A\u062B\u0628\u064A\u062A \u0634\u0631\u064A\u062D\u0629", target: filter || "\u0643\u0644 \u0627\u0644\u0623\u0639\u0636\u0627\u0621", field: "\u0639\u062F\u062F \u0627\u0644\u0623\u0641\u0631\u0627\u062F", before: "", after: added + " \u0641\u0631\u062F" });
          return json({ ok: true, added, batch, freezes: list });
        } else if (b.op === "unbatch") {
          const batch = String(b.batch || "");
          if (!batch) return bad("\u062F\u0641\u0639\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
          const kept = list.filter((f) => f.batch !== batch);
          const removed = list.length - kept.length;
          list.length = 0;
          kept.forEach((f) => list.push(f));
          await kvRawPut(env, "freezes", JSON.stringify(list));
          await logEdit(env, { who: sess.name, what: "\u0641\u0643 \u062F\u0641\u0639\u0629 \u062A\u062C\u0645\u064A\u062F", target: batch, field: "\u0639\u062F\u062F \u0627\u0644\u0623\u0641\u0631\u0627\u062F", before: removed + " \u0645\u062A\u062C\u0645\u0651\u062F", after: "\u0645\u0641\u062A\u0648\u062D" });
          return json({ ok: true, removed, freezes: list });
        } else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        await kvRawPut(env, "freezes", JSON.stringify(list));
        await logEdit(env, { who: sess.name, what: b.op === "remove" ? "\u0641\u0643 \u062A\u062C\u0645\u064A\u062F" : "\u062A\u062C\u0645\u064A\u062F", target: b.label || b.target || "", field: b.kind || "", before: b.op === "remove" ? "\u0645\u062A\u062C\u0645\u0651\u062F" : "\u0645\u0641\u062A\u0648\u062D", after: b.op === "remove" ? "\u0645\u0641\u062A\u0648\u062D" : "\u0645\u062A\u062C\u0645\u0651\u062F" });
        return json({ ok: true, freezes: list });
      }
      if (p === "/api/act") {
        let list = await kvJson(env, "acts", null);
        if (!list) list = [{ id: "camp2027", name: "\u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667", kind: "\u0645\u0639\u0633\u0643\u0631", closed: false, regs: [] }];
        if (req.method === "GET") return json({ acts: list });
        const b = await req.json().catch(() => ({}));
        const actorX = String(sess.name || "أدمن");
        const extra = {};
        const a = list.find((x2) => x2.id === b.id);
        if (b.op === "add") {
          list.push({ id: "a" + Date.now(), name: String(b.name || "\u0646\u0634\u0627\u0637").slice(0, 60), kind: String(b.kind || "\u0646\u0634\u0627\u0637").slice(0, 20), closed: false, regs: [], price: String(b.kind || "") === "معسكر" ? Number(b.price || 0) : 0 });
        } else if (!a) return bad("\u0627\u0644\u0646\u0634\u0627\u0637 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
        else if (b.op === "register") {
          /* C5: النشاط المقفول ما يقبلش تسجيل جديد */
          if (a.closed) return bad("النشاط مقفول — مينفعش تسجيل جديد", 400);
          /* مفتاح مش موجود في الأفراد = تسجيل وهمي، فبيرفض بدل ما يقبله ويكتبه في القايمة */
          const keyReg = String(b.key || "").trim();
          if (!keyReg) return bad("اختار الفرد", 400);
          let memReg = null;
          try { memReg = await env.DB.prepare("SELECT id FROM members WHERE k = ?").bind(keyReg).first(); } catch (e) { memReg = null; }
          if (!memReg) {
            const secReg = keyReg.split("|")[0];
            const noReg = Number(keyReg.split("|")[1] || 0);
            if (secReg && noReg) { try { memReg = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND roster_no = ?").bind(secReg, noReg).first(); } catch (e) { memReg = null; } }
          }
          if (!memReg) return bad("الفرد مش موجود", 404);
          if (!a.regs.includes(keyReg)) a.regs.push(keyReg);
          if (a.kind === "معسكر") {
            const csR = campCasesOf(a);
            const cR = csR.find((c) => String(c.id) === String(b.caseId || "")) || null;
            if (cR) { a.caseOf = a.caseOf || {}; a.caseOf[String(b.key)] = String(cR.id); await campCharge(env, a, String(b.key), "set", actorX, cR.price); }
            else await campCharge(env, a, String(b.key), "add", actorX);
          } else {
            /* النشاط العادي: تسجيل بمبلغ صفر — بيتخزن في نفس جدول تسجيلات المعسكر عشان يفضل بعد التحديث،
               ومن غير أي أثر على فلوس المعسكر (سعر النشاط صفر). */
            await campCharge(env, a, String(b.key), "add", actorX, 0);
          }
        } else if (b.op === "unregister") {
          a.regs = a.regs.filter((k) => k !== String(b.key));
          if (a.caseOf) delete a.caseOf[String(b.key)];
          await campCharge(env, a, String(b.key), "del", actorX);
        } else if (b.op === "addcase") {
          if (a.kind !== "معسكر") return bad("الحالات للمعسكر بس");
          const nmC = String(b.name || "").trim();
          const prC = Number(b.price);
          if (!nmC) return bad("اكتب اسم الحالة");
          if (!(prC >= 0)) return bad("سعر الحالة لازم صفر أو أكتر");
          a.cases = Array.isArray(a.cases) ? a.cases : [];
          a.cases.push({ id: "c" + Date.now(), name: nmC.slice(0, 40), price: prC });
          extra.cases = a.cases.length;
        } else if (b.op === "editcase") {
          const csE = Array.isArray(a.cases) ? a.cases : [];
          const cE = csE.find((x) => String(x.id) === String(b.caseId));
          if (!cE) return bad("الحالة مش موجودة", 404);
          if (b.name != null && String(b.name).trim()) cE.name = String(b.name).trim().slice(0, 40);
          if (b.price != null) {
            const prE = Number(b.price);
            if (!(prE >= 0)) return bad("سعر الحالة لازم صفر أو أكتر");
            if (prE !== Number(cE.price || 0)) {
              cE.price = prE;
              // السعر الجديد بيمشي على كل اللي على الحالة، وكل تغيير بيتسجل باسمه
              extra.cascaded = 0;
              for (const kE of (a.regs || [])) {
                if (String((a.caseOf || {})[kE] || "") === String(cE.id)) { await campCharge(env, a, String(kE), "set", actorX, prE); extra.cascaded++; }
              }
            }
          }
        } else if (b.op === "delcase") {
          const csD = Array.isArray(a.cases) ? a.cases : [];
          const cD = csD.find((x) => String(x.id) === String(b.caseId));
          if (!cD) return bad("الحالة مش موجودة", 404);
          const onD = (a.regs || []).filter((kD) => String((a.caseOf || {})[kD] || "") === String(cD.id));
          if (onD.length) return bad("الحالة عليها " + onD.length + " فرد — انقلهم لحالة تانية الأول", 400);
          a.cases = csD.filter((x) => String(x.id) !== String(cD.id));
        } else if (b.op === "setcase") {
          if (a.kind !== "معسكر") return bad("الحالات للمعسكر بس");
          const kS = String(b.key || "");
          if (!(a.regs || []).includes(kS)) return bad("الفرد ده مش مسجل في المعسكر", 400);
          const cidS = String(b.caseId || "");
          a.caseOf = a.caseOf || {};
          if (!cidS) { delete a.caseOf[kS]; await campCharge(env, a, kS, "del", actorX); }
          else {
            const cS = (Array.isArray(a.cases) ? a.cases : []).find((x) => String(x.id) === cidS);
            if (!cS) return bad("الحالة مش موجودة", 404);
            a.caseOf[kS] = cidS;
            await campCharge(env, a, kS, "set", actorX, cS.price);
          }
        } else if (b.op === "setprice") {
          if (a.kind !== "معسكر") return bad("السعر للمعسكر بس");
          const prS = Number(b.price);
          if (!(prS >= 0)) return bad("السعر لازم صفر أو أكتر");
          if (!(a.regs || []).includes(String(b.key))) return bad("الفرد ده مش مسجل في المعسكر", 400);
          await campCharge(env, a, String(b.key), "set", actorX, prS);
        } else if (b.op === "close") a.closed = true;
        else if (b.op === "reopen") a.closed = false;
        else if (b.op === "open") a.closed = false;
        else if (b.op === "remove") {
          if (a.kind === "معسكر") { for (const k2 of (a.regs || [])) await campCharge(env, a, k2, "del", String(sess.name || "أدمن")); }
          list = list.filter((x2) => x2.id !== b.id);
        }
        else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        await kvPut(env, "acts", list);
        return json(Object.assign({ ok: true, acts: list }, extra));
      }
      if (p === "/api/camp") {
        const DEF = { price: 1800, days: 5, buses: [{ name: "\u0623\u062A\u0648\u0628\u064A\u0633 \u0661", cap: 52 }, { name: "\u0623\u062A\u0648\u0628\u064A\u0633 \u0662", cap: 52 }], sched: [], duty: [], teams: [], occ: [], expenses: [] };
        const ensureCamp = /* @__PURE__ */ __name(async () => {
          let r = await env.DB.prepare("SELECT * FROM rel_camp ORDER BY id LIMIT 1").first();
          if (!r) {
            await env.DB.prepare("INSERT INTO rel_camp(name, price, days, config) VALUES('\u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667', 1800, 5, '{}')").run();
            r = await env.DB.prepare("SELECT * FROM rel_camp ORDER BY id LIMIT 1").first();
          }
          return r;
        }, "ensureCamp");
        const readCamp = /* @__PURE__ */ __name((r) => {
          let cfg2 = {};
          try {
            cfg2 = r.config ? JSON.parse(r.config) : {};
          } catch (e) {
          }
          const c2 = Object.assign({}, DEF, cfg2, { price: Number(r.price || 0), days: Number(r.days || 5) });
          ["buses", "sched", "duty", "teams", "occ", "expenses"].forEach((k) => {
            if (!Array.isArray(c2[k])) c2[k] = DEF[k];
          });
          return c2;
        }, "readCamp");
        let row = { id: 1, price: 1800, days: 5, config: "" };
        const cvCamp = await kvJson(env, "camp", null);
        if (cvCamp) row = { id: 1, price: Number(cvCamp.price || 1800), days: Number(cvCamp.days || 5), config: JSON.stringify(cvCamp) };
        const c0 = readCamp(row);
        if (req.method === "GET") return json({ camp: c0, campId: row.id, src: "d1" });
        const b = await req.json().catch(() => ({}));
        const c = Object.assign({}, c0);
        if (b.op === "set") {
          Object.assign(c, b.patch || {});
        } else if (b.op === "push") {
          const k = b.list;
          if (!Array.isArray(c[k])) return bad("\u0642\u0627\u064A\u0645\u0629 \u063A\u0644\u0637");
          c[k].push(b.item);
        } else if (b.op === "remove") {
          const k = b.list;
          if (!Array.isArray(c[k])) return bad("\u0642\u0627\u064A\u0645\u0629 \u063A\u0644\u0637");
          c[k].splice(Number(b.index), 1);
        } else if (b.op === "score") {
          const t = (c.teams || []).find((x2) => x2.name === b.name);
          if (!t) return bad("\u0627\u0644\u0641\u0631\u064A\u0642 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          t.points = Number(t.points || 0) + Number(b.delta || 0);
        } else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        const cfg = Object.assign({}, c);
        delete cfg.price;
        delete cfg.days;
        /* المعسكر بيتحفظ في مفتاح KV اسمه camp — مفيش جدول تاني */
        await kvPut(env, "camp", c);
        return json({ ok: true, camp: c, campId: row.id, src: "d1" });
      }
      if (p === "/api/backup" && req.method === "POST") {
        const r = await takeSnapshot(env, { auto: false, reason: "manual", who: String(sess && sess.name || "") });
        await logEdit(env, { who: String(sess && sess.name || ""), what: "نسخة احتياطية", target: String(r.rec.id), field: "حجم", before: "", after: String(r.rec.bytes) });
        return json({ ok: true, backups: r.list, made: r.rec });
      }
      if (p === "/api/backup/restore" && req.method === "POST") {
        if (!sess || sess.kind !== "master") return json({ error: "\u0627\u0644\u0627\u0633\u062a\u0631\u062c\u0627\u0639 \u0644\u0644\u0623\u062f\u0645\u0646 \u0627\u0644\u0631\u0626\u064a\u0633\u064a \u0628\u0633", need: "master", code: 403 }, 403);
        const bR = await req.json().catch(() => ({}));
        if (String(bR.confirm || "").trim() !== "\u0627\u0633\u062a\u0631\u062c\u0627\u0639") return bad("\u0627\u0643\u062a\u0628 \u0643\u0644\u0645\u0629 \u00AB\u0627\u0633\u062a\u0631\u062c\u0627\u0639\u00BB \u0644\u0644\u062a\u0623\u0643\u064a\u062f", 400);
        const idR = String(bR.id || "").replace(/[^0-9]/g, "");
        const rawSnap = idR ? await env.SCOUT_KV.get("backup:" + idR) : null;
        if (!rawSnap) return bad("\u0627\u0644\u0646\u0633\u062e\u0629 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f\u0629", 404);
        let snapR = null;
        try { snapR = JSON.parse(rawSnap); } catch (e) { return bad("\u0627\u0644\u0646\u0633\u062e\u0629 \u0645\u0634 \u0633\u0644\u064a\u0645\u0629", 400); }
        const resR = await restoreSnapshot(env, snapR);
        await logEdit(env, { who: "\u0627\u0644\u0623\u062f\u0645\u0646 \u0627\u0644\u0631\u0626\u064a\u0633\u064a", what: "\u0627\u0633\u062a\u0631\u062c\u0627\u0639 \u0646\u0633\u062e\u0629", target: idR, field: "\u062c\u062f\u0627\u0648\u0644", before: "", after: String(resR.tables) + " \u062c\u062f\u0648\u0644 \u00b7 " + String(resR.rows) + " \u0633\u0637\u0631" });
        return json({ ok: true, restored: resR, id: idR });
      }
      if (p === "/api/backup" && req.method === "GET" && u.searchParams.get("id")) {
        // النسخة الكاملة فيها ملح وهاش الحسابات: تنزيلها للأدمن الرئيسي بس، وبيتسجل مين نزّلها
        if (!sess || sess.kind !== "master") return json({ error: "تنزيل النسخة الاحتياطية للأدمن الرئيسي بس", need: "master", code: 403 }, 403);
        const idB = String(u.searchParams.get("id")).replace(/[^0-9]/g, "");
        const snapB = await env.SCOUT_KV.get("backup:" + idB);
        if (!snapB) return bad("النسخة مش موجودة", 404);
        await logEdit(env, { who: String(sess.name || "الأدمن"), what: "تنزيل نسخة احتياطية", target: idB, field: "حجم", before: "", after: String(snapB.length) });
        return new Response(snapB, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      }
      if (p === "/api/backup" && req.method === "GET") {
        const raw = await env.SCOUT_KV.get("backups");
        return json({ backups: raw ? JSON.parse(raw) : [] });
      }
      if (p === "/api/tpl") {
        const gt = /* @__PURE__ */ __name(async (k) => {
          const v = await kvRawGet(env, k);
          try {
            return v ? JSON.parse(v) : null;
          } catch (e) {
            return null;
          }
        }, "gt");
        const b64ToU8 = /* @__PURE__ */ __name((b64) => {
          const bin = atob(b64);
          const u2 = new Uint8Array(bin.length);
          for (let i2 = 0; i2 < bin.length; i2++) u2[i2] = bin.charCodeAt(i2);
          return u2;
        }, "b64ToU8");
        const u8ToB64 = /* @__PURE__ */ __name((u2) => {
          let out = "";
          const CH = 32768;
          for (let i2 = 0; i2 < u2.length; i2 += CH) out += String.fromCharCode.apply(null, u2.subarray(i2, i2 + CH));
          return btoa(out);
        }, "u8ToB64");
        const FIELDS = /* @__PURE__ */ __name((txt) => {
          const set = {};
          String(txt).replace(/\{\{\s*([^{}]{1,40}?)\s*\}\}/g, (m, k) => {
            set[k] = 1;
            return m;
          });
          return Object.keys(set);
        }, "FIELDS");
        const meta = await gt("tpl_meta") || [];
        if (req.method === "GET") return json({ templates: meta });
        const body = await req.json().catch(() => ({}));
        if (body.op === "add") {
          const name = String(body.name || "").slice(0, 80);
          const fname = String(body.filename || "").slice(0, 120);
          const b64 = String(body.dataB64 || "");
          if (!name || !b64) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0633\u0645 \u0648\u0645\u0644\u0641");
          if (b64.length > 6 * 1024 * 1024) return bad("\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u2014 \u0623\u0642\u0635\u0649 4 \u0645\u064A\u062C\u0627");
          const ext = (fname.split(".").pop() || "").toLowerCase();
          if (["docx", "xlsx", "csv", "txt", "html"].indexOf(ext) < 0) return bad("\u0627\u0644\u0646\u0648\u0639 \u062F\u0647 \u0645\u0634 \u0645\u062F\u0639\u0648\u0645 \u2014 Word (docx) \u0623\u0648 Excel (xlsx) \u0623\u0648 CSV");
          const id = "tp" + Date.now();
          let fields = [];
          try {
            const u82 = b64ToU8(b64);
            if (ext === "docx" || ext === "xlsx") {
              const z = unzipSync(u82);
              let all = "";
              Object.keys(z).forEach((k) => {
                if (/\.xml$/.test(k) && /document|header|footer|sharedStrings|worksheets/.test(k)) {
                  try {
                    all += strFromU8(z[k]);
                  } catch (e) {
                  }
                }
              });
              fields = FIELDS(all);
            } else fields = FIELDS(strFromU8(u82));
          } catch (e) {
            return bad("\u0645\u0634 \u0642\u0627\u062F\u0631 \u0623\u0642\u0631\u0627 \u0627\u0644\u0645\u0644\u0641 \u2014 \u0627\u062A\u0623\u0643\u062F \u0625\u0646\u0647 Word/Excel \u0633\u0644\u064A\u0645");
          }
          if (!fields.length) return bad("\u0645\u0641\u064A\u0634 \u062D\u0642\u0648\u0644 {{...}} \u0641\u064A \u0627\u0644\u0642\u0627\u0644\u0628 \u2014 \u062D\u0637 \u062D\u0642\u0648\u0644 \u0632\u064A {{\u0627\u0644\u0627\u0633\u0645}} \u062C\u0648\u0647 \u0627\u0644\u0645\u0644\u0641");
          await kvRawPut(env, "tpl:" + id, b64);
          meta.push({ id, name, kind: ext, size: Math.round(b64.length * 0.75), fields, who: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), ts: (/* @__PURE__ */ new Date()).toISOString() });
          await kvRawPut(env, "tpl_meta", JSON.stringify(meta));
          await logEdit(env, { who: sess.name, what: "\u0631\u0641\u0639 \u0642\u0627\u0644\u0628", target: name, field: "\u062D\u0642\u0648\u0644", before: "", after: fields.length + " \u062D\u0642\u0644" });
          return json({ ok: true, template: meta[meta.length - 1] });
        }
        if (body.op === "del") {
          const id = String(body.id || "");
          const i2 = meta.findIndex((t) => t.id === id);
          if (i2 < 0) return bad("\u0627\u0644\u0642\u0627\u0644\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          meta.splice(i2, 1);
          await kvRawPut(env, "tpl_meta", JSON.stringify(meta));
          if (tablesMode(env)) { try { await env.DB.prepare("DELETE FROM doc_tpl WHERE key = ?").bind("tpl:" + id).run(); } catch (e) {} }
          await logEdit(env, { who: sess.name, what: "\u062D\u0630\u0641 \u0642\u0627\u0644\u0628", target: id, field: "", before: "\u0645\u0648\u062C\u0648\u062F", after: "\u0645\u062D\u0630\u0648\u0641" });
          return json({ ok: true, templates: meta });
        }
        if (body.op === "fill") {
          const t = meta.find((x2) => x2.id === String(body.id || ""));
          if (!t) return bad("\u0627\u0644\u0642\u0627\u0644\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const raw = await env.SCOUT_KV.get("tpl:" + t.id);
          if (!raw) return bad("\u0627\u0644\u0642\u0627\u0644\u0628 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const vals = body.values && typeof body.values === "object" ? body.values : {};
          const rep = /* @__PURE__ */ __name((str) => String(str).replace(/\{\{\s*([^{}]{1,40}?)\s*\}\}/g, (m, k) => vals[k] == null ? "" : String(vals[k])), "rep");
          try {
            const u82 = b64ToU8(raw);
            let out, mime;
            if (t.kind === "docx" || t.kind === "xlsx") {
              const z = unzipSync(u82);
              const z2 = {};
              Object.keys(z).forEach((k) => {
                z2[k] = /\.xml$/.test(k) && /document|header|footer|sharedStrings|worksheets/.test(k) ? strToU8(rep(strFromU8(z[k]))) : z[k];
              });
              out = zipSync(z2);
              mime = t.kind === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            } else {
              out = strToU8(rep(strFromU8(u82)));
              mime = t.kind === "html" ? "text/html; charset=utf-8" : "text/csv; charset=utf-8";
            }
            const outName = String(body.filename || t.name + " \u2014 \u0645\u062A\u0645\u0644\u064A." + t.kind).slice(0, 120);
            return json({ ok: true, filename: outName, mime, dataB64: u8ToB64(out), bytes: out.length });
          } catch (e) {
            return bad("\u0645\u0634 \u0642\u0627\u062F\u0631 \u0623\u0645\u0644\u0623 \u0627\u0644\u0642\u0627\u0644\u0628: " + String(e && e.message || e).slice(0, 80));
          }
        }
        return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/import") {
        const gi = /* @__PURE__ */ __name(async (k) => {
          const v = await env.SCOUT_KV.get(k);
          try {
            return v ? JSON.parse(v) : null;
          } catch (e) {
            return null;
          }
        }, "gi");
        // D-22: كل خانة مدعومة بتتطبق على الفرد عبر نفس مسار التعديل. اللي مش له مقابل في
        // MEMBER_FIELDS بيتشال من القايمة خالص عشان ما يتوهمش المستخدم إنه هيتطبق.
        const IMPORT_MAP = { name: "name", ph: "phone1", st: "stage", pd: "birth", rq: "req", h: "health", nt: "notes", sib: "has_sib", sibn: "sib_name", p1: "p1", p2: "p2", p3: "p3" };
        const FIELDS = Object.keys(IMPORT_MAP).filter((k2) => !!MEMBER_FIELDS[IMPORT_MAP[k2]]).concat(["s"]);
        const log = await gi("imports") || [];
        if (req.method === "GET") {
          const patches = {};
          log.forEach((e) => (e.items || []).forEach((it) => {
            patches[it.key] = patches[it.key] || {};
            patches[it.key][it.field] = it.value;
          }));
          return json({ patches, log: log.slice(-40), fields: FIELDS });
        }
        const b = await req.json().catch(() => ({}));
        if (b.op === "apply") {
          const rawItems = (Array.isArray(b.items) ? b.items : []).slice(0, 5e3).map((it) => ({ key: String(it.key || "").slice(0, 120), field: String(it.field || ""), value: it.value }));
          // D-21: خانة مش معروفة تترفض بسبب واضح بدل ما تتشال في صمت
          const unknownFields = rawItems.filter((it) => it.key && it.field && FIELDS.indexOf(it.field) < 0).map((it) => ({ key: it.key, field: it.field, reason: "\u062E\u0627\u0646\u0629 \u0645\u0634 \u0645\u0639\u0631\u0648\u0641\u0629 \u2014 \u0627\u0644\u0645\u0633\u0645\u0648\u062D: " + FIELDS.join(" ") }));
          if (unknownFields.length) return json({ ok: false, error: "\u0627\u0644\u0645\u0644\u0641 \u0641\u064A\u0647 \u0623\u0639\u0645\u062F\u0629 \u0645\u0634 \u0645\u0639\u0631\u0648\u0641\u0629 \u2014 \u0645\u0641\u064A\u0634 \u0623\u064A \u0643\u062A\u0627\u0628\u0629", refused: unknownFields, needs_confirm: false, code: 400 }, 400);
          const items = rawItems.filter((it) => it.key && FIELDS.indexOf(it.field) >= 0);
          if (!items.length) return bad("\u0645\u0641\u064A\u0634 \u062A\u063A\u064A\u064A\u0631\u0627\u062A");
          // D-21: صفوف ناقصة أو مكررة ترفض الملف كله، ومفيش أي كتابة
          const badRows = [];
          const seenSig = /* @__PURE__ */ new Set();
          items.forEach((it, idx2) => {
            if (!it.key || !it.field) {
              badRows.push({ row: idx2 + 1, key: it.key || "", field: it.field || "", reason: "\u0635\u0641 \u0646\u0627\u0642\u0635 \u2014 \u0644\u0627\u0632\u0645 \u0631\u0642\u0645 \u0627\u0644\u0641\u0631\u062F \u0648\u0627\u0644\u062E\u0627\u0646\u0629" });
              return;
            }
            const sig = it.key + "|" + it.field;
            if (seenSig.has(sig)) badRows.push({ row: idx2 + 1, key: it.key, field: it.field, reason: "\u0635\u0641 \u0645\u0643\u0631\u0631 \u2014 \u0646\u0641\u0633 \u0627\u0644\u0641\u0631\u062F \u0648\u0627\u0644\u062E\u0627\u0646\u0629" });
            seenSig.add(sig);
          });
          if (badRows.length) return json({ ok: false, error: "\u0627\u0644\u0645\u0644\u0641 \u0641\u064A\u0647 \u0635\u0641\u0648\u0641 \u0645\u0631\u0641\u0648\u0636\u0629 \u2014 \u0645\u0641\u064A\u0634 \u0623\u064A \u0643\u062A\u0627\u0628\u0629", refused: badRows, needs_confirm: false, code: 400 }, 400);
          // installments: the import logs the plan, and must also apply the installment change
          // to the member row, through the same gate as the member edit (money permission,
          // non-negative amount, audit entry).
          // D-22: كل الصفوف بتتطبق على الفرد عبر نفس مسار تعديل الفرد (نفس التحقق)
          const applied = [];
          const refused = [];
          const byKey = {};
          items.forEach((it) => { (byKey[it.key] = byKey[it.key] || []).push(it); });
          // D-21: فحص مسبق — أي فرد مش موجود أو أي خانة مش مدعومة ترفض العملية كلها قبل أي كتابة
          const preRef = [];
          for (const kk of Object.keys(byKey)) {
            const mrow0 = await env.DB.prepare("SELECT id FROM members WHERE k = ?").bind(String(kk)).first();
            if (!mrow0) byKey[kk].forEach((it) => preRef.push({ key: kk, field: it.field, reason: "\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }));
            if (!byKey[kk].some((it) => !!IMPORT_MAP[it.field] || it.field === "s")) byKey[kk].forEach((it) => preRef.push({ key: kk, field: it.field, reason: "\u062E\u0627\u0646\u0629 \u0645\u0634 \u0645\u062F\u0639\u0648\u0645\u0629" }));
            // D-23: فحص النقل قبل أي كتابة — قطاع معروف والمرحلة من القطاع الجديد
            const secPre = byKey[kk].find((it) => it.field === "s");
            if (secPre && mrow0) {
              const stPre = byKey[kk].find((it) => it.field === "st");
              const curP = await env.DB.prepare("SELECT stage FROM members WHERE id = ?").bind(mrow0.id).first();
              const stageT = stPre ? String(stPre.value) : String((curP && curP.stage) || "");
              const lstP = STAGE_BY_SECTOR[sectorKey(String(secPre.value))] || [];
              if (!lstP.length) byKey[kk].forEach((it) => preRef.push({ key: kk, field: it.field, reason: "\u0627\u0644\u0642\u0637\u0627\u0639 \u00AB" + String(secPre.value) + "\u00BB \u0645\u0634 \u0645\u0639\u0631\u0648\u0641" }));
              else if (!stageAllowed(String(secPre.value), stageT)) byKey[kk].forEach((it) => preRef.push({ key: kk, field: it.field, reason: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u00AB" + stageT + "\u00BB \u0645\u0634 \u0645\u0646 \u0642\u0637\u0627\u0639 " + String(secPre.value) }));
            }
          }
          if (!canWrite(sess, "money") && items.some((it) => ["p1", "p2", "p3"].indexOf(it.field) >= 0)) {
            preRef.push({ key: "", field: "p1", reason: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0623\u0642\u0633\u0627\u0637 \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0641\u0644\u0648\u0633" });
          }
          if (preRef.length) return json({ ok: false, error: "\u0641\u064A \u0635\u0641\u0648\u0641 \u0647\u062A\u0631\u0641\u0636 \u2014 \u0645\u0641\u064A\u0634 \u0623\u064A \u0643\u062A\u0627\u0628\u0629 \u0644\u062D\u062F \u0645\u0627 \u062A\u0623\u0643\u062F", refused: preRef, needs_confirm: true, code: 400 }, 400);
          for (const kk of Object.keys(byKey)) {
            const mrow = await env.DB.prepare("SELECT id FROM members WHERE k = ?").bind(String(kk)).first();
            if (!mrow) {
              byKey[kk].forEach((it) => refused.push({ key: kk, field: it.field, reason: "\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F" }));
              continue;
            }
            const patch = {};
            byKey[kk].forEach((it) => { const f = IMPORT_MAP[it.field]; if (f) patch[f] = it.value; });
            if (!Object.keys(patch).length) {
              byKey[kk].forEach((it) => refused.push({ key: kk, field: it.field, reason: "\u062E\u0627\u0646\u0629 \u0645\u0634 \u0645\u062F\u0639\u0648\u0645\u0629" }));
              continue;
            }
            // D-23/D-25: القطاع بيتغير بمسار النقل نفسه، مش بتعديل حقل
            const secIt = byKey[kk].find((it) => it.field === "s");
            if (secIt) {
              const stIt = byKey[kk].find((it) => it.field === "st");
              const curRow = await env.DB.prepare("SELECT stage FROM members WHERE id = ?").bind(mrow.id).first();
              const mv = await transferMember(env, sess, { id: mrow.id, sector: secIt.value,
                stage: stIt ? stIt.value : String((curRow && curRow.stage) || ""), reason: "\u0627\u0633\u062A\u064A\u0631\u0627\u062F" });
              if (mv && mv.error) {
                byKey[kk].forEach((it) => refused.push({ key: kk, field: it.field, reason: String(mv.error) }));
                continue;
              }
              applied.push({ key: kk, field: "s", value: secIt.value, changed: true });
            }
            if (!Object.keys(patch).length) {
              if (secIt) continue;
              byKey[kk].forEach((it) => refused.push({ key: kk, field: it.field, reason: "\u062E\u0627\u0646\u0629 \u0645\u0634 \u0645\u062F\u0639\u0648\u0645\u0629" }));
              continue;
            }
            const res = await applyMemberEdit(env, sess, [mrow.id], patch, String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645"), false);
            if (res && res.error) {
              byKey[kk].forEach((it) => refused.push({ key: kk, field: it.field, reason: String(res.error) }));
            } else {
              byKey[kk].forEach((it) => applied.push({ key: kk, field: it.field, value: it.value, changed: !!(res && res.updated) }));
            }
          }

          const people = new Set(items.map((i2) => i2.key)).size;
          const rec = { id: Date.now(), ts: (/* @__PURE__ */ new Date()).toISOString(), who: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), note: String(b.note || "").slice(0, 160), count: items.length, people, items };
          log.push(rec);
          while (log.length > 60) log.shift();
          await env.SCOUT_KV.put("imports", JSON.stringify(log));
          await logEdit(env, { who: rec.who, what: "\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0645\u0644\u0641", target: rec.people + " \u0641\u0631\u062F", field: "\u0635\u0641\u0648\u0641 " + items.length + " \u00B7 \u0627\u062A\u0637\u0628\u0642 " + applied.length + " \u00B7 \u0627\u062A\u0631\u0641\u0636 " + refused.length + " \u00B7 " + rec.note, before: "", after: rec.count + " \u062A\u063A\u064A\u064A\u0631" });
          if (refused.length) {
            return json({
              ok: false, partial: applied.length > 0, code: applied.length ? 200 : 400,
              error: "\u0627\u062a\u0637\u0628\u0642 " + applied.length + " \u0648\u0627\u062a\u0631\u0641\u0636 " + refused.length + " \u2014 \u0634\u0648\u0641 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644",
              applied, refused,
              rec: { id: rec.id, ts: rec.ts, count: rec.count, people: rec.people }
            }, applied.length ? 200 : 400);
          }
          return json({ ok: true, applied, refused, rec: { id: rec.id, ts: rec.ts, count: rec.count, people: rec.people } });
        }
        if (b.op === "revert") {
          const id = Number(b.id);
          const i2 = log.findIndex((e) => e.id === id);
          if (i2 < 0) return bad("\u0627\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const removed = log[i2].count;
          log.splice(i2, 1);
          await env.SCOUT_KV.put("imports", JSON.stringify(log));
          await logEdit(env, { who: sess.name, what: "\u0631\u062C\u0648\u0639 \u0627\u0633\u062A\u064A\u0631\u0627\u062F", target: "\u0627\u0633\u062A\u064A\u0631\u0627\u062F " + id, field: "\u0639\u062F\u062F \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A", before: removed + " \u062A\u063A\u064A\u064A\u0631", after: "0" });
          return json({ ok: true, removed });
        }
        return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/export") {
        const what = new URL(req.url).searchParams.get("what") || "all";
        const out = { exported_at: (/* @__PURE__ */ new Date()).toISOString(), what };
        const g = /* @__PURE__ */ __name(async (k) => {
          const v = await env.SCOUT_KV.get(k);
          try {
            return v ? JSON.parse(v) : null;
          } catch (e) {
            return v;
          }
        }, "g");
        if (what === "pays" || what === "all") {
          out.pays = await g("ledger");
          const exC = await extraReceiptSet(env);
          (out.pays || []).forEach((x2) => { if (exC.has(String(x2.receipt || ""))) x2.extra = true; });
        }
        if (what === "store" || what === "all") out.store = await g("store");
        if (what === "camp" || what === "all") out.camp = await g("camp");
        if (what === "acts" || what === "all") out.acts = await g("acts");
        if (what === "subs" || what === "all") out.subs = await g("subs");
        if (what === "logins" || what === "all") out.logins = await g("logins");
        return json(out);
      }
      if (p === "/api/build" || p.indexOf("/api/") === 0) {
        await rulesTableEnsure(env);
      }
      if (p === "/api/build") {
        var EN = (typeof process !== "undefined" && process && process.env) ? process.env : {};
        return json({ stamp: BUILD_STAMP, commit: EN.RENDER_GIT_COMMIT || "", branch: EN.RENDER_GIT_BRANCH || "", service: EN.RENDER_SERVICE_ID || "" });
      }
      if (p === "/api/rules") {
        if (req.method === "GET") {
          await rulesTableEnsure(env);
          const kvR = await rulesTableLoad(env);
          const list = RULE_DEFS.map((d) => {
            const st = kvR[d.key];
            return st
              ? Object.assign({}, d, { value: String(st.value), enabled: st.enabled === false ? 0 : 1, updated_at: st.at || null, updated_by: st.by || "", source: "stored" })
              : Object.assign({}, d, { enabled: 1, updated_at: null, updated_by: "", source: "default" });
          });
          return json({ rules: list, src: "kv-rules" });
        }
        if (!canWrite(sess, "view")) return json({ error: "\u0627\u0644\u062a\u0639\u062f\u064a\u0644 \u0645\u062d\u062a\u0627\u062c \u0635\u0644\u0627\u062d\u064a\u0629 \u062a\u0639\u062f\u064a\u0644", need: "view", code: 403 }, 403);
        const bR = await req.json().catch(() => ({}));
        const keyR = String(bR.key || "").slice(0, 40);
        const defR = RULE_DEFS.find((x) => x.key === keyR);
        if (!defR) return bad("\u0627\u0644\u0642\u0627\u0639\u062f\u0629 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f\u0629", 404);
        if (bR.op === "toggle") {
          const kvT = await rulesLoad(env);
          const curT = kvT[keyR] ? kvT[keyR].enabled !== false : true;
          kvT[keyR] = {
            value: kvT[keyR] ? String(kvT[keyR].value) : String(defR.value),
            enabled: !curT,
            at: (/* @__PURE__ */ new Date()).toISOString(),
            by: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40)
          };
          await rulesSave(env, kvT);
          await logEdit(env, { who: sess.name, what: "\u062a\u0634\u063a\u064a\u0644/\u0625\u064a\u0642\u0627\u0641 \u0642\u0627\u0639\u062f\u0629", target: defR.label || keyR, field: keyR, before: curT ? "\u0634\u063a\u0627\u0644\u0629" : "\u0645\u0642\u0641\u0648\u0644\u0629", after: curT ? "\u0645\u0642\u0641\u0648\u0644\u0629" : "\u0634\u063a\u0627\u0644\u0629" });
          return json({ ok: true, key: keyR, enabled: !curT, src: "kv-rules" });
        }
        const valR = String(bR.value == null ? "" : bR.value).trim().slice(0, 60);
        if (defR.kind === "num") {
          if (!/^-?\d+(\.\d+)?$/.test(valR)) return bad("\u0627\u0644\u0642\u064a\u0645\u0629 \u0644\u0627\u0632\u0645 \u0631\u0642\u0645");
          if (Number(valR) < 0) return bad("\u0627\u0644\u0642\u064a\u0645\u0629 \u0645\u0627\u064a\u0646\u0641\u0639\u0634 \u062a\u0643\u0648\u0646 \u0633\u0627\u0644\u0628\u0629");
        }
        if (defR.kind === "bool" && valR !== "0" && valR !== "1") return bad("\u0627\u0644\u0642\u064a\u0645\u0629 0 \u0623\u0648 1");
        const kvW = await rulesLoad(env);
        const beforeR = kvW[keyR] ? String(kvW[keyR].value) : String(defR.value);
        kvW[keyR] = { value: valR, enabled: kvW[keyR] ? kvW[keyR].enabled !== false : true, at: (/* @__PURE__ */ new Date()).toISOString(), by: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40) };
        await rulesSave(env, kvW);
        await logEdit(env, { who: sess.name, what: "\u062a\u0639\u062f\u064a\u0644 \u0642\u0627\u0639\u062f\u0629", target: defR.label || keyR, field: keyR, before: beforeR, after: valR });
        return json({ ok: true, key: keyR, value: valR, src: "kv-rules" });
      }
      if (p === "/api/structure") {
        if (req.method === "GET") {
          const raw = await kvRawGet(env, "structure");
          const pos = await env.DB.prepare("SELECT p.id, p.label, p.title_id, p.dept_id, p.member_id, m.name AS member_name, m.sector, t.name AS title_name, d.name AS dept_name FROM rel_position p LEFT JOIN members m ON m.id = p.member_id LEFT JOIN lk_title t ON t.id = p.title_id LEFT JOIN lk_dept d ON d.id = p.dept_id ORDER BY p.id").all();
          return json({ structure: raw ? JSON.parse(raw) : null, positions: pos.results || [], src: "d1" });
        }
        const b = await req.json().catch(() => ({}));
        if (b.op === "apply") {
          const positions = Array.isArray(b.positions) ? b.positions.slice(0, 400) : [];
          const titles = Array.isArray(b.titles) ? b.titles.slice(0, 200) : [];
      // تحقق هيكلي على السيرفر: ممنوع دورة، وممنوع عقدة تابع لنفسها، وممنوع أب مش موجود.
      // الشاشة بتمنع الدورة من القايمة، لكن السيرفر مش بيعتمد على الشاشة.
      const _sErr = (() => {
        const ids = new Set(positions.map((x) => String(x && x.id)));
        const par = {};
        for (const x of positions) par[String(x && x.id)] = (x && x.parent_id !== null && x.parent_id !== undefined && x.parent_id !== "") ? String(x.parent_id) : null;
        for (const id of ids) {
          const p0 = par[id];
          if (p0 === null) continue;
          if (p0 === id) return "الهيكل مرفوض: منصب " + id + " تابع لنفسه";
          if (!ids.has(p0)) return "الهيكل مرفوض: منصب " + id + " تابع لمنصب مش موجود (" + p0 + ")";
          const seen = new Set([id]);
          let cur = p0, hops = 0;
          while (cur !== null && hops++ < 1000) {
            if (seen.has(cur)) return "الهيكل مرفوض: فيه دورة بين المناصب (" + id + ")";
            seen.add(cur);
            cur = par[cur] === undefined ? null : par[cur];
          }
        }
        return "";
      })();
          if (_sErr) return json({ error: _sErr }, 400);
          const st = { positions, titles, source: String(b.source || "").slice(0, 80), updated: (/* @__PURE__ */ new Date()).toISOString(), by: sess.name };
          await kvRawPut(env, "structure", JSON.stringify(st));
          let rolesN = 0;
          let rolesNew = 0;
          if (Array.isArray(b.roleAssignments) && b.roleAssignments.length) {
            const rawS = await kvRawGet(env, "settings");
            const settings = rawS ? JSON.parse(rawS) : {};
            const ex = Array.isArray(settings.exceptions) ? settings.exceptions : [];
            const rl = Array.isArray(settings.roles) ? settings.roles : [];
            b.roleAssignments.slice(0, 400).forEach((x2) => {
              if (!x2 || !x2.key || !x2.role) return;
              const rname = String(x2.role).trim();
              let role = rl.find((r) => r.id === rname || r.name === rname);
              if (!role) {
                role = { id: "r" + Date.now() + Math.floor(Math.random() * 100), name: rname, perms: {} };
                rl.push(role);
                rolesNew++;
              }
              const found = ex.find((e) => e.key === x2.key);
              if (found) {
                found.role = role.id;
                found.name = x2.name || found.name;
              } else ex.push({ key: x2.key, name: x2.name || "", role: role.id, perms: {} });
              rolesN++;
            });
            settings.exceptions = ex;
            settings.roles = rl;
            await kvPut(env, "settings", settings);
          }
          let posRows = 0;
          let linked = 0;
          const unresolved = [];
          const titleId = {};
          for (const t of titles) {
            const nm = String(t && (t.name || t.title) || "").trim().slice(0, 80);
            if (!nm) continue;
            let row = await env.DB.prepare("SELECT id FROM lk_title WHERE name = ?").bind(nm).first();
            if (!row) {
              const ins = await env.DB.prepare("INSERT INTO lk_title(name, rank) VALUES(?,?)").bind(nm, Number(t && t.rank || 0)).run();
              row = { id: ins.meta && ins.meta.last_row_id || 0 };
            }
            titleId[nm] = row.id;
          }
          const deptId = {};
          if (b.replace !== false) await env.DB.prepare("DELETE FROM rel_position").run();
          for (const pos of positions) {
            if (!pos) continue;
            const label = String(pos.label || pos.name || pos.title || "").trim().slice(0, 80);
            const tname = String(pos.title || "").trim().slice(0, 80);
            const dname = String(pos.dept || pos.unit || "").trim().slice(0, 80);
            let did = null;
            if (dname) {
              if (!deptId[dname]) {
                let d0 = await env.DB.prepare("SELECT id FROM lk_dept WHERE name = ?").bind(dname).first();
                if (!d0) {
                  const i2 = await env.DB.prepare("INSERT INTO lk_dept(name) VALUES(?)").bind(dname).run();
                  d0 = { id: i2.meta && i2.meta.last_row_id || 0 };
                }
                deptId[dname] = d0.id;
              }
              did = deptId[dname];
            }
            const tid = tname ? titleId[tname] || null : null;
            let mid = null;
            const mname = String(pos.member || pos.person || "").trim();
            const msec = String(pos.sector || "").trim();
            if (mname) {
              const mem = msec ? await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND name = ? LIMIT 1").bind(msec, mname).first() : await env.DB.prepare("SELECT id FROM members WHERE name = ? LIMIT 1").bind(mname).first();
              mid = mem ? mem.id : null;
              if (!mem) unresolved.push({ label, member: mname, sector: msec });
            }
            if (mid) linked++;
            await env.DB.prepare("INSERT INTO rel_position(title_id, dept_id, parent_id, member_id, label) VALUES(?,?,?,?,?)").bind(tid, did, null, mid, label).run();
            posRows++;
          }
          await logEdit(env, { who: sess.name, what: "\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0627\u0644\u0647\u064A\u0643\u0644", target: st.source || "\u0645\u0644\u0641", field: "\u0645\u0646\u0627\u0635\u0628", before: "", after: String(positions.length) + " \xB7 \u0645\u0631\u0628\u0648\u0637\u064A\u0646 " + linked });
          return json({ ok: true, positions: positions.length, titles: titles.length, roles: rolesN, rolesNew, d1: { positions: posRows, linked, unresolved } });
        }
        return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/struct/parse" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        const b64 = String(b.dataB64 || "");
        if (!b64) return bad("\u0645\u062D\u062A\u0627\u062C \u0645\u0644\u0641");
        if (b64.length > 7 * 1024 * 1024) return bad("\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u2014 \u0623\u0642\u0635\u0649 5 \u0645\u064A\u062C\u0627");
        const bin = atob(b64);
        const u82 = new Uint8Array(bin.length);
        for (let i2 = 0; i2 < bin.length; i2++) u82[i2] = bin.charCodeAt(i2);
        let sheets = [];
        try {
          sheets = xlsxSheets(u82);
        } catch (e) {
          return bad("\u0645\u0634 \u0642\u0627\u062F\u0631 \u0623\u0642\u0631\u0627 \u0627\u0644\u0645\u0644\u0641 \u2014 \u0644\u0627\u0632\u0645 \u064A\u0643\u0648\u0646 Excel (xlsx)", 400);
        }
        const out = sheets.map((sh) => ({ name: sh.name, rows: sh.rows.filter((r) => r && r.some((c) => String(c || "").trim())).slice(0, 800) }));
        return json({ sheets: out, filename: String(b.name || "").slice(0, 120) });
      }
      if (p === "/api/cash") {
        const ensureBooks = /* @__PURE__ */ __name(async () => {
          const cnt = await env.DB.prepare("SELECT COUNT(*) AS n FROM cash_book").first();
          if (!cnt || !cnt.n) {
            await env.DB.batch([
              env.DB.prepare("INSERT OR IGNORE INTO cash_book(id,name,kind,sort) VALUES('camp2027','\u062E\u0632\u0646\u0629 \u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667','\u0645\u0639\u0633\u0643\u0631',1)"),
              env.DB.prepare("INSERT OR IGNORE INTO cash_book(id,name,kind,sort) VALUES('sub','\u062E\u0632\u0646\u0629 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0633\u0646\u0648\u064A','\u0633\u0646\u0648\u064A',2)"),
              env.DB.prepare("INSERT OR IGNORE INTO cash_book(id,name,kind,sort) VALUES('general','\u062E\u0632\u0646\u0629 \u0639\u0627\u0645\u0629','\u0639\u0627\u0645',3)")
            ]);
          }
        }, "ensureBooks");
        const readBooks = /* @__PURE__ */ __name(async () => {
          const bs = await env.DB.prepare("SELECT id, name, kind FROM cash_book ORDER BY sort, id").all();
          const es = await env.DB.prepare("SELECT id, book, entry_date, direction, amount, note, who, payment_id, raw_id FROM rel_cash ORDER BY id").all();
          const books2 = (bs.results || []).map((b3) => ({ id: b3.id, name: b3.name, kind: b3.kind, entries: [] }));
          (es.results || []).forEach((e) => {
            const bk = books2.find((x2) => x2.id === e.book);
            if (!bk) return;
            bk.entries.push({ id: e.raw_id ? Number(e.raw_id) : e.id, rowId: e.id, dir: e.direction, amount: e.amount, note: e.note || "", who: e.who || "", ts: e.entry_date, paymentId: e.payment_id });
          });
          return books2;
        }, "readBooks");
        await ensureBooks();
        if (req.method === "GET") return json({ books: await readBooks(), src: "d1" });
        const b = await req.json().catch(() => ({}));
        const who = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        if (b.op === "addbook") {
          const id = "b" + Date.now();
          await env.DB.prepare("INSERT INTO cash_book(id,name,kind,sort) VALUES(?,?,?,?)").bind(id, String(b.name || "\u062E\u0632\u0646\u0629").slice(0, 60), String(b.kind || "\u0639\u0627\u0645").slice(0, 20), 99).run();
        } else {
          const bk = await env.DB.prepare("SELECT id FROM cash_book WHERE id = ?").bind(String(b.id || "")).first();
          if (!bk) return bad("\u0627\u0644\u062E\u0632\u0646\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          if (b.op === "entry") {
            const amt = Number(b.amount || 0);
            if (!(amt > 0)) return bad("\u0645\u0628\u0644\u063A \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
            const rid = String(Date.now());
            await env.DB.prepare("INSERT INTO rel_cash(book, entry_date, direction, amount, note, raw_id, who) VALUES(?,?,?,?,?,?,?)").bind(bk.id, (/* @__PURE__ */ new Date()).toISOString(), b.dir === "out" ? "out" : "in", amt, String(b.note || "").slice(0, 120), rid, who).run();
          } else if (b.op === "del") {
            const ex = await env.DB.prepare("SELECT id FROM rel_cash WHERE book = ? AND (raw_id = ? OR id = ?)").bind(bk.id, String(b.entry), Number(b.entry) || -1).first();
            if (!ex) return bad("\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
            await env.DB.prepare("DELETE FROM rel_cash WHERE id = ?").bind(ex.id).run();
          } else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        }
        const books = await readBooks();
        await kvRawPut(env, "cash", JSON.stringify(books.map((x2) => ({ id: x2.id, name: x2.name, kind: x2.kind, entries: x2.entries.map((e) => ({ id: e.id, dir: e.dir, amount: e.amount, note: e.note, who: e.who, ts: e.ts })) }))));
        await logEdit(env, { who, what: b.op === "del" ? "\u062D\u0630\u0641 \u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629" : "\u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629", target: b.id || "", field: "\u0627\u0644\u0645\u0628\u0644\u063A", before: "", after: String(b.amount == null ? "" : b.amount) });
        return json({ ok: true, books, src: "d1" });
      }
      if (p === "/api/events") {
        // مصدر واحد للتسجيل: مخزن الأنشطة (acts). قايمة «events» بتتحفظ للتفاصيل بس،
        // وعدد المسجلين بيتقري من acts كل مرة — نفس اللي شاشة المالية (/api/campfin) بتقراه.
        const actsNow = /* @__PURE__ */ __name(async () => {
          try { const r0 = await kvRawGet(env, "acts"); const j0 = r0 ? JSON.parse(r0) : []; return Array.isArray(j0) ? j0 : []; } catch (e) { return []; }
        }, "actsNow");
        const overlayActs = /* @__PURE__ */ __name((lst) => {
          return Promise.resolve(actsNow()).then((actsL) => {
            (lst || []).forEach((ev) => {
              if (String(ev.kind || "") !== "\u0645\u0639\u0633\u0643\u0631") return;
              const a2 = actsL.find((x3) => String(x3.id) === String(ev.id));
              if (!a2) return;
              ev.regs = Array.isArray(a2.regs) ? a2.regs.slice() : [];
              ev.closed = !!a2.closed;
            });
            return lst;
          });
        }, "overlayActs");
        const raw = await kvRawGet(env, "events");
        let list = raw ? JSON.parse(raw) : null;
        // القايمة الفاضية لازم تتعامل زي مفيش قايمة: من غير كده شاشة الفعاليات تفضل فاضية
        // ومعسكر الموسم مايبانش خالص لو الجدول اتمسح أو اتقرا فاضي.
        if (!Array.isArray(list) || !list.length) {
          const rawA = await kvRawGet(env, "acts");
          const acts = rawA ? JSON.parse(rawA) : [];
          const camp = acts.find((a) => a.id === "camp2027") || { regs: [], closed: false };
          const rawC = await kvRawGet(env, "camp");
          const c = rawC ? JSON.parse(rawC) : {};
          list = [{
            id: "camp2027",
            name: "\u0645\u0639\u0633\u0643\u0631 \u0662\u0660\u0662\u0667",
            kind: "\u0645\u0639\u0633\u0643\u0631",
            dates: "",
            closed: !!camp.closed,
            regs: camp.regs || [],
            days: c.days || 5,
            price: c.price || 1800,
            buses: c.buses || [{ name: "\u0623\u062A\u0648\u0628\u064A\u0633 \u0661", cap: 52 }, { name: "\u0623\u062A\u0648\u0628\u064A\u0633 \u0662", cap: 52 }],
            sched: c.sched || [],
            duty: c.duty || [],
            teams: c.teams || [],
            occ: c.occ || [],
            expenses: c.expenses || []
          }];
          await kvRawPut(env, "events", JSON.stringify(list));
        }
        if (req.method === "GET") return json({ events: await overlayActs(list) });
        const b = await req.json().catch(() => ({}));
        if (b.op === "add") {
          list.push({ id: "e" + Date.now(), name: String(b.name || "\u0641\u0639\u0627\u0644\u064A\u0629").slice(0, 60), kind: String(b.kind || "\u0646\u0634\u0627\u0637").slice(0, 20), dates: String(b.dates || "").slice(0, 40), closed: false, regs: [], days: 1, price: 0, buses: [], sched: [], duty: [], teams: [], occ: [], expenses: [] });
        } else {
          const ev = list.find((x2) => x2.id === b.id);
          if (!ev) return bad("\u0627\u0644\u0641\u0639\u0627\u0644\u064A\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          if (b.op === "set") Object.assign(ev, b.patch || {});
          else if (b.op === "register") {
            if (ev.regs.indexOf(String(b.key)) < 0) ev.regs.push(String(b.key));
            if (String(ev.kind || "") === "\u0645\u0639\u0633\u0643\u0631") {
              const actsL2 = await actsNow();
              const a3 = actsL2.find((x3) => String(x3.id) === String(ev.id)) || ev;
              if (a3) {
                a3.regs = Array.isArray(a3.regs) ? a3.regs : [];
                if (a3.regs.indexOf(String(b.key)) < 0) a3.regs.push(String(b.key));
                const csR2 = campCasesOf(a3);
                const cR2 = csR2.find((c) => String(c.id) === String(b.caseId || "")) || null;
                if (cR2) { a3.caseOf = a3.caseOf || {}; a3.caseOf[String(b.key)] = String(cR2.id); }
                await kvRawPut(env, "acts", JSON.stringify(actsL2));
                // مع حالات: السعر بييجي من الحالة. من غير حالات: السعر الافتراضي زي الأول.
                if (cR2) await campCharge(env, a3, String(b.key), "set", String(sess.name || "\u0623\u062F\u0645\u0646"), cR2.price);
                else if (!csR2.length) await campCharge(env, a3, String(b.key), "add", String(sess.name || "\u0623\u062F\u0645\u0646"));
              }
            }
          } else if (b.op === "unregister") {
            ev.regs = ev.regs.filter((k) => k !== String(b.key));
            if (String(ev.kind || "") === "\u0645\u0639\u0633\u0643\u0631") {
              const actsL3 = await actsNow();
              const a4 = actsL3.find((x3) => String(x3.id) === String(ev.id)) || ev;
              if (a4) {
                a4.regs = (Array.isArray(a4.regs) ? a4.regs : []).filter((k) => k !== String(b.key));
                if (a4.caseOf) delete a4.caseOf[String(b.key)];
                await kvRawPut(env, "acts", JSON.stringify(actsL3));
                await campCharge(env, a4, String(b.key), "del", String(sess.name || "\u0623\u062F\u0645\u0646"));
              }
            }
          }
          else if (b.op === "push") {
            if (!Array.isArray(ev[b.list])) ev[b.list] = [];
            ev[b.list].push(b.item);
          } else if (b.op === "remove") {
            if (!Array.isArray(ev[b.list])) return bad("\u0642\u0627\u064A\u0645\u0629 \u063A\u0644\u0637");
            ev[b.list].splice(Number(b.index), 1);
          } else if (b.op === "score") {
            const t = (ev.teams || []).find((x2) => x2.name === b.name);
            if (!t) return bad("\u0627\u0644\u0641\u0631\u064A\u0642 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
            t.points = Number(t.points || 0) + Number(b.delta || 0);
          } else if (b.op === "close") ev.closed = true;
          else if (b.op === "open") ev.closed = false;
          else if (b.op === "del") list = list.filter((x2) => x2.id !== b.id);
          else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        }
        await kvRawPut(env, "events", JSON.stringify(list));
        await logEdit(env, { who: sess.name, what: "\u062A\u0639\u062F\u064A\u0644 \u0641\u0639\u0627\u0644\u064A\u0629: " + (b.op || ""), target: b.name || b.id || "", field: b.list || "", before: "", after: "" });
        return json({ ok: true, events: await overlayActs(list) });
      }
      if (p === "/api/settings") {
        // جداول: الصلاحيات محفوظة في lk_role — لازم تتقرأ من نفس المكان اللي بتتكتب فيه،
        // وإلا الشاشة ترجع للقيم الافتراضية والتبديل يبان كأنه مش بيتحفظ.
        let st;
        if (tablesMode(env)) {
          st = await settingsLoadTbl(env);
          if (!st.subPrice && st.subPrice !== 0) st.subPrice = 0;
          if (!Array.isArray(st.subLog)) st.subLog = [];
        } else {
          const raw = await kvRawGet(env, "settings");
          st = raw ? JSON.parse(raw) : { subPrice: 0, subLog: [] };
        }
        if (req.method === "GET") {
          // الملاحظات: بتتعرض في المصفوفة بقيمة صريحة دايمًا — لو الدور مش محددها،
          // بتظهر بمستوى «edit» بتاعه (نفس اللي السيرفر بيفرضه)، من غير ما تتكتب في التخزين.
          const stOut = JSON.parse(JSON.stringify(st));
          stOut.roles = (stOut.roles || []).map((r) => {
            const pm = Object.assign({}, r.perms || {});
            if (!pm.notes) pm.notes = pm.edit || "none";
            // audit and login log are admin-only (accounts gate), so do not show a level the server refuses
            return Object.assign({}, r, { perms: pm });
          });
          return json({ settings: stOut });
        }
        const b = await req.json().catch(() => ({}));
        const _oldSt = JSON.parse(JSON.stringify(st));
        if (b.op === "subPrice") {
          const v = Number(b.value || 0);
          if (!(v >= 0)) return bad("\u0633\u0639\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
          st.subLog = st.subLog || [];
          st.subLog.push({ from: st.subPrice, to: v, who: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), ts: (/* @__PURE__ */ new Date()).toISOString() });
          st.subPrice = v;
        } else if (b.op === "set") {
          const patch = b.patch || {};
          if ((patch.perms || patch.roles || patch.exceptions) && !canAccounts(sess)) return json({ error: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0644\u0644\u0623\u062F\u0645\u0646 \u0628\u0633", need: "accounts", code: 403 }, 403);
          Object.assign(st, patch);
          if (patch.perms) {
            st.roles = (st.roles || []).map((r) => Object.assign({}, r, { perms: Object.assign({}, r.perms || {}, patch.perms[r.name] || {}) }));
          }
        } else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        try {
          const _p = b.patch || {};
          for (const _k of Object.keys(_p)) await logEdit(env, { who: sess.name, what: b.op === "subPrice" ? "\u062A\u063A\u064A\u064A\u0631 \u0633\u0639\u0631 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643" : "\u062A\u063A\u064A\u064A\u0631 \u0625\u0639\u062F\u0627\u062F", target: _k, field: _k, before: _oldSt[_k] == null ? "" : JSON.stringify(_oldSt[_k]), after: JSON.stringify(_p[_k]) });
        } catch (e) {
        }
        await kvPut(env, "settings", st);
        return json({ ok: true, settings: st });
      }
      /* ٤.٥.٢: لوحة الأنشطة — أرقام من جداول الأنشطة نفسها */
      if (p === "/api/act/dashboard" && req.method === "GET") {
        const q1 = async (sql) => {
          try { return ((await env.DB.prepare(sql).all()).results) || []; } catch (e) { return []; }
        };
        const rowsA = await q1("SELECT a.id, a.name, a.closed_at, a.capacity, (SELECT COUNT(*) FROM act_reg r WHERE r.activity_id = a.id AND COALESCE(r.status, 'registered') NOT IN ('waitlist', 'cancelled')) AS registered, (SELECT COUNT(*) FROM act_reg r WHERE r.activity_id = a.id AND r.status = 'waitlist') AS waitlist, (SELECT COALESCE(SUM(r.amount_due), 0) FROM act_reg r WHERE r.activity_id = a.id AND COALESCE(r.status, 'registered') NOT IN ('waitlist', 'cancelled')) AS due_total, (SELECT COALESCE(SUM(p.amount), 0) FROM act_pay p JOIN act_reg r ON r.id = p.reg_id WHERE r.activity_id = a.id AND COALESCE(p.voided::text, '0') IN ('0', 'false')) AS paid FROM act_activity a ORDER BY a.id DESC");
        const acts = rowsA.map((x) => {
          const registered = Number(x.registered || 0);
          const paid = Number(x.paid || 0);
          const dueTotal = Number(x.due_total || 0);
          return {
            id: Number(x.id),
            name: x.name || "",
            closed: !!x.closed_at,
            capacity: x.capacity == null ? null : Number(x.capacity),
            registered,
            waitlist: Number(x.waitlist || 0),
            paid,
            due: Math.max(0, dueTotal - paid),
            fill: x.capacity ? Math.round((registered * 100) / Number(x.capacity)) : null
          };
        });
        const tot = acts.reduce((a2, x) => {
          a2.registered += x.registered;
          a2.paid += x.paid;
          a2.due += x.due;
          a2.waitlist += x.waitlist;
          return a2;
        }, { registered: 0, paid: 0, due: 0, waitlist: 0 });
        return json({ activities: acts, totals: Object.assign({ count: acts.length, open: acts.filter((x) => !x.closed).length }, tot) });
      }
      /* ٤.٢.٢: تقرير الحضور — أرقام من نفس جدول الحضور، بنفس تعريف «حاضر» اللي الشاشة بتستخدمه */
      if (p === "/api/att/report" && req.method === "GET") {
        const fromR = String(u.searchParams.get("from") || "").slice(0, 10);
        const toR = String(u.searchParams.get("to") || "").slice(0, 10);
        const secR = String(scopeSectorOf(sess) || u.searchParams.get("sector") || "").slice(0, 40);
        const where = [];
        const args = [];
        if (/^\d{4}-\d{2}-\d{2}$/.test(fromR)) { where.push("a.meeting_date >= ?"); args.push(fromR); }
        if (/^\d{4}-\d{2}-\d{2}$/.test(toR)) { where.push("a.meeting_date <= ?"); args.push(toR); }
        if (secR) { where.push("a.sector = ?"); args.push(secR); }
        const W = where.length ? " WHERE " + where.join(" AND ") : "";
        const PRESENT = "CASE WHEN a.status IN ('present','\u062D\u0627\u0636\u0631') THEN 1 ELSE 0 END";
        const run = async (sql) => {
          try { return ((await env.DB.prepare(sql).bind(...args).all()).results) || []; } catch (e) { return []; }
        };
        const mt = await run("SELECT a.meeting_date AS d, COALESCE(k.name, '\u0627\u062C\u062A\u0645\u0627\u0639') AS n, a.sector AS s, COUNT(*) AS total, SUM(" + PRESENT + ") AS present FROM rel_attendance a LEFT JOIN lk_meeting k ON k.id = a.meeting_id" + W + " GROUP BY 1,2,3 ORDER BY 1 DESC");
        const sc = await run("SELECT a.sector AS s, COUNT(DISTINCT a.meeting_date) AS meetings, COUNT(*) AS total, SUM(" + PRESENT + ") AS present FROM rel_attendance a" + W + " GROUP BY 1 ORDER BY 4 DESC");
        const ab = await run("SELECT a.name AS n, a.sector AS s, COUNT(*) AS total, SUM(" + PRESENT + ") AS present FROM rel_attendance a" + W + " GROUP BY 1,2 HAVING SUM(" + PRESENT + ") < COUNT(*) ORDER BY (COUNT(*) - SUM(" + PRESENT + ")) DESC, 1 LIMIT 5");
        const mk = (r2) => {
          const total = Number(r2.total || 0);
          const present = Number(r2.present || 0);
          return { total, present, absent: total - present, rate: total ? Math.round((present * 100) / total) : 0 };
        };
        const totR = mt.reduce((a2, r2) => { a2.total += Number(r2.total || 0); a2.present += Number(r2.present || 0); return a2; }, { total: 0, present: 0 });
        return json({
          from: fromR || null,
          to: toR || null,
          sector: secR || null,
          meetings: mt.map((r2) => Object.assign({ date: r2.d, name: r2.n, sector: r2.s }, mk(r2))),
          sectors: sc.map((r2) => Object.assign({ sector: r2.s, meetings: Number(r2.meetings || 0) }, mk(r2))),
          absentees: ab.map((r2) => Object.assign({ name: r2.n, sector: r2.s }, mk(r2))),
          totals: Object.assign({ meetings: mt.length }, mk(totR))
        });
      }
      if (p === "/api/att") {
        const readAtt = /* @__PURE__ */ __name(async () => {
          const rows = await env.DB.prepare("SELECT a.id, a.meeting_date, a.status, a.recorded_by, m.sector, m.roster_no, m.name AS member_name, k.name AS meeting_name FROM rel_attendance a JOIN members m ON m.id = a.member_id LEFT JOIN lk_meeting k ON k.id = a.meeting_id ORDER BY a.meeting_date DESC, a.id DESC").all();
          return (rows.results || []).map((r) => ({ id: r.id, key: r.sector + "|" + (r.roster_no == null ? "" : r.roster_no), event: r.meeting_name || "\u0627\u062C\u062A\u0645\u0627\u0639", ts: r.meeting_date, who: r.recorded_by || "", status: r.status, member: r.member_name }));
        }, "readAtt");
        if (req.method === "GET") return json({ att: await readAtt(), src: "d1" });
        const b = await req.json().catch(() => ({}));
        const who = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        if (b.op === "meeting.save" || b.op === "meeting.del" || b.op === "mark" || b.op === "del") {
          if (!(sess.kind === "master" || lv(sess, "edit") === "edit")) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062D\u0636\u0648\u0631 \u0645\u062D\u062A\u0627\u062C \u0635\u0644\u0627\u062D\u064A\u0629 \u062A\u0639\u062F\u064A\u0644", 403);
        }
        if (b.op === "meeting.save") {
          const ev = String(b.event || b.name || "\u0627\u062C\u062A\u0645\u0627\u0639").slice(0, 60);
          const date = String(b.date || "").slice(0, 20);
          const sec = String(scopeSectorOf(sess) || b.sector || "").slice(0, 40);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("\u0645\u062D\u062A\u0627\u062C \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639", 400);
          if (!sec) return bad("\u0645\u062D\u062A\u0627\u062C \u0642\u0637\u0627\u0639 \u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639", 400);
          if (scopeSectorOf(sess) && b.sector && String(b.sector) !== scopeSectorOf(sess)) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0642\u0637\u0627\u0639 \u062A\u0627\u0646\u064A", 403);
          let mk = await env.DB.prepare("SELECT id FROM lk_meeting WHERE name = ? AND meeting_date = ? AND COALESCE(sector,'') = ?").bind(ev, date, sec).first();
          if (!mk) {
            const ins = await env.DB.prepare("INSERT INTO lk_meeting(id, name, meeting_date, created_at, created_by, sector) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM lk_meeting),?,?,?,?,?)").bind(ev, date, (/* @__PURE__ */ new Date()).toISOString(), who, sec).run();
            mk = (await env.DB.prepare("SELECT id FROM lk_meeting WHERE name = ? AND meeting_date = ? ORDER BY id DESC LIMIT 1").bind(ev, date).first()) || { id: 0 };
          }
          const marks = Array.isArray(b.marks) ? b.marks.slice(0, 3e3) : [];
          const stmts = [];
          const mids = [];
          const unresolved = [];
          const badStatus = [];
          for (const mr of marks) {
            const key = String(mr && mr.key || "");
            const idK = /^\d+$/.test(key) ? Number(key) : 0;
            const secK = key.split("|")[0];
            const noK = Number(key.split("|")[1] || 0);
            const rawSt = String(mr && mr.status || "present").trim();
            const st = (rawSt === "present" || rawSt === "\u062D\u0636\u0631" || rawSt === "P") ? "present" : (rawSt === "absent" || rawSt === "\u063A\u0627\u064A\u0628" || rawSt === "A") ? "absent" : (rawSt === "excused" || rawSt === "\u0628\u0625\u0630\u0646" || rawSt === "E") ? "excused" : "";
            if (!st) { badStatus.push(key); continue; }
            const mem = idK ? await env.DB.prepare("SELECT id, name, sector, roster_no FROM members WHERE id = ?").bind(idK).first() : await env.DB.prepare("SELECT id, name, sector, roster_no FROM members WHERE sector = ? AND roster_no = ?").bind(secK, noK).first();
            if (!mem) { unresolved.push(key); continue; }
            mids.push(mem.id);
            stmts.push(env.DB.prepare("INSERT INTO rel_attendance(id, member_id, meeting_date, status, meeting_id, recorded_by, name, sector) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM rel_attendance),?,?,?,?,?,?,?) ON CONFLICT(member_id, meeting_date) DO UPDATE SET status = excluded.status, meeting_id = excluded.meeting_id, recorded_by = excluded.recorded_by").bind(mem.id, date, st, mk.id, who, mem.name, mem.sector));
          }
          if (stmts.length) await env.DB.batch(stmts);
          for (const mid of mids) await cardDrop(env, mid);
          await logEdit(env, { who, what: "\u062A\u0633\u062C\u064A\u0644 \u0627\u062C\u062A\u0645\u0627\u0639", target: ev + " \xB7 " + date + " \xB7 " + sec, field: "\u0639\u062F\u062F", before: "", after: String(stmts.length) });
          return json({ ok: true, meetingId: mk.id, saved: stmts.length, unresolved, bad_status: badStatus, sector: sec, date, src: "d1" });
        }
        if (b.op === "meeting.del") {
          const idM = parseInt(b.id || "0", 10);
          if (!idM) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639", 400);
          const mm = await env.DB.prepare("SELECT id, name, meeting_date, sector FROM lk_meeting WHERE id = ?").bind(idM).first();
          if (!mm) return bad("\u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const scM = scopeSectorOf(sess);
          if (scM && String(mm.sector || "") !== scM) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0642\u0637\u0627\u0639 \u062A\u0627\u0646\u064A", 403);
          const delRows = await env.DB.prepare("DELETE FROM rel_attendance WHERE meeting_id = ?").bind(idM).run();
          await env.DB.prepare("DELETE FROM lk_meeting WHERE id = ?").bind(idM).run();
          await logEdit(env, { who, what: "\u062D\u0630\u0641 \u0627\u062C\u062A\u0645\u0627\u0639", target: String(mm.name || "") + " \xB7 " + String(mm.meeting_date || ""), field: "\u0635\u0641\u0648\u0641", before: String((delRows.meta && delRows.meta.changes) || 0), after: "\u0645\u062D\u0630\u0648\u0641" });
          return json({ ok: true, meetingId: idM, deleted_rows: (delRows.meta && delRows.meta.changes) || 0, src: "d1" });
        }
        if (b.op === "mark") {
          const keys = Array.isArray(b.keys) ? b.keys.slice(0, 3e3) : [];
          const ev = String(b.event || "\u0627\u062C\u062A\u0645\u0627\u0639").slice(0, 60);
          const date = String(b.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 20);
          // D-24: ممنوع تسجيل حضور أو غياب بتاريخ بعد النهارده — والرفض مبيعملش أي صف
          const dtMark = new Date(date + "T00:00:00");
          if (isNaN(dtMark.getTime())) return bad("\u062A\u0627\u0631\u064A\u062E \u063A\u064A\u0631 \u0635\u062D\u064A\u062D", 400);
          const todayMark = /* @__PURE__ */ new Date();
          todayMark.setHours(23, 59, 59, 999);
          if (dtMark.getTime() > todayMark.getTime()) return json({ error: "\u0645\u064A\u0646\u0641\u0639\u0634 \u062A\u0633\u062C\u0644 \u062D\u0636\u0648\u0631 \u0623\u0648 \u063A\u064A\u0627\u0628 \u0628\u062A\u0627\u0631\u064A\u062E \u0628\u0639\u062F \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 (" + date + ")", field: "date", code: 400 }, 400);
          let mk = await env.DB.prepare("SELECT id FROM lk_meeting WHERE name = ? AND meeting_date = ? AND COALESCE(sector,'') = ?").bind(ev, date, String(scopeSectorOf(sess) || b.sector || "")).first();
          if (!mk) {
            const ins = await env.DB.prepare("INSERT INTO lk_meeting(id, name, meeting_date, created_at, created_by, sector) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM lk_meeting),?,?,?,?,?)").bind(ev, date, (/* @__PURE__ */ new Date()).toISOString(), who, String(scopeSectorOf(sess) || b.sector || "")).run();
            mk = (await env.DB.prepare("SELECT id FROM lk_meeting WHERE name = ? AND meeting_date = ? ORDER BY id DESC LIMIT 1").bind(ev, date).first()) || { id: 0 };
          }
          const stmts = [];
          const mids = [];
          const unresolved = [];
          for (const k of keys) {
            const sec = String(k).split("|")[0];
            const no = Number(String(k).split("|")[1] || 0);
            const mem = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND roster_no = ?").bind(sec, no).first();
            if (!mem) {
              unresolved.push(String(k));
              continue;
            }
            mids.push(mem.id);
            stmts.push(env.DB.prepare("INSERT INTO rel_attendance(id, member_id, meeting_date, status, meeting_id, recorded_by) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM rel_attendance),?,?,?,?,?) ON CONFLICT(member_id, meeting_date) DO UPDATE SET status = excluded.status, meeting_id = excluded.meeting_id, recorded_by = excluded.recorded_by").bind(mem.id, date, "present", mk.id, who));
          }
          if (stmts.length) await env.DB.batch(stmts);
          for (const mid of mids) await cardDrop(env, mid);
          await logEdit(env, { who, what: "\u062A\u0633\u062C\u064A\u0644 \u062D\u0636\u0648\u0631", target: ev + " \xB7 " + date, field: "\u0639\u062F\u062F", before: "", after: String(stmts.length) });
          return json({ ok: true, marked: stmts.length, unresolved, meetingId: mk.id, att: (await readAtt()).slice(0, 20), src: "d1" });
        }
        if (b.op === "del") {
          const sec = String(b.key || "").split("|")[0];
          const no = Number(String(b.key || "").split("|")[1] || 0);
          const mem = await env.DB.prepare("SELECT id FROM members WHERE sector = ? AND roster_no = ?").bind(sec, no).first();
          if (!mem) return bad("\u0627\u0644\u0641\u0631\u062F \u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
          const date = String(b.date || "").slice(0, 20);
          const had = date
            ? await env.DB.prepare("SELECT id FROM rel_attendance WHERE member_id = ? AND meeting_date = ? LIMIT 1").bind(mem.id, date).first()
            : await env.DB.prepare("SELECT id FROM rel_attendance WHERE member_id = ? LIMIT 1").bind(mem.id).first();
          if (!had) return bad("مفيش حضور بالاسم ده", 404);
          if (date) await env.DB.prepare("DELETE FROM rel_attendance WHERE member_id = ? AND meeting_date = ?").bind(mem.id, date).run();
          else await env.DB.prepare("DELETE FROM rel_attendance WHERE member_id = ?").bind(mem.id).run();
          await logEdit(env, { who, what: "\u062D\u0630\u0641 \u062D\u0636\u0648\u0631", target: String(b.key || ""), field: b.event || "", before: "", after: "\u0645\u062D\u0630\u0648\u0641" });
          return json({ ok: true, att: (await readAtt()).slice(0, 20), src: "d1" });
        }
        if (b.op === "meeting.add") {
          const ev = String(b.event || b.name || "\u0627\u062C\u062A\u0645\u0627\u0639").slice(0, 60);
          const date = String(b.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).slice(0, 20);
          const ins = await env.DB.prepare("INSERT INTO lk_meeting(id, name, meeting_date, created_at, created_by, sector) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM lk_meeting),?,?,?,?,?)").bind(ev, date, (/* @__PURE__ */ new Date()).toISOString(), who, String(scopeSectorOf(sess) || b.sector || "")).run();
          return json({ ok: true, meetingId: ins.meta && ins.meta.last_row_id || 0, src: "d1" });
        }
        if (b.op === "meetings") {
          const ms = await env.DB.prepare("SELECT k.id, k.name, k.meeting_date, (SELECT COUNT(*) FROM rel_attendance a WHERE a.meeting_id = k.id) AS n FROM lk_meeting k ORDER BY k.meeting_date DESC, k.id DESC").all();
          return json({ meetings: ms.results || [], src: "d1" });
        }
        return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/badges") {
        const raw = await kvRawGet(env, "badges");
        let list = [];
        try { list = raw ? JSON.parse(raw) : []; } catch (e) { list = []; }
        if (!Array.isArray(list)) list = [];
        const rawC = await kvRawGet(env, "badge_cat_v1");
        let cat = [];
        try { cat = rawC ? JSON.parse(rawC) : []; } catch (e) { cat = []; }
        if (!Array.isArray(cat)) cat = [];
        const scB = scopeSectorOf(sess);
        if (req.method === "GET") {
          const visB = list.filter((x) => !scB || String(x.key || "").split("|")[0] === scB);
          return json({ badges: visB, catalog: cat, src: "kv-badges" });
        }
        const b = await req.json().catch(() => ({}));
        const whoB = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        const nowB = (/* @__PURE__ */ new Date()).toISOString();
        const opB = String(b.op || "");
        if (opB === "cat_add" || opB === "cat_edit") {
          const nm = String(b.name || "").trim().slice(0, 80);
          if (!nm) return bad("\u0627\u0643\u062a\u0628 \u0627\u0633\u0645 \u0627\u0644\u0634\u0627\u0631\u0629");
          const stg = String(b.stage || "").trim().slice(0, 60);
          const note = String(b.note || "").trim().slice(0, 160);
          if (opB === "cat_add") {
            if (cat.some((c) => String(c.name) === nm)) return bad("\u0627\u0644\u0634\u0627\u0631\u0629 \u062f\u0647 \u0645\u0648\u062c\u0648\u062f\u0629 \u0628\u0627\u0644\u0641\u0639\u0644");
            cat.push({ id: Date.now(), name: nm, stage: stg, note: note, by: whoB, ts: nowB });
            await kvRawPut(env, "badge_cat_v1", JSON.stringify(cat));
            await logEdit(env, { who: whoB, what: "\u0625\u0636\u0627\u0641\u0629 \u0634\u0627\u0631\u0629 \u0644\u0644\u0643\u062a\u0627\u0644\u0648\u062c", target: nm, field: "\u0634\u0627\u0631\u0629", before: "", after: nm + (stg ? " \u00b7 " + stg : "") });
            return json({ ok: true, catalog: cat, src: "kv-badges" });
          }
          const idE = Number(b.id || 0);
          const cE = cat.find((c) => Number(c.id) === idE);
          if (!cE) return bad("\u0627\u0644\u0634\u0627\u0631\u0629 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f\u0629", 404);
          const beforeE = String(cE.name) + (cE.stage ? " \u00b7 " + cE.stage : "");
          cE.name = nm; cE.stage = stg; cE.note = note;
          await kvRawPut(env, "badge_cat_v1", JSON.stringify(cat));
          await logEdit(env, { who: whoB, what: "\u062a\u0639\u062f\u064a\u0644 \u0634\u0627\u0631\u0629", target: nm, field: "\u0634\u0627\u0631\u0629", before: beforeE, after: nm + (stg ? " \u00b7 " + stg : "") });
          return json({ ok: true, catalog: cat, src: "kv-badges" });
        }
        if (opB === "cat_del") {
          const idD = Number(b.id || 0);
          const cD = cat.find((c) => Number(c.id) === idD);
          if (!cD) return bad("\u0627\u0644\u0634\u0627\u0631\u0629 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f\u0629", 404);
          const used = list.filter((x) => Number(x.cat) === idD).length;
          if (used) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0634\u0627\u0631\u0629 \u0645\u0645\u0646\u0648\u062d\u0629 \u0644\u0640 " + used + " \u0641\u0631\u062f\u060c \u0627\u0634\u064a\u0644 \u0627\u0644\u0645\u0646\u062d \u0627\u0644\u0623\u0648\u0644");
          cat = cat.filter((c) => Number(c.id) !== idD);
          await kvRawPut(env, "badge_cat_v1", JSON.stringify(cat));
          await logEdit(env, { who: whoB, what: "\u062d\u0630\u0641 \u0634\u0627\u0631\u0629 \u0645\u0646 \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c", target: String(cD.name), field: "\u0634\u0627\u0631\u0629", before: String(cD.name), after: "\u0645\u062d\u0630\u0648\u0641\u0629 \u0645\u0646 \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c" });
          return json({ ok: true, catalog: cat, src: "kv-badges" });
        }
        if (opB === "add") {
          const kk = String(b.key || "").slice(0, 120);
          if (!kk) return bad("\u0646\u0627\u0642\u0635 \u0628\u064a\u0627\u0646\u0627\u062a");
          if (scB && String(kk).split("|")[0] !== scB) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062f \u062f\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
          /* التحقق من جدول الأفراد في التطبيق (مش من نسخة الشيت): أي فرد موجود في التطبيق يقدر ياخد شارة،
             حتى اللي اتضاف بعد رفع الشيت. */
          let mB = null;
          try { mB = await env.DB.prepare("SELECT id, name, sector, roster_no FROM members WHERE k = ?").bind(kk).first(); } catch (e) { mB = null; }
          if (!mB) {
            const secB = String(kk).split("|")[0];
            const noB = Number(String(kk).split("|")[1] || 0);
            if (secB && noB) { try { mB = await env.DB.prepare("SELECT id, name, sector, roster_no FROM members WHERE sector = ? AND roster_no = ?").bind(secB, noB).first(); } catch (e) { mB = null; } }
          }
          if (!mB) return bad("\u0627\u0644\u0641\u0631\u062f \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
          const catId = Number(b.cat || 0);
          const cB = catId ? cat.find((c) => Number(c.id) === catId) : null;
          if (catId && !cB) return bad("\u0627\u0644\u0634\u0627\u0631\u0629 \u0645\u0634 \u0641\u064a \u0627\u0644\u0643\u062a\u0627\u0644\u0648\u062c", 404);
          const nmB = String((cB && cB.name) || b.name || "").trim().slice(0, 80);
          if (!nmB) return bad("\u0627\u062e\u062a\u0627\u0631 \u0634\u0627\u0631\u0629");
          if (list.some((x) => String(x.key) === kk && String(x.name) === nmB)) return bad("\u0627\u0644\u0634\u0627\u0631\u0629 \u062f\u0647 \u0645\u0645\u0646\u0648\u062d\u0629 \u0644\u0644\u0641\u0631\u062f \u062f\u0647 \u0628\u0627\u0644\u0641\u0639\u0644");
          const rowB = { id: Date.now(), key: kk, member: String(mB.name || ""), sector: String(mB.sector || ""), name: nmB, cat: catId || 0, date: String(b.date || nowB.slice(0, 10)).slice(0, 20), year: Number(b.year || (/* @__PURE__ */ new Date()).getFullYear()), by: whoB, ts: nowB };
          list.push(rowB);
          await kvRawPut(env, "badges", JSON.stringify(list));
          await logEdit(env, { who: whoB, what: "\u0645\u0646\u062d \u0634\u0627\u0631\u0629", target: String(mB.name || kk), field: "\u0634\u0627\u0631\u0629", before: "", after: nmB });
          return json({ ok: true, item: rowB, badges: list, src: "kv-badges" });
        }
        if (opB === "del") {
          const idX = Number(b.id || 0);
          const rowX = list.find((x) => Number(x.id) === idX);
          if (!rowX) return bad("\u0627\u0644\u0645\u0646\u062d \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
          if (scB && String(rowX.key || "").split("|")[0] !== scB) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062f \u062f\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
          list = list.filter((x) => Number(x.id) !== idX);
          await kvRawPut(env, "badges", JSON.stringify(list));
          await logEdit(env, { who: whoB, what: "\u062d\u0630\u0641 \u0634\u0627\u0631\u0629", target: String(rowX.member || rowX.key), field: "\u0634\u0627\u0631\u0629", before: String(rowX.name || ""), after: "\u0645\u062d\u0630\u0648\u0641\u0629" });
          return json({ ok: true, badges: list, src: "kv-badges" });
        }
        return bad("\u0639\u0645\u0644\u064a\u0629 \u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/pass") {
        const docP = await docLoad(env);
        const rawP = await env.SCOUT_KV.get("pass_v1");
        let listP = [];
        try {
          const o = rawP ? JSON.parse(rawP) : [];
          listP = Array.isArray(o) ? o : [];
        } catch (e) {
          listP = [];
        }
        const scP = scopeSectorOf(sess);
        const visP = () => listP.filter((x) => !scP || String(x.sector || "") === scP);
        const statsP = () => {
          const bySector = {};
          const byStage = {};
          visP().forEach((x) => {
            const sec = String(x.sector || "بدون");
            bySector[sec] = (bySector[sec] || 0) + 1;
            const st = String(x.stage || "بدون");
            byStage[st] = (byStage[st] || 0) + 1;
          });
          return { total: visP().length, by_sector: bySector, by_stage: byStage };
        };
        if (req.method === "GET") {
          const outP = visP().slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (b.id - a.id)).slice(0, 500);
          return json({ pass: outP, stats: statsP(), src: "kv-pass" });
        }
        if (!canWrite(sess, "edit")) return json({ error: "\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u0645\u062d\u062a\u0627\u062c \u0635\u0644\u0627\u062d\u064a\u0629 \u062a\u0639\u062f\u064a\u0644", need: "edit", code: 403 }, 403);
        const bP = await req.json().catch(() => ({}));
        const opP = String(bP.op || "");
        const whoP = String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40);
        const nowP = (/* @__PURE__ */ new Date()).toISOString();
        const keyOk = (kk) => !scP || String(kk || "").split("|")[0] === scP;
        if (opP === "add") {
          const kk = String(bP.key || "").slice(0, 120);
          if (!kk) return bad("\u0645\u062d\u062a\u0627\u062c \u0627\u0644\u0641\u0631\u062f");
          if (!keyOk(kk)) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062f \u062f\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
          const mP = (docP.members || []).find((x) => String(x.k) === kk);
          if (!mP) return bad("\u0627\u0644\u0641\u0631\u062f \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
          const stageP = String(bP.stage || "").trim().slice(0, 60);
          if (!stageP) return bad("\u0627\u0643\u062a\u0628 \u0627\u0644\u0645\u0631\u062d\u0644\u0629 \u0627\u0644\u0644\u064a \u0627\u062a\u062c\u0627\u0648\u0632\u0647\u0627");
          const dateP = String(bP.date || nowP.slice(0, 10)).slice(0, 20);
          const reasonP = String(bP.reason || "").slice(0, 160);
          const rowP = { id: Date.now(), key: kk, member: String(mP.name || ""), sector: String(mP.sector || ""), stage: stageP, date: dateP, reason: reasonP, by: whoP, ts: nowP };
          listP.push(rowP);
          await env.SCOUT_KV.put("pass_v1", JSON.stringify(listP));
          if (String(mP.ps || "") !== "\u0645\u062c\u062a\u0627\u0632") {
            mP.ps = "\u0645\u062c\u062a\u0627\u0632";
            await docSave(env, docP);
          }
          await logEdit(env, { who: whoP, what: "\u062a\u0633\u062c\u064a\u0644 \u0627\u062c\u062a\u064a\u0627\u0632", target: String(mP.name || kk), field: "\u0627\u0644\u0627\u062c\u062a\u064a\u0627\u0632", before: "", after: stageP + " \u00b7 " + dateP });
          return json({ ok: true, item: rowP, stats: statsP(), src: "kv-pass" });
        }
        if (opP === "del") {
          const idP = Number(bP.id || 0);
          const rowD = listP.find((x) => Number(x.id) === idP);
          if (!rowD) return bad("\u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u0645\u0634 \u0645\u0648\u062c\u0648\u062f", 404);
          if (!keyOk(rowD.key)) return bad("\u0645\u0645\u0646\u0648\u0639 \u2014 \u0627\u0644\u0641\u0631\u062f \u062f\u0647 \u0628\u0631\u0647 \u0642\u0637\u0627\u0639\u0643", 403);
          listP = listP.filter((x) => Number(x.id) !== idP);
          await env.SCOUT_KV.put("pass_v1", JSON.stringify(listP));
          await logEdit(env, { who: whoP, what: "\u062d\u0630\u0641 \u0627\u062c\u062a\u064a\u0627\u0632", target: String(rowD.member || rowD.key), field: "\u0627\u0644\u0627\u062c\u062a\u064a\u0627\u0632", before: String(rowD.stage || ""), after: "\u0645\u062d\u0630\u0648\u0641" });
          return json({ ok: true, stats: statsP(), src: "kv-pass" });
        }
        if (opP === "import") {
          const rowsI = Array.isArray(bP.rows) ? bP.rows.slice(0, 3000) : [];
          if (!rowsI.length) return bad("\u0645\u0641\u064a\u0634 \u0635\u0641\u0648\u0641");
          const preview = bP.preview !== false;
          const okI = [];
          const badI = [];
          rowsI.forEach((r0) => {
            const kk = String(r0.key || "").slice(0, 120);
            const st0 = String(r0.stage || "").trim().slice(0, 60);
            const m0 = (docP.members || []).find((x) => String(x.k) === kk);
            if (!kk || !st0 || !m0 || !keyOk(kk)) badI.push({ key: kk, stage: st0 });
            else okI.push({ key: kk, member: String(m0.name || ""), sector: String(m0.sector || ""), stage: st0, date: String(r0.date || nowP.slice(0, 10)).slice(0, 20), reason: String(r0.reason || "").slice(0, 160) });
          });
          if (preview) return json({ preview: true, will_add: okI.length, rejected: badI.length, sample: okI.slice(0, 20), rejected_sample: badI.slice(0, 20), src: "kv-pass" });
          okI.forEach((r1) => listP.push(Object.assign({ id: Date.now() + Math.floor(Math.random() * 1000), by: whoP, ts: nowP }, r1)));
          await env.SCOUT_KV.put("pass_v1", JSON.stringify(listP));
          await logEdit(env, { who: whoP, what: "\u0631\u0641\u0639 \u0634\u064a\u062a \u0627\u062c\u062a\u064a\u0627\u0632", target: "\u0627\u0644\u0627\u062c\u062a\u064a\u0627\u0632", field: "\u0635\u0641\u0648\u0641", before: "", after: String(okI.length) + " \u0635\u0641" });
          return json({ ok: true, added: okI.length, rejected: badI.length, stats: statsP(), src: "kv-pass" });
        }
        return bad("\u0639\u0645\u0644\u064a\u0629 \u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
      }
      if (p === "/api/years") {
        const kv = await kvJson(env, "years", { years: [], history: {} });
        if (req.method === "GET") {
          let years = [];
          let src = "d1";
          try {
            const r = await env.DB.prepare("SELECT id, label, price, starts, ends, closed_at, closed_by, people FROM lk_year ORDER BY id").all();
            years = (r.results || []).map((y) => ({ id: y.id, label: y.label, price: Number(y.price || 0), starts: d10(y.starts), ends: d10(y.ends), closedAt: y.closed_at || "", who: y.closed_by || "", people: y.people || 0 }));
          } catch (e) {
            src = "kv";
            years = kv.years || [];
          }
          return json({ years, history: kv.history || {}, src });
        }
        const b = await req.json().catch(() => ({}));
        const data = { years: kv.years || [], history: kv.history || {} };
        try {
        if (b.op === "price" || b.op === "add") {
          const label = String(b.label || "").trim().slice(0, 20);
          const price = Number(b.price);
          if (!label) return bad("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0633\u0646\u0629");
          if (!(price >= 0)) return bad("\u0633\u0639\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D");
          const before = await env.DB.prepare("SELECT price FROM lk_year WHERE label = ?").bind(label).first();
          const ybY = yearBounds(label, b.starts, b.ends);
          await env.DB.prepare("INSERT INTO lk_year(id, label, price, starts, ends) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM lk_year), ?,?,?,?) ON CONFLICT(label) DO UPDATE SET price = excluded.price, starts = COALESCE(lk_year.starts, EXCLUDED.starts), ends = COALESCE(lk_year.ends, EXCLUDED.ends)").bind(label, price, ybY.starts, ybY.ends).run();
          await logEdit(env, { who: sess.name, what: "\u0633\u0639\u0631 \u0627\u0634\u062A\u0631\u0627\u0643 \u0633\u0646\u0629", target: label, field: "\u0627\u0644\u0633\u0639\u0631", before: before ? String(before.price) : "", after: String(price) });
          const r2 = await env.DB.prepare("SELECT id, label, price, starts, ends, closed_at, closed_by, people FROM lk_year ORDER BY id").all();
          return json({ ok: true, years: (r2.results || []).map((y) => ({ id: y.id, label: y.label, price: Number(y.price || 0), starts: d10(y.starts), ends: d10(y.ends), closedAt: y.closed_at || "", who: y.closed_by || "", people: y.people || 0 })), src: "d1" });
        }
        if (b.op === "camp_year") {
          const label = String(b.label || "").trim().slice(0, 20);
          const y = await env.DB.prepare("SELECT id FROM lk_year WHERE label = ?").bind(label).first();
          if (!y) return bad("\u0627\u0644\u0633\u0646\u0629 \u062F\u064A \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629 \u2014 \u0633\u062C\u0651\u0644 \u0633\u0639\u0631 \u0627\u0644\u0633\u0646\u0629 \u0627\u0644\u0623\u0648\u0644");
          const camp = await env.DB.prepare("SELECT id, year_id FROM rel_camp WHERE id = ?").bind(Number(b.camp_id)).first();
          if (!camp) return bad("\u0627\u0644\u0645\u0639\u0633\u0643\u0631 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F");
          await env.DB.prepare("UPDATE rel_camp SET year_id = ? WHERE id = ?").bind(y.id, camp.id).run();
          await logEdit(env, { who: sess.name, what: "\u0631\u0628\u0637 \u0645\u0639\u0633\u0643\u0631 \u0628\u0633\u0646\u0629", target: String(camp.id), field: "\u0627\u0644\u0633\u0646\u0629", before: camp.year_id == null ? "" : String(camp.year_id), after: label });
          return json({ ok: true, camp_id: camp.id, year_id: y.id });
        }
        if (b.op === "close") {
          const label = String(b.label || "").slice(0, 20);
          if (!label) return bad("\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0644\u0633\u0646\u0629");
          if (data.years.some((y) => y.label === label)) return bad("\u0627\u0644\u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629 \u0623\u0635\u0644\u0627\u064B");
          const badgesRaw = await kvRawGet(env, "badges");
          const badges = badgesRaw ? JSON.parse(badgesRaw) : [];
          const subsRaw = await kvRawGet(env, "subs");
          const subs = subsRaw ? JSON.parse(subsRaw) : {};
          const attRaw = await env.SCOUT_KV.get("att");
          const att = attRaw ? JSON.parse(attRaw) : [];
          const firstAtt = {};
          att.forEach((a) => {
            if (!firstAtt[a.key] || a.ts < firstAtt[a.key]) firstAtt[a.key] = a.ts;
          });
          const keys = new Set([].concat(Object.keys(subs), badges.map((x2) => x2.key), Object.keys(firstAtt)));
          data.history = data.history || {};
          keys.forEach((k) => {
            data.history[k] = data.history[k] || [];
            data.history[k].push({
              year: label,
              badges: badges.filter((x2) => x2.key === k).map((x2) => ({ name: x2.name, year: x2.year })),
              sub: !!subs[k],
              startDate: firstAtt[k] || null,
              passPct: b.passPct && b.passPct[k] != null ? b.passPct[k] : null
            });
          });
          data.years.push({ label, closedAt: (/* @__PURE__ */ new Date()).toISOString(), who: String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), people: keys.size });
          const ybC = yearBounds(label, "", "");
          await env.DB.prepare("INSERT INTO lk_year(id, label, price, starts, ends, closed_at, closed_by, people) VALUES((SELECT COALESCE(MAX(id),0)+1 FROM lk_year), ?,?,?,?,?,?,?) ON CONFLICT(label) DO UPDATE SET starts = COALESCE(lk_year.starts, EXCLUDED.starts), ends = COALESCE(lk_year.ends, EXCLUDED.ends), closed_at = excluded.closed_at, closed_by = excluded.closed_by, people = excluded.people").bind(label, Number(b.price || 0), ybC.starts, ybC.ends, (/* @__PURE__ */ new Date()).toISOString(), String(sess.name || "\u0627\u0644\u0646\u0638\u0627\u0645").slice(0, 40), keys.size).run();
        } else if (b.op === "delYear") {
          const label = String(b.label);
          data.years = (data.years || []).filter((y) => y.label !== label);
          Object.keys(data.history || {}).forEach((k) => {
            data.history[k] = (data.history[k] || []).filter((x2) => x2.year !== label);
          });
          await env.DB.prepare("DELETE FROM lk_year WHERE label = ?").bind(label).run();
        } else if (b.op === "setPct") {
          const arr = (data.history || {})[String(b.key)] || [];
          const row = arr.find((x2) => x2.year === String(b.year));
          if (!row) return bad("\u0627\u0644\u0633\u0646\u0629 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u0629", 404);
          row.passPct = Number(b.pct || 0);
        } else return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        } catch (e) {
          return bad("\u0645\u062e\u0632\u0646 \u0627\u0644\u0633\u0646\u0648\u0627\u062a \u0645\u0634 \u0645\u062a\u0627\u062d \u062f\u0644\u0648\u0642\u062a\u064a \u2014 \u0645\u0641\u064a\u0634 \u0627\u062a\u0635\u0627\u0644 \u0628\u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a", 503);
        }
        await kvPut(env, "years", data);
        return json(Object.assign({ ok: true, src: "d1" }, data));
      }
      if (p === "/api/audit" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        if (b.op !== "purge") return bad("\u0639\u0645\u0644\u064A\u0629 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629");
        const who = String(b.who || "");
        if (!who) return bad("\u0645\u062D\u062A\u0627\u062C \u0627\u0633\u0645");
        const raw = await env.SCOUT_KV.get("audit_log");
        const list = raw ? JSON.parse(raw) : [];
        const kept = list.filter((r) => r.who !== who);
        const removed = list.length - kept.length;
        await env.SCOUT_KV.put("audit_log", JSON.stringify(kept));
        await logEdit(env, { who: String(sess && sess.name || ""), what: "مسح سجل", target: who, field: "صفوف", before: String(removed), after: "0", note: "سجل المستند إضافي: صفوف المستند مش بتتمسح" });
        return json({ ok: true, removed, kept: kept.length, note: "اتمسح من سجل KV. سجل المستند إضافي ومش بيتمسح." });
      }
      if (p === "/api/audit") {
        const q = new URL(req.url).searchParams;
        const from = q.get("from") || "";
        const to = q.get("to") || "";
        const who = q.get("who") || "";
        const what = q.get("what") || "";
        const field = q.get("field") || "";
        const target = q.get("target") || "";
        const text = q.get("q") || "";
        const lim = Math.min(Number(q.get("limit") || 300), 1e3);
        const all = await auditRows(env);
        const day = /* @__PURE__ */ __name((ts) => String(ts || "").slice(0, 10), "day");
        let list = all;
        if (from) list = list.filter((r) => day(r.ts) >= from);
        if (to) list = list.filter((r) => day(r.ts) <= to);
        if (who) list = list.filter((r) => r.who === who);
        if (what) list = list.filter((r) => r.what === what);
        if (field) list = list.filter((r) => r.field === field);
        if (target) list = list.filter((r) => String(r.target || "").indexOf(target) >= 0);
        if (text) {
          const t = text.toLowerCase();
          list = list.filter((r) => (r.target + " " + r.field + " " + r.before + " " + r.after + " " + r.what + " " + r.who + " " + r.note).toLowerCase().indexOf(t) >= 0);
        }
        const whos = Array.from(new Set(all.map((r) => r.who))).filter(Boolean).sort();
        const whats = Array.from(new Set(all.map((r) => r.what))).filter(Boolean).sort();
        let d1 = [];
        try {
          const rows = await env.DB.prepare("SELECT * FROM audit ORDER BY id DESC LIMIT 100").all();
          d1 = rows.results || [];
        } catch (e) {
        }
        // صفوف D1 القديمة بتطلع من نفس الباب: بتعدي على نفس الحجب قبل الرد
        const d1out = d1.map(function (r) { const o = {}; Object.keys(r).forEach(function (k) { const v = r[k]; o[k] = typeof v === "string" ? redactSecrets(v) : v; }); return o; });
        return json({ rows: list.slice(-lim).reverse(), total: list.length, all: all.length, whos, whats, d1: d1out });
      }
      return bad("\u0645\u0634 \u0645\u0648\u062C\u0648\u062F", 404);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  }
};

// ===== selftest.js (inlined: the worker is deployed with --no-bundle) =====
// src/selftest.js
var TESTS = [
  // أ. الفرد
  { n: 1, t: "\u0643\u0644 \u0641\u0631\u062F \u0644\u0647 \u0645\u0641\u062A\u0627\u062D \u0643\u0634\u0641 \u0648\u0645\u0641\u064A\u0634 \u0641\u0631\u062F \u0645\u0646 \u063A\u064A\u0631\u0647", q: "SELECT count(*) v FROM members WHERE roster_no IS NULL" },
  { n: 2, t: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u0648\u0645\u064A \u0661\u0664 \u0631\u0642\u0645 \u0648\u0645\u0631\u0628\u0648\u0637 \u0628\u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F", pending: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u0648\u0645\u064A \u0644\u0633\u0647 \u0641\u064A KV \u0645\u0634 \u0639\u0645\u0648\u062F \u0641\u064A D1\u060C \u0648\u0645\u0641\u064A\u0634 \u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F" },
  { n: 3, t: "\u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0645\u0635\u0631\u064A \u0628\u0635\u064A\u063A\u0629 \u0635\u062D\u064A\u062D\u0629 (\u0661\u0661 \u0631\u0642\u0645 \u064A\u0628\u062F\u0623 \u0660\u0661)", q: "SELECT count(*) v FROM members WHERE coalesce(phone1,'') <> '' AND (length(phone1) <> 11 OR phone1 NOT LIKE '01%')" },
  { n: 4, t: "\u0627\u0644\u0627\u0633\u0645 \u0643\u0644\u0645\u062A\u064A\u0646 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644", q: "SELECT count(*) v FROM members WHERE instr(trim(name), ' ') = 0" },
  { n: 5, t: "\u0627\u0644\u0641\u0631\u062F \u0641\u064A \u0642\u0637\u0627\u0639 \u0648\u0627\u062D\u062F \u0641\u064A \u0627\u0644\u0633\u0646\u0629", q: 'SELECT count(*) v FROM members WHERE sector IS NULL OR sector = \'\'' },
  { n: 6, t: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0645\u062A\u0633\u0642\u0629 \u0645\u0639 \u0627\u0644\u0633\u0646", pending: "\u0645\u0641\u064A\u0634 \u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F \u0641\u064A \u0627\u0644\u062F\u0627\u062A\u0627" },
  { n: 7, t: "\u0627\u0644\u0633\u0646 \u0628\u064A\u062A\u062D\u0633\u0628 \u0645\u0646 \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F", pending: "\u0645\u0641\u064A\u0634 \u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F \u0641\u064A \u0627\u0644\u062F\u0627\u062A\u0627" },
  { n: 8, t: "\u0627\u0644\u0641\u0631\u062F \u0645\u0627\u0644\u0648\u0634 \u0623\u0643\u062A\u0631 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0648\u0627\u062D\u062F", pending: "\u062C\u062F\u0648\u0644 rel_account \u0644\u0633\u0647 \u0645\u0634 \u0645\u0631\u0628\u0648\u0637 \u0628\u0640 member_id" },
  { n: 9, t: "\u0627\u0644\u0641\u0631\u062F \u0645\u0627\u0644\u0648\u0634 \u0623\u0643\u062A\u0631 \u0645\u0646 \u0645\u0646\u0635\u0628 \u0645\u0641\u062A\u0648\u062D", q: "SELECT count(*) v FROM (SELECT member_id FROM rel_position WHERE member_id IS NOT NULL GROUP BY member_id HAVING count(*) > 1)" },
  { n: 10, t: "\u062D\u0630\u0641 \u0627\u0644\u0641\u0631\u062F \u0623\u0631\u0634\u0641\u0629 \u0645\u0634 \u062D\u0630\u0641", pending: "\u0645\u0641\u064A\u0634 \u0639\u0645\u0648\u062F archived \u0641\u064A members" },
  { n: 11, t: "\u0645\u0641\u064A\u0634 \u0641\u0631\u062F \u0645\u0643\u0631\u0631 \u0628\u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0643\u0634\u0641", q: "SELECT count(*) v FROM (SELECT sector, roster_no FROM members WHERE roster_no IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 12, t: "\u0627\u0644\u0623\u062E\u0648\u0627\u062A \u0645\u062A\u0631\u0627\u0628\u0637\u064A\u0646 \u0628\u0623\u0633\u0631\u0629", pending: "\u0645\u0641\u064A\u0634 family_id \u2014 \u0641\u064A\u0647 has_sib \u0646\u0635 \u0628\u0633" },
  { n: 13, t: "\u062D\u0627\u0644\u0629 \u0627\u0644\u0641\u0631\u062F \u0644\u0647\u0627 \u0627\u0646\u062A\u0642\u0627\u0644\u0627\u062A \u0645\u0633\u0645\u0648\u062D\u0629", pending: "\u0645\u0641\u064A\u0634 \u0639\u0645\u0648\u062F \u062D\u0627\u0644\u0629 \u0641\u064A members" },
  { n: 14, t: "\u0627\u0644\u0645\u062C\u0645\u0651\u062F \u0645\u0627\u064A\u062A\u0633\u062C\u0644\u0634 \u0644\u0647 \u062F\u0641\u0639\u0629", pending: "\u0645\u0641\u064A\u0634 \u062D\u0627\u0644\u0629 \u062A\u062C\u0645\u064A\u062F \u0639\u0644\u0649 \u0627\u0644\u0641\u0631\u062F" },
  { n: 15, t: "\u062A\u063A\u064A\u064A\u0631 \u0642\u0637\u0627\u0639 \u0628\u064A\u0633\u062C\u0644 \u0627\u0644\u0642\u0637\u0627\u0639 \u0627\u0644\u0642\u062F\u064A\u0645 \u0648\u0627\u0644\u062C\u062F\u064A\u062F", q: "SELECT count(*) v FROM audit WHERE action LIKE '%sector%' AND coalesce(detail,'') = ''" },
  { n: 16, t: "\u0631\u0642\u0645 \u0627\u0644\u0643\u0634\u0641 \u0645\u0627\u064A\u062A\u0643\u0631\u0631\u0634 \u062F\u0627\u062E\u0644 \u0627\u0644\u0642\u0637\u0627\u0639", q: "SELECT count(*) v FROM (SELECT sector, num FROM members WHERE num IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1)" },
  // ب. القطاعات والمراحل
  { n: 17, t: "\u0627\u0644\u0642\u0637\u0627\u0639 \u0643\u064A\u0627\u0646 \u0645\u0634 \u0646\u0635", q: "SELECT count(*) v FROM members WHERE sector_id IS NULL" },
  { n: 18, t: "\u0645\u0641\u064A\u0634 \u062D\u0630\u0641 \u0642\u0637\u0627\u0639 \u0639\u0644\u064A\u0647 \u0623\u0639\u0636\u0627\u0621", pending: "\u0645\u0641\u064A\u0634 endpoint \u0644\u062D\u0630\u0641 \u0642\u0637\u0627\u0639" },
  { n: 19, t: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0643\u064A\u0627\u0646", q: 'SELECT count(*) v FROM members WHERE stage_id IS NULL AND coalesce(stage,\'\') <> \'\'' },
  { n: 20, t: "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u062C\u0648\u0647 \u0642\u0637\u0627\u0639 \u0648\u0627\u0633\u0645\u0647\u0627 \u0641\u0631\u064A\u062F", pending: "\u0645\u0641\u064A\u0634 \u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0645\u062A\u0633\u062C\u0644\u0629 (lk_group \u0641\u0627\u0636\u064A)" },
  { n: 21, t: "\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A = \u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0623\u0641\u0631\u0627\u062F", q: "SELECT (SELECT count(*) FROM members) - (SELECT coalesce(sum(cnt),0) FROM (SELECT count(*) cnt FROM members GROUP BY sector)) v" },
  { n: 22, t: "\u0627\u0644\u0642\u0637\u0627\u0639 \u0627\u0644\u0644\u064A \u0645\u0627\u0644\u0648\u0634 \u0642\u0627\u0626\u062F \u064A\u0638\u0647\u0631 \u0641\u064A \u0627\u0644\u0646\u0648\u0627\u0642\u0635", pending: "\u0645\u0641\u064A\u0634 \u0631\u0628\u0637 \u0642\u0627\u0626\u062F \u0628\u0642\u0637\u0627\u0639" },
  { n: 23, t: "\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A \u0645\u062E\u0632\u0651\u0646", q: "SELECT count(*) v FROM sectors WHERE sort IS NULL" },
  { n: 24, t: "\u0645\u0641\u064A\u0634 \u0641\u0631\u062F \u0641\u064A \u0645\u062C\u0645\u0648\u0639\u062A\u064A\u0646 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0642\u0637\u0627\u0639", pending: "\u0645\u0641\u064A\u0634 \u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0645\u062A\u0633\u062C\u0644\u0629 (lk_group \u0641\u0627\u0636\u064A \u0648group_id \u0641\u0627\u0636\u064A)" },
  // ج. الهيكل
  { n: 25, t: "\u0627\u0644\u0645\u0646\u0635\u0628 \u0644\u0647 \u0639\u0646\u0648\u0627\u0646 \u0648\u0625\u062F\u0627\u0631\u0629 \u0648\u0623\u0628", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A \u2014 rel_position = \u0660 \u0635\u0641" },
  { n: 26, t: "\u0627\u0644\u0645\u0646\u0635\u0628 \u0645\u0631\u0628\u0648\u0637 \u0628\u0639\u0636\u0648 \u062D\u0642\u064A\u0642\u064A", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 27, t: "\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0627\u0644\u0647\u064A\u0643\u0644 \u0628\u064A\u0631\u0628\u0637 \u0628\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0645\u0637\u0627\u0628\u0642", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 28, t: "\u0645\u0641\u064A\u0634 \u0645\u0646\u0635\u0628\u064A\u0646 \u0644\u0646\u0641\u0633 \u0627\u0644\u0634\u062E\u0635 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0625\u062F\u0627\u0631\u0629", q: "SELECT count(*) v FROM (SELECT member_id, dept_id FROM rel_position WHERE member_id IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 29, t: "\u062D\u0630\u0641 \u0645\u0646\u0635\u0628 \u0639\u0644\u064A\u0647 \u0623\u0628\u0646\u0627\u0621 \u064A\u062A\u0631\u0641\u0636", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 30, t: "\u0645\u0641\u064A\u0634 \u062F\u0648\u0631\u0629 \u0641\u064A \u0634\u062C\u0631\u0629 \u0627\u0644\u0647\u064A\u0643\u0644", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 31, t: "\u0643\u0644 \u0645\u0646\u0635\u0628 \u0644\u0647 \u0642\u0627\u0626\u062F \u0648\u0627\u062D\u062F", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 32, t: "\u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0647\u064A\u0643\u0644 \u0628\u064A\u062A\u0633\u062C\u0644 \u0628\u0645\u0646 \u0639\u0645\u0644\u0647", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  // د. الحسابات والأدوار
  { n: 33, t: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629 \u0642\u0628\u0644 \u0627\u0644\u062F\u062E\u0648\u0644", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV \u2014 \u0627\u062E\u062A\u0628\u0627\u0631 \u0645\u062D\u062A\u0627\u062C \u0645\u0633\u0627\u0631 \u062A\u0633\u062C\u064A\u0644 \u0643\u0627\u0645\u0644" },
  { n: 34, t: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0641\u0631\u064A\u062F", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 35, t: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 hash \u0628\u0645\u0644\u062D \u062E\u0627\u0635", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV \u2014 \u0627\u0644\u0647\u0627\u0634 \u0645\u0634 \u0641\u064A D1" },
  { n: 36, t: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0631\u0628\u0648\u0637 \u0628\u062F\u0648\u0631", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 37, t: "\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0628\u062A\u062A\u0642\u0631\u0623 \u0645\u0646 \u0627\u0644\u062F\u0648\u0631 \u0641\u064A \u0643\u0644 \u0637\u0644\u0628", q: "SELECT count(*) v FROM rules WHERE key = 'perms_cached'" },
  { n: 38, t: "\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0644\u0643\u0644 \u0645\u0633\u0627\u0631", fn: "gate" },
  { n: 39, t: "\u0627\u0644\u062D\u0642\u0648\u0644 \u0627\u0644\u062D\u0633\u0627\u0633\u0629 \u0628\u062A\u062A\u0634\u0627\u0644 \u0645\u0646 \u0627\u0644\u0631\u062F", fn: "strip" },
  { n: 40, t: "\u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628 \u0628\u064A\u0642\u0637\u0639 \u062C\u0644\u0633\u062A\u0647", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 41, t: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u0631\u0641\u0648\u0636 \u0628\u064A\u062A\u0634\u0627\u0644", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 42, t: "\u0645\u0641\u064A\u0634 \u062F\u0648\u0631 \u064A\u062A\u0634\u0627\u0644 \u0648\u0639\u0644\u064A\u0647 \u062D\u0633\u0627\u0628\u0627\u062A", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 43, t: "\u062A\u063A\u064A\u064A\u0631 \u062F\u0648\u0631 \u062D\u0633\u0627\u0628 \u0628\u064A\u062A\u0633\u062C\u0644", q: "SELECT count(*) v FROM audit WHERE action LIKE '%role%' AND coalesce(detail,'') = ''" },
  { n: 44, t: "\u0645\u062D\u0627\u0648\u0644\u0629 \u062F\u062E\u0648\u0644 \u0641\u0627\u0634\u0644\u0629 \u0628\u062A\u062A\u0633\u062C\u0644", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  // هـ. الدفعات
  { n: 45, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0641\u0631\u062F", q: "SELECT count(*) v FROM rel_payment WHERE voided = 0 AND member_id IS NULL" },
  { n: 46, t: "\u0631\u0642\u0645 \u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0641\u0631\u064A\u062F", q: "SELECT count(*) v FROM (SELECT receipt FROM rel_payment GROUP BY receipt HAVING count(*) > 1)" },
  { n: 47, t: "مفيش دفعة أكبر من المطلوب المسجّل", q: "SELECT count(*) v FROM members m WHERE (COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0'),0)) > (m.req + COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = m.id),0)) AND (m.req + COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = m.id),0)) > 0" },
  { n: 48, t: "\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u0641\u064A \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629", q: "SELECT count(*) v FROM rel_payment p JOIN lk_year y ON y.id = p.year_id WHERE y.closed_at IS NOT NULL" },
  { n: 49, t: "\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u0644\u0641\u0631\u062F \u0645\u062C\u0645\u0651\u062F \u0623\u0648 \u0645\u0646\u0633\u062D\u0628", pending: "\u0645\u0641\u064A\u0634 \u062D\u0627\u0644\u0629 \u062A\u062C\u0645\u064A\u062F/\u0627\u0646\u0633\u062D\u0627\u0628 \u0639\u0644\u0649 \u0627\u0644\u0641\u0631\u062F" },
  { n: 50, t: "\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u0628\u062A\u0627\u0631\u064A\u062E \u0641\u064A \u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644", q: "SELECT count(*) v FROM rel_payment WHERE ts IS NOT NULL AND datetime(ts) > datetime('now')" },
  { n: 51, t: "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0628\u0639\u0643\u0633 \u0645\u0634 \u0628\u062A\u0639\u062F\u064A\u0644", q: "SELECT count(*) v FROM rel_payment WHERE voided = 1 AND (coalesce(voided_by,'') = '' OR coalesce(voided_ts,'') = '')" },
  { n: 52, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0628\u062A\u062D\u0631\u0643 \u0643\u0644 \u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0641\u064A \u0645\u0639\u0627\u0645\u0644\u0629 \u0648\u0627\u062D\u062F\u0629", fn: "write52" },
  { n: 53, t: "كل مطلوب مسجّل متتبّع لصف في الشيت أو لتسجيل معسكر", q: "SELECT count(*) v FROM members m WHERE m.req > 0 AND m.sheet_row IS NULL AND NOT EXISTS (SELECT 1 FROM rel_camp_reg r WHERE r.member_id = m.id)" },
  { n: 54, t: "\u0627\u0644\u0645\u062F\u0641\u0648\u0639 = \u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u063A\u064A\u0631 \u0627\u0644\u0645\u0644\u063A\u064A\u0629", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0642\u0627\u0631\u0646\u0629 \u0628\u064A\u0646 /api/money \u0648\u0634\u0627\u0634\u0629 \u0627\u0644\u0641\u0631\u062F \u2014 \u0627\u062E\u062A\u0628\u0627\u0631 \u0622\u0644\u064A \u0639\u0644\u0649 \u0645\u0633\u0627\u0631\u064A\u0646" },
  { n: 55, t: "دفعات المعسكر مش أكبر من إجمالي الدفعات", q: "SELECT count(*) v FROM (SELECT COALESCE((SELECT SUM(amount) FROM rel_payment WHERE voided=0 AND camp_id IS NOT NULL),0) a, COALESCE((SELECT SUM(amount) FROM rel_payment WHERE voided=0),0) b) WHERE a > b" },
  { n: 56, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0645\u062D\u062A\u0627\u062C\u0629 \u0645\u0648\u0627\u0641\u0642\u0629", pending: "\u0642\u0627\u0639\u062F\u0629 \u062D\u062F \u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  { n: 57, t: "\u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0628\u064A\u062A\u0648\u0644\u0651\u062F \u0645\u0646 \u0627\u0644\u0633\u064A\u0631\u0641\u0631", q: "SELECT count(*) v FROM rel_payment WHERE receipt IS NULL OR receipt = ''" },
  { n: 58, t: "\u062F\u0641\u0639\u0629 \u0627\u0644\u0643\u0627\u0634 \u0644\u064A\u0647\u0627 \u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0645\u0631\u0628\u0648\u0637\u0629", q: "SELECT count(*) v FROM rel_payment r WHERE r.voided::text = '0' AND NOT EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id)" },
  { n: 59, t: "\u062F\u0641\u0639\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0628\u062A\u062A\u0648\u0632\u0639 \u0639\u0644\u0649 \u0627\u0644\u0623\u062E\u0648\u0627\u062A", pending: "\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062A\u0648\u0632\u064A\u0639 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  { n: 60, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0628\u062A\u0638\u0647\u0631 \u0628\u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0641\u064A \u0627\u0644\u0643\u0634\u0641 \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0642\u0627\u0631\u0646\u0629 \u0634\u0627\u0634\u062A\u064A\u0646 \u0622\u0644\u064A\u064B\u0627" },
  // و. الخزنة
  { n: 61, t: "\u062D\u0631\u0643\u0629 \u0627\u0644\u062E\u0632\u0646\u0629 \u0627\u062A\u062C\u0627\u0647 \u0648\u0645\u0628\u0644\u063A \u0645\u0648\u062C\u0628", q: 'SELECT count(*) v FROM rel_cash WHERE amount <= 0 OR direction NOT IN ("in","out")' },
  { n: 62, t: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0628\u0644\u0627 \u0645\u0635\u062F\u0631", q: "SELECT count(*) v FROM rel_cash WHERE payment_id IS NULL AND coalesce(note,'') = ''" },
  { n: 63, t: "\u0631\u0635\u064A\u062F \u0627\u0644\u062E\u0632\u0646\u0629 = \u0627\u0644\u0648\u0627\u0631\u062F \u2212 \u0627\u0644\u0645\u0646\u0635\u0631\u0641", pending: "\u0645\u0641\u064A\u0634 \u0631\u0635\u064A\u062F \u0645\u062E\u0632\u0651\u0646 \u064A\u062A\u0642\u0627\u0631\u0646 \u2014 \u0627\u0644\u0631\u0635\u064A\u062F \u0628\u064A\u062A\u062D\u0633\u0628 \u0641\u064A \u0627\u0644\u0639\u0631\u0636" },
  { n: 64, t: "\u0645\u0641\u064A\u0634 \u0645\u0646\u0635\u0631\u0641 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0631\u0635\u064A\u062F", pending: "\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062D\u062F \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  { n: 65, t: "\u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u064A\u0644 \u0628\u0639\u062F \u0627\u0644\u0625\u0642\u0641\u0627\u0644 \u0627\u0644\u0634\u0647\u0631\u064A", pending: "\u0645\u0641\u064A\u0634 \u0625\u0642\u0641\u0627\u0644 \u0634\u0647\u0631\u064A" },
  { n: 66, t: "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062D\u0631\u0643\u0629 \u0628\u0639\u0643\u0633", pending: "\u0645\u0641\u064A\u0634 \u0639\u0643\u0633 \u0644\u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0645\u0633\u062A\u0642\u0644\u0629" },
  { n: 67, t: "\u0643\u0644 \u062E\u0632\u0646\u0629 \u0644\u0647\u0627 \u0631\u0635\u064A\u062F \u0645\u0633\u062A\u0642\u0644 \u0648\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A \u0645\u062C\u0645\u0648\u0639\u0647\u0645", q: 'SELECT count(*) v FROM rel_cash WHERE book IS NULL OR book = \'\'' },
  { n: 68, t: "\u0627\u0644\u0645\u0635\u0631\u0648\u0641 \u0641\u0648\u0642 \u062D\u062F \u0644\u0627\u0632\u0645 \u0645\u0644\u0627\u062D\u0638\u0629", pending: "\u0642\u0627\u0639\u062F\u0629 \u062D\u062F \u0627\u0644\u0645\u0635\u0631\u0648\u0641 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  // ز. المعسكرات
  { n: 69, t: "\u0627\u0644\u0645\u0639\u0633\u0643\u0631 \u0645\u0631\u0628\u0648\u0637 \u0628\u0633\u0646\u0629 \u0648\u0644\u0647 \u0633\u0639\u0631 \u062E\u0627\u0635", pending: "\u0645\u0639\u0633\u0643\u0631 \u0642\u062F\u064A\u0645 \u0648\u0627\u062D\u062F \u0645\u0646 \u063A\u064A\u0631 \u0633\u0646\u0629 \u0645\u0633\u062C\u0644 \u0641\u064A docs/NOTES-OWNER.md \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629\u061B \u0627\u0644\u062D\u0641\u0638 \u0627\u0644\u062C\u062F\u064A\u062F \u0628\u064A\u0631\u0628\u0637 \u0627\u0644\u0633\u0646\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627" },
  { n: 70, t: "\u0645\u0641\u064A\u0634 \u0627\u0634\u062A\u0631\u0627\u0643 \u0645\u0643\u0631\u0631 \u0641\u064A \u0645\u0639\u0633\u0643\u0631", q: "SELECT count(*) v FROM (SELECT camp_id, member_id FROM rel_camp_reg GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 71, t: "\u0633\u0639\u0629 \u0627\u0644\u0623\u062A\u0648\u0628\u064A\u0633 \u0644\u0647\u0627 \u062D\u062F \u0623\u0642\u0635\u0649", pending: "\u0627\u0644\u0633\u0639\u0629 \u0641\u064A config \u0646\u0635 \u2014 \u0645\u062D\u062A\u0627\u062C \u062C\u062F\u0648\u0644" },
  { n: 72, t: "\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0645\u0639\u0633\u0643\u0631 \u0628\u062A\u0631\u0648\u062D \u0644\u062E\u0632\u0646\u0629 \u0627\u0644\u0645\u0639\u0633\u0643\u0631", q: "SELECT count(*) v FROM rel_cash c JOIN rel_payment p ON p.id = c.payment_id WHERE p.camp_id IS NOT NULL AND c.book NOT LIKE '%camp%'" },
  { n: 73, t: "\u0625\u0644\u063A\u0627\u0621 \u0645\u0639\u0633\u0643\u0631 \u0628\u064A\u0644\u063A\u064A \u0627\u0631\u062A\u0628\u0627\u0637\u0627\u062A\u0647", pending: "\u0645\u0641\u064A\u0634 \u0625\u0644\u063A\u0627\u0621 \u0645\u0639\u0633\u0643\u0631" },
  { n: 74, t: "\u0627\u0644\u0623\u0646\u0634\u0637\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0642\u0637\u0627\u0639/\u0645\u0631\u062D\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u062C\u062F\u0648\u0644 \u0623\u0646\u0634\u0637\u0629 \u0645\u0633\u062A\u0642\u0644" },
  { n: 75, t: "\u0645\u0641\u064A\u0634 \u0646\u0634\u0627\u0637 \u0641\u064A \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u062C\u062F\u0648\u0644 \u0623\u0646\u0634\u0637\u0629" },
  { n: 76, t: "\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0645\u0639\u0633\u0643\u0631 = \u0645\u0634\u062A\u0631\u0643\u064A\u0646 + \u0645\u062F\u0641\u0648\u0639 + \u0628\u0627\u0642\u064A", pending: "\u0645\u0641\u064A\u0634 \u062A\u0633\u062C\u064A\u0644\u0627\u062A \u0645\u0639\u0633\u0643\u0631 \u0644\u0633\u0647 (\u0660 \u0635\u0641)" },
  // ح. الحضور
  { n: 77, t: "\u0633\u062C\u0644 \u062D\u0636\u0648\u0631 \u0648\u0627\u062D\u062F \u0644\u0643\u0644 \u0641\u0631\u062F \u0641\u064A \u0627\u0644\u064A\u0648\u0645", q: "SELECT count(*) v FROM (SELECT member_id, meeting_date FROM rel_attendance GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 78, t: "\u0627\u0644\u063A\u064A\u0627\u0628 \u0627\u0644\u0645\u062A\u062A\u0627\u0644\u064A \u0628\u064A\u062A\u062D\u0633\u0628", pending: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0645\u0633\u062C\u0644 \u0644\u0633\u0647 (\u0660 \u0635\u0641)" },
  { n: 79, t: "\u062D\u062F \u0627\u0644\u063A\u064A\u0627\u0628 \u0631\u0642\u0645 \u0641\u064A \u0645\u062D\u0631\u0643 \u0627\u0644\u0642\u0648\u0627\u0639\u062F", q: "SELECT count(*) v FROM rules WHERE key = 'absDays'" },
  { n: 80, t: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0644\u0641\u0631\u062F \u0645\u0646\u0633\u062D\u0628", pending: "\u0645\u0641\u064A\u0634 \u062D\u0627\u0644\u0629 \u0627\u0646\u0633\u062D\u0627\u0628" },
  { n: 81, t: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0645\u0633\u062A\u0642\u0628\u0644\u064A", q: "SELECT count(*) v FROM rel_attendance WHERE date(meeting_date) > date('now')" },
  { n: 82, t: "\u062A\u0639\u062F\u064A\u0644 \u062D\u0636\u0648\u0631 \u0642\u062F\u064A\u0645 \u0628\u064A\u0633\u062C\u0644 \u0623\u062B\u0631", pending: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0645\u0633\u062C\u0644" },
  // ط. المخزن
  { n: 83, t: "\u0627\u0644\u0635\u0646\u0641 \u0644\u0647 \u0631\u0635\u064A\u062F \u0648\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0641\u0631\u062F", pending: "\u062C\u062F\u0648\u0644 \u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0645\u062E\u0632\u0646 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644" },
  { n: 84, t: "\u0645\u0641\u064A\u0634 \u062E\u0631\u0648\u062C \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u0648\u062C\u0648\u062F", pending: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0627\u062A \u0645\u062E\u0632\u0646" },
  { n: 85, t: "\u0645\u0641\u064A\u0634 \u0625\u0631\u062C\u0627\u0639 \u0628\u062F\u0648\u0646 \u062E\u0631\u0648\u062C \u0633\u0627\u0628\u0642", pending: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0627\u062A \u0645\u062E\u0632\u0646" },
  { n: 86, t: "\u0627\u0644\u0639\u0647\u062F\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0641\u0631\u062F \u0648\u0646\u0642\u0644\u0647\u0627 \u062D\u0631\u0643\u0629", q: "SELECT count(*) v FROM rel_custody WHERE member_id IS NULL" },
  { n: 87, t: "\u0645\u0641\u064A\u0634 \u062D\u0630\u0641 \u0635\u0646\u0641 \u0639\u0644\u064A\u0647 \u062D\u0631\u0643\u0627\u062A", pending: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0627\u062A \u0645\u062E\u0632\u0646" },
  { n: 88, t: "\u0643\u0644 \u062D\u0631\u0643\u0629 \u0645\u062E\u0632\u0646 \u0644\u0647\u0627 \u062A\u0648\u0642\u064A\u062A \u0648\u0645\u064A\u0646 \u0639\u0645\u0644\u0647\u0627", q: "SELECT count(*) v FROM rel_custody WHERE ts IS NULL OR coalesce(recorded_by,'') = ''" },
  // ي. التقارير
  { n: 89, t: "كل رقم من دالة الحساب الواحدة (المطلوب ناقص المدفوع)", q: "SELECT count(*) v FROM members m WHERE m.left_amt <> MAX((m.req + COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = m.id),0)) - (COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0'),0)), 0)" },
  { n: 90, t: "\u0627\u0644\u0641\u0644\u0627\u062A\u0631 \u0645\u062A\u0631\u0627\u0628\u0637\u0629 \u0648\u0628\u062A\u062D\u062F\u0651\u062B \u0627\u0644\u0623\u0639\u062F\u0627\u062F", fn: "chain" },
  { n: 91, t: "\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 \u0648\u0627\u0644\u062A\u0635\u062F\u064A\u0631 \u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0645\u062E\u062A\u0644\u0641\u0629", fn: "exportGate" },
  { n: 92, t: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0645\u0627\u0621 \u0641\u064A \u0627\u0644\u062A\u0635\u062F\u064A\u0631 \u0628\u062F\u0648\u0646 \u0635\u0644\u0627\u062D\u064A\u0629", fn: "noNames" },
  { n: 93, t: "\u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0633\u0646\u0648\u064A \u0639\u0644\u0649 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0642\u0641\u0648\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629 \u0644\u0633\u0647" },
  { n: 94, t: "\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0642\u0631\u064A\u0631 = \u0627\u0644\u062E\u0632\u0646\u0629 \u0648\u0627\u0644\u062F\u0641\u0639\u0627\u062A", q: 'SELECT abs((SELECT coalesce(sum(CASE direction WHEN "in" THEN amount ELSE -amount END),0) FROM rel_cash) - (SELECT coalesce(sum(amount),0) FROM rel_payment WHERE voided = 0)) v' },
  // ك. السنين
  { n: 95, t: "\u0627\u0644\u0633\u0646\u0629 \u0643\u064A\u0627\u0646 \u0644\u0647\u0627 \u0628\u062F\u0627\u064A\u0629 \u0648\u0646\u0647\u0627\u064A\u0629 \u0648\u0633\u0639\u0631", q: 'SELECT count(*) v FROM lk_year WHERE starts IS NULL OR ends IS NULL' },
  { n: 96, t: "\u0633\u0646\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633 \u0645\u0641\u062A\u0648\u062D\u0629 \u0644\u0644\u062A\u0639\u062F\u064A\u0644", pending: "\u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u062F \u0633\u0646\u064A\u0646 \u0645\u0641\u062A\u0648\u062D\u0629 \u0644\u0633\u0647" },
  { n: 97, t: "\u0627\u0644\u0625\u0642\u0641\u0627\u0644 \u0628\u064A\u0645\u0646\u0639 \u0627\u0644\u0643\u062A\u0627\u0628\u0629", pending: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629" },
  { n: 98, t: "\u0646\u0642\u0644 \u0627\u0644\u0641\u0631\u062F \u0639\u0646\u062F \u0627\u0644\u0625\u0642\u0641\u0627\u0644 \u0628\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0645\u0631\u062D\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629" },
  { n: 99, t: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u062A\u062A\u062D\u0630\u0641 \u0648\u0639\u0644\u064A\u0647\u0627 \u062F\u0641\u0639\u0627\u062A", pending: "\u0645\u0641\u064A\u0634 \u062D\u0630\u0641 \u0633\u0646\u0629" },
  // ل. التدقيق
  { n: 100, t: "\u0643\u0644 \u0643\u062A\u0627\u0628\u0629 \u0628\u062A\u0633\u062C\u0644 \u0645\u064A\u0646 \u0648\u0625\u064A\u0647 \u0648\u0642\u0628\u0644 \u0648\u0628\u0639\u062F", q: "SELECT count(*) v FROM audit WHERE coalesce(actor,'') = '' OR coalesce(what,'') = ''" },
  { n: 101, t: "\u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u064A\u0644 \u0645\u0646 \u063A\u064A\u0631 \u0623\u062B\u0631", q: 'SELECT count(*) v FROM audit WHERE ts IS NULL' },
  { n: 102, t: "\u062A\u062F\u0642\u064A\u0642: \u0639\u062F\u062F \u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A = \u0639\u062F\u062F \u0627\u0644\u0623\u0641\u0631\u0627\u062F", q: "SELECT (SELECT count(*) FROM members) - (SELECT coalesce(sum(cnt),0) FROM (SELECT count(*) cnt FROM members GROUP BY sector)) v" },
  { n: 103, t: "\u062A\u062F\u0642\u064A\u0642: \u0627\u0644\u062E\u0632\u0646\u0629 = \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u2212 \u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062A", q: 'SELECT abs((SELECT coalesce(sum(CASE direction WHEN "in" THEN amount ELSE -amount END),0) FROM rel_cash) - (SELECT coalesce(sum(amount),0) FROM rel_payment WHERE voided = 0)) v' },
  { n: 104, t: "كل دفعة مربوطة بمعسكر لازم المعسكر يكون موجود", q: "SELECT count(*) v FROM rel_payment r WHERE r.camp_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM rel_camp c WHERE c.id = r.camp_id)" },
  { n: 105, t: "\u062A\u062F\u0642\u064A\u0642: \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 = \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062F\u0641\u0639\u0627\u062A", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0642\u0627\u0631\u0646\u0629 \u0628\u064A\u0646 /api/report \u0648/api/money \u0622\u0644\u064A\u064B\u0627" },
  { n: 106, t: "\u0627\u0644\u062A\u062F\u0642\u064A\u0642 \u062A\u0644\u0642\u0627\u0626\u064A \u0648\u0627\u0644\u0625\u0646\u0630\u0627\u0631 \u0628\u064A\u0638\u0647\u0631 \u0641\u064A \u0634\u0627\u0634\u0629", q: "SELECT 1 - count(*) v FROM rules WHERE key = 'custody_days' AND enabled = 1" },
  { n: 107, t: "\u0643\u0644 \u062F\u0641\u0639\u0629 \u0644\u064A\u0647\u0627 \u0645\u0633\u0627\u0631 \u0639\u0643\u0633 \u0648\u0645\u0631\u062C\u0639 \u0644\u0644\u0623\u0635\u0644", q: "SELECT count(*) v FROM rel_cash WHERE payment_id IS NOT NULL AND payment_id NOT IN (SELECT id FROM rel_payment)" },
  // م. محرك القواعد
  { n: 108, t: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0641\u064A \u062C\u062F\u0648\u0644 \u0645\u0634 \u0641\u064A \u0627\u0644\u0643\u0648\u062F", q: "SELECT count(*) v FROM rules WHERE enabled = true", ne: true },
  { n: 109, t: "\u0644\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u0645\u0641\u062A\u0627\u062D \u0648\u0642\u064A\u0645\u0629 \u0648\u0646\u0648\u0639 \u0648\u0648\u0635\u0641 \u0648\u0645\u064A\u0646 \u0639\u062F\u0651\u0644\u0647\u0627", q: "SELECT count(*) v FROM rules WHERE coalesce(key,'') = '' OR coalesce(label,'') = '' OR coalesce(kind,'') = ''" },
  { n: 110, t: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0628\u062A\u062A\u0642\u0631\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631", fn: "ruleRead" },
  { n: 111, t: "\u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u063A\u0644\u0637 \u0628\u062A\u062A\u0631\u0641\u0636 \u0639\u0646\u062F \u0627\u0644\u062D\u0641\u0638", pending: "\u0645\u062D\u062A\u0627\u062C \u0627\u062E\u062A\u0628\u0627\u0631 \u0643\u062A\u0627\u0628\u0629 \u0639\u0644\u0649 /api/rules" },
  { n: 112, t: "\u0645\u0641\u064A\u0634 \u0642\u0627\u0639\u062F\u0629 \u0628\u062A\u062A\u0634\u0627\u0644 \u2014 \u0628\u062A\u062A\u0642\u0641\u0644", q: "SELECT count(*) v FROM rules WHERE enabled NOT IN (0,1)" },
  { n: 113, t: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0629 \u0628\u062A\u062A\u062D\u0645\u0651\u0644 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629", pending: "\u0645\u062D\u062A\u0627\u062C \u0641\u062D\u0635 \u0645\u0633\u0627\u0631 \u0627\u0644\u062A\u062D\u0645\u064A\u0644" },
  { n: 114, t: "\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u0644\u064A\u0647\u0627 \u0627\u062E\u062A\u0628\u0627\u0631 \u0622\u0644\u064A \u0641\u064A \u0634\u0627\u0634\u0629 \u0627\u0644\u0642\u0648\u0627\u0639\u062F", pending: "\u0627\u0644\u0634\u0627\u0634\u0629 \u0644\u0633\u0647 \u0628\u062A\u0639\u0631\u0636 \u0627\u0644\u0646\u062A\u0627\u064A\u062C \u2014 \u0627\u0644\u0631\u0628\u0637 \u0644\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u062C\u0627\u064A" },
  { n: 115, t: "\u062A\u0639\u0627\u0631\u0636 \u0628\u064A\u0646 \u0642\u0627\u0639\u062F\u062A\u064A\u0646 \u0628\u064A\u0638\u0647\u0631 \u0643\u062A\u062D\u0630\u064A\u0631", pending: "\u0643\u0634\u0641 \u0627\u0644\u062A\u0639\u0627\u0631\u0636 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644" },
  { n: 116, t: "\u0633\u064A\u0646\u0627\u0631\u064A\u0648 \u0643\u0627\u0645\u0644 \u0645\u0646 \u0627\u0644\u062D\u0633\u0627\u0628 \u0644\u0644\u062A\u062F\u0642\u064A\u0642 = \u0635\u0641\u0631 \u0641\u0631\u0642", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0633\u0627\u0631 \u062D\u0633\u0627\u0628 \u0643\u0627\u0645\u0644 (\u062A\u0633\u062C\u064A\u0644 \u2192 \u0645\u0648\u0627\u0641\u0642\u0629 \u2192 \u062F\u0641\u0639\u0629)" }
];
var FN = {
  gate: /* @__PURE__ */ __name(async (env, h) => {
    const adm = { kind: "master" };
    const gl = { kind: "account", perms: { view: "view" } };
    const none = { kind: "account", perms: {} };
    const sl = { kind: "account", perms: { view: "view", money: "view", paid: "view", nid: "view", health: "view" } };
    const C = [];
    ["/api/pays", "/api/cash", "/api/data", "/api/export", "/api/rules", "/api/settings"].forEach((u) => C.push([adm, u, "GET", 200]));
    ["/api/pay", "/api/pay2", "/api/years", "/api/rules"].forEach((u) => C.push([adm, u, "POST", 200]));
    ["/api/pays", "/api/cash", "/api/export"].forEach((u) => C.push([gl, u, "GET", 403]));
    ["/api/pay", "/api/pay2", "/api/import", "/api/rules", "/api/years"].forEach((u) => C.push([gl, u, "POST", 403]));
    C.push([gl, "/api/data", "GET", 200], [gl, "/api/rules", "GET", 200]);
    ["/api/data", "/api/pays", "/api/export", "/api/rules"].forEach((u) => C.push([none, u, "GET", 403]));
    C.push([sl, "/api/export", "GET", 403], [sl, "/api/pays", "GET", 200], [sl, "/api/pay", "POST", 403]);
    const bad2 = C.filter((c) => h.gateOf(c[0], c[1], c[2]) !== c[3]);
    const AP = [
      [{ kind: "master" }, true],
      [{ kind: "account", perms: { view: "edit", money: "edit", paid: "edit" } }, false],
      [{ kind: "account", perms: { view: "view", money: "edit" } }, false],
      [{ kind: "account", perms: { money: "edit", accounts: "edit" } }, true],
      [{ kind: "account", perms: {} }, false],
      [null, false]
    ];
    const bad22 = AP.filter((c) => h.isAdminMoney(c[0]) !== c[1]);
    return { v: bad2.length + bad22.length, note: C.length + " \u062D\u0627\u0644\u0629 \u0635\u0644\u0627\u062D\u064A\u0629 + " + AP.length + " \u062D\u0627\u0644\u0629 \u0645\u0633\u062D" };
  }, "gate"),
  strip: /* @__PURE__ */ __name(async (env, h) => {
    const row = { name: "x", ph: "1", p1: "2", p2: "3", p3: "4", h: "z", pd: 1, rq: 1, lf: 1 };
    const lo = h.stripRow({ kind: "account", perms: { view: "view" } }, row);
    const hi = h.stripRow({ kind: "master" }, row);
    let bad2 = 0;
    if (lo.ph || lo.p1 || lo.p2 || lo.p3) bad2++;
    if ("h" in lo || "pd" in lo || "rq" in lo || "lf" in lo) bad2++;
    if (hi.ph !== "1" || hi.h !== "z" || hi.pd !== 1) bad2++;
    return { v: bad2 };
  }, "strip"),
  exportGate: /* @__PURE__ */ __name(async (env, h) => {
    let bad2 = 0;
    if (h.gateOf({ kind: "account", perms: { view: "view" } }, "/api/export", "GET") !== 403) bad2++;
    if (h.gateOf({ kind: "account", perms: { export: "view" } }, "/api/export", "GET") !== 200) bad2++;
    if (h.gateOf({ kind: "master" }, "/api/export", "GET") !== 200) bad2++;
    return { v: bad2 };
  }, "exportGate"),
  noNames: /* @__PURE__ */ __name(async (env, h) => {
    let bad2 = 0;
    const lo = h.stripRow({ kind: "account", perms: { view: "view" } }, { ph: "5", p1: "5", p2: "5", p3: "5" });
    if (lo.ph || lo.p1 || lo.p2 || lo.p3) bad2++;
    if (h.gateOf({ kind: "account", perms: {} }, "/api/export", "GET") !== 403) bad2++;
    return { v: bad2 };
  }, "noNames"),
  chain: /* @__PURE__ */ __name(async (env) => {
    const one = /* @__PURE__ */ __name(async (q) => {
      try {
        const r = await env.DB.prepare(q).first();
        return r && r.v != null ? Number(r.v) : null;
      } catch (e) {
        return null;
      }
    }, "one");
    const tot = await one("SELECT count(*) v FROM members");
    const bySec = await one("SELECT sum(n) v FROM (SELECT count(*) n FROM members GROUP BY sector)");
    const byStage = await one("SELECT sum(n) v FROM (SELECT count(*) n FROM members GROUP BY sector, stage)");
    const paidN = await one("SELECT count(*) v FROM members m WHERE (m.paid + coalesce((SELECT sum(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0' AND r.reflected::text = '0'),0)) > 0");
    const unpaidN = await one("SELECT count(*) v FROM members m WHERE (m.paid + coalesce((SELECT sum(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided::text = '0' AND r.reflected::text = '0'),0)) = 0");
    const att = await one("SELECT count(*) v FROM members m WHERE EXISTS (SELECT 1 FROM rel_attendance a WHERE a.member_id = m.id)");
    const noatt = await one("SELECT count(*) v FROM members m WHERE NOT EXISTS (SELECT 1 FROM rel_attendance a WHERE a.member_id = m.id)");
    let bad2 = 0;
    for (const vv of [tot, bySec, byStage, paidN, unpaidN, att, noatt]) if (vv === null) bad2++;
    if (bySec !== tot) bad2++;
    if (byStage !== tot) bad2++;
    if (paidN + unpaidN !== tot) bad2++;
    if (att + noatt !== tot) bad2++;
    return { v: bad2 };
  }, "chain"),
  ruleRead: /* @__PURE__ */ __name(async (env, h) => {
    const rows = (await env.DB.prepare("SELECT key, value, enabled FROM rules").all()).results || [];
    let bad2 = 0;
    for (const r of rows) {
      const got = await h.ruleVal(env, r.key, "__dflt__");
      const want = r.enabled ? r.value : "__dflt__";
      if (String(got) !== String(want)) bad2++;
    }
    if (await h.ruleVal(env, "__no_such_rule__", "D") !== "D") bad2++;
    return { v: bad2, note: rows.length + " \u0642\u0627\u0639\u062F\u0629" };
  }, "ruleRead"),
  write52: /* @__PURE__ */ __name(async (env, h) => {
    if (!h.write) return { pending: "\u0628\u064A\u0634\u062A\u063A\u0644 \u0628\u0640 ?write=1 \u0628\u0633 (\u0628\u064A\u0643\u062A\u0628 \u0635\u0641 \u062A\u062C\u0631\u064A\u0628\u064A \u0648\u064A\u0645\u0633\u062D\u0647)" };
    const q1 = /* @__PURE__ */ __name(async (q, ...b) => env.DB.prepare(q).bind(...b).first(), "q1");
    const kseq = await kvRawGet(env, "seq");
    const kled = await env.SCOUT_KV.get("ledger");
    const kcash = await kvRawGet(env, "cash");
    const created = { m: [] };
    let bad2 = 0;
    const notes = [];
    try {
      const mk = /* @__PURE__ */ __name(async (name) => {
        const r = await env.DB.prepare("INSERT INTO members(sector, name, req, paid, left_amt) VALUES('__T32__', ?, 0, 0, 0)").bind(name).run();
        const m = await q1("SELECT id FROM members WHERE sector='__T32__' AND name = ?", name);
        created.m.push(m.id);
        return m.id;
      }, "mk");
      const reg = await mk("__TEST32__ \u0645\u0633\u062C\u0644");
      const noreg = await mk("__TEST32__ \u063A\u064A\u0631 \u0645\u0633\u062C\u0644");
      const camp = await q1("SELECT id, year_id FROM rel_camp ORDER BY id LIMIT 1");
      await env.DB.prepare("INSERT INTO rel_camp_reg(camp_id, member_id, ts) VALUES(?,?,?)").bind(camp.id, reg, (/* @__PURE__ */ new Date()).toISOString()).run();
      const r1 = await h.recordPayment(env, { memberId: reg, key: "__T32__|0", amount: 7, way: "Cash", actor: "selftest" });
      const r2 = await h.recordPayment(env, { memberId: noreg, key: "__T32__|0", amount: 3, way: "Cash", actor: "selftest" });
      if (!r1.ok || !r2.ok) bad2++;
      const p1 = await q1("SELECT camp_id, year_id, amount FROM rel_payment WHERE member_id = ?", reg);
      const p2 = await q1("SELECT camp_id, year_id FROM rel_payment WHERE member_id = ?", noreg);
      const c1 = await q1("SELECT count(*) n FROM rel_cash WHERE payment_id IN (SELECT id FROM rel_payment WHERE member_id = ?)", reg);
      const m1 = await q1("SELECT paid FROM members WHERE id = ?", reg);
      if (!p1 || p1.camp_id !== camp.id) {
        bad2++;
        notes.push("camp_id \u0645\u0634 \u0627\u062A\u0631\u0628\u0637");
      }
      if (p1 && (p1.year_id == null ? null : p1.year_id) !== (camp.year_id == null ? null : camp.year_id)) {
        bad2++;
        notes.push("year_id \u063A\u0644\u0637");
      }
      if (!p2 || p2.camp_id != null || p2.year_id != null) {
        bad2++;
        notes.push("\u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062C\u0644 \u0627\u062A\u062E\u0645\u0651\u0646 \u0644\u0647 \u0645\u0639\u0633\u0643\u0631");
      }
      if (!c1 || c1.n !== 1) {
        bad2++;
        notes.push("\u0627\u0644\u062E\u0632\u0646\u0629");
      }
      if (!m1 || Number(m1.paid) !== 7) {
        bad2++;
        notes.push("members.paid");
      }
      const pr = await q1("SELECT id, receipt FROM rel_payment WHERE member_id = ?", noreg);
      if (!pr) {
        bad2++;
        notes.push("\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u062A\u062A\u0644\u063A\u064A");
      } else {
        await env.DB.prepare("UPDATE rel_payment SET voided = 1 WHERE id = ?").bind(pr.id).run();
        const pg = await h.purgeVoid(env, pr.receipt, "selftest");
        if (!pg || !pg.ok) {
          bad2++;
          notes.push("\u0627\u0644\u0645\u0633\u062D \u0631\u0641\u0636: " + (pg && pg.error || ""));
        }
        const g1 = await q1("SELECT count(*) n FROM rel_payment WHERE id = ?", pr.id);
        const g2 = await q1("SELECT count(*) n FROM rel_cash WHERE payment_id = ?", pr.id);
        if (!g1 || g1.n !== 0) {
          bad2++;
          notes.push("\u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0645\u0644\u063A\u064A\u0629 \u0644\u0633\u0647 \u0645\u0648\u062C\u0648\u062F\u0629");
        }
        if (!g2 || g2.n !== 0) {
          bad2++;
          notes.push("\u0642\u064A\u062F \u0627\u0644\u062E\u0632\u0646\u0629 \u0644\u0633\u0647 \u0645\u0648\u062C\u0648\u062F");
        }
        const act = await q1("SELECT count(*) n FROM rel_payment WHERE member_id = ? AND voided = 0", noreg);
        if (act && act.n !== 0) {
          bad2++;
          notes.push("\u0645\u0633\u062D \u062F\u0641\u0639\u0629 \u0646\u0634\u0637\u0629");
        }
      }
    } finally {
      for (const id of created.m) {
        await env.DB.prepare("DELETE FROM rel_cash WHERE payment_id IN (SELECT id FROM rel_payment WHERE member_id = ?)").bind(id).run();
        await env.DB.prepare("DELETE FROM rel_payment WHERE member_id = ?").bind(id).run();
        await env.DB.prepare("DELETE FROM rel_camp_reg WHERE member_id = ?").bind(id).run();
        await env.DB.prepare("DELETE FROM members WHERE id = ?").bind(id).run();
      }
      const rest = /* @__PURE__ */ __name(async (k, v) => {
        if (v == null) await env.SCOUT_KV.delete(k);
        else await env.SCOUT_KV.put(k, v);
      }, "rest");
      await rest("seq", kseq);
      await rest("ledger", kled);
      await rest("cash", kcash);
    }
    return { v: bad2, note: notes.join(" \xB7 ") || "\u062F\u0641\u0639\u062A\u064A\u0646 \u062A\u062C\u0631\u064A\u0628\u064A\u062A\u064A\u0646 + \u0645\u0633\u062D \u062D\u0631\u0643\u0629 \u0645\u0644\u063A\u064A\u0629" };
  }, "write52")
};
async function runTests(env, h) {
  const out = [];
  for (const x2 of TESTS) {
    if (x2.pending) {
      out.push({ n: x2.n, t: x2.t, status: "pending", why: x2.pending });
      continue;
    }
    if (x2.fn) {
      try {
        const r = await FN[x2.fn](env, h || {});
        if (r.pending) out.push({ n: x2.n, t: x2.t, status: "pending", why: r.pending });
        else out.push({ n: x2.n, t: x2.t, status: r.v === 0 ? "pass" : "fail", got: r.v, want: 0, why: r.note || void 0 });
      } catch (e) {
        out.push({ n: x2.n, t: x2.t, status: "error", why: String(e && e.message || e).slice(0, 120) });
      }
      continue;
    }
    try {
      const r = await env.DB.prepare(x2.q).first();
      const v = r ? Number(r.v) : 0;
      const want = x2.eq == null ? 0 : x2.eq;
      const ok = x2.ne ? v > want : v === want;
      out.push({ n: x2.n, t: x2.t, status: ok ? "pass" : "fail", got: v, want });
    } catch (e) {
      out.push({ n: x2.n, t: x2.t, status: "error", why: String(e && e.message || e).slice(0, 120) });
    }
  }
  const c = { pass: 0, fail: 0, pending: 0, error: 0 };
  out.forEach((x2) => {
    c[x2.status] = (c[x2.status] || 0) + 1;
  });
  return { total: out.length, counts: c, results: out };
}
__name(runTests, "runTests");



export {
  index_default as default,
  gateOf,
  stripRow,
  tblDocLoad,
  takeSnapshot,
  dailyBackupIfDue,
  dumpTables,
  restoreSnapshot,
  errorRef,
  dbFailResponse,
  BACKUP_KEEP
};

/* ===== src/publicmap.js — خرائط العلاقات (HTML + SVG) ===== */
// src/publicmap.js
function publicMapHtml(graph) {
  const data = JSON.stringify(graph).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#16237C"><title>\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \xB7 \u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#F4F6FB;color:#141A2E;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;font-size:15px;line-height:1.6}
header{background:#16237C;color:#fff;padding:14px 14px 12px}
header b{display:block;font-size:17px}
header span{display:block;font-size:12px;opacity:.85;margin-top:3px}
main{padding:12px;max-width:820px;margin:0 auto}
.card{background:#fff;border-radius:16px;padding:12px;margin-bottom:12px;box-shadow:0 1px 3px rgba(20,26,46,.07)}
.h{display:flex;justify-content:space-between;align-items:center;font-weight:700;margin-bottom:8px}
.h em{font-style:normal;font-size:12px;color:#6B7492;font-weight:600}
svg{width:100%;height:auto;display:block;background:#FBFCFE;border-radius:12px;touch-action:none}
.mut{color:#6B7492;font-size:12px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{border:1px solid #D7DCEC;background:#fff;color:#16237C;border-radius:999px;padding:6px 11px;font-size:13px;font-weight:600}
.chip.on{background:#16237C;color:#fff;border-color:#16237C}
.t{padding:9px 0;border-bottom:1px solid #EFF1F7}
.t:last-child{border:0}
.t b{font-size:14.5px}
.t .d{font-size:12.5px;color:#4A5372;margin-top:3px}
.t .d span{color:#16237C;font-weight:600}
.pick{padding:8px 0;border-bottom:1px solid #EFF1F7;font-size:13.5px}
.pick b{color:#16237C}
.note{background:#FFF8E1;border:1px solid #F2E3AE;border-radius:12px;padding:10px;font-size:12.5px;color:#6B5B12;margin-bottom:12px}
#mq{width:100%;border:1px solid #D7DCEC;border-radius:12px;padding:10px 12px;font:inherit;margin-bottom:8px}
.ctrls{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.ctrls button{border:1px solid #D7DCEC;background:#fff;color:#16237C;border-radius:10px;padding:7px 12px;font:inherit;font-weight:700;font-size:14px}
.ctrls button.on{background:#16237C;color:#fff}
</style></head>
<body>
<header><b>\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A</b><span>\u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629 \u0627\u0644\u0643\u0634\u0641\u064A\u0629 \xB7 \u0628\u062A\u062A\u0648\u0644\u062F \u0645\u0646 \u0634\u0643\u0644 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629 \u0646\u0641\u0633\u0647\u0627</span></header>
<main>
<div class="note">\u0627\u0644\u0635\u0641\u062D\u0629 \u062F\u064A \u0628\u062A\u0639\u0631\u0636 \u0623\u0642\u0633\u0627\u0645 \u0627\u0644\u0646\u0633\u062E\u0629 \u0648\u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \u0628\u064A\u0646\u0647\u0627 \u0628\u0633. \u0645\u0641\u064A\u0634 \u0641\u064A\u0647\u0627 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0639\u0636\u0627\u0621\u060C \u0648\u0644\u0627 \u0623\u0633\u0645\u0627\u0621\u060C \u0648\u0644\u0627 \u0623\u0631\u0642\u0627\u0645 \u062A\u0644\u064A\u0641\u0648\u0646\u0627\u062A\u060C \u0648\u0644\u0627 \u0623\u0639\u062F\u0627\u062F.</div>
<div id="app"></div>
</main>
<script>
var G = ${data};
var LBL = {"members": "\u0627\u0644\u0623\u0639\u0636\u0627\u0621", "sectors": "\u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A", "teams": "\u0627\u0644\u0641\u0631\u0642", "users": "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646", "audit": "\u0627\u0644\u0633\u062C\u0644", "audit_log": "\u0633\u062C\u0644 \u0627\u0644\u062A\u0639\u062F\u064A\u0644\u0627\u062A", "rel_payment": "\u0627\u0644\u062F\u0641\u0639\u0627\u062A", "rel_cash": "\u062D\u0631\u0643\u0629 \u0627\u0644\u062E\u0632\u0646\u0629", "cash_book": "\u0627\u0644\u062E\u0632\u0646\u0629", "rel_camp": "\u0627\u0644\u0645\u0639\u0633\u0643\u0631\u0627\u062A", "rel_camp_reg": "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0645\u0639\u0633\u0643\u0631", "rel_attendance": "\u0627\u0644\u062D\u0636\u0648\u0631", "rel_custody": "\u0627\u0644\u0639\u064F\u0647\u062F\u0629", "rel_position": "\u0627\u0644\u0645\u0646\u0627\u0635\u0628", "rel_account": "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A", "lk_fee_cat": "\u0627\u0644\u0641\u0626\u0627\u062A \u0627\u0644\u0633\u0639\u0631\u064A\u0629", "lk_fee_price": "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0641\u0626\u0627\u062A", "lk_sector": "\u0642\u0637\u0627\u0639\u0627\u062A (\u0642\u0627\u064A\u0645\u0629)", "lk_group": "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A", "lk_dept": "\u0627\u0644\u0625\u062F\u0627\u0631\u0627\u062A", "lk_item": "\u0627\u0644\u0645\u062E\u0632\u0646", "lk_meeting": "\u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u0627\u062A", "lk_role": "\u0627\u0644\u0623\u062F\u0648\u0627\u0631", "lk_stage": "\u0627\u0644\u0645\u0631\u0627\u062D\u0644", "sib": "روابط الأخوات", "doc_changes": "سجل التغييرات", "doc_kv": "نسخة المفاتيح", "ledger": "القيود المالية", "lk_title": "\u0627\u0644\u0645\u0633\u0645\u064A\u0627\u062A", "lk_year": "\u0627\u0644\u0633\u0646\u0648\u0627\u062A", "rules": "\u0627\u0644\u0642\u0648\u0627\u0639\u062F", "sheet_sources": "\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0634\u064A\u062A\u0627\u062A", "meta": "\u0625\u0639\u062F\u0627\u062F\u0627\u062A", "sync_changes": "\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629", "sync_runs": "\u062A\u0634\u063A\u064A\u0644\u0627\u062A \u0627\u0644\u0645\u0632\u0627\u0645\u0646\u0629"};
function nm(id) { return LBL[id] || id; }
var SEL = '', CH = '', Q = '', ALL = false;
var Z = { s: 1, tx: 0, ty: 0 };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function out(id) { return G.edges.filter(function (e) { return e.from === id; }); }
function inn(id) { return G.edges.filter(function (e) { return e.to === id; }); }
function deg(x) { return out(x.id).length + inn(x.id).length; }
function shown() {
  if (ALL) return { nodes: G.nodes.slice(), edges: G.edges.slice() };
  var hub = G.nodes.filter(function (x) { return x.id === 'members'; })[0] || G.nodes[0];
  var keep = {};
  keep[hub.id] = 1;
  G.edges.forEach(function (e) { if (e.from === hub.id) keep[e.to] = 1; if (e.to === hub.id) keep[e.from] = 1; });
  return { nodes: G.nodes.filter(function (x) { return keep[x.id]; }), edges: G.edges.filter(function (e) { return keep[e.from] && keep[e.to]; }) };
}
function svg() {
  var V = shown(), N = V.nodes; if (!N.length) return '';
  var hub = N.filter(function (x) { return x.id === 'members'; })[0] || N[0];
  var others = N.filter(function (x) { return x.id !== hub.id; }).sort(function (a, b) { return deg(b) - deg(a); });
  var pos = {}; pos[hub.id] = [0, 0];
  var R1 = ALL ? 168 : 162, R2 = 278;
  var c1 = others.filter(function (x) { return out(x.id).some(function (e) { return e.to === hub.id; }) || inn(x.id).some(function (e) { return e.from === hub.id; }); });
  var c2 = others.filter(function (x) { return c1.indexOf(x) < 0; });
  c1.forEach(function (x, i) { var a = (i / Math.max(1, c1.length)) * Math.PI * 2 - Math.PI / 2; pos[x.id] = [Math.cos(a) * R1, Math.sin(a) * R1]; });
  c2.forEach(function (x, i) { var a = (i / Math.max(1, c2.length)) * Math.PI * 2 - Math.PI / 2 + 0.3; pos[x.id] = [Math.cos(a) * R2, Math.sin(a) * R2]; });
  var RAD = {};
  N.forEach(function (x) { RAD[x.id] = x.id === hub.id ? (ALL ? 30 : 34) : Math.max(9, Math.min(15, 6 + Math.sqrt(deg(x)) * 2.2)); });
  var hot = {};
  if (CH) { var ch = G.chains.filter(function (c) { return c.id === CH; })[0]; if (ch) for (var i = 0; i < ch.steps.length - 1; i++) hot[ch.steps[i] + '>' + ch.steps[i + 1]] = 1; }
  var L = V.edges.map(function (e) {
    var a = pos[e.from], b = pos[e.to]; if (!a || !b) return '';
    var h = hot[e.from + '>' + e.to];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    var sa = RAD[e.from] + 1, sb = RAD[e.to] + 3;
    return '<line x1="' + (a[0] + ux * sa) + '" y1="' + (a[1] + uy * sa) + '" x2="' + (b[0] - ux * sb) + '" y2="' + (b[1] - uy * sb) + '" stroke="' + (h ? '#C0392B' : e.kind === 'fk' ? '#16237C' : '#9AA3B8') + '" stroke-width="' + (h ? 3.2 : e.kind === 'fk' ? 2.2 : 1.4) + '" stroke-dasharray="' + (e.kind === 'fk' ? '0' : '5 4') + '" opacity="' + (h ? '1' : '.7') + '" marker-end="url(#a' + (h ? 'r' : '') + ')"/>';
  }).join('');
  var FS = ALL ? 13 : 15;
  var C = N.map(function (x) {
    var p = pos[x.id] || [0, 0]; var isHub = x.id === hub.id;
    var r = RAD[x.id];
    var s = SEL === x.id;
    var len = Math.sqrt(p[0] * p[0] + p[1] * p[1]) || 1;
    var ux = p[0] / len, uy = p[1] / len;
    var dist = r + (Math.abs(uy) > 0.5 ? (ALL ? 18 : 22) : (ALL ? 12 : 14));
    var lx = isHub ? p[0] : p[0] + ux * dist;
    var ly = isHub ? p[1] + 5 : p[1] + uy * dist + 5;
    var anc = isHub ? 'middle' : (ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle');
    return '<g data-id="' + esc(x.id) + '" style="cursor:pointer">' +
      '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="' + (isHub ? '#16237C' : s ? '#F1C40F' : '#E8EBF5') + '" stroke="#16237C" stroke-width="' + (s ? 3 : 1.3) + '"/>' +
      (isHub
        ? '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="' + (ALL ? 13 : 15) + '" font-weight="700" fill="#fff">' + esc(nm(x.id)) + '</text>'
        : '<text x="' + lx + '" y="' + ly + '" text-anchor="' + anc + '" font-size="' + FS + '" font-weight="700" fill="#16237C" stroke="#FBFCFE" stroke-width="4" stroke-linejoin="round" paint-order="stroke">' + esc(nm(x.id)) + '</text>' +
          '<text x="' + lx + '" y="' + (ly + (ALL ? 9 : 11)) + '" text-anchor="' + anc + '" font-size="' + (ALL ? 7 : 8.5) + '" fill="#8A93AA">' + esc(x.id) + '</text>') +
      '</g>';
  }).join('');
  var vb = ALL ? '-380 -380 760 760' : '-255 -250 510 500';
  return '<div class="card"><div class="h">\u0627\u0644\u062E\u0631\u064A\u0637\u0629<em>' + N.length + ' \u0642\u0633\u0645 \xB7 ' + V.edges.length + ' \u0639\u0644\u0627\u0642\u0629</em></div>' +
    '<svg id="msvg" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<marker id="a" markerWidth="11" markerHeight="11" refX="9" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L9,3.5 L0,7 z" fill="#16237C"/></marker>' +
    '<marker id="ar" markerWidth="12" markerHeight="12" refX="10" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L10,3.5 L0,7 z" fill="#C0392B"/></marker></defs>' +
    '<g id="vp" transform="translate(' + Z.tx + ',' + Z.ty + ') scale(' + Z.s + ')">' + L + C + '</g></svg>' +
    '<div class="ctrls"><button id="zin">\u062A\u0643\u0628\u064A\u0631 +</button><button id="zout">\u062A\u0635\u063A\u064A\u0631 \u2212</button><button id="zreset">\u0636\u0628\u0637</button><button id="zall" class="' + (ALL ? 'on' : '') + '">' + (ALL ? '\u0643\u0644 \u0627\u0644\u0623\u0642\u0633\u0627\u0645' : '\u0627\u0644\u0623\u0642\u0633\u0627\u0645 \u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629') + '</button></div>' +
    '<div class="mut" style="margin-top:8px">\u0627\u0633\u062D\u0628 \u0628\u0625\u0635\u0628\u0639\u0643 \u0644\u0644\u062A\u062D\u0631\u064A\u0643\u060C \u0648\u0642\u0631\u0651\u0628 \u0628\u0625\u0635\u0628\u0639\u064A\u0646 \u0644\u0644\u062A\u0643\u0628\u064A\u0631. \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0633\u0627\u0633\u064A \u0648\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u062A\u062D\u062A\u0647 \u0628\u062E\u0637 \u0635\u063A\u064A\u0631. \u0627\u0644\u0633\u0647\u0645 \u0628\u064A\u0634\u0627\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0645\u0631\u062C\u0639\u064A. \u062E\u0637 \u0645\u062A\u0635\u0644 = \u0645\u0641\u062A\u0627\u062D \u0623\u062C\u0646\u0628\u064A \xB7 \u0645\u062A\u0642\u0637\u0639 = \u0639\u0645\u0648\u062F \u0631\u0627\u0628\u0637 \xB7 \u0623\u062D\u0645\u0631 = \u0633\u0644\u0633\u0644\u0629 \u0645\u062D\u0633\u0648\u0628\u0629.</div></div>';
}
function chains() {
  if (!G.chains.length) return '';
  var ch = G.chains.filter(function (c) { return c.id === CH; })[0];
  return '<div class="card"><div class="h">\u0633\u0644\u0627\u0633\u0644 \u0645\u062D\u0633\u0648\u0628\u0629<em>\u0641\u064A \u0627\u0644\u0643\u0648\u062F \u0645\u0634 \u0628\u0645\u0641\u062A\u0627\u062D</em></div><div class="chips">' +
    G.chains.map(function (c) { return '<button class="chip' + (CH === c.id ? ' on' : '') + '" data-c="' + esc(c.id) + '">' + esc(c.label) + '</button>'; }).join('') + '</div>' +
    (ch ? '<div style="margin-top:10px"><b>' + esc(ch.label) + '</b><div class="mut" style="margin-top:4px">' + esc(ch.note) + '</div><div class="mut" style="margin-top:6px">' + ch.steps.map(function (s) { return esc(nm(s)); }).join(' \u2190 ') + '</div></div>' : '<div class="mut" style="margin-top:8px">\u0627\u062E\u062A\u0627\u0631 \u0633\u0644\u0633\u0644\u0629 \u062A\u0634\u0648\u0641 \u0637\u0631\u064A\u0642\u0647\u0627 \u0639\u0644\u0649 \u0627\u0644\u062E\u0631\u064A\u0637\u0629.</div>') + '</div>';
}
function detail() {
  if (!SEL) return '';
  var o = out(SEL), i = inn(SEL);
  var li = function (e, d) { var other = d === 'o' ? e.to : e.from; var arrow = d === 'o' ? (nm(SEL) + ' \u2190 ' + nm(other)) : (nm(other) + ' \u2190 ' + nm(SEL)); return '<div class="pick"><b>' + esc(arrow) + '</b> <span class="mut">\xB7 ' + esc(other) + ' \xB7 ' + esc(e.col || '') + ' \xB7 ' + (e.kind === 'fk' ? '\u0645\u0641\u062A\u0627\u062D \u0623\u062C\u0646\u0628\u064A' : '\u0639\u0645\u0648\u062F \u0631\u0627\u0628\u0637') + '</span></div>'; };
  return '<div class="card"><div class="h">' + esc(nm(SEL)) + '<em>' + esc(SEL) + '</em></div>' +
    '<div style="font-weight:700;font-size:13px;margin:6px 0">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u0649</div>' + (o.length ? o.map(function (e) { return li(e, 'o'); }).join('') : '<div class="mut">\u0645\u0641\u064A\u0634</div>') +
    '<div style="font-weight:700;font-size:13px;margin:10px 0 6px">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647</div>' + (i.length ? i.map(function (e) { return li(e, 'i'); }).join('') : '<div class="mut">\u0645\u0641\u064A\u0634</div>') +
    '<div style="margin-top:10px"><button class="chip" id="cl">\u0627\u0642\u0641\u0644 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644</button></div></div>';
}
function list() {
  var q = Q.trim();
  var rows = G.nodes.slice().sort(function (a, b) { return deg(b) - deg(a); }).filter(function (x) {
    if (!q) return true;
    return nm(x.id).indexOf(q) >= 0 || x.id.toLowerCase().indexOf(q.toLowerCase()) >= 0;
  }).map(function (x) {
    var o = out(x.id).map(function (e) { return nm(e.to) + (e.kind === 'fk' ? '' : '\u2039' + e.col + '\u203A'); });
    var i = inn(x.id).map(function (e) { return nm(e.from) + (e.kind === 'fk' ? '' : '\u2039' + e.col + '\u203A'); });
    return '<div class="t" data-id="' + esc(x.id) + '"><b>' + esc(nm(x.id)) + '</b> <span class="mut">' + esc(x.id) + '</span>' +
      '<div class="d">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647: <span>' + (i.length ? esc(i.join('\u060C ')) : '\u0645\u0641\u064A\u0634') + '</span></div>' +
      '<div class="d">\u0628\u064A\u0634\u064A\u0631 \u0625\u0644\u0649: <span>' + (o.length ? esc(o.join('\u060C ')) : '\u0645\u0641\u064A\u0634') + '</span></div></div>';
  }).join('');
  return '<div class="card"><div class="h">\u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \u0641\u064A \u0627\u0644\u0627\u062A\u062C\u0627\u0647\u064A\u0646<em>' + G.nodes.length + ' \u0642\u0633\u0645</em></div>' +
    '<input id="mq" placeholder="\u062F\u0648\u0651\u0631 \u0628\u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0648 \u0628\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A (\u0645\u062B\u0627\u0644: \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0623\u0648 members)" value="' + esc(Q) + '">' +
    (rows || '<div class="mut">\u0645\u0641\u064A\u0634 \u0642\u0633\u0645 \u0628\u0627\u0644\u0627\u0633\u0645 \u062F\u0647</div>') + '</div>';
}
function applyZ() {
  var vp = document.getElementById('vp');
  if (vp) vp.setAttribute('transform', 'translate(' + Z.tx + ',' + Z.ty + ') scale(' + Z.s + ')');
}
function zoom(d, cx, cy) {
  var ns = Math.max(0.6, Math.min(6, Z.s * d));
  if (cx == null) { Z.s = ns; } else {
    Z.tx = cx - (cx - Z.tx) * (ns / Z.s);
    Z.ty = cy - (cy - Z.ty) * (ns / Z.s);
    Z.s = ns;
  }
  applyZ();
}
function bindMap() {
  var svg = document.getElementById('msvg');
  if (!svg) return;
  var pts = {};
  var last = null;
  var pinch = null;
  svg.addEventListener('pointerdown', function (ev) {
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    svg.setPointerCapture(ev.pointerId);
    var ids = Object.keys(pts);
    if (ids.length === 1) last = { x: ev.clientX, y: ev.clientY };
    if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: Z.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; }
  });
  svg.addEventListener('pointermove', function (ev) {
    if (!pts[ev.pointerId]) return;
    pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2 && pinch) {
      var a = pts[ids[0]], b = pts[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.d > 0) { var ns = Math.max(0.6, Math.min(6, pinch.s * (d / pinch.d))); Z.s = ns; applyZ(); }
      return;
    }
    if (last) {
      var rect = svg.getBoundingClientRect();
      var k = (ALL ? 760 : 470) / rect.width;
      Z.tx += (ev.clientX - last.x) * k;
      Z.ty += (ev.clientY - last.y) * k;
      last = { x: ev.clientX, y: ev.clientY };
      applyZ();
    }
  });
  var up = function (ev) { delete pts[ev.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (Object.keys(pts).length === 0) last = null; };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', function (ev) { ev.preventDefault(); var rect = svg.getBoundingClientRect(); var k = (ALL ? 760 : 470) / rect.width; zoom(ev.deltaY < 0 ? 1.15 : 0.87, (ev.clientX - rect.left) * k - 235, (ev.clientY - rect.top) * k - 235); }, { passive: false });
  var zi = document.getElementById('zin'); if (zi) zi.onclick = function () { zoom(1.3); };
  var zo = document.getElementById('zout'); if (zo) zo.onclick = function () { zoom(0.77); };
  var zr = document.getElementById('zreset'); if (zr) zr.onclick = function () { Z = { s: 1, tx: 0, ty: 0 }; applyZ(); };
  var za = document.getElementById('zall'); if (za) za.onclick = function () { ALL = !ALL; Z = { s: 1, tx: 0, ty: 0 }; draw(); };
}
function draw() {
  document.getElementById('app').innerHTML = svg() + chains() + detail() + list();
  Array.prototype.forEach.call(document.querySelectorAll('g[data-id]'), function (g) { g.onclick = function () { SEL = g.getAttribute('data-id'); draw(); }; });
  Array.prototype.forEach.call(document.querySelectorAll('.t[data-id]'), function (g) { g.onclick = function () { SEL = g.getAttribute('data-id'); draw(); }; });
  Array.prototype.forEach.call(document.querySelectorAll('.chip[data-c]'), function (b) { b.onclick = function () { CH = CH === b.getAttribute('data-c') ? '' : b.getAttribute('data-c'); draw(); }; });
  var cl = document.getElementById('cl'); if (cl) cl.onclick = function () { SEL = ''; draw(); };
  var mq = document.getElementById('mq');
  if (mq) { mq.oninput = function () { Q = mq.value; draw(); var n2 = document.getElementById('mq'); if (n2) { n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); } }; }
  bindMap();
}
draw();
<\/script></body></html>`;
}
__name(publicMapHtml, "publicMapHtml");
function exportMapSvg(graph, LBL) {
  const esc = /* @__PURE__ */ __name((v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), "esc");
  const nm = /* @__PURE__ */ __name((id) => LBL[id] || id, "nm");
  const N = graph.nodes.slice();
  const E = graph.edges.slice();
  const outOf = /* @__PURE__ */ __name((id) => E.filter((e) => e.from === id), "outOf");
  const inOf = /* @__PURE__ */ __name((id) => E.filter((e) => e.to === id), "inOf");
  const deg = /* @__PURE__ */ __name((x2) => outOf(x2.id).length + inOf(x2.id).length, "deg");
  const W = 1800, H = 1440;
  const hub = N.filter((x2) => x2.id === "members")[0] || N[0];
  const others = N.filter((x2) => x2.id !== hub.id).sort((a, b) => deg(b) - deg(a));
  const pos = {};
  pos[hub.id] = [W / 2, H / 2 + 20];
  const c1 = others.filter((x2) => outOf(x2.id).some((e) => e.to === hub.id) || inOf(x2.id).some((e) => e.from === hub.id));
  const c2 = others.filter((x2) => c1.indexOf(x2) < 0);
  const R1 = 345, R2 = 580;
  const cx = W / 2, cy = H / 2 - 10;
  c1.forEach((x2, i2) => {
    const a = i2 / Math.max(1, c1.length) * Math.PI * 2 - Math.PI / 2;
    pos[x2.id] = [cx + Math.cos(a) * R1, cy + Math.sin(a) * R1];
  });
  c2.forEach((x2, i2) => {
    const a = i2 / Math.max(1, c2.length) * Math.PI * 2 - Math.PI / 2 + 0.22;
    pos[x2.id] = [cx + Math.cos(a) * R2, cy + Math.sin(a) * R2];
  });
  const RAD = {};
  N.forEach((x2) => {
    RAD[x2.id] = x2.id === hub.id ? 62 : Math.max(20, Math.min(34, 14 + Math.sqrt(deg(x2)) * 5));
  });
  const lines = E.map((e) => {
    const a = pos[e.from], b = pos[e.to];
    if (!a || !b) return "";
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    const sa = RAD[e.from] + 2, sb = RAD[e.to] + 6;
    return '<line x1="' + (a[0] + ux * sa).toFixed(1) + '" y1="' + (a[1] + uy * sa).toFixed(1) + '" x2="' + (b[0] - ux * sb).toFixed(1) + '" y2="' + (b[1] - uy * sb).toFixed(1) + '" stroke="' + (e.kind === "fk" ? "#16237C" : "#8E97AE") + '" stroke-width="' + (e.kind === "fk" ? 2.6 : 1.6) + '" stroke-dasharray="' + (e.kind === "fk" ? "0" : "8 6") + '" opacity="0.72" marker-end="url(#arw)"/>';
  }).join("");
  const nodes = N.map((x2) => {
    const p = pos[x2.id];
    const isHub = x2.id === hub.id;
    const r = RAD[x2.id];
    const dx = p[0] - cx, dy = p[1] - cy;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    const dist = r + 26 + (Math.abs(uy) > 0.55 ? 30 : 0);
    const lx = p[0] + ux * dist, ly = p[1] + uy * dist + 7;
    const anchor = isHub ? "middle" : ux > 0.35 ? "start" : ux < -0.35 ? "end" : "middle";
    const fs = isHub ? 30 : 21;
    return '<g><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r + '" fill="' + (isHub ? "#16237C" : "#E9EDF7") + '" stroke="#16237C" stroke-width="2"/>' + (isHub ? '<text x="' + p[0] + '" y="' + (p[1] + 9) + '" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">' + esc(nm(x2.id)) + "</text>" : '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + anchor + '" font-size="' + fs + '" font-weight="700" fill="#16237C" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" paint-order="stroke">' + esc(nm(x2.id)) + '</text><text x="' + lx.toFixed(1) + '" y="' + (ly + 17).toFixed(1) + '" text-anchor="' + anchor + '" font-size="13" fill="#7C86A0">' + esc(x2.id) + "</text>") + "</g>";
  }).join("");
  const legend = '<g transform="translate(30,' + (H - 140) + ')"><rect x="0" y="0" width="470" height="104" rx="12" fill="#FFFFFF" stroke="#DCE1EE"/><line x1="18" y1="26" x2="76" y2="26" stroke="#16237C" stroke-width="2.6" marker-end="url(#arw)"/><text x="92" y="32" font-size="17" fill="#141A2E">\u0645\u0641\u062A\u0627\u062D \u0623\u062C\u0646\u0628\u064A (\u0627\u0644\u0633\u0647\u0645 \u0646\u0627\u062D\u064A\u0629 \u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0645\u0631\u062C\u0639\u064A)</text><line x1="18" y1="56" x2="76" y2="56" stroke="#8E97AE" stroke-width="1.8" stroke-dasharray="8 6" marker-end="url(#arw)"/><text x="92" y="62" font-size="17" fill="#141A2E">\u0639\u0645\u0648\u062F \u0631\u0627\u0628\u0637 \u0628\u064A\u0646 \u0642\u0633\u0645\u064A\u0646</text><text x="18" y="92" font-size="16" fill="#4A5372">\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0639\u0631\u0628\u064A \u0623\u0633\u0627\u0633\u064A \u0648\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u062A\u062D\u062A\u0647 \xB7 ' + N.length + " \u0642\u0633\u0645 \xB7 " + E.length + " \u0639\u0644\u0627\u0642\u0629</text></g>";
  const title = '<text x="' + (W - 30) + '" y="52" text-anchor="end" font-size="34" font-weight="700" fill="#16237C">\u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \xB7 \u0645\u062C\u0645\u0648\u0639\u0629 \u0623\u06A4\u0627 \u0634\u0646\u0648\u062F\u0629</text><text x="' + (W - 30) + '" y="82" text-anchor="end" font-size="17" fill="#5A6382">\u0628\u062A\u062A\u0648\u0644\u062F \u0645\u0646 \u0634\u0643\u0644 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629 \u0646\u0641\u0633\u0647\u0627 \u2014 \u0623\u0642\u0633\u0627\u0645 \u0627\u0644\u0646\u0633\u062E\u0629 \u0648\u0627\u0644\u0639\u0644\u0627\u0642\u0627\u062A \u0628\u0633\u060C \u0645\u0641\u064A\u0634 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0639\u0636\u0627\u0621</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" font-family="system-ui,Segoe UI,Tahoma,sans-serif" direction="ltr"><defs><marker id="arw" markerWidth="14" markerHeight="14" refX="12" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L12,4.5 L0,9 z" fill="#16237C"/></marker></defs><rect width="' + W + '" height="' + H + '" fill="#F7F9FD"/>' + title + lines + nodes + legend + "</svg>";
}
__name(exportMapSvg, "exportMapSvg");


//# sourceMappingURL=index.js.map
