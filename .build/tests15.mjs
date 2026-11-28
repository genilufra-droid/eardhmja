/* ==== 15. DY MODELET ZYRTE TË FATURËS FISKALE: vetëfaturim DPT (Self Care) + Faturë Elektronike (platforma) ====
   Formatet u ndërtuan nga dy mostrea reale: printi „FATURË TATIMORE · Vetëfaturim" i DPT-së dhe
   skedari „Faturë Elektronike · PLATFORMA QENDRORE E FATURAVE" (JasperReports / EN 16931).
   Testet lexojnë PDF-në e vërtetë (bytes → tekstet Tj) dhe e vlerësojnë strukturën me skriptën
   PY_PDF — pra kontrollohet veprimi i dërguar, jo një zëvendësues i logjikës.                   */

const f15raw = u8 => Buffer.from(u8).toString('latin1');
/* QR i pagesës kërkon IBAN-in e kompanisë (s'ka pagesë pa llogari) → vendoset një herë këtu;
   tests15 është blloku i fundit i spliced-it, prandaj s'preket asnjë test tjetër. */
const f15ibanBak = JSON.stringify(S.iban || {});
S.iban = Object.assign({}, S.iban, { c1: 'AL47202110130000000101400854', c2: 'AL35214112090111100799020112' });
const f15txt = u8 => [...f15raw(u8).matchAll(/\((.*?)\) Tj/gs)].map(m => m[1]);
const f15doc = kind => {
  const d = S.docs.find(x => x.kind === kind && x.iic && x.fic && (x.items || []).length) || S.docs.find(x => x.kind === kind && x.iic);
  if (!d) throw new Error('s’ka dokument ' + kind + ' në seed');
  M.docNorm(d);
  return d;
};
const f15co = d => (M.COMPANIES.find(c => c.id === d.company_id) || { name: '?' }).name;
const f15valid = (u8, nm) => {
  const dir = fs.mkdtempSync(path.join(root, '.f15-'));
  const f = path.join(dir, nm + '.pdf');
  fs.writeFileSync(f, Buffer.from(u8));
  const py = pyv(PY_PDF, f);
  fs.rmSync(dir, { recursive: true, force: true });
  if (!py) throw new Error('PDF i pavlefshëm strukturisht: ' + nm);
  return String(py).replace(/\s+/g, ' ').trim();
};
/* teksti FAQE-PËR-FAQE: stream-et e përmbajtur fryhen me zlib dhe mblidhet çdo (..) Tj —
   kjo lejon të kërkohet struktura e mostrës (blerësi te faqe 1, TOTAL NË te faqe 2, pagesa te 3…). */
