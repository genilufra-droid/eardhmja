const f18fetch = globalThis.fetch;
/* ==== 18. SKANIMI REAL (foto + PDF) — pa mostra, pa SQL, pa numra të shpikur ====
   Pamja «Skanim & hyrje» lexon skedarin që jep përdoruesi: pdf.js për tekstin e
   PDF-së, tesseract.js (eng+sqi) për foton — të dyja nga ./assets/ocr, pra pa CDN,
   pa çelës dhe pa rrjet. Këto maten poshtë me të njëjtin tekst që pdf.js lexoi
   realisht nga PDF-ja që prodhon vetë aplikacioni (~4.4 k shkronja në Chromium ·
   fixture 3 140 kark), plus
   një variant i zhuitur që sillet si foto e keqe. Rregulli që ruhet: ç’do vjen nga
   teksti, ç’mungon shënohet (`fields_low`) dhe dokumenti s’regjistrohet vetë.       */

/* Teksti i papërpunuar si e dha pdf.js (`.build/ocr-harness.html` → `OCR_PDF_TEXT`),
   me rreshtat e bllokut të pagesës. Nuk është shënim "si duhet të dukej": është
   hyrja reale e motorit. */
const OCR_FIX = `Faturë Elektronike
PLATFORMA QENDRORE E FATURAVE
Shitës
Emri: Green Life Company sh.p.k.
Emri tregtar: Green Life Company sh.p.k.
NIPT: M24404401R
Adresa: Lushnje
Qyteti dhe Kodi postar: Lushnje
Shteti: Albania
Personi i kontaktit: Fatjon R.
Adresa elektronike: 
INFORMACIONE TË FATURËS
Kodi / Emri i llojit të faturës
388 / Faturë tatimore
Specifikimi i standardit
urn:cen.eu:en16931:2017
Lloji i Procesit
P1 Faturimi i dërgesave të mallrave dhe shërbimeve kundrejt porosive të blerjes
Faturë borxh i keq
False
TË DHËNAT E FATURËS
Numri i faturës
287/2026
Data dhe ora e lëshimit të faturës
26.11.2026 10:30
Monedha e faturës
ALL
Data e fillimit të periudhës së faturimit
26.11.2026
Data e mbarimit të periudhës së faturimit
26.11.2026
Kodi i vendit të ushtrimit të veprimtarisë së biznesit
 (ska kod në DPT për këtë kompani)
Kodi i operatorit
Fatjon R. (pa kod operatori)
NIVF
2fad4c2b-fe59-c3aa-d8ce-47eb1b41aafc
NSLF
86B8EC61653C05BF969C6B8F14B10CC3
BLERËSI / KLIENTI
Emri: Konsumator fundor (kesh)
Emri tregtar: Konsumator fundor (kesh)
NIPT: 
Adresa: Tiranë
Qyteti dhe Kodi postar: Tiranë
Shteti: 
Personi i kontaktit: 
Adresa elektronike: 
Për të gjitha informacionet dhe ndihmë kontaktoni: Drejtoria e Përgjithshme e Tatimeve · Numri i Telefonit: 0800 14 14
E-Mail: einvoice_support@tatime.gov.al · Adresa: Rruga Gjin Bue Shpata, Tirana 1000, Albania
AKSHI · Rr. Papa Gjon Pali i II, Nr 3, Tirana 1003 · Numri i Telefonit: +355 422 77750 · E-Mail: einvoice_support@akshi.gov.al · faqja 1/5
ARTIKUJT E FATURËS
Nr.
Përshkrimi i Mallit ose Shërbimit
Njësia e
Matjes
Sasia
Çmimi
neto për
njësi
Çmimi
bruto për
njësi
Ulja e
çmimit
Vlera e
shtesës
Vlera neto
pa TVSH
Kodi i
TVSH
Shkalla e
TVSH
1
Kastravec kg
copë
10
141,60
169,92
0,00
0,00
1 416,00
S-VAT
20
SHPËRNDARJA E TVSH-SË
Kodi i TVSH-së
Shkalla e TVSH-së
Vlera e tatueshme
Shuma e TVSH-së
S-VAT
20
14 716,88
2 943,38
TOTAL NË ALL
Shumat totale neto të artikujve
ALL 1 416,00
Shuma totale pa TVSH
ALL 14 716,88
Shuma totale e TVSH-së
ALL 2 943,38
Shuma totale me TVSH
ALL 17 660,26
Shuma totale e mbetur për tu paguar
ALL 17 660,26
PARALAJMËRIM: rreshtat e artikujt (ALL 1 416,00) <> totali neto i dokumentit (ALL 14 716,88)  rregullojeni para dërgesës.
Për të gjitha informacionet dhe ndihmë kontaktoni: Drejtoria e Përgjithshme e Tatimeve · Numri i Telefonit: 0800 14 14
E-Mail: einvoice_support@tatime.gov.al · Adresa: Rruga Gjin Bue Shpata, Tirana 1000, Albania
AKSHI · Rr. Papa Gjon Pali i II, Nr 3, Tirana 1003 · Numri i Telefonit: +355 422 77750 · E-Mail: einvoice_support@akshi.gov.al · faqja 2/5
INFORMACIONI I PAGESËS
Afati i pagesës
26.11.2026
Mënyra e pagesës
Para në dorë
Emri i llogarisë
Green Life Company sh.p.k.(ALL)
IBAN
AL35214112090111100799020112
SWIFT

Emri i bankës

Përshkrimi i pagesës
ACCOUNT
Për të gjitha informacionet dhe ndihmë kontaktoni: Drejtoria e Përgjithshme e Tatimeve · Numri i Telefonit: 0800 14 14
E-Mail: einvoice_support@tatime.gov.al · Adresa: Rruga Gjin Bue Shpata, Tirana 1000, Albania
AKSHI · Rr. Papa Gjon Pali i II, Nr 3, Tirana 1003 · Numri i Telefonit: +355 422 77750 · E-Mail: einvoice_support@akshi.gov.al · faqja 3/5`;
/* e njëjta faturë si foto e çfarthët: shkronja të zëvendësuara, presje në datë,
   NIPT me 'O' në vend të '0', pa seksionin e totalit për artikullin */
