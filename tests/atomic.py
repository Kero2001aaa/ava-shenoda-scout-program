import json, subprocess, urllib.request, urllib.error, time
TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
R = []
def req(m, p, b=None, tok=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    try:
        with urllib.request.urlopen(rq, timeout=40) as r:
            raw = r.read().decode()
            try: j = json.loads(raw)
            except Exception: j = raw[:200]
            return r.status, j
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: j = json.loads(raw)
        except Exception: j = raw[:300]
        return e.code, j
    except Exception as e:
        return 0, str(e)
def chk(n, c, d=''):
    R.append((n, bool(c), d)); print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:150] + ']' if d != '' else ''), flush=True)
def psql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

def snap():
    return {
        'pays': psql("select count(*) from rel_payment"),
        'cash': psql("select count(*) from rel_cash"),
        'cashsum': psql("select coalesce(sum(case when direction='in' then amount else -amount end),0)::text from rel_cash"),
    }
SFX = str(int(time.time()))[-5:]
SER = '%04d' % (int(SFX[:4]) % 9000)
st, j = req('POST', '/api/member/add', {'name': 'دفعة ذرية', 'sector': 'كشافة', 'stage': 'أولى اعدادي', 'birth': '2012-07-07', 'phone1': '01012345678', 'nid': '3' + '120707' + '03' + SER + '5'}, tok=ADMIN)
MID = (j or {}).get('id', 0)
KEYM = (j or {}).get('key', '')
chk('a synthetic member is created', bool(MID) and bool(KEYM), '%s %s' % (MID, KEYM))
psql("update members set req=5000, sheet_row=roster_no where id=%d" % MID)
paid0 = psql("select paid::text from members where id=%d" % MID)

# ---------- 1) payment that fails halfway ----------
psql("""create or replace function atomic_fail_cash() returns trigger as $$ begin
  if NEW.amount = 700 then raise exception 'forced failure for atomicity test'; end if; return NEW; end; $$ language plpgsql""")
psql("drop trigger if exists t_atomic_cash on rel_cash")
psql("create trigger t_atomic_cash before insert on rel_cash for each row execute function atomic_fail_cash()")
before = snap()
st, j = req('POST', '/api/pay2', {'key': KEYM, 'amount': 700, 'way': 'Cash'}, tok=ADMIN)
chk('the payment reports failure instead of success', st != 200 or (isinstance(j, dict) and (j.get('error') or j.get('ok') is False)), '%s %s' % (st, str(j)[:110]))
after = snap()
chk('no payment row was left behind', psql("select count(*) from rel_payment where amount=700") == '0', psql("select count(*) from rel_payment where amount=700"))
chk('no cash-box line was left behind', psql("select count(*) from rel_cash where amount=700") == '0', psql("select count(*) from rel_cash where amount=700"))
chk('the payment count did not change', before['pays'] == after['pays'], '%s -> %s' % (before['pays'], after['pays']))
chk('the cash total did not change', before['cashsum'] == after['cashsum'], '%s -> %s' % (before['cashsum'], after['cashsum']))
chk('the member paid amount did not change', psql("select paid::text from members where id=%d" % MID) == paid0, '%s -> %s' % (paid0, psql("select paid::text from members where id=%d" % MID)))

# ---------- 2) reversal that fails halfway ----------
psql("drop trigger if exists t_atomic_cash on rel_cash")
OUT0 = psql("select count(*) from rel_cash where direction='out' and amount=111")
st, j = req('POST', '/api/pay2', {'key': KEYM, 'amount': 111, 'way': 'Cash'}, tok=ADMIN)
REC = (j or {}).get('receipt') if isinstance(j, dict) else ''
chk('a normal payment works with the trigger off', st == 200 and bool(REC), '%s %s' % (st, str(j)[:100]))
paid1 = psql("select paid::text from members where id=%d" % MID)
psql("""create or replace function atomic_fail_cash() returns trigger as $$ begin
  if NEW.direction = 'out' and NEW.amount = 111 then raise exception 'forced failure for atomicity test'; end if; return NEW; end; $$ language plpgsql""")
