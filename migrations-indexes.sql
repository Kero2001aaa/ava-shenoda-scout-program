-- ٨.١.٢ فهارس الاستعلامات التقيلة
-- كل الأوامر IF NOT EXISTS: تتشغّل أكتر من مرة بأمان ومابتكسرش حاجة موجودة.
-- ليه: rel_payment و rel_member_fee كان عندهم فهرس الـid بس، فكل بحث بالفرد
-- أو بالتاريخ كان بيلف على الجدول كله (٩١ مسح كامل لـrel_member_fee في جلسة قياس واحدة).

CREATE INDEX IF NOT EXISTS idx_rel_payment_member ON rel_payment (member_id);
CREATE INDEX IF NOT EXISTS idx_rel_payment_ts ON rel_payment (ts);
CREATE INDEX IF NOT EXISTS idx_rel_payment_camp ON rel_payment (camp_id);
CREATE INDEX IF NOT EXISTS idx_rel_member_fee_member ON rel_member_fee (member_id);
CREATE INDEX IF NOT EXISTS idx_members_sector_stage ON members (sector, stage);
CREATE INDEX IF NOT EXISTS idx_members_k ON members (k);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit (ts);
CREATE INDEX IF NOT EXISTS idx_rel_camp_reg_member ON rel_camp_reg (member_id);
