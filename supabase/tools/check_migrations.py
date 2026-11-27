#!/usr/bin/env python3
"""Kontroll static i migrimeve Supabase (pa Postgres në sandbox).

Përdorim:  python3 supabase/tools/check_migrations.py [--verbose]
Del me kod jo-zero nëse gjendet gabim që do e ndalonte `supabase db push`.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MIG = os.path.join(ROOT, 'supabase', 'migrations')
APP = os.path.join(ROOT, 'index.html')
VERBOSE = '--verbose' in sys.argv

# ---------------- leximi i skedarëve ----------------
files = sorted(f for f in os.listdir(MIG) if f.endswith('.sql'))
sql_by_file = {f: open(os.path.join(MIG, f), encoding='utf-8').read() for f in files}
full = '\n\n'.join(sql_by_file[f] for f in files)


def statements(sql):
    """Ndan në pohime duke respektuar '…', $$…$$ dhe komente --."""
    out, buf, i = [], [], 0
    while i < len(sql):
        if sql.startswith('$$', i):
            j = sql.index('$$', i + 2) + 2
            buf.append(sql[i:j]); i = j; continue
        c = sql[i]
        if c == "'":
            j = i + 1
            while j < len(sql):
                if sql[j] == "'":
                    if sql[j:j + 2] == "''": j += 2; continue
                    break
                j += 1
            buf.append(sql[i:j + 1]); i = j + 1; continue
        if c == '-' and sql[i:i + 2] == '--':
            j = sql.find('\n', i)
            j = len(sql) if j < 0 else j
            buf.append(sql[i:j + 1] if j < len(sql) else sql[i:j]); i = j + 1; continue
        if c == ';':
            buf.append(';'); out.append(''.join(buf).strip()); buf = []
            i += 1; continue
        buf.append(c); i += 1
    if ''.join(buf).strip():
        out.append(''.join(buf).strip())
    return [s for s in out if strip_comments(s).strip() not in ('', ';')]


def strip_comments(s):
    s = re.sub(r'--[^\n]*', '', s)
    return s.strip()


ERR, WARN, INFO = [], [], []


def err(m): ERR.append(m)
def warn(m): WARN.append(m)
def info(m): INFO.append(m)


# ---------------- 1. balanci i kllapave / thonjëzave / $$ ----------------
def code_only(sql):
    """Heq komentet -- … \n (skedari i vetëm që numëron thonjëza duhet t'i përjashtojë)."""
    return re.sub(r'--[^\n]*', '', sql)

WORDQUOTE = re.compile(r"[A-Za-zËëÇç]'[A-Za-zËëÇç]")
for f in files:
    s = code_only(sql_by_file[f])
    for mm in WORDQUOTE.finditer(s):
        err('%s: thonjëz brenda tekstit SQL (duhet dyfishuar ’’ ose sipas shqipes t’): …%s…'
            % (f, s[max(0, mm.start() - 24):mm.start() + 24].replace('\n', ' ')))
    if s.count("'") % 2:
        err('%s: numri i thonjëzave është tek (%d)' % (f, s.count("'")))
    if s.count('$$') % 2:
        err('%s: dollar-quote i pambyllur (%d)' % (f, s.count('$$')))
    for st in statements(s):
        body = strip_comments(st)
        if body.count('(') != body.count(')'):
            err('%s: kllapa e pambyllur në: %s' % (f, body[:70]))
        if not body.rstrip().endswith(';'):
            warn('%s: pohim pa ; në fund: %s' % (f, body[-60:]))

# ---------------- 2. tabela/kolonat (nga create table) ----------------
def balanced(sql, start):
    """Kthen trupin brenda kllapës që fillon te `start` (indeksi i '(')."""
    depth, i = 0, start
    while i < len(sql):
        if sql[i] == '(': depth += 1
        elif sql[i] == ')':
            depth -= 1
            if depth == 0: return sql[start + 1:i], i
        elif sql[i] == "'":
            i += 1
            while i < len(sql) and sql[i] != "'": i += 1
        i += 1
    return None, i

tables = {}
for st in statements(full):
    body = strip_comments(st)
    m = re.match(r'create table(?: if not exists)?\s+([a-z_.]+)\s*\(', body, re.I)
    if not m:
        continue
    name = m.group(1).split('.')[-1]
    inner, _ = balanced(body, body.index('(', m.end() - 1))
    if inner is None:
        err('%s: trup i pambyllur i tabelës' % name); continue
    cols, depth, cur = [], 0, ''
    for ch in inner:
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ',' and depth == 0:
            cols.append(cur); cur = ''
        else:
            cur += ch
    cols.append(cur)
    names = []
    for c in cols:
        c = re.sub(r'--[^\n]*', '', c).strip()
        mm = re.match(r'^([a-z_][a-z0-9_]*)\b', c, re.I)
        if mm and not re.match(r'^(primary|foreign|unique|check|constraint)\b', c, re.I):
            names.append(mm.group(1))
    tables.setdefault(name, set()).update(names)
PLATFORM = {'objects': ('bucket_id', 'name', 'id'), 'buckets': ('id', 'name', 'public'), 'users': ('id', 'email', 'raw_user_meta_data')}
views = set(x.split('.')[-1].strip() for x in re.findall(r'create (?:or replace )?view\s+([a-z_.]+)', full, re.I))
matviews = set(x.split('.')[-1].strip() for x in re.findall(r'create materialized view\s+([a-z_.]+)', full, re.I))
all_rels = set(tables) | views | matviews | {'objects', 'buckets', 'users', 'refresh'}

# ---------------- 3. foreign keys: ekziston tabela e synuar ----------------
for m in re.finditer(r'([a-z_]+)\s+uuid[^,\n]*references\s+([a-z_.]+)', full, re.I):
    tgt = m.group(2).split('.')[-1]
    if tgt in ('auth',):
        continue
    if tgt not in all_rels and tgt not in ('users',):
        err('references → tabelë që s’ekziston: %s.%s → %s' % ('?', m.group(1), tgt))
if re.search(r'references\s+users\b', full, re.I):
    err('duhet `references auth.users`, jo `references users`')

# ---------------- 4. kolonat: check (col in …), index (col), policy (alias.col) ----------------
for m in re.finditer(r'create (?:unique )?index(?: if not exists)? on ([a-z_.]+)\s*\(([^)]*)\)', full, re.I):
    t, collist = m.group(1).split('.')[-1], m.group(2)
    if t not in tables:
        err('index mbi tabelë të panjohur: %s' % t); continue
    for part in collist.split(','):
        col = re.sub(r'\b(asc|desc|nulls (first|last))\b', '', part, flags=re.I).strip().split()[0] if part.strip() else ''
        col = col.strip('()')
        if col and not col.startswith(('lower(', 'coalesce(')) and col not in tables[t]:
            err('index %s: kolona "%s" s’ekziston' % (t, col))

for f in files:
    for st in statements(sql_by_file[f]):
        s = strip_comments(st)
        if not s.lower().startswith('create policy'):
            continue
        mm = re.search(r'on ([a-z_.]+)\s+for', s, re.I)
        if not mm:
            warn('%s: policy pa `on <tabelë> for`' % f); continue
        t = mm.group(1).split('.')[-1]
        if '.' in mm.group(1) and not mm.group(1).lower().startswith('public.'):
            continue   # tabela të platformës (storage.objects etj.)
        if t not in tables and t in PLATFORM:
            continue
        if t not in tables:
            err('policy mbi tabelë të panjohur: %s (%s)' % (t, f)); continue
        alias_of = {}
        RESV = ('where', 'using', 'on', 'join', 'as', 'left', 'inner', 'group', 'and', 'or', 'order', 'having', 'limit')
        for tm, al in re.findall(r'\b(?:from|join)\s+([a-z_.]+)\s+(?:as\s+)?([a-z_][a-z0-9_]*)?', s, re.I):
            if al and al.lower() not in RESV:
                alias_of[al] = tm.split('.')[-1]
        for alias, col in re.findall(r'\b([a-z_]{1,24})\.([a-z_]{1,32})\b', s, re.I):
            if alias in ('new', 'old', 'auth', 'storage', 'vault', 'cron', 'net', 'extensions', 'public'):
                continue
            rel = alias if alias in all_rels else alias_of.get(alias, t)
            if col in ('id',):
                continue
            if rel in PLATFORM and col in PLATFORM[rel]:
                continue
            if rel in tables and col not in tables[rel] and col not in ('user_id', 'company_id'):
                warn('%s: %s.%s — kolona s’gjejte te %s' % (f, alias, col, rel))

# ---------------- 5. RLS: çdo tabelë me company_id duhet të ketë politika ----------------
enabled = set(x.split('.')[-1] for x in re.findall(r'alter table ([a-z_.]+) enable row level security', full, re.I))
policed = set(x.split('.')[-1] for x in re.findall(r'create policy[^(]*? on ([a-z_.]+) for', full, re.I))
for t, cols in tables.items():
    if 'company_id' not in cols:
        continue
    if t not in enabled:
        err('%s: ka company_id por RLS s’është aktivizuar' % t)
    elif t not in policed:
        err('%s: RLS aktiv por pa asnjë politikë (do të blokonte çdo lexim)' % t)
for t in enabled - set(tables):
    err('alter table … enable row level security mbi %s që s’ekziston' % t)
info('RLS: %d tabela aktivizuar, %d tabela me politika' % (len(enabled), len(policed)))
# 5b. çdo tabelë me politikë duhet të ketë RLS të aktivizuar — ndryshe politika është
#     kod i vdekur dhe tabela është e hapur (mbytur vetëm nga grant-et). Kapoi
#     goods_receipt_lines në Postgres real.
for t in sorted(policed):
    if t.split('.')[0] in ('storage',):
        continue          # objektet e Supabase Storage i menaxhon roli i storage
    if t not in enabled and t in tables:
        err('%s: ka politika por s’ka «enable row level security» → politika s’zbatohet' % t)
# 5c. emrat e politikave janë unikë për tabelë (jo për komandë): 42710 ndryshe.
_pol_names = {}
for _f in files:
    for _name, _tb in re.findall(r'create policy ([a-z_]+)\s+on ([a-z_.]+)\s+for', sql_by_file[_f], re.I):
        _k = (_tb.split('.')[-1], _name)
        _pol_names.setdefault(_k, []).append(_f)
for (_tb, _nm), _fs in sorted(_pol_names.items()):
    if len(_fs) > 1:
        err('politikë e emërtuar njësoj te %s.%s në %s → 42710 në ekzekutim' % (_tb, _nm, ' + '.join(sorted(set(_fs)))))

# ---------------- 6. kontratat e listave (rolet, move, statuset) ----------------
role_allowed = set()
m = re.search(r"role text not null check \(role in \((.*?)\)\)", full, re.I)
if m:
    role_allowed = set(re.findall(r"'([a-z_]+)'", m.group(1)))
    info('rolet e lejuara: ' + ', '.join(sorted(role_allowed)))
else:
    err('s’u gjet check i rolit në memberships')
for used in re.findall(r"m\.role (?:in| =) \(?'?([a-z_]+)'?(?:,\s*'([a-z_]+)')?(?:,\s*'([a-z_]+)')?\)", full, re.I):
    for r in used:
        if r and r not in role_allowed and r != 'any':
            err('politikë përdor rolin "%s" që s’lejohet nga check i memberships' % r)
for arr in re.findall(r"(?:writable_roles|array)\s*(?:\(\s*\)|\()\s*(?:array\[([^\]]*)\])?", full):
    pass
for arr in re.findall(r"array\[([^\]]+)\]", full):
    for r in re.findall(r"'([a-z_]+)'", arr):
        if r in ('owner', 'manager', 'accountant', 'warehouse', 'cashier', 'marketing'):
            if r not in role_allowed:
                err('array me rol të palejuar: %s' % r)
mm = re.search(r"move text not null check \(move in \((.*?)\)\)", full, re.I)
moves = set(re.findall(r"'(\w+)'", mm.group(1))) if mm else set()
if not moves:
    err('s’u gjet check i stock_movements.move')
for v in re.findall(r"m\.move in \((.*?)\)", full, re.I):
    for mv in re.findall(r"'(\w+)'", v):
        if mv not in moves:
            err('pamja përdor move "%s" që s’është në check (do të ishte kurrë real)' % mv)
app = open(APP, encoding='utf-8').read()
app_moves = set(re.findall(r"move:\s*'(\w+)'", app))
for mv in sorted(app_moves - moves):
    err('app-i prodhon move "%s" që skema e refuzon' % mv)

# ---------------- 7. generime të pamunduara ----------------
for m in re.finditer(r'(\w+)\s+boolean generated always as \((.*?)\) stored', full, re.I):
    col, expr = m.group(1), m.group(2)
    if expr.strip().lower() in ('false', 'true', 'null'):
        err('kolona %s është GENERATED ALWAYS → trigger-i nuk mund t’a vendosë (428C9)' % col)
for fn in re.findall(r'create or replace function tg_(\w+)\(\)[\s\S]{0,400}?new\.(\w+)\s*:=', full, re.I):
    if re.search(r'\b%s\s+\w+[^,\n]*generated always' % fn[1], full, re.I):
        err('trigger tg_%s shkruaj %s — kolonë GENERATED' % (fn[0], fn[1]))

# ---------------- 8. varësia mes migrimeve (numërimi në rend) ----------------
nums = [int(f.split('_')[0]) for f in files]
if nums != sorted(nums) or len(set(nums)) != len(nums):
    err('emërtimi i migrimeve duhet të jetë RRESHTAS e unik: %s' % nums)
funcs = set(re.findall(r'create or replace function (?:public\.)?(\w+)\(', full, re.I))
for used in set(re.findall(r'public\.(\w+)\(', full)):
    if used not in funcs and used not in ('jwt', 'uid'):
        err('thirret public.%s() që s’definihet në asnjë migrim' % used)
before = {}
for f in files:
    before[f] = set(re.findall(r'create or replace function (?:public\.)?(\w+)\(', sql_by_file[f]))
seen = set()
for f in files:
    for used in set(re.findall(r'public\.(\w+)\(', sql_by_file[f])):
        if used in ('jwt', 'uid'):
            continue
        if used not in seen and used not in before[f] and used not in ('is_service',):
            pass  # funksionet e auth.* / storage.* vijnë nga platforma
    seen |= before[f]
for f in files:
    for dep in re.findall(r'create policy[^;]*?on (\w+) for', sql_by_file[f]):
        if dep in tables:
            for pre in files[:files.index(f)]:
                pass
info('renditja: ' + ' → '.join(files))

# ---------------- 9. 1:1 me bllokun SQL_SCHEMA (përveç FIXES së deklaruara) ----------------
# Krahason POHIMET (pa komente), jo për kark: çdo skedar ka kokën e vet.
# Shtresat 0005+ shkruhen me dorë dhe nuk pretendohen pjesë e bllokut të app-it.
GENERATED = [f for f in files if int(f.split('_')[0]) <= 4]
gen = '\n\n'.join(sql_by_file[f] for f in GENERATED)


def stmt_set(sql):
    return sorted(re.sub(r'\s+', ' ', strip_comments(x)).strip() for x in statements(sql))


if 'const SQL_SCHEMA=`' in app:
    i0 = app.index('const SQL_SCHEMA=`') + len('const SQL_SCHEMA=`')
    j0 = app.index('`;', i0)
    app_sql = app[i0:j0]
    fx = os.path.join(ROOT, '.build', 'schema_fixes.py')
    fixes = []
    if os.path.exists(fx):
        import importlib.util as _u
        _sp = _u.spec_from_file_location('schema_fixes', fx)
        _m = _u.module_from_spec(_sp)
        try:
            _sp.loader.exec_module(_m)
            app_sql = _m.apply_all(app_sql)
            fixes = list(_m.FIXES)
        except SystemExit as e:
            err('FIXES nuk përputhen me SQL_SCHEMA: %s' % e)
        except Exception as e:
            warn('schema_fixes.py u lexua me vështirësi: %s' % e)
    else:
        warn('.build/schema_fixes.py mungon → krahasimi bëhet pa FIXES (pritet 5 devijime të njohura)')
    A, B = stmt_set(app_sql), stmt_set(gen)
    only_a = [x for x in A if x not in B]
    only_b = [x for x in B if x not in A]
    for x in only_a[:6]:
        err('pohim te SQL_SCHEMA që s’është në migrime: %.90s' % x)
    for x in only_b[:6]:
        err('pohim te migrimet që s’buron nga SQL_SCHEMA: %.90s' % x)
    if not only_a and not only_b:
        info('SQL-schema 1:1: %d pohime te app-i = %d te migrimet 0001-0004 (%d FIX të deklaruara)'
             % (len(A), len(B), len(fixes)))
else:
    warn('index.html s’përmbet SQL_SCHEMA (kontrolli 1:1 u kapërcye)')

# ---------------- 10b. seed.sql: kolona + integritet FK (pa Postgres) ----------------
SEED = os.path.join(ROOT, 'supabase', 'seed.sql')
if os.path.exists(SEED):
    seed_lines = open(SEED, encoding='utf-8').read().split('\n')

    def split_row(r):
        out, cur, depth, q = [], '', 0, False
        for ch in r:
            if q:
                cur += ch
                if ch == "'":
                    q = False
                continue
            if ch == "'":
                q = True; cur += ch; continue
            if ch in '([':
                depth += 1
            elif ch in ')]':
                depth -= 1
            if ch == ',' and depth == 0:
                out.append(cur.strip()); cur = ''; continue
            cur += ch
        out.append(cur.strip())
        return out

    fk_of = {}
    for tbl, ddl in re.findall(r'create table(?: if not exists)?\s+([a-z_]+)\s*\((.*?)\n\);', full, re.S | re.I):
        for col, tgt in re.findall(r'\b([a-z_]+)\s+[a-z][\w()\d,]*[^,\n]*?references\s+([a-z_]+)', ddl, re.I):
            fk_of[(tbl, col)] = tgt

    # gjeneruesi shkruan një rresht për rresht: 'insert into t (cols) values' + rreshta '(v, v),'
    ids, tbl_rows, cols_seen, ins = {}, {}, {}, 0
    cur_tbl, cur_cols = None, None
    for ln in seed_lines:
        m = re.match(r'^insert into\s+([a-z_.]+)\s*\(([^)]*)\)(?:\s*values)?\s*$', ln)
        if m:
            cur_tbl = m.group(1).split('.')[-1]
            cur_cols = [c.strip() for c in m.group(2).split(',')]
            ins += 1
            if cur_tbl not in tables:
                err('seed: insert në tabelë të panjohur: %s' % cur_tbl); cur_tbl = None; continue
            cols_seen[cur_tbl] = set(cur_cols)
            for c in cur_cols:
                if c not in tables[cur_tbl]:
                    err('seed: %s.%s — kolonë që s’ekziston në skemë' % (cur_tbl, c))
            if 'id' in cur_cols:
                ids.setdefault(cur_tbl, set())
            tbl_rows.setdefault(cur_tbl, 0)
            continue
        if cur_tbl is None or not ln.strip().startswith('('):
            continue
        vals = split_row(ln.strip().rstrip(',').rstrip(';')[1:-1] if ln.strip().endswith(')') else ln.strip().lstrip('('))
        tbl_rows[cur_tbl] += 1
        if len(vals) != len(cur_cols):
            err('seed: %s rresht me %d vlera, priteshin %d' % (cur_tbl, len(vals), len(cur_cols)))
            continue
        if 'id' in cur_cols:
            v = vals[cur_cols.index('id')]
            if v.startswith("'"):
                ids[cur_tbl].add(v)
        for c in cur_cols:
            tgt = fk_of.get((cur_tbl, c))
            if not tgt:
                continue
            v = vals[cur_cols.index(c)]
            if v != 'null' and len(v) > 3:
                if tgt in ids and v not in ids[tgt]:
                    err('seed: %s.%s=%s nuk ekziston te %s (FK do dështonte)' % (cur_tbl, c, v[:16], tgt))
        if ln.strip().endswith(');'):
            cur_tbl = None
    n = sum(tbl_rows.values())
    info('seed.sql: %d insert-e · %d rreshta: %s' % (ins, n, ', '.join('%s=%d' % (k, v) for k, v in sorted(tbl_rows.items()))))
    # që seed-i të jetë ai i prototipit, numrat përputhen me raportin e mkseed.mjs --check
    expect = {'documents': 253, 'stock_movements': 370, 'campaigns': 35, 'production_orders': 63}
    for t, want in expect.items():
        got = tbl_rows.get(t, 0)
        if got != want:
            err('seed: %s ka %d rreshta, prototipi ka %d (rigjenero: node .build/mkseed.mjs)' % (t, got, want))
else:
    warn('supabase/seed.sql mungon (node .build/mkseed.mjs e gjeneron)')

# ---------------- 10. gjëra që duhen parasyse në deploy ----------------
for ph in re.findall(r'<[A-Z_]{4,}>', full):
    warn('placeholder që duhet zëvendësuar: %s' % ph)
if "password '" in full:
    warn('fjalëkalim me tekst të qartë te roli i lexues — ndryshoje ose hiqe grantimin')

# ---------------- raporti ----------------
print('\n--- skedarët ---')
for f in files:
    print('  %-28s %6d kark  %2d pohime' % (f, len(sql_by_file[f]), len(statements(sql_by_file[f]))))
if VERBOSE:
    print('\n--- tabela & kolona ---')
    for t in sorted(tables):
        print('  %-22s %s' % (t, ', '.join(sorted(tables[t]))))
for label, arr in (('GABIME', ERR), ('PARALAJMËRIME', WARN), ('TË DHËNA', INFO)):
    if label == 'TË DHËNA':
        for x in arr: print('  ·', x)
        continue
    if arr:
        print('\n%s (%d):' % (label, len(arr)))
        for x in arr: print('  ✗' if label == 'GABIME' else '  !', x)
print('\nPohime gjithsej: %d | gabime: %d | paralajmërime: %d' % (sum(len(statements(s)) for s in sql_by_file.values()), len(ERR), len(WARN)))
sys.exit(1 if ERR else 0)
