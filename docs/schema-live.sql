-- مخطط قاعدة الاختبار كما هو في القاعدة (متولّد آليًا — متعدلش بإيدك)
-- regenerate: python3 scripts/rebuild-test-db.py --ddl-only


create table public."act_activity" (
  "id" bigint not null,
  "name" text not null,
  "kind" text,
  "year_label" text,
  "place" text,
  "starts" date,
  "ends" date,
  "reg_deadline" date,
  "pay_deadline" date,
  "capacity" integer,
  "waitlist" boolean default true not null,
  "cash_book_id" text,
  "closed_at" timestamp with time zone,
  "data" jsonb default '{}'::jsonb not null,
  "created_by" text,
  "created_at" timestamp with time zone default now() not null
);
create table public."act_audience" (
  "id" bigint not null,
  "activity_id" bigint not null,
  "sector" text,
  "stage" text,
  "gender" text,
  "group_id" integer,
  "member_ids" jsonb default '[]'::jsonb not null,
  "created_at" timestamp with time zone default now() not null
);
create table public."act_module" (
  "id" integer not null,
  "activity_id" integer not null,
  "module" text not null,
  "enabled" boolean default true not null,
  "ts" timestamp with time zone default now()
);
create table public."act_pay" (
  "id" bigint not null,
  "reg_id" bigint not null,
  "amount" numeric not null,
  "ts" timestamp with time zone default now() not null,
  "receipt" text,
  "who" text,
  "voided" boolean default false not null
);
create table public."act_plan" (
  "id" bigint not null,
  "activity_id" bigint not null,
  "mode" text not null,
  "deposit" numeric,
  "balance_due" date,
  "dates" jsonb default '[]'::jsonb not null
);
create table public."act_price" (
  "id" bigint not null,
  "activity_id" bigint not null,
  "name" text,
  "price" numeric,
  "sort" integer
);
create table public."act_reg" (
  "id" bigint not null,
  "activity_id" bigint not null,
  "member_id" integer not null,
  "price_id" bigint,
  "amount_due" numeric,
  "exempt" boolean default false not null,
  "exempt_reason" text,
  "status" text default 'registered'::text not null,
  "ts" timestamp with time zone default now() not null,
  "who" text
);
create table public."audit" (
  "id" integer not null,
  "ts" timestamp with time zone,
  "who" text,
  "actor" text,
  "what" text,
  "field" text,
  "before" text,
  "after" text,
  "member_id" integer,
  "detail" text,
  "action" text,
  "target" text,
  "note" text
);
create table public."badge_att" (
  "id" integer not null,
  "badge_id" integer not null,
  "member_id" integer not null,
  "day_no" integer not null,
  "present" numeric default 0,
  "interact" numeric default 0
);
create table public."badge_def" (
  "id" integer not null,
  "name" text not null,
  "sector" text not null,
  "pass_mark" numeric default 60 not null,
  "days" integer default 4 not null,
  "active" boolean default true not null,
  "note" text,
  "created_by" text,
  "ts" timestamp with time zone default now()
);
create table public."badge_raw" (
  "id" integer not null,
  "badge_id" integer not null,
  "member_id" integer not null,
  "submission" numeric default 0,
  "discussion" numeric default 0,
  "memorisation" numeric default 0,
  "practical" numeric default 0,
  "exam" numeric default 0,
  "ts" timestamp with time zone default now()
);
create table public."badge_weight" (
  "id" integer not null,
  "badge_id" integer not null,
  "component" text not null,
  "label" text,
  "weight" numeric not null,
  "max_raw" numeric not null,
  "active" boolean default true not null
);
create table public."cache_stamp" (
  "family" text not null,
  "ver" integer
);
create table public."cash_book" (
  "id" integer not null,
  "name" text not null,
  "kind" text,
  "sort" integer,
  "kid" text
);
create table public."doc_tpl" (
  "key" text not null,
  "body" text,
  "updated_at" timestamp with time zone default now()
);
create table public."kv" (
  "k" text not null,
  "v" text not null,
  "updated_at" timestamp with time zone default now() not null
);
create table public."kvver" (
  "id" integer not null,
  "v" bigint default 0 not null
);
create table public."ledger" (
  "id" integer not null,
  "receipt" text,
  "amount" numeric(12,2),
  "way" text,
  "actor" text,
  "name" text,
  "ts" timestamp with time zone,
  "key" text
);
create table public."lk_badge_cat" (
  "id" bigint not null,
  "name" text not null,
  "stage" text,
  "note" text,
  "by_who" text,
  "ts" timestamp with time zone,
  "data" jsonb
);
create table public."lk_dept" (
  "id" integer not null,
  "name" text not null
);
create table public."lk_event" (
  "id" text not null,
  "name" text,
  "kind" text,
  "closed" boolean default false,
  "ord" integer,
  "data" jsonb
);
create table public."lk_fee" (
  "id" text not null,
  "name" text not null,
  "kind" text default 'fixed'::text not null,
  "price" numeric,
  "year_label" text,
  "active" boolean default true not null,
  "sort" integer,
  "data" jsonb default '{}'::jsonb not null,
  "recurring" boolean default false not null
);
create table public."lk_fee_cat" (
  "id" integer not null,
  "name" text not null,
  "sort" integer,
  "active" boolean default true,
  "created_at" timestamp with time zone
);
create table public."lk_fee_option" (
  "id" text not null,
  "fee_id" text not null,
  "name" text not null,
  "price" numeric,
  "year_label" text,
  "cond" jsonb default '{}'::jsonb not null,
  "active" boolean default true not null,
  "sort" integer
);
create table public."lk_fee_price" (
  "id" integer not null,
  "cat_id" integer,
  "year_label" text,
  "price" numeric(12,2),
  "updated_at" timestamp with time zone
);
create table public."lk_item" (
  "id" integer not null,
  "name" text not null,
  "qty" numeric(12,2),
  "type" text,
  "needs_approval" boolean default false,
  "unit" text,
  "opening" numeric,
  "min_alert" numeric,
  "place" text,
  "notes" text
);
create table public."lk_meeting" (
  "id" integer not null,
  "name" text,
  "meeting_date" date,
  "created_at" timestamp with time zone,
  "created_by" text,
  "sector" text,
  "activity_id" bigint
);
create table public."lk_role" (
  "id" text not null,
  "name" text not null,
  "perms" jsonb default '{}'::jsonb not null,
  "sort" integer
);
create table public."lk_sector" (
  "id" integer not null,
  "name" text not null,
  "sort" integer
);
create table public."lk_stage" (
  "id" integer not null,
  "name" text not null,
  "sort" integer
);
create table public."lk_title" (
  "id" integer not null,
  "name" text not null,
  "rank" integer
);
create table public."lk_year" (
  "id" integer not null,
  "label" text not null,
  "price" numeric(12,2),
  "starts" date,
  "ends" date,
  "closed_at" timestamp with time zone,
  "closed_by" text,
  "people" integer
);
create table public."members" (
  "id" integer not null,
  "k" text,
  "name" text not null,
  "sector" text,
  "stage" text,
  "group_id" integer,
  "roster_no" integer,
  "sheet_row" integer,
  "ps" text,
  "phone1" text,
  "phone2" text,
  "phone3" text,
  "birth" text,
  "nid" text,
  "sib" text,
  "sib_name" text,
  "sib_sector" text,
  "fee_cat_id" integer,
  "p1" numeric(12,2) default 0,
  "p2" numeric(12,2) default 0,
  "p3" numeric(12,2) default 0,
  "sheet_paid" numeric(12,2) default 0,
  "lf" numeric(12,2) default 0,
  "paid" numeric(12,2) default 0,
  "req" numeric(12,2) default 0,
  "left_amt" numeric(12,2) default 0,
  "health" text,
  "notes" text,
  "status" text default 'نشط'::text,
  "updated_at" timestamp with time zone,
  "gender" text,
  "school" text,
  "confessor" text,
  "area" text,
  "address" text,
  "location" text,
  "birth_day" text,
  "birth_month" text,
  "birth_year" text,
  "stage_year" text,
  "hobbies" text,
  "father_phone" text,
  "mother_phone" text,
  "extra_phone" text,
  "extra_phone2" text,
  "extra_phone3" text,
  "extra_phone4" text,
  "extra_phone5" text,
  "extra_phone6" text
);
create table public."meta" (
  "id" integer not null,
  "k" text not null,
  "v" text
);
create table public."pass_requests" (
  "id" text not null,
  "username" text not null,
  "name" text,
  "sector" text,
  "stage" text,
  "ts" timestamp with time zone,
  "done" boolean default false,
  "confirmed" boolean,
  "matched" integer,
  "checked" jsonb,
  "by_nid" boolean,
  "checked_at" timestamp with time zone,
  "decided_by" text,
  "decided_at" timestamp with time zone
);
create table public."rel_attendance" (
  "id" integer not null,
  "meeting_id" integer,
  "meeting_date" date,
  "member_id" integer,
  "name" text,
  "sector" text,
  "status" text,
  "recorded_by" text
);
create table public."rel_badge" (
  "id" bigint not null,
  "member_key" text,
  "member_name" text,
  "sector" text,
  "badge" text,
  "cat_id" bigint,
  "ts" timestamp with time zone,
  "data" jsonb
);
create table public."rel_camp" (
  "id" integer not null,
  "name" text not null,
  "year_id" integer,
  "price" numeric(12,2),
  "days" integer,
  "starts" date,
  "ends" date,
  "closed_at" timestamp with time zone,
  "config" jsonb,
  "kid" text
);
create table public."rel_camp_reg" (
  "id" integer not null,
  "camp_id" integer,
  "member_id" integer,
  "ts" timestamp with time zone,
  "amount" numeric(12,2) default 0
);
create table public."rel_cash" (
  "id" integer not null,
  "book" text,
  "entry_date" date,
  "direction" text,
  "amount" numeric(12,2),
  "note" text,
  "payment_id" integer,
  "raw_id" text,
  "who" text
);
create table public."rel_custody" (
  "id" integer not null,
  "item_id" integer,
  "member_id" integer,
  "direction" text,
  "qty" numeric(12,2),
  "type" text,
  "state" text,
  "activity" text,
  "ts" timestamp with time zone,
  "return_ts" timestamp with time zone,
  "return_note" text,
  "note" text,
  "name" text,
  "sector" text,
  "item" text,
  "recorded_by" text,
  "out_id" integer,
  "photo_out" text,
  "photo_in" text,
  "expected_return" date,
  "returned_by" integer,
  "decided_by" text,
  "decided_at" timestamp with time zone,
  "reject_reason" text
);
create table public."rel_fee_pay" (
  "id" bigint not null,
  "member_key" text,
  "member_id" bigint,
  "cat_id" bigint,
  "year_label" text,
  "amount" numeric,
  "ts" timestamp with time zone,
  "who" text,
  "voided" boolean default false,
  "note" text,
  "data" jsonb
);
create table public."rel_member_fee" (
  "id" bigint not null,
  "member_id" integer not null,
  "fee_id" text not null,
  "option_id" text,
  "ts" timestamp with time zone default now() not null,
  "who" text,
  "exempt" boolean default false not null,
  "exempt_reason" text,
  "exempt_by" text,
  "exempt_at" timestamp with time zone,
  "exempt_batch" text,
  "exempt_review" boolean default false not null,
  "review_note" text
);
create table public."rel_payment" (
  "id" integer not null,
  "member_id" integer,
  "year_id" integer,
  "camp_id" integer,
  "amount" numeric(12,2) not null,
  "kind" text,
  "receipt" text,
  "sector" text,
  "sheet_row" integer,
  "raw_key" text,
  "actor" text,
  "ts" timestamp with time zone,
  "reflected" text,
  "voided" text default '0'::text,
  "voided_by" text,
  "voided_ts" timestamp with time zone,
  "camp_key" text,
  "extra" boolean default false not null,
  "extra_reason" text default ''::text
);
create table public."rel_position" (
  "id" integer not null,
  "title_id" integer,
  "dept_id" integer,
  "member_id" integer,
  "parent_id" integer,
  "label" text,
  "name" text,
  "sector" text
);
create table public."rel_sub" (
  "key" text not null,
  "on_" boolean default true not null,
  "name" text,
  "ts" timestamp with time zone
);
create table public."rules" (
  "id" integer not null,
  "key" text not null,
  "value" text,
  "kind" text,
  "label" text,
  "note" text,
  "enabled" boolean default true,
  "updated_at" timestamp with time zone,
  "updated_by" text
);
create table public."sessions" (
  "token" text not null,
  "uid" text,
  "ts" timestamp with time zone,
  "temp" boolean default false,
  "code_key" text
);
create table public."settings" (
  "id" integer default 1 not null,
  "data" jsonb default '{}'::jsonb not null,
  "updated_at" timestamp with time zone
);
create table public."store_photo" (
  "id" integer not null,
  "custody_id" integer,
  "kind" text,
  "mime" text,
  "data" text,
  "ts" timestamp with time zone default now(),
  "by_who" text
);
create table public."users" (
  "id" text not null,
  "username" text not null,
  "name" text not null,
  "role_id" text,
  "perms" jsonb default '{}'::jsonb,
  "salt" text,
  "hash" text,
  "active" boolean default false,
  "status" text default 'pending'::text,
  "nid" text,
  "phone" text,
  "birth" text,
  "sector" text,
  "stage" text,
  "note" text,
  "member_key" text,
  "phone_verified" boolean default false,
  "verified_at" timestamp with time zone,
  "verified_by" text,
  "verify_code" text,
  "approver" text,
  "approver_scope" text,
  "source" text,
  "pass_changed" timestamp with time zone,
  "pass_via" text,
  "decided_by" text,
  "decided_at" timestamp with time zone,
  "created" timestamp with time zone
);

