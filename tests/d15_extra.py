#!/usr/bin/env python3
# D-15: الدفعة الإضافية — مسار حقيقي لما التلاتة أقساط مليانين
# القرار (الأب، 07:37): تتسجل دفعة إضافية مش قسط رابع، سبب إلزامي، تتحسب في المدفوع،
# متغيرش عدد الأقساط ولا حالة الدفع، وتظهر في البيان والتدقيق والخزنة معلم عليها إنها إضافية.
import json, subprocess, urllib.request, urllib.error, urllib.parse, time, random

TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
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
            return e.code, raw[:300]
    except Exception as e:
        return 0, str(e)


def chk(n, c, d=''):
    R.append((n, bool(c), d))
    print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:170] + ']' if d != '' else ''), flush=True)


def sql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip()


def sqlchk(n, q, e):
    got = sql(q).split('\n')[0].strip()
    chk(n, got == str(e), 'got %s want %s' % (got[:50], str(e)[:40]))


SFX = str(int(time.time()))[-6:]
NAME = random.choice(['مينا', 'بطرس', 'كيرلس', 'حنا', 'مارك', 'يوسف']) + ' ' + random.choice(['سمير', 'فايز', 'رزق', 'شكري', 'عوض'])

# 1) فرد جديد من غير أي فلوس
sc, j = req('POST', '/api/member/add', {"name": NAME, "sector": "كشافة", "stage": "أولى إعدادي",
                                        "birth": "2012-05-04", "gender": "Male",
                                        "phone1": "010" + SFX + "11", "school": "ناصر"}, ADMIN)
key = (j or {}).get('key') if isinstance(j, dict) else None
mid = (j or {}).get('id') if isinstance(j, dict) else None
chk('فرد تجربة اتضاف', sc == 200 and key, '%s %s %s' % (sc, key, str(j)[:150]))

# 2) تلاتة أقساط عادية
slots = []
for i in range(3):
    s, p = req('POST', '/api/pay2', {"key": key, "amount": 200, "way": "Cash"}, ADMIN)
    slots.append((s, (p or {}).get('slot') if isinstance(p, dict) else None))
chk('التلاتة أقساط اتسجلوا في خاناتهم', slots == [(200, 1), (200, 2), (200, 3)], slots)
before = sql("select p1||'|'||p2||'|'||p3 from public.members where id=%s" % mid)

# 3) دفعة زيادة من غير سبب → مرفوضة برسالة مفهومة
s4, p4 = req('POST', '/api/pay2', {"key": key, "amount": 150, "way": "Cash"}, ADMIN)
chk('دفعة زيادة من غير سبب مرفوضة 409', s4 == 409, s4)
chk('الرفض بيطلب سبب مكتوب', isinstance(p4, dict) and p4.get('need_over_reason') is True, str(p4)[:120])
n_after_refuse = sql("select count(*) from public.rel_payment where member_id=%s" % mid)
chk('مفيش دفعة اتسجلت وقت الرفض', n_after_refuse == '3', n_after_refuse)

# 4) دفعة زيادة بسبب → تتسجل كإضافية
REASON = 'مساهمة في رحلة الكشافة'
s5, p5 = req('POST', '/api/pay2', {"key": key, "amount": 150, "way": "Cash", "over_reason": REASON}, ADMIN)
rcpt = (p5 or {}).get('receipt') if isinstance(p5, dict) else None
chk('دفعة زيادة بسبب اتقبلت', s5 == 200 and rcpt, '%s %s' % (s5, rcpt))
chk('اتعلم عليها إنها إضافية', isinstance(p5, dict) and p5.get('extra') is True, str(p5)[:120] if isinstance(p5, dict) else '')
chk('مش واخدة خانة قسط رابع', isinstance(p5, dict) and p5.get('slot') == 0, str((p5 or {}).get('slot')))
chk('السبب محفوظ مع الدفعة', isinstance(p5, dict) and p5.get('extra_reason') == REASON, str((p5 or {}).get('extra_reason'))[:60])

# 5) الأقساط وحالة الدفع ما اتغيروش
after = sql("select p1||'|'||p2||'|'||p3 from public.members where id=%s" % mid)
chk('خانات الأقساط التلاتة زي ما هي', before == after and before == '200.00|200.00|200.00', '%s → %s' % (before, after))

# 6) بتظهر في التدقيق معلم عليها
sqlchk('التدقيق بيسجلها دفعة إضافية', "select coalesce(what,'') from public.audit where member_id=%s and detail=%s" % (mid, "'" + rcpt + "'"), 'دفعة إضافية')

# 7) بتظهر في الخزنة معلم عليها إنها إضافية
n_cash = sql("select count(*) from public.rel_cash where note like '%" + rcpt + "%'")
chk('دخلت الخزنة', n_cash == '1', n_cash)
cash_note = sql("select coalesce(note,'') from public.rel_cash where note like '%" + rcpt + "%' limit 1")
chk('ملاحظة الخزنة بتقول دفعة إضافية', 'إضافية' in cash_note, cash_note[:70])
sqlchk('مبلغ الخزنة 150', "select amount from public.rel_cash where note like '%" + rcpt + "%' limit 1", '150.00')

# 8) الدفعة نفسها محفوظة كإضافية في جدول الدفعات
sqlchk('الدفعة محفوظة في جدول الدفعات', "select amount from public.rel_payment where receipt='" + str(rcpt) + "'", '150.00')

# 9) كشف حساب العضو وشاشة الدفعات بيعرضوا الدفعة معلّم عليها «إضافية»
s6, pays = req('GET', '/api/pays', tok=ADMIN)
rows = (pays or {}).get('pays') or []
row = [r for r in rows if str(r.get('receipt')) == str(rcpt)]
chk('شاشة الدفعات بتعرض الدفعة', s6 == 200 and len(row) == 1, '%s rows=%s' % (s6, len(row)))
chk('شاشة الدفعات معلّمة عليها إضافية', bool(row) and row[0].get('extra') is True, str(row[0])[:140] if row else '')
s7, card = req('GET', '/api/card?key=' + urllib.parse.quote(str(key)), tok=ADMIN)
crows = [r for r in ((card or {}).get('pays') or []) if str(r.get('receipt')) == str(rcpt)]
chk('كشف حساب العضو فيه الدفعة معلّمة إضافية', s7 == 200 and bool(crows) and crows[0].get('extra') is True, str(crows[0])[:140] if crows else 'rows=0')

ok = sum(1 for x in R if x[1])
print('\n== %d/%d ==' % (ok, len(R)))
raise SystemExit(0 if ok == len(R) else 1)
