#!/usr/bin/env python3
"""Instalon §16 — skanim i VËRTETË dokumentesh (foto + PDF) në vend të simulimit.

Pse ekziston ky skedar: `index.html` është një dokument i vetëm me 6 000+ rreshta,
dhe ndryshimi këtu bëhet me dorë vetëm një herë (në `.build/ocr.js`), pastaj
splicohet. Instaluesi e ka një detyrë shtesë: të FSHIHË plotësisht simulimin e
vjetër (mostrat `SAMPLES`, `pickSample`, `runOCR`, `saveOCR`, tekst për t'u ngjitur),
sepse përdoruesi e kërkoi shprehimisht „pa mostra — vetëm skanim". Si për §15b/c,
ç'do zëvendësim verifikohet me NUMËR goditjesh; heshtja pa goditje është dështim.

Rregullat që mbeten të forta (nga testi i projektit):
  · asnjë URL `http(s)`/CDN në faqe → motorët shërbehen nga ./assets/ocr
  · punon offline nën /<repo-deghës>/; asnjë sekret në depo
  · çdo fushat vjen nga teksti i lexuar; ç'mungon shënohet (`fields_low`)

Përdorimi:
  python3 .build/install-ocr.py            # apliko (idempotent: nëse §16 është
                                           #   tashmë brenda, thjesht konfirmon)
  python3 .build/install-ocr.py --check    # vetëm kontrollo gjendjen aktuale
"""
import pathlib
import re
import sys

ROOT = pathlib.Path('/home/user')
HTML = ROOT / 'index.html'
MOD = pathlib.Path(__file__).with_name('ocr.js')
TEST = ROOT / 'tests/proto-test.mjs'

START = "/* ---------- OCR (simulim) ---------- */"
END = "/* ---------- Sinkronizim CIS (simulim) ---------- */"

CSS_ANCHOR = "  .btn.sm{padding:5px 9px;font-size:12px}\n"
CSS_NEW = (
    "  .ocr-drop{border:2px dashed #cbd5e1;border-radius:14px;padding:18px;text-align:center;"
    "background:var(--bg);cursor:pointer;transition:border-color .15s,background .15s}\n"
    "  .ocr-drop.big{padding:56px 18px}\n"
    "  .ocr-drop:hover,.ocr-drop.over{border-color:var(--accent);background:#f0fdfa}\n"
    "  .ocr-drop-in b{display:block;font-size:15px;margin-bottom:6px}\n"
    "  .ocr-drop img{max-width:100%;max-height:340px;border-radius:10px;border:1px solid var(--line);display:block;margin:0 auto}\n"
)

# rregullat e raundit të dytë: butoni i madh, shiriti i progresit, «Ç'u lexua»
CSS_NEW2 = (
    "  button.ocr-go{width:100%;padding:16px 18px;font-size:16px;font-weight:700;letter-spacing:.2px;"
    "border-radius:14px;margin-top:12px}\n"
    "  .ocr-bar{height:8px;border-radius:99px;background:#e6ebf1;overflow:hidden;margin-top:12px}\n"
    "  .ocr-bar > i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent2),var(--accent));"
    "transition:width .18s ease-out}\n"
    "  .ocr-progline{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--muted);margin-top:7px}\n"
    "  .ocr-progline b{color:var(--accent);font-variant-numeric:tabular-nums}\n"
    "  .ocr-more{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}\n"
    "  .ocr-read{display:grid;gap:6px;margin:0 0 10px}\n"
    "  .ocr-tech{margin-top:10px;border:1px solid var(--line);border-radius:10px;background:#fbfdfe;padding:0 10px}\n"
    "  .ocr-tech > summary{cursor:pointer;padding:8px 0;font-size:12px;color:var(--muted);list-style:none}\n"
    "  .ocr-tech > summary::-webkit-details-marker{display:none}\n"
    "  .ocr-tech[open]{padding-bottom:10px}\n"
    "  .ocr-tech pre.log{max-height:150px;overflow:auto;font-size:10.5px;margin:0}\n"
    "  details.ocr-tech:not([open]) > :not(summary){display:none !important}\n"
    "  .ocr-read-row{display:grid;grid-template-columns:104px 1fr;gap:1px 10px;padding:7px 10px;"
    "border:1px solid var(--line);border-radius:10px;background:#fff}\n"
    "  .ocr-read-row .k{font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);align-self:center}\n"
    "  .ocr-read-row .v{font-weight:600;font-size:13px;word-break:break-word}\n"
    "  .ocr-read-row .src{grid-column:2;font-size:11px;color:var(--muted);word-break:break-word}\n"
    "  .ocr-read-row.miss{border-color:#f0c9c9;background:#fff8f8}\n"
    "  .ocr-read-row.miss .v{color:var(--bad);font-weight:600}\n"
)
CSS_RULES = CSS_NEW + CSS_NEW2

