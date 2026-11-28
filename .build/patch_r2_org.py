import pathlib, sys
P = pathlib.Path('/home/user/index.html')
h = P.read_text(encoding='utf-8'); n0 = len(h)
def sub(needle, repl, label):
    global h
    c = h.count(needle)
    if c != 1: print('✗ %s: %d herë' % (label, c)); sys.exit(1)
    h = h.replace(needle, repl, 1); print('✓ %s' % label)

# ── O1: jehona edhe për shkrimet e `sbPatch` (rregujt automatikë) dhe arkën
sub("""  const r = await cl.from(table).update(patchRow).eq('id', id).select('id');
  if (r && r.error) throw new Error(table + ': ' + (r.error.message || 'gabim PostgREST'));""",
    """  const r = await cl.from(table).update(patchRow).eq('id', id).select('id');
  if (r && r.error) throw new Error(table + ': ' + (r.error.message || 'gabim PostgREST'));
  try { sbEcho(table, id) } catch (e) { }""", 'O1 sbPatch → jehonë')
sub("""  try { const r = await sbWrite('cash_days', row, 'company_id,day'); return Object.assign({ rows: 1 }, r); }""",
    """  try { const r = await sbWrite('cash_days', row, 'company_id,day'); try { sbEcho('cash_days', companyId + '|' + day) } catch (e) { } return Object.assign({ rows: 1 }, r); }""",
    'O2 sbCashDay → jehonë')

# ── O3: kopjimi i kodit
sub("""async function sbEnrollStatus() {""",
    """function sbCopy(t) {
  const txt = String(t || '');
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      const p = navigator.clipboard.writeText(txt);
      if (p && p.then) { p.then(() => toast('Kodi u kopjua'), () => toast(txt)); return 'async' }
      return 'ok'
    }
  } catch (e) { }
  try {
    const i = document.createElement('textarea'); i.value = txt; i.setAttribute('readonly', '1');
    i.style.position = 'fixed'; i.style.left = '-9999px';
    document.body.appendChild(i); i.select();
    document.execCommand('copy'); document.body.removeChild(i);
    toast('Kodi u kopjua'); return 'exec'
  } catch (e) { try { toast(txt) } catch (e2) { } return 'shown' }
}
const SB_ROLES = ['owner', 'manager', 'accountant', 'warehouse', 'cashier', 'marketing'];
const SB_ROLE_SQ = { owner: 'Pronar', manager: 'Menaxhere', accountant: 'Kontabilitet', warehouse: 'Magazin', cashier: 'Arkëtar', marketing: 'Marketing' };
async function sbInviteNew(role) {
  const r = await sbNewInvite(role);
  try { toast(r.state === 'ok' ? ('Ftesa ' + r.code + ' · roli ' + (SB_ROLE_SQ[r.role] || r.role) + ' — dërgoja punonjësit') : ('Ftesa s\u2019u krijua: ' + (r.detail || r.state || '?'))) } catch (e) { }
  try { await sbInviteRefresh() } catch (e) { }
  return r;
}
async function sbInviteRefresh() {
  const rows = await sbMyInvites();
  window.__sbInvites = rows || [];
  try { if (S.view === 'migrate' && typeof render === 'function') render() } catch (e) { }
  return window.__sbInvites;
}
async function sbOrgState() {
  const st = await sbEnrollStatus();
  window.__sbOrg = st || null;
  try { if (typeof render === 'function') render() } catch (e) { }
  return st;
}
async function functionsbEnrollStatus() {""", 'O4 sbCopy + ftesa')
h = h.replace('async function functionsbEnrollStatus() {', 'async function sbEnrollStatus() {', 1)
if h.count('async function sbEnrollStatus() {') != 1:
    print('✗ rregullimi i emrit dështoi'); sys.exit(1)
print('✓ emri i funksionit u rikthye')

# ── O5: karta e anëtarësise/ftesave te pamja e Migrimit
sub("""    <div class="card"><h3>schema.sql <span class="sub">Postgres 17 · e njëjta logjikë me modelin e të dhënave</span></h3><pre style="max-height:720px">${esc(SQL_SCHEMA)}</pre></div>""",
    """    <div class="card"><h3>Anëtarët &amp; ftesat <span class="sub">regjistrim e bashkim vetë-shërbimi · nën RLS</span></h3>
      ${sbOrgCard()}
    </div>
    <div class="card"><h3>schema.sql <span class="sub">Postgres 17 · e njëjta logjikë me modelin e të dhënave</span></h3><pre style="max-height:720px">${esc(SQL_SCHEMA)}</pre></div>""",
    'O5 karta e ftesave')

