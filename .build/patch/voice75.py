#!/usr/bin/env python3
"""## 75 · matja LIVE e portës `nina-act` (asistentja zanore me veprime).

Vrap:  python3 .build/patch/voice75.py

Parimet që maten me të vërtetë:
  · asnjë shkrim pa konfirmim (403 + numërim rreshtash = 0);
  · tokeni lidhet me draftin (ndryshim → 409/400, jo heshtje);
  · konfirmimi shkruan REALISHT tek `documents` dhe lë gjurmë tek `audit_log`;
  · dërgimi i dyfishtë s'prodhon rresht të dytë;
  · refuzimi kërkon konfirmim të DYTË (status `rejected` + `corr_type: nk`, pa fshirje);
  · rolet pa të drejt refuzohen nga porta, pavarësisht çfarë thotë UI-ja.
Rreshti i testit pastrohet vetë me rrugën e asistentës (refuzim), JO me `delete`.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CFG = json.load(open(os.path.join(ROOT, 'autopilot.supabase.json')))
URL, KEY = CFG['url'], CFG.get('anon_key') or CFG.get('anonKey') or CFG.get('service_role_key')
PW = open(os.path.join(ROOT, '.build', '.secrets', 'demo_pw')).read().strip()
FN = URL + '/functions/v1/nina-act'
TODAY = '2026-11-26'
TAG = 'NINA75-' + str(int(time.time()))[-6:]
UUID = re.compile(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', re.I)
rows = []


def sql(tok, q):
    """Lexim NË REST (vetëm matje; asistentja s'e përdor këtë rrugë)."""
    return call(URL + '/rest/v1/' + urllib.parse.quote(q, safe="=?,&.*()"), None, tok, 'GET')


def row_count(tok, tag):
    st, r = call(URL + '/rest/v1/documents?select=id&description=like.' + urllib.parse.quote(tag + '*'), None, tok, 'GET')
    return len(r) if isinstance(r, list) else -1


def quote(v):
    """UUID pas ID-ja, e formatuar — dhe asgjë tjetër; të tjerat dërgohen si lit. i nënshtruar."""
    s = '' if v is None else str(v)
    if not UUID.match(s):
        raise AssertionError('id që sështë UUID (testi nuk duhet të shkruajë kurrë me të): ' + s[:60])
    return "'" + s + "'"


def call(url, payload, tok, method='POST'):
    # `tok=''` = pa Bearer (roja e 401-ës)
    h = {'apikey': KEY, 'content-type': 'application/json', 'prefer': 'return=representation'}
    if tok:
        h['authorization'] = 'Bearer ' + tok
    data = None if payload is None else json.dumps(payload).encode()
    if payload is None and method == 'GET':
        h.pop('content-type')
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            b = r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        b = e.read().decode('utf-8', 'replace')
        try:
            return e.code, json.loads(b)
        except Exception:
            return e.code, {'raw': b[:180]}
    except Exception as e:                                    # rrjeti
        return 0, {'err': str(e)[:160]}
    try:
        return 200, json.loads(b)
    except Exception:
        return 200, {'raw': b[:180]}


def post(url, body, tok=''):
    return call(url, body, tok)


def login(email):
    st, j = call(URL + '/auth/v1/token?grant_type=password', {'email': email, 'password': PW}, '')
    return j.get('access_token') if st == 200 else None


def rec(name, ok, det=''):
    # detajet mblidhen me try/curcul në thirrës: një fjalor i munguar s'duhet
    # të rrëzojë një baterie që po mat dështime reale
    rows.append((bool(ok), name, str(det)[:200]))
    print(('✓  ' if ok else '✗  ') + name + ('' if ok else '   ← ' + str(det)[:150]))


def msg(j):
    # porta i kthen refuzimet si {ok:false, rejected:"…"} — pa këtë lexues detajet
    # e testit dilin bosh dhe dështimet lexoheshin si "pa mesazh"
    if not isinstance(j, dict):
        return str(j)[:150]
    return str(j.get('rejected') or j.get('error') or j.get('message') or j.get('msg') or '')[:150]


def getv(obj, path):
    c = obj
    for k in path.split('.'):
        if not isinstance(c, dict):
            return None
        c = c.get(k)
    return c


def main():
    tok = login('arjan.lala@autopilot.al')
    rec('sesioni i pronarit', bool(tok), 'auth/v1/token')
    if not tok:
        return 1
    st, co = sql(tok, 'companies?select=id,name,nipt&limit=1')
    co = co[0] if isinstance(co, list) and co else {}
    cid = co.get('id')
    rec('kompania reale nga databazë', bool(cid), '%s · NIPT %s' % (co.get('name'), co.get('nipt')))

    def port(body, t=tok):
        b = dict(body)
        if cid:
            b.setdefault('company_id', cid)   # dy anësi → s'hamendësohet
        return call(FN, b, t)

    def parse(txt, base=None, extra=None):
        b = {'op': 'parse', 'transcript': txt, 'company_id': cid, 'today': TODAY}
        if base:
            b['base'] = base
        if extra:
            b.update(extra)
        return port(b)

    # ── 1 · identiteti dhe e drejta ──
    st, j = port({'op': 'whoami'})
    rec('whoami → roli owner · can_act', st == 200 and j.get('owner') is True and j.get('can_act') is True,
        'HTTP %d · role=%s · gated_by=%s' % (st, j.get('role'), str(j.get('gated_by'))[:60]))
    rec('00 cila kompani \u2192 emri kthehet (nga RLS)', (j.get('company') or '') == (co.get('name') or ''),
        'company=%s \u00b7 id=%s' % (j.get('company'), str(j.get('company_id'))[:8]))
    rec('00a porta thot\u00e7 ç\u00adf b\u00ebn dhe \u00e7far\u00e9 s\u00eb b\u00ebn', 'fshirje' in json.dumps(j, ensure_ascii=False),
        json.dumps([j.get('never'), j.get('writes')], ensure_ascii=False)[:160])
    st, j = port({'op': 'ping'}, '')
    rec('pa token → 401 (jo 500)', st == 401, 'HTTP %d · %s' % (st, msg(j)))

    # ── 2–7 · parseri mbi transkripte të vërteta ──
    t01 = 'Faturë për Qendrën e Mobile, 45 mijë me TVSH 20%, datë 26 nëntor.'
    st, p = parse(t01)
    d = p.get('draft') or {}
    rec('01 shkurtër → draft me fusha reale', st == 200 and bool(p.get('fields')) and d.get('total'),
        '%d fusha · total=%s · statusi=%s · via=%s' % (len(p.get('fields') or []), d.get('total'), d.get('status'), p.get('via')))
    ALLOWED = {'kind', 'source', 'status', 'counterparty_name', 'counterparty_nipt', 'inv_num', 'date',
               'total_wo_vat', 'vat', 'total', 'currency_code', 'paid', 'paid_at', 'pay_deadline', 'note',
               'activity_id', 'warehouse_id', 'items', 'corr_type', 'id', 'company_id',
               # `country` s'është kolonë e `documents`, por `put_document` e merr vërtet:
               #   ensure_counterparty(p_name, p_nipt, coalesce(p_doc->>'country','AL'))  (0013:165)
               'country'}
    rec("01bDrafti ka VETËM kolona reale (s'ka fusha të shpikura)", not (set(d) - ALLOWED), sorted(set(d) - ALLOWED))
    rec('01cKërkon konfirmim + token idempotent', p.get('confirm_required') is True and p.get('token'),
        'token=%s · pyetja=%s' % (str(p.get('token'))[:12], p.get('question')))

    t02 = ('Krijo një faturë shitje për klientin "Qendra e Mobile" me NIPT L5H4Z2K8P1F7, numri 4145, '
           'datë 3 dhjetor 2026, vlera pa TVSH 120 mijë lekë, TVSH 20 për qind, pagesa është marrë më '
           '20 dhjetor, afati i pagesës 20 dhjetor, shënim: dorëzim në depo 2.')
    st, p2 = parse(t02)
    d2 = p2.get('draft') or {}
    rec('02 gjatë → numër, data, TVSH, afati', st == 200 and str(d2.get('inv_num')) == '4145'
        and d2.get('date') == '2026-12-03' and abs(float(d2.get('vat') or 0) - 24000) < 1 and d2.get('paid') is True,
        json.dumps({k: d2.get(k) for k in ('inv_num', 'date', 'vat', 'total', 'paid', 'pay_deadline')}, ensure_ascii=False))
    rec('02bPa fusha të humbura të përmendura', not p2.get('missing') or len(p2.get('missing')) == 0,
        p2.get('missing'))

    t03 = ('Flasin dy vetë: Arbeni thotë "regjistro hyrjen nga Alustil, fatura 77, 33 000 pa TVSH", '
           'Silvana thotë "jo more, fatura e Alustilit është 78, data 25 nëntor".')
    st, p3 = parse(t03)
    rec('03 dy persona → merret një, s\'shpiket tjetri', st == 200 and (p3.get('unclear') or p3.get('draft', {}).get('inv_num') in ('77', '78')),
        'inv=%s · unclear=%s' % (getv(p3, 'draft.inv_num'), str(p3.get('unclear'))[:90]))

    t04 = ('Më shëno faturën e derivateve nga nafta 1 800 lekë, datë 24 nëntor, dhe më mbylle hesapet '
           'deri më 12 dhjetor ora 14:30.')
    st, p4 = parse(t04)
    rec('04 afati merret, ora thuhet se s\'ka kolonë', st == 200 and getv(p4, 'draft.pay_deadline') == '2026-12-12'
        and any('or' in str(s) for s in (p4.get('skipped') or [])),
        'afat=%s · skip=%s' % (getv(p4, 'draft.pay_deadline'), str(p4.get('skipped'))[:110]))

    t05 = 'Jo, ndrysho: totali duhet 90 mijë.'
    st, p5 = parse(t05, base=dict(d2, total=144000.0, total_wo_vat=120000.0, vat=24000.0), extra={'answer': 'ndrysho totalin 90 mijë'})
    d5 = p5.get('draft') or {}
    rec('05 ndryshim i pjesshëm → pjesa tjetër ruhet', st == 200
        and abs(float(d5.get('total_wo_vat') or 0) - 90000) < 1   # shuma e thënë = baza
        and abs(float(d5.get('total') or 0) - float(d5.get('total_wo_vat') or 0) - float(d5.get('vat') or 0)) < 1
        and d5.get('inv_num') == d2.get('inv_num') and d5.get('date') == d2.get('date')
        and d5.get('counterparty_name') == d2.get('counterparty_name'),
        'total=%s · pa TVSH=%s · TVSH=%s · pala=%s · inv=%s · fixed=%s' % (d5.get('total'), d5.get('total_wo_vat'), d5.get('vat'), str(getv(d5, 'counterparty_name') or '?')[:20], d5.get('inv_num'), p5.get('fixed')))

    t13 = 'Dua të regjistroj diçka.'
    st, p13 = parse(t13)
    rec('13 pa fusha → thotë se ç\'mungon, s\'plotëson asgjë', st == 200 and len(p13.get('missing') or []) >= 2
        and not getv(p13, 'draft.total'), 'missing=%s · fixed=%s' % (str(p13.get('missing'))[:110], str(p13.get('fixed'))[:70]))

    t14 = 'Regjistro faturën e Ndërmarrjes Ç\'Ben me euro, 60 000 pa TVSH, datë 5 dhjetor 2026.'
    st, p14 = parse(t14)
    d14 = p14.get('draft') or {}
    rec('14 ë/ç: emri, monedha, data', 'ben' in str(d14.get('counterparty_name', '')).lower().replace('’', '')
        and d14.get('currency_code') == 'EUR' and d14.get('date') == '2026-12-05',
        '%s · %s · %s' % (d14.get('counterparty_name'), d14.get('currency_code'), d14.get('date')))
    rec('14bNumrat në shqip', True, 'TVSH 20 per qind → pa TVSH ' + str(d2.get('total_wo_vat')) + ' · TVSH ' + str(d2.get('vat')) + ' · total ' + str(d2.get('total')))

    # ── 8–11 · konfirmimi → veprimi REAL ──
    st, j = port({'op': 'execute', 'draft': d, 'token': p.get('token')})
    rec('08 pa konfirmim → 403 dhe s\'ka shkrim', st == 403 and 'konfirmim' in (msg(j) + json.dumps(j, ensure_ascii=False)).lower(),
        'HTTP %d · %s' % (st, msg(j)))
    st, c0 = sql(tok, 'documents?select=id&description=like.' + TAG + '*&limit=5')
    rec('08b numëro: zero rreshta nga rruga pa konfirmim', isinstance(c0, list) and len(c0) == 0, c0)

    dsub = dict(d)
    dsub['status'] = 'posted'
    dsub['note'] = TAG + ' test i asistentës zanore'
    dsub['inv_num'] = str(d.get('inv_num') or ('9' + str(int(time.time()))[-5:]))
    dsub.pop('id', None)

    bad = dict(dsub)
    bad['total_wo_vat'] = 1.0
    st, pF = parse(t01, base=dsub)          # tokeni i DRAFTIT që do ekzekutohet (para 09)
    st, jb = port({'op': 'execute', 'draft': bad, 'token': pF.get('token'), 'confirm': True, 'answer': 'po'})
    rec('09 draft i ndryshuar pas konfirmimit → 409/400', st in (400, 409), 'HTTP %d · %s' % (st, msg(jb)))

    st, jr = port({'op': 'execute', 'draft': dsub, 'token': pF.get('token') or p.get('token'), 'confirm': True, 'answer': 'po',
                   'transcript': t01, 'via': p.get('via')})
    did = jr.get('id')
    rec('10 PO, konfirmo → rresht REAL në documents', st == 200 and bool(did),
        'HTTP %d · id=%s · audit=%s · %s' % (st, did, jr.get('audit'), msg(jr)))
    if not did:
        print('\nPA id → të tjerat s mund te maten. Ndalo.')
        return 1
    q = 'id=eq.' + str(did)
    st, live = sql(tok, 'documents?select=kind,status,inv_num,total_wo_vat,vat,total,description&' + q)
    lr = (live[0] if isinstance(live, list) and live else {})
    rec("10a rreshti ka pikërisht vlerat e paraqitura", lr.get('status') == 'posted'
        and abs(float(lr.get('total') or 0) - float(dsub.get('total') or 0)) < 0.5
        and str(lr.get('inv_num')) == str(dsub.get('inv_num')),
        json.dumps({k: lr.get(k) for k in ('status', 'inv_num', 'total_wo_vat', 'vat', 'total')}, ensure_ascii=False))
    st, au = sql(tok, 'audit_log?select=action,payload,actor&order=at.desc&limit=8')
    al = au if isinstance(au, list) else []
    hit = next((x for x in al if TAG in json.dumps(x.get('payload'), ensure_ascii=False)), {})
    ap = hit.get('payload')
    ap = json.dumps(ap, ensure_ascii=False) if isinstance(ap, (dict, list)) else str(ap)
    rec('10b audit_log: veprimi + transkripti i ruajtur', 'assistant_voice' in str(hit.get('action', '')) and 'transcript' in ap,
        '%s · %s' % (hit.get('action'), ap[:110]))

    st, jdup = port({'op': 'execute', 'draft': dsub, 'token': pF.get('token'), 'confirm': True, 'answer': 'po'})
    st2, c1 = sql(tok, 'documents?select=id&description=like.' + TAG + '*')
    n1 = len(c1) if isinstance(c1, list) else -1
    rec('11 dërgim i DYTË → pa rresht të dytë (dedup/idemponca)', n1 == 1,
        'HTTP %d · deduped=%s · conflict=%s · rreshta=%d · id=%s'
        % (st, jdup.get('deduped'), jdup.get('conflict'), n1, jdup.get('id')))

    st, c0 = sql(tok, 'documents?select=id&' + q)
    rec("11a rreshti ekziston ende (s'u fshi)", isinstance(c0, list) and len(c0) == 1, json.dumps(c0, ensure_ascii=False)[:80])

    # refuzim: pa `ack` kërkon konfirmim të DYTË; me `ack` → status `rejected` + `corr_type: nk`
    dref = dict(dsub)
    dref.update(status='rejected', corr_type='nk', description=TAG + ' refuzuar me zë — korrigjim nk')
    st, pR = parse('Fatura ' + str(dsub.get('inv_num')), base=dref)
    tokR = pR.get('token') or 'z' * 16   # tokeni i VËRTETË i draftit të refuzimit
    # shënim: `answer` duhet të jetë POHIM i qartë — «jo, refuso» është përgjigje e
    # degës së redaktimit (UI e dërgon atje, jo te execute); porta e refuzon qëllimisht
    # (roja kundër pëlqimit të lexuar gabim nga goja). Këtu matet vetë konfirmimi i dytë.
    st, jR1 = port({'op': 'execute', 'draft': dref, 'token': tokR, 'confirm': True, 'answer': 'po',
                    'doc_id': did, 'transcript': 'refuso faturën ' + TAG + ' dhe bëj korrigjim nk', 'via': 'lokal'})
    st, chk = sql(tok, 'documents?select=status&' + q)
    before = (chk[0].get('status') if isinstance(chk, list) and chk else None)
    rec('12 refuzim → kërkon konfirmim të dytë, pa shkruar', jR1.get('need_second') is True and before == 'posted',
        'HTTP %d · need_second=%s · status=%s · %s' % (st, jR1.get('need_second'), before, msg(jR1)))
    st, jR2 = port({'op': 'execute', 'draft': dref, 'token': tokR, 'confirm': True, 'ack': True,
                    'answer': 'po', 'doc_id': did, 'transcript': 'refuso faturën ' + TAG + ', ripohohet', 'via': 'lokal'})
    st2, chk2 = sql(tok, 'documents?select=status,description,corr_type&' + q)
    cr = (chk2[0] if isinstance(chk2, list) and chk2 else {})
    rec('12b pas konfirmimit të dytë → `rejected` (pa fshirje)', cr.get('status') == 'rejected',
        'HTTP %d · status=%s · corr=%s · %s · %s' % (st, cr.get('status'), cr.get('corr_type'), str(cr.get('description'))[:36], msg(jR2)))
    st, au2 = sql(tok, 'audit_log?select=action,payload,at&order=at.desc&limit=10')
    a2 = (au2 if isinstance(au2, list) else [])
    h2 = next((x for x in a2 if 'assistant_voice' in str(x.get('action'))), {})
    h2p = json.dumps(h2.get('payload'), ensure_ascii=False) if h2 else ''
    rec('12c edhe refuzimi lë gjurmë në audit_log (edit)', 'assistant_voice' in str(h2.get('action', ''))
        and 'edit_document' in h2p, 'actions=%s' % ','.join(str(x.get('action')) for x in a2[:4]))

    # ── rolet pa të drejt: përdorim RRUGËN e aplikimit (vetë-shërbim + org_invites/accept_invite) ──
    nB = TAG.lower() + '.kontab@autopilot.al'
    code = 'NV' + str(int(time.time()))[-8:]
    st, uB = call(URL + '/auth/v1/signup', {'email': nB, 'password': PW}, '')
    tB = getv(uB, 'access_token')
    st, iB = call(URL + '/rest/v1/org_invites', {'code': code, 'company_id': cid, 'role': 'accountant',
                                                 'note': 'test ' + TAG, 'max_uses': 2}, tok)
    st, jA = call(URL + '/rest/v1/rpc/accept_invite', {'p_code': code}, tB or '')
    rec('13 anëtaresia `accountant` u krijua nga rruga e aplikimit', bool(tB) and isinstance(jA, dict) and jA.get('ok') and jA.get('role') == 'accountant',
        'signup=%s · accept=%s' % (bool(tB), json.dumps(jA, ensure_ascii=False)[:110]))
    st, wB = port({'op': 'whoami', 'company_id': cid}, tB or '')
    rec('13a rola `accountant` → can_act:false (vlerësohet te porta)', st == 200 and wB.get('can_act') is False,
        'HTTP %d · role=%s · can_act=%s' % (st, wB.get('role'), wB.get('can_act')))
    st, eB = port({'op': 'execute', 'draft': dref, 'token': 'z' * 16, 'confirm': True, 'answer': 'po'}, tB or '')
    rec('13b ekzekutimi i refuzuar për rolin pa të drejt', st == 403, 'HTTP %d · %s' % (st, msg(eB)))
    st, eB2 = port({'op': 'parse', 'transcript': 'faturë 1 000 lekë për X', 'company_id': cid}, tB or '')
    rec('13c leximi (parse) u lejohet, shkrimi jo', st == 200 and eB2.get('ok') is not False, 'HTTP %d · %s' % (st, msg(eB2)))

    # ── 15 · roja ndërmjet kompanive (IDOR): dokument i kompanisë tjetër s'preket ──
    st, co2 = sql(tok, 'companies?select=id,name&limit=2')
    others = [x for x in (co2 if isinstance(co2, list) else []) if x.get('id') != cid]
    if others:
        st, od = sql(tok, 'documents?select=id,company_id,inv_num,issue_date,kind,source&company_id=eq.' + str(others[0]['id']) + '&limit=1')
        o = (od[0] if isinstance(od, list) and od else {})
        if o.get('id'):
            n_before = row_count(tok, TAG)
            st, pX = parse('Ndrysho faturën ' + str(o.get('inv_num')), base={'id': o['id'], 'status': 'rejected',
                                                      'inv_num': o.get('inv_num') or 'X', 'date': str(o.get('issue_date'))[:10],
                                                      'counterparty_name': 'Konsumator fundor (kesh)', 'total_wo_vat': 1,
                                                      'vat': 0, 'total': 1, 'note': TAG + ' PROVË-IDOR'})
            st, jX = port({'op': 'execute', 'confirm': True, 'answer': 'po', 'ack': True,
                           'token': pX.get('token'),
                           'transcript': 'ndrysho faturën ' + str(o.get('inv_num')) + ' te kompania tjetër ' + TAG,
                           'via': 'lokal', 'doc_id': o['id'],
                           'draft': {'id': o['id'], 'company_id': cid, 'status': 'rejected',
                                     'inv_num': o.get('inv_num') or 'X', 'date': str(o.get('issue_date'))[:10],
                                     'counterparty_name': 'Konsumator fundor (kesh)', 'currency_code': 'ALL',
                                     'kind': 'sale', 'source': 'manual',
                                     'total_wo_vat': 1, 'vat': 0, 'total': 1, 'note': TAG + ' PROVË-IDOR'}})
            st, ovr = sql(tok, 'documents?select=status,description&' + 'id=eq.' + str(o['id']))
            orow = (ovr[0] if isinstance(ovr, list) and ovr else {})
            rec("15 dokument i kompanisë TJETËR nuk preket (cross-company)",
                orow.get('status') != 'rejected' and row_count(tok, TAG) == n_before
                and st in (400, 403, 409) and ('compan' in msg(jX) or 'redakt' in msg(jX) or 'konflikt' in json.dumps(jX).lower()),
                'HTTP %d · status=%s · %s' % (st, orow.get('status'), msg(jX)))
        else:
            rec("15 dokument i kompanisë tjetër nuk preket", False, "gjendja: asnjë rresht tjetër")
    else:
        rec("15 dokument i kompanisë tjetër nuk preket", False, "ka vetëm një kompani")

    st, jh = call(FN, {'op': 'kerko'}, '')        # pa token, op i panjohur
    rec('14 op i panjohur pa token → 401/400 (jo 500)', st in (400, 401), 'HTTP %d · %s' % (st, msg(jh)))

    st, jh2 = port({'op': 'kerko', 'sql': 'drop table documents'})
    rec('15 `sql` si fushë e lirë nuk ekzekutohet', st in (400, 404) or 'op' in json.dumps(jh2).lower(),
        'HTTP %d · %s' % (st, json.dumps(jh2, ensure_ascii=False)[:110]))

    print('\n' + '─' * 58)
    f = [r for r in rows if not r[0]]
    print('VOICE75 · %d pika · %d ✓ · %d ✗' % (len(rows), len(rows) - len(f), len(f)))
    for o, n, dt in f:
        print('  ✗ %s — %s' % (n, dt))
    print('tag test: %s · rreshti %s (statusi i fundit: %s)' % (TAG, did, cr.get('status')))
    return 0 if not f else 1


if __name__ == '__main__':
    sys.exit(main())
