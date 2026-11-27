import re

# ── A) p2d.py: fjalori i fundit "mock / prototip" tek tekstet që shihen ──
p = '/home/user/.build/p2d.py'
s = open(p, encoding='utf-8').read()
anchor = """   ("// muaji 'aktual' në prototip (TODAY=2026-11-26)","// muaji 'aktual' i të dhënave (TODAY=2026-11-26)"),"""
assert anchor in s
add = anchor + """
   ("'Të dhënat mock u gjeneruan (seed 20261126)'", "'Të dhënat e periudhës u ngarkuan (seed 20261126)'"),
   ("'Të rivendosen të dhënat mock në gjendjen fillestare?'", "'Të rivendosen të dhënat në gjendjen fillestare? Humbet ndryshimet e bëra këtu.'"),
   ("dl('arkiva-prototip-full.json'", "dl('arkiva-full-export.json'"),
   ("<h3>Harta e të dhënata mock", "<h3>Harta: modeli i të dhënave"),
   ("Harta e të dhënave mock → tabela", "Harta: modeli i të dhënave → tabelat Postgres"),
   ("Postgres 17 · e njëjta logjikë me prototipin", "Postgres 17 · e njëjta logjikë me modelin e të dhënave"),"""
s = s.replace(anchor, add, 1)
open(p, 'w', encoding='utf-8').write(s)
print('A) p2d.py: +6 ndryshime teksti')

# ── B) feat.js: mesazhi i gjendjes bosh pa "Provo" ──
pf = '/home/user/.build/feat.js'
f = open(pf, encoding='utf-8').read()
a = """Asnjë përputhje. Provo emrin e furnitorit, numrin e faturës, FIC, artikullin ose emrin e raportit."""
b = """Asnjë përputhje — kërkoni me emër palë, numër fature, FIC, artikull ose emër raporti."""
assert a in f
open(pf, 'w', encoding='utf-8').write(f.replace(a, b, 1))
print('B) feat.js: gjendja bosh e gjitëses')

# ── C) test: asnjë fjalë “mock/prototip” në pamjet e renderuara ──
pt = '/home/user/.build/tests6.mjs'
t = open(pt, encoding='utf-8').read()
test = """await t('PA FJALË PROTOTIPI: asnjë pamje nuk thotë “mock”/“prototip”', async () => {
  set('all', 'all'); M.advClear('docs'); M.advClear('rep');
  const vues = ['vDash', 'vInbox', 'vReview', 'vOCR', 'vMatch', 'vStock', 'vCash', 'vVat', 'vSuppliers', 'vGroup', 'vAssist', 'vReports', 'vMobile', 'vSettings', 'vMigrate'];
  const bad = [];
  for (const v of vues) {
    const h = M[v] ? M[v]() : '';
    const m = h.match(/[^>]{0,44}(mock|prototip|Prototip|Mock)[^<]{0,44}/);
    if (m) bad.push(v + ': ' + m[0].replace(/\\s+/g, ' ').trim());
  }
  if (bad.length) throw new Error(bad.join(' | '));
  return 'ok: ' + vues.length + ' pamje të pastra nga fjala „mock/prototip“';
});
"""
anchor2 = "await t('PA KROM:"
assert anchor2 in t
open(pt, 'w', encoding='utf-8').write(t.replace(anchor2, test + anchor2, 1))
print('C) testi u shtua në tests6.mjs')
