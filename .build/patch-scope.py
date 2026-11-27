#!/usr/bin/env python3
"""Multi-company i vërtetë: ndërruesi i kompanive punon me rreshtat e `companies` (nën RLS).

Shënon dy skedarë njëherësh:
  (a) .build/sbseam.js  — burimi i shtresës (sbLoadScope / sbApplyScope / sbRestoreScope)
  (b) index.html        — 4 rreshta bërthamë (co/act/wh me rrëzim + ndërruesi i gjeneruar)
Idempotent: nëse ndryshimet ekzistojnë tashmë, njofton dhe del me 0.
"""
import re
import sys

SEAM = '/home/user/.build/sbseam.js'
APP = '/home/user/index.html'


def patch(path, subs, tag):
    s = open(path, encoding='utf-8').read()
    done, applied = 0, []
    for name, old, new in subs:
        if new in s:
            done += 1
            applied.append(name + ' (tashmë)')
            continue
        n = s.count(old)
        if n != 1:
            print('✗ %s → %s: %d përputhje (pritej 1)\n%s' % (tag, name, n, old[:160]))
            sys.exit(2)
        s = s.replace(old, new, 1)
        applied.append(name)
    open(path, 'w', encoding='utf-8').write(s)
    print('✓ %s: %s' % (tag, ' · '.join(applied)))


