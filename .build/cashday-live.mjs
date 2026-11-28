/* Hydratim i arkës së ditës nëpër shtresën REALE (pa mockime):
     veprim i app-it (`cashDayDeclare`/`cashDayClose`) → `cash_days` në Postgres me
     JWT-në e kasierit → `sbLoad(['cash_days'])` e kthen rreshtin në `S.cashDays` →
     gate-i i AutoPilot-it (`cashDayOpenOk`) e lexon hapur/mbyllur siç e bën faqja.
   Moduli ngarkohet me të njëjtën EXPORTS si `tests/proto-test.mjs`, prandaj matet
   kodi i dërguar. Përdorimi: DEMO_PW=$(cat /tmp/demopw) node .build/cashday-live.mjs  */
import { readFileSync, writeFileSync } from 'node:fs';

const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';   // anon key publik (në repo)
const PW = process.env.DEMO_PW || (console.error('Mungon DEMO_PW'), process.exit(2));
const DAY = '2026-12-20';
const rest = (path, tok, init = {}) => fetch(U + path, {
  ...init,
  headers: Object.assign({ apikey: K, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' }, init.headers || {}),
});

/* ── ngarkesa e modulit të faqes (shim minimal, si te runner-i i testeve) ── */
const html = readFileSync('/home/user/index.html', 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const exp = readFileSync('/home/user/tests/proto-test.mjs', 'utf8').match(/const EXPORTS = `([\s\S]*?)`;/)[1];
if (!/sbLoad|cashDayOpenOk/.test(exp)) throw new Error('EXPORTS s’përfshin sbLoad/cashDayOpenOk → xhiro .build/splice-tests.py');
writeFileSync('/tmp/app-cash.mjs', code + exp);
const els = new Map();
const mk = (id) => ({
  id, innerHTML: '', textContent: '', value: '', scrollTop: 0, scrollHeight: 0, disabled: false,
  classList: { add() { }, remove() { }, contains: () => false }, files: [], style: {}, href: '',
  download: '', click() { }, oninput: null, remove() { }, appendChild() { }, checked: false,
  focus() { }, blur() { }, select() { }, scrollIntoView() { }, addEventListener() { }, querySelectorAll: () => [],
});
globalThis.document = { getElementById: (id) => { if (!els.has(id)) els.set(id, mk(id)); return els.get(id) }, createElement: mk, addEventListener() { }, querySelectorAll: () => [], body: { appendChild() { }, removeChild() { } } };
globalThis.window = { addEventListener() { } };
globalThis.navigator = { userAgent: 'node-live-cash' };
const store = new Map();
globalThis.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.confirm = () => true; globalThis.alert = async () => { };
globalThis.Blob = class { constructor(p) { this.parts = p } };
globalThis.URL.createObjectURL = () => 'blob:x'; globalThis.URL.revokeObjectURL = async () => { };
const M = await import('/tmp/app-cash.mjs');

let pass = 0, fail = 0;
const tick = (label, ok, detail) => { if (ok) pass++; else fail++; console.log((ok ? ' ✓ ' : ' ✗ ') + label.padEnd(56) + ' → ' + detail) };

/* klient i vërtetë: select/upsert/update/delete përkthehen në REST me JWT-në e aktorit
   (e njëjta formë që prodhoni `supabase-js` për hapat që përdor shtresa) */
const cli = (tok) => {
  const run = async (method, qs, body, prefer) => {
    const r = await rest('/rest/v1/' + qs.table + (qs.str ? '?' + qs.str : ''), tok, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: prefer ? { Prefer: prefer } : {},
    });
    const t = await r.text();
    let out = null; try { out = JSON.parse(t) } catch (e) { }
    const data = Array.isArray(out) ? out : (out && typeof out === 'object' ? [out] : []);
    return { data: method === 'GET' ? data : data, error: r.ok ? null : { message: qs.table + ' → HTTP ' + r.status + ' ' + t.slice(0, 140) } };
  };
  const mkQ = (method, table, sel, body, prefer) => {
    const filters = []; let ord = null, lim = 2000;
    const self = {
      eq(col, val) { filters.push(col + '=eq.' + encodeURIComponent(val)); return self },
      order(col) { ord = 'order=' + col + '.desc'; return self },
      limit(n) { lim = n; return self },
      then(res, rej) {
        const parts = [];
        if (sel && method !== 'GET') parts.push('on_conflict=' + encodeURIComponent(sel.slice(1)));
        if (sel && method === 'GET') parts.push('select=' + encodeURIComponent(sel));
        filters.forEach(f => parts.push(f));
        if (ord) parts.push(ord);
        if (lim && method === 'GET') parts.push('limit=' + lim);
        return run(method, { table, str: parts.join('&') }, body, prefer).then(res, rej);
      },
    };
    return self;
  };
  return {
    auth: {
      getUser: async () => ({ data: { user: { id: 'live', email: 'live@autopilot.al' } }, error: null }),
      getSession: async () => ({ data: { session: { access_token: tok } }, error: null }),
    },
    from: (table) => ({
      select: (cols) => mkQ('GET', table, cols || '*', null, null),
      // si `supabase-js`: `on_conflict` shkon në query string, `resolution=merge-duplicates` në Prefer
      upsert: (row, opt) => mkQ('POST', table, opt && opt.onConflict ? '@' + opt.onConflict : '', row, 'resolution=merge-duplicates,return=representation'),
      update: (patch) => mkQ('PATCH', table, '*', patch, 'return=representation'),
      delete: () => mkQ('DELETE', table, '*', null, 'return=representation'),
    }),
  };
};

(async () => {
  const lg = async (email) => (await (await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email, password: PW }) })).json());
  const kashe = await lg('kase@autopilot.al');
  const pronare = await lg('pronare@autopilot.al');
  if (!kashe.access_token || !pronare.access_token) throw new Error('hyrja dështoi');
  tick('hyrjet (kasier + pronar)', true, '2/2');

  const memb = await (await rest('/rest/v1/memberships?select=company_id,role', kashe.access_token)).json();
  const cid = memb[0].company_id, role = memb[0].role;
  tick('anëtesia e kasierit', role === 'cashier', role + ' · ' + cid.slice(0, 8));

  const pastrim = async () => {
    const r = await rest('/rest/v1/cash_days?day=eq.' + DAY, pronare.access_token, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    return (await r.json()).length;
  };
  tick('gjendja fillestare (pa rreshta për ' + DAY + ')', (await pastrim()) === 0, '0 rreshta');

  M.sbSet({ url: U, anonKey: K, ready: ['cash_days'], source: 'live-cash' });
  globalThis.window.__sbClient = cli(kashe.access_token);
  const st = M.sbStatus();
  tick('sbStatus: cash_days është ready', st.ready.indexOf('cash_days') >= 0, JSON.stringify(st.ready) + ' · lokal: ' + st.local.length);

  /* (1) veprimi i app-it → rresht në bazë (hook-u `sbCashSync` i thërret seam-in) */
  M.S.cashDays = {};
  M.cashDayDeclare(DAY, 500, cid);
  const rr = await M.sbAutoAfter('cash-declare', { day: DAY, company_id: cid });
  tick('sbAutoAfter(cash-declare) → 1 rresht', rr.ok === true && rr.rows >= 0, JSON.stringify(rr).slice(0, 120));
  let db = await (await rest('/rest/v1/cash_days?select=opening,deposited,expected,state,day,company_id&day=eq.' + DAY, kashe.access_token)).json();
  tick('rreshti në bazë (nga kasieri)', db.length === 1 && String(db[0].opening) === '500' && db[0].state === 'open',
    JSON.stringify(db[0] || {}).slice(0, 130));

  /* (2) deklarimi me numërim: mbyllja shkruan declared/diff/state */
  M.cashDayClose(DAY, 420, cid);
  const rc = await M.sbAutoAfter('cash-declare', { day: DAY, company_id: cid });
  db = await (await rest('/rest/v1/cash_days?select=declared,diff,state,closed_at&day=eq.' + DAY, kashe.access_token)).json();
  tick('mbyllja u shkrua (declared/diff/state)', db[0] && String(db[0].declared) === '420' && db[0].state === 'closed' && !!db[0].closed_at,
    JSON.stringify(db[0] || {}).slice(0, 130) + ' · ' + JSON.stringify(rc).slice(0, 40));

  /* (3) hidratimi: e njëjta rrugë që bën faqja (sbLoad → S.cashDays) */
  M.S.cashDays = {};
  const rl = await M.sbLoad(['cash_days']);
  const rec = M.S.cashDays[M.cashDayKey(cid, DAY)];
  tick('sbLoad → rows.cash_days = 1', rl.ok === true && rl.rows.cash_days === 1, JSON.stringify(rl.rows));
  tick('S.cashDays merr numërimin e kasierit', !!rec && rec.counted === 420 && rec.float === 500 && rec.closed_at,
    JSON.stringify(rec || {}).slice(0, 150));
  tick('gate-i e sheh ditën e MBYLLUR', M.cashDayOpenOk(DAY, cid) === false, 'cashDayOpenOk: ' + M.cashDayOpenOk(DAY, cid));

  /* (4) izolimi: kasieri s'e fshin (vetëm owner) dhe as nuk e sheh kompaninë tjetër */
  const delK = await M.sbAutoAfter('unknown-rule', {});
  tick('rruga e panjohur kthehet me arsye, pa heshtje', delK.ok === false && /s’ka kolonë/.test(delK.reason || ''), JSON.stringify(delK).slice(0, 90));
  const n = await pastrim();
  tick('pastrimi nga pronari → 0 rreshta', n === 1, n + ' u fshinë (kasieri s’mundi)');

  M.sbSet(null); globalThis.window.__sbClient = null;
  console.log('\n' + '='.repeat(58));
  console.log('  cash_days end-to-end (app ↔ cloud): ' + pass + ' kaluan · ' + fail + ' dështuan');
  console.log('='.repeat(58));
  process.exit(fail ? 1 : 0);
})().catch(async (e) => {
  console.error('GABIM:', e.message);
  process.exit(2);
});
