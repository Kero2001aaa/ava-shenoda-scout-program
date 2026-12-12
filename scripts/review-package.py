#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""باكدج مراجعة لخطوة واحدة — للمراجع الخارجي (كود/أمان/منتج).

بيجمّع في فولدر واحد:
  1) change.patch      — diff الكوميت (الملفات المتغيرة بس، بدون أي ملفات مولّدة)
  2) tests.txt         — نص نتيجة الفحص الكامل (السويت) + نص سكربت القبول
  3) screenshots/      — اللقطات على ٣٩٠ بكسل زي ما هي
  4) summary.md        — سطرين: إيه اللي اتغير وليه + قايمة الملفات + أرقام الفحص

الاستخدام:
  python3 scripts/review-package.py --step D-92 --commit f79c261 --base f79c261^ \\
      --suite-log /tmp/suite.log --accept-log /tmp/accept.log \\
      --shots /downloads/v-member-profile-390.png /downloads/v-member-pass-390.png \\
      --what "..." --why "..." --out /downloads/review/D-92
"""
import argparse, os, shutil, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def sh(args):
    p = subprocess.run(args, cwd=ROOT, capture_output=True, text=True)
    return p.returncode, (p.stdout or ""), (p.stderr or "")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--step", required=True)
    ap.add_argument("--commit", required=True)
    ap.add_argument("--base", default=None, help="الكوميت اللي قبله (افتراضي: <commit>^)")
    ap.add_argument("--suite-log", default=None)
    ap.add_argument("--accept-log", action="append", default=[])
    ap.add_argument("--shots", nargs="*", default=[])
    ap.add_argument("--what", required=True)
    ap.add_argument("--why", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    base = a.base or (a.commit + "^")
    out = a.out
    os.makedirs(out, exist_ok=True)
    os.makedirs(os.path.join(out, "screenshots"), exist_ok=True)

    # ١) الـ diff
    rc, diff, err = sh(["git", "diff", "--stat=200", base + ".." + a.commit])
    rc2, patch, err2 = sh(["git", "diff", "--no-color", base + ".." + a.commit])
    if rc or rc2:
        print("git diff فشل:", err or err2)
        return 1
    with open(os.path.join(out, "change.patch"), "w", encoding="utf-8") as f:
        f.write("# %s → %s\n" % (base, a.commit))
        f.write(patch)
    changed = [l for l in diff.strip().splitlines() if l.strip() and "changed" not in l]

    # ٢) نتيجة الفحص
    parts = []
    parts.append("=" * 70)
    parts.append("السويت الكاملة")
    parts.append("=" * 70)
    if a.suite_log and os.path.exists(a.suite_log):
        parts.append(open(a.suite_log, encoding="utf-8", errors="replace").read())
    else:
        parts.append("(مفيش لوج سويت مرفق)")
    for i, path in enumerate(a.accept_log, 1):
        parts.append("")
        parts.append("=" * 70)
        parts.append("سكربت قبول %d" % i)
        parts.append("=" * 70)
        if os.path.exists(path):
            parts.append(open(path, encoding="utf-8", errors="replace").read())
        else:
            parts.append("(مفيش لوج: %s)" % path)
    with open(os.path.join(out, "tests.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(parts))

    # ٣) اللقطات
    shots = []
    for s in a.shots:
        if os.path.exists(s):
            dst = os.path.join(out, "screenshots", os.path.basename(s))
            shutil.copy2(s, dst)
            shots.append(os.path.basename(s))
        else:
            print("لقطة مش موجودة:", s)

    # ٤) الملخص
    rc, subj, _ = sh(["git", "log", "-1", "--pretty=%s", a.commit])
    rc, when, _ = sh(["git", "log", "-1", "--pretty=%ci", a.commit])
    lines = []
    lines.append("# باكدج مراجعة — %s" % a.step)
    lines.append("")
    lines.append("**الكوميت:** `%s` · %s" % (a.commit, (when or "").strip()))
    lines.append("")
    lines.append("## إيه اللي اتغير")
    lines.append("")
    lines.append(a.what.strip())
    lines.append("")
    lines.append("## ليه")
    lines.append("")
    lines.append(a.why.strip())
    lines.append("")
    lines.append("## الملفات المتغيرة")
    lines.append("")
    for l in changed:
        lines.append("- `%s`" % l.strip())
    lines.append("")
    lines.append("## المحتوى")
    lines.append("")
    lines.append("- `change.patch` — التغيير كامل (الملفات المتغيرة بس)")
    lines.append("- `tests.txt` — نتيجة السويت + سكربتات القبول كنص")
    lines.append("- `screenshots/` — %d لقطة على ٣٩٠ بكسل: %s" % (len(shots), " · ".join(shots) if shots else "—"))
    lines.append("")
    lines.append("## ملاحظات للمراجع")
    lines.append("")
    lines.append("- كل الأرقام في اللقطات من بيانات مصطنعة («فرد تجريبي»)، مفيش اسم أو تليفون أو رقم قومي حقيقي.")
    lines.append("- التغيير على فرع `slice2-writes` بس. مفيش دمج على main ولا نشر على البرنامج الحيّ.")
    lines.append("")
    lines.append("_اتولّد آليًا بـ `scripts/review-package.py` في %s_" % datetime.datetime.now().strftime("%Y-%m-%d %H:%M"))
    with open(os.path.join(out, "summary.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    total = 0
    for r, _, fs in os.walk(out):
        for x in fs:
            total += os.path.getsize(os.path.join(r, x))
    print("الباكدج:", out)
    print("ملفات:", len(os.listdir(out)) - 1 + len(shots), "· الحجم: %.1f كيلو" % (total / 1024.0))
    for r, _, fs in os.walk(out):
        for x in sorted(fs):
            p = os.path.join(r, x)
            print("  %-40s %7.1f كيلو" % (os.path.relpath(p, out), os.path.getsize(p) / 1024.0))
    return 0


if __name__ == "__main__":
    sys.exit(main())