# ── O6: funksioni i kartës (prapa vMigrate)
sub("""function vMigrate(){""",
    r"""function sbOrgCard() {
  const me = window.__sbMe, org = window.__sbOrg, st = sbStatus(), sy = st.sync || {};
  const mem = (S.memberships || []);
  if (!me) return '<p class="small muted">Identifikohu (derë / kartela e Migrimit) për të parë organizatat dhe për të dhënë ftesa.</p>';
  const rows = (org && Array.isArray(org.memberships) ? org.memberships : mem.map(m => ({ company_id: m.company_id, role: m.role, company: (co(m.company_id) || {}).name })));
  const inv = window.__sbInvites;
  return '<p class="small">Llogaria <b>' + esc(me.email) + '</b> ka akses në <b>' + rows.length + '</b> organizat' + (rows.length === 1 ? 'ë' : 've') + '.</p>' +
    '<table><tr><th>Organizata</th><th>Roli</th><th>Gjendja</th><th></th></tr>' +
    (rows.length ? rows.map(r => '<tr><td>' + esc(r.company || (co(r.company_id) || {}).name || '—') + '</td><td><span class="pill">' + esc(SB_ROLE_SQ[r.role] || r.role || '—') + '</span></td><td class="mini muted">' + esc(r.state || 'active') + '</td><td><button class="btn sm ghost" onclick="setCompany(\'' + esc(r.company_id) + '\')">Zgjidh</button></td></tr>').join('')
      : '<tr><td colspan="4" class="mini muted">Asnjë anëtaresie — krijo kompaninë tënde nga dera e hyrjes.</td></tr>') +
    '</table>' +
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><select id="ntkRole" style="min-width:150px">' +
    SB_ROLES.filter(r => r !== 'owner').map(r => '<option value="' + r + '">' + esc(SB_ROLE_SQ[r]) + '</option>').join('') + '</select>' +
    '<button class="btn sm" onclick="sbInviteNew(document.getElementById(\'ntkRole\').value)">＋ Kod ftese</button>' +
    '<button class="btn sm ghost" onclick="sbInviteRefresh()">Rifresko</button>' +
    '<button class="btn sm ghost" onclick="sbOrgState()">Kontrolloni anëtaresitë</button></div>' +
    (Array.isArray(inv) && inv.length ? '<div class="mini muted" style="margin-top:8px'>Kode aktive (7 ditë, ' + 25 + ' përdorime secila):</div>' +
      '<table><tr><th>Kodi</th><th>Roli</th><th>Përdorime</th><th></th></tr>' + inv.map(i => '<tr><td><code>' + esc(i.code) + '</code></td><td>' + esc(SB_ROLE_SQ[i.role] || i.role) + '</td><td>' + (i.uses | 0) + '/' + (i.max_uses | 0) + '</td><td><button class="btn sm ghost" onclick="sbCopy(\'' + esc(i.code) + '\')">kopjo</button></td></tr>').join('') + '</table>'
      : (Array.isArray(inv) ? '<p class="mini muted" style="margin-top:8px">Asnjë ftesë e hapur.</p>' : '')) +
    '<div class="mini muted" style="margin-top:10px">Sinkronizimi: ' + (sy.sent | 0) + ' të dërguara · ' + (sy.queued | 0) + ' në radhë · ' + (sy.conflicts | 0) + ' konflikte · jehona ' + (sy.echo | 0) + ' · skeda ' + esc(sy.tab || '—') + (sy.online === false ? ' · <b>pa rrjet</b>' : '') + '</div>';
}
function vMigrate(){""", 'O6 sbOrgCard')

# ── O7: rifreskim kur hyn te kjo pamje (vetëm me sesion cloud)
sub("""function render(){renderShell();const v=document.getElementById('view');const fn=RENDERERS[S.view]||vDash;v.innerHTML=fn();""",
    """function render(){renderShell();const v=document.getElementById('view');const fn=RENDERERS[S.view]||vDash;v.innerHTML=fn();try{if(S.view==='migrate'&&window.__sbMe&&!window.__sbOrgLoaded){window.__sbOrgLoaded=1;sbOrgState().then(()=>sbInviteRefresh()).catch(()=>{})}}catch(e){}""",
    'O7 ngarkimi i gjendjes së organizatës')

P.write_text(h, encoding='utf-8')
print('— shkruar: %d → %d kark (+%d)' % (n0, len(h), len(h) - n0))
