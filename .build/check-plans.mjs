/* Kontroll i SQL-së së brendshme të assistant-sql: planet lokale (PLANS) dhe kërkesa
   e katalogut (schemaHint) parsohen me gramatikën e vërtetë të Postgres.            */
import { readFileSync } from 'node:fs';

// ${...} me folezim: theksat e brendshëm mund të përmbajnë {}. Hiqet i tëri dhe
// zëvendësohet me një listë vlerash, që parsimi të mos ndalet te kllapa e parë.
function subInterp(sql, with_) {
  let out = '', i = 0;
  while (i < sql.length) {
    if (sql[i] === '$' && sql[i + 1] === '{') {
      let d = 1, k = i + 2;
      while (k < sql.length && d > 0) { const c = sql[k]; if (c === '{') d++; else if (c === '}') d--; k++ }
      out += ' ' + with_ + ' '; i = k; continue;
    }
    out += sql[i++];
  }
  return out;
}

// template literal i balancuar — ${ } brenda mund të ketë backtick të folezuar
function readTpl(text, from) {
  const i = text.indexOf('`', from);
  if (i < 0) return null;
  let out = '', d = 0, k = i + 1;
  while (k < text.length) {
    const c = text[k];
    if (c === '\\') { out += text[k] + text[k + 1]; k += 2; continue }
    if (c === '$' && text[k + 1] === '{') { d++; out += '${'; k += 2; continue }
    if (c === '}' && d > 0) { d--; out += '}'; k++; continue }
    if (c === '`' && d === 0) return { sql: out, end: k };
    out += c; k++;
  }
  return null;
}

let lib = null;
try { const L = await import('libpg-query'); lib = L.default ?? L; await lib.loadModule?.() } catch (e) { lib = null }
// kapaciteti: pa gramatikën e Postgres (varësi opsionale) kontrolli bëhet PARALAJMËRIM, si pgparse
if (!lib || typeof lib.parseSync !== 'function') {
  console.log('PARALAJMËRIM: libpg-query s’është i instaluar → `npm i libpg-query`; planet lokale u kapërcyen.');
  console.log('   Planet e assistant-sql kontrollohen në bazë nga `supabase/tools/sql_selftest.sql` (EXPLAIN real).');
  process.exit(0);
}
const src = readFileSync('/home/user/supabase/functions/assistant-sql/index.ts', 'utf8');

// vetëm planet e PLANS: one(<regex>, `select …`, '<titull>')
const plans = [...src.matchAll(/one\([^`]*?`(select[\s\S]*?)`/g)].map(m => subInterp(m[1], " and company_id = '11111111-1111-1111-1111-111111111111'::uuid"));
if (plans.length < 7) { console.log('✗ plane të gjetura: ' + plans.length + ' (priteshin ≥7)'); process.exit(1) }

const hints = [];
for (let idx = 0; (idx = src.indexOf('p_sql:', idx)) >= 0;) {
  const r = readTpl(src, idx);
  if (!r) { idx += 6; continue }
  hints.push(subInterp(r.sql, "'a','b','c'")); idx = r.end + 1;
}

let bad = 0;
for (const p of plans) {
  try { lib.parseSync(p.replace(/\s+/g, ' ') + ';'); console.log('✓ plan:', p.replace(/\s+/g, ' ').slice(0, 72)); }
  catch (e) { bad++; console.log('✗ plan:', String(lib.formatSqlError(e)).split('\n')[0], '\n   ', p.replace(/\s+/g, ' ').slice(0, 90)); }
}
for (const h of hints) {
  try { lib.parseSync(h.replace(/\s+/g, ' ') + ';'); console.log('✓ katalog:', h.replace(/\s+/g, ' ').slice(0, 58)); }
  catch (e) { bad++; console.log('✗ katalog:', String(lib.formatSqlError(e)).split('\n')[0], '\n   ', h.replace(/\s+/g, ' ').slice(0, 90)); }
}
console.log(`\n${plans.length} plane lokale + ${hints.length} kërkesë katalogu · gabime sintaxe: ${bad}`);
process.exit(bad ? 1 : 0);
