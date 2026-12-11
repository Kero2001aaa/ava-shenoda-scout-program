-- نموذج الرسوم: الرسم إما سعر ثابت أو فئات. الفئات وشروطها وأسعارها بيانات يدخلها الأدمن، مش كود.
-- مفيش أي مساس بالجداول القديمة (lk_fee_cat · lk_fee_price · rel_fee_pay) — دي بتفضل زي ما هي.
CREATE TABLE IF NOT EXISTS lk_fee (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  kind        text NOT NULL DEFAULT 'fixed',   -- 'fixed' أو 'categoried' أو أي نوع جديد يتضاف بعدين من غير migration
  price       numeric,                          -- للنوع الثابت
  year_label  text,                             -- السنة اللي السعر الثابت بيخصها (فاضي = كل السنوات)
  active      boolean NOT NULL DEFAULT true,
  sort        integer,
  data        jsonb NOT NULL DEFAULT '{}'::jsonb -- أي إعدادات إضافية لنوع جديد
);

CREATE TABLE IF NOT EXISTS lk_fee_option (
  id          text PRIMARY KEY,
  fee_id      text NOT NULL REFERENCES lk_fee(id) ON DELETE CASCADE,
  name        text NOT NULL,
  price       numeric,
  year_label  text,
  cond        jsonb NOT NULL DEFAULT '{}'::jsonb, -- شرط الفئة كما يكتبه الأدمن، من غير تفسير مننا
  active      boolean NOT NULL DEFAULT true,
  sort        integer
);
CREATE INDEX IF NOT EXISTS idx_fee_option_fee ON lk_fee_option (fee_id);

CREATE TABLE IF NOT EXISTS rel_member_fee (
  id          bigint PRIMARY KEY,
  member_id   integer NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  fee_id      text NOT NULL REFERENCES lk_fee(id) ON DELETE CASCADE,
  option_id   text REFERENCES lk_fee_option(id) ON DELETE SET NULL,
  ts          timestamptz NOT NULL DEFAULT now(),
  who         text
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_member_fee ON rel_member_fee (member_id, fee_id);
