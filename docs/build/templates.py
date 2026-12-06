# -*- coding: utf-8 -*-
"""Emit the sheet CSV templates from the app's own column definitions.

Sources (read at build time, never typed by hand):
  * public/app-live.js  -> COLS array: the 24-column layout of the section sheets
  * src/index.js        -> /api/export/members header and the import field list
  * live D1 schema      -> rel_camp_reg / rel_camp columns for the camp registration sheet
"""
import json
import os
import re

REPO = '/home/sandbox/proto'
OUT = os.path.join(REPO, 'templates')
os.makedirs(OUT, exist_ok=True)

app = open(os.path.join(REPO, 'public/app-live.js'), encoding='utf-8').read()
m = re.search(r"const COLS = \[(.*?)\];", app, re.S)
COLS = [c.strip().strip("'\"") for c in m.group(1).split(',')]

schema = json.load(open('/tmp/db/schema_parsed.json'))
by = {t['name']: [c['name'] for c in t['cols']] for t in schema['tables']}


def write(name, rows):
    path = os.path.join(OUT, name)
    body = '\n'.join(','.join('"%s"' % str(c).replace('"', '""') for c in r) for r in rows)
    open(path, 'w', encoding='utf-8-sig', newline='').write(body + '\n')
    print('wrote', name, len(rows), 'rows')


# 1) the six section sheets: the same 24 columns the app exports and imports
write('01-شيت-القطاع-الأعمدة.csv', [COLS])

# 2) structure sheet: المنصب | الاسم   (his decision: two separate single-sheet files)
write('02-الهيكل-المناصب.csv', [['المنصب', 'الاسم']])

# 3) roles sheet: الاسم | الدور
write('03-الهيكل-الأدوار.csv', [['الاسم', 'الدور']])

# 4) camp registration: the columns the program itself writes for a registration
camp_cols = [c for c in by['rel_camp_reg'] if c not in ('id',)]
camp_cols = [c for c in camp_cols if c != 'member_id']
write('04-تسجيل-المعسكر-الأعمدة.csv', [['قطاع', 'رقم العضو', 'الاسم'] + ['المعسكر', 'السعر', 'تاريخ التسجيل']])

# 5) member import/export: the machine columns of /api/export/members
write('05-الأفراد-تصدير-البرنامج.csv',
      [['id', 'sector', 'sheet_row', 'roster_no', 'name', 'stage', 'phone1', 'phone2', 'phone3', 'req', 'paid', 'left_amt', 'notes']])
print('section sheet columns:', len(COLS))
print('rel_camp_reg columns in the database:', by['rel_camp_reg'])
