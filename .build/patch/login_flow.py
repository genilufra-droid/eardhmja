import os, sys, time, json
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs: os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH','') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8123/index.html'
pw = open('.build/.secrets/demo_pw', encoding='utf-8').read().strip()
STATE = """() => ({
  view: (window.S||{}).view,
  msgs: document.querySelectorAll('#msgs .msg').length,
  hist: document.querySelectorAll('#ntkHist .nina-row').length,
  dockInline: !!document.getElementById('ntkHost')?.contains(document.getElementById('ninaTalk')),
  chips: document.querySelectorAll('.chat .chip').length,
  fab: document.querySelectorAll('.nina-fab').length,
  panelDisp: (()=>{const p=document.querySelector('.nina-panel');return p?getComputedStyle(p).display:null})(),
  st: (()=>{const s=window.__ninaTalk||{};return {state:s.state, voice:s.voice, tts:s.tts, asr:s.asr}})(),
  last: [...document.querySelectorAll('#msgs .msg.a')].slice(-1).map(x=>x.textContent.replace(/\\s+/g,' ').slice(0,90))[0]
})"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox']); pg = b.new_page(viewport={'width':1280,'height':900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:130]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=20000); pg.wait_for_timeout(1800)
    pg.fill('#sbgEmail', 'arjan.lala@autopilot.al'); pg.fill('#sbgPass', pw); pw = None
    pg.evaluate("() => { const f = document.querySelector('#sbGate form'); if (f) f.requestSubmit(); }")
    t = time.time()
    while time.time() - t < 25:
        if pg.evaluate("() => { const e=document.getElementById('sbGate'); return !e || e.hidden || getComputedStyle(e).display==='none' }"): break
        pg.wait_for_timeout(600)
    print('hyrje: %s (%.1fs)' % (pg.evaluate("() => !!window.__sbMe"), time.time() - t))
    pg.evaluate("() => { S.view='assist'; render() }"); pg.wait_for_timeout(900)
    print('para pyetjesh:', json.dumps(pg.evaluate(STATE), ensure_ascii=False))
    for q in ['sa fatura kam', 'tvsh mujore', 'gjendja e stokut', 'cilat fatura nuk janë paguar']:
        pg.evaluate("(t) => { try { ninaAsk(t, true) } catch (e) { return String(e) } }", q); pg.wait_for_timeout(1500)
    st = pg.evaluate(STATE); print('pas 4 pyetje:', json.dumps(st, ensure_ascii=False))
    pg.screenshot(path='.build/proof/62-assist-synced.png')
    print('gabime faqeje (%d): %s' % (len(errs), errs[:2]))
    b.close()
