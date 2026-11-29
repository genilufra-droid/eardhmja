import fs from 'node:fs';
let js = fs.readFileSync('assets/fn/nina-talk.js', 'utf8').replace(/Deno\.serve\(handle\);?/, '');
fs.writeFileSync('.build/patch/run.mjs', js + '\nexport { handle, detectIntent, normQ, qStemSeq, keySeq, matchSeq, scoreQ, INTENTS };\n');
const M = await import('file://' + process.cwd() + '/.build/patch/run.mjs?v=' + Date.now());
for (const q of ['gjendja e stokut', 'farë mund të pyes', 'hap arkën e së hënës', 'si e mbyll arkën mbrëma', 'ndryshimet e sotme', 'cilat fatura nuk janë paguar']) {
  const n = M.normQ(q);
  console.log('Q=' + JSON.stringify(q) + '\n  norm=' + JSON.stringify(n) + '\n  stems=' + JSON.stringify(M.qStemSeq(n)) + '\n  → ' + JSON.stringify(M.detectIntent(q) && { id: M.detectIntent(q).id, route: M.detectIntent(q).route }));
  if (q === 'gjendja e stokut') {
    const qs = M.qStemSeq(n);
    for (const k of M.INTENTS.find(x => x.id === 'invite.new').a) {
      const ks = M.keySeq(k);
      console.log('   key ' + JSON.stringify(k) + ' ks=' + JSON.stringify(ks) + ' hit=' + M.matchSeq(qs, ks) + ' score=' + M.scoreQ(qs, [k]));
    }
  }
}
