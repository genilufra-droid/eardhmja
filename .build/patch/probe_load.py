import os, sys, time, json
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs: os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH','') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright
URL = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox']); pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    t = time.time()
    try:
        pg.goto(URL, wait_until='domcontentloaded', timeout=15000)
        print('goto OK %.1fs' % (time.time() - t))
    except Exception as e:
        print('goto DËSHTOI %.1fs: %s' % (time.time() - t, str(e).split('\n')[0][:120]))
    pg.wait_for_timeout(1200)
    try:
        st = pg.evaluate("""() => ({ready: document.readyState, view: (window.S||{}).view, dock: !!document.getElementById('ninaTalk'),
          host: !!document.getElementById('ntkHost'), fab: !!document.querySelector('.nina-fab'),
          inline: !!document.getElementById('ntkHost')?.contains(document.getElementById('ninaTalk'))})""")
        print(json.dumps(st, ensure_ascii=False))
    except Exception as e:
        print('evaluate: ' + str(e).split('\n')[0][:120])
    print('gabime faqeje (%d): %s' % (len(errs), errs[:2]))
    b.close()
