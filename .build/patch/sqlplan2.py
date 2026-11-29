import pathlib

p = pathlib.Path('/home/user/supabase/functions/assistant-sql/index.ts')
s = p.read_text(encoding='utf-8')

i0 = s.index('/** Sa rrënjë të një kyçi')
i1 = s.index('function validate(')
old = s[i0:i1]
assert 'coverCount' in old and 'localPlan' in old and len(old) < 3200, (len(old),)

new = """/** Një rrënjë e kyçit konsiderohet "e mbuluar" kur pyetja e përmban atë. Fjalët e
    shkurtra (sa, me, qe, në, i) kërkohen fjalë-për-fjalë: përndryshe ç'do pyetje
    ku del «fatura» bëhej «sa fatura». Të tjerat pranojnë parashtesë ≥4 shkronja,
    si te normalizimi i njohjes së zërit (pa diakritikë, pa prapashtesa). */
function covered(qs: string[], k: string): boolean {
  if (qs.indexOf(k) >= 0) return true;
  if (k.length < 4) return false;
  return qs.some((w) => w.length >= 4 && (w.startsWith(k) || k.startsWith(w)));
}

/** Sa rrënjë të kyçit mbulon pyetja. */
function coverCount(qs: string[], keyStems: string[]): number {
  if (!keyStems.length) return 0;
  return keyStems.filter((k) => covered(qs, k)).length;
}

/** Pyetja e mbulon KYÇIN PLOT: të gjitha rrënjët e tij gjenden në pyetje. Kyçet
    ruhen si fraze («fatura te papaguara» = fatura + papaguara), prandaj një
    përputhje e vetme nuk mjafton — përndryshe «cilat fatura nuk janë paguar»
    merr planin e numërimit sepse të dy planet kanë fjalën «fatura». */
function keyCovers(qs: string[], keyStems: string[]): boolean {
  return keyStems.length > 0 && coverCount(qs, keyStems) === keyStems.length;
}

/** Planet lokale: të njëjtat përgjigje që prototipi i jep, plus muaji, top-N
    dhe 8 forma pyetjesh që deri tani kërkonin model gjuhe.

    Deri këtu mjaftonte «fjalën e fundit të një kyçi»: rendi i listës i shërngonte
    pyetjet shumëfjalëshe («cilat fatura nuk janë paguar» bindet te numërimi, sepse
    të dy planet kanë «fatura») dhe një përputhje e vetme mjaftonte për të dhënë një
    tabelë tjetër («xehja e kasës» përfundonte te gjurma e auditit). Tani:
      1) një plan konkurmon vetëm me kyçe të mbuluara PLOT;
      2) fiton ai me më shumë fjalë të mbuluara, jo ai i pari në listë;
      3) pa asnjë përputhje të plotë kthehet `null` → përgjigja «pa plan» me
         listën e aftësive. Hamendësimi ishte më i keq se mungesa. */
function localPlan(qRaw: string, companyId: string | null): SqlPlan | null {
  const qs = stems(qRaw);
  const m = monthOf(qRaw);
  const w = want(qRaw);
  let best: { n: number; sql: string; why: string } | null = null;
  for (const c of planRows(m, w.limit, w.dir, companyId)) {
    let n = 0;
    for (const k of c.k) {
      const ks = stems(k);
      if (!keyCovers(qs, ks)) continue;
      n += 100 + ks.length;
    }
    if (!n) continue;
    if (!best || n > best.n) best = { n, sql: c.sql, why: c.why };
  }
  return best ? { sql: best.sql, why: best.why, rejected: null } : null;
}

"""
s = s[:i0] + new + s[i1:]

# Kyçet e planit «fatura të papaguara»: forma më e natyrshme e thënë me gojë,
# që asnjë rregull fjalësh nuk e mbulonte («nuk janë paguar» ≠ «të papaguara»).
old_k = "      k: ['fatura te papaguara', 'pa pagese', 'sa me ka mbetur', 'detytime te klienteve', 'jcime te hapura'],"
new_k = ("      k: ['fatura te papaguara', 'pa pagese', 'sa me ka mbetur', 'detytime te klienteve', 'jcime te hapura',\n"
         "        'fatura qe nuk jane paguar', 'nuk jane paguar', 'kush na ka borxh'],")
assert s.count(old_k) == 1, 'anchor kyçe'
s = s.replace(old_k, new_k, 1)

# shënim: splicer-i e ka lënë `function validate` të vetme (blloku u zëvendësua tërësisht)
p.write_text(s, encoding='utf-8')
print('✓ localPlan + kyçe: ' + str(len(s)) + ' bait')
