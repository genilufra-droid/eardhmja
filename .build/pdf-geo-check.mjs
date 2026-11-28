#!/usr/bin/env node
/* Kontroll gjeometrik i dy modeleve zyrtare të faturës (§12).
   Pa varësi të jashtme: gjeneron PDF-vet lokalisht, i çkodon stream-et me zlib dhe
   mat gjerësitë ME METRIKAT E MOTORIT (pdfWidth) — prandaj nuk ka vlerësime.
   Dinjitet e rëndë:
     1) asnjë tekst s'del nga marina [M .. W-M];
     2) asnjë rresht i të dhënave s'hynë në brezin e ngjashëm të kokës së tabelës;
     3) koka shumë-rreshtore nuk e mbulon dot trupin (klirensi ≥ 2 pt mbi ascendentin).
   Njihet me: node .build/pdf-geo-check.mjs        (dalja 0 = pastër) */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const exp = readFileSync(path.join(ROOT, 'tests', 'proto-test.mjs'), 'utf8').match(/const EXPORTS = `([\s\S]*?)`;/)[1];
const main = path.join(tmpdir(), 'app-geo.mjs');
writeFileSync(main, code + exp);

/* ── mjete minimumi për motorin tonë PDF (ashtu si te testet) ── */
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

const unpdf = (t) => t.replace(/\\([()\\])/g, '$1').replace(/\\([0-7]{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
const streams = (raw) => {
  const out = [];
  for (const m of raw.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    const buf = Buffer.from(m[1], 'latin1');
    let s0;
    try { s0 = inflateSync(buf).toString('latin1') } catch { s0 = m[1] }
    out.push(s0);
  }
  return out;
};

const CLIRENSI = 2.0; /* klirensi minimal midr teksit tœ rreshtit dhe brezit tē kokēs (pt) */
let bad = 0, ok = 0;
const pick = (k) => S.docs.find(x => x.kind === k && x.iic && x.fic && (x.items || []).length > 1) || S.docs.find(x => x.kind === k);
for (const kind of ['sale', 'purchase']) {
  for (const mod of ['selfcare', 'efature', 'udhezim']) {
    const d = pick(kind);
    const u8 = M.pdfFiskModel(d, mod);
    const raw = Buffer.from(u8);
    const label = `${kind}/${mod}`;
    const issues = [];
    let fi = 0;
    for (const s of streams(raw)) {
      fi++;
      const mm = raw.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/);
      const W = mm ? +mm[1] : 595.28, H = mm ? +mm[2] : 841.89, MAR = 30;
      const bands = [];
      for (const b of s.matchAll(/([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re f/g)) {
        const pre = s.slice(Math.max(0, b.index - 42), b.index);
        const x = +b[1], y = +b[2], w = +b[3], h = +b[4];
        if (pre.includes('0.06 0.46 0.43 rg') && w > 200 && h > 8 && h < 60) bands.push({ y0: y, y1: y + h, x0: x, x1: x + w });
      }
      for (const t of s.matchAll(/BT \/F(\d) ([\d.]+) Tf ([-\d. ]+rg )?1 0 0 1 ([-\d.]+) ([-\d.]+) Tm \((.*?)\) Tj ET/g)) {
        const bold = t[1] === '2', size = +t[2], col = (t[3] || '').trim(), x = +t[4], y = +t[5], txt = unpdf(t[6]);
        const white = col === '1 1 1 rg';
        if (!txt.trim()) continue;
        const asc = size * 0.75, wd = M.pdfWidth(txt, size, bold);
        if (x < MAR - 0.6 || x + wd > W - MAR + 0.6 || y + asc > H - 8 || y - size * 0.25 < 8)
          issues.push(`f${fi} jashtë marinas: x=${x.toFixed(1)} w=${wd.toFixed(1)} y=${y.toFixed(1)} · ${txt.slice(0, 42)}`);
        if (!white) for (const b of bands) {
          if (y + asc > b.y0 + 0.4 && y - size * 0.25 < b.y1 - 0.4 && x + Math.min(6, wd) > b.x0 && x < b.x1) {
            issues.push(`f${fi} tekst mbi brezin e kokës: "${txt.slice(0, 30)}" (y=${y.toFixed(1)}, brezi ${b.y0.toFixed(1)}–${b.y1.toFixed(1)})`);
            break;
          }
        }
        for (const b of bands) {
          const inBandRow = y < b.y0 - 0.1 && !(x >= b.x0 && x <= b.x1 && y + asc <= b.y1 + 0.5 && y - size * 0.25 >= b.y0 - 0.5);
          if (inBandRow && y + asc > b.y0 + 0.4)
            issues.push(`f${fi} rreshti "${txt.slice(0, 30)}" hynë në brezin e kokës (y=${y.toFixed(1)}, brezi ${b.y0.toFixed(1)}–${b.y1.toFixed(1)})`);
          else if (inBandRow && b.y0 - (y + asc) < CLIRENSI)
            issues.push(`f${fi} klirensi ${ (b.y0 - (y + asc)).toFixed(1) }pt < ${CLIRENSI} mbi brezin e kokës: "${txt.slice(0, 30)}"`);
        }
      }
      /* (4) avancimi vertikal: dy rreshta teksti me interval x të mbivendosur
         nuk guxojnë të afrohen më shumë se 0.8 × madhësia (p.sh. titulli i seksionit
         që hyn mbi rreshtin pasues). */
      const rows = [];
      for (const t of s.matchAll(/BT \/F(\d) ([\d.]+) Tf (?:[-\d. ]+rg )?1 0 0 1 ([-\d.]+) ([-\d.]+) Tm \((.*?)\) Tj ET/g)) {
        const size = +t[2], x = +t[3], y = +t[4], txt = unpdf(t[5]);
        if (!txt.trim()) continue;
        rows.push({ x, y, size, x1: x + M.pdfWidth(txt, size, t[1] === '2'), txt });
      }
      rows.sort((a1, b1) => b1.y - a1.y || a1.x - b1.x);
      for (let i1 = 0; i1 < rows.length; i1++) for (let j1 = i1 + 1; j1 < rows.length; j1++) {
        const A1 = rows[i1], B1 = rows[j1];
        if (A1.y - B1.y > Math.max(A1.size, B1.size)) break;
        const dx = Math.min(A1.x1, B1.x1) - Math.max(A1.x, B1.x);
        if (dx < 6) continue;
        const gap = A1.y - B1.y;
        if (gap > 0.05 && gap < 0.8 * Math.max(A1.size, B1.size))
          issues.push(`f${fi} rreshta shumë afër (Δy=${gap.toFixed(1)}pt): "${A1.txt.slice(0, 22)}" mbi "${B1.txt.slice(0, 22)}"`);
      }
    }
    if (issues.length) { bad++; console.log(`✗ ${label.padEnd(20)} ${issues.length} anormale`); for (const i of issues.slice(0, 8)) console.log('    · ' + i) }
    else { ok++; console.log(`✓ ${label.padEnd(20)} gjeometria pastër (${u8.length} bait)`); }
  }
}
console.log(`\nKONTROLL GJEOMETRIK: ${ok + bad} dokumente · ${ok} të pastër · ${bad} me anormale`);
process.exit(bad ? 1 : 0);
