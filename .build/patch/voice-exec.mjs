/* Ekzekuton artefaktin e nina-talk (assets/fn/nina-talk.js) me rrjet të rreme:
   pyetje shqipe në forma të ndryshme → via / action / say. Vetëm diagnostikë. */
import fs from 'node:fs'; import path from 'node:path';
const root = process.cwd();
let js = fs.readFileSync(path.join(root, 'assets/fn/nina-talk.js'), 'utf8');
js = js.replace(/Deno\.serve\(handle\);?/, '');
const tmp = path.join(root, '.build/patch/nina-talk-run.mjs');
fs.writeFileSync(tmp, js + '\nexport { handle };\n');
const seen = []; const rows = [
  { month: '2026-11-01', vat_in: 204301.49, vat_out: 402163.9, per_tatim: 197862.41, n_sales: 21, n_purchases: 8 },
  { month: '2026-10-01', vat_in: 181002.1, vat_out: 399120.4, per_tatim: 218118.3, n_sales: 19, n_purchases: 6 },
];
const json = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { 'content-type': 'application/json' } });
globalThis.Deno = { env: { get: (k) => (k === 'SUPABASE_URL' ? 'https://stub.supabase.co' : k === 'SUPABASE_ANON_KEY' ? 'stub-anon' : '') } };
globalThis.fetch = async (u) => {
  const url = String(u); seen.push(url);
  if (url.indexOf('/auth/v1/user') >= 0) return json({ id: 'u-1', email: 'demo@autopilot.al' });
  if (url.indexOf('/functions/v1/assistant-sql') >= 0) {
    const body = url.includes('capabilities') ? null : null;
    return json({ ok: true, count: 6, rows });
  }
  return json({ error: 'rrugë e papritur: ' + url }, 599);
};
const mod = await import('file://' + tmp + '?v=' + Date.now());
const call = async (text, exec) => {
  const r = await mod.handle(new Request('http://x/functions/v1/nina-talk', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer eyAAAAA.BBBBB.CCCCC', ...(exec ? { 'x-nina-exec': '1' } : {}) },
    body: JSON.stringify({ lang: 'sq', messages: [{ role: 'user', content: text }] }),
  }));
  const o = await r.json();
  return { status: r.status, via: (o.meta || {}).via, intent: (o.action || {}).intent, route: (o.action || {}).route, auto: (o.action || {}).auto, say: String(o.say || ''), caps: (o.meta || {}).plans };
};
const QS = ['si e mbyll arkën mbrëma', 'sa para ka në arkë sot', 'hap arkën e së hënës',
  'cilat fatura nuk janë paguar', 'tvsh mujore', 'sa fatura kam', 'gjendja e stokut',
  'fitimi sipas aktiviteteve', 'kush e ndryshoi faturën', 'pershendetje', 'a mund ta marr numrin e BYR',
  'dua të ftoj punonjës', 'cili klient ka hulur më shumë', 'ndryshimet e sotme', 'farë mund të pyes'];
for (const q of QS) {
  const a = await call(q);
  console.log('· ' + q.padEnd(31) + '→ ' + String(a.status) + ' via=' + String(a.via).padEnd(24) + 'intent=' + String(a.intent) + ' route=' + String(a.route) + ' auto=' + String(a.auto));
  console.log('   ' + a.say.slice(0, 118));
}
console.log('\nthirrje: ' + seen.length + ' (të gjitha te stub: ' + seen.every(u => u.includes('stub.supabase.co')) + ')');
fs.unlinkSync(tmp);
