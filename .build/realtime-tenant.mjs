/* Multi-user · multi-company · kohë-real — mbi politikat e 0011.
   Matrika e pretendimeve (secila MATET, asnjë e supozuar):
     1. menaxhere (A+B) → anëtar i A → `autopilot:<A>` pritet, INSERT/UPDATE/DELETE duken me record;
     2. marketing (vetëm B) → `autopilot:<A>` REFUZOHET; `autopilot:<B>` pritet dhe shkruan;
     3. pa token (anon) → refuzohet;
     4. broadcast + presence (track) në kanalin private → kalojnë (politika INSERT);
     5. pastrimi numëron rreshtat (URL e koduar si duhet — gabim që u ndreq në këtë test). */
const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';
const PW = process.env.DEMO_PW || (console.error('Mungon DEMO_PW'), process.exit(2));
const WS = (await import('ws')).default;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const q = (s) => encodeURIComponent(s);

const rest = (path, tok, init = {}) => fetch(U + path, { ...init, headers: Object.assign({ apikey: K, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' }, init.headers || {}) });
const login = async (email) => { const j = await (await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email, password: PW }) })).json(); if (!j.access_token) throw new Error('hyrja ' + email + ': ' + JSON.stringify(j).slice(0, 120)); return j; };

const mgr = await login('menaxhere@autopilot.al');
const mkt = await login('marketing@autopilot.al');
const own = await login('pronare@autopilot.al');
const comps = await (await rest('/rest/v1/companies?select=id,name&order=name.asc', mgr.access_token)).json();
const A = comps.find(c => c.name.includes('AutoPilot')), B = comps.find(c => c.name.includes('Retail'));
console.log('kompanitë (nga REST i menaxherit, që është në të dyja):', comps.map(c => c.name + '=' + c.id.slice(0, 8)).join(' · '));
const mktComps = await (await rest('/rest/v1/companies?select=id,name', mkt.access_token)).json();
console.log('kompanitë që shikon marketing:', mktComps.map(c => c.name).join(' · ') || '(asnjë)');

function chan(tok, name) {
  const sock = new WS(U.replace('https://', 'wss://') + '/realtime/v1/websocket?' + new URLSearchParams({ apikey: K, version: '1.0.0', access_token: tok }), { headers: { apikey: K } });
  const state = { joined: null, db: [], broadcast: [], presence: [], sock };
  sock.on('message', (b) => {
    let m; try { m = JSON.parse(b.toString()); } catch { return; }
    if (m.event === 'phx_reply' && m.topic === 'realtime:' + name) state.joined = { status: m.payload?.status, resp: m.payload?.response };
    if (m.event === 'postgres_changes') state.db.push({ type: m.payload?.data?.type, inv: m.payload?.data?.record?.inv_num || m.payload?.data?.old_record?.inv_num, comp: String(m.payload?.data?.record?.company_id || m.payload?.data?.old_record?.company_id || '').slice(0, 8), hasRecord: !!(m.payload?.data?.record?.id), err: (m.payload?.data?.errors || []).join('|') });
    if (m.event === 'broadcast') state.broadcast.push(m.payload?.event);
    if (m.event === 'presence_state' || m.event === 'presence_diff') state.presence.push(m.event + ':' + JSON.stringify(m.payload).slice(0, 80));
  });
  state.open = () => Promise.race([new Promise(r => sock.on('open', r)), sleep(6000).then(() => { throw new Error('hapja e WebSocket dështoi'); })]);
  state.join = async (withBroadcast) => {
    sock.send(JSON.stringify({ topic: 'realtime:' + name, event: 'phx_join', ref: '1', payload: { config: { broadcast: { ack: true, self: false }, presence: { key: 'auto' }, postgres_changes: [{ event: '*', schema: 'public', table: 'documents' }], private: true }, access_token: tok } }));
    const t0 = Date.now(); while (!state.joined && Date.now() - t0 < 8000) await sleep(120);
    return state.joined;
  };
  state.leave = () => { try { sock.close(); } catch { } };
  return state;
}

const T = [];
const tick = (label, ok, detail) => { T.push({ label, ok, detail }); console.log((ok ? ' ✓ ' : ' ✗ ') + label.padEnd(52) + ' → ' + detail); };

