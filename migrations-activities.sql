-- كيان النشاط (قاعدة ٢٤): إنشاء ← تفاصيل ← المتاح لهم ← متابعة مين اشترك.
-- الاشتراك السنوي مش نشاط، فمفيش خلط: جداول مستقلة تماماً.
CREATE TABLE IF NOT EXISTS act_activity (
  id bigint PRIMARY KEY,
  name text NOT NULL,
  kind text,
  year_label text,
  place text,
  starts date,
  ends date,
  reg_deadline date,
  pay_deadline date,
  capacity integer,
  waitlist boolean NOT NULL DEFAULT true,
  cash_book_id text,
  closed_at timestamp with time zone,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS act_price (
  id bigint PRIMARY KEY,
  activity_id bigint NOT NULL REFERENCES act_activity(id) ON DELETE CASCADE,
  name text,
  price numeric,
  sort integer
);
CREATE TABLE IF NOT EXISTS act_plan (
  id bigint PRIMARY KEY,
  activity_id bigint NOT NULL REFERENCES act_activity(id) ON DELETE CASCADE,
  mode text NOT NULL,
  deposit numeric,
  balance_due date,
  dates jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE TABLE IF NOT EXISTS act_audience (
  id bigint PRIMARY KEY,
  activity_id bigint NOT NULL REFERENCES act_activity(id) ON DELETE CASCADE,
  sector text,
  stage text,
  gender text,
  group_id integer,
  member_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS act_reg (
  id bigint PRIMARY KEY,
  activity_id bigint NOT NULL REFERENCES act_activity(id) ON DELETE CASCADE,
  member_id integer NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  price_id bigint,
  amount_due numeric,
  exempt boolean NOT NULL DEFAULT false,
  exempt_reason text,
  status text NOT NULL DEFAULT 'registered',
  ts timestamp with time zone NOT NULL DEFAULT now(),
  who text,
  UNIQUE (activity_id, member_id)
);
CREATE TABLE IF NOT EXISTS act_pay (
  id bigint PRIMARY KEY,
  reg_id bigint NOT NULL REFERENCES act_reg(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  ts timestamp with time zone NOT NULL DEFAULT now(),
  receipt text,
  who text,
  voided boolean NOT NULL DEFAULT false
);
ALTER TABLE lk_meeting ADD COLUMN IF NOT EXISTS activity_id bigint;
-- وحدات النشاط: كل وحدة اختيارية، وتتعطّل ببياناتها بدل ما تتمسح
CREATE TABLE IF NOT EXISTS act_module (id integer PRIMARY KEY, activity_id integer NOT NULL, module text NOT NULL, enabled boolean NOT NULL DEFAULT true, ts timestamptz DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS ux_act_module ON act_module (activity_id, module);