# ── (a) trupi i ri i shtresës, para hidratares ───────────────────────────────
BLOCK = r"""/* ── 3d. STRUKTURA E ORGANIZIMIT — multi-kompani e vërtetë (nga bazat, jo nga lista lokale) ──
   Dizajni: COMPANIES / ACTIVITIES / WAREHOUSES janë `const` array dhe lexohen në ~15 vende
   të faqes (ndërruesi i tenantit, KPI-t, raportet, eksportet, asistenti). Që këto vende të
   punojnë me kompanitë reale pa prekur logjikën, struktura ndërron NË VEND — splice mbi të
   njëjtën referencë — kur ka sesion, dhe kthehet nga snapshot-i lokal kur përdoruesi del.
   Rreshtat merren nën RLS: `companies` lexohen vetëm për anëtarët, prandaj lista e
   ndërruesit = lista e tenantëve që ky përdorues mban me të vërtetë.                          */
const SB_SCOPE = { at: null, source: 'lokale', companies: 0, activities: 0, warehouses: 0, hidden: 0, error: null };

/** snapshot-i i listave lokale, marrë një herë (që dalja të kthejë gjendjen e para hyrjes) */
function sbSnapLocal() {
  if (window.__sbScopeSnap) return window.__sbScopeSnap;
  window.__sbScopeSnap = {
    companies: COMPANIES.slice(), activities: ACTIVITIES.slice(), warehouses: WAREHOUSES.slice(),
    nipts: [...GROUP_NIPTS], companyId: S.companyId, activityId: S.activityId,
  };
  return window.__sbScopeSnap;
}

/** matriça e bazës → listat që lexon faqja. Refuzon ta prekë faqen nëse struktura nuk ka kuptim. */
function sbApplyScope(companies, activities, warehouses, memberships) {
  const co = Array.isArray(companies) ? companies : [];
  const mem = Array.isArray(memberships) ? memberships : [];
  if (!co.length) { SB_SCOPE.error = 's’ka rreshta në `companies` · struktura mbetet lokale'; return { ok: false, reason: SB_SCOPE.error } }
  const mine = new Set(mem.map(m => String((m && m.company_id) || '')).filter(Boolean));
  const vis = mine.size ? co.filter(c => mine.has(String(c && c.id))) : co.slice();
  if (!vis.length) { SB_SCOPE.error = 'asnjë nga ' + co.length + ' kompani nuk lidhet me memberships e këtij përdoruesi'; return { ok: false, reason: SB_SCOPE.error } }
  const snap = sbSnapLocal();
  const ids = new Set(vis.map(c => String(c.id)));
  const whs = (Array.isArray(warehouses) ? warehouses : []).filter(w => w && ids.has(String(w.company_id)));
  const acts = (Array.isArray(activities) ? activities : []).filter(a => a && ids.has(String(a.company_id)));
  COMPANIES.splice(0, COMPANIES.length, ...vis.map(c => ({
    id: String(c.id), name: c.name || '—', nipt: c.nipt || '—', city: c.city || '—',
    easypos_token: c.easypos_token_ref ? 'nga vault-ës (server-side)' : '—',
  })));
  WAREHOUSES.splice(0, WAREHOUSES.length, ...whs.map(w => ({ id: String(w.id), name: w.name || '—', company_id: String(w.company_id) })));
  ACTIVITIES.splice(0, ACTIVITIES.length, ...acts.map(a => ({
    id: String(a.id), company_id: String(a.company_id), name: a.name || '—', nace: a.nace || '—',
    wh: WAREHOUSES.filter(w => w.company_id === String(a.company_id)).map(w => w.id),
  })));
  GROUP_NIPTS.clear(); for (const c of COMPANIES) GROUP_NIPTS.add(c.nipt);   // shitjet ndërmjet firmave rikuptohen
  SB_SCOPE.at = new Date().toISOString(); SB_SCOPE.source = 'bazë';
  SB_SCOPE.companies = COMPANIES.length; SB_SCOPE.activities = ACTIVITIES.length;
  SB_SCOPE.warehouses = WAREHOUSES.length; SB_SCOPE.hidden = co.length - vis.length; SB_SCOPE.error = null;
  // skopa lokale (c1/c2) s’ekziston më në listën reale → konsolidim, jo një UUID fantazmë
  if (S.companyId !== 'all' && !COMPANIES.some(c => c.id === S.companyId)) { S.companyId = 'all'; S.activityId = 'all' }
  else if (S.activityId !== 'all' && !ACTIVITIES.some(a => a.id === S.activityId)) S.activityId = 'all';
  return { ok: true, companies: COMPANIES.length, activities: ACTIVITIES.length, warehouses: WAREHOUSES.length, hidden: SB_SCOPE.hidden, members: mem.length };
}

/** dalja / heqja e lidhjes → rifillo listat lokale, pa asnjë gjurmë tenantësh realë */
function sbRestoreScope() {
  const snap = window.__sbScopeSnap;
  if (!snap) return { ok: false, reason: 'pa snapshot lokal (struktura s’ishte ndërruar)' };
  COMPANIES.splice(0, COMPANIES.length, ...snap.companies);
  ACTIVITIES.splice(0, ACTIVITIES.length, ...snap.activities);
  WAREHOUSES.splice(0, WAREHOUSES.length, ...snap.warehouses);
  GROUP_NIPTS.clear(); for (const n of snap.nipts) GROUP_NIPTS.add(n);
  if (S.companyId !== 'all' && !COMPANIES.some(c => c.id === S.companyId)) S.companyId = snap.companyId;
  if (S.activityId !== 'all' && !ACTIVITIES.some(a => a.id === S.activityId)) S.activityId = snap.activityId;
  window.__sbScopeSnap = null;
  SB_SCOPE.at = new Date().toISOString(); SB_SCOPE.source = 'lokale';
  SB_SCOPE.companies = COMPANIES.length; SB_SCOPE.activities = ACTIVITIES.length;
  SB_SCOPE.warehouses = WAREHOUSES.length; SB_SCOPE.hidden = 0; SB_SCOPE.error = null;
  return { ok: true, companies: COMPANIES.length, activities: ACTIVITIES.length, warehouses: WAREHOUSES.length };
}

/** etiketa e opsionit «të gjitha»: tregon qartë nëse po konsolidohet cloud apo të dhënë lokale */
function sbScopeLabel() {
  if (SB_SCOPE.source !== 'bazë' || !COMPANIES.length) return 'Grupi (konsoliduar)';
  return '☁ ' + COMPANIES.length + ' tenantë' + (SB_SCOPE.hidden ? ' (' + SB_SCOPE.hidden + ' jashtë RLS)' : '') + ' · konsoliduar';
}
/** dokumente për kompani → numërues pranë emrit në ndërrues */
function sbScopeCounts() { const m = {}; for (const d of S.docs) m[d.company_id] = (m[d.company_id] || 0) + 1; return m }

/** lexon strukturën nga baza (nën RLS) dhe e vendos në vend. Gabimi i një tabele nuk e ndalon faqen. */
async function sbLoadScope(cl) {
  const c = sbCfg();
  if (!c) return { ok: false, reason: 'pa konfigurim' };
  let cli;
  try { cli = cl || (await sbCli()) } catch (e) { SB_SCOPE.error = String((e && e.message) || e).slice(0, 160); return { ok: false, reason: SB_SCOPE.error } }
  try {
    const mem = await sbQ(cli, 'memberships', 'company_id,role,activity_id,warehouse_id');
    S.memberships = mem; if (mem.length) S.role = mem[0].role;
    const co = await sbQ(cli, 'companies', 'id,name,nipt,easypos_token_ref');
    let acts = [], whs = [];
    try { acts = await sbQ(cli, 'activities', 'id,company_id,name,nace') } catch (e) { SB_SCOPE.error = 'activities: ' + String((e && e.message) || e).slice(0, 90) }
    try { whs = await sbQ(cli, 'warehouses', 'id,company_id,name') } catch (e) { SB_SCOPE.error = 'warehouses: ' + String((e && e.message) || e).slice(0, 90) }
    const r = sbApplyScope(co, acts, whs, mem);
    return r.ok ? Object.assign(r, { memberships: mem.length }) : r;
  } catch (e) {
    SB_SCOPE.error = String((e && e.message) || e).slice(0, 160);
    return { ok: false, reason: SB_SCOPE.error };
  }
}
const __sbScopeApi = { apply: sbApplyScope, restore: sbRestoreScope, load: sbLoadScope, state: () => SB_SCOPE, snapshot: () => window.__sbScopeSnap || null };
if (typeof window !== 'undefined') window.__sbScope = __sbScopeApi;

"""

