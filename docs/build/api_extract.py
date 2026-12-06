# -*- coding: utf-8 -*-
"""Extract endpoint facts from src/index.js without hand-copying."""
import json, re

src = open('/home/sandbox/proto/src/index.js', encoding='utf-8').read()
lines = src.split('\n')

# locate route blocks: lines with "p === '/api/..." or "p.startsWith('/api/"
marks = []
for i, l in enumerate(lines):
    m = re.search(r"p === '([^']+)'", l)
    ms = re.search(r"p\.startsWith\('([^']+)'\)", l)
    if m and (m.group(1).startswith('/api/') or m.group(1) in ('/map', '/')):
        marks.append((i, m.group(1), l.strip()))
    elif ms:
        marks.append((i, ms.group(1) + '*', l.strip()))

blocks = []
for n, (i, path, head) in enumerate(marks):
    end = marks[n + 1][0] if n + 1 < len(marks) else len(lines)
    body = '\n'.join(lines[i:min(end, i + 120)])
    meth = re.findall(r"(?:req\.)?method === '(GET|POST|PUT|DELETE)'", body)
    gates = []
    for pat in [r"act\('(\w+)'", r"canSee\(sess,\s*'(\w+)'", r"need\(sess,\s*'(\w+)'",
                r"perm\(sess,\s*'(\w+)'", r"gate\(sess,\s*'(\w+)'"]:
        gates += re.findall(pat, body)
    keys = []
    for m in re.finditer(r'json\(\{(.*?)\}\)', body, re.S):
        keys += re.findall(r'(?:^|[,{\s])([A-Za-z_][\w]*)\s*:', m.group(1))[:12]
    blocks.append({'line': i + 1, 'path': path, 'head': head,
                   'methods': sorted(set(meth)) or ['GET'],
                   'gates': sorted(set(gates)), 'resp_keys': keys[:14]})

# screens from the client
app = open('/home/sandbox/proto/public/app-live.js', encoding='utf-8').read()
screens = re.findall(r"S\.(\w+)\s*=\s*function", app)
sections = re.findall(r"C\('([^']{2,40})'", app)
json.dump({'endpoints': blocks, 'screens': sorted(set(screens)),
           'section_titles': sorted(set(sections))},
          open('/tmp/db/api_extract.json', 'w'), ensure_ascii=False, indent=1)
print('endpoints', len(blocks), 'screens', len(set(screens)), 'section titles', len(set(sections)))
for b in blocks[:6]:
    print(b['line'], b['path'], b['methods'], b['gates'], b['resp_keys'][:6])
print('screens:', ', '.join(sorted(set(screens))))
