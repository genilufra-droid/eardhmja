/* Matje LIVE e shtresës së re §10: `cash_days` (0012) nëpër PostgREST me role reale.
   Asgjë nuk mockohet: çfarë shkruhet këtu kalon nga RLS, grantët dhe `cash_writable()`.
   Përdorimi: DEMO_PW=$(cat /tmp/demopw) node .build/cash-live.mjs                       */
const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';   // anon key publik (është në repo)
const PW = process.env.DEMO_PW || (console.error('Mungon DEMO_PW'), process.exit(2));
const DAY = '2026-12-18';   // ditë e ardhme: s'përlet me asnjë të dhënë demo

const rest = (path, tok, init = {}) => fetch(U + path, {
  ...init,
  headers: Object.assign({ apikey: K, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' }, init.headers || {}),
});
const login = async (email) => {
  const r = await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email, password: PW }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('hyrja ' + email + ': ' + JSON.stringify(j).slice(0, 140));
  return { tok: j.access_token, id: j.user.id };
};
const rows = async (tok, table, qs) => {
  const r = await rest('/rest/v1/' + table + '?' + qs, tok);
  const t = await r.text();
  let j = null; try { j = JSON.parse(t) } catch (e) { }
  return { status: r.status, body: j, text: t.slice(0, 160) };
};
const write = async (tok, method, table, qs, body, prefer) => {
  const r = await rest('/rest/v1/' + table + '?' + qs, tok, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: prefer ? { Prefer: prefer } : {},
  });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t) } catch (e) { }
  return { status: r.status, body: j, text: t.slice(0, 200) };
};

let pass = 0, fail = 0;
const ok = (name, cond, detail) => {
  if (cond) { pass++; console.log('  ✓ ' + name + (detail ? ' · ' + detail : '')) }
  else { fail++; console.log('  ✗ ' + name + ' → ' + detail) }
};

