# Testing round handoff (internal)

Branch: `slice2-writes`. Scratch DB: `scout_test` (never the live tables). No deploy, no merge to main.

## Stage status

| stage | state | commit |
|---|---|---|
| 1 roles/permissions | done | `ae77a96` |
| 2 accounts | done | `1ee7d06` |
| 3 members | done | `50e24fa` |
| 4 money | done | `pending commit` |
| 5 camp | done | `pending commit` |
| 6 store/custody | done | `pending commit` |
| 7 attendance/structure/positions | not started | |
| 8 events/badges/freeze/password requests/print templates | not started | |
| 9 reports/export/audit/login log/settings | not started | |
| 10 cross-linking + re-run all | not started | |

## Stage 4 what passed

- payment 300 on a member: receipt, slot 1, `members.p1 = 300`, `rel_payment` row, cash-in row, audit row.
- zero and negative amounts refused (`مبلغ غير صحيح`).
- overpayment without a written reason refused (409), with `over_reason` accepted and logged.
- `/api/pays`, `/api/money`, `/api/cash` open; the receipt appears in the payments screen and in a cash book.
- void of a receipt works and clears the installment slot; unknown receipt -> 404.
- a view-only role is refused the money screen, recording a payment, and purging.
- installment edit from the member screen still works behind the money permission.

## Stage 4 fixed

1. An unknown member key was not refused: with no `real_data` key present the legacy path skipped the existence check and fell through to the cash insert. It now returns 400 `الفرد مش موجود في قايمة الأفراد`.
2. Both `rel_cash` inserts (`recordPayment` and `voidPayment`) used `INSERT ... SELECT` without an `id`, so they threw `null value in column "id" of relation "rel_cash"` (a 500). They now allocate `id` explicitly.

## Stage 4 defect fixed in the same round

Voiding a payment left the money in the cash box. Fixed three ways: `cashLoad` now joins `rel_payment` so every cash line knows its receipt and payment id, `cashSave` writes `payment_id` on every line it inserts, and the void matches its cash line by receipt or by the receipt inside the note, and refuses to reverse twice.

Proof on the scratch db: cash total 4200.00 -> pay 400 -> 4600.00 -> cancel -> 4200.00. Both cash lines of that payment carry `payment_id = 102`, and the payment row is marked voided.

## Stage 5 fixed

A camp payment was never counted as camp money: the camp id in the activities list is text (`camp2027`) while `rel_payment.camp_id` is an integer, so the link was dropped on save and the finance screen counted every camp payment as a general payment. Added `rel_payment.camp_key text` (migration `migrations-stage5.sql`, additive only), write it on save, read it back into `campId`, and the finance screen now counts camp payments. Proven on the scratch db: register -> finance regs 1, pay 900 -> `paid` 900, cancel -> `paid` 0, unregister -> `regs` 0.

Note: a camp that has cases shows `expected = 0` for a member with no case assigned. That is by design (no invented price), not a defect.

## Stage 6 fixed (two defects, one systemic)

1. `env.DB.batch` ran its statements in parallel (`Promise.all` in `server.js`). Any statement that read a row written earlier in the same batch found nothing, so those steps silently did nothing: the cash line after a payment insert, the item delete after the custody unlink. It now runs them one after another in order.
2. Deleting a store item was a silent no-op in tables mode: the API answered `ok` and the item stayed in `lk_item`, because the store save path skipped deletes on purpose while the kv-style store handler is the one that runs. The save now unlinks any custody line and deletes the row.

Proved on the scratch db: add item qty 10 -> take out 4 (qty 6, custody line 4) -> return -> approve (qty back to 10) -> delete -> the row is gone.

## Stage 5 starting notes (camp)

Endpoints and ops already mapped from the source:

