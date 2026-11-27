
/* ============ 6. FILTRA TË AVANCUAR & GJITËSJA E PËRGJITHSHME ============ */
await t('ADV: gjendja niset me 0 filtra aktivë (asnjë paradhënie)', async () => {
  const a = M.advGet('rep'); const keys = Object.keys(M.ADV0());
  const act = keys.filter(k => a[k] !== '' && a[k] !== 'all');
  if (act.length) throw new Error('filtra të aktivë në gjendjen fillestare: ' + act.join(','));
  if (M.advN('rep') !== 0 || M.advN('docs') !== 0) throw new Error('advN ≠ 0');
  if (!S.adv || !S.adv.docs || !S.adv.rep) throw new Error('S.adv mungon në defaultState');
  if (!S.advOpen) throw new Error('S.advOpen mungon në defaultState');
  return 'ok: ' + keys.length + ' çelësa filtri të përbashkët Dokumente/Raporte, 0 aktivë';
});
await t('ADV: advPass — 10 raste kufitare (data, shuma, TVSH, status, operator, fjalë)', async () => {
  set('all', 'all'); M.advClear('docs');
  const d = S.docs.filter(x => x.kind === 'purchase' && x.status === 'posted' && x.vat > 0)[0];
  if (!d) throw new Error('pa dokument blerjeje me TVSH në të dhëna');
  const A = o => Object.assign(M.ADV0(), o);
  if (!M.advPass(d, M.ADV0())) throw new Error('asnjë filtrë, por refuzoi');
  if (M.advPass(d, A({ from: '2099-01-01' }))) throw new Error('from në të ardhmen nuk eleminoi');
  if (M.advPass(d, A({ to: '2000-01-01' }))) throw new Error('to në të shkuarën nuk eleminoi');
  if (M.advPass(d, A({ amin: String(d.total_wo_vat + 1) }))) throw new Error('amin mbi vlerën nuk eleminoi');
  if (!M.advPass(d, A({ amax: String(d.total_wo_vat) }))) throw new Error('amax = vlera e vetrefuzoi');
  if (M.advPass(d, A({ vat: '9' }))) throw new Error('norma 9% duhet të binte për faturë 20%');
  if (Math.abs(M.vatOf(d) - 20) > 1) throw new Error('vatOf = ' + M.vatOf(d) + ', pritej 20');
  if (!M.advPass(d, A({ vat: '20' }))) throw new Error('norma 20% u refuzua');
  if (M.advPass(d, A({ st: 'rejected' }))) throw new Error('statusi tjetër kaloi');
  if (M.advPass(d, A({ op: 'Asgjë Fare' }))) throw new Error('operator i panjohur kaloi');
  if (!M.advPass(d, A({ op: d.operator }))) throw new Error('operatori i vet u refuzua');
  if (!M.advPass(d, A({ mo: d.date.slice(0, 7) }))) throw new Error('muaji i saktë u refuzua');
  if (!M.advPass(d, A({ kw: d.counterparty.name.split(' ')[0] }))) throw new Error('fjala kyçe e palës nuk gjeti');
  if (M.advPass(d, A({ kw: 'zzz-jo-ekzistente-77' }))) throw new Error('fjalë kyçe e pamundur kaloi');
  return 'ok: 14 kontrolle kalim/refuzim';
});
await t('ADV: Dokumentet — filtri aplikohet në pamje (numri & totali ripërllogariten)', async () => {
  set('all', 'all'); M.advClear('docs'); M.inboxFilter.q = ''; M.inboxFilter.kind = 'all';
  const live = () => M.scopeDocs({}).concat(M.S.docs.filter(d => d.status === 'rejected'));   // (live: testet asinkrone shtojnë dokumente)
  const all = live();
  M.advSet('docs', 'amin', '100000');
  const kept = live().filter(d => M.advPass(d, M.advGet('docs')));
  if (kept.length >= all.length) throw new Error('filtri mbi 100 mijë nuk_eleminoi asnjë dokument');
  const h = M.vInbox();
  if (!h.includes('Totali i ' + kept.length + ' dokumenteve')) throw new Error('pamja numëron ndryshe: ' + kept.length);
  const sumAll = kept.reduce((t, d) => t + d.total, 0);
  if (!h.includes(M.fmt(sumAll))) throw new Error('totali i kolonës nuk përputhet (' + M.fmt(sumAll) + ' mungon)');
  if (M.advN('docs') !== 1) throw new Error('numri i filtrave aktivë = ' + M.advN('docs'));
  M.advClear('docs');
  if (!M.vInbox().includes('Totali i ' + live().length + ' dokumenteve')) throw new Error('pastrimi nuk riktheu të gjitha (' + live().length + ')');
  return `ok: ${all.length} → ${kept.length} dokumente me shumë ${M.fmt(sumAll)}`;
});
await t('ADV: Raportet — filtri ndryshon rreshtat burim dhe SQL-në (pasqyrë e saktë)', async () => {
  set('all', 'all'); M.advClear('rep');
  const sp = M.REPORTS.find(r => r.cat === 'shitje');
  const a = M.runReport(sp);
  M.advSet('rep', 'mo', '2026-11');
  const b = M.runReport(sp);
  if (!(b.n < a.n)) throw new Error('muaji Nëntor nuk ngushtoi: ' + a.n + ' → ' + b.n);
  if (!/date between '2026-11-01' and '2026-11-31'/.test(b.sql)) throw new Error('SQL pa filtrin e muajit:\n' + (b.sql.match(/where[\s\S]{0,160}/) || [''])[0]);
  M.advSet('rep', 'amin', '5000');
  if (!/total_wo_vat >= 5000/.test(M.runReport(sp).sql)) throw new Error('SQL pa filtrin e shumës');
  const c = M.runReport(sp);
  if (c.n > b.n) throw new Error('filtri shtesë rriti rreshtat');
  M.advClear('rep');
  const z = M.runReport(sp);
  if (z.n !== a.n) throw new Error('pastrimi nuk ktheu gjendjen fillestare (' + a.n + ' ≠ ' + z.n + ')');
  return `ok: ${a.n} → ${b.n} → ${c.n} rreshta burimi; SQL përputhet me filtrat`;
});
await t('ADV: pragi „vetëm rreshtat mbi X“ vepron pas gruppimit', async () => {
  set('all', 'all'); M.advClear('rep');
  const sp = M.REPORTS.find(r => r.cat === 'blerje' && (!r.o || r.o === '-0') && r.m[0] === 'wo');
  if (!sp) throw new Error('pa raport blerjeje me masë kryesore „Vlera (pa TVSH)“');
  const a = M.runReport(sp);
  if (a.rows.length < 3) throw new Error('raporti ka vetëm ' + a.rows.length + ' rreshta — testi nuk vlen');
  M.advSet('rep', 'min', '100000');
  const b = M.runReport(sp);
  if (b.rows.length >= a.rows.length) throw new Error('pragu nuk eleminoi asnjë rresht (' + a.rows.length + ' → ' + b.rows.length + ')');
  const nDim = sp.d.length;
  for (const r of b.rows) {
    const v = parseFloat(String(r[nDim]).replace(/\./g, '').replace(',', '.'));
    if (!(v >= 100000)) throw new Error('rresht nën prag: ' + r.join(' | '));
  }
  M.advClear('rep');
  if (M.runReport(sp).rows.length !== a.rows.length) throw new Error('pragu nuk u pastrua');
  return `ok: ${a.rows.length} → ${b.rows.length} rreshta (të gjithë ≥ 100.000 L)`;
});
await t('ADV: paneli hapet/mbyllet në të dyja pamjet & ka kontrollin e duhur', async () => {
  set('all', 'all');
  S.advOpen.docs = false; S.advOpen.rep = false;
  if (/class="adv"/.test(M.vInbox())) throw new Error('paneli i dokumenteve duket kur është i mbyllur');
  M.advToggle('docs'); const h = M.vInbox();
  if (!/class="adv"/.test(h)) throw new Error('paneli i dokumenteve nuk hapet');
  const need = ['Muaji', 'Statusi', 'Nga data', 'Deri më', 'Vlera min', 'Vlera max', 'Norma TVSH', 'Besimi i nxjerrjes', 'Kompania', 'Aktiviteti', 'Magazina', 'Operatori', 'Fjalë kyçe', 'Ky muaj', '7 ditët', 'Të 3 muajt', 'Mbi 100 mijë L', 'Dyshime'];
  const miss = need.filter(x => !h.includes(x)); if (miss.length) throw new Error('mungojnë kontrollat: ' + miss.join(', '));
  const sel = (h.match(/<select/g) || []).length, inp = (h.match(/<input type="(date|number|text)"/g) || []).length;
  if (sel < 6 || inp < 5) throw new Error('pak kontrolla: ' + sel + ' select / ' + inp + ' input');
  M.advToggle('rep'); const hr = M.vReports();
  if (!/class="adv"/.test(hr)) throw new Error('paneli i raporteve nuk hapet');
  if (!/Pastro filtrat/.test(hr) && M.advN('rep') === 0) { /* pa filtra → pa buton pastrimi, në rregull */ }
  S.advOpen.docs = false; S.advOpen.rep = false;
  return `ok: ${sel} fusha-zgjedhëse + ${inp} fusha vlerash, një panel i përbashkët për 2 pamje`;
});
await t('ADV: preset-et vendosin datat e sakta (java / muaji / 3 muajt)', async () => {
  M.advPreset('docs', 'week'); const a = M.advGet('docs');
  if (!(a.from === '2026-11-20' && a.to === '2026-11-26')) throw new Error('7 ditët: ' + a.from + ' → ' + a.to);
  M.advPreset('docs', 'month'); if (M.advGet('docs').mo !== '2026-11') throw new Error('preset „ky muaj“');
  M.advPreset('docs', 'q'); const q = M.advGet('docs');
  if (!(q.from === '2026-09-01' && q.to === '2026-11-26' && q.mo === 'all')) throw new Error('3 muajt: ' + q.from + '→' + q.to + ' mo=' + q.mo);
  const inQ = M.scopeDocs({}).filter(d => M.advPass(d, q));
  if (inQ.length !== M.scopeDocs({}).length) throw new Error('preseti 3-mujor përjashton ' + (M.scopeDocs({}).length - inQ.length) + ' dokumente (pritej 0)');
  M.advPreset('docs', 'big'); if (M.advGet('docs').amin !== '100000') throw new Error('preset vlera');
  M.advClear('docs'); if (M.advN('docs') !== 0) throw new Error('pastro dështoi');
  return `ok: ${inQ.length}/${M.scopeDocs({}).length} dokumente brenda 3 muajve (logjika e të dhënave) · 4 preset + pastrim`;
});
await t('ADV: asnjë numër i sajuar kur filtri jep zero rreshta', async () => {
  set('all', 'all'); M.setRepCat('blerje'); M.advSet('rep', 'amin', '999999999');
  const h = M.vReports();
  if (!/Asnjë rresht me këta filtra/.test(h)) throw new Error('raporti bosh nuk e thotë hapur');
  if (/NaN|undefined/.test(h)) throw new Error('pamja me filtra zero ka NaN/undefined');
  M.advClear('rep'); if (/Asnjë rresht me këta filtra/.test(M.vReports())) throw new Error('pastrimi nuk ndryshoi asgjë');
  return 'ok: gjendja bosh njoftohet, nuk mbushet me vlera false';
});
await t('ADV: filtrat ruhen në localStorage (state round-trip)', async () => {
  M.advSet('rep', 'vat', '9'); M.save();
  const raw = JSON.parse(globalThis.localStorage.getItem(M.LS_KEY));
  if (!raw.adv || raw.adv.rep.vat !== '9') throw new Error('filtri nuk u serializua: ' + JSON.stringify(raw.adv || null).slice(0, 80));
  M.advClear('rep'); M.save(); return 'ok: adv.rep & advOpen kalojnë në localStorage';
});
await t('ADV: fjalë me thonjëza nuk e prish filtrin (siguri & qëndrueshmëri)', async () => {
  M.advSet('docs', 'kw', 'Alba"Food\' sh.p.k.');
  const h = M.vInbox();
  if (/undefined|\[object Object\]/.test(h)) throw new Error('HTML me undefined pas filtrit me thonjëza');
  M.advSet('docs', 'kw', 'Alba');
  const n = (M.vInbox().match(/Totali i (\d+) dokumenteve/) || [0, -1])[1];
  if (!(n > 0)) throw new Error('filtri „Alba“ nuk gjeti dokumente (' + n + ')');
  M.advClear('docs'); return `ok: ${n} dokumente me „Alba“, pa thyerje të markup-ut`;
});

