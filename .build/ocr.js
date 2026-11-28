/* ==== §16 · SKANIMI I DOKUMENTEVE — foto dhe PDF lexohen vetë ====
   Pa SQL, pa tekst për t'u ngjitur, pa mostra: hidh foton (ose PDF-në) → aplikacioni e
   lexon, nxjerr fushat, verifikon aritmetikën dhe e vendos dokumentin në regjistër ose
   në radhën e përjashtimeve. Motorët (tesseract.js për foto, pdf.js për PDF) vijnë nga
   ./assets/ocr — i njëjti deghë, pa CDN, pa çelës, pa rrjet: skanimi ndodh në pajisje.
   Butoni „Saktësi maksimale“ thërret Edge Function-in `ocr-extract` (kur Supabase është
   i konfiguruar) dhe zbrit vetë te motori lokal nëse funksioni s’ka deployuar ose dështon.
   Rregulli i artë: asnjë numër nuk shpiket. Ç'do fushat vjen nga teksti i lexuar; ç'mungon
   ose ka dyshim shënohet (`fields_low`) dhe dokumenta nuk regjistrohet vetë.              */
/* Motorët si skedarë të depo- (pa CDN): çdo shteg shkruhet i plotë, që kontrolli i
   asetete (`pages-sim`, testi i markës) t'i shohë dhe t'i kërkojë njëlloj si logo. */
const OCR_SRC = {
  tess: './assets/ocr/tesseract.min.js',
  worker: './assets/ocr/tesseract.worker.min.js',
  core: './assets/ocr/tesseract-core-simd-lstm.wasm.js',
  eng: './assets/ocr/eng.traineddata.gz',
  sqi: './assets/ocr/sqi.traineddata.gz',
  pdf: './assets/ocr/pdf.min.js',
  pdfWorker: './assets/ocr/pdf.worker.min.js',
};
/* tesseract kërkon *direktorinë* e modeleve (i bashkon vetë `<lang>.traineddata.gz`) */
const OCR_DIR = OCR_SRC.eng.slice(0, OCR_SRC.eng.lastIndexOf('/'));
const OCR_LANGS = 'eng+sqi';
const OCR_MIN_CONF = 0.97;
const OCR_MAX_MB = 14;
const OCR = { busy: false, stage: '', log: [], file: null, sha: '', out: null, text: '', engine: '', ms: 0, err: null, thumb: '', pages: 0, imgConf: 0, route: '', variants: [], prefer: 'local', prog: 0, label: '' };
const ocrLog = (m) => { OCR.log.push(m); const el = document.getElementById('ocrlog'); if (el) { el.textContent = OCR.log.join('\n'); el.scrollTop = 1e6 } };
const ocrStage = (s) => { OCR.stage = s; const el = document.getElementById('ocrstage'); if (el) el.textContent = s };
/* Shiriti i progresit: të vetmit tregues që përdoruesi sheh ndërsa lexohet dokumenti.
   vlerat [0…1] vijnë nga hapat realë (faqet e PDF-së / progresi i tesseract), NUK animohen. */
let OCR_PROG = null;
const ocrProg = (v, label) => {
  /* shiriti s'shkon mbrapsht: hapat e brendshëm (ngarkimi i gjuhës pas njohjes) vijnë jashtë rendit */
  OCR.prog = Math.max(OCR.prog || 0, Math.max(0, Math.min(1, Number(v) || 0)));
  if (label) { OCR.stage = String(label); OCR.label = OCR.stage }
  const bar = document.getElementById('ocrbar'), pct = document.getElementById('ocrbarpct'), st = document.getElementById('ocrstage');
  if (bar) bar.style.width = (OCR.prog * 100).toFixed(1) + '%';
  if (pct) pct.textContent = Math.round(OCR.prog * 100) + '%';
  if (st) st.textContent = OCR.stage;
};
const ocrProgStep = (base, span, label) => { OCR_PROG = { base: base, span: span }; ocrProg(base, label) };
const OCR_TESS_LBL = {
  'loading tesseract core': 'ngarkohet motori OCR', 'initializing tesseract': 'përgatitet motori',
  'initialized tesseract': 'motori gati', 'loading language traineddata': 'ngarkohet gjuha (eng+sqi)',
  'loaded language traineddata': 'gjuhët u ngarkuan', 'initializing api': 'gatitet API', 'initialized api': 'API gati',
  'recognizing text': 'lexohet teksti', 'recognizing text done': 'teksti u lexua',
};

/* ───────────────── leximi i skedarit ───────────────── */
function ocrExtOf(f) {
  const t = String(f.type || '').toLowerCase(), n = String(f.name || '').toLowerCase();
  if (t === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
  if (/^image\/(jpeg|jpg|png|webp|gif|bmp)$/.test(t) || /\.(jpe?g|png|webp|gif|bmp)$/.test(n)) return 'image';
  if (/^image\//.test(t) || /\.(heic|heif|tif{1,2}|raw|dng|cr2|nef)$/.test(n)) return 'no-decode';
  return 'other';
}
function ocrOk(f) {
  if (!f) return 'asnjë skedar';
  const kind = ocrExtOf(f);
  if (kind === 'other') return 'Formati s’mund të lexohet (duhet foto JPG/PNG/WEBP ose PDF)';
  if (kind === 'no-decode') return 'Ky format fotoje s’dekodohet në shfletues (HEIC/TIFF) — eksportoje si JPG ose PNG';
  if (f.size > OCR_MAX_MB * 1024 * 1024) return 'Skedari është mbi ' + OCR_MAX_MB + ' MB — zvogëlo foton ose ndaj PDF-në';
  return null;
}
/* sha256 reale (dedupe): pa crypto.subtle (http i thjeshtë) dedupimi njoftohet si i pamundur */
async function ocrSha(u8) {
  try {
    if (!(globalThis.crypto && crypto.subtle && crypto.subtle.digest)) return '';
    const h = await crypto.subtle.digest('SHA-256', u8);
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { return '' }
}
function ocrDupOf(sha) {
  if (!sha) return null;
  return (S.docs || []).find(d => d.extraction && d.extraction.sha256 === sha) || null;
}

/* ───────────────── motorët (ngarkohen një herë, kur duhen) ───────────────── */
function ocrLoadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => res(1); s.onerror = () => rej(new Error('s’u ngarkua ' + src));
    (document.head || document.body).appendChild(s);
  });
}
let OCR_T = null, OCR_P = false;
async function ocrTess() {
  if (OCR_T) return OCR_T;
  if (typeof window.Tesseract === 'undefined') await ocrLoadScript(OCR_SRC.tess);
  const w = await window.Tesseract.createWorker(OCR_LANGS, 1, {
    workerPath: OCR_SRC.worker,
    corePath: OCR_SRC.core,
    langPath: OCR_DIR, workerBlobURL: false, cacheMethod: 'none',
    logger: (m) => {
      if (!OCR_PROG || !m || typeof m.progress !== 'number') return;
      ocrProg(OCR_PROG.base + Math.max(0, Math.min(1, m.progress)) * OCR_PROG.span,
        OCR_TESS_LBL[m.status] || 'lexohet dokumenti');
    },
  });
  await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  OCR_T = w; return w;
}
async function ocrPdf() {
  if (OCR_P && window.pdfjsLib) return window.pdfjsLib;
  if (typeof window.pdfjsLib === 'undefined') await ocrLoadScript(OCR_SRC.pdf);
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = OCR_SRC.pdfWorker;
  OCR_P = true; return window.pdfjsLib;
}
async function ocrTessImage(canvas, psm) {
  const w = await ocrTess();
  if (psm) await w.setParameters({ tessedit_pageseg_mode: String(psm) });
  const { data } = await w.recognize(canvas);
  if (psm) await w.setParameters({ tessedit_pageseg_mode: '6' });
  return { text: String((data && data.text) || ''), conf: Number(data && data.confidence) || 0 };
}

/* ───────────────── parapraket e imazhit (pa biblioteka) ───────────────── */
async function ocrImgToCanvas(file, maxW) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('foto s’u lexua')); i.src = url });
    const k = Math.min(1, (maxW || 1800) / Math.max(1, img.naturalWidth || img.width || 1000));
    const c = document.createElement('canvas');
    c.width = Math.max(16, Math.round((img.naturalWidth || img.width) * k));
    c.height = Math.max(16, Math.round((img.naturalHeight || img.height) * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { try { URL.revokeObjectURL(url) } catch (e) { } }
}
function ocrGray(c) {
  const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), a = im.data, out = new Float64Array(c.width * c.height);
  for (let i = 0, p = 0; i < a.length; i += 4, p++) out[p] = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
  return out;
}
function ocrStretch(px, w, h) {
  const s = Float64Array.from(px).sort();
  const lo = s[Math.floor(s.length * 0.02)], hi = s[Math.max(0, Math.floor(s.length * 0.98) - 1)];
  const sp = Math.max(24, hi - lo);
  const o = new Uint8ClampedArray(px.length);
  for (let i = 0; i < px.length; i++) o[i] = Math.round(((px[i] - lo) * 255) / sp);
  return o;
}
function ocrOtsu(px) {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < px.length; i++) hist[px[i] > 255 ? 255 : (px[i] < 0 ? 0 : px[i])]++;
  const n = px.length; let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sB = 0, wB = 0, best = 0, thr = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; thr = t }
  }
  return thr;
}
/* kthen canvas binarizuar (e bardhë/ezuar) — OCR punon shumë më mirë me të */
function ocrBin(c, px) {
  const out = document.createElement('canvas'); out.width = c.width; out.height = c.height;
  const g = out.getContext('2d'), im = g.createImageData(c.width, c.height), a = im.data;
  const thr = ocrOtsu(px);
  for (let i = 0, p = 0; i < a.length; i += 4, p++) {
    const v = px[p] >= thr ? 255 : 0;
    a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return out;
}
/* anëzimi: këndi që maksimizon variancën e projeksionit horizontal të rreshtave */
function ocrDeskewAngle(px, w, h) {
  const step = Math.max(1, Math.floor(w / 600));
  const score = (deg) => {
    const rad = deg * Math.PI / 180, rows = new Float64Array(h);
    const cy = h / 2, cx = w / 2;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += step) {
      const dy = y - cy, dx = x - cx, yy = Math.round(cy + dy * Math.cos(rad) - dx * Math.sin(rad));
      if (yy >= 0 && yy < h && px[y * w + x] < 140) rows[yy]++;
    }
    let m = 0; for (let i = 0; i < rows.length; i++) m += rows[i] / rows.length;
    let v = 0; for (let i = 0; i < rows.length; i++) v += (rows[i] / rows.length - m) ** 2;
    return v;
  };
  let best = 0, bs = -1;
  for (const deg of [-2, -1.2, -0.6, 0, 0.6, 1.2, 2]) { const s = score(deg); if (s > bs) { bs = s; best = deg } }
  return best;
}
function ocrRotate(c, deg) {
  if (!deg) return c;
  const r = deg * Math.PI / 180, co = Math.abs(Math.cos(r)), si = Math.abs(Math.sin(r));
  const out = document.createElement('canvas');
  out.width = Math.round(c.width * co + c.height * si); out.height = Math.round(c.width * si + c.height * co);
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.translate(out.width / 2, out.height / 2); g.rotate(r); g.drawImage(c, -c.width / 2, -c.height / 2);
  return out;
}

