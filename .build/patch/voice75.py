#!/usr/bin/env python3
"""## 75/76 · matja LIVE e dritares me veprime (`nina-act`).

Vrap: python3 .build/patch/voice75.py
Konsola: 22 pohime. Asnjë shkrim nuk bëhet pa konfirmim; rreshti i testit pastrohet
me rrugën e asistentës vetë (status `rejected` + shënim), JO me fshirje.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CFG = json.load(open(os.path.join(ROOT, 'autopilot.supabase.json')))
URL, KEY = CFG['url'], CFG['anonKey']
PW = open(os.path.join(ROOT, '.build', '.secrets', 'demo_pw')).read().strip()
FN = URL + '/functions/v1/nina-act'
TODAY = '2026-11-26'
rows = []


def call(path, payload, tok, method='POST'):
    h = {'apikey': KEY, 'content-type': 'application/json'}
    if tok:
        h['authorization'] = 'Bearer ' + tok
    body = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(path, data=body, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            t = r.read().decode()
            return r.status, (json.loads(t) if t.strip().startswith('{') or t.strip().startswith('[') else t)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try:
            return e.code, json.loads(t)
        except Exception:
            return e.code, t[:200]


def login(email):
    return call(URL + '/auth/v1/token?grant_type=password', {'email': email, 'password': PW}, None)[1]['access_token']


def rec(name, ok, det=''):
    rows.append((name, '✓' if ok else '✗', str(det)[:170]))
    print('%s  %-52s %s' % ('✓' if ok else '✗', name, str(det)[:170]))
    return ok


def main():
    tA = login('arjan.lala@autopilot.al')
    s, cos = call(URL + '/rest/v1/companies?select=id,name&limit=3', None, tA, 'GET')
    cid = (cos or [{}])[0].get('id')
    rec('sesioni i pronarit + kompania', s == 200 and bool(cid), 'HTTP %s · %s' % (s, (cos or [{}])[0].get('name')))

    # ── 1) whoami ───────────────────────────────────────────────────────────────
    st, j = call(FN, {'op': 'whoami', 'company_id': cid}, tA)
    rec('whoami → roli owner, can_act', st == 200 and j.get('role') == 'owner' and j.get('can_act') is True,
        'HTTP %s · role=%s · gated_by=%s' % (st, j.get('role'), str(j.get('gated_by'))[:60]))

    # ── 2-6,12,13) parse ────────────────────────────────────────────────────────
    def parse(txt, base=None):
        p = {'op': 'parse', 'transcript': txt, 'company_id': cid, 'today': TODAY}
        if base:
            p['base'] = base
        return call(FN, p, tA)

    st, a = parse('Faturë për Qendra e Mobile, 45 000 lekë, sot.')
    d = a.get('draft') or {}
    rec('01 i shkurtër → draft me fusha reale', st == 200 and a.get('ok') and d.get('total_wo_vat') == 45000 and d.get('date') == TODAY,
        'HTTP %s · %s · %s lekë · via=%s' % (st, d.get('counterparty_name'), d.get('total_wo_vat'), a.get('via')))
    rec('01b fushat e para konfirmimit', len(a.get('fields') or []) >= 4 and 'Pala' in json.dumps(a.get('fields'), ensure_ascii=False),
        '%s fusha: %s' % (len(a.get('fields') or []), ', '.join(x['label'] for x in (a.get('fields') or []))))
    rec('01c token idemponce + kërkesë konfirmimi', bool(a.get('token')) and 'konfirmo' in str(a.get('say')),
        'token %s · «%s»' % (str(a.get('token'))[:8], str(a.get('say'))[:60]))

    st, b = parse('Regjistro faturën 4145 për Alustil Sh.a, NIPT L5H4Z2K8P1F7, datë 3 dhjetor 2026, '
                  '120 000 lekë pa TVSH, plus TVSH 20%, paguar, afati i pagesës deri më 20 dhjetor.')
    db = b.get('draft') or {}
    ok2 = (db.get('inv_num') == '4145' and db.get('counterparty_nipt') == 'L5H4Z2K8P1F7' and db.get('date') == '2026-12-03'
           and db.get('vat') == 24000 and db.get('total') == 144000 and db.get('paid') is True and db.get('pay_deadline') == '2026-12-20')
    rec('02 i gjatë → 8 fusha, asnjë e shpikur', ok2, 'HTTP %s · %s' % (st, json.dumps({k: db.get(k) for k in ['inv_num', 'date', 'vat', 'total', 'paid', 'pay_deadline']}, ensure_ascii=False)))

    st, c = parse('Fatura 77 për Arben Hoxha dhe Blerta Çela, 12 000 lekë, dje.')
    dc = c.get('draft') or {}
    rec('03 dy persona → merret një, pa shpikur të dytin', dc.get('counterparty_name') == 'Arben Hoxha' and dc.get('date') == '2026-11-25',
        '%s · %s' % (dc.get('counterparty_name'), dc.get('date')))

    st, e4 = parse('Shpenzim për derivate karburant 3 500 lekë sot, deri më 12 dhjetor në 14:30.')
    d4 = e4.get('draft') or {}
    rec('04 afati merret, ora thuhet se s’ka vend', d4.get('kind') == 'expense' and d4.get('pay_deadline') == '2026-12-12' and any('orë' in x for x in (e4.get('skipped') or [])),
        'kinj=%s afat=%s skip=%s' % (d4.get('kind'), d4.get('pay_deadline'), str(e4.get('skipped'))[:70]))

    st, f5 = parse('jo, bëje 90 mijë', base=db)
    d5 = f5.get('draft') or {}
    rec('05 ndryshim i pjesshëm → pjesët e tjera ruhen', d5.get('total_wo_vat') == 90000 and d5.get('counterparty_name') == db.get('counterparty_name') and d5.get('inv_num') == '4145',
        '%s / %s / %s · fixed=%s' % (d5.get('total_wo_vat'), d5.get('counterparty_name'), d5.get('inv_num'), str(f5.get('fixed'))[:50]))

    st, g = parse('Kjo është test i asistentës me zë.')
    rec('13 pa fusha → mungesat thuhen, s’plotësohet asgjë', (g.get('missing') or []) and not (g.get('draft') or {}).get('total_wo_vat'),
        'missing=%s' % str(g.get('missing'))[:110])

    st, h = parse('Faturë për Ndërmarrjen “Ç’Bën” me 3,5 mijë euro, më 5.12.')
    dh = h.get('draft') or {}
    rec('14 ë/ç: emri, monedha dhe data', dh.get('currency_code') == 'EUR' and dh.get('date') == '2026-12-05' and 'Ç' in str(dh.get('counterparty_name', ' ')),
        '%s · %s · %s' % (dh.get('counterparty_name'), dh.get('currency_code'), dh.get('date')))

    # ── 7-11) konfirmim / refuzim / mbrojtje ────────────────────────────────────
    ts = int(time.time())
    num = 'NV75-%d' % (ts % 100000)
    st, k = parse('Faturë shitje %s për Qendra Test 75, 1000 lekë pa TVSH, datë 26 nëntor 2026, shënim: test automatik.' % num)
    dk = k.get('draft') or {}
    tok_k = k.get('token')
    rec('përgatitja e rreshtit të testit', dk.get('inv_num') == num and bool(tok_k), '%s · %s' % (dk.get('inv_num'), str(tok_k)[:8]))

    st, m = call(FN, {'op': 'execute', 'draft': dk, 'token': tok_k, 'company_id': cid}, tA)
    rec('07 execute pa confirm → 403 (asnjë shkrim)', st == 403 and 'konfirmim' in str(m.get('rejected')), 'HTTP %s · %s' % (st, str(m.get('rejected'))[:70]))
    st, n = call(FN, {'op': 'execute', 'draft': dk, 'token': '0000000000000000', 'confirm': True, 'company_id': cid}, tA)
    rec('08 token i shtrembër → 409 (drafti ndryshoi)', st == 409, 'HTTP %s · %s' % (st, str(n.get('rejected'))[:80]))
    st, o = call(FN, {'op': 'execute', 'draft': dict(dk, total_wo_vat=999999), 'token': tok_k, 'confirm': True, 'company_id': cid}, tA)
    rec('08b draft i ndryshuar pas konfirmimit → 409', st == 409, 'HTTP %s' % st)

    st, p = call(FN, {'op': 'execute', 'draft': dk, 'token': tok_k, 'confirm': True, 'answer': 'po', 'company_id': cid, 'transcript': k.get('transcript'), 'via': k.get('via')}, tA)
    doc_id = p.get('id')
    rec('09 konfirmim → veprimi REAL në databazë', st == 200 and p.get('ok') and bool(doc_id), 'HTTP %s · id=%s · audit=%s' % (st, str(doc_id)[:8], p.get('audit')))
    s2, docs = call(URL + '/rest/v1/documents?select=id,inv_num,total,status,source,description&inv_num=eq.%s' % num, None, tA, 'GET')
    row = (docs or [{}])[0] if isinstance(docs, list) and docs else {}
    rec('09a rreshti ekziston me vlerat e paraqitura', row.get('inv_num') == num and row.get('total') in (1000.0, 1000, '1000.00') and row.get('source') == 'manual',
        '%s' % json.dumps(row, ensure_ascii=False)[:150])
    s3, aud = call(URL + '/rest/v1/audit_log?select=action,payload&order=id.desc&limit=3&company_id=eq.%s' % cid, None, tA, 'GET')
    hit = [x for x in (aud or []) if str(x.get('action', '')).startswith('assistant_voice')]
    rec('09b audit_log ka veprimin e asistentës (me transkript)', bool(hit) and 'transcript' in json.dumps(hit[0].get('payload'), ensure_ascii=False),
        '%s · %s' % (hit[0].get('action') if hit else '—', str(hit[0].get('payload', {}).get('draft', {}).get('inv_num'))[:20] if hit else ''))

    st, q = call(FN, {'op': 'execute', 'draft': dk, 'token': tok_k, 'confirm': True, 'company_id': cid}, tA)
    rec('10 dërgim i dyfishtë → dedup (s’ka rresht të dytë)', q.get('deduped') is True, 'HTTP %s · deduped=%s' % (st, q.get('deduped')))
    s4, dup = call(URL + '/rest/v1/documents?select=id&inv_num=eq.%s' % num, None, tA, 'GET')
    rec('10a numri i rreshtave pas dyfishit = 1', isinstance(dup, list) and len(dup) == 1, '%s rreshta' % (len(dup) if isinstance(dup, list) else '?'))

    # 11) refuzim me konfirmim të dytë (status i rrezikshëm)
    st, r = call(FN, {'op': 'execute', 'draft': dict(dk, status='rejected'), 'token': '', 'confirm': True, 'company_id': cid, 'id': doc_id}, tA)
    second = st == 200 and r.get('need_second') is True
    st2, r2 = call(FN, {'op': 'execute', 'draft': dict(dk, status='rejected'), 'token': '', 'confirm': True, 'ack': True, 'company_id': cid, 'id': doc_id}, tA)
    rec('11 refuzim → kërkon konfirmim të dytë, pastaj ekzekuton', second and r2.get('ok'), 'HTTP %s/%s · %s' % (st, st2, str(r.get('rejected'))[:60]))
    s5, after = call(URL + '/rest/v1/documents?select=status,description&inv_num=eq.%s' % num, None, tA, 'GET')
    rec('11a statusi u ndryshua realisht', (after or [{}])[0].get('status') == 'rejected', '%s' % json.dumps(after, ensure_ascii=False)[:90])

    # 12) pa autorizim (rol tjetër)
    nB = 'nv75-b-%d@autopilot.al' % ts
    stB, jB = call(URL + '/auth/v1/signup', {'email': nB, 'password': PW})
    tB = (jB or {}).get('access_token') if isinstance(jB, dict) else None
    if not tB:
        stB, jB = call(URL + '/auth/v1/token?grant_type=password', {'email': nB, 'password': PW})
        tB = (jB or {}).get('access_token')
    code = 'NV75-%d' % (ts % 100000)
    stI, jI = call(URL + '/rest/v1/org_invites', {'code': code, 'company_id': cid, 'role': 'accountant', 'note': 'test ## 75'}, tA)
    stJ, jJ = call(URL + '/rest/v1/rpc/accept_invite', {'p_code': code}, tB)
    stW, w = call(FN, {'op': 'whoami', 'company_id': cid}, tB)
    stX, x = call(FN, {'op': 'execute', 'draft': dk, 'token': '', 'confirm': True, 'company_id': cid}, tB)
    rej12 = str(x.get("rejected") or "")
    rec('12 kontabilistit i refuzohet veprimi (403)', "Pronarit" in rej12 and w.get("can_act") is False,
        'signup=%s invite=%s join=%s · whoami.can_act=%s · %s' % (stB, stI, stJ, w.get('can_act'), rej12[:60]))
    stY, y = call(FN, {'op': 'parse', 'transcript': 'Faturë për X 5 lekë sot', 'company_id': cid, 'today': TODAY}, tB)
    rec('12b si lexues/draftues punon prapë (parse lejohet)', y.get('ok') is True, 'HTTP %s · %s' % (stY, str(y.get('say'))[:60]))

    # 15/16) health + op i panjohur
    stH, hj = call(FN + '?x=1', None, tA, 'GET')
    stZ, z = call(FN, {'op': 'fshij', 'company_id': cid}, tA)
    rec('15 GET = shëndeti; op i panjohur = arsye, jo 500', hj.get('ok') and 'i panjohur' in str(z.get('rejected')), 'GET %s · POST %s · %s' % (stH, stZ, str(z.get('rejected'))[:50]))
    stQ, q2 = call(FN, {'op': 'execute', 'draft': {'sql': 'delete from documents'}, 'confirm': True, 'company_id': cid}, tA)
    rec('16 trupi me «sql» → vetëm fushat e lejuara, pa ekzekutuar', stQ in (400, 403), 'HTTP %s · %s' % (stQ, str(q2.get('rejected'))[:70]))

    bad = [r for r in rows if r[1] == '✗']
    print('\n' + '=' * 78)
    print('NINA-ACT LIVE · %d pohime · %d ✓ · %d ✗' % (len(rows), len(rows) - len(bad), len(bad)))
    for n, _, d in bad:
        print('   ✗ %s → %s' % (n, d))
    if doc_id:
        print('   (rreshti i testit %s mbetet i refuzuar, siç lejon politika: pa fshirje)' % num)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
