/* ═══════════════ §13 NINA · asistentja në cepin e poshtëm (sjellje si Nina e Nitro) ═══════════════
   Paneli noton mbi ç'do pamje: koka me avatar + status „online‟, biseda me flluska, tregues
   „Nina po shkruan…‟, rresht butonash VEPRIMESH (që ekzekutohen në app, jo udhëzime me numra),
   fusha e shkrimit me diktim nga mikrofoni, dhe kopja/riprovimi i përgjigjes.
   Të dhënat vijne nga e njëjta shtresë semantike (answerEx/lateAnswer) dhe zëri nga §11 —
   pa rrjet, pa CDN, pa çelësa. Gjendja e panelit nuk ruhet në localStorage (pavarësia e
   konfigurimit): rifreskimi i faqes e hap panelin mbyllur, biseda në S.chat mbetet.          */

const NINA = { name: 'Nina', open: false, busy: false, greeted: false, delay: 380, timer: null, key: null,
  lang: 'sq', live: false, rec: null, heard: '' };
/* ───────── §16 · BISEDË E VËRTETË dygjuhëshe (shqip ↔ English), pa pyetje-sugjerime ─────────
   Përdoruesi FOL (🎙 / mikrofoni) ose SHKRUAN; Nina kupton qëllimin, përgjigjet me zë dhe
   EKZEKUTON në aplikim (printim modeli, pagesë, WhatsApp, eksport…). Rreshti i vetëm i
   poshtëm është fusha e shkrimit — asnjë pullë pyetjesh të paracaktuara. Gjuha ndjehet nga
   mesazhi (sq/en) dhe ndryshohet me butonin SQ/EN; diktimi dhe leximi përdorin Web Speech API
   të shfletuesit (sq-AL / en-US), pa rrjet të brendshëm, pa çelësa, pa CDN.               */
