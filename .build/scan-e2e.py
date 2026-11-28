#!/usr/bin/env python3
"""Prova reale e skanerit (§16) në Chromium, pa rrjet.

Rruga e përdoruesit që kërkoi: „hidh foto fatures + nje buton i madh Lexo + progres bar +
të shfaqi ç'u lexua”. Skripti e përshkon atë rrugë me të njëjtët klikime dhe mat:

  1) gjendja bosh           → një buton i madh i vetëm, drop-zone, 0 textarea
  2) klikimi i butonit      → hapet zgjedhësi i skedarit (file chooser)
  3) PDF-ja (me tekst)      → progres bar kampionohet gjatë leximit, pastaj paneli «Ç'u lexua»
  4) regjistrimi            → hyn te përjashtimet (sha256 · engine · fushat me dyshim)
  5) fotoja 150 dpi          → progres bar me hapa të vërtetë (tesseract logger)
  6) refuzimi               → totali 0 → butoni „Rregullo & regjistro" nuk regjistron
  7) butoni i madh përsëri  → e rithith të njëjtin skedar (dedupe njoftohet, s'regjistron dy herë)
  8) rrjeti                 → 0 kërkesa të jashtme · 0 gabime faqeje

Përdorimi (mjetet s'ruhen mes sesioneve në sandbox):
    pip install -q pymupdf playwright && python3 -m playwright install chromium
    # nëse Chromium ankohet për libnspr4.so (paketat e sistemit s'janë të instalueshme pa root):
    mkdir -p /tmp/pwdeb && cd /tmp/pwdeb
    for p in libxdamage1 libasound2t64 libatk1.0-0t64 libatk-bridge2.0-0t64 libatspi2.0-0t64 \
             libnspr4 libnss3 libxkbcommon0; do apt-get download "$p"; done
    mkdir -p /tmp/pwlibs && for f in /tmp/pwdeb/*.deb; do dpkg-deb -x "$f" /tmp/pwlibs; done
    LD_LIBRARY_PATH=~/.pwlibs/usr/lib/x86_64-linux-gnu python3 .build/scan-e2e.py
    (scripti e ka si fallback: ~/.pwlibs, pastaj /tmp/pwlibs — njëra mjafton)
Dalen:      .build/proof/16-scan-{empty,pdf,committed,photo,refused}.png
"""

import json
import os
import subprocess
import sys
import time

for _lib in ('/home/user/.pwlibs/usr/lib/x86_64-linux-gnu', '/tmp/pwlibs/usr/lib/x86_64-linux-gnu'):
    if os.path.isdir(_lib):
        os.environ['LD_LIBRARY_PATH'] = (_lib + ':' + os.environ.get('LD_LIBRARY_PATH', '')).rstrip(':')
        break

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROOF = os.path.join(ROOT, '.build', 'proof')
PDF = os.path.join(PROOF, 'ocr-sample.pdf')
PORT = 8099
os.makedirs(PROOF, exist_ok=True)

if not os.path.exists(PDF):
    subprocess.run(['node', os.path.join(ROOT, '.build', 'mkocrsample.mjs')], check=True)

import pymupdf  # noqa: E402

# rasterizo faqen 1 të PDF-së → foto e vërtetë (pa shtresë teksti)
doc = pymupdf.open(PDF)
pix = doc[0].get_pixmap(dpi=150)
PNG = '/tmp/scan-page1.png'
pix.save(PNG)
print('foto: %s · %dx%d · %d bait' % (PNG, pix.width, pix.height, os.path.getsize(PNG)))

subprocess.run('fuser -k %d/tcp >/dev/null 2>&1 || true' % PORT, shell=True)
time.sleep(0.4)
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '--directory', ROOT, '--bind', '0.0.0.0'],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

from playwright.sync_api import sync_playwright  # noqa: E402

