import pathlib, sys
P = pathlib.Path('/home/user/index.html')
h = P.read_text(encoding='utf-8'); n0 = len(h)
def sub(needle, repl, label):
    global h
    c = h.count(needle)
    if c != 1: print('✗ %s: %d herë' % (label, c)); sys.exit(1)
    h = h.replace(needle, repl, 1); print('✓ %s' % label)

sub("""    + '<button title="' + (NINA.lang === 'en' ? 'Close' : 'Mbyll') + '" onclick="ninaToggle(false)">✕</button></div></div>'""",
    """    + '<button class="' + (NINA.talk ? 'on' : '') + '" title="' + (NINA.lang === 'en' ? 'talk to me — live voice, interruptible' : 'Flisni me mua — zë i gjallë, me ndërprerje') + '" onclick="ninaTalkToggle()"><span style="font-size:12px">🎙</span> ' + (NINA.lang === 'en' ? 'Talk' : 'Flis') + '</button>'
    + '<button title="' + (NINA.lang === 'en' ? 'Close' : 'Mbyll') + '" onclick="ninaToggle(false)">✕</button></div></div>'""",
    'V0 butoni „Flis‍ te paneli i Ninës')

MOD = r'''
/* ═══ NINA · TALK-TO-TALK ═══ mikro i hapur, VAD në AudioWorklet, fjalë-çelës, ndërprerje
   Modeli që u ndoq (Diella 2.0/3.0 e AKSHI-s): bisedë me zë dydrejtimësh, jo chat me
   buton — dëgjimi, të folurit dhe ndërprerja ndodhin pa prekur ekranin. Shtresat:
     1) `getUserMedia(echoCancellation+noiseSuppression+autoGainControl)` → AudioContext →
        AudioWorklet `nina-vad`: RMS + zero-crossing për ~20 ms (pragun e zhurmës e mban
        vetë, adaptiv) dhe një unazë 2 s Float32 që lejon regjistrim pa e humbur fillimin.
     2) Kufijtë e radhës i vendos VAD-ja: fillim = 5 kuadër mbi prag, fund = 700 ms heshtje,
        dhe ndërprerje = 6 kuadër ndërsa Nina flet → `speechSynthesis.cancel()` + dëgjim.
     3) Transkriptimi: Web Speech me `continuous` + `interimResults` (riniset kur e mbyll
        vetë shfletuesi). Pa të (Firefox / mic i refuzuar) e njëjta dritare pranon tekst.
     4) Pyetja → Edge Function `nina-talk` nën JWT tënd; pa të → `ninaAsk` lokal.
   Matjet: window.__ninaTalk — {state,mode,asr,mic,llm,worklet,turns,barges,words,rms,thr,last} */
const NTK_W = [
  'class NinaVad extends AudioWorkletProcessor {',
  '  constructor(){ super(); this.n=0; this.e=0; this.z=0; this.p=0; this.buf=new Float32Array(3840); this.k=0; this.wr=0 }',
  '  push(c){ const L=c.length; if(this.k+L>this.buf.length){ this.buf.set(c.subarray(L-this.buf.length),0); this.k=this.buf.length; this.wr=1 }',
  '    if(this.k+L<=this.buf.length){ this.buf.set(c,this.k); this.k+=L } else { const r=this.buf.length-this.k; this.buf.set(c.subarray(0,r),this.k); this.buf.set(c.subarray(r),0); this.k=L-r; this.wr=1 } }',
  '  process(ins){ const c=ins[0]&&ins[0][0]; if(!c) return true; const L=c.length; let e=0,z=0,p=this.p;',
  '    for(let i=0;i<L;i++){ const s=c[i]; e+=s*s; if((s>=0)!==(p>=0)) z++; p=s }',
  '    this.p=p; this.n+=L; this.e+=e; this.z+=z; this.push(c);',
  '    if(this.n>=960){ const rms=Math.sqrt(this.e/this.n), zcr=this.z/(this.n/2);',
  '      this.port.postMessage({rms:rms,zcr:zcr,ms:this.n/48,cap:this.buf.slice(0,this.k)});',
  '      this.n=0; this.e=0; this.z=0 }',
  '    return true } }',
  'registerProcessor("nina-vad", NinaVad);'
].join('\n');
const NTK_CSS = [
  '#ninaTalk{position:fixed;left:16px;bottom:16px;z-index:9997;width:min(376px,calc(100vw - 26px));display:grid;gap:7px;padding:13px 14px;border-radius:18px;',
  'background:linear-gradient(170deg,rgba(9,38,40,.97),rgba(4,20,26,.985));border:1px solid rgba(40,211,165,.3);box-shadow:0 24px 66px rgba(0,0,0,.5);color:#eef6f3;font-size:13.5px}',
  '#ninaTalk[hidden]{display:none}',
  '.ntk-top{display:flex;align-items:center;gap:7px;font-size:11.5px;color:#9fbcbb}',
  '.ntk-top b{color:#eef6f3;font-size:12.8px;letter-spacing:.2px}',
  '.ntk-dot{width:8px;height:8px;border-radius:50%;background:#5c7574;flex:0 0 auto}',
  '#ninaTalk[data-state=listen] .ntk-dot,#ninaTalk[data-state=speak] .ntk-dot{background:#28d3a5;animation:ntkB 1.3s infinite}',
  '@keyframes ntkB{0%{box-shadow:0 0 0 0 rgba(40,211,165,.55)}70%{box-shadow:0 0 0 9px rgba(40,211,165,0)}100%{box-shadow:0 0 0 0 rgba(40,211,165,0)}}',
  '.ntk-eng{margin-left:auto;font-size:10px;opacity:.7}.ntk-x{background:none;border:0;color:#9fbcbb;font-size:15px;cursor:pointer;line-height:1;padding:1px 3px}',
  '.ntk-av{display:grid;place-items:center;margin:-2px 0 -4px}',
  '.ntk-eyes{transition:transform .18s}#ninaTalk[data-state=listen] .ntk-eyes{transform:scaleY(1.2)}',
  '.ntk-mouth{transform-origin:60px 76px;transition:transform .16s}',
  '#ninaTalk[data-state=listen] .ntk-mouth{transform:scaleY(1.5)}',
  '#ninaTalk[data-state=speak] .ntk-mouth{animation:ntkM .42s infinite alternate}',
  '@keyframes ntkM{from{transform:scaleY(.5) scaleX(1.12)}to{transform:scaleY(1.85) scaleX(.9)}}',
  '.ntk-pulse{transform-origin:60px 60px}#ninaTalk[data-state=think] .ntk-pulse{animation:ntkP 1.1s infinite}',
  '@keyframes ntkP{0%{transform:scale(.85);opacity:.5}100%{transform:scale(1.17);opacity:0}}',
  '.ntk-lvl{height:6px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden}',
  '.ntk-lvl>i{display:block;height:100%;width:2%;background:linear-gradient(90deg,#0e7d78,#28d3a5,#eafce0);transition:width .09s linear}',
  '.ntk-st{min-height:18px;font-weight:600;font-size:12.8px}',
  '.ntk-tx{min-height:34px;padding:8px 10px;border-radius:12px;background:rgba(40,211,165,.09);border:1px solid rgba(40,211,165,.22);font-size:14px;line-height:1.4;word-break:break-word}',
  '.ntk-tx[data-empty="1"]{opacity:.42;font-style:italic}',
  '.ntk-hist{display:grid;gap:5px;max-height:158px;overflow:auto}',
  '.ntk-hist>div{font-size:12.2px;line-height:1.4;padding:6px 9px;border-radius:11px;background:rgba(255,255,255,.05)}',
  '.ntk-hist>div.u{background:rgba(40,211,165,.13)}',
  '.ntk-hist>div b{display:block;font-size:9.6px;letter-spacing:.4px;text-transform:uppercase;opacity:.6;margin-bottom:1px}',
  '.ntk-in{display:flex;gap:6px}.ntk-in input{flex:1;min-width:0;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);border-radius:11px;color:#eef6f3;padding:7px 9px;font-size:13px}',
  '.ntk-bar{display:flex;gap:6px;flex-wrap:wrap}.ntk-bar button{flex:1 1 auto;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);color:#eef6f3;border-radius:11px;padding:7px 10px;font-size:12.2px;cursor:pointer}',
  '.ntk-bar button[aria-pressed=true]{background:rgba(40,211,165,.22);border-color:rgba(40,211,165,.5)}',
  '.ntk-foot{font-size:10.4px;color:#8fadaa;line-height:1.42}',
  '@media (max-width:820px){#ninaTalk{left:8px;right:8px;bottom:8px;width:auto}}'
].join('\n');
const NTK = { on: false, mode: 'off', ac: null, stream: null, node: null, src: null, sink: null, rec: null, srOn: false,
  noise: 0.004, loud: 0, silent: 0, thr: 0.012, started: 0, lastFinal: 0, seg: '', fin: '', gen: 0, speaking: false,
  turns: 0, barges: 0, words: 0, wakeMiss: 0, asr: 'none', mic: 'none', llm: 'off', handsfree: true, armed: 0,
  wake: /\b(?:nina|ninë|ninae|dina|mina|lina|ninja|kina)\b/i, tail: 700, cap: null, err: '', abort: null, ctx: [], t: 0 };
function ntkSt() { return window.__ninaTalk || (window.__ninaTalk = { state: 'off', mode: 'off', asr: 'none', mic: 'none', llm: 'off', worklet: false, turns: 0, barges: 0, words: 0, wakeMiss: 0, rms: 0, thr: 0, last: null, err: null, peers: 0 }) }
function ntkUi(t, st) {
  const d = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('ninaTalk') : null;
  if (!d) return 'nodom';
  if (st) d.setAttribute('data-state', st);
  const s = document.getElementById('ntkSt');
  if (s && t != null) s.textContent = String(t);
  const st2 = ntkSt(); st2.mode = NTK.mode; st2.state = NTK.on ? (NTK.handsfree ? 'handsfree' : 'push') : 'off';
  return 'ok';
}
function ntkFoot() {
  const f = document.getElementById('ntkFoot'); if (!f) return;
  const st = ntkSt();
  f.textContent = 'VAD ' + (st.worklet ? 'AudioWorklet' : 'ScriptProcessor') + ' · ASR ' + NTK.asr + ' · mikrofon ' + NTK.mic +
    ' · truri ' + NTK.llm + ' · radhë ' + NTK.turns + ' · ndërprerje ' + NTK.barges + ' · fjalë-çelës ' + (NTK.handsfree ? 'ON «Nina»' : 'off') +
    (NTK.err ? ' · ' + NTK.err : '');
  const e = document.getElementById('ntkPush'); if (e) e.textContent = NTK.on ? '⏹ Ndalo' : '🎙 Flis';
  const hf = document.getElementById('ntkHF'); if (hf) hf.setAttribute('aria-pressed', NTK.handsfree ? 'true' : 'false');
  try { NINA.talk = NTK.on; ninaPaint() } catch (e2) { }
}
function ntkAvatar() {
  return '<svg viewBox="0 0 120 120" width="86" height="86" aria-hidden="true">' +
    '<defs><linearGradient id="ntkG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2bd9ab"/><stop offset="1" stop-color="#0d7a76"/></linearGradient></defs>' +
    '<circle cx="60" cy="60" r="52" fill="rgba(255,255,255,.045)" stroke="url(#ntkG)" stroke-width="1.8"/>' +
    '<circle class="ntk-pulse" cx="60" cy="60" r="41" fill="none" stroke="url(#ntkG)" stroke-width="1.3" opacity=".3"/>' +
    '<path d="M29 55a31 31 0 0 1 62 0" fill="none" stroke="url(#ntkG)" stroke-width="4" stroke-linecap="round"/>' +
    '<circle cx="29" cy="61" r="6" fill="#0b6f6a" stroke="#2bd9ab" stroke-width="1.8"/>' +
    '<path d="M29 67v9a11 11 0 0 0 11 11h6" fill="none" stroke="#2bd9ab" stroke-width="2.6" stroke-linecap="round"/>' +
    '<g class="ntk-eyes"><circle cx="47" cy="55" r="4.4" fill="#eef6f3"/><circle cx="73" cy="55" r="4.4" fill="#eef6f3"/></g>' +
    '<path class="ntk-mouth" d="M50 74q10 8 20 0" fill="none" stroke="#eef6f3" stroke-width="3.2" stroke-linecap="round"/></svg>';
}
function ntkHtml() {
  return '<div id="ninaTalk" class="ntk" data-state="off" role="dialog" aria-label="Nina — bisedë me zë">' +
    '<div class="ntk-top"><span class="ntk-dot"></span><b>Nina · flisni me zë</b><span class="ntk-eng" id="ntkEng">—</span><button type="button" class="ntk-x" id="ntkX" title="Mbyll (Esc)">✕</button></div>' +
    '<div class="ntk-av">' + ntkAvatar() + '</div>' +
    '<div class="ntk-lvl"><i id="ntkLvl"></i></div>' +
    '<div class="ntk-st" id="ntkSt" role="status" aria-live="polite">Gati</div>' +
    '<div class="ntk-tx" id="ntkTx" data-empty="1">Transkripti do të shfaqet këtu…</div>' +
    '<div class="ntk-hist" id="ntkHist"></div>' +
    '<form class="ntk-in" id="ntkForm"><input id="ntkIn" name="t" placeholder="…ose shkruaj dhe shtyp Enter" autocomplete="off"><button type="submit">→</button></form>' +
    '<div class="ntk-bar"><button type="button" id="ntkPush">🎙 Flis</button><button type="button" id="ntkHF" aria-pressed="true">Fjalë-çelës</button><button type="button" id="ntkStop">Ndalo zërin</button></div>' +
    '<div class="ntk-foot" id="ntkFoot">VAD · ASR · truri: —</div></div>';
}
function ntkEnsure() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!document.getElementById('ntkStyle')) {
    const st = document.createElement('style'); st.id = 'ntkStyle'; st.textContent = NTK_CSS;
    (document.head || document.body).appendChild(st);
  }
  let d = document.getElementById('ninaTalk');
  if (!d) {
    const w = document.createElement('div'); w.innerHTML = ntkHtml(); d = w.firstChild;
    document.body.appendChild(d);
    const at = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn };
    at('ntkX', () => ninaTalkStop());
    at('ntkPush', () => ninaTalkToggle());
    at('ntkHF', () => { NTK.handsfree = !NTK.handsfree; ntkArm(NTK.handsfree ? 'idle' : 'ready'); ntkFoot(); try { toast(NTK.handsfree ? 'Fjalë-çelës «Nina» ndezur — nuk nevojitet buton' : 'Dëgjim me buton (shtyp-hapësirën)') } catch (e) { } });
    at('ntkStop', () => ntkSilence());
    const f = document.getElementById('ntkForm');
    if (f && f.addEventListener) f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const i = document.getElementById('ntkIn'); const t = String((i || {}).value || '').trim();
      if (i) i.value = '';
      if (t) ntkSendText(t);
    });
  }
  d.hidden = false;
  return d;
}
function ntkTx(t, empty) {
  const b = document.getElementById('ntkTx'); if (!b) return;
  b.textContent = t && String(t).trim() ? String(t) : 'Transkripti do të shfaqet këtu…';
  b.setAttribute('data-empty', t && String(t).trim() ? '0' : '1');
}
function ntkPush(who, text) {
  const h = document.getElementById('ntkHist'); if (!h) return;
  const d = document.createElement('div');
  d.className = who === 'u' ? 'u' : 'a';
  d.innerHTML = '<b>' + (who === 'u' ? 'Ti' : 'Nina') + '</b><span></span>';
  const s = d.querySelector ? d.querySelector('span') : null;
  if (s) s.textContent = String(text || '').slice(0, 600); else d.textContent = String(text || '').slice(0, 600);
  h.appendChild(d);
  while (h.children.length > 8) h.removeChild(h.firstChild);
  h.scrollTop = h.scrollHeight;
}
/* ── VAD: korniza nga worklet → gjendja e bisedës ──────────────────────────────── */
function ntkFrame(d) {
  const st = ntkSt(), rms = +((d && d.rms) || 0), zcr = +((d && d.zcr) || 0), ms = +((d && d.ms) || 20);
  st.rms = rms;
  if (d && d.cap && d.cap.length) NTK.cap = d.cap;
  const floor = rms < 0.02 ? rms : 0.02;
  NTK.noise = NTK.noise * 0.996 + floor * 0.004;
  const thr = Math.max(0.0055, NTK.noise * 3.4);
  NTK.thr = thr;
  st.thr = thr;
  const voiced = rms > thr && zcr > 0.012 && zcr < 0.75;
  if (voiced) { NTK.loud++; NTK.silent = 0 } else { NTK.loud = 0; NTK.silent++ }
  const bar = document.getElementById('ntkLvl');
  if (bar && bar.style) bar.style.width = Math.max(2, Math.min(100, Math.round((rms / Math.max(thr, 0.004)) * 20))) + '%';
  if (NTK.speaking && NTK.loud >= 6) { ntkBarge(); return 'barge' }
  if (!NTK.on) return 'off';
  if (NTK.mode === 'idle' && NTK.handsfree && NTK.loud >= 5) { ntkBegin('vad'); return 'auto-begin' }
  if (NTK.mode === 'listen') {
    if (NTK.silent * ms >= NTK.tail && Date.now() - NTK.lastFinal > 240) return ntkEnd();
    if (Date.now() - NTK.started > 32000) { NTK.fin = NTK.seg; ntkUi('Radha u mbyll (32 s)'); return ntkEnd() }
  }
  return 'frame';
}
/* ── SpeechRecognition: i vazhdueshëm, me ri-nisje ────────────────────────────── */
function ntkSrNew() {
  const Ctor = (typeof ninaRecCtor === 'function') ? ninaRecCtor() : null;
  if (!Ctor) { NTK.asr = 'none'; return null }
  let r;
  try { r = new Ctor() } catch (e) { NTK.asr = 'error'; return null }
  try { r.lang = (typeof ninaRecLang === 'function') ? ninaRecLang() : 'sq-AL' } catch (e) { }
  r.continuous = true; r.interimResults = true;
  try { r.maxAlternatives = 1 } catch (e) { }
  r.onresult = (ev) => {
    let itm = '', fin = false;
    for (let i = ev.resultIndex; i < (ev.results || { length: 0 }).length; i++) {
      const s = ev.results[i];
      if (s.isFinal) { NTK.fin += (s[0] || {}).transcript + ' '; fin = true } else itm += (s[0] || {}).transcript;
    }
    NTK.fin = NTK.fin.replace(/\s+/g, ' ');
    const all = (NTK.fin + ' ' + itm).replace(/\s+/g, ' ').trim();
    if (all) NTK.words += (all.match(/[\p{L}\p{N}]+/gu) || []).length;
    if (NTK.mode !== 'listen') {
      const wake = NTK.wake.test(all);
      if (!wake && !(NTK.armed && Date.now() < NTK.armed)) {
        if (NTK.handsfree && NTK.on && !itm) { NTK.wakeMiss++; NTK.fin = '' }
        if (!wake) { ntkSt().last = { at: new Date().toISOString(), state: 'pa-fjalë-çelës', text: all.slice(0, 70) }; if (NTK.handsfree) return 'ignored' }
      }
      if (wake) { NTK.armed = Date.now() + 15000; NTK.fin = all.replace(NTK.wake, ' ').replace(/\s+/g, ' ').trim(); ntkUi('Të dëgjoj — thuaj urdhrin') }
      if (NTK.mode === 'idle' || NTK.mode === 'ready') ntkBegin(wake ? 'wake' : 'result');
    }
    NTK.seg = (NTK.fin + ' ' + itm).replace(/\s+/g, ' ').trim();
    ntkTx(NTK.seg);
    if (fin) NTK.lastFinal = Date.now();
    if (fin && !itm && NTK.mode === 'listen' && !NTK.handsfree) ntkEnd();
    return 'result';
  };
  r.onerror = (ev) => {
    const n = String((ev && ev.error) || ''); NTK.err = 'asr:' + n.slice(0, 34);
    if (n === 'not-allowed' || n === 'service-not-allowed' || n === 'audio-capture') { NTK.asr = 'denied'; ntkSrStop(true) }
    ntkFoot();
  };
  r.onend = () => {
    NTK.srOn = false;
    if (NTK.on && !NTK.speaking && NTK.asr === 'continuous') { NTK.asrRestart = (NTK.asrRestart || 0) + 1; setTimeout(() => { try { if (NTK.on && !NTK.speaking) NTK.rec && NTK.rec.start() ; NTK.srOn = true } catch (e) { } }, 140) }
  };
  NTK.asr = 'continuous';
  return r;
}
function ntkSrStart() {
  if (!NTK.rec || NTK.srOn) return NTK.rec ? 'on' : 'norec';
  try { NTK.rec.start(); NTK.srOn = true; return 'started' } catch (e) { return 'again' }
}
function ntkSrStop(hard) {
  try { if (NTK.rec) { if (hard && NTK.rec.abort) NTK.rec.abort(); else if (NTK.rec.stop) NTK.rec.stop() } } catch (e) { }
  if (hard) NTK.srOn = false;
  return 'stopped';
}
/* ── gjendjet ──────────────────────────────────────────────────────────────────── */
function ntkBegin(from) {
  if (!NTK.on) return 'off';
  NTK.mode = 'listen'; NTK.loud = 0; NTK.silent = 0; NTK.started = Date.now(); NTK.lastFinal = Date.now();
  NTK.fin = ''; NTK.seg = '';
  ntkUi(from === 'wake' ? 'Fol — të dëgjoj' : (NTK.handsfree ? 'Dëgjoj…' : 'Dëgjoj… (shtyp Esc për të ndalur)'), 'listen');
  ntkTx('');
  ntkSrStart();
  ntkSt().mode = 'listen';
  return 'listening:' + (from || 'key');
}
function ntkEnd() {
  if (NTK.mode !== 'listen') return 'idle';
  NTK.mode = 'think';
  const raw = String(NTK.seg || '').trim();
  const txt = raw.replace(NTK.wake, '').replace(/^[\s,.:;!?-]+/, '').trim();
  ntkSrStop();
  const d = document.getElementById('ninaTalk'); if (d) d.setAttribute('data-state', 'think');
  if (!txt) {
    ntkArm(NTK.handsfree ? 'idle' : 'ready');
    ntkUi(NTK.handsfree ? 'S\u2019kaptim asgjë — dëgjoj përsëri' : 'S\u2019kaptim asgjë');
    if (NTK.handsfree) ntkSrStart();
    return 'empty';
  }
  NTK.turns++; ntkSt().turns = NTK.turns;
  ntkPush('u', txt); ntkTx(txt);
  ntkUi('Po mend…');
  ntkAsk(txt);
  return 'sent';
}
function ntkArm(state) {
  NTK.mode = state || 'idle';
  const d = document.getElementById('ninaTalk'); if (d) d.setAttribute('data-state', state || 'idle');
  ntkSt().mode = NTK.mode;
}
function ntkSilence() {
  NTK.gen++; NTK.speaking = false;
  try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { }
  ntkArm(NTK.on ? (NTK.handsfree ? 'idle' : 'ready') : 'off');
  ntkUi(NTK.on ? 'Zëri u ndal' : 'Mbyllur');
  if (NTK.on) ntkSrStart();
  return 'silenced';
}
function ntkBarge() {
  NTK.barges++; ntkSt().barges = NTK.barges;
  try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { }
  NTK.speaking = false; NTK.gen++;
  ntkUi('Ndërprete — të dëgjoj', 'listen');
  ntkBegin('barge');
  return 'barge';
}
/* ── truri: Edge Function → (pa të) ninaAsk lokal ─────────────────────────────── */
async function ntkAsk(text) {
  const st = ntkSt(), c = (typeof sbCfg === 'function') ? sbCfg() : null;
  NTK.ctx.push({ role: 'user', content: String(text).slice(0, 900) });
  if (NTK.ctx.length > 12) NTK.ctx.shift();
  let say = '', via = 'lokal', action = null;
  if (c && c.url) {
    try {
      NTK.abort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      const cl = await sbCli();
      const ss = cl.auth && cl.auth.getSession ? (await cl.auth.getSession()).data.session : null;
      if (ss && ss.access_token) window.__sbToken = ss.access_token;
      const r = await fetch(c.url + '/functions/v1/' + SB_FN_TALK, {
        method: 'POST', signal: NTK.abort ? NTK.abort.signal : undefined,
        headers: { 'content-type': 'application/json', apikey: c.anonKey, authorization: 'Bearer ' + ((ss && ss.access_token) || c.anonKey) },
        body: JSON.stringify({ lang: (typeof NINA !== 'undefined' && NINA.lang) || 'sq', company_id: (S && S.companyId !== 'all') ? S.companyId : undefined, messages: NTK.ctx }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j && j.say) { say = String(j.say); action = j.action || null; via = (j.meta && j.meta.via) || 'nina-talk' }
      else NTK.err = SB_FN_TALK + ' ' + r.status + ': ' + String((j && (j.error || j.message)) || '').slice(0, 80);
    } catch (e) { NTK.err = String((e && e.message) || e).slice(0, 80) }
    NTK.abort = null;
  }
  if (!say) { say = ntkLocal(text); via = 'lokal:ninaAsk' }
  NTK.llm = via; st.llm = via;
  NTK.ctx.push({ role: 'assistant', content: String(say).slice(0, 900) });
  if (NTK.ctx.length > 12) NTK.ctx.shift();
  st.last = { at: new Date().toISOString(), q: String(text).slice(0, 90), say: String(say).slice(0, 200), via, action: action ? (action.intent || null) : null };
  ntkPush('a', say);
  ntkSay(say);
  return say;
}
function ntkLocal(text) {
  try {
    if (typeof ninaKey !== 'function') return 'S\u2019u gjegj dot.';
    const k = ninaKey(); S.chat[k] = S.chat[k] || [];
    ninaAsk(String(text).slice(0, 400), true);
    const last = S.chat[k][S.chat[k].length - 1];
    const t = last && last.s ? String(last.s) : String((last && last.t) || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return t || 'S\u2019u gjegj dot.';
  } catch (e) { return 'Gabim i brendshëm: ' + String((e && e.message) || e).slice(0, 60) }
}
function ntkSay(text) {
  const t = String(text == null ? '' : text).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) { ntkArm(NTK.handsfree ? 'idle' : 'ready'); return { state: 'empty' } }
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
    ntkArm(NTK.on ? (NTK.handsfree ? 'idle' : 'ready') : 'off');
    ntkUi('Ky pajisje s\u2019ka lexues zëri — teksti mbetet këtu');
    return { state: 'unsupported' }
  }
  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++;
  const g = NTK.gen;
  ntkSrStop(true);
  ntkUi('Flet Nina… (fol për ta ndalur)', 'speak');
  const c = (typeof voiceCfg === 'function') ? voiceCfg() : { rate: 1.08, pitch: 1, vol: 1 };
  try { speechSynthesis.cancel() } catch (e) { }
  let u;
  try { u = new SpeechSynthesisUtterance(t) } catch (e) { NTK.speaking = false; return { state: 'error' } }
  u.lang = (typeof ninaRecLang === 'function') ? ninaRecLang() : 'sq-AL';
  u.rate = +c.rate || 1.08; u.pitch = +c.pitch || 1; u.volume = c.vol == null ? 1 : +c.vol;
  const done = () => {
    if (g !== NTK.gen) return;
    NTK.speaking = false; NTK.loud = 0; NTK.silent = 0;
    ntkArm(NTK.on ? (NTK.handsfree ? 'idle' : 'ready') : 'off');
    ntkUi(NTK.on ? (NTK.handsfree ? 'Dëgjoj' : 'Gati — shtyp 🎙') : 'Mbyllur');
    if (NTK.on) ntkSrStart();
    ntkFoot();
  };
  u.onend = done; u.onerror = done;
  const ms = Math.min(24000, 700 + t.length * 78);
  if (typeof setTimeout === 'function') setTimeout(() => { try { if (g === NTK.gen && !speechSynthesis.speaking) done() } catch (e) { done() } }, ms);
  try { speechSynthesis.speak(u) } catch (e) { NTK.speaking = false }
  ntkFoot();
  return { state: 'spoken', chars: t.length, ms, lang: u.lang }
}
function ntkSendText(t) {
  const txt = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!txt) return 'empty';
  NTK.turns++; ntkSt().turns = NTK.turns;
  NTK.mode = 'think'; ntkPush('u', txt); ntkTx(txt); ntkUi('Po mend…', 'think');
  ntkAsk(txt);
  return 'sent';
}
/* ── jetët: start / stop / toggle ─────────────────────────────────────────────── */
async function ninaTalkStart(opt) {
  const o = opt || {}, st = ntkSt();
  const d = ntkEnsure(); if (!d) return { state: 'nodom' };
  if (NTK.on) { d.hidden = false; if (o.handsfree != null) NTK.handsfree = !!o.handsfree; ntkArm('idle'); ntkFoot(); return { state: 'already', handsfree: NTK.handsfree } }
  if (typeof ninaStopListen === 'function') { try { ninaStopListen() } catch (e) { } }
  NTK.on = true; d.hidden = false; NTK.fin = ''; NTK.seg = '';
  if (o.handsfree != null) NTK.handsfree = !!o.handsfree;
  ntkUi('Po hap mikrofonin…', 'think');
  const md = (typeof navigator !== 'undefined' && navigator.mediaDevices) ? navigator.mediaDevices : null;
  if (!md || !md.getUserMedia) {
    NTK.mic = 'unsupported'; st.mic = 'unsupported'; st.state = 'text-only';
    NTK.asr = 'none'; NTK.llm = 'lokal'; ntkUi('Ky shfletues s\u2019ka mikrofon — shkruaj poshtë'); ntkFoot();
    return { state: 'nomedia' }
  }
  try {
    NTK.stream = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    NTK.mic = 'granted'; st.mic = 'granted';
  } catch (e) {
    const n = String((e && e.name) || 'denied').toLowerCase();
    NTK.mic = n; st.mic = n; st.state = 'mic-' + n; NTK.llm = 'lokal';
    ntkUi(n.indexOf('permission') >= 0 || n === 'notallowederror' ? 'Mikrofoni u refuzua — lejo aksesin, ose shkruaj poshtë' : 'Mikrofoni s\u2019u hap (' + n + ') — shkruaj poshtë');
    ntkArm('ready'); ntkFoot();
    return { state: 'micdenied', detail: n }
  }
  try {
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (AC) {
      NTK.ac = new AC(); NTK.src = NTK.ac.createMediaStreamSource(NTK.stream);
      let ok = false;
      if (NTK.ac.audioWorklet && NTK.ac.audioWorklet.addModule && typeof Blob !== 'undefined' && URL && URL.createObjectURL) {
        try {
          const url = URL.createObjectURL(new Blob([NTK_W], { type: 'application/javascript' }));
          await NTK.ac.audioWorklet.addModule(url);
          NTK.node = new AudioWorkletNode(NTK.ac, 'nina-vad', { numberOfInputs: 1, numberOfOutputs: 0 });
          NTK.node.port.onmessage = (ev) => ntkFrame(ev.data);
          NTK.src.connect(NTK.node); ok = true; st.worklet = true;
        } catch (e) { NTK.err = 'worklet:' + String((e && e.message) || e).slice(0, 54) }
      }
      if (!ok) {
        try {
          const sp = NTK.ac.createScriptProcessor ? NTK.ac.createScriptProcessor(1024, 1, 1) : null;
          if (sp) {
            sp.onaudioprocess = (ev) => {
              const c0 = ev.inputBuffer.getChannelData(0); let e2 = 0, z = 0, p = 0;
              for (let i = 0; i < c0.length; i++) { const sv = c0[i]; e2 += sv * sv; if ((sv >= 0) !== (p >= 0)) z++; p = sv }
              ntkFrame({ rms: Math.sqrt(e2 / c0.length), zcr: z / (c0.length / 2), ms: c0.length / (ev.inputBuffer.sampleRate || 48000) * 1000 });
            };
            const g = NTK.ac.createGain(); g.gain.value = 0;
            NTK.src.connect(sp); sp.connect(g); g.connect(NTK.ac.destination);
            NTK.node = sp; NTK.sink = g;
          }
        } catch (e) { NTK.err = (NTK.err ? NTK.err + ' · ' : '') + 'sp:' + String((e && e.message) || e).slice(0, 40) }
      }
      if (NTK.ac.state === 'suspended' && NTK.ac.resume) { try { await NTK.ac.resume() } catch (e) { } }
    }
  } catch (e) { NTK.err = 'vad:' + String((e && e.message) || e).slice(0, 60) }
  NTK.rec = ntkSrNew();
  st.asr = NTK.asr;
  NTK.llm = (typeof sbCfg === 'function' && sbCfg()) ? SB_FN_TALK : 'lokal';
  st.llm = NTK.llm;
  ntkArm(NTK.handsfree ? 'idle' : 'ready');
  ntkUi(NTK.handsfree ? 'Dëgjoj — thuaj «Nina» e fol, ose shtyp hapësirën' : 'Gati — shtyp 🎙 (ose mbaj hapësirën)');
  if (NTK.handsfree) { ntkSrStart(); ntkBegin('start') }
  ntkFoot();
  st.state = NTK.handsfree ? 'handsfree' : 'push';
  st.eng = st.worklet ? 'AudioWorklet' : 'ScriptProcessor';
  const eng = document.getElementById('ntkEng'); if (eng) eng.textContent = st.eng + ' · ' + NTK.asr;
  return { state: 'on', mic: NTK.mic, asr: NTK.asr, worklet: st.worklet, handsfree: NTK.handsfree, llm: NTK.llm }
}
function ninaTalkStop() {
  NTK.on = false; NTK.speaking = false; NTK.gen++;
  try { if (NTK.abort) NTK.abort.abort() } catch (e) { } NTK.abort = null;
  ntkSrStop(true);
  try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { }
  try { if (NTK.src && NTK.src.disconnect) NTK.src.disconnect() } catch (e) { }
  try { if (NTK.node && NTK.node.disconnect) NTK.node.disconnect() } catch (e) { }
  try { if (NTK.stream) for (const t of NTK.stream.getTracks()) t.stop() } catch (e) { }
  try { if (NTK.ac && NTK.ac.close) NTK.ac.close() } catch (e) { }
  NTK.stream = null; NTK.node = null; NTK.src = null; NTK.ac = null; NTK.rec = null; NTK.srOn = false;
  NTK.mode = 'off'; NTK.cap = null;
  ntkTx('');
  const d = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('ninaTalk') : null;
  if (d) { d.hidden = true; d.setAttribute('data-state', 'off') }
  const st = ntkSt(); st.state = 'off'; st.mode = 'off';
  ntkFoot();
  return { state: 'off' }
}
function ninaTalkToggle(force) {
  const want = (force == null) ? !NTK.on : !!force;
  if (!want) return ninaTalkStop();
  ninaTalkStart({});
  return { state: NTK.on ? 'opening' : 'off' }
}
/* hapi i testit: ushqej VAD-në direkt (pa mikrofon të vërtetë) — njëjtë kodi i rrjedhës */
function ninaTalkFeed(levels) {
  const a = Array.isArray(levels) ? levels : [levels];
  const out = [];
  for (const x of a) out.push(ntkFrame(typeof x === 'number' ? { rms: x, zcr: 0.18, ms: 20 } : x));
  return out;
}
if (typeof window !== 'undefined') {
  window.ninaTalkStart = ninaTalkStart; window.ninaTalkStop = ninaTalkStop; window.ninaTalkToggle = ninaTalkToggle;
  window.ninaTalkFeed = ninaTalkFeed; window.ninaTalkSend = ntkSendText; window.__ninaTalkCfg = NTK;
  if (window.addEventListener && !window.__ntkKeys) {
    window.__ntkKeys = 1;
    window.addEventListener('keydown', (ev) => {
      const tag = String((ev.target || {}).tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        if (ev.key === 'Escape') { try { ev.target.blur() } catch (e) { } }
        return;
      }
      if (ev.key === 'Escape') { if (NTK.on) { ninaTalkStop(); try { toast('Biseda me zë u ndal') } catch (e) { } } return }
      if (ev.code === 'Space' && NTK.on && NTK.mode !== 'listen' && !NTK.speaking) { ev.preventDefault(); ntkBegin('space'); NTK.spacedown = true; return }
      if (ev.key === ' ' && NTK.on && NTK.spacedown) { NTK.spacedown = false; ntkEnd(); return }
      if ((ev.altKey || ev.ctrlKey) && (ev.key === 'n' || ev.key === 'N')) { ev.preventDefault(); ninaTalkToggle() }
    });
    window.addEventListener('keyup', (ev) => { if (ev.code === 'Space' && NTK.spacedown) { NTK.spacedown = false; if (NTK.mode === 'listen') ntkEnd() } });
  }
  try {
    const R = (typeof sbRtState === 'function') ? sbRtState() : null;
    if (R) ntkSt().peers = (R.peers || []).length;
  } catch (e) { }
}
'''
i = h.rindex("try { ninaMount() } catch (e) { }")
h = h[:i] + MOD.lstrip('\n') + "\n" + h[i:]
print('✓ V1 moduli talk-to-talk futur para ninaMount()')

sub("try { ninaMount() } catch (e) { }",
    "try { ninaMount() } catch (e) { }\ntry { ntkEnsure(); ntkFoot() } catch (e) { }", 'V2 mount i overlay-t')

sub("const SB_FILE = './autopilot.supabase.json';",
    "const SB_FILE = './autopilot.supabase.json';\nconst SB_FN_TALK = 'nina-talk';   // porta e zërit dydrejtimësh (Edge Function, nën JWT)", 'V3 SB_FN_TALK')

P.write_text(h, encoding='utf-8')
print('— shkruar: %d → %d kark (+%d)' % (n0, len(h), len(h) - n0))
