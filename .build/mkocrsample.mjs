#!/usr/bin/env node
/* Prodhon një PDF reale me MOTORIN e APP-it (pdfFiskModel) që skaneri ta lexojë si
   test fund-më-fund: .build/proof/ocr-sample.pdf (+ .txt me tekstin e pritur). */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const exp = readFileSync(path.join(ROOT, 'tests', 'proto-test.mjs'), 'utf8').match(/const EXPORTS = `([\s\S]*?)`;/)[1];
const main = path.join(ROOT, '.build', 'app-ocrsample.mjs');
writeFileSync(main, code + exp);

const els = new Map();
const mk = (id) => ({ id, innerHTML: '', textContent: '', value: '', scrollTop: 0, scrollHeight: 0, disabled: false,
  classList: { add() {}, remove() {}, contains: () => false }, files: [], style: {}, href: '', download: '',
  click() {}, oninput: null, remove() {}, appendChild() {}, checked: false, focus() {}, blur() {}, select() {},
  scrollIntoView() {}, addEventListener() {}, querySelectorAll: () => [] });
globalThis.document = { getElementById: (id) => { if (!els.has(id)) els.set(id, mk(id)); return els.get(id) },
  createElement: mk, addEventListener() {}, querySelectorAll: () => [], body: { appendChild() {}, removeChild() {} } };
globalThis.window = { addEventListener() {} };
globalThis.Blob = class { constructor(parts) { this.parts = parts } };
globalThis.URL.createObjectURL = () => 'blob:x';
globalThis.URL.revokeObjectURL = async () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const M = await import('file://' + main);
const S = M.S;
S.iban = Object.assign({}, S.iban, { c1: 'AL47202110130000000101400854', c2: 'AL35214112090111100799020112' });
M.fiskIds('c1').business = 'kr537fs787'; M.fiskIds('c1').operator = 'vk775y864';
M.fiskIds('c1').bank = 'Raiffeisen Bank sh.a'; M.fiskIds('c1').swift = 'CRBAALTRXXX';
const d = S.docs.find(x => x.kind === 'sale' && x.iic && x.fic) || S.docs.find(x => x.kind === 'sale');
const u8 = M.pdfFiskModel(d, 'efature');
const dir = path.join(ROOT, '.build', 'proof');
writeFileSync(path.join(dir, 'ocr-sample.pdf'), Buffer.from(u8));
/* teksti i pritur (nga i njëjti stream, për krahasim me pdf.js) */
const { inflateSync } = await import('node:zlib');
const raw = Buffer.from(u8).toString('latin1');
let txt = '';
for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
  const buf = Buffer.from(m[1], 'latin1');
  let s0; try { s0 = inflateSync(buf).toString('latin1') } catch { s0 = m[1] }
  txt += s0;
}
const unpdf = t => t.replace(/\\([()\\])/g, '$1').replace(/\\([0-7]{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
const texts = [...txt.matchAll(/\((?:[^()\\]|\\.)*\)/g)].map(m => unpdf(m[0].slice(1, -1))).filter(x => x.trim());
writeFileSync(path.join(dir, 'ocr-sample.txt'), texts.join('\n'));
console.log('PDF ' + u8.length + ' bait · tekst ' + texts.length + ' copëza · ' + texts.slice(0, 6).join(' | ').slice(0, 120));