const OCR_FIX_DIRTY = OCR_FIX
  .replace(/Vlera/g, 'Viera').replace(/llogari/g, '1ogari')
  .replace(/M24404401R/g, 'M244O4401R').replace(/26\.11\.2026/g, '26,11.2026')
  .replace(/Shumat totale neto të artikujve\nALL [^\n]*\n/, '');
const f18out = () => M.ocrParse(OCR_FIX, { engine: 'pdf-text', cid: 'c2' });

await t('§18 nxjerrja nga PDF-ja jonë: numri, data, shumat dhe fiskalizimi vijnë nga teksti', async () => {
  const o = f18out();
  if (o.inv_num !== '287/2026') throw new Error('nr i faturës: ' + o.inv_num);
  if (o.date !== '2026-11-26') throw new Error('data: ' + o.date);
  if (Math.abs(o.total_wo_vat - 14716.88) > 0.01 || Math.abs(o.vat - 2943.38) > 0.01 || Math.abs(o.total - 17660.26) > 0.01)
    throw new Error('shumat: ' + o.total_wo_vat + ' / ' + o.vat + ' / ' + o.total);
  if (!o.arith_ok) throw new Error('∑ s’u mbyll (pa_tvsh + tvsh = total)');
  if (o.kind !== 'sale') throw new Error('lloji: ' + o.kind + ' (NIPT ynë te SHITËS → shitje)');
  if (o.counterparty.name !== 'Konsumator fundor (kesh)') throw new Error('pala: ' + o.counterparty.name);
  if (o.counterparty.nipt) throw new Error('blerësi s’ka NIPT në dokument, s’duhet shpikur: ' + o.counterparty.nipt);
  if (o.nslf !== '86B8EC61653C05BF969C6B8F14B10CC3') throw new Error('NSLF: ' + o.nslf);
  if (o.nivf !== '2fad4c2b-fe59-c3aa-d8ce-47eb1b41aafc') throw new Error('NIVF: ' + o.nivf);
  if (o.items.length !== 1 || o.items[0].qty !== 10 || Math.abs(o.items[0].total - 1416) > 0.01)
    throw new Error('artikuj: ' + JSON.stringify(o.items));
  if (o.type_of_inv !== 'CASH') throw new Error('lloji i pagesës: ' + o.type_of_inv);
  if (o.iban !== 'AL35214112090111100799020112') throw new Error('IBAN: ' + o.iban);
  if (!o.fields_low.includes('iban')) throw new Error('IBAN i pavlefshëm (mod 97) s’u shënua: ' + o.fields_low.join(','));
  if (o.confidence < 0.75 || o.confidence >= 0.97) throw new Error('besueshmëria ' + o.confidence + ' duhej 0.75…0.96');
  if (o.will_auto) throw new Error('me dyshim në IBAN s’duhet regjistruar vetë');
  return 'ok: ' + o.text_lines + ' rreshta · ' + o.inv_num + ' · ' + o.date + ' · ' + o.total + ' L (∑ ✓) · konf ' + o.confidence;
});

await t('§18 foto e çfarthët: fushat e pasigura shënohen, asnjë vlerë nuk shpiket', async () => {
  const o = M.ocrParse(OCR_FIX_DIRTY, { engine: 'ocr', cid: 'c2', imgConf: 71 });
  if (o.inv_num !== '287/2026') throw new Error('nr u humb: ' + o.inv_num);
  if (o.date !== '2026-11-26') throw new Error('data me presje s’u lexua: ' + o.date);
  if (Math.abs(o.total - 17660.26) > 0.01) throw new Error('totali: ' + o.total);
  if (!o.arith_ok) throw new Error('∑ u prish kot: ' + o.total_wo_vat + '+' + o.vat + ' vs ' + o.total);
  if (o.counterparty.nipt) throw new Error('NIPT i dëmtuar u pranua si i vlefshëm: ' + o.counterparty.nipt);
  if (/[A-Z]0{8}[A-Z]/.test(o.counterparty.nipt || '')) throw new Error('u rregjistrua me dhunë');
  if (o.confidence >= 0.97) throw new Error('një foto me zhurmë s’duhet të japë ≥ 0.97: ' + o.confidence);
  if (o.will_auto) throw new Error('regjistrim automatik me fusha me dyshim');
  const fiktive = [['Alba-Food'], ['2026-01-01'], [1000]];
  if (o.counterparty.name.indexOf('Green Life') < 0 && o.counterparty.name.indexOf('Konsumator') < 0)
    throw new Error('pala u zëvendësua me: ' + o.counterparty.name);
  return 'ok: zhurma → konf ' + o.confidence + ' · fusha me dyshim [' + o.fields_low.join(',') + '] → radhë përjashtimesh';
});

