#!/usr/bin/env python3
"""Patch i `.build/sbseam.js` për hostim si faqe statike (GitHub Pages).

Ndryshimet (asnjëra nuk preket logjika e raporteve):
  1. supabase-js me zbritje me radhë: ./vendor/supabase-2.45.0.js → unpkg → jsdelivr.
     (Pages + CDN do të thotë faqe që vdes kur CDN-së i ndodh diçka; vendor/ është në repo.)
  2. Konfigurim pa dorë dhe pa localStorage, me radhë:
        window.__AUTOPILOT_SB  →  <script id="autopilot-sb-config"> në index.html
        →  ./autopilot.supabase.json  →  localStorage (ruajtur nga kartela).
  3. Hyrje/Dalje me auth.signInWithPassword + vetë-nisje: ka sesion → mbushet S.* nga
     Postgres nën RLS; s'ka sesion → faqja rikonfigurohet si prototip (pa rrjet, pa gabime).
  4. Validime të reja të çelësit publik: refuzohet `sb_secret_…` dhe JWT me role=service_role,
     sepse një faqe e hostuar publike e hap kodin burim — sekreti aty është publik.

Punon me numra rreshtash + verifikim ankori: nëse skedari nuk përputhet, ndalon para shkrimit.
Idempotente: nëse 'SB_SDK_CDNS' ekziston tashmë, nuk bën asgjë.
"""
import sys

P = '/home/user/.build/sbseam.js'
src = open(P, encoding='utf-8').read()
if 'SB_SDK_CDNS' in src:
    print('★ sbseam.js është patchuar tashmë → asnjë ndryshim')
    sys.exit(0)

lines = src.split('\n')


def need(n, sub):
    """verifiko që rreshti n (1-based) ta përmbaj në nënvargun sub"""
    i = n - 1
    if i >= len(lines) or sub not in lines[i]:
        raise SystemExit('✗ ankor i prishur te rreshti %d: pritej %r, gjendja: %r'
                         % (n, sub, lines[i] if i < len(lines) else '<fund>'))


def splice(start, end, new):
    """zëvendëso rreshtat start..end (1-based, përfshirë) me listën `new`"""
    lines[start - 1:end] = new if isinstance(new, list) else new.split('\n')