seam_subs = [
    ("bloku 3d", "/** Hydrate: S.* mbushet nga bazë (RLS zbatohet sepse thirrja shkon me JWT e përdoruesit) */\n", BLOCK + "/** Hydrate: S.* mbushet nga bazë (RLS zbatohet sepse thirrja shkon me JWT e përdoruesit) */\n"),
    # hidratare: struktura lexohet PARA rreshtave të biznesit (ndërruesi + every scope filter)
    ("sbLoad→sbLoadScope",
     "  if (out.user) { const m = await sbQ(cl, 'memberships', 'company_id,role,activity_id,warehouse_id'); S.memberships = m; if (m.length) S.role = m[0].role }\n",
     "  if (out.user) { const sc = await sbLoadScope(cl); out.scope = sc && sc.ok ? { companies: sc.companies, activities: sc.activities, warehouses: sc.warehouses, hidden: sc.hidden || 0, memberships: sc.members } : { error: (sc && sc.reason) || 'pa strukturë' } }\n"),
    # dalja: struktura reale fshihet nga lista lokale
    ("sbSignOut→restore",
     "  window.__sbClient = null; window.__sbMe = null;\n  return null;\n}\n/** pas konfigurimit",
     "  window.__sbClient = null; window.__sbMe = null;\n  try { sbRestoreScope() } catch (e) { }\n  return null;\n}\n/** pas konfigurimit"),
    # sbCfg(null) (butoni «Hiq lidhjen») duhet të sjellë të njëjtën pastërti
    ("sbStatus.scope",
     "    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null, realtime: sbRtStatus(),\n",
     "    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null, realtime: sbRtStatus(), scope: SB_SCOPE,\n"),
    ("kartela: rreshti i strukturës",
     "  <p class=\"muted\">Gjendja e lexuar: ${sn.docs} dokumente · ${sn.receipts} prurje · ${sn.moves} lëvizje · ${sn.articles} artikuj${st.hydrated ? ' (nga baza)' : ' (lokal)'}</p>",
     "  <p class=\"muted\">Struktura: ${st.scope.source === 'bazë' ? `<span class=\"tag t-cis\">☁ cloud</span> <b>${st.scope.companies}</b> kompani · <b>${st.scope.activities}</b> aktivitete · <b>${st.scope.warehouses}</b> magazina${st.scope.hidden ? ' · ' + st.scope.hidden + ' të fshehura nga RLS' : ''} · ndërruesi sipër punon me tenantët realë` : `<span class=\"tag t-manual\">lokale</span> ${st.scope.companies} kompani të modelit ${st.scope.activities ? '· ' + st.scope.activities + ' aktivitete' : ''}`}${st.scope.error ? ' · <b>' + esc(String(st.scope.error)) + '</b>' : ''} <button class=\"btn sm ghost\" id=\"btnSbScope\">⟳ Faro strukturën</button></p>\n  <p class=\"muted\">Gjendja e lexuar: ${sn.docs} dokumente · ${sn.receipts} prurje · ${sn.moves} lëvizje · ${sn.articles} artikuj${st.hydrated ? ' (nga baza)' : ' (lokal)'}</p>"),
    ("sbWire: btnSbScope",
     "  on('btnSbLoad', async () => { const r = await sbLoad(); toast('U morën ' + Object.keys(r.rows || {}).map(k => k + '=' + r.rows[k]).join(' · ') || 'asnjë tabelë'); render() });\n",
     "  on('btnSbLoad', async () => { const r = await sbLoad(); toast('U morën ' + Object.keys(r.rows || {}).map(k => k + '=' + r.rows[k]).join(' · ') || 'asnjë tabelë'); render() });\n"
     "  on('btnSbScope', async () => { const r = await sbLoadScope(); if (r.ok) { try { await sbRtStart() } catch (e) { } toast('Strukturë reale: ' + r.companies + ' kompani · ' + r.activities + ' aktivitete · ' + r.warehouses + ' magazina'); render() } else toast('Struktura: ' + (r.reason || 'pa të dhëna')) });\n"),
    ("__sbRtApi.scope",
     "const __sbRtApi = { badge: sbLiveBadge,",
     "const __sbRtApi = { scope: () => SB_SCOPE, badge: sbLiveBadge,"),
]

