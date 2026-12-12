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

## الخطوة ١.١ — الأساس الحقيقي للاختبارات (مقفول)

| البند | الرقم |
|---|---|
| ملفات الاختبار | 47 |
| ناجح | 31 |
| فاشل | 14 |
| ملفات من غير أي تأكيد | 2 (stage1 · stage1b — سكربتات قديمة مش بتطبع PASS/FAIL) |
| إجمالي التأكيدات | 682 ناجح / 767 فاشل |
| زمن الاختبارات نفسه | 59.7 دقيقة |
| العزل | إرجاع بيانات ٥١ جدول + إعادة تشغيل السيرفر قبل كل اختبار (≈١٧ ثانية لكل اختبار) |

### جدول النتائج الكامل

| # | الملف | الحالة | ناجح | فاشل | الزمن (ث) |
|---|---|---|---|---|---|
| 1 | act_modules.py | PASS | 21 | 0 | 99.0 |
| 2 | act_modules_cycle.py | PASS | 5 | 0 | 91.1 |
| 3 | activity_entity.py | PASS | 20 | 0 | 93.4 |
| 4 | archtest.py | FAIL | 21 | 2 | 40.5 |
| 5 | atomic.py | PASS | 17 | 0 | 105.6 |
| 6 | atomic2.py | PASS | 9 | 0 | 52.2 |
| 7 | attendance_invariants.py | PASS | 18 | 0 | 81.8 |
| 8 | badges_engine.py | PASS | 19 | 0 | 103.5 |
| 9 | camp_custody.py | FAIL | 0 | 1 | 4.4 |
| 10 | fee_exempt.py | PASS | 14 | 0 | 39.8 |
| 11 | fee_rollover.py | PASS | 11 | 0 | 50.6 |
| 12 | ledger_invariants.py | FAIL | 1 | 3 | 11.6 |
| 13 | ledger_money.py | PASS | 19 | 0 | 57.2 |
| 14 | metatest.py | PASS | 13 | 0 | 55.8 |
| 15 | s10a.py | FAIL | 9 | 2 | 48.5 |
| 16 | s10c.py | FAIL | 1 | 11 | 84.5 |
| 17 | s7a.py | FAIL | 14 | 6 | 92.0 |
| 18 | s7b.py | PASS | 22 | 0 | 143.4 |
| 19 | s7c.py | FAIL | 3 | 5 | 41.8 |
| 20 | s7d.py | PASS | 10 | 0 | 53.4 |
| 21 | s8a.py | PASS | 26 | 0 | 120.4 |
| 22 | s8c.py | PASS | 13 | 0 | 71.1 |
| 23 | s8d.py | PASS | 12 | 0 | 98.8 |
| 24 | s9a.py | PASS | 22 | 0 | 83.8 |
| 25 | s9b.py | PASS | 8 | 0 | 14.0 |
| 26 | s9c.py | PASS | 7 | 0 | 21.4 |
| 27 | s9d.py | PASS | 7 | 0 | 21.9 |
| 28 | stage1.py | NO-ASSERTIONS | 0 | 0 | 127.3 |
| 29 | stage1b.py | NO-ASSERTIONS | 0 | 0 | 42.3 |
| 30 | stage2.py | PASS | 30 | 0 | 148.1 |
| 31 | stage2a1.py | PASS | 21 | 0 | 66.5 |
| 32 | stage2a2.py | PASS | 11 | 0 | 102.3 |
| 33 | stage2b.py | FAIL | 31 | 15 | 131.4 |
| 34 | stage2b2.py | FAIL | 50 | 8 | 110.6 |
| 35 | stage2c.py | FAIL | 13 | 13 | 69.6 |
| 36 | stage2d.py | FAIL | 5 | 6 | 45.8 |
| 37 | stage3.py | FAIL | 31 | 5 | 151.1 |
| 38 | stage3b.py | PASS | 9 | 0 | 29.2 |
| 39 | stage4.py | FAIL | 22 | 4 | 120.9 |
| 40 | stage4b.py | PASS | 9 | 0 | 36.3 |
| 41 | stage5.py | PASS | 26 | 0 | 151.7 |
| 42 | stage5b.py | PASS | 10 | 0 | 64.8 |
| 43 | stage5c.py | PASS | 8 | 0 | 26.4 |
| 44 | stage6.py | FAIL | 22 | 4 | 93.0 |
| 45 | status_switches.py | PASS | 7 | 0 | 91.6 |
| 46 | store_custody.py | PASS | 28 | 0 | 134.7 |
| 47 | temptest.py | PASS | 7 | 0 | 59.1 |