psql("drop trigger if exists t_atomic_cash on rel_cash")
psql("create trigger t_atomic_cash before insert on rel_cash for each row execute function atomic_fail_cash()")
st, j = req('POST', '/api/pay2', {'void': REC}, tok=ADMIN)
chk('the cancel reports failure instead of success', st != 200 or (isinstance(j, dict) and (j.get('error') or j.get('ok') is False)), '%s %s' % (st, str(j)[:110]))
chk('the payment is still not cancelled', psql("select voided::text from rel_payment where receipt='%s'" % REC) == '0', psql("select voided::text from rel_payment where receipt='%s'" % REC))
chk('the member paid amount still counts the payment', psql("select paid::text from members where id=%d" % MID) == paid1, '%s -> %s' % (paid1, psql("select paid::text from members where id=%d" % MID)))
chk('no reversal line was left in the cash box', psql("select count(*) from rel_cash where direction='out' and amount=111") == OUT0, '%s -> %s' % (OUT0, psql("select count(*) from rel_cash where direction='out' and amount=111")))
psql("drop trigger if exists t_atomic_cash on rel_cash")

# ---------- 3) custody/stock that fails halfway ----------
st, j = req('POST', '/api/store', {'op': 'item.add', 'name': 'صنف ذري', 'qty': 10, 'type': 'بيرجع'}, tok=ADMIN)
ITEMS = (j or {}).get('items') or []
ITEM = [x for x in ITEMS if str(x.get('name')) == 'صنف ذري']
IID = ITEM[0].get('id') if ITEM else 0
chk('a synthetic stock item is created', st == 200 and bool(IID), '%s id=%s' % (st, IID))
psql("""create or replace function atomic_fail_cust() returns trigger as $$ begin
  if NEW.qty = 3 then raise exception 'forced failure for atomicity test'; end if; return NEW; end; $$ language plpgsql""")
psql("drop trigger if exists t_atomic_cust on rel_custody")
psql("create trigger t_atomic_cust before insert on rel_custody for each row execute function atomic_fail_cust()")
st, j = req('POST', '/api/store', {'op': 'out', 'id': IID, 'qty': 3, 'who': 'اختبار'}, tok=ADMIN)
chk('the stock-out reports failure instead of success', st != 200 or (isinstance(j, dict) and (j.get('error') or j.get('ok') is False)), '%s %s' % (st, str(j)[:110]))
chk('the item quantity was not reduced', float(psql("select qty::text from lk_item where id=%d" % IID)) == 10.0, psql("select qty::text from lk_item where id=%d" % IID))
chk('no custody row was left behind', psql("select count(*) from rel_custody where item_id=%d and qty=3" % IID) == '0', psql("select count(*) from rel_custody where item_id=%d and qty=3" % IID))
psql("drop trigger if exists t_atomic_cust on rel_custody")

# ---------- cleanup ----------
st, j = req('POST', '/api/pay2', {'void': REC}, tok=ADMIN)
chk('with the trigger off the same cancel works', st == 200 and isinstance(j, dict) and not j.get('error'), '%s %s' % (st, str(j)[:90]))
req('POST', '/api/store', {'op': 'item.del', 'id': IID}, tok=ADMIN)
psql("delete from rel_payment where member_id=%d or amount in (700,111,777777)" % MID)
psql("delete from rel_cash where payment_id not in (select id from rel_payment)")
psql("delete from rel_cash where amount=700 or (amount=111 and direction='out')")
psql("delete from audit where member_id=%d" % MID)
psql("delete from members where id=%d" % MID)
psql("drop function if exists atomic_fail_cash()")
psql("drop function if exists atomic_fail_cust()")
print('\nSUMMARY  pass=%d  fail=%d  total=%d' % (sum(1 for x in R if x[1]), sum(1 for x in R if not x[1]), len(R)))
for n, ok, d in R:
    if not ok: print('FAILED:', n, '|', d)
