# حماية المسارات — ٣.٢.٢

كل مسار في البرنامج وصلاحية اللي بيلزمه، والفحص بيتأكد إن كل مسار محمي بيرفض ٤٠١/٤٠٣ من غير جلسة، ومن غير صلاحية، وبكوكي غلط.

## المسارات العامة بالتصميم

| المسار | ليه عام |
|---|---|
| `/api/export/reference` | مستند شرح ثابت مكتوب في الكود — مفيش فيه أي بيانات أفراد (الفحص بيتأكد) |
| `/api/first-run` | بوابة أول حساب أدمن — بتقفل نفسها بعد التأسيس (٤٠٩) |
| `/api/forgot` | نسيت كلمة السر — بيبعت كود |
| `/api/health` | فحص صحة الخدمة |
| `/api/login` | الدخول نفسه |
| `/api/logout` | الخروج |
| `/api/me` | التنقل بيقرا الصلاحيات قبل أي حاجة |
| `/api/reset/cancel` | إلغاء الاستعادة |
| `/api/reset/code` | كود الاستعادة |
| `/api/reset/use` | استخدام الكود |
| `/api/sectors-public` | قايمة القطاعات لصفحة التسجيل |
| `/api/setup` | بوابة الإعداد — بتقفل نفسها بعد التأسيس (٤٠٠) |
| `/api/signup` | التسجيل العام — بيعمل حساب مستني موافقة بس |
| `/api/verify/status` | حالة التحقق |
| `/api/visit` | عدّاد الزيارات |
| `/api/wa/inbound` | نداء واتساب الخارجي |

## المسارات المحمية وصلاحيتها

| المسار | الصلاحية |
|---|---|
| `/api/account/pass` | accounts |
| `/api/accounts` | accounts |
| `/api/act` | view |
| `/api/act/dashboard` | view |
| `/api/alarms` | view |
| `/api/approvals` | accounts |
| `/api/approvers` | accounts |
| `/api/att` | view |
| `/api/att/chain` | view |
| `/api/att/report` | view |
| `/api/audit` | view |
| `/api/backup` | accounts |
| `/api/backup/restore` | accounts |
| `/api/badges` | view |
| `/api/books/recon` | money |
| `/api/camp` | money |
| `/api/campfin` | money |
| `/api/camptiers` | view |
| `/api/card` | view |
| `/api/cash` | money |
| `/api/counts` | view |
| `/api/data` | view |
| `/api/doc/seed` | accounts |
| `/api/editreq` | view |
| `/api/editreq/decide` | req_approve |
| `/api/editreq/mine` | view |
| `/api/editreqs` | req_approve |
| `/api/events` | money |
| `/api/export` | export |
| `/api/export/csv` | export |
| `/api/export/doc` | export |
| `/api/export/full` | export |
| `/api/export/members` | export |
| `/api/export/monthly` | export |
| `/api/export/reference` | export |
| `/api/export/word` | export |
| `/api/family` | view |
| `/api/fees` | money |
| `/api/fees2` | money |
| `/api/freeze` | view |
| `/api/graph` | struct |
| `/api/import` | accounts |
| `/api/logins` | accounts |
| `/api/master-pass` | accounts |
| `/api/member` | view |
| `/api/member/add` | edit |
| `/api/member/del` | edit |
| `/api/member/edit` | edit |
| `/api/member/move` | edit |
| `/api/members` | view |
| `/api/migrate21` | accounts |
| `/api/money` | money |
| `/api/pass` | view |
| `/api/pay` | money |
| `/api/pay2` | money |
| `/api/pays` | money |
| `/api/positions` | view |
| `/api/report` | view |
| `/api/reset/cancel` | resets |
| `/api/reset/code` | resets |
| `/api/rules` | view |
| `/api/search` | view |
| `/api/selftest` | view |
| `/api/settings` | view |
| `/api/store` | view |
| `/api/struct/parse` | edit |
| `/api/structure` | view |
| `/api/sub` | money |
| `/api/subs` | money |
| `/api/summary` | view |
| `/api/tpl` | view |
| `/api/year` | view |
| `/api/years` | view |
| `/api/years/plan` | edit |

## الفحص

`python3 scripts/protect-routes.py` — ٩/٩: ٧٢ مسار محمي كلهم بيرفضوا ٤٠١/٤٠٣ من غير جلسة ومن غير صلاحية وبكوكي غلط · بوابات التأسيس مقفولة · المستند العام مفيهوش أرقام تليفونات ولا قومية.
