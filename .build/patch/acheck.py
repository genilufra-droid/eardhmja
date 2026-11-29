import json, urllib.request, urllib.error, pathlib
cfg = json.load(open('autopilot.supabase.json', encoding='utf-8')); url, key = cfg['url'], cfg['anonKey']
tok = json.load(urllib.request.urlopen(urllib.request.Request(url + '/auth/v1/token?grant_type=password',
      data=json.dumps({'email': 'arjan.lala@autopilot.al', 'password': pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
      headers={'apikey': key, 'content-type': 'application/json'}), timeout=30))['access_token']
def go(body, label):
    req = urllib.request.Request(url + '/functions/v1/assistant-sql', data=json.dumps(body).encode(),
        headers={'apikey': key, 'content-type': 'application/json', 'authorization': 'Bearer ' + tok})
    try:
        r = urllib.request.urlopen(req, timeout=45); o = json.load(r)
    except urllib.error.HTTPError as e:
        print('✗ %s → HTTP %s %s' % (label, e.code, e.read().decode()[:150])); return
    if 'plans' in o and body.get('capabilities'):
        print('✓ capabilities → %d plane; 3 të parët: %s' % (len(o['plans']), ' | '.join(p['why'][:34] for p in o['plans'][:3])))
    else:
        rows = o.get('rows') or []
        print('%s %s → why=%s · rows=%s · %s' % ('✓' if rows or o.get('answer') else '✗', label,
              str(o.get('why') or o.get('note') or '')[:52], o.get('count', len(rows)),
              (str(rows[0])[:110] if rows else '')))
for q in ['cilat fatura nuk janë paguar', 'sa fatura kam këtë muaj', 'sa kushton farë domate', 'kush ka vonesa pagese', 'tvsh qershor']:
    go({'question': q}, q)
go({'capabilities': True}, 'cap')
