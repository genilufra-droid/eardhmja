import os, time, pathlib
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs:
    os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH', '') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright

URL = 'https://genilufra-droid.github.io/eardhmja/?shot=' + str(time.time())[:13]
pw = pathlib.Path('.build/.secrets/demo_pw').read_text().strip()

GREET = """() => {
  const g = document.querySelector('#ninaLayer .nina-bub');
  return g ? g.textContent.replace(/\\s+/g, ' ').trim().slice(0, 220) : 'PA PANEL';
}"""
OFFERS = """() => {
  const b = [...document.querySelectorAll('#ninaLayer .nina-off button')].map(x => x.textContent.trim());
  return b.length + ' · ' + b.join(' | ');
}"""
COUNTS = """() => ({
  offInView: document.querySelectorAll('#view-assist .nina-off, .chat .nina-off').length,
  offAll: document.querySelectorAll('.nina-off').length,
  panels: [...document.querySelectorAll('.nina-panel')].filter(x => getComputedStyle(x).display !== 'none').length,
  hosts: document.querySelectorAll('#ntkHost').length,
  inputs: document.querySelectorAll('input#ninaInput, textarea#ninaInput').length,
})"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1440, 'height': 960})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    pg.goto(URL, wait_until='domcontentloaded')
    pg.wait_for_timeout(2000)
    pg.fill('#sbgEmail', 'arjan.lala@autopilot.al')
    pg.fill('#sbgPass', pw)
    pw = None
    pg.evaluate("() => { const f = document.querySelector('#sbGate form'); if (f) f.requestSubmit(); }")
    t = time.time()
    while time.time() - t < 30:
        if pg.evaluate("() => { const e = document.getElementById('sbGate'); return !e || e.hidden || getComputedStyle(e).display === 'none' }"):
            break
        pg.wait_for_timeout(600)
    print('hyrje: %.1fs' % (time.time() - t))
    pg.evaluate("() => { S.view = 'assist'; render(); }")
    pg.wait_for_timeout(1400)
    pg.evaluate("() => { ninaToggle(true); }")
    pg.wait_for_timeout(1200)
    print('flluska e përshëndetjes:', pg.evaluate(GREET))
    print('hyrjet:', pg.evaluate(OFFERS))
    print('numërat:', pg.evaluate(COUNTS))
    pg.screenshot(path='.build/proof/66-diella-empty.png')
    print('gabime faqeje:', len(errs), errs[:2])
    b.close()
