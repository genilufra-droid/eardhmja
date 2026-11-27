/* ============ 9. KANALI FISKAL: dokumenti nga easyPos (Self Care) + Web Share + QR ============ */
const b64s = s => Buffer.from(s, 'utf8').toString('base64');
const fiskDoc = () => { const d = S.docs.find(x => x.iic && x.kind === 'sale' && (x.items || []).length); if (!d) throw new Error('s’ka faturë shitjeje me IIC/artikuj'); return d };
const noNav = () => { const o = globalThis.navigator; globalThis.navigator = { userAgent: 'node' }; return () => { globalThis.navigator = o } };
const navWith = obj => { const o = globalThis.navigator; globalThis.navigator = obj; return () => { globalThis.navigator = o } };
class ShimFile { constructor(parts, name, opt) { this.name = name; this.type = (opt && opt.type) || ''; this.size = parts.reduce((t, p) => t + (p && p.length ? p.length : 0), 0) } }
const fetchJson = (obj, ct) => { const rec = { calls: [] }; const f = async (url, init) => { rec.calls.push({ url, init }); return { ok: true, status: 200, headers: { get: h => String(h || '').toLowerCase() === 'content-type' ? ct : '' }, json: async () => obj, arrayBuffer: async () => new Uint8Array(Buffer.from(obj.file || '', 'base64')).buffer } }; return { f, rec } };
await t('KËRKESA NDaj EASYPOS: URL, POST, Authorization dhe trupi { iic, pdfType, lang } — pa fusha shtesë', async () => {
  M.fiskSet('base', 'https://cloud.easypos.al'); M.fiskSet('token', 'tok-TEST-9f2c'); M.fiskSet('pdfType', 'eInvoice');
  const d = fiskDoc(); const { f, rec } = fetchJson({ file: b64s('%PDF-1.4\n%ej teste nga easyPos\n%%EOF\n') }, 'application/json');
  globalThis.fetch = f; const rest = noNav();
  let r; try { r = await M.waSendDoc(d.id) } finally { rest(); delete globalThis.fetch }
  if (!rec.calls.length) throw new Error('s’u thirrur fare easyPos');
  const c = rec.calls[0];
  const want = 'https://cloud.easypos.al/fiscalisation-service/v1/invoice/pdf';
  if (c.url !== want) throw new Error('URL: ' + c.url);
  if (c.init.method !== 'POST') throw new Error('methoda: ' + c.init.method);
    if (!/Bearer tok-TEST-9f2c/.test(c.init.headers.Authorization || '')) throw new Error('Authorization: ' + c.init.headers.Authorization);
  const body = JSON.parse(c.init.body);
  if (JSON.stringify(Object.keys(body).sort()) !== JSON.stringify(['iic', 'lang', 'pdfType'])) throw new Error('fushat e trupit: ' + Object.keys(body).join(','));
  if (body.iic !== d.iic) throw new Error('iic: ' + body.iic);
  if (body.pdfType !== 'eInvoice' || body.lang !== 'sq') throw new Error('pdfType/lang: ' + body.pdfType + '/' + body.lang);
  if (!/^easyPos/.test(r.from)) throw new Error('from: ' + r.from);
  if (r.mime !== 'application/pdf') throw new Error('mime: ' + r.mime);
  return 'ok: ' + c.url + ' · trupi { iic: ' + body.iic.slice(0, 8) + '…, pdfType: eInvoice, lang: sq } → ' + r.bytes + ' B';
});
await t('FORMATI i zgjedhur ndjek pdfType (eInvoice/A4 → PDF, receipt → PNG)', async () => {
  const d = fiskDoc(); const out = [];
  for (const tp of ['eInvoice', 'A4', 'receipt']) {
    M.fiskSet('pdfType', tp);
    const { f } = fetchJson({ file: b64s(tp === 'receipt' ? '\x89PNG\r\n\x1a\nbinar' : '%PDF-1.4\n…\n%%EOF\n') }, 'application/json');
    globalThis.fetch = f; const rest = noNav(); let r;
    try { r = await M.waSendDoc(d.id) } finally { rest(); delete globalThis.fetch }
    const ext = tp === 'receipt' ? 'png' : 'pdf';
    if (!r.name.endsWith('.' + ext)) throw new Error(tp + ' → ' + r.name);
    if (r.mime !== (tp === 'receipt' ? 'image/png' : 'application/pdf')) throw new Error(tp + ' mime ' + r.mime);
    out.push(tp + ':' + r.name + '(' + r.mime + ')');
  }
  M.fiskSet('pdfType', 'eInvoice');
  return 'ok: ' + out.join(' · ');
});
await t('PA TOKEN / PA RRJET: dokumentin e gjeneron këtu, si faturë A4 sipas elementëve të DPT-së', async () => {
  const d = fiskDoc(); M.fiskSet('token', ''); const rest = noNav();
  let called = 0; globalThis.fetch = async () => { called++; throw new Error('s’duhet thirrur') };
  let r; try { r = await M.waSendDoc(d.id) } finally { rest(); delete globalThis.fetch }
  if (called) throw new Error('u thirrur easyPos pa token');
  if (!/paraqitje vendase/.test(r.from)) throw new Error('from: ' + r.from);
  if (r.state !== 'unsupported') throw new Error('state: ' + r.state);
  if (r.mime !== 'application/pdf' || r.bytes < 1200) throw new Error('bytes: ' + r.bytes);
  return 'ok: pa token → ' + r.name + ' (' + r.bytes + ' B), ' + r.from;
});
await t('FATURA VENDASE: të dhënat e detyrueshme sipas Ligjit 87/2019 §9 + Udhëzimit 16/2020', async () => {
  const d = fiskDoc();
  const u8 = M.pdfFiskLocal(d); const t = Buffer.from(u8).toString('latin1');
  const need = ['FATUR\u00cb E FISKALIZUAR', 'Num\u00ebruesi', 'Data / ora', 'NIPT', 'Baza', 'TVSH', 'TOTALI',
    'NIVF \\(FIC\\)', 'NSLF \\(IIC\\)', 'Ligjin nr. 87/2019', 'Udh\u00ebzimin nr. 16/2020',
    d.iic, d.fic, d.inv_num, 'Dokument i l\u00ebshuar', 'Verifikimi n\u00eb DPT',
    'efiskalizimi-app.tatime.gov.al/invoice-check/#/verify?iic=' + d.iic];
  const miss = need.filter(x => !t.includes(x));
  if (miss.length) throw new Error('mungon në PDF: ' + miss.join(' | '));
  if (!/^%PDF-1\.[45]/.test(t)) throw new Error('jo PDF: ' + t.slice(0, 12));
  const pages = (t.match(/\/Type \/Page[^s]/g) || []).length;
  if (!pages) throw new Error('pa faqe');
  const dir = fs.mkdtempSync(path.join(root, '.fisk-test-')); const f = path.join(dir, 'fisk-local.pdf');
  fs.writeFileSync(f, Buffer.from(u8));
  const py = pyv(PY_PDF, f);
  fs.rmSync(dir, { recursive: true, force: true });
  if (!py) throw new Error('PDF i pavlefshëm (stride/kid/offset) — pyv dha null');
  const strs = [...t.matchAll(/\((.*?)\) Tj/gs)].map(m => m[1]).filter(x => x.includes('?'));
  const keq = strs.filter(x => !x.includes('invoice-check/#/verify?iic='));
  if (keq.length) throw new Error('ka ? jashtë URL-së së verifikimit: ' + keq[0].slice(0, 60));
  return 'ok: ' + u8.length + ' B · ' + pages + ' faqe A4 · NIVF/NSLF/TVSH/QR brenda · ' + py.replace(/\s+/g, ' ').trim().slice(0, 70);
});
await t('QR i VERIFIKIMIT: strukturë ISO/IEC 18004 (finder, timing, dark module, maska)', async () => {
  const d = fiskDoc(); const url = M.DPT_VERIFY + d.iic;
  const q = M.qrEncode(url, { ecc: 'M' }); const n = q.size;
  if (n !== 17 + 4 * q.version) throw new Error('përmasa ' + n + ' ≠ 17+4·' + q.version);
  if (q.rows.some(r => r.length !== n)) throw new Error('rreshta me gjatësi të ndryshme');
  for (const cyx of [[3, 3], [3, n - 4], [n - 4, 3]])
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const lv = Math.max(Math.abs(dy), Math.abs(dx)); const want = (lv === 2) ? 0 : 1;
      if (q.rows[cyx[0] + dy][cyx[1] + dx] !== want) throw new Error('finder pattern në (' + (cyx[0] + dy) + ',' + (cyx[1] + dx) + ')');
    }
  for (let i = 8; i < n - 8; i++) { if (q.rows[6][i] !== (i % 2 === 0 ? 1 : 0)) throw new Error('timing rresht 6 te ' + i); if (q.rows[i][6] !== (i % 2 === 0 ? 1 : 0)) throw new Error('timing kolonë 6 te ' + i) }
  if (q.rows[n - 8][8] !== 1) throw new Error('moduli i errët mungon');
  if (q.mask < 0 || q.mask > 7) throw new Error('maska: ' + q.mask);
  let dark = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dark += q.rows[y][x];
  const pr = dark / (n * n); if (pr < 0.3 || pr > 0.7) throw new Error('raporti i errët ' + (pr * 100).toFixed(0) + '%');
  const v = M.qrPick(new TextEncoder().encode(url), 'M');
  if (v !== q.version) throw new Error('qrPick ' + v + ' ≠ ' + q.version);
  return 'ok: v' + q.version + ' ' + n + '×' + n + ' mask ' + q.mask + ' · ' + (pr * 100).toFixed(0) + '% e errët · ' + url.length + ' karaktere';
});
await t('WEB SHARE: WhatsApp-i merr File-in (emër + application/pdf + tekst); anulimi s’hap wa.me', async () => {
  const d = fiskDoc(); M.fiskSet('token', 'tok-SHARE'); globalThis.File = ShimFile;
  const { f } = fetchJson({ file: b64s('%PDF-1.4\n%nga easyPos\n%%EOF\n') }, 'application/json');
  globalThis.fetch = f;
  let got = null; const rest = navWith({ canShare: o => !!(o && o.files && o.files.length), share: async o => { got = o } });
  let r; try { r = await M.waSendDoc(d.id) } finally { rest(); delete globalThis.fetch }
  if (r.state !== 'shared') throw new Error('state: ' + r.state);
  if (!got || !got.files || got.files.length !== 1) throw new Error('files: ' + (got && got.files && got.files.length));
  const file = got.files[0];
  const want = 'Fature-fiskale-' + d.inv_num.replace(/[^\w.-]/g, '-') + '.pdf';
  if (file.name !== want) throw new Error('emri: ' + file.name + ' ≠ ' + want);
  if (file.type !== 'application/pdf') throw new Error('mime: ' + file.type);
  if (file.size < 20) throw new Error('përmasa: ' + file.size);
  if (!(got.text || '').includes('Fatura ' + d.inv_num)) throw new Error('teksti: ' + (got.text || '').slice(0, 40));
  let opened = 0, dl = 0; const ce = document.createElement;
  globalThis.document.createElement = id => { const e = ce(id); const k = e.click; e.click = () => { dl++; return k() }; return e };
  const winOpen0 = globalThis.window && globalThis.window.open;   /* s’zëvendësohet window-i (humbiste hook-ut e shtresës) — patchohet vetëm open */
  if (globalThis.window) globalThis.window.open = () => { opened++; return null };
  const rest2 = navWith({ canShare: () => true, share: async () => { const e = new Error('anuluar'); e.name = 'AbortError'; throw e } });
  let r2; try { r2 = await M.waSendDoc(d.id) } finally { rest2(); globalThis.document.createElement = ce; if (globalThis.window) globalThis.window.open = winOpen0 }
  if (r2.state !== 'cancelled') throw new Error('anulimi → ' + r2.state);
  if (opened || dl) throw new Error('pas anulimit u hap diçka (open ' + opened + ', download ' + dl + ')');
  M.fiskSet('token', '');
  return 'ok: share → ' + file.name + ' (' + file.size + ' B) + tekst; AbortError → asnjë hapje';
});
await t('PA WEB SHARE (desktop): skedari shkarkohet dhe hapet wa.me me tekstin e faturës', async () => {
  const d = fiskDoc(); M.fiskSet('token', 'tok-DESK'); globalThis.File = ShimFile;
  const { f } = fetchJson({ file: b64s('%PDF-1.4\n%desktop test\n%%EOF\n') }, 'application/json');
  globalThis.fetch = f;
  let url = ''; const winOpen1 = globalThis.window && globalThis.window.open;
  if (globalThis.window) globalThis.window.open = u => { url = u; return null };
  const names = []; const ce = document.createElement;
  globalThis.document.createElement = id => { const e = ce(id); const k = e.click; e.click = () => { names.push(e.download); return k() }; return e };
  const rest = noNav(); let r;
  try { r = await M.waSendDoc(d.id) } finally { rest(); globalThis.document.createElement = ce; delete globalThis.fetch; if (globalThis.window) globalThis.window.open = winOpen1 }
  if (r.state !== 'unsupported') throw new Error('state: ' + r.state);
  if (names.length !== 1 || !/^Fature-fiskale-.*\.pdf$/.test(names[0])) throw new Error('shkarkimi: ' + JSON.stringify(names));
  if (!/^https:\/\/wa\.me\/\S*\?text=/.test(url)) throw new Error('wa.me: ' + (url || '(s’hap)'));
  if (!decodeURIComponent(url).includes('Fatura ' + d.inv_num)) throw new Error('teksti i wa.me pa numrin e faturës');
  M.fiskSet('token', '');
  return 'ok: ' + names[0] + ' + ' + url.slice(0, 22) + '…';
});
await t('DOKUMENT PA IIC: s’bëhet kërkesë ndaj easyPos, vetëm paraqitja vendase, pa QR të rremë', async () => {
  const d = fiskDoc(); const kop = Object.assign({}, d, { id: 'd-noiic', iic: '', inv_num: '999/2026' });
  S.docs.push(kop); M.fiskSet('token', 'tok-NOIIC');
  let called = 0; globalThis.fetch = async () => { called++; throw new Error('kapric') };
  const rest = noNav(); let r;
  try { r = await M.waSendDoc('d-noiic') } finally { rest(); delete globalThis.fetch; S.docs.pop() }
  if (called) throw new Error('u kërkua dokument nga easyPos pa IIC');
  if (!/paraqitje vendase/.test(r.from)) throw new Error('from: ' + r.from);
  const t = Buffer.from(M.pdfFiskLocal(kop)).toString('latin1');
  if (!/nuk ka IIC/.test(t)) throw new Error('fatura pa IIC s’e deklaron në dokument');
  if (/verify\?iic=($|\))/.test(t)) throw new Error('QR me IIC bosh');
  M.fiskSet('token', '');
  return 'ok: pa IIC → ' + r.from + ' (' + r.bytes + ' B), pa QR të rremë';
});
await t('SKEMA e skedarit fiskal: emri ndjek numrin e faturës; endpoint + trup i qëndrueshëm', async () => {
  const d = fiskDoc();
  const a = M.fiskFileName(d, 'pdf'), b = M.fiskFileName(d, 'png');
  if (!/^Fature-fiskale-[\w.-]+\.pdf$/.test(a) || !/\.png$/.test(b)) throw new Error(a + ' / ' + b);
  if (/[\/\\]/.test(a + b)) throw new Error('emër me rrëzë: ' + a);
  const ep = M.fiskEndpoint(d), bd = M.fiskBody(d);
  if (/\/$/.test(ep)) throw new Error('URL me / në fund: ' + ep);
  if (!/\/fiscalisation-service\/v1\/invoice\/pdf$/.test(ep)) throw new Error('endpoint: ' + ep);
  if (JSON.stringify(Object.keys(bd)) !== JSON.stringify(['iic', 'pdfType', 'lang'])) throw new Error('renditja e fushave: ' + Object.keys(bd).join(','));
  if (M.FISK_TYPES.length !== 3 || M.FISK_TYPES[0][0] !== 'eInvoice') throw new Error('formatet: ' + M.FISK_TYPES.map(x => x[0]).join(','));
  M.fiskSet('base', 'https://cloud.easypos.al/'); 
  if (/\/\/fiscalisation/.test(M.fiskEndpoint(d))) throw new Error('double slash pas base me /');
  M.fiskSet('base', 'https://cloud.easypos.al');
  return 'ok: ' + a + ' · ' + ep + ' · ' + JSON.stringify(bd).slice(0, 44) + '…';
});
await t('vWa: karta e kanalit fiskal + 📲 që thërret waSendDoc (jo link i fiksuar wa.me)', async () => {
  const h = M.vWa();
  const base0 = M.fiskCfg().base;
  for (const need of ['Kanali fiskal (easyPos Self Care)', 'fiscalisation-service/v1/invoice/pdf', 'waSendDoc(', 'pdfType, lang', 'value="' + base0 + '"', 'Vet\u00ebm tekst'])
    if (!h.includes(need)) throw new Error('mungon: ' + need);
  const opts = (h.match(/<option value="(eInvoice|A4|receipt)"/g) || []).length;
  if (opts !== 3) throw new Error('opsione formatesi: ' + opts);
  const butoni = (h.match(/<button class="btn sm primary"[^>]*onclick="waSendDoc\('/g) || []).length;
  if (butoni < 1) throw new Error('asnjë buton 📲 me waSendDoc në vWa (' + butoni + ')');
  const pres = Math.min(40, M.waQueue().open.length);   /* sa rreshta ka radha e kujtesave */
  const th = h.split('waSendDoc(').length - 1;
  if (th < pres || th > pres + 8) throw new Error('📲 → waSendDoc ' + th + ' herë, priteshin ' + pres);
  const row = (M.vInbox().match(/<tr class="clickable[\s\S]*?<\/tr>/) || [''])[0];
  if (!row.includes('waSendDoc(')) throw new Error('kolona e veprimeve s’thërret waSendDoc');
  if (!/Recepta \(pdfType: receipt/.test(h)) throw new Error('formati i receptës s’është në listë');
  return 'ok: konfigurimi (base/token/formati) brenda pamjes · ' + th + ' butona 📲 → waSendDoc';
});
await t('ruajtja: konfigurimi fiskal kalon në localStorage dhe rikthehet', async () => {
  M.fiskSet('base', 'https://selfcare.example.al'); M.fiskSet('token', 'ALPHA-42'); M.fiskSet('pdfType', 'A4');
  const raw = store.get('autopilot_proto_v1') || localStorage.getItem('autopilot_proto_v1');
  if (!raw) throw new Error('asnjë gjurmë në localStorage');
  const j = JSON.parse(raw);
  if (!j.fisk || j.fisk.token !== 'ALPHA-42' || j.fisk.pdfType !== 'A4') throw new Error('fisk: ' + JSON.stringify(j.fisk));
  M.fiskSet('token', ''); M.fiskSet('pdfType', 'eInvoice'); M.fiskSet('base', 'https://cloud.easypos.al');
  return 'ok: ' + JSON.stringify(j.fisk).slice(0, 78) + '…';
});
