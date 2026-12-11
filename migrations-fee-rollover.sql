-- الاشتراك السنوي المتكرر: الرسم بيتعلّم إنه متكرر، والتجديد بيفتح سنة جديدة
-- ويربط كل الأفراد بيها وينسخ الاستثناءات بعلامة «محتاج مراجعة» بدل ما يصفّرها.
ALTER TABLE lk_fee ADD COLUMN IF NOT EXISTS recurring boolean NOT NULL DEFAULT false;
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS exempt_review boolean NOT NULL DEFAULT false;
ALTER TABLE rel_member_fee ADD COLUMN IF NOT EXISTS review_note text;
