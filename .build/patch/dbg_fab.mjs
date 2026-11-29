import fs from 'node:fs'; import path from 'node:path';
const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
globalThis.window = globalThis; globalThis.document = undefined; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const M = {};
new Function('M', js + '\n;Object.assign(M,{ninaHtml,ninaInner,NINA,ninaStatus})'))(M);
M.NINA.open = false;
const mine = M.ninaHtml();
for (const want of ['<div id="ninaLayer">', 'class="nina-fab"', 'aria-label="Hap Nina"', '>Nina</button>', 'class="nina-av nina-face"', 'nina-live', 'online · 266 dokumente', 'class="nina-av nina-face" role="img" aria-label="Nina, asistentja"'])
  console.log((mine.includes(want) ? '✓ ' : '✗ ') + want);
console.log('— status: ' + M.ninaStatus());
const head = fs.execFileSync ? null : null;