- `/api/camp`: `add`, `remove`, `set`, `score`, `push` for the camp itself, plus the case ops `addcase`, `editcase`, `delcase`, `setcase`, `setprice`. `setcase`/`setprice`/`addcase` only work when `kind === "معسكر"`; `setcase` refuses a member who is not registered (`الفرد ده مش مسجل في المعسكر`); `setprice` refuses a negative price.
- `/api/campfin`: camp summary (registered count, expected total, linked payments, paid sum).
- `/api/camptiers?id=camp2027`: per-tier expected money; needs the `paid` permission.
- Camp payment goes through `/api/pay2` with `campId`: it refuses a member who is not registered in that camp, writes a `R#` receipt and a line in the camp cash book.
- `/api/years` op `camp_year` binds the camp to a year; `/api/subs` + `/api/sub` are the yearly subscription side (separate from camp money).

Stage 5 checks to run: register a member, register the same member twice, register an unknown member, set a price, set a case on an unregistered member, pay the camp fee for a registered member, pay for an unregistered one, read `/api/campfin` and `/api/camptiers` before and after, and refuse all of it for a view-only role.

## How to run the harnesses

```
cd /home/sandbox/proto
pkill -f 'node server.js'; sleep 1
(DATABASE_URL="$(cat /tmp/test_uri.txt)" DATA_MODE=tables PORT=3999 node server.js >/tmp/srv.log 2>&1 &)
sleep 6
python3 /tmp/stage2.py a ; python3 /tmp/stage2b.py ; python3 /tmp/stage2c.py ; python3 /tmp/stage2d.py
python3 /tmp/stage3.py ; python3 /tmp/stage3b.py
python3 /tmp/stage4.py
```

Each harness prints PASS/FAIL per check and a summary. One run of a stage takes 60-100 seconds because every request costs 1-2 seconds against the hosted database; split a stage in two if it overruns.

## Stage 7 — الحضور والهيكل والمناصب (خلص)

الحالة: خلصت بالكامل. 38 فحص عدّوا: الحضور، سلسلة الغياب، المناصب، حفظ الهيكل، وقراءة ملف Excel للهيكل.

عيوب اتصلحت في المرحلة دي:
1. تسجيل «تواصل» من سلسلة الغياب كان بيسمح لدور مشاهدة يكتب. اتقفل على صلاحية التعديل.
2. عمود «اتواصل معاه» كان بيرجع فاضي بعد إعادة التحميل في وضع الجداول (التواصل بيتحفظ في جدول التدقيق ومحدش كان بيقراه). بقى بيتقرا.
3. إضافة منصب جديد كانت بتدي id من `Date.now()` أكبر من عمود integer فالصف مكنش بيتحفظ والمنصب يختفي — بقى بياخد أصغر id متاح. وحفظ الهيكل بقى يستبدل أي id أكبر من الحد.
4. أمر `datetime('now')` (صيغة SQLite) في أربع كتابات (انتقال السنة، تعيين منصب، تواصل) كان هيقع على Postgres — اتحول لـ `now()` مع تخصيص id للسجل.
5. رسالة حفظ الهيكل كانت بتقول إن ربط المناصب مش بيتكتب، وده مش صحيح بعد ما المناصب بقت بتتحفظ.

إثبات المناصب: إضافة منصب -> تعيين فرد -> الاسم يظهر -> يفضل بعد إعادة التحميل -> منع تعيينه في منصبين -> إزالة -> تعيين تاني -> حذف. ودور مشاهدة ممنوع يعيّن (403).
إثبات سلسلة الغياب: فرد غاب عن اجتماع -> ظهر في القايمة بعدد غياب 1 -> «اتواصل» فاضي -> تسجيل تواصل -> ظهر بالتاريخ.
إثبات الحضور: تسجيل حضور فرد -> يظهر -> فرد وهمي يرجع في unresolved -> حذف الحضور -> الحذف التاني 404.

