#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
سناب شوت لبيانات قاعدة الاختبار (scout_test) وإرجاعها.

الفكرة: المخطط مش بيتغير بين الاختبارات، اللي بيتغير هو البيانات.
فبناخد نسخة من بيانات كل جداول public مرة واحدة، وبعدها نرجّعها قبل كل اختبار،
عشان كل اختبار يبدأ من نفس الحالة بالظبط.

الاستخدام:
  python3 scripts/db-snapshot.py save    /tmp/dbsnap/base
  python3 scripts/db-snapshot.py restore /tmp/dbsnap/base
  python3 scripts/db-snapshot.py show    /tmp/dbsnap/base
"""
import json
import os
import subprocess
import sys
import time

DB_URI_FILE = os.environ.get("SCOUT_DB_URI_FILE", "/tmp/test_uri.txt")


def uri():
    with open(DB_URI_FILE, encoding="utf-8") as f:
        return f.read().strip()


def psql(sql, stdin_bytes=None, capture=True):
    cmd = ["psql", uri(), "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-c", sql]
    r = subprocess.run(cmd, input=stdin_bytes, capture_output=capture)
    return r


def psql_file(path):
    cmd = ["psql", uri(), "-v", "ON_ERROR_STOP=1", "-q", "-f", path]
    return subprocess.run(cmd, capture_output=True, text=True)


def tables():
    r = psql("select tablename from pg_tables where schemaname='public' order by 1")
    if r.returncode != 0:
        raise SystemExit("فشل قراءة أسماء الجداول: %s" % (r.stderr or b"").decode("utf-8", "replace"))
    return [l for l in (r.stdout or b"").decode("utf-8").splitlines() if l.strip()]


def count_rows(t):
    r = psql('select count(*) from public."%s"' % t)
    try:
        return int((r.stdout or b"").decode().strip())
    except ValueError:
        return -1


def save(outdir):
    """بياخد نسخة من بيانات كل الجداول في جلسة psql واحدة (أسرع بكتير من اتصال لكل جدول)."""
    os.makedirs(outdir, exist_ok=True)
    ts = tables()
    lines = ["\\set ON_ERROR_STOP on"]
    for t in ts:
        path = os.path.join(outdir, t + ".copy")
        if os.path.exists(path):
            os.remove(path)
        lines.append("\\copy public.\"%s\" to '%s'" % (t, path.replace("'", "''")))
    script = os.path.join(outdir, "_save.sql")
    with open(script, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    t0 = time.time()
    r = psql_file(script)
    if r.returncode != 0:
        raise SystemExit("فشل النسخ: %s" % (r.stderr or r.stdout))
    manifest = {"saved_at": time.strftime("%Y-%m-%dT%H:%M:%S"), "tables": [], "dir": outdir}
    total = 0
    for t in ts:
        path = os.path.join(outdir, t + ".copy")
        size = os.path.getsize(path) if os.path.exists(path) else 0
        rows = 0
        if size:
            with open(path, "rb") as f:
                rows = f.read().count(b"\n")
        total += size
        manifest["tables"].append({"name": t, "rows": rows, "bytes": size})
    manifest["total_bytes"] = total
    manifest["seconds"] = round(time.time() - t0, 1)
    with open(os.path.join(outdir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print("اتحفظت نسخة: %d جدول · %.1f كيلوبايت · %.1f ثانية" % (
        len(manifest["tables"]), total / 1024.0, manifest["seconds"]))
    return manifest


def _load_order(names):
    """ترتيب الجداول حسب الاعتماديات: الجدول اللي بيتعمله reference يتحمّل الأول."""
    r = psql("select conrelid::regclass::text, confrelid::regclass::text from pg_constraint "
             "where contype='f' and connamespace='public'::regnamespace")
    edges = []
    for line in (r.stdout or b"").decode("utf-8").splitlines():
        if "|" in line:
            a, b = line.split("|", 1)
            a = a.split(".")[-1].strip('"')
            b = b.split(".")[-1].strip('"')
            if a in names and b in names and a != b:
                edges.append((a, b))
    deps = {n: set() for n in names}
    for a, b in edges:
        deps[a].add(b)
    order, done = [], set()
    progress = True
    while progress and len(order) < len(names):
        progress = False
        for n in names:
            if n in done:
                continue
            if deps[n] <= done:
                order.append(n)
                done.add(n)
                progress = True
    for n in names:  # لو فيه دورة، الباقي بالترتيب الأبجدي
        if n not in done:
            order.append(n)
    return order


def restore(indir):
    """بيرجّع البيانات زي ما كانت: يفضّي الجداول ويحمّلها بترتيب الاعتماديات."""
    with open(os.path.join(indir, "manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    names = [t["name"] for t in manifest["tables"]]
    order = _load_order(names)
    lines = ["\\set ON_ERROR_STOP on", "begin;"]
    lines.append("truncate table " + ", ".join('public."%s"' % n for n in names) + " cascade;")
    for n in order:
        p = os.path.join(indir, n + ".copy")
        lines.append("\\copy public.\"%s\" from '%s'" % (n, p.replace("'", "''")))
    lines.append("commit;")
    script = os.path.join(indir, "_restore.sql")
    with open(script, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    t0 = time.time()
    r = psql_file(script)
    dur = round(time.time() - t0, 1)
    if r.returncode != 0:
        raise SystemExit("فشل الإرجاع: %s" % (r.stderr or r.stdout))
    return dur


def show(indir):
    with open(os.path.join(indir, "manifest.json"), encoding="utf-8") as f:
        m = json.load(f)
    print("اتحفظت: %s · %d جدول · %.1f كيلوبايت" % (m["saved_at"], len(m["tables"]), m["total_bytes"] / 1024.0))
    for t in m["tables"]:
        if t["rows"]:
            print("  %-18s %6d صف" % (t["name"], t["rows"]))


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    cmd, path = sys.argv[1], sys.argv[2]
    if cmd == "save":
        save(path)
    elif cmd == "restore":
        print("اترجعت في %.1f ثانية" % restore(path))
    elif cmd == "show":
        show(path)
    else:
        print("أمر غير معروف: %s" % cmd)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