VIEW_OLD = "{id:'ocr',label:'📷 Skanim OCR'}"
VIEW_NEW = "{id:'ocr',label:'📷 Skanim & hyrje'}"

# simbolet e reja që testi i faqes duhet t'i sjellë në scope
NEW_EXPORTS = [
    "OCR", "OCR_SRC", "OCR_DIR", "OCR_LANGS", "OCR_MIN_CONF", "OCR_MAX_MB", "OCR_LABELS", "OCR_NIPT",
    "ocrOk", "ocrExtOf", "ocrSha", "ocrDupOf", "ocrLoadScript", "ocrTess", "ocrPdf",
    "ocrTessImage", "ocrImgToCanvas", "ocrReadPdf", "ocrReadImageCanvas", "ocrGray", "ocrStretch",
    "ocrOtsu", "ocrBin", "ocrDeskewAngle", "ocrRotate", "ocrScoreText", "ocrScoreLine", "ocrParse",
    "ocrItemsCol", "ocrIbanOk", "ocrDate", "ocrNum0", "ocrNums", "ocrMoneyAt", "ocrCur",
    "ocrHandle", "ocrReset", "ocrStage", "ocrLog", "ocrProg", "ocrProgStep", "ocrRunNow",
    "ocrReadBack", "ocrReadHtml", "ocrFindLine", "ocrRetry", "ocrDropFile", "ocrFields",
    "ocrCommit", "ocrSave", "ocrLocalHit", "ocrCloud",
]
EXPS_ANCHOR = "fiskTokenFor, fiskFileName };"

# dy testet e simulimit që fshihen (zëvendësohen nga .build/tests18.mjs)
OLD_TESTS = """await t('OCR pipeline → dokument me gjurmë ekstraktimi', async () => {
  set('c1', 'all'); M.pickSample('s1'); M.runOCR();
  return 'ok: pipeline nisur (async); hapi i së njëjtës testohet me saveOCR';
});
await t('saveOCR → regjistron ose hap përjashtim sipas autonomisë', async () => {
  set('c1', 'all'); M.pickSample('s2'); M.runOCR(); await sleep(3100); M.S.autonomy = 2;
  const o = { f_kind: 'purchase', f_name: 'Alba-Food sh.p.k.', f_nipt: 'K11524002R', f_num: '4471/2026', f_date: '2026-11-24', f_wo: '34790', f_vat: '6958', f_tot: '41748', f_act: 'a2', f_wh: 'w3' };
  for (const [k, v] of Object.entries(o)) document.getElementById(k).value = v;
  const n0 = S.docs.length; M.saveOCR(false);
  if (S.docs.length !== n0 + 1) throw new Error('dokumenti nuk u shtua');
  const d = S.docs[0]; if (d.status !== 'review') throw new Error('duhej të shkonte në radhë (confidence < 0.97)');
  if (!d.extraction || !d.extraction.prompt_version) throw new Error('mungon extraction_run');
  return 'ok: confidence 88% → radhë përjashtimesh + gjurmë modeli';
});
"""
OLD_TESTS_NEW = """/* simulimi i OCR (mostra + runOCR/saveOCR) u hoq: skanimi real testohet te
   §18 (blloku i splicuar nga .build/tests18.mjs), mbi tekstin që pdf.js lexoi
   realisht nga PDF-ja e prodhuar nga aplikacioni. */
"""

