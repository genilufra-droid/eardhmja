import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync('/home/user/.easypos/app.853dd994.js', 'utf8');
const W = '/home/user/.easypos/out/';
const save = (n, s) => { writeFileSync(W + n + '.txt', s); console.log('· ' + n.padEnd(24) + s.length + ' kark') };

/* (1) Lista e plotë e fushave që hiqen gjatë normalizimit të dokumentit (modeli i warehouse-service) */
const i0 = src.indexOf('function v(e){var t=(0,u.default)({},e);return["invoiceDate"');
const seg = src.slice(i0, i0 + 2600);
save('modeli-document', seg);

/* (2) Fjalori i dokumentit (shqip/anglisht) — etiketat dhe mesazhet e formatit */
const dic = src.match(/e\.exports=\{client:[^;]{200,4000}/g) || [];
save('fjalor-dokument', dic.join('\n\n===\n\n'));

/* (3) Struktura e PDF-së (pdfmake docDefinition) për faturën */
const j0 = src.indexOf('function j(e,t){');
save('pdf-fatura', src.slice(j0, j0 + 5200));

/* (4) Kërkesat e raporteve "easybooks" (shitje/blerje/arkë/libra) */
const eb = [];
for (const key of ['easybooks/shitjet', 'easybooks/blerjet', 'easybooks/arka-banka', 'easybooks/furnitoret', 'easybooks/klientet', 'easybooks/statements', 'easybooks/accounting-sheets', 'invoice/invoices', '/document/pending', '/document/confirm', '/document/set-costs', 'report-export', 'sale-invoice-pdf']) {
  let i = -1;
  while ((i = src.indexOf(key, i + 1)) >= 0 && eb.filter(x => x.startsWith(key)).length < 2) eb.push(key + ' ▸ ' + src.slice(Math.max(0, i - 420), i + 420).replace(/\s+/g, ' '));
}
save('kerkesa', eb.join('\n\n═══\n\n'));

/* (5) Enum-et: llojet e dokumenteve, pendingType, confirmType, statuset */
const enums = {
  pendingType: src.match(/pendingType[:=][^,;)]{0,60}/g) || [],
  confirmType: src.match(/confirmType[:=][^,;)]{0,60}/g) || [],
  docType: src.match(/type:"[A-ZŠÇ]{3,26}"/g) || [],
  docTypeEq: src.match(/documentType\s*[=:]{1,3}\s*"[^"]{2,30}"/g) || [],
  entryDoc: src.match(/entryDoc[^,;)]{0,50}/g) || [],
  paymentType: src.match(/paymentType[^,;)]{0,50}/g) || [],
};
save('enum', Object.entries(enums).map(([k, v]) => k + ' (' + v.length + '):\n' + [...new Set(v)].slice(0, 60).join('\n')).join('\n\n'));

/* (6) Fushat e artikullit brenda dokumentit (articles[]) */
const a0 = src.indexOf('e.articles.map');
const arts = [];
for (const k of ['articles:', 'unitPrice', 'quantity', 'discountPercentage', 'totalValue', 'vatAmount', 'articleCode', 'barcode']) {
  let i = -1, n = 0;
  while ((i = src.indexOf(k, i + 1)) >= 0 && n++ < 3) arts.push(k + ' ▸ ' + src.slice(Math.max(0, i - 260), i + 300).replace(/\s+/g, ' '));
}
save('artikuj', arts.join('\n\n───\n\n'));