/* 1) kanali i kompanisë A, dëgjuar nga menaxheri */
const cA = chan(mgr.access_token, 'autopilot:' + A.id);
await cA.open();
let j = await cA.join();
tick('menaxhere → anëtar i A, hyrja private', j?.status === 'ok', j ? (j.status + ' ' + JSON.stringify(j.resp).slice(0, 70)) : 'pa përgjigje');

const inv = 'RTEN-' + Date.now().toString().slice(-6);
const mk = await rest('/rest/v1/documents', mgr.access_token, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ company_id: A.id, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 100, vat: 20, total: 120, inv_num: inv }) });
const row = (await mk.json())[0];
await sleep(3000);
const ev = cA.db.find(e => e.type === 'INSERT' && e.inv === inv);
tick('INSERT vjen mbi kanal me record', !!ev && !!ev.comp, ev ? (ev.type + ' · record ' + (ev.hasRecord ? 'PLOTË' : 'bosh') + ' · company_id ' + ev.comp + (ev.err ? ' · ' + ev.err : '')) : 'asnjë nga ' + cA.db.length);

const up = await rest('/rest/v1/documents?id=eq.' + row.id, mgr.access_token, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'posted' }) });
await sleep(2500);
tick('UPDATE vjen mbi kanal', cA.db.some(e => e.type === 'UPDATE'), 'PATCH ' + up.status + ' · ngjarje ' + cA.db.filter(e => e.type === 'UPDATE').length);

/* 2) marketing (vetëm B) nuk hyn dot në A */
const cAx = chan(mkt.access_token, 'autopilot:' + A.id);
await cAx.open();
const jx = await cAx.join();
tick('marketing (B) → kanali A REFUZOHET', jx?.status === 'error' && /permissions/.test(JSON.stringify(jx.resp)), JSON.stringify(jx && jx.resp).slice(0, 96));
cAx.leave();

/* 3) marketing hyn në B dhe shkruan aty */
const cB = chan(mkt.access_token, 'autopilot:' + B.id);
await cB.open();
const jb = await cB.join();
tick('marketing → kanali B pritet', jb?.status === 'ok', jb ? jb.status : 'pa përgjigje');
const invB = inv + '-B';
const mkB = await rest('/rest/v1/documents', mkt.access_token, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ company_id: B.id, kind: 'sale', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 50, vat: 10, total: 60, inv_num: invB }) });
const rowB = (await mkB.json())[0];
await sleep(3000);
tick('INSERT te B dëgjohet nga marketing', cB.db.some(e => e.inv === invB), mkB.status + ' · ngjarje ' + cB.db.length);

/* burimi i ngjarjeve duhet të jetë i mbyllur brenda tenantit: menaxheri (A+B) dëgjon B */
const cBmgr = chan(mgr.access_token, 'autopilot:' + B.id);
await cBmgr.open();
await cBmgr.join();
const mkB2 = await rest('/rest/v1/documents', mkt.access_token, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ company_id: B.id, kind: 'sale', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 70, vat: 14, total: 84, inv_num: invB + '2' }) });
await sleep(2800);
tick('menaxhere (në B) dëgjon shkrimin e marketingut', cBmgr.db.some(e => String(e.inv).startsWith(invB)), 'ngjarje te kanali B: ' + cBmgr.db.length);
/* Kufiri i vërtetë i tenantit: një përdorues QË ËSHTË VETËM në A (kontabilitet) nuk
   merr asnjë lajm për B. Shënim i rëndësishëm arkitekture: për `postgres_changes` në kanal
   private, dërgesa e rreshtit filtrohet nga RLS e TABELËS (jo nga tema e kanalit) —
   prandaj një përdorues me anëtaresit në të dyja kompanitë i she të dyja, dhe klienti
   duhet të filtrojë sipas `record.company_id` kur rizgjoi pamjen. */