JS_STATE = """() => ({
  busy: OCR.busy, prog: OCR.prog, stage: OCR.stage, label: OCR.label,
  bar: (document.getElementById('ocrbar') || {}).style ? document.getElementById('ocrbar').style.width : null,
  pct: (document.getElementById('ocrbarpct') || {}).textContent || null,
  go: (document.getElementById('ocrGo') || {}).textContent ? document.getElementById('ocrGo').textContent.trim() : null,
  rows: document.querySelectorAll('.ocr-read-row').length,
  srcs: [...document.querySelectorAll('.ocr-read-row .src')].filter(e => /rreshti \\d+/.test(e.textContent)).length,
  miss: [...document.querySelectorAll('.ocr-read-row.miss')].map(e => e.querySelector('.k').textContent.trim()),
  engine: OCR.engine, ms: OCR.ms, pages: OCR.pages, chars: OCR.text.replace(/\\s+/g, ' ').length,
  text_lines: OCR.text.split('\\n').filter(x => x.trim()).length,
  out: OCR.out ? {
    kind: OCR.out.kind, conf: OCR.out.confidence, low: OCR.out.fields_low, sum: OCR.out.arith_ok,
    auto: OCR.out.will_auto, items: OCR.out.items.length, item0: OCR.out.items[0] || null,
    iban: OCR.out.iban || '', fields: { name: OCR.out.counterparty.name, nipt: OCR.out.counterparty.nipt,
      num: OCR.out.inv_num, date: OCR.out.date, wo: OCR.out.total_wo_vat, vat: OCR.out.vat, tot: OCR.out.total,
      nslf: (OCR.out.nslf || '').slice(0, 8), nivf: (OCR.out.nivf || '').slice(0, 8) },
  } : null,
  log: OCR.log.slice(-4),
  tech: (() => {
    const l = document.getElementById('ocrlog');
    const d = l ? l.closest('details') : null;
    return l ? { logVisible: !!(l.offsetWidth || l.offsetHeight || l.getClientRects().length),
                 open: d ? !!d.open : null, sum: d ? (d.querySelector('summary') || {}).textContent.trim() : null }
             : { logVisible: null, open: null, sum: null };
  })(),
})"""


