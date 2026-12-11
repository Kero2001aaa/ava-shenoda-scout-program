-- صندوق اعتماد الرجوع: مين اعتمد/رفض وامتى وليه
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS decided_by text;
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS decided_at timestamptz;
ALTER TABLE rel_custody ADD COLUMN IF NOT EXISTS reject_reason text;