const NINA_UI = {
  sq: {
    greet: q => 'Përshëndetje! Unë jam <b>Nina</b>. Lexoj <b>' + q.n + '</b> dokumente për <b>' + esc(q.scope) + '</b>'
      + (q.doc ? ', në fokus: fatura <b>' + esc(q.doc) + '</b>' + (q.who ? ' · ' + esc(q.who) : '') : '')
      + '. Fol me 🎙 ose shkruaj — unë e ekzekutoj.',
    online: 'online', typing: 'po shkruan…', listening: 'dëgjoj…', docs: 'dokumente',
    send: 'Dërgo', ask: 'Pyet ose urdhëro Nina…', card: 'Si punon · 3 hapa',
    steps: [['Pyet', 'shtyp 🎙 dhe fol (ose shkruaj) — p.sh. „sa fatura presin pagesë‟.'],
      ['Numrat janë të njëjtë', 'përgjigja lexohet nga e njëjta shtresë që ushqen tabelat; flluska ka kopjo / lexo / ripro.'],
      ['Vepro', 'urdhërat ekzekutohen: printimi i modelit, pagesa, WhatsApp, Excel, deklarata.']],
    msgs: 'mesazhe', privacy: 'të dhënat s’dalen nga pajisja', focus: 'fokusi',
    micNo: 'Ky shfletues s’ka Web Speech API — shkruaj pyetjen.',
    micErr: 'Mikrofoni u refuzua ose s’kapti asgjë.',
    liveOn: g => 'Nina dëgjon (' + g + ') — fol dhe unë ekzekutoj.', liveOff: 'Nina s’dëgjon më.',
    langTo: 'Gjuha e bisedës: English', heard: 'Dëgjoj…', ran: v => 'U ekzekutua: ' + v + '.',
    speakBtn: 'Lexo me zë', stopBtn: 'Ndalo', copyBtn: 'kopjo', retryBtn: 'ripro',
    fallback: 'Numrat vijnë nga e njëjta të dhënë; raporti shfaqet në shqip.'
  },
  en: {
    greet: q => 'Hello! I’m <b>Nina</b>. I read <b>' + q.n + '</b> documents for <b>' + esc(q.scope) + '</b>'
      + (q.doc ? ', in focus: invoice <b>' + esc(q.doc) + '</b>' + (q.who ? ' · ' + esc(q.who) : '') : '')
      + '. Speak with 🎙 or type — I run it in the app.',
    online: 'online', typing: 'typing…', listening: 'listening…', docs: 'documents',
    send: 'Send', ask: 'Ask or tell Nina…', card: 'How it works · 3 steps',
    steps: [['Ask', 'press 🎙 and speak (or type) — e.g. “how many invoices are waiting to be paid”.'],
      ['Same numbers', 'the answer is read from the layer that feeds the tables; each bubble has copy / read / retry.'],
      ['Act', 'commands run for real: model print, mark paid, WhatsApp, Excel, VAT return.']],
    msgs: 'messages', privacy: 'your data never leaves this device', focus: 'focus',
    micNo: 'This browser has no Web Speech API — type your question.',
    micErr: 'Microphone was refused or heard nothing.',
    liveOn: g => 'Nina is listening (' + g + ') — speak and I’ll run it.', liveOff: 'Nina stopped listening.',
    langTo: 'Conversation language: shqip', heard: 'Listening…', ran: v => 'Done: ' + v + '.',
    speakBtn: 'read aloud', stopBtn: 'stop', copyBtn: 'copy', retryBtn: 'retry',
    fallback: 'Numbers come from the same data; the wording of this report stays in Albanian — try “overdue invoices”, “VAT due”, “top clients”, “compare months”.'
  }
};
const ninaT = () => NINA_UI[NINA.lang] || NINA_UI.sq;
const NINA_ACTIONS_EN = {
  late: ['Overdue invoices', 'opens the first invoice past its payment deadline'],
  selfcare: ['DPT self-invoice', 'prints official model 1 (two QR, SELLER/BUYER, TOTAL ALL)'],
  efature: ['E-invoice (platform)', 'prints official model 2 (Central Platform, EN 16931)'],
  excel: ['Excel / CSV', 'exports the filtered invoices as CSV with BOM'],
  vat: ['VAT ledger', 'exports the VAT ledger for the filtered month'],
  wa: ['Send WhatsApp', 'opens WhatsApp with the fiscal text of the invoice'],
  paid: ['Mark as paid', 'closes the payment of the focused invoice (audited)'],
  tax: ['Monthly VAT return', 'VAT summary and the filing deadline (by the 10th)'],
  tenant: ['Switch company', 'moves to the next company (every number is recomputed)'],
  activity: ['Switch activity', 'moves to the next activity of the company'],
  panel: ['Full view', 'opens the dedicated assistant view (with the executed SQL)'],
  clear: ['Clear chat', 'forgets the chat thread; invoice data is untouched']
};
/* qëllimet urdhëruese: tekst → veprim i vërtetë (të dyja gjuhët) */
const NINA_CMDS = [
  [/\b(vet[eë]faturim|self-?invoice|selfcare|dpt)\b/i, 'selfcare'],
  [/\b(fature? elektronike|e-?invoice|platforma|qendrore)\b/i, 'efature'],
  [/\b(print|printo)\b/i, 'efature'],
  [/\b(whatsapp|d[eë]rgo|send)\b/i, 'wa'],
  [/\b(mark (as )?paid|sh[eë]no (e )?paguar|paid)\b/i, 'paid'],
  [/\b(excel|csv|export|eksporto)\b/i, 'excel'],
  [/\b(vat (ledger|book)|libri i tvsh)\b/i, 'vat'],
  [/\b(vat return|declaration|deklarata)\b/i, 'tax'],
  [/\b(company|kompanin|tenant)\b/i, 'tenant'],
  [/\b(clear|pastro)\b/i, 'clear']
];
function ninaCmd(q) {
  const s0 = String(q == null ? '' : q);
  for (let i = 0; i < NINA_CMDS.length; i++) if (NINA_CMDS[i][0].test(s0)) return NINA_CMDS[i][1];
  return '';
}
const NINA_EN_RE = /\b(invoice|invoices|vat|tax|paid|unpaid|overdue|customer|client|sales|purchase|stock|month|total|report|declaration|compare|revenue|profit|amount|company|ledger|export|print|send|clear|how many|how much)\b/i;
const NINA_SQ_RE = /(fatur|tvsh|paguar|vones|klient|shitje|blerje|stok|muaj|raport|deklarata|krahaso|për|është|sa |cil)/i;
/* gjuha zgjidhet nga mesazhi; pa tregues të qartë mbetet gjuha e panelit */
function ninaLangOf(q) {
  const s0 = String(q == null ? '' : q);
  if (NINA_SQ_RE.test(s0) || /[ëç]/.test(s0)) return 'sq';
  if (NINA_EN_RE.test(s0)) return 'en';
  return NINA.lang;
}
/* motorri semantik ushqehet me çelësa shqip — anglishtja përkthehet fjalë për fjalë para thirrjes */
const NINA_PIVOT = [
  [/\boverdue\b|\blate\b/gi, 'me vonesë'], [/\bunpaid\b/gi, 'të papaguara'], [/\bpaid\b/gi, 'paguar'],
  [/\binvoices?\b/gi, 'fatura'], [/\bvat\b|\btax\b/gi, 'TVSH'], [/\bhow many\b|\bhow much\b/gi, 'sa'],
  [/\bthis month\b/gi, 'këtë muaj'], [/\bnext month\b/gi, 'muajin tjetër'], [/\blast month\b/gi, 'muajin e kaluar'],
  [/\bcustomers?\b|\bclients?\b/gi, 'klientët'], [/\bsales\b/gi, 'shitjet'], [/\bpurchases?\b/gi, 'blerjet'],
  [/\bstock\b/gi, 'stoku'], [/\breport\b/gi, 'raporti'], [/\bdeclaration\b|\bvat return\b/gi, 'deklarata mujore'],
  [/\bcompare\b/gi, 'krahaso'], [/\btop\b/gi, 'më të mëdha'], [/\brevenue\b/gi, 'të ardhurat'],
  [/\bprofit\b/gi, 'fitimi'], [/\bamount\b|\bdue\b/gi, 'vlera'], [/\bcompany\b/gi, 'kompania'],
  [/\bledger\b/gi, 'libri'], [/\bexport\b/gi, 'eksporto'], [/\bprint\b/gi, 'printo'], [/\bper month\b/gi, 'për muaj']
];
function ninaPivot(q) {
  let s0 = String(q == null ? '' : q);
  for (let i = 0; i < NINA_PIVOT.length; i++) s0 = s0.replace(NINA_PIVOT[i][0], NINA_PIVOT[i][1]);
  return s0;
}
/* përgjigjet tona përmbajnë etiketat e app-it (bashkësi e mbyllur) → përkthenjmë në anglisht */
const NINA_GLOSS = [
  ['Fatura me vonesë', 'Overdue invoices'], ['fatura me vonesë', 'overdue invoices'],
  ['Faturat me vonesë', 'Overdue invoices'], ['Sa fatura presin pagesë', 'How many invoices are awaiting payment'],
  ['këtë muaj', 'this month'], ['muajin e kaluar', 'last month'], ['muajin tjetër', 'next month'],
  ['për t’u paguar', 'to be paid'], ['për t’u dërguar', 'to be sent'], ['të papaguara', 'unpaid'], ['të paguara', 'paid'],
  ['gjithsej', 'total'], ['Gjithsej', 'Total'], ['vlera e hapur', 'open value'], ['vlera', 'value'],
  ['numri i faturës', 'invoice number'], ['fatura', 'invoice'], ['Fatura', 'Invoice'], ['klienti', 'client'],
  ['klientët', 'clients'], ['furnitori', 'supplier'], ['shitjet', 'sales'], ['blerjet', 'purchases'],
  ['stoku', 'stock'], ['deklarata', 'declaration'], ['raporti', 'report'], ['krahaso', 'compare'],
  ['sasia', 'qty'], ['data', 'date'], ['afati', 'deadline'], ['pagesa', 'payment'], ['banka', 'bank'],
  ['shënim', 'note'], ['vetëfaturim', 'self-invoice'], ['faturë elektronike', 'e-invoice'],
  ['platforma qendrore', 'central platform'], ['modeli', 'model'], ['dokumente', 'documents'],
  ['mesazhe', 'messages'], ['fokusi', 'focus'], ['dëgjoj', 'listening'], ['po shkruan', 'typing'],
  ['printo', 'print'], ['eksporto', 'export'], ['dërgo', 'send'], ['pastro', 'clear'], ['rishiko', 'retry']
];
/* Fjalorth i kufizuar: zëvendëson vetëm fjalë/ndarje të plota (kufij me shkronjë ose hapësirë),
   që trajtat shqipe (Faturat, faturën, afatit…) të mos thyhen nga nënvargjet. */
