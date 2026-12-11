-- المخزن والعهدة: حقول الصنف الكاملة، صورة التسليم وصورة الرجوع، تاريخ الرجوع المتوقع، واعتماد الرجوع
ALTER TABLE lk_item ADD COLUMN IF NOT EXISTS needs_approval boolean DEFAULT false;
ALTER TABLE lk_item ADD COLUMN IF NOT EXISTS unit text;
ALTER TABLE lk_item ADD COLUMN IF NOT EXISTS opening numeric;
ALTER TABLE lk_item ADD COLUMN IF NOT EXISTS min_alert numeric;
ALTER TABLE lk_item ADD COLUMN IF NOT EXISTS place text;
ALTER TABLE lk_item ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS photo_out text;
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS photo_in text;
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS expected_return date;
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS returned_by integer;
CREATE TABLE IF NOT EXISTS store_photo (id integer PRIMARY KEY, custody_id integer, kind text, mime text, data text, ts timestamptz DEFAULT now(), by_who text);
CREATE INDEX IF NOT EXISTS idx_store_photo_cust ON store_photo (custody_id);
-- صلاحية اعتماد الرجوع للأدمن
UPDATE lk_role SET perms = COALESCE(perms, '{}'::jsonb) || '{"store_approve":"edit"}'::jsonb WHERE id = 'r1';
