/* ══════════════════════ §12 DY MODELET ZYRTE TË FATURS FISKALE (paraqitje vendase) ══════════════════════
   Dy formatet që praktika shqiptare i quan "zyrtare", të dyja të gjeneruara KËTU (pa rrjet, pa token):

   · 'selfcare' — "FATURË TATIMORE · Vetëfaturim", siç e printon vetë modulua Self Care i DPT-së:
     kreu i qendërzuar (titulli + numri "931/2026" + "Vetëfaturim"), rreshtat Data/Ora · Fatura Nr. ·
     Kodi.biznesit · Kodi operatorit · NSLF · NIFV majtas dhe dy kodet QR djathtas me përshkrimet
     "Kodi QR Pagesa" / "Kodi QR Fiskalizmi", blloku i kornizuar SHITËSI | BLERËSI | pagesa
     (Afati pagesës, Mënyra pagesës, Banka, IBAN, Kodi swift, Monedha, Kursi këmbyimit), tabela e
     artikujt me 8 shtylla (Nr. · Përshkrimi · Sasia · Njësia · Çmimi pa TVSH · Çmimi me TVSH ·
     Totali pa TVSH · Totali me TVSH), "Total sasia N", blloku PA TVSH / TVSH / TOTALI PER TU PAGUAR /
     TOTALI ALL, tabela "Kodi TVSH-së · Vlera pa TVSH · Vlera e TVSH-s", Shënimet, nënshkrimet
     Shitësi / Blerësi. Numrat me presje dhjetore dhe hapësirë mijëshe si tek forma 2 (1 234,56).
   · 'efature' — "Faturë Elektronike · PLATFORMA QENDRORE E FATURAVE", printi i platformës
     (JasperReports, EN 16931): koka me emrin e platformës, blloqet Shitës / BLERËSI me
     Emri · NIPT · Adresa · Emri tregtar · Qyteti dhe Kodi postar · Shteti · Personi i kontaktit ·
     Adresa elektronike, rreshtat "Kodi / Emri i llojit të faturës: 388 / Faturë tatimore",
     "Specifikimi i standardit: urn:cen.eu:en16931:2017", "Faturë borxh i keq", "Lloji i Procesit",
     seksionet INFORMACIONE TË FATURËS · TË DHËNAT E FATURËS · ARTIKUJT E FATURËS (11 shtylla me
     Njësia e Matjes, Çmimi neto/bruto, Vlera e zbritjes/shtesës, Kodi i TVSH, Shkalla e TVSH),
     SHPËRNDARJA E TVSH-SË, shumët "Shuma totale pa TVSH / e TVSH-së / me TVSH / e mbetur për
     t'u paguar", INFORMACIONI I PAGESËS për çdo llogari bankare (Mënyra e pagesës, Emri i llogarisë,
     IBAN, SWIFT, Emri i bankës, Përshkrimi i pagesës), dy QR me shpjegimet dhe kokëhila
     DPT (0800 14 14) + AKSHI (+355 422 77750).
   · 'udhezim' — paraqitja bazë ekzistuese (pdfFiskLocal) që plotëson elementët e Udhëzimit 16/2020;
     mbetet sepse disa dokumenta dërgohen pa kornizat e dy formateve të mësipërme.

   Rregulli i artë: asnjë numër nuk llogaritet këtu. Tabela e artikujt, nën-totalet, TVSH-ja dhe
   përmasat e monedhës lexohen nga dokumenti (d.total_wo_vat / d.vat / d.total / d.currency),
   kurse NSLF = d.iic dhe NIVF = d.fic. Te blerja rolet kthehen: furnitori është SHITËS, ne jemi
   BLERËS — prandaj i njëjti model printohet si duhet për faturat tatimore të shitjes DHE të blerjes. */

const FISK_MODELS = [
  ['selfcare', 'Faturë tatimore · vetëfaturim (DPT Self Care)'],
  ['efature', 'Faturë elektronike · Platforma Qendrore e Faturave'],
  ['udhezim', 'Udhëzimi nr. 16/2020 · paraqitja bazë']
];
const FISK_MODEL_DEFAULT = 'selfcare';
const FISK_E16931 = 'urn:cen.eu:en16931:2017';
/* Kodet e llojit të dokumentit sipas listës që përdor platforma (UNTDID 1001): 388 faturë tatimore,
   381 notë krediti, 383 notë debiti, 386 parapagim — të njëjtat që printon fatura e mirëfilltë. */