### إثبات الهيكل (خلص)
شاشة الهيكل بتعرض نفس المناصب اللي شاشة المناصب بتعرضها. حفظ الهيكل بمسمى جديد -> المسمى رجع بعد إعادة التحميل -> رجعنا الهيكل زي ما كان. عملية غلط -> 400. دور مشاهدة -> 403. قراءة ملف Excel حقيقي -> رجّع صفوفه (3 صفوف). ملف مش Excel -> 400.

## الخطوة الجاية: المرحلة 8 — الأحداث والشارات والتجميد وطلبات كلمة السر وقوالب الطباعة

## فحص الذرّية (الدفعة بتتحفظ كلها أو مفيش حاجة منها)

**اللي كان:** `DB.batch` في `server.js` كان بينفّذ الأوامر واحد ورا التاني على اتصالات مختلفة من الـ pool، كل أمر لوحده (autocommit). يعني لو الأمر الرابع فشل، التلاتة اللي قبله خلاص اتحفظوا. ده نفس أصل العيب اللي ظهر في سطر الخزنة الضايع، بس على مستوى الحفظ كله.

**اللي بقى:**
1. `DB.batch` بقى معاملة واحدة على اتصال واحد (BEGIN … COMMIT، وROLLBACK لو أي أمر فشل، والغلط بيطلع للطلب).
2. `docSave` في وضع الجداول بقى بيلفّ `tblDocSave` كله في معاملة واحدة، فحفظ المستند (دفعة + سطر خزنة + رصيد + حضور) يا كله يتحفظ يا مفيش حاجة.
3. مسارات الفلوس (`/api/pay`, `/api/pay2`, `/api/cash`) بتتنفذ هي كلها جوه معاملة واحدة (`env.__withTx`).
4. لو أي أمر فشل جوه معاملة، المعاملة ماتتحفظش حتى لو حد فوق سابه وعدّى (زي سجل التعديلات): `tx.failed` بيتسجل و`withTx` بيرمي الغلط بدل ما يعمل COMMIT على معاملة ملغية.
5. الكتابات اللي كانت بتتبلع بصمت (`tblDocSave`, `storeItemsSave`, `storeMovesSave`, `cashSave`, وسطور الخزنة في `pay2`) بقت بترمي الغلط، فالطلب يقول فشل بدل «تم».
6. لو المعاملة اترجعت، مفاتيح الـ KV اللي اتكتبت جواها بتتشال من الذاكرة (`CACHE.delete`) عشان القراءة اللي بعدها ماتجيبش قيمة اترجعت.

**الإثبات على scout_test (18 فحص، كلهم نجحوا):**
- دفعة عادية ناجحة، بعدين نفس الدفعة مع فشل مُفتعل في سطر الخزنة → الطلب رجّع خطأ، ومفيش صف دفعة، ومفيش سطر خزنة، وإجمالي الخزنة زي ما هو، ورصيد الفرد زي ما هو، ومفيش قسط اتسجل.
- إلغاء دفعة مع فشل مُفتعل في سطر الخزنة العكسي → الطلب رجّع خطأ، والدفعة لسه مش ملغية، والرصيد لسه محسوب، ومفيش سطر عكسي.
- نفس الدفعة والإلغاء من غير فشل مُفتعل → ناجحين، وبيسيبوا صف واحد بالظبط.
- صرف من المخزن مع فشل مُفتعل في سطر العهدة → الطلب رجّع خطأ، وكمية الصنف زي ما هي (10.00)، ومفيش سطر عهدة.
- سبب الفشل المُفتعل: trigger مؤقت على `rel_cash` / `rel_custody` / `audit` بيرمي استثناء، واتشال بعد كل فحص.

