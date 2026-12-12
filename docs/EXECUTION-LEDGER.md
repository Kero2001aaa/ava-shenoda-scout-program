# سجل التنفيذ (Execution Ledger) — برنامج مجموعة أڤا شنودة

الحالة الحقيقية لآخر تحديث: ٢٠٢٦-١٢-١١ · الفرع `slice2-writes` · الحيّة `74ac08c` (مفيش نشر)
البروتوكول الحاكم: `docs/PROTOCOL.md` — النسخة الرسمية النصية اللي بعتها صاحب المشروع (١٧٣٠٧ بايت، مطابقة بالبايت) بتاريخ ٢٠٢٦-١٢-١٢ · النسختين القديمين محفوظين في `docs/PROTOCOL-v1.md` و`docs/PROTOCOL-v1b.md`

## المرحلة ٠ — الاكتشاف والخط الأساسي
| البند | الحالة | الدليل |
|---|---|---|
| بنية المشروع والمفاتيح (server.js + src/index.js + public/*.js) | VERIFIED | جرد كامل اتسلم في تقرير منفصل |
| قاعدة البيانات (٥١ جدول) وجرد الأعمدة | VERIFIED | schema من information_schema · ٧٨ مسار API · ١٥ قدرة صلاحية |
| خط أساس الفحوصات | VERIFIED | attendance_invariants 13 PASS / 0 FAIL · store_custody 20/20 · badges_engine 19/19 · act_modules 21/21 · act_modules_cycle 5/5 · status_switches 6/6 · ledger_money 18/18 · fee_exempt 14/14 · fee_rollover 11/11 · activity_entity 20/20 |
| الفحوصات الموروثة (selftest/metatest/temptest) | BLOCKED | قديمة وبتقيس شاشات اتغيّرت — محتاجة إعادة كتابة |

## البوابات (Gates)
| البوابة | الحالة | ملاحظة |
|---|---|---|
| GATE 1 Discovery | VERIFIED | المرحلة ٠ |
| GATE 2 Planning | IN PROGRESS | خطة ١٥ مرحلة في شيت المتابعة |
| GATE 3 Implementation | IN PROGRESS | شغل على الفرع بس |
| GATE 4 Unit | VERIFIED | فحوصات لكل خطوة |
| GATE 5 Integration | IN PROGRESS | مفيش اختبار تكامل شامل لسه |
| GATE 6 Regression | IN PROGRESS | بيعاد تشغيل الفحوصات بعد كل خطوة |
| GATE 7 End-to-End | NOT STARTED | محتاج شاشات + متصفح |
| GATE 8 Milestone | NOT STARTED | بعد كل مرحلة |

## الخطوات
| ID | الهدف | التغييرات | الفحوصات | الحالة |
|---|---|---|---|---|
| S-01 | قوائم القطاعات والمراحل | lk_sector ١١ · lk_stage ١٨ · سلالم الكود | صفر خارج القوائم · تنبيه السلم = 0 | VERIFIED |
| S-02 | تنضيف البيانات (مسافات/تليفونات) | ١٧٢٢ خانة · ٩٨ خانة اتشالت بأمر Kero | مقارنة الشيتات ٨ ضد القاعدة: صفر ناقص غير مفسّر | VERIFIED |
| S-03 | المطلوب من الرسوم في كل الشاشات | FEE_REQ/REQ_DEFINED · empty_state | status_switches 6/6 | VERIFIED |
| S-04 | رسم الاشتراك السنوي + ربط ٢٥٨١ | lk_fee fee-sub-2026 (100/2026) | المطلوب 258100 · مستثنى 0 | VERIFIED |
| S-05 | تعديل الرسوم من جوه البرنامج | /api/fees2 list/save/link | تغيير السعر بيحرّك المطلوب فوراً | VERIFIED |
| S-06 | الاستثناء فردي وجماعي بفلتر | exempt · exempt_bulk · undo_exempt · preview | fee_exempt 14/14 | VERIFIED |
| S-07 | التجديد السنوي والاستثناءات المنتقلة | recurring · rollover · review_list/clear | fee_rollover 11/11 | VERIFIED |
| S-08 | كيان النشاط | act_activity/price/plan/audience/reg/pay + lk_meeting.activity_id · عمليات: audience_preview/save/close/reopen/register/unregister/exempt/pay/meeting_link/attendance_sheet · منع التسجيل بعد الموعد · الملغي منفصل عن المسجل | activity_entity 20/20 | VERIFIED |
| S-09 | شاشات النشاط والمراجعة | — | — | NOT STARTED |
| S-10 | المخزن والعهدة على الجداول | lk_item + rel_custody مصدر وحيد · kv.store_items/store_moves اتشالوا · خروج/رجوع/رجوع جزئي/تأخير · migrations-store.sql (out_id) | store_custody 18/18 | VERIFIED |
| S-11 | المخزن والعهدة: صورة + اعتماد الرجوع + علم الصنف | lk_item (needs_approval/unit/opening/min_alert/place/notes) · rel_custody (photo_out/photo_in/expected_return/returned_by) · store_photo · صلاحية store_approve · رجوع فوري لغير المعلّم وطلب للي عليه علم | store_custody 20/20 | VERIFIED |
| S-12 | حركة دخول (توريد) + تاريخ الرجوع المتوقع على الشاشة | — | — | NOT STARTED |
| S-13 | الشارات والاجتياز: تعريف وأوزان ودرجة اجتياز كبيانات | badge_def/badge_weight/badge_att/badge_raw · ٥ شارات × ٦ قطاعات مبذورة من المرجع · أوزان 15/10/10/10/35/20 · تعطيل مكوّن · عدد مرات حضور متغير · مجموع ١٠٠ إجباري برسالة الفرق · درجة اجتياز متغيرة | badges_engine 19/19 | VERIFIED |

| S-14 | نموذج قدرات النشاط (قواعد ٣٨–٤٢) | قايمة ١٥ قدرة ثابتة · act_module · تعطيل باحتفاظ بالبيانات · النشاط المفتوح يتعدل والمقفول يتقفل (save/register/pay/unregister/exempt/module_toggle كلهم 409) · عدادات بتصفّر مع تعطيل وحدة التسجيل/الدفع | act_modules 21/21 · act_modules_cycle 5/5 · activity_entity 20/20 | VERIFIED |
## مخاطر مفتوحة
- الفحوصات القديمة (selftest/metatest/temptest) مش محدّثة وبتحسب على شاشات قديمة.
- الشاشات الجديدة (المراجعة/النشاط) لسه مش مبنية بسبب إيقاف التصميم.
- مفيش اختبار تكامل شامل واحد بيربط كل المسارات.

## المرحلة ١ — شبكة الأمان والاختبارات
| ID | الهدف | التغييرات | الفحوصات | الحالة |
|---|---|---|---|---|
| S-15 | مشغّل اختبارات موحّد لكل الملفات | `scripts/run-tests.py` (يشغّل كل الملفات، نتيجة لكل ملف: ناجح/فاشل/تأكيدات/زمن/كود خروج/أثر على بصمة البيانات، ويكتب results.json وsummary.md) · `scripts/db-snapshot.py` (نسخة بيانات ٥١ جدول وإرجاعها) · عزل كل اختبار: إرجاع البيانات + إعادة تشغيل السيرفر قبل الاختبار | التشغيل الكامل بيتبني الآن — النتيجة الحقيقية بتتسجل لما يخلص | IN PROGRESS |

## قرارات هندسية
| # | القرار | السبب والبدائل المرفوضة |
|---|---|---|
| D-01 | عزل كل اختبار ببيانات محفوظة، مش تشغيل متسلسل على حالة مشتركة | الاختبارات بتعدّل البيانات وبتسيب أثر (لقيت فرد ودفعة وحضور من اختبار مقتول)، فنتيجة أي اختبار بعد التاني مش مضمونة. رفضت التشغيل المتسلسل السريع لأنه مش قابل للتكرار، ورفضت pg_dump لأن نسخة الأدوات ١٤ والسيرفر ١٦. الحل: COPY لكل الجداول + إرجاع قبل كل اختبار + إعادة تشغيل السيرفر (≈٢٢ ثانية لكل اختبار، ≈١٨ دقيقة زيادة في التشغيل الكامل). |
| D-02 | حذف أثر اختبار مقتول من قاعدة الاختبار | الاختبار اللي اتقطع ساب فرد id=2638 «أرشيف تجربة» + دفعة + سطر حضور. اتحذفوا من scout_test بس، بعد التأكد من الاسم والوقت (٠١:٤٤ UTC). العدد رجع ٢٥٨١. مفيش أي سجل حقيقي اتلمس. |
| D-03 | بادئة `public.` في كل استعلام | مسار البحث بقى فاضي في البيئة، فالأسماء غير المؤهلة بترجع «relation does not exist». كل السكربتات بقت بتستخدم `public.` صراحةً. |