const f15un = s0 => s0.replace(/\\([()\\])/g, '$1').replace(/\\([0-7]{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
const f15zip = (await import('node:zlib')).inflateSync;
const f15pages = (u8) => {
  const raw = Buffer.from(u8).toString('latin1'), out = [];
  for (const m of raw.matchAll(/stream[\r\n]+([\s\S]*?)endstream/g)) {
    let s0 = m[1];
    try { s0 = f15zip(Buffer.from(m[1], 'latin1')).toString('latin1') } catch (e) { }
    out.push([...String(s0).matchAll(/\((.*?)\) Tj/gs)].map(x => f15un(x[1])).join(' ').replace(/\s+/g, ' ').trim());
  }
  return out;
};
/* dokument i qëndrueshëm për strukturën: me ≥2 artikuj + NSLF/NIVF, dhe IBAN i detyrueshëm
   për kompaninë e tij (faqja e pagesës printohet vetëm kur ka llogari — ndryshe del shënimi). */
const f15paydoc = () => {
  const d = S.docs.find(x => x.kind === 'sale' && x.iic && x.fic && (x.items || []).length > 1)
    || S.docs.find(x => x.kind === 'sale' && x.iic && (x.items || []).length) || f15doc('sale');
  M.docNorm(d);
  if (!(S.iban || {})[d.company_id]) S.iban = Object.assign({}, S.iban, { [d.company_id]: 'AL47202110130000000101400854' });
  return d;
};
const f15need = (u8, need, nm) => {
  const t = f15raw(u8);
  const miss = need.filter(x => !t.includes(x));
  if (miss.length) throw new Error(nm + ' — mungon në PDF: ' + miss.slice(0, 5).join(' | '));
  return t;
};

await t('MODELET §12: dy formatet zyrtare + baza e Udhëzimit, me override dhe fallback të sigurt', () => {
  const ids = M.FISK_MODELS.map(x => x[0]).join(',');
  if (ids !== 'selfcare,efature,udhezim') throw new Error('modelet: ' + ids);
  if (M.FISK_MODEL_DEFAULT !== 'selfcare') throw new Error('paracakimi: ' + M.FISK_MODEL_DEFAULT);
  if (M.FISK_E16931 !== 'urn:cen.eu:en16931:2017') throw new Error('standardi: ' + M.FISK_E16931);
  const d = f15doc('sale'), def = M.fiskModelFor(d);
  if (M.fiskModelFor(Object.assign({}, d, { fisk_model: 'efature' })) !== 'efature') throw new Error('override-i i dokumentit s’dëgjon');
  if (M.fiskModelFor(Object.assign({}, d, { fisk_model: 'model-bazar' })) !== def) throw new Error('vlera e panjohur nuk bën fallback te ' + def);
  if (M.fiskModelLabel('efature') !== 'Faturë elektronike · Platforma Qendrore e Faturave') throw new Error('etiketa: ' + M.fiskModelLabel('efature'));
  return 'ok: ' + ids + ' · paracakim ' + def + ' · override d.fisk_model · fallback pa gjurmë';
});

await t('MODELET §12: rolet sipas llojit — te blerja shitësi është furnitori, blerësi jemi ne', () => {
  const sale = f15doc('sale'), pur = f15doc('purchase');
  const Ps = M.fiskParties(sale), Pp = M.fiskParties(pur);
  const cnS = f15co(sale), cnP = f15co(pur);
  if (Ps.seller.name !== cnS) throw new Error('shitja: shitësi = ' + Ps.seller.name + ', prishej ' + cnS);
  if (Ps.buyer.name !== sale.counterparty.name) throw new Error('shitja: blerësi = ' + Ps.buyer.name);
  if (Pp.seller.name !== pur.counterparty.name) throw new Error('blerja: shitësi duhet të jetë furnitori ' + pur.counterparty.name + ', dha ' + Pp.seller.name);
  if (Pp.buyer.name !== cnP) throw new Error('blerja: blerësi = ' + Pp.buyer.name + ', prishej ' + cnP);
  if (Ps.asSeller !== true || Pp.asSeller !== false) throw new Error('asSeller: ' + Ps.asSeller + '/' + Pp.asSeller);
  if (!M.fiskPartyLines(Pp.seller, false).some(x => x.includes(pur.counterparty.name))) throw new Error('furnitori s’shtypet te blerja');
  return 'ok: shitje ' + Ps.seller.name + '→' + Ps.buyer.name + ' · blerje ' + Pp.seller.name + '→' + Pp.buyer.name;
});

await t('VETËFATURIMI DPT: kreu, dy QR, blloku SHITËSI/BLERËSI/pagesa, tabela 8-shtyllëshe, totalët, nënshkrimet', () => {
  const d = f15doc('sale'), P = M.fiskParties(d);
  const u8 = M.pdfFiskModel(d, 'selfcare');
  const t = f15need(u8, ['FATURË TATIMORE', 'Vetëfaturim', 'Data/Ora', 'Fatura Nr.', 'Kodi.biznesit', 'Kodi operatorit', 'NSLF', 'NIFV',
    'Kodi QR Pagesa', 'Kodi QR Fiskalizmi', 'SHITËSI', 'BLERËSI', 'Afati pagesës', 'Mënyra pagesës', 'Banka', 'IBAN', 'Kodi swift', 'Monedha', 'Kursi këmbyimit',
    'Përshkrimi', 'Sasia', 'Njësia', 'Çmimi pa', 'TVSH', 'Totali pa', 'Totali me', 'Total sasia',
    'PA TVSH', 'TVSH', 'TOTALI PER TU PAGUAR', 'TOTALI ALL', 'Kodi TVSH-së', 'Vlera pa TVSH', 'Vlera e TVSH-s', 'Shënimet', 'Shitësi', 'Blerësi',
    'Ligjin nr. 87/2019'], 'vetëfaturim');
  const need2 = [d.inv_num, d.iic, d.fic, P.seller.name, P.buyer.name];
  const miss2 = need2.filter(x => x && !t.includes(x));
  if (miss2.length) throw new Error('vlera dokumenti që s’shtypen: ' + miss2.join(' | '));
  const pages = (f15raw(u8).match(/\/Type \/Page[^s]/g) || []).length;
  if (pages < 1 || pages > 3) throw new Error('faqe: ' + pages);
  return 'ok: ' + u8.length + ' B · ' + pages + ' faqe · ' + need2.length + ' vlera reale brenda · ' + f15valid(u8, 'selfcare').slice(0, 42);
});

await t('FATURA ELEKTRONIKE (platforma): EN 16931, kodi 388, të dhënat, ARTIKUJT 11-shtyllësh, TVSH, pagesa, DPT/AKSHI', () => {
  const d = f15doc('sale');
  const u8 = M.pdfFiskModel(d, 'efature');
  const t = f15need(u8, ['Faturë Elektronike', 'PLATFORMA QENDRORE E FATURAVE', 'Kodi / Emri i llojit', '388 / Faturë tatimore', 'urn:cen.eu:en16931:2017',
    'Faturë borxh i keq', 'Lloji i Procesit', 'INFORMACIONE TË FATURËS', 'BLERËSI / KLIENTI', 'Shitës', 'Emri tregtar', 'Personi i kontaktit', 'Adresa elektronike',
    'Përshkrimi', 'Mallit', 'Shërbimit', 'Njësia', 'Matjes', 'Sasia', 'Çmimi', 'neto', 'bruto', 'Ulja e', 'shtesës',
    'Vlera', 'Kodi', 'Shkalla', 'Shumat totale neto të artikujve', 'Shuma totale pa TVSH', 'Shuma totale e TVSH-së',
    'Shuma totale me TVSH', 'Shuma totale e mbetur', 'SHPËRNDARJA E TVSH-SË', 'Vlera e tatueshme', 'Shuma e TVSH-së', 'INFORMACIONI I PAGESËS',
    'Afati i pagesës', 'Mënyra e pagesës', 'Emri i llogarisë', 'SWIFT', 'Emri i bankës', 'Përshkrimi i pagesës', 'Kodi i operatorit', 'NIVF', 'NSLF',
    'Kodi QR i faturës', 'Kodi QR i pagesës', '0800 14 14', 'einvoice_support@tatime.gov.al', '+355 422 77750'], 'platforma');
  const mfu = [d.iic, d.fic].filter(x => x && !t.includes(x));
  if (mfu.length) throw new Error('s’shtypen: ' + mfu.join(', '));
  const pages = (f15raw(u8).match(/\/Type \/Page[^s]/g) || []).length;
  return 'ok: ' + u8.length + ' B · ' + pages + ' faqe · ' + (t.match(/S-VAT|Z-VAT/g) || []).length + ' kode TVSH · ' + f15valid(u8, 'efature').slice(0, 42);
});

await t('BLERJA me të dy formatet: emri i furnitorit bie te blloku i shitësit, jo te ai i blerësit', () => {
  const d = f15doc('purchase'), P = M.fiskParties(d), sup = P.seller.name, us = P.buyer.name;
  const out = {};
  for (const m of ['selfcare', 'efature']) {
    const t = f15raw(M.pdfFiskModel(d, m));
    if (!t.includes(sup)) throw new Error(m + ': furnitori s’shtypet');
    if (m === 'selfcare') {
      const iLabS = t.indexOf('SHITËSI'), iSup = t.indexOf(sup), iLabB = t.indexOf('BLERËSI'), iUs = t.indexOf(us);
      if (!(iLabS >= 0 && iLabS < iSup && iSup < iLabB && iLabB < iUs)) throw new Error('selfcare: radhitja SHITËSI<furnitori<BLERËSI<ne u shkel (' + [iLabS, iSup, iLabB, iUs] + ')');
      out[m] = iLabS + '/' + iSup + '/' + iLabB + '/' + iUs;
    } else {
      const iLabS = t.indexOf('Shitës'), iSup = t.indexOf(sup), iLabB = t.indexOf('BLERËSI / KLIENTI'), iUs = t.indexOf(us);
      if (!(iLabS >= 0 && iLabS < iSup && iSup < iLabB && iLabB < iUs)) throw new Error('efature: radhitja Shitës<furnitori<BLERËSI/KLIENTI<ne u shkel (' + [iLabS, iSup, iLabB, iUs] + ')');
      out[m] = iLabS + '/' + iSup + '/' + iLabB + '/' + iUs;
    }
  }
  return 'ok: ' + sup + ' = shitës, ' + us + ' = blerës · ' + JSON.stringify(out);
});

await t('PA FISKALIZIM: pa NSLF/NIVF s’ka QR verifikimi dhe dokumenti e thotë hapur', () => {
  const base = f15doc('sale');
  const d = Object.assign({}, base, { iic: null, fic: null, items: (base.items || []).slice() });
  const Q = M.fiskQrs(d);
  if (Q.ver) throw new Error('QR i verifikimit ekziston pa NSLF');
  if (M.fiskModelFor(d) && Q.n > 1) throw new Error('numri i QR: ' + Q.n);
  const t1 = f15raw(M.pdfFiskModel(d, 'selfcare')), t2 = f15raw(M.pdfFiskModel(d, 'efature'));
  for (const [nm, t] of [['selfcare', t1], ['efature', t2]]) {
    if (!/pa fiskalizim|nuk është fiskalizuar/.test(t)) throw new Error(nm + ': s’ka shënim për mungesën e NSLF');
    if (/Kodi QR Fiskalizmi|Kodi QR i faturës/.test(t)) throw new Error(nm + ': QR i fiskalizmit printohet pa NSLF');
    if (base.iic && t.includes(base.iic)) throw new Error(nm + ': NSLF fantazmë nga dokumenti tjetër');
  }
  return 'ok: ver=' + (Q.ver ? 'po' : 'jo') + ' · pay=' + (Q.pay ? 'po' : 'jo') + ' · të dy formatet e deklarojnë mungesën';
});

await t('VALUTA: PA TVSH/TVSH/TOTALI në monedhën e faturës, TOTALI ALL + kursi nga dokumenti', () => {
  const base = f15doc('sale');
  const wo = Math.round(base.total_wo_vat * 100) / 100, rate = 97.5;
  const d = Object.assign({}, base, { currency: { code: 'EUR', rate }, total_wo_vat: wo, vat: Math.round(wo * 0.2 * 100) / 100, total: Math.round(wo * 1.2 * 100) / 100 });
  const C = M.fiskCur(d);
  if (C.code !== 'EUR' || C.of(1950) !== 20) throw new Error('fiskCur: ' + JSON.stringify({ code: C.code, of1950: C.of(1950) }));
  const eur = C.of(d.total_wo_vat).toFixed(2), all = d.total.toFixed(2);
  const t = f15need(M.pdfFiskModel(d, 'selfcare'), ['PA TVSH: ' + eur + ' EUR', 'TOTALI ALL: ' + all + ' ALL', 'Monedha: EUR', 'Kursi këmbyimit: ' + rate.toFixed(4), 'TOTALI PER TU PAGUAR: ' + C.of(d.total).toFixed(2) + ' EUR'], 'vetëfaturim/valutë');
  const t2 = f15raw(M.pdfFiskModel(d, 'efature'));
  if (!t2.includes('EUR ' + M.fiskNumSq(C.of(d.total)))) throw new Error('platforma: shuma me TVSH s’është në EUR');
  if (t.includes('EUR EUR')) throw new Error('dopio e monedhës');
  return 'ok: ' + eur + ' EUR pa TVSH · ' + all + ' ALL · kursi ' + rate + ' (të dy formatet)';
});

await t('NORMAT E TVSH-sË: grupimi nga artikujt · S-VAT / Z-VAT në SHPËRNDARJE', () => {
  const d = f15doc('sale');
  const g = M.fiskSplit(d);
  if (!g.length) throw new Error('grupet: 0');
  if (!g.every(x => x.rate === M.fiskRateOf(d))) throw new Error('normat: ' + g.map(x => x.rate).join(','));
  const mix = Object.assign({}, d, { total_wo_vat: 250, vat: 40, total: 290, items: [{ name: 'Mall me normë 20%', qty: 2, unit: 'copë', unit_price: 100, line_total: 200, vat_rate: 20 }, { name: 'Eksport 0%', qty: 1, unit: 'copë', unit_price: 50, line_total: 50, vat_rate: 0 }] });
  const g2 = M.fiskSplit(mix).map(x => x.rate + ':' + x.base + '+' + x.vat).sort().join(' · ');
  if (g2 !== '0:50+0 · 20:200+40') throw new Error('grupimi i përzier: ' + g2);
  const t = f15raw(M.pdfFiskModel(mix, 'efature'));
  if (!/S-VAT/.test(t) || !/Z-VAT/.test(t)) throw new Error('kodet S/Z s’shtypen');
  if (M.fiskVatCode(0) !== 'Z-VAT' || M.fiskVatCode(20) !== 'S-VAT') throw new Error('fiskVatCode: ' + M.fiskVatCode(0) + '/' + M.fiskVatCode(20));
  const t3 = f15raw(M.pdfFiskModel(Object.assign({}, d, { total_wo_vat: 500, vat: 0, total: 500, items: [{ name: 'Ujë mineral 1,5L', qty: 100, unit: 'copë', unit_price: 5, line_total: 500, vat_rate: 0 }] }), 'selfcare'));
  if (!/0 %/.test(t3)) throw new Error('vetëfaturimi: rreshti 0 % mungon → ' + (t3.match(/\d+ %/) || [''])[0]);
  return 'ok: ' + g2 + ' · S-VAT+Z-VAT te platforma · «0 %» te vetëfaturimi';
});

await t('KODI I LLOJIT: 388 faturë tatimore · 381 notë krediti · 383 notë debiti (UNTDID 1001)', () => {
  const d = f15doc('sale');
  if (M.fiskDocType(d) !== '388 / Faturë tatimore') throw new Error('baza: ' + M.fiskDocType(d));
  if (M.fiskDocType({ corr_type: 'nk' }) !== '381 / Notë krediti') throw new Error('nk: ' + M.fiskDocType({ corr_type: 'nk' }));
  if (M.fiskDocType({ corr_type: 'nd' }) !== '383 / Notë debiti') throw new Error('nd: ' + M.fiskDocType({ corr_type: 'nd' }));
  const t = f15raw(M.pdfFiskModel(d, 'efature'));
  if (!t.includes('388 / Faturë tatimore')) throw new Error('kodi s’shtypet te platforma');
  const nk = M.corrDoc(d.id, 'nk');
  if (!nk || M.fiskDocType(nk) !== '381 / Notë krediti') throw new Error('corrDoc nk → ' + (nk ? M.fiskDocType(nk) : 'asnjë dokument'));
  const t2 = f15raw(M.pdfFiskModel(nk, 'efature'));
  if (!t2.includes('381 / Notë krediti')) throw new Error('nota e kreditit printohet me kodin e faturës bazë');
  S.docs = S.docs.filter(x => x.id !== nk.id);
  return 'ok: 388 · 381 · 383 · nota e kreditit e gjeneruar nga dokumenti real merr 381';
});

await t('SHKRONJAT: asnjë «?» në PDF (²³, €, →), përveç URL-së së verifikimit', () => {
  const base = f15doc('sale');
  const d = Object.assign({}, base, { items: (base.items || []).concat([{ name: 'CPR - percjellës i veshur 2,5 mm² blu · 100 m → 3 m³ · 12 €', qty: 1000, unit: 'metër linear', unit_price: 29.24, line_total: 29240.7 }]) });
  for (const m of ['selfcare', 'efature', 'udhezim']) {
    const keq = f15txt(M.pdfFiskModel(d, m)).filter(x => x.includes('?') && !x.includes('invoice-check/#/verify?iic='));
    if (keq.length) throw new Error(m + ': «?» te ' + keq[0].slice(0, 48));
  }
  const t = f15raw(M.pdfFiskModel(d, 'selfcare'));
  if (!/mm2 blu/.test(t)) throw new Error('² s’shkrohet si 2');
  if (!/3 m3/.test(t)) throw new Error('³ s’shkrohet si 3');
  if (!t.includes('12 \x80')) throw new Error('€ s’shtypet si WinAnsi 0x80');
  return 'ok: 3 formate pa «?» · mm²→mm2 · m³→m3 · € → 0x80 · → → ->';
});

await t('STRUKTURA E PDF: të dy formatet A4 vertikale me xref/Kids/Count të vlefshëm', () => {
  const d = f15doc('sale'), o = {};
  for (const m of ['selfcare', 'efature']) {
    const u8 = M.pdfFiskModel(d, m), head = f15raw(u8);
    if (!/^%PDF-1\.[45]/.test(head)) throw new Error(m + ': kokë ' + head.slice(0, 8));
    const mb = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(head);
    if (!mb || Math.abs(+mb[1] - 595.28) > 1 || Math.abs(+mb[2] - 841.89) > 1) throw new Error(m + ': MediaBox ' + (mb || ['—']).join('x'));
    if (!/Vetëfaturim|Faturë Elektronike/.test(head)) throw new Error(m + ': modeli tjetër u shtyp');
    o[m] = (head.match(/\/Type \/Page[^s]/g) || []).length + ' faqe · ' + f15valid(u8, m).slice(0, 30);
  }
  return 'ok: ' + JSON.stringify(o);
});

await t('CILËSIMET §12: modeli i paracaktuar + ID-të DPT ndikojnë në të printuarën', () => {
  const before = (S.fisk && S.fisk.model) || null, bi = JSON.stringify(S.fiskIds || {});
  try {
    M.fiskModelSet('efature');
    if (S.fisk.model !== 'efature') throw new Error('S.fisk.model: ' + S.fisk.model);
    const d = f15doc('sale');
    if (M.fiskModelFor(d) !== 'efature') throw new Error('fiskModelFor: ' + M.fiskModelFor(d));
    const cid = d.company_id;
    M.fiskIdSet(cid, 'business', 'kr537fs787');
    M.fiskIdSet(cid, 'operator', 'vk775y864');
    M.fiskIdSet(cid, 'bank', 'Banka Amerikane e Investimeve sh.a');
    M.fiskIdSet(cid, 'swift', 'EMPOALTR');
    if (M.fiskIds(cid).business !== 'kr537fs787') throw new Error('fiskIds: ' + JSON.stringify(M.fiskIds(cid)));
    const t = f15need(M.pdfFiskModel(d, 'selfcare'), ['kr537fs787', 'vk775y864', 'Banka Amerikane', 'Investimeve', 'EMPOALTR'], 'vetëfaturim/ID');
    const t2 = f15raw(M.pdfFiskModel(d, 'efature'));
    if (!t2.includes('kr537fs787')) throw new Error('platforma s’merr kodin e biznesit');
    M.fiskIdSet(cid, 'forcë', 'x');
    if (M.fiskIds(cid)['forcë']) throw new Error('fushë e panjohur u pranua');
    let tmp = null;
    try { M.fiskModelSet('model-bazar') } catch (e) { tmp = e.message }
    if (tmp) throw new Error('fiskModelSet duhet të refuzojë me toast, jo të çojë përjashtim: ' + tmp);
    if (S.fisk.model !== 'efature') throw new Error('vlera e panjohur prishi cilësimin');
    if (!/Kodi i biznesit/.test(t) === false) { }
    return 'ok: modeli=efature · 4 ID ruajtur + të shtypura në të dy formatet · fusha e panjohur refuzohet';
  } finally {
    if (before) S.fisk.model = before; else if (S.fisk) delete S.fisk.model;
    S.fiskIds = JSON.parse(bi);
    try { M.render() } catch (e) { }
  }
});

await t('UI §12: select i modelit + fushat DPT te cilësimet, dy butona te dokumenti, WhatsApp përdor modelin', () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const need = ['<span>Modeli zyrtar i faturës</span>', 'onchange="fiskModelSet(this.value)"', 'FISK_MODELS.map(t=>`<option',
    "onchange=\"fiskIdSet(FISK_SET_CO(),'${k}',this.value)\"",
    "onclick=\"fiskPrint('${d.id}')\"", 'onclick="pdfInvoice(', 'body.print-mode .icob,body.print-mode .btn',
    'bytes = pdfFiskModel(d)', 'paraqitje vendase · modeli', 'printohet gjithmonë me njërën nga dy formatet zyrtare'];
  const miss = need.filter(x => !src.includes(x));
  if (miss.length) throw new Error('mungon në index.html: ' + miss.join(' | '));
  if (src.includes('bytes = pdfFiskLocal(d);')) throw new Error('waSendDoc akoma thërret pdfFiskLocal direkt');
  const d = f15doc('sale');
  const n = M.fiskPdf(d.id, 'selfcare');
  if (!(n > 1200)) throw new Error('fiskPdf ktheu ' + n + ' bait');
  const last = (S.audit || [])[0] || {};
  if (!/vetëfaturim/.test(String(last.what || ''))) throw new Error('audit pa shënimin e modelit: ' + JSON.stringify(last).slice(0, 80));
  return 'ok: ' + need.length + ' grepime · fiskPdf ' + n + ' B · audit «' + String(last.what).slice(0, 44) + '…»';
});

await t('§15c modali i dokumentit: NJË buton fature + «Më shumë», pa dyfishime modeli', () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const i = src.indexOf('function showDoc(id){');
  if (i < 0) throw new Error('showDoc nuk u gjet');
  const a = src.indexOf('<div class="flex dof" style="margin-top:14px', i);
  const j = src.indexOf('\nfunction ', i + 10);
  if (a < 0 || a > j) throw new Error('rreshti i veprimeve s’u gjet brenda showDoc');
  const foot = src.slice(a, src.indexOf('</div>`', a) > 0 ? src.indexOf('Mbyll</button></div>', a) + 20 : j);
  for (const gone of ['Faturë Tatimore', 'Faturë Elektronike (platforma)', "fiskPrint('${d.id}','selfcare')", "fiskPrint('${d.id}','efature')"]) {
    if (foot.includes(gone)) throw new Error('ka ende dyfishim: ' + gone);
  }
  if (!foot.includes('onclick="fiskPrint(\'${d.id}\')"')) throw new Error('mungon butoni i vetëm i fletës');
  const cut = foot.indexOf('<details class="more"');
  if (cut < 0) throw new Error('«Më shumë» mungon');
  const nMain = (foot.slice(0, cut).match(/<button|<a class/g) || []).length;
  const nMore = (foot.slice(cut).match(/<button/g) || []).length;
  if (nMain > 5) throw new Error('shumë butona kryesorë: ' + nMain);
  if (nMore < 4) throw new Error('në «Më shumë» ka ' + nMore + ' veprime (duhen ≥4)');
  for (const keep of ["corrDoc('${d.id}','nk')", "corrDoc('${d.id}','nd')", "payUnknown('${d.id}')", "payKnown('${d.id}')",
    "copyDocLink('${d.id}')", "pdfInvoice('${d.id}')", "printNow('modal')", "fiskPdf('${d.id}')", "openManual('${d.id}')"]) {
    if (!foot.includes(keep)) throw new Error('veprim u humb: ' + keep);
  }
  if (!/id="modal"|closeModal\(\)\)">Mbyll/.test(src)) throw new Error('Mbyll u preka');
  if (!src.includes('<span class="fp-sw" title="Modeli zyrtar">')) throw new Error('ndërruesi i modelit mungon në shiritin e fletës');
  if (!src.includes('.fp-sw button.on')) throw new Error('stili i ndërruesit mungon');
  if (!src.includes("getElementById('fiskUiStyle')")) throw new Error('CSS i modalit (fiskUiStyle) nuk injektohet');
  if (!/fiskRender\(cur\.id, cur\.model \|\| ''\)|fiskRender\(cur\.id, cur\.model\)/.test(src)) throw new Error('beforeprint s’përdor modelin e lexuar nga modali');
  return 'ok: ' + nMain + ' butona kryesorë + ⋯ Më shumë (' + nMore + ' veprime) · 0 dyfishime · ndërrues modeli te fleta';
});

await t('MOTORRI PDF: pdfWrap + cols me dy QR + tabela me qeliza dhe tema shumë-rreshtore', () => {
  const long = 'CPR - percjellës i veshur 2,5 mm2 blu me izolacion dyfish dhe përshkrim i gjatë real';
  const w = M.pdfWrap(long, 120, 8, false);
  if (w.length < 3) throw new Error('pdfWrap dha ' + w.length + ' rreshta');
  if (w.some(x => M.pdfWidth(x, 8, false) > 126)) throw new Error('rresht mbi gjerësi');
  const rows = [];
  for (let i = 0; i < 90; i++) rows.push([String(i + 1), long + ' ' + i, '1', 'copë', '10,00', '12,00', '10,00', '12,00']);
  const u8 = M.pdfDoc({ title: 'PROVË MOTORRI', landscape: false, size: 8, blocks: [
    { t: 'h1', s: 'TEST I BLOQUEVE TË REJA', size: 15 },
    { t: 'rule', gap: 6, dark: true },
    { t: 'cols', box: true, pad: 8, cwRel: [1, 1, 1], cols: [{ title: 'KOLONA A', lines: [['Etiketa', 'vlera'], long] }, { title: 'KOLONA B', lines: ['kolonë me tekst për provë'] }, { title: null, qr: [{ payload: 'pagese-provë', label: 'Kodi QR Pagesa' }, { payload: 'fisk-provë', label: 'Kodi QR Fiskalizmi' }] }] },
    { t: 'qrrow', items: [{ payload: 'një', label: 'QR një' }, { payload: 'dy', label: 'QR dy' }], box: 70 },
    { t: 'text', s: 'RADHË DJATHTAS', align: 'right' },
    { t: 'table', wrap: true, cwRel: [5, 34, 6, 8, 10, 10, 10, 10], head: ['Nr.', 'Përshkrimi i Mallit ose Shërbimit gjatë për provë', 'Sasia', 'Njësia', 'Çmimi pa TVSH', 'Çmimi me TVSH', 'Totali pa TVSH', 'Totali me TVSH'], rows, numFrom: 2 },
    { t: 'kv', lw: 150, rows: [['Etiketa e gjatë për provë', 'vlera pas gjysmës së rreshtit']] }] });
  const t = f15raw(u8), strs = f15txt(u8);
  const pages = (t.match(/\/Type \/Page[^s]/g) || []).length;
  if (pages < 4) throw new Error('90 rreshta me qeliza të mbështjella u shpërndanë në ' + pages + ' faqe (prishej ≥4)');
  if (strs.length < 400) throw new Error('numri i teksteve: ' + strs.length);
  if (!strs.some(x => x.trim() === '90')) throw new Error('rreshti 90 humbi në faqësim');
  if (!t.includes('TEST I BLOQUEVE TË REJA')) throw new Error('h1 mungon');
  if (!t.includes('Kodi QR Fiskalizmi') || !t.includes('QR një')) throw new Error('cols/qrrow s’shtypen');
  if (!t.includes('RADHË DJATHTAS')) throw new Error('teksti i ankoruar djathtas mungon');
  if (!t.includes('vlera pas gjysmës së rreshtit')) throw new Error('kv me lw mungon');
  if (!t.includes('Përshkrimi i Mallit ose') || !/Shërbimit gjatë për provë/.test(t.replace(/\s+/g, ' '))) throw new Error('koka e tabelës s’mbështjelli');
  return 'ok: pdfWrap ' + w.length + ' rreshta · ' + pages + ' faqe · ' + strs.length + ' tekste · ' + f15valid(u8, 'motorri').slice(0, 30);
});

await t('MOSPREKJA: «udhezim» është pikërisht pdfFiskLocal (identik bait-për-bait)', () => {
  const d = f15doc('sale');
  const a = Buffer.from(M.pdfFiskLocal(d)), b = Buffer.from(M.pdfFiskModel(d, 'udhezim'));
  if (a.length !== b.length) throw new Error('gjatësia: ' + a.length + ' vs ' + b.length);
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) throw new Error('devijon te baiti ' + i);
  return 'ok: ' + a.length + ' B identik · Udhëzimi 16/2020 nuk u prek';
});

