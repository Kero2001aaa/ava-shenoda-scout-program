-- «الهوايات» من شيت Kero: عمود نصي زي ما هو، مفيش فقد بيانات.
ALTER TABLE members ADD COLUMN IF NOT EXISTS hobbies text;
