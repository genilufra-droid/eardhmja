/* ==== 17. PORTA E HYZES · tekst pa shënime zhvilluesi + rrjedha e rikthimit ====
   Dy rregujt që maten këtu:
   (1) në ekranet që përdoruesi i biznesit sheh s’ka terminologji arkitekture (JWT, RLS,
       localStorage, Supabase, Edge Function) as negociata projekti («Ti: kërko tokenin»,
       Vercel, «prototip lokal»); teksti teknik mbetet vetëm në dokumente;
   (2) fjalëkalimi i harruar ka rrugë vetë-shërbyese: «Harrova fjalëkalimin?» → email
       (pa treguar nëse llogaria ekziston) → lidhje → fjalëkalim i ri → pa token në URL. */

const f17app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const f17bak = {
  loc: globalThis.location, hist: globalThis.history, cfg: M.sbCfg(), cli: globalThis.window.__sbClient,
  view: globalThis.window.__sbGateView, mounted: globalThis.window.__sbGateMounted,
  skip: globalThis.window.__sbGateSkipped, rec: globalThis.window.__sbRecover,
  mail: globalThis.window.__sbForgotMail, me: globalThis.window.__sbMe, fetch: globalThis.fetch,
};
const f17set = (hash, search) => {
  globalThis.location = { href: 'http://localhost/index.html' + (search || '') + (hash || ''), hash: hash || '', search: search || '', origin: 'http://localhost', pathname: '/index.html', protocol: 'http:' };
};
const f17els = (id) => globalThis.document.getElementById(id);
const f17gate = () => String(f17els('sbGate').innerHTML || '');
const f17need = (h, need, nm) => {
  const miss = need.filter(x => !h.includes(x));
  if (miss.length) throw new Error(nm + ' — mungon: ' + miss.join(' | '));
  return h;
};
const f17JARGON = /\b(prototip|Prototip|mock|Mock|JWT|RLS|localStorage|Supabase|Edge Function|memberships|signInWithPassword|token|API|fetch|cache)\b/;
const f17restore = () => {
  globalThis.location = f17bak.loc; globalThis.history = f17bak.hist;
  globalThis.window.__sbClient = f17bak.cli; globalThis.window.__sbGateView = f17bak.view;
  globalThis.window.__sbGateMounted = f17bak.mounted; globalThis.window.__sbGateSkipped = f17bak.skip;
  globalThis.window.__sbRecover = f17bak.rec; globalThis.window.__sbForgotMail = f17bak.mail;
  globalThis.window.__sbMe = f17bak.me; globalThis.fetch = f17bak.fetch;
  try { M.sbSet(f17bak.cfg || null) } catch (e) { }
};
f17set('', '');

await t('DERA: asnjë terminologji arkitekture te hyrja (titull, nëntitull, butona, mesazhe)', () => {
  const h = M.sbGateHtml();
  if (f17JARGON.test(h)) throw new Error('gjurmë zhvilluesi: ' + (h.match(f17JARGON) || [''])[0]);
  f17need(h, ['Hyr në llogarinë e punës', 'Email i punës', 'Fjalëkalimi', 'id="sbgGo"', 'Vazhdo pa u identifikuar', 'Harrova fjalëkalimin?'], 'dera');
  if (h.includes('prototip lokal')) throw new Error('edytuar «(prototip lokal)»');
  if (h.includes('gfoot')) throw new Error('shënimi poshtë kartës u kthye');
  if (/<p class="gfoot">/.test(M.sbGateHtml())) throw new Error('footer me shpjegime sesioni');
  return 'ok: ' + h.length + ' kark markup · 0 gjurmë arkitekture · buton rikthimi present';
});

