/* ── NINA LIVE (nv) · dritarja e madhe e asistentës me zë dhe avatar ─────────────
   Si funksionon: FOL → SHKRUAJ LIVE → KUPTO (porta `nina-act`) → LEXO PËRMBLEDHJEN →
   PYET PËR KONFIRMIM → VEPRO vetëm pas konfirmimit. Asnjë shkrim pa `confirm:true`,
   asnjë fshirje, çelësa vetëm te Edge Secrets (browser-i flet me JWT-në e sesionit).
   Riuza: `ninaTalkFetch` (auth + CORS), `nina-voice` (ASR/TTS), `ninaSpeak` (zë i
   pajisjes si reserve), `S`/`TODAY`/`esc`/`toast`/`fmt` të faqes. Nuk prek NTK-në:
   kur kjo dritare merr mikrofonin, dok-u i vogël çarmatoset (një kanal = një dëgjues). */
const NV = { open: false, st: 'online', lvl: 0, tail: 2500, gap: 600, thr: 0.012,
  transcript: '', heard: '', segs: [], draft: null, fields: [], meta: null, token: '',
  awaiting: 'none', muted: false, listening: false, speaking: false, pending: false,
  role: '', owner: true, canAct: true, mic: 'unknown', err: '', chunks: [], rec: null,
  stream: null, ac: null, node: null, src: null, an: null, t0: 0, last: 0, sil: 0,
  log: [], docId: null, edits: 0, danger: null, needSecond: false, skip: [], miss: [], ask: '' };
const NV_T = {
  sq: { online: 'Online', listen: 'Po dëgjoj', write: 'Po shkruaj', plan: 'Po përgatis kërkesën',
    confirm: 'Po pres konfirmimin', run: 'Po ekzekutoj', no: 'Mikrofoni s\u2019punon këtu',
    yes: 'Po, konfirmo', edit: 'Jo, ndrysho', cancel: 'Anulo', again: 'Çfarë dëshiron të ndryshoj?',
    orig: 'Origjinali i thënë', draft: 'Ç\u2019kuptova', lock: 'Veprimet i ka vetëm Pronari',
    hap: 'Hap arkivin', m: 'Hesht', cl: 'Mbyll', talk: 'Fol', stop: 'Ndalo', type: 'Shkruaj kërkesën këtu' },
  en: { online: 'Online', listen: 'Listening', write: 'Transcribing', plan: 'Preparing your request',
    confirm: 'Waiting for confirmation', run: 'Executing', no: 'Microphone unavailable here',
    yes: 'Yes, confirm', edit: 'No, change it', cancel: 'Cancel', again: 'What should I change?',
    orig: 'Original words', draft: 'What I understood', lock: 'Only the owner may act',
    hap: 'Open archive', m: 'Mute', cl: 'Close', talk: 'Talk', stop: 'Stop', type: 'Type the request here' },
};
function nvT() { return NV_T[(typeof NINA !== 'undefined' && NINA.lang === 'en') ? 'en' : 'sq'] }
function nvSt(k, msg) { NV.st = k; if (msg) NV.err = String(msg).slice(0, 180); try { nvPaint() } catch (e) { } }
/** Avatari origjinal (SVG i brendshëm: asnjë kërkesë rrjeti, mban edhe në preview).
   goja lëviz me `lvl` (RMS i mikrofonit kur dëgjon, i audios kur flet). */
