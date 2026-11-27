/* ════ 12. §19 — STRUKTURA MULTI-KOMPANI (ndërruesi punon me tenantët realë) ════ */
const sbScopeIds = () => M.COMPANIES.map(c => c.id).join(',');
const sbActIds = () => M.ACTIVITIES.map(a => a.id).join(',');

await t('SB: sbApplyScope ndëron strukturën NË VEND dhe refuzon të dhëna pa kuptim', () => {
  const C1 = '5417530c-0000-4000-8000-0000000000a1', C2 = '8c2c3165-0000-4000-8000-0000000000b2';
  const before = sbScopeIds();
  // (a) pa rreshta → faqja nuk prekets
  const r0 = M.sbApplyScope([], [], [], []);
  if (r0.ok !== false || sbScopeIds() !== before) throw new Error('bosh: ' + JSON.stringify(r0));
  // (b) kompani pa anëtarësim → refuzohet (përdoruesi s’duhet të mbetet pa asnjë tenant)
  const r1 = M.sbApplyScope([{ id: C1, name: 'X', nipt: 'X1' }], [], [], [{ company_id: 'zc', role: 'manager' }]);
  if (r1.ok !== false || M.COMPANIES.length !== 2) throw new Error('pa memberships: ' + JSON.stringify(r1));
  if (M.GROUP_NIPTS.size !== 2) throw new Error('GROUP_NIPTS u preku nga një refuzim');
  // (c) dy tenantë, njëri i dukshëm → COMPANIES = 1, aktivitete/magazina të filtruara
  const corows = [{ id: C1, name: 'Demo AutoPilot sh.p.k.', nipt: 'L11111111A', easypos_token_ref: 'vault:cis/a' },
                  { id: C2, name: 'Demo Retail sh.p.k.', nipt: 'R22222222B' }];
  const actrows = [{ id: 'aa', company_id: C1, name: 'Tregti me shumicë', nace: '46.39' }, { id: 'bb', company_id: C2, name: 'Shitje me pakicë', nace: '47.11' },
                   { id: 'cc', company_id: 'c1', name: 'aktivitet lokal', nace: '01.13' }];
  const whrows = [{ id: 'ww1', company_id: C1, name: 'Magazina Qendrore' }, { id: 'ww2', company_id: C2, name: 'Dyqani' }];
  const r2 = M.sbApplyScope(corows, actrows, whrows, [{ company_id: C1, role: 'manager' }]);
  if (!r2.ok) throw new Error('zbatim: ' + JSON.stringify(r2));
  if (M.COMPANIES.length !== 1 || M.COMPANIES[0].id !== C1) throw new Error('COMPANIES: ' + JSON.stringify(M.COMPANIES));
  if (corows.length !== 2 || r2.hidden !== 1) throw new Error('numërimi i të fshehurve: ' + r2.hidden);
  if (sbActIds() !== 'aa') throw new Error('ACTIVITIES: ' + sbActIds());
  if (M.ACTIVITIES[0].wh.join(',') !== 'ww1') throw new Error('akt → magazina: ' + JSON.stringify(M.ACTIVITIES[0].wh));
  if (M.WAREHOUSES.length !== 1 || M.WAREHOUSES[0].id !== 'ww1') throw new Error('WAREHOUSES: ' + JSON.stringify(M.WAREHOUSES));
  if (!M.GROUP_NIPTS.has('L11111111A') || M.GROUP_NIPTS.has('K94431401T')) throw new Error('GROUP_NIPTS: ' + [...M.GROUP_NIPTS].join(','));
  if (corows[0].name !== 'Demo AutoPilot sh.p.k.' || M.COMPANIES[0] === corows[0]) throw new Error('input-i u mutua ose u ripërdor si referencë');
  // token-i nuk ripërsëritet në faqe: vetëm treguesi që vjen nga vault-ës
  if (/vault:cis/.test(M.COMPANIES[0].easypos_token)) throw new Error('rrjedhje e easypos_token_ref: ' + M.COMPANIES[0].easypos_token);
  // skopa lokale (c1) s’ekziston më në listën reale → konsolidim, jo UUID fantazmë
  if (M.S.companyId !== 'all' || M.S.activityId !== 'all') throw new Error('skopa: ' + M.S.companyId + '/' + M.S.activityId);
  if (M.SB_SCOPE.source !== 'bazë' || M.SB_SCOPE.companies !== 1) throw new Error('SB_SCOPE: ' + JSON.stringify(M.SB_SCOPE));
  if (M.sbScopeLabel().indexOf('1 tenantë') < 0) throw new Error('etiketa: ' + M.sbScopeLabel());
  if (typeof M.sbScopeCounts() !== 'object') throw new Error('sbScopeCounts: ' + typeof M.sbScopeCounts());
  // rreshtet që i përkasin tenantit real lexohen me emër, jo si ghost
  M.S.companyId = C1;
  if (M.co(C1).ghost || M.co('c1').ghost !== true) throw new Error('rrëzimi ghost: ' + JSON.stringify([M.co(C1), M.co('c1')]));
  if (M.act('zz').name.indexOf('aktivitet ') !== 0 || M.wh('zz').name.indexOf('magazinë ') !== 0) throw new Error('ghost act/wh: ' + M.act('zz').name + ' / ' + M.wh('zz').name);
  const rr = M.sbRestoreScope();
  if (!rr.ok || sbScopeIds() !== before) throw new Error('rikthim: ' + JSON.stringify(rr) + ' · ' + sbScopeIds());
  if (M.sbRestoreScope().ok !== false) throw new Error('rikthim i dyfishtë duhet të jetë pa efekt');
  if (!M.GROUP_NIPTS.has('K94431401T') || M.GROUP_NIPTS.has('L11111111A')) throw new Error('GROUP_NIPTS pas rikthimit');
  if (M.SB_SCOPE.source !== 'lokale') throw new Error('burimi pas rikthimit: ' + M.SB_SCOPE.source);
  return 'ok: ' + before + ' → 1 tenant real (' + r2.hidden + ' i fshehur nga RLS) → ' + sbScopeIds() + ' · ' + M.ACTIVITIES[0].wh.length + ' magazinë e lidhur';
});

