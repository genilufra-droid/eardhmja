/* Matje e thjeshtë: kanal JO-private, pritje e gjatë për cache-in e konnektorit,
   pastaj një INSERT me REST. Shtyp çdo mesazh që vjen (pa filtruar). */
const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';
const PW = process.env.DEMO_PW || process.exit(2);
const WS = (await import('ws')).default;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const rest = (path, tok, init = {}) => fetch(U + path, { ...init, headers: Object.assign({ apikey: K, Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, init.headers || {}) });

const mgr = await (await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email: 'menaxhere@autopilot.al', password: PW }) })).json();
const own = await (await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email: 'pronare@autopilot.al', password: PW }) })).json();
const comp = (await (await rest('/rest/v1/companies?select=id', mgr.access_token)).json())[0];
const inv = 'RT-TIME-' + Date.now().toString().slice(-5);
const msgs = [];

const sock = new WS(U.replace('https://', 'wss://') + '/realtime/v1/websocket?' + new URLSearchParams({ apikey: K, version: '1.0.0', access_token: mgr.access_token }), { headers: { apikey: K } });
await Promise.race([new Promise(r => sock.on('open', r)), sleep(6000)]);
sock.on('message', (b) => { let m; try { m = JSON.parse(b.toString()); } catch { return; } msgs.push(Date.now().toString().slice(-6) + ' ' + m.event + ' ' + JSON.stringify(m.payload).slice(0, 150)); });
sock.send(JSON.stringify({ topic: 'realtime:timing', event: 'phx_join', ref: '1', payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'documents' }] } } }));
await sleep(1500); console.log('join →', msgs[msgs.length - 1]);

console.log('— pres 40 s (cache i konnektorit për listën e tabelave të publikimit) …');
await sleep(40000);
const r = await rest('/rest/v1/documents', mgr.access_token, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ company_id: comp.id, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 100, vat: 20, total: 120, inv_num: inv }) });
const made = (await r.json())[0];
console.log('POST →', r.status, '· inv_num', made?.inv_num, '· id', String(made?.id).slice(0, 8));
await sleep(20000);
console.log('\nmesazhet (' + msgs.length + '):');
for (const m of msgs) console.log('  ' + m);
const upd = await rest('/rest/v1/documents?id=eq.' + made.id, mgr.access_token, { method: 'PATCH', headers: { 'content-type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'posted' }) });
console.log('PATCH status →', upd.status);
await sleep(6000);
console.log('mesazhe pas PATCH: ' + (msgs.length) + ' gjithsej; fundi: ' + msgs.slice(-2).join(' || ').slice(0, 260));
await rest('/rest/v1/documents?inv_num=eq.' + inv, own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
sock.close();
console.log('— u fshi dokumenti i provës');
