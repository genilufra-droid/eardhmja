#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Ritulli i zërit të Ninës (index.html): 3 s bishti, ndërprerje e vërtetë,
X që fshin ç'do gjë, dhe asnjë veprim mbi gjysmë-fjalë. Ç'do ndërrim verifikohet
me numër përputhjesh == 1; ndryshe skedat nuk preken."""
import io, sys

P = 'index.html'
s = io.open(P, encoding='utf-8').read()
done = []


def rep(label, old, new):
    global s
    c = s.count(old)
    if c != 1:
        print('DUPSKO ▸ %s : %d përputhje' % (label, c))
        sys.exit(1)
    s = s.replace(old, new)
    done.append(label)


# ── 1) gjendja: bisht 3000 ms (para 700), fjalë-çelës me më shumë forma ──────────
rep('NTK.gjendja',
    r"""  wake: /\b(?:nina|ninë|ninae|dina|mina|lina|ninja|kina)\b/i, tail: 700, cap: null, err: '', abort: null, ctx: [], t: 0 };""",
    r"""  wake: /\b(?:nina|ninë|nine|nena|ninae|dina|mina|lina|ninja|kina)\b/i, tail: 3000,
  cap: null, err: '', abort: null, ctx: [], t: 0, itm: '', sayNow: '', busy: false, audio: null, talkOff: false };""")

# ── 2) VAD: radha mbyllet pas 3 s heshtjeje, jo mes fjalëve; ndërprerja shpejt ───
rep('ntkFrame',
    r"""  if (NTK.speaking && NTK.loud >= 6) { ntkBarge(); return 'barge' }
  if (!NTK.on) return 'off';
  if (NTK.mode === 'idle' && NTK.handsfree && NTK.loud >= 5) { ntkBegin('vad'); return 'auto-begin' }
  if (NTK.mode === 'listen') {
    if (NTK.silent * ms >= NTK.tail && Date.now() - NTK.lastFinal > 240) return ntkEnd();
    if (Date.now() - NTK.started > 32000) { NTK.fin = NTK.seg; ntkUi('Radha u mbyll (32 s)'); return ntkEnd() }
  }""",
    r"""  if (!NTK.on) return 'off';
  /* Ndërprerje e vërtetë: 3 kuadër (~60 ms) zë mbi pragun e zhurmës = dikush foli.
     Kur Nina flet, dëgjimi s'mbetet i mbyllur (shih ntkSay) — andaj fjala e përdoruesit
     e shuan gojën pa pritur që radha të mbarojë. */
  if (NTK.speaking && NTK.loud >= 3) { ntkBarge(); return 'barge' }
  if (NTK.mode === 'idle' && NTK.handsfree && NTK.loud >= 5) { ntkBegin('vad'); return 'auto-begin' }
  if (NTK.mode === 'listen') {
    /* deri në fund: asnjë ekzekutim kur (a) ka rezultat interim që premton vazhdim,
       (b) heshtja është më e shkurtër se NTK.tail (3 s), ose (c) heshtja nuk ka
       filluar pas të folurit të fundit të përqafuar — dy të parat mbanin radhën
       pezull, e treta binte te «gjysma e kërkesës». */
    const q = NTK.silent * ms >= NTK.tail;
    const pasFjalës = Date.now() - NTK.lastFinal >= NTK.tail - 60;
    if (!NTK.itm && q && pasFjalës) return ntkEnd();
    if (Date.now() - NTK.started > 45000) { NTK.fin = NTK.seg; ntkUi('Radha u mbyll (45 s)'); return ntkEnd() }
  }""")

# ── 3) ASR-ja e browserit: interim në dorë + ndërprerje me fjalë, jo me VAD vetëm ─
rep('onresult.all',
    r"""    const all = (NTK.fin + ' ' + itm).replace(/\s+/g, ' ').trim();
    if (all) NTK.words += (all.match(/[\p{L}\p{N}]+/gu) || []).length;
    if (NTK.mode !== 'listen') {""",
    r"""    const all = (NTK.fin + ' ' + itm).replace(/\s+/g, ' ').trim();
    if (all) NTK.words += (all.match(/[\p{L}\p{N}]+/gu) || []).length;
    /* Nina po flet → dëgjimi vazhdon: dy fjalë që s'janë jehona e vargut të saj
       wherëzohen si ndërprerje, dhe fjalët e dëgjuara hyjnë në radhën e re. */
    if (NTK.speaking) {
      NTK.itm = String(itm || '').trim();
      if (all && (all.match(/[\p{L}\p{N}]+/gu) || []).length >= 2 && !ntkEcho(all)) { ntkBarge(all); return 'barge-words' }
      return 'speaking';
    }
    if (NTK.mode !== 'listen') {""")

rep('onresult.seg',
    r"""    NTK.seg = (NTK.fin + ' ' + itm).replace(/\s+/g, ' ').trim();
    ntkTx(NTK.seg);
    if (fin) NTK.lastFinal = Date.now();""",
    r"""    NTK.seg = (NTK.fin + ' ' + itm).replace(/\s+/g, ' ').trim();
    NTK.itm = NTK.mode === 'listen' ? String(itm || '').trim() : '';
    ntkTx(NTK.seg);
    if (fin) NTK.lastFinal = Date.now();""")

# ── 4) ndalimi i dëgjimit pa të dhëna pezull + rifillimi pas përgjigjes ─────────
rep('ntkSrStop',
    r"""function ntkSrStop(hard) {
  try { if (NTK.rec) { if (hard && NTK.rec.abort) NTK.rec.abort(); else if (NTK.rec.stop) NTK.rec.stop() } } catch (e) { }
  if (hard) NTK.srOn = false;
  return 'stopped';
}""",
    r"""function ntkSrStop(hard) {
  NTK.itm = '';
  try { if (NTK.rec) { if (hard && NTK.rec.abort) NTK.rec.abort(); else if (NTK.rec.stop) NTK.rec.stop() } } catch (e) { }
  if (hard) NTK.srOn = false;
  return 'stopped';
}""")

rep('ntkBegin',
    r"""  NTK.mode = 'listen'; NTK.loud = 0; NTK.silent = 0; NTK.started = Date.now(); NTK.lastFinal = Date.now();
  NTK.fin = ''; NTK.seg = '';""",
    r"""  NTK.mode = 'listen'; NTK.loud = 0; NTK.silent = 0; NTK.started = Date.now(); NTK.lastFinal = Date.now();
  NTK.fin = ''; NTK.seg = ''; NTK.itm = ''; NTK.talkOff = false;""")

# ── 5) radha s'ekzekutohet me gjysmë-fjalë ───────────────────────────────────────
rep('ntkWhole+ntkEnd',
    r"""function ntkEnd() {
  if (NTK.mode !== 'listen') return 'idle';""",
    r"""/** A është kërkesë e plotë ajo që u dëgjua? Nina nuk vendos me dyshim: pa dy fjalë,
    pa temë të njohur, ose me fjalë varëse në fund, radha mbetet e hapur (fragmenti
    ruhet që vazhdimi t'i jitet pas) — asnjë veprim, asnjë numër i shpikur. */
function ntkWhole(t) {
  const s0 = String(t == null ? '' : t).trim();
  if (!s0) return false;
  try { if (ntkCmd(s0)) return true } catch (e) { }               /* «ndalo», «po», «shko» */
  const w = (s0.match(/[\p{L}\p{N}]+/gu) || []).filter(Boolean);
  if (w.length < 2) return false;
  const n = s0.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/(^|\s)(dhe|edhe|sepse|qe|kur|nëse|nese|por|pra|pastaj|me pas|për|per)\s*$/.test(n)) return false;
  const TEMË = /(fatur|tvsh|stok|ark|xeh|kasa|klient|furnitor|raport|deklarata|muaj|sot|dje|pages|vones|detyrim|borxh|fitim|marzh|prodhim|sera|fush|audit|byr|nipt|ndihm|shko|hap|mbyll|print|eksport|shitje|blerje|dokument|llogari|sasi|cmim|kush|sa|sesi|pse|kur|si |cil|sa )/;
  if (TEMË.test(n)) return true;
  if (Date.now() < (NTK.armed | 0)) return true;                   /* pyetje e hapur → përgjigje e shkurtër pritet */
  return false;                                                    /* pa temë të njohur: s'veproj » me supozim */
}
function ntkEnd() {
  if (NTK.mode !== 'listen') return 'idle';""")

rep('ntkEnd.send',
    r"""  NTK.turns++; ntkSt().turns = NTK.turns;
  ntkPush('u', txt); ntkTx(txt);
  ntkUi('Po mend…');
  ntkAsk(txt);
  return 'sent';""",
    r"""  ntkPush('u', txt); ntkTx(txt);
  if (!ntkWhole(txt)) {
    NTK.fin = txt ? (txt + ' ') : ''; NTK.seg = txt;
    ntkArm(NTK.handsfree ? 'listen' : 'ready');
    NTK.loud = 0; NTK.silent = 0; NTK.started = Date.now(); NTK.lastFinal = Date.now();
    ntkUi(txt ? ('Të dëgjova «' + txt.slice(0, 44) + '» — mbaroje fjalinë (s\\u2019veproj me gjysma)') : 'S\u2019kaptim asgjë — flis deri në fund', 'listen');
    if (NTK.handsfree) ntkSrStart();
    ntkFoot();
    return 'partial';
  }
  NTK.turns++; ntkSt().turns = NTK.turns;
  ntkUi('Po mend…');
  NTK.busy = true;
  ntkAsk(txt);
  return 'sent';""")

# ── 6) goja: shuarje e menjëhershme + mbajtëse e njëjtë për X, ⏹ dhe ndërprerje ──
rep('ntkStopTalk+ntkSilence+ntkBarge+ntkEcho',
    r"""function ntkSilence() {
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
}""",
    r"""//** shuan gojën (browser + server) dhe gjeston avatarin, pa prekur dëgjimin */
function ntkStopTalk() {
  NTK.gen++; NTK.speaking = false; NTK.busy = false;
  try { if (typeof speechSynthesis !== 'undefined' && speechSynthesis.cancel) speechSynthesis.cancel() } catch (e) { }
  try { if (NTK.audio) { NTK.audio.pause(); NTK.audio.currentTime = 0 } } catch (e) { }
  NTK.audio = null;
  try { if (typeof ninaStopSpeak === 'function') ninaStopSpeak() } catch (e) { }
  NTK.loud = 0; NTK.silent = 0;
  return 'quiet';
}
function ntkSilence() {
  ntkStopTalk();
  ntkArm(NTK.on ? (NTK.handsfree ? 'idle' : 'ready') : 'off');
  ntkUi(NTK.on ? 'Zëri u ndal' : 'Mbyllur');
  if (NTK.on) ntkSrStart();
  return 'silenced';
}
/** ndërprerja: përdoruesi foli → goja shuhet dhe fjalët e dëgjuara mbeten në radhë */
function ntkBarge(heard) {
  NTK.barges++; ntkSt().barges = NTK.barges;
  ntkStopTalk();
  ntkUi('Ndërprete — të dëgjoj', 'listen');
  ntkBegin('barge');
  const h = String(heard == null ? '' : heard).replace(NTK.wake, ' ').replace(/\s+/g, ' ').trim();
  if (h) { NTK.fin = h + ' '; NTK.seg = h; NTK.lastFinal = Date.now(); ntkTx(h) }
  return 'barge';
}
/** jehona: kur 2/3 e fjalave të dëgjuara gjenden në vargun që Nina po lexon, mikrofoni
    ka kapur altoparlantin — kjo s'është ndërprerje e përdoruesit (përndryshe do të
    shkëputej vetë çdo përgjigje). */
function ntkEcho(t) {
  const w = String(t == null ? '' : t).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter(Boolean);
  if (!w.length) return true;
  const src = String(ntkSt().lastSay || NTK.sayNow || '').toLowerCase();
  if (!src) return false;
  let hit = 0;
  for (const x of w) if (x.length > 2 && src.indexOf(x) >= 0) hit++;
  return hit / w.length > 0.6;
}""")

# ── 7) ntkSay: veshi mbetet hapur gjatë leximit; radha e vjetër s'lexohet pas X ──
rep('ntkSay.ear',
    r"""  if (NTK.tts === 'server' && typeof fetch === 'function') { ntkTtsServer(t); return { state: 'server', chars: t.length } }
  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++;
  const g = NTK.gen;
  ntkSrStop(true);""",
    r"""  if (NTK.tts === 'server' && typeof fetch === 'function') { ntkTtsServer(t); return { state: 'server', chars: t.length } }
  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++; NTK.sayNow = t;
  const g = NTK.gen;
  /* mikrofoni nuk mbyllet gjatë leximit: fjalët e përdoruesit e ndalin Ninën (VAD +
     interim). Pa dore të lira mbyllet që të mos dëgjohë veten. */
  if (!NTK.handsfree) ntkSrStop(true); else { try { ntkSrStart() } catch (e) { } }""")

rep('ntkSay.end',
    r"""  u.onend = done; u.onerror = done;
  const ms = Math.min(24000, 700 + t.length * 78);""",
    r"""  u.onend = done; u.onerror = done;
  const ms = Math.min(45000, 900 + t.length * 90);""")

# zëri i serverit: mbaje handle-in që X ta shuajë menjëherë
rep('ntkTtsServer.audio',
    r"""  const url = URL.createObjectURL(r.blob);
  const a = new Audio(url);""",
    r"""  const url = URL.createObjectURL(r.blob);
  const a = new Audio(url);
  NTK.audio = a;""")
rep('ntkTtsServer.g',
    r"""async function ntkTtsServer(t) {
  NTK.speaking = true; NTK.mode = 'speak'; const g = ++NTK.gen;
  ntkSrStop(true);""",
    r"""async function ntkTtsServer(t) {
  NTK.speaking = true; NTK.mode = 'speak'; NTK.sayNow = t; const g = ++NTK.gen;
  if (!NTK.handsfree) ntkSrStop(true);""")

# ── 8) truri: asnjë përgjigje e vonë pas ndërprerjes/X, dhe pa urdhër mbi gjysmë-fjalë ─
rep('ntkAsk.head',
    r"""async function ntkAsk(text) {
  const st = ntkSt(), c = (typeof sbCfg === 'function') ? sbCfg() : null;
  const cmd = ntkCmd(text);""",
    r"""async function ntkAsk(text) {
  const st = ntkSt(), c = (typeof sbCfg === 'function') ? sbCfg() : null;
  const g = NTK.gen;
  const cmd = ntkCmd(text);""")

rep('ntkAsk.tail',
    r"""  st.last = { at: new Date().toISOString(), q: String(text).slice(0, 90), say: String(say).slice(0, 200), via, action: action ? (action.intent || null) : null };
  ntkPush('a', say);
  ntkSay(say);
  ntkSyncThread();
  return say;""",
    r"""  st.last = { at: new Date().toISOString(), q: String(text).slice(0, 90), say: String(say).slice(0, 200), via, action: action ? (action.intent || null) : null };
  /* radha u ndërpre (foli përdoruesi) ose dritarja u mbyll (X) gjatë punës:
     përgjigja e vjetër s'lexohet dhe s'shkruhet me vonë. */
  if (NTK.talkOff || g !== NTK.gen) { NTK.busy = false; return '' }
  NTK.busy = false;
  ntkPush('a', say);
  ntkSay(say);
  ntkSyncThread();
  return say;""")

# ── 9) X-i: fshirje e plotë — goja, dëgjimi, radha, gjendja e avatarit ──────────
rep('ninaVoiceStop',
    r"""  NTK.mode = 'off'; NTK.cap = null;
  ntkTx('');
  const d = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('ninaTalk') : null;
  if (d) { d.hidden = true; ntkSet(d, 'data-state', 'off') }
  const st = ntkSt(); st.state = 'off'; st.mode = 'off';
  ntkFoot();
  return { state: 'off' }
}""",
    r"""  NTK.mode = 'off'; NTK.cap = null;
  ntkTx('');
  const d = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('ninaTalk') : null;
  if (d) { d.hidden = true; ntkSet(d, 'data-state', 'off') }
  const st = ntkSt(); st.state = 'off'; st.mode = 'off';
  ntkFoot();
  return { state: 'off' }
}
/** X-i — zhdukje e plotë e zërit: goja (browser + server), ç'do dëgjues, radha në
    pritje, gjendja e avatarit dhe fusha. Asgjë nuk ekzekutohet pas tij: fragmentet
    hidhen poshtë, asnjë përgjigje e vonë nuk lexohet. */
function ninaVoiceStop() {
  NTK.talkOff = true;
  try { ntkStopTalk() } catch (e) { NTK.speaking = false; NTK.busy = false }
  try { if (NTK.abort) NTK.abort.abort() } catch (e) { } NTK.abort = null;
  try { if (NTK.audio) { NTK.audio.pause(); NTK.audio.currentTime = 0 } } catch (e) { }
  NTK.audio = null;
  const r = ninaTalkStop();
  try { if (NTK.rec2) { NTK.rec2.onstop = null; try { NTK.rec2.stop() } catch (e) { } } } catch (e) { }
  NTK.rec2 = null; NTK.recOn = false; NTK.chunks = [];
  try { if (typeof ninaStopListen === 'function') ninaStopListen() } catch (e) { }
  try { if (NINA.dict) { try { if (NINA.dict.abort) NINA.dict.abort(); else NINA.dict.stop() } catch (e) { } NINA.dict = null } } catch (e) { }
  NTK.fin = ''; NTK.seg = ''; NTK.itm = ''; NTK.sayNow = ''; NTK.asked = '';
  NTK.armed = 0; NTK.loud = 0; NTK.silent = 0;
  NTK.busy = false; NTK.speaking = false; NTK.gen++;
  try { const st = ntkSt(); st.go = null; st.loud = 0; st.silent = 0; st.state = 'off'; st.mode = 'off' } catch (e) { }
  const d = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('ninaTalk') : null;
  if (d) {
    ntkSet(d, 'data-state', 'off'); ntkSet(d, 'data-inline', '0');
    const i = document.getElementById('ntkIn'); if (i && 'value' in i) i.value = '';
    const s2 = document.getElementById('ntkSt'); if (s2) s2.textContent = '🎙 Nina ka mbyllur mikrofonin.';
    const b = document.getElementById('ntkTalk'); if (b) b.textContent = '🎙 Flis';
    if (d.parentNode === document.body) d.hidden = true;
  }
  try { if (typeof NINA !== 'undefined') { NINA.busy = false; NINA.talk = false } } catch (e) { }
  try { ninaMood && ninaPaint() } catch (e) { }
  return { state: 'off', stop: r }
}""")

rep('X.wiring', r"""    at('ntkX', () => ninaTalkStop());""",
    r"""    at('ntkX', () => ninaVoiceStop());""")
rep('Esc.wiring',
    r"""      if (ev.key === 'Escape') { if (NTK.on) { ninaTalkStop(); try { toast('Biseda me zë u ndal') } catch (e) { } } return }""",
    r"""      if (ev.key === 'Escape') { if (NTK.on) { ninaVoiceStop(); try { toast('Zëri u ndal dhe u mbyll') } catch (e) { } } return }""")

# ── 10) një mikrofon e njëherë: fusha nuk e hap dëgjuesin e dytë mbi dok-un ──────
rep('micAsk',
    r"""function micAsk(form) {
  /* NJË zë: diktim i shpejtë këtu + dok-u i vetëm (VAD/ndërprerje/ASR serveri) si rrugë alternative.
     S'ka asistent të dytë: teksti i njëjtë futet në të njëjtën fijë me `ask`. */
  const rec = (typeof micAskRun === 'function') ? micAskRun(form) : null;
  if (typeof setTimeout === 'function') setTimeout(() => { try { ninaTalkToggle(true) } catch (e) { } }, 30);
  return rec
}""",
    r"""function micAsk(form) {
  /* NJË mikrofon e njëherë. Kur dok-u i bisedës e ka kanalin (VAD + ndërprerje +
     ASR serveri për shqipen), fusha nuk hap recurtor të dytë mbi të njëjtin
     mikrofon: të dëgjuarit i kalon dok-u, që llogarit në të njëjtin trur. Pa dok
     (shfletues pa mikrofon të mirëfilltë) diktimi mbetet rruga kryesore; kur as
     ai s'ka ç'të dëgjojë, dok-u hapet që të shfrytëzojë ASR-në e serverit. */
  if (typeof NTK !== 'undefined' && NTK.on && NTK.mic === 'granted') {
    try { ntkBegin('ask-field') } catch (e) { }
    try { toast('Nina: dëgjimi po bëhet te dritarja e bisedës — fol aty.') } catch (e) { }
    return null
  }
  const rec = (typeof micAskRun === 'function') ? micAskRun(form) : null;
  if (typeof setTimeout === 'function' && !rec) setTimeout(() => { try { ninaTalkToggle(true) } catch (e) { } }, 30);
  return rec
}""")

rep('ninaListen',
    r"""function ninaListen() {
  const RC = ninaRecCtor();""",
    r"""function ninaListen() {
  /* dok-u i bisedës e ka mikrofonin → s'hapim dëgjues të dytë mbi të njëjtin kanal */
  if (typeof NTK !== 'undefined' && NTK.on && NTK.mic === 'granted') {
    try { ntkBegin('widget') } catch (e) { }
    try { toast('Nina: dëgjimi te dritarja e bisedës (me ndërprerje)') } catch (e) { }
    return null
  }
  const RC = ninaRecCtor();""")

# ── 11) shqipja e dëgjuar: rregullim para analizës + urdhër vetëm fjali e shkurtër ─
rep('ninaSqRepair+ninaCmdOf',
    r"""/* ---------- biseda ---------- */
function ninaAsk(q, now) {
  q = String(q == null ? '' : q).trim(); if (!q) return null;
  NINA.lang = ninaLangOf(q);                     /* përdoruesi flet shqip ose anglisht */
  const cmd = (typeof ninaCmd === 'function') ? ninaCmd(q) : null;""",
    r"""/* ── e dëgjuara shqip: fjalimi rregullohet para analizës ────────────────────────
   Njohja zanore e shqipes (a) humb diakritikën, (b) i shkruan numrat me fjalë dhe
   (c) e copëton shkurtoren: «ti vi sh e». Pa këtë urë pyetjet e thjeshta binin te
   «s'e kuptova». Ndryshohet vetëm teksti që ANALIZOHET — në flluskë mbetet ai që
   tha përdoruesi, që të shohë ç'dëgjoi, jo ç'mendon asistenti. */
function ninaFold(t) {
  return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const NINA_NUMW = { një: '1', nje: '1', dy: '2', tre: '3', katër: '4', kater: '4', pesë: '5', pese: '5', gjashtë: '6', gjaste: '6', shtatë: '7', shtate: '7', tetë: '8', tete: '8', nëntë: '9', ninte: '9', dhjetë: '10', dhjete: '10' };
function ninaSqRepair(t) {
  let s0 = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  if (!s0) return s0;
  s0 = s0
    .replace(/\b(?:ti[ -]?vi[ -]?sh(?:[ -]?e)?|t v sh|tivish|tvsh[eë]?|tvsh)\b/gi, 'TVSH')
    .replace(/\b(?:momfs|moms|momps)\b/gi, 'TVSH')
    .replace(/\b(?:by\.? ?r|pier)\b/gi, 'BYR')
    .replace(/\b(?:nipt|n\.?i\.?p\.?t)\b/gi, 'NIPT')
    .replace(/\b(?:e ?albania)\b/gi, 'e-albania')
    .replace(/\b(?:fature|faturat|fatur[eë]n)\b/gi, 'fatura')
    .replace(/\b(?:ark[eë]n|ark[aë]t|arka)\b/gi, 'arka')
    .replace(/\b([a-zëç0-9]+)[ -]?mij[ëe]\b/gi, (m, w) => {
      const n = NINA_NUMW[ninaFold(w)]; if (!n) return m
      const x = w.indexOf('1') === 0 ? parseInt(w, 10) : +n
      return isFinite(x) ? String(x * 1000) : m
    })
    .replace(/([0-9]{1,4}) ?mij[ëe] ?([0-9]{3})\b/gi, (m, x, y) => String((+x || 0) * 1000 + (+y || 0)))
    .replace(/\s+/g, ' ').trim();
  return s0
}
/* Urdhër pritet vetëm nga fjali e shkurtër pa temë numrash: një kyç i vetëm brenda
   pyetjes s'vepron («pastro faturat e shtatorit» dilte me «pastro bisedën» dhe
   navigonte; tani pyetja shkon te truri, siç u tha). */
function ninaCmdOf(q) {
  const s0 = String(q == null ? '' : q).trim();
  if (!s0 || /[?]/.test(s0)) return '';
  const cmd = (typeof ninaCmd === 'function') ? ninaCmd(s0) : '';
  if (!cmd) return '';
  const w = ninaFold(s0).split(' ').filter(Boolean);
  if (w.length > 3) return '';
  if (/(fatur|tvsh|stok|ark|xeh|kasa|klient|furnitor|raport|deklarata|muaj|vones|pages|detyrim|bilanc|fitim|marzh|prodhim|dokument|sot|shitje|blerje|sasi|cmim)/.test(ninaFold(s0))) return '';
  return cmd
}
/* ---------- biseda ---------- */
function ninaAsk(q, now) {
  q = String(q == null ? '' : q).trim(); if (!q) return null;
  /* analizohet versioni i rregulluar; në fijë ruhet ai që tha përdoruesi */
  const qa = (typeof ninaSqRepair === 'function') ? (ninaSqRepair(q) || q) : q;
  NINA.lang = ninaLangOf(qa);                    /* përdoruesi flet shqip ose anglisht */
  const cmd = (typeof ninaCmdOf === 'function') ? ninaCmdOf(qa) : '';""")

rep('ninaAsk.report',
    r"""  const built = (NINA.lang === 'en' && typeof ninaAskEn === 'function') ? ninaAskEn(q) : '';
  const report = built || answerEx((NINA.lang === 'en' && typeof ninaPivot === 'function') ? ninaPivot(q) : q);""",
    r"""  const built = (NINA.lang === 'en' && typeof ninaAskEn === 'function') ? ninaAskEn(q) : '';
  const report = built || answerEx((NINA.lang === 'en' && typeof ninaPivot === 'function') ? ninaPivot(qa) : qa);""")

rep('ninaAsk.sayFor',
    r"""    ? moneyize(cmd ? ninaCmdSay(cmd) : sayFor(q))
    : (cmd ? ninaCmdSay(cmd).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : sayFor(q));""",
    r"""    ? moneyize(cmd ? ninaCmdSay(cmd) : sayFor(qa))
    : (cmd ? ninaCmdSay(cmd).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : sayFor(qa));""")

# ninaAsk dërgon te porta tekstin e rregulluar (portat e tjera e rregullojnë vetë)
rep('ninaThink.qa',
    r"""          try { res = await ninaThink(q, { lang: NINA.lang, context: (typeof ninaContext === 'function' ? ninaContext() : null) }) } catch (e) { return }""",
    r"""          try { res = await ninaThink(qa, { lang: NINA.lang, context: (typeof ninaContext === 'function' ? ninaContext() : null) }) } catch (e) { return }""")

# ── 12) diktimi i fushës regjistrohet (që X ta ndalë) + regjistruesi i serverit ──
rep('micAskRun.regjistri',
    r"""    rec.start(); return rec
  } catch (e) { toast('Mikrofoni s’hapet: ' + e.message); return null }""",
    r"""    rec.start(); NINA.dict = rec; return rec
  } catch (e) { NINA.dict = null; toast('Mikrofoni s’hapet: ' + e.message); return null }""")

rep('ninaTalkStop.rec2',
    r"""function ninaTalkStop() {
  NTK.on = false; NTK.speaking = false; NTK.gen++;
  try { if (NTK.abort) NTK.abort.abort() } catch (e) { } NTK.abort = null;
  ntkSrStop(true);""",
    r"""function ninaTalkStop() {
  NTK.on = false; NTK.speaking = false; NTK.gen++; NTK.busy = false;
  try { if (NTK.abort) NTK.abort.abort() } catch (e) { } NTK.abort = null;
  try { if (NTK.audio) { NTK.audio.pause(); NTK.audio.currentTime = 0 } } catch (e) { }
  NTK.audio = null;
  ntkSrStop(true);
  /* regjistruesi i serverit (ASR) s'len dëgjim pas mbylljes: pa e ndalur, MediaRecorder
     vazhdonte dhe mbushte radhën me ç'do fjalë të mëvonshme. */
  try { if (NTK.rec2) { NTK.rec2.onstop = null; try { NTK.rec2.stop() } catch (e) { } } } catch (e) { }
  NTK.rec2 = null; NTK.recOn = false; NTK.chunks = [];
  NTK.itm = ''; NTK.fin = ''; NTK.seg = '';""")

io.open(P, 'w', encoding='utf-8').write(s)
print('shkruar: %d ndërrime' % len(done))
for d in done: print('  ✓', d)
