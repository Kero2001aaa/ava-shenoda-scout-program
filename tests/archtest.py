import json, subprocess, urllib.request, urllib.error, time, zipfile, io, os, re, sys

TEST = open(__import__('os').environ.get('SCOUT_DB_URI_FILE','/tmp/test_uri.txt')).read().strip()
BASE = 'http://127.0.0.1:3999'
ADMIN = open('/tmp/tok_test.txt').read().strip()
MASTER = os.environ.get('MASTER', 'TestMaster123!')

def sql(q):
    r = subprocess.run(['psql', TEST, '-At', '-c', q], capture_output=True, text=True)
    return (r.stdout or '').strip(), (r.stderr or '').strip()

def req(m, p, b=None, tok=None, cookie=None):
    d = None if b is None else json.dumps(b, ensure_ascii=False).encode()
    rq = urllib.request.Request(BASE + p, data=d, method=m)
    if d: rq.add_header('content-type', 'application/json')
    if tok: rq.add_header('x-scout-session', tok)
    if cookie: rq.add_header('cookie', cookie)
    try:
        with urllib.request.urlopen(rq, timeout=90) as r:
            raw = r.read()
            sc = r.headers.get('set-cookie') or ''
            try: j = json.loads(raw.decode())
            except Exception: j = raw[:200]
            return r.status, j, sc, raw
    except urllib.error.HTTPError as e:
        raw = e.read()
        try: j = json.loads(raw.decode())
        except Exception: j = raw[:300]
        return e.code, j, e.headers.get('set-cookie') or '', raw
    except Exception as e:
        return 0, str(e), '', b''

def chk(n, c, d=''):
    print(('PASS  ' if c else 'FAIL  ') + n + ('   [' + str(d)[:220] + ']' if d != '' else ''), flush=True)

# 0) clean the kv table on scout_test so anything that appears was written by this run
sql("DELETE FROM kv")
kv0, _ = sql("SELECT count(*) FROM kv")
chk('kv starts empty on scout_test', kv0 == '0', kv0)

SFX = str(int(time.time()))[-5:]
NAME = 'أرشيف تجربة'
NID = '3' + '120707' + '03' + (SFX + '0000')[:4] + '5'
st, j, _, _ = req('POST', '/api/member/add', {'name': NAME, 'sector': 'كشافة', 'stage': 'أولى اعدادي',
                                             'birth': '2012-07-07', 'phone1': '01098765432', 'nid': NID, 'req': 1000}, tok=ADMIN)
KEY = (j or {}).get('key', '') if isinstance(j, dict) else ''
MID = (j or {}).get('id', '') if isinstance(j, dict) else ''
chk('member added through the app', st == 200 and bool(KEY), '%s %s' % (st, KEY))
st, j, _, _ = req('POST', '/api/pay2', {'key': KEY, 'amount': 321, 'way': 'Cash'}, tok=ADMIN)
REC = (j or {}).get('receipt', '') if isinstance(j, dict) else ''
chk('payment of 321 recorded through the app', st == 200 and bool(REC), '%s %s' % (st, REC))
st, j, _, _ = req('POST', '/api/att', {'op': 'mark', 'keys': [KEY], 'event': 'اجتماع أرشيف', 'date': '2026-12-11'}, tok=ADMIN)
chk('attendance marked through the app', st == 200 and isinstance(j, dict) and j.get('marked') == 1, '%s %s' % (st, str(j)[:140]))
arows, _ = sql("SELECT count(*) FROM rel_attendance WHERE member_id=%s" % (MID or 0))
chk('attendance is a row in rel_attendance', arows == '1', arows)

rows, _ = sql("SELECT count(*) FROM members WHERE id=%s" % (MID or 0))
chk('the member is a row in the members table', rows == '1', rows)
prows, _ = sql("SELECT amount FROM rel_payment WHERE member_id=%s" % (MID or 0))
chk('the payment is a row in rel_payment', prows.startswith('321'), prows)

