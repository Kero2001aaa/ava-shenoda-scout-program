-- المرحلة ٧ — الحضور والافتقاد. إضافة بس، مفيش أي تغيير على صف موجود.
-- 1) الاجتماع بقى ليه قطاع: اجتماعين نفس اليوم في قطاعين مختلفين ميتلخبطوش.
ALTER TABLE lk_meeting ADD COLUMN IF NOT EXISTS sector text;
CREATE UNIQUE INDEX IF NOT EXISTS uq_lk_meeting_sector_date ON lk_meeting (sector, meeting_date, name);
-- 2) فهرسة الوصول لصفوف الاجتماع (الحذف والعدّ)
CREATE INDEX IF NOT EXISTS idx_rel_attendance_meeting ON rel_attendance (meeting_id);
