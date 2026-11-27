#!/usr/bin/env python3
"""Npaj 0001_init.sql (i marë nga app-i) në shtresa të deployueshme + aplikoi 5 ndreqjet reale."""
import re, os
MIG = '/home/user/supabase/migrations'
src = open(os.path.join(MIG, '0001_init.sql'), encoding='utf-8').read()

# ── ndreqjet (pa këto migrimi dështon ose RLS-s’ka kuptim) ──
from schema_fixes import FIXES, apply_all

src = apply_all(src)
open(os.path.join(MIG, '0001_init.sql'), 'w', encoding='utf-8').write(src)

# ── ndarja në pohime (respekton $$ … $$ dhe '…') ──
def stmts(sql):
    """Ndan SQL në pohime: respekton $$ … $$, '…' (me '' të dyfishuar) dhe komente --."""
    out, buf, pend, i = [], [], [], 0
    def flush(tail=False):
        body = ''.join(buf).strip()
        head = ''.join(pend).strip()
        if body:
            out.append((head + '\n' + body) if head else body)
        buf.clear(); pend.clear()
    while i < len(sql):
        if sql.startswith('$$', i):
            j2 = sql.index('$$', i + 2) + 2
            (buf if buf else pend).append(sql[i:j2]); i = j2; continue
        c = sql[i]
        if c == "'":
            j2 = i + 1
            while j2 < len(sql):
                if sql[j2] == "'":
                    if sql[j2:j2+2] == "''": j2 += 2; continue
                    break
                j2 += 1
            buf.append(sql[i:j2+1]); i = j2 + 1; continue
        if c == '-' and sql[i:i+2] == '--':
            j2 = sql.find('\n', i)
            j2 = len(sql) if j2 < 0 else j2
            (buf if buf else pend).append(sql[i:j2 + 1] if j2 < len(sql) else sql[i:j2]); i = j2 + 1; continue
        if c == ';':
            flush(); i += 1; continue
        if c.isspace() and not buf:
            i += 1; continue
        buf.append(c); i += 1
    if ''.join(buf).strip() or pend:
        flush()
    return out


S = stmts(src)
print('pohime:', len(S))
BUCKET = {'0001_tables': [], '0002_semantic': [], '0003_indexes': [], '0004_rls': []}
for s in S:
    low = re.sub(r'^--.*$', '', s, flags=re.M).strip().lower()
    if low.startswith('create index') or low.startswith('create unique index'):
        b = '0003_indexes'
    elif low.startswith('create view') or low.startswith('create materialized view'):
        b = '0002_semantic'
    elif low.startswith('create policy') or 'enable row level security' in low or low.startswith('grant') or low.startswith('revoke'):
        b = '0004_rls'
    else:
        b = '0001_tables'
    BUCKET[b].append(s)
for k, v in BUCKET.items():
    print(' ', k, len(v))
NAMES = {'0001_tables': '0001_tables.sql', '0002_semantic': '0002_semantic.sql',
         '0003_indexes': '0003_indexes.sql', '0004_rls': '0004_rls.sql'}
HEAD = {'0001_tables': '-- 0001 · Shtresa bazë: enumerimet, tabelat, trigger-i i intercompany\n-- Ekzekutohet si migrim në një projekt të RI Supabase (arkiva nuk preket).\n',
        '0002_semantic': '-- 0002 · Shtresa semantike: 114 raportet + asistenti lexojnë NGA KËTO, jo nga tabelat e zhveshura.\n',
        '0003_indexes': '-- 0003 · Indeksit për shtegjet reale të raporteve (grupim + filtrat)\n',
        '0004_rls': '-- 0004 · RLS: secili përdorues sheh vetëm kompanitë ku ka membership (dhe magazinën/Aktivitetin e vet)\n'}
def norm(x):
    x = x.rstrip()
    if not x.endswith(';'):
        x = x + ';'
    # komenti që vjen pas ';' bashkëngjitur (nga parseri) ribushtohet poshtë pohimit
    return x
for k, v in BUCKET.items():
    body = '\n\n'.join(norm(x) for x in v)
    open(os.path.join(MIG, NAMES[k]), 'w', encoding='utf-8').write(HEAD[k] + '\n' + body + '\n')
os.remove(os.path.join(MIG, '0001_init.sql'))
print('u shkruan 4 skedarë')
