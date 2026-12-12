#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يرفع نسخة KV (ملف JSON فيه keys) على قاعدة Postgres جاهزة بجدولي kv/kvver.
  python3 scripts/kv-load.py --backup /downloads/scout-kv-backup-2026-12-10.json --db-uri-file /tmp/x.txt
بيتخطى مفاتيح كاش ردود الـAPI (c: و last:) لأنها مش بيانات.
"""
import argparse, io, json, os, subprocess, sys

SKIP_PREFIX = ("c:", "last:")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--backup", required=True)
    ap.add_argument("--db-uri-file", required=True)
    ap.add_argument("--psql", default=os.environ.get("PSQL", "psql"))
    a = ap.parse_args()
    uri = io.open(a.db_uri_file, encoding="utf-8").read().strip()
    doc = json.load(io.open(a.backup, encoding="utf-8"))
    keys = doc.get("keys") or {}
    rows, skipped = [], 0
    for k, v in keys.items():
        if k.startswith(SKIP_PREFIX):
            skipped += 1
            continue
        val = v.get("v") if isinstance(v, dict) else v
        if val is None:
            val = ""
        if not isinstance(val, str):
            val = json.dumps(val, ensure_ascii=False)
        ts = v.get("updated_at") if isinstance(v, dict) else None
        rows.append((k, val, ts))
    print("مفاتيح في النسخة:", len(keys), "· هتترفع:", len(rows), "· اتخطى كاش:", skipped)
    # رفع على دفعات عبر COPY للسرعة
    sql = ["BEGIN;",
           "CREATE TEMP TABLE _load(k text, v text, ts timestamptz) ON COMMIT DROP;"]
    payload = io.StringIO()
    for k, val, ts in rows:
        payload.write("\t".join([k.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n"),
                                 val.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n"),
                                 ts or ""]) + "\n")
    script = "\n".join(sql) + "\nCOPY _load(k,v,ts) FROM STDIN;\n" + payload.getvalue() + "\\.\n" + \
             "INSERT INTO kv(k,v,updated_at) SELECT k,v,COALESCE(ts,now()) FROM _load " \
             "ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, updated_at=EXCLUDED.updated_at;\n" \
             "UPDATE kvver SET v = (SELECT COALESCE(max(extract(epoch from updated_at)*1000),0)::bigint FROM kv) WHERE id=1;\nCOMMIT;\n"
    p = subprocess.run([a.psql, uri, "-v", "ON_ERROR_STOP=1", "-q"], input=script, text=True, capture_output=True)
    if p.returncode != 0:
        print("فشل الرفع:", (p.stderr or "")[:800]); sys.exit(1)
    print("تم الرفع.")

if __name__ == "__main__":
    main()
