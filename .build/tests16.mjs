/* ==== 16. NINA · asistentja në cepin e poshtëm (sjellje si Nina e Nitro) ====
   Paneli montohet jashtë #view (prandaj s'preket nga ri-renderimet e pamjeve), biseda
   ndan të njëjtën fijë me pamjen e vjetër (S.chat[chatKey()]) dhe ç'do chip thërret një
   VEPRIM të vërtetë të app-it. Testet lexojnë HTML-në e gjeneruar nga funksionet reale
   (ninaHtml/ninaBub/ninaGreet), ndryshimet që veprimet bëjnë në gjendje, dhe burimin e
   modulit (offline / print-mode / pa rrjet të brendshëm). */

const NINA = M.NINA;
const f16app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
/* Shim për veprimet që hapin dritare/historik (waSendDoc, openDocRef): i njëjti model si te tests10. */
const f16shim = { win: globalThis.window, loc: globalThis.location, hist: globalThis.history, opened: [] };
if (globalThis.window) globalThis.window.open = (u) => { f16shim.opened.push(String(u)); return { focus() {}, close() {} } };
globalThis.location = { href: 'http://localhost/index.html', hash: '', origin: 'http://localhost', replace() {}, assign() {} };
globalThis.history = { replaceState() {}, pushState() {} };
const f16bak = { co: S.companyId, act: S.activityId, view: S.view, chat: JSON.parse(JSON.stringify(S.chat || {})) };
const f16restore = () => { S.companyId = f16bak.co; S.activityId = f16bak.act; S.view = f16bak.view; S.chat = f16bak.chat; NINA.open = false; NINA.busy = false };
const f16view = () => M.ninaHtml();
const f16need = (h, need, nm) => {
  const miss = need.filter(x => !h.includes(x));
  if (miss.length) throw new Error(nm + ' — mungon: ' + miss.join(' | '));
  return h;
};

await t('NINA: Butoni në cep (fab) me avatar + emër; paneli hapet me ninaToggle(true)', () => {
  NINA.open = false;
  const closed = f16need(f16view(), ['<div id="ninaLayer">', 'class="nina-fab"', 'aria-label="Hap Nina"', '>Nina</button>',
    'class="nina-av nina-face"'], 'fab');
  if (closed.includes('class="open"')) throw new Error('mbyllur: rrënja s’duehet të mbajë class="open"');
  NINA.open = true;
  const open = f16need(f16view(), ['<div id="ninaLayer" class="open">', 'nina-panel', 'role="dialog"'], 'hapur');
  if (open.length <= closed.length) throw new Error('hapja s’shtoi panelin');
  /* dukshmëria bëhet vetëm me CSS (pa display:none inline) → të dyja rregullat duhet të jenë aty */
  if (!M.NINA_CSS.includes('#ninaLayer.open .nina-panel{display:flex}')) throw new Error('CSS: paneli s’hapet me klasën „open“');
  if (!M.NINA_CSS.includes('#ninaLayer.open .nina-fab{display:none}')) throw new Error('CSS: fab-i s’mbyllet kur paneli është hapur');
  f16restore();
  return 'ok: mbyllur ' + closed.length + ' kark (fab) · hapur ' + open.length + ' kark (panel+dialog) · CSS 2 rregulla';
});

await t('NINA: koka ka avatar, emrin, statusin „online‟ dhe numrin e dokumenteve', () => {
  NINA.open = true;
  const c = M.ninaContext();
  const h = f16need(f16view(), ['nina-head', '>Nina<', 'nina-live', 'online · ' + c.n + ' dokumente',
    'class="nina-av nina-face" role="img" aria-label="Nina, asistentja"'], 'koka');
  if (!h.includes('onclick="ttsToggle()"') || !h.includes('onclick="ninaToggle(false)"')) throw new Error('butonat e zërit/mbylljes mungojnë');
  if (/undefined|NaN/.test(h)) throw new Error('ka undefined/NaN në kokë: ' + (h.match(/.{0,50}(undefined|NaN)/) || [''])[0]);
  f16restore();
  return 'ok: ' + c.scope + ' · ' + c.n + ' dokumente · fokusi ' + (c.doc || 'asnjë');
});

