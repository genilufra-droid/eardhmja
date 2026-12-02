/* Vlerësim i parser-it të `nina-act` mbi ARTEFAKTIN e dërguar (assets/fn/nina-act.js),
   jo mbi një rishkrim timin: i njëjti kod që ekzekuton edge runtime-i.
     node .build/patch/act-eval.mjs            → 14 rastet e ligjberes
     node .build/patch/act-eval.mjs --json     → JSON për krahasime
   Parimi: nëse ndryshon artifacti, ndryshon edhe testi — pa derë tjetër të ftohtët. */
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../../assets/fn/nina-act.js', import.meta.url), 'utf8');
const i1 = src.indexOf('const UUID_RE');
const i2 = src.indexOf('/* ── audit i asistentës');
if (i1 < 0 || i2 < 0) { console.error('SPËRMA: artefakti ka ndryshuar strukturë (markerat)'); process.exit(2) }
const pre = `async function sha256Hex(buf) { const h = await crypto.subtle.digest('SHA-256', buf); return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('') }
`
const api = new Function(pre + src.slice(i1, i2) + `
return { parseLocal, mergeBase, sanitize, fieldList, summaryOf, numOf, dateOf, partyOf, invNumOf, itemsOf, statusOf, kindOf, tokenOf, isDate, sqDate, norm };`)();

