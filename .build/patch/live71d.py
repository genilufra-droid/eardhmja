# -*- coding: utf-8 -*-
"""## 71d — «0» s'është përgjigje kur e dhëna mungon.

Matur me çelësa realë: pyetja «sa e kemi kasajen sot?» në rrugën e modelit
kthente `say = "0 — gjithsej 1 rreshta."`. Arsyeja: `sum()` mbi `cash_days` pa
rreshta kthen NJË rresht me `null`; rreshti ka numër 1 → dega «0 rreshta» s'hapej
dhe `narrate()` e përkthente mungesën në zero. Ky është të dhënë të fshehta të
shpikura — prandaj agregati bosh tani numërohet si mungesë."""
import pathlib

p = pathlib.Path('supabase/functions/nina-talk/index.ts')
s = p.read_text(encoding='utf-8')


def sub(old, new):
    global s
    c = s.count(old)
    assert c == 1, 'SPIRANCA: %d herë — %r' % (c, old[:70])
    s = s.replace(old, new)
    print('  ✓ ' + old.splitlines()[0].strip()[:64])


sub("function narrate(rows: Json[], subject = ''): string {",
    '/** Rreshti i vetëm me VETËM vlera bosh = agregat mbi të dhëna që s\'janë\n'
    "   regjistruar këtu (p.sh. `sum()` mbi `cash_days` pa rreshta). «0» për këtë\n"
    '   do të ishte përgjigje e shpikur, jo e munguar — prandaj numërohet si mungesë. */\n'
    'function emptyAgg(rows: Json[]): boolean {\n'
    '  if (rows.length !== 1) return false;\n'
    "  const ks = Object.keys(rows[0] || {});\n"
    '  return ks.length > 0 && ks.every((k) => {\n'
    '    const v = (rows[0] as Json)[k];\n'
    "    return v === null || v === undefined || v === '';\n"
    '  });\n'
    '}\n'
    '\n'
    "function narrate(rows: Json[], subject = ''): string {")

sub("      const rowsL = local && Array.isArray(local.rows) ? (local.rows as Json[]) : [];\n"
    '      if (told) { say = told; via = \'model:sql-i-refuzuar+porta\'; }\n'
    '      else if (rowsL.length) {',
    "      const rowsL = local && Array.isArray(local.rows) ? (local.rows as Json[]) : [];\n"
    '      if (told) { say = told; via = \'model:sql-i-refuzuar+porta\'; }\n'
    "      else if (rowsL.length && !emptyAgg(rowsL)) {")

sub("      } else if (local && local.why && num(local.count) === 0) {\n"
    '        /* porta e ka planin, por të dhënat s\'janë regjistruar këtu — e njëjta fjali',
    '      } else if (local && local.why && (num(local.count) === 0 || emptyAgg(rowsL))) {\n'
    '        /* porta e ka planin, por të dhënat s\'janë regjistruar këtu (0 rreshta OSE\n'
    '           një agregat bosh) — e njëjta fjali')

sub("        say = zeroRowsSay(local);\n"
    "        via = 'model:sql-i-refuzuar:0-rreshta';",
    "        say = zeroRowsSay(local);\n"
    "        via = 'model:sql-i-refuzuar:pa-tehena';")

p.write_text(s, encoding='utf-8')
print('\n## 71d: agregati bosh → «mungon e dhëna», jo «0». 4 spiranca.')
