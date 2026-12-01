# -*- coding: utf-8 -*-
"""Kontrata e gjallë e `nina-voice` — dy modalitete, zbulohet vetë.

  pa çelësa në panel  → 503 + `hint` (rruga e sigurisë: asnjë thirrje jashtë)
  me çelësa           → TTS i vërtetë (RIFF/WAV) pastaj ASR i vërtetë mbi atë WAV
                         (prindi i njëjtë: të folurën e Googles e dëgjon Whisper)

Përdorimi:  python3 .build/patch/vcheck.py
Ky skedar mban vetëm emrat e sekreteteve në tekst — asnjë çelës brenda.
"""
import base64
import json
import pathlib
import re
import urllib.error
import urllib.request

cfg = json.load(open('autopilot.supabase.json', encoding='utf-8'))
URL, ANON = cfg['url'], cfg['anonKey']
SENT = 'Kasaja e sotme eshte njeqind mije lekë.'
fails = []


def check(label, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + label + (('   ' + extra) if extra else ''))
    if not cond:
        fails.append(label)


def req(path, body=None, bearer=None, method='POST', binary=False, timeout=90):
    h = {'apikey': ANON}
    if bearer:
        h['authorization'] = 'Bearer ' + bearer
        h['content-type'] = 'application/json'
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(URL + '/functions/v1/' + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw = resp.read()
            return resp.status, (raw if binary else raw.decode('utf-8', 'replace')), {k.lower(): v for k, v in resp.headers.items()}
    except urllib.error.HTTPError as e:
        raw = e.read()
        return e.code, (raw if binary else raw.decode('utf-8', 'replace')), {k.lower(): v for k, v in (e.headers or {}).items()}


# hyrja e përdoruesit të vërtetë (vetëm për `authorization`, jo çelësa ofruesish)
login = urllib.request.Request(
    URL + '/auth/v1/token?grant_type=password',
    data=json.dumps({'email': 'arjan.lala@autopilot.al',
                     'password': pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
    headers={'apikey': ANON, 'content-type': 'application/json'})
tok = json.loads(urllib.request.urlopen(login, timeout=30).read().decode())['access_token']

print('── dera: ç\'ndodh para se të flasim me ofruesin ──')
c, t, _ = req('nina-voice', None, None, 'GET')
check('GET → 405 (vetëm POST)', c == 405, 'HTTP ' + str(c))
c, t, _ = req('nina-voice', {'op': 'tts', 'text': SENT}, None)
check('POST pa `authorization` → 401 (verify_jwt i ndezur)', c == 401, 'HTTP ' + str(c))
c, t, _ = req('nina-voice', {'op': 'tts'}, tok)
check('tekst bosh → 400 (s\'hapet thirrje jashtë)', c == 400, 'HTTP ' + str(c))
c, t, _ = req('nina-voice', {'op': 'pa-sens'}, tok)
check('`op` i panjohur → 400 me udhëzim (asr | tts)', c == 400 and 'asr | tts' in t, 'HTTP ' + str(c))
c, t, _ = req('nina-voice', {'op': 'asr', 'audio': 'AAAA'}, tok)
check('audio 4 bait → 400 "shkurtër" (para thirrjes)', c == 400, 'HTTP ' + str(c))

print('\n── rruga e ofruesit ──')
code, wav, hd = req('nina-voice', {'op': 'tts', 'text': SENT}, tok, binary=True)
if code == 503:
    print('  (sekretet s\'janë vendosur → kontrata 503 + hint, që është sjellja e saktë)')
    o = json.loads(wav)
    check('503 sjell `hint` me Groq + AI Studio', 'Groq' in o.get('hint', '') and 'aistudio' in o.get('hint', ''), '')
    check('hint emron modelin aktual 3.8 (jo 2.5)', 'gemini-3.8-flash-tts' in o.get('hint', ''), '')
    check('2.5-shënohet i shkëputur', '2026-11-17' in o.get('hint', ''), '')
    check('rrëzimi ndershëm: zëri i pajisjes mbetet i vlefshëm', 'speechSynthesis' in o.get('fallback', ''), '')
elif code == 429:
    # Kuota e ofruesit (10 kërkesë/ditë, plani falas) — kontrakta jonë është në rregull:
    # kthehet 429 me trup të lexueshëm (jo 502 i errët). Nuk numërohet si dështim.
    try: o = json.loads(wav)
    except Exception: o = {}
    print('  ⚠ KUOTA e ofruesit — ' + str(o.get('error', ''))[:110])
    check('429 ka `quota:true` (faqja e ndan nga e keqja)', o.get('quota') is True, '')
    check('429 sjell `retryAfterMin` (dritarja e rilogohet vetë)', isinstance(o.get('retryAfterMin'), int) and o['retryAfterMin'] > 0, str(o.get('retryAfterMin')) + ' min')
    check('hint-i shpjegohet klientit (AI Studio / pagesa)', 'aistudio' in str(o.get('hint', '')), '')
    print("  (ASR-ja për të njëjtën filë kapërcehet: s'ka filë)")
else:
    n = len(wav) if isinstance(wav, bytes) else 0
    check('TTS → 200', code == 200, 'HTTP ' + str(code))
    check('`content-type: audio/wav`', str(hd.get('content-type', '')).startswith('audio/wav'), str(hd.get('content-type')))
    check('fila fillon me `RIFF` (WAV i plotë, jo PCM i zhveshur)', wav[:4] == b'RIFF', repr(wav[:4]))
    check('madhësi e bindshme ( > 20 000 bait)', n > 20000, str(n) + ' bait')
    sig = str(hd.get('x-nina-tts', ''))
    check('`x-nina-tts` tregon gemini 3.8 + zërin Kore', 'gemini:gemini-3.8-flash-tts:Kore' == sig, sig)
    ms = str(hd.get('x-nina-ms', ''))
    check('`x-nina-ms` u mbush (koha e ofruesit)', re.match(r'^\d+$', ms) is not None and int(ms) > 0, ms + ' ms')

    print('\n── e njëjta filë kthehet me zë → tekst (Whisper) ──')
    code2, t2, _ = req('nina-voice', {'op': 'asr', 'audio': base64.b64encode(wav).decode(),
                                      'mime': 'audio/wav'}, tok)
    o = json.loads(t2)
    check('ASR → 200 `ok:true`', code2 == 200 and o.get('ok') is True, 'HTTP ' + str(code2))
    txt = str(o.get('text') or '')
    check('u dëgjua kuptimi: ' + repr(txt[:70]),
          len(txt) > 10 and re.search(r'kas|lek|100|ar[kç]', txt.lower()) is not None,
          str(o.get('model')))
    check('modeli i njoftuar është ai i sekretit', str(o.get('model')) == 'whisper-large-v3', str(o.get('model')))
    check('matet koha (ms)', isinstance(o.get('ms'), int) and o['ms'] > 0, str(o.get('ms')) + ' ms')

print('\n── trupi i tekstit (nina-talk) me të njëjtët çelësa ──')
# trupi i kontratës: { messages: [ { role, content } ] } — fjalën e fundit e merr vetë
code3, t3, _ = req('nina-talk', {'messages': [{'role': 'user', 'content': 'sa e kemi kasajen sot?'}]}, tok)
check('nina-talk → 200', code3 == 200, 'HTTP ' + str(code3))
o3 = json.loads(t3) if code3 == 200 else {}
m3 = o3.get('meta') or {}
print('   thotë: ' + re.sub(r'\s+', ' ', str(o3.get('say') or t3))[:120])
print('   meta: via=' + str(m3.get('via')) + ' · model=' + str(m3.get('model'))
      + ' · rreshta=' + str(m3.get('rows')))
say3 = str(o3.get('say') or '')
check("dera e tekstit s'ka dyer të thyera (asnjë «Pyetja s'u krye» / «Pyetja mungon»)",
      "Pyetja s'u krye" not in say3 and 'Pyetja mungon' not in say3, say3[:70])
check('ka përgjigje (say jo bosh)', len(say3) > 12, '')
if m3.get('model'):
    check('kur modeli është i konfiguruar, lexohet sekreti LLM_MODEL',
          m3.get('model') == 'qwen/qwen3.8-27b', str(m3.get('model')))
else:
    check('pa çelësa teksti: rrëzim i ndershëm me `fallback` të dokumentuar',
          bool(m3.get('fallback')), 'via=' + str(m3.get('via')))

print('\n' + ('KONTRATA E GJALLË: ' + str(len(fails)) + ' dështim(e)' + ('' if not fails else ' → ' + '; '.join(fails))))
raise SystemExit(1 if fails else 0)
