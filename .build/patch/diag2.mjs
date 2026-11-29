import fs from 'node:fs';
let js = fs.readFileSync('assets/fn/nina-talk.js', 'utf8').replace(/Deno\.serve\(handle\);?/, '');
fs.writeFileSync('.build/patch/run.mjs', js + '\nexport { handle, detectIntent, normQ, qStemSeq, keySeq, matchSeq, scoreQ, INTENTS };\n');
const M = await import('file://' + process.cwd() + '/.build/patch/run.mjs?v=' + Date.now());
const QS = ['si e mbyll arkën mbrëma', 'sa para ka në arkë sot', 'hap arkën e së hënës', 'cilat fatura nuk janë paguar',
  'tvsh mujore', 'sa fatura kam', 'gjendja e stokut', 'fitimi sipas aktiviteteve', 'kush e ndryshoi faturën',
  'pershendetje', 'a mund ta marr numrin e BYR', 'dua të ftoj punonjës', 'cili klient ka hulur më shumë',
  'ndryshimet e sotme', 'farë mund të pyes', 'sa dokumente kemi këtë muaj', 'a po të hyjnë të dhënat me vonesë',
  'sa kushton farë domate', 'numri i BYR tonë', 'hap një kompani të re', 'sa kam harxhuar këtë muaj', 'top 10 artikuj'];
for (const q of QS) {
  const qs = M.qStemSeq(M.normQ(q));
  const scored = M.INTENTS.map(it => ({ id: it.id, a: M.scoreQ(qs, it.a), b: M.scoreQ(qs, it.b || []) }))
    .filter(x => x.a > 0).sort((p, r) => (r.a * 2 + r.b) - (p.a * 2 + p.b)).slice(0, 3);
  const d = M.detectIntent(q);
  console.log((d ? d.id : '—').padEnd(16) + ' ← ' + q.padEnd(30) + ' [' + scored.map(x => x.id + '(' + x.a + '/' + x.b + ')').join(' ') + ']');
}