# 1) master login (empty username + master password)
import hashlib
AUTH = 'scout_auth=' + hashlib.sha256(('scout-v1|' + MASTER).encode()).hexdigest()
st, j, _, _ = req('GET', '/api/me', cookie=AUTH)
chk('master cookie accepted (archive needs master)', st == 200 and isinstance(j, dict) and j.get('kind') == 'master', '%s %s' % (st, str(j)[:140]))

# 2) ask for an archive link, then download the zip
st, j, _, _ = req('GET', '/api/archive/link', cookie=AUTH)
LINK = (j or {}).get('url', '') if isinstance(j, dict) else ''
chk('archive link issued', st == 200 and LINK.startswith('https://'), '%s %s' % (st, str(j)[:160]))
zp = '/downloads/scout-archive-test.zip'
c = subprocess.run(['curl', '-s', '-m', '90', '-o', zp, '-w', '%{http_code}', LINK.replace('https://', 'http://')], capture_output=True, text=True)
raw = open(zp, 'rb').read() if os.path.exists(zp) else b''
chk('archive zip downloaded', c.stdout.strip() == '200' and raw[:2] == b'PK', 'status=%s bytes=%d %s' % (c.stdout.strip(), len(raw), (c.stderr or '')[:80]))

z = zipfile.ZipFile(io.BytesIO(raw))
names = z.namelist()
chk('zip contains data/document.json', 'scout-app/data/document.json' in names, 'files=%d' % len(names))
chk('zip contains data/csv/members.csv', 'scout-app/data/csv/members.csv' in names, '')
chk('zip contains data/csv/payments.csv', 'scout-app/data/csv/payments.csv' in names, '')
doc = json.loads(z.read('scout-app/data/document.json').decode('utf-8')) if 'scout-app/data/document.json' in names else {}
memcsv = z.read('scout-app/data/csv/members.csv').decode('utf-8') if 'scout-app/data/csv/members.csv' in names else ''
paycsv = z.read('scout-app/data/csv/payments.csv').decode('utf-8') if 'scout-app/data/csv/payments.csv' in names else ''
chk('document.json source is the tables', doc.get('source') == 'tables', str(doc.get('source')))
chk('document.json has the new member', any(m2.get('name') == NAME for m2 in (doc.get('members') or [])), 'members=%d' % len(doc.get('members') or []))
chk('document.json has the 321 payment', any(abs(float(p.get('amount') or 0) - 321) < 0.001 for p in (doc.get('payments') or [])), 'pays=%d' % len(doc.get('payments') or []))
chk('members.csv contains the member name', NAME in memcsv, 'csv bytes=%d' % len(memcsv))
chk('payments.csv contains 321', '321' in paycsv, 'csv bytes=%d' % len(paycsv))
attcsv = z.read('scout-app/data/csv/att.csv').decode('utf-8') if 'scout-app/data/csv/att.csv' in names else ''
chk('zip contains data/csv/att.csv', 'scout-app/data/csv/att.csv' in names, '')
chk('att.csv contains the member name', NAME in attcsv, 'csv bytes=%d' % len(attcsv))
chk('document.json has the attendance row', any(a.get('member') == NAME for a in (doc.get('att') or [])), 'att=%d' % len(doc.get('att') or []))
chk('zip has no kv folder in tables mode', not any(n.startswith('scout-app/data/kv/') for n in names), '')

# 3) what did this run leave in kv?
kv1, _ = sql("SELECT count(*) FROM kv")
keys, _ = sql("SELECT coalesce(string_agg(k, ', '), '(none)') FROM kv")
cch, _ = sql("SELECT count(*) FROM kv WHERE k LIKE 'c:%' OR k LIKE 'last:%'")
print('KV_AFTER=%s  CACHE_KEYS=%s  KEYS=%s' % (kv1, cch, keys[:300]), flush=True)
chk('no response-cache rows in kv after the run', cch == '0', 'cache rows=' + cch)
