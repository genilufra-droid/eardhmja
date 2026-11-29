import json, urllib.request, urllib.error, pathlib
cfg = json.load(open('autopilot.supabase.json', encoding='utf-8'))
url, key = cfg['url'], cfg['anonKey']
tok = json.load(urllib.request.urlopen(urllib.request.Request(url + '/auth/v1/token?grant_type=password',
      data=json.dumps({'email': 'arjan.lala@autopilot.al', 'password': pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
      headers={'apikey': key, 'content-type': 'application/json'}), timeout=30))['access_token']
def go(method, path, body=None, bearer=None, expect=None):
    h = {'apikey': key}
    if bearer: h['authorization'] = 'Bearer ' + bearer; h['content-type'] = 'application/json'
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url + '/functions/v1/' + path, data=data, headers=h, method=method)
    try:
        r = urllib.request.urlopen(req, timeout=40); code, txt = r.status, r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        code, txt = e.code, e.read().decode('utf-8', 'replace')
    ok = (expect is None or code == expect)
    print('%s %s%s → %s %s  %s' % ('✓' if ok else '✗', method, ' ' + path, code,
          (txt[:150].replace('\n', ' ') if not expect or ok else 'PRITEJ %s' % expect), ''))
    return code, txt
print('── nina-voice (kontrata e derës) ──')
go('GET', 'nina-voice', None, None, 405)
go('POST', 'nina-voice', {'op': 'asr', 'audio': 'AAAA'}, None, 401)
go('POST', 'nina-voice', {'op': 'asr', 'audio': 'AAAA'}, tok, 503)
code, txt = go('POST', 'nina-voice', {'op': 'pa-sens'}, tok, 503)
# provingimi që artefakti i RI (nga repo-ja) është ai që u nis: hint-i emron
# ofruesit DHE modelet aktuale (2.5 u shkëput 2026-11-17 → shih ## 70)
ok_hint = ('Groq' in txt and 'Gemini' in txt and 'gemini-3.8-flash-tts' in txt
           and 'console.groq.com/keys' in txt and 'aistudio.google.com/apikey' in txt)
print('%s hint emron ofruesit + modelet aktuale (groq keys, AI Studio, 3.8 TTS)' % ('✓' if ok_hint else '✗'))
code, txt = go('GET', 'nina-talk', None, None, 405)