# ── verifikime paraprake (të gjitha, para se të preket gjë) ──────────────────
need(11, "const SB_SDK = 'https://unpkg.com/@supabase/supabase-js@2.45.0/dist/umd/supabase.js';")
need(23, 'function sbSet(o) {')
need(33, '}')
need(101, 'function sbSdk() {')
need(114, '}')
need(224, 'function sbStatus() {')
need(229, 'hydrated: S.remote ? S.remote.rows : null, at: S.remote ? S.remote.at : null,')
need(243, 'Lidhje e konfiguruar me')
need(254, 'mbetet i vetëpërmbajtur')
need(274, "const off = document.getElementById('btnSbOff');")
print('✓ 10 ankorë u verifikuan mbi tekstin aktual')

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
splice(229, 229, """    hydrated: S.remote ? S.remote.rows : null, at: S.remote ? S.remote.at : null,
    source: c ? (c.source || 'dorë') : null, sdkFrom: window.__sbSdkFrom || null,
    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null,""")

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
splice(224, 223, """/* ── konfigurim i host-it pa dorë dhe pa localStorage, me radhë:
      (a) window.__AUTOPILOT_SB            — injeksion (test, hostime me mbajtës)
      (b) <script type="application/json"
            id="autopilot-sb-config">       — brenda index.html; lexohet SINKRON,
                                               hidratare që në gjendjen e parë, punon edhe file://
      (c) ./autopilot.supabase.json         — ndryshon konfigurimin pa prekur HTML (Pages)
      (d) localStorage                      — ruajtur nga kartela e Migrimit              */
function sbInlineCfg() {
  try {
    const el = document.getElementById(SB_INLINE_ID);
    if (!el) return null;
    const j = JSON.parse(el.textContent || el.innerHTML || '{}');
    return (j && typeof j === 'object' && j.url) ? j : null;
  } catch (e) { return null }
}
function sbIsWeb() { try { return /^https?:$/.test(location.protocol) } catch (e) { return false } }
async function sbFileCfg() {
  if (!sbIsWeb()) throw new Error(SB_FILE + ' lexohet vetëm nëpër http(s) (GitHub Pages / server zhvillimi)');
  const r = await fetch(SB_FILE, { cache: 'no-store' });
  if (!r.ok) throw new Error(SB_FILE + ' → HTTP ' + r.status);
  const j = await r.json();
  if (!j || typeof j !== 'object' || !j.url) throw new Error(SB_FILE + ' pa «url»');
  sbSet({ url: j.url, anonKey: j.anonKey, ready: j.ready, source: SB_FILE, autoload: j.autoload });
  return sbCfg();
}
async function sbSignIn(email, pass) {
  const cli = await sbCli();
  const r = await cli.auth.signInWithPassword({ email: String(email == null ? '' : email).trim(), password: String(pass == null ? '' : pass) });
  if (r.error) throw new Error(r.error.message || 'hyrja dështoi');
  const u = r.data && r.data.user;
  window.__sbMe = u ? { email: u.email, id: u.id } : null;
  const out = await sbLoad();
  return { user: window.__sbMe, rows: (out && out.rows) || {} };
}
async function sbSignOut() {
  try { const cli = await sbCli(); if (cli.auth && cli.auth.signOut) await cli.auth.signOut() } catch (e) {}
  window.__sbClient = null; window.__sbMe = null;
  return null;
}
/** pas konfigurimit: ka sesion → S.* mbushet nga Postgres (nën RLS); s'ka → hesht, si prototip */
async function sbAutoload() {
  const c = sbCfg();
  if (!c || !c.ready.length || c.autoload === false) { window.__sbBootInfo = { skipped: 'pa tabela ready ose autoload:false' }; return window.__sbBootInfo }
  try {
    const cli = await sbCli();
    const g = await cli.auth.getSession();
    const ss = g && g.data && g.data.session;
    if (!ss) { window.__sbBootInfo = { skipped: 'pa sesion · shtyp «Hyr» te Migrimi' }; return window.__sbBootInfo }
    window.__sbMe = ss.user ? { email: ss.user.email, id: ss.user.id } : null;
    const out = await sbLoad();
    if (typeof render === 'function') { try { render() } catch (e) {} }
    window.__sbBootInfo = { rows: (out && out.rows) || {}, source: c.source };
    return window.__sbBootInfo;
  } catch (e) {
    window.__sbBootInfo = { error: String((e && e.message) || e).slice(0, 180) };
    return window.__sbBootInfo;
  }
}
function sbBoot() {
  if (window.__sbBooted) return window.__sbBooted;
  window.__sbBooted = (async () => {
    if (sbCfg()) { window.__sbBootInfo = { source: 'localStorage' }; return sbAutoload() }
    const inj = window.__AUTOPILOT_SB;
    if (inj && typeof inj === 'object' && inj.url) { sbSet({ url: inj.url, anonKey: inj.anonKey, ready: inj.ready, source: 'window', autoload: inj.autoload }); return sbAutoload() }
    const inl = sbInlineCfg();
    if (inl) { sbSet({ url: inl.url, anonKey: inl.anonKey, ready: inl.ready, source: 'inline', autoload: inl.autoload }); return sbAutoload() }
    if (!sbIsWeb()) { window.__sbBootInfo = { skipped: 'file:// · pa konfigurim (prototip offline)' }; return window.__sbBootInfo }
    try { await sbFileCfg(); return sbAutoload() }
    catch (e) { window.__sbBootInfo = { skipped: String((e && e.message) || e).slice(0, 180) }; return window.__sbBootInfo }
  })();
  return window.__sbBooted;
}
""")

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
splice(101, 114, """function sbLoadScript(src) {
  return new Promise((res, rej) => {
    const el = document.createElement('script');
    let done = false;
    const to = setTimeout(() => { if (!done) { done = true; try { el.remove() } catch (e) {} rej(new Error('kohe: ' + src)) } }, 15000);
    el.onload = () => { if (!done) { done = true; clearTimeout(to); res(src) } };
    el.onerror = () => { if (!done) { done = true; clearTimeout(to); try { el.remove() } catch (e) {} rej(new Error('s’u ngarkua: ' + src)) } };
    el.src = src; el.async = true;
    document.body.appendChild(el);
  });
}
function sbSdk() {
  if (window.__sbP) return window.__sbP;
  window.__sbP = (async () => {
    if (typeof document === 'undefined' || !document.createElement || !document.body) throw new Error('SDK i supabase-js kërkon shfletues');
    if (window.supabase && window.supabase.createClient) return window.supabase;
    let last = new Error('asnjë burim SDK s’u provua');
    for (const src of SB_SDK_LIST) {
      try { await sbLoadScript(src) } catch (e) { last = e; continue }
      if (window.supabase && window.supabase.createClient) { window.__sbSdkFrom = src; return window.supabase }
      last = new Error(src + ' u ngarkua pa createClient');
    }
    window.__sbP = null;
    throw last;
  })();
  return window.__sbP;
}""")

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
splice(23, 33, """/** JWT i vjetër Supabase → role nga payload (anon / authenticated / service_role) */
const sbB64 = (t0) => { const t = String(t0).replace(/-/g, '+').replace(/_/g, '/'); const p = t + '==='.slice(0, (4 - t.length % 4) % 4); try { return atob(p) } catch (e) { return '' } };
function sbKeyRole(k) {
  const p = String(k == null ? '' : k).split('.');
  if (p.length !== 3) return null;
  try { const j = JSON.parse(sbB64(p[1])); return j && j.role ? String(j.role) : null } catch (e) { return null }
}
/** Një faqe e hostuar publike e ka kodin e burimit të hapur → çelësi sekret NUK pranohet kurrë këtu. */
function sbCheckKey(k) {
  const str = String(k == null ? '' : k).trim();
  if (!str) throw new Error('anonKey mungon');
  if (/[<>\\s]/.test(str)) throw new Error('anonKey ka placeholder (' + str.slice(0, 14) + '…) — vendos çelësin anon/publishable nga Console → API');
  if (/^sb_secret_/i.test(str)) throw new Error('kyç është SECRET (sb_secret_…) · në browser do jepte të drejta shërbyese mbi RLS');
  const r = sbKeyRole(str);
  if (r === 'service_role') throw new Error('kyç mban role=service_role në JWT → do anullonte RLS; përdor anon/publishable');
  return str;
}
function sbSet(o) {
  if (o === null || o === undefined) {
    try { localStorage.removeItem(SB_KEY) } catch (e) {}
    window.__sbClient = null; window.__sbBooted = null; window.__sbMe = null;
    return null;
  }
  const c = {
    url: String(o.url || '').replace(/\\/+$/, ''), anonKey: sbCheckKey(o.anonKey),
    ready: (Array.isArray(o.ready) ? o.ready.map(String) : SB_TABLES.slice(0, 4)).filter(t => SB_TABLES.indexOf(t) >= 0),
    source: o.source ? String(o.source) : 'dorë',
  };
  if (!/^https:\\/\\/[a-z0-9.-]+\\.supabase\\.co$/i.test(c.url)) throw new Error('url duhet të jetë https://<ref>.supabase.co');
  if (o.autoload !== undefined) c.autoload = !!o.autoload;
  try { localStorage.setItem(SB_KEY, JSON.stringify(c)) }
  catch (e) { throw new Error('localStorage s’shkruhet (' + (e && e.name) + ') · konfigurimi u pranua vetëm për këtë ngarkesë') }
  window.__sbClient = null;
  return c;
}""")

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
splice(11, 11, """/* SDK me zbritje me radhë: kopja e vinçuar te ./vendor (vlen edhe pa internet dhe
   nën nën-shtegun e GitHub Pages), pastaj dy CDN (kur vendor/ mungon).          */
const SB_SDK_LOCAL = './vendor/supabase-2.45.0.js';
const SB_SDK_CDNS = ['https://unpkg.com/@supabase/supabase-js@2.45.0/dist/umd/supabase.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.0/dist/umd/supabase.js'];
const SB_SDK_LIST = [SB_SDK_LOCAL].concat(SB_SDK_CDNS);
const SB_SDK = SB_SDK_CDNS[0];
const SB_FILE = './autopilot.supabase.json';
const SB_INLINE_ID = 'autopilot-sb-config';""")

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
i_notice = next(i for i, l in enumerate(lines) if 'Lidhje e konfiguruar me' in l)
lines[i_notice] = ("""  ${st.configured ? `<div class="notice" style="border-left:3px solid var(--ok)">Lidhje e konfiguruar me <span class="mono">${esc(st.url)}</span> · ${st.ready.length} tabela në Supabase · burimi <span class="mono">${esc(String(st.source || 'dorë'))}</span>${st.sdkFrom ? ' · SDK <span class="mono">' + esc(String(st.sdkFrom)) + '</span>' : ''}${st.me ? ' · hyrë si <b>' + esc(String(st.me.email || st.me.id)) + '</b>' : ' · <b>pa sesion</b> → RLS jep 0 rreshta derisa të hash'}</div>` : '<div class="notice">Aktualisht gjithçka është <b>lokale</b> (localStorage). Engine-i i raporteve nuk ndryshon: Supabase përdoret vetëm për hidratare + shkrim.</div>'}""")
lines[i_notice + 1:i_notice + 1] = [
    """  <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
    <input id="sbEmail" placeholder="email i punës" autocomplete="username" style="flex:1 1 190px">
    <input id="sbPass" type="password" placeholder="fjalëkalimi" autocomplete="current-password" style="flex:1 1 160px">
    <button class="btn sm primary" id="btnSbIn">→ Hyr</button>
    <button class="btn sm ghost" id="btnSbOut">Dil</button>${st.web && !st.configured ? ' <button class=\\"btn sm ghost\\" id=\\"btnSbFile\\">Lexo ' + esc(SB_FILE) + '</button>' : ''}
  </div>""",
]

