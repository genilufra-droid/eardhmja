# -*- coding: utf-8 -*-
"""## 73 — porta si refrent i modelit + fjalori i rrëfimit (ankesa: «është amator»).

Të matura 2026-11-30 kundër nina-talk v24 me hyrje reale:
• «sa fatura këtë muaj» → modeli filtron për DHETOR (data e keq në SQL) → 0 rreshta
  → «numri i faturave është zero» — sajesë; porta kishte planin e saktë por s'u pyet;
• «kush është klienti më i mirë» → emrat humbën («Ndërsa vlera 2 118 203,21» — kush?);
• «Domate kg — total qty 257 LEKË» — sasia veshur me lekë (MONEY_RE merr 'total'
  kudo); 'total_qty'/'avg_price' pa përkthim.

Ndreqjet: `zeroAgg()`; refrenta e hapit 4 (thin → porta; rrjedh vetëm fjala e portës);
LABEL_RE me klient/furnitor/produkt; njësitë: numërimet s'marrin 'lekë' kurrë;
KEY_SQ +8 hyrje; roje e re në proto-test."""
import pathlib

T = pathlib.Path('supabase/functions/nina-talk/index.ts')
s = T.read_text(encoding='utf-8')
n = 0

def sub(old, new, cnt=1):
    global s, n
    c = s.count(old)
    assert c == cnt, 'SPIRANCA: %d/%d — %r' % (c, cnt, old[:60])
    s = s.replace(old, new); n += 1
    print('  ✓ %d' % n, old.strip().splitlines()[0][:64])

# 1) zeroAgg, flet pas emptyAgg
sub("""function emptyAgg(rows: Json[]): boolean {
  if (rows.length !== 1) return false;
  const ks = Object.keys(rows[0] || {});
  return ks.length > 0 && ks.every((k) => {
    const v = (rows[0] as Json)[k];
    return v === null || v === undefined || v === '';
  });
}""",
"""function emptyAgg(rows: Json[]): boolean {
  if (rows.length !== 1) return false;
  const ks = Object.keys(rows[0] || {});
  return ks.length > 0 && ks.every((k) => {
    const v = (rows[0] as Json)[k];
    return v === null || v === undefined || v === '';
  });
}
/* ## 73: agregat i vetëm me zero pa asnjë etiketë = provë e varfër, si null-i —
   nuk thuhet kurrë «numri është zero» pa e përforcuar me portën (e matur: modeli
   filtronte për muajin tjetër dhe kthente count 0 me tërë zërin). */
function zeroAgg(rows: Json[]): boolean {
  if (rows.length !== 1) return false;
  const o = (rows[0] || {}) as Json;
  const ks = Object.keys(o);
  if (!ks.length || ks.length > 2) return false;
  return ks.every((k) => {
    const v = o[k];
    return (typeof v === 'number' && v === 0) || (typeof v === 'string' && /^0(\\.0+)?$/.test(v.trim()));
  });
}""")

