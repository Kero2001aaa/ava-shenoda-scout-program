#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مشغّل اختبارات موحّد لبرنامج أڤا شنودة.

- يشغّل سيرفر واحد على قاعدة scout_test (مش القاعدة الحقيقية).
- يشغّل كل ملفات الاختبار واحد ورا التاني.
- لكل ملف: عدد التأكيدات الناجحة والفاشلة، الزمن، كود الخروج، وأثر البيانات (بصمة).
- مع --isolate: يرجّع بيانات القاعدة من نسخة محفوظة ويعيد تشغيل السيرفر قبل كل اختبار،
  عشان كل اختبار يبدأ من نفس الحالة ومن غير أثر اختبار قبله.
- مع --restore-every N: يرجّع القاعدة مرة واحدة كل N ملف بدل كل ملف (تقليل استهلاك القاعدة).
  أي ملف بيفشل جوه دفعة بيتعاد لوحده على قاعدة مرجّعة، والنتيجة المعتمدة هي بتاعة الإعادة.
- يكتب النتيجة JSON + جدول Markdown في مجلد التشغيل.

الاستخدام:
  python3 scripts/run-tests.py                          # كل الملفات على الحالة الحالية
  python3 scripts/run-tests.py --isolate /tmp/dbsnap/base
  python3 scripts/run-tests.py --only stage1.py --timeout 200
  python3 scripts/run-tests.py --list
