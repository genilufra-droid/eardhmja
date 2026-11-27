/* ════ 21. §10 PARITET ME TREGUN (studio EASYPOS-MODELET.md): formate DPT, korrigjueset,
          arka e ditës, pagesë e panjohur, radha e fiskalizimit, faturë përmbledhëse ════
   Filozofia: çdo rregull i ri matet me efekt të dukshëm (gjendja e S.*, libri i TVSH-së,
   filtri i rregullit), jo me tekst butë. Gjendja merret me shadow dhe kthehet me finally. */

const mSnap = () => ({
  docs: M.S.docs, receipts: M.S.receipts, moves: M.S.moves, audit: M.S.audit,
  cashDays: M.S.cashDays, auto: M.S.auto, companyId: M.S.companyId, activityId: M.S.activityId,
  month: M.S.month, autonomy: M.S.autonomy, view: M.S.view,
  adv: M.S.adv && M.S.adv.docs ? JSON.parse(JSON.stringify(M.S.adv.docs)) : null,
});
const mBack = (o) => { for (const k in o) M.S[k] = o[k]; M.save(); try { M.render() } catch (e) { } };
const mHtml = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');
/** dokument i ri që plotëson filtrin e një rregulli; kthehet {d, idx} */
function mSeedDoc(base) {
  const d = Object.assign({
    id: 'dz' + Date.now() + Math.floor(Math.random() * 999), company_id: 'c1', activity_id: 'a1',
    warehouse_id: 'w1', kind: 'purchase', source: 'manual', date: M.TODAY,
    counterparty: { name: 'Provi Pariteti sh.p.k.', nipt: 'K11524002R' }, inv_num: 'PRP-' + Math.floor(Math.random() * 1e6),
    total_wo_vat: 1000, vat: 200, total: 1200, items: [{ name: 'Test', qty: 1, unit_price: 1000, line_total: 1000 }],
    status: 'posted', confidence: 1, fic: null, iic: null, type_of_inv: 'NONCASH', paid: false, pay_deadline: null,
  }, base);
  M.S.docs.unshift(d);
  return d;
}
const mIdxOf = (rid, d) => M.AUTO_RULES.find(r => r.id === rid).f(M.autoCtx()).indexOf(d);

await t('FISKALE: formatet DPT janë në kod (NSLF 32-hex · NIVF numerik ose UUID) dhe seed-i i përmbush', () => {
  const h = mHtml();
  if (h.indexOf('const IIC_RE=/^[0-9a-fA-F]{32}$/;') < 0) throw new Error('IIC_RE s’është si kontratë');
  if (h.indexOf('const FIC_RE=/^([0-9]{4,20}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;') < 0) throw new Error('FIC_RE s’pranon formatet e lejuar');
  // dokumentet e fiskizuara nga CIS mbeten UUID (kolona e cloud-it), prandaj seed-i s’rrënohet
  if (!/fic:uuid\(r\)/.test(h)) throw new Error('seed s’përdor më formën e kolonës `documents.fic uuid`');
  if (!M.FIC_RE.test('1600157463')) throw new Error('NIVF numerik u refuzua');
  if (!M.FIC_RE.test('2fad4c2b-fe59-c3aa-d8ce-47eb1b41aafc')) throw new Error('UUID u refuzua');
  if (M.FIC_RE.test('ABC123') || M.FIC_RE.test('2fad4c2b-fe59')) throw new Error('format i çrregullt u pranua');
  if (!M.IIC_RE.test('AB12CD34EF567890ABCDEF1234567890') || M.IIC_RE.test('ABC123')) throw new Error('IIC_RE lejon/shenjon gabim');
  const snap = mSnap();
  try {
    const withFic = M.S.docs.filter(d => d.fic), withIic = M.S.docs.filter(d => d.iic);
    if (withFic.length < 20) throw new Error('dokumente me FIC: ' + withFic.length);
    if (withIic.length < 5) throw new Error('dokumente me IIC: ' + withIic.length);
    const badFic = withFic.filter(d => !M.FIC_RE.test(String(d.fic)));
    if (badFic.length) throw new Error('FIC jashtë formave: ' + badFic[0].fic);
    const badIic = withIic.filter(d => !M.IIC_RE.test(String(d.iic)));
    if (badIic.length) throw new Error('IIC jashtë 32-hex: ' + badIic[0].iic);
    if (M.S.docs.some(d => (d.fiscal_bad || []).length)) throw new Error('seed ka dokument me format të prishur');
    return 'ok: ' + withFic.length + ' FIC (UUID i kolonës) · ' + withIic.length + ' NSLF 32-hex · 0 të prishur · 2 forma të lejuara';
  } finally { mBack(snap); }
});


