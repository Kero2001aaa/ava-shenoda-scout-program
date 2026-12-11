-- كيان الشارات: تعريف الشارة لكل قطاع، أوزانها ودرجة اجتيازها كبيانات قابلة للتعديل من جوه البرنامج
CREATE TABLE IF NOT EXISTS badge_def (
  id integer PRIMARY KEY, name text NOT NULL, sector text NOT NULL,
  pass_mark numeric NOT NULL DEFAULT 60, days integer NOT NULL DEFAULT 4,
  active boolean NOT NULL DEFAULT true, note text, created_by text, ts timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_badge_def ON badge_def (name, sector);
CREATE TABLE IF NOT EXISTS badge_weight (
  id integer PRIMARY KEY, badge_id integer NOT NULL, component text NOT NULL,
  label text, weight numeric NOT NULL, max_raw numeric NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_badge_weight ON badge_weight (badge_id, component);
CREATE TABLE IF NOT EXISTS badge_att (
  id integer PRIMARY KEY, badge_id integer NOT NULL, member_id integer NOT NULL,
  day_no integer NOT NULL, present numeric DEFAULT 0, interact numeric DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_badge_att ON badge_att (badge_id, member_id, day_no);
CREATE TABLE IF NOT EXISTS badge_raw (
  id integer PRIMARY KEY, badge_id integer NOT NULL, member_id integer NOT NULL,
  submission numeric DEFAULT 0, discussion numeric DEFAULT 0, memorisation numeric DEFAULT 0,
  practical numeric DEFAULT 0, exam numeric DEFAULT 0, ts timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_badge_raw ON badge_raw (badge_id, member_id);
-- بذر الشارات الخمس لكل قطاع من الستة، بأوزان المرجع ودرجة اجتياز ٦٠
WITH b AS (
  SELECT * FROM (VALUES ('شارة المسعف'),('شارة المخيم'),('شارة الطاهي'),('شارة هاوي الكمبيوتر'),('شارة هاوي الأشغال')) v(name)
), s AS (
  SELECT * FROM (VALUES ('اشبال'),('زهرات'),('كشافة'),('مرشدات'),('متقدم'),('متقدمات')) w(sector)
)
INSERT INTO badge_def (id, name, sector, pass_mark, days, created_by)
SELECT (row_number() OVER (ORDER BY b.name, s.sector))::int, b.name, s.sector, 60, 4, 'seed-reference'
FROM b CROSS JOIN s
ON CONFLICT DO NOTHING;
WITH w AS (
  SELECT * FROM (VALUES ('attendance','درجات الحضور',15,40),('submission','درجات التسليم',10,40),
                        ('discussion','درجات المناقشة',10,40),('memorisation','درجات الحفظ',10,40),
                        ('practical','درجات العملي',35,50),('exam','درجات الامتحان',20,100)) v(component,label,weight,max_raw)
)
INSERT INTO badge_weight (id, badge_id, component, label, weight, max_raw)
SELECT (row_number() OVER (ORDER BY d.id, w.component))::int, d.id, w.component, w.label, w.weight, w.max_raw
FROM badge_def d CROSS JOIN w
ON CONFLICT DO NOTHING;
-- مكوّنات الشارة ممكن تتعطّل (تتشال من التقييم خالص) بدل ما تتحول صفر
ALTER TABLE badge_weight ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
