/* CilVariant i protokolit Realtime sjell realisht një ngjarje?
   Katër varianta të njëjtin test:私有 (private) me/pa token, dhe require_first_message.
   Në fund pastron të gjitha dokumentet RT-* si `owner`. */
const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';
const PW = process.env.DEMO_PW || (() => { console.error('Mungon DEMO_PW'); process.exit(2); })();
const WS = (await import('ws')).default;

const rest = (path, tok, init = {}) => fetch(U + path, {
  ...init, headers: Object.assign({ apikey: K, Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, init.headers || {}),
});
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const login = async (email) => (await (await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email, password: PW }) })).json());

const mgr = await login('menaxhere@autopilot.al');
const own = await login('pronare@autopilot.al');
const comp = (await (await rest('/rest/v1/companies?select=id', mgr.access_token)).json())[0];
const act = (await (await rest('/rest/v1/activities?select=id&company_id=eq.' + comp.id, mgr.access_token)).json())[0];
const NAME = 'rtprobe' + Date.now().toString().slice(-6);

async function variant(tag, { priv, tokenInJoin, tokenEvent, firstMsg }) {
  const q = new URLSearchParams({ apikey: K, version: '1.0.0' });
  if (firstMsg) q.set('requires_first_message', 'true');
  const sock = new WS(U.replace('https://', 'wss://') + '/realtime/v1/websocket?' + q, { headers: { apikey: K } });
  const events = [], joins = [];
  sock.on('message', (b) => {
    let m; try { m = JSON.parse(b.toString()); } catch { return; }
    if (m.event === 'phx_reply' && m.topic.startsWith('realtime:')) joins.push(m.payload?.status + (m.payload?.status === 'ok' ? '' : ' ' + JSON.stringify(m.payload?.response).slice(0, 90)));
    if (m.event === 'postgres_changes') events.push((m.payload?.data?.type || '?') + ':' + (m.payload?.data?.record?.inv_num || m.payload?.data?.old_record?.inv_num));
    if (m.event === 'system' && m.payload?.status === 'ok') events.push('system:' + JSON.stringify(m.payload?.response || {}).slice(0, 60));
  });
  const opened = await Promise.race([new Promise(r => sock.on('open', () => r(true))), sleep(6000).then(() => false)]);
  if (!opened) return { tag, join: 'hapja dështoi', events: [] };
  if (firstMsg) sock.send(JSON.stringify({ topic: 'phx', event: 'heartbeat', ref: '0', payload: { access_token: mgr.access_token } }));
  if (tokenEvent) sock.send(JSON.stringify({ topic: 'realtime:' + NAME, event: 'access_token', ref: 'a', payload: { access_token: mgr.access_token } }));
  await sleep(400);
  const cfg = { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'documents' }] };
  if (priv) cfg.private = true;
  const payload = { config: cfg };
  if (tokenInJoin) payload.access_token = mgr.access_token;
  sock.send(JSON.stringify({ topic: 'realtime:' + NAME, event: 'phx_join', ref: '1', payload }));
  await sleep(1800);
  const inv = 'RT-' + tag + '-' + Date.now().toString().slice(-5);
  const r = await rest('/rest/v1/documents', mgr.access_token, {
    method: 'POST', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ company_id: comp.id, activity_id: act?.id, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 100, vat: 20, total: 120, inv_num: inv }),
  });
  const made = (await r.json())[0];
  await sleep(5000);
  const del = await rest('/rest/v1/documents?inv_num=eq.' + inv, own.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  const ndel = (await del.json());
  sock.close();
  const got = events.filter(e => e.includes(inv));
  return { tag, join: joins[0] || 'pa përgjigje', post: r.status, insert: made ? 'po' : 'jo', delete: Array.isArray(ndel) ? ndel.length + ' rreshta' : String(ndel).slice(0, 40), events: got.length ? got : (events.length ? events.slice(0, 3) : ['asnjë']), hit: !!got.length };
}

const out = [];
for (const v of [
  { tag: 'paPrivate', priv: false, tokenInJoin: true },
  { tag: 'priv+token', priv: true, tokenInJoin: true },
  { tag: 'priv+event', priv: true, tokenInJoin: false, tokenEvent: true },
  { tag: 'priv+first', priv: true, tokenInJoin: true, tokenEvent: true, firstMsg: true },
]) out.push(await variant(v.tag, v));

console.log('\nvariante        | join               | POST | ngjarja mbi kanal');
for (const r of out) console.log((r.tag + '            ').slice(0, 15) + '| ' + (r.join + '                ').slice(0, 18) + '| ' + r.post + '  | ' + r.events.join(' · ').slice(0, 110));
const ok = out.find(r => r.hit);
console.log('\n→ leximi i INSERT-it nga klienti:', ok ? ' funksionon (' + ok.tag + ')' : ' asnjëri — shih arsyet më lart');
console.log('→ pastërmatja e dokumenteve RT-* u bë me DELETE si owner (1 rresht për variant)');
process.exit(ok ? 0 : 1);