await t('FISKALE: docNorm i pastron formatet dhe shënon vetëm të prishurit (pa humbur vlera)', () => {
  const snap = mSnap();
  const dz = (o) => M.docNorm(Object.assign({ id: 'z' + Math.random().toString(36).slice(2), kind: 'sale', status: 'posted', date: M.TODAY, counterparty: { name: 'X' }, total_wo_vat: 1, vat: 0, total: 1, items: [] }, o));
  try {
    const a = dz({ iic: 'ab12-cd34-ef56-7890-abcd-ef12-3456-7890', fic: '123456789012345' });
    if (a.iic !== 'AB12CD34EF567890ABCDEF1234567890') throw new Error('normIic: ' + a.iic);
    if (a.fic !== '123456789012345') throw new Error('normFic: ' + a.fic);
    if ((a.fiscal_bad || []).length) throw new Error('i rregullt shënohet i prishur: ' + JSON.stringify(a.fiscal_bad));
    const b = dz({ iic: 'ABC123', fic: 'ABC-123' });
    if ((b.fiscal_bad || []).length !== 2) throw new Error('të prishurit: ' + JSON.stringify(b.fiscal_bad));
    if (b.iic !== 'ABC123' || b.fic !== 'ABC-123') throw new Error('vlera u humb (duhet ruajtur + shënuar): ' + b.iic + '|' + b.fic);
    const c = dz({ fic: '  9876543210  ' });
    if (c.fic !== '9876543210' || (c.fiscal_bad || []).length) throw new Error('normFic: ' + c.fic);
    // forma e kolonës `documents.fic uuid` duhet të mbetet e pranueshme, përndryshe çdo dokument
    // i marë nga CIS do të shënohej i prishur
    const u = dz({ fic: '2fad4c2b-fe59-c3aa-d8ce-47eb1b41aafc' });
    if ((u.fiscal_bad || []).length) throw new Error('UUID i kolonës u shënoa i prishur');
    if (dz({}).iic !== null || dz({}).fic !== null) throw new Error('bosh duhet null, jo "" (kolona e cloud-it)');
    return 'ok: 5 raste · ' + (b.fiscal_bad || []).length + ' shënime për të prishurit · 0 humbje vlerash';
  } finally { mBack(snap); }
});


await t('FISKALE: formularin manual e bllokon formati i gabuar (NSLF 32-hex · NIVF numra)', () => {
  const snap = mSnap();
  const g = id => document.getElementById(id);
  const set = (o) => { for (const k in o) g(k).value = o[k]; };
  try {
    M.S.companyId = 'c1';
    const n0 = M.S.docs.length;
    set({ m_kind: 'purchase', m_name: 'Furnitor Format sh.p.k.', m_nipt: 'K11524002R', m_num: 'FRM-1/2026', m_date: M.TODAY, m_wo: '1000', m_vat: '200', m_tot: '1200', m_act: 'a1', m_wh: 'w1', m_items: '', m_paid: '', m_iic: 'ABC123', m_fic: '' });
    g('m_paid').checked = false;
    M.manualSave('');
    if (M.S.docs.length !== n0) throw new Error('NSLF me 6 karaktere u pranua');
    set({ m_iic: 'AB12CD34EF567890ABCDEF1234567890', m_fic: '2fad4c2b-fe59' });
    M.manualSave('');
    if (M.S.docs.length !== n0) throw new Error('NIVF me viza u pranua');
    set({ m_iic: 'ab12cd34ef567890abcdef12345678 90'.replace(/ /g, ''), m_fic: '1600157463' });
    M.manualSave('');
    if (M.S.docs.length !== n0 + 1) throw new Error('formati i saktë s’u pranua');
    const d = M.S.docs.find(x => x.inv_num === 'FRM-1/2026');
    if (!d || d.iic !== 'AB12CD34EF567890ABCDEF1234567890') throw new Error('iic s’u normalizua: ' + (d && d.iic));
    if (String(d.fic) !== '1600157463') throw new Error('fic: ' + d.fic);
    if ((d.fiscal_bad || []).length) throw new Error('dokumenti i rregullt ka ' + JSON.stringify(d.fiscal_bad));
    return 'ok: 2 refuzime + 1 pranim · iic ' + d.iic.slice(0, 6) + '… · fic ' + d.fic;
  } finally { set({ m_iic: '', m_fic: '' }); mBack(snap); }
});

