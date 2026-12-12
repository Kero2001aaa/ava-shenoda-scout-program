import json, subprocess, urllib.request, urllib.error, time
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
# بيانات الفحص بقت خاصة بالاختبار ده: فرد بيتعمل هنا + دفعة بتتعمل هنا (مش حالة من فحص تاني)
TAG = str(int(time.time()))[-6:]
LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'
NAME = 'ربط تجربة ' + ''.join(LETTERS[int(c)] for c in TAG)
R = []
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=45) as r:
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:150]
            return r.status, j
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:250]
        return e.code, j
    except Exception as e:
        return 0, str(e)
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:130] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

# تجهيز: فرد جديد + دفعة بترجع إيصال (بدل الاعتماد على حالة فحص تاني)
NID0 = '3' + '120707' + '03' + TAG[-4:] + '5'
st0, j0 = req('POST', '/api/member/add', {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': NID0}, tok=ADMIN)
MID = (j0 or {}).get('id'); MK = (j0 or {}).get('key')
chk('the test member is created', bool(MID) and bool(MK), '%s %s' % (st0, str(j0)[:140]))
# قرار صاحب المشروع (G-5): ممنوع دفعة قبل ما رسم الفرد يتحدد — بنحط رسم ثابت للفرد الاصطناعي
_FID = 'fee-s10c-1'
psql("delete from rel_member_fee where fee_id='%s'" % _FID)
psql("delete from lk_fee where id='%s'" % _FID)
psql("insert into lk_fee(id, name, kind, price, active) values ('%s','رسم فحص','fixed',1000,true)" % _FID)
psql("insert into rel_member_fee(id, member_id, fee_id, ts, who) values ((select coalesce(max(id),0)+1 from rel_member_fee), %d,'%s',now(),'test')" % (int(MID or 0), _FID))
st0, j0 = req('POST', '/api/pay', {'id': MID, 'amount': 100, 'way': 'Cash'}, tok=ADMIN)
REC = (j0 or {}).get('receipt') or (j0 or {}).get('rcpt') or ''
chk('the test payment is recorded', st0 == 200 and bool(REC), '%s %s' % (st0, str(j0)[:90]))

# position -> structure screen
st, j = req('POST', '/api/positions', {'op': 'add', 'label': 'منصب ربط ' + TAG}, tok=ADMIN)
PID = (j or {}).get('id')
st, j = req('POST', '/api/positions', {'op': 'assign', 'id': PID, 'key': MK}, tok=ADMIN)
chk('assigning the member to a position works', st == 200 and (j or {}).get('ok'), st)
st, j = req('GET', '/api/structure', tok=ADMIN)
row = next((x for x in ((j or {}).get('positions') or []) if str(x.get('id')) == str(PID)), None)
chk('the structure screen shows the same assignment', bool(row) and row.get('member_key') == MK and bool(row.get('member_name')), row if row else '')

# badge -> badge list
st, j = req('POST', '/api/badges', {'op': 'cat_add', 'name': 'شارة ربط ' + TAG}, tok=ADMIN)
CID = next((c.get('id') for c in ((j or {}).get('catalog') or []) if str(c.get('name')) == 'شارة ربط ' + TAG), None)
st, j = req('POST', '/api/badges', {'op': 'add', 'key': MK, 'cat': CID, 'date': '2026-12-09'}, tok=ADMIN)
BID = ((j or {}).get('item') or {}).get('id')
chk('awarding the badge works', st == 200 and bool(BID), st)
st, j = req('GET', '/api/badges', tok=ADMIN)
chk('the badge list shows the award for that member', MK in json.dumps((j or {}).get('badges') or [], ensure_ascii=False), '')

# store -> stock down + custody linked to the member (unique item name, id asserted)
ITEM = 'صنف ربط ' + TAG
st, j = req('POST', '/api/store', {'op': 'item.add', 'name': ITEM, 'qty': 5, 'type': 'بيرجع'}, tok=ADMIN)
ITEMS = (j or {}).get('items') or []
IID = next((x.get('id') for x in ITEMS if str(x.get('name')) == ITEM), None)
q0 = next((float(x.get('qty') or 0) for x in ITEMS if str(x.get('id')) == str(IID)), None)
chk('a store item is created with the quantity asked for', bool(IID) and q0 == 5.0, '%s qty=%s' % (IID, q0))
st, j = req('POST', '/api/store', {'op': 'out', 'id': IID, 'qty': 2, 'key': MK}, tok=ADMIN)
it = next((x for x in ((j or {}).get('items') or []) if str(x.get('id')) == str(IID)), None)
mv = [x for x in ((j or {}).get('moves') or []) if str(x.get('itemId')) == str(IID)]
MVO = (mv[0] or {}).get('id') if mv else None
chk('the item keeps its total quantity (available is derived)', bool(it) and float(it.get('qty') or 0) == 5.0, it.get('qty') if it else '')
chk('the custody row is linked to the member', bool(mv) and str((mv[0] or {}).get('member') or '') == NAME, (mv[0] if mv else ''))
st, j = req('GET', '/api/card?id=%d' % MID, tok=ADMIN)
chk('the card screen shows the custody item', ITEM in json.dumps(j, ensure_ascii=False), '')

# attendance -> attendance screen + card
st, j = req('POST', '/api/att', {'op': 'mark', 'keys': [MK], 'event': 'اجتماع ربط ' + TAG, 'date': '2026-12-09'}, tok=ADMIN)
chk('marking attendance works', st == 200 and (j or {}).get('marked') == 1, st)
st, j = req('GET', '/api/att', tok=ADMIN)
chk('the attendance shows the member', MK in json.dumps(j, ensure_ascii=False), '')
st, j = req('GET', '/api/card?id=%d' % MID, tok=ADMIN)
chk('the card screen shows the attendance', 'اجتماع ربط ' + TAG in json.dumps(j, ensure_ascii=False), '')
# الكاش: نقرا الكارت (بيتخزن)، نرجّع العهدة، ونقرا تاني — لازم الحالة تتغير
st, j = req('GET', '/api/card?id=%d' % MID, tok=ADMIN)
before_state = next((x.get('state') for x in ((j or {}).get('custody_list') or []) if str(x.get('id')) == str(MVO or 0)), None)
req('POST', '/api/store', {'op': 'return', 'moveId': int(MVO or 0)}, tok=ADMIN)
st, j = req('GET', '/api/card?id=%d' % MID, tok=ADMIN)
after_state = next((x.get('state') for x in ((j or {}).get('custody_list') or []) if str(x.get('id')) == str(MVO or 0)), None)
chk('changing custody drops the card cache', before_state == 'معاه' and after_state == 'مرتجع', '%s -> %s' % (before_state, after_state))

# cleanup
req('POST', '/api/positions', {'op': 'del', 'id': PID}, tok=ADMIN)
req('POST', '/api/badges', {'op': 'del', 'id': BID}, tok=ADMIN)
req('POST', '/api/badges', {'op': 'cat_del', 'id': CID}, tok=ADMIN)
req('POST', '/api/store', {'op': 'move.del', 'moveId': (mv[0] or {}).get('id')}, tok=ADMIN)
req('POST', '/api/store', {'op': 'item.del', 'id': IID}, tok=ADMIN)
req('POST', '/api/att', {'op': 'del', 'key': MK, 'date': '2026-12-09'}, tok=ADMIN)
st, j = req('POST', '/api/pay2', {'void': REC}, tok=ADMIN)
chk('the payment can be cancelled again for cleanup', st == 200 and not (j or {}).get('error'), '%s %s' % (st, str(j)[:70]))
print('residue:')
print(psql("select count(*) from rel_payment where member_id=%d" % MID))
print(psql("select count(*) from rel_attendance where member_id=%d" % MID))
print(psql("select count(*) from rel_position where member_id=%d" % MID))
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
