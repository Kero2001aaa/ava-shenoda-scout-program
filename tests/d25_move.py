#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""D-25: مسار نقل القطاع — نقل سليم · مرحلة مش من القطاع · قطاع مش موجود · بدون صلاحية · باقي البيانات زي ما هي."""
import json
import random
import subprocess
import time
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
URI = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
R = []


def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d:
        rq.add_header('content-type', 'application/json')
    if tok:
        rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            raw = r.read().decode()
            try:
                return r.status, json.loads(raw)
            except Exception:
                return r.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw[:200]


def chk(n, c, d=''):
    R.append((n, bool(c), d))
    print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)


def sql(q):
    r = subprocess.run(['psql', URI, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip()


SFX = str(int(time.time()))[-6:]
st, j = req('POST', '/api/member/add', {'name': random.choice(['مينا', 'بطرس', 'كيرلس']) + ' ' + random.choice(['سمير', 'رزق']),
                                        'sector': 'كشافة', 'stage': 'أولى إعدادي', 'birth': '2012-05-04',
                                        'gender': 'Male', 'phone1': '014' + SFX + '11', 'school': 'ناصر',
                                        'notes': 'ملاحظة أصلية'}, tok=ADMIN)
mid = (j or {}).get('id') if isinstance(j, dict) else None
mkey = (j or {}).get('key') if isinstance(j, dict) else None
chk('فرد الفحص اتعمل', st == 200 and mid, '%s %s' % (st, str(j)[:100]))

before = sql("select coalesce(name,'')||'|'||coalesce(phone1,'')||'|'||coalesce(notes,'') from public.members where id=%s" % mid)

# ١) بدون تسجيل دخول
st, j = req('POST', '/api/member/move', {'id': mid, 'sector': 'أشبال', 'stage': 'خامسة ابتدائي'})
chk('النقل مرفوض للزائر', st in (401, 403), st)

# ٢) مرحلة مش من القطاع الجديد
st, j = req('POST', '/api/member/move', {'id': mid, 'sector': 'أشبال', 'stage': 'ثالثة إعدادي'}, tok=ADMIN)
chk('مرحلة مش من القطاع الجديد مرفوضة ٤٠٠', st == 400, '%s %s' % (st, str(j)[:110]))
chk('الرفض ماغيّرش القطاع', sql('select sector from public.members where id=%s' % mid) == 'كشافة', sql('select sector from public.members where id=%s' % mid))

# ٣) قطاع مش موجود
st, j = req('POST', '/api/member/move', {'id': mid, 'sector': 'قطاع وهمي', 'stage': 'أولى'}, tok=ADMIN)
chk('قطاع مش موجود مرفوض ٤٠٠', st == 400, '%s %s' % (st, str(j)[:110]))

# ٤) فرد مش موجود
st, j = req('POST', '/api/member/move', {'id': 99999999, 'sector': 'أشبال', 'stage': 'خامسة ابتدائي'}, tok=ADMIN)
chk('فرد مش موجود مرفوض ٤٠٤', st == 404, st)

# ٥) نقل سليم
a0 = sql("select count(*) from public.audit where what='نقل قطاع'")
st, j = req('POST', '/api/member/move', {'id': mid, 'sector': 'أشبال', 'stage': 'خامسة ابتدائي', 'reason': 'تقدم سن'}, tok=ADMIN)
chk('النقل السليم بينجح', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:110]))
got = sql("select coalesce(sector,'')||'|'||coalesce(stage,'') from public.members where id=%s" % mid)
chk('القطاع والمرحلة اتغيروا', got == 'أشبال|خامسة ابتدائي', got)
after = sql("select coalesce(name,'')||'|'||coalesce(phone1,'')||'|'||coalesce(notes,'') from public.members where id=%s" % mid)
chk('باقي بيانات الفرد زي ما هي', before == after, '%s → %s' % (before, after))
a1 = sql("select count(*) from public.audit where what='نقل قطاع'")
chk('النقل كتب سطر تدقيق', int(a1) == int(a0) + 1, '%s → %s' % (a0, a1))
det = sql("select coalesce(field,'')||' · '||coalesce(note,'') from public.audit where what='نقل قطاع' order by id desc limit 1")
chk('سطر التدقيق فيه من قطاع لإيه والمرحلة والسبب', ('كشافة' in det and 'أشبال' in det and 'تقدم سن' in det), det[:110])

# ٦) الاستيراد بيستخدم نفس المسار (D-23)
# ٦) الاستيراد بيستخدم نفس مسار النقل (D-23 + D-25)
st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': mkey, 'field': 's', 'value': 'كشافة'},
                                                             {'key': mkey, 'field': 'st', 'value': 'أولى إعدادي'}]}, tok=ADMIN)
chk('الاستيراد بينقل القطاع', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:110]))
got2 = sql("select coalesce(sector,'')||'|'||coalesce(stage,'') from public.members where id=%s" % mid)
chk('الاستيراد غيّر القطاع والمرحلة فعلًا', got2 == 'كشافة|أولى إعدادي', got2)
a2 = sql("select count(*) from public.audit where what='نقل قطاع'")
chk('الاستيراد كتب سطر نقل', int(a2) == int(a1) + 1, '%s → %s' % (a1, a2))
st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': mkey, 'field': 's', 'value': 'أشبال'},
                                                             {'key': mkey, 'field': 'st', 'value': 'ثالثة إعدادي'}]}, tok=ADMIN)
chk('استيراد بمرحلة مش من القطاع الجديد يترفض', st == 400, '%s %s' % (st, str(j)[:110]))
got3 = sql("select coalesce(sector,'')||'|'||coalesce(stage,'') from public.members where id=%s" % mid)
chk('الرفض ماغيّرش القطاع ولا المرحلة', got3 == 'كشافة|أولى إعدادي', got3)

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
