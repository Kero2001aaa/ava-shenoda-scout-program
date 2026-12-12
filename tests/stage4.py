import json, subprocess, urllib.request, urllib.error, urllib.parse, re, time
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []; SQL = []
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=25) as r:
            raw = r.read().decode(); sc = r.headers.get('set-cookie') or ''
            try: j = json.loads(raw)
            except Exception: j = raw
            return r.status, j, sc
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j, e.headers.get('set-cookie') or ''
    except Exception as e:
        return 0, str(e), ''
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:170] + ']' if d != '' else ''), flush=True)
def sqlchk(n, q, e):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    got = (r.stdout or '').strip().split('\n')[0].strip()
    if (r.stderr or '').strip(): print('psql err:', r.stderr.strip()[:160])
    chk(n, got == str(e), 'got %s want %s' % (got[:50], str(e)[:40]))
def flush_sql():
    return
def tok_of(sc, j):
    m = re.search(r'scout_sid=([0-9a-f]+)', sc or '')
    if m: return m.group(1)
    if isinstance(j, dict):
        for k in ('token','sid','session'):
            if j.get(k): return str(j[k])
    return ''
SFX = str(int(time.time()))[-5:]
import random
SER = '%04d' % random.randint(1000, 8999)
import random as _r
_N = _r.choice(['سلمى','نور','مريم','يوسف','كيرلس','مينا','حنا','مارك','مريم','سارة'])
NAME = _N + ' تجربة'
_PH = '010' + ''.join(str(_r.randint(0, 9)) for _ in range(8))
NID = '3' + '120303' + '03' + SER + '5'
M = {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-03-03', 'phone1': _PH, 'nid': NID, 'req': 1000}
st, j, _ = req('POST', '/api/member/add', M, tok=ADMIN)
KEY = (j or {}).get('key', '') if isinstance(j, dict) else ''
MID = (j or {}).get('id', '') if isinstance(j, dict) else ''
chk('member to pay for is created', st == 200 and bool(KEY), '%s %s' % (st, str(j)[:100]))

st, j, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 300, 'way': 'Cash', 'name': NAME}, tok=ADMIN)
R1 = (j or {}).get('receipt', '') if isinstance(j, dict) else ''
chk('payment 300 -> ok with a receipt and slot 1', st == 200 and isinstance(j, dict) and j.get('ok') and R1 and j.get('slot') == 1, '%s %s' % (st, str(j)[:150]))
sqlchk('the member first installment is 300', "select trim(to_char(p1,'999999.99')) from members where id=%s" % (MID or 0), '300.00')
sqlchk('the payment is a row in the payments table', "select count(*) from rel_payment where member_id=%s " % (MID or 0), '1')
# التدقيق بيتأكد بالإيصال نفسه (مش بعدد صفوف «دفع» للفرد، لأن أرقام الأفراد بتتكرر عبر التشغيلات)
sqlchk('the payment is in the audit log', "select count(*) from audit where member_id=%s and detail like '%%%s%%'" % (MID or 0, R1), '1')

for body, name, word in [({'key': KEY, 'amount': 0, 'way': 'Cash'}, 'zero amount', 'مبلغ'),
                         ({'key': KEY, 'amount': -50, 'way': 'Cash'}, 'negative amount', 'مبلغ'),
                         ({'key': 'وهمي|99', 'amount': 50, 'way': 'Cash'}, 'unknown member key', 'مش موجود')]:
    st, j, _ = req('POST', '/api/pay2', body, tok=ADMIN)
    ok = st == 400 and word in str(j.get('error', ''))
    chk('refused: %s (400)' % name, ok, '%s %s' % (st, str(j)[:140]))

