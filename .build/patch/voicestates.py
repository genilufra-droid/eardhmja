#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Mat gjendjet e zërit në faqe të vërtetë (Chromium): bishti 3 s, ndërprerja me
VAD, X-i që fshin gjithçka, dhe fytyra e avatarit që ndjek dok-un.
Shkruan provën .build/proof/68-voice-states.png dhe printon vetëm numra të matur."""
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8099/index.html'
PROOF = '.build/proof/68-voice-states.png'
errors, req_bad = [], []

JS_STATE = """(set) => {
  NTK.on = set.on; NTK.mode = set.mode; NTK.speaking = !!set.speaking; NTK.busy = !!set.busy;
  NINA.speaking = !!set.ninaSpeaking; NINA.busy = false; NINA.rec = null; NINA.live = false;
  ninaPaint();
  const layer = document.getElementById('ninaLayer');
  const face = layer ? layer.querySelector('.nina-face') : null;
  const cs = face ? getComputedStyle(face) : null;
  const csA = face ? getComputedStyle(face, '::after') : null;
  return {
    mood: layer ? layer.getAttribute('data-nina') : null,
    faceAnim: csA ? csA.animationName : null,
    ringAnim: cs ? cs.animationName : null,
    ringColor: csA ? csA.backgroundColor : null,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
  };
}"""

JS_BARGE = """() => {
  // ngarko VAD-në me dore: dy kuadër zë, pastaj tre — prit shuarjen e gojës
  const cfg = window.__ninaTalkCfg;
  cfg.on = true; cfg.handsfree = true; cfg.speaking = true; cfg.mode = 'speak';
  cfg.noise = 0.0005; cfg.loud = 0; cfg.silent = 0; cfg.tail = cfg.tail;
  window.__ninaTalk.lastSay = 'Fatura me vonesë janë tri, gjithsej 81 632 lekë.';
  const f = (n) => { for (let i = 0; i < n; i++) window.ninaTalkFeed({ rms: 0.4, zcr: 0.18, ms: 20 }); };
  /* window.speechSynthesis është accessor i lexueshëm (i pavendosshëm) në Chromium:
     matet gjendja e vërtetë (speaking/mode/barges), jo numëruesi i thirrjeve. */
  f(2); const s2 = cfg.speaking, m2 = cfg.mode, b2 = cfg.barges;
  f(1); const s3 = cfg.speaking, m3 = cfg.mode, b3 = cfg.barges;
  return { tail: cfg.tail, s2, m2, b2, s3, m3, b3, engine: typeof speechSynthesis !== 'undefined',
           engineSpeaking: (typeof speechSynthesis !== 'undefined') ? !!speechSynthesis.speaking : null };
}"""

JS_X = """() => {
  const cfg = window.__ninaTalkCfg;
  cfg.on = true; cfg.mode = 'speak'; cfg.speaking = true; cfg.busy = true; cfg.handsfree = true;
  cfg.fin = 'sa '; cfg.seg = 'sa fatura'; cfg.itm = 'presin pagesë';
  const dock = document.getElementById('ninaTalk');
  const inp = document.getElementById('ntkIn');
  if (inp) inp.value = 'gjysëm fjale';
  const layer = document.getElementById('ninaLayer');
  window.ninaVoiceStop();
  const face = layer ? layer.querySelector('.nina-face') : null;
  return {
    on: cfg.on, mode: cfg.mode, speaking: cfg.speaking, busy: cfg.busy,
    fin: cfg.fin, seg: cfg.seg, itm: cfg.itm, sayNow: cfg.sayNow,
    hidden: dock ? dock.hidden : null, state: window.__ninaTalk.state, go: window.__ninaTalk.go,
    inpValue: inp ? inp.value : null,
    mood: layer ? layer.getAttribute('data-nina') : null,
    faceAnim: face ? getComputedStyle(face, '::after').animationName : null
  };
}"""

JS_PARTIAL = """() => {
  const cfg = window.__ninaTalkCfg;
  cfg.on = true; cfg.handsfree = true; cfg.asr = 'none'; cfg.recOn = false; cfg.noise = 0.0005;
  cfg.mode = 'listen'; cfg.seg = 'dhe'; cfg.fin = 'dhe '; cfg.itm = '';
  cfg.silent = 0; cfg.lastFinal = Date.now() - 4000; cfg.started = Date.now() - 4000;
  const t0 = cfg.turns;
  const r = ntkEnd();
  return { r, mode: cfg.mode, held: /dhe/.test(cfg.seg || ''), turnsSame: cfg.turns === t0, tail: cfg.tail };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)[:160]))
    pg.on('console', lambda m: errors.append('console:' + m.text[:120]) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load', timeout=60000)
    pg.wait_for_timeout(700)

    out = {}
    out['idle'] = pg.evaluate(JS_STATE, {'on': False, 'mode': 'off', 'speaking': False, 'ninaSpeaking': False})
    out['dock_listen'] = pg.evaluate(JS_STATE, {'on': True, 'mode': 'listen'})
    out['dock_speak'] = pg.evaluate(JS_STATE, {'on': True, 'mode': 'speak', 'speaking': True})
    out['dock_think'] = pg.evaluate(JS_STATE, {'on': True, 'mode': 'think', 'busy': True})
    out['after_x'] = pg.evaluate(JS_X)
    out['barge'] = pg.evaluate(JS_BARGE)
    out['partial'] = pg.evaluate(JS_PARTIAL)
    pg.screenshot(path=PROOF, full_page=False)
    b.close()

for k in ['idle', 'dock_listen', 'dock_speak', 'dock_think']:
    v = out[k]
    print('%-12s mood=%-6s face=%-12s ring=%-9s color=%s' % (k, v['mood'], v['faceAnim'], v['ringAnim'], v['ringColor']))
print('\nX          →', out['after_x'])
print('barge      →', out['barge'])
print('partial    →', out['partial'])
print('\ngabime faqeje:', len(errors))
for e in errors[:6]:
    print('  ·', e)

ok = []
def moves(v):
  return v['faceAnim'] not in (None, 'none') or v['ringAnim'] not in (None, 'none')
ok.append(('idle qetë', out['idle']['mood'] == 'idle' and not moves(out['idle'])))
for key, want in [('dock_listen', 'listen'), ('dock_speak', 'speak'), ('dock_think', 'think')]:
  ok.append(('dok → ' + want, out[key]['mood'] == want and moves(out[key]))).pop() if False else ok.append(('dok → ' + want, out[key]['mood'] == want and moves(out[key])))
x = out['after_x']
ok.append(('X fshin gjithçka', x['on'] is False and x['mode'] == 'off' and x['speaking'] is False and x['busy'] is False
           and x['fin'] == '' and x['seg'] == '' and x['itm'] == '' and x['hidden'] is True
           and x['state'] == 'off' and not x['go'] and x['inpValue'] == '' and x['mood'] == 'idle'
           and x['faceAnim'] in ('none',)))
ok.insert(len(ok), ('X qetëson fytyrën', x['faceAnim'] in (None, 'none')))
bb = out['barge']
ok.append(('bishti 3000 ms', bb['tail'] == 3000))
ok.append(('pas 2 kuadrash ende flet', bb['s2'] is True and bb['m2'] == 'speak'))
ok.append(('shuarje pas 3 kuadrash', bb['s3'] is False and bb['m3'] == 'listen' and bb['b3'] == bb['b2'] + 1))
pp = out['partial']
ok.append(('fragmenti s\'ekzekutohet', pp['r'] == 'partial' and pp['mode'] == 'listen' and pp['held'] and pp['turnsSame']))
ok.append(('0 gabime faqeje', len(errors) == 0))
for name, good in ok:
    print(('  ✓ ' if good else '  ✗ ') + name)
print('\nPROVA:', sum(1 for _, g in ok if g), '/', len(ok), '·', PROOF)
sys.exit(0 if all(g for _, g in ok) else 1)
