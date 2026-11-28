import pathlib, sys
P = pathlib.Path('/home/user/index.html')
h = P.read_text(encoding='utf-8'); n0 = len(h)
def sub(needle, repl, label):
    global h
    c = h.count(needle)
    if c != 1: print('✗ %s: %d herë' % (label, c)); sys.exit(1)
    h = h.replace(needle, repl, 1); print('✓ %s' % label)

# ── sbMapDoc: mbaj updated_at → _ua (bazë për kontrollin e konfliktit)
sub("""    created_at: sbDay(r.created_at) || TODAY, intercompany: sbBool(r.intercompany),""",
    """    created_at: sbDay(r.created_at) || TODAY, intercompany: sbBool(r.intercompany),
    _ua: r.updated_at || null, _cid: sbId(r.id),""", 'G0 sbMapDoc += _ua/_cid')

# ── G1: HTML i pamjeve të reja (regjistrim / onboarding / ftesë)
NEW = r'''
/** regjistrim: llogari e re te GoTrue (pa konfirmim email kur s'ka SMTP — shih DEPLOY-LOG 59d) */
function sbGateNewHtml(mail) {
  return '<form class="gbox" novalidate><div class="gbrand">' + sbLogo('light', 196) + '</div>' +
    '<h1>Krijo llogarinë e punës</h1>' +
    '<p class="gsub">Emaili i punës dhe fjalëkalimi — pastaj emri i kompanisë dhe NIPT-i. ' +
    'Të dhënat e tua mbeten vetëm te ti: asnjë llogari tjetër s\'i sheh.</p>' +
    '<label for="sbgNEmail">Email i punës</label><input id="sbgNEmail" name="email" type="email" autocomplete="username" placeholder="emri@kompania.al" spellcheck="false" value="' + esc(String(mail || '')) + '">' +
    '<label for="sbgNName">Emri yt (në nënshkrime)</label><input id="sbgNName" name="name" type="text" autocomplete="name" placeholder="p.sh. Arben Lala" maxlength="60">' +
    '<label for="sbgNPass">Fjalëkalim i ri</label><input id="sbgNPass" name="password" type="password" autocomplete="new-password" placeholder="të paktën 8 karaktere">' +
    '<div class="gmeter" aria-hidden="true"><i id="sbgNPM"></i></div>' +
    '<label class="gchk" for="sbgNDemo"><input type="checkbox" id="sbgNDemo"><span>Pa server email-i: lejo që kodin e rikthimit ta shfaqë vetë faqja (provë e kontrolluar)</span></label>' +
    '<button class="gbtn" type="submit" id="sbgNOk">Krijo llogarinë →</button>' +
    '<div class="gerr" id="sbgNMsg" role="status" aria-live="polite"></div>' +
    '<div class="galt"><a id="sbgNBack">← Hyr me llogari ekzistuese</a><a id="sbgNHelp">Ndihmë</a></div></form>';
}
/** pas llogarisë: organizata e parë (enroll_org, migrimi 0013) */
function sbGateOrgHtml(email) {
  return '<form class="gbox" novalidate><div class="gbrand">' + sbLogo('light', 196) + '</div>' +
    '<h1>Kompania jote e para</h1>' +
    '<p class="gsub">Llogaria <b>' + esc(String(email || '')) + '</b> u krijua. NIPT-i verifikohet që të mos hyjë askush në librat e një kompanie tjetër; ' +
    'nëse ekziston, merr ftesë nga pronari.</p>' +
    '<label for="sbgOComp">Emri i kompanisë</label><input id="sbgOComp" name="company" type="text" placeholder="p.sh. Alba Trade SH.P.K." maxlength="120">' +
    '<div class="g2col"><div><label for="sbgONipt">NIPT</label><input id="sbgONipt" name="nipt" type="text" placeholder="L12345678R" spellcheck="false" maxlength="16"></div>' +
    '<div><label for="sbgOAct">Aktiviteti</label><input id="sbgOAct" name="activity" type="text" placeholder="Tregti me shumicë" maxlength="80"></div></div>' +
    '<div class="g2col"><div><label for="sbgOMun">Komuna</label><input id="sbgOMun" name="municipality" type="text" placeholder="Durrës" maxlength="60"></div>' +
    '<div><label for="sbgOPhone">Telefoni</label><input id="sbgOPhone" name="phone" type="tel" placeholder="+355 6…" maxlength="24"></div></div>' +
    '<button class="gbtn" type="submit" id="sbgOOk">Krijo kompaninë →</button>' +
    '<div class="gerr" id="sbgOMsg" role="status" aria-live="polite"></div>' +
    '<div class="galt"><a id="sbgOSkip">Hyj pa kompani (vetëm lexo)</a><a id="sbgOHelp">Ndihmë</a></div></form>';
}
/** bashkimi me kod ftese (proni: «Anëtarët & ftesat») */
function sbGateJoinHtml() {
  const inS = !!(window.__sbMe && window.__sbMe.email);
  return '<form class="gbox" novalidate><div class="gbrand">' + sbLogo('light', 196) + '</div>' +
    '<h1>Bashkohu me një kompani</h1>' +
    '<p class="gsub">Pronari jep një kod (format <b>AP-XXXX-XXXX</b>). Me të fiton rolin që të ka caktuar — pa email, pa pritur.</p>' +
    (inS ? '<p class="gsub who">Je brenda si <b>' + esc(window.__sbMe.email) + '</b>.</p>' : '') +
    '<label for="sbgJCode">Kodi i ftesës</label><input id="sbgJCode" name="code" type="text" placeholder="AP-XXXX-XXXX" spellcheck="false" autocapitalize="characters" maxlength="16">' +
    '<button class="gbtn" type="submit" id="sbgJOk">Bashkohu →</button>' +
    '<div class="gerr" id="sbgJMsg" role="status" aria-live="polite"></div>' +
    '<div class="galt">' + (inS ? '<a id="sbgJGo">Shko te paneli</a>' : '') + '<a id="sbgJBack">← Kthehu te hyrja</a><a id="sbgJHelp">Ndihmë</a></div></form>';
}
'''
i = h.index('function sbGateForgotHtml')
h = h[:i] + NEW.lstrip('\n') + h[i:]
print('✓ G1 3 pamje të reja (para sbGateForgotHtml)')

