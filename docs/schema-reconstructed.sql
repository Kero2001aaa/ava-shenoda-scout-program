-- schema-reconstructed.sql
-- ============================================================
-- ملف موثّق، مش مصدر حقيقة. اتكتب من كود البرنامج نفسه:
-- كل جدول وكل عمود اتجمعوا من استعلامات البرنامج (src/index.js)،
-- وكل قيد UNIQUE اتاخد من ON CONFLICT اللي البرنامج بيعتمد عليه.
-- الملف ده مطلوب عشان قاعدة البيانات الحقيقية مش موجودة في الريبو:
-- بنيتها الحالية موجودة على Cloudflare بس، ومفيش أي ملف schema هنا.
--
-- NOT a dump. This is reconstructed from the app queries and ON CONFLICT
-- clauses, not exported from Cloudflare. Replace it with a real dump the
-- moment a token exists. Until then it is a map, not a source of truth.
--
-- اللي مش مؤكد فيه:
--  • أنواع الأعمدة — كلها TEXT هنا، والحقيقي غالبًا INTEGER/REAL للمبالغ والتواريخ.
--  • أي عمود البرنامج بيقراه بـ SELECT * ومش مذكور في أي استعلام.
--  • أي قيد غير UNIQUE: NOT NULL، قيم افتراضية، مفاتيح خارجية، فهارس.
--  • أي جدول مش بيستخدمه الكود دلوقتي.
-- ============================================================
CREATE TABLE IF NOT EXISTS audit(action TEXT, actor TEXT, after TEXT, before TEXT, detail TEXT, field TEXT, id INTEGER PRIMARY KEY, member_id TEXT, ts TEXT, what TEXT, who TEXT);

CREATE TABLE IF NOT EXISTS cache_stamp(id INTEGER PRIMARY KEY, family TEXT, ver TEXT, UNIQUE(family));

CREATE TABLE IF NOT EXISTS cash_book(id INTEGER PRIMARY KEY, kind TEXT, name TEXT, sort TEXT);

CREATE TABLE IF NOT EXISTS lk_dept(id INTEGER PRIMARY KEY, name TEXT);

CREATE TABLE IF NOT EXISTS lk_fee_cat(active TEXT, created_at TEXT, id INTEGER PRIMARY KEY, name TEXT, sort TEXT);

CREATE TABLE IF NOT EXISTS lk_fee_price(id INTEGER PRIMARY KEY, cat_id TEXT, price TEXT, updated_at TEXT, year_label TEXT, UNIQUE(cat_id, year_label));

CREATE TABLE IF NOT EXISTS lk_item(id INTEGER PRIMARY KEY, name TEXT, qty TEXT, type TEXT);

CREATE TABLE IF NOT EXISTS lk_meeting(created_at TEXT, created_by TEXT, id INTEGER PRIMARY KEY, meeting_date TEXT, name TEXT);

CREATE TABLE IF NOT EXISTS lk_stage(id INTEGER PRIMARY KEY, name TEXT, sort TEXT);

CREATE TABLE IF NOT EXISTS lk_title(id INTEGER PRIMARY KEY, name TEXT, rank TEXT);

CREATE TABLE IF NOT EXISTS lk_year(closed_at TEXT, closed_by TEXT, ends TEXT, id INTEGER PRIMARY KEY, label TEXT, people TEXT, price TEXT, starts TEXT, UNIQUE(label));

CREATE TABLE IF NOT EXISTS members(fee_cat_id TEXT, id INTEGER PRIMARY KEY, left_amt TEXT, name TEXT, notes TEXT, paid TEXT, phone1 TEXT, phone2 TEXT, phone3 TEXT, req TEXT, roster_no TEXT, sector TEXT, sheet_row TEXT, sib_name TEXT, stage TEXT, updated_at TEXT);

CREATE TABLE IF NOT EXISTS meta(id INTEGER PRIMARY KEY, k TEXT, v TEXT, UNIQUE(k));

CREATE TABLE IF NOT EXISTS rel_attendance(id INTEGER PRIMARY KEY, meeting_date TEXT, meeting_id TEXT, member_id TEXT, name TEXT, recorded_by TEXT, roster_no TEXT, sector TEXT, status TEXT, UNIQUE(member_id, meeting_date));

CREATE TABLE IF NOT EXISTS rel_camp(config TEXT, days TEXT, id INTEGER PRIMARY KEY, name TEXT, price TEXT, year_id TEXT);

CREATE TABLE IF NOT EXISTS rel_camp_reg(id INTEGER PRIMARY KEY, camp_id TEXT, member_id TEXT, ts TEXT);

CREATE TABLE IF NOT EXISTS rel_cash(amount TEXT, book TEXT, direction TEXT, entry_date TEXT, id INTEGER PRIMARY KEY, note TEXT, payment_id TEXT, raw_id TEXT, who TEXT);

CREATE TABLE IF NOT EXISTS rel_custody(activity TEXT, direction TEXT, id INTEGER PRIMARY KEY, item TEXT, item_id TEXT, member_id TEXT, name TEXT, note TEXT, qty TEXT, recorded_by TEXT, return_note TEXT, return_ts TEXT, sector TEXT, state TEXT, ts TEXT, type TEXT);

CREATE TABLE IF NOT EXISTS rel_payment(actor TEXT, amount TEXT, camp_id TEXT, id INTEGER PRIMARY KEY, kind TEXT, member_id TEXT, name TEXT, raw_key TEXT, receipt TEXT, reflected TEXT, sector TEXT, sheet_row TEXT, ts TEXT, voided TEXT, voided_by TEXT, voided_ts TEXT, year_id TEXT);

CREATE TABLE IF NOT EXISTS rel_position(dept_id TEXT, id INTEGER PRIMARY KEY, label TEXT, member_id TEXT, name TEXT, parent_id TEXT, sector TEXT, title_id TEXT);

CREATE TABLE IF NOT EXISTS rules(id INTEGER PRIMARY KEY, enabled TEXT, key TEXT, kind TEXT, label TEXT, note TEXT, updated_at TEXT, updated_by TEXT, value TEXT, UNIQUE(key));