await t('KORRIGJUESE: refuzohen kur dokumenti nuk është fiskalizuar (rregull DPT)', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all';
    const d = mSeedDoc({ kind: 'purchase', status: 'posted', fic: null, iic: null });
    const n0 = M.S.docs.length, a0 = M.S.audit.length;
    const r = M.corrDoc(d.id, 'nk');
    if (r !== null) throw new Error('korrigjimi u lejua pa NIVF/NSLF');
    if (M.S.docs.length !== n0) throw new Error('u krijua dokument megjë refuzimit');
    if (!/pa NIVF\/NSLF/.test(M.S.audit[0].what)) throw new Error('refuzimi s’ka gjurmë: ' + M.S.audit.slice(0, 1).map(x => x.what).join());
    if (M.S.audit.length < a0) throw new Error('audit u tkurr');
    d.fic = '1600157463';
    if (M.corrDoc(d.id, 'nk') === null) throw new Error('pas fiskalizimit s’lejohet dot');
    return 'ok: refuzim me gjurmë → lejim pasi u plotësua NIVF';
  } finally { M.S.docs = M.S.docs.filter(x => x.id !== undefined); mBack(snap); }
});

await t('KORRIGJUESE: Notë Krediti = rreshta negativë + lidhje dy-anësore + ∑ e mbyllur', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all';
    const d = mSeedDoc({ kind: 'purchase', status: 'posted', fic: '1600157463', total_wo_vat: 1000, vat: 200, total: 1200, date: '2026-11-10' });
    const c = M.corrDoc(d.id, 'nk');
    if (!c) throw new Error('s’u lëshua korrigjuesi');
    if (!/^NK-/.test(c.inv_num)) throw new Error('numri: ' + c.inv_num);
    if (c.total >= 0 || Math.abs(c.total + 1200) > 0.5) throw new Error('totali: ' + c.total);
    if (Math.abs(c.total_wo_vat + c.vat - c.total) >= 1) throw new Error('∑ e korrigjuesit: ' + c.total_wo_vat + '+' + c.vat + '≠' + c.total);
    if (c.corr_of !== d.id) throw new Error('corr_of: ' + c.corr_of);
    if (d.corrected_with !== c.inv_num) throw new Error('origjinali pa shënim: ' + d.corrected_with);
    if (c.items[0].qty >= 0 || c.items[0].line_total >= 0) throw new Error('rreshtat s’janë negativë');
    if (M.corrDoc(c.id, 'nd') !== null) throw new Error('korrigjuesi u korrigjua vetë');
    const nd = M.corrDoc(d.id, 'nd');
    if (!nd || nd.total <= 0 || !/^ND-/.test(nd.inv_num)) throw new Error('Notë Debiti: ' + JSON.stringify(nd && nd.inv_num));
    return 'ok: NK ' + c.total + ' · ND ' + nd.total + ' · rreshta ' + c.items.length + ' të përmbysur';
  } finally { mBack(snap); }
});

await t('KORRIGJUESE: libri i TVSH-së e pasqyron korrigjimin (TVSH e blerjeve ulet)', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.month = '2026-11';
    const d = mSeedDoc({ kind: 'purchase', status: 'posted', fic: '1600157463', date: '2026-11-12', total_wo_vat: 2000, vat: 400, total: 2400 });
    const i = M.VIEWS.findIndex(v => v.id === 'vat');
    const vb0 = M.vatBook(), k = vb0.findIndex(x => x.m === '2026-11');
    if (k < 0) throw new Error('muaji 2026-11 s’është në libra');
    const c = M.corrDoc(d.id, 'nk');
    const vb1 = M.vatBook();
    if (Math.abs((vb1[k].vi - vb0[k].vi) + 400) > 1) throw new Error('vi: ' + vb0[k].vi + ' → ' + vb1[k].vi + ' (pritej −400)');
    if (vb1[k].nIn !== vb0[k].nIn + 1) throw new Error('numri i rreshtave: ' + vb0[k].nIn + ' → ' + vb1[k].nIn);
    const html = M.vVat();
    if (/undefined|NaN/.test(html)) throw new Error('pamja e TVSH-së ka vlerë të prishur');
    return 'ok: vi ' + Math.round(vb0[k].vi) + ' → ' + Math.round(vb1[k].vi) + ' · ' + (i + 1) + ' pamje në rend';
  } finally { mBack(snap); }
});