# 2) refrenta te hapi 4
sub("""    if (r.ok) {
      const rows = (r.rows as Json[]) || [];
      const told = narrate(rows, local ? (s(local, 'why', '') || s(local, 'plan', '')) : 'përgjigja nga baza');
      const fr = await llmChat(SYS_TALK(lang), [{ role: 'user', content: 'Pyetja: ' + last + '\\nPërgjigja e bazës: ' + (told || 'asnjë rresht') }], cfg, false, 200);
      say = !fr.startsWith('ERR') && fr.trim() ? fr.trim() : told || 'Baza s\\'ktheu rreshta.';
    } else {""",
"""    if (r.ok) {
      const rows = (r.rows as Json[]) || [];
      /* ## 73 — refrenta e portës: SELECT-i i modelit që kthehet bosh ose vetëm me
         zero agregati është provë e varfër (shpesh datë e keq muaji, e matur
         2026-11-30 me çelës: «sa fatura këtë muaj» → filtr dhjetori → 0 → «është
         zero»). Pyetet porta; nëse ka rreshta, flet ajo; nëse jo, e thotë hapur. */
      const thin = !rows.length || emptyAgg(rows) || zeroAgg(rows);
      if (thin) {
        const loc = local || (await localAnswer(url, key, last, companyId));
        const rowsL = loc && Array.isArray(loc.rows) ? (loc.rows as Json[]) : [];
        if (rowsL.length && !emptyAgg(rowsL) && !zeroAgg(rowsL)) {
          say = narrate(rowsL, (s(loc, 'why', '') || s(loc, 'plan', '')) || 'përgjigja nga porta');
          via = 'model+sql:portë-refrent';
          data = { ok: true, rows: rowsL, count: num(loc && loc.count) };
          local = loc;
        } else if (loc && loc.why) {
          say = zeroRowsSay(loc);
          via = 'model+sql:pa-tehena';
          local = loc;
        } else {
          say = 'Asgjë s\\'u regjistrua për këtë kërkesë — s\\'ka rreshta as në planin e portës.';
          via = 'model+sql:bosh';
        }
      } else {
        const told = narrate(rows, local ? (s(local, 'why', '') || s(local, 'plan', '')) : 'përgjigja nga baza');
        const fr = await llmChat(SYS_TALK(lang), [{ role: 'user', content: 'Pyetja: ' + last + '\\nPërgjigja e bazës: ' + told }], cfg, false, 200);
        say = !fr.startsWith('ERR') && fr.trim() ? fr.trim() : told;
      }
    } else {""")

# 3) LABEL_RE: emrat e entiteteve mos humb
sub("const LABEL_RE = /muaj|month|aktivitet|activity|emra?|name|pal[aë]|partner|artikull|article|kanal|channel|kompani|company|dokument|inv_num|nr/i;",
    "const LABEL_RE = /muaj|month|aktivitet|activity|emra?|name|pal[aë]|partner|artikull|article|artikuj|klient|client|furnitor|prodhues|kanal|channel|kompani|company|dokument|inv_num|nr/i;")

# 4) njësitë: numërimet s'veshen me lekë
sub("""      const unit = MONEY_RE.test(k) ? ' lekë' : DAYS_RE.test(k) ? ' ditë' : '';""",
    """      const unit = /qty|sasi|count|numr|fatura|artikuj|linja/.test(k) ? '' : MONEY_RE.test(k) ? ' lekë' : DAYS_RE.test(k) ? ' ditë' : '';""")

# 5) fjalori i çelësave
sub("  count: 'numër', n: 'numër', diff: 'diferencë', vat: 'TVSH',",
    "  count: 'numër', n: 'numër', diff: 'diferencë', vat: 'TVSH',\n"
    "  total_qty: 'sasia', avg_price: 'çmimi mesatar', total_cash: 'xeha', cash: 'xeha',\n"
    "  days_overdue: 'ditë vonesë', oldest_due: 'më i vjetri', open_amount: 'shuma e hapur', klienti: 'klienti',")

T.write_text(s, encoding='utf-8')

# 6) roja te proto-test (qetësisht, me formatin ekzistues të skedarit)
P = pathlib.Path('tests/proto-test.mjs')
t = P.read_text(encoding='utf-8')
anchor = "  if (!/Deno\\.env\\.get/.test(cfg)) throw new Error('config.ts pa Deno.env');"
assert t.count(anchor) == 1, 'anchor proto-test'
add = anchor + "\n  if (!fs.readFileSync(path.join(root, 'supabase/functions/nina-talk/index.ts'), 'utf8').includes('port\\u00eb-refrent')) throw new Error('hapi 4 pa refrentën e portës (## 73)')"
P.write_text(t.replace(anchor, add), encoding='utf-8')
print('  ✓ 6 proto-test rojo')
print('\n## 73: %d ndryshime në nina-talk + 1 rojo.' % (n))
