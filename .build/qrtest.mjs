/* Orakulli i koduesit QR: gjeneron matricat me .build/qr.js (maskë/ versioni të fiksuar)
   dhe i krahason me segno (ISO/IEC 18004) si detyrimisht të lexueshme. */
import { qrEncode } from './qr.js';
import { writeFileSync } from 'fs';
const cases = [
  ['https://efiskalizimi-app.tatime.gov.al/invoice-check/#/verify?iic=3F2A91B7C4D8E5A60192837465AABBCC1', 'M'],
  ['https://efiskalizimi-app.tatime.gov.al/invoice-check/#/verify?iic=ABCDEF0123456789ABCDEF0123456789', 'M'],
  ['Abc/12', 'M', 1, 0],
  ['Abc/12 defg', 'L', 1, 4],
  ['test', 'M', 1, 3],
  ['https://example.com/x?a=b&c=d&e=f&g=h&i=j&k=l&m=n&o=p&q=r&s=t&u=v', 'M'],
];
const out = cases.map(([p, ecc, v, mk]) => {
  const q = qrEncode(p, { ecc, version: v, mask: mk });
  return { payload: p, ecc, version: q.version, mask: q.mask, size: q.size, rows: q.rows.map(r => Array.from(r).join('')) };
});
writeFileSync('/tmp/qout.json', JSON.stringify(out));
