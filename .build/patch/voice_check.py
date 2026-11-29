import os, sys, json, time
sys.path.insert(0, os.environ.get('PLAYWRIGHT_PATH', ''))
os.environ.setdefault('LD_LIBRARY_PATH', '')
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs: os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH','') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8123/index.html'
JS = """() => {
  const d = document.getElementById('ninaTalk');
  const host = document.getElementById('ntkHost');
  const st = window.__ninaTalk || {};
  const cnt = (document.body.innerHTML.match(/Asistenti/g) || []).length;
  return { dock: !!d, dockHidden: d ? d.hidden : null, inline: !!(host && d && host.contains(d)),
           hostPresent: !!host, state: st.state, voice: st.voice, voiceErr: String(st.voiceErr||'').slice(0,70),
           asr: st.asr, tts: st.tts, asrWhy: st.asrWhy, mic: st.mic,
           fabCount: (document.body.innerHTML.match(/class="nina-fab"/g) || []).length,
           panels: (document.body.innerHTML.match(/nina-panel/g) || []).length,
           assistCards: (document.body.innerHTML.match(/chat|nina-quick/g) || []).length };
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    pg.goto(URL, wait_until='domcontentloaded'); pg.wait_for_timeout(2500)
    pg.evaluate("() => { try { sbGateHide && sbGateHide() } catch (e) {} }")
    out = {'pa_hyrje': pg.evaluate(JS)}
    pg.evaluate("() => { try { S.view='assist'; render() } catch (e) { return String(e) } }")
    pg.wait_for_timeout(800); out['pamja_assist'] = pg.evaluate(JS)
    pg.evaluate("() => { try { ninaTalkToggle(true) } catch (e) { } }")
    pg.wait_for_timeout(2500); out['pas_hapjes'] = pg.evaluate(JS)
    out['gabime'] = errs
    print(json.dumps(out, indent=1, ensure_ascii=False))
    b.close()