await t('SB: hidratare reale + 16 pamjet — asnjë pamje e bardhë kur company_id është UUID', async () => {
  const snap = sbSnap();
  const C1 = '5417530c-0000-4000-8000-0000000000a1', C2 = '8c2c3165-0000-4000-8000-0000000000b2';
  const before = sbScopeIds();
  const stub = sbStub({
    companies: [{ id: C1, name: 'Demo AutoPilot sh.p.k.', nipt: 'L11111111A', easypos_token_ref: 'vault:cis/a' },
                { id: C2, name: 'Demo Retail sh.p.k.', nipt: 'R22222222B' }],
    activities: [{ id: 'aa', company_id: C1, name: 'Tregti me shumicë', nace: '46.39' }, { id: 'bb', company_id: C2, name: 'Shitje me pakicë', nace: '47.11' }],
    warehouses: [{ id: 'ww1', company_id: C1, name: 'Magazina Qendrore' }, { id: 'ww2', company_id: C2, name: 'Dyqani Tiranë' }],
    memberships: [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }],
    documents: [SB_ROW], goods_receipts: [],
  });
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbClient = stub.cli;
    M.S.companyId = 'c1';
    const out = await M.sbLoad();
    if (!out.scope || out.scope.companies !== 2) throw new Error('sbLoad pa strukturë: ' + JSON.stringify(out.scope));
    if (out.scope.activities !== 2 || out.scope.warehouses !== 2 || out.scope.memberships !== 2) throw new Error('struktura: ' + JSON.stringify(out.scope));
    if (M.S.memberships.length !== 2 || M.S.role !== 'manager') throw new Error('memberships/role: ' + JSON.stringify(M.S.memberships) + '/' + M.S.role);
    if (out.rows.documents !== 1) throw new Error('dokumentet: ' + JSON.stringify(out.rows));
    if (M.S.companyId !== 'all') throw new Error('skopa e vjetër s’u pastër: ' + M.S.companyId);
    // çdo pamje, për çdo tenant real (dhe për rreshta lokalë pa firmë → rruga ghost)
    const views = Object.keys(M.RENDERERS);
    const scopes = [['all', 'all'], [C1, 'all'], [C1, 'aa'], [C2, 'bb'], ['c1', 'all']];
    for (const v of views) for (const [c, a] of scopes) {
      M.S.companyId = c; M.S.activityId = a;
      let h = ''; try { h = M.RENDERERS[v](); } catch (e) { throw new Error(v + ' [' + c + '/' + a + ']: ' + (e && e.message)) }
      if (!h || h.length < 200) throw new Error(v + ' → HTML ' + (h ? h.length : 'null'));
      if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error(v + ' ka ' + ((h.match(/.{0,50}(undefined|NaN).{0,20}/) || [''])[0]));
    }
    // ndërruesi i gjeneruar: opsionet = tenantët realë + titulli tregon burimin
    M.S.companyId = C2; M.S.activityId = 'all';
    M.renderShell();
    const sc = document.getElementById('selCompany');
    if (!/value="all"/.test(sc.innerHTML) || sc.innerHTML.indexOf('value="' + C1 + '"') < 0 || sc.innerHTML.indexOf('value="' + C2 + '"') < 0) throw new Error('opsionet: ' + sc.innerHTML.slice(0, 200));
    if (/value="c1"/.test(sc.innerHTML)) throw new Error('ndërruesi mban ende kompanitë lokale');
    if (!/☁ 2 tenantë/.test(sc.innerHTML)) throw new Error('opsioni i grupit: ' + sc.innerHTML.slice(0, 120));
    if (!/Demo Retail sh\.p\.k\./.test(sc.innerHTML)) throw new Error('emri real s’shfaqet: ' + sc.innerHTML.slice(0, 160));
    if (sc.value !== C2) throw new Error('vlera e ndërruesit: ' + sc.value + ' ≠ ' + C2);
    if (!/Tenantët vijnë nga tabela/.test(String(sc.title || ''))) throw new Error('title: ' + sc.title);
    const subt = String(document.getElementById('subtitle').textContent || '');
    if (!/Demo Retail sh\.p\.k\./.test(subt)) throw new Error('nëntitulli nuk merr emrin real: ' + subt);
    if (/Grupi LALA/.test(subt)) throw new Error('nëntitulli mban emrin e modelit: ' + subt);
    // pa hyrje: struktura hiqet dhe lista lokale kthehet (asnjë gjurmë UUID në ndërrues)
    const rr = M.sbRestoreScope();
    if (!rr.ok || sbScopeIds() !== before) throw new Error('rikthim: ' + JSON.stringify(rr) + ' · ' + sbScopeIds());
    M.renderShell();
    if (/value="5417530c/.test(document.getElementById('selCompany').innerHTML)) throw new Error('UUID e cloud-it mbeti në ndërrues pas daljes');
    return 'ok: ' + views.length + ' pamje × ' + scopes.length + ' skope · ' + (sc.innerHTML.match(/value="/g) || []).length + ' opsione · burimi ' + M.SB_SCOPE.source;
  } finally {
    M.sbSet(null); globalThis.window.__sbClient = null;
    if (M.SB_SCOPE.source === 'bazë') M.sbRestoreScope();
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId; sbRestore(snap);
    try { M.renderShell() } catch (e) { }
  }
});

await t('HOSTIM: kontrata e shumë-kompanisë — hidratare e lidhur me strukturën, pa rrjedhje', () => {
  const h = sbHtml();
  const at = (needle, from) => h.indexOf(needle, from || 0);
  // (1) radha e ekzekutimit: struktura PARA të dhënave të biznesit (përndryshe filtri i parë do ishte bosh)
  const iLoad = at('async function sbLoad('), iScope = at('const sc = await sbLoadScope(cl)'), iRem = at('S.remote = { at:');
  if (iLoad < 0 || iScope < 0 || iRem < 0 || !(iLoad < iScope && iScope < iRem)) throw new Error('radha: sbLoad=' + iLoad + ' scope=' + iScope + ' remote=' + iRem);
  // (2) SB_SCOPE deklarohet para përdorimit të parë (const → rendi i gabuar do të jepte TDZ)
  const iDecl = at('const SB_SCOPE =');
  if (iDecl < 0 || iDecl > iScope) throw new Error('SB_SCOPE deklarohet pas përdorimit');
  // (3) dalja dhe heqja e lidhjes pastrojnë strukturën reale
  const iOut = at('async function sbSignOut()');
  if (iOut < 0 || at('sbRestoreScope()', iOut) < 0 || at('sbRestoreScope()', iOut) - iOut > 700) throw new Error('sbSignOut pa sbRestoreScope');
  const iWire = at('off.onclick = () => {');
  if (iWire < 0 || !/sbSet\(null\)/.test(h.slice(iWire, iWire + 400))) throw new Error('butoni «Hiq lidhjen» pa pastrim strukture');
  // (4) kartela e Migrimi raporton burimin e strukturës + butonin e farës
  for (const need of ['Struktura:', 'st.scope.source', 'btnSbScope', 'scope: SB_SCOPE']) if (at(need) < 0) throw new Error('mungon: ' + need);
  // (5) bërthama: rrëzimet e co/act/wh + ndërrues i gjeneruar (pa emra të fiksuar 'LALA')
  if (!/const ghost=\(id,pre\)=>/.test(h)) throw new Error('rrëzimi ghost nuk ekziston');
  for (const f of ['co', 'act', 'wh']) {
    const m = h.match(new RegExp('const ' + f + '=id=>[^\\n]*'));
    if (!m || !/ghost\(/.test(m[0])) throw new Error(f + '() pa rrëzim: ' + (m && m[0]));
  }
  if (at('sbScopeCounts()') < 0 || at('sc.title=') < 0) throw new Error('ndërruesi nuk tregon numëruesin/burimin');
  if (/scopeName=S\.companyId==='all'\?'Grupi LALA/.test(h)) throw new Error('etiketa e fiksuar «Grupi LALA» ka mbetur');
  // (6) asnjë URL e instancës, asnjë sekret, asnjë localStorage në tekstin e shtresës
  const blk = h.slice(at('/* ── 3d.'), at('const __sbScopeApi'));
  if (blk.length < 1500) throw new Error('blloku 3d: ' + blk.length + ' kark');
  if (/supabase\.co|eyJ|create table|alter table|GRANT /.test(blk)) throw new Error('blloku 3d ka gjurmë konfigurimi/SQL');
  if (/localStorage/.test(blk)) throw new Error('struktura s’duhet të mbështetet në localStorage');
  // (7) kontrata e objektit që merr sipas nga window.AutoPilot
  if (at('__sbScopeApi') < 0 || at('window.__sbScope = __sbScopeApi') < 0) throw new Error('window.__sbScope s’eksportohet');
  if (!/scope: \(\) => SB_SCOPE/.test(h)) throw new Error('__sbRtApi pa scope');
  return 'ok: 7 pika kontracti · bllok 3d ' + blk.length + ' kark · ' + sbScopeIds();
});