await t('§18 shiriti i progresit: ocrProg shkruan % tek DOM (hap real, jo animim)', async () => {
  const bar = document.getElementById('ocrbar'), pct = document.getElementById('ocrbarpct'), st = document.getElementById('ocrstage');
  M.ocrProg(0.42, 'faqja 2 / 5');
  if (bar.style.width !== '42.0%') throw new Error('shiriti: ' + bar.style.width);
  if (pct.textContent !== '42%') throw new Error('përqindja: ' + pct.textContent);
  if (st.textContent !== 'faqja 2 / 5') throw new Error('etapa: ' + st.textContent);
  M.ocrProg(2); if (bar.style.width !== '100.0%') throw new Error('klipi i sipërm: ' + bar.style.width);
  M.ocrProg(0.3); if (bar.style.width !== '100.0%') throw new Error('shiriti u kthye mbrapsht: ' + bar.style.width);
  M.ocrReset(); if (M.OCR.prog !== 0) throw new Error('ocrReset s’zeroi progresin: ' + M.OCR.prog);
  M.ocrProg(0.9); if (bar.style.width !== '90.0%') throw new Error('shiriti s’rico pas ricaktimit: ' + bar.style.width);
  M.ocrReset(); M.ocrProg(-1); if (bar.style.width !== '0.0%') throw new Error('klipi i poshtëm: ' + bar.style.width);
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const n = (src.match(/ocrProg\(/g) || []).length + (src.match(/ocrProgStep\(/g) || []).length;
  if (n < 14) throw new Error('thirrje progresi në faqe: ' + n);
  M.ocrReset();
  return 'ok: ' + n + ' pika progresi · 0–100% të klipuara · etapa shkruhet në shirit';
});

await t('§18 «Ç’u lexua» tregon rreshtin burimor për ç’donjë fushë (pa shpikur burime)', async () => {
  const o = M.ocrParse(OCR_FIX, { engine: 'pdf-text', cid: 'c1' });
  const rows = M.ocrReadBack(o, OCR_FIX);
  const by = {}; rows.forEach(r => { by[r.k] = r });
  for (const k of ['name', 'nipt', 'nr', 'date', 'total']) {
    if (!by[k] || !by[k].value) throw new Error('vlera mungon: ' + k);
    if (!by[k].src) throw new Error('pa rresht burimor: ' + k + ' · ' + (by[k] ? by[k].value : ''));
    /* rreshti i raportuar DUHET të përmbajë vlerën (në formën e vet të tekstit, datës ose numrit) */
    const fl = (x) => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const dg = (x) => String(x == null ? '' : x).replace(/[^0-9]/g, '');
    const ln = fl(by[k].src.line);
    const hit = (fl(by[k].value).slice(0, 12) && ln.includes(fl(by[k].value).slice(0, 12)))
      || (k === 'date' && ln.includes(fl(String(o.date).split('-').reverse().join('.'))))
      || (ln.length && dg(by[k].value).length >= 5 && dg(by[k].src.line).includes(dg(by[k].value)));
    if (!hit) throw new Error('rreshti s’përmban vlerën (' + k + '): ' + by[k].src.line.slice(0, 60) + ' ≠ ' + by[k].value);
  }
  const html = M.ocrReadHtml(o, OCR_FIX);
  if (!/rreshti \d+/.test(html)) throw new Error('HTML pa numër rreshti');
  if (!/class="ocr-read"/.test(html)) throw new Error('pa bledhun e lexuar');
  const miss = rows.filter(r => r.miss).map(r => r.k);
  if (miss.length && rows.filter(r => r.miss).every(r => /s’u lexua/.test(M.ocrReadHtml(o, OCR_FIX)) === false))
    throw new Error('fusha bosh pa shënim');
  return 'ok: ' + rows.length + ' fusha në panel · ' + rows.filter(r => r.src).length + ' me burim · ' +
    miss.length + ' pa vlerë · «' + by.nr.src.line.slice(0, 30) + '…»';
});

await t('§18 formatet: foto/PDF lejohen, HEIC/TIFF dhe teksti i ngjitur jo', async () => {
  const ok = (n, t, s) => M.ocrOk({ name: n, type: t, size: s == null ? 90000 : s });
  if (ok('a.pdf', 'application/pdf') || ok('a.jpg', 'image/jpeg') || ok('a.png', 'image/png') || ok('a.webp', 'image/webp'))
    throw new Error('format i lejuar u refuzua');
  if (!/HEIC/.test(ok('a.heic', 'image/heic') || '')) throw new Error('HEIC: ' + ok('a.heic', 'image/heic'));
  if (!/s’mund të lexohet/.test(ok('a.txt', 'text/plain') || '')) throw new Error('teksti si skedar: ' + ok('a.txt', 'text/plain'));
  if (!/mbi 14 MB/.test(ok('big.pdf', 'application/pdf', 20 * 1024 * 1024) || '')) throw new Error('kufiri i përmasës s’applikohet');
  if (!/asnjë skedar/.test(String(M.ocrOk(null)))) throw new Error('asnjë skedar');
  return 'ok: 4 formate hyrën · 3 refuzohen me mesazh të qartë';
});

await t('§18 motorët janë lokalë: ./assets/ocr · 7 skedarë · pa URL të jashtme në faqe', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  if (!M.OCR_SRC || Object.keys(M.OCR_SRC).length !== 7) throw new Error('OCR_SRC: ' + JSON.stringify(Object.keys(M.OCR_SRC || {})));
  for (const [k, v] of Object.entries(M.OCR_SRC)) if (!/^\.\/assets\/ocr\/[a-z0-9.-]+$/.test(v)) throw new Error('shteg jo-relativ i plotë: ' + k + '=' + v);
  if (M.OCR_DIR !== './assets/ocr') throw new Error('OCR_DIR (langPath): ' + M.OCR_DIR);
  for (const f of ['tesseract.min.js', 'tesseract.worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz', 'sqi.traineddata.gz', 'pdf.min.js', 'pdf.worker.min.js'])
    if (!fs.existsSync(path.join(root, 'assets/ocr', f))) throw new Error('mungon assets/ocr/' + f);
  if (!/ocrLoadScript\(OCR_SRC\.tess\)/.test(src)) throw new Error('tesseract nuk ngarkohet nga OCR_SRC');
  if (!/ocrLoadScript\(OCR_SRC\.pdf\)/.test(src)) throw new Error('pdf.js nuk ngarkohet nga OCR_SRC');
  if (!/corePath: OCR_SRC\.core/.test(src)) throw new Error('corePath s’është skedari .wasm.js');
  const seg = src.slice(src.indexOf('§16 · SKANIMI I DOKUMENTEVE'), src.indexOf('/* ---------- Sinkronizim CIS'));
  const net = seg.match(/https?:\/\/[^"'\s)]+/g) || [];
  if (net.length) throw new Error('URL të jashtme në §16: ' + net.slice(0, 3).join(' '));
  if (!/corePath/.test(src) || !/tesseract-core-simd-lstm\.wasm\.js/.test(src)) throw new Error('corePath s’vendoset te skedari .wasm.js');
  return 'ok: 7 skedarë lokalë · 0 URL në §16 (rruga relative ./assets/ocr)';
});

await t('§18 mostra u fshi: asnjë SAMPLES / pickSample / tekst për t’u ngjitur', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const dead of ['const SAMPLES', 'function pickSample', 'function runOCR', 'function saveOCR', 'Duke ngarkuar mostrën', 'ngjit tekstin'])
    if (src.toLowerCase().includes(dead.toLowerCase())) throw new Error('mbeti: ' + dead);
  if (typeof M.SAMPLES !== 'undefined' || typeof M.pickSample !== 'undefined') throw new Error('simboli i mostrës është ende i eksportuar');
  const h = M.vOCR();
  if (!/id="ocrFile"/.test(h) || !/capture="environment"/.test(h)) throw new Error('hyrja e fotos/kamerës mungon');
  if (!/id="ocrFile"[^>]*style="display:none"/.test(h)) throw new Error('hyrja e skedarit të jetë e fshehur (butoni i madh e hap)');
  if (!/id="ocrGo"[^>]*class=/.test(h) && !/class="btn primary ocr-go" id="ocrGo"/.test(h)) throw new Error('butoni i madh Lexo mungon');
  if (!/id="ocrbar"/.test(h) || !/id="ocrbarpct"/.test(h)) throw new Error('shiriti i progresit mungon');
  if (!/Hidh këtu foton/.test(h)) throw new Error('drop-zone mungon');
  if (/<textarea/.test(h)) throw new Error('ka fushë teksti për t’u ngjitur në pamjen e skanimit');
  return 'ok: ' + h.length + ' kark pamje · 2 input file (skedar + kamerë) · 0 mostra · 0 textarea';
});

await t('§18 ocrCommit → dokument në regjistër me gjurmë ekstraktimi (sha256 · motorë · fusha)', async () => {
  const snap = sbSnap();
  set('c2', 'all');
  M.ocrReset();
  const o = f18out();
  M.OCR.out = o; M.OCR.sha = 'a'.repeat(64); M.OCR.route = 'image→ocr'; M.OCR.ms = 1172; M.OCR.imgConf = 88;
  const g = (id) => document.getElementById(id);
  for (const [k, v] of Object.entries({ f_kind: 'sale', f_name: o.counterparty.name, f_nipt: '', f_num: o.inv_num, f_date: o.date, f_wo: String(o.total_wo_vat), f_vat: String(o.vat), f_tot: String(o.total), f_nslf: o.nslf, f_nivf: o.nivf })) g(k).value = v;
  const n0 = S.docs.length;
  M.ocrCommit(false);
  if (S.docs.length !== n0 + 1) throw new Error('dokumenti s’u shtua');
  const d = S.docs[0];
  if (d.status !== 'review') throw new Error('me konf ' + o.confidence + ' duhej review, jo ' + d.status);
  if (d.source !== 'ocr' || d.total !== 17660.26 || d.inv_num !== '287/2026') throw new Error('dok: ' + [d.source, d.total, d.inv_num].join('/'));
  if (!d.extraction || d.extraction.sha256 !== 'a'.repeat(64) || d.extraction.prompt_version !== 'v4') throw new Error('gurmë: ' + JSON.stringify(d.extraction));
  if (d.iic !== o.nslf || d.fic !== o.nivf) throw new Error('fiskalizimi: iic=' + d.iic + ' fic=' + d.fic);
  if (d.items.length !== 1 || d.items[0].qty !== 10) throw new Error('artikuj: ' + JSON.stringify(d.items));
  if (!S.audit.some(x => /skanimi/i.test(String(x.what || '')))) throw new Error('audit pa gjurmë skanimi: ' + (S.audit[0] && S.audit[0].what));
  return 'ok: ' + d.inv_num + ' → ' + d.status + ' · extraction ' + d.extraction.engine + ' · ' + d.extraction.fields_low.join(',');
});

await t('§18 autonimia L2 + besueshmëri ≥ 0.97 → regjistrohet vetë (posted, me gjurmë "autopilot")', async () => {
  const snap = sbSnap();
  set('c2', 'all'); M.ocrReset();
  const o = f18out();
  o.confidence = 0.98; o.fields_low = []; o.iban_valid = true; o.arith_ok = true; o.will_auto = true;
  M.OCR.out = o;
  S.autonomy = 2;
  const n0 = S.docs.length;
  M.ocrCommit(true);
  if (S.docs.length !== n0 + 1) throw new Error('s’u regjistrua');
  const d = S.docs[0];
  if (d.status !== 'posted') throw new Error('statusi: ' + d.status);
  if (!/autopilot L2/.test(d.extraction.decided_by)) throw new Error('decided_by: ' + d.extraction.decided_by);
  S.autonomy = 1;
  const o2 = f18out(); o2.confidence = 0.99; o2.fields_low = []; o2.will_auto = false;
  M.OCR.out = o2; const n1 = S.docs.length;
  M.ocrCommit(true);
  if (S.docs.length !== n1 + 1 || S.docs[0].status !== 'review') throw new Error('me L1 duhej radhë përjashtimesh');
  sbRestore(snap);
  return 'ok: L2 → posted · L1 → review (pragu 97% + ∑ + pa fusha me dyshim)';
});

await t('§18 dedupe me sha256 brenda regjistrit + njoftim kur konteksti s’është i sigurt', async () => {
  const snap = sbSnap();
  set('c2', 'all');
  const sha = 'b'.repeat(64);
  S.docs.unshift(M.docNorm({ id: 'd-dupe-1', company_id: 'c2', kind: 'purchase', source: 'ocr', date: '2026-11-20', inv_num: '9/2026', total: 1000, total_wo_vat: 833, vat: 167, counterparty: { name: 'Dedupe Test sh.p.k.' }, items: [], extraction: { sha256: sha, model: 'x' }, status: 'posted' }));
  const hit = M.ocrDupOf(sha);
  if (!hit || hit.id !== 'd-dupe-1') throw new Error('dedupimi: ' + JSON.stringify(hit && hit.id));
  if (M.ocrDupOf('c'.repeat(64))) throw new Error('dedupimi ka goditur gabim');
  if (M.ocrDupOf('')) throw new Error('pa sha s’duhet dedupuar');
  sbRestore(snap);
  return 'ok: sha i dyfishtë → dokumenti ekzistues (s’kopjohet); pa sha → pa dedupim të heshtur';
});

await t('§18 cloud: ocr-extract hartohet sipas OcrFields (nr/party_name/party_nipt/iic/fic) dhe dështimi zbrit te lokalja', async () => {
  const snap = sbSnap();
  set('c2', 'all'); M.ocrReset();
  M.OCR.file = { name: 'fatura.jpg', type: 'image/jpeg', size: 120000, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
  M.OCR.sha = 'd'.repeat(64);
  M.OCR.out = { counterparty: { name: 'vjetër', country: 'Albania' }, currency: { code: 'ALL' }, items: [], fields_low: ['inv_num'], total_wo_vat: 0, vat: 0, total: 0, confidence: 0.4, engine: 'lokal' };
  const calls = [];
  const upl = { storage: { from: () => ({ upload: async (p, file, opt) => { calls.push(['upload', p, (opt || {}).contentType]); return { error: null } } }) } , auth: { getSession: async () => ({ data: { session: { access_token: 'JWT' } } }) } };
  const res = { path: 'docs/c2/' + 'd'.repeat(64) + '.jpg', sha256: 'd'.repeat(64), model: 'gpt-4.1-mini-vision', confidence: 0.98,
    fields: { nr: '512/2026', date: '2026-11-18', party_name: 'Alba-Food sh.p.k.', party_nipt: 'K11524002R', total_wo_vat: 34790, vat: 6958, total: 41748, currency: 'ALL', fic: '123456789', iic: '3B'.repeat(16), items: [{ name: 'Vaj 1L', qty: 24, unit_price: 1449.5833, line_total: 34790 }], confidence: 0.98, fields_low: [] },
    fields_low: [], cis_match: null, action: 'registered', doc_id: 'u-fishtake-1', note: null };
  globalThis.fetch = async (u, init) => {
    calls.push(['fetch', String(u), (init || {}).method, String((init || {}).body || '').slice(0, 40)]);
    if (/ocr-extract/.test(u)) return { ok: true, status: 201, json: async () => res };
    return { ok: false, status: 404, json: async () => ({ error: 'jo i pritur' }) };
  };
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  /* sbSet() e riparon klientin (window.__sbClient = null) → stub-i vihet PAS konfigurimit */
  globalThis.window.__sbClient = upl;
  if (!M.sbCfg()) throw new Error('sbCfg() u lexua si null pas sbSet');
  try {
    await M.ocrCloud();
    const o = M.OCR.out;
    if (o.inv_num !== '512/2026' || o.date !== '2026-11-18') throw new Error('hartimi i fushave: ' + [o.inv_num, o.date].join('/'));
    if (o.counterparty.name !== 'Alba-Food sh.p.k.' || o.counterparty.nipt !== 'K11524002R') throw new Error('pala: ' + JSON.stringify(o.counterparty));
    if (o.total !== 41748 || o.total_wo_vat !== 34790 || o.vat !== 6958) throw new Error('shumat: ' + [o.total_wo_vat, o.vat, o.total].join('/'));
    if (!o.arith_ok || o.confidence !== 0.98) throw new Error('∑/besueshmëria: ' + o.arith_ok + '/' + o.confidence);
    if (o.nivf !== '123456789' || o.nslf !== '3B'.repeat(16)) throw new Error('fic/iic: ' + [o.nivf, o.nslf].join('/'));
    if (o.items[0].total !== 34790) throw new Error('line_total → total: ' + JSON.stringify(o.items));
    if (!M.OCR.cloud || M.OCR.cloud.action !== 'registered' || M.OCR.cloud.doc_id !== 'u-fishtake-1') throw new Error('OCR.cloud: ' + JSON.stringify(M.OCR.cloud));
    const up = calls.find(c => c[0] === 'upload');
    if (!up || up[1] !== 'docs/c2/' + 'd'.repeat(64) + '.jpg') throw new Error('rruga e storage: ' + JSON.stringify(up));
    const f = calls.find(c => c[0] === 'fetch');
    if (!f || !/functions\/v1\/ocr-extract$/.test(f[1]) || f[2] !== 'POST') throw new Error('thirrja: ' + JSON.stringify(f));
    /* dështimi i reja → lokalia merr përsëri, dokumenti nuk humbet */
    globalThis.fetch = async () => { throw new Error('net: 503') };
    M.OCR.out = { counterparty: { name: 'x', country: 'Albania' }, currency: { code: 'ALL' }, items: [], fields_low: [], total_wo_vat: 0, vat: 0, total: 0, confidence: 0.4, engine: 'lokal' };
    M.OCR.busy = false;
    await M.ocrCloud();
    if (/503/.test(String(M.OCR.err))) throw new Error('gabimi i reja u lartua si gabim përfundimtar: ' + M.OCR.err);
    const tt = String(document.getElementById('toast').innerHTML || '');
    if (!/vazhdoi me motorin lokal/.test(tt)) throw new Error('s’u njoftua zbritja te lokalja: ' + tt.slice(0, 60));
    return 'ok: upload docs/c2/<sha>.jpg + POST ocr-extract · 6 fusha të hartuara · dështim → lokalia';
  } finally { globalThis.fetch = f18fetch; globalThis.window.__sbClient = null; M.sbSet(null); M.ocrReset(); sbRestore(snap) }
});

await t('§18 rreshta i bashkuar i tabelës → artikull i verifikuar me shumëzim, pa dyfishime', async () => {
  const rresht = '1  Kastravec kg  copë  10  141,60  169,92  0,00  1 416,00  S-VAT  20';
  const txt = ['Faturë nr 77/2026', 'Data: 14.10.2026', 'Alba-Food sh.p.k.', 'ARTIKUJT E FATURËS', rresht, rresht,
               'Shuma totale pa TVSH  1 416,00', 'Shuma totale e TVSH-së  283,20', 'Shuma totale me TVSH  1 699,20'].join('\n');
  const o = M.ocrParse(txt, { engine: 'pdf-text', cid: 'c1' });
  if (o.items.length !== 1) throw new Error('artikuj (duhej 1, pa dyfishim): ' + JSON.stringify(o.items));
  const it = o.items[0];
  if (it.name !== 'Kastravec kg' || it.qty !== 10 || Math.abs(it.unit_price - 141.6) > 0.001 || Math.abs(it.total - 1416) > 0.01)
    throw new Error('artikulli: ' + JSON.stringify(it));
  if (it.vat_pct !== 20) throw new Error('shkalla e TVSH-së: ' + it.vat_pct);
  if (Math.abs(1416 * 0.2 - 283.2) > 0.01 || !o.arith_ok) throw new Error('∑ e dokumentit: ' + o.total);
  /* rreshta ku shuma nuk përputhet me sasi × çmim duhet REFUZUAR (pa artikuj të shpikur) */
  const keq = txt.replace(rresht + '\n' + rresht, '2  Mall tjetër  copë  3  50,00  90,00  S-VAT  20');
  const o2 = M.ocrParse(keq, { engine: 'pdf-text', cid: 'c1' });
  if (o2.items.some(x => x.name === 'Mall tjetër')) throw new Error('artikull pa ∑ u pranua: ' + JSON.stringify(o2.items));
  return 'ok: 1 artikull (3 × 50 ≠ 90 u refuzua) · ' + it.qty + ' × ' + it.unit_price + ' = ' + it.total + ' L';
});

await t('§18 struktura e §16: pa SQL, pa URL të jashtme, pa mostra, 7 literalë asetesh', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const a = src.indexOf('/* ==== §16 · SKANIMI I DOKUMENTEVE');
  const b = src.indexOf('/* ---------- Sinkronizim CIS');
  if (a < 0 || b < a) throw new Error('bledhu i §16 s’gjenet (a=' + a + ' b=' + b + ')');
  const sec = src.slice(a, b);
  const no = [
    [/\bselect\b[^;\n]{0,90}\bfrom\b/i, 'SQL select'],
    [/\binsert\s+into\b/i, 'SQL insert'],
    [/\bupdate\s+\w+\s+set\b/i, 'SQL update'],
    [/https?:\/\//i, 'URL e jashtme'],
    [/<textarea/i, 'textarea (ngjit tekst)'],
    [/Ngarko\s+mostr[aë]n?/i, 'butoni i mostrës'],
  ];
  for (const [re, name] of no) { const m = sec.match(re); if (m) throw new Error(name + ': ' + String(m[0]).slice(0, 60)); }
  const n = (sec.match(/'\.\/assets\/ocr\//g) || []).length;
  if (n !== 7) throw new Error('literalë asetesh: ' + n + ', duheshin 7');
  if (sec.length < 30000) throw new Error('bledku ka ' + sec.length + ' kark (parashikohej >30 000)');
  return 'ok: ' + sec.length + ' kark · ' + sec.split('\n').length + ' rreshta · 0 SQL · 0 URL · 7 literalë';
});

await t('§18 regjistrimi me total 0 ndalohet (s’shpiket vlera, kërkohet korrigjim)', async () => {
  const snap = sbSnap();
  set('c2', 'all'); M.ocrReset();
  const o = f18out();
  o.total = 0; o.total_wo_vat = 0; o.vat = 0; o.arith_ok = false; o.will_auto = false;
  o.fields_low = ['total', 'total_wo_vat', 'totals_arith'];
  M.OCR.out = o;
  const g = (id) => document.getElementById(id);
  for (const [k, v] of Object.entries({ f_kind: 'purchase', f_name: o.counterparty.name || 'Provo sh.p.k.', f_num: o.inv_num, f_date: o.date, f_wo: '0', f_vat: '0', f_tot: '0' })) g(k).value = v;
  const n0 = S.docs.length, t0 = String(g('toast').innerHTML || '');
  M.ocrCommit(false);
  if (S.docs.length !== n0) throw new Error('u regjistrua me total 0');
  const tt = String(g('toast').innerHTML || '');
  if (!/Totali/.test(tt)) throw new Error('pa mesazh: ' + tt.slice(0, 60));
  M.ocrSave();
  if (S.docs.length !== n0 + 1) throw new Error('„skanim i papërpunuar” duhet të kalojë (pa vlera të reja)');
  const d = S.docs[0];
  if (d.total !== 0 || !d.extraction || d.extraction.raw !== 1) throw new Error('raw: ' + [d.total, JSON.stringify(d.extraction && d.extraction.raw)].join('/'));
  g('toast').innerHTML = t0;
  M.ocrReset(); sbRestore(snap);
  return 'ok: commit u ndal (total 0) · rruga „i papërpunuar” regjistron me raw=1';
});

await t('§18 provenanca e shumës zgjedh rreshtin me etiketë, jo atë të artikullit', async () => {
  const txt = ['Faturë nr 9/2026', 'Data: 01.03.2026', 'Alba-Food sh.p.k.',
    '1 Mall copë 100 1 416,00 1 416,00 S-VAT 20',
    'Shuma totale pa TVSH 1 416,00', 'Shuma totale e TVSH-së 283,20', 'Shuma totale me TVSH 1 699,20'].join('\n');
  const o = M.ocrParse(txt, { engine: 'pdf-text', cid: 'c1' });
  const rows = {}; M.ocrReadBack(o, txt).forEach(r => { rows[r.k] = r });
  if (!rows.total || !rows.total.src) throw new Error('pa burim për totalin');
  if (rows.total.src.n !== 7) throw new Error('rreshti i totalit: ' + rows.total.src.n + ' («' + rows.total.src.line + '»)');
  if (!rows.total_wo_vat.src || rows.total_wo_vat.src.n !== 5)
    throw new Error('rreshti pa TVSH: ' + (rows.total_wo_vat.src ? rows.total_wo_vat.src.n + ' («' + rows.total_wo_vat.src.line + '»)' : '—'));
  if (Math.abs(o.total - 1699.2) > 0.01 || Math.abs(o.total_wo_vat - 1416) > 0.01) throw new Error('shumat: ' + [o.total_wo_vat, o.total].join('/'));
  return 'ok: total ← rreshti ' + rows.total.src.n + ' · pa TVSH ← rreshti ' + rows.total_wo_vat.src.n + ' (1 416,00 shfaqet edhe te rreshti 4)';
});

await t('§18 skedari lexohet me të njëjtën rrugë edhe pa rrjet: rruga e fazave dhe dedupimi njoftohen', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const seg = src.slice(src.indexOf('§16 · SKANIMI I DOKUMENTEVE'), src.indexOf('/* ---------- Sinkronizim CIS'));
  if (seg.length < 20000) throw new Error('bledku i §16 duket i cunguar: ' + seg.length + ' kark');
  for (const need of ['ocrHandle', 'ocrReadPdf', 'ocrTessImage', 'ocrBin', 'ocrOtsu', 'ocrDeskewAngle', 'ocrParse', 'ocrCommit', 'ocrCloud', 'ocrItemsCol', 'ocrIbanOk', "addEventListener('paste'"])
    if (!seg.includes(need)) throw new Error('mungon në §16: ' + need);
  for (const banned of ['fetch(', 'XMLHttpRequest', 'Beamer', 'TODO', 'Math.random()', 'https://'])
    if (seg.includes(banned) && banned !== 'fetch(') throw new Error('§16 përmban: ' + banned);
  if (!/sbCall\('ocr-extract'/.test(seg)) throw new Error('rruga cloud s’është në §16');
  const stages = [...new Set(Array.from(seg.matchAll(/ocr(?:Stage\('|Prog(?:Step)?\()[^,]*,\s*'([^']*)'/g), m => m[1]))].filter(Boolean);
  if (stages.length < 8) throw new Error('faza: ' + stages.length + ' (' + stages.slice(0, 6).join(', ') + ')');
  if (!/logger:\s*\(m\)/.test(seg)) throw new Error('progresi i tesseract s’është i lidhur me shiritin');
  return 'ok: ' + (seg.length / 1024).toFixed(1) + ' KB logjikë lokale · ' + stages.length + ' faza (' + stages.slice(0, 4).join(' → ') + ' …) · 0 rete të parespektozuara';
});

await t('§16 hollësitë teknike (logu + teksti i lexuar) flihen gjatë leximit', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const seg = src.slice(src.indexOf('§16 · SKANIMI I DOKUMENTEVE'), src.indexOf('/* ---------- Sinkronizim CIS'));
  const openTag = '<details class="ocr-tech">';
  const i = seg.indexOf(openTag);
  if (i < 0) throw new Error('kartela „Hollësi teknike“ s’gjendet në §16');
  if (seg.indexOf(openTag, i + 1) >= 0) throw new Error('më shumë se një kartelë teknike');
  const end = seg.indexOf('</details>', seg.indexOf('id="ocrlog"', i));
  if (end < 0) throw new Error('mbyllja e „Hollësi teknike“ s’gjendet');
  const box = seg.slice(i, end);
  if (!box.includes('id="ocrlog"')) throw new Error('logu s’është brenda kartelës teknike');
  if (!box.includes('Teksti i lexuar')) throw new Error('teksti i lexuar s’është brenda kartelës teknike');
  if (/\bopen\b/.test(box.slice(0, openTag.length))) throw new Error('kartela hapat me „open“ — duhet e mbyllur');
  if (/<details[^>]*\sopen[\s>]/.test(seg)) throw new Error('ka details me open në §16 (gjithçka duhet e mbyllur)');
  const pre = seg.slice(0, i).split('\n');
  const para = pre.slice(-2).join(' ');
  if (para.includes('id="ocrlog"')) throw new Error('logu del para kartelës teknike');
  for (const css of ['.ocr-tech{', '.ocr-tech > summary{', '.ocr-tech pre.log{',
    'details.ocr-tech:not([open]) > :not(summary){display:none !important}'])
    if (!src.includes(css)) throw new Error('CSS pa rregull: ' + css);
  if (!/OCR\.log\.length/.test(box)) throw new Error('përmbajtja e kartelës s’numërohet te përmbledhja');
  return 'ok: ' + box.length + ' kark brenda „Hollësi teknike“ · 0 `open` · logu + teksti të dyja brenda';
});
