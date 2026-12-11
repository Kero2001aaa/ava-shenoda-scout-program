-- قرار Kero: الرقم القومي هو هوية الفرد، والمعرّف الداخلي members.id هو المفتاح بين الجداول.
-- رقم الكشف مش هوية، فبيتشال من صفوف الحضور ومن قالب الإدخال.
CREATE UNIQUE INDEX IF NOT EXISTS uq_members_nid ON members (nid) WHERE nid IS NOT NULL AND btrim(nid) <> '';
ALTER TABLE rel_attendance DROP COLUMN IF EXISTS roster_no;

-- مفاتيح الحالة الثلاثة: افتراضيًا «غير النشط» مستبعد من العدّ والفلوس وتنبيهات الغياب، والأدمن يغيّرها من الإعدادات.
INSERT INTO rules (id, key, value, kind, label, note, enabled) VALUES
 ((SELECT COALESCE(MAX(id),0)+1 FROM rules), 'inactive_counts', '0', 'num', 'غير النشط في العدّ', 'لو ١: الفرد غير النشط بيتحسب في عدد الأفراد', true),
 ((SELECT COALESCE(MAX(id),0)+2 FROM rules), 'inactive_money', '0', 'num', 'غير النشط في الفلوس', 'لو ١: غير النشط بيدخل في المطلوب والمستحقات', true),
 ((SELECT COALESCE(MAX(id),0)+3 FROM rules), 'inactive_absence', '0', 'num', 'غير النشط في تنبيهات الغياب', 'لو ١: غير النشط بيظهر في تنبيهات الغياب', true)
ON CONFLICT (key) DO NOTHING;