# ── (b) bërthama: rrëzime të sigurt + ndërrues i gjeneruar nga COMPANIES ──────
app_subs = [
    ("co/act/wh me rrëzim",
     "const co=id=>COMPANIES.find(c=>c.id===id);\nconst act=id=>ACTIVITIES.find(a=>a.id===id);\nconst wh=id=>WAREHOUSES.find(w=>w.id===id);\n",
     "/* rrëzim i sigurt: në cloud company_id është UUID real; nëse rreshti ka mbetur pa firmë (rrjedhje\n"
     "   e një sinkronizimi) faqja tregon «tenant …» dhe nuk bardhsohet — e njëjta parim me pamjen e panjohur */\n"
     "const ghost=(id,pre)=>({id:String(id==null?'':id),name:pre+' '+String(id==null?'—':id).slice(0,8),nipt:'—',city:'—',easypos_token:'—',wh:[],nace:'—',ghost:true});\n"
     "const co=id=>COMPANIES.find(c=>c.id===id)||ghost(id,'tenant');\n"
     "const act=id=>ACTIVITIES.find(a=>a.id===id)||ghost(id,'aktivitet');\n"
     "const wh=id=>WAREHOUSES.find(w=>w.id===id)||ghost(id,'magazinë');\n"),
    ("ndërruesi i kompanive",
     "  sc.innerHTML=`<option value=\"all\">🏢 Grupi (konsoliduar)</option>`+COMPANIES.map(c=>`<option value=\"${c.id}\">${esc(c.name)}</option>`).join('');sc.value=S.companyId;\n",
     "  const cnt=(typeof sbScopeCounts==='function')?sbScopeCounts():{};   // sa dokumente ka brenda çdo tenant\n"
     "  sc.innerHTML=`<option value=\"all\">🏢 ${esc(typeof sbScopeLabel==='function'?sbScopeLabel():'Grupi (konsoliduar)')}</option>`+COMPANIES.map(c=>`<option value=\"${c.id}\">${esc(c.name)}${cnt[c.id]?' · '+cnt[c.id]+' dok.':''}</option>`).join('');sc.value=S.companyId;\n"
     "  sc.title=(typeof SB_SCOPE!=='undefined'&&SB_SCOPE.source==='bazë')?'Tenantët vijnë nga tabela `companies` (RLS): ' + SB_SCOPE.companies + ' kompani'+(SB_SCOPE.hidden?' · '+SB_SCOPE.hidden+' të fshehura':''):'Kompanitë e modelit lokal';\n"),
    ("scopeName pa 'LALA' të detyruar",
     "  const scopeName=S.companyId==='all'?'Grupi LALA (konsoliduar)':co(S.companyId).name;",
     "  const scopeName=S.companyId==='all'?(typeof sbScopeLabel==='function'?sbScopeLabel():'Grupi (konsoliduar)'):co(S.companyId).name;"),
    ("përshëndetja e ditës në cloud",
     "cons?'Grupi LALA':esc(co(S.companyId).name)",
     "cons?(typeof sbScopeLabel==='function'?esc(sbScopeLabel()):'Grupi (konsoliduar)'):esc(co(S.companyId).name)"),
]

if '--check' in sys.argv:
    for p, subs, tag in ((SEAM, seam_subs, 'seam'), (APP, app_subs, 'faqe')):
        s = open(p, encoding='utf-8').read()
        for name, old, new in subs:
            state = 'zë (i aplikuar)' if new in s else ('ok' if s.count(old) == 1 else 'PA ANKOR')
            print('%-5s %-34s %s' % (tag, name, state))
    sys.exit(0)

patch(SEAM, seam_subs, 'seam')
patch(APP, app_subs, 'faqe')

# verifikim sintaksor i menjëhershëm i burimit të shtresës
src = open(SEAM, encoding='utf-8').read()
open('/tmp/seam-check.mjs', 'w', encoding='utf-8').write(src)
print('✓ %d kark seam · %d rreshta' % (len(src), src.count('\n') + 1))
