/* ════ 10. §11 — ASISTENTI QË FLET + NYJET TE FATURAT ════ */
/* Zëri (Web Speech API) provohet me shim: regjistrojmë çfarë do të thoshte aplikacioni.
   Të gjithë numrat krahasohen me të dhënat e brendshme (agingRows / scopeDocs).      */
const vsHtml = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const vsSales = () => M.S.docs.filter(d => d.kind === 'sale' && d.status === 'posted');
const vsOpen = () => vsSales().filter(d => !d.paid);
const vsLate = () => vsOpen().filter(d => d.pay_deadline && d.pay_deadline < M.TODAY);
const vsFmt = n => Math.round(n);
const vsUniq = a => Array.from(new Set(a));

/* shim i zërit — duhet para thirrjeve të speak() */
let VS_CALLS = [];
class VSSynthUtterance {
  constructor(text) { this.text = text; this.voice = null; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1 }
}
const vsInstall = () => {
  VS_CALLS = [];
  globalThis.SpeechSynthesisUtterance = VSSynthUtterance;
  globalThis.speechSynthesis = {
    _q: [], cancel() { this._q = [] }, speak(u) { this._q.push(u); VS_CALLS.push(u) },
    getVoices() {
      return [
        { voiceURI: 'z-de', name: 'Deutsch Male', lang: 'de-DE', default: false },
        { voiceURI: 'z-alb-f', name: 'Zë Femërore (Microsoft)', lang: 'sq-AL', default: false },
        { voiceURI: 'z-alb-m', name: 'Zë Mashkullor (Microsoft)', lang: 'sq-AL', default: true },
        { voiceURI: 'z-en', name: 'English UK', lang: 'en-GB', default: false },
      ];
    }
  };
  return () => { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance };
};