function ninaGl(html) {
  if (NINA.lang !== 'en') return String(html == null ? '' : html);
  let s0 = String(html == null ? '' : html);
  for (let i = 0; i < NINA_GLOSS.length; i++) {
    const from = NINA_GLOSS[i][0], to = NINA_GLOSS[i][1];
    let re;
    try { re = new RegExp('(^|[^\\p{L}])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\p{L})', 'giu') }
    catch (e) { continue }
    s0 = s0.replace(re, '$1' + to);
  }
  return s0;
}
const ninaRecLang = () => (NINA.lang === 'en' ? 'en-US' : 'sq-AL');
function ninaRecCtor() {
  try { return typeof SpeechRecognition !== 'undefined' ? SpeechRecognition : (typeof webkitSpeechRecognition !== 'undefined' ? webkitSpeechRecognition : null) }
  catch (e) { return null }
}
/* leximi me zë i përgjigjes, në gjuhën e bisedës (zë sq-AL / en-US i pajisjes) */
function ninaSpeak(text, lang) {
  const txt = String(text == null ? '' : text).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!txt) return { state: 'empty', text: '' };
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return { state: 'unsupported', text: txt };
  const want = lang || ninaRecLang();
  let v = null;
  try {
    const all = speechSynthesis.getVoices() || [];
    v = all.filter(x => new RegExp('^' + want.slice(0, 2) + '(-|_|$)', 'i').test(String(x.lang || '')))[0]
      || all.filter(x => /^en(-|_|$)/i.test(String(x.lang || '')))[0] || null;
  } catch (e) { v = null }
  const c = (typeof voiceCfg === 'function') ? voiceCfg() : { rate: 1, pitch: 1, vol: 1 };
  try { speechSynthesis.cancel() } catch (e) { }
  let u;
  try { u = new SpeechSynthesisUtterance(txt) } catch (e) { return { state: 'error', text: txt } }
  u.lang = (v && v.lang) || want; u.rate = +c.rate || 1.06; u.pitch = +c.pitch || 1; u.volume = c.vol == null ? 1 : +c.vol;
  if (v) u.voice = v;
  try { speechSynthesis.speak(u) } catch (e) { return { state: 'error', text: txt } }
  return { state: 'spoken', text: txt, lang: u.lang, voice: v ? String(v.name) : 'default', chars: txt.length };
}
function ninaStopSpeak() { try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { } return true }
/* dëgjimi: një rresht nga mikrofoni → dërgohet te motorri; në „live‟ rifill pas përgjigjes */
function ninaListen() {
  const RC = ninaRecCtor();
  if (!RC) { toast('Nina: ' + ninaT().micNo); if (NINA.live) { NINA.live = false; ninaPaint() } return null }
  if (NINA.rec) { try { NINA.rec.abort() } catch (e) { } NINA.rec = null }
  let rec;
  try { rec = new RC() } catch (e) { toast('Nina: ' + ninaT().micErr); return null }
  const inp = typeof document !== 'undefined' && document.getElementById ? document.getElementById('ninaInput') : null;
  let acc = '';
  rec.lang = ninaRecLang(); rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  NINA.rec = rec; NINA.heard = '';
  if (inp) inp.placeholder = ninaT().heard;
  rec.onresult = e => {
    for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r && r[0]) acc = String(r[0].transcript || '') }
    NINA.heard = acc; if (inp) inp.value = acc;
  };
  rec.onend = () => {
    NINA.rec = null;
    const q = String(NINA.heard || (inp && inp.value) || '').trim();
    if (inp) { inp.placeholder = ninaT().ask; inp.value = '' }
    if (q) ninaAsk(q);
    else if (!NINA.live) ninaPaint();
  };
  rec.onerror = () => { NINA.rec = null; NINA.live = false; if (inp) inp.placeholder = ninaT().ask; toast('Nina: ' + ninaT().micErr); ninaPaint() };
  try { rec.start() } catch (e) { NINA.rec = null; toast('Nina: ' + ninaT().micErr); return null }
  ninaPaint();
  return rec;
}
function ninaStopListen() {
  NINA.live = false;
  if (NINA.rec) { try { NINA.rec.stop() } catch (e) { } NINA.rec = null }
  ninaPaint();
  return NINA.live;
}
function ninaLiveToggle() {
  if (!NINA.live) NINA.open = true;
  NINA.live = !NINA.live;
  if (!NINA.live) { ninaStopListen(); toast('Nina: ' + ninaT().liveOff); return false }
  if (!ninaRecCtor()) { NINA.live = false; toast('Nina: ' + ninaT().micNo); ninaPaint(); return false }
  toast('Nina: ' + ninaT().liveOn(ninaRecLang()));
  ninaListen();
  return true;
}
function ninaLangSet(l) {
  NINA.lang = (l === 'en' ? 'en' : 'sq');
  if (NINA.live) { try { if (NINA.rec) NINA.rec.abort() } catch (e) { } NINA.rec = null; ninaListen() }
  ninaPaint();
  return NINA.lang;
}
function ninaLangToggle() { return ninaLangSet(NINA.lang === 'en' ? 'sq' : 'en') }
/* pas përgjigjes: lexo me zë (në gjuhën e bisedës) dhe, në live, kthehu të dëgjosh */
function ninaAfterReply(k) {
  const th = ((S.chat || {})[k]) || [];
  const last = th.length ? th[th.length - 1] : null;
  let r = { state: 'off' };
  if (last && last.r === 'a' && (NINA.live || (typeof voiceCfg === 'function' && voiceCfg().on))) {
    r = ninaSpeak(last.s || last.t, NINA.lang === 'en' ? 'en-US' : 'sq-AL');
  }
  if (NINA.live) {
    const again = () => { if (NINA.live && !NINA.busy && !NINA.rec) ninaListen() };
    if (typeof setTimeout === 'function') setTimeout(again, 420); else again();
  }
  return r;
}
const NINA_CSS = `
#ninaLayer{position:fixed;right:18px;bottom:18px;z-index:70;font:inherit}
.nina-fab{display:flex;align-items:center;gap:9px;border:1px solid rgba(255,255,255,.5);cursor:pointer;
  padding:7px 14px 7px 7px;border-radius:999px;color:#fff;background:linear-gradient(135deg,var(--accent),var(--accent2));
  box-shadow:0 14px 34px rgba(15,118,110,.34);font-weight:700;font-size:13.5px}
.nina-fab:hover{transform:translateY(-1px)}
.nina-av{width:30px;height:30px;border-radius:50%;background:#fff;color:var(--accent);display:grid;place-items:center;
  font-weight:800;font-size:15px;position:relative;flex:none}
.nina-av::after{content:'';position:absolute;right:-1px;bottom:-1px;width:9px;height:9px;border-radius:50%;background:#22c55e;border:2px solid #fff}
.nina-panel{position:fixed;right:18px;bottom:18px;z-index:71;width:392px;max-width:calc(100vw - 28px);
  max-height:min(78vh,660px);display:none;flex-direction:column;overflow:hidden;background:#fff;
  border:1px solid var(--line);border-radius:16px;box-shadow:0 26px 70px rgba(16,24,40,.26);animation:ninaIn .16s ease-out}
#ninaLayer.open .nina-panel{display:flex}
#ninaLayer.open .nina-fab{display:none}
@keyframes ninaIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.nina-head{display:flex;align-items:center;gap:10px;padding:11px 12px;color:#fff;background:linear-gradient(135deg,#0d6d66,#14b8a6)}
.nina-head .nina-nm{font-weight:800;font-size:14px;letter-spacing:.1px}
.nina-head .nina-sub{font-size:11px;opacity:.9;margin-top:1px}
.nina-acts{margin-left:auto;display:flex;gap:6px}
.nina-acts button{border:1px solid rgba(255,255,255,.42);background:rgba(255,255,255,.14);color:#fff;border-radius:8px;
  font-size:12px;padding:4px 9px;cursor:pointer}
.nina-acts button:hover{background:rgba(255,255,255,.26)}
.nina-live{display:inline-flex;align-items:center;gap:5px}
.nina-live b{width:7px;height:7px;border-radius:50%;background:#bbf7d0;display:inline-block;box-shadow:0 0 0 3px rgba(187,247,208,.28)}
.nina-body{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px;background:#f8fafc}
.nina-row{display:flex;gap:7px;align-items:flex-end}
.nina-row.me{flex-direction:row-reverse}
.nina-bub{max-width:80%;padding:9px 11px;border-radius:13px;font-size:13px;line-height:1.5;background:#fff;border:1px solid var(--line);box-shadow:0 1px 2px rgba(16,24,40,.05)}
.nina-row.me .nina-bub{background:var(--accent);color:#fff;border-color:transparent}
.nina-bub table{font-size:11.5px;margin:6px 0}
.nina-bub th,.nina-bub td{padding:3px 6px}
.nina-bub details{margin-top:6px}
.nina-bub summary{cursor:pointer;font-size:11px;color:var(--muted)}
.nina-bub pre{max-height:170px;font-size:10.5px;overflow:auto;margin:6px 0 0}
.nina-mini{display:flex;gap:6px;margin-top:6px}
.nina-mini button{border:1px solid var(--line);background:#fff;color:var(--muted);border-radius:7px;font-size:11px;padding:2px 7px;cursor:pointer}
.nina-mini button:hover{border-color:var(--accent);color:var(--accent)}
.nina-av2{width:24px;height:24px;border-radius:50%;flex:none;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:12px;font-weight:800}
.nina-face{background-image:var(--nina-face);background-size:cover;background-position:center 24%;background-repeat:no-repeat}
:root{--nina-face:url(data:image/png;base64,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)}
.nina-head .nina-av.nina-face{width:40px;height:40px;font-size:0;box-shadow:0 0 0 2px rgba(255,255,255,.55)}
.nina-fab .nina-av.nina-face{width:32px;height:32px;font-size:0}
.nina-av2.nina-face{width:28px;height:28px;font-size:0;background-color:#f0fdfa}
body.sbGating #ninaLayer{z-index:10000}
body.sbGating .nina-panel{z-index:10001}
.nina-card{border:1px solid var(--line);border-radius:12px;background:#fff;padding:9px 10px 10px;box-shadow:0 1px 2px rgba(16,24,40,.04)}
.nina-card h4{margin:0 0 7px;font-size:10.6px;letter-spacing:.34px;color:var(--muted);text-transform:uppercase;font-weight:800}
.nina-steps{display:flex;flex-direction:column;gap:6px}
.nina-steps div{display:flex;gap:8px;align-items:flex-start;font-size:12.3px;line-height:1.45}
.nina-steps b{flex:none;width:19px;height:19px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:11px;font-weight:800}
.nina-steps span b{background:none;color:var(--ink);font-size:12.3px;width:auto;height:auto;display:inline;font-weight:700}
.nina-hero{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.nina-hero i{flex:none;width:46px;height:46px;border-radius:50%;background-image:var(--nina-face);background-size:cover;background-position:center 24%;box-shadow:0 6px 16px rgba(15,118,110,.24)}
.nina-hero p{margin:0;font-size:12px;color:var(--muted)}
.nina-typing{display:inline-flex;gap:4px;align-items:center}
.nina-typing i{width:6px;height:6px;border-radius:50%;background:var(--accent2);display:inline-block;animation:ninaBlink 1.1s infinite}
.nina-typing i:nth-child(2){animation-delay:.18s}
.nina-typing i:nth-child(3){animation-delay:.36s}
@keyframes ninaBlink{0%,80%,100%{opacity:.28;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}
.nina-acts button.on{background:#fff;color:#0d6d66;border-color:#fff;font-weight:800}
.nina-acts button.lg{letter-spacing:.06em;font-weight:800}
.nina-bar button.on{background:var(--accent);color:#fff;border-color:transparent;font-weight:800}
.nina-bar{display:flex;gap:7px;padding:10px 12px;border-top:1px solid var(--line);background:#fff}
.nina-bar input{flex:1;min-width:0;border:1px solid var(--line);border-radius:9px;padding:9px 11px;font-size:13px;font-family:inherit;font-weight:400}
.nina-bar input:focus{outline:2px solid rgba(20,184,166,.28);border-color:var(--accent2)}
.nina-bar button{border:1px solid var(--line);background:#fff;border-radius:9px;padding:0 11px;font-size:13px;cursor:pointer}
.nina-bar button.go{background:var(--accent);border-color:transparent;color:#fff;font-weight:700}
.nina-foot{display:flex;align-items:center;gap:8px;padding:7px 12px 9px;font-size:10.5px;color:var(--muted);background:#fff;border-top:1px solid var(--line)}
.nina-foot .ok{color:var(--ok);font-weight:700}
.nina-quick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:9px 12px;background:#fff;border-top:1px solid var(--line)}
.nina-quick button{display:flex;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;border-radius:10px;padding:7px 9px;font-size:12px;cursor:pointer;text-align:left;color:var(--ink)}
.nina-quick button:hover{border-color:var(--accent);background:#f0fdfa}
.nina-quick span{font-size:14px}
@media (max-width:760px){#ninaLayer,.nina-panel{left:10px;right:10px;width:auto}#ninaLayer{bottom:10px}.nina-panel{max-height:84vh}.nina-quick{grid-template-columns:1fr 1fr}}
body.print-mode #ninaLayer,body.print-mode .nina-panel{display:none!important}
@media (prefers-reduced-motion:reduce){.nina-panel{animation:none}.nina-typing i{animation:none}}
`;
const NINA_ACTIONS = [
  { id: 'late', ic: '🧾', t: 'Fatura me vonesë', tip: 'hap faturën e parë që ka kaluar afatin e pagesës', run: () => { const d = ninaLate(); if (!d) { toast('Nina: asnjë faturë me pagesë të vonuar në këtë filtrim.'); return } openDocRef(d.id) } },
  { id: 'selfcare', ic: '🖨', t: 'Vetëfaturim DPT', tip: 'hap fletën e printimit me modelin zyrtar 1 (Self Care: dy QR, SHITËSI/BLERËSI, TOTALI ALL)', run: () => ninaPdf('selfcare') },
  { id: 'efature', ic: '📄', t: 'Faturë elektronike', tip: 'hap fletën e printimit me modelin zyrtar 2 (Platforma Qendrore, EN 16931)', run: () => ninaPdf('efature') },
  { id: 'excel', ic: '📊', t: 'Excel / CSV', tip: 'eksporto faturat e filtruara si CSV me BOM (hapet në Excel)', run: () => exportCSV() },
  { id: 'vat', ic: '🧮', t: 'Libri i TVSH-së', tip: 'eksporto librin e TVSH-së për muajin e filtruar', run: () => exportVATCSV() },
  { id: 'wa', ic: '📲', t: 'Dërgo WhatsApp', tip: 'hap WhatsApp me dokumentin fiskal të faturës në fokus', run: () => { const d = ninaFocus(); if (!d) { toast('Nina: nuk ka faturë në fokus.'); return } waSendDoc(d.id, null) } },
  { id: 'paid', ic: '✅', t: 'Shëno e paguar', tip: 'mbyll pagesën e faturës në fokus (me auditim)', run: () => { const d = ninaFocus(); if (!d) { toast('Nina: nuk ka faturë në fokus.'); return } markPaid(d.id) } },
  { id: 'tax', ic: '🏛', t: 'Deklarata mujore', tip: 'përmbledhja e TVSH-së dhe afati i deklarimit (deri më 10)', run: () => { go('vat'); ninaAskNow('Sa TVSH kam për të paguar këtë muaj?') } },
  { id: 'tenant', ic: '🏢', t: 'Ndrysho kompaninë', tip: 'kalo te kompania tjetër (ose te grupi) — ripërllogarret çdo numër', run: () => ninaNextCompany() },
  { id: 'activity', ic: '🎯', t: 'Ndrysho aktivitetin', tip: 'kalo te aktiviteti tjetër i kompanisë', run: () => ninaNextActivity() },
  { id: 'panel', ic: '⤢', t: 'Pamja e plotë', tip: 'hap pamjen e dedikuar të asistentit (me SQL-in e ekzekutuar)', run: () => go('assist') },
  { id: 'clear', ic: '🧹', t: 'Pastro bisedën', tip: 'fshihet fiksimi i bisedës; të dhënat e faturave nuk preken', run: () => { S.chat[ninaKey()] = []; NINA.greeted = false; save(); render() } }
];
/* §16: asnjë pyetje e sugjeruar në panel. Lista mbetet (bosh) që funksionet e vjetra
   të thërrasin të njëjtin simbol, por Nina nuk i shfaq më si pulla. */