# --- gjërat që duhen parë në faqe pasi të jetë aplikuar -----------------------
SENTINELS = [
    ("bledku §16", "§16 · SKANIMI I DOKUMENTEVE", 1),
    ("hartë e motorëve", "const OCR_SRC = {", 1),
    ("shtigjet e asetete", "'./assets/ocr/tesseract.min.js'", 1),
    ("direktorja e modeleve", "const OCR_DIR = OCR_SRC.eng.slice(0, OCR_SRC.eng.lastIndexOf('/'))", 1),
    ("hyrja e skedarit", "function ocrHandle(file)", 1),
    ("leximi i PDF-së", "async function ocrReadPdf(", 1),
    ("OCR i fotos", "async function ocrTessImage(", 1),
    ("përgatitja e fotos", "function ocrOtsu(", 1),
    ("nxjerrja e fushave", "function ocrParse(text, meta)", 1),
    ("artikuj kolonë", "function ocrItemsCol(", 1),
    ("verifikimi IBAN", "function ocrIbanOk(", 1),
    ("regjistrimi", "function ocrCommit(auto, raw)", 1),
    ("rruga cloud", "async function ocrCloud()", 1),
    ("thirrja e funksionit", "sbCall('ocr-extract'", 1),
    ("ngarkesa tesseract", "ocrLoadScript(OCR_SRC.tess)", 1),
    ("ngarkesa pdf.js", "ocrLoadScript(OCR_SRC.pdf)", 1),
    ("pamja", "function vOCR()", 1),
    ("referenca e RENDERERS", "ocr:vOCR", 1),
    ("Ctrl+V", "document.addEventListener('paste'", 1),
    ("CSS i drop-zone", ".ocr-drop.over", 1),
    ("butoni i madh Lexo", 'id="ocrGo"', 1),
    ("shiriti i progresit", 'id="ocrbar"', 1),
    ("bledhu i progresit", ".ocr-bar{", 1),
    ("«Ç'u lexua»", 'class="ocr-read"', 1),
    ("etiketa e anës", VIEW_NEW, 1),
    ("«Hollësi teknike» e palidhur", 'class="ocr-tech"', 1),
    ("CSS i kartelës teknike", ".ocr-tech{", 1),
    ("rregulli mbrojtës i mbylljes", "details.ocr-tech:not([open]) > :not(summary){display:none !important}", 1),
]
# gjërat që nuk duhet të ketë MËS në faqe
NEGATIVES = [
    ("bledku i simulimit", START),
    ("mostra", "const SAMPLES="),
    ("përzgjedhja e mostrës", "function pickSample"),
    ("pipeline i rremë", "function runOCR"),
    ("ruajtja e mostrës", "function saveOCR"),
    ("ngarkesë mostre", "Duke ngarkuar mostrën"),
    ("state i vjetër", "let ocr={step"),
    ("rutë e vjetër", "OCR_ASSET"),
    ("hyrje e dukshme skedari", 'id="ocrFile" accept="image/*,application/pdf" class="small"'),
]


def counts(hay, needle):
    return hay.count(needle)