**ملاحظة على هارنس المرحلة 4:** `stage4.py` بقى فيه 9 فحوصات فاشلة بسبب حالة الاختبار نفسها مش الكود: بيستنى 400 والتطبيق بيرجّع 409 لدفعة أكبر من الباقي، وبيستنى فرد جديد على حالة نضيفة والقاعدة فيها صفوف من تشغيلات سابقة. أعدت تشغيله بعد ما شلت تعديلاتي مؤقتاً (`git stash`) وطلع نفس الـ 9 فشولات بالظبط، فمفيش انحدار من شغل الذرّية. الهارنس محتاج يتظبط في المرحلة 10.

## Stage 8 — الفعاليات والشارات والتجميد وطلبات كلمة السر وقوالب الطباعة (خلص)

**50 فحص، كلهم نجحوا على scout_test.**

- **التجميد** (14 فحص): الشاشة بتفتح، تجميد فرد، منع التجميد المكرر، منع التجميد من غير هدف، الظهور بعد إعادة التحميل، فك التجميد، فك تجميد مش موجود 404، تجميد شريحة (bulk)، فك الدفعة (unbatch)، عملية غير معروفة 400، ودور مشاهدة ممنوع (403).
- **الشارات** (12 فحص): الشاشة، إضافة شارة للكتالوج، منع التكرار، منع الاسم الفاضي، منح شارة لفرد، ظهورها بعد إعادة التحميل، منع حذف شارة ممنوحة، منح لفرد مش موجود 404، حذف المنح، حذف الشارة بعد كده، ودور مشاهدة ممنوع.
- **الفعاليات + القوالب** (13 فحص): معسكر الموسم ظاهر، إضافة فعالية، تعديل، تسجيل فرد، إلغاء تسجيل، حذف، وكل خطوة بتفضل بعد إعادة التحميل. ودور من غير صلاحية الفلوس ممنوع يفتح الفعاليات (403). والقوالب: رفع قالب، قراءة الحقول من الملف ({{name}} و{{sector}})، حذف.
- **طلبات كلمة السر** (12 فحص): طلب من شاشة الدخول، ظهوره للإدارة، إصدار كلمة سر مؤقتة، الدخول بيها، رفض كلمة سر أقل من ٨ حروف، تغيير كلمة السر، الدخول بالجديدة، وقف القديمة، ومنع إعادة استخدام المؤقتة. ودور من غير صلاحية «كلمة سر مؤقتة» ممنوع (403)، وشاشة الموافقات ممنوعة لدور من غير صلاحية الحسابات (403).
- **عيب اتصلح:** شاشة الفعاليات كانت بترجع فاضية بعد أي إعادة تحميل — الكتابة كانت بتروح مكان والقراءة من مكان تاني، فمعسكر الموسم كان بيختفي من الشاشة خالص. اتصلح: القراءة بقت من نفس المخزن، والقايمة الفاضية بقت تعيد تهيئة معسكر الموسم بدل ما تفضل فاضية.
- ملاحظة سلوك مقصود: طلب كلمة سر لمستخدم مش موجود بيرجع رسالة عامة «مش قادر أتأكد» بدل ما يقول إن المستخدم مش موجود (منع تخمين الأسماء). مش عيب.
- ملاحظة صلاحيات: شاشة الفعاليات مربوطة بصلاحية الفلوس، فدور من غيرها مايفتحهاش (قراءة أو كتابة). ده متسق مع شاشة مالية المعسكر.

## الخطوة الجاية: المرحلة 9 — التقارير والتصدير وسجل التعديلات وسجل الدخول والإعدادات

## Stage 9 — التقارير والتصدير وسجل التعديلات وسجل الدخول والإعدادات (خلص)

**42 فحص، كلهم نجحوا على scout_test.**