const TODAY = '2026-11-26';
let pass = 0, fail = 0;
const rows = [];
/* ROJE (defekti i ## 75): një regex me ë/ç që matet mbi tekst të FOLDUAR nuk përputhet
   KURRË — dhe hesht pa gabim. Pra: asnjë literal `match(`/`test(` me diakritike në porta;
   vetëm shtrirjet (`replace(/ë/g,"e")`) lejohen, sepse ato janë vetë foldimi. */
{
  const lits = src.match(/(?:match|test)\(\/(?:\\.|[^/\n\\])+\/[a-z]*/g) || [];
  const bad = lits.filter((r) => /[\u00eb\u00e7\u00cb\u00c7]/.test(r));   // ë ç Ë Ç (para: Ël lexohej si Ë + "l" → çdo regex me "l" binej)
  if (bad.length) { fail++; rows.push('✗ 00 roja: ' + bad.length + ' regex me ë/ç → ' + bad.slice(0, 2).map((x) => x.slice(0, 64)).join(' · ')) }
  else { pass++; rows.push('✓ 00 roja: ' + lits.length + ' regex në porta, 0 me diakritike të kotë') }
}
function run(id, txt, base, want) {
  const loc = api.parseLocal(txt, TODAY);
  const draft = { ...api.mergeBase(base || {}, loc.draft, loc.filled), company_id: 'co' };
  const san = api.sanitize(draft);
  const got = {
    kind: san.d.kind, status: san.d.status, inv: san.d.inv_num, date: san.d.date,
    pal: san.d.counterparty_name, nipt: san.d.counterparty_nipt,
    wo: san.d.total_wo_vat, vat: san.d.vat, tot: san.d.total, cur: san.d.currency_code,
    dead: san.d.pay_deadline, paid: san.d.paid, note: san.d.note, items: (san.d.items || []).length,
    missing: san.missing.length, unclear: loc.unclear.length, skipped: loc.skipped.length,
    say: api.summaryOf(san.d),
  };
  const bad = [];
  for (const k of Object.keys(want || {})) {
    const a = JSON.stringify(got[k]), b = JSON.stringify(want[k]);
    if (a !== b) bad.push(k + ': pritej ' + b + ' · u mor ' + a);
  }
  if (bad.length) { fail++; rows.push('✗ ' + id + ' · ' + bad.join(' | ')) }
  else { pass++; rows.push('✓ ' + id + (process.env.V ? '  → ' + a(got) : '')) }
  return { got, san, loc };
}
function a(o) { return JSON.stringify(o) }

// 1) transkript i shkurtër
run('01 i shkurtër', 'Faturë për Qendra e Mobile, 45 000 lekë, sot.', null,
  { kind: 'sale', pal: 'Qendra e Mobile', wo: 45000, tot: 45000, date: '2026-11-26', missing: 1 /* numri */ });
// 1b) i njëjti rast me FORMAT të thonjve dhe «për klientin "Emri"» (forma që dha
//     400/`missing: emri i palës` live, 2026-11-26 — ndryshon nga forma 01, prandandues)
run('01c për klientin "Emri" + TVSH ... për qind',
  'Krijo një faturë shitje për klientin "Qendra e Mobile" me NIPT L5H4Z2K8P1F7, numri 4145, '
  + 'datë 3 dhjetor 2026, vlera pa TVSH 120 mijë lekë, TVSH 20 për qind, pagesa është marrë më '
  + '20 dhjetor, afati i pagesës 20 dhjetor, shënim: dorëzim në depo 2.', null,
  { kind: 'sale', pal: 'Qendra e Mobile', nipt: 'L5H4Z2K8P1F7', inv: '4145', wo: 120000, vat: 24000,
    tot: 144000, date: '2026-12-03', dead: '2026-12-20', paid: true, missing: 0 });
// 1d) «TVSH 120» nuk duhet lexuar kurrë si shkalla 12% (defekti real: 14 400 vs 24 000)
run('01d shkalla vetëm me % ose «për qind»', 'Faturë nga Alustil 33 000 lekë pa TVSH, TVSH 20 për qind, datë 25 nëntor.', null,
  { wo: 33000, vat: 6600, tot: 39600, pal: 'Alustil', date: '2026-11-25' });
// 2) transkript i gjatë (shumë fusha një herë)
run('02 i gjatë', 'Regjistro faturën 4145 për Alustil Sh.a, NIPT L5H4Z2K8P1F7, datë 3 dhjetor 2026, '
  + '120 000 lekë pa TVSH, plus TVSH 20%, paguar, dhe afati i pagesës deri më 20 dhjetor.', null,
  { inv: '4145', pal: 'Alustil Sh.a', nipt: 'L5H4Z2K8P1F7', date: '2026-12-03', wo: 120000, vat: 24000, tot: 144000, paid: true, dead: '2026-12-20', missing: 0 });
// 3) dy persona → merret i pari i qartë, pa shpikur
run('03 dy persona', 'Fatura 77 për Arben Hoxha dhe Blerta Çela, 12 000 lekë dje.', null,
  { pal: 'Arben Hoxha', date: '2026-11-25', wo: 12000 });
// 4) afat + orë (ora s'ekziston → skipt, afati merret)
run('04 afat+orë', 'Shpenzim për derivate karburant 3 500 lekë sot, deri më 12 dhjetor në 14:30.', null,
  { kind: 'expense', dead: '2026-12-12', skipped: 1 });
// 5) ndryshim i një pjese të draftit (bazë + frazë e re)
{
  const base = { kind: 'sale', status: 'review', inv_num: '4145', date: '2026-12-03', counterparty_name: 'Alustil Sh.a', total_wo_vat: 120000, vat: 24000, total: 144000, currency_code: 'ALL' };
  const r = run('05 ndrysho pjesën', 'jo, bëje 90 mijë', base, { wo: 90000, tot: 114000, pal: 'Alustil Sh.a', inv: '4145' });
  if (!(r.san.fixed || []).length) { fail++; rows.push('✗ 05c rregullimi i totalit s\'u njoftua') } else { pass++; rows.push('✓ 05c rregullimi theksohet: ' + r.san.fixed.join(' · ')) }
  if (r.san.d.counterparty_name !== 'Alustil Sh.a' || r.san.d.inv_num !== '4145') { fail--; fail++; rows.push('✗ 05b bazën e humbi') }
  else { pass++; rows.push('✓ 05b pjesët e tjera u ruajtën') }
}
// 6/7/8) konfirmim/refuzim nuk vendosen këtu (janë porta + UI) — këtu: rruga e refuzimit të statusit
run('08 refuzim', 'Refuzo faturën 88 të Blerta Çela për 5000 lekë.', { counterparty_name: 'B', inv_num: '88' },
  { status: 'rejected' });
// 14) ë/ç + njësi me presje + mijë
run('14 ë/ç+mijë', 'Faturë për Qëndresa e Çelikut “Nënë Tereza”, njëzet mijë e pesëqind lekë, më 5.12.', null,
  { date: '2026-12-05' });
run('14b numra', 'Faturë 12 për X SH.P.K 1.245.500 lekë me TVSH 20% sot.', null,
  { tot: 1245500, wo: 1037916.67, vat: 207583.33 });
// numërim i fushave të shfaqura + përmbledhje e lexueshme
{
  const loc = api.parseLocal('Faturë për Qendra e Mobile, 45 000 lekë me TVSH 20%, sot.', TODAY);
  const san = api.sanitize(loc.draft);
  const fl = api.fieldList(san.d);
  if (fl.length < 6) { fail++; rows.push('✗ 06 fushat: vetëm ' + fl.length) } else { pass++; rows.push('✓ 06 fusha përpara konfirmimit: ' + fl.map(x => x.label).join(', ')) }
  const s = api.summaryOf(san.d);
  if (!/45 000/.test(s) || !/A |lekë/.test(s)) { fail++; rows.push('✗ 07 përmbledhja: ' + s) } else { pass++; rows.push('✓ 07 përmbledhje: ' + s) }
}
// pa datë → mungesa thuhet (s'u shpik sot fshehurazi për issue_date)
{
  const loc = api.parseLocal('Faturë për X, 1000 lekë', TODAY);
  const san = api.sanitize({ ...loc.draft });
  if (san.missing.join(' ').indexOf('data') < 0) { fail++; rows.push('✗ 09 data nuk u shënua si mungesë: ' + a(san.missing)) }
  else { pass++; rows.push('✓ 09 mungesa e datës njoftohet: ' + san.missing.join(' · ')) }
}
// token i qëndrueshëm (e njëjta përmbajtje → e njëjta vulë; ndryshim → vulë tjetër)
{
  const d = { inv_num: '9', total: 100 };
  const t1 = await api.tokenOf('u', d), t2 = await api.tokenOf('u', { total: 100, inv_num: '9' }), t3 = await api.tokenOf('u', { inv_num: '9', total: 101 });
  if (t1 === t2 && t1 !== t3 && /^[0-9a-f]{16}$/.test(t1)) { pass++; rows.push('✓ 13 token i qëndrueshëm ' + t1 + ' ≠ ' + t3) }
  else { fail++; rows.push('✗ 13 token: ' + t1 + ' ' + t2 + ' ' + t3) }
}
console.log(rows.join('\n'));
console.log('\nACT-EVAL · ' + (pass + fail) + ' raste · ' + pass + ' ✓ · ' + fail + ' ✗');
if (process.argv.includes('--json')) console.log(JSON.stringify({ pass, fail }));
process.exit(fail ? 1 : 0);