"""
import argparse
import json
import os
import signal
import re
import subprocess
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util

_spec = importlib.util.spec_from_file_location(
    "db_snapshot", os.path.join(os.path.dirname(os.path.abspath(__file__)), "db-snapshot.py"))
db_snapshot = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(db_snapshot)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TESTS_DIR = os.path.join(ROOT, "tests")
PORT = 3999
BASE = "http://127.0.0.1:%d" % PORT
DB_URI_FILE = os.environ.get("SCOUT_DB_URI_FILE", "/tmp/test_uri.txt")

NOT_TESTS = {"_ledger_common.py"}

BASELINE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fingerprint-baseline.json")
FINGERPRINT_SQL = (
    "select count(*) || '|' || coalesce(md5(string_agg("
    "id::text||'~'||coalesce(name,'')||'~'||coalesce(phone1,'')||'~'||coalesce(phone2,'')||'~'||"
    "coalesce(phone3,'')||'~'||coalesce(extra_phone,'')||'~'||coalesce(stage,''), ',' order by id)), '-') "
    "from public.members"
)

RE_PASSFAIL = re.compile(r"pass\s*=\s*(\d+)\s+fail\s*=\s*(\d+)")
RE_PASSED_FAILED = re.compile(r"(\d+)\s+passed,\s*(\d+)\s+failed")
RE_PASS_LINE = re.compile(r"^\s*PASS\b", re.M)
RE_FAIL_LINE = re.compile(r"^\s*FAIL\b", re.M)


def db_uri():
    with open(DB_URI_FILE, encoding="utf-8") as f:
        return f.read().strip()


def psql(sql):
    r = subprocess.run(["psql", db_uri(), "-At", "-c", sql], capture_output=True, text=True)
    return (r.stdout or "").strip(), (r.stderr or "").strip()


def fingerprint():
    out, err = psql(FINGERPRINT_SQL)
    if err or "|" not in out:
        return {"members": None, "digest": None, "error": err or "no output"}
    count, digest = out.split("|", 1)
    return {"members": int(count), "digest": digest}


def load_baseline():
    try:
        with open(BASELINE_PATH, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def save_baseline(fp):
    with open(BASELINE_PATH, "w", encoding="utf-8") as f:
        json.dump({"members": fp.get("members"), "digest": fp.get("digest"),
                   "saved_at": time.strftime("%Y-%m-%dT%H:%M:%S")}, f, ensure_ascii=False, indent=1)


def parse_counts(text):
    pairs = RE_PASSFAIL.findall(text)
    if pairs:
        return sum(int(a) for a, _ in pairs), sum(int(b) for _, b in pairs), "summary"
    pairs = RE_PASSED_FAILED.findall(text)
    if pairs:
        return sum(int(a) for a, _ in pairs), sum(int(b) for _, b in pairs), "summary"
    p = len(RE_PASS_LINE.findall(text))
    f = len(RE_FAIL_LINE.findall(text))
    if p or f:
        return p, f, "lines"
    return 0, 0, "none"


def list_tests():
    return sorted(n for n in os.listdir(TESTS_DIR) if n.endswith(".py") and n not in NOT_TESTS)


def health(timeout=3):
    try:
        with urllib.request.urlopen(BASE + "/api/health", timeout=timeout) as r:
            if r.status == 200:
                return True, r.read().decode()
    except Exception as e:  # noqa: BLE001
        return False, str(e)
    return False, "status != 200"


class Server:
    def __init__(self, outdir):
        self.outdir = outdir
        self.proc = None
        self.logfile = None
        self.starts = 0

    def kill_strays(self):
        """بيقفل أي سيرفر قديم ماسك بورت الاختبار قبل ما نشغّل بتاعنا.
        من غير ده، health() بيبقى شغّال بفضل السيرفر القديم، والمشغّل يفتكر إن سيرفره قام،
        والاختبارات تروح لسيرفر تاني — ده اللي عمل فشل وهمي في stage2."""
        killed = []
        me = os.getpid()
        for pid in os.listdir("/proc"):
            if not pid.isdigit() or int(pid) == me:
                continue
            try:
                with open("/proc/%s/cmdline" % pid, "rb") as f:
                    cmd = f.read().replace(b"\0", b" ").decode("utf-8", "replace")
            except Exception:  # noqa: BLE001
                continue
            if "server.js" not in cmd:
                continue
            try:
                os.kill(int(pid), signal.SIGTERM)
                killed.append(int(pid))
            except Exception:  # noqa: BLE001
                pass
        if killed:
            time.sleep(3)
            for pid in killed:
                try:
                    os.kill(pid, signal.SIGKILL)
                except Exception:  # noqa: BLE001
                    pass
            time.sleep(1)
        return killed

    def start(self, wait=90):
        killed = self.kill_strays()
        if killed:
            deadline0 = time.time() + 20
            while time.time() < deadline0 and health(timeout=2)[0]:
                time.sleep(1)
            if health(timeout=2)[0]:
                return False, ("فيه سيرفر تاني ماسك البورت %d ومش راضي يقفل (%s) — اقفله وشغّلت تاني" % (PORT, killed))
            print("قفلت سيرفر قديم كان ماسك البورت: %s" % killed, flush=True)
        env = dict(os.environ)
        env.update({
            "DATABASE_URL": db_uri(),
            "DATA_MODE": "tables",
            "SCOUT_PASS": "TestMaster123!",
            "PORT": str(PORT),
        })
        self.logfile = open(os.path.join(self.outdir, "server.log"), "a", encoding="utf-8")
        self.proc = subprocess.Popen(
            ["node", "server.js"], cwd=ROOT, env=env, stdout=self.logfile,
            stderr=subprocess.STDOUT, start_new_session=True)
        self.starts += 1
        deadline = time.time() + wait
        while time.time() < deadline:
            if self.proc.poll() is not None:
                return False, ("السيرفر بتاعنا مات وهو بيقوم (غالبًا البورت %d كان مشغول) — شوف server.log" % PORT)
            ok, body = health()
            if ok:
                return True, body
            time.sleep(1.5)
        return False, "السيرفر مقامش"

    def stop(self):
        if self.proc is not None:
            try:
                self.proc.terminate()
                self.proc.wait(timeout=10)
            except Exception:  # noqa: BLE001
                try:
                    self.proc.kill()
                except Exception:  # noqa: BLE001
                    pass
            self.proc = None
        if self.logfile is not None:
            self.logfile.close()
            self.logfile = None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", default=None)
    ap.add_argument("--timeout", type=int, default=240, help="حد زمني لكل ملف بالثواني")
    ap.add_argument("--out", default=None)
    ap.add_argument("--isolate", default=None, help="مجلد النسخة المحفوظة للعزل")
    ap.add_argument("--restore-every", type=int, default=1,
                    help="يرجّع القاعدة مرة واحدة كل N ملف (1 = قبل كل ملف). بيقلل استهلاك القاعدة.")
    ap.add_argument("--no-recheck", action="store_true",
                    help="يمنع إعادة تشغيل الملفات الفاشلة منفردة (الافتراضي: بيعيدها)")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--baseline", default=BASELINE_PATH, help="ملف بصمة البيانات المرجعية")
    ap.add_argument("--write-baseline", action="store_true", help="يحفظ بصمة البيانات الحالية كمرجع")
    ap.add_argument("--allow-dirty", action="store_true", help="يسمح بالتشغيل لو البيانات مش مطابقة للمرجع")
    ap.add_argument("--fingerprint", action="store_true", help="يطبع بصمة البيانات الحالية ويقارنها بالمرجع")
    ap.add_argument("--resume", action="store_true",
                    help="يكمّل من results.partial.json: يتخطى الملفات اللي عدّت قبل كده")
    args = ap.parse_args()

    if args.fingerprint:
        fp = fingerprint()
        if fp.get("digest") is None:
            print("مش قادر أحسب البصمة: %s" % fp.get("error"))
            return 3
        if args.write_baseline:
            save_baseline(fp)
            print("بصمة البيانات اتحفظت: %s عضو · %s" % (fp.get("members"), fp.get("digest")))
            return 0
        base = load_baseline()
        print("الحالي: %s عضو · %s" % (fp.get("members"), fp.get("digest")))
        if base:
            print("المرجع: %s عضو · %s" % (base.get("members"), base.get("digest")))
            if fp.get("digest") != base.get("digest"):
                print("النتيجة: مش مطابقة")
                return 4
            print("النتيجة: مطابقة")
            return 0
        print("مفيش مرجع محفوظ")
        return 1

    tests = list_tests()
    if args.list:
        for t in tests:
            print(t)
        print("total: %d" % len(tests))
        return 0
    if args.only:
        tests = [t for t in tests if t in set(args.only)]
        missing = set(args.only) - set(tests)
        if missing:
            print("ملفات مش موجودة: %s" % ", ".join(sorted(missing)))
            return 2

    stamp = time.strftime("%Y%m%d-%H%M%S")
    outdir = args.out or os.path.join("/tmp/testruns", stamp)
    os.makedirs(outdir, exist_ok=True)

    done_rows = []
    if args.resume:
        prev = os.path.join(outdir, "results.partial.json")
        if os.path.exists(prev):
            with open(prev, encoding="utf-8") as f:
                done_rows = json.load(f).get("results", [])
            passed = {r["file"] for r in done_rows if r.get("status") == "PASS"}
            tests = [t for t in tests if t not in passed]
            print("استكمال: %d ملف خلصوا قبل كده، فاضل %d" % (len(passed), len(tests)), flush=True)

    started = time.time()
    server = Server(outdir)
    ok, body = server.start()
    if not ok:
        print("السيرفر مقامش: %s" % body)
        return 3
    print("السيرفر شغّال: %s" % body.strip()[:150], flush=True)

    before = fingerprint()
    base = load_baseline() if not args.write_baseline else None
    if args.write_baseline:
        save_baseline(before)
        print("بصمة البيانات اتحفظت: %s عضو · %s" % (before.get("members"), before.get("digest")), flush=True)
        base = load_baseline()
    if before.get("digest") is None:
        print("مش قادر أحسب بصمة البيانات: %s" % before.get("error"))
        return 3
    if base and before.get("digest") != base.get("digest") and not args.allow_dirty:
        print("وقفت: بصمة البيانات مش مطابقة للمرجع.")
        print("  المتوقع: %s عضو · %s" % (base.get("members"), base.get("digest")))
        print("  الحالي : %s عضو · %s" % (before.get("members"), before.get("digest")))
        print("  رجّع القاعدة من النسخة المحفوظة، أو شغّل بـ--allow-dirty لو ده مقصود، أو --write-baseline لو المرجع نفسه اتغير بقرار.")
        return 4
    dirty_runs = []
    results = list(done_rows)
    every = max(1, args.restore_every)
    batch_no = 0
    for i, name in enumerate(tests, 1):
        restore_s = 0.0
        first_of_batch = ((i - 1) % every == 0)
        if args.isolate and first_of_batch:
            batch_no += 1
            server.stop()
            restore_s = db_snapshot.restore(args.isolate)
            ok, body = server.start()
            if not ok:
                print("السيرفر مقامش بعد الإرجاع: %s" % body, flush=True)
                return 3
            if base:
                fp_r = fingerprint()
                if fp_r.get("digest") and fp_r.get("digest") != base.get("digest"):
                    dirty_runs.append({"file": "بعد إرجاع %s" % name, "members": fp_r.get("members"),
                                       "digest": fp_r.get("digest")})
        path = os.path.join(TESTS_DIR, name)
        t0 = time.time()
        timed_out = False
        try:
            r = subprocess.run([sys.executable, path], cwd=ROOT, capture_output=True,
                               text=True, timeout=args.timeout)
            out, err, rc = r.stdout or "", r.stderr or "", r.returncode
        except subprocess.TimeoutExpired as e:
            timed_out = True
            out = (e.stdout or "").decode("utf-8", "replace") if isinstance(e.stdout, bytes) else (e.stdout or "")
            err = (e.stderr or "").decode("utf-8", "replace") if isinstance(e.stderr, bytes) else (e.stderr or "")
            rc = -1
        dur = round(time.time() - t0, 1)
        with open(os.path.join(outdir, name.replace(".py", ".log")), "w", encoding="utf-8") as f:
            f.write("=== %s  rc=%s  %ss ===\n" % (name, rc, dur))
            f.write(out)
            if err:
                f.write("\n--- stderr ---\n" + err)
        p, fl, how = parse_counts(out + "\n" + err)
        after = fingerprint()
        # مع --isolate: الاختبار مسموح يغيّر البيانات لأنه بيتشال بعديه، والفحص الحقيقي بعد الإرجاع
        if base and not args.isolate and after.get("digest") and after.get("digest") != base.get("digest"):
            dirty_runs.append({"file": name, "members": after.get("members"), "digest": after.get("digest")})
        status = "FAIL" if (timed_out or rc != 0 or fl > 0) else ("PASS" if (p + fl) > 0 else "NO-ASSERTIONS")
        batch_status = status
        recheck = None
        # جوه دفعة مش معزولة: الفشل ممكن يكون أثر الملف اللي قبله. بنعيد الملف لوحده على قاعدة مرجّعة،
        # والنتيجة المعتمدة هي بتاعة الإعادة. من غير الإعادة دي هنبلّغ عن فشل مش حقيقي.
        if (status == "FAIL" and args.isolate and every > 1 and not first_of_batch
                and not args.no_recheck):
            server.stop()
            r_s = db_snapshot.restore(args.isolate)
            ok2, body2 = server.start()
            if not ok2:
                print("السيرفر مقامش بعد الإرجاع (إعادة تحقق %s): %s" % (name, body2), flush=True)
                return 3
            t1 = time.time()
            try:
                r2 = subprocess.run([sys.executable, path], cwd=ROOT, capture_output=True,
                                    text=True, timeout=args.timeout)
                o2, e2, rc2 = r2.stdout or "", r2.stderr or "", r2.returncode
                to2 = False
            except subprocess.TimeoutExpired as e:
                to2 = True
                o2 = (e.stdout or "").decode("utf-8", "replace") if isinstance(e.stdout, bytes) else (e.stdout or "")
                e2 = (e.stderr or "").decode("utf-8", "replace") if isinstance(e.stderr, bytes) else (e.stderr or "")
                rc2 = -1
            d2 = round(time.time() - t1, 1)
            p2, f2, how2 = parse_counts(o2 + "\n" + e2)
            with open(os.path.join(outdir, name.replace(".py", ".log")), "w", encoding="utf-8") as f:
                f.write("=== %s (دفعة) rc=%s  %ss ===\n" % (name, rc, dur))
                f.write(out)
                if err:
                    f.write("\n--- stderr ---\n" + err)
                f.write("\n=== %s (إعادة معزولة) rc=%s  %ss ===\n" % (name, rc2, d2))
                f.write(o2)
                if e2:
                    f.write("\n--- stderr ---\n" + e2)
            restore_s = round(restore_s + r_s, 1)
            dur = round(dur + d2, 1)
            recheck = {"status": ("FAIL" if (to2 or rc2 != 0 or f2 > 0) else
                                  ("PASS" if (p2 + f2) > 0 else "NO-ASSERTIONS")),
                       "pass": p2, "fail": f2, "rc": rc2, "seconds": d2}
            status = recheck["status"]
            p, fl, how = p2, f2, how2
            timed_out = to2
            rc = rc2
        row = {
            "file": name, "pass": p, "fail": fl, "assertions": p + fl, "count_method": how,
            "seconds": dur, "restore_seconds": restore_s, "rc": rc, "timed_out": timed_out,
            "status": status, "batch_status": batch_status, "recheck": recheck,
            "batch": batch_no, "members_after": after.get("members"),
            "digest_changed": before.get("digest") != after.get("digest"),
            "log": os.path.join(outdir, name.replace(".py", ".log")),
        }
        before = after
        results.append(row)
        # نسخة جزئية بعد كل ملف، عشان لو التشغيل اتقطع ما نضيّعش اللي خلص
        try:
            with open(os.path.join(outdir, "results.partial.json"), "w", encoding="utf-8") as pf:
                json.dump({"done": len(results), "of": len(tests), "results": results}, pf,
                          ensure_ascii=False, indent=1)
        except Exception:  # noqa: BLE001
            pass
        extra = ""
        if recheck:
            extra = " · الدفعة قالت %s والإعادة المعزولة %s" % (batch_status, status)
        print("[%d/%d] %-28s %-13s pass=%-4d fail=%-3d %5.1fs (عزل %.1fs)%s" % (
            i, len(tests), name, status, p, fl, dur, restore_s, extra), flush=True)

    # بعد آخر ملف كمان: من غير كده بتبقى فيه بقايا في القاعدة بعد ما التشغيل يخلص
    if args.isolate:
        try:
            db_snapshot.restore(args.isolate)
            print("القاعدة اترجعت بعد آخر ملف", flush=True)
        except Exception as e:  # noqa: BLE001
            print("تحذير: إرجاع القاعدة بعد آخر ملف فشل: %s" % e, flush=True)

    total_secs = round(time.time() - started, 1)
    summary = {
        "started_at": stamp,
        "finished_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "total_seconds": total_secs,
        "isolate": args.isolate,
        "server_starts": server.starts,
        "files": len(results),
        "passed": sum(1 for r in results if r["status"] == "PASS"),
        "failed": sum(1 for r in results if r["status"] == "FAIL"),
        "no_assertions": sum(1 for r in results if r["status"] == "NO-ASSERTIONS"),
        "restore_every": every,
        "restores": sum(1 for r in results if r["restore_seconds"]),
        "rechecked": sum(1 for r in results if r.get("recheck")),
        "assertions_pass": sum(r["pass"] for r in results),
        "assertions_fail": sum(r["fail"] for r in results),
        "results": results,
    }
    server.stop()
    with open(os.path.join(outdir, "results.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)

    lines = ["# نتيجة تشغيل الاختبارات — %s" % stamp, "",
             "ملفات: %d · ناجح: %d · فاشل: %d · بدون تأكيدات: %d · تأكيدات: %d ناجح / %d فاشل · الزمن: %.1f دقيقة" % (
                 summary["files"], summary["passed"], summary["failed"], summary["no_assertions"],
                 summary["assertions_pass"], summary["assertions_fail"], total_secs / 60.0),
             "", "| # | الملف | الحالة | ناجح | فاشل | الزمن (ث) | ملاحظة |", "|---|---|---|---|---|---|---|"]
    for i, r in enumerate(results, 1):
        note = "انتهى الوقت" if r["timed_out"] else ("rc=%s" % r["rc"] if r["rc"] else "")
        if r["count_method"] == "none" and not note:
            note = "مفيش سطر نتيجة"
        if r.get("recheck") and not note:
            note = "الدفعة: %s · الإعادة المعزولة: %s" % (r.get("batch_status"), r["status"])
        if r["digest_changed"]:
            note = (note + " · بصمة البيانات اتغيرت").strip()
        lines.append("| %d | %s | %s | %d | %d | %.1f | %s |" % (
            i, r["file"], r["status"], r["pass"], r["fail"], r["seconds"], note))
    md = "\n".join(lines) + "\n"
    with open(os.path.join(outdir, "summary.md"), "w", encoding="utf-8") as f:
        f.write(md)
    print("\n" + md)
    if dirty_runs:
        print("بصمة البيانات اتغيرت بعد %d ملف ومترجعتش:" % len(dirty_runs))
        for d in dirty_runs:
            print("  - %s · %s عضو · %s" % (d["file"], d["members"], d["digest"]))
        print("يعني الملف ده ساب أثر في البيانات الثابتة. لازم يتنضف أو يتسجل بقرار.")
    print("النتائج الكاملة: %s" % outdir)
    if summary["failed"] != 0:
        return 1
    return 5 if dirty_runs else 0


if __name__ == "__main__":
    sys.exit(main())