- **التقارير** (4): الشاشة بتفتح وترجع عدد، تقبل مدى تاريخ، مدى غلط مايكسرهاش.
- **سجل التعديلات** (9): بيفتح للأدمن (300 صف)، بيحترم limit، فلترة بالشخص والتاريخ (وبتضيّق فعلاً على الشخص ده)، فلترة بالإجراء، بحث نصي، ودور من غير صلاحية الحسابات ممنوع (403).
- **سجل الدخول** (4): بيفتح للأدمن، بيحترم limit، فلترة بالنتيجة، ودور من غير الصلاحية ممنوع.
- **الإعدادات والقواعد** (18): الإعدادات بتفتح بالأدوار، عملية غلط 400، دور مشاهدة ممنوع يكتب، حفظ سعر الاشتراك بيثبت بعد إعادة التحميل وبيتسجل في سجل التعديلات، سعر سالب مرفوض، حفظ خريطة الصلاحيات للأدمن شغال، تغيير قاعدة بيثبت ويرجع، قيمة سالبة مرفوضة، ودور مشاهدة ممنوع (403).
- **التصدير** (7): تصدير الأفراد (CSV بمرفق)، تصدير الدفعات، ملف المرجع.

مفيش عيب اتكشف في المرحلة دي — كل المسارات ردّت صح من أول مرة، والفشلين اللي ظهروا في أول تشغيل كانوا غلط في الاختبار نفسه (روابط فيها عربي مش متشفّرة)، واتأكدوا بعد التشفير.



## Stage 10 — الربط بين الشاشات (شغال، لسه فاضل إعادة تشغيل المراحل 1-9)

**23 فحص على scout_test، 21 نجحوا و2 فشلوا في حاجة الشاشة مش بتعرضها أصلاً (تفصيل تحت).**

الهارنس اتقسم نصين عشان كل جزء يخلص في وقته: `s10a.py` (الفرد + القايمة + الكارت + الدفع + التقرير) و`s10c.py` (المنصب + الشارة + العهدة + الحضور + التنضيف). الاتنين بيقروا نفس الفرد من `/tmp/s10state.json`.

- **الفرد الجديد → قايمة الأفراد → الكارت** (3): الفرد بيتعمل، بيظهر في `/api/members` بنفس الـ id والاسم (القايمة بتربط بالكارت عن طريق `#/card?id=` مش بالمفتاح المركّب)، وشاشة الكارت نفسها (`/api/card?id=`) بتفتح نفس الفرد.
- **الدفع → كل حتة** (6): الدفعة اتقبلت بإيصال، الخزنة زادت 400 بالظبط (9744 → 10144)، الدفعة ظهرت في قايمة الدفعات، ظهرت في كارت الفرد، ظهرت في شاشة الكارت، والقايمة عرضت «مدفوع 400»، والتقرير شافها.
- **المنصب → شاشة الهيكل** (2): تعيين الفرد على منصب ظهر في `/api/structure` بنفس مفتاح الفرد واسمه.
- **الشارة → قايمة الشارات** (2): منح شارة ظهر في قايمة الشارات على نفس مفتاح الفرد.
- **العهدة → المخزن** (3): صنف بـ 5 اترصد 3 بعد تسليم 2، وصف العهدة مربوط باسم الفرد، والصنف اتحذف في التنضيف.
- **الحضور → شاشة الحضور** (2): تسجيل حضور رجع `marked:1` وظهر على مفتاح الفرد.
- **التنضيف** (1): الدفعة اتلغت ورجعت الخزنة، وكل صفوف الاختبار (فرد، دفعات، حضور، عهدة، مناصب، شارات) اتشالت من scout_test.
- **الفشلين:** فحص «الكارت بيعرض العهدة» و«الكارت بيعرض الحضور». `/api/card` بيرجّع `member, family, money, pays, paySum, camp, att, audit` — مفيش قسم عهدة ولا شارات في الكارت أصلاً، والحضور بيرجع `att: null` بعد ما الهارنس مسح الحضور في التنضيف. يعني الفحصين كانوا بيسألوا عن حاجة الشاشة مش بتعرضها، مش عيب في الكتابة. القرار المتبقي: لو عايزين العهدة والشارات تبان جوه كارت الفرد كمان، ده شغل إضافة جديدة في المرحلة الجاية.
- **درس من التشغيل:** `/api/member/add` بيرفض أي اسم فيه أرقام («الاسم مش فيه أرقام»)، فأسماء الاختبار لازم حروف عربي بس؛ والتمييز بين التشغيلات يبقى في اسم الصنف/المنصب/الشارة مش في اسم الفرد. وكمان لازم نمسك أول صنف بنفس الاسم من رد `item.add` نفسه، مش من القايمة كلها، وإلا هارنس جديد ياخد صنف قديم متبقي.

