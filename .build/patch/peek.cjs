/* Inspektim i shpejtë i parser-it mbi artefaktin e dërguar (jo test — vegël pune).
   Përdor: node .build/patch/peek.mjs  */
globalThis.Deno = { env: { get: () => undefined }, serve: () => {} };
const fs = require('node:fs');
const s = fs.readFileSync('assets/fn/nina-act.js', 'utf8');
const f = '/tmp/peek.mjs';
fs.writeFileSync(f, s.replace(/^\/\/[^\n]*\n/, '') + '\nexport { parseLocal, sanitize, partyOf, cleanName, foldKeep };\n');
const T = 'Krijo një faturë shitje për klientin "Qendra e Mobile" me NIPT L5H4Z2K8P1F7, numri 4145, '
  + 'datë 3 dhjetor 2026, vlera pa TVSH 120 mijë lekë, TVSH 20 për qind, pagesa është marrë më '
  + '20 dhjetor, afati i pagesës 20 dhjetor, shënim: dorëzim në depo 2.';
import('file://' + f).then((m) => {
  console.log('partyOf:', JSON.stringify(m.partyOf(T)));
  const loc = m.parseLocal(T, '2026-11-26');
  console.log('loc.draft:', JSON.stringify(loc.draft));
  console.log('loc.missing-ish:', JSON.stringify({ unclear: loc.unclear, skipped: loc.skipped, filled: Object.keys(loc.filled) }));
  const d = m.sanitize(loc.draft).d;
  console.log('sanitize.d:', JSON.stringify(d));
  console.log('sanitize:', JSON.stringify({ missing: m.sanitize(loc.draft).missing, fixed: m.sanitize(loc.draft).fixed }));
  console.log('foldKeep T:', JSON.stringify(m.foldKeep(T).slice(0, 90)));
}).catch((e) => console.log('ERR', String(e).slice(0, 240)));
