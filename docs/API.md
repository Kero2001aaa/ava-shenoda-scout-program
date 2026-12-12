# توثيق الـ API — ٥.٢.٢

**المستند ده متولّد من الكود** (`src/index.js`) — مفيش مسار مكتوب بالإيد. أي مسار جديد يظهر هنا تلقائيًا.

**عدد المسارات:** 84

| المسار | الميثود | الصلاحية المطلوبة | النوع |
|---|---|---|---|
| `/api/account/pass` | POST | حسابات | محمي |
| `/api/accounts` | GET/POST | حسابات | محمي |
| `/api/act` | GET/POST | قراءة | محمي |
| `/api/act/dashboard` | GET | قراءة | محمي |
| `/api/alarms` | GET/POST | قراءة | محمي |
| `/api/approvals` | GET/POST | حسابات | محمي |
| `/api/approvers` | GET/POST | حسابات | محمي |
| `/api/att` | GET/POST | قراءة | محمي |
| `/api/att/chain` | GET/POST | قراءة | محمي |
| `/api/att/report` | GET | قراءة | محمي |
| `/api/audit` | GET/POST · POST | قراءة | محمي |
| `/api/backup` | GET · POST | حسابات | محمي |
| `/api/backup/restore` | POST | حسابات | محمي |
| `/api/badges` | GET/POST | قراءة | محمي |
| `/api/books/recon` | GET | فلوس | محمي |
| `/api/build` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/camp` | GET/POST | فلوس | محمي |
| `/api/campfin` | GET/POST | فلوس | محمي |
| `/api/camptiers` | GET | قراءة | محمي |
| `/api/card` | GET | قراءة | محمي |
| `/api/cash` | GET/POST | فلوس | محمي |
| `/api/counts` | GET/POST | قراءة | محمي |
| `/api/data` | GET/POST | قراءة | محمي |
| `/api/doc/seed` | POST | حسابات | محمي |
| `/api/events` | GET/POST | فلوس | محمي |
| `/api/export` | GET/POST | تصدير | محمي |
| `/api/export/csv` | GET/POST | تصدير | محمي |
| `/api/export/doc` | GET/POST | تصدير | محمي |
| `/api/export/full` | GET/POST | تصدير | محمي |
| `/api/export/members` | GET/POST | تصدير | محمي |
| `/api/export/monthly` | GET/POST | تصدير | محمي |
| `/api/export/reference` | GET/POST | تصدير | محمي |
| `/api/export/word` | GET/POST | تصدير | محمي |
| `/api/family` | GET/POST | قراءة | محمي |
| `/api/fees` | GET/POST | فلوس | محمي |
| `/api/fees2` | GET/POST | فلوس | محمي |
| `/api/first-run` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/forgot` | POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/freeze` | GET/POST | قراءة | محمي |
| `/api/graph` | GET/POST | هيكل | محمي |
| `/api/health` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/import` | GET/POST | حسابات | محمي |
| `/api/login` | POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/logins` | GET/POST | حسابات | محمي |
| `/api/logout` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/master-pass` | POST | حسابات | محمي |
| `/api/me` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/member` | GET · POST | قراءة | محمي |
| `/api/member/add` | POST | تعديل | محمي |
| `/api/member/del` | POST | تعديل | محمي |
| `/api/member/edit` | POST | تعديل | محمي |
| `/api/member/move` | POST | تعديل | محمي |
| `/api/members` | GET/POST | قراءة | محمي |
| `/api/migrate21` | POST | حسابات | محمي |
| `/api/money` | GET/POST | فلوس | محمي |
| `/api/pass` | GET/POST | قراءة | محمي |
| `/api/pay` | POST | فلوس | محمي |
| `/api/pay2` | POST | فلوس | محمي |
| `/api/pays` | GET | فلوس | محمي |
| `/api/positions` | GET/POST | قراءة | محمي |
| `/api/report` | GET/POST | قراءة | محمي |
| `/api/reset/cancel` | POST | كلمات سر | محمي |
| `/api/reset/code` | POST | كلمات سر | محمي |
| `/api/reset/use` | POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/rules` | GET/POST | قراءة | محمي |
| `/api/search` | GET/POST | قراءة | محمي |
| `/api/sectors-public` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/selftest` | GET/POST | قراءة | محمي |
| `/api/settings` | GET/POST | قراءة | محمي |
| `/api/setup` | POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/signup` | POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/store` | GET/POST | قراءة | محمي |
| `/api/struct/parse` | GET/POST · POST | تعديل | محمي |
| `/api/structure` | GET/POST | قراءة | محمي |
| `/api/sub` | GET · POST | فلوس | محمي |
| `/api/subs` | GET/POST | فلوس | محمي |
| `/api/summary` | GET/POST | قراءة | محمي |
| `/api/tpl` | GET/POST | قراءة | محمي |
| `/api/verify/status` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/visit` | GET/POST · POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/wa/inbound` | GET/POST | افتراضي (قراءة) | عام (قبل الدخول) |
| `/api/year` | GET/POST | قراءة | محمي |
| `/api/years` | GET/POST | قراءة | محمي |
| `/api/years/plan` | GET/POST | تعديل | محمي |

**القاعدة:** أي مسار بيقرا محتاج `view`، وأي مسار بيكتب محتاج `edit` على الأقل، إلا لو مذكور له صلاحية أخص. والبوابة بتتحقق على السيرفر قبل تنفيذ أي كود.

**إعادة التوليد:** `python3 scripts/api-docs.py` — والفحص بيقارن المستند بالكود.