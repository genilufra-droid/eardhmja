import os, sys, time, pathlib
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs:
    os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH', '') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright

URL = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8099/index.html') + '?face=' + str(time.time())[:11]
pw = pathlib.Path('.build/.secrets/demo_pw').read_text().strip()

PROBE = """() => {
  const el = document.querySelector('#ninaLayer .nina-face');
  if (!el) return { err: 'pa .nina-face' };
  const face = getComputedStyle(el);
  const ring = getComputedStyle(el, '::after');
  return {
    state: document.getElementById('ninaLayer').getAttribute('data-nina'),
    faceAnim: face.animationName, faceDur: face.animationDuration,
    ringAnim: ring.animationName, ringColor: ring.borderTopColor,
  };
}"""

SET = """(s) => {
  NINA.speaking = (s === 'speak'); NINA.live = (s === 'listen'); NINA.busy = (s === 'think');
  if (s === 'idle') { NINA.rec = null }
  ninaPaint();
  return document.getElementById('ninaLayer').getAttribute('data-nina');
}"""

shots = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1440, 'height': 960})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
    pg.goto(URL, wait_until='domcontentloaded')
    pg.wait_for_timeout(1800)
    if pg.evaluate("() => !!document.getElementById('sbgEmail')"):
        pg.fill('#sbgEmail', 'arjan.lala@autopilot.al')
        pg.fill('#sbgPass', pw)
        pw = None
        pg.evaluate("() => { const f = document.querySelector('#sbGate form'); if (f) f.requestSubmit(); }")
        t = time.time()
        while time.time() - t < 30:
            if pg.evaluate("() => { const e = document.getElementById('sbGate'); return !e || e.hidden || getComputedStyle(e).display === 'none' }"):
                break
            pg.wait_for_timeout(500)
    pg.evaluate("() => { S.view = 'assist'; render(); ninaToggle(true); }")
    pg.wait_for_timeout(1000)
    for st in ['idle', 'think', 'listen', 'speak']:
        got = pg.evaluate(SET, st)
        pg.wait_for_timeout(350)
        r = pg.evaluate(PROBE)
        r['set'] = st
        shots.append(r)
        print('%-7s → %s' % (st, r))
    pg.evaluate(SET, 'speak')
    pg.wait_for_timeout(300)
    pg.screenshot(path='.build/proof/66-face-states.png')
    # reduced-motion: animacionet fik
    pg.emulate_media(reduced_motion='reduce')
    pg.wait_for_timeout(250)
    print('reduced →', pg.evaluate(PROBE))
    print('gabime faqeje:', len(errs), errs[:2])
    ok = True
    for r in shots:
        if r.get('err'):
            ok = False
            continue
        if r['set'] == 'idle' and (r['faceAnim'] != 'none' or r['ringAnim'] != 'none'):
            ok = False
        if r['set'] == 'speak' and (r['faceAnim'] != 'ninaBreath' or r['ringAnim'] != 'ninaRing'):
            ok = False
        if r['set'] == 'listen' and r['ringAnim'] != 'ninaRing':
            ok = False
        if r['set'] == 'think' and r['faceAnim'] != 'ninaTilt':
            ok = False
    print('VERDIKT:', '✓ 4 gjendje të matshme në browser' if ok else '✗ përputhje e pamja')
    b.close()