## الخطوة الجاية: إعادة تشغيل هارنسات المراحل 1-9 على نفس الفرع للتأكد إن مفيش انحدار، وتظبيط `stage4.py` على الحالة الحالية

## إعادة تشغيل المراحل 1-9 — الجولة الأولى (متوقفة على تنضيف scout_test)

**اللي اتعمل:** إعادة تشغيل هارنسات المراحل على scout_test، و`stage4.py` اتظبط.

**`stage4.py` (المال) — من 17/26 لـ 22/26.** التعديلات في الهارنس نفسه:
- الدفع الزيادة بقى متوقع صح: التطبيق بيرجّع **409** مع `need_over_reason` مش 400، وبعد كتابة السبب بيقبل. الفحص القديم كان بيعتبر ده فشل.
- اسم الفرد وتليفونه بقوا متغيّرين في كل تشغيل (الاسم من قايمة أسماء عربي، والتليفون عشوائي) عشان `member/add` مايرجّعش فرد قديم.
- `flush_sql` بقى بيشغّل `psql` لكل استعلام لوحده. قبل كده كان بيشغّلهم كلهم في نداء واحد ويقرأ السطور بالترتيب، فأي استعلام بيرجع صفر صفوف كان بيزحّط كل اللي بعده ويخلي النتائج تبان غلط.
- فحص سجل التعديلات بقى مفلتر بـ `member_id` بدل الاسم.

**الأربعة الفاضلين في stage4 مش عيب في التطبيق:** الهارنس بيقرأ فرد بالـ id اللي رجع من `member/add`، والـ id ده على scout_test بيتعارض مع صفوف قديمة (تخصيص الـ id بيعيد استخدام `max(id)+1` بعد ما التشغيلات السابقة مسحت أعلى الأفراد، فصفوف `audit` القديمة بتلزق في الفرد الجديد). اتأكدت إن مسار الفلوس نفسه سليم بفحص مباشر: فرد جديد، دفعة 300 ← `p1 = 300.00`، صف واحد في `rel_payment`، وكارت الفرد بيوري `paid 300 / left 700`. وكمان واحد من الأربعة مجرد توقّع فورمات: `to_char(0)` بيرجّع `.00` مش `0.00`.

**سبب توقف إعادة التشغيل:** scout_test متراكم عليه مخلفات من كل الجولات (أرقام قومية مستخدمة في الحسابات، صفوف حضور ودفعات زيادة، أفراد محذوفة وأعلى ids بيعاد استخدامها)، فهارنسات المراحل 2 و7 بترجع فشولات سببها الحالة مش الكود. مثال: `stage2c` بيرفض التسجيل لأن الرقم القومي «مقدم بالفعل»، و`s7c` بيعدّ صفوف حضور قديمة.

**الخطوة الجاية:** إعادة بناء scout_test من `schema-27.sql` + السيد، بعدين تشغيل الهارنسات بالترتيب 1 → 10 على قاعدة نضيفة، وتسجيل النتيجة في نفس الملف ده.

## إعادة تشغيل المراحل 1-10 بعد التنضيف — الأرقام

**تنضيف scout_test:** اتمسح كل الأفراد والحسابات والحضور والدفعات والعهد والشارات الصناعية المتراكمة (13 فرد، 26 دفعة، 31 صف خزنة، 93 صف سجل، 13 حساب). القاعدة بعد التنضيف: 7 أفراد، 7 حسابات، 7 دفعات، 0 حضور، 4 أصناف، 1 منصب، 1 شارة.