# ── G2: nyjet te hyrja
sub("""    '<div class="galt"><a id="sbgLocal">Vazhdo pa u identifikuar</a><a id="sbgHelp">Ndihmë</a></div></form>';""",
    """    '<div class="galt"><a id="sbgNew">Krijo llogari</a><a id="sbgJoin">Bashkohu me ftesë</a></div>' +
    '<div class="galt2"><a id="sbgLocal">Vazhdo pa u identifikuar</a><a id="sbgHelp">Ndihmë</a></div></form>';""", 'G2 nyjet Krijo/Bashkohu')

# ── G3: sbGateView me 6 pamje
sub("""  const view = (v === 'forgot' || v === 'reset') ? v : 'login';
  window.__sbGateView = view;
  d.innerHTML = view === 'forgot' ? sbGateForgotHtml(window.__sbForgotMail) : view === 'reset' ? sbGateResetHtml() : sbGateHtml();
  sbGateWire(view);
  const f = document.getElementById(view === 'forgot' ? 'sbgFEmail' : view === 'reset' ? 'sbgP1' : 'sbgEmail');""",
    """  const ok = ['forgot', 'reset', 'new', 'org', 'join'];
  const view = ok.indexOf(v) >= 0 ? v : 'login';
  window.__sbGateView = view;
  d.innerHTML = view === 'forgot' ? sbGateForgotHtml(window.__sbForgotMail) : view === 'reset' ? sbGateResetHtml()
    : view === 'new' ? sbGateNewHtml(window.__sbForgotMail) : view === 'org' ? sbGateOrgHtml(window.__sbNewMail || (window.__sbMe && window.__sbMe.email))
      : view === 'join' ? sbGateJoinHtml() : sbGateHtml();
  sbGateWire(view);
  const f = document.getElementById(view === 'forgot' ? 'sbgFEmail' : view === 'reset' ? 'sbgP1' : view === 'new' ? 'sbgNEmail' : view === 'org' ? 'sbgOComp' : view === 'join' ? 'sbgJCode' : 'sbgEmail');""", 'G3 sbGateView 6 pamje')