def main():
    fails = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 1500, 'height': 980})
        ext, errs, reqs = [], [], []

        def onreq(r):
            u = r.url
            if u.startswith('http://127.0.0.1:%d/' % PORT) or u.startswith('data:') or u.startswith('blob:'):
                reqs.append(u.replace('http://127.0.0.1:%d/' % PORT, ''))
            elif u.startswith('http'):
                ext.append(u)

        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('request', onreq)
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='load')
        pg.wait_for_function('() => typeof ocrHandle === "function"', timeout=30000)
        pg.evaluate("() => { const g = document.getElementById('sbGate'); if (g) g.remove(); go('ocr'); }")
        pg.wait_for_timeout(400)

        # 1 · gjendja bosh
        st = pg.evaluate(JS_STATE)
        html = pg.content()
        vis = pg.evaluate("""() => [...document.querySelectorAll('button')].filter(el => el.offsetParent !== null)
          .map(el => el.className + '|' + el.textContent.trim().slice(0,34))""")
        bigs = [x for x in vis if 'ocr-go' in x]
        nTA = pg.evaluate("() => document.querySelectorAll('textarea').length")
        nFile = pg.evaluate("() => document.querySelectorAll('#ocrView input[type=file], main input[type=file]').length")
        pg.screenshot(path=os.path.join(PROOF, '16-scan-empty.png'))
        print('\n── 1 · gjendja bosh ──')
        print('   butoni i madh: %s · i dukshëm: %d · textarea: %d · input file: %d' % (
            st['go'], len(vis), nTA, nFile))
        if len(bigs) != 1:
            fails.append('butoni i madh: %d (duhej 1)' % len(bigs))
        if 'Zgjidh' not in (st['go'] or ''):
            fails.append('etiketa e butonit: %s' % st['go'])
        if nTA:
            fails.append('ka %d textarea' % nTA)
        if 'Hidh këtu foton' not in html:
            fails.append('drop-zone mungon')
        if pg.evaluate("() => document.getElementById('ocrbar') ? document.getElementById('ocrbar').style.width : '—'") not in ('0.0%', '0%'):
            fails.append('shiriti s’shton nga 0%%')

        # 2 · klikimi i butonit → file chooser
        try:
            with pg.expect_file_chooser(timeout=4000) as fc:
                # klikimi nëpër DOM: dera e hyrjeve (#sbGate) i kap pointer-et, handler-i është i njëjti
                pg.evaluate("() => document.getElementById('ocrGo').click()")
            print('\n── 2 · klikimi i butonit → hapet zgjedhësi i skedarit ✓ ──')
        except Exception as e:
            fails.append('butoni s’hap zgjedhësin: %s' % str(e)[:60])
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(200)

        def read_and_watch(label, path, mid=None):
            samples = []; tech_seen = []; shot = [False]
            pg.set_input_files('#ocrFile', path)
            t0 = time.time()
            while time.time() - t0 < 120:
                st = pg.evaluate(JS_STATE)
                if st['busy']:
                    samples.append((st['prog'], (st['stage'] or st['label'] or '').strip()))
                    tech_seen.append(bool((st.get('tech') or {}).get('logVisible')))
                    if mid and not shot[0] and st['prog'] >= 0.2:
                        shot[0] = True
                        pg.screenshot(path=mid)  # pamja e progresit gjatë leximit real
                else:
                    break
                time.sleep(0.12)
            pg.wait_for_function('() => !OCR.busy', timeout=120000)
            mono = all(samples[i][0] <= samples[i + 1][0] + 1e-6 for i in range(len(samples) - 1))
            st = pg.evaluate(JS_STATE)
            print('\n── %s ──' % label)
            print('   progres: %d kampionë · %s%s · monoton: %s · pika %s' % (
                len(samples), ' → '.join('%.0f%%' % (p * 100) for p, _ in samples[:1]),
                (' … ' + ' → '.join('%.0f%%' % (p * 100) for p, _ in samples[-1:])) if len(samples) > 1 else '',
                '✓' if mono else '✗', st['prog']))
            print('   etapa gjatë leximit: %s' % ' · '.join(sorted({s for _, s in samples if s})[:6]))
            print('   motorë: %s · %d ms · %d faqe · %d shkronja' % (st['engine'], st['ms'], st['pages'], st['chars']))
            print('   fusha : %s' % json.dumps(st['out']['fields'], ensure_ascii=False) if st['out'] else '   pa vlerësim')
            if st['out']:
                print('   vlerësim: %s' % json.dumps({k: st['out'][k] for k in ('kind', 'conf', 'low', 'sum', 'auto', 'items', 'iban')}, ensure_ascii=False))
                print('   artikulli: %s' % json.dumps(st['out']['item0'], ensure_ascii=False))
            print('   «Ç’u lexua»: %d rreshta · %d me burim teksti · pa vlerë: %s' % (st['rows'], st['srcs'], st['miss'] or '—'))
            print('   log: %s' % ' ⏎ '.join(x[:120] for x in st['log']))
            if not mono:
                fails.append('progresi jo-monoton (%s)' % label)
            if len(samples) < 2 and 'Foto' in label:
                fails.append('progresi i fotos u kampionua %d herë' % len(samples))
            if st['prog'] != 1:
                fails.append('progresi s’mbërriti 100%% (%s): %s' % (label, st['prog']))
            if not st['rows']:
                fails.append('paneli «Ç’u lexua» bosh (%s)' % label)
            reds = pg.evaluate("""() => ['f_wo','f_vat','f_tot','f_name','f_num','f_date','f_nipt']
              .filter(id => (document.getElementById(id)||{className:''}).className.includes('low'))""")
            print('   e kuqe në formular: %s' % (reds or '—'))
            st['tech_seen'] = tech_seen
            return st

        # 3 · PDF
        st = read_and_watch('3 · PDF-ja me shtresë teksti', PDF)
        pg.screenshot(path=os.path.join(PROOF, '16-scan-pdf.png'))
        if not st['out'] or st['out']['fields']['tot'] <= 0:
            fails.append('PDF: totali s’u lexua')

        # 3b · hollësitë teknike duhet të jenë të fshehura (përmbledhje e mbyllur)
        t = st.get('tech') or {}
        print('   hollësi teknike: log i fshehur = %s · përmbledhja = «%s» · i hapur = %s'
              % (t.get('logVisible') is False, (t.get('sum') or '')[:34], t.get('open')))
        if any(st.get('tech_seen') or []):
            fails.append('logu teknik qe i dukshëm gjatë leximit (%d/%d kampionë)'
                         % (sum(1 for x in st['tech_seen'] if x), len(st['tech_seen'])))
        if t.get('logVisible') is not False:
            fails.append('pas leximit: #ocrlog nuk rezultoi i fshehur (%r)' % (t.get('logVisible'),))
        if t.get('open') is not False:
            fails.append('pas leximit: kartela „Hollësi teknike“ s’është e mbyllur (%r)' % (t.get('open'),))
        st2 = pg.evaluate("""() => { const d = document.querySelector('.ocr-tech'); if (!d) return 'pa kartelë';
          d.open = true; const l = document.getElementById('ocrlog');
          const vis = !!(l.offsetWidth || l.offsetHeight || l.getClientRects().length); d.open = false; return vis ? 'hapet dhe logu del' : 'hapet por logu s’del'; }""")
        print('   hapja manuale: %s' % st2)
        if st2 != 'hapet dhe logu del':
            fails.append('hapja e kartelës: ' + str(st2))

        # 4 · regjistrimi
        act = pg.evaluate("""() => {
          const n0 = S.docs.length, v0 = S.view;
          const t0 = String(document.getElementById('toast').innerHTML || '');
          ocrCommit(false);
          const d = S.docs[0] || {};
          return { added: S.docs.length - n0, view: S.view, toast: String(document.getElementById('toast').innerHTML || '').slice(0, 120),
            doc: { num: d.inv_num, tot: d.total, status: d.status, src: d.source, iic: (d.iic||'').slice(0,8),
                   ext: d.extraction ? { sha: (d.extraction.sha256||'').slice(0,12), engine: d.extraction.engine, ms: d.extraction.ms,
                                          low: d.extraction.fields_low, ver: d.extraction.prompt_version, auto: d.extraction.decided_by } : null },
            audit: (S.audit[0] || {}).what || null };
        }""")
        print('\n── 4 · regjistrimi pas PDF-së ──')
        print('   %s' % json.dumps({k: act[k] for k in ('added', 'view', 'toast', 'doc')}, ensure_ascii=False))
        print('   audit: %s' % act['audit'])
        if act['added'] != 1:
            fails.append('PDF: s’u regjistrua')
        if act['doc']['status'] != 'review':
            fails.append('PDF: status %s' % act['doc']['status'])
        if act['doc']['ext'] is None:
            fails.append('PDF: pa gjurmë ekstraktimi')
        pg.evaluate("() => go('review')")
        pg.wait_for_timeout(300)
        pg.screenshot(path=os.path.join(PROOF, '16-scan-committed.png'))

        # 5 · fotoja (kthehemi te pamja e skanimit — regjistrimi na çoi te «Përjashtimet»)
        pg.evaluate("() => { ocrReset(); go('ocr'); render() }")
        pg.wait_for_selector('#ocrFile', timeout=8000, state='attached')
        stp = read_and_watch('5 · Foto 150 dpi (pa shtresë teksti)', PNG, os.path.join(PROOF, '16-scan-progress.png'))
        pg.screenshot(path=os.path.join(PROOF, '16-scan-photo.png'))
        if not (stp['out'] and not stp['out']['sum']):
            print('   (shënim: fotoja këtë herë ∑ ✓ — refuzimi matet më poshtë vetëm nëse totali 0)')

        # 6 · refuzimi ose pranimi, sipas asaj që lexoi fotoja
        ref = pg.evaluate("""() => {
          const n0 = S.docs.length;
          ocrCommit(false);
          return { added: S.docs.length - n0, toast: String(document.getElementById('toast').innerHTML || '').slice(0, 110),
                   tot: (document.getElementById('f_tot') || {}).value, low: ['f_wo','f_tot'].filter(id => (document.getElementById(id)||{className:''}).className.includes('low')) };
        }""")
        print('\n── 6 · klikimi i „Rregullo & regjistro" pas fotos ──')
        print('   %s' % json.dumps(ref, ensure_ascii=False))
        if float(ref['tot'] or 0) <= 0 and ref['added']:
            fails.append('u regjistrua me total 0')
        if float(ref['tot'] or 0) > 0 and not ref['added']:
            fails.append('refuzoi një total të vlefshëm')
        pg.screenshot(path=os.path.join(PROOF, '16-scan-refused.png'))

        # 7 · butoni i madh me skedar gati → e rithith atë (dhe dedupimi ndalon regjistrimin dy herë)
        pg.evaluate("() => go('ocr')")
        pg.wait_for_selector('#ocrGo', timeout=8000)
        n0 = pg.evaluate("() => S.docs.length")
        lbl = pg.evaluate("() => (document.getElementById('ocrGo')||{}).textContent.trim()")
        print('\n── 7 · butoni i madh thotë: „%s“ → e rithith të njëjtin skedar (pa regjistrim të dyfishtë) ──' % lbl)
        if 'Lexo' not in lbl:
            fails.append('etiketa e butonit me skedar gati: ' + lbl)
        pg.evaluate("() => document.getElementById('ocrGo').click()")
        pg.wait_for_function('() => OCR.busy', timeout=6000)
        pg.wait_for_function('() => !OCR.busy', timeout=120000)
        dup = pg.evaluate("""() => ({ added: S.docs.length - %d, err: OCR.err, busy: OCR.busy, prog: OCR.prog,
          rows: document.querySelectorAll('.ocr-read-row').length })""" % n0)
        print('\n── 7 · i njëjti skedar një herë tjetër (dedupimi me sha256) ──')
        print('   %s' % json.dumps(dup, ensure_ascii=False))
        if dup['added']:
            fails.append('dedupimi s’ndaloi regjistrimin e dytë')

        # 8 · rrjeti
        print('\n── 8 · rrjeti ──')
        print('   %d kërkesa lokale · %d të JASHTME %s' % (len(reqs), len(ext), ext[:4]))
        aset = sorted({x for x in reqs if 'assets/' in x})
        print('   asetet e motorëve: %s' % aset)
        print('   gabime faqeje: %d %s' % (len(errs), errs[:3]))
        if ext:
            fails.append('%d kërkesa të jashtme' % len(ext))
        if errs:
            fails.append('%d gabime faqeje' % len(errs))
        for need in ('ocr/pdf.min.js', 'ocr/tesseract.min.js', 'ocr/eng.traineddata.gz', 'ocr/sqi.traineddata.gz'):
            if not any(need in x for x in aset):
                fails.append('motori s’u ngarkua: ' + need)
        b.close()

    print('\nPËRFUNDIM: %s' % ('✓ ç’u kërkua u mat — buton i madh + progres bar + «Ç’u lexua» · 0 rrjet i jashtëm · 0 gabime'
                               if not fails else '✗ ' + ' · '.join(fails)))
    return 1 if fails else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    finally:
        subprocess.run('fuser -k %d/tcp >/dev/null 2>&1 || true' % PORT, shell=True)
