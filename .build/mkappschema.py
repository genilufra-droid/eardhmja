#!/usr/bin/env python3
"""Mban 1:1 skemën e Supabase me bllokun SQL_SCHEMA të index.html.

Burimi i vërtetë = supabase/migrations/*.sql.  Skripti:
  --from-app   → nxjerr SQL_SCHEMA nga index.html, e ruan si 0001_init.sql (+ paralajmëron mose përputhje)
  (pa arg)     → bashkon migration-et në .build/app_schema.sql që p4.py e fut në faqe
"""
import re, sys, os, glob

ROOT = '/home/user'
MIG = os.path.join(ROOT, 'supabase', 'migrations')
OUT = os.path.join(ROOT, '.build', 'app_schema.sql')


def app_schema():
    h = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    i = h.index('const SQL_SCHEMA=`') + len('const SQL_SCHEMA=`')
    j = h.index('`;', i)
    return h[i:j].rstrip('\n')


def migrations(only_generated=True):
    """Vetëm shtresat e gjeneruara (0001-0004) = pjesa që futet në faqe si SQL_SCHEMA.
    Shtresat 0005+ jetojnë vetëm në Supabase (nuk duhet ` ose ${ sepse nuk janë
    brenda template literal-it të app-it)."""
    parts = []
    for f in sorted(glob.glob(os.path.join(MIG, '*.sql'))):
        if only_generated and int(os.path.basename(f).split('_')[0]) > 4:
            continue
        parts.append(open(f, encoding='utf-8').read().rstrip('\n'))
    return '\n\n'.join(parts)


if '--check' in sys.argv:
    a, m = app_schema(), migrations()
    print('(krahasohet vetëm 0001-0004; 0005+ janë shtresë shërbyese)')
    print('app: %d kark | migrations: %d kark' % (len(a), len(m)))
    norm = lambda s: re.sub(r'\s+', ' ', s).strip()
    print('1:1?', norm(a) == norm(m))
    if norm(a) != norm(m):
        la, lm = norm(a).split('. '), norm(m).split('. ')
        for k in range(max(len(la), len(lm))):
            x = la[k] if k < len(la) else '—'
            y = lm[k] if k < len(lm) else '—'
            if x != y:
                print('diff te fragmenti %d:\n  app : %s\n  fail: %s' % (k, x[:120], y[:120]))
                break
    sys.exit(0 if norm(a) == norm(m) else 1)

if '--from-app' in sys.argv:
    sql = app_schema()
    assert '`' not in sql and '${' not in sql, 'SQL_SCHEMA përmban ` ose ${ — rrezikon template literal'
    open(os.path.join(MIG, '0001_init.sql'), 'w', encoding='utf-8').write(sql + '\n')
    print('0001_init.sql: %d kark, %d rreshta' % (len(sql), sql.count('\n') + 1))
    sys.exit(0)

sql = migrations()
assert '`' not in sql and '${' not in sql, 'formati i SQL dëmton template literal-in (0001-0004)'
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(sql + '\n')
print('app_schema.sql: %d skedarë (0001-0004), %d kark' % (len(glob.glob(os.path.join(MIG, '000[1-4]*.sql'))), len(sql)))
