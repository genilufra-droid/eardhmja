#!/usr/bin/env python3
"""Prove reale e skanerit në faqen e instaluar (jo në harness):
   Chromium + http.server → ./index.html → pamja «Skanim & hyrje» → PDF real
   (i prodhuar nga vetë aplikacioni) dhe Foto e së njëjtës faturë (150 dpi).
   Mat: fushat që mbushen, besueshmëria, rruga e motorëve, 0 kërkesa të jashtme,
   0 gabime faqeje, regjistrimi pas shikimit dhe refuzimi kur totali s'lexohet."""
import json, os, pathlib, subprocess, sys, time

ROOT = '/home/user'
PORT = 8099
PDF = os.path.join(ROOT, '.build/proof/ocr-sample.pdf')
PNG = '/tmp/scan-page1.png'
SHOT = pathlib.Path(ROOT) / '.build/proof'

import pymupdf
doc = pymupdf.open(PDF)
pix = doc[0].get_pixmap(dpi=150)
pix.save(PNG)
doc.close()
print('foto: %s · %dx%d · %d bait' % (PNG, pix.width, pix.height, os.path.getsize(PNG)))

SNIP = """() => {
  const g = (id) => { const e = document.getElementById(id); return e ? e.value : null };
  const o = OCR.out || {};
  return { ms: OCR.ms, engine: OCR.engine, route: OCR.route, pages: OCR.pages, err: OCR.err,
           chars: (OCR.text || '').length, thumb: !!OCR.thumb,
           fields: { name: g('f_name'), nipt: g('f_nipt'), num: g('f_num'), date: g('f_date'),
                     wo: g('f_wo'), vat: g('f_vat'), tot: g('f_tot'), nslf: g('f_nslf'), nivf: g('f_nivf') },
           parsed: { kind: o.kind, conf: o.confidence, low: o.fields_low, sum: o.arith_ok,
                     auto: o.will_auto, items: (o.items || []).length, iban: o.iban, text_lines: o.text_lines },
           log: (document.getElementById('ocrlog') || {}).textContent,
           lows: [...document.querySelectorAll('#view input.low')].map(e => e.id),
           buttons: [...document.querySelectorAll('#view button')].map(b => b.textContent.trim()).filter(Boolean) };
}"""

AFTER = """(n0) => {
  const d = S.docs[0];
  return { added: S.docs.length - n0, view: S.view, toast: (document.getElementById('toast') || {}).innerHTML,
    doc: d && { num: d.inv_num, tot: d.total, status: d.status, src: d.source, iic: (d.iic || '').slice(0, 8),
      ext: d.extraction && { sha: (d.extraction.sha256 || '').slice(0, 12), engine: d.extraction.engine,
        ms: d.extraction.ms, low: d.extraction.fields_low, ver: d.extraction.prompt_version, auto: d.extraction.decided_by } } };
}"""

