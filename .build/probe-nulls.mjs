/**
 * Probe: sa rreshta të prototipit do t'i refuzonte `unique nulls not distinct`?
 * (Kjo matje është arsyeja pse këto kufizime kthehen në `unique` të thjeshtë.)
 */
import fs from 'node:fs';
const root = '/home/user';
const html = fs.readFileSync(root + '/index.html', 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els = new Map();
const mk = (id) => ({
  id, innerHTML: '', textContent: '', value: '', scrollTop: 0, scrollHeight: 0, disabled: false,
  classList: { add() {}, remove() {}, contains: () => false }, files: [], style: {}, href: '', download: '',
  click() {}, oninput: null, remove() {}, appendChild() {}, querySelectorAll: () => [], focus() {}, blur() {},
  select() {}, scrollIntoView() {}, addEventListener() {},
});
globalThis.document = {
  getElementById(id) { if (!els.has(id)) els.set(id, mk(id)); return els.get(id) },
  createElement: mk, addEventListener() {}, querySelectorAll: () => [], body: { appendChild() {}, removeChild() {} },
};
globalThis.window = { addEventListener() {} };
globalThis.navigator = { userAgent: 'node' };
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.Blob = class { constructor(p) { this.parts = p } };
globalThis.URL.createObjectURL = () => 'blob:x';
fs.writeFileSync('/tmp/probe-eval.mjs', code + '\nexport { S, defaultState };\n');
const M = await import('file:///tmp/probe-eval.mjs');
const S = M.S;

const missing = (arr, key) => {
  const out = {};
  let n = 0;
  for (const x of arr || []) {
    if (x[key] == null || String(x[key]).trim() === '') { n++; const k = x.cid || '—'; out[k] = (out[k] || 0) + 1; }
  }
  return { total: n, perCompany: out, of: (arr || []).length };
};
const dupNulls = (arr, keys) => {
  const seen = new Set();
  let clash = 0;
  for (const x of arr || []) {
    const k = keys.map((f) => x[f] == null ? '\u0000' : String(x[f])).join('|');
    if (seen.has(k)) clash++; else seen.add(k);
  }
  return clash;
};

const d = missing(S.docs, 'fic');
const a = missing(S.articles, 'barcode');
const p = missing(S.cp, 'nipt');
console.log('dokumente pa FIC     :', d.total, '/', d.of, JSON.stringify(d.perCompany));
console.log('artikuj pa barkod    :', a.total, '/', a.of, JSON.stringify(a.perCompany));
console.log('palë pa NIPT         :', p.total, '/', p.of, JSON.stringify(p.perCompany));
console.log('— përplasje që UNIQUE NULLS NOT DISTINCT do bllokonte:',
  'documents', dupNulls(S.docs, ['cid', 'fic']),
  '· articles', dupNulls(S.articles, ['cid', 'barcode']),
  '· counterparties', dupNulls(S.cp, ['nipt']));
console.log('\nVendimi: `unique` i thjeshtë (NULL = pa atë identifikues, të lejohen shumë);',
  'dedup-i bëhet nga app-i + sync-cis (që kërkon FIC për upsert).');