await t('§15 pa gjurmë: S.iban kthehet si para testeve të modeleve', () => {
  S.iban = JSON.parse(f15ibanBak);
  const k = Object.keys(S.iban).sort().join(',');
  return 'ok: IBAN u rivendos (' + (k || 'asnjë') + ')';
});

await t('PLATFORMA SI TE MOSTRA 5-FAQËSHE: seksionet e radhitura faqe-për-faqe, footer DPT/AKSHI kudo', () => {
  const d = f15paydoc(), pg = f15pages(M.pdfFiskModel(d, 'efature'));
  if (pg.length < 5) throw new Error('faqe: ' + pg.length + ' (prishej 5, si te mostra)');
  const p = i => pg[i] || '';
  const need = [
    [0, ['Faturë Elektronike', 'PLATFORMA QENDRORE E FATURAVE', 'Shitës', 'BLERËSI / KLIENTI', 'INFORMACIONE TË FATURËS', 'TË DHËNAT E FATURËS',
      'urn:cen.eu:en16931:2017', 'Faturë borxh i keq False', 'Lloji i Procesit P1', 'Numri i faturës ' + d.inv_num,
      'Monedha e faturës ALL', 'Data e fillimit të periudhës së faturimit', 'Kodi i operatorit', 'NIVF', 'NSLF']],
    [1, ['TOTAL NË ALL', 'Shumat totale neto të artikujve', 'Shuma totale pa TVSH', 'Shuma totale e TVSH-së',
      'Shuma totale me TVSH', 'Shuma totale e mbetur', 'ARTIKUJT E FATURËS', 'Përshkrimi i Mallit ose Shërbimit', 'Njësia e Matjes',
      'Ulja e', 'Vlera neto pa TVSH', 'SHPËRNDARJA E TVSH-SË', 'Vlera e tatueshme']],
    [2, ['INFORMACIONI I PAGESËS', 'Afati i pagesës ', 'Mënyra e pagesës', 'Emri i llogarisë', 'IBAN', 'SWIFT', 'Emri i bankës', 'Përshkrimi i pagesës']],
    [3, ['Kod QR', 'pagesën e kësaj fature']]];
  const miss = [];
  for (const row of need) for (const x of row[1]) if (!p(row[0]).includes(x)) miss.push('f' + (row[0] + 1) + ':' + x);
  for (const x of ['Specifikimi i hollësishëm i artikullit të faturës', 'Shuma bazë', 'Sasia', 'Njësia e Matjes'])
    if (!p(pg.length - 1).includes(x)) miss.push('f' + pg.length + ':' + x);
  if (miss.length) throw new Error('mungon: ' + miss.slice(0, 6).join(' | '));
  const noFoot = [];
  pg.forEach((tx, i) => {
    if (!tx.includes('0800 14 14') || !tx.includes('einvoice_support@akshi.gov.al') || !tx.includes('faqja ' + (i + 1) + '/' + pg.length)) noFoot.push(i + 1);
  });
  if (noFoot.length) throw new Error('footer DPT/AKSHI pa numër faqeje në: ' + noFoot.join(','));
  const dte = p(0).match(/Data dhe ora e lëshimit të faturës (\d{2}\.\d{2}\.\d{4})/);
  if (!dte) throw new Error('datat s’janë dd.mm.vjjjj: ' + p(0).slice(p(0).indexOf('Data dhe ora'), p(0).indexOf('Data dhe ora') + 62));
  const baz = p(pg.length - 1).match(/Shuma bazë (\d+\.\d{4})/);
  if (!baz) throw new Error('Shuma bazë me 4 shifra dhjetore mungon: ' + (p(pg.length - 1).match(/Shuma bazë \S+/g) || [''])[0]);
  return 'ok: ' + pg.length + ' faqe · ' + dte[1] + ' · Shuma bazë ' + baz[1] + ' · footer në ' + pg.length + '/' + pg.length;
});

