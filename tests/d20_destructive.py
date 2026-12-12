#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""D-20: المسارات المدمّرة والحسّاسة — سلوك صح · رفض للطلب الناقص أو غير المصرح · مفيش تغيير حالة عند الرفض."""
import json
import subprocess
import urllib.error
import urllib.request

BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
try:
    LEAD = open('/tmp/tok_lead.txt').read().strip()
except Exception:
    LEAD = ''
URI = open('/tmp/test_uri.txt').read().strip()
R = []


def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d:
        rq.add_header('content-type', 'application/json')
    if tok:
        rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=30) as r:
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


def state():
    return (sql('select count(*) from public.members'),
            sql('select count(*) from public.rel_payment'),
            sql('select count(*) from public.audit'))


before = state()

# ===== المسارات المدمّرة =====
for path, body, name in [
    ('/api/master-pass', {'old': 'x', 'next': 'yyyyyyyy'}, 'master-pass'),
    ('/api/reset/cancel', {'rid': 'nope'}, 'reset/cancel'),
    ('/api/import', {'op': 'apply', 'items': []}, 'import-'),
    ('/api/backup', {}, 'backup'),
]:
    st, j = req('POST', path, body)
    chk('%s مرفوض للزائر' % name, st in (401, 403), '%s %s' % (st, str(j)[:80]))
    if LEAD and name != 'import-':
        st, j = req('POST', path, body, tok=LEAD)
        chk('%s مرفوض للقائد (غير مصرح)' % name, st in (401, 403), '%s %s' % (st, str(j)[:80]))
    elif LEAD:
        # ملاحظة مسجلة: القائد عنده صلاحية edit، و/api/import محتاج edit، يعني القائد بيوصل للمسار.
        # ده سلوك مقصود حاليًا ومحتاج قرار: هل الاستيراد يبقى محتاج صلاحية أعلى؟
        st, j = req('POST', path, body, tok=LEAD)
        chk('import بيوصل للقائد اللي عنده تعديل (ملاحظة مفتوحة)', st == 400, '%s %s' % (st, str(j)[:80]))

st, j = req('POST', '/api/master-pass', {'old': '', 'next': 'yyyyyyyy'}, tok=ADMIN)
chk('master-pass بدون كلمة السر الحالية مرفوض ٤٠٠', st == 400, '%s %s' % (st, str(j)[:90]))
st, j = req('POST', '/api/master-pass', {'old': 'ghalat', 'next': 'yyyyyyyy'}, tok=ADMIN)
chk('master-pass بكلمة سر حالية غلط مرفوض ٤٠١', st == 401, '%s %s' % (st, str(j)[:90]))
st, j = req('POST', '/api/reset/cancel', {'rid': 'nope'}, tok=ADMIN)
chk('reset/cancel لطلب مش موجود ٤٠٤', st == 404, '%s %s' % (st, str(j)[:90]))
st, j = req('POST', '/api/import', {'op': 'apply', 'items': []}, tok=ADMIN)
chk('import من غير تغييرات مرفوض ٤٠٠', st == 400, '%s %s' % (st, str(j)[:90]))

after_rejects = state()
chk('الرفض ماغيّرش البيانات', before == after_rejects, '%s → %s' % (before, after_rejects))
chk('الرفض ماغيّرش عدد سطور التدقيق', before[2] == after_rejects[2], '%s → %s' % (before[2], after_rejects[2]))

# ===== المسارات الحسّاسة =====
for path in ['/api/export/full', '/api/members/csv', '/api/export/csv']:
    st, j = req('GET', path)
    chk('%s مرفوض للزائر' % path, st in (401, 403), st)
st, j = req('GET', '/api/export/full', tok=ADMIN)
ok_full = st == 200 and isinstance(j, dict) and (j.get('members') or j.get('doc'))
chk('التصدير الكامل بيفتح للأدمن وبيرجّع بيانات', ok_full, '%s keys=%s' % (st, list(j)[:6] if isinstance(j, dict) else str(j)[:60]))

audit_before = sql("select count(*) from public.audit where what like 'نسخة احتياطية%'")
st, j = req('POST', '/api/backup', {}, tok=ADMIN)
chk('النسخ الاحتياطي بيفتح للأدمن', st == 200, '%s %s' % (st, str(j)[:90]))
audit_after = sql("select count(*) from public.audit where what like 'نسخة احتياطية%'")
chk('النسخ الاحتياطي بيكتب سطر تدقيق', int(audit_after) > int(audit_before), '%s → %s' % (audit_before, audit_after))

# ===== التشغيلي =====
st, j = req('GET', '/api/health')
chk('/api/health بيفتح', st == 200, st)
st, j = req('GET', '/api/version')
chk('/api/version مش مسار متاح (٤٠٤ زي المتوقع)', st == 404, st)

after = state()
chk('الأفراد والدفعات ما اتغيروش في الآخر', before[:2] == after[:2], '%s → %s' % (before[:2], after[:2]))

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
