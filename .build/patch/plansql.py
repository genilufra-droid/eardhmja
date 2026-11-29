# Teston ç'do plan SQL të `assets/fn/assistant-sql.js` ndaj bazës reale (ai_query me
# JWT-në e përdoruesit) — gjeth kolonat që s'ekzistuan deri tani sepse asnjë pyetje
# nuk i shinte në to.
import json, re, pathlib, urllib.request, urllib.error
cfg = json.load(open('autopilot.supabase.json', encoding='utf-8')); url, key = cfg['url'], cfg['anonKey']
tok = json.load(urllib.request.urlopen(urllib.request.Request(url + '/auth/v1/token?grant_type=password',
      data=json.dumps({'email':'arjan.lala@autopilot.al','password':pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
      headers={'apikey':key,'content-type':'application/json'}), timeout=30))['access_token']
def rpc(sql):
    req = urllib.request.Request(url + '/rest/v1/rpc/ai_query', data=json.dumps({'p_sql': sql, 'p_limit': 5}).encode(),
        headers={'apikey': key, 'authorization': 'Bearer ' + tok, 'content-type': 'application/json', 'prefer': 'return=representation'})
    try:
        r = urllib.request.urlopen(req, timeout=40); return 'OK', json.load(r)
    except urllib.error.HTTPError as e:
        return 'GABIM', (e.read().decode('utf-8','replace')[:200])
src = pathlib.Path('assets/fn/assistant-sql.js').read_text(encoding='utf-8')
block = src.split('function planRows',1)[1].split('/** Etiketat e aftësive',1)[0]
plans = re.findall(r"sql:\s*`(.*?)`", block, re.S)
whys = re.findall(r"\n\s*why:\s*'([^']+)'", block)
print('%d plane të gjetur' % len(plans))
bad = []
for i, p in enumerate(plans):
    s = p.replace('${L}', '5').replace('${D}', 'desc').replace("${companyId ? ` and s.company_id = '${companyId}'::uuid` : ''}", '')
    s = re.sub(r'\$\{[^}]*\}', '', s)
    s = re.sub(r'\s+', ' ', s)
    st, out = rpc(s)
    why = whys[i] if i < len(whys) else '?'
    if st == 'OK':
        print('  ok   %-52s → %d rreshta' % (why[:52], len(out)))
    else:
        print('  GABIM %-51s → %s' % (why[:51], str(out)[:170]))
        bad.append(why)
print('—'.ljust(60,'—'))
print('të thyer: %d %s' % (len(bad), bad))