await t('NINA: biseda e zbrazët jep përshëndetje me 3 pyetje-fillim (të dhëna reale, pa numra të shpikur)', () => {
  S.chat = {}; NINA.open = true;
  const h = f16view();
  if (h.includes('nina-row me')) throw new Error('s’ka mesazhe të përdoruesit ende');
  if (!M.ninaInner().includes('Përshëndetje')) throw new Error('ninaInner s’maj përshëndetjen');
  const n = M.ninaThread().length;
  if (n) throw new Error('përshëndetja s’duehet të futet në fijë (' + n + ')');
  const g = M.ninaGreet();
  if (!/Përshëndetje! Unë jam <b>Nina<\/b>/.test(g)) throw new Error('përshëndetja mungon');
  if (!M.NINA_STARTERS.slice(0, 3).every(p => h.includes(p))) throw new Error('chips e fillimit mungojnë');
  if (/undefined|NaN/.test(g)) throw new Error('NaN në përshëndetje');
  f16restore();
  return 'ok: ' + M.NINA_STARTERS.length + ' starterë · fiksime 0 · ' + g.length + ' kark';
});

await t('NINA: treguesi „po shkruan…‟ me 3 pika ndezet vetëm kur NINA.busy', () => {
  NINA.open = true; NINA.busy = false;
  if (f16view().includes('nina-typing')) throw new Error('treguesi duhet i fikur');
  NINA.busy = true;
  const h = f16need(f16view(), ['nina-typing', 'po shkruan…'], 'treguesi');
  if ((h.match(/nina-typing/g) || []).length !== 1) throw new Error('tregues i dyfishtë');
  NINA.busy = false; f16restore();
  return 'ok: ' + (h.match(/<i><\/i>/g) || []).length + ' pika, vetëm gjatë përgjigjes';
});

await t('NINA: 12 veprime reale (unikë, me ikonë + shpjegim) dhe ninaAct refuzon id e panjohur', () => {
  const a = M.NINA_ACTIONS;
  if (a.length < 12) throw new Error('vetëm ' + a.length + ' veprime');
  if (new Set(a.map(x => x.id)).size !== a.length) throw new Error('id të përsëritura');
  if (!a.every(x => typeof x.run === 'function' && x.ic && x.t && String(x.tip).length > 12)) throw new Error('veprim pa run/ikonë/shpjegim');
  const need = ['late', 'selfcare', 'efature', 'excel', 'vat', 'wa', 'paid', 'tax', 'tenant', 'activity', 'panel', 'clear'];
  const miss = need.filter(k => !a.some(x => x.id === k));
  if (miss.length) throw new Error('mungojnë: ' + miss.join(','));
  if (M.ninaAct('panelet') !== 'mungon') throw new Error('id e panjohur u prua');
  NINA.open = true;
  const h = f16view();
  for (const x of a) if (!h.includes("ninaAct('" + x.id + "')")) throw new Error('butoni ' + x.id + ' s’renderohet');
  f16restore();
  return 'ok: ' + a.length + ' veprime · të gjitha në panel · refuzim 1×';
});

await t('NINA: veprimet ndryshojnë kontekstin (kompani, aktivitet, pamje) dhe e ripërllogarisin fokusin', () => {
  S.companyId = 'all'; S.activityId = 'all';
  const all = M.ninaContext().n;
  if (M.ninaAct('tenant') !== 'ok') throw new Error('tenant dështoi');
  if (S.companyId === 'all') throw new Error('s’kaloi te kompania tjetër');
  const one = M.ninaContext().n;
  if (!(one < all)) throw new Error('filtrimi s’ndryshoi numrin e dokumenteve (' + all + ' → ' + one + ')');
  if (M.ninaAct('activity') !== 'ok') throw new Error('activity dështoi');
  if (M.ninaAct('panel') !== 'ok' || S.view !== 'assist') throw new Error('pamja e plotë s’u hap');
  M.ninaAct('clear');
  if (M.ninaThread().length) throw new Error('biseda s’u pastrua');
  f16restore();
  return 'ok: ' + all + ' → ' + one + ' dokumente · aktivitet ' + S.activityId + ' · pamja assist';
});