# porta lirohet paraprakisht ( një server i vjetër i humbur na shërbente faqe të vjetra)
subprocess.run("fuser -k %d/tcp >/dev/null 2>&1 || true" % PORT, shell=True)
time.sleep(0.4)
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '--directory', ROOT, '--bind', '0.0.0.0'],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=['--no-sandbox'])
        pg = br.new_page(viewport={'width': 1500, 'height': 1000})
        ext, net, errs = [], [], []

        def onreq(r):
            u = r.url
            (ext if not (u.startswith('http://127.0.0.1:%d/' % PORT) or u.startswith('blob:')) else net).append(u)

        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('request', onreq)
        pg.on('console', lambda m: errs.append('console.error: ' + m.text) if m.type == 'error' else None)

        pg.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='load')
        pg.wait_for_function('() => typeof go === "function"', timeout=30000)
        pg.evaluate('() => { window.__sbGateSkipped = true; try { sbGateHide(false) } catch (e) {} go("ocr"); render(); }')
        pg.evaluate('() => { const g = document.getElementById("sbGate"); if (g) g.remove(); }')
        pg.wait_for_selector('#ocrFile', timeout=15000)
        html = pg.evaluate('() => document.getElementById("view").innerHTML')
        print('pamja: %d kark · drop-zone %s · textarea %d · mostra %s · input file %d' % (
            len(html), '"ocrDrop"' in html, html.count('<textarea'), 'SAMPLES' in html, html.count('type="file"')))
        pg.screenshot(path=str(SHOT / '16-scan-empty.png'))

        def scan(path, label, timeout=180000):
            t0 = time.time()
            pg.set_input_files('#ocrFile', path)
            pg.wait_for_function('() => !OCR.busy && (OCR.out || OCR.err)', timeout=timeout)
            r = pg.evaluate(SNIP)
            r['wall'] = round((time.time() - t0) * 1000)
            print('\n── %s ──' % label)
            print('   motorë: %s · %s · %s ms (brenda %s ms) · %s faqe · %d shkronja' % (
                r['engine'], r['route'], r['wall'], r['ms'], r['pages'], r['chars']))
            print('   fusha : %s' % json.dumps(r['fields'], ensure_ascii=False))
            print('   vlerësim: %s' % json.dumps(r['parsed'], ensure_ascii=False))
            print('   e kuqe në formular: %s' % r['lows'])
            print('   butona: %s' % ' | '.join(r['buttons'])[:170])
            print('   log   : %s' % ' ⏎ '.join([x for x in (r['log'] or '').split('\n') if x.strip()][:8]))
            if r['err']:
                print('   GABIM : %s' % r['err'])
            return r

        pdf = scan(PDF, 'PDF reale (5 faqe, me shtresë teksti)')
        pg.screenshot(path=str(SHOT / '16-scan-pdf.png'))
        items = pg.evaluate('() => JSON.stringify((OCR.out && OCR.out.items || []).slice(0,3))')
        print('   artikuj: %s' % items)

        def commit(tag):
            pg.evaluate('() => { const g = document.getElementById("sbGate"); if (g) g.remove(); }')
            n0 = pg.evaluate('() => S.docs.length')
            pg.locator('#view button:has-text("regjistro")').first.click()
            pg.wait_for_timeout(500)
            r = pg.evaluate(AFTER, n0)
            print('\n── %s ──' % tag)
            print('   %s' % json.dumps(r, ensure_ascii=False))
            print('   audit : %s' % pg.evaluate('() => (S.audit[0] || {}).what'))
            return r

        c1 = commit('regjistrimi pas PDF-së (totali u lexua → duhet të hyjë)')
        pg.screenshot(path=str(SHOT / '16-scan-committed.png'))
        seen = pg.evaluate('() => ({ html: document.getElementById("view").innerHTML.includes("287/2026"), html287: document.getElementById("view").innerHTML.includes("287"), review: S.docs.filter(d => d.status === "review").length, scoped: scopeDocs({}).filter(d => d.status === "review").length, view: S.view, month: S.month, co: S.companyId, badge: autoCount() })')
        print('   pamja e përjashtimeve: %s' % json.dumps(seen, ensure_ascii=False))

        pg.evaluate('() => go("ocr")')
        pg.wait_for_selector('#ocrFile', timeout=8000)
        pho = scan(PNG, 'Foto e së njëjtës faturë (150 dpi, pa shtresë teksti)')
        pg.screenshot(path=str(SHOT / '16-scan-photo.png'))
        c2 = commit('refuzimi kur totali s’lexohet (foto, pa numra të shpikur)')
        ok2 = c2['added'] == 0 and 'Totali' in (c2['toast'] or '')
        print('   → %s' % ('✓ s’u regjistrua, me mesazh të qartë' if ok2 else '✗ ja si u sjell'))
        pg.screenshot(path=str(SHOT / '16-scan-refused.png'))

        print('\n── rrjeti ──')
        print('   %d kërkesa lokale · %d të JASHTME %s' % (len(net), len(ext), ext[:3]))
        print('   asetet e motorëve: %s' % sorted({u.split('/assets/')[1] for u in net if '/assets/' in u}))
        print('   gabime faqeje: %d %s' % (len(errs), errs[:3]))
        ok = (not ext) and (not errs) and pdf['parsed']['sum'] and pho['chars'] > 40 and c1['added'] == 1 and ok2
        print('\nPËRFUNDIM: %s' % ('✓ PDF + foto u lexuan të dyja · regjistrim 1 · refuzim 1 · 0 rrjet i jashtëm · 0 gabime'
                                   if ok else '✗ shiko ma lart'))
        br.close()
finally:
    srv.terminate()
