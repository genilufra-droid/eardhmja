/* Krahas: lidhja e vjetër (about = vetëm rrënja e fundit, "i pari që plas") me
   të renën (sa më shumë rrënjë të mbuluara, ploti > pjesa). Që të mos ketë
   mbetjes pas ndryshimit: ç'do plan duhet të bindet vetë, dhe pyetjet e UI-së
   (README + mostra historike) duhet të mbeten aty ku ishin. */
import fs from 'node:fs'

const src = fs.readFileSync('/home/user/supabase/functions/assistant-sql/index.ts', 'utf8')
const SFX = (/const SQ_SUFFIX\s*=\s*\[([^\]]*)\]/.exec(src)[1]).split(',').map(x => x.trim().replace(/^'|'$/g, '')).filter(Boolean)
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const stem = (w) => { let y = w; if (y.length > 5) { for (const s of SFX) { if (y.length - s.length >= 4 && y.endsWith(s)) { y = y.slice(0, -s.length); break } } } return y }
const sts = (t) => norm(t).split(' ').filter(Boolean).map(stem)
const about = (qs, keys) => {                                   /* algoritmi i vjetër */
  for (const k of keys) {
    const kk = sts(k); if (!kk.length) continue
    const key = kk[kk.length - 1]; if (key.length < 3) continue
    for (const w of qs) {
      if (w === key) return true
      if (key.length < 4) { if (w.length >= 3 && w.indexOf(key) >= 0) return true; continue }
      if (w.length >= 4 && (w.startsWith(key) || key.startsWith(w))) return true
    }
  }
  return false
}
const cov = (qs, ks) => { if (!ks.length) return 0; let n = 0; for (const k of ks) { for (const w of qs) { if (w === k) { n++; break } if (k.length >= 4 && w.length >= 4 && (w.startsWith(k) || k.startsWith(w))) { n++; break } } } return n }
const covers = (qs, ks) => ks.length > 0 && cov(qs, ks) === ks.length

const covered = (qs, k) => qs.indexOf(k) >= 0 || (k.length >= 4 && qs.some((w) => w.length >= 4 && (w.startsWith(k) || k.startsWith(w))))

const i0 = src.indexOf('function planRows'), i1 = src.indexOf('function planCapabilities')
const block = src.slice(i0, i1)
/* parser i durishëm: ndarja nga `k: [ … ]`, pastaj `sql`/`why` pas saj (komentet
   midis `{` dhe `k:` nuk e prishin më leximin) */
const rows = []
{
  const re = /k:\s*\[([^\]]*)\]/g
  let m
  while ((m = re.exec(block))) {
    const k = m[1].split(',').map(x => x.trim().replace(/^'|'$/g, '')).filter(Boolean)
    const rest = block.slice(m.index)
    const w = /why:\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/.exec(rest)
    const q = /sql:\s*`([\s\S]*?)`/.exec(rest)
    rows.push({ k, why: ((w && (w[1] ?? w[2])) || '').replace(/\\'/g, "'"), sql: (q ? q[1] : '').replace(/\$\{[^}]*\}/g, ' and 1 = 1') })
  }
}
const short = (r) => r.why.split(':')[0].slice(0, 34)

const oldBind = (q) => { const qs = sts(q); for (const c of rows) if (about(qs, c.k)) return c; return null }
const newBind = (q) => {                       /* rregulli i ri, 1:1 me localPlan */
  const qs = sts(q); let best = null
  for (const c of rows) {
    let n = 0
    for (const k of c.k) { const ks = sts(k); if (!ks.every((x) => covered(qs, x))) continue; n += 100 + ks.length }
    if (!n) continue
    if (!best || n > best.n) best = { n, c }
  }
  return best ? best.c : null
}

const corpus = []
/* 1) ç'do plan duhet të bindet vetë nga secila kyç */
for (const r of rows) for (const k of r.k) corpus.push([short(r), k])
/* 2) pyetje natyrale shqipe (që i shkruan përdoruesi me gojë / në UI) */
const nat = [
  ['papaguara', 'cilat fatura nuk janë paguar'], ['papaguara', 'cilat fatura janë ende pa pagesë'],
  ['papaguara', 'fatura të papaguara te Albmed'], ['papaguara', 'kush na ka borxh'],
  ['papaguara', 'sa me ka mbetur për t\'u paguar'], ['papaguara', 'detyrimet e hapura të klientëve'],
  ['aging', 'sa kemi hulur te furnitorët'], ['aging', 'vonesat e pagesave'],
  ['tvsh', 'tvsh e nëntorit'], ['tvsh', 'sa tvsh dalëse'], ['tvsh', 'dokumentet pa fic'],
  ['stok', 'lëvizjet e stokut'], ['stok', 'sa kemi në magazinë'],
  ['xeha', 'sa ka në arkë sot'], ['xeha', 'xehja e kasës'], ['xeha', 'arkë'],
  ['xeha', 'mospërputhjet e numërimit'], ['xeha', 'cilat ditë xehja s\'përputhet'],
  ['prodhim', 'rendimenti i prodhimit'], ['prodhim', 'urdhëresat e prodhimit'],
  ['audit', 'gjurma e auditit'], ['audit', 'kush e fshiu'],
  ['anomalitë', 'kush na rriti çmimet'], ['anomalitë', 'mospërputhje çmimesh'],
  ['fushata', 'sa ka bërë fushata'], ['magazat', 'cilat magazina'],
  ['artikuj', 'sa kushton ARTICOLI'], ['klient', 'klientët sipas vlerës'], ['klient', 'kujt i kemi shitur më shumë'],
  ['byr', 'dokumentet që s\'kanë kaluar te byr'], ['byr', 'gjendja në byr'],
  ['faturat', 'sa fatura'], ['faturat', 'numri i faturave'], ['faturat', 'fatura ket muaj'],
  ['faturat', 'sa dokumente janë regjistruar'],
]
for (const [want, q] of nat) corpus.push([want, q])

let same = 0; const diffs = [], misses = []
for (const [want, q] of corpus) {
  const a = oldBind(q), b = newBind(q)
  const na = a ? short(a) : '(pa plan)', nb = b ? short(b) : '(pa plan)'
  if (na === nb) same++; else diffs.push(`${q}\n      vjetër: ${na}\n      ri:     ${nb}`)
  if (nb !== want) misses.push(`${q}\n      pritej: ${want} · u lidh: ${nb}`)
}
console.log(`korpus: ${corpus.length} pyetje · identike: ${same} · ndryshime: ${diffs.length}`)
if (diffs.length) console.log('\n── NDRYSHIME ──\n' + diffs.slice(0, 40).join('\n'))
if (misses.length) console.log('\n── KEQ (sipas pritjes së korpusit) ──\n' + misses.slice(0, 40).join('\n'))