**الهارنسات اتظبطت** (كلها كانت بتقيس غلط مش بتكشف عيب في الكود):
- **`stage4.py` (المال): 26/26.** تلات تعديلات: الدفع الزيادة بقى متوقع 409 مع `need_over_reason`، و`sqlchk` بقى بينفّذ الاستعلام في لحظته بدل ما يأجّله لآخر التشغيل (كان بيقرأ الحالة بعد الإلغاء فيطلع صفر)، والفلترة بقت بـ `member_id` بدل الاسم، والاسم/التليفون/الرقم القومي بقوا متغيّرين كل تشغيل.
- **`stage3b.py` (الأفراد): 9/9.** نفس إصلاح التوقيت (`sqlchk` فوري)، واسم فريد كل تشغيل، وتوقّع فورمات `to_char(0)` = `.00`.
- **`stage2b.py` (الحسابات):** الرقم القومي بقى مبني من تاريخ الميلاد صح بدل توليد كان بيطلع شهر غلط.

**النتايج بعد التنضيف:**
| الهارنس | النتيجة |
| --- | --- |
| stage2c (الحسابات: تسجيل/موافقة/رفض) | عدّى، مفيش فشل |
| stage3b (الأفراد) | 9/9 |
| stage4 (المال) | 26/26 |
| stage5b | 10/10 |
| stage5c | 8/8 |
| s7c (الحضور) | 8/8 |
| s7d | 10/10 |
| s9b | 8/8 |
| s9c | 7/7 |
| s9d | 7/7 |
| s10a (الربط) | 11/11 |
| s10c (الربط) | 10/12 |

**الفشلين في s10c حقيقيين ويحتاجوا قرار من كيرو:** شاشة كارت الفرد مابتوريش العهدة ولا الشارات (مفيش قسم ليهم في `/api/card` أصلاً)، والحضور المسجّل باسم فعالية حر مش بيظهر في الكارت (`att` بيرجع فاضي) — الحضور اللي بيربط بالكارت هو اللي على اجتماعات معرّفة.

**اللي لسه محتاج تشغيل:** stage1 (مصفوفة الصلاحيات، بطيء)، stage2 (55 فحص، عدّى 27 في نافذة واحدة من غير أي فشل)، stage2b، stage3، stage4b، stage5a، stage6، s7a، s7b، s8a، s8d (10 من 13 من غير فشل)، s9a، atomic، atomic2.

## Stage 1 — مصفوفة الصلاحيات بالتقسيم على الأدوار

الهارنس `tests/stage1.py` بياخد الدور كوسيط (`python3 tests/stage1.py r1`) وبيشغّل مصفوفة 22 مسار قراءة + كتابة للدور ده، فبقى يخلص في نافذة واحدة بدل ما يتقطع.

| الدور | المسارات اللي اتفحصت | عدم تطابق |
| --- | --- | --- |
| r1 (أدمن) | 22 | 0 |
| r2 (تعديل + فلوس، من غير حسابات) | 21 | 0 |
| r3 (مشاهدة بس) | 22 | 0 |

**إصلاح في الهارنس:** كان بيعامل `/api/audit` كأنه صلاحية «view» عادية، والتطبيق بيعتمد على صلاحية `audit` مستقلة (الأدمن بيدخل من غيرها). بعد التصحيح: r1 = 200، r2 و r3 = 403 — وده سلوك التطبيق الصح.

## الهارنسات اتنقلت للريبو

كل الهارنسات بقت في `tests/` في الفرع مع `tests/README.md` (طريقة التشغيل، قاعدة البيانات الصناعية، والقواعد اللي الهارنسات ماشية عليها)، و`tests/runbatch.sh` بيشغّل مجموعة ورا بعض، و`tests/clean_test.sql` بينضّف مخلفات التشغيلات.

