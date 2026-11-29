import json, re, urllib.request, pathlib
cfg = json.load(open('autopilot.supabase.json', encoding='utf-8'))
url, key = cfg['url'], cfg['anonKey']
tok = None
r = urllib.request.urlopen(urllib.request.Request(url + '/auth/v1/token?grant_type=password',
      data=json.dumps({'email': 'arjan.lala@autopilot.al', 'password': pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
      headers={'apikey': key, 'content-type': 'application/json'}), timeout=30)
tok = json.load(r)['access_token']
def talk(q, exec_=False):
    req = urllib.request.Request(url + '/functions/v1/nina-talk',
        data=json.dumps({'lang': 'sq', 'messages': [{'role': 'user', 'content': q}]}).encode(),
        headers={'apikey': key, 'content-type': 'application/json', 'authorization': 'Bearer ' + tok,
                 **({'x-nina-exec': '1'} if exec_ else {})})
    o = json.load(urllib.request.urlopen(req, timeout=40))
    return (o.get('meta') or {}).get('via'), (o.get('action') or {}).get('intent'), str(o.get('say'))[:118]
print('═══ Ç"E SHIKON PËRDORUESI TANI (faqe e publikuar + nina-talk LIVE) ═══')
for q in ['pershendetje', 'cilat fatura nuk janë paguar', 'a mund ta marr numrin e BYR', 'sa kushton farë domate', 'gjendja e stokut']:
    print('· ' + q)
    print('    via=%s intent=%s' % (talk(q)[0], talk(q)[1]))
    print('    say=„' + talk(q)[2] + '”')