function nvAvatar(st, lvl) {
  const l = Math.max(0, Math.min(1, +lvl || 0));
  const ry = st === 'listen' ? 2 + l * 9 : st === 'run' || st === 'confirm' ? 3 + l * 7 : 2.2;
  const ring = st === 'listen' ? 'stroke-dasharray:6 5;animation:nvspin 2.4s linear infinite'
    : st === 'run' ? 'stroke-dasharray:3 7;animation:nvspin 1s linear infinite'
      : st === 'plan' || st === 'write' ? 'stroke-dasharray:14 6;animation:nvspin 4s linear infinite' : '';
  const hue = { listen: '#38e1c0', plan: '#7cc4ff', confirm: '#ffd166', run: '#ff9f6e', no: '#ff7a90' }[st] || '#2bd9ab';
  return '<svg viewBox="0 0 120 120" width="104" height="104" aria-hidden="true" class="nv-av">'
    + '<defs><linearGradient id="nvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + hue + '"/><stop offset="1" stop-color="#0d7a76"/></linearGradient></defs>'
    + '<circle cx="60" cy="60" r="55" fill="rgba(255,255,255,.04)" stroke="url(#nvg)" stroke-width="2" style="' + ring + '"/>'
    + '<circle cx="60" cy="60" r="46" fill="rgba(4,26,28,.55)" stroke="rgba(255,255,255,.10)"/>'
    + '<path d="M32 54q28-26 56 0-4 26-28 26T32 54z" fill="rgba(255,255,255,.06)"/>'
    + '<circle cx="47" cy="54" r="4.2" fill="#eafffb"/><circle cx="73" cy="54" r="4.2" fill="#eafffb"/>'
    + '<ellipse cx="60" cy="74" rx="' + (7 + l * 5).toFixed(1) + '" ry="' + ry.toFixed(1) + '" fill="url(#nvg)"/>'
    + '<path d="M44 40q6-5 12 0M64 40q6-5 12 0" stroke="rgba(255,255,255,.35)" fill="none" stroke-width="1.6" stroke-linecap="round"/>'
    + '</svg>';
}
function nvBadge() {
  const c = NV.canAct ? (NV.owner ? 'ok' : 'no') : 'no';
  return '<span class="nv-badge ' + c + '"><b></b>' + esc(NV.st === 'online' ? nvT().online : nvT()[{ listen: 'listen', write: 'write', plan: 'plan', confirm: 'confirm', run: 'run', no: 'no' }[NV.st] || 'online'])
    + (NV.canAct ? '' : ' · ' + nvT().lock) + '</span>';
}
function nvDraftCard() {
  if (!NV.draft) return '';
  const f = NV.fields || [];
  const co = NV.meta && NV.meta.company ? esc(String(NV.meta.company)) : '';
  return '<div class="nv-card"><h4>' + esc(nvT().draft) + (NV.meta && NV.meta.action ? ' · ' + esc(NV.meta.action === 'edit_document' ? 'ndryshim' : 'krijim') : '')
    + (co ? '</h4><h4 class="nv-co">kompania: <b>' + co + '</b>' : '</h4>')
    + (f.length ? '<table>' + f.map((x) => '<tr><th>' + esc(x.label) + '</th><td>' + esc(String(x.value)) + (NV.meta && NV.meta.filled && NV.meta.filled[x.k] === 'model' ? ' <i>(model)</i>' : '') + '</td></tr>').join('') + '</table>' : '<p class=nv-neg>Asnjë fushë nuk u plotësua me siguri.</p>')
    + ((NV.miss || []).length ? '<p class="nv-neg">Mungon: ' + NV.miss.map((x) => esc(x)).join(' · ') + '</p>' : '')
    + ((NV.meta && NV.meta.unclear || []).length ? '<p class="nv-warn">Jam i pasigurt për këtë pjesë: ' + NV.meta.unclear.map((x) => esc(x)).join(' · ') + '</p>' : '')
    + ((NV.skip || []).length ? '<p class="nv-skip">S\u2019ruhet (s\u2019ekziston në këtë regjistër): ' + NV.skip.map((x) => esc(x)).join(' · ') + '</p>' : '')
    + ((NV.meta && NV.meta.fixed || []).length ? '<p class="nv-warn">⚠ ' + NV.meta.fixed.map((x) => esc(x)).join(' · ') + '</p>' : '')
    + '</div>';
}
function nvBtns() {
  const w = NV.awaiting === 'confirm' || NV.awaiting === 'danger';
  const one = NV.awaiting === 'danger'
    ? '<button class="yes" onclick="nvConfirm(true)">Po, jam i sigurt</button><button class="no" onclick="nvCancel()">Anulo</button>'
    : '<button class="yes" ' + (NV.pending || !NV.canAct || (NV.miss || []).length ? 'disabled' : '') + ' onclick="nvConfirm(false)">' + esc(nvT().yes) + '</button>'
    + '<button class="edit" onclick="nvAskEdit()">' + esc(nvT().edit) + '</button>'
    + '<button class="cancel" onclick="nvCancel()">' + esc(nvT().cancel) + '</button>';
  return '<div class="nv-acts">' + one
    + '<span class="nv-hint">' + (NV.pending ? 'Po dërgohet…' : !NV.canAct ? nvT().lock : (NV.miss || []).length ? 'Plotëso të munguarat me zë ose me tekst' : 'ose thuaj «po» / «jo»') + '</span></div>'
    + (w || NV.draft ? '' : '<div class="nv-acts"><button class="rec" onclick="nvArm()">' + (NV.listening ? esc(nvT().stop) : '🎙 ' + esc(nvT().talk)) + '</button></div>');
}
function nvHtml() {
  const sup = NV.mic === 'no';
  return '<div class="nv-sheet" role="dialog" aria-modal="true" aria-label="Nina Live">'
    + '<div class="nv-top">' + nvAvatar(NV.st, NV.lvl)
    + '<div class="nv-h"><div class="nv-nm">Nina <span>· asistentja me zë</span></div>' + nvBadge()
    + '<div class="nv-lv"><i style="width:' + Math.round(Math.min(100, NV.lvl * 260)) + '%"></i></div></div>'
    + '<div class="nv-x"><button title="' + esc(nvT().m) + '" aria-pressed="' + (NV.muted ? 'true' : 'false') + '" onclick="nvToggleMute()">' + (NV.muted ? '🔇' : '🔊') + '</button>'
    + '<button title="' + esc(nvT().cl) + '" onclick="nvClose()">✕</button></div></div>'
    + (NV.err ? '<div class="nv-err">' + esc(NV.err) + '</div>' : '')
    + '<div class="nv-tx' + (NV.heard ? ' hot' : '') + '">' + (NV.heard ? esc(NV.heard) : (NV.listening ? '…dëgjoj, flisni' : 'P.sh. «regjistro faturën 4145 për Alustil, 120 mijë lekë pa TVSH, datë 3 dhjetor»')) + '</div>'
    + (NV.transcript ? '<details class="nv-orig"><summary>' + esc(nvT().orig) + '</summary><p>' + esc(NV.transcript) + '</p></details>' : '')
    + nvDraftCard() + nvBtns()
    + (sup ? '<div class="nv-note">' + esc(nvT().no) + ' — ' + (NV.micWhy ? esc(NV.micWhy) + '. ' : '') + 'audio-n e dërgoj te serveri për transkriptim; nëse dështon, shkruaj.' + '</div>' : '')
    + '<form class="nv-type" onsubmit="event.preventDefault();nvSendText(this.v.value);this.v.value=\'\'">'
    + '<input name="v" placeholder="' + esc(nvT().type) + '" autocomplete="off"><button type="submit">↵</button></form>'
    + (NV.log.length ? '<div class="nv-log">' + NV.log.slice(-6).map((x) => '<div class="' + x.r + '"><b>' + esc(x.w) + '</b>' + esc(x.t) + '</div>').join('') + '</div>' : '')
    + '<div class="nv-foot">' + esc(NV.role || '—') + ' · ' + (NV.meta && NV.meta.via ? esc(NV.meta.via) : 'portë: nina-act')
    + ' · ' + (NV.listening ? 'VAD ' + (NV.tail / 1000) + 's' : 'mikrofon ' + esc(NV.mic)) + ' · ' + (NV.docId ? '✓ id ' + esc(String(NV.docId)).slice(0, 8) : 'pa veprim') + '</div>'
    + '</div>';
}
function nvPaint() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  const host = document.getElementById('nvLayer');
  if (!host) return nvMount();
  host.innerHTML = nvHtml();
  try { host.setAttribute('data-st', NV.st) } catch (e) { }   // DOM minimal (teste) pa setAttribute
  return host;
}
function nvMount() {
  if (typeof document === 'undefined' || !document.createElement) return null;
  if (!document.getElementById('nvStyle')) {
    const st = document.createElement('style'); st.id = 'nvStyle'; st.textContent = NV_CSS;
    (document.head || document.body || document).appendChild(st);
  }
  let h = document.getElementById('nvLayer');
  if (!h) { h = document.createElement('div'); h.id = 'nvLayer'; (document.body || document).appendChild(h) }
  h.innerHTML = nvHtml();
  return h;
}
function nvOpen(opt) {
  NV.open = true;
  try { if (typeof NTK !== 'undefined' && NTK.on) ninaVoiceStop() } catch (e) { }
  if (typeof document !== 'undefined' && !document.getElementById('nvLayer')) nvMount(); else nvPaint();
  nvWho();
  if (opt && opt.talk === false) return 'opened';
  nvArm();
  return 'opened';
}
function nvClose() {
  NV.open = false; try { nvStopAll() } catch (e) { }
  const h = typeof document !== 'undefined' && document.getElementById ? document.getElementById('nvLayer') : null;
  if (h && h.parentNode) h.parentNode.removeChild(h);   // shtresa `fixed` e boshhtë bllokonte klikimet
}
function nvToggleMute() { NV.muted = !NV.muted; nvPaint(); if (NV.muted) nvHush(); return NV.muted }
async function nvWho() {
  const r = await ninaTalkFetch('nina-act', { op: 'whoami', company_id: nvCo() }, 12000);
  if (r.ok && r.j) {
    NV.role = String(r.j.role || ''); NV.owner = !!r.j.owner; NV.canAct = !!r.j.can_act;
    NV.gate = String(r.j.gated_by || '');
  } else { NV.canAct = false; NV.role = NV.role || 'pa portë'; NV.err = 'Porta e veprimeve s\u2019u përgjigj (' + (r.status || r.error || '?)') + ') — si lexues punoj normalisht.' }
  nvPaint();
}
/* ── mikrofoni + VAD ──────────────────────────────────────────────────────────── */
function nvHasMic() {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'no';
  if (typeof window !== 'undefined' && window.isSecureContext === false) return 'no';
  if (typeof MediaRecorder === 'undefined') return 'rec';   // pa regjistrues → dërgim segmentësh i pamundur
  return 'yes';
}
function nvStopAll() {
  NV.listening = false; NV.speaking = false;
  try { if (NV.rec && NV.rec.state !== 'inactive') NV.rec.stop() } catch (e) { }
  NV.rec = null;
  try { if (NV.src) NV.src.disconnect() } catch (e) { }
  try { if (NV.node) NV.node.disconnect() } catch (e) { }
  try { if (NV.stream) NV.stream.getTracks().forEach((t) => t.stop()) } catch (e) { }
  NV.stream = null; NV.ac = null; NV.audio = null;
}
async function nvArm() {
  NV.mic = nvHasMic();
  if (NV.mic === 'no' || NV.mic === 'rec') { NV.micWhy = NV.mic === 'no' ? 'kërkon https dhe leje mikrofoni' : 'MediaRecorder s\u2019ka ky shfletues'; NV.st = 'no'; nvPaint(); toast('Nina: ' + NV.micWhy); return 'mic-no' }
  if (NV.listening) { nvFinish('user'); return 'stopping' }
  NV.transcript = ''; NV.heard = ''; NV.segs = []; NV.chunks = []; NV.sil = 0; NV.err = '';
  nvSt('listen');
  try {
    NV.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    NV.mic = 'granted'; NV.micWhy = '';
  } catch (e) {
    NV.mic = 'no'; NV.micWhy = String((e && e.name) || e).slice(0, 40); NV.st = 'no'; nvPaint();
    toast('Nina: mikrofoni u refuzua (' + NV.micWhy + ') — shkruaj kërkesën.');
    return 'mic-denied';
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    NV.ac = new AC(); NV.src = NV.ac.createMediaStreamSource(NV.stream); NV.an = NV.ac.createAnalyser(); NV.an.fftSize = 1024;
    NV.node = NV.ac.createScriptProcessor(1024, 1, 1);
    const buf = new Float32Array(1024);
    NV.node.onaudioprocess = (ev) => {
      const o = ev.outputBuffer.getChannelData(0); for (let i = 0; i < o.length; i++) o[i] = 0;
      NV.an.getFloatTimeDomainData(buf);
      let e2 = 0, z = 0;
      for (let i = 0; i < buf.length; i++) { e2 += buf[i] * buf[i]; if (i && (buf[i] > 0) !== (buf[i - 1] > 0)) z++ }
      nvFrame({ rms: Math.sqrt(e2 / buf.length), zcr: z / (buf.length / 2), ms: buf.length / (NV.ac.sampleRate || 48000) });
    };
    NV.src.connect(NV.an); NV.an.connect(NV.node); NV.node.connect(NV.ac.destination);
  } catch (e) { NV.err = 'Analiza e zërit s\u2019mundësua: ' + String((e && e.message) || e).slice(0, 60) + ' — ndalo me buton.' }
  try {
    NV.rec = new MediaRecorder(NV.stream, { mimeType: 'audio/webm' });
    NV.rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) NV.chunks.push(ev.data) };
    NV.rec.start(250);
  } catch (e) { NV.rec = null; NV.err = 'Regjistrimi dështoi: ' + String((e && e.message) || e).slice(0, 60) }
  NV.t0 = Date.now(); NV.last = 0; NV.listening = true; nvPaint();
  return 'armed';
}
/** Një frame zëri → VAD: pas `tail` ms heshtje me fjalë në memorie, mbyll dëgjimin. */
function nvFrame(d) {
  const rms = +((d && d.rms) || 0), zcr = +((d && d.zcr) || 0), ms = +((d && d.ms) || 20);
  NV.lvl = rms;
  const voiced = rms > NV.thr && zcr > 0.012 && zcr < 0.75;
  const now = Date.now();
  if (voiced) { NV.last = now; NV.sil = 0; if (!NV.t0) NV.t0 = now }
  else if (NV.last) NV.sil = now - NV.last;
  if (voiced && NV.listening) {
    // «live»: çdo pauk i shkurtër → një transkriptim pjesshëm (ose e kundërta, s'fyellohet me hamendje)
    if (!NV.partT && NV.sil > NV.gap) { NV.partT = 1; nvPartial().then(() => { NV.partT = 0 }) }
  }
  if (NV.listening && NV.last && NV.sil >= NV.tail) { nvFinish('vad'); return 'vad-end' }
  if (NV.open && now - (NV.painted || 0) > 120) { NV.painted = now; try { nvPaint() } catch (e) { } }
  return voiced ? 'voice' : 'silence';
}
async function nvPartial() {
  if (!NV.rec || NV.rec.state === 'inactive') return 'norec';
  const n = NV.chunks.length; if (!n || n === NV.partN) return 'same'; NV.partN = n;
  try {
    const blob = new Blob(NV.chunks, { type: 'audio/webm' });
    const b64 = await nvB64(blob);
    const r = await ninaTalkFetch('nina-voice', { op: 'asr', audio: b64, mime: 'audio/webm', lang: 'sq', prompt: (typeof NTK_ASR_PROMPT !== 'undefined' ? NTK_ASR_PROMPT : '') }, 30000);
    if (r.ok && r.j && r.j.text) { NV.heard = String(r.j.text).trim().slice(0, 600); nvSt('listen'); }
    return r.ok ? 'partial' : 'asr-err';
  } catch (e) { return 'err' }
}
function nvB64(blob) {
  return new Promise((res) => {
    try { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => res(''); fr.readAsDataURL(blob) } catch (e) { res('') }
  });
}
async function nvFinish(how) {
  if (!NV.listening) return 'idle';
  NV.listening = false; nvSt('write', '');
  const rec = NV.rec; NV.rec = null;
  let blob = null;
  if (rec) blob = await new Promise((res) => { try { rec.onstop = () => res(new Blob(NV.chunks, { type: 'audio/webm' })); rec.stop() } catch (e) { res(new Blob(NV.chunks, { type: 'audio/webm' })) } });
  try { nvStopAll() } catch (e) { }
  NV.stopWhy = how;
  if (!blob || !blob.size) { NV.err = 'S\u2019kapta asnjë tingull (micro ' + (Date.now() - NV.t0) + ' ms).'; NV.st = 'online'; nvPaint(); return 'empty' }
  NV.blob = blob;                                     // audios ruhet: dështimi i ASR-së s\u2019humbas gjunë
  const b64 = await nvB64(blob);
  if (!b64) { NV.err = 'Leximi i audios dështoi — ka buton për riprovim.'; nvPaint(); return 'b64' }
  const r = await ninaTalkFetch('nina-voice', { op: 'asr', audio: b64, mime: 'audio/webm', lang: 'sq', prompt: (typeof NTK_ASR_PROMPT !== 'undefined' ? NTK_ASR_PROMPT : '') }, 60000);
  const txt = String((r.ok && r.j && r.j.text) || '').trim();
  if (!txt) {
    NV.st = 'online';
    NV.err = 'Transkriptimi s\u2019u bë (' + (r.status || r.error || 'asnjë tekst') + '). Audio ' + Math.round(blob.size / 1024) + ' KB është ruajtur: riprovo, ose shkruaje.';
    NV.retry = 1; nvPaint(); return 'asr-fail';
  }
  NV.transcript = txt; NV.heard = txt.slice(0, 600);
  NV.retry = 0;
  /* radha e përgjigjes: nëse po presim «po/jo» pas përmbledhjes, klasifikoje (dhe
     fjalie e vetme «po» e «jo» e mbyllin bisedën pa prekur asnjë buton) */
  if (NV.answerWin) {
    NV.answerWin = 0; try { clearTimeout(NV.answerT) } catch (e) { }
    const k = nvAnswerKind(txt);
    if (k === 'yes') { NV.transcript = ''; return nvConfirm(NV.awaiting === 'danger') }
    if (k === 'cancel') return nvCancel();
    if (k === 'edit') { NV.edits++; return nvDraft() }
  }
  return nvDraft();
}
/** Riprovim pa e regjistruar sërish: të njëjtat byte (audio nuk humbet kurrë). */
async function nvRetryAsr() {
  if (!NV.blob || !NV.blob.size) return 'noblob';
  NV.err = ''; nvSt('write'); nvPaint();
  const b64 = await nvB64(NV.blob);
  const r = await ninaTalkFetch('nina-voice', { op: 'asr', audio: b64, mime: 'audio/webm', lang: 'sq' }, 60000);
  const t = String((r.ok && r.j && r.j.text) || '').trim();
  if (!t) { NV.err = 'Transkriptimi dështoi sërish (' + (r.status || r.error || 'pa tekst') + ') — shkruaje.'; nvSt('online'); nvPaint(); return 'fail' }
  NV.transcript = t; NV.heard = t.slice(0, 600);
  return nvDraft();
}
async function nvSendText(t) {
  const txt = String(t || '').trim().slice(0, 1200);
  if (!txt) return 'empty';
  NV.transcript = (NV.transcript && NV.transcript !== txt ? NV.transcript + ' ' : '') + txt;
  NV.heard = txt.slice(0, 600); NV.awaiting = 'none';
  return nvDraft();
}
function nvCo() {
  /* Kompania e veprimit = e njëjta që po shikon në ekran: `defCo()` e faqes (në
     «Grupi (konsoliduar)」merr të parën — sjellja e ndryshueshme e kornizës, jo e
     asistentës). Emra i sjell porta dhe e shfaq/e thotë para konfirmimit. */
  if (typeof defCo === 'function') { try { return defCo() } catch (e) { } }
  return (typeof S !== 'undefined' && S.companyId && S.companyId !== 'all') ? S.companyId : undefined;
}
function nvBody(op, extra) {
  const b = { op, company_id: nvCo(),
    today: (typeof TODAY !== 'undefined') ? TODAY : undefined };
  return Object.assign(b, extra || {});
}
async function nvDraft() {
  nvSt('plan');
  const r = await ninaTalkFetch('nina-act', nvBody('parse', {
    transcript: NV.transcript, base: NV.draft && NV.edits ? NV.draft : undefined,
  }), 45000);
  if (!r.ok || !r.j || !r.j.ok) {
    NV.st = 'online'; NV.err = 'Kuptimi dështoi (' + (r.status || r.error || 'format') + '). Rishkruaje me pak fjalë.';
    nvPaint(); return 'parse-fail';
  }
  const j = r.j;
  NV.draft = j.draft || null; NV.fields = j.fields || []; NV.meta = j; NV.token = String(j.token || '');
  NV.miss = j.missing || []; NV.skip = j.skipped || []; NV.danger = j.danger || null; NV.awaiting = 'confirm';
  NV.docId = j.doc_id || NV.docId;
  NV.log.push({ r: 'me', w: 'Ti', t: NV.transcript.slice(0, 220) });
  NV.log.push({ r: 'co', w: 'Nina', t: String(j.say || j.summary || '').slice(0, 400) });
  nvSt('confirm');
  await nvSay(String(j.say || ''));
  nvArmAnswer();
  return 'confirming';
}
function nvAskEdit() {
  NV.awaiting = 'edit'; NV.edits++; NV.draft = NV.draft || {};
  NV.log.push({ r: 'co', w: 'Nina', t: nvT().again });
  nvSt('listen'); nvSay(nvT().again); nvArm();
  return 'editing';
}
function nvCancel() {
  NV.awaiting = 'none'; NV.draft = null; NV.fields = []; NV.meta = null; NV.token = ''; NV.edits = 0;
  NV.log.push({ r: 'co', w: 'Nina', t: 'U anullua — asgjë s\u2019u ruajt.' });
  nvSt('online'); nvSay('U anullua, asgjë s\u2019u ruajt.');
  return 'cancelled';
}
async function nvConfirm(second) {
  if (NV.pending || !NV.draft) return 'idle';
  if (!NV.canAct) { NV.err = nvT().lock; nvPaint(); return 'locked' }
  NV.pending = true; nvSt('run'); nvPaint();
  const r = await ninaTalkFetch('nina-act', nvBody('execute', {
    draft: NV.draft, token: NV.token, confirm: true, ack: !!second || undefined,
    transcript: NV.transcript.slice(0, 900), via: NV.meta && NV.meta.via, skipped: NV.skip, answer: 'buton',
  }), 40000);
  NV.pending = false;
  const j = r.j || {};
  if (j.need_second) { NV.awaiting = 'danger'; NV.needSecond = true; nvSt('confirm'); nvSay(String(j.rejected || 'A je i sigurt?')); nvPaint(); return 'second-confirm' }
  if (!r.ok || !j.ok) {
    NV.st = 'online'; NV.awaiting = 'confirm';
    NV.err = 'Refuzuar: ' + String(j.rejected || r.error || ('HTTP ' + (r.status || 0))).slice(0, 180);
    nvSay(NV.err); nvPaint(); return 'refuzuar';
  }
  NV.docId = j.id || NV.docId; NV.action = j.action;
  NV.log.push({ r: 'co', w: 'Nina', t: String(j.say || 'U regjistrua.').slice(0, 300) + (j.deduped ? ' (dyfish)' : '') });
  NV.draft = null; NV.fields = []; NV.meta = null; NV.token = ''; NV.edits = 0; NV.awaiting = 'none';
  NV.route = j.action_route || 'inbox';
  nvSt('online'); await nvSay(String(j.say || 'U regjistrua.'));
  try { if (typeof sbTouch === 'function') { } } catch (e) { }
  return j.deduped ? 'deduped' : 'ok';
}
/** Përgjigja me zë pas pyetjes për konfirmim: «po» / «jo/ndrysho» / «anulo». */
function nvAnswerKind(t) {
  const x = String(t || '').toLowerCase().normalize('NFC').replace(/ë/g, 'e').replace(/ç/g, 'c').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!x) return 'none';
  if (/(anulo|ndalo|hesht|jo faleminderit|mos e ben)/.test(x)) return 'cancel';
  if (/(ndrysho|riregullo|bje|hoq|shto|benjo|merr|bëje|hoqi)/.test(x)) return 'edit';
  if (/(pohko|konfirmo|mirato|postoje|eshte ashtu|rregull)/.test(x)) return 'yes';
  const first = x.split(' ')[0];
  if (/^(po|ok|yes|nje|1|keso|ashtu)$/.test(first)) return 'yes';
  if (/^(jo|no|0)$/.test(first)) return 'edit';
  return 'say';
}
function nvArmAnswer() {
  if (!NV.open || NV.mic === 'no') return 'no-mic';
  NV.answerWin = 1;
  nvArm();
  const t = setTimeout(() => { NV.answerWin = 0; if (NV.listening) nvFinish('timeout') }, 12000);
  try { NV.answerT = t } catch (e) { }
  return 'armed';
}
/* ── goja ─────────────────────────────────────────────────────────────────────── */
function nvHush() { try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { } try { if (NV.audio) { NV.audio.pause(); NV.audio = null } } catch (e) { } NV.speaking = false }
async function nvSay(text) {
  const t = String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700);
  if (!t) return 'empty';
  NV.sayNow = t;
  if (NV.muted) { NV.speaking = false; nvPaint(); return 'muted' }
  NV.speaking = true; nvPaint();   /* statusin e vendos rrjedha (plan/confirm), jo e folra: përndryshe «U anullua» e kthente dritaren në «Po përgatis» */
  const r = await ninaTalkFetch('nina-voice', { op: 'tts', text: t, format: 'mp3' }, 25000);
  if (r.ok && r.blob && r.blob.size > 2000) {
    try {
      const url = URL.createObjectURL(r.blob);
      const a = new Audio(url); NV.audio = a;
      a.onended = a.onerror = () => { NV.speaking = false; NV.lvl = 0; try { URL.revokeObjectURL(url) } catch (e) { } nvPaint() };
      try {
        if (NV.ac && NV.ac.createMediaElementSource) {
          const ms = NV.ac.createMediaElementSource(a), an = NV.ac.createAnalyser();
          an.fftSize = 512; ms.connect(an); an.connect(NV.ac.destination);
          const b2 = new Uint8Array(256);
          const tick = () => {
            if (!NV.speaking) { try { ms.disconnect(); an.disconnect() } catch (e) { } return }
            try { an.getByteTimeDomainData(b2) } catch (e) { }
            let e3 = 0; for (let i = 0; i < b2.length; i++) { const v = (b2[i] - 128) / 128; e3 += v * v }
            NV.lvl = Math.min(1, Math.sqrt(e3 / b2.length) * 3);
            NV.painted = 0; try { nvPaint() } catch (e) { }
            setTimeout(tick, 70);
          };
          tick();
        }
      } catch (e) { /* pa analizues → goja lëviz me ritëm fiks */ }
      if (!(NV.ac)) NV.sayBeat = setInterval(() => { NV.lvl = 0.35 + Math.random() * 0.4; try { nvPaint() } catch (e) { } }, 120);
      await a.play();
      const tmax = Date.now() + 16000 + t.length * 95;   // autoplay i bllokuar s'duhet ta ngecisë dritaren
      while (NV.speaking && !NV.muted && Date.now() < tmax) { if (!NV.ac) NV.lvl = 0.3 + Math.random() * 0.5; await new Promise((x) => setTimeout(x, 130)) }
      clearInterval(NV.sayBeat);
      NV.speaking = false; NV.lvl = 0; nvPaint();
      return { state: 'server', chars: t.length };
    } catch (e) { /* raund tjetër: zë i pajisjes */ }
  }
  const b = (typeof ninaSpeak === 'function') ? ninaSpeak(t, 'sq-AL') : { state: 'off' };
  NV.speaking = false; NV.lvl = 0; nvPaint();
  return { state: b && b.state === 'spoken' ? 'device' : String((b && b.state) || 'off'), chars: t.length };
}
function nvOpen2() { return nvOpen({ talk: false }) }
if (typeof window !== 'undefined') {
  window.NV = NV; window.nvOpen = nvOpen; window.nvOpen2 = nvOpen2; window.nvClose = nvClose; window.nvArm = nvArm;
  window.nvConfirm = nvConfirm; window.nvCancel = nvCancel; window.nvAskEdit = nvAskEdit; window.nvSendText = nvSendText;
  window.nvToggleMute = nvToggleMute; window.nvRetryAsr = nvRetryAsr;
  if (window.addEventListener && !window.__nvKeys) {
    window.__nvKeys = 1;
    window.addEventListener('keydown', (ev) => {
      if ((ev.altKey && ev.shiftKey && (ev.key === 'v' || ev.key === 'V'))) { ev.preventDefault(); NV.open ? nvClose() : nvOpen2() }
      else if (ev.key === 'Escape' && NV.open) { nvClose() }
      else if (ev.code === 'Space' && NV.open && NV.listening) { ev.preventDefault(); nvFinish('space') }
    }, true);
  }
}