(async () => {
  const kashe = await login('kase@autopilot.al');
  const pronA = await login('pronare@autopilot.al');
  const mkt = await login('marketing@autopilot.al');
  const accounting = await login('kontabilitet@autopilot.al');
  console.log('hyrjet: 4/4 OK');

  // companyId e kompanisë ku kasieri është anëtar + një kompani ku S'është
  const membA = await rows(pronA.tok, 'memberships', 'select=company_id,role&limit=50');
  const coA = membA.body[0].company_id;
  const membK = await rows(kashe.tok, 'memberships', 'select=company_id,role&limit=50');
  const coK = membK.body[0].company_id, roleK = membK.body[0].role;
  const allCo = await rows(pronA.tok, 'companies', 'select=id,name&limit=10');
  const coForeign = allCo.body.map(c => c.id).find(x => membK.body.every(m => m.company_id !== x));
  console.log('kasieri: rol=' + roleK + ' · kompania=' + coK.slice(0, 8) + ' · jashtë=' + (coForeign ? coForeign.slice(0, 8) : 'asnjë'));

  const R = (o) => Object.assign({ company_id: coK, day: DAY, opening: 0, deposited: 1500, withdrawn: 0, expected: 1500, note: 'matje live cash-live.mjs' }, o || {});

  // 1) kasieri HAP arkën (INSERT) — kjo ishte pika që writable_roles() do ta refuzonte
  let r = await write(kashe.tok, 'POST', 'cash_days', '', R(), 'return=minimal');
  ok('INSERT kasier (' + roleK + ') në cash_days', r.status === 201, 'HTTP ' + r.status + ' ' + r.text);

  // 2) e lexon rreshtin e vet
  r = await rows(kashe.tok, 'cash_days', 'select=opening,deposited,withdrawn,expected,state,day&company_id=eq.' + coK + '&day=eq.' + DAY);
  const row = (r.body || [])[0] || {};
  ok('SELECT rreshtin e hapur', r.status === 200 && (r.body || []).length === 1, r.status + '/' + (r.body || []).length);
  ok('vlerat ruhen siç u dërguan', String(row.deposited) === '1500' && row.state === 'open' && row.day === DAY, JSON.stringify(row));

  // 3) deklarimi (UPDATE: declared + diff) — rruga e `cashDayDeclare`/`cashDayClose`
  r = await write(kashe.tok, 'PATCH', 'cash_days', 'company_id=eq.' + coK + '&day=eq.' + DAY, { declared: 1400, diff: -100, state: 'open' }, 'return=minimal');
  ok('PATCH deklarim nga kasieri', r.status === 204 || r.status === 200, 'HTTP ' + r.status + ' ' + r.text);
  r = await rows(kashe.tok, 'cash_days', 'select=declared,diff,state&company_id=eq.' + coK + '&day=eq.' + DAY);
  ok('deklarimi u lexua mbrapsht', r.body[0] && String(r.body[0].declared) === '1400' && String(r.body[0].diff) === '-100', JSON.stringify(r.body[0]));

  // 4) rolet e lejuara/jaluara nxirren nga `memberships` (email-i s'është autoritar):
  //    `cash_writable()` = owner|manager|accountant|cashier|warehouse → të tjerat refuzohen.
  const mktMemb = await rows(mkt.tok, 'memberships', 'select=role,company_id&limit=10');
  const mktRole = mktMemb.body.length ? mktMemb.body[0].role : '—';
  const mktCo = mktMemb.body.length ? mktMemb.body[0].company_id : coK;
  const CASH_ROLES = ['owner', 'manager', 'accountant', 'cashier', 'warehouse'];
  const expect = CASH_ROLES.indexOf(mktRole) >= 0;
  r = await write(mkt.tok, 'POST', 'cash_days', '', { company_id: mktCo, day: '2026-12-19', opening: 0 }, 'return=minimal');
  ok('INSERT si ' + mktRole + ' → ' + (expect ? 'lejohet (është në cash_writable)' : 'refuzohet nga RLS'),
    expect ? r.status === 201 : r.status >= 400, 'HTTP ' + r.status + ' ' + r.text.replace(/\s+/g, ' ').slice(0, 90));

  // 5) izolimi ndërmjet kompanive: asnjë lexim/shkrim mbi kompaninë tjetër
  if (coForeign) {
    r = await rows(kashe.tok, 'cash_days', 'select=id&company_id=eq.' + coForeign);
    ok('SELECT në kompaninë tjetër → 0 rreshta', r.status === 200 && (r.body || []).length === 0, r.status + '/' + (r.body || []).length);
    r = await write(kashe.tok, 'POST', 'cash_days', '', { company_id: coForeign, day: '2026-12-20', opening: 0 }, 'return=minimal');
    ok('INSERT në kompaninë tjetër refuzohet', r.status >= 400, 'HTTP ' + r.status + ' ' + r.text.replace(/\s+/g, ' ').slice(0, 90));
  }

  // 6) mbyllja: kasieri e mbyll (state=closed), por s'e fshin dot; pronari e fshin
  r = await write(kashe.tok, 'PATCH', 'cash_days', 'company_id=eq.' + coK + '&day=eq.' + DAY, { state: 'closed', closed_at: new Date().toISOString() }, 'return=minimal');
  ok('mbyllja e arkës nga kasieri', r.status === 204 || r.status === 200, 'HTTP ' + r.status);
  // PostgREST kthen 204 edhe kur RLS nuk lejon asnjë rresht → matet me representation:
  // 0 rreshta të kthyer = asnjë fshirje, që është refuzimi i vërtetë.
  r = await write(kashe.tok, 'DELETE', 'cash_days', 'company_id=eq.' + coK + '&day=eq.' + DAY, null, 'return=representation');
  ok('DELETE nga kasieri nuk fshin asgjë (vetëm owner)', (r.body || []).length === 0, 'HTTP ' + r.status + ' · ' + (r.body || []).length + ' rreshta u fshinë');
  r = await write(pronA.tok, 'DELETE', 'cash_days', 'day=eq.' + DAY);
  ok('DELETE pastrim nga pronari', r.status === 204 || r.status === 200, 'HTTP ' + r.status);
  r = await rows(pronA.tok, 'cash_days', 'select=id&day=eq.' + DAY);
  ok('gjendja u ktheje si para matjes', (r.body || []).length === 0, (r.body || []).length + ' rreshta');

  // 7) libri i TVSH-së i rrikrijuar: kolonat e reja lexohen nëpër pamje me rol real
  r = await rows(accounting.tok, 'v_vat_month', 'select=month,n_sales,n_iic_bad,n_pay_unknown&order=month.desc&limit=3');
  const v = (r.body || [])[0] || {};
  ok('v_vat_month (9 kolona) lexohet nga accountant', r.status === 200 && (r.body || []).length > 0 && 'n_iic_bad' in v && 'n_pay_unknown' in v,
    r.status + '·' + (r.body || []).length + ' muaj · n_iic_bad=' + v.n_iic_bad + ' n_pay_unknown=' + v.n_pay_unknown);

  // 8) documents me NIVF numerik: kolona `text` e pranon nëpër REST (para 0012: 22P02)
  r = await write(accounting.tok, 'POST', 'documents', '', {
    company_id: coK, kind: 'sale', source: 'manual', status: 'review', inv_num: 'PROV-NIVF/2026',
    issue_date: '2026-12-18', total_wo_vat: 1000, vat: 200, total: 1200,
    fic: '1600157463', iic: '86B8EC61653C05BF969C6B8F14B10CC3', pay_state: 'unknown', fiscal_state: 'queued', fiscal_attempts: 3,
  }, 'return=representation');
  const doc = (r.body || [])[0] || {};
  ok('documents.fic numerik + pay_state + fiscal_* nëpër REST', r.status === 201 && doc.fic === '1600157463' && doc.pay_state === 'unknown' && doc.fiscal_attempts === 3,
    'HTTP ' + r.status + ' ' + (r.text || '').replace(/\s+/g, ' ').slice(0, 110));
  if (doc.id) { await write(pronA.tok, 'DELETE', 'documents', 'id=eq.' + doc.id, null, 'return=representation'); }
  r = await rows(accounting.tok, 'documents', 'select=id&inv_num=like.PROV-NIVF*');
  ok('dokumenti provë u pastrua', (r.body || []).length === 0, (r.body || []).length + ' rreshta');
  r = await write(pronA.tok, 'DELETE', 'cash_days', 'day=gte.' + DAY, null, 'return=representation');
  ok('asnjë rresht provë s’mbetet në cash_days', (r.body || []).length <= 1, (r.body || []).length + ' u fshinë (dita e testit)');

  console.log('\n' + '='.repeat(54));
  console.log('  cash_days / NIVF live: ' + pass + ' kaluan · ' + fail + ' dështuan');
  console.log('='.repeat(54));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('GABIM:', e.message); process.exit(2) });