const FISK_DOC_TYPES = { base: [388, 'Faturë tatimore'], nk: [381, 'Notë krediti'], nd: [383, 'Notë debiti'], adv: [386, 'Faturë parapagimi'] };
const FISK_PROCESS = 'P1 Faturimi i dërgesave të mallrave dhe shërbimeve kundrejt porosive të blerjes';
const FISK_HELP = 'DPT 0800 14 14 · einvoice_support@tatime.gov.al · AKSHI +355 422 77750 · einvoice_support@akshi.gov.al';
const FISK_ID_LABELS = { business: 'Kodi i biznesit (DPT)', operator: 'Kodi i operatorit (DPT)', bank: 'Emri i bankës', swift: 'Kodi SWIFT' };
const FISK_ID_PH = { business: 'p.sh. kr537fs787', operator: 'p.sh. vk758y864', bank: 'Banka e interesit', swift: 'p.sh. HYVEDEMXXXX' };
/* UNTDID 5305 (EN 16931): S = normë, Z = 0%, E = përjashtuar. Platforma i printon me prapashtesën -VAT. */
const fiskVatCode = r => (Number(r) > 0 ? 'S-VAT' : 'Z-VAT');
const fiskNumSq = n => { const s = (Number(n) || 0).toFixed(2), i = s.split('.')[0], f = s.split('.')[1]; return i.replace('-', '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace(/^/, s[0] === '-' ? '-' : '') + ',' + f };
const fiskNumDot = n => (Number(n) || 0).toFixed(2);
const fiskQty = q => { const n = Number(q) || 0; return (Math.abs(n % 1) < 1e-9 ? String(Math.round(n)) : n.toFixed(2)).replace('.', ',') };

const fiskModelOk = m => FISK_MODELS.some(x => x[0] === m);
const fiskModelLabel = m => { const x = FISK_MODELS.find(y => y[0] === m); return x ? x[1] : String(m) };
function fiskModelFor(d) { const m = (d && d.fisk_model) || (S.fisk && S.fisk.model) || FISK_MODEL_DEFAULT; return fiskModelOk(m) ? m : FISK_MODEL_DEFAULT }
function fiskModelSet(m) {
  fiskCfg();
  if (!fiskModelOk(m)) { toast('Model i panjohur: ' + m); return }
  S.fisk.model = m;
  audit('Modeli zyrtar i faturës: ' + fiskModelLabel(m)); save(); render();
  toast('Të gjitha faturat tatimore printohen me: ' + fiskModelLabel(m));
}
/* Identifikuesit që DPT-ja i jep vetë (nuk rrjedhin nga librat tanë): vendosen një herë për kompani. */
function fiskIds(cid) { S.fiskIds = S.fiskIds || {}; return S.fiskIds[cid] || (S.fiskIds[cid] = { business: '', operator: '', bank: '', swift: '' }) }
function fiskIdSet(cid, k, v) {
  if (!FISK_ID_LABELS[k]) { toast('Fushë e panjohur: ' + k); return }
  fiskIds(cid)[k] = String(v == null ? '' : v).trim();
  audit('Të dhënat DPT të ' + (co(cid) || { name: cid }).name + ': ' + FISK_ID_LABELS[k] + ' = ' + (fiskIds(cid)[k] || '—'));
  save(); render(); toast(FISK_ID_LABELS[k] + ' u ruajt');
}
const FISK_SET_CO = () => (S.companyId && S.companyId !== 'all' ? S.companyId : ((COMPANIES[0] || {}).id || 'c1'));

function fiskDocType(d) { const t = d.corr_type === 'nk' ? 'nk' : d.corr_type === 'nd' ? 'nd' : d.type_of_inv === 'ADVANCE' ? 'adv' : 'base'; const x = FISK_DOC_TYPES[t] || FISK_DOC_TYPES.base; return x[0] + ' / ' + x[1] }
function fiskCur(d) {
  const c = (d.currency && d.currency.code) ? d.currency : { code: 'ALL', rate: 1 };
  const rate = Number(c.rate) || 1, all = fiskR2(d.total || 0);
  const fx = c.code === 'ALL' ? 1 : rate;              /* ALL për 1 njësi monedhe */
  return { code: c.code, rate, fx, all, of: v => fiskR2((Number(v) || 0) / fx) };
}
/* Ndërtesa e TVSH-së: dokumentet tona mbajnë një normë për dokument, prandaj norma nxirret nga
   vetë dokumenti dhe aplikohet për rresht; grupimi bëhet kur të ketë norma të përzier. */
function fiskRateOf(d) { return d.total_wo_vat > 0 ? Math.round(d.vat / d.total_wo_vat * 1000) / 10 : (d.vat > 0 ? 20 : 0) }
function fiskLines(d) {
  const rate = fiskRateOf(d), raw = (d.items || []).filter(l => l && (l.name || l.line_total));
  const src = raw.length ? raw : [{ name: d.description || (d.expense_cat ? 'Shpenzim · ' + d.expense_cat : 'Shërbim / mall i përgjithshëm'), qty: 1, unit: 'copë', unit_price: fiskR2(d.total_wo_vat || d.total || 0), line_total: fiskR2(d.total_wo_vat || d.total || 0) }];
  return src.map(l => {
    const net = fiskR2(l.line_total != null ? l.line_total : (l.qty || 1) * (l.unit_price || 0));
    const q = Number(l.qty) || 0, lr = l.vat_rate == null ? rate : Number(l.vat_rate);
    return {
      name: String(l.name || '—'), qty: q, unit: l.unit || 'copë',
      net, vat: fiskR2(net * lr / 100), gross: fiskR2(net + net * lr / 100),
      unitNet: q > 0 ? fiskR2(net / q) : fiskR2(l.unit_price || 0), rate: lr, code: fiskVatCode(lr)
    };
  });
}
function fiskSplit(d) {
  const g = new Map();
  fiskLines(d).forEach(l => { const e = g.get(l.rate) || { rate: l.rate, base: 0, vat: 0 }; e.base = fiskR2(e.base + l.net); e.vat = fiskR2(e.vat + l.vat); g.set(l.rate, e) });
  if (!g.size) { const rate = fiskRateOf(d); g.set(rate, { rate, base: fiskR2(d.total_wo_vat || d.total || 0), vat: fiskR2(d.vat || 0) }) }
  /* SHPËRNDARJA duhet të lidhet me totalët e dokumentit: kur artikujt nuk e mbulojnë
     të gjithë vlerën (dokument i parsintetizuar plotësisht), grupojmë sipas normës së dokumentit. */
  const docBase = fiskR2(d.total_wo_vat || d.total || 0), docVat = fiskR2(d.vat || 0);
  const sumBase = [...g.values()].reduce((a, x) => fiskR2(a + x.base), 0);
  if (Math.abs(sumBase - docBase) > 0.011) return [{ rate: fiskRateOf(d), base: docBase, vat: docVat }];
  return [...g.values()].sort((a, b) => b.rate - a.rate);
}
function fiskPay(d) {
  const cid = d.company_id, c = co(cid) || { name: '—' }, ids = fiskIds(cid), iban = (S.iban || {})[cid] || '';
  return { iban, swift: ids.swift || '—', bank: ids.bank || '—', account: ((c.name || '—') + '(ALL)'), cash: d.type_of_inv === 'CASH', method: d.type_of_inv === 'CASH' ? 'Para në dorë' : 'Transfert bankare', deadline: d.pay_deadline || d.date || '', ids };
}
/* Dy kodet QR. Format i payload-it publik: vetëm adresa e verifikimit të DPT-së (e dokumentuar).
   Payload-i i pagesës s'ka standard të shpallur → mbajmë një konventë të lexueshme; ndryshohet
   këtu pa prekur asnjë model tjetër. Pa IIC nuk ka QR fiskalizmi, pa IBAN nuk ka QR pagese. */
function fiskQrs(d) {
  const ver = d.iic ? DPT_VERIFY + d.iic : '';
  const p = fiskPay(d), c = fiskCur(d);
  const pay = p.iban ? ['FATURE=' + String(d.inv_num || d.id), 'IBAN=' + p.iban, 'SHUMA=' + c.of(d.total).toFixed(2), 'MONEDHA=' + c.code, 'NIPT=' + ((co(d.company_id) || {}).nipt || '')].join('\n') : '';
  return { ver, pay, n: (ver ? 1 : 0) + (pay ? 1 : 0) };
}
function fiskParties(d) {
  const cid = d.company_id, c = co(cid) || { name: '—', nipt: '—', city: '—' }, cp = d.counterparty || { name: '—', nipt: '' };
  const ids = fiskIds(cid), p = fiskPay(d);
  const we = { name: c.name, nipt: c.nipt || '', city: c.city || '—', country: 'Albania', trade: c.name, contact: d.operator || '—', mail: c.email || '', bank: p.bank, swift: p.swift, iban: p.iban, business: ids.business, operator: ids.operator };
  const other = { name: cp.name || 'Klient i fundit', nipt: cp.nipt || '', city: (d.city && d.city !== '—') ? d.city : '—', country: cp.country || (cp.nipt ? '' : '—'), trade: cp.trade || cp.name || '—', contact: cp.contact || '—', mail: cp.email || '', bank: cp.bank || '—', swift: cp.swift || '—', iban: cp.iban || '—', business: cp.business || '', operator: '' };
  const asSeller = d.kind === 'sale';
  return { seller: asSeller ? we : other, buyer: asSeller ? other : we, we, other, asSeller, ids };
}
const fiskPartyLines = (p, withBank) => [
  'Emri: ' + p.name,
  'NIPT: ' + (p.nipt || '—'),
  'Adresa: ' + p.city,
  'Emri tregtar: ' + (p.trade || '—'),
  'Qyteti dhe Kodi postar: ' + p.city,
  'Shteti: ' + (p.country || '—'),
  'Personi i kontaktit: ' + (p.contact || '—'),
  'Adresa elektronike: ' + (p.mail || '—')
].concat(withBank ? ['Banka: ' + (p.bank || '—'), 'IBAN: ' + (p.iban || '—'), 'Swift: ' + (p.swift || '—')] : []);

/* ────────────────────── MODEL 1 · vetëfaturimi DPT ────────────────────── */
/* Parandalon "falsifikimin matematik": kur rreshtat e artikujt nuk e mbulojnë totalin
   neto të dokumentit, modelet e printuara e thonë hapur — mospërputhja nuk rrumbullakoset,
   nuk shpërndahet te rreshtat dhe nuk fshihet nga nëntotalet. */
function fiskMismatchNote(d, L, num) {
  if (!L.length) return '';
  const lsum = fiskR2(L.reduce((t0, x) => t0 + x.net, 0)), doc = fiskR2(d.total_wo_vat || 0);
  if (Math.abs(lsum - doc) <= 0.02) return '';
  return 'PARALAJMËRIM: rreshtat e artikujt (' + num(lsum) + ') ≠ totali neto i dokumentit (' + num(doc) + ') — rregullojeni para dërgesës.';
}

function fiskBlocksSelfcare(d) {
  const P = fiskParties(d), Q = fiskQrs(d), L = fiskLines(d), C = fiskCur(d), sp = fiskSplit(d), pay = fiskPay(d);
  const qty = fiskR2(L.reduce((t, x) => t + (x.qty || 0), 0));
  const kv = [
    ['Data/Ora:', (d.date || '') + ' ' + (d.time || '')],
    ['Fatura Nr.', d.inv_num || '—'],
    ['Kodi.biznesit:', P.ids.business || '— (vlen nga DPT)'],
    ['Kodi operatorit', P.ids.operator || (d.operator ? '— (operatori ' + d.operator + ')' : '— (vlen nga DPT)')],
    ['NSLF:', d.iic || '— (pa fiskalizim)'],
    ['NIFV:', d.fic || '— (pa fiskalizim)']
  ];
  const qrs = [];
  if (Q.pay) qrs.push({ payload: Q.pay, label: 'Kodi QR Pagesa' });
  if (Q.ver) qrs.push({ payload: Q.ver, label: 'Kodi QR Fiskalizmi' });
  const rows = L.map((x, i) => [String(i + 1), x.name, fiskQty(x.qty), x.unit, fiskNumDot(x.unitNet), fiskNumDot(x.rate > 0 ? x.unitNet * (1 + x.rate / 100) : x.unitNet), fiskNumDot(x.net), fiskNumDot(x.gross)]);
  return {
    title: 'FATURË TATIMORE ' + (d.inv_num || ''), sub: (P.seller.name) + ' · ' + fiskDocType(d),
    footer: 'Gjeneruar nga AutoPilot Faturash · model vetëfaturim DPT', size: 8.4,
    blocks: [
    { t: 'h1', s: 'FATURË TATIMORE', size: 16.5 },
    { t: 'h1', s: d.inv_num || '—', size: 13 },
    { t: 'h1', s: '- Vetëfaturim -', size: 8.6, bold: false },
    { t: 'rule', gap: 5, dark: true },
    { t: 'cols', box: false, cwRel: [1, 1.05], pad: 2, gap: 8, cols: [{ lines: kv.map(r => [r[0], r[1]]), size: 8.2 }, { qr: qrs, qrBox: 84 }] },
    { t: 'cols', box: true, pad: 8, gap: 8, cwRel: [1, 1, 1.02], size: 8.4, cols: [
      { title: 'SHITËSI', lines: ['Emri: ' + P.seller.name, 'Nipt/Id: ' + (P.seller.nipt || '—'), 'Adresa: ' + P.seller.city, 'Qyteti: ' + P.seller.city, 'Shteti: ' + (P.seller.country || 'Albania')] },
      { title: 'BLERËSI', lines: ['Emri: ' + P.buyer.name, 'Nipt/Id: ' + (P.buyer.nipt || '—'), 'Adresa: ' + P.buyer.city, 'Qyteti: ' + P.buyer.city, 'Shteti: ' + (P.buyer.country || 'Albania')] },
      { lines: [['Afati pagesës:', pay.deadline], ['Mënyra pagesës:', pay.method + (pay.cash ? '' : ': ' + C.of(d.total).toFixed(2))], ['Banka:', pay.bank], ['IBAN:', pay.iban || '—'], ['Kodi swift:', pay.swift], ['Monedha:', C.code], ['Kursi këmbyimit:', C.code === 'ALL' ? '1.00' : C.rate.toFixed(4)]] }
    ] },
    { t: 'table', wrap: true, cwRel: [4, 30, 7, 8, 11, 11, 11, 11], head: ['Nr.', 'Përshkrimi', 'Sasia', 'Njësia', 'Çmimi pa TVSH', 'Çmimi me TVSH', 'Totali pa TVSH', 'Totali me TVSH'], rows, numFrom: 4 },
    { t: 'cols', box: false, pad: 2, cwRel: [1, 1], cols: [{ lines: ['Total sasia ' + fiskQty(qty)], size: 8.6 }, { lines: ['PA TVSH: ' + C.of(d.total_wo_vat).toFixed(2) + ' ' + C.code, 'TVSH: ' + C.of(d.vat || 0).toFixed(2) + ' ' + C.code, 'TOTALI PER TU PAGUAR: ' + C.of(d.total).toFixed(2) + ' ' + C.code, 'TOTALI ALL: ' + C.all.toFixed(2) + ' ALL'], size: 8.6, align: 'right' }] },
    { t: 'table', wrap: true, cwRel: [1, 1, 1], head: ['Kodi TVSH-së', 'Vlera pa TVSH', 'Vlera e TVSH-s'], rows: sp.map(g => [g.rate + ' %', fiskNumDot(g.base), fiskNumDot(g.vat)]), numFrom: 1 },
    ...(fiskMismatchNote(d, L, v => 'ALL ' + fiskNumDot(v)) ? [{ t: 'text', s: fiskMismatchNote(d, L, v => 'ALL ' + fiskNumDot(v)), size: 7.6, bold: true, gap: 13.6 }] : []),
    { t: 'rule', gap: 4 },
    { t: 'text', s: 'Shënimet: ' + (d.note || d.description || ('Faturë tatimore e lëshuar nga ' + P.seller.name + ' më ' + (d.date || '')) + '.') },
    { t: 'rule', gap: 10 },
    { t: 'cols', box: false, pad: 4, titleAlign: 'center', cwRel: [1, 1], cols: [{ title: 'Shitësi', lines: [] }, { title: 'Blerësi', lines: [] }] },
    { t: 'text', s: FISK_HELP, size: 7.2, gap: 13.2 },
    { t: 'text', s: 'Dokument i lëshuar në përputhje me Ligjin nr. 87/2019 (ndryshuar) dhe Udhëzimin nr. 16/2020 të DPT-së.', size: 7.2, gap: 13.2 },
    { t: 'text', s: 'NSLF/NIFV jepen nga shërbimi i fiskalizimit; pa to dokumenti konsiderohet jo i rregullt.', size: 7.2, gap: 13.2 }
    ]
  };
}

/* ────────────────────── MODEL 2 · platforma qendrore (EN 16931) ──────────────────────
   Rindërtuar faqe-për-faqe nga mostër e printuar e Platformës Qendrore të Faturave
   (5 faqe A4): 1 palët + INFORMACIONE TË FATURËS · 2 TË DHËNAT E FATURËS (TOTAL NË ALL,
   ARTIKUJT E FATURËS, SHPËRNDARJA E TVSH-SË) · 3 INFORMACIONI I PAGESËS me një bllok për
   llogari · 4 dy kodet QR · 5 Specifikimi i hollësishëm i artikullit të faturës.
   Etiketat janë kopuar nga mostër; çdo vleret ke nga dokumenti, dhe mungesat shënohen. */
const FISK_ART_HDR = ['Nr.', 'Përshkrimi i Mallit ose Shërbimit', 'Njësia e Matjes', 'Sasia', 'Çmimi neto për njësi',
  'Çmimi bruto për njësi', 'Ulja e çmimit', 'Vlera e shtesës', 'Vlera neto pa TVSH', 'Kodi i TVSH', 'Shkalla e TVSH'];
const FISK_ART_REL = [2.6, 20, 7, 4.6, 7, 7.4, 5.6, 5.8, 7.4, 5.6, 6.6];
const FISK_SPEC_HDR = 'Specifikimi i hollësishëm i artikullit të faturës';
const FISK_PAGE_FOOT = [
  'Për të gjitha informacionet dhe ndihmë kontaktoni: Drejtoria e Përgjithshme e Tatimeve · Numri i Telefonit: 0800 14 14',
  'E-Mail: einvoice_support@tatime.gov.al · Adresa: Rruga Gjin Bue Shpata, Tirana 1000, Albania',
  'AKSHI · Rr. Papa Gjon Pali i II, Nr 3, Tirana 1003 · Numri i Telefonit: +355 422 77750 · E-Mail: einvoice_support@akshi.gov.al'];
/* Shuma bazë printohet me 4 shifra dhjetore (pikë ndarëse), si te mostër. */
const fiskNum4 = n => (Number(n) || 0).toFixed(4);
/* Mostra publike i printon datat dd.mm.vjjjj — një formatues i vetëm për të gjithë modelin. */
function fiskDateSq(v) {
  const t = String(v == null ? '' : v).trim();
  const m0 = t.length >= 10 ? t.slice(0, 10).split('-') : [];
  return (m0.length === 3 && m0[0].length === 4 && +m0[1] >= 1 && +m0[1] <= 12 && +m0[2] >= 1 && +m0[2] <= 31)
    ? m0[2] + '.' + m0[1] + '.' + m0[0] : (t || '—');
}
function fiskPartyCard(t, p, d) {
  return {
    title: t, lines: [
      ['Emri', p.name || '—'], ['Emri tregtar', p.trade || '—'], ['NIPT', p.nipt || '—'],
      ['Adresa', p.addr || (d && (d.address || d.street)) || p.city || '—'],
      ['Qyteti dhe Kodi postar', p.city || '—'], ['Shteti', p.country || '—'],
      ['Personi i kontaktit', p.contact || '—'], ['Adresa elektronike', p.mail || '—']]
  };
}
/* Llogaritë e pagesës: një bllok për llogari (emër, IBAN, SWIFT, bankë, përshkrim).
   `S.iban[cid]` lejon një IBAN si tekst ose një listë objektesh {name, iban, bank, swift}. */
function fiskPayAccounts(d) {
  const cid = d.company_id, p = fiskPay(d), c = co(cid) || { name: '—' };
  const raw = (S.iban || {})[cid], list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
  const method = p.cash ? 'Para në dorë' : (d.kind === 'sale' ? 'Transferimi i debitit' : 'Transferimi i kredisë(Factoring)');
  return list.map(a => {
    const o = (a && typeof a === 'object') ? a : { iban: String(a || '') };
    return {
      method: o.method || method, account: o.name || ((c.name || '—') + '(ALL)'),
      iban: String(o.iban || '').trim() || '—', swift: o.swift || p.swift || '—',
      bank: o.bank || p.bank || '—', desc: o.desc || 'ACCOUNT'
    };
  });
}
function fiskBlocksEfature(d) {
  const P = fiskParties(d), L = fiskLines(d), C = fiskCur(d), Q = fiskQrs(d);
  const sp = fiskSplit(d), pay = fiskPay(d), note = fiskMismatchNote(d, L, v => C.code + ' ' + fiskNumSq(C.of(v)));
  const base = fiskR2(L.reduce((t, x) => t + x.net, 0)), vat = fiskR2(L.reduce((t, x) => t + x.vat, 0));
  const dt = fiskDocType(d), accounts = fiskPayAccounts(d);
  const money = v => C.code + ' ' + fiskNumSq(C.of(v));
  const due = fiskR2(Math.max(0, (d.total || 0) - (d.paid_amount || 0)));
  const rowOf = (x, i) => [String(i + 1), x.name, x.unit, fiskQty(x.qty), fiskNumSq(x.unitNet),
    fiskNumSq(fiskR2(x.unitNet * (1 + x.rate / 100))), '0,00', '0,00', fiskNumSq(x.net), x.code, String(x.rate)];
  const artTable = rows => ({ t: 'table', wrap: true, cwRel: FISK_ART_REL, head: FISK_ART_HDR, rows, numFrom: 4 });
  /* titulli + vijë nënë (radhitja e mostrës); karta e palës me 8 rreshta */
  const sect = s => [{ t: 'text', s, bold: true, size: 9.6, gap: 12.6 }, { t: 'rule', gap: 9, dark: false }];
  const card = (ttl, p) => [...sect(ttl), { t: 'cols', box: true, pad: 8, gap: 12, cwRel: [1], size: 8.2, cols: [fiskPartyCard('', p, d)] }];
  return {
    title: 'Faturë Elektronike · ' + (d.inv_num || ''), sub: 'Platforma Qendrore e Faturave · ' + P.seller.name,
    footer: FISK_PAGE_FOOT, size: 7.9,
    blocks: [
      { t: 'h1', s: 'Faturë Elektronike', size: 14, align: 'left' },
      { t: 'h1', s: 'PLATFORMA QENDRORE E FATURAVE', size: 8.8, bold: false, align: 'left', gap: 12 },
      { t: 'rule', gap: 8, dark: true },
      ...card(P.asSeller ? 'Shitës' : 'Shitës (furnitori)', P.seller),
      ...sect('INFORMACIONE TË FATURËS'),
      {
        t: 'kv', lw: 228, rows: [
        ['Kodi / Emri i llojit të faturës', dt],
        ['Specifikimi i standardit', FISK_E16931],
        ['Lloji i Procesit', FISK_PROCESS],
        ['Faturë borxh i keq', 'False']]
      },
      ...sect('TË DHËNAT E FATURËS'),
      {
        t: 'kv', lw: 228, rows: [
        ['Numri i faturës', d.inv_num || '—'],
        ['Data dhe ora e lëshimit të faturës', fiskDateSq(d.date) + ' ' + (d.time || '00:00:00')],
        ['Monedha e faturës', C.code],
        ['Data e fillimit të periudhës së faturimit', fiskDateSq(d.date)],
        ['Data e mbarimit të periudhës së faturimit', fiskDateSq(d.period_end || d.date)],
        ['Kodi i vendit të ushtrimit të veprimtarisë së biznesit', P.we.business || '— (s’ka kod në DPT për këtë kompani)'],
        ['Kodi i operatorit', (P.we.contact && P.we.contact !== '—' ? P.we.contact + ' ' : '') + '(' + (P.ids.operator || 'pa kod operatori') + ')'],
        ['NIVF', d.fic || '— dokumenti nuk ka numër identifikimi (NIVF)'],
        ['NSLF', d.iic || '— dokumenti nuk është fiskalizuar (NSLF mungon)']]
      },
      ...card('BLERËSI / KLIENTI', P.buyer),
      { t: 'page' },
      ...sect('ARTIKUJT E FATURËS'),
      artTable(L.map(rowOf)),
      ...sect('SHPËRNDARJA E TVSH-SË'),
      {
        t: 'table', wrap: true, cwRel: [1.2, 1, 1.3, 1.3],
        head: ['Kodi i TVSH-së', 'Shkalla e TVSH-së', 'Vlera e tatueshme', 'Shuma e TVSH-së'],
        rows: sp.map(g => [g.rate > 0 ? 'S-VAT' : 'Z-VAT', String(g.rate), fiskNumSq(C.of(g.base)), fiskNumSq(C.of(g.vat))])
      },
      ...sect('TOTAL NË ' + C.code),
      {
        t: 'kv', lw: 236, boldVal: true, rows: [
        ['Shumat totale neto të artikujve', money(base)],
        ['Shuma totale pa TVSH', money(d.total_wo_vat || base)],
        ['Shuma totale e TVSH-së', money(d.vat || vat)],
        ['Shuma totale me TVSH', money(d.total || (base + vat))],
        ['Shuma totale e mbetur për t’u paguar', money(due)]]
      },
      ...(note ? [{ t: 'text', s: note, size: 7.6, bold: true, gap: 13 }] : []),
      { t: 'page' },
      ...sect('INFORMACIONI I PAGESËS'),
      { t: 'kv', lw: 150, rows: [['Afati i pagesës', fiskDateSq(pay.deadline)]] },
      ...(accounts.length ? accounts.map(a => ({
        t: 'kv', lw: 150, rows: [['Mënyra e pagesës', a.method], ['Emri i llogarisë', a.account], ['IBAN', a.iban],
        ['SWIFT', a.swift], ['Emri i bankës', a.bank], ['Përshkrimi i pagesës', a.desc]]
      })) : [{ t: 'text', s: 'Pa llogari bankare të ruajtur: plotësojeni IBAN-in te Cilësimet · Kanali fiskal.', size: 8, bold: true, gap: 14 }]),
      { t: 'page' },
      {
        t: 'cols', box: false, pad: 4, gap: 14, cwRel: [1, 1], size: 8.2,
        cols: Q.n ? [
          { qr: Q.ver ? [{ payload: Q.ver, label: 'Kodi QR i faturës (verifikimi te DPT)' }] : [], lines: ['Të gjitha informacionet në lidhje me këtë faturë mund të shihen në këtë Kod QR'] },
          { qr: Q.pay ? [{ payload: Q.pay, label: 'Kodi QR i pagesës' }] : [], lines: ['Të gjitha informacionet e nevojshme për pagesën e kësaj fature mund të gjenden në këtë kod QR'] }
        ] : [{ lines: ['Pa kode QR: dokumenti pa NSLF nuk ka adresë verifikimi dhe pa IBAN nuk ka QR pagese.'] }]
      },
      { t: 'page' },
      ...sect(FISK_SPEC_HDR),
      ...L.flatMap((x, i) => [
        artTable([rowOf(x, i)]),
        { t: 'kv', lw: 172, boldVal: true, rows: [['Shuma bazë', fiskNum4(x.unitNet)], ['Sasia', fiskQty(x.qty)], ['Njësia e Matjes', x.unit]] }
      ])
    ]
  };
}

/* ────────────────────── derë e vetme për të dy modelet ────────────────────── */
function pdfFiskModel(d, model) {
  if (!d) throw new Error('pdfFiskModel: dokument mungon');
  docNorm(d);
  const m = model || fiskModelFor(d);
  if (m === 'udhezim') return pdfFiskLocal(d);
  const cfg = (m === 'efature' ? fiskBlocksEfature : fiskBlocksSelfcare)(d);
  return pdfDoc(Object.assign({ landscape: false, size: 8.3 }, cfg));
}
function fiskPdf(id, model, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const d = (S.docs || []).find(x => x.id === id);
  if (!d) { toast('Dokumenti nuk u gjet'); return 0 }
  const m = model || fiskModelFor(d), u8 = pdfFiskModel(d, m);
  const nm = fiskFileName(d, 'pdf').replace(/\.pdf$/, '-' + m + '.pdf');
  dlBin(nm, u8, 'application/pdf');
  audit('U printua „' + fiskModelLabel(m) + '“ për ' + (d.inv_num || d.id) + ' (' + (u8.length / 1024).toFixed(0) + ' KB)');
  save();
  toast(nm + ' · ' + (u8.length / 1024).toFixed(0) + ' KB · ' + fiskModelLabel(m));
  return u8.length;
}

/* ────────────────────── §15b · FLETA E PRINTIMIT e modelit (pa asnjë element të aplikacionit) ──────────────────────
   „Printo‟ nuk printon pamjen e app-it dhe nuk shkarkon dok: ai hap një fletë A4 të ndërtuar nga
   TË NJËJTTO blloqe të modelit (fiskBlocksSelfcare / fiskBlocksEfature), kështu që në letër del
   fatura pikërisht si mostër. CSS-ja e printimit fshin ç'do fjalë tjetër të trupit (menu, butona,
   panelin e asistentes, derën e hyrjes) me `body>*:not(#fiskPrint){display:none}` — prandaj në
   preview nuk shfaqet asnjë buton. QR vizatohet si SVG nga i njëjti `qrEncode` (asnjë figurë e
   jashtme, asnjë URL). `fiskPrintHtml` është i pastër (kthen varg) që të matet edhe pa shfletues.  */
/* Etiketa e shkurtër për ndërruesin e modelit (te shiriti i fletës); e gjata mbetet te titulli */
const FISK_MODEL_SHORT = { selfcare: 'Vetëfaturim DPT', efature: 'Faturë elektronike', udhezim: 'Udhëzimi 16/2020' };
function fiskModelShort(m) { const k = String(m || ''); return FISK_MODEL_SHORT[k] || (fiskModelLabel ? fiskModelLabel(k) : k); }
const FISK_PRINT_CSS = `
#fiskPrint{display:none}
body.fp-on #fiskPrint{display:block;position:fixed;inset:0;z-index:10003;overflow:auto;background:#e6ebf1;
  padding:16px 14px 30px;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#141a22}
.fp-bar{max-width:210mm;margin:0 auto 12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;
  background:#fff;border:1px solid #e3e8ee;border-radius:12px;padding:9px 12px;box-shadow:0 6px 18px rgba(16,24,40,.08)}
.fp-bar b{font-size:13px}
.fp-bar span{font-size:11.5px;color:#66717f;margin-right:auto}
.fp-bar button{border:1px solid #e3e8ee;background:#fff;border-radius:9px;padding:6px 11px;font-size:12.5px;cursor:pointer;font-family:inherit}
.fp-bar button.p{background:#0f766e;border-color:transparent;color:#fff;font-weight:700}
.fp-sw{display:inline-flex;gap:3px;background:#f1f5f9;border-radius:10px;padding:2px}
.fp-sw button{border:0!important;background:transparent;padding:5px 9px;font-size:11.5px;color:#4b5563;box-shadow:none}
.fp-sw button.on{background:#fff;color:#0f766e;font-weight:700;box-shadow:0 1px 3px rgba(16,24,40,.14)}
.fp-page{position:relative;width:210mm;min-height:296mm;box-sizing:border-box;background:#fff;
  margin:0 auto 14px;padding:14mm 13mm 18mm;box-shadow:0 10px 26px rgba(16,24,40,.16);font-size:8.4pt;line-height:1.42}
.fp-h1{font-weight:800;margin:0 0 2pt;letter-spacing:.01em}
.fp-h1.n{font-weight:600}
.fp-rule{border:0;border-top:.6pt solid #7d8794;margin:2pt 0 6pt}
.fp-rule.d{border-top-width:1.1pt;border-color:#141a22}
.fp-t{margin:0 0 5pt}
.fp-t.b{font-weight:700}
table.fp-kv{width:100%;border-collapse:collapse;margin:0 0 6pt}
table.fp-kv td{vertical-align:top;padding:1.1pt 0;font-size:8.2pt}
table.fp-kv td.k{color:#4b5563}
table.fp-kv td.v{font-variant-numeric:tabular-nums}
table.fp-kv td.v.b{font-weight:800}
table.fp-tb{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 6pt}
table.fp-tb th,table.fp-tb td{border:.5pt solid #98a2b3;padding:2.2pt 3pt;font-size:7.5pt;vertical-align:top;text-align:left;word-wrap:break-word}
table.fp-tb th{background:#f1f5f9;font-weight:700;text-align:center}
table.fp-tb td.r{text-align:right}
table.fp-tb td.c{text-align:center}
.fp-cols{display:flex;gap:10pt;align-items:stretch;margin:0 0 6pt}
.fp-col{flex-grow:1;flex-basis:0;min-width:0;padding:5pt 6pt}
.fp-col.b{border:.6pt solid #9aa4b2}
.fp-col h5{margin:0 0 3pt;font-size:8.4pt;font-weight:800;text-transform:uppercase}
.fp-l{display:block;margin:0 0 1.4pt}
.fp-l i{font-style:normal;color:#4b5563}
.fp-qr{display:flex;gap:8pt;flex-wrap:wrap;align-items:flex-start;margin-top:4pt}
.fp-qr figure{margin:0;text-align:center}
.fp-qr figcaption{font-size:7.2pt;color:#3b4653;margin-top:2pt}
.fp-foot{position:absolute;left:13mm;right:13mm;bottom:7mm;font-size:7pt;color:#3b4653;line-height:1.34;
  border-top:.5pt solid #e3e8ee;padding-top:4pt}
@media print{
  html,body{background:#fff!important}
  body.fp-on>*:not(#fiskPrint){display:none!important}
  /* (position:fixed do të printonte vetëm pamjen e parë) — specifikë e njëjtë me rregullin
     ekrani (body.fp-on #fiskPrint), përndryshe fitohet nga ai dhe fleta ndalet te 1 faqe */
  body.fp-on #fiskPrint, #fiskPrint{display:block!important;position:static!important;
    inset:auto!important;overflow:visible!important;background:#fff;padding:0}
  .fp-bar{display:none!important}
  .fp-page{width:auto;min-height:258mm;margin:0;padding:0;box-shadow:none;display:flex;flex-direction:column;
    page-break-after:always;break-after:page}
  .fp-page:last-child{page-break-after:auto;break-after:auto;min-height:0}
  .fp-page>*{flex:0 0 auto}
  .fp-foot{position:static;margin-top:auto;left:auto;right:auto;bottom:auto}
  @page{size:A4;margin:13mm 12mm 15mm}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;
const fiskPrintEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* QR si SVG (quiet zone 4 module, si në PDF) — pa figurë të jashtme */
function fiskQrSvg(payload, box) {
  const size = Number(box) || 84;
  let q = null;
  try { q = (typeof qrEncode === 'function') ? qrEncode(String(payload == null ? ' ' : payload), { ecc: 'M' }) : null } catch (e) { q = null }
  if (!q || !q.rows || !q.size) {
    return '<div style="width:' + size + 'px;height:' + size + 'px;border:.6pt dashed #9aa4b2"></div>';
  }
  const n = q.size, vb = n + 8;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.rows[y][x]) d += '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="1.04" height="1.04"/>';
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + vb + ' ' + vb + '" shape-rendering="crispEdges" '
    + 'role="img" aria-label="Kod QR"><rect width="' + vb + '" height="' + vb + '" fill="#fff"/><g fill="#000">' + d + '</g></svg>';
}
const fiskPrintLine = ln => {
  if (ln == null) return '';
  if (Array.isArray(ln)) {
    const k = String(ln[0] == null ? '' : ln[0]);
    return '<span class="fp-l"><i>' + fiskPrintEsc(k) + (/[?:]$/.test(k) ? '' : ':') + '</i> ' + fiskPrintEsc(ln[1] == null ? '—' : ln[1]) + '</span>';
  }
  if (typeof ln === 'object') return '<span class="fp-l">' + fiskPrintEsc(ln.s) + '</span>';
  return '<span class="fp-l">' + fiskPrintEsc(ln) + '</span>';
};
function fiskPrintBlock(it) {
  const k = it.t;
  if (k === 'h1') {
    const mb = Math.max(1, (it.gap == null ? it.size + 3 : it.gap) - (it.size || 12) - 2);
    return '<div class="fp-h1' + (it.bold === false ? ' n' : '') + '" style="font-size:' + (it.size || 12) + 'pt;'
      + 'margin-bottom:' + mb.toFixed(1) + 'pt' + (it.align ? ';text-align:' + it.align : '') + '">'
      + fiskPrintEsc(it.s == null ? '' : it.s) + '</div>';
  }
  if (k === 'rule') return '<hr class="fp-rule' + (it.dark ? ' d' : '') + '">';
  if (k === 'text') {
    const mb = Math.max(1, (it.gap == null ? 13 : it.gap) - (it.size || 8.4) - 3);
    return '<div class="fp-t' + (it.bold ? ' b' : '') + '" style="font-size:' + (it.size || 8.4) + 'pt;margin-bottom:' + mb.toFixed(1) + 'pt">'
      + fiskPrintEsc(it.s == null ? '' : it.s) + '</div>';
  }
  if (k === 'kv') {
    const kw = ((it.lw == null ? 92 : it.lw) / 5.27).toFixed(2);
    const rows = (it.rows || []).map(r => '<tr><td class="k" style="width:' + kw + '%">' + fiskPrintEsc(r[0])
      + '</td><td class="v' + (it.boldVal ? ' b' : '') + '">' + fiskPrintEsc(r[1] == null ? '—' : r[1]) + '</td></tr>').join('');
    return '<table class="fp-kv"><tbody>' + rows + '</tbody></table>';
  }
  if (k === 'table') {
    const rel = (it.cwRel && it.cwRel.length) ? it.cwRel : new Array((it.head || []).length).fill(1);
    const tot = rel.reduce((a, b) => a + b, 0) || 1;
    const cg = rel.map(w => '<col style="width:' + ((w / tot) * 100).toFixed(2) + '%">').join('');
    const nf = it.numFrom == null ? 99 : it.numFrom;
    const body = (it.rows || []).map(r => '<tr>' + r.map((c, i) => '<td class="' + (i >= nf ? 'r' : (i === 0 ? 'c' : '')) + '">'
      + fiskPrintEsc(c == null ? '' : c) + '</td>').join('') + '</tr>').join('');
    return '<table class="fp-tb"><colgroup>' + cg + '</colgroup><thead><tr>'
      + (it.head || []).map(h => '<th>' + fiskPrintEsc(h) + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  }
  if (k === 'cols') {
    const rel = (it.cwRel && it.cwRel.length) ? it.cwRel : new Array((it.cols || []).length).fill(1);
    const inner = (it.cols || []).map((c, i) => {
      const lines = (c.lines || []).map(fiskPrintLine).join('');
      const qrs = (c.qr || []).length ? '<div class="fp-qr">' + c.qr.map(q => '<figure>' + fiskQrSvg(q.payload, c.qrBox || it.qrBox || 84)
        + (q.label ? '<figcaption>' + fiskPrintEsc(q.label) + '</figcaption>' : '') + '</figure>').join('') + '</div>' : '';
      return '<div class="fp-col' + (it.box === false ? '' : ' b') + '" style="flex-grow:' + rel[i] + '">'
        + (c.title ? '<h5' + (it.titleAlign === 'center' ? ';text-align:center' : '') + '>' + fiskPrintEsc(c.title) + '</h5>' : '')
        + lines + qrs + '</div>';
    }).join('');
    return '<div class="fp-cols">' + inner + '</div>';
  }
  return '';
}
/* Blloqet → faqe: `{t:'page'}` i ndan (5 faqe te Platforma Qendrore, 1 te vetëfaturimi) */
function fiskPrintPages(cfg) {
  const pages = []; let cur = '';
  (cfg.blocks || []).forEach(it => {
    if (it.t === 'page') { if (cur) pages.push(cur); cur = ''; return }
    cur += fiskPrintBlock(it);
  });
  if (cur) pages.push(cur);
  return pages.length ? pages : [''];
}
function fiskPrintHtml(d, model) {
  if (!d) throw new Error('fiskPrintHtml: dokument mungon');
  try { docNorm(d) } catch (e) { }
  const m = (model && fiskModelOk(model)) ? model : fiskModelFor(d);
  if (m !== 'efature' && m !== 'selfcare') return '';
  const cfg = (m === 'efature' ? fiskBlocksEfature : fiskBlocksSelfcare)(d);
  const foot = Array.isArray(cfg.footer) ? cfg.footer.slice() : [String(cfg.footer || '')];
  const pages = fiskPrintPages(cfg);
  const body = pages.map((h, i) => '<div class="fp-page">' + h + (foot.length ? '<div class="fp-foot">'
    + foot.map((ln, li) => '<div>' + fiskPrintEsc(ln) + (li === foot.length - 1 ? ' · faqja ' + (i + 1) + '/' + pages.length : '') + '</div>').join('')
    + '</div>' : '') + '</div>').join('');
  const lbl = fiskModelLabel(m);
  const sw = ['selfcare', 'efature'].map(x => '<button type="button" class="' + (x === m ? 'on' : '')
    + '" title="' + fiskPrintEsc(fiskModelLabel(x)) + ' — rishkruaj fletën me këtë model" onclick="fiskPrint(\''
    + d.id + '\',\'' + x + '\')">' + fiskPrintEsc(fiskModelShort(x)) + '</button>').join('');
  return '<div class="fp-bar"><b>' + fiskPrintEsc(lbl) + '</b>'
    + '<span>' + fiskPrintEsc(d.inv_num || d.id) + ' · ' + pages.length + ' faqe A4 · print i pastër, pa butona</span>'
    + '<span class="fp-sw" title="Modeli zyrtar">' + sw + '</span>'
    + '<button class="p" type="button" onclick="fiskPrintGo()">🖨 Printo</button>'
    + '<button type="button" onclick="fiskPdf(\'' + d.id + '\',\'' + m + '\')">⬇ PDF</button>'
    + '<button type="button" onclick="fiskPrintClose()">✕ Mbyll</button></div>' + body;
}
function fiskRender(id, model) {
  /* Vendos fletën A4 në #fiskPrint dhe fsheh ndërfaqen (body.fp-on). Kthehet objekt
     gjendjeje: { pages } kur u ndërtua · { html } pa DOM · { pdf } · { err }. */
  const d = (typeof S !== 'undefined' && S.docs ? S.docs : []).find(x => x.id === id);
  if (!d) return { err: 'Dokumenti nuk u gjet' };
  const m = (model && fiskModelOk(model)) ? model : fiskModelFor(d);
  if (m !== 'efature' && m !== 'selfcare') return { pdf: 'udhezim', model: m };
  if (typeof document === 'undefined' || !document.createElement || !document.body || !document.body.classList) return { html: fiskPrintHtml(d, m) };
  if (!document.getElementById('fiskPrintStyle')) {
    const st = document.createElement('style'); st.id = 'fiskPrintStyle'; st.textContent = FISK_PRINT_CSS;
    (document.head || document.body).appendChild(st);
  }
  let host = document.getElementById('fiskPrint');
  if (!host) { host = document.createElement('div'); host.id = 'fiskPrint'; (document.body || document).appendChild(host) }
  host.innerHTML = fiskPrintHtml(d, m);
  FISK_PRINT_ON = { id: id, model: m };
  document.body.classList.add('fp-on');
  try { host.scrollTop = 0 } catch (e) { }
  return { id: id, model: m, pages: host.querySelectorAll('.fp-page').length };
}
function fiskPrint(id, model, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const r = fiskRender(id, model);
  if (r.err) { toast(r.err); return 0 }
  if (r.pdf) return fiskPdf(id, 'udhezim');
  if (r.html) return r.html;
  audit('U hap fleta e printimit „' + fiskModelLabel(r.model) + '“ për ' + (id || ''));
  fiskPrintGo();
  return 1;
}
function fiskPrintGo() {
  const go = () => { try { if (typeof window !== 'undefined' && window.print) window.print() } catch (e) { toast('Shfletuesi refuzoi printimin — përdor Ctrl/⌘+P.') } };
  if (typeof setTimeout === 'function') setTimeout(go, 120); else go();
  return 1;
}
function fiskPrintClose() {
  FISK_PRINT_ON = null;
  if (typeof document === 'undefined' || !document.body) return 0;
  document.body.classList.remove('fp-on');
  const h = document.getElementById('fiskPrint'); if (h) h.innerHTML = '';
  return 0;
}
let FISK_PRINT_ON = null;
try { if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && FISK_PRINT_ON) fiskPrintClose();
}) } catch (e) { }

/* Ctrl+P ose „Print“ e menysë së shfletuesit, pa prekur butonin e fletës: nës dokumenti
   është i hapur në modal, printohet e njëjta fletë A4 (pa butona, pa panelin e aplikacionit),
   dhe sapo mbyshet dialogu i printimit fleta ështohet vetë. */
/* ── veglat e modalit të dokumentit: një buton kryesor + «Më shumë» (pa biblioteka, pa rrjet) ── */
const FISK_UI_CSS = `.dof{flex-wrap:wrap;gap:6px}
.more{position:relative;display:inline-flex}
.more>summary{list-style:none;cursor:pointer;font-size:12.5px;padding:6px 11px;border:1px solid #e3e8ee;
  border-radius:9px;background:#fff;color:#4b5563;font-family:inherit;line-height:1.3}
.more>summary::-webkit-details-marker{display:none}
.more[open]>summary{background:#f1f5f9;color:#0f766e;font-weight:700}
.more .more-pop{position:absolute;right:0;bottom:calc(100% + 6px);z-index:30;width:max-content;display:flex;flex-wrap:wrap;
  gap:6px;justify-content:flex-end;max-width:min(430px,74vw);background:#fff;border:1px solid #e3e8ee;
  border-radius:12px;padding:8px;box-shadow:0 10px 26px rgba(16,24,40,.14)}
.more .more-pop .btn{font-size:11.5px;padding:5px 9px}`;
try { if (typeof document !== 'undefined' && document.head && document.createElement && !document.getElementById('fiskUiStyle')) {
  const __ui = document.createElement('style'); __ui.id = 'fiskUiStyle'; __ui.textContent = FISK_UI_CSS;
  document.head.appendChild(__ui);
} } catch (e) { }
/* veprimi zgjedhur nga «Më shumë» e mbyll listën (render-i i ri e mbyll vetë) */
try { if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
  const el = e && e.target && e.target.closest ? e.target.closest('.more-pop .btn, .more-pop a') : null;
  if (!el) return;
  const dt = el.closest('details');
  if (dt && typeof setTimeout === 'function') setTimeout(() => { dt.open = false }, 12);
}, true) } catch (e) { }

let FISK_AUTO = null;
function fiskDocInModal() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  const m = document.getElementById('modal');
  if (!m || !m.classList || !m.classList.contains('show')) return null;
  const box = document.getElementById('modalBox');
  const html = box ? String(box.innerHTML) : '';
  let hit = /(?:fiskPrint|fiskPdf)\('([^']{1,40})'\s*,\s*'(selfcare|efature)'/.exec(html);
  if (hit) return { id: hit[1], model: hit[2] };
  hit = /(?:fiskPrint|modalEfature|modalSelfcare)\('([^']{1,40})'/.exec(html);
  if (!hit) return null;
  return { id: hit[1], model: /modalSelfcare\('/.test(html) ? 'selfcare' : '' };
}
try { if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeprint', () => {
    if (FISK_PRINT_ON) return;
    const cur = fiskDocInModal();
    if (!cur) return;
    const r = fiskRender(cur.id, cur.model);
    if (r && r.pages) FISK_AUTO = cur.id;
  });
  window.addEventListener('afterprint', () => { if (FISK_AUTO) { FISK_AUTO = null; fiskPrintClose() } });
} } catch (e) { }
