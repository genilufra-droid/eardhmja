import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync('/home/user/.easypos/app.853dd994.js', 'utf8');
const out = [];
const grab = (name, re, max = 40, len = 240) => {
  const arr = [];
  let m; const g = new RegExp(re, 'g'); let i = 0;
  while ((m = g.exec(src)) && arr.length < max) { arr.push(src.slice(Math.max(0, m.index - 120), m.index + len).replace(/\s+/g, ' ')); if (++i > 4000) break }
  out.push('═══ ' + name + ' (' + arr.length + ') ═══\n' + arr.join('\n---\n'));
  console.log('· ' + name.padEnd(26) + arr.length);
};

/* (1) cili bazë URL është `ApiService` */
grab('ApiService-kufizimi', 'ApiService\\s*=\\s*new', 3, 200);
grab('setDefaultHeaders', 'setDefaultHeaders', 2, 700);

/* (2) kolonat e tabelave (Vuetify): {text:…, value:…} */
grab('kolonat-tabelave', '\\{text:"[^"]{1,40}",value:"[a-zA-Z_.]{1,30}"', 260, 90);

/* (3) dokumenti i magazinës: funksioni normalizues para POST /document */
grab('document-normalizues', 'function v\\(e\\)\\{', 4, 700);

/* (4) fjalori i dokumenteve (i18n): etiketat shqip→anglisht për fatura/njehësi/prodhim */
const i18 = src.match(/"Fatura[^"]*":"[^"]{3,60}"/g) || [];
out.push('═══ i18n fatura (' + i18.length + ') ═══\n' + i18.slice(0, 120).join('\n'));
const i18b = src.match(/"(Njehoresia|Kercesta|Pranim[- ][Dd]orrezim|Porosia|Amonim|Fiskalizim|TVSH[^"]{0,18}|Zbritje[^"]{0,18}|Afati[^"]{0,14}|Pagesa[^"]{0,14}|Klienti|Furnitori|Magazina|Artikulli|Sasia|Çmimi)[^"]{0,26}":"[^"]{3,64}"/g) || [];
out.push('═══ i18n dokumente (' + i18b.length + ') ═══\n' + i18b.slice(0, 200).join('\n'));

/* (5) identifikuesit: FIC / EIC / IIC / NSLF */
grab('identifikues-EIC', '"eic"|"EIC"|"nslf"|"iic"', 90, 130);

/* (6) llojet e dokumenteve (enum) */
grab('llojet-dokumentit', 'documentType[^;]{0,20}', 60, 200);
const types = [...new Set((src.match(/"(FATUR|NRFATURE|SHITJE|BLERJE|PRANIM|MARRJE|KTHEJE|RIFILLIM|PRODhim|KORRIGJIM|AMONIM)[A-Z_ -]{0,22}"/gi) || []))];
out.push('═══ etiketa lloj dokumenti (' + types.length + ') ═══\n' + types.slice(0, 80).join(' · '));

writeFileSync('/home/user/.easypos/out/mina2.txt', out.join('\n\n'));
console.log('→ out/mina2.txt (' + out.join('').length + ' kark)');
