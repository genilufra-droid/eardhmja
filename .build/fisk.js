/* ════════════════ §5.8d Kanal fiskal: dokumenti nga easyPos (Self Care) + dërgesa ════════════════
   Parimi: dokumenti fiskal NUK vizatohet nga këtu kur easyPos mund ta japë — merret si file:
     POST {base}/fiscalisation-service/v1/invoice/pdf   body: { iic, pdfType, lang }   → base64 PDF/PNG
   pastaj i jepet WhatsApp-it me Web Share API (navigator.share({files})), që në telefon
   të mbërrijë skedari i vërtetë, jo tekst i copy-pastuar.
   Vetëm kur s'ka IIC / token / rrjet bëhet paraqitje vendase, dhe ajo nuk është sipas shijes:
   mban elementët e detyrueshëm të Ligjit nr. 87/2019 (ndryshuar) §9 + Udhëzimit nr. 16/2020 të DPT. */

const DPT_VERIFY = 'https://efiskalizimi-app.tatime.gov.al/invoice-check/#/verify?iic=';
const FISK_TYPES = [['eInvoice', 'e-Fatura A4 (pdfType: eInvoice)'], ['A4', 'Fatura A4 (pdfType: A4)'], ['receipt', 'Recepta (pdfType: receipt → PNG)']];
const fiskR2 = n => Math.round((n || 0) * 100) / 100;

function fiskCfg() {
  if (!S.fisk) S.fisk = { base: 'https://cloud.easypos.al', token: '', pdfType: 'eInvoice', lang: 'sq' };
  if (!S.fisk.pdfType) S.fisk.pdfType = 'eInvoice';
  if (!S.fisk.lang) S.fisk.lang = 'sq';
  return S.fisk;
}
function fiskSet(k, v) {
  fiskCfg()[k] = String(v == null ? '' : v).trim();
  audit('Kanali fiskal · ' + k + ': ' + (k === 'token' ? (S.fisk.token ? 'u vendos (····' + S.fisk.token.slice(-4) + ')' : 'u pastrua') : S.fisk[k]));
  save(); render();
}
/* token-i real i kompanisë (COMPANIES.easypos_token) ka përparësi ndaj atij global */
function fiskTokenFor(d) {
  const c = (co(d.company_id) || {}); const t = String(c.easypos_token || '');
  const real = t && t.indexOf('•') < 0 && t.indexOf('·') < 0;
  return real ? t : (String(fiskCfg().token || '').trim());
}
function fiskReady(d) { return !!(d && d.iic && fiskCfg().base && fiskTokenFor(d)) }
function fiskEndpoint(d) { return String(fiskCfg().base || '').replace(/\/+$/, '') + '/fiscalisation-service/v1/invoice/pdf' }
function fiskBody(d) { const c = fiskCfg(); return { iic: d.iic, pdfType: c.pdfType || 'eInvoice', lang: c.lang || 'sq' } }

function b64ToU8(s) {
  const t = String(s || '').replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (!t || t.length % 4) return null;
  let bin = '';
  try { bin = atob(t) } catch (e) { return null }
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
/* pranon si base64 (në JSON si në tekster të pastër) ashtu edhe bajtat PDF/PNG */
function fiskBytes(x) {
  if (!x) return null;
  if (x instanceof Uint8Array) return x.length ? x : null;
  if (typeof ArrayBuffer !== 'undefined' && x instanceof ArrayBuffer) return new Uint8Array(x);
  if (typeof x === 'object') return fiskBytes(x.file || x.pdf || x.base64 || x.data || x.content || x.result);
  const s = String(x).trim();
  if (!s) return null;
  if (s.charAt(0) === '{') { try { return fiskBytes(JSON.parse(s)) } catch (e) { return null } }
  const u = b64ToU8(s);
  if (u && u.length) return u;
  const raw = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i) & 0xFF;
  return raw;
}
/* --- dokumenti fiskal nga easyPos Cloud API: Promise<{bytes,mime,name,kind}> --- */
function fiskFetch(d, opt) {
  opt = opt || {};
  if (!fiskReady(d)) return Promise.reject(new Error(!d.iic ? 'dokumenti pa IIC (NSLF)' : 'easyPos: base URL ose token i pamungesë'));
  const f = opt.fetch || (typeof fetch === 'function' ? fetch : null);
  if (!f) return Promise.reject(new Error('fetch nuk është i disponueshëm këtu'));
  const isRec = /receipt/i.test(fiskBody(d).pdfType || '');
  const p = f(fiskEndpoint(d), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: isRec ? 'image/png, application/pdf' : 'application/pdf', Authorization: 'Bearer ' + fiskTokenFor(d) },
    body: JSON.stringify(fiskBody(d)),
  });
  return Promise.resolve(p).then(r => {
    if (r && r.ok === false) throw new Error('easyPos ' + (r.status || 'HTTP') + (r.statusText ? ' ' + r.statusText : ''));
    const ct = (r && r.headers && r.headers.get ? r.headers.get('content-type') : '') || '';
    if (/json/i.test(ct)) return r.json().then(j => { const u = fiskBytes(j); if (!u) throw new Error('JSON pa përmbajtje dokumenti'); return u });
    if (r && typeof r.arrayBuffer === 'function') return r.arrayBuffer().then(b => { const u = fiskBytes(new Uint8Array(b)); if (!u) throw new Error('përgjigje bosh'); return u });
    const u = fiskBytes(r && (r.body != null ? r.body : r));
    if (!u) throw new Error('përgjigje e panjohur');
    return Promise.resolve(u);
  }).then(u8 => {
    if (!u8 || !u8.length) throw new Error('dokument bosh nga easyPos');
    return { bytes: u8, mime: isRec ? 'image/png' : 'application/pdf', ext: isRec ? 'png' : 'pdf', kind: 'easyPos · ' + fiskBody(d).pdfType };
  });
}
function fiskFileName(d, ext) { return 'Fature-fiskale-' + String(d.inv_num || d.id).replace(/[^\w.-]/g, '-') + '.' + (ext || 'pdf') }

