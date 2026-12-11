-- الاستثناء على ربط الفرد بالرسم: متغيّر بيتحكم فيه من جوه البرنامج.
-- الافتراضي: مش مستثنى. الاستثناء محتاج سبب ومين عمله وامتى.
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS exempt boolean NOT NULL DEFAULT false;
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS exempt_reason text;
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS exempt_by text;
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS exempt_at timestamp with time zone;
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS exempt_batch text;