# قرار D-04: الفرد الجديد مالوش مطلوب محدد (مفيش صف رسوم)، فمفيش «زيادة» أصلًا والدفعة بتتسجل
reqdef = subprocess.run(['psql', TEST, '-At', '-c', "select count(*) from rel_member_fee where member_id=%s" % (MID or 0)], capture_output=True, text=True).stdout.strip()
chk('the new member has no defined requirement (D-04 applies)', reqdef == '0', 'fee_rows=%s' % reqdef)
st, j, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 5000, 'way': 'Cash'}, tok=ADMIN)
chk('a payment above an undefined requirement is recorded, not blocked (D-04)', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:150]))
st, j, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 5000, 'way': 'Cash', 'over_reason': 'دفع زيادة تجربة'}, tok=ADMIN)
chk('the same overpayment with a written reason is accepted', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:150]))
st, j, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 100, 'way': 'Cash'}, tok=ADMIN)
# قرار D-15 (٧:٣٧): لما التلاتة أقساط مليانين، الدفعة من غير سبب بترجع 409 بتطلب سبب — مش 400 رفض نهائي.
# السلوك القديم: 400 «التلاتة أقساط مليانين — محتاج مبلغ زيادة». السلوك الحالي صح لأنه بيفتح مسار تسجيل مش بيرفض.
chk('a further payment on a full installment plan needs a written reason (409)', st == 409 and isinstance(j, dict) and j.get('need_over_reason') is True, '%s %s' % (st, str(j)[:120]))
st, j, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 100, 'way': 'Cash', 'over_reason': 'زيادة'}, tok=ADMIN)
# قرار D-15: الدفعة الزيادة بسبب مكتوب بتتسجل كدفعة إضافية (slot 0) مش قسط رابع، والسبب محفوظ معاها.
# السلوك القديم كان رفض 400؛ ده اتغيّر بقرار الأب إن المسار يبقى تسجيل مش رفض.
chk('a payment beyond a full plan with a reason is recorded as an extra payment', st == 200 and isinstance(j, dict) and j.get('ok') and j.get('extra') is True and j.get('slot') == 0, '%s %s' % (st, str(j)[:140]))
chk('the extra payment keeps its written reason', isinstance(j, dict) and j.get('extra_reason') == 'زيادة', str((j or {}).get('extra_reason'))[:60])

st, j, _ = req('GET', '/api/pays', tok=ADMIN)
chk('the payments screen opens', st == 200, st)
txt = json.dumps(j, ensure_ascii=False)
chk('the payments screen shows the receipt', R1 and R1 in txt, R1)
st, j, _ = req('GET', '/api/money', tok=ADMIN)
chk('the money summary opens', st == 200, st)
st, j, _ = req('GET', '/api/cash', tok=ADMIN)
chk('the cash books open', st == 200, st)
cash_txt = json.dumps(j, ensure_ascii=False)
chk('the payment landed in a cash book', R1 and R1 in cash_txt, 'receipt in cash: %s' % (R1 in cash_txt))

st, j, _ = req('POST', '/api/pay2', {'void': R1}, tok=ADMIN)
chk('voiding the payment -> ok', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:140]))
# ٤ صفوف: ٣ دفعات + الدفعة الإضافية من D-15. الإلغاء بيعلّم مش بيمسح، فالصفوف بتفضل موجودة.
sqlchk('the voided payment is marked voided, not deleted', "select count(*) from rel_payment where member_id=%s" % (MID or 0), '4')
sqlchk('the first installment is cleared after the void', "select trim(to_char(p1,'999999.99')) from members where id=%s" % (MID or 0), '.00')
st, j, _ = req('POST', '/api/pay2', {'void': 'R999999'}, tok=ADMIN)
chk('voiding a receipt that does not exist -> 4xx', st in (400, 404), '%s %s' % (st, str(j)[:110]))

# limited roles on money
st, j, sc = req('POST', '/api/login', {'user': 't_r3', 'pass': 'Test1234!'})
T3 = tok_of(sc, j)
st, j, _ = req('GET', '/api/money', tok=T3)
chk('money screen refused for a view-only role (403)', st == 403, st)
st, j, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 10, 'way': 'Cash'}, tok=T3)
chk('recording a payment refused for a view-only role (403)', st == 403, st)
st, j, _ = req('POST', '/api/pay2', {'purge': R1}, tok=T3)
chk('purging a payment refused for a view-only role (403)', st == 403, st)

# installment edit behind the money permission (regression from item 3)
st, j, _ = req('POST', '/api/member/edit', {'id': MID, 'patch': {'p2': 175.5}}, tok=ADMIN)
chk('editing an installment from the member screen still works', st == 200 and isinstance(j, dict) and j.get('ok'), '%s %s' % (st, str(j)[:110]))
sqlchk('the edited installment is saved', "select trim(to_char(p2,'999999.99')) from members where id=%s" % (MID or 0), '175.50')

flush_sql()
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
