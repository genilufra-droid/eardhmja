/* Xhiron tek SPA-së së easyPos (app.853dd994.js) për të nxjerrë MODELET e dokumenteve:
   emrat e fushave, ndërtimi i kërkesave për listat e faturave/dokumenteve, formatet e
   printimit. Nxjerr në .easypos/out/<tema>.txt për lexim. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('/home/user/.easypos/out', { recursive: true });
const src = readFileSync('/home/user/.easypos/app.853dd994.js', 'utf8');

const win = (needle, before = 260, after = 520, max = 6) => {
  const out = [];
  let i = 0;
  while (out.length < max && (i = src.indexOf(needle, i)) >= 0) { out.push(src.slice(Math.max(0, i - before), i + after).replace(/\s+/g, ' ')); i += needle.length }
  return out;
};
const dump = (name, arr) => { writeFileSync('/home/user/.easypos/out/' + name + '.txt', arr.join('\n\n───\n\n')); console.log('· ' + name.padEnd(22) + arr.length + ' copë'); };

dump('kërkesa-invoices', win('"/invoice/invoices"', 900, 300, 3));
dump('document-pending', win('"/document/pending"', 700, 260, 2));
dump('document-confirm', win('"/document/confirm"', 700, 260, 2));
dump('easybooks-shitjet', win('easybooks/shitjet', 500, 400, 3));
dump('easybooks-blerjet', win('easybooks/blerjet', 500, 400, 2));
dump('arka-banka', win('easybooks/arka-banka', 500, 400, 2));
dump('e-invoice', win('e-invoice', 400, 400, 6));
dump('fiskal', win('fiskaliz', 300, 380, 5));
dump('nipt', win('nipt', 260, 300, 6));

// fushat që shfaqen si çelës në objekte (modeli i dokumentit)
const keys = new Map();
for (const m of src.matchAll(/[{,]([A-Za-z][A-Za-z0-9_]{2,26}):\s/g)) keys.set(m[1], (keys.get(m[1]) || 0) + 1);
const FIELDS = ['nr', 'num', 'invoice', 'inv', 'date', 'total', 'amount', 'vat', 'tvsh', 'nipt', 'fiskal', 'fic', 'iic', 'urno',
  'cash', 'type', 'status', 'items', 'lines', 'articles', 'qty', 'price', 'discount', 'currency', 'exchange', 'customer',
  'partner', 'supplier', 'document', 'documentType', 'isFiscal', 'paid', 'payment', 'warehouse', 'magazina', 'receipt', 'order'];
const hits = [...keys.entries()].filter(([k]) => FIELDS.some(f => k.toLowerCase().includes(f.toLowerCase()))).sort((a, b) => b[1] - a[1]).slice(0, 90);
writeFileSync('/home/user/.easypos/out/fusha.txt', hits.map(([k, n]) => n + ' ' + k).join('\n'));
console.log('· fusha-kandidate      ' + hits.length + ' (→ out/fusha.txt)');