/* --- Web Share API: skedari i vërtetë shkon në WhatsApp (fallback → wa.me) --- */
function shareFile(pack, opt) {
  const n = (opt && opt.navigator) || (typeof navigator !== 'undefined' ? navigator : null);
  if (!n || typeof n.share !== 'function' || !pack || !pack.file) return Promise.resolve('unsupported');
  if (typeof n.canShare === 'function') { let ok = false; try { ok = !!n.canShare({ files: [pack.file] }) } catch (e) { ok = false } if (!ok) return Promise.resolve('unsupported') }
  return Promise.resolve(n.share({ title: pack.file.name, text: pack.text || '', files: [pack.file] }))
    .then(() => 'shared', e => (e && e.name === 'AbortError') ? 'cancelled' : 'unsupported');
}

/* --- Paraqitja vendase: elementët e detyrueshëm sipas standardit DPT (A4 vertikale) --- */
function pdfFiskLocal(d) {
  const c = co(d.company_id) || { name: '—', nipt: '—', city: '—' };
  const a = act(d.activity_id) || { name: '—' };
  const w = wh(d.warehouse_id) || { name: '—' };
  docNorm(d);
  const raw = (d.items || []).filter(l => l && (l.name || l.line_total));
  const rate = d.total_wo_vat > 0 ? Math.round(d.vat / d.total_wo_vat * 1000) / 10 : 0;
  const base = raw.length ? fiskR2(d.total_wo_vat) : fiskR2(d.total);
  const vat = raw.length ? fiskR2(d.vat) : 0;
  const lines = raw.length ? raw : [{ name: (d.expense_cat ? 'Shpenzim · ' + d.expense_cat : 'Shërbim / mall i përgjithshëm'), qty: 1, unit: 'copë', unit_price: base, line_total: base }];
  const rows = lines.map((l, i) => {
    const lt = fiskR2(l.line_total != null ? l.line_total : (l.qty || 1) * (l.unit_price || 0));
    const v = rate ? fiskR2(lt * rate / 100) : 0;
    return [String(i + 1), l.name, String(rq(l)), l.unit || 'copë', fmt(l.unit_price || 0), rate ? rate + '%' : '0%', fmt(lt), fmt(v), fmt(fiskR2(lt + v))];
  });
  rows.push(['', 'TOTALI', '', '', '', '', fmt(base), fmt(vat), fmt(fiskR2(base + vat))]);
  const url = d.iic ? DPT_VERIFY + d.iic : '';
  const bl = [{ t: 'title' },
  { t: 'kv', rows: [['Numëruesi', d.inv_num || '—'], ['Data / ora', d.date + ' ' + (d.time || '')], ['Lloji', (d.kind === 'sale' ? 'Faturë shitjeje' : d.kind === 'purchase' ? 'Faturë blerjeje' : 'Faturë shpenzimi') + (d.type_of_inv === 'CASH' ? ' · para në dorë' : ' · me faturë')], ['Kasapi / operatori', d.operator || '—'], ['Aktiviteti / magazina', a.name + ' · ' + w.name]] },
  { t: 'text', s: 'Të dhënat e shitësit', bold: true, size: 10.2, gap: 13 },
  { t: 'kv', rows: [['Emërtimi', c.name], ['Adresa', c.city || '—'], ['NIPT', c.nipt || '—'], ['Llogaria', (S.iban || {})[d.company_id] || '—']] },
  { t: 'text', s: 'Të dhënat e blerësit', bold: true, size: 10.2, gap: 13 },
  { t: 'kv', rows: [['Emërtimi', d.counterparty.name || 'Klient i fundit'], ['Adresa', d.city && d.city !== '—' ? d.city : '—'], ['NIPT', d.counterparty.nipt || '— (klient i fundit)']] },
  { t: 'text', s: 'Artikujt / shërbimet', bold: true, size: 10.2, gap: 13 },
  { t: 'table', head: ['Nr', 'Emërtimi i mallit ose i shërbimit', 'Sasia', 'Njësia', 'Çmimi pa TVSH', 'Normi TVSH', 'Baza', 'TVSH', 'Vlera'], rows, numFrom: 1 },
  { t: 'text', s: 'Përmbledhja sipas normave të TVSH-së', bold: true, size: 10.2, gap: 14 },
  { t: 'table', head: ['Normi i TVSH-së', 'Baza (pa TVSH)', 'TVSH', 'Vlera me TVSH'], rows: [[(rate || 0) + '%', fmt(base), fmt(vat), fmt(fiskR2(base + vat))]], numFrom: 1 },
  { t: 'kv', rows: [['Baza (pa TVSH)', fmt(base)], ['TVSH', fmt(vat)], ['TOTALI PËR PAGUAR', fmt(fiskR2(base + vat)) + ' (Lekë)']] },
  { t: 'text', s: 'Të dhënat e fiskalizimit', bold: true, size: 10.2, gap: 13 },
  { t: 'kv', rows: [['NIVF (FIC)', d.fic || '— (dokumenti nuk ka numër identifikimi volantjeje)'], ['NSLF (IIC)', d.iic || '— (dokumenti nuk është fiskalizuar)'], ['Kodi i pagesës', d.paid ? 'e paguar ' + (d.paid_at || '') : d.pay_deadline ? 'afat ' + d.pay_deadline : 'para dorëzimit']] },
  url ? { t: 'qr', payload: url, box: 104, lines: ['Verifikimi në DPT', url, 'QR i sipërm përmban adresën e verifikimit të dokumentit.', 'Kod i vetëm i saktë; dokumenti pa të konsiderohet jo i rregullt.'] } : { t: 'text', s: 'Ky dokument nuk ka IIC, prandaj nuk mban QR verifikimi.', size: 8.4, gap: 12 },
  { t: 'text', s: 'Dokument i lëshuar në përputhje me Ligjin nr. 87/2019 (ndryshuar), neni 9 dhe Udhëzimin nr. 16/2020 të Drejtorisë së Përgjithshme të Tatimeve.', size: 7.8, gap: 10 },
  { t: 'text', s: 'Gjeneruar nga AutoPilot Faturash (paraqitje vendase — dokumenti real merret nga easyPos) më ' + nowStr() + '.', size: 7.8, gap: 8 }];
  return pdfDoc({
    title: 'FATURË' + (url ? ' E FISKALIZUAR' : ''), sub: c.name + ' · NIPT ' + (c.nipt || '—') + ' · e-faktura A4',
    footer: c.name + ' · NIPT ' + (c.nipt || '—') + ' · ' + (d.inv_num || ''), landscape: false, size: 8.6, blocks: bl,
  });
}

