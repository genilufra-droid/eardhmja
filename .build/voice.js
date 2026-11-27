/* ════════════════════════ §11 ZËRI + NYJET TE FATURAT (asistenti që flet) ════════════════════════
   (1) Asistenti FLET: Web Speech API i vetë shfletuesit (pa rrjet, pa CDN) — zërat e pajisjes me
       përparësi te shqipt (sq/sq-AL), shpejtësi, ndalim; lexohet vetëm përmbledhja, jo SQL/HTML.
   (2) Asistenti tregon GJURMË: çdo numër fature që përmend kthehet në nyje që hap dokumentin.
   (3) Për pagesat jep listë faturë-për-faturë (klienti, vlera, ditët e vonesës, afati) me butonat
       🧾 hap+lexo · 📲 dokumenti fiskal në WhatsApp · 📄 PDF · 🖨 printo, plus një përmbledhje
       PDF që dërgohet vetë dhe lexohet me zë. Të gjithë numrat vijnë nga e njëjta shtresë
       semantike (scopeDocs/daysAgo/fmt) — asistenti nuk shpik shifra. */

/* ---------- konfigurimi i zërit ---------- */
function voiceCfg() {
  if (!S.voice) S.voice = { on: true, rate: 1.06, pitch: 1, vol: 1, uri: '' };
  if (typeof S.voice.on !== 'boolean') S.voice.on = true;
  if (!S.voice.rate) S.voice.rate = 1.06;
  return S.voice;
}
function voiceSet(k, v) {
  const c = voiceCfg();
  if (k === 'on') c.on = (v === true || v === 'true' || v === 1 || v === '1');
  else if (k === 'rate' || k === 'pitch' || k === 'vol') c[k] = Math.max(0.4, Math.min(2.2, +v || 1));
  else c[k] = String(v == null ? '' : v);
  audit('Zëri · ' + k + ': ' + (k === 'on' ? (c.on ? 'ndezur' : 'fikur') : c[k]));
  save();
  if (k === 'on' && !c.on) stopSpeak();
  return c[k];
}
const ttsReady = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
function ttsVoices() {
  if (!ttsReady()) return [];
  let list = [];
  try { list = speechSynthesis.getVoices() || [] } catch (e) { list = [] }
  return [...list].map(v => ({ uri: v.voiceURI, name: v.name, lang: v.lang || '', d: !!v.default, raw: v }))
    .sort((a, b) => (/^sq|^alb/i.test(a.lang) ? -1 : 0) - (/^sq|^alb/i.test(b.lang) ? -1 : 0) || String(a.name).localeCompare(String(b.name)));
}
function ttsPick(list, uri) {
  const L = list || [];
  if (uri) { const f = L.find(v => v.uri === uri); if (f) return f }
  const sq = L.filter(v => /^sq|^alb/i.test(v.lang)); if (sq.length) return sq.find(v => v.d) || sq[0];
  const eu = L.filter(v => /^(en|it|es|de|el|sr|mk|ro|bg)/i.test(v.lang)); if (eu.length) return eu.find(v => v.d) || eu[0];
  return L.find(v => v.d) || L[0] || null;
}
/* ---------- nga HTML e përgjigjes → teksti që lexohet me zë ---------- */
function voiceScript(html) {
  let s = String(html == null ? '' : html);
  s = s.replace(/<details[\s\S]*?<\/details>/gi, ' ');            // SQL-në s'e lexojmë me zë
  s = s.replace(/<button[\s\S]*?<\/button>/gi, ' ');              // butonat hiqen nga lektura
  s = s.replace(/<t[dh][^>]*>/gi, ': ').replace(/<\/tr>/gi, '. ');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');
  s = s.replace(/(\d{1,3}(?:\.\d{3})+|\d+)\s?L(?![a-zA-Z])/g, (m, n) => String(n).replace(/\./g, '') + ' lekë');
  s = s.replace(/[—–]/g, ' ').replace(/…/g, '.');
  s = s.replace(/📲|📄|🖨|🔊|🔇|🎤|⏹|▶|🧾|🔉/g, ' ');
  s = s.replace(/\s*:\s*/g, ': ').replace(/[:,]\s*(?=[.,])/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([.,;?!])/g, '$1');
  s = s.replace(/^[\s.,;:-]+/, '').replace(/(\s*[.,;]\s*)+$/, '').trim();
  if (s.length > 700) {
    const cut = s.slice(0, 700); const k = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    s = (k > 220 ? cut.slice(0, k + 1) : cut.replace(/[,;][^,;]*$/, '.')) + ' Për detajet shiko tek përgjigja me shkrim.';
  }
  return s;
}
/* ---------- leximi ---------- */
function moneyize(t) {
  return String(t == null ? '' : t)
    .replace(/(\d{1,3}(?:\.\d{3})+|\d+)\s?L(?![a-zA-Z])/g, (m, n) => String(n).replace(/\./g, '') + ' lekë')
    .replace(/[—–]/g, ' ').replace(/\s+/g, ' ').trim();
}
function speak(src, opt) {
  opt = opt || {};
  const isHtml = typeof src === 'string' && /<[a-z]/i.test(src);
  const txt = opt.raw ? moneyize(src) : (isHtml ? voiceScript(src) : String(src || '').trim());
  if (!txt) return { state: 'empty', text: '' };
  if (!ttsReady()) return { state: 'unsupported', text: txt };
  const c = voiceCfg(); const v = ttsPick(ttsVoices(), c.uri);
  try { speechSynthesis.cancel() } catch (e) { }
  let u;
  try { u = new SpeechSynthesisUtterance(txt) } catch (e) { return { state: 'error', text: txt } }
  u.lang = (v && v.lang) || 'sq-AL';
  u.rate = +c.rate || 1; u.pitch = +c.pitch || 1; u.volume = c.vol == null ? 1 : +c.vol;
  if (v && v.raw) u.voice = v.raw;
  S.voiceSpoken = (S.voiceSpoken || 0) + 1; S.voiceLast = txt;
  try { speechSynthesis.speak(u) } catch (e) { return { state: 'error', text: txt } }
  return { state: 'spoken', text: txt, lang: u.lang, voice: v ? v.name : 'default (sq-AL)', rate: u.rate, chars: txt.length };
}
function stopSpeak() { if (ttsReady()) { try { speechSynthesis.cancel() } catch (e) { } } return true }
function ttsToggle() {
  const on = voiceSet('on', !voiceCfg().on);
  if (on) { const r = speak('Zëri u ndez. Unë i lexoj përgjigjet me zë.'); if (r.state === 'unsupported') toast('Ky shfletues s’ka motor zëri — nyjet te faturat dhe dokumentet punojnë në çdo rast.') }
  else { stopSpeak(); toast('Zëri u fik.') }
  render(); return on
}
function chatKey() { return S.activityId === 'all' ? (S.companyId === 'all' ? 'group' : S.companyId) : S.activityId }
function speakMsg(mi) {
  const m = ((S.chat || {})[chatKey()] || [])[mi]; if (!m) return null;
  const r = speak(m.r === 'u' ? String(m.t) : (m.s || m.t), m.r === 'a' && m.s ? { raw: true } : undefined);
  if (r.state === 'unsupported') toast('Ky shfletues s’ka motor zëri (Web Speech API).');
  else if (r.state === 'spoken') toast('▶ ' + r.voice + ' · ' + r.chars + ' karaktere, ' + (+r.rate).toFixed(2) + '×.');
  return r;
}
function sayFor(q) {
  if (!lateAsk(q)) return '';
  try { return lateSay(q) } catch (e) { return '' }
}
function voiceAfter(key) {
  const c = voiceCfg(); if (!c.on) return { state: 'off' };
  const msgs = ((S.chat || {})[key || chatKey()] || []);
  const last = [...msgs].reverse().find(m => m.r === 'a');
  if (!last) return { state: 'empty' };
  return last.s ? speak(last.s, { raw: true }) : speak(last.t);
}
function voiceBar() {
  const c = voiceCfg(); const list = ttsVoices(); const cur = ttsPick(list, c.uri);
  return `<div class="voicebar"><span class="mini muted">Zëri</span>
    <button class="btn sm ${c.on ? 'primary' : 'ghost'}" title="Asistenti lexon zë përgjigjet (ndez/fik)" onclick="ttsToggle()">${c.on ? '🔊 Zë: ' + esc(cur ? cur.name.replace(/Microsoft |Online|Natural/g, '').trim() : 'në') : '🔇 Zë: fikur'}</button>
    ${ttsReady() ? `<select class="btn sm ghost" title="Zëri i pajisjes (përparësi te shqipt)" onchange="voiceSet('uri',this.value);render()">
      <option value="">Auto (sq-first)</option>${list.map(v => `<option value="${esc(v.uri)}" ${cur && cur.uri === v.uri ? 'selected' : ''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')}</select>
    <label class="mini muted">Shpejtësia <input type="range" min="0.6" max="1.8" step="0.02" value="${c.rate}" oninput="voiceSet('rate',this.value)" onchange="render()" style="width:100px"> ${(+(c.rate || 1)).toFixed(2)}×</label>
    <button class="btn sm ghost" title="Ndalo leximin" onclick="stopSpeak();toast('Zëri u ndal.')">⏹ Ndalo</button>
    <button class="btn sm ghost" title="Provo zërin" onclick="speak('Përshëndetje. Më pyet cilat fatura nuk janë paguar.')">🔉 Provo</button>`
      : '<span class="mini muted">Ky shfletues s’ka Web Speech API — nyjet te faturat dhe butonat e dokumenteve punojnë gjithësesi.</span>'}
  </div>`;
}
/* ---------- diktim nga mikrofonin (nëse shfletuesi e ka) ---------- */
function micAsk(form) {
  const RC = typeof SpeechRecognition !== 'undefined' ? SpeechRecognition : (typeof webkitSpeechRecognition !== 'undefined' ? webkitSpeechRecognition : null);
  if (!RC) { toast('Diktimi me mikrofon s’mbetështohet këtu — shkruaj pyetjen.'); return null }
  try {
    const rec = new RC(); rec.lang = 'sq-AL'; rec.interimResults = true; rec.maxAlternatives = 1;
    const inp = form && form.q ? form.q : null;
    let acc = ''; if (inp) inp.placeholder = 'Dikto…';
    rec.onresult = e => { for (const r of e.results) acc = r[0].transcript; if (inp) inp.value = acc };
    rec.onend = () => { if (inp) { inp.placeholder = 'Shkruaj pyetjen shqip…'; if (inp.value.trim()) { ask(inp.value); inp.value = '' } } };
    rec.onerror = () => { if (inp) inp.placeholder = 'Shkruaj pyetjen shqip…'; toast('Mikrofoni u refuzua ose s’kapti asgjë.') };
    rec.start(); return rec
  } catch (e) { toast('Mikrofoni s’hapet: ' + e.message); return null }
}
/* ---------- nyjet: çdo numër fature në tekst bëhet lidhje ---------- */
const DOCREF_RE = /\b\d{1,4}\/20\d{2}\b/g;
function docMap() {
  const m = new Map();
  for (const d of (S.docs || [])) { if (d.inv_num) m.set(String(d.inv_num), d.id) }
  return m;
}
function docLinks(html) {
  const s = String(html == null ? '' : html);
  if (!/[0-9]{1,4}\/20[0-9]{2}/.test(s)) return s;
  const map = docMap(); if (!map.size) return s;
  const parts = s.split(/(<[^>]*>)/);
  for (let i = 0; i < parts.length; i += 2) {
    const t = parts[i];
    if (!t || t.indexOf('/') < 0) continue;
    parts[i] = t.replace(DOCREF_RE, num => {
      const id = map.get(num); if (!id) return num;
      let d = null; for (const x of S.docs) { if (x.id === id) { d = x; break } }
      const pal = d && d.counterparty ? ' · ' + d.counterparty.name : '';
      return `<a class="doclink" title="${esc('Hap faturën ' + num + pal)}" onclick="event.stopPropagation();openDocRef('${id}')">${num}</a>`;
    });
  }
  return parts.join('');
}
const palName = d => (d && d.counterparty && d.counterparty.name) || 'pa emër';
function docSay(d) {
  const von = d.pay_deadline && !d.paid ? daysAgo(d.pay_deadline) : 0;
  const pag = d.paid
    ? 'E paguar' + (d.paid_at ? ' me datë ' + d.paid_at : '')
    : d.pay_deadline
      ? (von > 0 ? 'E papaguar, ' + von + ' ditë me vonesë, afati ' + d.pay_deadline : 'E papaguar, ende në afat deri më ' + d.pay_deadline)
      : 'E papaguar, pa afat pagese';
  return 'Fatura ' + d.inv_num + ', datë ' + d.date + ', ' + palName(d) + ' · '
    + kindLbl(d.kind) + ', aktiviteti ' + (act(d.activity_id) ? act(d.activity_id).name : '—')
    + ', kompania ' + (co(d.company_id) ? co(d.company_id).name : '—') + '. '
    + 'Vlera ' + fmt(d.total) + ' (pa TVSH ' + fmt(d.total_wo_vat || 0) + ', TVSH ' + fmt(d.vat || 0) + '). '
    + pag + '. Statusi ' + (d.status === 'posted' ? 'i regjistruar në libra' : 'në rregullim')
    + (d.fic ? '. NIVF ' + d.fic : '') + (d.iic ? ', IIC ' + d.iic : '') + '.';
}
/* ---------- nyja e thellë: index.html#doc=ID (link që dërgohet me WhatsApp/e-mail) ---------- */
const DOCREF_HASH = '#doc=';
function docRefUrl(id) {
  const here = (typeof location !== 'undefined' && location.href) ? String(location.href) : 'index.html';
  return here.split('#')[0] + DOCREF_HASH + String(id == null ? '' : id).replace(/[^A-Za-z0-9_-]/g, '');
}
function docRefFromHash(h) {
  const raw = (h == null) ? ((typeof location !== 'undefined' && location.hash) ? String(location.hash) : '') : String(h);
  const m = /(?:^|[#&])doc=([A-Za-z0-9_-]{1,24})/.exec(raw);
  return m ? m[1] : '';
}
function copyText(t) {
  const txt = String(t == null ? '' : t);
  try { if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt); return 'clipboard' } } catch (e) { }
  try {
    const ta = document.createElement('textarea'); ta.value = txt;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand ? document.execCommand('copy') : false;
    document.body.removeChild(ta);
    return ok ? 'buf' : 'fail';
  } catch (e) { return 'fail' }
}
function copyDocLink(id) {
  const url = docRefUrl(id);
  const how = copyText(url);
  toast(how === 'fail' ? 'Kopjoje vetë: ' + url : '🔗 Linku i faturës u kopjua (' + how + '). Hap dokumentin te personi që e merr.');
  const d = (S.docs || []).find(x => x.id === id) || null;
  audit('Kopjoi linkun e faturës ' + (d ? d.inv_num : id) + ' (' + how + ')');
  return { url, how, doc: d };
}
let __hashLock = 0;
function openDocHash() {
  const id = docRefFromHash();
  if (!id) return { state: 'empty', id: '' };
  if (__hashLock) return { state: 'skip', id };
  __hashLock = 1;
  try {
    const r = openDocRef(id);
    return { state: r ? 'opened' : 'missing', id, voice: r ? r.voice : '' };
  } finally { try { setTimeout(() => { __hashLock = 0 }, 0) } catch (e) { __hashLock = 0 } }
}
function writeDocHash(id) {
  try {
    if (typeof history !== 'undefined' && history.replaceState && typeof location !== 'undefined') {
      if ((location.hash || '') !== DOCREF_HASH + id) history.replaceState(null, '', docRefUrl(id));
      return true;
    }
  } catch (e) { }
  return false;
}
function openDocRef(id) {
  const d = (S.docs || []).find(x => x.id === id); if (!d) { toast('Dokumenti nuk u gjet'); return null }
  const hash = writeDocHash(id);
  showDoc(id);
  const r = voiceCfg().on ? speak(docSay(d), { raw: true }) : { state: 'off' };
  return { doc: d, voice: r.state, hash, url: docRefUrl(id) };
}
function jumpDocRef(id) {
  const d = (S.docs || []).find(x => x.id === id); if (!d) return null;
  inboxFilter.q = d.inv_num; inboxFilter.kind = 'all'; S.view = 'inbox'; save(); render();
  toast('Në dokumente u filtrua: ' + d.inv_num); return d;
}
function readDocRef(id) {
  const d = (S.docs || []).find(x => x.id === id); if (!d) return { state: 'empty' };
  const r = speak(docSay(d), { raw: true });
  if (r.state === 'unsupported') { showDoc(id); toast('S’ka motor zëri — hapa faturën.') }
  return r;
}
/* ---------- orientimi i pyetjes: pagesa / fatura pa pagesë ---------- */
const UNP_Q = /(pa\s*paguar|papaguar|nuk\s*jan[eë]\s*paguar|nuk\s*esht[eë]\s*paguar|e\s*papaguar|me\s*vones|të\s*vonuara|vones|borxh|detyrim|kujtes|aging|të\s*paguara|kanë\s*paguar|kërko\s*pages)/i;
const UNP_CTX = /(fatur|dokument|klient|kujtes|borxh|detyrim|aging|pages|von)/i;
const PAID_Q = /(të\s*paguara|kanë\s*paguar|janë\s*paguar|arkëtuar)/i;
function partyIn(q) {
  const names = [];
  for (const d of (S.docs || [])) { const n = d.counterparty && d.counterparty.name; if (n && names.indexOf(n) < 0) names.push(n) }
  const norm = s => String(s).toLowerCase().replace(/ë/g, 'e').replace(/ç/g, 'c').replace(/[^a-z0-9 ]/g, ' ');
  const qn = ' ' + norm(q) + ' ';
  for (const n of names) {
    for (const w of norm(n).split(/\s+/)) {
      if (w.length > 3 && !/^(sh|pk|pjs|the|and|company|trade|group|logore)$/.test(w) && qn.includes(' ' + w)) return n;
    }
  }
  return null;
}
function lateList(q) {
  const cons = S.companyId === 'all';
  let aid = S.activityId;
  for (const a of ACTIVITIES) { const k = a.name.toLowerCase().split(' ')[0]; if (k.length > 3 && String(q || '').toLowerCase().includes(k) && (cons || a.company_id === S.companyId)) aid = a.id }
  const month = /(shtator|septem)/.test(q || '') ? '2026-09' : /tetor/.test(q || '') ? '2026-10' : null;
  const party = partyIn(q || '');
  const scope = scopeDocs(month ? { activityId: aid, month } : { activityId: aid }).filter(d => d.status === 'posted');
  const open = scope.filter(d => d.kind === 'sale' && !d.paid);
  const paid = scope.filter(d => d.kind === 'sale' && d.paid);
  const late = open.filter(d => d.pay_deadline && d.pay_deadline < TODAY).sort((a, b) => a.pay_deadline < b.pay_deadline ? -1 : 1);
  const due = open.filter(d => late.indexOf(d) < 0);
  const weOwe = scope.filter(d => d.kind !== 'sale' && !d.paid && d.pay_deadline && d.pay_deadline < TODAY).sort((a, b) => a.pay_deadline < b.pay_deadline ? -1 : 1);
  const f = party ? (list => list.filter(d => palName(d) === party)) : (list => list);
  const sum = list => list.reduce((t, d) => t + d.total, 0);
  return {
    aid, cons, month, party, scope, open: f(open), late: f(late), due: f(due), paid: f(paid),
    list: f(PAID_Q.test(q || '') ? paid : open), weOwe, sum,
    scopeLabel: aid !== 'all' ? act(aid).name : (cons ? 'Grupi (konsoliduar)' : co(S.companyId).name)
  };
}
function invCell(d) {
  return `<a class="doclink" title="${esc('Hap ' + d.inv_num + ' · ' + palName(d))}" onclick="event.stopPropagation();openDocRef('${d.id}')">${esc(d.inv_num)}</a>`
    + ` <span class="muted small">${esc(palName(d))}</span>`;
}
function actCell(d) {
  const sale = d.kind === 'sale' && !d.paid;
  return `<td class="act" onclick="event.stopPropagation()">`
    + (sale ? `<button class="icob" title="Kërko dokumentin nga easyPos dhe dërgoje në WhatsApp" onclick="waSendDoc('${d.id}',event)">📲</button>` : '')
    + `<button class="icob" title="Hap faturën (lexohet me zë)" onclick="openDocRef('${d.id}')">🧾</button>`
    + `<button class="icob" title="Kopjo linkun e faturës (hap këtë skedar me nyjën #doc=ID)" onclick="copyDocLink('${d.id}')">🔗</button>`
    + `<button class="icob" title="Fatura si PDF" onclick="pdfInvoice('${d.id}')">📄</button>`
    + `<button class="icob" title="Printo" onclick="showDoc('${d.id}');printNow('modal')">🖨</button>`
    + `<button class="icob" title="Vërej si e paguar" onclick="markPaid('${d.id}')">✓</button></td>`;
}
function lateTable(list, head) {
  const rows = list.slice(0, 12).map(d => {
    const von = d.pay_deadline ? daysAgo(d.pay_deadline) : 0;
    return [d.date, invCell(d), (act(d.activity_id) || { name: '—' }).name, fmt(d.total),
    d.pay_deadline ? (von > 0 ? '<span class="neg">' + von + ' ditë vonesë</span>' : '<span class="muted">në afat · ' + d.pay_deadline + '</span>') : '<span class="muted">pa afat</span>', actCell(d)];
  });
  const more = list.length > 12 ? `<tr><td colspan="6" class="mini muted">… dhe ${list.length - 12} të tjera — butoni 📄 më poshtë jep të gjitha në PDF.</td></tr>` : '';
  return `<table><tr><th>Data</th><th>${head}</th><th>Aktiviteti</th><th class="num">Me TVSH</th><th>Statusi i pagesës</th><th class="act">Veprimi</th></tr>${rows.join('')}${more}</table>`;
}
function lateAnswer(q) {
  const L = lateList(q);
  const qSql = `select d.date, d.inv_num, d.counterparty ->> 'name' as pala, a.name as aktiviteti,
       d.total, d.pay_deadline, (date 'TODAY' - d.pay_deadline) as dite_vones, d.fic, d.iic
  from documents d join activities a on a.id = d.activity_id
  where d.kind = 'sale' and d.status = 'posted' and not d.paid${L.aid !== 'all' ? `\n  and d.activity_id = '${L.aid}'` : ''}${L.month ? `\n  and to_char(d.date,'YYYY-MM') = '${L.month}'` : ''}${L.party ? `\n  and d.counterparty ->> 'name' = '${L.party}'` : ''}
  order by d.pay_deadline nulls last;`.replace('date \'TODAY\'', `'${TODAY}'::date`);
  const totOpen = L.sum(L.open), totLate = L.sum(L.late), totDue = L.sum(L.due), totPaid = L.sum(L.paid);
  const byClient = {};
  for (const d of L.open) { const k = palName(d); const o = (byClient[k] = byClient[k] || { n: 0, v: 0, late: 0 }); o.n++; o.v += d.total; if (d.pay_deadline && d.pay_deadline < TODAY) o.late++ }
  const top = Object.entries(byClient).sort((a, b) => b[1].v - a[1].v).slice(0, 4);
  const older60 = L.late.filter(d => daysAgo(d.pay_deadline) > 60);
  const lead = `<b>${esc(L.scopeLabel)}</b>${L.month ? ' · ' + MONTH_NAME[L.month] : ''}${L.party ? ' · klienti <b>' + esc(L.party) + '</b>' : ''}:
  <b>${L.open.length}</b> fatura shitjeje të papaguara, total <b>${fmt(totOpen)}</b>. Nga to
  <span class="neg"><b>${L.late.length}</b> pas afatit (${fmt(totLate)})</span>${L.due.length ? `, ${L.due.length} ende në afat (${fmt(totDue)})` : ''}.${L.paid.length ? ` Të arkëtuara: ${L.paid.length} (${fmt(totPaid)}).` : ''}
  ${older60.length ? `<span class="neg"> ${older60.length} kalon 60 ditë vonesë (${fmt(L.sum(older60))}) — rekomandohet kërkese me shkrim.</span>` : ''}`;
  const worst = L.late.slice(0, 3).map(d => `<a class="doclink" title="afati ${d.pay_deadline}" onclick="event.stopPropagation();openDocRef('${d.id}')">${esc(d.inv_num)}</a> (${daysAgo(d.pay_deadline)} ditë)`).join(', ');
  return `<b>${L.list.length ? 'Faturat që presin pagesë — hap ose dërgo secilën' : 'Pagesat — gjendja është e pastër'}</b><br>${lead}
  ${L.late.length ? `<div class="mini" style="margin-top:4px">Më të vonuarat: ${worst}</div>` : ''}
  ${L.list.length ? lateTable(L.list, ('Fatura / ' + (String(q).match(/furnitor|blerje|pagu.*furn/i) ? 'furnitori' : 'klienti'))) : `<div class="mini muted" style="margin-top:6px">${L.paid.length ? 'Krejt ' + L.paid.length + ' faturat e shitjeje janë të arkëtuara (' + fmt(totPaid) + ').' : 'Asnjë faturë shitjeje me këto filtra.'}</div>`}
  ${top.length ? `<div class="mini muted" style="margin-top:6px">Përqendrimi i borxhit: ${top.map(([n, x]) => esc(n) + ' <b>' + fmt(x.v) + '</b> (' + x.n + (x.late ? ', ' + x.late + ' me vonesë' : '') + ')').join(' · ')}</div>` : ''}
  ${L.weOwe.length ? `<div style="margin-top:10px"><b>Edi ne u kemi mbetur borxh</b> <span class="mini muted">${L.weOwe.length} fatura blerjeje/shpenzime pas afatit (${fmt(L.sum(L.weOwe))})</span>${lateTable(L.weOwe, 'Fatura / furnitori')}</div>` : ''}
  <div class="flex" style="gap:8px;margin-top:10px;flex-wrap:wrap">
    <button class="btn sm primary" title="Përmbledhje PDF e të gjitha faturave të papaguara — dërgohet dhe lexohet me zë" onclick="latePackSend(this.closest('.msg') ? '${esc(q).replace(/'/g, '')}' : '')">📄 Dërgo përmbledhjen (PDF + zë)</button>
    ${L.late.length ? `<button class="btn sm ghost" title="Dokumenti fiskal i faturës më të vonuar, në WhatsApp" onclick="waSendDoc('${L.late[0].id}',event)">📲 Kujtesë: ${esc(palName(L.late[0]))}</button>` : ''}
    <button class="btn sm ghost" onclick="xlsxLate()">⬇ Excel i të papaguarave</button>
    <button class="btn sm ghost" onclick="jumpDocRef('${(L.list[0] || L.open[0] || { id: '' }).id}')">🔎 Hap filtrin në dokumente</button>
    <button class="btn sm ghost" onclick="speak(lateSay('${esc(q).replace(/'/g, '')}'), {raw:true})">🔊 Përsërit me zë</button>
  </div>
  <details><summary>SQL i ekzekutar</summary><pre>${esc(qSql)}</pre></details>`;
}
function lateSay(q) {
  const L = lateList(q);
  if (!L.open.length) return 'Për ' + L.scopeLabel + ' nuk ka fatura të papaguara' + (L.month ? ' në ' + MONTH_NAME[L.month] : '') + '.';
  const per = L.late.slice(0, 6).map(d => 'fatura ' + d.inv_num + ' te ' + palName(d) + ', ' + fmt(d.total) + ', ' + daysAgo(d.pay_deadline) + ' ditë vonesë');
  const dueTxt = L.due.slice(0, 3).map(d => 'fatura ' + d.inv_num + ' te ' + palName(d) + ', ' + fmt(d.total) + ', afati ' + d.pay_deadline);
  const rest = L.open.length > per.length + dueTxt.length ? 'Tjera ' + (L.open.length - per.length - dueTxt.length) + ' fatura në listën me nyje poshtë. ' : '';
  return (L.scopeLabel === 'Grupi (konsoliduar)' ? 'Në grup' : 'Për ' + L.scopeLabel) + ': ' + L.open.length + ' fatura të papaguara, gjithsej ' + fmt(L.sum(L.open)) + '. '
    + (per.length ? 'Me vonesë: ' + per.join('; ') + '. ' : 'Asnjë me vonesë. ')
    + (dueTxt.length ? 'Në afat: ' + dueTxt.join('; ') + '. ' : '') + rest
    + (L.weOwe.length ? 'Ne jemi pas afatit te ' + L.weOwe.length + ' furnitorë, gjithsej ' + fmt(L.sum(L.weOwe)) + '.' : 'Nuk kemi detyrimet pas afatit ndaj furnitorëve.');
}
function agingSay() {
  const a = agingRows();
  const mx = [...a.rows].sort((x, y) => y.list.reduce((s, d) => s + d.total, 0) - x.list.reduce((s, d) => s + d.total, 0))[0];
  return 'Mosha e faturave. Detyrimet tona totale ' + fmt(a.payTot + a.notDueTot) + ', nga të cilat ' + fmt(a.payTot)
    + ' janë pas afatit në ' + a.pay.length + ' fatura. Që na kanë borxh klientët: ' + fmt(a.recTot) + ' në ' + a.rec.length
    + ' fatura. Grupi më i rëndë: ' + mx.l + ' me ' + fmt(mx.list.reduce((s, d) => s + d.total, 0)) + '.';
}
function latePackSend(q) {
  const L = lateList(q || '');
  const cols = ['Data', 'Fatura', 'Pala', 'Aktiviteti', 'Vlera', 'Gjendja'];
  const rows = L.open.map(d => [d.date, d.inv_num, palName(d), (act(d.activity_id) || { name: '—' }).name, fmt(d.total),
  d.pay_deadline ? (d.pay_deadline < TODAY ? daysAgo(d.pay_deadline) + ' ditë vonesë' : 'në afat ' + d.pay_deadline) : 'pa afat']);
  const sayText = lateSay(q || '');
  const linkList = L.open.slice(0, 12).map(d => d.inv_num + ' \u00b7 ' + palName(d) + ' \u2192 ' + docRefUrl(d.id));
  const text = (linkList.length
    ? "NYJET PËR SECILËN FATURË — hapeni këtë skedar me to:\n" + linkList.join('\n') + '\n\n'
    : '') + sayText;
  const bytes = pdfDoc({
    title: 'FATURA QË PRESIN PAGESË · ' + L.scopeLabel,
    sub: TODAY + ' · ' + rows.length + ' fatura · ' + fmt(L.sum(L.open)) + ' · prej tyre ' + L.late.length + ' pas afatit (' + fmt(L.sum(L.late)) + ')',
    footer: L.scopeLabel + ' · AutoPilot Faturash · të dhënat nga documents (lexim i vetëm)',
    landscape: true, size: 8.8,
    blocks: [{ t: 'title' }, { t: 'text', s: sayText, size: 9, gap: 16 }, { t: 'table', head: cols, rows, numFrom: 4 },
    { t: 'text', s: 'NYJET: \u00e7do rresht hap fatur\u00ebn n\u00eb k\u00ebt\u00eb skedar (index.html#doc=\u2026)', size: 8, bold: true, gap: 12 },
    ...linkList.map(x => ({ t: 'text', s: x, size: 7.6, gap: 10 })),
    { t: 'text', s: 'Dokumentet fiskale (NIVF/IIC) merren nga easyPos Self Care me kodin unik IIC t\u00eb secil\u00ebs fatur\u00eb.', size: 8, gap: 16 }],
  });
  const name = 'Fatura-te-papaguara-' + TODAY + '.pdf';
  const file = typeof File === 'function' ? new File([bytes], name, { type: 'application/pdf' }) : null;
  return shareFile({ file, name, bytes, text }).then(r => {
    if (r === 'shared') { speak(sayText, { raw: true }); toast('Përmbledhja shkoi për WhatsApp (' + (bytes.length / 1024).toFixed(0) + ' KB) dhe po lexohet me zë.') }
    else {
      dlBin(name, bytes, 'application/pdf');
      if (typeof window !== 'undefined' && window.open) { try { window.open('https://wa.me/?text=' + encodeURIComponent(text.slice(0, 1200)), '_blank', 'noopener') } catch (e) { } }
      speak(sayText, { raw: true });
      toast('U shkarkua ' + name + ' (' + (bytes.length / 1024).toFixed(0) + ' KB) + përmbledhja u lexua me zë.');
    }
    return { state: r, name, bytes: bytes.length, rows: rows.length, links: linkList.length, text: text.slice(0, 60) };
  });
}
function xlsxLate() {
  const L = lateList('cilat fatura nuk janë paguar');
  const cols = ['Data', 'Fatura', 'Pala', 'Aktiviteti', 'Kompania', 'Pa TVSH', 'TVSH', 'Me TVSH', 'Afati', 'Ditë vonesë', 'E paguar', 'NIVF (FIC)', 'IIC'];
  const rows = [...L.open, ...L.paid].sort((a, b) => (a.pay_deadline || '9999') < (b.pay_deadline || '9999') ? -1 : 1)
    .map(d => [d.date, d.inv_num, palName(d), (act(d.activity_id) || { name: '—' }).name, (co(d.company_id) || { name: '—' }).name,
    d.total_wo_vat, d.vat || 0, d.total, d.pay_deadline || '', d.pay_deadline && !d.paid ? daysAgo(d.pay_deadline) : '', d.paid ? 'po' : 'jo', d.fic || '', d.iic || '']);
  const kinds = [null, null, null, null, null, XF.L, XF.L, XF.L, null, XF.int, null, null, null];
  xlsxSheets([tabSheet('Të papaguara', cols, rows, kinds, 'Faturat e shitjeje të papaguara (me vonesë) + të arkëtuara, sipas afatit.')], 'Fatura-te-papaguara-' + TODAY);
  toast('⬇ Excel me ' + rows.length + ' fatura.');
  S.__lateRows = rows.length;
  return rows.length;
}
/* ---------- integrimi me logjikën ekzistuese ---------- */
function lateAsk(q) {
  const low = String(q == null ? '' : q).toLowerCase();
  const ctx = /(fatur|dokument|klient|ark[e\u00eb]|kujtes|pages|detyrim|borxh|hall[e\u00eb])/i.test(low);
  const list = UNP_Q.test(low) || UNP_CTX.test(low)
    || /(hapura|t[e\u00eb] hapura|pa afat|link|lidhje|d[e\u00eb]rgo|p[e\u00eb]rmbledhje|p[e\u00eb]rgjigje|paguar)/i.test(low);
  const dur = /sa\s+(koh[e\u00eb]|koha|dit(e|\u00eb)|dite)\b/.test(low);
  const dbg = /shpjego|si\s*punon|kod|sql/i.test(low);
  return !!(ctx && !dbg && (list || dur));
}
function answerEx(q) {
  if (!lateAsk(q)) return answer(String(q == null ? '' : q));
  let out = '';
  try { out = lateAnswer(String(q == null ? '' : q)) } catch (e) { return answer(String(q)) + '<div class="mini muted">Lista e faturave s\u2019u gjenerua: ' + esc(e.message) + '</div>' }
  if (/link|lidhje|d[e\u00eb]rgo/i.test(String(q == null ? '' : q).toLowerCase())) {
    out += '<div class="mini muted">Nyja 🧾 te secili rresht hap dokumentin dhe e lexon me z\u00eb; 🔗 kopjon linkun; 📲 e d\u00ebrgon te klienti me WhatsApp, 📄 e jep si PDF.</div>';
  }
  return out;
}
function msgSpeak(m, mi) {
  return `<div class="msgfoot"><button class="btn sm ghost" title="Lexo këtë mesazh me zë" onclick="speakMsg(${mi})">▶ Lexo</button>`
    + (m.r === 'a' ? `<button class="btn sm ghost" title="Ndalo" onclick="stopSpeak()">⏹</button><span class="mini muted">numrat e faturave janë nyje — kliko për dokumentin</span>` : '')
    + `</div>`;
}