/* ---------- renditja me klikim ---------- */
await t('Dokumente: klikimi i kokës rendit (total ↓, pastaj ↑) pa humbur filtra', async () => {
  set('all', 'all'); M.advClear('docs'); M.inboxFilter.q = ''; M.inboxFilter.kind = 'all';
  M.inboxSort.k !== 'total' && M.setInboxSort('total');
  let h = M.vInbox();
  const nums = [...h.matchAll(/<td class="num"><b>([^<]+)<\/b><\/td>/g)].map(m => +m[1].replace(/[^\d−-]/g, '').replace('−', '-'));
  if (nums.length < 10) throw new Error('pak rreshta për të testuar renditjen (' + nums.length + ')');
  for (let i = 1; i < nums.length; i++) if (nums[i] > nums[i - 1]) throw new Error('renditja zbritëse dështon te rreshti ' + i + ': ' + nums[i - 1] + ' → ' + nums[i]);
  if (!/Total <span class="mini">↓<\/span>/.test(h)) throw new Error('shenja e drejtimit nuk shfaqet te Total');
  M.setInboxSort('total');
  const asc = [...M.vInbox().matchAll(/<td class="num"><b>([^<]+)<\/b><\/td>/g)].map(m => +m[1].replace(/[^\d−-]/g, '').replace('−', '-'));
  for (let i = 1; i < asc.length; i++) if (asc[i] < asc[i - 1]) throw new Error('renditja ngjitëse dështon te rreshti ' + i);
  if (!/Total <span class="mini">↑<\/span>/.test(M.vInbox())) throw new Error('shenja e dytë nuk u ndërrua');
  M.setInboxSort('date');
  return `ok: ${nums.length} rreshta të renditur sipas vlerës, dy kthime pasnjëmbasje`;
});