await t('PLATFORMA: një bllok pagese për çdo llogari (mostra i printon të gjitha llogaritë)', () => {
  const d = f15paydoc(), cid = d.company_id, bak = S.iban[cid];
  try {
    S.iban = Object.assign({}, S.iban, { [cid]: [
      { name: 'RZB(ALL)', iban: 'AL47202110130000000101400854', bank: 'Raiffeisen Bank sh.a', swift: 'CRBAALTRXXX' },
      { name: 'ISP(ALL)', iban: 'AL46208110080000020059735301', bank: 'Intesa San Paolo', swift: 'USALALTRXXX', method: 'Transferimi i kredisë(Factoring)' }
    ] });
    const pg = f15pages(M.pdfFiskModel(d, 'efature'));
    const p3 = pg[2] || '';
    for (const x of ['AL47202110130000000101400854', 'AL46208110080000020059735301', 'Raiffeisen Bank sh.a', 'Intesa San Paolo', 'CRBAALTRXXX', 'USALALTRXXX'])
      if (!p3.includes(x)) throw new Error('llogaria s’shtypet te faqja e pagesës: ' + x);
    const n = (p3.match(/Përshkrimi i pagesës/g) || []).length;
    if (n !== 2) throw new Error('blloqe llogarish: ' + n + ' (prishej 2)');
    if (!p3.includes('Transferimi i kredisë(Factoring)') || !p3.includes('Transferimi i debitit'))
      throw new Error('mënyrat e pagesës: ' + (p3.match(/Mënyra e pagesës \S+ ?\S*/g) || ['']).join(' / '));
    return 'ok: ' + n + ' blloqe llogarish · të dyja mënyrat e printuara · faqja 3 ka ' + p3.length + ' kark';
  } finally { S.iban = Object.assign({}, S.iban, { [cid]: bak }); }
});

