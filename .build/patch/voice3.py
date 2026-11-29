#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vija e tretë: një gojë, një fytyrë e ndershme.
1) dok-u e widget-i s'lexojnë të dy përgjigjen (pa dy zëra mbi të njëjtën radhë);
2) gjendja e dok-u ndikon tek fytyra e avatarit (pa gjest të rremë);
3) mbyllja pastron NINA.speaking (X → fytyra qetësohet)."""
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


# 1) një gojë: kur dok-u i bisedës e ka radhën, widget-i s'lexon përsëri të njëjtën
rep('ninaAfterReply.njëGojë',
    """function ninaAfterReply(k) {
  const th = ((S.chat || {})[k]) || [];
  const last = th.length ? th[th.length - 1] : null;
  let r = { state: 'off' };
  if (last && last.r === 'a' && (NINA.live || (typeof voiceCfg === 'function' && voiceCfg().on))) {
    r = ninaSpeak(last.s || last.t, NINA.lang === 'en' ? 'en-US' : 'sq-AL');
  }
  if (NINA.live) {""",
    """function ninaAfterReply(k) {
  const th = ((S.chat || {})[k]) || [];
  const last = th.length ? th[th.length - 1] : null;
  let r = { state: 'off' };
  /* dok-u i bisedës e ka radhën: ai e thotë vetë përgjigjen (me ndërprerje) dhe rifill
     dëgjimin — pa këtë dorëzim, e njëjta fjalë lexohej dy herë nga dy motorra të ndryshëm,
     dhe mikrofon i dytë hapej mbi të njëjtin kanal. */
  const dok = (typeof NTK !== 'undefined') && (NTK.on || NTK.speaking);
  if (last && last.r === 'a' && !dok && (NINA.live || (typeof voiceCfg === 'function' && voiceCfg().on))) {
    r = ninaSpeak(last.s || last.t, NINA.lang === 'en' ? 'en-US' : 'sq-AL');
  }
  if (NINA.live && !dok) {""")

# 2) fytyra: gjendja e dok-u është gjendja e vërtetë e bisedës
rep('ninaMood.dok',
    """function ninaMood() {
  if (NINA.speaking) return 'speak';
  if (NINA.rec || NINA.live) return 'listen';
  if (NINA.busy) return 'think';
  return 'idle';
}""",
    """function ninaMood() {
  if (NINA.speaking) return 'speak';
  if (NINA.rec || NINA.live) return 'listen';
  if (NINA.busy) return 'think';
  /* dok-u i bisedës ka microfonin dhe gojën vetë: fytyra ndjek të njëjtën gjendje
     reale (s'shpiket gjest — lexohet nga NTK.speaking / NTK.mode). */
  if (typeof NTK !== 'undefined' && (NTK.on || NTK.speaking)) {
    if (NTK.speaking) return 'speak';
    if (NTK.mode === 'listen') return 'listen';
    if (NTK.mode === 'think' || NTK.busy) return 'think';
  }
  return 'idle';
}""")

# 3) goja e dok-u e ndez fytyrën; fjalët e dok-u ndallen kur përdoruesi ndërpret
rep('ntkSay.avatar',
    """  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++; NTK.sayNow = t;
  const g = NTK.gen;""",
    """  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++; NTK.sayNow = t;
  try { NINA.speaking = true; ninaPaint() } catch (e) { }
  const g = NTK.gen;""")

rep('ntkSay.done',
    """  const done = () => {
    if (g !== NTK.gen) return;
    NTK.speaking = false; NTK.loud = 0; NTK.silent = 0;""",
    """  const done = () => {
    if (g !== NTK.gen) return;
    NTK.speaking = false; NTK.loud = 0; NTK.silent = 0;
    try { NINA.speaking = false } catch (e) { }""")

rep('ntkStopTalk.paint',
    """  NTK.loud = 0; NTK.silent = 0;
  return 'quiet';""",
    """  NTK.loud = 0; NTK.silent = 0;
  try { if (typeof ninaPaint === 'function') ninaPaint() } catch (e) { }
  return 'quiet';""")

rep('ntkTtsServer.avatar',
    """async function ntkTtsServer(t) {
  NTK.speaking = true; NTK.mode = 'speak'; NTK.sayNow = t; const g = ++NTK.gen;""",
    """async function ntkTtsServer(t) {
  NTK.speaking = true; NTK.mode = 'speak'; NTK.sayNow = t; const g = ++NTK.gen;
  try { NINA.speaking = true; ninaPaint() } catch (e) { }""")

rep('ntkTtsServer.done',
    """    if (g !== NTK.gen) return 'stale';
    NTK.speaking = false;
    ntkArm(NTK.handsfree ? 'idle' : 'ready');""",
    """    if (g !== NTK.gen) return 'stale';
    NTK.speaking = false; NTK.audio = null;
    try { NINA.speaking = false; if (typeof ninaPaint === 'function') ninaPaint() } catch (e) { }
    ntkArm(NTK.handsfree ? 'idle' : 'ready');""")

# 4) mbyllja (Esc/x) heq gjendjen e Ninës: asnjë fytyrë 'po flet' pas vdekjes së zërit
rep('ninaTalkStop.speak',
    """function ninaTalkStop() {
  NTK.on = false; NTK.speaking = false; NTK.gen++; NTK.busy = false;""",
    """function ninaTalkStop() {
  NTK.on = false; NTK.speaking = false; NTK.gen++; NTK.busy = false; NTK.sayNow = '';
  try { if (typeof ninaStopSpeak === 'function') ninaStopSpeak() } catch (e) { }""")

# 5) gjendja 'think' e dok-u: fytyra s'bën punë kur radha u mbyll me fragment
rep('ntkEnd.mood',
    """function ntkEnd() {
  if (NTK.mode !== 'listen') return 'idle';
  NTK.mode = 'think';""",
    """function ntkEnd() {
  if (NTK.mode !== 'listen') return 'idle';
  NTK.mode = 'think';
  try { if (typeof ninaPaint === 'function') ninaPaint() } catch (e) { }""")

io.open(P, 'w', encoding='utf-8').write(s)
print('shkruar: %d ndërrime' % len(done))
for d in done:
    print('  ✓', d)