await t('ARKA: deklarim + depozitime/tërheqje + xhiro → formula e tregut, me diferencë', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all';
    const cash = M.S.docs.filter(d => d.kind === 'sale' && d.type_of_inv === 'CASH' && !d.merged_into);
    if (cash.length < 2) throw new Error('seed pa fatura me para në dorë: ' + cash.length);
    const day = cash[0].date, cid = cash[0].company_id;
    const xeh = M.cashXeh(day, cid);
    if (!(xeh > 0)) throw new Error('xhiro për ' + day + '@' + cid + ' = ' + xeh);
    if (xeh + 0.5 < cash.filter(d => d.date === day && d.company_id === cid).reduce((t, d) => t + d.total, 0)) throw new Error('xhiro humb fatura');
    if (M.cashDayOpenOk(day, cid)) throw new Error('ditë e hapur që në fillim');
    M.cashDayDeclare(day, 5000, cid);
    if (!M.cashDayOpenOk(day, cid)) throw new Error('deklarimi s’u regjistrua');
    M.cashDayMove(day, 'dep', 1500, cid);
    M.cashDayMove(day, 'ter', 1000, cid);
    const exp = M.cashDayExpect(day, cid);
    if (Math.abs(exp - (5000 + 1500 - 1000 + xeh)) > 0.51) throw new Error('formula: ' + exp + ' ≠ ' + (5000 + 1500 - 1000 + xeh));
    const closed = M.cashDayClose(day, exp, cid);
    if (!closed || Math.abs(closed.diff) > 0.5) throw new Error('diferenca: ' + (closed && closed.diff));
    if (M.cashDayOpenOk(day, cid)) throw new Error('mbyllja s’e mbylli ditën');
    M.cashDayReopen(day, cid);
    if (!M.cashDayOpenOk(day, cid)) throw new Error('rihapja s’functionoi');
    const short = M.cashDayClose(day, exp - 300, cid);
    if (Math.abs(short.diff + 300) > 0.51) throw new Error('mungesë e matur: ' + short.diff);
    const aud = M.S.audit.filter(a => /Mbyllja e arkës/.test(a.what)).length;
    if (aud < 2) throw new Error('mbylljet pa gjurmë: ' + aud);
    return 'ok: xhiro ' + Math.round(xeh) + ' · priteshin ' + Math.round(exp) + ' · diferencë ' + short.diff + ' · 2 mbyllje në audit';
  } finally { mBack(snap); }
});

await t('ARKA: karta e pamjes renderohet për çdo kompani pa vlera të prishura', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all';
    const h1 = M.cashCard();
    if (/undefined|NaN|\[object Object\]/.test(h1)) throw new Error('all: ' + ((h1.match(/.{0,40}(undefined|NaN).{0,16}/) || [''])[0]));
    const rows1 = (h1.match(/id="cd_f_/g) || []).length;
    if (rows1 !== M.COMPANIES.length) throw new Error('rreshta kompanish: ' + rows1 + ' ≠ ' + M.COMPANIES.length);
    M.S.companyId = M.COMPANIES[0].id;
    const h2 = M.cashCard();
    if ((h2.match(/id="cd_f_/g) || []).length !== 1) throw new Error('në skop kompanie duhet 1 rresht, u gjet ' + (h2.match(/id="cd_f_/g) || []).length);
    if (h1 === h2) throw new Error('kartela s’ndjek skopën');
    return 'ok: ' + M.COMPANIES.length + ' rreshta (all) · 1 (kompani) · ' + h1.length + ' kark';
  } finally { mBack(snap); }
});

await t('AUTOPILOT: faturimi automatik ndalon pa arkë të deklaruar — vetëm kur ndezet bllokimi', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 2;
    const d = mSeedDoc({ kind: 'purchase', status: 'review', confidence: 1, fic: '1600157463' });
    const i = mIdxOf('post-hc', d);
    if (i < 0) throw new Error('dokumenti provë s’është në radhën e post-hc');
    // (a) parazgjedhja: bllokimi fik → veprimi kalon (inert, si para ndryshimit)
    M.S.auto = { blockNoCash: false };
    const r0 = M.autoExec('post-hc', i);
    if (!r0.ok) throw new Error('me bllokimin fik u ndal: ' + r0.why);
    if (d.status !== 'posted') throw new Error('statusi: ' + d.status);
    // (b) bllokimi ndezur + pa deklaratë → ndalon me arsye të lexueshme
    const d2 = mSeedDoc({ kind: 'purchase', status: 'review', confidence: 1, fic: '1600157464' });
    M.S.auto = { blockNoCash: true };
    const i2 = mIdxOf('post-hc', d2);
    if (i2 < 0) throw new Error('d2 s’u radhit');
    const r1 = M.autoExec('post-hc', i2);
    if (r1.ok) throw new Error('bllokimi s’u zbatua');
    if (!/arka e /.test(r1.why) || !/bllokuar/.test(r1.why)) throw new Error('arsye: ' + r1.why);
    if (d2.status !== 'review') throw new Error('veprimi u krye megjë ndalimit: ' + d2.status);
    // (c) deklaron arkën e kompanisë → i njëjti veprim kalon
    const cid = d2.company_id;
    if (M.cashDayOpenOk(M.TODAY, cid)) throw new Error('arka e hapur para testit');
    M.cashDayDeclare(M.TODAY, 0, cid);
    const r2 = M.autoExec('post-hc', mIdxOf('post-hc', d2));
    if (!r2.ok) throw new Error('pas deklarimit u ndal: ' + r2.why);
    if (d2.status !== 'posted') throw new Error('statusi pas deklarimit: ' + d2.status);
    // (d) bllokimi ndikon vetëm te rregujt me needCash
    const rc = M.AUTO_RULES.find(r => r.id === 'link-gr');
    if (!rc.needCash === true && rc.needCash) throw new Error('link-gr papritur needCash');
    return 'ok: fik → ' + (r0.ok ? 'kalon' : 'ndalohet') + ' · ndezur → ndalon derisa të deklarohet arka';
  } finally { M.S.auto = { blockNoCash: false }; mBack(snap); }
});