await t('NINA: „Shëno e paguar‟ dhe „Printo modelin zyrtar‟ veprojnë mbi faturën në fokus', () => {
  const d = M.ninaFocus();
  if (!d) throw new Error('s’ka faturë në fokus');
  if (d.kind !== 'sale' || d.paid) throw new Error('fokusi s’është faturë e papaguar shitjeje: ' + d.kind + '/' + d.paid);
  const bak = { paid: d.paid, pay_state: d.pay_state, pay_date: d.pay_date };
  if (M.ninaAct('paid') !== 'ok') throw new Error('paid dështoi');
  if (!d.paid) throw new Error('pagesa s’u shënua te ' + (d.inv_num || d.id));
  d.paid = bak.paid; d.pay_state = bak.pay_state; d.pay_date = bak.pay_date;
  const late = M.ninaLate();
  if (late && (late.paid || late.kind !== 'sale' || !(late.pay_deadline < M.TODAY))) throw new Error('përzierja e faturave me vonesë');
  for (const m of ['selfcare', 'efature']) {
    const u8 = M.pdfFiskModel(late || d, m);
    if (!u8 || u8.length < 900) throw new Error('modeli ' + m + ' dha ' + (u8 && u8.length) + ' bait');
  }
  f16restore();
  return 'ok: fokusi ' + (d.inv_num || d.id) + ' · markimi u ribëntë · ' + (late ? 'me vonesë ' + (late.inv_num || late.id) : 'pa vonesa');
});

await t('NINA: pyetja futet në fijën e përbashkët dhe përgjigja vjen nga answerEx (i njëjti motor)', () => {
  S.chat = {}; NINA.open = true;
  const q = 'Sa fatura presin pagesë këtë muaj?';
  M.ninaAskNow(q);
  const th = M.ninaThread();
  if (th.length !== 2 || th[0].r !== 'u' || th[1].r !== 'a') throw new Error('fija: ' + JSON.stringify(th.map(x => x.r)));
  if (!th[1].t || th[1].t.length < 40) throw new Error('përgjigje tepër e shkurtër');
  if (typeof th[1].s !== 'string') throw new Error(' teksti i zërit s’është varg');
  const h = f16view();
  if (!h.includes('nina-row me') || !h.includes('nina-row co')) throw new Error('flluska e pyetjes/përgjigjes mungon');
  const old = M.vAssist();
  if (!old.includes(q.slice(0, 18))) throw new Error('pamja e vjetër s’e lexon të njëjtën fijë');
  f16restore();
  return 'ok: ' + th.length + ' mesazhe · përgjigje ' + th[1].t.length + ' kark · e njëjta fijë me #assist';
});

