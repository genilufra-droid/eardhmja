/* Matrixi i roleve mbi instancën reale — të njëjtat kërkesa REST që bën faqja e hostuar.
   Lexon 5 përdoruesit, mban seanca me grant_type=password, dhe printon një tabelë.
   Shënim: shkruan në bazë vetëm rreshta të etiketuar "MTRIX" dhe i fshin në fund. */
const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';
const PW = 'KYkcq9Lx9G2qjFs2Ux';
const USERS = ['menaxhere@autopilot.al', 'kontabilitet@autopilot.al', 'kase@autopilot.al', 'magaziniere@autopilot.al', 'marketing@autopilot.al'];
const ROLE = { 'menaxhere@autopilot.al': 'manager', 'kontabilitet@autopilot.al': 'accountant', 'kase@autopilot.al': 'cashier', 'magaziniere@autopilot.al': 'warehouse', 'marketing@autopilot.al': 'marketing' };

const api = (tok, path, init = {}) => fetch(U + path, {
  ...init, headers: Object.assign({ apikey: K, Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, init.headers || {}),
});
const rows = async (tok, path, init) => {
  const r = await api(tok, path, init);
  let j = null; try { j = await r.json() } catch { }
  return { status: r.status, n: Array.isArray(j) ? j.length : null, code: j && j.code, msg: j && (j.message || j.msg) };
};

async function login(email) {
  const r = await fetch(U + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: K, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('hyrja ' + email + ': ' + JSON.stringify(j).slice(0, 120));
  return j.access_token;
}

async function main() {
  // id e magazën së dytë (marrë nga REST, jo nga supozime)
  const mgr = await login(USERS[0]);
  const wh = await rows(mgr, '/rest/v1/warehouses?select=id,name&order=name.asc');
  const whList = await (await api(mgr, '/rest/v1/warehouses?select=id,name&order=name.asc')).json();
  console.log('magazinat:', whList.map(w => w.name + '=' + w.id.slice(0, 8)).join(' · '));
  const wh1 = whList.find(w => w.name.includes('Qendrore')).id, wh2 = whList.find(w => w.name.includes('Deg')).id;
  const comp = await (await api(mgr, '/rest/v1/companies?select=id,activities(id)')).json();
  const companyId = comp[0].id, actId = (comp[0].activities && comp[0].activities[0] || {}).id;
  console.log('kompania:', companyId.slice(0, 8), '· aktiviteti:', String(actId).slice(0, 8), '\n');

  const tok = {};
  for (const e of USERS) tok[e] = await login(e);

  const out = [];
  for (const e of USERS) {
    const t = tok[e];
    const docs = await rows(t, '/rest/v1/documents?select=inv_num&limit=50');
    const mv = await rows(t, '/rest/v1/stock_movements?select=warehouse_id&limit=50');
    const view = await rows(t, '/rest/v1/v_rpt_stock?select=warehouse_id&limit=50');
    const postDoc = await rows(t, '/rest/v1/documents?select=inv_num', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ company_id: companyId, activity_id: actId, warehouse_id: wh2, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 100, vat: 20, total: 120, inv_num: 'MTRIX-' + ROLE[e] }),
    });
    const postReceipt = await rows(t, '/rest/v1/goods_receipts?select=id', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ company_id: companyId, warehouse_id: wh1, received_at: '2026-11-27', match: 'ok', note: 'MTRIX wh1' }),
    });
    const postReceipt2 = await rows(t, '/rest/v1/goods_receipts?select=id', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ company_id: companyId, warehouse_id: wh2, received_at: '2026-11-27', match: 'ok', note: 'MTRIX wh2' }),
    });
    // PATCH mbi pranimet demo (ekzistojnë për të 5 rollet): sa rreshtin prek → tregon stock_writable()
    const patch = await rows(t, '/rest/v1/goods_receipts?note=like.Demo*&select=id', {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ match: 'diff' }),
    });
    const del = await rows(t, '/rest/v1/documents?inv_num=like.MTRIX*', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    out.push({ role: ROLE[e], email: e, docsRead: docs.n, movRead: mv.n, viewRead: view.n, docWrite: postDoc.status, recWriteWh1: postReceipt.status, recWriteWh2: postReceipt2.status, receiptPatch: patch.n === null ? patch.status + ' ' + (patch.code || '') : patch.n + ' rreshta', docDelete: del.n === null ? del.status : del.n + ' rreshta' });
  }

  // pastrim
  const clean1 = await rows(mgr, '/rest/v1/documents?inv_num=like.MTRIX*', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  const clean2 = await rows(mgr, '/rest/v1/goods_receipts?note=like.MTRIX*', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  console.log('pastrimi me REST (menaxhere, owner-jo):', clean1.status, clean2.status, '\n');

  const cols = Object.keys(out[0]);
  const pad = (s, n) => String(s).padEnd(n);
  console.log(cols.map(c => pad(c, Math.max(c.length, 14))).join('| '));
  for (const r of out) console.log(cols.map(c => pad(r[c], Math.max(c.length, 14))).join('| '));
}
main().catch(e => { console.error('✗', e.message); process.exit(1) });