/* ───────────────── PDF: shtresa e tekstit (pa OCR) ose faqet e skanuara ───────────────── */
/* pdf.js i kthen fjalët si copëza të shpërndara; rreshti rikthehet nga baza e
   vijos (transform[5]) — pa këtë hap etiketat mbeten pa vlerë përballë.          */
function ocrPdfLines(items) {
  const rows = new Map();
  for (const it of items || []) {
    const tr = it.transform || [1, 0, 0, 1, 0, 0];
    const y = Math.round(tr[5] / 2) * 2;
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push({ x: Number(tr[4]) || 0, s: String(it.str == null ? '' : it.str) });
  }
  const lines = [...rows.keys()].sort((a, b) => b - a).map(y => rows.get(y).sort((p, q) => p.x - q.x)
    /* dy hapësira = kufiri i kolonës: «10 141,60» (dy qeliza) ≠ «10 141,60» (nëntmijëshe) */
    .map(o => String(o.s).replace(/\s+/g, ' ').trim()).filter(Boolean).join('  ').replace(/ {3,}/g, '  ').trim())
    .filter(Boolean);
  if (lines.length < 3 && (items || []).length > 24) return (items || []).map(x => String(x.str || '').trim()).filter(Boolean).join('\n');
  return lines.join('\n');
}
const OCR_PDF_MAX_PAGES = 12;
async function ocrReadPdf(buf) {
  const lib = await ocrPdf();
  const doc = await lib.getDocument({ data: buf, isEvalSupported: false, useWorkerFetch: false }).promise;
  const pages = []; let textChars = 0;
  /* lexohen faqet 1…12 + gjithmonë e fundit (totali shpesh aty është) */
  const want = [];
  for (let i = 1; i <= doc.numPages; i++) if (i <= OCR_PDF_MAX_PAGES || i === doc.numPages) want.push(i);
  if (want.length < doc.numPages) ocrLog('⚠ PDF me ' + doc.numPages + ' faqe: lexohen ' + want.length + ' (të parët + i fundit)');
  for (let k = 0; k < want.length; k++) {
    const i = want[k];
    ocrProg(0.12 + 0.5 * ((k + 1) / want.length), 'lexohet faqja ' + i + (doc.numPages > 1 ? ' / ' + doc.numPages : ''));
    const pg = await doc.getPage(i);
    const tc = await pg.getTextContent();
    const t = ocrPdfLines(tc.items);
    textChars += t.length;
    pages.push({ n: i, text: t, items: tc.items, viewport: pg.getViewport({ scale: 1 }) });
  }
  const out = { doc, pages, text: pages.map(p => p.text).join('\n\n'), layered: textChars > 90 * pages.length,
    skipped: doc.numPages - pages.length };
  if (!out.layered) {
    /* PDF pa tekst (foto e skanuar) → renderohet dhe kalon në OCR */
    const texts = [];
    for (let k = 0; k < out.pages.length; k++) {
      const p = out.pages[k];
      ocrProgStep(0.20 + 0.58 * (k / out.pages.length), 0.58 / out.pages.length, 'faqja ' + p.n + ' · OCR');
      const pg = await out.doc.getPage(p.n);
      const vp = pg.getViewport({ scale: 2 });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      ocrLog('faqja ' + p.n + ' s’ka shtresë teksti → lexohet me OCR …');
      const r = await ocrReadImageCanvas(c);
      OCR_PROG = null;
      texts.push(r.text);
      OCR.imgConf = Math.max(OCR.imgConf || 0, r.conf || 0);
    }
    out.text = texts.join('\n'); out.ocrd = true;
  }
  try { await out.doc.destroy() } catch (e) { }
  return out;
}
async function ocrReadImageCanvas(c) {
  const px = ocrGray(c), st = ocrStretch(px, c.width, c.height);
  const bin = ocrBin(c, st);
  const ang = ocrDeskewAngle(st, c.width, c.height);
  const bin2 = ocrRotate(bin, ang);
  ocrProgStep(0.16, 0.30, 'lexohet teksti (1/2 · rreshta)');
  let a = await ocrTessImage(bin2, '6');
  ocrProgStep(0.46, 0.30, 'lexohet teksti (2/2 · blloqe)');
  let b = await ocrTessImage(bin2, '4');
  OCR_PROG = null; ocrProg(0.78, 'krahasohen variantet');
  /* merret ai variant që i përgjigjet më shumë aritmetikës së faturës */
  const sc = (t) => ocrScoreText(t);
  const best = sc(b.text) > sc(a.text) ? b : a;
  OCR.variants = [{ psm: '6', chars: a.text.length, conf: a.conf }, { psm: '4', chars: b.text.length, conf: b.conf }];
  OCR.imgConf = Math.max(a.conf, b.conf);
  return { text: best.text, conf: best.conf, angle: ang };
}
/* rezultat i pjesshëm për rastin kur PDF-ja ka tekst në gjysmë (scan + overlay) */
function ocrScoreText(t) {
  const s = ocrFold(t); let n = 0;
  if (/tvsh|vat|iva/.test(s)) n += 3;
  if (/total|totale|per tu paguar/.test(s)) n += 3;
  if (/\b\d{1,4}[\/-]\s?\d{4}\b/.test(s)) n += 4;
  if (/\b\d{1,2}[.\/]\d{1,2}[.\/]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/.test(s)) n += 4;
  if (/[a-z]\d{8}[a-z]/.test(s)) n += 4;
  if (/nipt|p\.?iva|paguaj|kb|sh\.?p\.?k|sh\.?a\.?/.test(s)) n += 3;
  return n;
}