# ── G4: wire
sub("""  at('sbgForgot', () => sbGateView('forgot'));""",
    """  at('sbgForgot', () => sbGateView('forgot'));
  at('sbgNew', () => { window.__sbForgotMail = (document.getElementById('sbgEmail') || {}).value || window.__sbForgotMail; sbGateView('new') });
  at('sbgJoin', () => sbGateView('join'));
  at('sbgNBack', () => sbGateView('login'));
  at('sbgJBack', () => sbGateView('login'));
  at('sbgNHelp', sbGateHelp); at('sbgOHelp', sbGateHelp); at('sbgJHelp', sbGateHelp);
  at('sbgOSkip', async () => { window.__sbGateSkipped = false; try { await sbLoad(); if (typeof render === 'function') render() } catch (e) { } sbGateHide(true); try { toast('Pa kompani · shihen vetëm të dhënat publike') } catch (e) { } });
  at('sbgJGo', () => { sbGateHide(!!window.__sbMe); try { if (typeof render === 'function') render() } catch (e) { } });""", 'G4 wire nyjet e reja')

sub("""  if (view === 'reset') {
    const p1 = document.getElementById('sbgP1'), bar""",
    """  if (view === 'new') {
    const pn = document.getElementById('sbgNPass'), bn = document.getElementById('sbgNPM');
    if (pn && pn.addEventListener) pn.addEventListener('input', () => { if (bn && bn.style) bn.style.width = sbPassScore(pn.value) + '%' });
    if (bn && bn.style) bn.style.width = '0';
  }
  if (view === 'reset') {
    const p1 = document.getElementById('sbgP1'), bar""", 'G5 meter te regjistrimi')

# ── G6: sbGateSubmit → degët new/org/join
sub("""async function sbGateSubmit(v) {
  const view = (v === 'forgot' || v === 'reset') ? v : 'login';
  const msgId = view === 'forgot' ? 'sbgFMsg' : view === 'reset' ? 'sbgPMsg' : 'sbgErr';
  const btnId = view === 'forgot' ? 'sbgFOk' : view === 'reset' ? 'sbgPOk' : 'sbgGo';""",
    """async function sbGateSubmit(v) {
  const view = ['forgot', 'reset', 'new', 'org', 'join'].indexOf(v) >= 0 ? v : 'login';
  const msgId = view === 'forgot' ? 'sbgFMsg' : view === 'reset' ? 'sbgPMsg' : view === 'new' ? 'sbgNMsg' : view === 'org' ? 'sbgOMsg' : view === 'join' ? 'sbgJMsg' : 'sbgErr';
  const btnId = view === 'forgot' ? 'sbgFOk' : view === 'reset' ? 'sbgPOk' : view === 'new' ? 'sbgNOk' : view === 'org' ? 'sbgOOk' : view === 'join' ? 'sbgJOk' : 'sbgGo';""", 'G7 sbGateSubmit mbështellje')

sub("""    const r = await sbSignIn(val('sbgEmail'), val('sbgPass'));
    sbGateHide(true);""",
    """    if (view === 'new') {
      const em = val('sbgNEmail'), pw = val('sbgNPass'), nm = val('sbgNName');
      const chk = sbPassCheck(pw, pw, em);
      if (!chk.ok) { say(chk.msg); return { state: 'weak' } }
      if (go) go.textContent = 'Po krijohet…';
      const r = await sbSignUp(em, pw, nm);
      if (go) go.textContent = 'Krijo llogarinë →';
      if (r.state === 'ok') {
        window.__sbNewMail = r.email;
        if ((document.getElementById('sbgNDemo') || {}).checked) { try { await sbDemoInboxAdd(r.email) } catch (e) { } }
        say('Llogaria u krijua. Tani kompania.', true);
        setTimeout(() => { try { sbGateView('org') } catch (e) { } }, 420);
        return r;
      }
      if (r.state === 'confirm') { window.__sbForgotMail = em; say('Llogaria u krijua — hap emailin për konfirmim, pastaj hyj me të njëjtin fjalëkalim.'); return r }
      if (r.state === 'exists') { say('Ky email ka llogari. Hyr me të, ose kërko fjalëkalimin e ri.'); return r }
      say(sbAuthCopyNew(r.state, r.detail)); return r;
    }
    if (view === 'org') {
      const o = { company: val('sbgOComp'), nipt: val('sbgONipt'), activity: val('sbgOAct'), municipality: val('sbgOMun'), phone: val('sbgOPhone'), display: val('sbgNName'), email: window.__sbNewMail || (window.__sbMe && window.__sbMe.email) || '' };
      if (!o.company || !o.nipt) { say('Shkruaj emrin e kompanisë dhe NIPT-in (ose hidh kodin e ftesës).'); return { state: 'empty' } }
      if (go) go.textContent = 'Po krijohet…';
      const r = await sbEnrollOrg(o);
      if (go) go.textContent = 'Krijo kompaninë →';
      if (r.state === 'ok') { say('Kompania ' + ((r.org && r.org.name) || '') + ' u krijua · je pronar.', true); setTimeout(() => { try { sbGateHide(true); if (typeof render === 'function') render(); toast('Mirë se erdhe · ' + ((r.org && r.org.name) || 'kompania juaj')) } catch (e) { } }, 520); return r }
      say(r.state === 'off' ? 'Shtresa cloud s\'është e konfiguruar.' : (r.detail || 's\'u pranua'));
      return r;
    }
    if (view === 'join') {
      const code = val('sbgJCode');
      if (!window.__sbMe) {
        const em = (window.__sbForgotMail || '').trim();
        if (!em) { say('Së pari krijo llogari (ose hu), pastaj jep kodin e ftesës.'); return { state: 'nosession' } }
      }
      if (go) go.textContent = 'Po kontrollohet…';
      const r = await sbJoinByCode(code);
      if (go) go.textContent = 'Bashkohu →';
      if (r.state === 'ok') { say(r.already ? 'Je tashmë në këtë kompani.' : 'U bashkoje · roli ' + (r.role || '—'), true); setTimeout(() => { try { sbGateHide(true); if (typeof render === 'function') render(); toast('Kompania u shtua në llogarinë tënde') } catch (e) { } }, 480); return r }
      say(r.state === 'off' ? 'Shtresa cloud s\'është e konfiguruar.' : (r.detail || 'kodi s\'u pranua'));
      return r;
    }
    const r = await sbSignIn(val('sbgEmail'), val('sbgPass'));
    sbGateHide(true);""", 'G8 degët new/org/join')

