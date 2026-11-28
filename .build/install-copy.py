#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""§14 — Teksti i faqes pa shënime zhvilluesi.

   Rregulli: asnjë fjalë që i përket arkitekturës (JWT, RLS, localStorage, Edge Function,
   Supabase, «prototip», «modeli lokal») dhe asnjë negociatë projekti («Ti: kërko tokenin»,
   «Vercel kur të vijë momenti») s'duhet të shfaqet në pamjet që përdoruesi i biznesit
   sheh ç'do ditë. Teksti teknik mbetet në dokumente (`README.md`, `supabase/DEPLOY-LOG.md`)
   dhe në kartelën e konfigurimit, ku administratori e ka punën aty.

   Puna bëhet me zëvendësime të njërindra, secila e numëruar (përputhje 1) → idempotente:
   rib-xhirrimi nuk shton asgjë. `--check` vërteton që secila frase e re është në faqe
   (1 herë) dhe asnjëra e vjetra nuk ka mbetur.
"""
import io
import sys

APP = '/home/user/index.html'

# (emër, para, pas)
PATCH = [
    ('sidefoot-shënim',
     '<span class="muted">Ruhet lokalisht (localStorage). Asgjë nuk shkon në cloud.</span>',
     '<span class="muted">Të dhënat e punës ruhen në këtë pajisje.</span>'),
    ('selCompany-tooltip',
     "'Tenantët vijnë nga tabela `companies` (RLS): '",
     "'Kompanitë vijnë nga regjistri i kompanive: '"),
    ('selCompany-lokal',
     ":'Kompanitë e modelit lokal';",
     ":'Kompanitë në të dhënat e kësaj pajisje';"),
    ('migrate-notice',
     '<div class="notice" style="margin-bottom:14px">Projekti ekzistues <b>arkiva</b> nuk preket. '
     'Migrimi bëhet në një projekt <b>të ri</b> Supabase, vetëm pasi ta miratosh ti.</div>',
     '<div class="notice" style="margin-bottom:14px">Të dhënat aktuale nuk preken. '
     'Lidhja me cloud-in bëhet në një instancë të re, vetëm pasi ta miratojë përgjegjësi i kompanisë.</div>'),
    ('migrate-harta',
     '<h3>Harta: modeli i të dhënave → tabelat Postgres</h3>',
     '<h3>Harta: çfarë ruhet dhe ku</h3>'),
    ('schema-users',
     '<h3 style="margin-top:14px">Përdoruesit (RLS) <span class="sub">memberships</span></h3>',
     '<h3 style="margin-top:14px">Përdoruesit dhe rolet <span class="sub">anëtarësimet</span></h3>'),
]

PLAN_OLD = ('    <div class="card"><h3>Plani i migrimit <span class="sub">hapat për cloud me të dhëna reale</span></h3>\n'
            '      <ol style="padding-left:18px;line-height:1.8">\n')
PLAN_END = '      </ol>\n'
PLAN_NEW = (
    '    <div class="card"><h3>Lidhja me cloud-in <span class="sub">çfarë duhet bërë për të punuar me të dhëna reale</span></h3>\n'
    '      <ol style="padding-left:18px;line-height:1.8">\n'
    '        <li><b>Llogaritë e punës:</b> secili përdorues identifikohet me emailin e kompanisë, dhe rola e tij '
    'përcakton ç\'faqet dhe ç\'dokumente shikon.</li>\n'
    '        <li><b>Faturat nga kontabiliteti:</b> dokumentet merren automatikisht nga sistemi i faturave '
    'elektronike, një herë në 30 minuta, pa i rikopjuar me dorë.</li>\n'
    '        <li><b>Fotot e faturave:</b> dokumenti i fotografuar lexohet, krahasohet me regjistrin dhe '
    'pranohet vetëm nëse përputhet.</li>\n'
    '        <li><b>Verifikimi para kalimit:</b> për një kompani dhe një muaj numërohen faturat e furnitorëve '
    'dhe krahasohen me ato që ka regjistruar kontabilistja.</li>\n'
    '      </ol>\n')

SENT = [
    'Të dhënat e punës ruhen në këtë pajisje.',
    'Kompanitë vijnë nga regjistri i kompanive: ',
    ":'Kompanitë në të dhënat e kësaj pajisje';",
    'Lidhja me cloud-in bëhet në një instancë të re',
    '<h3>Harta: çfarë ruhet dhe ku</h3>',
    'Përdoruesit dhe rolet <span class="sub">anëtarësimet</span>',
    '<b>Llogaritë e punës:</b>',
    '<b>Verifikimi para kalimit:</b>',
]
GONE = [
    'Ruhet lokalisht (localStorage)',
    'Tenantët vijnë nga tabela',
    'Kompanitë e modelit lokal',
    'Projekti ekzistues <b>arkiva</b>',
    'Plani i migrimit',
    'Vercel për hosting',
    'duhet ta ndezësh lidhjen',
    'kërko token-in e easyPos',
    'Përdoruesit (RLS)',
    'tabelat Postgres',
    'Sesioni mban 1 orë (JWT)',
    'Vazhdo pa u identifikuar (prototip lokal)',
    'të dhënat filtrohen nga rolet (RLS) në server',
    'Hyrja thërret',
    'pa rrjedhë',
    'nga prototipi · ',
    'Sync CIS (Edge Function)',
]


def check(s):
    m = [x for x in SENT if s.count(x) != 1]
    if m:
        print('  --check DËSHTOI: ' + '; '.join(x[:40] + '=' + str(s.count(x)) for x in m))
        return 1
    g = [x for x in GONE if x in s]
    if g:
        print('  --check DËSHTOI: ende në faqe → ' + ' | '.join(x[:44] for x in g))
        return 1
    print('  instaluesi §14: --check OK · %d frase të reja ×1 · %d të vjetra larg · 0 gjurmë zhvilluesi' % (len(SENT), len(GONE)))
    return 0


def main():
    s = io.open(APP, encoding='utf-8').read()
    if '--check' in sys.argv:
        return check(s)
    n = 0
    for tag, a, b in PATCH:
        c = s.count(a)
        if c == 0:
            if b in s:
                print('  · tashmë: ' + tag)
                continue
            raise SystemExit(tag + ': asnjë përputhje (fraka e vjetër s\'gjendet)')
        if c != 1:
            raise SystemExit(tag + ': ' + str(c) + ' përputhje (duhej 1)')
        s = s.replace(a, b, 1)
        n += 1
        print('  · u zëvendësua: ' + tag)
    if PLAN_OLD in s:
        i = s.index(PLAN_OLD)
        j = s.index(PLAN_END, i) + len(PLAN_END)
        s = s[:i] + PLAN_NEW + s[j:]
        n += 1
        print('  · lista e planit u rishkruajt (%d → %d kark)' % (j - i, len(PLAN_NEW)))
    elif '<b>Llogaritë e punës:</b>' in s:
        print('  · tashmë: lista e planit')
    else:
        raise SystemExit('blloku i planit s\'gjendet as si i vjetër as si i ri')
    io.open(APP, 'w', encoding='utf-8').write(s)
    print('index.html: %d zëvendësime · %d kark / %d bait' % (n, len(s), len(s.encode('utf-8'))))
    return check(s)


sys.exit(main())
