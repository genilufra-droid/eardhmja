/* Prova e sinkronizimit kohë-real, dy shtresa:
   A) protokolli i pastër Phoenix mbi WebSocket — vërteton serverin (publication + RLS);
   B) SDK-ja e vinçuar (vendor/supabase-2.45.0.js) — e njëjta që ngarkon shfletuesi.
   Shkrimi bëhet me REST si `manager`, pastrimi si `owner`. Dalja 0 vetëm kur ngjarja vjen. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';
const PW = process.env.DEMO_PW || (() => { console.error('Mungon DEMO_PW'); process.exit(2); })();
const TAG = 'RT-' + Date.now().toString().slice(-7);

const rest = (path, tok, init = {}) => fetch(U + path, {
  ...init,
  headers: Object.assign({ apikey: K, Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, init.headers || {}),
});
const login = async (email) => {
  const r = await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email, password: PW }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('hyrja ' + email + ': ' + JSON.stringify(j).slice(0, 140));
  return j;
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let mgr, own;
try { mgr = await login('menaxhere@autopilot.al'); own = await login('pronare@autopilot.al'); }
catch (e) { console.error('✗ ' + e.message); process.exit(1); }

const comp = (await (await rest('/rest/v1/companies?select=id', mgr.access_token)).json())[0];
const act = (await (await rest('/rest/v1/activities?select=id&company_id=eq.' + comp.id, mgr.access_token)).json())[0];

/* ── A) protokolli i pastër Phoenix ─────────────────────────────────────────────── */
const WS = require('ws');
const qs = new URLSearchParams({ apikey: K, version: '1.0.0', access_token: mgr.access_token });
const sock = new WS(U.replace('https://', 'wss://') + '/realtime/v1/websocket?' + qs, { headers: { apikey: K } });

const seen = [];
let joined = null, sdkSeen = null;
const awaitEvent = async (pred, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const hit = pred(); if (hit) return hit; await sleep(120); } return null; };

sock.on('message', (buf) => {
  let m; try { m = JSON.parse(buf.toString()); } catch { return; }
  if (m.event === 'phx_reply' && m.topic.startsWith('realtime:')) joined = { topic: m.topic, status: m.payload?.status, resp: m.payload?.response };
  if (m.event === 'postgres_changes') seen.push({ type: m.payload?.data?.type, inv: m.payload?.data?.record?.inv_num, id: m.payload?.data?.record?.id });
});

const open = await new Promise(res => sock.on('open', () => res(true))).catch(() => false);
console.log('A1) lidhja WebSocket:', open ? 'hapur' : 'DËSHTOI');
if (!open) { console.error('✗ s\'u hap kanali'); process.exit(1); }

const joinPayload = {
  config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'documents' }], private: true },
  access_token: mgr.access_token,
};
sock.send(JSON.stringify({ topic: 'realtime:public:documents', event: 'phx_join', ref: '1', payload: joinPayload }));
const j = await awaitEvent(() => joined, 6000);
const logj = [];
sock.on('message', (b) => { try { const m = JSON.parse(b.toString()); logj.push(m.event); } catch { } });
console.log('A2) phx_join →', j ? (j.status + ' · ' + JSON.stringify(j.resp)) : 'pa përgjigje');
if (j && j.status !== 'ok') {
  // riprovë: ndoshta konnektori e ka lexuar publikimin një herë (ri-hap kanalin)
  for (let i = 1; i <= 3; i++) {
    await sleep(4000);
    joined = null;
    sock.send(JSON.stringify({ topic: 'realtime:public:documents', event: 'phx_leave', ref: '1' + i, payload: {} }));
    await sleep(600);
    sock.send(JSON.stringify({ topic: 'realtime:public:documents', event: 'phx_join', ref: '1j' + i, payload: joinPayload }));
    const k = await awaitEvent(() => joined, 6000);
    console.log('    riprovë ' + i + ' →', k ? (k.status + ' · ' + JSON.stringify(k.resp).slice(0, 160)) : 'pa përgjigje');
    if (k && k.status === 'ok') break;
  }
}

sock.send(JSON.stringify({
  topic: 'realtime:public:documents', event: 'access_token', ref: '2',
  payload: { access_token: mgr.access_token },
}));

const mk = (await rest('/rest/v1/documents', mgr.access_token, {
  method: 'POST', headers: { Prefer: 'return=representation' },
  body: JSON.stringify({ company_id: comp.id, activity_id: act?.id, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 100, vat: 20, total: 120, inv_num: TAG }),
}));
const made = (await mk.json())[0];
console.log('A3) POST /rest/v1/documents →', mk.status, '· inv_num', made?.inv_num, '· id', String(made?.id).slice(0, 8));

// konnektori Realtime e rifreskon listën e tabelave të publikimit me interval (~30 s):
// pa këtë pritje ndodh `MissingPartition` — tabela s'ka hyrë ende në rrjedhën e ndjekur.
console.log('A3b) pres 35 s për rifreskimin e publikimit …');
await sleep(35000);
sock.send(JSON.stringify({ topic: 'realtime:public:documents', event: 'phx_leave', ref: '2b', payload: {} }));
await sleep(700);
joined = null;
sock.send(JSON.stringify({ topic: 'realtime:public:documents', event: 'phx_join', ref: '2c', payload: joinPayload }));
const j2 = await awaitEvent(() => joined, 8000);
console.log('A3c) join pas rifreskimit →', j2 ? j2.status + ' · ' + JSON.stringify(j2.resp).slice(0, 120) : 'pa përgjigje');
const hit = await awaitEvent(() => seen.find(e => e.inv === TAG), 20000);
console.log('A4) ngjarja mbi kanal:', hit ? ('POSTGRES_CHANGES · ' + hit.type + ' · ' + hit.inv) : 'asnjë (dështim)');

/* pastrimi (documents_delete kërkon owner) */
const del = await rest('/rest/v1/documents?inv_num=eq.' + TAG, own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
const delRows = await del.json();
console.log('A5) pastrimi si owner →', del.status, '·', Array.isArray(delRows) ? delRows.length + ' rreshta' : JSON.stringify(delRows).slice(0, 60));
sock.close();

/* Shënim për SDK-në: struktura e join-it u mora nga burimi i vinçuar
   (vendor/supabase-2.45.0.js, rreth offset-it 73653): në `phx_join` dërgohet
   `config.postgres_changes = [filtrat]` + `access_token`. Në node UMD-ja nuk
   ngarkohet (ka nevojë për `document.currentScript` për chunk-un `ws`), prandaj
   këtu protokolli matet i pastër — që është saktësisht ai që do të dërgojë
   shfletuesi. */

const state = await (await rest('/rest/v1/documents?select=inv_num', mgr.access_token)).json();
console.log('— gjendja: dokumente', Array.isArray(state) ? state.length : state, '· RT* të mbetura:', Array.isArray(state) ? state.filter(d => String(d.inv_num).startsWith('RT-')).length : '?');
process.exit(hit ? 0 : 1);