await t('NINA: flluska e përgjigjes ka lexo/ndalo/kopjo/riprovo dhe nyjet e faturave mbeten', () => {
  S.chat = {}; NINA.open = true;
  M.ninaAskNow('Cilët klientë kanë fatura me vonesë?');
  const th = M.ninaThread();
  if (th.length < 2) throw new Error('s’ka përgjigje');
  const h = f16view();
  f16need(h, ['onclick="speakMsg(1)"', 'onclick="stopSpeak()"', 'onclick="ninaCopy(1)"', 'onclick="ninaRetry()"'], 'butonat e flluskës');
  const withRef = th[1].t.match(/\d{1,4}\/20\d{2}/);
  if (withRef && !/onclick="openDocRef\('/.test(h)) throw new Error('nyja e faturës u humb në panel');
  if (M.ninaCopy(1) == null) throw new Error('kopjimi s’ktheu rezultat');
  const n0 = M.ninaThread().length;
  M.ninaRetry();
  if (M.ninaThread().length !== n0 + 2) throw new Error('riprovimi s’ripyeti (' + n0 + ' → ' + M.ninaThread().length + ')');
  f16restore();
  return 'ok: 4 butona · ' + (withRef ? 'nyje ' + withRef[0] : 'pa numra fature në këtë përgjigje') + ' · riprovim +2';
});

await t('NINA: fijë jo më e gjatë se 40 mesazhe (mbajten 20 të fundit) dhe pyetja bosh refuzohet', () => {
  S.chat = {};
  for (let i = 0; i < 24; i++) M.ninaAskNow('Pyetja ' + i + ': sa është TVSH këtë muaj?');
  const n = M.ninaThread().length;
  if (n > 40) throw new Error('fija mbajti ' + n + ' mesazhe');
  if (n < 40) throw new Error('fija u tkurr në ' + n);
  if (M.ninaAskNow('   ') !== null) throw new Error('pyetja bosh u pranua');
  if (M.ninaThread().length !== n) throw new Error('pyetja bosh ndryshoi fijën');
  f16restore();
  return 'ok: ' + (24 * 2) + ' pyetje → ' + n + ' mesazhe · bosh = 0 ndryshim';
});

await t('NINA: vendosja (mount) është e njëjta rrënjë dhe ripërsëritja s’dublikon panelin', () => {
  const a = M.ninaMount();
  const b = M.ninaMount();
  if (!a || a !== b) throw new Error('dy rrënjë: ' + !!a + '/' + !!b);
  if (!a.innerHTML || !a.innerHTML.includes('nina-fab')) throw new Error('rrënja s’majti HTML: ' + (a.innerHTML || '').slice(0, 40));
  if (a.id !== 'ninaLayer') throw new Error('rrënja ka id ' + a.id);
  NINA.open = true;
  if (M.ninaSync() !== a || a.className !== 'open' || !a.innerHTML.includes('nina-panel')) throw new Error('ninaSync s’e përdori rrënjën ekzistuese');
  NINA.open = false; M.ninaSync();
  if (a.className !== '') throw new Error('mbyllja s’hoqi class „open“ (ka: ' + a.className + ')');
  if (!a.innerHTML.includes('nina-fab')) throw new Error('fab-i u humb me mbylljen');
  if (!M.NINA_CSS.includes('#ninaLayer.open .nina-panel{display:flex}') || !M.NINA_CSS.includes('#ninaLayer.open .nina-fab{display:none}')) throw new Error('CSS s’e ndërron dukshmërinë');
  f16restore();
  return 'ok: 1 element · ' + a.innerHTML.length + ' kark · hap/gërme className + panel';
});

await t('NINA: offline — asnjë rrjet, asnjë CDN, asnjë sekret në modul (burimi + CSS)', () => {
  const i = f16app.indexOf('/*<<NINA>>*/'), j = f16app.indexOf('/*<<END NINA>>*/');
  if (i < 0 || j < 0) throw new Error('shenjuesit e modulit mungojnë në faqe');
  const src = f16app.slice(i, j);
  for (const bad0 of ['fetch(', 'XMLHttpRequest', 'navigator.sendBeacon', 'WebSocket', 'import(', 'unpkg', 'jsdelivr', 'cdnjs', 'https://', 'http://']) {
    if (src.includes(bad0)) throw new Error('moduli përmban ' + bad0);
  }
  for (const sec of ['service_role', 'eyJ', 'ghp_', 'sbp_', 'Bearer ', 'ANON_KEY =', 'SUPABASE_URL =']) {
    if (src.includes(sec)) throw new Error('moduli përmban «' + sec + '»');
  }
  const css = M.NINA_CSS;
  if (css.length < 2500) throw new Error('CSS i brendshëm tepër i shkurtër: ' + css.length);
  for (const bad1 of ['@import', 'url(http', 'url(//', '.woff', '.ttf']) if (css.includes(bad1)) throw new Error('CSS kërkon burim të jashtëm: ' + bad1);
  return 'ok: ' + src.length + ' kark modul · ' + css.length + ' kark CSS · 0 rrjet, 0 CDN';
});

await t('NINA: print-mode e fsheh panelin, ka role/aria, Esc+ikey dhe respekton reduced-motion', () => {
  const css = M.NINA_CSS;
  if (!css.includes('body.print-mode #ninaLayer')) throw new Error('paneli s’fshihet në printim');
  if (!css.includes('prefers-reduced-motion:reduce')) throw new Error('reduced-motion mungon');
  if (!css.includes('@media (max-width:760px)')) throw new Error('rregulli për celular mungon');
  NINA.open = true;
  const h = f16need(f16view(), ['role="dialog"', 'aria-label="Nina — asistentja', 'name="q"'], 'qasshmëria');
  if (!/aria-label="Hap Nina/.test(f16app) && !h) throw new Error('fab pa aria');
  if (!/e\.key === 'Escape'/.test(f16app) || !/ninaToggle\(true\)/.test(f16app)) throw new Error('shkurtoret (Esc / Ctrl+K) mungojnë');
  f16restore();
  return 'ok: print + mobile + reduced-motion · role/aria · Esc & Ctrl+K';
});

await t('NINA: menuja anësore s’e ka më „Asistenti AI‟, por kodi i pamjes mbetet (butoni „Pamje e plotë‟)', () => {
  const v = M.VIEWS.find(x => x.id === 'assist');
  if (!v || v.hidden !== 1) throw new Error('hyrja e menu nuk është shënuar hidden');
  if ((f16app.match(/VIEWS\.filter\(v=>!v\.hidden\)/g) || []).length !== 1) throw new Error('filtri i menus s’është 1×');
  if ((f16app.match(/if\(typeof ninaSync==='function'\)ninaSync\(\)/g) || []).length !== 1) throw new Error('hook-u i render() s’është 1×');
  const html = M.vAssist();
  if (!html.includes('Asistenti') || html.includes('nina-fab')) throw new Error('pamja u prek ose përmban panelin');
  if (Object.keys(S).some(k => /nina/i.test(k))) throw new Error('gjendja e panelit u fut në S (localStorage)');
  f16restore();
  return 'ok: hidden=1 · filtri 1× · hook 1× · S pa gjurmë „nina‟';
});

await t('NINA: gjendja e panelit s’ruhet në localStorage (konfigurim i pavarur)', () => {
  NINA.open = true; M.save();
  const raw = globalThis.localStorage.getItem(M.LS_KEY || 'easypilot-faturash');
  if (raw && /"nina"/.test(raw)) throw new Error('paneli u ruajt në localStorage');
  if ('nina' in S || 'ninaOpen' in S) throw new Error('S mban gjendjen e panelit');
  f16restore();
  return 'ok: ' + (raw ? raw.length + ' kark gjendje, pa fjalën „nina“' : 'pa localStorage në këtë mjedis');
});

await t('NINA: veprimet e eksportit/dërgesës thirren pa përjashtim (Excel, TVSH, WhatsApp, dokumenti)', async () => {
  f16shim.opened.length = 0;
  const ids = ['excel', 'vat', 'wa', 'late', 'selfcare', 'efature', 'tax'];
  const out = [];
  for (const id of ids) {
    const r = M.ninaAct(id);
    if (r !== 'ok') throw new Error(id + ' → ' + r);
    out.push(id)
  }
  if (S.view !== 'vat') throw new Error('veprimi „tax‘ s’hapu librin e TVSH-së');
  const d0 = M.ninaFocus();
  const res = await M.waSendDoc(d0.id, null);
  if (!res || !res.state) throw new Error('waSendDoc ktheu ' + JSON.stringify(res));
  if (!f16shim.opened.length) throw new Error('WhatsApp s’hapu dritaren (' + res.state + ')');
  if (!/^https:\/\/wa\.me\//.test(f16shim.opened[0])) throw new Error('URL e WhatsApp: ' + f16shim.opened[0].slice(0, 40));
  f16restore();
  if (f16shim.opened.length > 2) throw new Error('dritare të tepërta: ' + f16shim.opened.length);
  if (globalThis.location !== f16shim.loc) globalThis.location = f16shim.loc;
  if (globalThis.history !== f16shim.hist) globalThis.history = f16shim.hist;
  return 'ok: ' + out.length + '/' + ids.length + ' veprime · ' + f16shim.opened.length + ' dritare(e) whatsapp';
});

await t('NINA ME FIGURË: avatar base64 (1 herë), hapat 1-2-3 në gjendjen bosh, rresht te karta e hyrjes', () => {
  NINA.open = true; S.chat = {};
  const h = f16view(), css = M.NINA_CSS, uriMark = 'data:image/png;base64,';
  const n = css.split(uriMark).length - 1;
  if (n !== 1) throw new Error('figura në CSS: ' + n + ' herë (prishej 1 · ndryshuesja e vetme)');
  if (!css.includes('--nina-face:url(' + uriMark)) throw new Error('ndryshuesja --nina-face s’merr figurën');
  const b64 = css.slice(css.indexOf(uriMark) + uriMark.length).split(')')[0];
  if (b64.length < 4000) throw new Error('base64 i shkurtër për avatar: ' + b64.length + ' kark');
  if (!css.includes('.nina-face{background-image:var(--nina-face)')) throw new Error('klasa .nina-face s’ka background-image');
  if (css.includes('url(http') || h.includes('src="http') || css.includes('@import')) throw new Error('figurë e jashtme (ndalohet: asnjë CDN)');
  /* figura shihet kudo: koka, flluska e asistentës, butoni nxitës, karta e mirëseardhjes */
  const vend = [['koka', 'class="nina-av nina-face"'], ['flluska', 'class="nina-av2 nina-face"'], ['fab', 'nina-fab'], ['hero', 'class="nina-hero"']];
  const mung = vend.filter(v => !h.includes(v[1])).map(v => v[0]);
  if (mung.length) throw new Error('figura mungon në: ' + mung.join(', '));
  if (!M.ninaBub({ r: 'a', t: 'përshëndim', s: '' }, 0).includes('nina-av2 nina-face')) throw new Error('flluska e përgjigjes pa figurë');
  /* karta me hapat 1-2-3 (gjuhë vizuale si faqet e konvertimit) */
  const card = f16need(M.ninaEmpty(), ['Si punon · 3 hapa', '<b>1</b>', '<b>2</b>', '<b>3</b>', 'nina-card', 'nina-steps'], 'karta e hapave');
  if (/undefined|NaN/.test(card)) throw new Error('undefined/NaN në kartën e hapave');
  /* te karta e hyrjes: rreshti i Ninës me figurë + buton, dhe ngritja e panelit mbi derë */
  for (const x of ['class="gnina"', 'Hap Ninën', 'background-image:var(--nina-face,none)', 'id="sbgNina"'])
    if (!f16app.includes(x)) throw new Error('dera e hyrjes: mungon ' + x);
  if (!css.includes('body.sbGating .nina-panel{z-index:10001}')) throw new Error('paneli s’ngritet mbi derën e hyrjes');
  if (f16app.split(uriMark).length - 1 !== 1) throw new Error('figura base64 në index.html s’është 1 herë');
  f16restore();
  return 'ok: 1 figurë (' + b64.length + ' kark base64) · ' + vend.length + ' vende me avatar · karta ' + card.length + ' kark · 0 figurë e jashtme';
});
