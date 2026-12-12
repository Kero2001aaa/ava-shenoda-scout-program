#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قاعدة اختبار محلية مجانية — من غير Neon ومن غير أي حصة.

الفكرة: نفس مخطط قاعدة الاختبار (docs/schema-live.sql) ونفس بيانات النسخة المحفوظة
(/tmp/dbsnap/base4)، بس على سيرفر PostgreSQL محلي في المجلد /tmp/pgdata_local.
كل اختبار بياخد قاعدة نضيفة، مفيش شبكة، مفيش حصة، والبيانات الحقيقية مش بتتلمس.

الاستخدام:
  python3 scripts/local-test-db.py up                 # يشغّل القاعدة ويجهّزها ويرجّع الـURI
  python3 scripts/local-test-db.py up --fresh         # يمسح القاعدة ويعيد بناءها من الصفر
  python3 scripts/local-test-db.py uri                # يطبع الـURI الحالي
  python3 scripts/local-test-db.py stop               # يقفل السيرفر
  python3 scripts/local-test-db.py check              # بصمة البيانات مقابل المرجع

بيتطلب حزمة pgserver (بتجيب PostgreSQL معاها): pip install pgserver
"""
import argparse
import json
import os
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PGDATA = "/tmp/pgdata_local"
DBNAME = "scout_test_local"
SCHEMA = os.path.join(ROOT, "docs", "schema-live.sql")
SNAP = "/tmp/dbsnap/base4"
URI_FILE = "/tmp/test_uri_local.txt"
BASELINE = os.path.join(ROOT, "scripts", "fingerprint-baseline.json")

FP_SQL = (
    "select count(*) || '|' || coalesce(md5(string_agg("
    "id::text||'~'||coalesce(name,'')||'~'||coalesce(phone1,'')||'~'||coalesce(phone2,'')||'~'||"
    "coalesce(phone3,'')||'~'||coalesce(extra_phone,'')||'~'||coalesce(stage,''), ',' order by id)), '-') "
    "from public.members"
)


def server():
    import pgserver
    return pgserver.get_server(PGDATA, cleanup_mode=None)


def psql(uri, sql=None, file=None, db=None):
    target = uri if not db else uri.replace("/postgres?", "/%s?" % db)
    cmd = ["psql", target, "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A"]
    if sql:
        cmd += ["-c", sql]
    if file:
        cmd += ["-f", file]
    return subprocess.run(cmd, capture_output=True, text=True)


def load_order(names):
    """ترتيب التحميل حسب الاعتماديات، من ملفات النسخة المحفوظة نفسها."""
    man = json.load(open(os.path.join(SNAP, "manifest.json"), encoding="utf-8"))
    order = [t["name"] for t in man["tables"]]
    # ترتيب ثابت بيشتغل مع بيانات base4: الجداول المرجعية الأول
    first = ["members", "users", "kv", "kvver"]
    return [n for n in first if n in order] + [n for n in order if n not in first]


def build(uri, fresh=False):
    t0 = time.time()
    r = psql(uri, "select 1 from pg_database where datname='%s'" % DBNAME)
    exists = (r.stdout or "").strip() == "1"
    if exists and fresh:
        psql(uri, "drop database %s" % DBNAME)
        exists = False
    if not exists:
        r = psql(uri, "create database %s" % DBNAME)
        if r.returncode != 0:
            raise SystemExit("فشل إنشاء القاعدة: %s" % (r.stderr or r.stdout))
    luri = uri.replace("/postgres?", "/%s?" % DBNAME)
    if fresh or not exists:
        r = psql(luri, file=SCHEMA)
        if r.returncode != 0:
            raise SystemExit("فشل تحميل المخطط: %s" % ((r.stderr or r.stdout)[-1500:]))
        man = json.load(open(os.path.join(SNAP, "manifest.json"), encoding="utf-8"))
        names = [t["name"] for t in man["tables"]]
        lines = ["\\set ON_ERROR_STOP on", "begin;",
                 "truncate table " + ", ".join('public."%s"' % n for n in names) + " cascade;"]
        for n in load_order(names):
            p = os.path.join(SNAP, n + ".copy")
            lines.append("\\copy public.\"%s\" from '%s'" % (n, p.replace("'", "''")))
        lines.append("commit;")
        script = "/tmp/_local_load.sql"
        open(script, "w", encoding="utf-8").write("\n".join(lines) + "\n")
        r = psql(luri, file=script)
        if r.returncode != 0:
            raise SystemExit("فشل تحميل البيانات: %s" % ((r.stderr or r.stdout)[-1500:]))
    with open(URI_FILE, "w", encoding="utf-8") as f:
        f.write(luri + "\n")
    return luri, round(time.time() - t0, 1)


def check(uri):
    r = psql(uri, FP_SQL)
    out = (r.stdout or "").strip()
    if r.returncode != 0 or "|" not in out:
        print("مش قادر أحسب البصمة: %s" % (r.stderr or r.stdout))
        return 3
    count, digest = out.split("|", 1)
    base = json.load(open(BASELINE, encoding="utf-8"))
    print("الحالي: %s عضو · %s" % (count, digest))
    print("المرجع: %s عضو · %s" % (base.get("members"), base.get("digest")))
    ok = digest == base.get("digest")
    print("النتيجة: %s" % ("مطابقة" if ok else "مش مطابقة"))
    return 0 if ok else 4


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["up", "uri", "stop", "check", "tables"])
    ap.add_argument("--fresh", action="store_true")
    args = ap.parse_args()
    if args.cmd == "uri":
        if not os.path.exists(URI_FILE):
            print("مفيش قاعدة محلية شغالة — شغّل up الأول")
            return 2
        print(open(URI_FILE, encoding="utf-8").read().strip())
        return 0
    srv = server()
    uri = srv.get_uri()
    if args.cmd == "stop":
        srv.cleanup()
        print("اتقفلت")
        return 0
    if args.cmd == "check":
        return check(uri.replace("/postgres?", "/%s?" % DBNAME))
    if args.cmd == "tables":
        r = psql(uri.replace("/postgres?", "/%s?" % DBNAME),
                 "select count(*) from pg_tables where schemaname='public'")
        print("جداول: %s" % (r.stdout or "").strip())
        return 0
    luri, secs = build(uri, fresh=args.fresh)
    print("القاعدة المحلية جاهزة في %.1f ثانية" % secs)
    print(luri)
    print("ملف الـURI: %s" % URI_FILE)
    return check(luri)


if __name__ == "__main__":
    sys.exit(main())