def verify(app, tests):
    """Kthen listën e problemeve (bosh = gjendja është ajo që duam)."""
    bad = []
    for name, needle, n in SENTINELS:
        c = counts(app, needle)
        if c != n:
            bad.append("sentinela „%s”: %d goditje, duheshin %d (%s)" % (name, c, n, needle[:44]))
    for name, needle in NEGATIVES:
        c = counts(app, needle)
        if c:
            bad.append("nuk duhet të ekzistojë „%s”: %d goditje (%s)" % (name, c, needle[:44]))
    # §16 nuk guxon të thërrasë rrjet: asnjë URL në bledkun e motorëve
    i, j = app.find("§16 · SKANIMI I DOKUMENTEVE"), app.find(END)
    if 0 <= i < j:
        seg = app[i:j]
        urls = re.findall(r'https?://[^\s"\')]+', seg)
        if urls:
            bad.append("§16 ka %d URL të jashtme: %s" % (len(urls), ', '.join(sorted(set(urls))[:3])))
        if 'SAMPLES' in seg:
            bad.append("§16 i referohet SAMPLES")
    # motorët duhet të jenë në disk me përmasa reale
    for f, minsz in [("tesseract.min.js", 60000), ("tesseract.worker.min.js", 100000),
                     ("tesseract-core-simd-lstm.wasm.js", 3000000), ("eng.traineddata.gz", 2000000),
                     ("sqi.traineddata.gz", 800000), ("pdf.min.js", 300000), ("pdf.worker.min.js", 1000000),
                     ("PROVENANCE.txt", 800)]:
        p = ROOT / 'assets/ocr' / f
        if not p.exists():
            bad.append("mungon assets/ocr/" + f)
        elif p.stat().st_size < minsz:
            bad.append("assets/ocr/%s: %d bait, duhen ≥ %d" % (f, p.stat().st_size, minsz))
    # testi i faqes: pa SAMPLES te EXPORTS, me simbolet e reja, pa thirrje të simulimit
    ex = re.search(r'export \{([^}]*)\}', tests)
    ex_names = set(x.strip() for x in (ex.group(1) if ex else '').replace('\n', ' ').split(','))
    if 'SAMPLES' in ex_names:
        bad.append("tests: SAMPLES është ende te EXPORTS")
    miss = [n for n in NEW_EXPORTS if n not in ex_names]
    if miss:
        bad.append("tests: EXPORTS pa %d simbole: %s" % (len(miss), ', '.join(miss[:6])))
    declared = set(re.findall(r'(?:async\s+)?function\s+([A-Za-z_$][\w$]*)', app))
    declared |= set(re.findall(r'\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)', app))
    for m in re.finditer(r'\b(?:const|let|var)\s+([^;{}]{0,600})', app):
        for part in m.group(1).split(','):
            mm = re.match(r'\s*([A-Za-z_$][\w$]*)\s*=', part)
            if mm:
                declared.add(mm.group(1))
    undeclared = [n for n in sorted(ex_names) if n and n not in declared]
    if undeclared:
        bad.append("tests: EXPORTS ka %d emra që s'deklarohen më në faqe: %s" % (len(undeclared), ', '.join(undeclared[:8])))
    for call in ('M.pickSample(', 'M.runOCR(', 'M.saveOCR('):
        if call in tests:
            bad.append("tests: thërret ende " + call[:-1])
    if "tests18.mjs" not in (pathlib.Path(__file__).with_name('splice-tests.py').read_text(encoding='utf-8')):
        bad.append("splice-tests.py: tests18.mjs s'është në listën e blloqeve")
    return bad


