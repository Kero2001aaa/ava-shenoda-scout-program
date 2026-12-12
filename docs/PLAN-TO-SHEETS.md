# نشر الخطة على Google Sheets — ٠.٣.٣

الحمولة جاهزة في `docs/PLAN-SHEETS-PAYLOAD.json` (٧٦ خطوة + ورقة ملخص). التنفيذ محتاج ربط حساب Google بتاع Kero (صلاحية Sheets/Drive)، ومحصلش أي تنفيذ على حسابه لحد ما يوافق ويتربط.

## اللي هيتعمل بالظبط (٤ أوامر)
1. `google-sheets create-spreadsheet` باسم **خطة برنامج مجموعة أڤا شنودة — ٧٦ خطوة** → بيرجّع `spreadsheet_id`.
2. `google-sheets add-sheet` باسم «الملخص» (الورقة الأولى بتتسمى «الخطوات» من `update-sheet-properties` أو بتتسمى وقت الإنشاء).
3. `google-sheets write-range` للورقة «الخطوات» من `A1` بقيم `sheets[0].values` (٧٧ صف × ٧ أعمدة).
4. `google-sheets write-range` للورقة «الملخص» من `A1` بقيم `sheets[1].values`.
5. تنسيق بسيط: `format-cells` — سطر العناوين عريض، وتجميد أول صف (`update-sheet-properties` frozen rows = 1).
6. الرابط النهائي: `https://docs.google.com/spreadsheets/d/<spreadsheet_id>`.

## اللي مش هيتعمل
- مفيش أي ملف قديم هيتلمس، ولا مشاركة هتتغير، ولا إيميل هيتبعت، ومفيش أي دفع.
- الملف جديد وملكه لحسابه، ويقدر يشاركه مع مين هو عايز.

## الحمولة
- **الخطوات**: رقم الخطوة · المرحلة · المحطة · العنوان · الحالة (خلص / جزئي / لسه) · الدليل أو الملاحظة · التاريخ.
- **الملخص**: إجمالي ٧٦ · خلصت ٧٤ · جزئية ١ · لسه ١ · النسبة ٩٧.٤٪ · تاريخ آخر تحديث.

## إعادة توليد الحمولة
```
python3 - <<'PY'
import csv, json
rows=[r for r in csv.DictReader(open('docs/PLAN-AUDIT.csv',encoding='utf-8'))]
...
PY
```
(السكربت اللي ولّد الملف موجود في سجل الليدجر D-90.)