await t('AUTOPILOT: rregulli cash-declare e hap ditën me 0 Lekë (propozim, jo automat)', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 1;
    M.S.cashDays = {};
    const r = M.AUTO_RULES.find(x => x.id === 'cash-declare');
    if (!r) throw new Error('rregulli mungon');
    if (r.auto !== false) throw new Error('cash-declare duhet të jetë propozim');
    const items = r.f(M.autoCtx());
    if (!items.length) throw new Error('s’ka asnjë ditë me xhiro pa deklaratë');
    for (const it of items) {
      if (!it.company_id || !it.day) throw new Error('objekt i cunguar: ' + JSON.stringify(it));
      if (!M.S.docs.some(d => d.id && d.company_id === it.company_id && d.date === it.day && d.kind === 'sale' && d.type_of_inv === 'CASH')) throw new Error('rresht pa bazë: ' + it.day + '@' + it.company_id);
    }
    const it = items[0];
    const res = M.autoExec('cash-declare', 0);   // radha është e renditur → elementi 0 është ai i testit
    if (!res.ok) throw new Error('veprimi dështoi: ' + res.why);
    if (!M.cashDayOpenOk(it.day, it.company_id)) throw new Error('ditës s’u hap deklarata');
    const after = r.f(M.autoCtx()).length;
    if (after >= items.length) throw new Error('radha s’u shkurtua: ' + items.length + ' → ' + after);
    return 'ok: ' + items.length + ' ditë pa deklarim → u hap e para · radha ' + (items.length - 1);
  } finally { mBack(snap); }
});

await t('PAGESA: gjendja «e panjohur» pengon shënimin dhe përjashtohet nga modalja/dosja', () => {
  const snap = mSnap();
  const oc = globalThis.confirm;
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 2;
    const d = mSeedDoc({ kind: 'sale', status: 'posted', paid: false, pay_deadline: '2026-10-15', counterparty: { name: 'Blerës i panjohur sh.p.k.', nipt: 'K11524002R' } });
    const late = M.AUTO_RULES.find(r => r.id === 'late-pay');
    if (late.f(M.autoCtx()).indexOf(d) < 0) throw new Error('fatura e vonuar s’është në radhën e modales');
    const legal = M.AUTO_RULES.find(r => r.id === 'legal-case');
    if (legal.f(M.autoCtx()).indexOf(d) < 0) throw new Error('s’është në dosjen ligjore');
    M.payUnknown(d.id);
    if (d.pay_state !== 'unknown' || d.paid !== false || d.paid_at !== null) throw new Error('gjendja: ' + JSON.stringify([d.pay_state, d.paid, d.paid_at]));
    if (late.f(M.autoCtx()).indexOf(d) >= 0) throw new Error('modalja dërgohet për pagesë të panjohur');
    if (legal.f(M.autoCtx()).indexOf(d) >= 0) throw new Error('dosja hapet për pagesë të panjohur');
    globalThis.confirm = () => false;
    M.markPaid(d.id);
    if (d.paid) throw new Error('markPaid kaloi pa konfirmim');
    globalThis.confirm = () => true;
    M.markPaid(d.id);
    if (!d.paid || d.pay_state !== 'ok') throw new Error('pas konfirmimit: ' + d.paid + '/' + d.pay_state);
    if (late.f(M.autoCtx()).indexOf(d) >= 0) throw new Error('e paguar ende në radhë');
    return 'ok: 1 refuzim + 1 pranim · 2 rregulla përjashtojnë gjendjen e panjohur';
  } finally { globalThis.confirm = oc; mBack(snap); }
});

