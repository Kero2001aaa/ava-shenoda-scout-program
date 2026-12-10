-- item 2: move what still writes to the old store onto real tables.
-- Additive only: creates tables that do not exist yet. No existing table, row or
-- value is altered, dropped or rewritten. Safe to run more than once.

CREATE TABLE IF NOT EXISTS rel_badge (
  id          bigint PRIMARY KEY,
  member_key  text,
  member_name text,
  sector      text,
  badge       text,
  cat_id      bigint,
  ts          timestamptz,
  data        jsonb
);
CREATE INDEX IF NOT EXISTS rel_badge_key_idx ON rel_badge (member_key);

CREATE TABLE IF NOT EXISTS lk_badge_cat (
  id      bigint PRIMARY KEY,
  name    text NOT NULL,
  stage   text,
  note    text,
  by_who  text,
  ts      timestamptz,
  data    jsonb
);

CREATE TABLE IF NOT EXISTS lk_event (
  id     text PRIMARY KEY,
  name   text,
  kind   text,
  closed boolean DEFAULT false,
  ord    integer,
  data   jsonb
);

CREATE TABLE IF NOT EXISTS rel_sub (
  key   text PRIMARY KEY,
  on_   boolean NOT NULL DEFAULT true,
  name  text,
  ts    timestamptz
);

CREATE TABLE IF NOT EXISTS rel_fee_pay (
  id         bigint PRIMARY KEY,
  member_key text,
  member_id  bigint,
  cat_id     bigint,
  year_label text,
  amount     numeric,
  ts         timestamptz,
  who        text,
  voided     boolean DEFAULT false,
  note       text,
  data       jsonb
);
CREATE INDEX IF NOT EXISTS rel_fee_pay_key_idx ON rel_fee_pay (member_key);

CREATE TABLE IF NOT EXISTS doc_tpl (
  key        text PRIMARY KEY,
  body       text,
  updated_at timestamptz DEFAULT now()
);