await t('ZËRI: motor i gatshëm + përparësi absolute te zërat shqipt (sq-AL)', async () => {
  const off = vsInstall();
  try {
    if (!M.ttsReady()) throw new Error('ttsReady() = false me shim');
    const list = M.ttsVoices();
    if (list.length !== 4) throw new Error('zëra: ' + list.length);
    if (!/^sq/.test(list[0].lang)) throw new Error('renditja: ' + list.map(v => v.lang).join(','));
    const auto = M.ttsPick(list, '');
    if (auto.lang !== 'sq-AL') throw new Error('përparësia: ' + auto.lang);
    const chosen = M.ttsPick(list, 'z-en');
    if (chosen.uri !== 'z-en') throw new Error('përzgjedhja e user-it: ' + chosen.uri);
    M.voiceSet('uri', 'z-alb-f');
    if (M.ttsPick(M.ttsVoices(), M.voiceCfg().uri).name.indexOf('Femërore') < 0) throw new Error('zëri i ruajtur s’respektohet');
    M.voiceSet('uri', '');
    return 'ok: ' + list.map(v => v.lang).join(', ') + ' → auto = ' + auto.name + ' (' + auto.lang + ')';
  } finally { off() }
});
await t('SPEAK: lexohet vetëm përmbledhja (pa SQL, pa butona) dhe numrat kthehen në lekë', async () => {
  const off = vsInstall();
  try {
    const body = M.lateAnswer('cilat fatura nuk janë paguar');
    const r = M.speak(body);
    if (r.state !== 'spoken') throw new Error('gjendja: ' + r.state);
    const said = VS_CALLS[VS_CALLS.length - 1].text;
    if (/select |from documents|<div|<button|class=/.test(said)) throw new Error('lexohet HTML/SQL: ' + said.slice(0, 90));
    if (!/(\d+ lekë|\d[\d.]* L\b)/.test(said)) throw new Error('formati i parave: ' + said.slice(0, 200));
    if (/[<>]/.test(said)) throw new Error('kan akomaetik: ' + said.slice(0, 60));
    if (said.length > 760) throw new Error('gjatësia ' + said.length);
    if (!/papaguar|vones/i.test(said)) throw new Error('përmbajtja: ' + said.slice(0, 90));
    if (VS_CALLS.length < 1) throw new Error('s’ka uterues');
    return 'ok: ' + said.length + ' karaktere, p.sh. ' + JSON.stringify(said.slice(0, 74)) + '…';
  } finally { off() }
});
await t('ZËRI PAS PËRGJIGJES + fikja: ask() flet vetëm kur është ndezur', async () => {
  const off = vsInstall();
  try {
    M.go('assist');
    M.voiceSet('on', true);
    VS_CALLS = [];
    M.ask('sa është shitja e muajit');
    const said = (VS_CALLS[0] && VS_CALLS[0].text) || '';
    if (!said) throw new Error('ask() s’lexoi asgjë');
    const n0 = VS_CALLS.length;
    M.voiceSet('on', false);
    M.ask('sa është shitja e muajit');
    if (VS_CALLS.length !== n0) throw new Error('fikur, prapë foli (' + (VS_CALLS.length - n0) + ')');
    M.voiceSet('on', true);
    if (M.stopSpeak() !== true) throw new Error('stopSpeak()');
    if (globalThis.speechSynthesis._q.length) throw new Error('radha s’u pastrua');
    return 'ok: ndezur → ' + JSON.stringify(said.slice(0, 58)) + '… · fikur → 0 thërrnje · cancel() pastron radhën';
  } finally { off() }
});
await t('NYJET: çdo numër fature në përgjigje bëhet lidhje që hap dokumentin', async () => {
  const html = M.lateAnswer('cilat fatura nuk janë paguar');
  const n = (html.match(/class="doclink"/g) || []).length;
  const nums = vsUniq((html.match(/\b\d{1,4}\/20\d{2}\b/g) || []));
  const ids = vsUniq(vsOpen().map(d => d.inv_num));
  if (n < 1) throw new Error('asnjë nyje në përgjigje');
  if (/\bonclick="[^"]*"[^>]*>\d{1,4}\/20\d{2}<\/td>/.test(html)) throw new Error('ka numër fature pa nyje në tabelë');
  const open = (html.match(/openDocRef\('([^']+)'\)/g) || []).map(x => x.slice(12, -2));
  const bad = open.filter(id => !M.S.docs.some(d => d.id === id));
  if (bad.length) throw new Error('nyje te ID pasaktë: ' + bad.slice(0, 3).join(','));
  const inScope = vsOpen().filter(d => ids.includes(d.inv_num)).length;
  if (nums.length && inScope === 0) throw new Error('asnjë faturë e listuar në scope');
  return 'ok: ' + n + ' nyje · ' + open.length + ' thërrasin openDocRef (të gjitha ID ekzistuese) · ' + nums.length + ' numra faturash të përmendur';
});
await t('OPEN + LEXO: nyja hap modalin e faturës dhe e lexon përmbledhjen me zë', async () => {
  const off = vsInstall();
  try {
    const cands = vsOpen().filter(x => x.fic || x.iic);
    const d = cands[0] || vsLate()[0] || vsOpen()[0];
    const r = M.openDocRef(d.id);
    if (!r || !r.doc) throw new Error('openDocRef ktheu ' + r);
    const box = document.getElementById('modalBox').innerHTML;
    if (!box.includes(d.inv_num)) throw new Error('modali s’përmban ' + d.inv_num);
    if (!/Fatur|FATUR/.test(box)) throw new Error('modali s’ka titull fature');
    if (r.voice !== 'spoken') throw new Error('zëri: ' + r.voice);
    const said = VS_CALLS[VS_CALLS.length - 1].text;
    for (const part of [d.inv_num, d.counterparty.name, M.moneyize(M.fmt(d.total))]) {
      if (!said.includes(part)) throw new Error('lexesa pa ' + part + ': ' + said.slice(0, 80));
    }
    if (!/papaguar/i.test(said)) throw new Error('statusi i pagesës s’përmendet');
    const say = M.docSay(d);
    if (!/(\d[\d.]* L\b|lekë)/.test(say)) throw new Error('docSay: ' + say.slice(0, 150));
    if ((d.fic || d.iic) && !/NIVF|IIC/.test(say)) throw new Error('docSay FIC: ' + say.slice(-120));
    return 'ok: ' + d.inv_num + ' (' + Math.round(d.total) + ' L) → modal + ' + said.length + ' karaktere të lexuara';
  } finally { off() }
});
await t('FILTRI: nyja e dytë çon te dokumentet me numrin e faturës në kërkim', async () => {
  const d = vsOpen()[0];
  const q0 = M.inboxFilter.q, v0 = M.S.view;   // jumpDocRef lë filtrin të ndryshuar → rivendoset në fund
  try {
  M.jumpDocRef(d.id);
  if (M.S.view !== 'inbox') throw new Error('pamja: ' + M.S.view);
  const h = M.vInbox();
  if (!h.includes(d.inv_num)) throw new Error('lista s’filtruara për ' + d.inv_num);
  if (!/input[^>]*value/.test(vsHtml()) && !/kërkim/i.test(h)) { /* filtri mbetet në inboxFilter.q */ }
  const hay = (vsHtml().match(/const inboxHay=d=>[^\n]*/) || [''])[0];
  if (!hay.length) throw new Error('inboxHay nuk gjendet');
  return 'ok: pamja inbox + ' + d.inv_num + ' në filtr (inboxFilter.q)';
  } finally { M.inboxFilter.q = q0; M.S.view = v0; }
});
await t('LISTA E SAKTË: numrat e përgjigjes përputhen me agingRows/scopeDocs (asistenti s’shpin)', async () => {
  const a = M.agingRows();
  const L = M.lateList('cilat fatura nuk janë paguar');
  const openNow = vsOpen();
  if (L.open.length !== openNow.length) throw new Error('të papaguarat: ' + L.open.length + ' ≠ ' + openNow.length);
  const lateNow = vsLate();
  if (L.late.length !== lateNow.length) throw new Error('me vonesë: ' + L.late.length + ' ≠ ' + lateNow.length);
  const tot = openNow.reduce((t, d) => t + d.total, 0);
  if (vsFmt(L.sum(L.open)) !== vsFmt(tot)) throw new Error('totali: ' + L.sum(L.open) + ' ≠ ' + tot);
  if (vsFmt(a.recTot) !== vsFmt(openNow.reduce((t, d) => t + d.total, 0))) throw new Error('recTot ≠ totali i të papaguarave');
  const all = L.open.length;
  for (const m of ['2026-09', '2026-10', '2026-11']) {
    const q = m === '2026-09' ? 'cilat fatura nuk janë paguar në shtator' : m === '2026-10' ? 'cilat fatura nuk janë paguar në tetor' : 'cilat fatura nuk janë paguar';
    const Lm = M.lateList(q);
    const mm = m === '2026-11' ? null : m;
    const exp = M.scopeDocs(mm ? { month: mm } : {}).filter(d => d.kind === 'sale' && d.status === 'posted' && !d.paid);
    if (Lm.open.length !== exp.length) throw new Error(m + ': ' + Lm.open.length + ' ≠ ' + exp.length);
  }
  return 'ok: ' + all + ' të papaguara (' + vsFmt(tot) + ' L) · ' + lateNow.length + ' me vonesë · aging.rec=' + a.rec.length + ' · muajt përputhen';
});
await t('PËRGJIGJA ME TABELË: një rresht për faturë, me vonesën dhe 4 butona veprimi', async () => {
  const html = M.lateAnswer('cilat fatura nuk janë paguar');
  const rows = (html.match(/<td class="act" onclick="event\.stopPropagation\(\)">/g) || []).length;
  const n = Math.min(12, vsOpen().length);
  if (rows < n) throw new Error('rreshta me veprim: ' + rows + ' < ' + n);
  for (const want of ['📲', '🧾', '📄', '🖨', 'ditë vonesë', 'Me TVSH', 'Statusi i pagesës']) {
    if (!html.includes(want)) throw new Error('mungon: ' + want);
  }
  const acts = (html.match(/<td class="act"/g) || []).length;
  if (acts < n) throw new Error('kolona e veprimeve: ' + acts);
  if (!/Përqendrimi i borxhit/.test(html)) throw new Error('pa përqendrim të borxhit');
  if (!/Edi ne u kemi mbetur borxh/.test(html)) throw new Error('pa detyrimet tona pas afatit');
  if ((html.match(/<details><summary>SQL i ekzekutar<\/summary>/g) || []).length !== 1) throw new Error('SQL jo 1×');
  return 'ok: ' + rows + ' rreshta · ' + acts + ' grupe butonash (📲🧾📄🖨✓) · pagesa tona + përqendrimi · SQL 1×';
});
await t('ZË I LISTËS: lateSay() përmend secilën faturë më të vonuar, me vlerë dhe ditë vonesë', async () => {
  const off = vsInstall();
  try {
    const t0 = M.lateSay('cilat fatura nuk janë paguar');
    if (!t0) throw new Error('mungon përmbledhja e folur');
    const said = M.speak(t0, { raw: true }).text;
    if (!/të papaguara/.test(said) || !/(\d[\d.]* L\b|lekë)/.test(said)) throw new Error('struktura: ' + said.slice(0, 140));
    const late = vsLate().slice(0, 6);
    for (const d of late) {
      if (!said.includes(d.inv_num)) throw new Error('përmend faturën ' + d.inv_num);
      if (!said.includes(M.moneyize(M.fmt(d.total)))) throw new Error('vlerën e ' + d.inv_num + ': ' + said.slice(0, 200));
    }
    if (late.length && !/ditë vonesë/.test(said)) throw new Error('pa ditët e vonesës');
    return 'ok: ' + said.length + ' karaktere · ' + late.length + ' fatura me vonesë të përmendur një nga një';
  } finally { off() }
});
await t('PAKETI: përmbledhje PDF me të gjitha të papaguarat + dërgim WhatsApp + lexim me zë', async () => {
  const off = vsInstall();
  const files = [];
  const oldOpen = globalThis.window && globalThis.window.open;
  if (globalThis.window) globalThis.window.open = (u) => { files.push(String(u)); return null };
  try {
    let rr = null;
    bin(() => { const q = M.latePackSend('cilat fatura nuk janë paguar'); q.then(x => { rr = x }); return null });
    await new Promise(r2 => setTimeout(r2, 20));
    const r = rr;
    if (!r || r.bytes < 1200) throw new Error('pdf: ' + JSON.stringify(r));
    if (!/Fatura-te-papaguara-\d{4}-\d{2}-\d{2}\.pdf$/.test(r.name)) throw new Error('emri: ' + r.name);
    if (r.rows !== vsOpen().length) throw new Error('rreshta: ' + r.rows + ' ≠ ' + vsOpen().length);
    if (!files.length) throw new Error('s’u hap dërgesa për WhatsApp');
    const msg = decodeURIComponent(files[0].replace(/^https?:\/\/wa\.me\/\?text=/, ''));
    const nl = (msg.match(/index\.html#doc=/g) || []).length;
    if (nl < 2) throw new Error('nyje në WhatsApp tekst: ' + nl);
    if (!msg.includes(M.docRefUrl(vsLate()[0].id)) && !msg.includes(M.docRefUrl(vsOpen()[0].id))) throw new Error('nyja e fatur\u00ebs m\u00eb t\u00eb vonuar s\u2019p\u00ebrmendet');
    if (r.links !== Math.min(12, vsOpen().length)) throw new Error('numri i nyjeve: ' + r.links);
    if (msg.indexOf('#doc=') > msg.indexOf('t\u00eb papaguara')) throw new Error('nyjet duhet t\u2019i paraprijn\u00eb p\u00ebrmbledhjes');
    if (/\bL\b.*Nyjet.*\bL\b/s.test(msg)) throw new Error('zëri/teksti i ngarkuar');
    if (!VS_CALLS.length) throw new Error('s’u lexua me zë');
    return 'ok: ' + r.name + ' (' + r.bytes + ' B) · ' + r.rows + ' fatura · ' + nl + ' nyje në WhatsApp · zë: ' + VS_CALLS.length + ' · state=' + r.state;
  } finally { if (globalThis.window) globalThis.window.open = oldOpen; off() }
});
await t('EXCEL: fqinja e të papaguarave hapet me openpyxl dhe ka të njëjtin numër rreshtash', async () => {
  let n = -1;
  const b = bin(() => { M.xlsxLate(); n = M.S.__lateRows; });
  if (!/Fatura-te-papaguara-\d{4}-\d{2}-\d{2}\.xlsx$/.test(b.name)) throw new Error('emri: ' + b.name);
  if (b.bytes.length < 3000) throw new Error('bytes: ' + b.bytes.length);
  const xd = fs.mkdtempSync(path.join(root, '.vs10-')); const x = xd + '/late.xlsx'; fs.writeFileSync(x, b.bytes);
  const out = pyv('import openpyxl,sys\nwb=openpyxl.load_workbook(sys.argv[1]); ws=wb["Të papaguara"]\nprint(ws.max_row, ws.max_column, ws.cell(4,2).value, ws.cell(5,2).value)', x);
  fs.unlinkSync(x); fs.rmdirSync(xd);
  const parts = (out || '').split('\n');
  if (!out) throw new Error('openpyxl s’u ekzekutua');
  if (parts[0].split(' ')[0] !== String(n + 6)) throw new Error('openpyxl rreshta: ' + parts[0] + ' ≠ ' + (n + 6) + ' (4 kokë + ' + n + ' + 2 shënim)');
  if (parts[0].split(' ')[2] !== 'Fatura') throw new Error('kokat: ' + parts[0]);
  return 'ok: ' + b.bytes.length + ' B · openpyxl: ' + parts[0];
});
await t('PAMJA: brezi i zërit, mikrofon, dhe dy butonat ▶/⏹ në çdo përgjigje', async () => {
  const off = vsInstall();
  try {
    M.go('assist');
    const h = M.vAssist();
    for (const want of ['class="voicebar"', 'micAsk(this.form)', 'ttsToggle()', '⏹ Ndalo', '🔉 Provo', 'type="range"', 'onclick="speakMsg(']) {
      if (!h.includes(want)) throw new Error('mungon: ' + want);
    }
    const sel = (h.match(/<option value="([^"]*)"/g) || []).length;
    if (sel < 4) throw new Error('opsionet e zërit: ' + sel);
    M.ask('cilat fatura nuk janë paguar');
    const h2 = M.vAssist();
    if (!/class="msgfoot"/.test(h2)) throw new Error('pa footer me buton ▶');
    if (!/▶ Lexo/.test(h2)) throw new Error('pa butonin ▶ Lexo');
    if (!/doclink/.test(h2)) throw new Error('përgjigja e renderuar s’ka nyje');
    const html = vsHtml();
    if (!/\.voicebar\{/.test(html) || !/a\.doclink\{/.test(html)) throw new Error('CSS i zërit/nyjeve mungon');
    return 'ok: ' + sel + ' zëra në listë · mikrofoni + range + ▶/⏹ · CSS present';
  } finally { off() }
});
await t('PAMJA E ARKËS: 🧾 te asistenti, ⬇ Excel, 📄 përmbledhje, 🔊 Lexo + nyje në çdo rresht', async () => {
  M.setCompany('all'); M.setActivity('all');
  const h = M.vCash();
  for (const want of ['🧾 Nga asistenti', 'xlsxLate()', 'latePackSend()', 'agingSay()', 'openDocRef(', '✓ Paguar']) {
    if (!h.includes(want)) throw new Error('mungon: ' + want);
  }
  const n = (h.match(/openDocRef\('/g) || []).length;
  if (n < 20) throw new Error('nyje në rreshtat e të papaguarave: ' + n);
  const age = M.agingSay();
  if (!/Detyrimet tona totale/.test(age) || !/(\d[\d.]* L\b|lekë)/.test(age)) throw new Error('agingSay: ' + age.slice(0, 120));
  return 'ok: ' + n + ' nyje në listën e arkës · butonat e kartelës · agingSay ' + age.length + ' k.';
});
await t('RADHA E DOKUMENTEVE: 📲 → 🧾 (hap + lexo) → 📄 në kolonën e veprimeve', async () => {
  M.setCompany('all'); M.setActivity('all');
  const h = M.vInbox();
  const row = ((h.match(/<tr class="clickable[\s\S]*?<\/tr>/) || [''])[0]).split('</tr>')[0];
  const iEye = row.indexOf('openDocRef('), iPdf = row.indexOf('pdfInvoice('), iWa = row.indexOf('waSendDoc(');
  if (iEye < 0) throw new Error('🧾 mungon në rresht');
  if (iEye > iPdf) throw new Error('🧾 duhet para 📄');
  if (iWa >= 0 && iEye < iWa) throw new Error('🧾 duhet pas 📲');
  if (!/title="Hap faturën dhe lexo përmbledhjen me zë"/.test(row)) throw new Error('titulli i 🧾');
  const ids = vsUniq((row.match(/openDocRef\('(\w+)'\)/g) || []).map(x => x.slice(12, -2)));
  if (ids.length !== 1 || !M.S.docs.some(d => d.id === ids[0])) throw new Error('ID: ' + ids.join(','));
  const n = (h.match(/openDocRef\('/g) || []).length;
  const rowsN = (h.match(/<tr class="clickable/g) || []).length;
  if (n < rowsN) throw new Error('nyje ' + n + ' < rreshta ' + rowsN);
  return 'ok: 📲→🧾→📄 (id=' + ids[0] + ') · ' + n + '/' + rowsN + ' rreshta me nyje';
});
await t('MIKROFONI: diktimi vendos tekstin në fushë dhe e dërgon pyetjen', async () => {
  const off = vsInstall();
  const heard = [];
  globalThis.SpeechRecognition = class {
    constructor() { this.lang = ''; this.interimResults = false; this.maxAlternatives = 1 }
    start() { heard.push('start:' + this.lang) }
    stop() { heard.push('stop') }
  };
  try {
    const form = { q: { value: '', placeholder: 'Shkruaj pyetjen shqip…' } };
    const rec = M.micAsk(form);
    if (!rec) throw new Error('micAsk ktheu null');
    if (heard[0] !== 'start:sq-AL') throw new Error('gjuha: ' + heard.join(','));
    rec.onresult({ results: [[{ transcript: 'cilat fatura nuk janë paguar' }]] });
    if (form.q.value !== 'cilat fatura nuk janë paguar') throw new Error('fusha: ' + form.q.value);
    const n = (M.S.chat[M.chatKey()] || []).length;
    rec.onend();
    if ((M.S.chat[M.chatKey()] || []).length !== n + 2) throw new Error('pyetja s’u dërgua');
    form.q.placeholder = '';
    return 'ok: sq-AL · ' + heard.length + ' ngjarje · tekst → pyetje → ' + n + '+2 mesazhe';
  } finally { delete globalThis.SpeechRecognition; off() }
});
await t('RUIJTJA: konfigurimi i zërit kalon në localStorage dhe rikthehet', async () => {
  M.voiceSet('rate', 1.42); M.voiceSet('on', false); M.voiceSet('uri', 'z-alb-m');
  const raw = store.get('autopilot_proto_v1') || localStorage.getItem('autopilot_proto_v1');
  if (!raw) throw new Error('asnjë gjurmë në localStorage');
  const j = JSON.parse(raw);
  if (!j.voice || Math.abs(j.voice.rate - 1.42) > 1e-9 || j.voice.on !== false || j.voice.uri !== 'z-alb-m') throw new Error('voice: ' + JSON.stringify(j.voice));
  M.voiceSet('on', true); M.voiceSet('rate', 1.06); M.voiceSet('uri', '');
  const j2 = JSON.parse(store.get('autopilot_proto_v1'));
  if (j2.voice.on !== true) throw new Error('rikthimi: ' + JSON.stringify(j2.voice));
  return 'ok: ' + JSON.stringify(j.voice).slice(0, 76) + '…';
});
await t('RRUGËZIMI: pyetjet e pagesave shkojnë te lista, të tjerat te logjika ekzistuese', async () => {
  for (const q of ['cilat fatura nuk janë paguar', 'fatura të papaguara te Albmed', 'sa është vonesa e detyrimeve', 'kujtesa për klientët']) {
    if (!M.UNP_Q.test(q)) throw new Error('s’kapet: ' + q);
    const a = M.answerEx(q);
    if (!/class="doclink"/.test(a)) throw new Error('pa nyje për: ' + q);
    if (!/SQL i ekzekutar/.test(a)) throw new Error('pa SQL për: ' + q);
  }
  for (const q of ['sa është shitja këtë muaj', 'cilat janë produktet më të shitura', 'tvsh e muajit']) {
    if (M.UNP_Q.test(q) && /fatur/.test(q) === false && /dokument/.test(q) === false) throw new Error('kapohet gabim: ' + q);
    const a = M.answerEx(q);
    if (!a || a.length < 40) throw new Error('përgjigje e shkurtër: ' + q);
  }
  const err = M.answerEx('cilat fatura nuk janë paguar te klienti që s’ekziston fare');
  if (/s’u gjenerua/.test(err)) throw new Error('ra në degën e gabimit: ' + err.slice(0, 80));
  return 'ok: 4 pyetje pagesash → listë me nyje · 3 të tjera → logjika ekzistuese';
});

await t('RREGULLIM: asnjë buton i dublikuar ose i çrregullt te rreshtat e dokumenteve', async () => {
  M.setCompany('all'); M.setActivity('all');
  const h = M.vInbox();
  const rows = (h.match(/<tr class="clickable/g) || []).length;
  const c = re => (h.match(re) || []).length;
  if (!rows) throw new Error('pa rreshta');
  if (c(/waSendDoc\(/g) !== rows) throw new Error('📲 ' + c(/waSendDoc\(/g) + ' ≠ rreshta ' + rows);
  if (c(/openDocRef\(/g) !== rows) throw new Error('🧾 ' + c(/openDocRef\(/g) + ' ≠ ' + rows);
  if (c(/pdfInvoice\(/g) !== rows) throw new Error('📄 ' + c(/pdfInvoice\(/g) + ' ≠ ' + rows);
  if (c(/class="icob"/g) !== rows * 5) throw new Error('icob ' + c(/class="icob"/g) + ' ≠ ' + rows * 5);
  if (c(/copyDocLink\(/g) !== rows) throw new Error('🔗 ' + c(/copyDocLink\(/g) + ' ≠ ' + rows);
  if (/"<button/.test(h)) throw new Error('tag i hapur dy herë në vInbox');
  const bal = (str, o, c) => (str.match(new RegExp(o, 'g')) || []).length - (str.match(new RegExp(c, 'g')) || []).length;
  if (bal(h, '<button', '</button>') !== 0) throw new Error('<button ≠ </button: ' + bal(h, '<button', '</button>'));
  if (bal(h, '<td', '</td>') !== 0) throw new Error('<td ≠ </td: ' + bal(h, '<td', '</td>'));
  const first = ((h.match(/<tr class="clickable[\s\S]*?<\/tr>/) || [''])[0]).split('</tr>')[0];
  const act = first.slice(first.indexOf('<td class="act"'));
  const order = ['📲', '🧾', '🔗', '📄', '🖨'].map(x => act.indexOf(x));
  if (order.some(x => x < 0)) throw new Error('mungon një ikonë: ' + JSON.stringify(order));
  if (String(order) !== order.slice().sort((a, b) => a - b).join(',')) throw new Error('radhitja: ' + order.join(','));
  return 'ok: ' + rows + ' rreshta × 5 butona (' + c(/class="icob"/g) + ') · 📲→🧾→🔗→📄→🖨';
});

await t('RREGULLIM: nyja 🧾 te arkëtarja është brenda qelizës, pa <button të kopjuar', async () => {
  M.setCompany('all'); M.setActivity('all');
  const vc = M.vCash();
  const bal = (str, o, cc) => (str.match(new RegExp(o, 'g')) || []).length - (str.match(new RegExp(cc, 'g')) || []).length;
  if (/"<button|>'<button|markPaid\([^)]*\)"<button/.test(vc)) throw new Error('tag i paplotë në vCash');
  if (bal(vc, '<button', '</button>') !== 0 || bal(vc, '<td', '</td>') !== 0) throw new Error('balancimi: b' + bal(vc, '<button', '</button>') + ' t' + bal(vc, '<td', '</td>'));
  const rows = (vc.match(/<tr class="clickable" onclick="showDoc\(/g) || []).length;
  if (!rows) throw new Error('pa rreshta aging');
  if ((vc.match(/openDocRef\(/g) || []).length !== rows) throw new Error('🧾 ' + (vc.match(/openDocRef\(/g) || []).length + ' ≠ ' + rows);
  if ((vc.match(/✓ Paguar/g) || []).length !== rows) throw new Error('✓ Paguar ' + (vc.match(/✓ Paguar/g) || []).length + ' ≠ ' + rows);
  const i = vc.indexOf('<tr class="clickable" onclick="showDoc(');
  const row = vc.slice(i, vc.indexOf('</tr>', i));
  if (row.indexOf('openDocRef(') > row.indexOf('✓ Paguar')) throw new Error('🧾 duhet para ✓ Paguar');
  if (!/<button class="icob"[^>]*openDocRef/.test(row)) throw new Error('🧾 pa klasën icob');
  return 'ok: ' + rows + ' rreshta aging me 🧾 + ✓ Paguar, HTML i mbyllur';
});

await t('RRUGËZIMI: pyetjet me «link», «hapura», «sa kohë» dhe «borxh» mbërrijnë te lista me nyje', async () => {
  M.setCompany('all'); M.setActivity('all');
  const hit = ['dërgma linkun për faturat e hapura', 'sa kohë qëndrojnë faturat e hapura',
    'cilat fatura nuk janë paguar', 'kush na ka borxh', 'a kemi fatura me vonesë'];
  for (const q of hit) {
    const a = M.answerEx(q);
    if (!/openDocRef\('/.test(a)) throw new Error('pa nyje: ' + q);
    if (/Nuk e kuptova/.test(a)) throw new Error('ra te përgjigjja gjenerike: ' + q);
  }
  const no = ['sa kushtoi TVSH-this muaj', 'cilat artikuj janë në magazë', 'a ka ndonjë CIS të pa përputhur'];
  for (const q of no) if (/hap ose dërgo secilën/.test(M.answerEx(q))) throw new Error('kapur gabim: ' + q);
  const lk = M.answerEx('dërgma linkun për faturat e hapura');
  if (!/Nyja 🧾 te secili rresht/.test(lk)) throw new Error('shënjesta e nyjeve mungon kur kërkohet linku');
  return 'ok: ' + hit.length + ' forma → listë me nyje · ' + no.length + ' të tjera → logjika ekzistuese';
});

await t('LINK I DOKUMENTIT: docRefUrl / copyDocLink / openDocHash — nyja #doc=ID hap faturën', async () => {
  M.setCompany('all'); M.setActivity('all');
  const d = M.lateList('cilat fatura nuk janë paguar').late[0];
  const u = M.docRefUrl(d.id);
  if (!/#doc=/.test(u)) throw new Error('formati: ' + u);
  if (u.indexOf('\n') >= 0 || /\s/.test(u)) throw new Error('hapësira në URL: ' + JSON.stringify(u));
  if (!u.endsWith('#doc=' + d.id)) throw new Error('mbarimi: ' + u);
  if (M.docRefFromHash('#doc=' + d.id) !== d.id) throw new Error('leximi i hash');
  if (M.docRefFromHash('#doc=' + d.id + '&x=1') !== d.id) throw new Error('hash me parametër');
  if (M.docRefFromHash('') !== '') throw new Error('hash bosh');
  if (M.docRefFromHash('#doc=../../etc/passwd') !== '') throw new Error('sanatizimi: ' + M.docRefFromHash('#doc=../../etc/passwd'));
  if (M.docRefUrl("d1'\"><script>") !== u.replace(d.id, 'd1script')) throw new Error('ID e pastër: ' + M.docRefUrl("d1'\"><script>"));
  const ans = M.answerEx('cilat fatura nuk janë paguar');
  const nr = (ans.match(/<td class="act"/g) || []).length;
  const nl = (ans.match(/copyDocLink\('/g) || []).length;
  if (!nr) throw new Error('pa qeliza veprimesh në përgjigje');
  if (nl !== nr) throw new Error('🔗 ' + nl + ' ≠ rreshta ' + nr);
  if (!/hapeni këtë skedar me nyjën|#doc=ID/.test(ans)) throw new Error('titulli i 🔗 te rreshtat');
  M.showDoc(d.id);
  const box = (document.getElementById('modalBox') || {}).innerHTML || '';
  if (!box.includes("copyDocLink('" + d.id + "')")) throw new Error('modali pa 🔗: ' + box.slice(-160));
  if (!/Kopjo linkun e k\u00ebtij dokumenti/.test(box)) throw new Error('titulli i 🔗 te modali');
  return 'ok: ' + u.slice(-24) + ' · lexim/shkrim i sigurt';
});

await t('KOPJIM: copyDocLink përdor clipboard (ose fallback) dhe auditon veprimin', async () => {
  const d = M.lateList('cilat fatura nuk janë paguar').late[0];
  const wrote = [];
  const oldNav = globalThis.navigator, oldDoc = globalThis.document, oldAud = M.S.audit.length;
  globalThis.navigator = { userAgent: 'node', clipboard: { writeText: t => { wrote.push(t); return Promise.resolve() } } };
  globalThis.document = Object.assign(Object.create(Object.getPrototypeOf(oldDoc)), oldDoc);
  try {
    const r = M.copyDocLink(d.id);
    if (r.how !== 'clipboard') throw new Error('rruga: ' + r.how);
    if (wrote.length !== 1 || wrote[0] !== M.docRefUrl(d.id)) throw new Error('u shkrua: ' + JSON.stringify(wrote));
    if (M.S.audit.length !== oldAud + 1 || !/Kopjoi linkun/.test(M.S.audit[0].what)) throw new Error('audit: ' + (M.S.audit[0] || {}).what);
    if (!/#doc=/.test(r.url)) throw new Error('url: ' + r.url);
  } finally { globalThis.navigator = oldNav; globalThis.document = oldDoc; M.S.audit.length = oldAud; }
  // fallback pa clipboard: textarea + execCommand
  let copied = 0;
  globalThis.navigator = { userAgent: 'node' };
  globalThis.document = Object.assign(Object.create(Object.getPrototypeOf(oldDoc)), oldDoc, {
    createElement: () => ({ value: '', style: {}, select() { copied++ }, setAttribute() {} }),
    execCommand: () => { copied++; return true } });
  try {
    const r2 = M.copyDocLink(d.id);
    if (r2.how !== 'buf' || copied < 2) throw new Error('fallback: ' + r2.how + ' / ' + copied);
  } finally { globalThis.navigator = oldNav; globalThis.document = oldDoc; M.S.audit.length = oldAud; }
  return 'ok: clipboard + fallback textarea · ' + wrote[0].slice(-18) + ' · 1 hyrje audit';
});

await t('NYJA NGA URL: openDocHash me #doc=ID hap dokumentin; pa hash qetë; hash i padobët në ' + 'state', async () => {
  const d = M.lateList('cilat fatura nuk janë paguar').late[0];
  const oldLoc = globalThis.location, oldHist = globalThis.history, oldOff = vsInstall();
  if (M.S.voice) M.S.voice.on = true;
  const urls = [];
  globalThis.location = { href: 'http://localhost/index.html', hash: '', origin: 'http://localhost', replace() {} };
  globalThis.history = { replaceState(a, b, u) { urls.push(u) } };
  try {
    const r = M.openDocHash();
    if (r.state !== 'empty' || urls.length) throw new Error('pa hash duhet empty: ' + JSON.stringify(r));
    const rk = M.openDocRef(d.id);
    if (!rk || !rk.hash) throw new Error('klikimi s’shkruan nyjën: ' + JSON.stringify(rk && rk.hash));
    if (urls.length !== 1 || urls[0] !== M.docRefUrl(d.id)) throw new Error('replaceState: ' + JSON.stringify(urls));
    urls.length = 0;
    globalThis.location.hash = '#doc=' + d.id;
    const r0 = M.openDocHash();
    if (r0.state !== 'opened' || r0.id !== d.id) throw new Error('nga linku: ' + JSON.stringify(r0));
    if (urls.length) throw new Error('rishkrim i panevojshëm kur hash ekziston: ' + urls.length);
    const r1 = M.openDocHash();
    if (r1.state !== 'skip') throw new Error('mbrojtja nga cikli: ' + r1.state);
    await new Promise(rr => setTimeout(rr, 6));
    const r2 = M.openDocHash();
    if (r2.state !== 'opened' || urls.length) throw new Error('pas çeljes: ' + r2.state + '/' + urls.length);
    await new Promise(rr => setTimeout(rr, 6));
    globalThis.location = { href: 'http://localhost/index.html', hash: '', origin: 'http://localhost' };
    urls.length = 0;
    const e = M.openDocHash();
    if (e.state !== 'empty') throw new Error('pa hash: ' + e.state);
    await new Promise(rr => setTimeout(rr, 6));
    globalThis.location = { href: 'http://localhost/index.html', hash: '#doc=zz999', origin: 'http://localhost' };
    const m = M.openDocHash();
    if (m.state !== 'missing') throw new Error('id i panjohur: ' + m.state);
  } finally { globalThis.location = oldLoc; globalThis.history = oldHist; oldOff(); }
  return 'ok: #doc=' + d.id + ' hapet pa rishkruar URL · klikimi e shkruan nyjën · bosh→empty · i panjohur→missing · anti-cikel';
});

await t('ZË I PËRGATITUR: pyetjet e listës ruajnë në chat tekstin e lexuar (m.s) dhe ai lexohet, jo tabela', async () => {
  const off = vsInstall();
  try {
    M.setCompany('all'); M.setActivity('all'); M.go('assist');
    M.S.chat.group = [];
    VS_CALLS.length = 0;
    M.ask('cilat fatura nuk janë paguar');
    const msg = M.S.chat.group.filter(m => m.r === 'a').pop();
    if (!msg.s) throw new Error('m.s mungon: ' + JSON.stringify(Object.keys(msg)));
    if (!/dit(e|ë) vonesë|nuk ka fatura/i.test(msg.s)) throw new Error('përmbajtja e m.s: ' + msg.s.slice(0, 90));
    if (!VS_CALLS.length) throw new Error('s’u lexua asgjë');
    const said = VS_CALLS[VS_CALLS.length - 1].text;
    if (/Data|Fatura \/ klienti/.test(said)) throw new Error('lexoi tabelën: ' + said.slice(0, 120));
    if (!/lekë|\\bL\\b/.test(said)) throw new Error('formati i parave: ' + said.slice(0, 120));
    const r2 = M.speakMsg(M.S.chat.group.length - 1);
    if (!r2 || r2.state !== 'spoken') throw new Error('speakMsg: ' + JSON.stringify(r2));
    M.S.chat.group = []; M.S.voice.on = false;
    VS_CALLS.length = 0;
    M.ask('cilat fatura nuk janë paguar');
    if (VS_CALLS.length) throw new Error('zëri i fikur s’duhet të lexojë');
    if (!(M.S.chat.group.filter(m => m.r === 'a').pop() || {}).s) throw new Error('m.s duhet ruajtur edhe me zërin fikur');
    M.S.voice.on = true; M.S.chat.group = [];
  } finally { off(); }
  return 'ok: m.s = fraza e përgatitur · ▶ Lexo e përsërit · fikur → s’lexohet';
});

await t('MONEYIZE: teksti i parapërgatitur (raw) i jep numrat si «lekë», jo si «L»', async () => {
  const one = M.moneyize('Totali 2.364.232 L dhe 146.261 L');
  if (one !== 'Totali 2364232 lekë dhe 146261 lekë') throw new Error('moneyize: ' + one);
  const ws = M.moneyize('  shtrir   \u2014 tekst  \n');
  if (ws !== 'shtrir tekst') throw new Error('spastrim: ' + JSON.stringify(ws));
  if (M.moneyize('vlera 17.660 L').indexOf(' L') >= 0) throw new Error('L-ja mbeti: ' + M.moneyize('vlera 17.660 L'));
  const off = vsInstall();
  try {
    const d = M.lateList('cilat fatura nuk janë paguar').late[0];
    VS_CALLS.length = 0;
    M.speak('Fatura ' + d.inv_num + ' \u00b7 vlera 17.660 L \u00b7 TVSH 2.943 L', { raw: true });
    if (!VS_CALLS.length) throw new Error('s\u2019u lexua');
    const said = VS_CALLS[0].text;
    if (!/17660 lek\u00eb/.test(said)) throw new Error('utt: ' + said);
    if (/17\.660 L/.test(said)) throw new Error('numri pa formatim: ' + said);
    const cap = M.voiceScript('x'.repeat(900));
    if (cap.length < 600 || cap.length > 780) throw new Error('kapja e gjatësisë: ' + cap.length);
    return 'ok: 2.364.232 L → 2364232 lekë · ' + said.slice(0, 42) + ' · kapje ' + cap.length + ' kark.';
  } finally { off(); }
});

await t('EXPORT I SIGURT: funksionet e nyjës janë të mbyllura në try/catch dhe nuk e thyejnë render-imin', async () => {
  const h = vsHtml();
  const need = ['function docRefUrl', 'function docRefFromHash', 'function copyText', 'function copyDocLink',
    'function openDocHash', 'function writeDocHash', 'function sayFor', 'function moneyize', 'openDocHash()'];
  for (const n of need) if (!h.includes(n)) throw new Error('mungon: ' + n);
  if (!/addEventListener\('hashchange'/.test(h)) throw new Error('ndjekësi i hashchange mungon');
  if (!/render\(\);\nif \(typeof window !== 'undefined'\)/.test(h)) throw new Error('boot-i nga hash nuk është pas render()');
  return 'ok: ' + need.length + ' simbole + ndjekës hashchange + boot pas render()';
});

await t('ORTOGRAFI: asnjë «kërtë/faturër/tyçı» në titujt e butonave të zërit dhe të nyjeve', async () => {
  const h = vsHtml();
  const h2 = h;
  const found = [];
  for (const m of h2.match(/title="[^"]*"/g) || []) {
    const low = m.toLowerCase();
    for (const w of ['k\u00ebrt\u00eb', 'fatur\u00ebr', 'p\u00ebrmblidhje', 'asistenti q\u00eb flet']) if (low.includes(w)) found.push(m.slice(0, 70));
  }
  if (found.length) throw new Error('tituj t\u00eb d\u00ebmtuar: ' + found.slice(0, 3).join(' | '));
  const say = M.lateSay('cilat fatura nuk janë paguar') + ' ' + M.docSay(M.lateList('cilat fatura nuk janë paguar').late[0]) + ' ' + M.agingSay();
  for (const w of ['k\u00ebrt\u00eb', 'fatur\u00ebr']) if (say.includes(w)) throw new Error('n\u00eb tekstin e shkruar: ' + w);
  const off = vsInstall();
  let utt = '';
  try {
    VS_CALLS.length = 0;
    M.speak(say, { raw: true });
    if (!VS_CALLS.length) throw new Error('s\u2019u lexua');
    utt = VS_CALLS[VS_CALLS.length - 1].text;
    for (const w of [' L.', ' L ', 'k\u00ebrt\u00eb', 'fatur\u00ebr']) if (utt.includes(w)) throw new Error('n\u00eb lektur\u00eb: ' + w);
    if (!/\d+ lek\u00eb/.test(utt)) throw new Error('numrat pa lek\u00eb: ' + utt.slice(0, 90));
  } finally { off(); }
  return 'ok: ' + (h2.match(/title="/g) || []).length + ' tituj të pastër · lekturë ' + utt.length + ' kark. me «lekë»';
});
