#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تقرير تغطية التدقيق (خطوة ٢.٢.٢): كل مسار كتابة POST — هل بيكتب سطر في audit؟

تحليل ساكن للكود: بيدور على تعريفات المسارات، وبيفحص جسم كل مسار لحد المسار اللي بعده.
"""
import re
import sys

SRC = '/home/sandbox/proto/src/index.js'
OUT = '/home/sandbox/proto/docs/AUDIT-COVERAGE.md'

ROUTE_RE = re.compile(r'p === "(/api/[^"]+)"\s*&&\s*req\.method === "POST"')
AUDIT_RE = re.compile(r'logEdit\(|docLog\(|INSERT INTO audit|auditInsert\(')


def main():
    lines = open(SRC, encoding='utf-8').read().split('\n')
    hits = []
    for i, ln in enumerate(lines):
        m = ROUTE_RE.search(ln)
        if m:
            hits.append((i, m.group(1)))

    text = '\n'.join(lines)
    offsets = []
    pos = 0
    for ln in lines:
        offsets.append(pos)
        pos += len(ln) + 1

    def block_end(start_line):
        """يرجع رقم السطر اللي بيقفل بلوك المسار بمطابقة الأقواس."""
        i = offsets[start_line]
        # أول { بعد تعريف المسار
        j = text.find('{', i)
        if j < 0:
            return min(start_line + 60, len(lines) - 1)
        depth = 0
        k = j
        while k < len(text):
            ch = text[k]
            if ch == '{':
                depth += 1
            elif ch == '}':
                depth -= 1
                if depth == 0:
                    break
            k += 1
        # نحوّل الإزاحة لرقم سطر
        lo, hi = 0, len(offsets) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if offsets[mid] <= k:
                lo = mid
            else:
                hi = mid - 1
        return lo

    rows = []
    for idx, (i, route) in enumerate(hits):
        # جسم المسار = من سطره لحد المسار اللي بعده، وبنسيب هامش ٨٠ سطر بعد كده
        # عشان الاستدعاءات اللي بتيجي بعد فرع شرطي جوه نفس المسار
        nxt = hits[idx + 1][0] if idx + 1 < len(hits) else len(lines) - 1
        end = min(max(nxt, i + 40) + 80, len(lines))
        body = '\n'.join(lines[i:end])
        writes_audit = bool(AUDIT_RE.search(body))
        rows.append((route, i + 1, writes_audit))

    covered = sum(1 for r in rows if r[2])
    out = ['# تغطية التدقيق لمسارات الكتابة (٢.٢.٢)', '',
           'كل مسار POST في `src/index.js`: هل بيكتب سطر تدقيق (`logEdit` أو `docLog` أو `INSERT INTO audit`)?', '',
           '- مسارات الكتابة: %d' % len(rows),
           '- فيها تدقيق: %d' % covered,
           '- من غير تدقيق: %d' % (len(rows) - covered), '',
           '| المسار | السطر | تدقيق |', '|---|---|---|']
    for route, line, ok in rows:
        out.append('| `%s` | %d | %s |' % (route, line, 'أيوة' if ok else '**لأ**'))
    md = '\n'.join(out) + '\n'
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(md)
    print('\n'.join(out[:8]))
    print('...')
    print('الملف: %s' % OUT)
    return 0


if __name__ == '__main__':
    sys.exit(main())