const NINA_STARTERS = [];

function ninaKey() { return chatKey() }
function ninaThread() { S.chat = S.chat || {}; return S.chat[ninaKey()] || [] }
function ninaLate() {
  const ds = scopeDocs({});
  return ds.filter(d => d.kind === 'sale' && d.pay_deadline && d.pay_deadline < TODAY && !d.paid)
    .sort((a, b) => a.pay_deadline < b.pay_deadline ? -1 : 1)[0] || null;
}
function ninaFocus() {
  const late = ninaLate(); if (late) return late;
  const open = scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid).sort((a, b) => a.date < b.date ? 1 : -1);
  return open[0] || null;
}
function ninaContext() {
  const f = ninaFocus();
  const scope = S.companyId === 'all' ? (typeof sbScopeLabel === 'function' ? sbScopeLabel() : 'Grupi (konsoliduar)') : co(S.companyId).name;
  return { scope: scope, n: scopeDocs({}).length, doc: f ? (f.inv_num || f.id) : null, who: f ? (f.party_name || f.supplier || '') : '' };
}
function ninaNextCompany() {
  const list = ['all'].concat(COMPANIES.map(c => c.id));
  const i = list.indexOf(S.companyId);
  setCompany(list[(i + 1) % list.length]);
  toast('Nina: kaloi te ' + (S.companyId === 'all' ? 'grupi (konsoliduar)' : co(S.companyId).name));
}
function ninaNextActivity() {
  const acts = ACTIVITIES.filter(a => S.companyId === 'all' || a.company_id === S.companyId);
  const list = ['all'].concat(acts.map(a => a.id));
  const i = list.indexOf(S.activityId);
  setActivity(list[(i + 1) % list.length]);
  toast('Nina: aktiviteti ' + (S.activityId === 'all' ? 'të gjitha' : act(S.activityId).name));
}
function ninaPdf(model) {
  const d = ninaFocus();
  if (!d) { toast('Nina: ' + (NINA.lang === 'en' ? 'pick an invoice in the Invoices view first.' : 'zgjidh një faturë (pamja Faturat) pastaj printoni.')); return }
  if (typeof fiskPrint === 'function') return fiskPrint(d.id, model);
  return fiskPdf(d.id, model)
}

