import pathlib

p = pathlib.Path('/home/user/supabase/functions/assistant-sql/index.ts')
s = p.read_text(encoding='utf-8')

i0 = s.index('/** Një rrënjë e kyçit konsiderohet')
i1 = s.index('/** Planet lokale:')
old = s[i0:i1]
assert 'function covered' in old and len(old) < 1500, len(old)

new = """/** Një rrënjë e kyçit është "e mbuluar" kur pyetja e përmban atë: fjalë-për-fjalë
    (2 pikë) ose si parashtesë e njëra-tjetrës (1 pikë). Leja e parashtesës duhet,
    sepse fleksioni dhe njohja e zërit japin forma të ndryshme për të njëjtën fjalë
    («arkë»/«arka»/«arkat», «xeha»/«xehja»); kurse të gjitha rrënjët e kyçit duhet
    të gjenden — kjo është ajo që ndalon hamendësimin. */
function coverPts(qs: string[], k: string): number {
  if (qs.indexOf(k) >= 0) return 2;
  return qs.some((w) => w.length > 1 && (w.indexOf(k) === 0 || k.indexOf(w) === 0)) ? 1 : 0;
}

/** Sa i fortë është mbulimi i një kyçi (pikë: fjalë të sakta > fjalë të pjesshme). */
function coverCount(qs: string[], keyStems: string[]): number {
  let n = 0;
  for (const k of keyStems) n += coverPts(qs, k);
  return n;
}

/** Pyetja e mbulon KYÇIN PLOT: ç'do rrënjë e tij gjendet në pyetje. Kyçet ruhen si
    fraze («fatura te papaguara» = fatura + papaguara), prandaj një përputhje e
    vetme nuk mjafton — përndryshe «cilat fatura nuk janë paguar» merr planin e
    numërimit, sepse të dy planet kanë fjalën «fatura». */
function keyCovers(qs: string[], keyStems: string[]): boolean {
  return keyStems.length > 0 && keyStems.every((k) => coverPts(qs, k) > 0);
}

"""
s = s[:i0] + new + s[i1:]

old2 = """      2) fiton ai me më shumë fjalë të mbuluara, jo ai i pari në listë;"""
new2 = """      2) fiton pikëzimi (sa fjalë dhe sa të sakta), jo rendi i listës;"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

old3 = """      if (!keyCovers(qs, ks)) continue;
      n += 100 + ks.length;"""
new3 = """      if (!keyCovers(qs, ks)) continue;
      n += 100 + coverCount(qs, ks);"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)

# Kyçet shtesë: forma natyrale që asnjë rregull fjalësh nuk i mbulonte.
adds = [
    ("      k: ['fushe', 'marketing', 'klik', 'impresion', 'roas', 'agjensi', 'kanal', 'leads'],",
     "      k: ['fushe', 'marketing', 'klik', 'impresion', 'roas', 'agjensi', 'kanal', 'leads', 'fushata'],"),
    ("      k: ['cmim', 'anomali', 'shtrenjt', 'lir', 'konflikt'],",
     "      k: ['cmim', 'anomali', 'shtrenjt', 'lir', 'konflikt', 'riti cmimet', 'ngriti cmimet'],"),
    ("      k: ['ark', 'xeha', 'para ne ark',",
     "      k: ['ark', 'xeha', 'xehja', 'arke', 'para ne ark',"),
    ("      k: ['klient', 'bleres', 'partner', 'kush blen', 'klientet me te medha'],",
     "      k: ['klient', 'bleres', 'partner', 'kush blen', 'klientet me te medha', 'kujt i kemi shitur'],"),
    ("        'fatura qe nuk jane paguar', 'nuk jane paguar', 'kush na ka borxh'],",
     "        'fatura qe nuk jane paguar', 'nuk jane paguar', 'kush na ka borxh', 'detyrimet e klienteve'],"),
]
for old_k, new_k in adds:
    assert s.count(old_k) == 1, 'anchor: ' + old_k[:48]
    s = s.replace(old_k, new_k, 1)

p.write_text(s, encoding='utf-8')
print('✓ patch 3 · ' + str(len(s)) + ' bait')
