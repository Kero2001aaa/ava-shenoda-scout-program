#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""سجل الميجريشن المرقّم (خطوة ٢.١.٢): بيرتب ملفات migrations-*.sql بتاريخ أول إضافة ويطلع جدول مرقّم."""
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git(*args):
    r = subprocess.run(['git'] + list(args), cwd=ROOT, capture_output=True, text=True)
    return (r.stdout or '').strip()


def main():
    files = sorted(f for f in os.listdir(ROOT) if f.startswith('migrations-') and f.endswith('.sql'))
    info = {}
    for f in files:
        out = git('log', '--diff-filter=A', '--format=%ad|%h', '--date=short', '--', f)
        first = out.split('\n')[0] if out else ''
        date, _, commit = first.partition('|')
        with open(os.path.join(ROOT, f), encoding='utf-8') as fh:
            head = ''
            for line in fh:
                if line.strip():
                    head = line.strip()
                    break
        desc = re.sub(r'^--\s*', '', head)[:90]
        info[f] = {'date': date or '؟', 'commit': commit or '؟', 'desc': desc}

    order = sorted(files, key=lambda f: (info[f]['date'], f))
    lines = ['# سجل الميجريشن المرقّم', '',
             'كل ملف تغيير في المخطط له رقم ثابت وترتيب. الترتيب مأخوذ من تاريخ أول إضافة للملف في git.', '',
             '| # | الملف | التاريخ | الكوميت | الغرض |', '|---|---|---|---|---|']
    for i, f in enumerate(order, 1):
        d = info[f]
        lines.append('| %02d | `%s` | %s | `%s` | %s |' % (i, f, d['date'], d['commit'], d['desc']))
    lines += ['', 'عدد الملفات: %d' % len(order), '']
    md = '\n'.join(lines)
    with open(os.path.join(ROOT, 'docs', 'MIGRATIONS.md'), 'w', encoding='utf-8') as fh:
        fh.write(md)
    print(md)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
