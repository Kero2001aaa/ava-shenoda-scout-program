#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يتحقق من إن النسخة اللي اترفعت مطابقة: عدد المفاتيح · db_v1 (عدد الأفراد) · الحسابات · الدفعات.
  python3 scripts/kv-verify.py --backup ... --db-uri-file /tmp/x.txt
"""
import argparse, io, json, os, subprocess, sys

SKIP_PREFIX = ("c:", "last:")

def psql(uri, q):
    p = subprocess.run(["psql", uri, "-tAc", q], text=True, capture_output=True)
    if p.returncode != 0:
        print("فشل الاستعلام:", (p.stderr or "")[:400]); sys.exit(1)
    return p.stdout.strip()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--backup", required=True)
    ap.add_argument("--db-uri-file", required=True)
    a = ap.parse_args()
    uri = io.open(a.db_uri_file, encoding="utf-8").read().strip()
    doc = json.load(io.open(a.backup, encoding="utf-8"))
    keys = {k: v for k, v in (doc.get("keys") or {}).items() if not k.startswith(SKIP_PREFIX)}
    def val(k):
        v = keys.get(k); return v.get("v") if isinstance(v, dict) else v
    n_db = int(psql(uri, "SELECT count(*) FROM kv"))
    print("عدد المفاتيح في القاعدة:", n_db, "· المتوقع:", len(keys), "·", "مطابق" if n_db == len(keys) else "مختلف")
    dbv1 = val("db_v1")
    mem_file = len(json.loads(dbv1).get("members") or []) if dbv1 else 0
    mem_db = json.loads(psql(uri, "SELECT v FROM kv WHERE k='db_v1'")).get("members") or []
    print("أفراد db_v1: ملف", mem_file, "· قاعدة", len(mem_db), "·", "مطابق" if mem_file == len(mem_db) else "مختلف")
    acc_db = json.loads(psql(uri, "SELECT v FROM kv WHERE k='accounts'"))
    print("حسابات:", len(acc_db), "· ملف", len(json.loads(val("accounts") or "[]")))
    pay_db = int(psql(uri, "SELECT count(*) FROM kv WHERE k LIKE 'pay:%'"))
    print("مفاتيح دفعات:", pay_db, "· ملف", len([k for k in keys if k.startswith("pay:")]))
    print("أحدث تحديث:", psql(uri, "SELECT max(updated_at)::text FROM kv"))
    print("kvver:", psql(uri, "SELECT v FROM kvver WHERE id=1"))

if __name__ == "__main__":
    main()
