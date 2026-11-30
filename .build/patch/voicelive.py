# -*- coding: utf-8 -*-
"""Pse «nuk flet»? Mat në browser të vërtetë (Playwright mbi faqen e publikuar).

Shënon: (1) ç'thoet `NTK.tts` / `st.voice` pas probes, (2) çfarë kthen
`ninaTalkFetch` për `op:'tts'` (status + madhësi), (3) a luhet `Audio`-ja me
vërtet (`play()` → ok/err + `currentTime` që lëviz), (4) sa herë
rrugëzohet te `speechSynthesis`. Pra ndan fajin e portës nga ai i faqes.

    python3 .build/patch/voicelive.py --url https://… --login … --pwfile …
"""
import argparse
import json
import pathlib

from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('--url', default='https://genilufra-droid.github.io/eardhmja/')
ap.add_argument('--login', default='')
ap.add_argument('--pwfile', default='')
a = ap.parse_args()
pw = open(a.pwfile).read().strip() if a.pwfile else ''

# (a) vëzhgues të ftohtë: ç'do `play()` dokumentohet; (b) rrjeta e funksioneve
INSTR = """() => {
  window.__log = []; window.__net = [];
  const P = (typeof HTMLAudioElement !== 'undefined') ? HTMLAudioElement.prototype : null;
  if (P && !P.__wrapped) {
    const orig = P.play;
    P.play = function () {
      const t = this;
      window.__log.push('play:u=' + String(t.src || '').slice(0, 24) + ' ct=' + t.currentTime);
      return orig.apply(t, arguments).then(
        () => { window.__log.push('play:OK'); },
        (e) => { window.__log.push('play:ERR ' + (e && e.name)); throw e; });
    };
    P.__wrapped = true;
  }
  const of = window.fetch;
  window.fetch = function (u, i) {
    const s = String(u);
    const p = of.apply(this, arguments);
    if (s.indexOf('/functions/v1/') >= 0) {
      p.then(r => window.__net.push(s.split('/functions/v1/')[1].split('?')[0] + ' → ' + r.status + ' ' + (r.headers.get('content-type') || '')),
             e => window.__net.push(s.split('/functions/v1/')[1] + ' → THROW ' + e.name));
    }
    return p;
  };
}"""

STATE = """() => {
  const N = window.NTK || {}; const st = (typeof ntkSt === 'function') ? ntkSt() : {};
  const cfg = (typeof sbCfg === 'function') ? (sbCfg() || {}) : {};
  return { url: (cfg.url || '').slice(8, 26), anon: !!cfg.anonKey, token: !!window.__sbToken,
           tts: N.tts, serverAsr: N.serverAsr, probed: N.voiceProbed, speaking: N.speaking,
           mode: N.mode, st_voice: st.voice, st_tts: st.tts, st_state: st.st, st_voiceErr: st.voiceErr,
           audio: N.audio ? { ct: N.audio.currentTime, dur: N.audio.duration, paused: N.audio.paused } : null,
           log: (window.__log || []).slice(-8) };
}"""

fails = []


def rec(label, ok, det=''):
    print(('  ✓ ' if ok else '  ✗ ') + label + ('   ' + str(det)[:110] if det else ''))
    if not ok:
        fails.append(label)


with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    pg.on('console', lambda m: errs.append('console:' + m.text[:90]) if m.type == 'error' else None)
    pg.goto(a.url, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_timeout(2500)
    pg.evaluate(INSTR)
    if a.login:
        try:
            pg.fill('#sbgEmail', a.login); pg.fill('#sbgPass', pw)
            pg.evaluate("() => { const f = document.querySelector('#sbGate form'); if (f) f.requestSubmit(); }")
            for _ in range(25):
                if pg.evaluate("() => !!window.__sbMe"):
                    break
                pg.wait_for_timeout(1000)
            pg.wait_for_timeout(1500)
        except Exception as e:
            print('  (hyrja: ' + str(e)[:70] + ')')
    print('── 1) gjendja e widget-it (pa thirrje) ──')
    s0 = pg.evaluate(STATE)
    print('   ' + json.dumps(s0, ensure_ascii=False))
    print('── 2) ninaTalkFetch op:tts direkt ──')
    d = pg.evaluate("""async () => {
      const t0 = Date.now();
      const r = await ninaTalkFetch('nina-voice', { op: 'tts', text: 'Përshëndetje, ky është testi i zërit.' }, 30000);
      return { status: r.status, ok: r.ok, err: r.error || '', bytes: r.blob ? r.blob.size : -1,
               type: r.blob ? r.blob.type : '', ms: Date.now() - t0 };
    }""")
    print('   ' + json.dumps(d, ensure_ascii=False))
    rec('porta i kthen audio faqes (status 200 + blob audio/*)', d.get('ok') and str(d.get('type')).startswith('audio'), d)
    print('── 3) ntkTtsServer (rruga e vërtetë: fetch → Audio.play) ──')
    r2 = pg.evaluate("async () => { try { return await ntkTtsServer('Përshëndetje, unë jam Nina. Të dëgjoj.') } catch (e) { return { threw: String(e).slice(0,90) } } }")
    pg.wait_for_timeout(2500)
    s1 = pg.evaluate(STATE)
    print('   kthente: ' + json.dumps(r2, ensure_ascii=False))
    print('   gjendja: ' + json.dumps(s1, ensure_ascii=False))
    played = 'play:OK' in json.dumps(s1.get('log'))
    moved = bool(s1.get('audio')) or 'play:OK' in json.dumps(s1.get('log'))
    rec('llogaritja e zërit u thirr (state ≠ fallback)', r2.get('state') != 'fallback', r2)
    rec('Audio.play() kaloi (pa NotAllowedError)', played, s1.get('log'))
    print('── 4) rrjeti i funksioneve ──')
    net = pg.evaluate('() => (window.__net || []).slice(-8)')
    for n in net:
        print('   · ' + str(n))
    print('── 5) pa hyrje (anonim) — si sillet porta ──')
    d2 = pg.evaluate("""async () => {
      const c = sbCfg();
      const r = await fetch(c.url + '/functions/v1/nina-voice', { method: 'POST',
        headers: { 'content-type': 'application/json', apikey: c.anonKey, authorization: 'Bearer ' + c.anonKey },
        body: JSON.stringify({ op: 'tts', text: 'test' }) });
      return { status: r.status, ct: r.headers.get('content-type'), body: (await r.text()).slice(0, 90) };
    }""")
    print('   ' + json.dumps(d2, ensure_ascii=False))
    rec('thirrja me Bearer anon nuk del me audio (pritet 401)', d2.get('status') == 401, d2.get('status'))
    print('   gabime faqeje: %d %s' % (len(errs), errs[:3]))
    pg.screenshot(path='.build/proof/60-voice-live.png')
    b.close()

print('\nZËRI NË BROWSER: ' + str(len(fails)) + ' dështim(e)' + ('' if not fails else ' → ' + '; '.join(fails)))
raise SystemExit(1 if fails else 0)