def apply_patches():
    app = HTML.read_text(encoding='utf-8')
    tests = TEST.read_text(encoding='utf-8')
    mod = MOD.read_text(encoding='utf-8').rstrip('\n')
    changed = []

    # 1) zëvendëso simulimin me §16 (në të njëjtin vend, me të njëjtin stil).
    #    Me --force rishkruhet blloku ekzistues i §16 (p.sh. kur ndryshon .build/ocr.js).
    if "--force" in sys.argv and "§16 · SKANIMI I DOKUMENTEVE" in app:
        i = app.find("/* ==== §16 · SKANIMI I DOKUMENTEVE")
        j = app.find(END)
        if not (0 <= i < j):
            sys.exit("SPËRMA --force: kufijtë e §16 s'u gjetën (i=%d j=%d)" % (i, j))
        app = app[:i] + mod + "\n\n" + app[j:]
        changed.append("§16 u rishkrua nga .build/ocr.js (%d kark)" % len(mod))
    elif "§16 · SKANIMI I DOKUMENTEVE" in app:
        pass                                     # tashmë i instaluar
    else:
        i, j = app.find(START), app.find(END)
        if not (0 < i < j):
            sys.exit("SPËRMA: ankoret e bledkut të simulimit s'u gjetën (i=%d j=%d)" % (i, j))
        removed = app[i:j]
        if "function saveOCR" not in removed or "const SAMPLES=" not in removed:
            sys.exit("SPËRMA: bledku që do fshihet s'përmban SAMPLES+saveOCR (%d kark) — ndrysho anchorët" % len(removed))
        app = app[:i] + mod + "\n\n" + app[j:]
        changed.append("§16: %d kark simulimi → %d kark logjikë reale" % (len(removed), len(mod)))

    # 2) CSS i drop-zone-it / progresit / «Ç'u lexua» — rregull sipas rregulli
    missing = [ln for ln in CSS_RULES.split("\n") if ln.strip() and ln.rstrip("\n") not in app]
    if missing:
        if counts(app, CSS_ANCHOR) != 1:
            sys.exit("SPËRMA: anchori i CSS s'është unik (%d)" % counts(app, CSS_ANCHOR))
        app = app.replace(CSS_ANCHOR, CSS_ANCHOR + "\n".join(missing).rstrip() + "\n", 1)
        changed.append("CSS: +%d rregulla (drop-zone · buton i madh · progres · «Ç'u lexua»)" % len(missing))

    # 3) etiketa e anës (nuk është më „OCR” si motor i brendshëm, është skanim)
    if counts(app, VIEW_OLD) == 1:
        app = app.replace(VIEW_OLD, VIEW_NEW, 1)
        changed.append("nav: „Skanim OCR” → „Skanim & hyrje”")

    # 4) testi i faqes: hiq SAMPLES, shto simbolet, hiq testet e simulimit
    for dead in (", SAMPLES,", ", syncCIS, runOCR, pickSample, saveOCR,", ", mob, ocr, inboxFilter"):
        if dead in tests:
            keep = {", syncCIS, runOCR, pickSample, saveOCR,": ", syncCIS,",
                    ", mob, ocr, inboxFilter": ", mob, inboxFilter"}   # `mob`/`inboxFilter` jetojnë; `ocr` (state i vjetër) jo
            tests = tests.replace(dead, keep.get(dead, ","), 1)
            changed.append("tests: EXPORTS − %s" % dead.strip(','))
    # simbolet e §16 që testi duhet t'i sjellë në scope — idempotent (shto vetëm ato që mungojnë)
    mm = re.search(r'(const EXPORTS = `)([^`]*)(`)', tests)
    if not mm:
        sys.exit("SPËRMA: const EXPORTS s'u gjet në tests/proto-test.mjs")
    body = mm.group(2)
    miss = [x for x in NEW_EXPORTS
            if not re.search(r'(?<![A-Za-z0-9_$])' + re.escape(x) + r'(?![A-Za-z0-9_$])', body)]
    if miss:
        nb = re.sub(r'\s*\};\s*$', '', body.rstrip())
        nb = nb + ", " + ", ".join(miss) + " };\n"
        tests = tests[:mm.start(2)] + nb + tests[mm.end(2):]
        changed.append("tests: EXPORTS + %d simbole të §16 (%s)" % (len(miss), ", ".join(miss[:6])))
    if OLD_TESTS in tests:
        tests = tests.replace(OLD_TESTS, OLD_TESTS_NEW, 1)
        changed.append("tests: 2 testet e simulimit u zëvendësuan me shënim")
    elif any(c in tests for c in ('M.pickSample(', 'M.runOCR(', 'M.saveOCR(')):
        sys.exit("SPËRMA: testet e simulimit s'u gjetën si bllok i plotë, por thirren ende")

    bad = verify(app, tests)
    if bad:
        print("SPËRMA — gjendja pas ndryshimeve nuk është ajo e pritura:")
        for b in bad:
            print("  ✗ " + b)
        sys.exit(2)
    HTML.write_text(app, encoding='utf-8')
    TEST.write_text(tests, encoding='utf-8')
    return changed


def main():
    app = HTML.read_text(encoding='utf-8')
    tests = TEST.read_text(encoding='utf-8')
    if '--check' in sys.argv:
        bad = verify(app, tests)
        print("SEKSIONI §16 · %s" % ('/' + str(len(app)) + ' kark faqe'))
        for name, needle, n in SENTINELS:
            print("  %s %-24s %d" % ('✓' if counts(app, needle) == n else '✗', name, counts(app, needle)))
        for name, needle in NEGATIVES:
            c = counts(app, needle)
            print("  %s %-24s %d goditje" % ('✓' if c == 0 else '✗', 'pa ' + name, c))
        if bad:
            print("\nPROBLEME (%d):" % len(bad))
            for b in bad:
                print("  ✗ " + b)
            sys.exit(1)
        eng = [f for f in (ROOT / 'assets/ocr').glob('*')] if (ROOT / 'assets/ocr').exists() else []
        prov = any(f.name == 'PROVENANCE.txt' for f in eng)
        print("\nGjendja përputhet: skanim real, 0 mostra, %d/7 motorë lokalë (%s)." %
              (len([f for f in eng if f.name.endswith(('.js', '.gz'))]), 'PROVENANCE.txt i dokumentuar (sha256 + lejet)' if prov else 'pa PROVENANCE.txt'))
        return
    changed = apply_patches()
    print("install-ocr: " + ("; ".join(changed) if changed else "asnjë ndryshim i nevojshëm (§16 është tashmë brenda)"))
    app = HTML.read_text(encoding='utf-8')
    print("index.html: %d kark · %d rreshta · verifikim pas-shkrimi: OK" %
          (len(app), app.count('\n') + 1))


main()
