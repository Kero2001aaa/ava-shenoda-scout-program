-- قرار Kero: الميلاد تلات أعمدة نصية زي ما بيكتبها، والمرحلة نص زي ما هو + سنة المرحلة منفصلة.
ALTER TABLE members ADD COLUMN IF NOT EXISTS birth_day text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS birth_month text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS birth_year text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS stage_year text;