/* --- veprimi i butonit 📲: merr dokumentin nga easyPos, përndryshe e gjeneron sipas standardit --- */
function waSendDoc(id, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const d = (S.docs || []).find(x => x.id === id);
  if (!d) { toast('Dokumenti nuk u gjet'); return Promise.resolve({ state: 'nodoc' }) }
  const note = !!d.iic && !!fiskCfg().base && !!fiskTokenFor(d);
  return fiskFetch(d).then(r => ({ r: r, err: null }), e => ({ r: null, err: e.message || String(e) }))
    .then(x => {
      let bytes, mime, name, from;
      if (x.r) { bytes = x.r.bytes; mime = x.r.mime; name = fiskFileName(d, x.r.ext); from = x.r.kind }
      else { bytes = pdfFiskLocal(d); mime = 'application/pdf'; name = fiskFileName(d, 'pdf'); from = note ? 'paraqitje vendase (' + x.err + ')' : 'paraqitje vendase sipas Udhëzimit 16/2020' }
      const pack = { bytes, mime, name, from, text: waBody(d), file: (typeof File === 'function') ? new File([bytes], name, { type: mime }) : null };
      return shareFile(pack).then(state => ({ state, pack }));
    })
    .then(res => {
      if (res.state === 'shared') { waMark(d.id, waEsc(d.counterparty.name)); toast('Dokumenti u dha për WhatsApp · ' + res.pack.from + ' · ' + (res.pack.bytes.length / 1024).toFixed(0) + ' KB.'); }
      else if (res.state === 'cancelled') toast('Dërgesa u anulua në pajisje.');
      else {
        dlBin(res.pack.name, res.pack.bytes, res.pack.mime);
        if (typeof window !== 'undefined' && window.open) { try { window.open(waHref(d), '_blank', 'noopener') } catch (e) { } }
        waMark(d.id, waEsc(d.counterparty.name));
        toast('Pajisja nuk mbulon ndarjen e skedarëve: ' + res.pack.name + ' u shkarkua (' + (res.pack.bytes.length / 1024).toFixed(0) + ' KB) — bashkëlide te biseda që u hap.');
      }
      return { state: res.state, from: res.pack.from, name: res.pack.name, bytes: res.pack.bytes.length, mime: res.pack.mime };
    });
}