# ── G9: kopja e mesazheve të regjistrimit
sub("""function sbAuthMsg(e) {""",
    """function sbAuthCopyNew(state, detail) {
  const d = String(detail || '').slice(0, 110);
  if (state === 'weak') return 'Fjalëkalimi dobët: ' + (d || 'të paktën 8 karaktere me numra');
  if (state === 'net') return 'S\'u arrit dot te shërbimi i identitetit: ' + (d || 'provo përsëri');
  if (state === 'noclient') return 'SDK i Supabase s\'u ngarkua — rifresko faqen.';
  if (state === 'off') return 'Shtresa cloud s\'është e konfiguruar (autopilot.supabase.json).';
  return d || 'Regjistrimi s\'u krye.';
}
function sbAuthMsg(e) {""", 'G9 sbAuthCopyNew')

# ── G10: sbGateWant → kujdes pamjet e reja (mos i humb në rifreskim)
sub("""function sbGateWant() {
  if (sbRecoverInfo() || window.__sbRecover) return 'reset';
  return window.__sbGateView === 'forgot' ? 'forgot' : 'login';
}""",
    """function sbGateWant() {
  if (sbRecoverInfo() || window.__sbRecover) return 'reset';
  const v = window.__sbGateView;
  return (v === 'forgot' || v === 'new' || v === 'org' || v === 'join') ? v : 'login';
}""", 'G10 sbGateWant')

# ── G11: CSS për elementët e rinj
sub("""function sbGateCss() {
  if (document.getElementById('sbGateCss')) return;""",
    """function sbGateCss() {
  if (document.getElementById('sbGateCss')) return;""", 'G11 parapërgatitje')
sub("""function sbGateCss() {""",
    """const SB_GATE_CSS2 = '.g2col{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
  '.gchk{display:flex!important;gap:9px;align-items:flex-start;font-weight:500!important;font-size:12.5px;line-height:1.45;opacity:.92;cursor:pointer}' +
  '.gchk input{width:15px;height:15px;margin:1px 0 0;accent-color:#20c39a;flex:0 0 auto}' +
  '.galt2{margin-top:2px}.gsub b{color:#eef6f3}.gsub.who{opacity:.8}';
function sbGateCss() {""", 'G11a CSS i pamjeve të reja')
i = h.find("#sbGate .gbox{width:min(430px,100%);")
if i < 0: print('✗ CSS needle'); sys.exit(1)
h = h.replace("st.textContent = '#sbGate{", "st.textContent = SB_GATE_CSS2 + '#sbGate{", 1)
print('✓ G11b CSS i futur')

P.write_text(h, encoding='utf-8')
print('— shkruar: %d → %d kark (+%d)' % (n0, len(h), len(h) - n0))