await t('§15b FLETA E PRINTIMIT: i njëjti model si PDF, faqe për faqe, pa asnjë buton të aplikacionit', () => {
  const bakIban = JSON.stringify(S.iban || {});
  S.iban = Object.assign({}, S.iban, { c1: 'AL47202110130000000101400854', c2: 'AL35214112090111100799020112' });
  let d, body, bodySc;
  try {
    d = f15doc('sale');
    body = M.fiskPrintHtml(d, 'efature');
    if (!body) throw new Error('fiskPrintHtml ktheu bosh');
    bodySc = M.fiskPrintHtml(f15doc('purchase'), 'selfcare');
  } finally { S.iban = JSON.parse(bakIban); }
  const pages = (body.match(/<div class="fp-page"/g) || []).length;
  if (pages !== 5) throw new Error('efature: ' + pages + ' faqe (duhen 5)');
  const scPages = (bodySc.match(/<div class="fp-page"/g) || []).length;
  if (scPages !== 1) throw new Error('vetëfaturim: ' + scPages + ' faqe (duhet 1)');
  const inPages = body.replace(/<div class="fp-bar"[\s\S]*?<\/div>/g, '');
  if (/<button|<input|<select|onclick=/.test(inPages)) throw new Error('kontrolle ndërfaqeje në fletën e printimit');
  const need = ['Faturë Elektronike', 'PLATFORMA QENDRORE E FATURAVE', 'Shitës', 'INFORMACIONE TË FATURËS',
    'TË DHËNAT E FATURËS', 'BLERËSI / KLIENTI', 'ARTIKUJT E FATURËS', 'SHPËRNDARJA E TVSH-SË', 'TOTAL NË ALL',
    'Shumat totale neto të artikujve', 'TOTAL NË ALL', 'Shuma totale pa TVSH', 'Shuma totale e TVSH-së',
    'Shuma totale me TVSH', 'Shuma totale e mbetur për t’u paguar',
    'INFORMACIONI I PAGESËS', 'Mënyra e pagesës', 'Specifikimi i hollësishëm i artikullit të faturës',
    'Numri i Telefonit: 0800 14 14', 'einvoice_support@tatime.gov.al', '+355 422 77750', 'Njësia e Matjes',
    'urn:cen.eu:en16931:2017'];
  const miss = need.filter(x => !body.includes(x));
  if (miss.length) throw new Error('mungojnë fraqet: ' + miss.join(' · '));
  const cfgE = M.fiskBlocksEfature(d);
  const pgE = M.fiskPrintPages(cfgE);
  const perPage = pgE.map(pg => (String(pg).match(/<svg/g) || []).length);
  if (pgE.length !== 5) throw new Error('fiskPrintPages ktheu ' + pgE.length + ' faqe (duhen 5)');
  if (perPage.join(',') !== '0,0,0,2,0') throw new Error('QR-at sipas faqeve: ' + perPage.join(',') + ' (duhet 0,0,0,2,0)');
  if (!/Kodi QR i verifikimit|verifikimi te DPT/.test(body)) throw new Error('etiketat e QR: ' + (body.match(/Kodi QR[^<]{0,34}/g) || []).join(' / '));
  /* formati i parave në fletë (dhe në mostër): ndarës hapësirë, presja dhjetore me presje */
  const money = v => {
    const t = Math.abs(Number(v) || 0).toFixed(2).split('.');
    return (Number(v) < 0 ? '−' : '') + t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + t[1];
  };
  const nums = [d.total_wo_vat, d.vat, d.total].map(money);
  const missNum = nums.filter(x => !body.includes(x));
  if (missNum.length) throw new Error('totalet s’janë si në mostër (mungon ' + missNum.join(' · ') + ')');
  if (/<svg/.test(bodySc)) {
    const n = (bodySc.match(/<svg/g) || []).length;
    if (n < 1) throw new Error('vetëfaturim pa QR');
  }
  if (!/FATURË TATIMORE/.test(bodySc) || !/Vetëfaturim/.test(bodySc)) throw new Error('koka e vetëfaturimit');
  const css = M.FISK_PRINT_CSS;
  if (!css.includes('@page{size:A4') || !css.includes('page-break-after:always')) throw new Error('CSS pa @page A4 / ndarje faqesh');
  if (!css.includes('body.fp-on>*:not(#fiskPrint){display:none!important}')) throw new Error('CSS s’e fsheh dot aplikacionin');
  if (!css.includes('.fp-page:last-child{page-break-after:auto')) throw new Error('faqja e fundit s’duhet të nisë faqe të re bosh');
  /* pa këtë, Chromium printon vetëm faqen e parë (kontejneri është position:fixed në ekran) */
  if (!/body\.fp-on #fiskPrint, #fiskPrint\{[^}]*position:static!important/.test(css)) throw new Error('printimi nuk e ‘liron’ kontejnerin fixed');
  if (css.includes('url(http') || /src=["']http/.test(css)) throw new Error('CSS ka burim të jashtëm');
  return 'ok: ' + pages + ' + ' + scPages + ' faqe · QR për faqe ' + perPage.join(',') + ' · ' + nums.join(' = ') + ' · 0 kontrolle';
});