i_tail = next(i for i, l in enumerate(lines) if 'mbetet i vetëpërmbajtur' in l)
lines[i_tail] = ('  <p class="muted" style="margin-top:8px">Konfigurimi ruhet në <span class="mono">localStorage</span> të këtij shfletuesi; '
                 'të dhënat ekzistuese nuk prekën. Kur faqja hostohet (GitHub Pages), '
                 '<span class="mono">./vendor/supabase-2.45.0.js</span> dhe <span class="mono">./autopilot.supabase.json</span> '
                 'lexohen nga i njëjti repository — asnjë URL absolute, asnjë CDN i detyrueshëm.</p></div>`;')

# (renditja: nga poshtë lart, që indiket e rreshtave të origjinalit të mos zhvendosen)
i_off = next(i for i, l in enumerate(lines) if "const off = document.getElementById('btnSbOff');" in l)
lines[i_off:i_off] = """  on('btnSbIn', async () => {
    const e = document.getElementById('sbEmail'), p = document.getElementById('sbPass');
    if (!e || !String(e.value || '').trim()) { toast('Shkruaj email-in e punës'); return }
    const r = await sbSignIn(e && e.value, p && p.value);
    const n = Object.keys(r.rows || {});
    toast('U hyr si ' + ((r.user && r.user.email) || '?') + (n.length ? ' · ' + n.map(k => k + '=' + r.rows[k]).join(' · ') : ' · 0 rreshta (kontrollo memberships/RLS)'));
    render();
  });
  on('btnSbOut', async () => { await sbSignOut(); toast('Diljet u bënë · të dhënat e marra mbeten në këtë skedë'); render() });
  on('btnSbFile', async () => { const c = await sbFileCfg(); toast('Konfigurimi nga ' + c.source + ' · ' + c.ready.length + ' tabela ready'); await sbAutoload(); render() });""".split('\n')

# ── 8. vetë-nisja në fund ────────────────────────────────────────────────────
out = '\n'.join(lines).rstrip('\n') + """

/* ── vetë-nisja: vetëm nëse host-i ka vendosur konfigurim (window / inline / skedar).
      Pa të, prototipi sillet fiks si para shtresës: asnjë kërkesë rrjeti, asnjë gabim. */
try { if (typeof window !== 'undefined' && typeof document !== 'undefined') sbBoot().catch(() => {}) } catch (e) {}
"""
open(P, 'w', encoding='utf-8').write(out + '\n')
print('★ sbseam.js: %d → %d rreshta' % (len(src.split('\n')), len(out.split('\n'))))
