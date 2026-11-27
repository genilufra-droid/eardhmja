/* Provim hyrjeje te easyPos (API-ja e vet SPA-së). Fjalëkalimi lexohet nga /tmp/epass,
   asnjëherë nuk printohet dhe as nuk ruhet në repo. */
import { readFileSync } from 'node:fs';
const P = readFileSync('/tmp/epass', 'utf8').trim();
const U = 'exhylali@gmail.com';
const redact = (s) => String(s).replace(/("?(?:token|authorization|access_token)"?\s*[:=]\s*"?)[A-Za-z0-9._-]{12,}/gi, '$1‹token›');
const tries = [
  ['backoffice-api · email', 'https://app.easypos.al/backoffice-api/v2/auth/sign-in', { username: U, password: P }],
  ['auth-service · pa domain', 'https://api.easypos.al/auth-service/v1/auth/sign-in', { username: 'exhylali', password: P }],
  ['auth-service · fusha email', 'https://api.easypos.al/auth-service/v1/auth/sign-in', { email: U, password: P }],
];
for (const [name, url, body] of tries) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const t = await r.text();
    console.log('· ' + name.padEnd(28) + '→ HTTP ' + r.status + ' · ' + redact(t).slice(0, 220).replace(/\s+/g, ' '));
    const hdr = r.headers.get('authorization');
    if (hdr) console.log('   authorization: ‹' + hdr.length + ' kark›');
  } catch (e) { console.log('· ' + name.padEnd(28) + '→ gabim: ' + String(e.message).slice(0, 140)) }
}
