// Pegë: rajoni i pastër i artefaktit (INTENTS + përputhja e rrënjëve + small-talk),
// pa rrjet — e njëjta logjikë që ekzekuton Edge Function-i.
import fs from 'node:fs';
const src = fs.readFileSync('assets/fn/nina-talk.js', 'utf8');
const cut = src.slice(src.indexOf('const INTENTS'), src.indexOf('// ── JWT → user id'));
fs.writeFileSync('.build/patch/_route.mjs', cut + '\nexport { detectIntent, smallTalk };\n');
const { detectIntent, smallTalk } = await import('./_route.mjs');
const qs = ['a po të hyjnë të dhënat me vonesë', 'përshendetje', 'përshëndetje nina', 'faleminderit', 'kush je',
  'sa fatura kam', 'cilat fatura nuk janë paguar', 'xeha sot', 'mbyll arkën mbrëma', 'sa kushton farë domate',
  'numri i BYR tonë', 'gjendja e stokut', 'si po kalon', 'a po ecën ngadal sistemi'];
let n = 0;
for (const q of qs) {
  const it = detectIntent(q);
  const st = smallTalk(q);
  console.log('·', q.padEnd(34), '→', (it ? it.id.padEnd(17) + '[' + it.route + ']' : '(asnjë intent)').padEnd(28), st ? '· SMALL-TALK' : '');
  if (st) n++;
}
console.log('small-talk që mban përgjigje:', n, '/ 14');
// diagnosticë e vogël: pse 'kush je' s'mbante small-talk
const { normQ, qStemSeq, hitsQ, DATA_WORDS, SMALL_TALK } = await import('./_route.mjs').catch(() => ({}));