await t('FISKAL: ritransmetimi numëron provimet, ndalon kur ka NIVF dhe pa NSLF', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all';
    const nslf = 'AB12CD34EF567890ABCDEF1234567890';
    const q = mSeedDoc({ kind: 'sale', status: 'posted', fic: null, iic: nslf });
    const r = M.retransmitFisk(q.id);
    if (!r || q.fiscal_attempts !== 1 || q.fiscal_state !== 'queued') throw new Error('provimi 1: ' + JSON.stringify([q.fiscal_attempts, q.fiscal_state]));
    if (!/Ritransmetim/.test(M.S.audit[0].what)) throw new Error('gjurma: ' + M.S.audit[0].what);
    M.retransmitFisk(q.id);
    if (q.fiscal_attempts !== 2) throw new Error('provimet: ' + q.fiscal_attempts);
    q.fic = '1600157463';
    if (M.retransmitFisk(q.id) !== null) throw new Error('ritransmetim mbi dokument me NIVF');
    const p = mSeedDoc({ kind: 'sale', status: 'posted', fic: null, iic: null });
    if (M.retransmitFisk(p.id) !== null) throw new Error('ritransmetim pa NSLF');
    if (p.fiscal_attempts) throw new Error('numëroi provimin e pasaktë: ' + p.fiscal_attempts);
    return 'ok: 2 provime të regjistruara · 2 refuzime me arsye';
  } finally { mBack(snap); }
});

await t('AUTOPILOT: fisk-queue është propozim dhe «Ekzekuto gjithçka» s’e xhiron', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 2;
    const r = M.AUTO_RULES.find(x => x.id === 'fisk-queue');
    if (!r) throw new Error('rregulli mungon');
    if (r.auto !== false || typeof r.run !== 'function') throw new Error('kontrata e rregullit: ' + r.auto + '/' + typeof r.run);
    const nslf = '1234567890ABCDEF1234567890ABCDEF';
    const d = mSeedDoc({ kind: 'sale', status: 'posted', fic: null, iic: nslf });
    const items = r.f(M.autoCtx());
    if (items.indexOf(d) < 0) throw new Error('dokumenti pa NIVF s’është në pritje');
    const before = d.fiscal_attempts || 0;
    const res = M.autoRunAll();
    if ((d.fiscal_attempts || 0) !== before) throw new Error('autoRunAll e xhirohi propozimin (' + d.fiscal_attempts + ')');
    if (!res || typeof res.ran !== 'number') throw new Error('autoRunAll pa raport: ' + JSON.stringify(res));
    const one = M.autoExec('fisk-queue', items.indexOf(d));
    if (!one.ok) throw new Error('klikimi i propozimit dështoi: ' + one.why);
    if (d.fiscal_attempts !== before + 1) throw new Error('provimet: ' + d.fiscal_attempts);
    return 'ok: ' + items.length + ' në pritje · autoRunAll ' + res.ran + ' veprime (fisk-queue përjasht) · 1 klikim';
  } finally { mBack(snap); }
});

await t('PËRMEDHJESE: një muaj, të paktën 2 fatura, librat pa dyfishim', () => {
  const snap = mSnap();
  try {
    M.S.companyId = 'c1'; M.S.activityId = 'all'; M.S.month = '2026-11';
    const cash = M.S.docs.filter(d => d.kind === 'sale' && d.type_of_inv === 'CASH' && d.status === 'posted' && !d.merged_into && !d.corr_of && d.date.slice(0, 7) === '2026-11' && d.company_id === M.S.companyId);
    if (cash.length < 2) throw new Error('rase: fatura me para në dorë për c1 = ' + cash.length);
    if (M.summarizeCash('2026-11-15') !== null) throw new Error('periudhë jo-muaj u pranua');
    const vb0 = M.vatBook(), k = vb0.findIndex(x => x.m === '2026-11');
    const docs0 = M.scopeDocs({ month: '2026-11', postedOnly: true }).length;
    const sumShuma = Math.round(cash.reduce((t, d) => t + d.total_wo_vat, 0) * 100) / 100;
    const s = M.summarizeCash('2026-11');
    if (!s) throw new Error('përmbledhësja s’u krijua');
    if (s.is_summary !== true || s.summary.month !== '2026-11') throw new Error('modeli: ' + JSON.stringify(s.summary && s.summary.month));
    if (s.summary.count !== cash.length) throw new Error('numri: ' + s.summary.count + ' ≠ ' + cash.length);
    if (Math.abs(s.total_wo_vat - sumShuma) > 0.51) throw new Error('shuma: ' + s.total_wo_vat + ' ≠ ' + sumShuma);
    if (cash.some(d => d.merged_into !== s.id)) throw new Error('origjinal pa merged_into');
    if (!/^\d{4}-\d{2}-01$/.test(s.summary.from) || !/^\d{4}-\d{2}-\d{2}$/.test(s.summary.to)) throw new Error('periudha: ' + s.summary.from + '…' + s.summary.to);
    const vb1 = M.vatBook();
    if (Math.abs(vb1[k].vo - vb0[k].vo) > 0.51) throw new Error('TVSH e shitjeve ndryshoi: ' + vb0[k].vo + ' → ' + vb1[k].vo);
    if (Math.abs(vb1[k].nOut - (vb0[k].nOut - cash.length + 1)) > 0) throw new Error('rreshtat e librit: ' + vb0[k].nOut + ' → ' + vb1[k].nOut + ' (pritet −' + (cash.length - 1) + ')');
    const docs1 = M.scopeDocs({ month: '2026-11', postedOnly: true }).length;
    if (docs1 !== docs0 - cash.length + 1) throw new Error('në dokumente: ' + docs0 + ' → ' + docs1);
    if (!s.summary.iics.length) throw new Error('lista e NSLF mungon (' + (s.summary.iics || []).length + ')');
    return 'ok: ' + cash.length + ' origjinale → 1 rresht libri · ∑ TVSH e njëjtë · ' + s.summary.iics.length + ' NSLF të listuara';
  } finally { mBack(snap); }
});

