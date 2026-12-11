-- المخزن والعهدة على الجداول: عمود ربط حركة الرجوع بالعهدة الأصلية
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS out_id integer;
CREATE INDEX IF NOT EXISTS idx_rel_custody_out ON rel_custody (out_id);
CREATE INDEX IF NOT EXISTS idx_rel_custody_item ON rel_custody (item_id);