await t('DERA: CSS pa shënimin e poshtëm, me rregujt e rikthimit (link, matës, mesazh i sipërm)', () => {
  if (f17app.includes("#sbGate .gfoot{")) throw new Error('CSS ka ende .gfoot');
  const need = ['#sbGate .glink{', '#sbGate .grow{', '#sbGate .gtip{', '#sbGate .gmeter{', '#sbGate .gerr.gok{'];
  const miss = need.filter(x => !f17app.includes(x));
  if (miss.length) throw new Error('mungojnë rregulla: ' + miss.join(' '));
  const css = f17app.slice(f17app.indexOf('#sbGate{'), f17app.indexOf('#sbGate{') + 4200);
  if (css.includes('@import') || css.includes('url(http') || css.includes('https://cdn')) throw new Error('CSS i jashtëm te dera');
  return 'ok: 5 rregulla të rinj · .gfoot larg · pa CDN';
});

await t('DERA: formulari i rikthimit ka email + buton + kthim, dhe pa vlera të paracaktuara', () => {
  const h = M.sbGateForgotHtml('anëtar@kompania.al');
  f17need(h, ['id="sbgFEmail"', 'type="email"', 'autocomplete="username"', 'id="sbgFOk"', 'id="sbgFMsg"', 'role="status"', 'id="sbgFBack"', 'Kthehu te hyrja'], 'rikthim');
  if (!h.includes('value="anëtar@kompania.al"')) throw new Error('emaili i shkruajtur s’ribushohet');
  if (/<script|onclick=/.test(h)) throw new Error('markup me kod brenda');
  if (f17JARGON.test(h.replace(/token/g, ''))) throw new Error('gjurmë zhvilluesi te formulari');
  const r = M.sbGateResetHtml();
  f17need(r, ['id="sbgP1"', 'id="sbgP2"', 'autocomplete="new-password"', 'id="sbgPOk"', 'id="sbgPM"', 'id="sbgPWho"'], 'fjalëkalim i ri');
  if (r.includes('value=\"') || /name="new_password"[^>]*value=/.test(r)) throw new Error('fjalëkalimi paracaktohet në HTML');
  /* teksti i pastër: sa një kartë business, pa paragrafë shpjegimesh dhe pa gjurmë ndërtuesi */
  const txt = (x) => x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const t1 = txt(M.sbGateHtml()), t2 = txt(h), t3 = txt(r);
  for (const [nm, tx] of [['hyrje', t1], ['rikthim', t2], ['ri', t3]]) {
    if (/undefined|NaN|\[object/.test(tx)) throw new Error('teksti ka ' + nm + ': ' + tx.slice(0, 60));
    if (tx.length > 340) throw new Error('tekst tepër i gjatë (' + nm + ': ' + tx.length + ' kark)');
  }
  if (!t1.startsWith('Hyr në llogarinë e punës')) throw new Error('hyrja: ' + t1.slice(0, 70));
  if (!M.sbGateHtml().includes('alt="AutoPilot"')) throw new Error('kartela pa markë me emër');
  if (t1.includes('ndërfaqe') || /\bUI\b|frontend|backend/.test(t1)) throw new Error('hyrja flet për ndërtim');
  if (!/Markë|AutoPilot/.test(M.sbGateHtml().slice(0, 260))) throw new Error('logoja s’është në krye të kartës');
  if (!t2.includes('Ripërtërij fjalëkalimin') || !t2.includes('Kthehu te hyrja')) throw new Error('rikthimi: ' + t2.slice(0, 80));
  if (!t3.includes('Fjalëkalim i ri') || !t3.includes('Ruaj fjalëkalimin')) throw new Error('fjalëkalimi: ' + t3.slice(0, 80));
  /* udhëzimi i gjatësisë është placeholder (nuk lexohet si tekst) → matet në markup */
  if (!r.includes('placeholder="të paktën 8 karaktere"')) throw new Error('formulari pa udhëzim gjatësie');
  return 'ok: 2 formularë · ' + (h.length + r.length) + ' kark · tekst ' + t1.length + '/' + t2.length + '/' + t3.length + ' kark';
});

await t('DERA: ndërrimi i pamjes bëhet në të njëjtin enë (pa dy karta) dhe të dy nyjet e butonave punojnë', () => {
  f17set('', '');
  if (M.sbGateShow() !== true) throw new Error('show dha false');
  const one = (f17gate().match(/<form class="gbox"/g) || []).length;
  if (one !== 1) throw new Error('forma në enë: ' + one);
  if (!f17gate().includes('id="sbgGo"')) throw new Error('pamja e parë s’ka butonin Hyr');
  const fo = f17els('sbgForgot');
  if (typeof fo.onclick !== 'function') throw new Error('nyja e rikthimit s’ka funksion');
  fo.onclick();
  if (globalThis.window.__sbGateView !== 'forgot' || !f17gate().includes('sbgFEmail')) throw new Error('klik-i s’hoqi formularin e rikthimit');
  f17els('sbgFBack').onclick();
  if (globalThis.window.__sbGateView !== 'login' || !f17gate().includes('sbgPass')) throw new Error('kthimi te hyrja s’u bë');
  M.sbGateShow();
  if ((f17gate().match(/<form class="gbox"/g) || []).length !== 1) throw new Error('ri-hapja dyfishoi kartën');
  M.sbGateHide(true);
  if (globalThis.window.__sbGateMounted !== false) throw new Error('mbyllja la gjurmë');
  return 'ok: 1 enë · 3 pamje (hyrje/rikthim/hyrje) · montim 1×';
});

await t('DERA: pa konfigurim, rikthimi mbyllet me mesazh të qetë — s’bëhet asnjë kërkesë rrjeti', async () => {
  f17set('', '');
  try { M.sbSet(null) } catch (e) { }
  let hits = 0;
  globalThis.fetch = (...a) => { hits++; return Promise.reject(new Error('ndalohet te testi ' + a[0])) };
  const bad = await M.sbForgotSend('pa-email');
  if (bad.state !== 'bademail') throw new Error('email i pavlefshëm → ' + bad.state);
  const off = await M.sbForgotSend('menaxher@kompania.al');
  if (off.state !== 'off') throw new Error('pa konfigurim → ' + off.state);
  if (hits !== 0) throw new Error('u provua ' + hits + ' kërkesë rrjeti');
  const cp = M.sbForgotCopy('off');
  if (f17JARGON.test(cp)) throw new Error('mesazhi ka terminologji: ' + cp);
  if (cp.length < 30) throw new Error('mesazh tepër i shkurtër');
  return 'ok: ' + bad.state + '/' + off.state + ' · 0 kërkesë · ' + cp.length + ' kark tekst';
});

await t('DERA: email-i dërgohet me redirectTo te faqja jonë, dhe s’tregon kurrë nëse llogaria ekziston', async () => {
  const seen = [];
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = { auth: { resetPasswordForEmail: async (em, o) => { seen.push({ em, o }); return { error: null, data: {} } } } };
  const ok = await M.sbForgotSend('  Menaxher@Kompania.Al  ');
  if (ok.state !== 'sent' || seen.length !== 1) throw new Error('gjendja ' + ok.state + ' / thirrje ' + seen.length);
  if (seen[0].em !== 'menaxher@kompania.al') throw new Error('emaili s’normalizohet: ' + seen[0].em);
  if (seen[0].o.redirectTo !== M.sbRecoverUrl()) throw new Error('redirectTo: ' + seen[0].o.redirectTo);
  if (!M.SB_RECOVER_HASH || !/rikthim/.test(M.SB_RECOVER_HASH)) throw new Error('fragmenti i rikthimit: ' + M.SB_RECOVER_HASH);
  for (const msg of ['Signups not enabled for this instance',
    'Email could not be sent to the user. Ensure it is a valid email address and that you have correctly set up your SMTP server.',
    'User not found']) {
    globalThis.window.__sbClient = { auth: { resetPasswordForEmail: async () => ({ error: { message: msg } }) } };
    const r = await M.sbForgotSend('a@b.co');
    if (!/sent|wait/.test(r.state)) throw new Error('„' + msg + '‘ → ' + r.state + ' (duhej sent pa zbuluar ekzistencën)');
    if (r.state === 'sent' && /s’gj|not found|ekziston|jo ekzistues/i.test(M.sbForgotCopy('sent'))) throw new Error('teksti zbulon ekzistencën');
  }
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: 1 thirrje me ' + M.SB_RECOVER_HASH + ' · 3 gabime → të njëjtin përgjigje';
});

await t('DERA: mesazhet e hyrjes kthehen në shqip të qartë, pa anglisht dhe pa emra shërbyesish', () => {
  const c = { 'Invalid login credentials': 'pasakt', 'Email not confirmed': 'konfirm', 'Rate limit exceeded': 'minut', 'Failed to fetch': 'internetin', 'Foo bar': 'provo' };
  for (const [k, want] of Object.entries(c)) {
    const m = M.sbAuthMsg(new Error(k));
    if (!m || m.length < 12) throw new Error('bosh për: ' + k);
    if (!m.toLowerCase().includes(want)) throw new Error('„' + k + '‘ → ' + m);
    const lm = m.toLowerCase();
    if (lm.includes('supabase') || lm.includes('gotrue') || lm.includes('401') || lm.includes('400') || lm.includes('internal')) throw new Error('detaje shërbyesi: ' + m);
  }
  return 'ok: 5 gabime → 5 mesazhe shqip · 0 emra shërbyesi';
});

await t('DERA: fjalëkalimi i ri ka rregulla (gjatësia, përputhja, fjalët e parashikueshme) dhe matës', () => {
  const f0 = M.sbPassCheck('123', '123', '');
  if (f0.ok || !/8 karaktere/.test(f0.msg)) throw new Error('shkurtër: ' + f0.msg);
  const f1 = M.sbPassCheck('Mali2026!a', 'Mali2026!b', '');
  if (f1.ok || !/përputh/.test(f1.msg)) throw new Error('përputhja: ' + f1.msg);
  const f2 = M.sbPassCheck('anetares@kompania.al', 'anetares@kompania.al', 'anetares@kompania.al');
  if (f2.ok || !/email/.test(f2.msg)) throw new Error('email si fjalëkalim: ' + f2.msg);
  const f3 = M.sbPassCheck('abcdefgh', 'abcdefgh', '');
  if (f3.ok || !/numër|shenjë/.test(f3.msg)) throw new Error('pa numra: ' + f3.msg);
  const f4 = M.sbPassCheck('password123', 'password123', '');
  if (f4.ok || !/parashikohet/.test(f4.msg)) throw new Error('fjalë e dobët: ' + f4.msg);
  const ok = M.sbPassCheck('Fatu-2026!', 'Fatu-2026!', 'fatu@x.al');
  if (!ok.ok) throw new Error('i mirë u refuzua: ' + ok.msg);
  if (M.sbPassScore('aaaaaaaa') >= M.sbPassScore('Fatu-2026!')) throw new Error('matësi s’rendit');
  if (M.sbPassScore('') < 0 || M.sbPassScore('a'.repeat(90)) > 100) throw new Error('matësi jashtë 0..100');
  return 'ok: 5 refuzime + 1 pranim · score ' + M.sbPassScore('Fatu-2026!') + '/100';
});

await t('DERA: lidhja e emailit lexohet (token ose kod) dhe pastrohet nga URL-ja', () => {
  f17set('#type=recovery&access_token=ABC.def&expires_in=3600', '');
  const a = M.sbRecoverInfo();
  if (!a || a.kind !== 'token' || a.token !== 'ABC.def') throw new Error('implicit: ' + JSON.stringify(a));
  f17set('#/rikthim?code=XYZ123', '');
  const b = M.sbRecoverInfo();
  if (!b || b.kind !== 'code' || b.code !== 'XYZ123') throw new Error('PKCE: ' + JSON.stringify(b));
  f17set('#doc=f-9001', '');
  if (M.sbRecoverInfo() !== null) throw new Error('nyja e dokumentit u mor për rikthim');
  f17set('', '');
  if (M.sbRecoverInfo() !== null) throw new Error('pa fragment → duhej null');
  if (!M.sbRecoverUrl().endsWith(M.SB_RECOVER_HASH)) throw new Error('redirectTo: ' + M.sbRecoverUrl());
  let to = null;
  globalThis.history = { replaceState(u) { to = String(u) } , pushState() {} };
  f17set('#type=recovery&access_token=ABC.def', '');
  const how = M.sbRecoverClean();
  if (how !== 'replaceState' || !to || /access_token|code=|recovery/.test(to)) throw new Error('pastrimi: ' + how + ' · ' + to);
  if (globalThis.window.__sbRecover) throw new Error('gjurma e rikthimit mbeti në memori');
  return 'ok: token+code · ' + to + ' · ' + how;
});

await t('DERA: kur URL-ja mban rikthimin, dera hapet direkt me fjalëkalimin e ri', () => {
  f17set('#type=recovery&access_token=ABC.def', '');
  globalThis.window.__sbGateMounted = false;
  M.sbGateShow();
  const h = f17gate();
  if (globalThis.window.__sbGateView !== 'reset') throw new Error('pamja: ' + globalThis.window.__sbGateView);
  f17need(h, ['id="sbgP1"', 'id="sbgP2"', 'Ruaj fjalëkalimin'], 'rikthim-hapur');
  if (h.includes('ABC.def') || h.includes('access_token')) throw new Error('tokeni u shkruaj në DOM');
  if (String(f17els('sbgPWho').textContent).length < 3) throw new Error('llogaria s’shkruhet në kartelë');
  globalThis.window.__sbGateMounted = false;
  f17set('', '');
  M.sbGateShow();
  if (globalThis.window.__sbGateView !== 'login') throw new Error('pa rikthim s’hapet formulari i hyrjes');
  return 'ok: reset kur vjen lidhja · login kur jo · 0 gjurmë tokeni në DOM';
});

await t('DERA: ruajtja e fjalëkalimit thërret updateUser, mbyll derën dhe e le pa token', async () => {
  const sent = [];
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = {
    auth: {
      updateUser: async (o) => { sent.push(Object.keys(o).join('+') + ':' + (o.password || '').length); return { error: null, data: { user: { email: 'menaxher@kompania.al', id: 'u-1' } } } },
      refreshSession: async () => ({ data: { session: { user: { email: 'menaxher@kompania.al' } } } }),
    },
  };
  f17set('#type=recovery&access_token=ABC.def', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  f17els('sbgP1').value = 'Fatu-2026!x'; f17els('sbgP2').value = 'Fatu-2026!x';
  const r = await M.sbGateSubmit('reset');
  if (!r || r.state !== 'ok') throw new Error('gjendja: ' + JSON.stringify(r));
  if (sent.length !== 1 || sent[0] !== 'password:11') throw new Error('updateUser: ' + sent.join(','));
  if (f17gate().includes('Fatu-2026!')) throw new Error('fjalëkalimi u shkruajt në HTML');
  if (globalThis.window.__sbGateMounted !== false) throw new Error('dera s’u mbyll pas ndryshimit');
  if (globalThis.window.__sbMe == null || !/menaxher@/.test(globalThis.window.__sbMe.email)) throw new Error('sesioni s’u rifreskua');
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: updateUser(' + sent[0] + ') · dera u mbyll · sesion i ri';
});

await t('DERA: kodi i lidhjes (PKCE) shkëmbehet një herë, dhe skadenca s’shkruan fjalëkalimin', async () => {
  const log = [];
  const ok = (u) => ({ error: null, data: { user: { email: 'menaxher@kompania.al', id: 'u-2' } } });
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbMe = null;
  // (a) pa sesion: kodi shkëmbehet para updateUser
  f17set('#/rikthim?code=KODI-1', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  globalThis.window.__sbClient = { auth: {
    getSession: async () => ({ data: { session: null } }),
    exchangeCodeForSession: async (c) => { log.push('exchange:' + c); return { error: null, data: { session: { user: {} } } } },
    updateUser: async (o) => { log.push('update:' + (o.password || '').length); return ok() },
    refreshSession: async () => ({ data: { session: {} } }),
  } };
  f17els('sbgP1').value = 'Mali-2026!x'; f17els('sbgP2').value = 'Mali-2026!x';
  const r1 = await M.sbGateSubmit('reset');
  if (r1.state !== 'ok') throw new Error('(a) gjendja: ' + JSON.stringify(r1));
  if (log.join(' ') !== 'exchange:KODI-1 update:11') throw new Error('(a) radha: ' + log.join(' '));
  // (b) SDK e ka konsumuar kodin → s’shkëmbehet dy herë
  log.length = 0;
  f17set('#/rikthim?code=KODI-2', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  globalThis.window.__sbClient = { auth: {
    getSession: async () => ({ data: { session: { user: { email: 'menaxher@kompania.al' } } } }),
    exchangeCodeForSession: async (c) => { log.push('exchange:' + c); return { error: null } },
    updateUser: async () => { log.push('update'); return ok() },
  } };
  f17els('sbgP1').value = 'Mali-2026!x'; f17els('sbgP2').value = 'Mali-2026!x';
  const r2 = await M.sbGateSubmit('reset');
  if (r2.state !== 'ok' || log.join(',') !== 'update') throw new Error('(b) ' + log.join(',') + ' · ' + r2.state);
  // (c) lidhje e skaduar → mesazh, pa shkruar fjalëkalim
  log.length = 0;
  f17set('#/rikthim?code=KODI-3', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  globalThis.window.__sbClient = { auth: {
    getSession: async () => ({ data: { session: null } }),
    exchangeCodeForSession: async () => { log.push('exchange'); return { error: { message: 'Email link has expired' } } },
    updateUser: async () => { log.push('update'); return ok() },
  } };
  f17els('sbgP1').value = 'Mali-2026!x'; f17els('sbgP2').value = 'Mali-2026!x';
  const r3 = await M.sbGateSubmit('reset');
  if (r3.state !== 'expired' || log.indexOf('update') >= 0) throw new Error('(c) ' + JSON.stringify(r3) + ' · ' + log.join(','));
  const t3 = String(f17els('sbgPMsg').textContent || '');
  if (!t3.includes('skaduar') || !t3.includes('Kërko një tjetër')) throw new Error('(c) mesazhi: ' + t3);
  if (f17els('sbgPOk').disabled !== false) throw new Error('(c) butoni mbeti i bllokuar');
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: shkëmbim 1× · pa dyfishim · skadim → „' + t3.slice(0, 26) + '…‘';
});

await t('DERA: refuzon fjalëkalime të dobëta para thirrjes dhe raporton gabimin në kartelë', async () => {
  let calls = 0;
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = { auth: { updateUser: async () => { calls++; return { error: { message: 'Password should be at least 8 characters' } } } } };
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  f17els('sbgP1').value = 'abc'; f17els('sbgP2').value = 'abc';
  const r = await M.sbGateSubmit('reset');
  if (r.state !== 'weak' || calls !== 0) throw new Error('pas kontrolleve: thirrje ' + calls);
  if (!/8 karaktere/.test(String(f17els('sbgPMsg').textContent))) throw new Error('mesazhi: ' + f17els('sbgPMsg').textContent);
  f17els('sbgP1').value = 'Mali-2026x'; f17els('sbgP2').value = 'Mali-2026x';
  const r2 = await M.sbGateSubmit('reset');
  if (calls !== 1 || r2.state !== 'weak') throw new Error('refuzimi i shërbyesit: ' + JSON.stringify(r2) + ' · thirrje ' + calls);
  if (!String(f17els('sbgPMsg').textContent).includes('Fjalëkalimi s’u pranua')) throw new Error('teksti pas refuzimit: ' + f17els('sbgPMsg').textContent);
  if (f17els('sbgPOk').disabled !== false) throw new Error('butoni mbeti i bllokuar');
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: 0 thirrje për të dobët · 1 për refuzim · buton i çliruar';
});

await t('DERA: formularët përdoren vetëm nga ngjarjet (pa kod brenda markup-ut) dhe pa alert/pop-up', () => {
  const i = f17app.indexOf('function sbGateHtml()');
  const j = f17app.indexOf('function sbBoot()', i);
  if (i < 0 || j < 0) throw new Error('s’gjendet zona e derës (' + i + '/' + j + ')');
  const zone = f17app.slice(i, j);
  for (const bad of ['console.log(', 'alert(', 'confirm(', 'document.write', 'eval(', 'innerHTML +=']) {
    if (zone.includes(bad)) throw new Error('në zonën e derës: ' + bad);
  }
  if ((zone.match(/role="(alert|status)"/g) || []).length < 3) throw new Error('mesazhet pa role për lexues ekran');
  if (!/aria-live="polite"/.test(zone)) throw new Error('pa aria-live');
  return 'ok: ' + zone.length + ' kark zonë · 0 alert/eval · 3 role + aria-live';
});

await t('DERA: teksti brenda faqes s’mban më shënime zhvilluesi (sidebar, tooltip, hartë, kartela)', () => {
  const gone = ['Ruhet lokalisht (localStorage)', 'Tenantët vijnë nga tabela', 'Kompanitë e modelit lokal',
    'Projekti ekzistues <b>arkiva</b>', 'Plani i migrimit', 'Vercel për hosting', 'duhet ta ndezësh lidhjen',
    'kërko token-in e easyPos', 'Përdoruesit (RLS)', 'tabelat Postgres', 'Sesioni mban 1 orë (JWT)',
    'Vazhdo pa u identifikuar (prototip lokal)', 'të dhënat filtrohen nga rolet (RLS) në server',
    'Hyrja thërret', 'pa rrjedhë', 'nga prototipi · ', 'Sync CIS (Edge Function)', 'Faro nga Supabase'];
  const left = gone.filter(x => f17app.includes(x));
  if (left.length) throw new Error('ende në faqe: ' + left.map(x => x.slice(0, 28)).join(' | '));
  const need = ['Të dhënat e punës ruhen në këtë pajisje.', 'Kompanitë vijnë nga regjistri i kompanive', 'Llogaritë e punës:', 'Verifikimi para kalimit:', 'pa lidhje', 'grupe të dhënash në cloud'];
  const miss = need.filter(x => !f17app.includes(x));
  if (miss.length) throw new Error('mungon teksti i ri: ' + miss.map(x => x.slice(0, 26)).join(' | '));
  return 'ok: ' + gone.length + ' fraze hequr · ' + need.length + ' të reja vendosur';
});

await t('DERA: ndihma e derës flet për njerëz, jo për panele administrimi', () => {
  f17set('', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'login';
  M.sbGateShow();
  const h = f17els('sbgHelp');
  if (typeof h.onclick !== 'function') throw new Error('nyja Ndihmë s’ka funksion');
  h.onclick();
  const box = String(f17els('modalBox').innerHTML || '');
  if (!box.includes('Harrova fjalëkalimin')) throw new Error('ndihma s’jedh te rikthimi: ' + box.slice(0, 60));
  if (f17JARGON.test(box)) throw new Error('ndihma ka terminologji: ' + (box.match(f17JARGON) || [''])[0]);
  if (/Dashboard|Authentication|User/.test(box)) throw new Error('ndihma u referohet paneleve: ' + box.slice(0, 60));
  return 'ok: ' + box.length + ' kark tekst ndihme · 0 terminologji · 1 rrugë rikthimi';
});

/* pa gjurmë për format e tjera: dera, konfigurimi, URL-ja dhe historiku kthehen si ishin */
f17restore();
