import json, pathlib
from playwright.sync_api import sync_playwright
pw = pathlib.Path('.build/.secrets/demo_pw').read_text().strip()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs=[]
    pg.on('console', lambda m: errs.append(m.type+': '+m.text[:130]) if m.type == 'error' else None)
    pg.goto('https://genilufra-droid.github.io/eardhmja/', wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_timeout(2500)
    pg.fill('#sbgEmail','arjan.lala@autopilot.al'); pg.fill('#sbgPass', pw)
    pg.evaluate("() => { const f=document.querySelector('#sbGate form'); if (f) f.requestSubmit(); }")
    for _ in range(25):
        if pg.evaluate("() => !!window.__sbMe"): break
        pg.wait_for_timeout(1000)
    print('hyrje:', pg.evaluate("() => window.__sbMe && window.__sbMe.email"))
    latch = pg.evaluate("() => ({ probed: !!NTK.voiceProbed, tts: String(NTK.tts), skip: !!NTK.ttsSkipUntil })")
    print('pas hyrjes (72b: flluska e çlloguar):', json.dumps(latch))
    r = pg.evaluate("""async () => {
      const st = ntkSt();
      const v = await ntkVoicesProbe();
      const probe = { ret: v, voice: st.voice, voiceErr: (st.voiceErr||'').slice(0,70), tts: String(NTK.tts) };
      try { await ninaTalkStart() } catch (e) { }
      const sp = ntkSay('Nina gjallë: kasaja është njëqind mijë lekë.');
      await new Promise(r => setTimeout(r, 6000));
      const aud = NTK.audio ? { t: +NTK.audio.currentTime.toFixed(2), dur: NTK.audio.duration, paused: NTK.audio.paused } : null;
      return { probe, sp, aud, stTts: st.tts, stTtsErr: (st.ttsErr||'').slice(0,150),
               skipMin: Math.round((NTK.ttsSkipUntil||0) && ((NTK.ttsSkipUntil - Date.now())/60000)*10)/10,
               speaking: !!NTK.speaking }; }""")
    print('probe:', json.dumps(r['probe'], ensure_ascii=False))
    print('fol:', json.dumps(r['sp'], ensure_ascii=False)[:160])
    print('audio:', json.dumps(r['aud']), '· st.tts=', r['stTts'], '· skipMin=', r['skipMin'], '· speaking=', r['speaking'])
    print('ttsErr:', r['stTtsErr'])
    print('gabime:', json.dumps(errs[-2:], ensure_ascii=False)[:220])
    b.close()