await t('KONTRATË: gjendja e re, 12 rreguj, versionim i modelit, pa varësi të reja', () => {
  const h = mHtml();
  const st = M.defaultState();
  if (!st.cashDays || typeof st.cashDays !== 'object') throw new Error('cashDays s’është në defaultState');
  if (!st.auto || st.auto.blockNoCash !== false) throw new Error('blockNoCash duhet të jetë fik si parazgjedhje');
  if (M.MODEL_VERSION !== 3) throw new Error('MODEL_VERSION: ' + M.MODEL_VERSION + ' (gjendja e ruajtur duhet të rindjehet)');
  if (M.AUTO_RULES.length < 12) throw new Error('rreguj: ' + M.AUTO_RULES.length);
  const ids = M.AUTO_RULES.map(r => r.id);
  for (const need of ['fisk-queue', 'cash-declare']) if (!ids.includes(need)) throw new Error('mungon ' + need);
  if (new Set(ids).size !== ids.length) throw new Error('id të përsëritur te rregujt');
  // pa burime/sekrete të reja, pa rrjet në shtresën e re
  const i0 = h.indexOf('function corrDoc('), i1 = h.indexOf('function vReview()');
  if (i0 < 0 || i1 < 0 || !(i0 < i1)) throw new Error('rendi i funksioneve të reja: ' + i0 + '/' + i1);
  const blk = h.slice(i0, i1);
  if (/fetch\(|XMLHttpRequest|localStorage\.setItem|\.upsert\(|supabase\.co|eyJ/.test(blk)) throw new Error('blloku i ri preket me rrjet/sekret');
  if (!/S\.auto && S\.auto\.blockNoCash/.test(h)) throw new Error('bllokimi s’është i lidhur me cilësimin');
  if (!/EASYPOS-MODELET\.md/.test(h)) throw new Error('faqja s’ka tregues për studion');
  return 'ok: ' + M.AUTO_RULES.length + ' rreguj · ' + blk.length + ' kark logjikë e re · 0 rrjet';
});

/* ── 21b. §10 në CLOUD: 0012 ↔ shtresa ↔ app, njësoj si te tregu ─────────────────── */
await t('FISKALE §10-CLOUD: 0012, select-i i shtresës dhe sbMapDoc përputhen 1:1', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0012_market_fiscal.sql'), 'utf8');
  const cols = [];
  for (const m of sql.matchAll(/alter table documents add column if not exists ([a-z_]+)/g)) cols.push(m[1]);
  if (cols.length !== 8) throw new Error('kolona të reja: ' + cols.join(','));
  const src = mHtml();
  const sel = (src.match(/sbQ\(cl,\s*'documents',\s*'([^']+)'/) || [])[1] || '';
  const miss = cols.filter(c => sel.split(',').indexOf(c) < 0);
  if (miss.length) throw new Error('mungojnë në select-in e shtresës: ' + miss.join(', '));
  const body = src.slice(src.indexOf('function sbMapDoc('), src.indexOf('function sbMapReceipt('));
  const un = cols.filter(c => body.indexOf('r.' + c) < 0);
  if (un.length) throw new Error('sbMapDoc s’i lexon: ' + un.join(', '));
  // emrat e fushave në app = emrat e kolonave (pa përkthim në seam)
  for (const c of ['fiscal_state', 'fiscal_attempts', 'fiscal_at', 'pay_state', 'merged_into', 'corr_of']) {
    if (src.indexOf('d.' + c) < 0) throw new Error('app-i përdor emër tjetër për ' + c);
  }
  if ((src.match(/'cash_days'/g) || []).length < 3) throw new Error('cash_days pa listë të plotë (SB_TABLES/SB_RT_TABLES/lexim)');
  for (const [re, w] of [
    [/create table if not exists cash_days/, 'tabela cash_days'],
    [/alter table cash_days enable row level security/, 'RLS e cash_days'],
    [/drop policy if exists cash_days_read on cash_days/, 'politikat e cash_days të ricikluara'],
    [/add table cash_days/, 'publikimi kohë-real'],
    [/alter table documents alter column fic type text/, 'fic → text (NIVF numerik)'],
    [/merged_into is null/, 'filtri i përmbledhjes në v_vat_month'],
    [/n_iic_bad/, 'matja e NSLF-së së prishur në bazë'],
  ]) if (!re.test(sql)) throw new Error('mungon ' + w + ' në 0012');
  if (!/unique \(company_id, day\)/.test(sql)) throw new Error('cash_days pa unat natyrale company_id+day');
  return 'ok: ' + cols.length + ' kolona + cash_days · ' + (src.match(/'cash_days'/g) || []).length + ' vendndodhje në app · 0 devijime SQL↔JS';
});
await t('FISKALE §10-CLOUD: hapja, lëvizja dhe mbyllja e arkës njoftojnë shtresën', () => {
  const snap = mSnap();
  const calls = [];
  const old = globalThis.window.__sbCashDay;
  try {
    globalThis.window.__sbCashDay = (cid, day) => { calls.push(cid + '@' + day); return Promise.resolve({ ok: true }) };
    const cid = M.COMPANIES[0].id, day = M.TODAY;
    M.cashDayDeclare(day, 0, cid);
    M.cashDayMove(day, 'dep', 5000, cid);
    M.cashDayClose(day, 5000, cid);
    if (calls.length !== 3) throw new Error('thirrje: ' + calls.length + ' (' + calls.join(' | ') + ')');
    if (calls.some(c => c !== cid + '@' + day)) throw new Error('kyç i gabuar: ' + calls.join(' | '));
    return 'ok: ' + calls.length + ' njoftime për ' + day + ' · asnjë pa skenën e veprimit';
  } finally { globalThis.window.__sbCashDay = old; mBack(snap); }
});
await t('FISKALE §10-CLOUD: deklarimi i arkës shkruhet në cash_days me unat natyrale', async () => {
  const cid = M.COMPANIES[0].id, day = '2026-11-25';
  const CD_ROW = { company_id: cid, day, opening: '1000.0000', deposited: '500.0000', withdrawn: '0.0000',
    expected: '1500.0000', declared: null, diff: null, state: 'open', opened_at: '2026-11-25T07:00:00Z', closed_at: null, note: 'stub' };
  const snap = Object.assign(sbSnap(), { cashDays: M.S.cashDays });
  const st = sbStub({ cash_days: [CD_ROW], audit_log: [], companies: [], memberships: [], activities: [], warehouses: [], user_profiles: [], documents: [] });
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['cash_days', 'documents'] });
    globalThis.window.__sbClient = st.cli;
    globalThis.window.__sbCashDay = null;   // provohet rruga e AutoPilot-it, jo hook-u i pamjes
    M.cashDayDeclare(day, 1000, cid);
    M.cashDayMove(day, 'dep', 500, cid);
    const r = await M.sbAutoAfter('cash-declare', { day, company_id: cid });
    if (!r || r.ok !== true) throw new Error('rezultati: ' + JSON.stringify(r));
    const u = st.log.filter(x => x.table === 'cash_days' && x.kind === 'upsert').pop();
    if (!u) throw new Error('asnjë upsert: ' + st.log.map(x => x.table + ':' + x.kind).join(', '));
    if (!u.opt || u.opt.onConflict !== 'company_id,day') throw new Error('onConflict: ' + JSON.stringify(u.opt));
    if (u.row.opening !== 1000 || u.row.deposited !== 500) throw new Error('shumat: ' + JSON.stringify(u.row));
    if (u.row.state !== 'open' || u.row.declared !== null) throw new Error('gjendja: ' + u.row.state + ' / ' + u.row.declared);
    if (u.row.expected !== 1500) throw new Error('expected: ' + u.row.expected);
    if (u.row.company_id !== cid || u.row.day !== day) throw new Error('kyçat: ' + u.row.company_id + '/' + u.row.day);
    const rs = await M.sbLoad(['cash_days']);
    if (!rs.ok || rs.rows.cash_days !== 1) throw new Error('leximi: ' + JSON.stringify(rs.rows || rs));
    const rec = M.S.cashDays[M.cashDayKey(cid, day)];
    if (!rec) throw new Error('s’u vendos te ' + M.cashDayKey(cid, day) + ' (ka: ' + Object.keys(M.S.cashDays).join(',') + ')');
    if (rec.float !== 1000 || rec.dep !== 500 || rec.counted !== null) throw new Error('rimarrja: ' + JSON.stringify(rec));
    return 'ok: upsert ' + u.opt.onConflict + ' · pret ' + u.row.expected + ' · lexo 1 ditë arkë → ' + M.cashDayKey(cid, day);
  } finally { globalThis.window.__sbClient = null; globalThis.window.__sbCashDay = null; M.sbSet(null); sbRestore(snap); }
});