## إعادة التشغيل — الدفعة التانية

| الهارنس | النتيجة | ملاحظة |
| --- | --- | --- |
| atomic (ذرّية الدفع/الإلغاء) | 17/17 | |
| atomic2 (ذرّية العهدة/المخزون) | 9/9 | |
| stage4b | 9/9 | الخزنة رجعت لنفس الرقم بعد الإلغاء |
| stage5b | 10/10 | |
| stage5c | 8/8 | |
| stage6 | 24/27 | اتقطع بنافذة الوقت، صفر فشل |
| s7b | 20/23 | اتقطع بنافذة الوقت، صفر فشل |
| s8c | 13/13 | |
| s8d | 11/12 → اتظبط | الفحص كان بيعتبر الرد العام لحساب مش موجود فشل؛ التطبيق بيرد 200 بـ «لا أستطيع التأكيد» عن قصد (منع تخمين الأسماء) |
| s9a | 22/22 | الفشلين الأولانيين كانوا عربي مش متشفّر في رابط الاختبار |
| s9b / s9c / s9d | 8/8 · 7/7 · 7/7 | |
| s10a | 11/11 | |
| s10c | 10/12 | الفشلين حقيقيين: الكارت مافيهوش عهدة/شارات، والحضور باسم فعالية حر مش بيظهر فيه |

**اللي لسه:** stage2 (55 فحص، محتاج تقسيم زي stage1)، stage2b، stage3، stage5a، s8a، وباقي فحوصات stage6 و s7b اللي اتقطعت بنافذة الوقت. قاعدة البيانات بطيئة (Neon، 1-2 ثانية للطلب) فالهارنس اللي فوق 20 فحص محتاج تقسيم على أكتر من نداء.

## إصلاح مالية المعسكر في وضع الجداول (كان عيب حقيقي)

**العَرَض:** `stage5.py` كان 20/22 — «مالية المعسكر بتوري الفرد المسجل» و«بتوري الدفعة» فاشلين، وشاشة المعسكر نفسها بتأكد التسجيل.

**السبب (اتأكد من الكود وقاعدة البيانات):**
1. مسار `/api/campfin` القديم (مستند الـ KV) كان بيتنفّذ قبل مسار الجداول، فشاشة المالية كانت بتقرأ من المخزن القديم حتى مع `DATA_MODE=tables`. الدليل: الرد كان بيرجّع معرّف `camp2027` وسعر من الـ KV، واللي في جدول `rel_camp` معرّف `1`.
2. مسار الجداول نفسه كان فيه استعلامات مكسورة في Postgres: `voided = 0` على عمود نصي (`text`)، والدفعات المربوطة بالمعسكر بتتخزن في `rel_payment.camp_key = 'camp2027'` مش في `camp_id`، فكان بيرجّع صفر تسجيلات وصفر دفعات (وبعد أول تصحيح بقى 500 بسبب ترتيب البارامترات).
3. مسار الجداول ماكانش بيرجّع صفوف الأفراد ولا الإيصالات، فالشاشة مكانتش تقدر تعرض مين مسجل.

**الإصلاح (في `src/index.js`):**
- مسار الـ KV بقى بيتخطّى `/api/campfin` لما يكون وضع الجداول شغال.
- مسار الجداول بقى: التسجيلات من `rel_camp_reg`، والدفعات من `camp_id` **أو** `camp_key`، والفلترة `COALESCE(voided,'0') NOT IN ('1','true','t')`.
- الرد بقى فيه `members` (مفتاح الفرد واسمه والمطلوب والمدفوع والباقي) و`payments` (الإيصال والمبلغ والفرد والتاريخ) و`src: "tables"`، والمعرّف اللي بيتعرض هو `kid` بتاع المعسكر عشان يطابق شاشة المعسكر.

**النتيجة:** `stage5.py` بقى **22/22**.
