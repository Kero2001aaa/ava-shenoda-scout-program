# -*- coding: utf-8 -*-
"""Parse CREATE TABLE statements from sqlite_master into a structured schema."""
import json, re

SKIP = {'_cf_KV', 'd1_migrations', 'meta', 'sessions', 'sheet_sources', 'sync_changes', 'sync_runs'}


def split_top(s):
    out, depth, cur, q = [], 0, '', None
    for ch in s:
        if q:
            cur += ch
            if ch == q:
                q = None
            continue
        if ch in '"\'':
            q = ch
            cur += ch
            continue
        if ch == '(':
            depth += 1
            cur += ch
            continue
        if ch == ')':
            depth -= 1
            cur += ch
            continue
        if ch == ',' and depth == 0:
            out.append(cur.strip())
            cur = ''
            continue
        cur += ch
    if cur.strip():
        out.append(cur.strip())
    return out


def unq(n):
    return n.strip().strip('"').strip("'").strip('`').strip('[').strip(']')


def parse_table(sql):
    m = re.search(r'\((.*)\)\s*(WITHOUT ROWID|STRICT)?\s*$', sql, re.S)
    body = m.group(1)
    cols, cons = [], []
    for item in split_top(body):
        low = item.lower()
        if low.startswith(('constraint', 'primary key', 'unique', 'check', 'foreign key')):
            cons.append(item)
            continue
        toks = item.split(None, 1)
        name = unq(toks[0])
        rest = toks[1] if len(toks) > 1 else ''
        tm = re.match(r'^([A-Za-z ]+?)(?=\s+(NOT|NULL|DEFAULT|PRIMARY|UNIQUE|REFERENCES|CHECK|COLLATE|GENERATED)\b|$)', rest, re.I)
        typ = (tm.group(1).strip() if tm else '').strip()
        constraints = rest[len(typ):].strip()
        cols.append({'name': name, 'type': typ, 'constraints': constraints})
    return cols, cons


def main():
    tables = json.load(open('/tmp/db/tables.json'))
    idx = json.load(open('/tmp/db/idx.json'))
    out = {'tables': [], 'relations': [], 'indexes': []}
    for t in tables:
        if t['name'] in SKIP:
            continue
        cols, cons = parse_table(t['sql'])
        fks = []
        for c in cols:
            m = re.search(r'REFERENCES\s+"?(\w+)"?\s*(?:\(\s*"?(\w+)"?\s*\))?', c['constraints'], re.I)
            if m:
                fks.append({'from': c['name'], 'ref': m.group(1), 'to': m.group(2) or 'id'})
        for c in cons:
            m = re.search(r'FOREIGN\s+KEY\s*\(\s*"?(\w+)"?\s*\)\s*REFERENCES\s+"?(\w+)"?\s*(?:\(\s*"?(\w+)"?\s*\))?', c, re.I)
            if m:
                fks.append({'from': m.group(1), 'ref': m.group(2), 'to': m.group(3) or 'id'})
        pk = [c['name'] for c in cols if 'PRIMARY KEY' in c['constraints'].upper()]
        for c in cons:
            m = re.match(r'PRIMARY\s+KEY\s*\(([^)]*)\)', c, re.I)
            if m:
                pk = [unq(x) for x in m.group(1).split(',')]
        out['tables'].append({'name': t['name'], 'sql': t['sql'], 'cols': cols,
                              'constraints': cons, 'pk': pk, 'fks': fks,
                              'has_rowid': 'WITHOUT ROWID' not in t['sql'].upper()})
        for f in fks:
            out['relations'].append({'child': t['name'], 'col': f['from'], 'parent': f['ref'], 'pcol': f['to']})
    for i in idx:
        out['indexes'].append({'name': i['name'], 'table': i['tbl_name'], 'sql': i['sql']})
    json.dump(out, open('/tmp/db/schema_parsed.json', 'w'), ensure_ascii=False, indent=1)
    print('tables', len(out['tables']), 'relations', len(out['relations']), 'indexes', len(out['indexes']))


if __name__ == '__main__':
    main()
