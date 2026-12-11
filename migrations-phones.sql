-- تليفون الأب وتليفون الأم: عمودين منفصلين زي ما Kero طلب، مفيش دمج.
ALTER TABLE members ADD COLUMN IF NOT EXISTS father_phone text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS mother_phone text;