### تصنيف الفشل (١٤ ملف)

| الملف | ناجح/فاشل | التصنيف والسبب |
|---|---|---|
| archtest.py | 21/2 | قيد التحقيق — التصدير ناقصه سطر حضور واسم في att.csv |
| camp_custody.py | 0/1 | اختبار بيعتمد على بيانات مش موجودة — بيدور على دفتر camp2027 |
| ledger_invariants.py | 1/3 | اختبار قديم — مسار تسجيل الدفعة بيرجع 404 |
| s10a.py | 9/2 | قيد التحقيق — الفرد الجديد مش ظاهر في القايمة (احتمال ترقيم صفحات) |
| s10c.py | 1/11 | اختبار قديم — إسناد وظيفة بيرجع 404 |
| s7a.py | 14/6 | اختبار قديم — شكل رد سلسلة الغياب اتغير (total=None) |
| s7c.py | 3/5 | اختبار قديم — نفس سبب s7a |
| stage2b.py | 31/15 | قيد التحقيق — كلمة السر القديمة بترجع 401 بعد التغيير |
| stage2b2.py | 50/8 | بيانات اختبار قديمة — تسجيل بمرحلة مش من القطاع بقى مرفوض 400 |
| stage2c.py | 13/13 | بيانات اختبار قديمة — نفس سبب stage2b2 |
| stage2d.py | 5/6 | بيانات اختبار قديمة — نفس سبب stage2b2 |
| stage3.py | 31/5 | عيب حقيقي محتمل — إنشاء فرد بمرحلة من قطاع تاني نجح (200) بدل ما يترفض |
| stage4.py | 22/4 | قيد التحقيق — عدد سطور التدقيق للدفعة ٤ بدل ١ |
| stage6.py | 22/4 | اختبار قديم — بيرفض بكود 409 بدل 400 |

ملاحظة أمانة: في التشغيل الأول ظهرت ٥ حالات فشل زيادة كانت بسبب إني شغّلت مشغّلين في نفس الوقت (EADDRINUSE) — أعدت تشغيل الـ١٨ ملف الفاشل كله في تمريرة نضيفة بسيرفر واحد، والنتيجة فوق هي الأحدث لكل ملف.

### الخطوة ١.١.٢ — خريطة التغطية

- المصدر: ٧٨ مسار في `src/index.js` مقابل ٤٧ ملف اختبار.
- مسارات ليها اختبار: **٥٦ من ٧٨**.
- مسارات من غير أي اختبار: **٢٢** — منها إداري/تشغيلي (health · backup · import · setup · build · selftest · migrate21) ومنها وظيفي مستحق (family · subs · year · visit · alarms · approvers · graph · verify/status · pass · master-pass · reset/cancel · sectors-public · doc/seed · first-run · wa/inbound).
- التفاصيل الكاملة مسار بمسار في `docs/COVERAGE.md`.

### تحليل الفشل

- `docs/FAILURES.md`: الـ١٤ ملف الفاشل، لكل واحد أقوى تأكيد فاشل بالرد الفعلي + القراءة الأولى للسبب + التصنيف.
- التصنيف: ٦ قيد التحقيق (احتمال عيب حقيقي: stage3 · stage2b · stage4 · stage6 · archtest · s10a) · ٤ اختبار قديم (s10c · s7a · s7c · ledger_invariants) · ٣ بيانات اختبار قديمة (stage2b2 · stage2c · stage2d) · ١ بيانات ناقصة (camp_custody).
- مفيش أي تصليح اتعمل قبل تأكيد السبب من الكود.
