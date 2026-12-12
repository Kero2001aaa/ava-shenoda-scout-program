-- D-15: عمودين للدفعة الإضافية في جدول الدفعات
ALTER TABLE rel_payment ADD COLUMN IF NOT EXISTS extra boolean NOT NULL DEFAULT false;
ALTER TABLE rel_payment ADD COLUMN IF NOT EXISTS extra_reason text DEFAULT '';
