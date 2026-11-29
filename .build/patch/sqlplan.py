import pathlib, sys

p = pathlib.Path('/home/user/supabase/functions/assistant-sql/index.ts')
s = p.read_text(encoding='utf-8')

old = """/** Planet lokale: të njëjtat përgjigje që prototipi i jep, plus muaji, top-N
    dhe 8 forma pyetjesh që deri tani kërkonin model gjuhe. */
function localPlan(qRaw: string, companyId: string | null): SqlPlan | null {
  const qs = stems(qRaw);
  const m = monthOf(qRaw);
  const w = want(qRaw);
  for (const c of planRows(m, w.limit, w.dir, companyId)) {
    if (about(qs, c.k)) return { sql: c.sql, why: c.why, rejected: null };
  }
  return null;
}"""

new = """/** Sa rrënjë të një kyçi (ose të një pjese të tij) gjenden në pyetje. Përplasjet
    me shumë fjalë humbasin vetëm një pjesë — p.sh. «paguar» te «fatura te
    papaguara» — prandaj këtu numërohen të gjitha, jo vetëm fjala e fundit. */
function coverCount(qs: string[], keyStems: string[]): number {
  if (!keyStems.length) return 0;
  let n = 0;
  for (const k of keyStems) {
    for (const w of qs) {
      if (w === k) { n++; break }
      if (k.length >= 4 && w.length >= 4 && (w.startsWith(k) || k.startsWith(w))) { n++; break }
    }
  }
  return n;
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

    Rendi i planesh në listë shërngon pyetjet shumëfjalëshe, prandaj këtu
    KUNDRETOHEN të gjitha: fiton ai që mbulon sa më shumë kyçe dhe brenda një
    kyçi sa më shumë fjalë. «cili / cilat / sa / kujt» ishin të parat për
    numërim, dhe pyetja e faturave të papaguara humbte pikërisht atje. */
function localPlan(qRaw: string, companyId: string | null): SqlPlan | null {
  const qs = stems(qRaw);
  const m = monthOf(qRaw);
  const w = want(qRaw);
  let best: { n: number; full: number; sql: string; why: string } | null = null;
  for (const c of planRows(m, w.limit, w.dir, companyId)) {
    let n = 0;
    let full = 0;
    for (const k of c.k) {
      const ks = stems(k);
      const g = coverCount(qs, ks);
      if (g > 0) n += g;
      if (keyCovers(qs, ks)) full++;
    }
    if (!full && !n) continue;                      /* asnjë rrënjë e përbashkët */
    if (!best || full > best.full || (full === best.full && n > best.n)) {
      best = { n, full, sql: c.sql, why: c.why };
    }
  }
  return best ? { sql: best.sql, why: best.why, rejected: null } : null;
}"""

assert s.count(old) == 1, 'anchor localPlan'
s = s.replace(old, new, 1)

# `about()` mbeti i pamjaftueshëm (e thërriste vetëm localPlan) → hiqet që mos të
# mbetet kod i vdekur me një defekt njohurie brenda.
old_about = """/** Pyetja (të stems) flet për një nga kyçat: përputhje e plotë ose me parashtesë ≥4 shkronja. */
function about(qs: string[], keys: string[]): boolean {
  for (const k of keys) {
    const kk = stems(k);
    if (!kk.length) continue;
    const key = kk[kk.length - 1];
    if (key.length < 3) continue;
    for (const w of qs) {
      if (w === key) return true;
      if (key.length < 4) { if (w.length >= 3 && w.indexOf(key) >= 0) return true; continue }
      if (w.length >= 4 && (w.startsWith(key) || key.startsWith(w))) return true;
    }
  }
  return false;
}

"""
assert s.count(old_about) == 1, 'anchor about()'
s = s.replace(old_about, '', 1)

left = [m for m in __import__('re').finditer(r'\babout\(', s)]
assert not left, 'about() i thërritur ende: ' + str(len(left))
p.write_text(s, encoding='utf-8')
print('✓ shkruar assistant-sql/index.ts ·', len(s), 'bait')
