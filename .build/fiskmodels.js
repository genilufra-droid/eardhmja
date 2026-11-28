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

/* ────────────────────── MODEL 2 · platforma qendrore (EN 16931) ────────────────────── */
function fiskBlocksEfature(d) {
  const P = fiskParties(d), Q = fiskQrs(d), L = fiskLines(d), C = fiskCur(d), sp = fiskSplit(d), pay = fiskPay(d);
  const base = fiskR2(L.reduce((t, x) => t + x.net, 0)), vat = fiskR2(L.reduce((t, x) => t + x.vat, 0));
  const info = (p) => [['Emri', p.name], ['NIPT', p.nipt || '—'], ['Adresa', p.city], ['Emri tregtar', p.trade || '—'], ['Qyteti dhe Kodi postar', p.city], ['Shteti', p.country || 'Albania'], ['Personi i kontaktit', p.contact || '—'], ['Adresa elektronike', p.mail || '—']];
  return {
    title: 'Faturë Elektronike · ' + (d.inv_num || ''), sub: 'Platforma Qendrore e Faturave · ' + P.seller.name,
    footer: FISK_HELP, size: 8.3,
    blocks: [
    { t: 'h1', s: 'Faturë Elektronike', size: 14, align: 'left' },
    { t: 'h1', s: 'PLATFORMA QENDRORE E FATURAVE', size: 8.8, bold: false, align: 'left', gap: 12 },
    { t: 'rule', gap: 6, dark: true },
    { t: 'cols', box: true, pad: 8, gap: 10, cwRel: [1, 1], size: 8.2, cols: [{ title: P.asSeller ? 'Shitës' : 'Shitës (furnitori)', lines: info(P.seller) }, { title: P.asSeller ? 'Blerës / Klienti · të dhënat e faturës' : 'Blerës (ne) · të dhënat e faturës', lines: info(P.buyer) }] },
    { t: 'text', s: 'INFORMACIONE TË FATURËS', bold: true, size: 9.6, gap: 15.6 },
    {
      t: 'kv', lw: 190, rows: [['Kodi / Emri i llojit', fiskDocType(d)], ['Specifikimi i standardit', FISK_E16931], ['Faturë borxh i keq', 'False'], ['Lloji i Procesit', FISK_PROCESS],
      ['Numri i faturës', d.inv_num || '—'], ['Data dhe ora e lëshimit', (d.date || '') + ' ' + (d.time || '00:00:00')], ['Monedha e faturës', C.code],
      ['Data e fillimit të periudhës', d.date || '—'], ['Data e mbarimit të periudhës', d.date || '—'],
      ['Kodi i vendit të veprimtarisë', P.we.business || '— (nga DPT)'], ['Kodi i operatorit', (d.operator ? d.operator + ' ' : '') + '(' + (P.ids.operator || 'pa kod') + ')'],
      ['NIVF', d.fic || '— (dokumenti nuk ka numër identifikimi)'], ['NSLF', d.iic || '— (dokumenti nuk është fiskalizuar)']]
    },
    { t: 'text', s: 'ARTIKUJT E FATURËS', bold: true, size: 9.6, gap: 15.6 },
    {
      t: 'table', wrap: true, cwRel: [4, 27, 10, 7, 11, 11, 8, 8, 12, 8, 6],
      head: ['Nr.', 'Përshkrimi i Mallit ose Shërbimit', 'Njësia e Matjes', 'Sasia', 'Çmimi neto për njësi', 'Çmimi bruto për njësi', 'Vlera e zbritjes', 'Vlera e shtesës', 'Vlera neto pa TVSH', 'Kodi i TVSH', 'Shkalla e TVSH'],
      rows: L.map((x, i) => [String(i + 1), x.name, x.unit, fiskQty(x.qty), fiskNumSq(x.unitNet), fiskNumSq(x.rate > 0 ? x.unitNet * (1 + x.rate / 100) : x.unitNet), fiskNumSq(0), fiskNumSq(0), fiskNumSq(x.net), x.code, String(x.rate)]),
      numFrom: 3
    },
    { t: 'kv', lw: 190, rows: [['Shumat totale neto të artikujve', C.code + ' ' + fiskNumSq(C.of(base))], ['Shuma totale pa TVSH', C.code + ' ' + fiskNumSq(C.of(d.total_wo_vat || base))], ['Shuma totale e TVSH-së', C.code + ' ' + fiskNumSq(C.of(d.vat != null ? d.vat : vat))], ['Shuma totale me TVSH', C.code + ' ' + fiskNumSq(C.of(d.total || fiskR2(base + vat)))], ['Shuma totale e mbetur për t’u paguar', C.code + ' ' + fiskNumSq(d.paid ? 0 : C.of(d.total))], ['TOTAL NË ' + C.code, C.code === 'ALL' ? fiskNumSq(C.all) : C.code + ' ' + fiskNumSq(C.of(d.total)) + ' · ALL ' + fiskNumSq(C.all)]] },
    { t: 'text', s: 'SHPËRNDARJA E TVSH-SË', bold: true, size: 9.6, gap: 15.6 },
    { t: 'table', wrap: true, cwRel: [1.2, 1, 1.3, 1.3], head: ['Kodi i TVSH-së', 'Shkalla e TVSH-së', 'Vlera e tatueshme', 'Shuma e TVSH-së'], rows: sp.map(g => [g.rate > 0 ? 'S-VAT' : 'Z-VAT', String(g.rate), fiskNumSq(g.base), fiskNumSq(g.vat)]), numFrom: 1 },
    ...(fiskMismatchNote(d, L, v => C.code + ' ' + fiskNumSq(C.of(v))) ? [{ t: 'text', s: fiskMismatchNote(d, L, v => C.code + ' ' + fiskNumSq(C.of(v))), size: 7.6, bold: true, gap: 13.6 }] : []),
    { t: 'text', s: 'INFORMACIONI I PAGESËS', bold: true, size: 9.6, gap: 15.6 },
    { t: 'text', s: 'Afati i pagesës: ' + (pay.deadline || '—'), size: 8.3, gap: 14.3 },
    { t: 'kv', lw: 150, rows: [['Mënyra e pagesës', pay.method], ['Emri i llogarisë', pay.account], ['IBAN', pay.iban || '—'], ['SWIFT', pay.swift], ['Emri i bankës', pay.bank], ['Përshkrimi i pagesës', 'ACCOUNT'], ['Statusi', d.paid ? 'e paguar ' + (d.pay_deadline ? 'më ' + d.pay_deadline : '') : (d.pay_state === 'unknown' ? 'pagesë e panjohur — pritet konfirmimi nga terminali' : 'hapur')]] },
    { t: 'cols', box: false, pad: 4, gap: 12, cwRel: [1, 1], cols: Q.n ? [{ qr: Q.ver ? [{ payload: Q.ver, label: 'Kodi QR i faturës' }] : [], lines: ['Të gjitha informacionet në lidhje me këtë faturë mund të shihen në këtë Kod QR'] }, { qr: Q.pay ? [{ payload: Q.pay, label: 'Kodi QR i pagesës' }] : [], lines: ['Të gjitha informacionet e nevojshme për pagesën e kësaj fature mund të gjenden në këtë kod QR'] }] : [{ lines: ['Ky dokument nuk ka NSLF/NIVF, prandaj s’mban kode QR verifikimi — dërgohet për fiskalizim para se t’i printohet klientit.'] }] }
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