alter table public."act_activity" add PRIMARY KEY (id);
alter table public."act_audience" add PRIMARY KEY (id);
alter table public."act_module" add PRIMARY KEY (id);
alter table public."act_pay" add PRIMARY KEY (id);
alter table public."act_plan" add PRIMARY KEY (id);
alter table public."act_price" add PRIMARY KEY (id);
alter table public."act_reg" add PRIMARY KEY (id);
alter table public."act_reg" add UNIQUE (activity_id, member_id);
alter table public."audit" add PRIMARY KEY (id);
alter table public."badge_att" add PRIMARY KEY (id);
alter table public."badge_def" add PRIMARY KEY (id);
alter table public."badge_raw" add PRIMARY KEY (id);
alter table public."badge_weight" add PRIMARY KEY (id);
alter table public."cache_stamp" add PRIMARY KEY (family);
alter table public."cash_book" add PRIMARY KEY (id);
alter table public."doc_tpl" add PRIMARY KEY (key);
alter table public."kv" add PRIMARY KEY (k);
alter table public."kvver" add PRIMARY KEY (id);
alter table public."ledger" add PRIMARY KEY (id);
alter table public."lk_badge_cat" add PRIMARY KEY (id);
alter table public."lk_dept" add PRIMARY KEY (id);
alter table public."lk_event" add PRIMARY KEY (id);
alter table public."lk_fee" add PRIMARY KEY (id);
alter table public."lk_fee_cat" add PRIMARY KEY (id);
alter table public."lk_fee_option" add PRIMARY KEY (id);
alter table public."lk_fee_price" add PRIMARY KEY (id);
alter table public."lk_fee_price" add UNIQUE (cat_id, year_label);
alter table public."lk_item" add PRIMARY KEY (id);
alter table public."lk_meeting" add PRIMARY KEY (id);
alter table public."lk_role" add PRIMARY KEY (id);
alter table public."lk_sector" add PRIMARY KEY (id);
alter table public."lk_sector" add UNIQUE (name);
alter table public."lk_stage" add PRIMARY KEY (id);
alter table public."lk_title" add PRIMARY KEY (id);
alter table public."lk_year" add PRIMARY KEY (id);
alter table public."lk_year" add UNIQUE (label);
alter table public."members" add PRIMARY KEY (id);
alter table public."meta" add PRIMARY KEY (id);
alter table public."meta" add UNIQUE (k);
alter table public."pass_requests" add PRIMARY KEY (id);
alter table public."rel_attendance" add PRIMARY KEY (id);
alter table public."rel_attendance" add UNIQUE (member_id, meeting_date);
alter table public."rel_badge" add PRIMARY KEY (id);
alter table public."rel_camp" add PRIMARY KEY (id);
alter table public."rel_camp_reg" add PRIMARY KEY (id);
alter table public."rel_camp_reg" add UNIQUE (camp_id, member_id);
alter table public."rel_cash" add PRIMARY KEY (id);
alter table public."rel_custody" add PRIMARY KEY (id);
alter table public."rel_fee_pay" add PRIMARY KEY (id);
alter table public."rel_member_fee" add PRIMARY KEY (id);
alter table public."rel_payment" add PRIMARY KEY (id);
alter table public."rel_position" add PRIMARY KEY (id);
alter table public."rel_sub" add PRIMARY KEY (key);
alter table public."rules" add PRIMARY KEY (id);
alter table public."rules" add UNIQUE (key);
alter table public."sessions" add PRIMARY KEY (token);
alter table public."settings" add PRIMARY KEY (id);
alter table public."store_photo" add PRIMARY KEY (id);
alter table public."users" add PRIMARY KEY (id);
alter table public."users" add UNIQUE (username);

CREATE INDEX idx_fee_option_fee ON public.lk_fee_option USING btree (fee_id);
CREATE INDEX idx_rel_attendance_meeting ON public.rel_attendance USING btree (meeting_id);
CREATE INDEX rel_badge_key_idx ON public.rel_badge USING btree (member_key);
CREATE INDEX idx_rel_custody_item ON public.rel_custody USING btree (item_id);
CREATE INDEX idx_rel_custody_out ON public.rel_custody USING btree (out_id);
CREATE INDEX rel_fee_pay_key_idx ON public.rel_fee_pay USING btree (member_key);
CREATE INDEX idx_store_photo_cust ON public.store_photo USING btree (custody_id);
