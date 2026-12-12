#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
بيحوّل نتيجة التشغيل (results.json) لجدول Markdown ينفع يتحط في سجل التنفيذ،
ولملف حالات ينفع يتقرأ في صفحة الخطة (plan-status.json).

  python3 scripts/results-to-ledger.py /tmp/testruns/baseline/results.json
"""
import json
import sys


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "/tmp/testruns/baseline/results.json"
    with open(path, encoding="utf-8") as f:
        s = json.load(f)
    print("### نتيجة التشغيل الكامل — %s" % s.get("finished_at", ""))
    print("ملفات: %d · ناجح: %d · فاشل: %d · بدون تأكيدات: %d · تأكيدات: %d ناجح / %d فاشل · الزمن: %.1f دقيقة"
          % (s["files"], s["passed"], s["failed"], s["no_assertions"],
             s["assertions_pass"], s["assertions_fail"], s["total_seconds"] / 60.0))
    print()
    print("| # | الملف | الحالة | ناجح | فاشل | الزمن (ث) | ملاحظة |")
    print("|---|---|---|---|---|---|---|")
    for i, r in enumerate(s["results"], 1):
        note = "انتهى الوقت" if r.get("timed_out") else ("rc=%s" % r["rc"] if r.get("rc") else "")
        if r.get("count_method") == "none" and not note:
            note = "مفيش سطر نتيجة"
        if r.get("digest_changed"):
            note = (note + " · بصمة البيانات اتغيرت").strip()
        print("| %d | %s | %s | %d | %d | %.1f | %s |" % (
            i, r["file"], r["status"], r["pass"], r["fail"], r["seconds"], note))
    print()
    print("### حالات للمرحلة ١ (للصفحة)")
    print(json.dumps({
        "١.١.١": {"status": "VERIFIED",
                  "note": "التشغيل الكامل: %d ملف · ناجح %d · فاشل %d · تأكيدات %d/%d · %.0f دقيقة"
                          % (s["files"], s["passed"], s["failed"],
                             s["assertions_pass"], s["assertions_pass"] + s["assertions_fail"],
                             s["total_seconds"] / 60.0)}
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
