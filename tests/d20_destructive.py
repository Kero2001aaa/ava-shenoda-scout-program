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
        # D-21: الاستيراد بقى محتاج صلاحية الحسابات، فالقائد (اللي عنده تعديل بس) بيترفض
        st, j = req('POST', path, body, tok=LEAD)
        chk('import مرفوض للقائد بعد D-21', st == 403, '%s %s' % (st, str(j)[:80]))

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

# ===== D-21: الاستيراد مقفول على صلاحية الحسابات + مفيش كتابة قبل التأكيد =====
if LEAD:
    st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': 'كشافة|353', 'field': 'nt', 'value': 'x'}]}, tok=LEAD)
    chk('D-21: الاستيراد مرفوض للقائد اللي عنده تعديل بس', st == 403, '%s %s' % (st, str(j)[:100]))

st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': 'كشافة|353', 'field': ''}]}, tok=ADMIN)
chk('D-21: صف ناقص يرفض الملف كله', st == 400 and isinstance(j, dict) and not j.get('ok'), '%s %s' % (st, str(j)[:110]))
st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': 'كشافة|353', 'field': 'nt', 'value': 'a'},
                                                             {'key': 'كشافة|353', 'field': 'nt', 'value': 'b'}]}, tok=ADMIN)
chk('D-21: صف مكرر يرفض الملف كله', st == 400 and 'مكرر' in str((j or {}).get('refused', '')), '%s %s' % (st, str(j)[:110]))
n_before = sql('select count(*) from public.members')
st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': 'كشافة|999999', 'field': 'nt', 'value': 'x'}]}, tok=ADMIN)
chk('D-21: فرد مش موجود → مفيش كتابة وطلب تأكيد', st == 400 and isinstance(j, dict) and j.get('needs_confirm') is True, '%s %s' % (st, str(j)[:110]))
chk('D-21: الرفض ماغيّرش عدد الأفراد', sql('select count(*) from public.members') == n_before, n_before)

# استيراد ناجح على فرد الاختبار: بيتكتب سطر تدقيق فيه الأعداد
import random as _r, time as _t
_sfx = str(int(_t.time()))[-6:]
st, j = req('POST', '/api/member/add', {'name': _r.choice(['مينا', 'بطرس', 'كيرلس']) + ' ' + _r.choice(['سمير', 'رزق']),
                                        'sector': 'كشافة', 'stage': 'أولى إعدادي', 'birth': '2012-05-04',
                                        'gender': 'Male', 'phone1': '013' + _sfx + '11', 'school': 'ناصر'}, tok=ADMIN)
mkey = (j or {}).get('key') if isinstance(j, dict) else ''
chk('D-21: فرد للاستيراد اتعمل', bool(mkey), str(j)[:80])
n_before_add = sql('select count(*) from public.members')
if mkey:
    a0 = sql("select count(*) from public.audit where what='استيراد ملف'")
    st, j = req('POST', '/api/import', {'op': 'apply', 'items': [{'key': mkey, 'field': 'nt', 'value': 'استيراد فحص'}]}, tok=ADMIN)
    chk('D-21: استيراد سليم بينجح', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:110]))
    a1 = sql("select count(*) from public.audit where what='استيراد ملف'")
    chk('D-21: الاستيراد بيكتب سطر تدقيق', int(a1) == int(a0) + 1, '%s → %s' % (a0, a1))
    # D-22: القيم بتتطبق فعلًا على الفرد مش بتتسجل كخطة
    row = sql("select coalesce(name,'')||'|'||coalesce(stage,'')||'|'||coalesce(phone1,'') from public.members where k='%s'" % mkey).split('|')
    chk('D-22: الاستيراد طبّق الاسم على الفرد', row and row[0] != '', str(row))
    st, j = req('POST', '/api/import', {'op': 'apply', 'items': [
        {'key': mkey, 'field': 'name', 'value': 'مارك سمير فايز'},
        {'key': mkey, 'field': 'st', 'value': 'ثانية إعدادي'},
        {'key': mkey, 'field': 'ph', 'value': '01555500011'},
        {'key': mkey, 'field': 'pd', 'value': '2011-03-09'}]}, tok=ADMIN)
    chk('D-22: استيراد بيغيّر أربع خانات بينجح', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:110]))
    got = sql("select coalesce(name,'')||'|'||coalesce(stage,'')||'|'||coalesce(phone1,'')||'|'||coalesce(birth,'') from public.members where k='%s'" % mkey)
    chk('D-22: القيم الجديدة اتكتبت على الفرد', got == 'مارك سمير فايز|ثانية إعدادي|01555500011|09/03/2011', got)
    chk('D-22: مفيش صفوف زيادة', sql('select count(*) from public.members') == n_before_add, sql('select count(*) from public.members'))
    detail = sql("select field from public.audit where what='استيراد ملف' order by id desc limit 1")
    chk('D-21: سطر التدقيق فيه عدد الصفوف والمطبق والمرفوض', ('صفوف' in detail and 'اتطبق' in detail and 'اترفض' in detail), detail[:90])

# ===== D-24: ممنوع حضور أو غياب بتاريخ بعد النهارده =====
import datetime as _dt
_att0 = sql('select count(*) from public.rel_attendance')
_future = (_dt.date.today() + _dt.timedelta(days=30)).isoformat()
st, j = req('POST', '/api/att', {'op': 'mark', 'keys': ['كشافة|353'], 'event': 'اجتماع فحص', 'date': _future}, tok=ADMIN)
chk('D-24: حضور بتاريخ مستقبلي مرفوض ٤٠٠', st == 400, '%s %s' % (st, str(j)[:110]))
chk('D-24: الرفض ماغيّرش عدد صفوف الحضور', sql('select count(*) from public.rel_attendance') == _att0, '%s → %s' % (_att0, sql('select count(*) from public.rel_attendance')))
_today = _dt.date.today().isoformat()
st, j = req('POST', '/api/att', {'op': 'mark', 'keys': ['كشافة|353'], 'event': 'اجتماع فحص', 'date': _today}, tok=ADMIN)
chk('D-24: حضور بتاريخ النهارده مقبول', st == 200 and (j or {}).get('ok') is True, '%s %s' % (st, str(j)[:110]))
chk('D-24: النهارده زوّد صف حضور واحد', int(sql('select count(*) from public.rel_attendance')) == int(_att0) + 1, sql('select count(*) from public.rel_attendance'))

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