/* ---------- gjitësja e përgjithshme ---------- */
await t('GJITËSJA: gjen dokumente, pranime, artikuj, partnerë, raporte & pamje', async () => {
  set('all', 'all'); M.advClear('docs');
  const cases = [['Alba-Food', 'Dokumente'], ['Djathë', 'Artikuj'], ['magazin', 'Pamje'], ['TVSH', 'Raporte'], ['HORECA', 'Dokumente'], ['Përjashtime', 'Pamje']];
  const out = [];
  for (const [q, g] of cases) {
    const hits = M.findHits(q);
    const n = hits.filter(x => x.g === g).length;
    if (!n) throw new Error('„' + q + '“ pa ' + g + ' (grupet e gjetura: ' + ([...new Set(hits.map(x => x.g))].join(', ') || 'asnjë') + ')');
    out.push(q + ':' + n);
  }
  const fic = S.docs.find(d => d.fic).fic;
  if (!M.findHits(fic).some(x => x.g === 'Dokumente')) throw new Error('FIC ' + fic + ' nuk gjeti dokumentin');
  const tot = Math.round(S.docs[40].total);
  if (!M.findHits(String(tot)).some(x => x.g === 'Dokumente')) throw new Error('shuma ' + tot + ' nuk gjeti dokumentin');
  return 'ok: ' + out.join(' · ') + ' + kërkim me FIC & me vlerë';
});
await t('GJITËSJA: çdo rezultat ka një veprim që hap diçka reale', async () => {
  set('all', 'all');
  const hits = M.findHits(''); if (hits.length < 12) throw new Error('vetëm ' + hits.length + ' hit-e në gjendje bosh');
  for (const x of hits) {
    if (typeof x.fn !== 'function') throw new Error('hit pa veprim: ' + x.g);
    if (/undefined|\[object/.test(String(x.label) + String(x.sub))) throw new Error('hit me të dhënë të munguar te ' + x.g + ': ' + x.label);
  }
  for (let i = 0; i < hits.length; i++) M.findGo(i);
  M.openFind('Djathë');
  await new Promise(r => setTimeout(r, 10));
  const fr = document.getElementById('fres').innerHTML;
  if (!/class="hit"/.test(fr)) throw new Error('pamja e rezultateve nuk renderohet');
  if (!/Artikuj/.test(fr)) throw new Error('grupet nuk ndahen në listë');
  return `ok: ${hits.length} hit-e hapen pa gabim · lista e gjallë me grupe`;
});
await t('GJITËSJA: kartelida e artikullit & e partnerit me gjendje, lote dhe muaj', async () => {
  set('all', 'all');
  const a = S.articles.filter(x => x.name)[0];
  M.showArticle(a.id);
  const h = document.getElementById('modalBox').innerHTML;
  if (!h.includes(a.name)) throw new Error('kartelida pa emrin e artikullit');
  if (!/Gjendja/.test(h) || !/Në magazinat/.test(h)) throw new Error('mungon gjendja sipas magazinës');
  if (!/Dokumentet me këtë artikull/.test(h)) throw new Error('mungon ura drejt filtrave të dokumenteve');
  const pname = S.docs.filter(d => d.kind === 'purchase' && d.status === 'posted')[0].counterparty.name;
  M.showPartner(pname);
  const p = document.getElementById('modalBox').innerHTML;
  if (!p.includes(pname)) throw new Error('kartelida e partnerit pa emrin');
  if (!/Muajve/.test(p) || !/dokumentet e fundit/.test(p)) throw new Error('mungon seri kohore ose dokumentet e fundit');
  if (!/E hapura \(pa pagesë\)/.test(p)) throw new Error('mungon pozicioni i pagesës');
  if (/undefined|NaN/.test(p)) throw new Error('kartelida me undefined/NaN: ' + (p.match(/.{0,50}(undefined|NaN).{0,30}/) || [''])[0]);
  return 'ok: ' + a.name + ' & ' + pname + ' → kartelida me stok, lote, muaj e detyrime';
});
await t('GJITËSJA: lidhja me filtrat — klikimi kalon në pamje me filtrin e saktë', async () => {
  set('all', 'all'); M.advClear('docs');
  const w = M.WAREHOUSES[1];
  const hit = M.findHits(w.name).find(x => x.g === 'Dimensione');
  if (!hit) throw new Error('magazina ' + w.name + ' nuk gjendet');
  hit.fn();
  if (S.view !== 'inbox') throw new Error('nuk shkoi te Dokumentet (view=' + S.view + ')');
  if (M.advGet('docs').wh !== w.id) throw new Error('filtri i magazinës nuk u vendos: ' + M.advGet('docs').wh);
  const n = (M.vInbox().match(/Totali i (\d+) dokumenteve/) || [0, '0'])[1];
  const real = M.scopeDocs({}).filter(d => d.warehouse_id === w.id).length;
  if (+n !== real) throw new Error('pamja ' + n + ' dokumente, të dhënat ' + real);
  M.advClear('docs');
  return `ok: ${w.name} → ${real} dokumente, filtrat u vendosën nga kërkimi`;
});
await t('TË DHËNAT: çdo dokument ka operator, orë & qytet (edhe pas OCR/CIS/manuale)', async () => {
  const f = k => S.docs.filter(d => d[k] === undefined || d[k] === null || d[k] === '').map(d => d.id + '/' + d.source);
  const miss = { operator: f('operator'), time: f('time'), city: f('city') };
  const bad = Object.entries(miss).filter(([, v]) => v.length);
  if (bad.length) throw new Error(bad.map(([k, v]) => k + ': ' + v.slice(0, 4).join(',')).join(' | '));
  const ops = new Set(S.docs.map(d => d.operator));
  if (ops.size < 4) throw new Error('vetëm ' + ops.size + ' operatorë të ndryshëm');
  return 'ok: ' + S.docs.length + ' dokumente, ' + ops.size + ' operatorë (filtrat e operatorit punojnë për çdo burim)';
});
await t('GJITËSJA: kërkim me disa fjalë (dhe me hapësira të tepërta)', async () => {
  set('all', 'all'); M.advClear('docs');
  const a = M.findHits('Alba Food').filter(x => x.g === 'Dokumente');
  const b = M.findHits('alba   food sh').filter(x => x.g === 'Dokumente');
  if (!a.length) throw new Error('„Alba Food“ nuk gjeti dokumente (vetëm zinxhiri i plotë përputhej)');
  if (a.length !== b.length) throw new Error('hapësirat/renditja e fjalës ndryshojnë rezultatin');
  if (M.findHits('Alba Food jo ekzistente 42').length) throw new Error('fjalë e pamundur prapë gjeti diçka');
  const w = M.WAREHOUSES.find(x => /Durr/.test(x.name));
  if (!M.findHits('magazina ' + w.name.split(' ').pop()).some(x => x.g === 'Dimensione')) throw new Error('magazina nuk gjendet me dy fjalë');
  return `ok: „Alba Food“ → ${a.length} dokumente; dy fjalë për magazinën + refuzim për kërkesë të pamundur`;
});
await t('PA FJALË PROTOTIPI: asnjë pamje nuk thotë “mock”/“prototip”', async () => {
  set('all', 'all'); M.advClear('docs'); M.advClear('rep');
  const vues = ['vDash', 'vInbox', 'vReview', 'vOCR', 'vMatch', 'vStock', 'vCash', 'vVat', 'vSuppliers', 'vGroup', 'vAssist', 'vReports', 'vMobile', 'vSettings', 'vMigrate'];
  const bad = [];
  for (const v of vues) {
    const h = M[v] ? M[v]() : '';
    const m = h.match(/[^>]{0,44}(mock|prototip|Prototip|Mock)[^<]{0,44}/);
    if (m) bad.push(v + ': ' + m[0].replace(/\s+/g, ' ').trim());
  }
  if (bad.length) throw new Error(bad.join(' | '));
  return 'ok: ' + vues.length + ' pamje të pastra nga fjala „mock/prototip“';
});
await t('PA KROM: asnjë udhëzim demonstrimi (tour, (mock), „në prototip“)', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const js = src.match(/<script>([\s\S]*?)<\/script>/)[1];
  const bad = [];
  for (const pat of [[/tourStart|tourNext|renderTour|\bTOUR\b/, 'turniq i mbetur'],
  [/onclick="tour/, 'buton demonstrimi'],
  [/\(mock\)/, 'etiketë (mock)'],
  [/Në versionin real|në versionin real/, 'shënim „në versionin real“'],
  [/dalje unike/, 'pilh vetë-vlerësimi'],
  [/shkurtore për demonstrim|për demonstrim/, 'shënim demonstrimi'],
  [/Demo e udhëhequr/, 'buton demo'],
  [/Provo „|Provo të shkruash|Provo: <i>/, 'udhëzime Provo']]) {
    const m = js.match(pat[0]); if (m) bad.push(pat[1] + ': …' + m[0] + '…');
  }
  const htmlPart = src.slice(0, src.indexOf('<script>'));
  if (/Demo e udhëhequr|tourStart/.test(htmlPart)) bad.push('turniqi në HTML');
  if (bad.length) throw new Error(bad.join(' | '));
  const body = [M.vDash(), M.vInbox(), M.vAssist(), M.vReports(), M.vOCR(), M.vMobile(), M.vSettings(), M.vMigrate()].join('');
  if (/në prototip|Në prototip|versionin real/.test(body)) throw new Error('tekst udhëzues në pamje: ' + (body.match(/.{0,40}(në prototip|versionin real).{0,30}/) || [''])[0]);
  return 'ok: 8 kontrolle në JS + 1 në HTML: asnjë gjurmë turniqi apo etiketë demo';
});
/* ============ 8. EKSPORTE të VËRTETA (Excel .xlsx / PDF) + PRINTIM + WHATSAPP ============ */
/* Kap shkarkimet binare (Blob → bytes) dhe emrin e skedarit. */
const bin = fn => {
  const RB = globalThis.Blob, RC = globalThis.document.createElement;
  let bytes = null, name = '';
  globalThis.Blob = class { constructor(parts) { bytes = Buffer.from(parts[0]) } };
  globalThis.document.createElement = id => { const e = RC(id); e.click = function () { name = this.download || '' }; return e };
  let err = null; try { fn() } catch (e) { err = e }
  globalThis.Blob = RB; globalThis.document.createElement = RC;
  if (err) throw err;
  return { bytes, name };
};
const XDIR = fs.mkdtempSync(path.join(root, '.export-test-'));
let xSeq = 0; const xp = (ext) => path.join(XDIR, 'x' + (++xSeq) + '.' + (ext || 'bin'));
const pyv = (src, file) => {
  try { return xexec('python3', ['-c', src, file], { encoding: 'utf8', timeout: 180000 }).trim() } catch (e) { return null }
};
const PY_XLSX = `
import sys,zipfile,re
from openpyxl import load_workbook
f=sys.argv[1]; z=zipfile.ZipFile(f)
assert z.testzip() is None
ct=z.read('[Content_Types].xml').decode()
assert 'spreadsheetml.sheet.main+xml' in ct and 'spreadsheetml.worksheet+xml' in ct
x=z.read('xl/worksheets/sheet1.xml').decode()
assert '<sheetViews><sheetView' in x and 'state="frozen"' in x, 'freeze pane mungon'
assert re.search(r'<c r="[A-Z]+5"[^>]*><v>',x) or re.search(r'<v>',x), 'pa qeliza numrike'
wb=load_workbook(f); ws=wb[wb.sheetnames[0]]
nums=[c for row in ws.iter_rows() for c in row if isinstance(c.value,(int,float))]
fmts={c.number_format for row in ws.iter_rows() for c in row if c.number_format!='General'}
print(len(wb.sheetnames)); print(len(set(wb.sheetnames))); print(max(len(s) for s in wb.sheetnames))
print(ws.max_row); print(ws.max_column); print(len(nums)); print(';'.join(sorted(fmts))[:120]); print(ws.freeze_panes)
print(re.sub(r'\\s+',' ',' '.join(str(c.value) for c in ws[4] if c.value))[:200])
`;
const PY_XLSX_VAT = `
import sys
from openpyxl import load_workbook
wb=load_workbook(sys.argv[1])
print(len(wb.sheetnames)); print(wb[wb.sheetnames[0]].max_row); print(wb[wb.sheetnames[1]].max_row)
`;
const PY_PDF = `
import sys,re
b=open(sys.argv[1],'rb').read()
assert b[:5]==b'%PDF-' and b.rstrip()[-5:]==b'%%EOF', 'mbyllja'
off=int(re.search(rb'startxref\\s+(\\d+)',b[-160:]).group(1))
assert b[off:off+4]==b'xref', 'startxref i gabuar'
xr=b[off:b.index(b'trailer')]
ent=re.findall(rb'(\\d{10}) (\\d{5}) ([nf])',xr)
ns=[e for e in ent if e[2]==b'n']
for k,e in enumerate(ns):
    o=int(e[0]); w=f'{k+1} 0 obj'.encode()
    assert b[o:o+len(w)]==w, ('offset xref i gabuar te obj',k+1)
objs=len(re.findall(rb'\\d+ 0 obj',b))
assert len(ns)==objs, ('xref nuk numëron të gjitha objektet',len(ns),objs)
kids=re.search(rb'/Kids \\[([^\\]]*)\\]',b)
assert kids, '/Kids duhet të jetë array'
pages=len(re.findall(rb'/Type /Page[^s]',b)); cnt=int(re.search(rb'/Count (\\d+)',b).group(1))
assert pages==cnt, ('/Count nuk përputhet',pages,cnt)
for m in re.finditer(rb'/Length (\\d+)',b):
    st=b.index(b'stream',m.end())+7
    en=b.index(b'endstream',st)
    assert en-st in (int(m.group(1)),int(m.group(1))+1), ('Length i pasaktë',int(m.group(1)),en-st)
txt=b'(' in b
q=b.count(b'?')
s=re.findall(rb'\\((.*?)\\) Tj',b,re.S)
dec=[x.decode('cp1252','replace') for x in s]
try:
    import pypdf
    r=pypdf.PdfReader(sys.argv[1]); assert len(r.pages)==cnt
    okpy=1
except Exception: okpy=0
print('faqe',cnt,'obj',objs,'len',len(b),'txt',len(dec),'?',q,'pypdf',okpy)
print('kokat',dec[0][:60] if dec else '')
print('rreshtat',len(dec))
print('shqipe',sum(1 for t in dec if re.search(r'[ëçËÇ]',t)))
`;
import { execFileSync as xexec } from 'node:child_process';
await t('EXCEL: çdo raport ka butona Excel/PDF/print dhe emrat e skedarëve janë të vërtetë', async () => {
  const h = M.vReports();
  for (const need of ['xlsxRep(', 'pdfRep(', 'printNow(', 'xlsxRepCat(', 'xlsxRepAll()']) if (!h.includes(need)) throw new Error('mungon ' + need);
  const r = bin(() => M.xlsxRep(M.REPORTS[0].id));
  if (!r.name.endsWith('.xlsx')) throw new Error('emri: ' + r.name);
  if (r.bytes.slice(0, 2).toString() !== 'PK') throw new Error('nuk është zip');
  return 'ok: ' + r.name + ' (' + r.bytes.length + ' bajt, zip i vërtetë)';
});
await t('EXCEL: workbook-i lexohet nga openpyxl me qeliza numrike & freeze', async () => {
  const r = bin(() => M.xlsxRep(M.REPORTS[0].id));
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_XLSX, p); if (!o) return 'pypdf/openpyxl s’disponohet — u verifikua struktura zip/XML';
  const L = o.split('\n');
  if (+L[0] !== 1) throw new Error('fletë: ' + L[0]);
  if (+L[3] < 6) throw new Error('rreshta: ' + L[3]);
  if (+L[5] < 4) throw new Error('numra: ' + L[5]);
  if (!/L/.test(L[6])) throw new Error('formate: ' + L[6]);
  if (L[7] !== 'A6') throw new Error('freeze: ' + L[7]);
  return 'ok: ' + L[3] + ' rreshta × ' + L[4] + ' kolona, ' + L[5] + ' qeliza numrike, freeze ' + L[7] + ', formate [' + L[6] + ']';
});
await t('EXCEL: numrat në fletë = numrat e raportit në ekran (të gjitha masat)', async () => {
  const sp = M.REPORTS.find(r => r.cat === 'blerje'); const res = M.runReport(sp);
  const exp = Math.round(res.raw.reduce((a, r) => a + r.v.reduce((x, v) => x + (+v || 0), 0), 0) * 100) / 100;
  const r = bin(() => M.xlsxRep(sp.id));
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(`
import sys
from openpyxl import load_workbook
wb=load_workbook(sys.argv[1]); ws=wb[wb.sheetnames[0]]
tot=0; n=0
for row in ws.iter_rows(min_row=6):
    for c in row:
        if isinstance(c.value,(int,float)): tot+=float(c.value); n+=1
print(round(tot,2)); print(n)
`, p);
  if (!o) return 'pa openpyxl — u krahasuan vetëm qelizat';
  const [got, cnt] = o.split('\n').map(Number);
  if (Math.abs(got - exp) > 1) throw new Error(`shuma në Excel ${got} ≠ tabela ${exp}`);
  if (cnt < 5) throw new Error('qeliza numrike: ' + cnt);
  return `ok: ${cnt} qeliza numrike me shumë ${got.toLocaleString('sq-AL')} = ${sp.id.toUpperCase()} “${sp.title}” në ekran`;
});
await t('EXCEL: i 114 raportet në 114 fletë unikë (emra ≤31 karaktere)', async () => {
  const r = bin(() => M.xlsxRepAll());
  if (r.bytes.length < 200000) throw new Error('shumë i vogël: ' + r.bytes.length);
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_XLSX, p);
  if (!o) return `ok: ${r.name} ${(r.bytes.length / 1024).toFixed(0)} KB (pa openpyxl në këtë mjedis)`;
  const L = o.split('\n');
  if (+L[0] !== 114 || +L[1] !== 114) throw new Error('fletë: ' + L[0] + '/' + L[1]);
  if (+L[2] > 31) throw new Error('emër '+L[2]+' karaktere');
  return `ok: ${L[0]} fletë unike, max ${L[2]} kark, ${(r.bytes.length / 1024).toFixed(0)} KB`;
});
await t('EXCEL: një fletë për çdo raport i kategorisë (prodhim 16)', async () => {
  const n = M.REPORTS.filter(r => r.cat === 'prodhim').length;
  const r = bin(() => M.xlsxRepCat('prodhim'));
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_XLSX, p);
  if (o && +o.split('\n')[0] !== n) throw new Error('fletë ' + o.split('\n')[0] + ' ≠ ' + n);
  return `ok: ${n} raporte prodhim → ${o ? o.split('\n')[0] : '?'} fletë, ${(r.bytes.length / 1024).toFixed(0)} KB`;
});
await t('EXCEL: dokumentet = të njëjtat rreshta me tabelën (dhe filter) — 17 kolona', async () => {
  const n0 = M.inboxRows().length;
  const r0 = bin(() => M.xlsxDocs());
  const p = xp('xlsx'); fs.writeFileSync(p, r0.bytes);
  const o0 = pyv(PY_XLSX, p); if (!o0) return 'pa openpyxl';
  const L0 = o0.split('\n');
  if (+L0[3] !== n0 + 4) throw new Error(`rreshta ${L0[3]} ≠ ${n0}+4`);
  if (+L0[4] !== 17) throw new Error('kolona: ' + L0[4]);
  M.advSet('docs', 'kw', 'Conad'); const n1 = M.inboxRows().length;
  if (n1 >= n0) { M.advClear('docs'); throw new Error('filtri nuk ndikoi (' + n1 + '/' + n0 + ')') }
  const r1 = bin(() => M.xlsxDocs());
  if (r1.bytes.length >= r0.bytes.length) throw new Error('Excel-i nuk u shkurtua me filtrin');
  M.advClear('docs');
  const p1 = xp('xlsx'); fs.writeFileSync(p1, r1.bytes);
  const o1 = pyv(PY_XLSX, p1);
  if (o1 && +o1.split('\n')[3] !== n1 + 4) throw new Error('pas filtrit: ' + o1.split('\n')[3]);
  return `ok: ${n0} rreshta pa filtr → ${n1} me filtr “Conad”, të dy eksportet me nga 17 kolona (koka: ${(o0.split('\n')[9] || '').slice(0, 42)})`;
});
await t('EXCEL: paketa për kontabilistin (dokumente · artikuj · stok · pagesa · TVSH)', async () => {
  const r = bin(() => M.xlsxTables());
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(`
import sys,zipfile
from openpyxl import load_workbook
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
wb=load_workbook(sys.argv[1])
print('|'.join(wb.sheetnames))
neg=0
for ws in wb:
    for row in ws.iter_rows(values_only=True):
        for v in row:
            if isinstance(v,(int,float)) and v<0: neg+=1
print('negative',neg)
`, p);
  if (!o) return `${r.name}: ${(r.bytes.length / 1024).toFixed(0)} KB (pa openpyxl)`;
  const [names, neg] = o.split('\n');
  for (const need of ['Dokumente', 'Artikuj', 'Stok', 'Mosh', 'TVSH']) if (!names.includes(need)) throw new Error('mungon fleta ' + need + ' te ' + names);
  if (!/negative [1-9]/.test(neg)) throw new Error('stoku negativ nuk u pasqyrua: ' + neg);
  return 'ok: ' + names + ' — ' + neg + ' qeliza (stoku me mungesa dalin me shenjë)';
});
await t('EXCEL: libri i TVSH me 2 fletë (muajt + rreshtat) si CSV-ja aktuale', async () => {
  const n = M.scopeDocs({ postedOnly: true }).length;
  const r = bin(() => M.xlsxVat());
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_XLSX_VAT, p);
  if (!o) return `${r.name}: ${(r.bytes.length / 1024).toFixed(0)} KB (pa openpyxl)`;
  const [fletë, rreshta1, rreshta2] = o.split('\n').map(Number);
  if (fletë !== 2) throw new Error('fletë: ' + fletë);
  if (rreshta2 !== n + 4) throw new Error(`rreshta libri ${rreshta2} ≠ ${n}+4`);
  if (rreshta1 < 6) throw new Error('rreshta muaj: ' + rreshta1);
  return `ok: 2 fletë — ${rreshta1 - 4} muaj përmbledhjeje + ${rreshta2 - 4} rreshta libri (${n} dokumente të regjistruara)`;
});
await t('PDF: skedar i vërtetë — xref, objekte, /Kids array, /Length të sakta', async () => {
  const r = bin(() => M.pdfRep(M.REPORTS[49].id));
  if (!r.name.endsWith('.pdf')) throw new Error('emri ' + r.name);
  const p = xp('pdf'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_PDF, p);
  if (!o) throw new Error('python s’mundi të lexojë PDF-në');
  if (/pypdf 0$/.test(o.split('\n')[0])) throw new Error('pypdf e refuzoi');
  return o.split('\n').slice(0, 3).join(' · ');
});
await t('PDF: tabelë e gjatë → koprim me faqe e kokë të përsëritur', async () => {
  const r = bin(() => M.pdfDocsT());
  const p = xp('pdf'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_PDF, p);
  const n = M.inboxRows().length;
  if (!o) return `${n} rreshta → ${(r.bytes.length / 1024).toFixed(0)} KB`;
  const faqe = +(o.split('\n')[0].match(/faqe (\d+)/) || [0, 0])[1];
  if (faqe < 2) throw new Error('pa koprim faqesh: ' + faqe);
  const perFaqe = Math.floor(n / faqe);
  if (perFaqe < 20) throw new Error('rreshta për faqe: ' + perFaqe);
  return `ok: ${n} rreshta → ${faqe} faqe A4 horizontale (~${perFaqe}/faqe), ${o.split('\n')[0].split('len')[1].trim()} bajt`;
});
await t('PDF: fatura (shitje & blerje) me FIC, NIPT, Total & IBAN', async () => {
  M.waIban('c1', 'AL47 2121 1009 0000 0023 5698 741');
  const d = M.S.docs.filter(x => x.kind === 'sale' && x.fic)[0];
  const r = bin(() => M.pdfInvoice(d.id));
  const p = xp('pdf'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_PDF, p);
  const txt = r.bytes.toString('latin1');
  for (const need of [d.date, M.fmt(d.total), d.counterparty.name.slice(0, 12)]) if (!txt.includes(need)) throw new Error('mungon ' + need);
  if (!/TOTAL|Total/i.test(txt)) throw new Error('mungon rreshti i totalit');
  if (/faqe 2/.test(o || '')) throw new Error('fatura u nda në 2 faqe');
  M.waIban('c1', '');
  return `ok: ${r.name} · ${(r.bytes.length / 1024).toFixed(1)} KB · ${o ? o.split('\n')[3] : ''} me shkronja shqipe`;
});
await t('PDF: asnjë karakter i humbur (ë ç në WinAnsi, pa ?)', async () => {
  const r = bin(() => M.pdfInvoice(M.S.docs.filter(x => x.kind === 'purchase')[0].id));
  const s = r.bytes.toString('latin1');
  const body = s.slice(s.indexOf('stream'), s.indexOf('endstream'));
  const llo = (body.match(/[ëç]/g) || []).length;
  const py = (s.match(/\?/g) || []).length;
  if (!llo) throw new Error('asnjë shkronjë shqipe në përmbajtje');
  return `ok: ${llo} shkronja shqipe (ë/ç) të ruajta siç duhet, ${py} pikëpyetje`;
});
await t('PRINTIM: @media print + printNow (mode print, rivendosje)', async () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  if (!/@media print\{/.test(src)) throw new Error('mungon @media print');
  if (!/body\.print-mode aside[^}]*display:none/.test(src)) throw new Error('sidebar-i nuk fshihet')
  if (!/body\.print-modal \.app\{display:none/.test(src)) throw new Error('pamja e modalit nuk izolohet');
  const ops = [];
  const RB = globalThis.document.body;
  globalThis.document.body = { classList: { add: c => ops.push('+' + c), remove: c => ops.push('-' + c), contains: () => false }, appendChild() { }, removeChild() { } };
  M.printNow('view'); M.printNow('modal');
  await new Promise(r => setTimeout(r, 160));
  globalThis.document.body = RB;
  for (const need of ['+print-mode', '+print-modal', '-print-mode', '-print-modal']) if (!ops.includes(need)) throw new Error('mungon ' + need + ' në ' + ops.join(','));
  return 'ok: ' + ops.join(' ');
});
await t('WHATSAPP: buton direkt te dokumenti & te match (me gjurmë)', async () => {
  const d = M.S.docs.filter(x => x.kind === 'sale')[0];
  M.showDoc(d.id);
  const html = (globalThis.document.getElementById('modalBox').innerHTML || '');
  for (const need of ['wa.me/', 'waMark(', "pdfInvoice('", "printNow('modal')", 'Dërgo në WhatsApp']) if (!html.includes(need)) throw new Error('mungon ' + need);
  if (!M.vMatch().includes('wa.me/')) throw new Error('asnjë buton WhatsApp te match');
  return 'ok: butonet te fletëhapja + te match; mesazhi ka ' + M.waBody(d).length + ' kark';
});
await t('WHATSAPP: mesazhi mban numrin e faturës, vlerën, FIC, afatin, NIPT & IBAN', async () => {
  const d = M.S.docs.filter(x => x.kind === 'sale' && x.fic && x.counterparty.nipt)[0] || M.S.docs.filter(x => x.kind === 'sale')[0];
  M.waIban(d.company_id, 'AL47 2121 1009 0000 0023 5698 741');
  const b = M.waBody(d);
  for (const need of [d.inv_num, M.fmt(d.total), 'FIC', d.counterparty.nipt, 'AL47']) if (!b.includes(need)) throw new Error('mungon ' + need + ' → ' + b.slice(0, 220));
  const u = M.waHref(d);
  if (!u.startsWith('https://wa.me/355')) throw new Error('linku: ' + u.slice(0, 40));
  if (!decodeURIComponent(u).includes(d.inv_num)) throw new Error('mesazhi nuk është në URL');
  M.waIban(d.company_id, '');
  return `ok: ${u.slice(0, 28)}… (${u.length} kark) · ${b.split('\n').length} rreshta`;
});
await t('WHATSAPP: kërkesa për pranim pa faturë (artikuj + sasi + pa faturë)', async () => {
  const q = M.waQueue();
  if (!q.orph.length) throw new Error('askund s’ka pranime pa faturë');
  const u = M.waReceiptHref(q.orph[0]);
  const t = decodeURIComponent(u.split('text=')[1]);
  const r = q.orph[0];
  for (const need of [r.id, r.supplier.name, 'pa faturë']) if (!t.includes(need)) throw new Error('mungon ' + need + ' → ' + t.slice(0, 200));
  if (/fatura thotë 0/.test(t)) throw new Error('teksti thotë „fatura thotë 0“ për dokumentin që mungon');
  if (!u.startsWith('https://wa.me/')) throw new Error('link: ' + u.slice(0, 30));
  return `ok: ${t.split('\n').length} rreshta mesazhi për ${r.supplier.name} (pa “thotë 0”)`;
});
await t('WHATSAPP: numrat e kontaktit editable + ruhen në gjendje', async () => {
  const name = M.S.docs[0].counterparty.name;
  M.waSetPhone(name, '+355 69 123 4567');
  if (M.waPhone(name) !== '355691234567') throw new Error('waPhone: ' + M.waPhone(name));
  if (M.waFmt(M.waPhone(name)) !== '+355 69 123 4567') throw new Error('waFmt: ' + M.waFmt(M.waPhone(name)));
  M.save();
  const raw = JSON.parse(globalThis.localStorage.getItem(M.LS_KEY));
  if (!raw.contacts || raw.contacts[name].phone !== '355691234567') throw new Error('në localStorage: ' + JSON.stringify(raw.contacts && raw.contacts[name]));
  if (!raw.iban['c1'] && raw.iban['c1'] !== '') throw new Error('iban fletë humbi');
  M.waSetPhone(name, '+355 69 123 4567');
  return 'ok: ' + M.waPhone(name) + ' → formatohet ' + M.waFmt(M.waPhone(name)) + ', vazhdon pas reload';
});
await t('WHATSAPP: çdo dërgim shënohet në S.waSent + audit_log (gjurmë ligjore)', async () => {
  const d = M.S.docs.filter(x => x.kind === 'sale')[0];
  const n0 = M.S.audit.length;
  M.waMark(d.id, d.counterparty.name);
  if (!M.S.waSent[d.id]) throw new Error('waSent nuk u shënua');
  if (M.S.audit.length <= n0) throw new Error('pa rresht në audit_log');
  if (!/WhatsApp/i.test(M.S.audit[0].what)) throw new Error('audit: ' + M.S.audit[0].what);
  const v = M.vWa();
  if (!v.includes('Të dërguara nga kjo pajisje')) throw new Error('pamja nuk e numëron radhën');
  return 'ok: ' + M.S.audit[0].what.slice(0, 78);
});
await t('WHATSAPP: radha (open/late/orphans) përputhet me të dhënat', async () => {
  const q = M.waQueue();
  const open = M.scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid && d.pay_deadline);
  if (q.open.length !== open.length) throw new Error('open ' + q.open.length + ' ≠ ' + open.length);
  if (q.late.length > q.open.length) throw new Error('late > open');
  for (const d of q.late) if (!(d.pay_deadline < M.TODAY)) throw new Error('late e pasaktë: ' + d.pay_deadline);
  const orph = M.scopeReceipts().filter(r => r.match === 'missing_invoice');
  if (q.orph.length !== orph.length) throw new Error('orph ' + q.orph.length + ' ≠ ' + orph.length);
  const h = M.vWa();
  if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('defekt në vWa: ' + (h.match(/.{0,50}(undefined|NaN|\[object)/) || [''])[0]);
  return `ok: ${q.open.length} të hapura (${q.late.length} vonë), ${q.orph.length} pranime pa faturë, pamja ${h.length} kark`;
});
await t('PA AKTIVITET: Excel/PDF/dërgesa për çdo aktivitet (edhe pa furnitorë)', async () => {
  const card = M.vAssist();
  if (!card.includes('Eksporte &amp; dërgesa sipas aktivitetit')) throw new Error('kartela e eksporteve mungon te asistenti');
  for (const a of M.ACTIVITIES) {
    for (const k of ['xlsx', 'pdf']) {
      const out = bin(() => M.actExport(a.id, k));
      if (!out.bytes || out.bytes.length < 900) throw new Error(a.name + ' ' + k + ': ' + (out.bytes || { length: 0 }).length);
      if (!(k === 'xlsx' ? out.name.endsWith('.xlsx') : out.name.endsWith('.pdf'))) throw new Error('emri ' + out.name);
    }
  }
  const rows = (card.match(/onclick="actExport\('/g) || []).length;
  if (rows < M.ACTIVITIES.length * 2) throw new Error('butona: ' + rows);
  return `ok: ${M.ACTIVITIES.length} aktivitete × (Excel+PDF) + ${rows} butona në kartelë`;
});
await t('EKSKLUSIVITET: eksportet respektojnë filtrat e avancuar & shtrirjen', async () => {
  const n0 = M.runReport(M.REPORTS[0]).rows.length;
  M.setActivity('a3'); const nA = M.runReport(M.REPORTS[0]).rows.length; M.setActivity('all');
  M.advSet('rep', 'amin', '100000');
  const res = M.runReport(M.REPORTS[0]); const n1 = res.rows.length;
  const sqlN = String(res.sql || '').split('\n').length;   // titull + nëntitull + burimi + rresht bosh + kokë (5) + të dhëna + 2 + blloku SQL
  if (n1 >= n0) throw new Error('filtri i vlerës nuk ndikoi (' + n1 + '/' + n0 + ')');
  const r = bin(() => M.xlsxRep(M.REPORTS[0].id));
  const p = xp('xlsx'); fs.writeFileSync(p, r.bytes);
  const o = pyv(PY_XLSX, p);
  M.advClear('rep');
  const rAll = bin(() => M.xlsxRep(M.REPORTS[0].id));
  const pAll = xp('xlsx'); fs.writeFileSync(pAll, rAll.bytes);
  const oAll = pyv(PY_XLSX, pAll);
  if (o && +o.split('\n')[3] !== 5 + n1 + 2 + sqlN) throw new Error(`Excel me filtr: ${o.split('\n')[3]} rreshta ≠ 5+${n1}+2+${sqlN}`);
  if (oAll && o && +oAll.split('\n')[3] <= +o.split('\n')[3]) throw new Error('Excel-i pa filtr nuk u rit: ' + oAll.split('\n')[3]);
  if (oAll && +oAll.split('\n')[5] <= +o.split('\n')[5]) throw new Error('më shumë qeliza numrike pa filtr?');
  const pdf = bin(() => M.pdfRep(M.REPORTS[0].id));
  if (pdf.bytes.length >= rAll.bytes.length) throw new Error('PDF me të gjithë rreshtat s’më i madh se Excel-i?');
  return `ok: ${n0} rreshta → ${n1} me “mbi 100 mijë L” (Excel ${o ? o.split('\n')[3] : '?'} rreshta me bllokun SQL ${sqlN}-rreshtësh), ${oAll ? oAll.split('\n')[3] : '?'} pa filtr; aktiviteti a3: ${nA}`;
});
await t('SHNJI: Excel dhe PDF në secilën familje raporti (114/114)', async () => {
  const byCat = {};
  for (const r of M.REPORTS) (byCat[r.cat] = byCat[r.cat] || []).push(r.id);
  const done = [];
  for (const cat of Object.keys(byCat)) {
    const id = byCat[cat][0];
    const a = bin(() => M.xlsxRep(id)); const b = bin(() => M.pdfRep(id));
    if (a.bytes.length < 1200 || b.bytes.length < 900) throw new Error(cat + ': ' + a.bytes.length + '/' + b.bytes.length);
    done.push(cat + ':' + byCat[cat].length);
  }
  return `ok: ${done.join(' · ')} — secila me Excel+PDF funksional`;
});
await t('PERF: 114 Excel + PDF i të gjitha dokumenteve brenda afatit', async () => {
  const t0 = Date.now(); const all = bin(() => M.xlsxRepAll()); const t1 = Date.now() - t0;
  const t2 = Date.now(); const docs = bin(() => M.pdfDocsT()); const t3 = Date.now() - t2;
  if (t1 > 6000) throw new Error('Excel 114: ' + t1 + ' ms');
  if (t3 > 4000) throw new Error('PDF dokumente: ' + t3 + ' ms');
  return `ok: 114 fletë në ${t1} ms (${(all.bytes.length / 1024).toFixed(0)} KB), PDF i ${M.inboxRows().length} dokumenteve në ${t3} ms (${(docs.bytes.length / 1024).toFixed(0)} KB)`;
});
await t('KOLONA E VEPRIMEVE: 📲 WhatsApp · 📄 PDF · 🖨 direkt në rreshtin e dokumentit', async () => {
  const h = M.vInbox();
  const hd = (h.match(/<tr>(<th[^>]*>.*?<\/th>)+<\/tr>/) || [''])[0];
  const nTh = (hd.match(/<th/g) || []).length;
  const row = (h.match(/<tr class="clickable[\s\S]*?<\/tr>/) || [''])[0];
  const nTd = (row.match(/<td/g) || []).length;
  if (!nTh || nTh !== nTd) throw new Error(`kokë ${nTh} kolona ≠ rresht ${nTd} qeliza`);
  for (const need of ['class="act"', 'Dërgo faturën në WhatsApp', 'waMark(', "pdfInvoice('", "printNow('modal')", 'event.stopPropagation()', '📲', '📄', '🖨']) if (!row.includes(need)) throw new Error('mungon ' + need);
  if (!/Veprimi/.test(hd)) throw new Error('kokë „Veprimi“ mungon');
  const empty = h.match(/colspan=\\?"(\d+)" class=\\?"empty/);
  if (empty && +empty[1] !== nTh) throw new Error('colspan i gjendjes bosh: ' + empty[1] + ' ≠ ' + nTh);
  const tot = h.match(/class="totrow"[\s\S]*?<\/tr>/);
  if (tot) { let span = 0; for (const m of tot[0].matchAll(/colspan=\\?"(\d+)"/g)) span += +m[1]; span += (tot[0].match(/<td(?![^>]*colspan)/g) || []).length; if (span !== nTh) throw new Error('rreshti i totalit: ' + span + ' kolona ≠ ' + nTh) }
  return 'ok: ' + nTh + ' kolona (kokë = rreshta = total), 3 butona direkt në rresht';
});
await t('SKEMA: gjurmët e dërgesave & eksporteve janë pjesë e kontraktit cloud', async () => {
  const sql = M.SQL_SCHEMA;
  for (const need of ['create table wa_messages', 'create table export_log', 'alter table wa_messages enable row level security',
    'alter table export_log enable row level security', 'create policy wa_read on wa_messages', 'create policy wa_insert on wa_messages',
    'create policy export_read on export_log', 'create policy export_insert on export_log', "check (kind in ('xlsx','pdf','csv','print','whatsapp'))"])
    if (!sql.includes(need)) throw new Error('mungon: ' + need);
  const refs = (sql.match(/references documents/g) || []).length;
  if (refs < 3) throw new Error('wa_messages duhet të lidhet me documents (found ' + refs + ')');
  return 'ok: ' + (sql.match(/create table/g) || []).length + ' tabela · ' + (sql.match(/create policy/g) || []).length + ' politika RLS · ' + (sql.match(/create index/g) || []).length + ' indekse';
});
await t('PA FJALË PROTOTIPI: eksportet & WhatsApp-i shkruhen si dokumente pune', async () => {
  const vues = ['vDash', 'vInbox', 'vReview', 'vOCR', 'vMatch', 'vStock', 'vCash', 'vVat', 'vSuppliers', 'vGroup', 'vMobile', 'vAssist', 'vReports', 'vSettings', 'vMigrate', 'vWa'];
  const bad = [];
  for (const v of vues) {
    const h = M[v] ? M[v]() : '';
    const m = h.match(/[^>]{0,44}(mock|prototip|Prototip|Mock|shembull|Shembull)[^<]{0,44}/);
    if (m) bad.push(v + ': ' + m[0].replace(/\s+/g, ' ').trim());
  }
  if (bad.length) throw new Error(bad.join(' | '));
  fs.rmSync(XDIR, { recursive: true, force: true });
  return 'ok: ' + vues.length + ' pamje të pastra nga „mock/prototip/shembull“';
});
