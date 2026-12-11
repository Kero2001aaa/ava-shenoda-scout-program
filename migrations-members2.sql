-- قرار Kero: ستة أعمدة بروفايل جديدة + الحالة بقت قيمتين بس.
-- إضافة أعمدة نصية بس، من غير أي تحويل أو تنضيف للقيمة اللي هتتكتب.
ALTER TABLE members ADD COLUMN IF NOT EXISTS gender text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS school text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS confessor text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS area text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS location text;
-- القيم القديمة (مجمد · محذوف) بتتحول لـ «غير نشط» عشان مفيش فرد يختفي أو يظهر غلط بعد التغيير.
UPDATE members SET status = 'غير نشط' WHERE status IN ('مجمد', 'محذوف');