/* Përgjigjet në anglisht ndërtohen nga TË NJËJTATË të dhëna (lateList/sums/scopeDocs) —
   s'është përkthim fjalë-për-fjalë i tekstit shqip, prandaj s'ka trajta të thyera. Kur pyetja
   nuk përputhet me asnjë model, përgjigja shqip mbetet (pa e gjymtuar). */
const ninaNum = v => (Math.round((Number(v) || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ninaInt = v => (Number(v) || 0).toLocaleString('en-US');
const NINA_EN_MONTHS = { january: '2026-01', february: '2026-02', march: '2026-03', april: '2026-04', may: '2026-05', june: '2026-06', july: '2026-07', august: '2026-08', september: '2026-09', october: '2026-10', november: '2026-11', december: '2026-12' };
function ninaAskEn(q) {
  const k = String(q == null ? '' : q).toLowerCase();
  const has = re => re.test(k);
  try {
    if (has(/\b(overdue|late|unpaid|not\s+paid|awaiting|to\s+be\s+paid|open)\b/) || (has(/\bhow\s+many\b/) && has(/\binvoice|bill/))) {
      const L = lateList(q);
      return '<b>Invoices awaiting payment</b> — ' + esc(L.cons ? 'Group (consolidated)' : (co(L.aid === 'all' ? S.companyId : L.aid).name || 'current activity')) + (L.month ? ', ' + L.month : '') + '<br>'
        + ninaInt(L.open.length) + ' unpaid sales invoices, total <b>ALL ' + ninaNum(L.sum(L.open)) + '</b>.<br>'
        + 'Of these <b>' + ninaInt(L.late.length) + '</b> are past the payment deadline (ALL ' + ninaNum(L.sum(L.late)) + '), '
        + ninaInt(L.open.length - L.late.length) + ' still within term; ' + ninaInt(L.paid.length) + ' are paid in the period.'
        + (L.list.length ? '<table><tr><th>Invoice</th><th>Client</th><th>Due</th><th class="num">Total</th></tr>'
          + L.list.slice(0, 6).map(d => '<tr><td>' + esc(d.inv_num || d.id) + '</td><td>' + esc(palName(d) || '—')
            + '</td><td>' + esc(d.pay_deadline || '—') + '</td><td class="num">' + ninaNum(d.total) + '</td></tr>').join('') + '</table>' : '')
        + (L.weOwe.length ? '<div class="mini muted">We owe ' + ninaInt(L.weOwe.length) + ' supplier invoice(s) past due — ALL ' + ninaNum(L.sum(L.weOwe)) + '.</div>' : '');
    }
    if (has(/\b(vat|value\s+added\s+tax|tax(es)?\s+(due|payable))\b/)) {
      const sm = sums(scopeDocs({}), S.companyId === 'all');
      const net = (sm.vat_out || 0) - (sm.vat_in || 0);
      return '<b>VAT for the filtered period</b><br>Output VAT (on sales): ALL ' + ninaNum(sm.vat_out)
        + ' · input VAT (on purchases): ALL ' + ninaNum(sm.vat_in)
        + '<br>Net payable: <b>ALL ' + ninaNum(Math.max(0, net)) + '</b>' + (net < 0 ? ' (carried forward: ALL ' + ninaNum(-net) + ')' : '')
        + '.<div class="mini muted">The monthly return is filed by the 10th of the following month; open the VAT ledger for the line-by-line list.</div>';
    }
    if (has(/\b(top|largest|biggest|best)\b/) && has(/\b(customs?|customers?|clients?|buyers?)\b/)) {
      const m = new Map();
      for (const d of scopeDocs({})) {
        if (d.kind !== 'sale' || d.status === 'rejected') continue;
        const nm = palName(d) || '—';
        const e = m.get(nm) || { n: 0, v: 0, open: 0 };
        e.n++; e.v += (d.total || 0); if (!d.paid) e.open += (d.total || 0);
        m.set(nm, e);
      }
      const rows = [...m.entries()].sort((a, b) => b[1].v - a[1].v).slice(0, 5);
      if (!rows.length) return '';
      return '<b>Top clients</b> in the filtered period<table><tr><th>#</th><th>Client</th><th class="num">Invoices</th><th class="num">Value</th><th class="num">Unpaid</th></tr>'
        + rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r[0]) + '</td><td class="num">' + r[1].n
          + '</td><td class="num">' + ninaNum(r[1].v) + '</td><td class="num">' + ninaNum(r[1].open) + '</td></tr>').join('') + '</table>';
    }
    if (has(/\b(compare|versus|vs\.?|growth|change)\b/) && has(/\b(months?|20\d\d)\b/) || has(/\b(this|last|previous)\s+month\b/)) {
      const now = new Date(), prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const mKey = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
      let a = mKey(now), bq = k.match(/(january|february|march|april|may|june|july|august|september|october|november|december)/);
      let bb = bq ? NINA_EN_MONTHS[bq[1]] : mKey(prev);
      if (has(/\blast month|previous month/) && !bq) { const t = mKey(now); a = bb; bb = t }
      const sa = sums(scopeDocs({ month: a }), S.companyId === 'all'), sb = sums(scopeDocs({ month: bb }), S.companyId === 'all');
      const dd = sa.sales - sb.sales, pc = sb.sales ? (dd / sb.sales * 100) : 0;
      return '<b>' + a + ' vs ' + bb + '</b><br>Sales: ALL ' + ninaNum(sa.sales) + ' (was ALL ' + ninaNum(sb.sales) + ') → <b>'
        + (dd >= 0 ? '+' : '') + ninaNum(dd) + '</b> (' + (pc >= 0 ? '+' : '') + pc.toFixed(1) + ' %)'
        + '<br>Purchases: ALL ' + ninaNum(sa.purchases) + ' vs ALL ' + ninaNum(sb.purchases)
        + '<br>Documents: ' + sa.n + ' vs ' + sb.n + '.';
    }
    if (has(/\b(how\s+many|how\s+much|what.s\s+the\s+total|total|summar\w*|status|overview)\b/)) {
      const sm = sums(scopeDocs({}), S.companyId === 'all');
      const unpaid = scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid);
      return '<b>' + ninaInt(sm.n) + ' documents</b> in the current filter'
        + (sm.ic ? ' (' + ninaInt(sm.ic) + ' internal, consolidated out)' : '') + '<br>'
        + 'Sales ALL ' + ninaNum(sm.sales) + ' · purchases ALL ' + ninaNum(sm.purchases) + ' · expenses ALL ' + ninaNum(sm.expenses)
        + '<br>Unpaid sales: ' + ninaInt(unpaid.length) + ' · ALL ' + ninaNum(unpaid.reduce((t, d) => t + (d.total || 0), 0));
    }
  } catch (e) { return '' }
  return '';
}
/* konfirmimet e urdhrave, në gjuhën e bisedës */
function ninaCmdSay(id) {
  const e = NINA_ACTIONS_EN[id], a = NINA_ACTIONS.find(x => x.id === id) || {};
  const t = ninaT();
  if (NINA.lang === 'en') return e ? '<div class="mini muted">' + t.ran(e[0]) + '</div>' : '';
  return '<div class="mini muted">' + t.ran(esc(a.t || id)) + '</div>';
}
/* ---------- biseda ---------- */
function ninaAsk(q, now) {
  q = String(q == null ? '' : q).trim(); if (!q) return null;
  NINA.lang = ninaLangOf(q);                     /* përdoruesi flet shqip ose anglisht */
  const cmd = ninaCmd(q);                        /* urdhërat ekzekutohen, s'përgjigjen vetëm */
  const k = ninaKey(); S.chat[k] = S.chat[k] || [];
  S.chat[k].push({ r: 'u', t: q, l: NINA.lang });
  NINA.busy = true; NINA.key = k; ninaPaint();
  const done = () => {
    const built = NINA.lang === 'en' ? ninaAskEn(q) : '';
    const report = built || answerEx(NINA.lang === 'en' ? ninaPivot(q) : q);
    /* urdhri i njohur ekzekutohet: flluska mban konfirmimin e veprimit, jo raportin tjetër */
    const raw = cmd ? '' : report;
    const fb = (NINA.lang === 'en' && !built && !cmd)
      ? '<div class="mini muted">' + ninaT().fallback + '</div>' : '';
    const act = NINA_ACTIONS.find(x => x.id === cmd) || {};
    const lbl = cmd ? (NINA.lang === 'en' ? String((NINA_ACTIONS_EN[cmd] || [cmd])[0]) : String(act.t || cmd)) : '';
    const note = cmd ? '<div class="nina-mini"><button onclick="ninaAct(\'' + cmd + '\')">▶ ' + esc(lbl) + '</button></div>' + ninaCmdSay(cmd) : '';
    const sayTxt = cmd ? ninaCmdSay(cmd).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : sayFor(q);
    const a = { r: 'a', t: raw + fb + note, s: sayTxt, c: cmd };
    S.chat[k].push(a); if (S.chat[k].length > 40) S.chat[k].splice(0, 2);
    NINA.busy = false; save(); ninaPaint(); ninaAfterReply(k);
    if (cmd && typeof setTimeout === 'function') setTimeout(() => ninaAct(cmd), 320); else if (cmd) ninaAct(cmd);
  };
  if (now || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);
  return q;
}
function ninaAskNow(q) { return ninaAsk(q, true) }
function ninaSay(text) {
  const k = ninaKey(); S.chat[k] = S.chat[k] || [];
  S.chat[k].push({ r: 'a', t: text, s: '' }); NINA.greeted = true; save(); ninaPaint()
}
function ninaGreet() {
  const c = ninaContext();
  return ninaT().greet({ n: c.n, scope: c.scope, doc: c.doc, who: c.who });
}
function ninaToggle(v) {
  NINA.open = (v == null) ? !NINA.open : !!v;
  ninaMount();
  const b = document.getElementById('ninaInput'); if (NINA.open && b) { b.focus(); const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight }
  if (!NINA.open && NINA.timer) { clearTimeout(NINA.timer); NINA.timer = null; NINA.busy = false }
  return NINA.open;
}
function ninaStatus() {
  const c = ninaContext(), t = ninaT();
  return (NINA.busy ? t.typing : (NINA.rec || NINA.live) ? t.listening : t.online) + ' · ' + c.n + ' ' + t.docs;
}
/* ---------- pamja ---------- */
function ninaBub(m, mi) {
  const body = m.r === 'u' ? esc(m.t) : docLinks(m.t);
  const t = ninaT();
  const foot = m.r === 'a'
    ? '<div class="nina-mini"><button title="' + esc(t.speakBtn) + '" onclick="ninaSpeakBubble(' + mi + ')">▶ ' + esc(t.speakBtn) + '</button>'
      + '<button title="' + esc(t.stopBtn) + '" onclick="ninaStopSpeak()">⏹</button>'
      + '<button title="' + (NINA.lang === 'en' ? 'copy the answer (plain text)' : 'Kopjo përgjigjen (pa HTML)') + '" onclick="ninaCopy(' + mi + ')">⧉ ' + esc(t.copyBtn) + '</button>'
      + '<button title="' + (NINA.lang === 'en' ? 'run the question again' : 'Riprovo pyetjen') + '" onclick="ninaRetry()">↻ ' + esc(t.retryBtn) + '</button></div>'
    : '';
  return '<div class="nina-row ' + (m.r === 'u' ? 'me' : 'co') + '">'
    + (m.r === 'u' ? '' : '<div class="nina-av2 nina-face" role="img" aria-label="Nina">N</div>')
    + '<div class="nina-bub">' + body + foot + '</div></div>';
}
function ninaSpeakBubble(mi) {
  const m = ninaThread()[mi]; if (!m) return null;
  const r = ninaSpeak(m.r === 'u' ? String(m.t) : (m.s || m.t), NINA.lang === 'en' ? 'en-US' : 'sq-AL');
  if (r.state === 'unsupported') toast('Nina: ' + ninaT().micNo);
  else if (r.state === 'spoken') toast('▶ ' + r.voice + ' · ' + r.chars + ' kark · ' + r.lang);
  return r;
}
function ninaCopy(mi) {
  const m = ninaThread()[mi]; if (!m) return null;
  const plain = String(m.t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const how = copyText(plain);
  toast(how === 'fail' ? 'Nina: kopjimi u refuzua nga shfletuesi — përzgjodh tekstin me dorë.' : 'Nina: përgjigja u kopjua (' + how + ').');
  return how;
}
function ninaRetry() {
  const th = ninaThread(); const last = [...th].reverse().find(m => m.r === 'u');
  if (!last) { toast('Nina: s\'ka pyetje për t\'u riprovuar.'); return }
  ninaAskNow(last.t)
}
/* gjendja bosh: figura e Ninës + kartë me hapat 1-2-3 (e njëjtë gjuhë vizuale si faqet e konvertimit) */
function ninaEmpty() {
  const st = ninaT().steps;
  return '<div class="nina-row co"><div class="nina-av2 nina-face">N</div><div class="nina-bub"><div class="nina-hero">'
    + '<i aria-hidden="true"></i><div><b>' + esc(NINA.name) + '</b> · ' + esc(ninaStatus()) + '</div></div>' + ninaGreet() + '</div></div>'
    + '<div class="nina-card"><h4>' + esc(ninaT().card) + '</h4><div class="nina-steps">'
    + st.map((x, i) => '<div><b>' + (i + 1) + '</b><span><b>' + esc(x[0]) + '</b> — ' + esc(x[1]) + '</span></div>').join('')
    + '</div></div>';
}
function ninaInner() {
  const th = ninaThread(), c = ninaContext();
  const msgs = th.map((m, i) => ninaBub(m, i)).join('')
    + (NINA.busy ? '<div class="nina-row co"><div class="nina-av2 nina-face">N</div><div class="nina-bub"><span class="nina-typing"><i></i><i></i><i></i></span> ' + esc(NINA.name) + ' po shkruan…</div></div>' : '');
  return '<div class="nina-panel" role="dialog" aria-label="' + esc(NINA.name) + ' — asistentja' + '">'
    + '<div class="nina-head"><div class="nina-av nina-face" role="img" aria-label="Nina, asistentja">N</div><div><div class="nina-nm">' + esc(NINA.name) + '</div>'
    + '<div class="nina-sub"><span class="nina-live"><b></b>' + esc(ninaStatus()) + '</span></div></div>'
    + '<div class="nina-acts"><button class="' + (NINA.live ? 'on' : '') + '" title="' + (NINA.live ? (NINA.lang === 'en' ? 'stop listening' : 'Ndalo dëgjimin') : (NINA.lang === 'en' ? 'live talk: listen, run, read aloud' : 'Bisedë live: dëgjo, ekzekuto, lexo')) + '" onclick="ninaLiveToggle()">🎙</button>'
    + '<button class="lg" title="' + esc(ninaT().langTo) + '" onclick="ninaLangToggle()">' + (NINA.lang === 'en' ? 'EN' : 'SQ') + '</button>'
    + '<button title="' + (NINA.lang === 'en' ? 'read answers aloud' : 'Lexon përgjigjet me zë') + '" onclick="ttsToggle()">' + (voiceCfg().on ? '🔊' : '🔇') + '</button>'
    + '<button title="' + (NINA.lang === 'en' ? 'Close' : 'Mbyll') + '" onclick="ninaToggle(false)">✕</button></div></div>'
    + '<div class="nina-body" id="ninaBody">' + (msgs || ninaEmpty()) + '</div>'
    + '<div class="nina-quick">' + NINA_ACTIONS.map(a => { const e = NINA_ACTIONS_EN[a.id]; const L = (NINA.lang === 'en' && e) ? e : [a.t, a.tip];
      return '<button title="' + esc(L[1]) + '" onclick="ninaAct(\'' + a.id + '\')"><span>' + a.ic + '</span>' + esc(L[0]) + '</button>' }).join('') + '</div>'
    + '<form class="nina-bar" onsubmit="event.preventDefault();ninaAsk(this.q.value);this.q.value=\'\'">'
    + '<button type="button" class="' + (NINA.rec ? 'on' : '') + '" title="' + (NINA.lang === 'en' ? 'dictate (' + ninaRecLang() + ')' : 'Dikto me zë (' + ninaRecLang() + ')') + '" onclick="ninaMic()">' + (NINA.rec ? '⏹' : '🎤') + '</button>'
    + '<input name="q" id="ninaInput" placeholder="' + esc(ninaT().ask) + '" autocomplete="off">'
    + '<button class="go" type="submit">' + esc(ninaT().send) + '</button></form>'
    + '<div class="nina-foot"><span class="ok">✓</span> ' + esc(c.scope) + (c.doc ? ' · ' + esc(ninaT().focus) + ': ' + esc(c.doc) : '')
    + ' · ' + th.length + ' ' + esc(ninaT().msgs) + ' · ' + esc(ninaT().privacy)
    + (NINA.live ? ' · <b>' + esc(ninaT().listening) + '</b>' : '') + '</div>'
    + '</div>'
    + '<button class="nina-fab" onclick="ninaToggle(true)" aria-label="Hap ' + esc(NINA.name) + '"><span class="nina-av nina-face">N</span>' + esc(NINA.name) + (th.length ? ' <span style="opacity:.8;font-weight:400">· ' + th.length + '</span>' : '') + '</button>';
}
function ninaHtml() { return '<div id="ninaLayer"' + (NINA.open ? ' class="open"' : '') + '>' + ninaInner() + '</div>' }
function ninaAct(id) {
  const a = NINA_ACTIONS.find(x => x.id === id);
  if (!a) { toast('Nina: veprim i panjohur.'); return 'mungon' }
  try { a.run(); return 'ok' } catch (e) { toast('Nina: ' + a.t + ' — ' + e.message); return 'gabim: ' + e.message }
}
function ninaMic() {
  if (NINA.rec) { try { NINA.rec.abort() } catch (e) { } NINA.rec = null; ninaPaint(); return null }
  return ninaListen();
}
function ninaPaint() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  const host = document.getElementById('ninaLayer'); if (!host) return ninaMount();
  host.className = NINA.open ? 'open' : '';
  host.innerHTML = ninaInner();
  const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight;
  return host
}
function ninaSync() { return ninaPaint() }
function ninaMount() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  if (!document.getElementById('ninaStyle')) {
    const st = document.createElement('style'); st.id = 'ninaStyle'; st.textContent = NINA_CSS;
    (document.head || document.body || document).appendChild(st);
  }
  let host = document.getElementById('ninaLayer');
  if (!host || !host.appendChild) {
    host = document.createElement('div'); host.id = 'ninaLayer';
    (document.body || document).appendChild(host);
  }
  host.className = NINA.open ? 'open' : '';
  host.innerHTML = ninaInner();
  const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight;
  return host
}
try { if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && NINA.rec) { try { NINA.rec.abort() } catch (x) { } NINA.rec = null; NINA.live = false; ninaPaint(); return }
  if (e.key === 'Escape' && NINA.open) { NINA.live = false; ninaStopSpeak(); NINA.open = false; ninaMount() }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); ninaToggle(true) }
}) } catch (e) { }