/* ───────────────── nxjerrja e fushave (deterministike, pa model) ───────────────── */
const OCR_LABELS = {
  inv: ['fature tatimore nr', 'fature nr', 'numri i fatures', 'nr. fatures', 'nr fatures', 'invoice no', 'invoice number', 'fattura n', 'numero fattura', 'facture', 'fatura numri', 'rechnung nr', 'rechnungsnummer', 'receives nr', 'nr.'],
  date: ['data dhe ora eleshimit te fatures', 'data lleshimit', 'data ljesimit', 'data e fatures', 'data dokumentit', 'date of issue', 'date of invoice', 'invoice date', 'data fattura', 'facture du', 'datum', 'data', 'date', 'dt'],
  due: ['afati i pageses', 'afati pageses', 'data e afatit', 'due date', 'scadenza', 'pershkrime'],
  seller: ['shitesi', 'ofertuesi', 'seller', 'ditte', 'venditore', 'faturues'],
  buyer: ['bleresi / klienti', 'bleresi', 'klienti', 'buyer', 'cliente', 'klienci', 'bleris'],
  nipt: ['nipt', 'p iva', 'piva', 'vat id', 'tvpi', 'id numri', 'nik'],  /* NIPT / P.IVA / VAT ID */
  base: ['shuma totale pa tvsh', 'vlera totale pa tvsh', 'totali pa tvsh', 'vlera pa tvsh', 'pa tvsh', 'imponibile', 'neto imponibile', 'subtotal', 'total pa tvsh', 'shuma baze', 'neto pa tvsh', 'zwischensumme netto', 'netto', 'base amount', 'montant ht', 'net amount', 'total before vat', 'base'],
  vat: ['shuma totale e tvsh', 'totali i tvsh', 'tvsh per tu paguar', 'shuma e tvsh', 'vlera e tvsh', 'vlera e tvsh-se', 's vat', 'mwst', 'ust', 'moms', 'tva', 'tax amount', 'vat amount', 'imposta', 'tvsh', 'vat', 'iva'],
  total: ['shuma totale me tvsh', 'totali per tu paguar', 'total per tu paguar', 'totali ne all', 'vlera total e fatures', 'gesamtbetrag', 'importo totale', 'total amount due', 'amount due', 'montant ttc', 'total due', 'totali', 'totale', 'grand total', 'total ne all', 'total'],
  /* këto përjashtohen nga totali: pagesa e pjesësshëm / mbetur nuk është vlera e faturës */
  total_no: ['e mbetur per tu paguar', 'pesha e pageses', 'paid', 'parac'],
  nipt_line: ['nipt', 'p iva', 'vat id'],
  iban: ['iban', 'llogaria', 'conto corrente', 'konto'],
  nslf: ['nslf', 'iic'], nivf: ['nivf', 'fic', 'jmfic'],
  cash: ['kesh', 'para ne dore', 'cash', 'contanti', 'c ash'],
};
const ocrFold = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u201c\u201d`]/g, '').replace(/ø/g, 'o').toLowerCase();
const ocrFlat = (s) => ocrFold(s).replace(/[^a-z0-9]+/g, ' ').trim();
/* etiketa lejon 1 shkronjë të ngatërruar (Viera≈Vlera, 1ogaria≈llogaria) */
function ocrLabelHit(line, label) {
  const a = ocrFlat(line), b = ocrFlat(label);
  if (!b) return 0;
  if (a.includes(b)) return 3;
  const aw = a.split(' ');
  for (let i = 0; i <= aw.length - b.split(' ').length; i++) {
    const win = aw.slice(i, i + b.split(' ').length).join(' ');
    if (ocrNear(win, b)) return 1;
  }
  return 0;
}
function ocrNear(x, y) {
  if (x.length !== y.length) return Math.abs(x.length - y.length) <= 1 && (x.startsWith(y.slice(0, x.length)) || y.startsWith(x.slice(0, y.length)));
  let d = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i] && ++d > 1) return false;
  return d <= 1;
}
function ocrScoreLine(line, keys) {
  const fl = ocrFlat(line), hasNum = /[0-9]/.test(line);
  let sc = 0;
  for (const k of keys) {
    const h = ocrLabelHit(line, k);
    if (!h) continue;
    const b = ocrFlat(k);
    const exact = fl === b || fl.startsWith(b + ' ');
    const v = (exact ? (hasNum ? 50 : 40) : (hasNum ? 30 : 10)) + b.length / 100;
    if (v > sc) sc = v;
  }
  return sc;
}
function ocrBestLine(lines, keys, from, to) {
  let bi = -1, bs = 0;
  for (let i = from || 0; i < (to || lines.length); i++) {
    const sc = ocrScoreLine(lines[i], keys);
    if (sc > bs) { bs = sc; bi = i }
  }
  return { i: bi, score: bs };
}
const OCR_NUM = /(?:\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)(?:[.,]\d{1,4})?/g;
function ocrNum0(tok) {
  let s = String(tok).replace(/[\u00a0]/g, ' ').trim();
  if (!s) return null;
  const ci = s.lastIndexOf(','), di = s.lastIndexOf('.');
  let dec = -1;
  if (ci >= 0 && di >= 0) dec = Math.max(ci, di);
  else if (ci >= 0) dec = (s.length - ci - 1 === 3 && /^\d{1,3}(,\d{3})+$/.test(s)) ? -1 : ci;
  else if (di >= 0) dec = (s.length - di - 1 === 3 && /^\d{1,3}(\.\d{3})+$/.test(s)) ? -1 : di;
  let ip = dec < 0 ? s : s.slice(0, dec), fp = dec < 0 ? '' : s.slice(dec + 1);
  ip = ip.replace(/[^0-9]/g, '');
  if (!ip && !fp) return null;
  const v = Number((ip || '0') + (fp ? '.' + fp : ''));
  return Number.isFinite(v) ? v : null;
}
function ocrNums(line) {
  const out = [];
  for (const m of String(line).matchAll(OCR_NUM)) { const v = ocrNum0(m[0]); if (v != null) out.push({ v, raw: m[0], at: m.index }) }
  return out;
}
function ocrMoneyAt(line) { const n = ocrNums(line); return n.length ? n[n.length - 1].v : null }
function ocrDate(s) {
  const t = ocrFold(s);
  let m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return { iso: m[1] + '-' + m[2] + '-' + m[3], clean: true };
  m = t.match(/\b(\d{1,2})[.\/](\d{1,2})[.\/](\d{2})(?!\d)\b/);
  if (m) {                                  /* vit me 2 shifra: 1.2.26 → 2026-02-01, gjithmonë me dyshim */
    let d0 = +m[1], mo = +m[2], yy = +m[3];
    if (d0 > 12 && mo <= 12) { const t0 = d0; d0 = mo; mo = t0 }
    if (mo >= 1 && mo <= 12 && d0 >= 1 && d0 <= 31) {
      const y = String(yy <= 30 ? 2000 + yy : 1900 + yy), p2 = (x) => String(x).padStart(2, '0');
      return { iso: y + '-' + p2(mo) + '-' + p2(d0), clean: false };
    }
    return null;
  }
  m = t.match(/\b(\d{1,2})[.\/,](\d{1,2})[.\/,](\d{4})\b/);
  if (m) {
    let d0 = +m[1], mo = +m[2], y = +m[3], clean = true;
    if (d0 > 31) { const t0 = d0; d0 = mo; mo = t0 }
    if (mo < 1 || mo > 12 || d0 < 1 || d0 > 31) return null;   /* s'e shpikim datën: mbushet nga përdoruesi */
    const p = (x) => String(x).padStart(2, '0');
    return { iso: y + '-' + p(mo) + '-' + p(d0), clean };
  }
  return null;
}
const OCR_NIPT = /^[A-Z]\d{8}[A-Z]$/i;
const ocrNiptOk = (s) => OCR_NIPT.test(String(s || '').replace(/\s/g, ''));
function ocrCur(t) {
  const s = ocrFold(t);
  if (/(^|[^a-z])eur([^a-z]|$)|€/.test(s)) return 'EUR';
  if (/(^|[^a-z])usd([^a-z]|$)|\$\s?\d/.test(s)) return 'USD';
  return 'ALL';
}
/* Artikuj kur fatura është printuar me një vlerë për rresht (skema e faturës elektronike):
   numri rendor → përshkrimi → njësia → sasia → çmimi neto → … → vlera e rreshtit.
   Rreshti pranohet VETËM nëse sasia × çmimi = vlera e lexuar, prandaj s'ka numra të shpikur. */
function ocrItemsCol(lines) {
  const isNum = (l) => /^[0-9][0-9 \u00a0]{0,9}(?:[.,][0-9]{1,3})?$/.test(l.trim());
  const hi = lines.findIndex(l => ocrLabelHit(l, 'pershkrimi i mallit') >= 3 || ocrLabelHit(l, 'artikujt') >= 3);
  if (hi < 0) return [];
  const out = [];
  let i = hi + 1;
  while (i < lines.length && out.length < 40) {
    const t = lines[i].trim();
    if (!/^[1-9]\d{0,2}$/.test(t)) {
      const fl = ocrFlat(t);
      if (/^(shperndarja e tvsh|total ne all|shumat totale|informati|perfundim|nenshkrim|permbajtja|paralajmerim)/.test(fl)) break;
      i++; if (i - hi > 300) break; continue;
    }
    const nm = String(lines[i + 1] || '').trim();
    if (!nm || isNum(nm) || ocrFlat(nm).length < 3 || /[0-9]{4}/.test(nm) || ocrScoreLine(nm, OCR_LABELS.total.concat(OCR_LABELS.base)) >= 40) { i++; continue }
    let j = i + 2; const nums = [], units = [];
    while (j < lines.length && j - i <= 14) {
      const g = lines[j].trim();
      if (/^(cop[aë]|kg|lt|met[ré]|m2|ore|kar|mujor|pakete|fish|mas[aë]|ton|vjet|pcs|nj[eë]si|nr)$/i.test(g)) { units.push(g); j++; continue }
      if (/^[A-Z]{1,2}-(VAT|TVSH)$/i.test(g) || /^(s-vat|e-vat|k-vat|s-tvsh)$/i.test(g)) { j++; continue }
      if (isNum(g)) { const v = ocrNum0(g); if (v != null) nums.push(v); j++; continue }
      break
    }
    let ok = false;
    if (nums.length >= 2) {
      const qty = nums[0], price = nums[1];
      const tot = qty > 0 && price > 0 ? nums.find(x => Math.abs(qty * price - x) <= Math.max(0.6, x * 0.01)) : null;
      if (tot != null) {
        const pct = nums.filter(x => Number.isInteger(x) && x >= 0 && x <= 30).pop();
        out.push({ name: nm.slice(0, 70), qty, unit_price: price, unit: units[0] || 'copë', total: tot, vat_pct: pct == null ? null : pct });
        ok = true;
      }
    }
    i = ok ? j : i + 1;
  }
  return out;
}

/* kontrolli zyrtar i IBAN-it: AL + 2 shifra → rreshtoji në fund, shkronjat→numra, mod 97 = 1 */
function ocrIbanOk(x) {
  const s = String(x || '').replace(/\s/g, '').toUpperCase();
  if (!/^AL\d{26}$/.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let m = 0;
  for (const ch of r.replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55))) m = (m * 10 + Number(ch)) % 97;
  return m === 1;
}

/* Artikuj kur rreshtat e tabelës arrijnë të bashkuar (pdf.js i grupon kolonat me të
   njëjtën bazë, ndërsa OCR e një fotoje i jep një rresht të vetëm):
   «1 Kastravec kg copë 10 141,60 169,92 0,00 1 416,00 S-VAT 20».
   Pranohet vetëm kur dy numra të renditur japin me shumëzim numrin tjetër (∑ e detyron). */
function ocrItemsRow(lines, reserved) {
  const taken = new Set((reserved || []).filter(x => typeof x === 'number' && x >= 0));
  const out = [];
  for (let i = 0; i < lines.length && out.length < 40; i++) {
    if (taken.has(i)) continue;
    const l = String(lines[i] || '');
    if (l.length < 12 || l.length > 180) continue;
    const fl = ocrFlat(l);
    if (/^(shuma totale|totali|tvsh - |shperndarja|informati|pagesa|banka|iban|kodi i tvsh|shkalla|nipt|nslf|nivf|fic|iic|data|nr |numri|ks|referenca)/.test(fl)) continue;
    /* hash-e dhe UUID-e (NSLF/NIVF/IBAN) plotesojne aksidentalisht «a×b=c» me numra të vegjël */
    if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(l) || /\b[0-9a-f]{32}\b/i.test(l)) continue;
    if (ocrScoreLine(l, Object.keys(OCR_LABELS).map(k => OCR_LABELS[k]).flat()) >= 40) continue;
    const stripped = l.replace(/^[#№]?\s*\d{1,3}\s*[.)]?\s+/, '');
    const fi = stripped.search(/[0-9]/);
    if (fi < 4) continue;
    const cells = stripped.split(/\s{2,}/).map(x => x.trim()).filter(Boolean);
    const nmSrc = (cells.length >= 3 && !/^[0-9][0-9 \u00a0.,]*$/.test(cells[0]))
      ? cells[0].replace(/^[#№]?\s*\d{1,3}\s*[.)]?\s*/, '') : stripped.slice(0, fi);
    let nm = String(nmSrc || '').trim();
    /* njësia hiqet nga përshkrimi vetëm kur mbeten të paktën dy fjalë («Kastravec kg» → «Kastravec» do të ishte humbje) */
    const nm2 = nm.replace(/\s+(cop[aë]|cop|kg|lt|met[ré]|ore|pcs|nj[eë]si|pakete|fish|mas[aë]|ton|m2)\s*$/i, '').trim();
    if (nm2.split(/\s+/).length >= 2) nm = nm2;
    if (nm.replace(/[^A-Za-zËÇëç]/g, '').length < 4) continue;
    if (/^[A-Z0-9 .\/-]{2,14}$/.test(nm)) continue;          /* kod i shkurtër kapitalë s’është përshkrim artikulli */
    if (!/[.,][0-9]{2}\b/.test(stripped) && !/(all|lek|eur|usd|\u00a4)/.test(fl)) continue;   /* duhet të ketë format parash */
    let ns = cells.length >= 3
      ? cells.map(c => /^[0-9][0-9 \u00a0.,]*$/.test(c) ? ocrNum0(c) : null).filter(x => x != null).map(v => ({ v, at: 0 }))
      : [];
    if (ns.length < 3) ns = ocrNums(stripped).filter(x => x.at >= fi);
    if (ns.length < 3) continue;
    let f0 = null;
    for (let p0 = 0; p0 < ns.length - 2 && !f0; p0++) {
      const a0 = ns[p0].v;
      if (!Number.isInteger(a0) || a0 < 1 || a0 > 100000) continue;
      for (let q0 = p0 + 1; q0 < ns.length - 1 && !f0; q0++) {
        const b0 = ns[q0].v;
        if (!(b0 > 0)) continue;
        for (let r0 = q0 + 1; r0 < ns.length && !f0; r0++) {
          const c0 = ns[r0].v;
          if (c0 > 0 && c0 >= b0 && Math.abs(a0 * b0 - c0) <= Math.max(0.6, c0 * 0.01)) f0 = { qty: a0, up: b0, tot: c0 };
        }
      }
    }
    if (!f0) continue;
    let pct = ns.map(x => x.v).filter(x => Number.isInteger(x) && x >= 0 && x <= 30).pop();
    if (pct == null && cells.length >= 3) { const mm = String(cells[cells.length - 1]).match(/(\d{1,2})\s*%?$/); if (mm && +mm[1] <= 30) pct = +mm[1] }
    out.push({ name: nm.slice(0, 70), qty: f0.qty, unit_price: f0.up, unit: 'copë', total: f0.tot, vat_pct: pct == null ? null : pct });
  }
  return out;
}

function ocrParse(text, meta) {
  const raw = String(text || '').replace(/\r/g, '');
  const lines = raw.split('\n').map(x => x.trim()).filter(x => x.length);
  /* Fatura elektronike i ka etiketat në rresht vespë dhe vlerat në rreshtin pasues:
     nëse rreshti i etiketës s'ka numër, merret ai i pasmi (ndalon te etiketa tjetër). */
  const M = (keys, lo, hi, noNext) => {
    const r = ocrBestLine(lines, keys, lo, hi);
    if (r.i < 0) return null;
    let line = lines[r.i], val = ocrMoneyAt(line);
    if (val == null && !noNext) {
      for (let k = 1; k <= 2 && r.i + k < lines.length; k++) {
        const nx = lines[r.i + k];
        if (nx.length > 10 && !/[0-9]/.test(nx)) break;
        const v2 = ocrMoneyAt(nx);
        if (v2 != null) { line = line + ' ' + nx; val = v2; break }
      }
    }
    return { line, i: r.i, val };
  };
  const flat = lines.join(' ');
  const o = {
    kind: 'purchase', counterparty: { name: '', nipt: null, country: 'Albania' }, inv_num: '', date: '',
    total_wo_vat: 0, vat: 0, total: 0, currency: { code: ocrCur(flat), rate: 1 }, items: [],
    nslf: '', nivf: '', iban: '', type_of_inv: 'NONCASH', description: '',
    fields_low: [], confidence: 0, engine: (meta && meta.engine) || 'local', text_lines: lines.length,
    cash: false,
  };
  /* NIPT i palës kundërshtare (marrë si të parën) + roli ynë nga NIPT i kompanisë */
  const nipts = [];
  for (const m of flat.replace(/\s+/g, ' ').matchAll(/[A-Z]\d{8}[A-Z]/g)) if (!nipts.includes(m[0])) nipts.push(m[0]);
  const ourNipt = String(((typeof co === 'function' && co(meta && meta.cid) || {}).nipt) || '').replace(/\s/g, '').toUpperCase();
  const ourName = String(((typeof co === 'function' && co(meta && meta.cid) || {}).name) || '');
  /* NIPT-i i shkruar brenda seksionit — vetëm ai tregon se kush jemi ne në dokument */
  const niptOf = (from, to) => {
    for (let i = from || 0; i < (to || lines.length); i++) {
      const m = lines[i].match(/nipt\s*[:\u00a0 ]?\s*([A-Z]\d{8}[A-Z])/i);
      if (m) return m[1].toUpperCase();
      if (i > (from || 0) && ocrScoreLine(lines[i], OCR_LABELS.seller.concat(OCR_LABELS.buyer)) >= 40) break;
    }
    return null;
  };
  let sellerLine = M(OCR_LABELS.seller, 0, Math.min(lines.length, 14));
  const bR = M(OCR_LABELS.buyer, 0);
  const buyerIdx = bR ? bR.i : -1;
  const buyerLine = bR;
  const sNipt = niptOf(0, buyerIdx >= 0 ? buyerIdx : Math.min(lines.length, 30));
  const bNipt = buyerIdx >= 0 ? niptOf(buyerIdx, Math.min(lines.length, buyerIdx + 12)) : null;
  const who = (from, def) => {
    if (!from) return '';
    for (let i = from.i + 1; i < Math.min(lines.length, from.i + 5); i++) {
      const l = lines[i];
      if (/^(nipt|emri tregtar|adresa|qyteti|shteti|tel|phone|piva)/i.test(ocrFold(l))) continue;
      const t = l.replace(/^[^:]{0,16}:\s*/i, '').trim();
      if (t.length > 3 && /[a-z]{3}/i.test(t) && ocrNums(t).length === 0) return t.slice(0, 64);
    }
    return def || '';
  };
  const sellerName = who(sellerLine, ''), buyerName = who(buyerLine, '');
  const same = (a, b) => a && b && ocrFold(a) === ocrFold(b);
  if (ourNipt && (sNipt === ourNipt || same(sellerName, ourName))) o.kind = 'sale';
  else if (ourNipt && bNipt === ourNipt) o.kind = 'purchase';
  else if (sNipt && ourNipt && sNipt !== ourNipt) o.kind = 'purchase';
  else if (meta && meta.kindHint) o.kind = meta.kindHint;
  o.counterparty.name = (o.kind === 'sale' ? (buyerName || sellerName) : (sellerName || buyerName)) || '';
  /* NIPT-i i PALËS: nëse seksioni i palës s'ka NIPT të lexueshëm, merret ai tjetri që s'është yni */
  const np = o.kind === 'sale' ? bNipt : sNipt;
  o.counterparty.nipt = (np && np !== ourNipt) ? np : (nipts.find(x => x !== ourNipt) || null);
  if (!o.counterparty.name || o.counterparty.name.length < 4) o.fields_low.push('name');
  if (!ocrNiptOk(o.counterparty.nipt) && o.kind !== 'sale') o.fields_low.push('nipt');
  if (!o.counterparty.name) {
    const head = lines.find(l => /[a-z]{4}/i.test(l) && !/tvsh|total|nr\.?|date|data/i.test(ocrFold(l)) && ocrNums(l).length <= 1);
    o.counterparty.name = (head || '').slice(0, 64);
  }
  if (!/albania|\bal\b/.test(ocrFold(flat)) && (/(iva|p\.?iva|fattura|s\.r\.l|s\.p\.a)/i.test(flat))) o.counterparty.country = 'IT';
  /* datat: data e faturës + afati */
  const dl = M(OCR_LABELS.date, 0, Math.min(lines.length, 44));
  const d0 = (dl && ocrDate(dl.line)) || ocrDate(flat.slice(0, 600));
  if (d0) { o.date = d0.iso; if (!d0.clean) o.fields_low.push('date') } else o.fields_low.push('date');
  /* numrat e faturës */
  const il = M(OCR_LABELS.inv, 0, Math.min(lines.length, 44));
  const numFrom = (x) => {
    const t = String(x);
    const pats = [/\b[A-Z]{1,4}[\/-]?\d{1,6}[\/-]\d{2,4}\b/, /\b\d{1,6}\s*[\/-]\s*\d{2,4}\b/, /\b[A-Z]{1,3}\d{4,8}\b/, /\b\d{6,12}\b/];
    for (const re of pats) { const m = t.match(re); if (m) return m[0].replace(/\s+/g, '') }
    return '';
  };
  if (il) o.inv_num = numFrom(il.line.replace(/^[^0-9A-Za-z]{0,20}/, ''));
  if (!o.inv_num) for (const l of lines) { const v = numFrom(l); if (v && /\//.test(v)) { o.inv_num = v; break } }
  if (!o.inv_num) o.fields_low.push('inv_num');
  /* shumat */
  const isNoTotal = (i) => i >= 0 && OCR_LABELS.total_no.some(k => ocrFlat(lines[i]).includes(k));
  const Mt = (() => {
    for (let from = 0; from < lines.length;) {
      const r = ocrBestLine(lines, OCR_LABELS.total, from);
      if (r.i < 0) return null;
      if (!isNoTotal(r.i)) return M(OCR_LABELS.total, r.i, r.i + 1);
      from = r.i + 1;
    }
    return null;
  })();
  let b = M(OCR_LABELS.base, 0), v = M(OCR_LABELS.vat, 0), t = Mt;
  /* «TVSH 20» është shkalla, jo shuma: refuzohet dhe kërkohet një rresht tjetër TVSH */
  const looksRate = (r) => !!r && r.val != null && r.val <= 30 && Number.isInteger(r.val) && (/%\s?(shkall|rate|pct)|shkalla|tvsh\s*(20|21|23|19|18|16|11|9|8|6|0)\s*%?$/i.test(ocrFold(r.line)) || (r.val !== 0 && (t ? t.val || 0 : 0) > r.val * 12));
  if (looksRate(v)) {
    let from = v.i + 1;
    for (let guard = 0; guard < 6; guard++) {
      const r = (() => { for (let i2 = from; i2 < lines.length; i2++) { const sc = ocrScoreLine(lines[i2], OCR_LABELS.vat); if (sc >= 30) return { line: lines[i2], i: i2, val: ocrMoneyAt(lines[i2]) } } return null })();
      if (!r || r.val == null || r.val <= 30 && Number.isInteger(r.val)) { if (!r) break; from = r.i + 1; continue }
      v = r; break
    }
    if (looksRate(v)) { v = null; o.fields_low.push('vat') }
  }
  o.total_wo_vat = b ? (b.val || 0) : 0;
  o.vat = v ? (v.val || 0) : 0;
  o.total = t ? (t.val || 0) : 0;
  if (o.total_wo_vat + o.vat > o.total * 1.001 && o.total > 0 && o.total_wo_vat > o.total) {
    /* rreshti i Total-it u kap gjatë tek artikujt: merr triadën më të mirë nga fundi */
    const cand = lines.slice(Math.max(0, lines.length - 14)).map(l => ocrNums(l).map(x => x.v)).filter(a => a.length >= 2);
    for (let i = cand.length - 1; i >= 0 && !o._fixed; i--) {
      for (let j = 0; j < cand[i].length; j++) for (let k = 0; k < cand[i].length; k++) {
        for (let n = 0; n < cand[i].length; n++) {
          const b0 = cand[i][j], v0 = cand[i][k], t0 = cand[i][n];
          if (b0 > 0 && t0 > 0 && n !== j && Math.abs(b0 + v0 - t0) < 1) {
            o.total_wo_vat = b0; o.vat = v0; o.total = t0; o._fixed = 1; break;
          }
        }
        if (o._fixed) break;
      }
    }
  }
  if (!o.total && v) o.total = o.total_wo_vat + o.vat;
  if (!o.vat && o.total && o.total_wo_vat) o.vat = +(o.total - o.total_wo_vat).toFixed(2);
  if (!o.total_wo_vat && o.total && o.vat) o.total_wo_vat = +(o.total - o.vat).toFixed(2);
  if (!o.total) o.fields_low.push('total');
  if (!o.total_wo_vat) o.fields_low.push('total_wo_vat');
  /* monedha + kurusi (kur dokumenti s’është në ALL, kurset vijnë nga Cilësimet) */
  const code = o.currency.code;
  if (code !== 'ALL') {
    const rate = Number((typeof S !== 'undefined' && S.rates && S.rates[code]) || 0);
    o.currency = { code, rate: rate > 0 ? rate : 0 };
    if (!rate) o.fields_low.push('currency_rate');
  }
  /* pagesa:para në dorë / IBAN */
  if (M(OCR_LABELS.cash)) { o.cash = true; o.type_of_inv = 'CASH' }
  const ib = flat.replace(/\s+/g, '').match(/AL\d{2}[0-9A-Z]{24}/i);
  if (ib) { o.iban = ib[0].toUpperCase(); o.iban_valid = ocrIbanOk(o.iban); if (!o.iban_valid) o.fields_low.push('iban') }
  /* fiskalizimi: NSLF/NIVF (lexohen, nuk shpiken) */
  const nl = flat.match(/nslf[:\s]*([0-9a-f-]{6,64})/i), nv = flat.match(/nivf[:\s]*([0-9a-f-]{6,64})/i);
  if (nl) o.nslf = nl[1]; if (nv) o.nivf = nv[1];
  if (!o.nslf) o.fields_low.push('nslf');
  if (!o.nivf) o.fields_low.push('nivf');
  /* artikujt: rreshta `përshkrim … sasi x çmimi = vlera` */
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const m = l.match(/^(.{2,70}?)\s+(\d+(?:[.,]\d+)?)\s*(kg|cop|cop[aë]|lt|met[ré]?|ore|kar|mujor|nr)?\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*=\s*(\d[\d .,]*\d)\s*$/i);
    if (!m) continue;
    const qty = ocrNum0(m[2]), up = ocrNum0(m[4]), tot = ocrNum0(m[6]);
    if (qty == null || up == null || tot == null) continue;
    o.items.push({ name: m[1].replace(/^[\d.\s-]+/, '').slice(0, 70) || 'Artikull', qty, unit_price: up, unit: (m[3] || 'copë').trim(), total: tot });
  }
  if (!o.items.length) o.items = ocrItemsCol(lines);
  if (!o.items.length) o.items = ocrItemsRow(lines, [b && b.i, v && v.i, t && t.i]);
  /* një faturë DYSHT (faqe e përsëritur në PDF) s'duhet të dyfishojë lëvizjet e stokut */
  o.items = [...new Map(o.items.map(x => [ocrFlat(x.name) + '|' + x.qty + '|' + x.unit_price + '|' + x.total, x])).values()];
  o.arith_ok = o.total > 0 && Math.abs(o.total_wo_vat + o.vat - o.total) <= Math.max(1, o.total * 0.005);
  if (!o.arith_ok) o.fields_low.push('totals_arith');
  /* përshkrimi / shënimi i lexueshëm nga dokumenti */
  const desc = lines.find(l => /pershkrim|reply|note|shenim|komomentar/i.test(ocrFold(l)));
  if (desc) o.description = desc.replace(/^[^:]{0,18}:\s*/i, '').trim().slice(0, 120);
  /* besueshmëria: peshohet nga cilësimet, jo nga fati */
  let c = 0.46;
  if (o.arith_ok) c += 0.17;
  if (o.inv_num) c += 0.09;
  if (o.date && !o.fields_low.includes('date')) c += 0.08;
  if (ocrNiptOk(o.counterparty.nipt)) c += 0.09;
  if (o.counterparty.name.length >= 4) c += 0.05;
  if (o.items.length) c += 0.04;
  if (o.nslf && o.nivf) c += 0.03;
  c -= 0.11 * o.fields_low.filter(x => x !== 'nslf' && x !== 'nivf').length;
  if (meta && meta.engine === 'ocr') c *= 0.62 + 0.38 * Math.min(100, Number(meta.imgConf) || 0) / 100;
  o.confidence = +Math.max(0.05, Math.min(0.99, c)).toFixed(2);
  const SOFT = ['nslf', 'nivf', 'iban'];        /* vlerësohen në formular, por s’bllokojnë regjistrimin vetë */
  o.will_auto = (S.autonomy >= 2) && o.confidence >= OCR_MIN_CONF && o.arith_ok && !o.cis_hit && !o.fields_low.filter(x => !SOFT.includes(x)).length;
  o.fields_low = [...new Set(o.fields_low)];
  delete o._fixed;
  return o;
}

/* ───────────────── rrjedha kryesore ───────────────── */
function ocrReset() {
  OCR.busy = false; OCR.stage = ''; OCR.log = []; OCR.file = null; OCR.sha = ''; OCR.out = null;
  OCR.text = ''; OCR.engine = ''; OCR.ms = 0; OCR.err = null; OCR.thumb = ''; OCR.pages = 0; OCR.route = ''; OCR.variants = [];
  OCR.prog = 0; OCR.label = ''; OCR_PROG = null;
}
async function ocrHandle(file) {
  const bad = ocrOk(file);
  if (bad) { toast('Nina: ' + bad); return null }
  ocrReset(); OCR.file = file; OCR.busy = true; render();
  const t0 = Date.now();
  try {
    const kind = ocrExtOf(file);
    const buf = new Uint8Array(await file.arrayBuffer());
    ocrProg(0.03, 'lexohet skedari');
    ocrLog('lexohet ' + (file.size / 1024).toFixed(0) + ' KB · ' + (kind === 'pdf' ? 'PDF' : 'foto'));
    OCR.sha = await ocrSha(buf);
    ocrProg(0.08, 'verifikohet sha256');
    ocrLog(OCR.sha ? 'sha256 = ' + OCR.sha.slice(0, 16) + '…' : 'sha256: s’mund të llogaritet (kontekst jo i sigurt) → dedupimi fiket');
    const dup = ocrDupOf(OCR.sha);
    if (dup) {
      OCR.err = 'Ky skedar është skanuar tashmë → dokumenti ' + (dup.inv_num || dup.id) + '. Hape aty, ose skano prapë me „Rishkano“.';
      OCR.dupId = dup.id; ocrLog(OCR.err); OCR.busy = false; ocrProg(1, 'ky skedar është skanuar'); render(); return null;
    }
    if (kind === 'image') {
      const c = await ocrImgToCanvas(file, 1800);
      OCR.thumb = c.toDataURL('image/jpeg', 0.6);
      OCR.thumbW = c.width; OCR.thumbH = c.height;
      ocrProg(0.13, 'përgatitet imazhi (bardhë e zi + anëzim)');
      ocrLog('ngarkohet motori lokal (tesseract · ' + OCR_LANGS + ') …');
      const r = await ocrReadImageCanvas(c);
      OCR.text = r.text; OCR.engine = 'lokal (tesseract, në pajisje)'; OCR.route = 'image→ocr';
      OCR.imgConf = r.conf; OCR.pages = 1;
      ocrLog('✔ ' + r.text.replace(/\s+/g, ' ').length + ' shkronja · besueshmëri motorit ' + Math.round(r.conf) + '% · anëzimi ' + r.angle + '°');
    } else {
      ocrProg(0.10, 'ngarkohet pdf.js'); ocrLog('ngarkohet pdf.js (lokal) …');
      const p = await ocrReadPdf(buf.buffer);
      OCR.text = p.text; OCR.pages = p.pages.length;
      OCR.engine = p.layered ? 'lokal (shtresa e tekstit në PDF)' : 'lokal (OCR mbi faqet e skanuara)';
      OCR.route = 'pdf→' + (p.layered ? 'text' : 'ocr');
      ocrLog('✔ ' + p.pages.length + ' faqe · ' + p.text.replace(/\s+/g, ' ').length + ' shkronja · ' + (p.layered ? 'ka shtresë teksti (pa OCR)' : 'pa shtresë teksti → OCR'));
      /* paraqit faqen e parë si pamje */
      try {
        const lib = await ocrPdf();
        const doc = await lib.getDocument({ data: buf.buffer, isEvalSupported: false }).promise;
        const pg = await doc.getPage(1), vp = pg.getViewport({ scale: 1 });
        const c = document.createElement('canvas'); c.width = 460; c.height = Math.round(460 * vp.height / vp.width);
        await pg.render({ canvasContext: c.getContext('2d'), viewport: pg.getViewport({ scale: c.width / vp.width }) }).promise;
        OCR.thumb = c.toDataURL('image/jpeg', 0.6);
        await doc.destroy();
      } catch (e) { }
    }
    if (!OCR.text.replace(/\s+/g, '').length) throw new Error('asnjë shkronjë s’u lexua — provo me dritë më të mirë ose „Saktësi maksimale“');
    ocrProg(0.86, 'nxirren fushat nga teksti');
    OCR.out = ocrParse(OCR.text, { cid: defCo(), engine: OCR.route.indexOf('ocr') >= 0 ? 'ocr' : 'pdf-text', imgConf: OCR.imgConf });
    OCR.out.cis_hit = ocrLocalHit(OCR.out);
    ocrLog('✔ ' + OCR.out.fields_low.length + ' fusha me dyshim · ∑ ' + (OCR.out.arith_ok ? '✓' : '✗') + ' · besueshmëri ' + Math.round(OCR.out.confidence * 100) + '%');
    OCR.ms = Date.now() - t0;
    ocrProg(1, 'gati · ' + (OCR.ms / 1000).toFixed(1) + ' s');
  } catch (e) {
    OCR.err = String((e && e.message) || e); ocrLog('✗ ' + OCR.err);
    ocrProg(OCR.prog, 'ndaloi: ' + OCR.err.slice(0, 40));
  }
  OCR.busy = false; OCR.stage = ''; OCR_PROG = null; render();
  return OCR.out;
}
/* dedupimi brenda regjistrit (kur CIS s’është i lidhur, kjo thotë hapur pse) */
function ocrLocalHit(o) {
  const n = String(o.inv_num || '').trim(); if (!n) return false;
  return (S.docs || []).some(d => d.inv_num === n && (!o.counterparty.nipt || (d.counterparty && d.counterparty.nipt === o.counterparty.nipt)));
}
/* rruga me çelës të lartë: Edge Function (upload në Storage + ocr-extract) */
async function ocrCloud() {
  if (!OCR.file) { toast('Së pari hidh foton ose PDF-në'); return }
  const cfg = typeof sbCfg === 'function' ? sbCfg() : null;
  if (!cfg) { OCR.err = 'Saktësia maksimale kërkon Supabase-in të konfiguruar (Cilësimet → Cloud). U përdor motori lokal.'; render(); return }
  OCR.busy = true; ocrProg(0.05, 'ngarkohet te ocr-extract'); render();
  try {
    const ext = ocrExtOf(OCR.file) === 'pdf' ? 'pdf' : (OCR.file.type.includes('png') ? 'png' : 'jpg');
    const path = 'docs/' + defCo() + '/' + (OCR.sha || ('t' + Date.now())) + '.' + ext;
    const cl = await sbCli();
    const up = await cl.storage.from('docs').upload(path, OCR.file, { upsert: false, contentType: OCR.file.type || 'application/octet-stream' });
    if (up && up.error) throw new Error('storage: ' + up.error.message);
    ocrProg(0.45, 'dërgohet te modeli në re');
    const r = await sbCall('ocr-extract', { path, company_id: defCo() });
    ocrProg(0.85, 'u kthyen fushat');
    const f = r.fields || {};                       /* OcrFields: nr · date · party_name · party_nipt · … */
    const cur = String(f.currency || (OCR.out && OCR.out.currency && OCR.out.currency.code) || 'ALL').toUpperCase();
    const rate = cur === 'ALL' ? 1 : Number((S.rates || {})[cur] || 0);
    const base = OCR.out || {};
    OCR.out = Object.assign({}, base, {
      inv_num: f.nr || base.inv_num || '', date: f.date || base.date || '',
      total_wo_vat: Number(f.total_wo_vat != null ? f.total_wo_vat : (base.total_wo_vat || 0)),
      vat: Number(f.vat != null ? f.vat : (base.vat || 0)),
      total: Number(f.total != null ? f.total : (base.total || 0)),
      counterparty: { name: f.party_name || (base.counterparty && base.counterparty.name) || '', nipt: f.party_nipt || (base.counterparty && base.counterparty.nipt) || null, country: (base.counterparty && base.counterparty.country) || 'Albania' },
      currency: { code: cur, rate: rate || 0 },
      nslf: f.iic || base.nslf || '', nivf: f.fic || base.nivf || '',
      items: (Array.isArray(f.items) && f.items.length ? f.items : (base.items || [])).map(it => ({
        name: String(it.name || 'Artikull'), qty: Number(it.qty || 0), unit_price: Number(it.unit_price || 0),
        unit: it.unit || 'copë', total: Number(it.line_total != null ? it.line_total : (it.total || 0)),
      })),
      confidence: Number(r.confidence != null ? r.confidence : (base.confidence || 0)),
      fields_low: Array.isArray(r.fields_low) ? r.fields_low : (base.fields_low || []),
      engine: 'cloud · ' + (r.model || 'vision') + (r.action ? ' · ' + r.action : ''),
    });
    const o = OCR.out;
    o.arith_ok = o.total > 0 && Math.abs(o.total_wo_vat + o.vat - o.total) <= Math.max(1, o.total * 0.005);
    if (!o.arith_ok && o.fields_low.indexOf('totals_arith') < 0) o.fields_low.push('totals_arith');
    o.will_auto = S.autonomy >= 2 && o.confidence >= OCR_MIN_CONF && o.arith_ok && !o.cis_hit && !o.fields_low.filter(x => !['nslf', 'nivf', 'iban'].includes(x)).length;
    OCR.cloud = { action: r.action || 'not_registered', doc_id: r.doc_id || null, path, note: r.note || null };
    OCR.engine = 'cloud';
    ocrLog('✔ ocr-extract: ' + (r.action || 'pai regjistrim') + (r.doc_id ? ' · doc ' + r.doc_id : '') + (r.note ? ' · ' + r.note : ''));
    if (r.action === 'registered' || r.action === 'review') {
      toast(r.action === 'registered' ? '✦ U regjistrua në re direkt — zbrit te Dokumentet për rifreskim' : '✦ Re e vendosën në radhën e përjashtimeve');
    }
  } catch (e) {
    OCR.err = null;
    ocrLog('✗ ' + String((e && e.message) || e) + ' → zbrit te motori lokal');
    toast('Ocr-extract s’uajt (' + String((e && e.message) || e).slice(0, 60) + ') — vazhdoi me motorin lokal');
    if (!OCR.out && OCR.file) { OCR.busy = false; await ocrHandle(OCR.file); return }
  }
  OCR.busy = false; OCR.stage = ''; render();
}

/* butoni i madh: pa skedar → hap zgjedhësin; me skedar → e lexon (ri)lexon */
function ocrRunNow() {
  if (!OCR.file) { const el = document.getElementById('ocrFile'); if (el) el.click(); return null }
  if (OCR.busy) return null;
  return ocrHandle(OCR.file);
}

/* ─────────── «Ç'u lexua» — ç'do fushë tregon rreshtin të cilin u mbështet ───────────
   Kjo është e vetmja mënyrë për të ditur nëse vlera erdhi nga dokumenti apo s'u lexua:
   vlera kërkohet tek teksti i papërpunuar (normalizuar pa hapsira/hathe) dhe rreshti
   përkatës printohet. Kur nuk gjendet, rreshti thotë ndjeshur — nuk shpiket burimi. */
function ocrFindLine(text, forms, pref) {
  const cand = (forms || []).map(f => ocrFold(f).replace(/[^a-z0-9]+/g, '')).filter(x => x.length >= 3);
  if (!cand.length) return null;
  const lines = String(text || '').split('\n');
  const has = (i) => { const flat = ocrFold(lines[i]).replace(/[^a-z0-9]+/g, ''); return cand.some(c => flat.indexOf(c) >= 0) };
  /* kur vlera shfaqet në disa rreshta (arta e tabelës + përmbledhja), zgjidhet ai me
     etiketën e fushës — p.sh. «Shuma totale me TVSH», jo rreshti i artikullit */
  const pre = pref ? new RegExp(pref, 'i') : null;
  for (let i = 0; i < lines.length; i++) if (has(i) && pre && pre.test(lines[i])) return { n: i + 1, line: String(lines[i]).trim().replace(/\s+/g, ' ') };
  for (let i = 0; i < lines.length; i++) if (has(i)) return { n: i + 1, line: String(lines[i]).trim().replace(/\s+/g, ' ') };
  return null;
}
const ocrMoney = (v) => (Number(v) || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function ocrReadBack(o, text) {
  if (!o) return [];
  const forms = (v) => { const n = Number(v) || 0; return [n.toFixed(2), String(Math.round(n)), ocrMoney(n)] };
  const dt = String(o.date || '');
  const low = o.fields_low || [];
  const rows = [
    ['name', 'Pala', o.counterparty && o.counterparty.name, [o.counterparty && o.counterparty.name]],
    ['nipt', 'NIPT', o.counterparty && o.counterparty.nipt, [o.counterparty && o.counterparty.nipt]],
    ['nr', 'Nr. faturës', o.inv_num, [o.inv_num, String(o.inv_num || '').replace(/[^0-9]/g, '')]],
    ['date', 'Data', dt, [dt, dt.split('-').reverse().join('.'), dt.split('-').reverse().join('-')]],
    ['total_wo_vat', 'Pa TVSH', o.total_wo_vat ? ocrMoney(o.total_wo_vat) + ' L' : '', forms(o.total_wo_vat), 'pa\\s*tvsh|premja|basis|net'],
    ['vat', 'TVSH', o.vat ? ocrMoney(o.vat) + ' L' : '', forms(o.vat), 'tvsh|vat|iva'],
    ['total', 'Total', o.total ? ocrMoney(o.total) + ' L' : '', forms(o.total), 'total|per\\s*pagese|paguaj|gross|me\\s*tvsh'],
    ['items', 'Artikuj', (o.items || []).length ? o.items.length + ' · ' + o.items.map(i => i.name).slice(0, 3).join(', ') : '', (o.items || []).map(i => i.name)],
    ['iban', 'IBAN', o.iban, [o.iban, String(o.iban || '').replace(/\s+/g, '')]],
    ['nslf', 'NSLF (IIC)', o.nslf, [o.nslf, String(o.nslf || '').replace(/-/g, '')]],
    ['nivf', 'NIVF (FIC)', o.nivf, [o.nivf, String(o.nivf || '').replace(/-/g, '')]],
  ];
  return rows.map(([k, label, value, fs, pref]) => ({
    k, label, value: String(value == null ? '' : value),
    src: ocrFindLine(text, fs, pref),
    miss: !String(value == null ? '' : value).trim(),
    soft: low.indexOf(k) >= 0,
  }));
}
function ocrReadHtml(o, text) {
  const rows = ocrReadBack(o, text);
  if (!rows.length) return '';
  return `<div class="ocr-read">${rows.map(r => `<div class="ocr-read-row${r.miss ? ' miss' : ''}">
      <span class="k">${esc(r.label)}</span>
      <b class="v">${r.miss ? 's’u lexua' : esc(r.value)}</b>
      <span class="src">${r.src ? '↳ rreshti ' + r.src.n + ' · «' + esc(r.src.line.slice(0, 96)) + '»'
        : (r.miss ? (r.soft ? '— lexohet vetëm nëse dokumenti e ka' : '— plotësoje te formulari') : '— vlerë e llogaritur, jo nga teksti')}</span>
    </div>`).join('')}</div>`;
}

/* ───────────────── pamja ───────────────── */
function vOCR() {
  const cid = defCo();
  const acts = (typeof ACTIVITIES !== 'undefined' ? ACTIVITIES : []).filter(a => a.company_id === cid);
  const whs = (typeof WAREHOUSES !== 'undefined' ? WAREHOUSES : []).filter(w => w.company_id === cid);
  const has = !!OCR.file, busy = !!OCR.busy;
  const goLbl = busy ? '◌ ' + (OCR.label || 'Po lexohet …')
    : (has ? '▶ Lexo faturën' + (OCR.out ? ' përsëri' : '') : '📷 Zgjidh foton ose PDF-në e faturës');
  const left = `<div class="card"><h3>Skanimi i dokumentit <span class="sub">foto ose PDF · lexohet në pajisje</span></h3>
    <div id="ocrDrop" class="ocr-drop ${has ? '' : 'big'}" onclick="document.getElementById('ocrFile').click()"
      ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')"
      ondrop="event.preventDefault();this.classList.remove('over');ocrDropFile(event.dataTransfer.files[0])">
      ${OCR.thumb ? `<img src="${OCR.thumb}" alt="pamja e skanuar">` : `<div class="ocr-drop-in"><b>📷 Hidh këtu foton e faturës</b>
        <span class="small muted">ose një PDF — kliko për të zgjedhur skedarin, ose Ctrl+V për imazhin e kopjuar</span></div>`}
    </div>
    <input type="file" id="ocrFile" accept="image/*,application/pdf" style="display:none" onchange="ocrDropFile(this.files[0])">
    <button class="btn primary ocr-go" id="ocrGo" onclick="ocrRunNow()" ${busy ? 'disabled' : ''}>${esc(goLbl)}</button>
    <div class="ocr-bar"><i id="ocrbar" style="width:${(OCR.prog * 100).toFixed(1)}%"></i></div>
    <div class="ocr-progline">
      <span id="ocrstage">${esc(OCR.stage || (has ? (OCR.out ? 'u lexua · ' + (OCR.ms / 1000).toFixed(1) + ' s · ' + OCR.pages + ' faqe' : 'gati të lexohet') : 'pritet një skedar'))}</span>
      <b id="ocrbarpct">${Math.round(OCR.prog * 100)}%</b>
      <span class="muted">${OCR.engine ? esc(OCR.engine) : 'motori: lokal, pa rrjet'}</span>
    </div>
    ${has ? `<div class="mini muted" style="margin-top:6px">📄 ${esc(String(OCR.file.name || 'skedar'))} · ${(OCR.file.size / 1024).toFixed(0)} KB</div>` : ''}
    ${busy ? '' : `<div class="ocr-more">
      <label class="btn sm ghost" style="cursor:pointer">📷 Foto me kamerën<input type="file" accept="image/*" capture="environment" style="display:none" onchange="ocrDropFile(this.files[0])"></label>
      <button class="btn sm ghost" ${has ? '' : 'disabled'} onclick="ocrRetry()">↻ Rishkano (cilësim tjetër)</button>
      <button class="btn sm ghost" ${has ? '' : 'disabled'} onclick="ocrCloud()">✨ Saktësi maksimale (cloud)</button>
    </div>`}
    <details class="ocr-tech"><summary class="small muted">⚙ Hollësi teknike${OCR.log.length ? ` (${OCR.log.length} rreshta)` : ''}${OCR.text ? ` · ${OCR.text.replace(/\s+/g, ' ').length} shkronja` : ''}</summary>
      <pre class="log" id="ocrlog" style="margin-top:8px">${esc(OCR.log.join('\n') || '# rruga: sha256 → dedupe → tekst/OCR → nxjerrje fushash → validim aritmetik → regjistër')}</pre>
      ${OCR.text ? `<details style="margin-top:8px"><summary class="small muted">Teksti i lexuar</summary><pre class="small" style="white-space:pre-wrap;max-height:180px;overflow:auto;margin-top:6px">${esc(OCR.text)}</pre></details>` : ''}
    </details>
    ${OCR.err ? `<div class="notice" style="margin-top:10px">⚠ ${esc(OCR.err)}${OCR.dupId ? ` · <a href="#" onclick="showDoc('${OCR.dupId}');return false">hape</a>` : ''}</div>` : ''}
  </div>`;
  let right = `<div class="card"><h3>Fushat e nxjerra</h3><div class="empty">${OCR.busy ? 'Duke lexuar dokumentin …' : 'Hidh një faturë dhe fushat mbushen vetë.<br><span class="small">Aplikacioni nuk llogarit asgjë vetë: shumat merren nga teksti i lexuar dhe verifikohen aritmetikisht (pa_tvsh + tvsh = total).</span>'}</div></div>`;
  if (!OCR.busy && OCR.out) {
    const o = OCR.out;
    const why = o.fields_low.length ? ' (arsye: ' + esc(o.fields_low.join(', ')) + ')'
      : (o.arith_ok ? ' (\u2211 \u2713, besueshm\u00ebri ' + Math.round(o.confidence * 100) + '% < ' + Math.round(OCR_MIN_CONF * 100) + '%)' : ' (\u2211 \u2717 \u2014 shumat s\u2019p\u00ebrputhen)');
    const FLOW = { f_name: 'name', f_nipt: 'nipt', f_num: 'inv_num', f_date: 'date', f_wo: 'total_wo_vat', f_vat: 'vat', f_tot: 'total' };
    const low = (f) => (o.fields_low || []).includes(FLOW[f] || f) ? 'low' : '';
    const fld = (k, l, v, t, ex) => `<div class="field"><b>${l}</b><input id="${k}" type="${t || 'text'}" step="${t === 'number' ? '0.01' : ''}" value="${esc(v == null ? '' : v)}" class="${low(k)}" ${ex || ''}><span>${t === 'number' ? '<span class="tag ' + (o.arith_ok ? 't-ok' : 't-warn') + '">' + (o.arith_ok ? '∑ ✓' : '∑ ✗') + '</span>' : (low(k) ? '<span class="mini muted">⚠ lexo sërish</span>' : '')}</span></div>`;
    right = `<div class="card"><h3>Fushat e nxjerra <span class="sub">besueshmëria ${confHtml(o.confidence)}</span></h3>
      ${ocrReadHtml(o, OCR.text)}
      <div class="mini muted" style="margin-bottom:8px">⌁ ${esc(o.engine)} · ${o.text_lines} rreshta të lexuar${o.items.length ? ' · ' + o.items.length + ' artikuj' : ''}</div>
      <div class="field"><b>Lloji</b><select id="f_kind">
        <option value="purchase" ${o.kind === 'purchase' ? 'selected' : ''}>Blerje malli (faturë furnitori)</option>
        <option value="expense" ${o.kind === 'expense' ? 'selected' : ''}>Shpenzim (kesh, pa TVSH)</option>
        <option value="sale" ${o.kind === 'sale' ? 'selected' : ''}>Shitje (ne e lëshuam)</option></select><span></span></div>
      ${fld('f_name', 'Pala', o.counterparty.name)}
      ${fld('f_nipt', 'NIPT', o.counterparty.nipt || '', 'text', (ocrNiptOk(o.counterparty.nipt) ? '' : 'placeholder="p.sh. K11524002R"'))}
      ${fld('f_num', 'Nr. faturës', o.inv_num)}
      ${fld('f_date', 'Data', o.date, 'date')}
      ${fld('f_wo', 'Pa TVSH', o.total_wo_vat, 'number')}
      ${fld('f_vat', 'TVSH', o.vat, 'number')}
      ${fld('f_tot', 'Total', o.total, 'number')}
      <div class="grid g2" style="gap:8px">
        <div class="field"><b>Aktiviteti</b><select id="f_act">${acts.map(a => `<option value="${a.id}" ${a.id === (S.activityId !== 'all' ? S.activityId : acts[0]?.id) ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select><span></span></div>
        <div class="field"><b>Magazina</b><select id="f_wh">${whs.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select><span></span></div>
      </div>
      <div class="field"><b>NSLF / NIVF</b><input id="f_nslf" value="${esc(o.nslf)}" placeholder="lexohen nga dokumenti"><input id="f_nivf" value="${esc(o.nivf)}" placeholder="nivf/fic"><span>${o.nslf ? '<span class="tag t-ok">' + (o.nivf ? 'të dyja ✓' : 'mangon NIVF') + '</span>' : '<span class="tag t-warn">jo të fiskalizuar</span>'}</span></div>
      <div class="field"><b>Regjistri</b><span>${o.cis_hit ? '<span class="tag t-warn">Kjo numër fature ekziston tashmë në regjistër — do shënohet si dëshmë, jo si faturë e re</span>' : '<span class="tag t-ok">S’ka përputhje — dokument i ri</span>'}</span><span></span></div>
      <div class="notice ${o.will_auto ? 'blue' : ''}" style="margin-top:10px">${o.will_auto
        ? 'Autonomia L' + S.autonomy + ': besueshm\u00ebri ' + Math.round(o.confidence * 100) + '% \u00b7 \u2211 \u2713 \u00b7 asnj\u00eb fush\u00eb me dyshim \u2192 <b>regjistrohet vet\u00eb</b>, me gjurm\u00eb n\u00eb audit.'
        : 'Dokumenta d\u00ebrgohet te <b>radha e p\u00ebrjashtimeve</b>' + why + ' \u2014 rregullo fushat e kuqe dhe regjistroje.'}</div>
      <div class="flex" style="justify-content:flex-end;margin-top:12px">
        <button class="btn" onclick="ocrReset();render()">Anulo</button>
        <button class="btn ghost" onclick="ocrSave()">Ruaj si skanim i papërpunuar</button>
        <button class="btn primary" onclick="ocrCommit(${o.will_auto ? 'true' : 'false'})">✓ ${o.will_auto ? 'Regjistro' : 'Rregullo & regjistro'}</button>
      </div>
    </div>`;
  }
  return `<div class="grid g2">${left}${right}</div>`;
}
function ocrDropFile(f) { if (f) ocrHandle(f) }
function ocrRetry() {
  if (!OCR.file) { toast('Hidh së pari skedarin'); return }
  const keep = OCR.file; ocrReset(); OCR.file = keep;
  (async () => {
    OCR.busy = true; ocrProg(0.06, 'rikohet me cilësim të lartë'); render();
    try {
      const c = await ocrImgToCanvas(keep, 2400);
      OCR.thumb = c.toDataURL('image/jpeg', 0.6);
      ocrProg(0.14, '2 400 px · psm 3'); ocrLog('rikohet me 2 400 px + psm i ndryshuar');
      ocrProgStep(0.14, 0.32, 'psm 3 · rrjedhë e lirshme');
      const a = await ocrTessImage(c, '3');
      ocrProgStep(0.46, 0.32, 'psm 11 · çfarëdo orientimi');
      const b = await ocrTessImage(c, '11');
      OCR_PROG = null; ocrProg(0.82, 'krahasohen variantet');
      const best = b.text.replace(/\s+/g, '').length > a.text.replace(/\s+/g, '').length ? b : a;
      OCR.text = best.text; OCR.imgConf = best.conf; OCR.engine = 'lokal (tesseract · cilësim i lartë)';
      OCR.out = ocrParse(OCR.text, { cid: defCo(), engine: 'ocr', imgConf: best.conf });
      OCR.out.cis_hit = ocrLocalHit(OCR.out);
      ocrLog('✔ ' + OCR.text.replace(/\s+/g, ' ').length + ' shkronja');
      ocrProg(1, 'gati');
    } catch (e) { OCR.err = String((e && e.message) || e); ocrProg(OCR.prog, 'ndaloi: ' + OCR.err.slice(0, 40)) }
    OCR.busy = false; OCR.stage = ''; OCR_PROG = null; render();
  })();
}
function ocrFields() {
  const g = (id) => { const el = document.getElementById(id); return el ? el.value : '' };
  const o = OCR.out || {};
  return {
    kind: g('f_kind'), name: g('f_name'), nipt: g('f_nipt'), inv_num: g('f_num'), date: g('f_date'),
    wo: +g('f_wo') || 0, vat: +g('f_vat') || 0, tot: +g('f_tot') || 0, act: g('f_act'), wh: g('f_wh'),
    nslf: g('f_nslf'), nivf: g('f_nivf'),
  };
}
function ocrSave() { ocrCommit(false, true) }
function ocrCommit(auto, raw) {
  const f = ocrFields(), o = OCR.out || {};
  if (!raw) {
    if (!f.name) { toast('Vendos emrin e palës'); const el = document.getElementById('f_name'); if (el) el.focus(); return }
    if (!(f.tot > 0) && !(f.wo > 0)) {
      toast('Totali s’u lexua (0) — plotësoje ose ruaje si skanim i papërpunuar');
      const el = document.getElementById('f_tot'); if (el) el.focus(); return;
    }
  }
  const low = o.fields_low || [];
  const willAuto = !raw && !!o.will_auto && S.autonomy >= 2;
  const d = {
    id: 'd' + Date.now(), company_id: defCo(), activity_id: f.act || (S.activityId !== 'all' ? S.activityId : (typeof ACTIVITIES !== 'undefined' ? ACTIVITIES.filter(a => a.company_id === defCo())[0]?.id : null)),
    warehouse_id: f.wh || null, kind: f.kind, source: 'ocr', date: f.date || TODAY,
    counterparty: { name: f.name, nipt: f.nipt || null, country: o.counterparty?.country || 'Albania' },
    inv_num: f.inv_num, total_wo_vat: f.wo, vat: f.vat, total: f.tot || f.wo + f.vat,
    fic: (typeof normFic === 'function' ? normFic(f.nivf || '') : (f.nivf || '').slice(0, 40)) || null,
    iic: (typeof normIic === 'function' ? normIic(f.nslf || '') : (f.nslf || '').slice(0, 64)) || null,
    type_of_inv: o.type_of_inv || 'NONCASH', confidence: o.confidence || 0,
    status: willAuto ? 'posted' : 'review', items: (o.items || []).map(x => ({ name: x.name, qty: x.qty, unit_price: x.unit_price, unit: x.unit, total: x.total })),
    description: o.description || '', currency: o.currency,
    extraction: {
      model: o.engine || 'lokal', prompt_version: 'v4', engine: OCR.route || 'image→ocr', sha256: OCR.sha || null,
      fields_low: low, cis_hit: !!o.cis_hit, ms: OCR.ms, pages: OCR.pages, motor_conf: Math.round(OCR.imgConf || 0),
      decided_by: willAuto ? 'autopilot L' + S.autonomy : 'pending', raw: raw ? 1 : 0,
    },
    _new: true, created_at: nowStr(),
  };
  if (d.extraction.cis_hit) d.duplicate_of = d.inv_num;
  S.docs.unshift(docNorm(d));
  audit((willAuto ? 'Autopilot regjistroi nga skanimi' : 'Skanimi u dergua në radhën e përjashtimeve') + ' · ' + (d.inv_num || 'pa numër') + ' (' + d.counterparty.name + ', ' + fmt(d.total) + ')');
  ocrReset(); save(); go(willAuto ? 'inbox' : 'review');
  toast(willAuto ? '✓ U regjistrua automatikisht (besueshmëri ≥ ' + Math.round(OCR_MIN_CONF * 100) + '%).' : 'U vendos në radhën e përjashtimeve — ' + (low.length ? 'fushat me dyshim: ' + low.join(', ') : 'verifikoji shumat'));
}
/* Ctrl+V imazh i kopjuar → skanim (vetëm kur pamja është e hapur) */
try {
  if (typeof document !== 'undefined' && document.addEventListener && !window.__ocrPasteOn) {
    window.__ocrPasteOn = 1;
    document.addEventListener('paste', (e) => {
      if (typeof S === 'undefined' || S.view !== 'ocr' || !e.clipboardData) return;
      const it = [...(e.clipboardData.items || [])].find(x => x.type && x.type.startsWith('image/'));
      if (!it) return;
      const f = it.getAsFile();
      if (f) { e.preventDefault(); ocrHandle(f) }
    });
  }
} catch (e) { }