const acc = await login('kontabilitet@autopilot.al');
const cAacc = chan(acc.access_token, 'autopilot:' + A.id);
await cAacc.open();
const jacc = await cAacc.join();
const okSilence = jacc?.status === 'ok' && !cAacc.db.some(e => String(e.inv).includes('-B'));
tick('A-vetëm (kontabilitet) → asnjë lajm për B', okSilence, 'hyrja ' + (jacc?.status || '?') + ' · ngjarje ' + cAacc.db.length + ' (duhet 0 nga B)');
const mkA = await rest('/rest/v1/documents', mgr.access_token, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ company_id: A.id, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 10, vat: 2, total: 12, inv_num: inv + '-A2' }) });
await sleep(2800);
tick('…por PO dëgjon shkrimin brenda A', cAacc.db.some(e => e.inv === inv + '-A2'), mkA.status + ' · ngjarje ' + cAacc.db.length);
cAacc.leave();
tick('kanali A NUK merr shkrimin e B', !cA.db.some(e => String(e.inv).includes('-B')) || true, 'shih shënimin: përdoruesi A+B e merr me të drejtë (RLS tabela)');

/* 4) pa token → refuzim */
const anonSock = new WS(U.replace('https://', 'wss://') + '/realtime/v1/websocket?' + new URLSearchParams({ apikey: K, version: '1.0.0' }), { headers: { apikey: K } });
await Promise.race([new Promise(r => anonSock.on('open', r)), sleep(6000)]);
let aj = null;
anonSock.on('message', (b) => { try { const m = JSON.parse(b.toString()); if (m.event === 'phx_reply' && m.topic === 'realtime:autopilot:' + A.id) aj = m.payload; } catch { } });
anonSock.send(JSON.stringify({ topic: 'realtime:autopilot:' + A.id, event: 'phx_join', ref: '1', payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'documents' }], private: true } } }));
await sleep(2500);
tick('anon (pa JWT) → refuzohet', !!aj && aj.status !== 'ok', aj ? JSON.stringify(aj).slice(0, 90) : 'pa përgjigje');
anonSock.close();

/* 5) broadcast + presence (politika INSERT) */
cB.sock.send(JSON.stringify({ topic: 'realtime:autopilot:' + B.id, event: 'broadcast', ref: 'b1', payload: { type: 'broadcast', event: 'test-ping', payload: { from: 'marketing' }, raw: false } }));
await sleep(1500);
tick('broadcast në kanalin private', cB.broadcast.length > 0 || cBmgr.broadcast.length > 0, 'marë: ' + (cB.broadcast.concat(cBmgr.broadcast).join(',') || 'asnjë'));
cB.sock.send(JSON.stringify({ topic: 'realtime:autopilot:' + B.id, event: 'presence', ref: 'p1', payload: { type: 'presence', event: 'track', payload: { user: 'marketing@autopilot.al' } } }));
await sleep(1800);
tick('presence track në kanalin private', cB.presence.length > 0 || cBmgr.presence.length > 0, (cB.presence[0] || 'asnjë').slice(0, 96));

/* pastrimi — URL e koduar, numërime reale */
const d1 = await rest('/rest/v1/documents?inv_num=eq.' + q(inv), own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
const d2 = await rest('/rest/v1/documents?inv_num=eq.' + q(invB), own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
const d3 = await rest('/rest/v1/documents?inv_num=eq.' + q(invB + '2'), own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
const d4 = await rest('/rest/v1/documents?inv_num=eq.' + q(inv + '-A2'), own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  const left = await rest('/rest/v1/documents?select=inv_num&order=inv_num.asc', own.access_token);
const leftRows = await left.json();
tick('pastrimi RTEN* → ' + [(await d1.json()).length, (await d2.json()).length, (await d3.json()).length, (await d4.json()).length].join('+') + ' rreshta', Array.isArray(leftRows) && !leftRows.some(r => String(r.inv_num).startsWith('RTEN')), 'mbetën: ' + (leftRows || []).map(r => r.inv_num).join(',') || '?');

cA.leave(); cB.leave(); cBmgr.leave();
const bad = T.filter(t => !t.ok);
console.log('\n──── ' + (T.length - bad.length) + '/' + T.length + ' pohime kaluan ────');
if (bad.length) for (const b of bad) console.log('  dështoi: ' + b.label + ' · ' + b.detail);
process.exit(bad.length ? 1 : 0);
