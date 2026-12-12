#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""خريطة تغطية المسارات: كل مسار API في الكود — أي اختبار بيلمسه؟

تحليل ساكن: بيدور على أسماء المسارات في src/index.js وبعدين بيدور عليها في tests/.
"""
import os
import re
import sys

ROOT = '/home/sandbox/proto'
SRC = os.path.join(ROOT, 'src', 'index.js')
TESTS = os.path.join(ROOT, 'tests')
OUT = os.path.join(ROOT, 'docs', 'COVERAGE-AUTO.md')

ROUTE_RE = re.compile(r'"(/api/[a-z0-9/_\-]+)"')


def main():
    src = open(SRC, encoding='utf-8').read()
    routes = sorted(set(ROUTE_RE.findall(src)))
    tests = {}
    for f in sorted(os.listdir(TESTS)):
        if f.endswith('.py'):
            tests[f] = open(os.path.join(TESTS, f), encoding='utf-8', errors='replace').read()
    # ٠.٢.٣: سكربتات القبول في scripts/ كمان بتلمس مسارات — بتتحسب مع الاختبارات
    SCRIPTS = os.path.join(ROOT, 'scripts')
    for f in sorted(os.listdir(SCRIPTS)):
        if f.endswith('-accept.py'):
            tests['scripts/' + f] = open(os.path.join(SCRIPTS, f), encoding='utf-8', errors='replace').read()

    rows = []
    for r in routes:
        hits = [t for t, body in tests.items() if r in body]
        rows.append((r, hits))

    covered = [r for r, h in rows if h]
    out = ['# خريطة تغطية المسارات (آلي)', '',
           'كل مسار `/api/...` في `src/index.js` — أي ملف اختبار بيلف عليه. ده فحص نصي: وجود المسار في الاختبار مش دليل إنه متغطي بكل حالاته.', '',
           '- المسارات في الكود: %d' % len(rows),
           '- ليها اختبار: %d' % len(covered),
           '- من غير اختبار: %d' % (len(rows) - len(covered)), '',
           '| المسار | الاختبارات |', '|---|---|']
    for r, h in rows:
        out.append('| `%s` | %s |' % (r, ' · '.join(h[:4]) if h else '**مفيش**'))
    md = '\n'.join(out) + '\n'
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(md)
    print('\n'.join(out[:7]))
    missing = [r for r, h in rows if not h]
    print('من غير اختبار: %s' % (', '.join(missing) if missing else 'مفيش'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
