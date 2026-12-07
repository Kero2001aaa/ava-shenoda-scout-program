# برنامج مجموعة أڤا شنودة الكشفية

برنامج إدارة كامل للمجموعة على Cloudflare Workers + D1 + KV: الأفراد والقطاعات والمراحل، الفلوس (اشتراك سنوي، معسكرات، دفعات، خزنة، عهدة)، الحضور والاجتياز، الشارات، التقارير بالأعداد، والصلاحيات والتدقيق. عربي RTL، موبايل أولًا، ومجاني بالكامل.

- النسخة الشغّالة: https://scout-proto.kerilisashraf.workers.dev
- خريطة العلاقات العامة (بدون دخول): https://scout-proto.kerilisashraf.workers.dev/map

## اللي في المستودع

| المكان | فيه إيه |
|---|---|
| `src/index.js` | كود الـWorker كله: كل نقاط الـAPI (٤٨ مسار)، بوابة الصلاحيات، الدوال المساعدة، والتقارير |
| `src/publicmap.js` | صفحة `/map` — خريطة الجداول والعلاقات بدون تسجيل دخول |
| `src/selftest.js` | ١١٦ اختبار للقواعد والصلاحيات |
| `public/index.html` | صفحة الواجهة |
| `public/style.css` | التنسيق (RTL، موبايل أولًا) |
| `public/app.js` | الأساس: الأدوات المساعدة، الهيدر، التابات، التنقل، فحص الصلاحيات في الواجهة |
| `public/screens.js` و `public/screens2.js` | الشاشات |
| `public/data.js` | طبقة البيانات ونداءات الـAPI |
| `public/reqs.js` | متطلبات الشاشات والقواعد المعروضة |
| `public/layers.js` | طبقات العرض المشتركة |
| `public/selftest.js` | واجهة تشغيل الاختبارات |
| `docs/blueprint.html` | الدليل الكامل من الصفر: الفكرة، التقنيات، الشجرة، قاعدة البيانات، الـAPI، الشاشات، القواعد، القوالب، الصلاحيات، خطة العمل، التشغيل |
| `docs/build/` | سكربتات توليد الدليل والقوالب: قراءة المخطط، استخراج الـAPI، البناء، الطباعة |
| `templates/` | قوالب الشيتات CSV جاهزة للاستيراد |
| `wrangler.toml` | إعداد النشر: نقطة الدخول، قاعدة D1، KV، مجلد الأصول |

## ملفات الإصدار v1.0.0

الملفات الكبيرة مش في شجرة المستودع، هي مرفقة على الإصدار:

https://github.com/Kero2001aaa/ava-shenoda-scout-program/releases/tag/v1.0.0

| الملف | الحجم | التحميل |
|---|---|---|
| `blueprint.pdf` | ١٬٨٨٦٬١٨٩ بايت (1.80 MB) | [blueprint.pdf](https://github.com/Kero2001aaa/ava-shenoda-scout-program/releases/download/v1.0.0/blueprint.pdf) |
| `map-relations.png` | ٦٦٤٬٠٣١ بايت (649 KB) | [map-relations.png](https://github.com/Kero2001aaa/ava-shenoda-scout-program/releases/download/v1.0.0/map-relations.png) |
| `map-relations.pdf` | ٤٤٥٬٠٧٩ بايت (435 KB) | [map-relations.pdf](https://github.com/Kero2001aaa/ava-shenoda-scout-program/releases/download/v1.0.0/map-relations.pdf) |
| `app-live.js` | ٣٤٢٬٠٠٩ بايت (334 KB) | [app-live.js](https://github.com/Kero2001aaa/ava-shenoda-scout-program/releases/download/v1.0.0/app-live.js) |
| `scout-proto-history.bundle` | ٤٬٦٨٥٬٣٦٠ بايت (4.47 MB) | [scout-proto-history.bundle](https://github.com/Kero2001aaa/ava-shenoda-scout-program/releases/download/v1.0.0/scout-proto-history.bundle) |

- `blueprint.pdf`: الدليل الكامل مطبوعًا (٥٢ صفحة، A4، عربي RTL) مع فهرس وأرقام صفحات. نفس المحتوى موجود نصًا في `docs/blueprint.html`.
- `map-relations.png` و `map-relations.pdf`: خريطة الجداول والعلاقات بدقة ٣٦٠٠×٢٨٨٠ (٢٧ جدول).
- `app-live.js`: ملف الواجهة المبني كما هو منشور على Cloudflare Workers. الكود مفصول ومقروء في `public/`.
- النسخة المنشورة حاليًا: `9ac4b433-84e3-4b57-ac46-4646e64d17d9`. الملف المرفق على الإصدار مطابق بالبايت للملف اللي بيخدمه الموقع فعلًا (نفس بصمة sha256: `2c33c766c61d0b14daaa0cdd43a43a90da2708cfce1d713791578c54ef7b207d`).
- `scout-proto-history.bundle`: تاريخ git كامل للمستودع، يتفتح بـ `git clone scout-proto-history.bundle`.

## الصلاحيات

الصلاحيات متطبّقة على السيرفر، مش في المتصفح:

- الجلسة: كوكي `scout_auth` للمالك، أو توكن جلسة في `x-scout-session` أو كوكي `scout_sid` بيتقرأ من KV (`sessions`).
- الدور والصلاحيات بتتحسب من KV (`settings.roles` و `settings.perms`) مع استثناءات لكل حساب.
- كل مسار `/api/` بيتحقق قبل التنفيذ: من غير جلسة → ٤٠١، ومن غير صلاحية عرض → ٤٠٣، والكتابة محتاجة صلاحية تعديل.
- الحقول الحساسة (الرقم القومي، الصحة، الفلوس) ليها فحص على مستوى الحقل نفسه، وأي محاولة تعديل من غير الصلاحية بترجع ٤٠٣.
- كل تعديل بيتسجل في `audit` و `audit_log`.

## التشغيل والنشر

```bash
npm install
npx wrangler d1 execute scout-db --file=schema.sql   # لو المخطط مش موجود
npx wrangler deploy
```

`wrangler.toml` فيه ربط D1 باسم `scout-db` و KV باسم `SCOUT_KV` ومجلد الأصول `public/`.

## القوالب

خمسة ملفات CSV في `templates/`: أعمدة شيت القطاع، الهيكل (المناصب والأدوار)، أعمدة تسجيل المعسكر، وتصدير الأفراد من البرنامج. القوالب دي بتتنسخ في شيتات جديدة — البرنامج مش بيكتب في أي شيت موجود.
