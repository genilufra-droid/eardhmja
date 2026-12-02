import json, urllib.request, urllib.error, pathlib, sys

cfg = json.load(open('autopilot.supabase.json', encoding='utf-8'))
url, key = cfg['url'], cfg['anonKey']
tok = json.load(urllib.request.urlopen(urllib.request.Request(
    url + '/auth/v1/token?grant_type=password',
    data=json.dumps({'email': 'arjan.lala@autopilot.al',
                     'password': pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
    headers={'apikey': key, 'content-type': 'application/json'}), timeout=30))['access_token']

# [pyetja, plani që PRITET nga kodi i ri] — përpara rripit (v12) këto dështojnë
NEED = [
    ('cilat fatura nuk janë paguar', 'Faturat e shitjes'),
    ('kush na ka borxh', 'Faturat e shitjes'),
    ('detyrimet e hapura të klientëve', 'Faturat e shitjes'),
    ('sa fatura ket muaj', 'Numri i dokumenteve'),
    ('sa ka në arkë sot', 'Xeha sipas'),
    ('arkë', 'Xeha sipas'),
    ('xehja e kasës', 'Xeha sipas'),
    ('sa ka bërë fushata', 'Fushatat'),
    ('kush na rriti çmimet', 'Anomalitë e çmimeve'),
    ('cilat magazina', 'Magazat'),
    ('sa ka kushtuar karburanti muajin e kaluar', 'Shpenzimet sipas aktiviteteve'),
    ('shpenzimet operative këtë muaj', 'Shpenzimet sipas aktiviteteve'),
    ('rrufa e mujeve', '*'),   # ## 71c: plani lokal s'e ka → e mbulon modeli (pritet Ç'DO plan)
]


def call(q):
    req = urllib.request.Request(url + '/functions/v1/assistant-sql',
                                 data=json.dumps({'question': q}).encode(),
                                 headers={'apikey': key, 'authorization': 'Bearer ' + tok,
                                          'content-type': 'application/json'}, method='POST')
    try:
        r = urllib.request.urlopen(req, timeout=60)
        return r.status, json.loads(r.read().decode('utf-8', 'replace'))
    except urllib.error.HTTPError as e:
        return e.code, {'raw': e.read().decode('utf-8', 'replace')[:120]}


n = 0
for q, want in NEED:
    code, j = call(q)
    why = j.get('why') or ('(pa plan)' if not j.get('why') else '')
    rows = j.get('rows')
    nr = len(rows) if isinstance(rows, list) else '-'
    if want == '*':
        ok = (code == 200) and bool(why)          # modeli e mbulon: vlen ç'do plan
    else:
        ok = (code == 200) and ((why.find(want) >= 0) if want else 'Pa model' in (j.get('note') or ''))
    n += 1 if ok else 0
    print('%s %-36s → %s · %s · rreshta: %s' % ('✓' if ok else '✗', q, code, (why or j.get('note', '') or '')[:44], nr))
print('\n%s  %d/%d përputhen me pritjen' % (sys.argv[1] if len(sys.argv) > 1 else 'live', n, len(NEED)))
