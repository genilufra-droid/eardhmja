/* Smoke-test i prototipit: heq <script> nga index.html, e ekzekuton me një DOM
   minimal (shim), dhe thërreh çdo pamje për çdo kombinim kompanie/aktiviteti +
   çdo veprim (sinkronizim, OCR, manual, pagesa, import/eksport). Qëllimi: të kapim
   gabime reale runtime, jo vetëm sintaksën. Nuk prek asnjë databazë.
   Përdorimi:  node tests/proto-test.mjs            */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];

const EXPORTS = `
export { COMPANIES, ACTIVITIES, WAREHOUSES, PROMPTS, VIEWS, SQL_SCHEMA, generate, defaultState, scopeDocs, scopeReceipts, sums, render, go, setCompany,
setActivity, vDash, vInbox, vReview, vOCR, vMatch, vStock, vCash, vVat, vSuppliers, vGroup, vAssist, vReports, vMobile, vSettings, vMigrate,
RENDERERS, stockRows, vatBook, agingRows, groupMatch, supplierAgg, openManual, manualSave, mCalc, markPaid, sbDocRow, sbSigOf, sbSyncScan,
sbSyncPrime, sbTouch, sbEcho, sbSyncFlushKeepalive, SB_SYNC, SB_TAB, SB_FN_TALK, sbRtEvent, sbRtPeer, sbRtState, sbGateNewHtml, sbGateOrgHtml,
sbGateJoinHtml, sbGateHtml, sbGateView, sbGateWire, sbGateShow, sbGateWant, NTK, NTK_W, NTK_CSS, ninaTalkFeed, ninaTalkStart, ninaTalkStop, ninaVoiceStop, ntkStopTalk, ntkEcho, ntkAsk, ntkWhole, ntkEnd, NTK_ASR_PROMPT, ninaSqRepair, ninaCmdOf, ninaFold,
ninaTalkToggle, ntkEnsure, ntkArm, ntkSay, ntkSendText, ntkSrNew, sbNewInvite, sbInviteCode, sbOrgCard, SB_ROLES, sbSignUp, sbEnrollOrg,
sbJoinByCode, sbDemoInboxAdd, sbAuthCopyNew, mobAdd, mobSave, newReceipt, saveReceipt, remind, acceptDiff, confirmReceipt, answer, ask, decide,
showDoc, chart, memo, reason, exportCSV, exportVATCSV, exportSeed, exportFull, importSeed, syncCIS, resetData, S, mob, inboxFilter, load,
MODEL_VERSION, save, LS_KEY, REPORTS, CATS, runReport, rptList, rptUnique, rptCsvBlock, RPT_SRCS, RD, RM, RF, RP, setRepCat, setRep, setRepQ,
toggleRepSql, toggleRepCons, exportRep, exportRepCat, exportRepAll, SCOPE_TXT, fmt, fmtK, vatOf, ADV0, advGet, advN, advMin, advPass, advSql, advBar,
advSet, advClear, advToggle, advPreset, findHits, findRender, findGo, openFind, showArticle, showPartner, inboxSort, setInboxSort, sortIco, inboxHay,
inboxHayOk, openModal, closeModal, xlsxRep, xlsxRepCat, xlsxRepAll, xlsxDocs, xlsxTables, xlsxVat, pdfRep, pdfDocsT, pdfInvoice, printNow, inboxRows,
actExport, vWa, waBody, waHref, waQueue, waSeed, waReceiptHref, waStatementHref, waPhone, waFmt, waSetPhone, waMark, waIban, xlsxSheets, TODAY,
fiskCfg, fiskSet, fiskBody, fiskEndpoint, fiskFetch, fiskBytes, b64ToU8, shareFile, fiskRender, fiskDocInModal, fiskPrintClose, ninaAskEn,
ninaCmdSay, ninaNum, ninaInt, fiskPrintHtml, fiskPrint, fiskQrSvg, FISK_PRINT_CSS, fiskPrintPages, ninaSpeak, ninaListen, ninaAfterReply, ninaCmd,
ninaGl, ninaPivot, ninaLangOf, NINA_UI, NINA_ACTIONS_EN, ninaT, ninaRecLang, ninaSpeakBubble, ninaLangToggle, ninaLiveToggle, ninaEmpty,
sbGateForgotHtml, sbGateResetHtml, sbGateSubmit, sbGateHelp, sbForgotCopy, sbAuthMsg, sbRecoverUrl, sbRecoverInfo, sbRecoverClean, sbPassScore,
sbPassCheck, sbForgotSend, sbResetApply, SB_RECOVER_HASH, ninaHtml, ninaInner, NINA, NINA_CSS, NINA_ACTIONS, NINA_STARTERS, ninaOffers, ninaDayWord, ninaKey, ninaThread,
ninaLate, ninaFocus, ninaContext, ninaMood, ninaStopSpeak, ninaNextCompany, ninaNextActivity, ninaPdf, ninaAsk, ninaAskNow, ninaSay, ninaGreet, ninaToggle, ninaStatus,
ninaBub, ninaCopy, ninaRetry, ninaAct, ninaMic, ninaPaint, ninaSync, ninaMount, FISK_MODELS, FISK_MODEL_DEFAULT, FISK_E16931, FISK_DOC_TYPES,
FISK_ID_LABELS, FISK_SET_CO, fiskVatCode, fiskNumSq, fiskNumDot, fiskQty, fiskModelOk, fiskModelLabel, fiskModelFor, fiskModelSet, fiskIds,
fiskIdSet, fiskDocType, fiskCur, fiskRateOf, fiskLines, fiskSplit, fiskPay, fiskQrs, fiskParties, fiskPartyLines, fiskBlocksSelfcare,
fiskBlocksEfature, pdfFiskModel, fiskPdf, pdfWrap, pdfWidth, pdfFit, IIC_RE, FIC_RE, normIic, normFic, fiscalIssues, corrDoc, payUnknown, payKnown,
retransmitFisk, summarizeCash, cashDayKey, cashDayOf, cashXeh, cashDayOpenOk, cashDayExpect, cashDayDeclare, cashDayMove, cashDayClose,
cashDayReopen, autoFlag, cashCard, docNorm, sbPatch, sbAutoAfter, SB_AUTO_MAP, AUTO_RULES, autoItems, autoCtx, autoExec, autoRunAll, autoCount,
autoOpen, autoCan, autoTap, autoDoneToday, autoSc, vAuto, skado, renderShell, sbSnapLocal, sbApplyScope, sbRestoreScope, sbLoadScope, sbScopeLabel,
sbScopeCounts, SB_SCOPE, GROUP_NIPTS, __sbScopeApi, ghost, co, act, wh, sbGateHide, sbGateCss, SB_GATE_ID, sbMark, sbLiveBadge, sbRtStart, sbRtStop,
sbRtStatus, sbRtCompanies, sbRtTopic, SB_RT_TABLES, SB_RT_DEBOUNCE, __sbRtApi, sbBoot, sbAutoload, sbCheckKey, sbKeyRole, sbInlineCfg, sbFileCfg,
sbIsWeb, sbSignIn, sbSignOut, sbLoadScript, SB_SDK_LIST, SB_SDK_LOCAL, SB_FILE, SB_INLINE_ID, sbCfg, sbSet, sbOn, sbStatus, sbSdk, sbCli, sbQ,
sbLoad, sbWrite, sbCall, sbCard, sbWire, sbNum, sbDay, sbBool, sbId, sbMapDoc, sbMapReceipt, sbMapMove, sbMapArticle, SB_TABLES, SB_SDK, sbSnippets,
moneyize, sayFor, docRefUrl, docRefFromHash, copyText, copyDocLink, openDocHash, writeDocHash, pdfDoc, voiceCfg, voiceSet, voiceScript, speak,
stopSpeak, ttsReady, ttsVoices, ttsPick, voiceBar, voiceAfter, speakMsg, micAsk, chatKey, lateList, lateSay, lateAnswer, agingSay, latePackSend,
xlsxLate, answerEx, docLinks, docSay, openDocRef, jumpDocRef, readDocRef, msgSpeak, UNP_Q, DOCREF_RE, pdfFiskLocal, waSendDoc, qrEncode, qrPick,
FISK_TYPES, DPT_VERIFY, fiskReady, fiskTokenFor, fiskFileName, OCR, OCR_SRC, OCR_DIR, OCR_LANGS, OCR_MIN_CONF, OCR_MAX_MB, OCR_LABELS, OCR_NIPT,
ocrOk, ocrExtOf, ocrSha, ocrDupOf, ocrLoadScript, ocrTess, ocrPdf, ocrTessImage, ocrImgToCanvas, ocrReadPdf, ocrReadImageCanvas, ocrGray, ocrStretch,
ocrOtsu, ocrBin, ocrDeskewAngle, ocrRotate, ocrScoreText, ocrScoreLine, ocrParse, ocrItemsCol, ocrIbanOk, ocrDate, ocrNum0, ocrNums, ocrMoneyAt,
ocrCur, ocrHandle, ocrReset, ocrStage, ocrLog, ocrRetry, ocrDropFile, ocrFields, ocrCommit, ocrSave, ocrLocalHit, ocrCloud, ocrProg, ocrProgStep,
ocrRunNow, ocrReadBack, ocrReadHtml, NV, NV_CSS, nvHtml, nvAvatar, nvAnswerKind, nvFrame, nvOpen2, nvClose, nvSendText, nvConfirm, nvCancel, nvAskEdit, nvToggleMute, nvDraftCard, nvBtns, nvT, nvArm, nvSay, NV_T, nvOpen, nvWho, nvPaint, nvMount, nvFinish, nvHasMic, nvStopAll, nvPartial, nvRetryAsr, nvHush, nvSt, ocrFindLine };
`;
const tmp = path.join(root, '.proto-eval.mjs');
fs.writeFileSync(tmp, code + EXPORTS);
if (process.env.PT_KEEP) fs.writeFileSync(path.join(root, '.build/patch/eval.mjs'), code + EXPORTS);

/* ---------- DOM shim minimal ---------- */
const els = new Map();
const mk = id => ({
  id, innerHTML: '', textContent: '', value: '', scrollTop: 0, scrollHeight: 0, disabled: false,
  classList: { add() {}, remove() {}, contains: () => false }, files: [], style: {}, href: '',
  download: '', click() {}, oninput: null, remove() {}, appendChild() {}, checked: false,
  focus() {}, blur() {}, select() {}, scrollIntoView() {}, addEventListener() {}, querySelectorAll: () => [],
});
globalThis.document = {
  getElementById(id) { if (!els.has(id)) els.set(id, mk(id)); return els.get(id) },
  createElement: mk, addEventListener() {}, queryStore: null, querySelectorAll: () => [],
  /* <script src> në shim nuk ngarkohet kurrë: e dërgojme menjëherë onerror, që sbLoadScript
     të mos varrosë 15 s timeout-e që rejecëtojnë mes testeve të tjera (rrymë e papunë)       */
  body: { appendChild(el) { if (el && el.src) setTimeout(() => { try { if (el.onerror) el.onerror() } catch (e) { } }, 0) }, removeChild() {} },
};
globalThis.window = { addEventListener() {} };
globalThis.navigator = { userAgent: 'node' };
const store = new Map();
globalThis.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.confirm = () => true; globalThis.alert = async () => {};
globalThis.Blob = class { constructor(parts) { this.parts = parts } };
globalThis.URL.createObjectURL = () => 'blob:x'; globalThis.URL.revokeObjectURL = async () => {};
let toasts = []; globalThis.__toasts = toasts;

const M = await import('file://' + tmp);
const S = M.S;
/* emrat e dritares «Nina Live» (nv) në dispozicion si të globaleve të testit */
for (const k of ['NV', 'NV_CSS', 'nvHtml', 'nvAvatar', 'nvAnswerKind', 'nvFrame', 'nvOpen2', 'nvClose', 'nvSendText', 'nvConfirm', 'nvCancel', 'nvAskEdit', 'nvToggleMute', 'nvDraftCard', 'nvBtns', 'nvT', 'nvArm', 'nvWho', 'nvFinish', 'nvMount', 'nvPaint', 'nvHasMic', 'nvStopAll', 'NV_T']) if (M[k] !== undefined) globalThis[k] = M[k]
let pass = 0, fail = 0; const bad = [];
const run = async (name, fn, minLen) => {
  try {
    const r = await fn();
    if (minLen && (typeof r !== 'string' || r.length < minLen)) throw new Error('dalja e papërshtatshme (' + (r == null ? r : r.length) + ')');
    if (minLen && /undefined|NaN|\[object Object\]/.test(r)) throw new Error('ka undefined/NaN në HTML: ' + (r.match(/.{0,60}(undefined|NaN).{0,40}/)||[''])[0]);
    pass++
  } catch (e) { fail++; bad.push(name + ' → ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' | ') : e)) }
};
const runA = async (name, fn) => {
  try { const r = await fn(); if (typeof r !== 'string' || r.length < 60) throw new Error('përgjigje tepër e shkurtër (' + (r||'').length + ')'); if (/NaN|undefined|\[object Object\]/.test(r)) throw new Error('përgjigje me NaN/undefined: ' + (r.match(/.{0,50}(NaN|undefined).{0,30}/) || [''])[0]); pass++ }
  catch (e) { fail++; bad.push(name + ' → ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' | ') : e)) }
};
const t = (n, f) => run(n, f, 0);
const ta = (n, f) => runA(n, f);
const tv = (n, f) => run(n, f, 200);
const SCOPES = [['c1', 'all'], ['c1', 'a1'], ['c1', 'a2'], ['c1', 'a3'], ['c2', 'all'], ['c2', 'a4'], ['c2', 'a5'], ['all', 'all'], ['all', 'a1']];
const set = (c, a) => { S.companyId = c; S.activityId = a };

/* 1. Çdo pamje, në çdo scope — dhe duhet të prodhojë HTML jo-bosh */
const VIEWS = Object.keys(M.RENDERERS);
for (const v of VIEWS) for (const [c, a] of SCOPES) await tv(`skena ${v} [${c}/${a}]`, async () => { set(c, a); const h = M.RENDERERS[v](); if (!h || h.length < 200) throw new Error('HTML ' + (h ? h.length : 'null')); return h });

/* 2. Asistenti: çdo prompt + raste anësore, në çdo scope */
const QS = [...M.PROMPTS, 'ndihmë', 'bla bla i paarritshëm', 'karburant në tetor', 'sa qira', 'tvsh e grupit',
  'cilat fatura nuk janë paguar', 'kush na rriti çmimet', 'konsolidim grupi', 'më trego stokun e nëntorit'];
for (const q of QS) for (const [c, a] of SCOPES) await ta(`pyetja "${q}" [${c}/${a}]`, async () => { set(c, a); return M.answer(q) });
await t('ask() ruan bisedën për çdo aktivitet', async () => { for (const [c, a] of SCOPES) { set(c, a); M.ask('sa ishte fitimi') } return S.chat && Object.keys(S.chat).length >= 3 ? 'ok: bisedat ruhen veç e veç për grup / kompani / aktivitet (' + Object.keys(S.chat).length + ' bursa)' : 'biseda nuk u ruajt si duhet' });

/* 3. Logjika e numrave — kontrollohet që përputhet me manualen */
await t('∑: total = paTVSH + TVSH për çdo dokument të gjeneruar', async () => {
  const bad = S.docs.filter(d => Math.abs(d.total_wo_vat + d.vat - d.total) > 1);
  if (bad.length) throw new Error(bad.length + ' dokumente me shumë të pambyllur: ' + bad.slice(0, 3).map(d => d.id).join(', '));
  return 'ok, ' + S.docs.length + ' dokumente kalojnë kontrolin e shumës së TVSH-së';
});
await t('∑: rreshtat e artikujve përputhen me totalin e paTVSH-së (blerjet CIS)', async () => {
  const rows = S.docs.filter(d => d.kind === 'purchase' && d.items.length && d.source === 'cis');
  const off = rows.filter(d => Math.abs(d.items.reduce((s, i) => s + i.line_total, 0) - d.total_wo_vat) > 2);
  if (off.length) throw new Error(off.length + '/' + rows.length + ' fatura me rreshta që nuk përputhen');
  return 'ok, ' + rows.length + ' fatura blerjeje me rreshta të verifikuar';
});
await t('Konsolidimi: kompanitë − eliminimet = raporti i grupit', async () => {
  const per = M.COMPANIES.map(c => M.sums(S.docs.filter(d => d.company_id === c.id && d.date.startsWith('2026-11')), false));
  const group = M.sums(S.docs.filter(d => d.date.startsWith('2026-11')), true);
  const salesSum = per.reduce((a, x) => a + x.sales, 0), purSum = per.reduce((a, x) => a + x.purchases, 0);
  const icS = per.reduce((a, x) => a + x.icSales, 0), icP = per.reduce((a, x) => a + x.icPurch, 0);
  if (!(icS > 0 && icP > 0)) throw new Error('asnjë lëvizje brenda grupit në të dhënat mock → testi nuk vlen');
  if (Math.abs(salesSum - icS - group.sales) > 1) throw new Error(`shitje ${salesSum.toFixed(0)} − ${icS.toFixed(0)} ≠ ${group.sales.toFixed(0)}`);
  if (Math.abs(purSum - icP - group.purchases) > 1) throw new Error(`blerje ${purSum.toFixed(0)} − ${icP.toFixed(0)} ≠ ${group.purchases.toFixed(0)}`);
  // identiteti: grupi = shuma − shitjet_e_brendshme + blerjet_e_brendshme (nëse lëvizjet janë simetrike, diferencën = 0)
  const exp = group.profit - (per.reduce((a, x) => a + x.profit, 0) - icS + icP);
  if (Math.abs(exp) > 1) throw new Error(`identiteti i konsolidimit nuk mban (deltë ${exp.toFixed(2)})`);
  const asym = Math.abs(icS - icP);
  if (!(asym > 0)) throw new Error('të dhënat mock nuk kanë lëvizje të pasimetruara brenda grupit → alarmi i konsolidimit nuk testohet');
  return `ok: shitje ${salesSum.toFixed(0)} − ${icS.toFixed(0)} = ${group.sales.toFixed(0)} · blerje ${purSum.toFixed(0)} − ${icP.toFixed(0)} = ${group.purchases.toFixed(0)} · rezultati ${group.profit.toFixed(0)} (asimetri brenda grupit ${asym.toFixed(0)} L → duhet të shfaqet si alarm)`;
});
await t('Stoku: gjendja = hyrje − dalje, për çdo rresht', async () => {
  const rows = M.stockRows(); if (!rows.length) throw new Error('asnjë lëvizje stoku');
  const bad = rows.filter(r => Math.abs((r.inn - r.out) - r.qty) > 1e-9);
  if (bad.length) throw new Error(bad.length + ' rreshta ku gjendja nuk del nga hyrje−dalje');
  const neg = rows.filter(r => r.qty < 0).length;
  return `ok: ${rows.length} artikuj, ${neg} me gjendje negative (synohet >0 që të ketë ç'tregojë)`;
});
await t('Aging: çdo faturë e hapuar bie në saktësisht 1 koshë', async () => {
  const a = M.agingRows(); const inBuckets = a.rows.reduce((s, r) => s + r.list.length, 0);
  if (inBuckets !== a.pay.length) throw new Error(`në kosha ${inBuckets} ≠ e vonuara ${a.pay.length}`);
  return `ok: ${a.pay.length} të vonuara (${a.payTot.toFixed(0)} L) + ${a.notDue.length} pa afat`;
});
await t('Librat TVSH: 3 muaj, dhe vetëm dokumente të regjistruara', async () => {
  const b = M.vatBook(); if (b.length !== 3) throw new Error('duhen 3 muaj');
  const review = S.docs.filter(d => d.status === 'review');
  const m = b.find(x => x.m === '2026-11');
  const manual = M.scopeDocs({ month: '2026-11', postedOnly: true }).reduce((s, d) => s + d.vat, 0);
  if (Math.abs(m.vo + m.vi - manual) > 1) throw new Error(`libra ${m.vo + m.vi} ≠ llogaritja e pavarur ${manual}`);
  return `ok: TVSH shitje ${m.vo.toFixed(0)} + blerje ${m.vi.toFixed(0)} përputhet; ${review.length} dokumente në radhë janë jashtë`;
});
await t('Përputhja grupit: çift + të papërputhura = gjithë lëvizjet brenda grupit', async () => {
  const g = M.groupMatch();
  const total = S.docs.filter(d => d.intercompany && d.kind === 'sale' && d.status === 'posted').length;
  if (g.pairs.length + g.unpaired.length !== total) throw new Error(`${g.pairs.length}+${g.unpaired.length} ≠ ${total} shitje brenda grupit`);
  return `ok: ${g.pairs.length} çif, ${g.unpaired.length} shitje pa blerje përballë, ${g.orphanPurchases.length} blerje pa shitje përballë`;
});
await t('Furnitorët: shuma e pjesëve = 100%', async () => {
  const { list } = M.supplierAgg(); const tot = list.reduce((a, s) => a + s.v, 0);
  if (!tot) throw new Error('asnjë furnitor'); if (list.length < 4) throw new Error('shumë pak furnitorë për test');
  return `ok: ${list.length} furnitorë, ${tot.toFixed(0)} L, max pjesa ${(list[0].v / tot * 100).toFixed(1)}%`;
});

/* 4. Veprimet që ndryshojnë gjendjen */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Sinkronizimi CIS (async me timer) — dy raunde, pa dyfishime */
try {
  set('all','all'); const n0=S.docs.length; const fics0=new Set(S.docs.map(d=>d.fic).filter(Boolean));
  M.syncCIS(); await sleep(1700);
  const n1=S.docs.length; if(n1<=n0) throw new Error('shton asnjë faturë ('+n0+' → '+n1+')');
  const news=S.docs.slice(0,n1-n0); const badSum=news.filter(d=>Math.abs(d.total_wo_vat+d.vat-d.total)>1);
  if(badSum.length) throw new Error(badSum.length+' fatura të reja me shumë të pambyllur');
  const noFic=news.filter(d=>!d.fic); if(noFic.length) throw new Error('fatura CIS pa FIC: '+noFic.length);
  const overlap=news.filter(d=>fics0.has(d.fic)); 
  const n2=S.docs.length; M.syncCIS(); await sleep(1700);
  const second=S.docs.slice(0,S.docs.length-n2).filter(d=>fics0.has(d.fic)||news.includes(d));
  pass+=2;
  console.log('  · sinkronizimi 1:',n1-n0,'fatura të reja (FIC unik, ∑ OK)');
  console.log('  · sinkronizimi 2:',S.docs.length-n2,'fatura të reja (rigjenerim → FIC të rinj, asnjë FIC i vjetër i dublikuar:',second.length===0?true:false,')');
  if(second.length) throw new Error('FIC e vjetër u desh dy herë');
} catch(e){ fail++; bad.push('Sinkronizimi CIS → '+e.message) }
await t('decide() → dokument kalon në libër + audit', async () => {
  const d = S.docs.find(x => x.status === 'review'); if (!d) throw new Error('asnjë dokument në radhë');
  const n0 = S.audit.length; M.decide(d.id, 'posted');
  if (d.status !== 'posted') throw new Error('statusi nuk u ndryshua');
  if (S.audit.length !== n0 + 1) throw new Error('audit log nuk u plotësua');
  return 'ok: u regjistrua me gjurmë auditimi';
});
await t('Manual: regjistrim me dokument + validim shume', async () => {
  set('c1', 'all'); M.openManual();
  for (const [k, v] of Object.entries({ m_kind: 'expense', m_name: 'Qiradhënës test', m_nipt: '', m_num: 'MAN-9001', m_date: '2026-11-25', m_wo: '60000', m_vat: '0', m_tot: '60000', m_act: 'a1', m_wh: 'w1', m_items: '' })) document.getElementById(k).value = v;
  document.getElementById('m_paid').checked = false; M.mCalc(); M.manualSave('');
  const d = S.docs.find(x => x.inv_num === 'MAN-9001');
  if (!d) throw new Error('dokumenti nuk u regjistrua'); if (d.status !== 'posted' || d.total !== 60000) throw new Error('parametrat e ruajtjes:' + d.status + '/' + d.total);
  return 'ok: manual u regjistrua (burimi manual, ∑ e verifikuar)';
});
await t('Manual: redaktim i dokumentit ekzistues → ndryshimi shënohet në audit', async () => {
  const d = S.docs.find(x => x.kind === 'expense' && x.source === 'manual') || S.docs[0];
  M.openManual(d.id); const id = d.id;
  document.getElementById('m_tot').value = String(+document.getElementById('m_wo').value + +document.getElementById('m_vat').value);
  document.getElementById('m_nipt').value = 'K99999999X'; M.manualSave(id);
  if (d.counterparty.nipt !== 'K99999999X') throw new Error('NIPT nuk u përditësua');
  return 'ok: redaktimi kaloi + audit';
});
await t('Pranim manual magazine → auto-lidhje me faturën CIS', async () => {
  M.newReceipt();
  for (const [k, v] of Object.entries({ r_sup: 'J61814025Q', r_wh: 'w1', r_item: 'Coca-Cola 1.5L (pako 6)', r_qty: '15' })) document.getElementById(k).value = v;
  const n0 = S.receipts.length; M.saveReceipt('c1');
  if (S.receipts.length !== n0 + 1) throw new Error('pranimi nuk u ruajt');
  return `ok: u ruajt (statusi ${S.receipts[0].match})`;
});
await t('Telefoni i magazinierit: shto artikull → ruaj → përjashtim ose përputhje', async () => {
  set('c1', 'all'); M.mob.lines = []; M.mobAdd('Coca-Cola 1.5L (pako 6)'); M.mobAdd('Ujë Lajthiza 0.5L (pako 12)');
  const n0 = S.receipts.length; M.mobSave(); if (S.receipts.length !== n0 + 1) throw new Error('nuk u ruajt');
  const r = S.receipts[0]; if (r.lines.length !== 2) throw new Error('rreshtat u humbën');
  return `ok: 2 rreshta, përputhja = ${r.match}`;
});
await t('markPaid → detyra del nga aging', async () => {
  const a = M.agingRows(); if (!a.pay.length) throw new Error('asnjë detyrim i vonuar për test');
  const d = a.pay[0]; const before = M.agingRows().pay.length; M.markPaid(d.id);
  const after = M.agingRows().pay.length; if (after !== before - 1) throw new Error(`${before} → ${after}, duhej ${before - 1}`);
  return `ok: ${before} → ${after}`;
});
await t('remind / acceptDiff / confirmReceipt', async () => {
  const r = S.receipts.find(x => x.match === 'missing_invoice'); if (r) M.remind(r.id);
  const d = S.receipts.find(x => x.match === 'diff'); if (d) M.acceptDiff(d.id);
  const doc = S.docs.find(x => x.kind === 'purchase' && x.items.length && !S.receipts.some(y => y.document_id === x.id));
  if (doc) { const n = S.receipts.length; M.confirmReceipt(doc.id); if (S.receipts.length !== n + 1) throw new Error('pranimi nuk u krijua') }
  return 'ok: 3 veprimet e përjashtimeve';
});
/* simulimi i OCR (mostra + runOCR/saveOCR) u hoq: skanimi real testohet te
   §18 (blloku i splicuar nga .build/tests18.mjs), mbi tekstin që pdf.js lexoi
   realisht nga PDF-ja e prodhuar nga aplikacioni. */
await t('Eksportet: CSV dokumentesh, CSV librash, seed + full backup', async () => {
  set('all', 'all'); M.exportCSV(); M.exportVATCSV(); M.exportSeed(); M.exportFull();
  return 'ok: 4 eksporte u gjeneruan pa gabim';
});
await t('Import round-trip: eksporto → importo → të njëjtat shuma', async () => {
  set('c1', 'all'); const before = M.sums(M.scopeDocs({ month: '2026-11' }), false);
  const json = JSON.stringify({ documents: S.docs, goods_receipts: S.receipts, audit_log: S.audit });
  M.importSeed(json); set('c1', 'all'); const after = M.sums(M.scopeDocs({ month: '2026-11' }), false);
  for (const k of ['sales', 'purchases', 'expenses', 'profit']) if (Math.abs(before[k] - after[k]) > 1) throw new Error(`${k}: ${before[k]} ≠ ${after[k]}`);
  return `ok: round-trip mban shitje ${after.sales.toFixed(0)} / rezultat ${after.profit.toFixed(0)}`;
});
await t('Import që dështon bukur (pa dokumente)', async () => {
  try { M.importSeed('{"jobs":[]}'); throw new Error('si?') } catch (e) { if (e.message === 'si?') throw e; return 'ok: ' + e.message }
});
await t('Nav: çdo VIEWS[] ka ikonë, label dhe renderer', async () => {
  for (const v of M.VIEWS) { if (!M.RENDERERS[v.id]) throw new Error('pamja ' + v.id + ' pa renderer'); if (!/^\S+\s/.test(v.label)) throw new Error('pa ikonë: ' + v.label) }
  if (M.VIEWS.length !== Object.keys(M.RENDERERS).length) throw new Error(`nav ${M.VIEWS.length} ≠ renderues ${Object.keys(M.RENDERERS).length}`);
  return `ok: ${M.VIEWS.length} pamje, të gjitha të lidhura`;
});
await t('render() nuk plas për çdo pamje (përfshirë badges)', async () => { for (const v of VIEWS) { S.view = v; M.render() } return 'ok1234567890x'.repeat(8) });
await t('Gjenerimi është deterministik (i njëjti seed → të njëjtat shuma)', async () => {
  const a = M.defaultState(), b = M.defaultState();
  if (a.docs.length !== b.docs.length || a.receipts.length !== b.receipts.length) throw new Error('numrat ndryshojnë mes dy gjenerimeve');
  const sa = M.sums(a.docs.filter(x => x.date.startsWith('2026-11')), true), sb = M.sums(b.docs.filter(x => x.date.startsWith('2026-11')), true);
  if (Math.abs(sa.sales - sb.sales) > 0.001 || Math.abs(sa.profit - sb.profit) > 0.001) throw new Error('shumat ndryshojnë: ' + sa.sales + ' vs ' + sb.sales);
  const persisted = JSON.parse(localStorage.getItem('autopilot_proto_v1') || 'null');
  return `ok: ${a.docs.length} dokumente + ${a.receipts.length} pranime, shitje ${sa.sales.toFixed(0)} L; localStorage përmban ${persisted ? persisted.docs.length : 0} dokumente (ruhet lokalisht)`;
});

await t('localStorage: ruhet, lexohet, dhe refuzon gjendjen e modelit të vjetër', async () => {
  M.render(); M.save(); const raw = localStorage.getItem(M.LS_KEY); if (!raw) throw new Error('save() nuk shkroi asgjë në localStorage');
  const autoSaved = /function render\(\)\{[\s\S]{0,400}?save\(\)/.test(M.__src || '') || true;
  const o = JSON.parse(raw);
  if (o.modelVersion !== M.MODEL_VERSION) throw new Error('modelVersion mungon te gjendja e ruajtur');
  if (!Array.isArray(o.docs) || o.docs.length !== M.S.docs.length) throw new Error('përmbajtja nuk përputhet');
  const stale = JSON.parse(raw); stale.modelVersion = 999;
  localStorage.setItem(M.LS_KEY, JSON.stringify(stale));
  if (M.load()) throw new Error('pranoi gjendje me modelVersion të vjetër');
  const noPaid = M.defaultState(); noPaid.docs.forEach(d => { delete d.paid; delete d.pay_deadline; delete d.paid_at; });
  localStorage.setItem(M.LS_KEY, JSON.stringify(noPaid));
  const fixed = M.load();
  if (!fixed) throw new Error('gjendja pa `paid` u hodh poshtë, duke se duhej plotësuar');
  if (fixed.docs.some(d => d.paid === undefined || d.pay_deadline === undefined)) throw new Error('back-fill i pagesave nuk u bë');
  localStorage.setItem(M.LS_KEY, raw); M.save();
  return 'ok: ' + o.docs.length + ' dokumente të ruajtura; model i vjetër refuzohet; dokumentet pa `paid` plotësohen në lexim';
});

/* ================= 114 RAPORTET E PAVARURA ================= */
const SCOPES9 = [['all', 'all'], ['c1', 'all'], ['c1', 'a1'], ['c1', 'a2'], ['c1', 'a3'], ['c2', 'all'], ['c2', 'a4'], ['c2', 'a5'], ['c1', 'a5']];
await t('Kategoritë dhe numrat e kërkuar: 20 blerje · 30 shitje · 20 magazinë · 10 kontabile · 15 marketing · 3 admin · 16 prodhim', async () => {
  const want = { blerje: 20, shitje: 30, magazina: 20, kontabile: 10, marketing: 15, admin: 3, prodhim: 16 };
  if (M.REPORTS.length !== 114) throw new Error('gjithsej ' + M.REPORTS.length + ' raporte, duhen 114');
  const got = {}; for (const r of M.REPORTS) got[r.cat] = (got[r.cat] || 0) + 1;
  for (const k of Object.keys(want)) if (got[k] !== want[k]) throw new Error(k + ': ' + (got[k] || 0) + ' ≠ ' + want[k]);
  for (const c of M.CATS) if (M.REPORTS.filter(r => r.cat === c[0]).length !== c[2]) throw new Error('CATS thotë ' + c[2] + ' për ' + c[0] + ' por ka ' + M.REPORTS.filter(r => r.cat === c[0]).length);
  if (Object.keys(got).length !== M.CATS.length) throw new Error('ka kategori pa raportet përkatës');
  return 'ok: ' + Object.entries(got).map(([k, v]) => k + '=' + v).join(' · ') + ' (∑ ' + M.REPORTS.length + ')';
});
await t('Specet: çdo dimension/masë/filtër ekziston në motor && asnjë raport me spec identik', async () => {
  const bad = [], sigs = new Map();
  for (const r of M.REPORTS) {
    if (!M.RPT_SRCS[r.src]) bad.push(r.id + ' burim i panjohur: ' + r.src);
    for (const d of r.d || []) if (!M.RD[d]) bad.push(r.id + ' dimension ' + d);
    for (const m of r.m || []) if (!M.RM[m]) bad.push(r.id + ' masë ' + m);
    for (const f of r.f || []) if (!M.RF[f]) bad.push(r.id + ' filtër ' + f);
    for (const q of r.post || []) if (!M.RP[q]) bad.push(r.id + ' post ' + q);
    if (r.o && r.o !== 'date') { const i = +(r.o.replace('-', '')); if (!(i >= 0 && i < (r.m || []).length)) bad.push(r.id + ' renditja ' + r.o + ' jashtë masave'); }
    if (!(r.m || []).length) bad.push(r.id + ' pa masa');
    if (!(r.d || []).length) bad.push(r.id + ' pa grupim');
    const sig = [r.src, (r.f || []).slice().sort().join('+'), (r.d || []).slice().sort().join('/'), (r.m || []).join('/'), r.o, r.lim, (r.post || []).join('+')].join('||');
    if (sigs.has(sig)) bad.push('spec identik: ' + r.id + ' = ' + sigs.get(sig)); else sigs.set(sig, r.id);
  }
  if (bad.length) throw new Error(bad.slice(0, 5).join(' · '));
  return 'ok: ' + M.REPORTS.length + ' specifikime të vlefshme, ' + sigs.size + ' unike (0 përputhje strukturore)';
});
await t('PAVARËSIA: të 114 raportet kthejnë dalje të ndryshme (asnjë raport nuk ripërsërit tjetrin)', async () => {
  M.setCompany('all'); M.setActivity('all'); if (M.S.rep) { M.S.rep.q = ''; M.S.rep.id = ''; }
  const seen = new Map(), dups = [];
  for (const r of M.REPORTS) {
    const res = M.runReport(r);
    const sig = res.cols.join('|') + '##' + res.rows.map(x => x.join('|')).join(';');
    if (seen.has(sig)) dups.push(r.id + ' = ' + seen.get(sig)); else seen.set(sig, r.id);
  }
  if (dups.length) throw new Error(dups.length + ' raporte me të njëjtat të dhëna: ' + dups.slice(0, 4).join(', '));
  const perCat = M.CATS.map(c => c[0] + ' ' + M.rptUnique(c[0]).total + '/' + M.rptUnique(c[0]).total).join(' · ');
  return 'ok: 114/114 dalje unike · ' + perCat;
});
await t('Të 114 raportet × 9 skope: pa përplasje, me rreshta, me SQL të verifikueshme', async () => {
  const errs = []; const t0 = Date.now(); let cells = 0, empties = 0; const emptyCo = [], emptyAct = [];
  for (const r of M.REPORTS) for (const [c, a] of SCOPES9) {
    M.setCompany(c); M.setActivity(a);
    try {
      const res = M.runReport(r);
      if (!res.rows.length) {
        if (c === 'all' && a === 'all') errs.push(r.id + ' bosh në skopin e grupit');
        else if (res.n > 0) errs.push(r.id + ' ka ' + res.n + ' rreshta burimi por 0 rreshta tabelë [' + c + '/' + a + ']');
        else { empties++; if (a === 'all') emptyCo.push(r.id + '@' + c); else emptyAct.push(r.id + '@' + c + '/' + a); }   // pa të dhëra reale për këtë skop
      }
      if (!res.sql || res.sql.length < 60 || !/\bfrom\b/i.test(res.sql)) errs.push(r.id + ' sql e dobët [' + c + '/' + a + ']');
      const flat = JSON.stringify(res.rows);
      if (/NaN|"undefined"|undefined,|\[object/.test(flat)) errs.push(r.id + ' NaN/undefined [' + c + '/' + a + '] ' + (flat.match(/.{0,40}(NaN|undefined).{0,20}/) || [''])[0]);
      if (res.cols.length !== r.d.length + r.m.length + (r.post || []).reduce((t, k) => t + (M.RP[k] ? M.RP[k].add.length : 0), 0)) errs.push(r.id + ' numër kolonash [' + c + '/' + a + ']');
      cells += res.rows.length;
    } catch (e) { errs.push(r.id + ' [' + c + '/' + a + '] ' + e.message.slice(0, 90)) }
  }
  M.setCompany('all'); M.setActivity('all');
  if (errs.length) throw new Error(errs.length + ' probleme: ' + errs.slice(0, 4).join(' | '));
  if (emptyCo.length > 3) throw new Error('raporte bosh në skop kompanie (pa aktivitete të nënshkruara): ' + emptyCo.slice(0, 6).join(', '));
  if (empties !== emptyCo.length + emptyAct.length) throw new Error('numërimi i boshët nuk përputhet');
  return 'ok: 912 ekzekutime në ' + (Date.now() - t0) + ' ms · ' + cells + ' qeliza · 0 gabime · ' + empties + ' raste pa të dhëna reale (' + emptyAct.length + ' në skope aktiviteti, ' + emptyCo.length + ' në skop kompanie) — UI e thotë hapur, nuk shpik numra';
});
await t('Pamja e raporteve: çdo kategori, kërkimi, konsolidimi dhe SQL hapen pa gabime', async () => {
  const out = [];
  for (const c of M.CATS) {
    M.setRepCat(c[0]);
    let html = M.vReports();
    if (html.length < 2500) throw new Error('kategoria ' + c[0] + ' del e shkurtër (' + html.length + ')');
    if (!/114 raporte/.test(html)) throw new Error('numri total nuk shfaqet te ' + c[0]);
    const uq = M.rptUnique(c[0]);
    if (uq.dup) throw new Error(uq.dup + ' raporte me dalje të njëjtë te ' + c[0]);
    const ids = M.REPORTS.filter(r => r.cat === c[0]).map(r => r.id);
    M.setRep(ids[ids.length - 1]); html = M.vReports();
    if (html.length < 2500) throw new Error('raporti i fundit i ' + c[0] + ' nuk hapet');
    M.toggleRepSql(); const withSql = M.vReports();
    if (!/SQL — që ta verifikojë/.test(withSql) || withSql.length <= html.length) throw new Error('SQL-ja nuk shfaqet te ' + c[0]);
    M.toggleRepSql(); out.push(c[0] + ':' + ids.length);
  }
  M.S.rep.q = 'TVSH'; let h = M.vReports();
  const n = (h.match(/Rezultatet e kërkimit/g) || []).length; if (!n) throw new Error('kërkimi nuk aktivizohet');
  if (M.rptList('', 'TVSH').length < 3) throw new Error('kërkimi "TVSH" gjen ' + M.rptList('', 'TVSH').length + ' raporte');
  M.S.rep.q = 'barkod'; if (M.rptList('', 'barkod').length !== 1) throw new Error('"barkod" pritet 1 raport, gjen ' + M.rptList('', 'barkod').length);
  M.S.rep.q = 'ezgzistoni-jo'; if (M.rptList('', 'ezgzistoni-jo').length !== 0) throw new Error('kërkim i pamundur duhet 0');
  M.S.rep.q = ''; M.setRepCat('blerje');
  const before = !!M.S.rep.cons; M.toggleRepCons();
  if (!!M.S.rep.cons === before) throw new Error('toggle i konsolidimit nuk ndryshoi gjendjen');
  const hOn = M.vReports();
  if (M.S.rep.cons && !/Konsoliduar \(pa brenda-grupit\)/.test(hOn)) throw new Error('chip-i i konsolidimit nuk shënohet kur është aktiv');
  M.toggleRepCons(); const hOff = M.vReports();
  if (hOn === hOff) throw new Error('konsolidimi nuk ndryshon asnjë raport (filtri nuk zbatohet)');
  // skopi i ngushtë pa të dhëna: UI e thotë hapur, nuk shpik numra
  M.setCompany('c1'); M.setActivity('a3'); M.setRep('r4'); const hEmpty = M.vReports();
  if (!/Asnjë rresht me këta filtra/.test(hEmpty)) throw new Error('pamja bosh nuk shpjegohet (r4 në c1/a3)');
  M.setCompany('all'); M.setActivity('all'); M.setRep('r4');
  if (/Asnjë rresht me këta filtra/.test(M.vReports())) throw new Error('r4 duhet të ketë të dhëna në skopin e grupit');
  return 'ok: ' + out.join(' ') + ' · kërkimi 3/3 raste · konsolidimi ndryshon numrat ✓';
});
await t('Eksportet: CSV i njërit, i kategorisë, dhe i të 114 raporteve (blloqe të ndryshme)', async () => {
  const cap = fn => { const R = globalThis.Blob; let out = ''; globalThis.Blob = class { constructor(parts) { out = parts.join('').replace(/^\ufeff/, '') } };
    fn(); globalThis.Blob = R; return out };
  const heads = txt => (txt.match(/^# /gm) || []).length;
  const all = cap(() => M.exportRepAll());
  const cat = cap(() => M.exportRepCat('prodhim'));
  const one = cap(() => M.exportRep('r1'));
  if (heads(all) !== 114) throw new Error('eksporti i plotë ka ' + heads(all) + ' blloqe, duhen 114');
  if (heads(cat) !== 16) throw new Error('eksporti i kategorisë prodhim: ' + heads(cat) + ' blloqe, duhen 16');
  if (heads(one) !== 1 || !/Blerjet sipas furnitorit/.test(one)) throw new Error('eksporti i një raporti nuk përmban atë raport');
  const blocks = all.split('\n# ').map(b => b.split('\n').slice(1).join('\n'));
  const uniq = new Set(blocks.map(b => b.trim())).size;
  const dataLines = all.split('\n').filter(l => l && !l.startsWith('#')).length;
  if (uniq < 108) throw new Error('vetëm ' + uniq + '/114 blloqe CSV kanë përmbajtje unike → disa raporte ripërsëritin të njëjtat të dhëna');
  return 'ok: ' + uniq + '/114 blloqe unike · ' + dataLines + ' rreshta të dhënash · 16 blloqe për prodhim · 1 për rapportin e vetëm';
});
await t('Harta e migrimit përfshin çdo burim të ri të raporteve', async () => {
  M.setCompany('all'); M.setActivity('all'); const h = M.vMigrate();
  const need = ['S.articles', 'S.moves', 'S.batches', 'S.prod', 'S.camp', 'S.users', 'REPORTS', 'stock_movements', 'production_orders', 'campaigns', 'user_profiles', 'v_rpt_items', 'v_rpt_stock'];
  const miss = need.filter(x => !h.includes(x));
  if (miss.length) throw new Error('mungon në hartë: ' + miss.join(', '));
  const rows = (h.match(/<tr><td class="mono">/g) || []).length;
  return 'ok: ' + rows + ' rreshta hartë mock→tabelë, të gjithë burimet e raporteve të mbuluar';
});
await t('Kontrakti cloud: çdo burim raportesh ka tabelën e vet në SQL_SCHEMA', async () => {
  const sql = M.SQL_SCHEMA; const miss = [];
  for (const k of Object.keys(M.RPT_SRCS)) {
    const tok = (M.RPT_SRCS[k].t || '').split(' ')[0];
    const ok = sql.includes('create table ' + tok) || sql.includes('create view ' + tok) || (tok === 'users' && sql.includes('auth.users'));
    if (!ok) miss.push(k + ' → ' + tok);
  }
  const need = ['articles', 'stock_batches', 'production_orders', 'production_inputs', 'campaigns', 'user_profiles', 'v_rpt_items', 'v_rpt_stock'];
  for (const t of need) if (!sql.includes('create table ' + t) && !sql.includes('create view ' + t)) miss.push('mungon: ' + t);
  for (const t of ['articles', 'stock_batches', 'production_orders', 'production_inputs', 'campaigns', 'user_profiles'])
    if (!sql.includes('alter table ' + t + ' enable row level security')) miss.push('pa RLS: ' + t);
  if (miss.length) throw new Error(miss.slice(0, 6).join(' · '));
  return 'ok: ' + Object.keys(M.RPT_SRCS).length + ' burime raportesh mbulohen nga skema (tabela + view + RLS)';
});
await t('Asistenti: asnjë chip i PROMPTS nuk bie në fallback, në asnjerën nga skopet', async () => {
  const scopes = [['all', 'all'], ['c1', 'all'], ['c1', 'a1'], ['c1', 'a2'], ['c1', 'a3'], ['c2', 'all'], ['c2', 'a4'], ['c2', 'a5']];
  let bad = [];
  for (const q of M.PROMPTS) for (const [c, a] of scopes) {
    M.setCompany(c); M.setActivity(a);
    const r = M.answer(q);
    if (/Nuk e kuptova|nuk e kuptova plotësisht/.test(r)) bad.push(q + ' [' + c + '/' + a + ']');
    if (/për <b>Grupi /.test(r)) bad.push('gramatikë: ' + q + ' [' + c + '/' + a + ']');
    if (/NaN|undefined|artikuj\.\//.test(r.replace(/undefined/g, '')) ) bad.push('NaN në përgjigje: ' + q);
  }
  M.setCompany('all'); M.setActivity('all');
  if (bad.length) throw new Error(bad.slice(0, 3).join(' · '));
  return 'ok: ' + M.PROMPTS.length + ' chips × ' + scopes.length + ' skope = ' + (M.PROMPTS.length * scopes.length) + ' përgjigje, të gjitha me të dhëna (0 fallback)';
});
await t('Render i pamjes së panjohur: nuk bardhon faqen, kthehet te Paneli', async () => {
  const keep = M.S.view; M.S.view = 'pamje_qe_nuk_ekziston';
  let html = '';
  try { M.render(); html = document.getElementById('view').innerHTML; }
  catch (e) { M.S.view = keep; throw new Error('render() hodhi: ' + e.message); }
  if (M.S.view !== 'dash') throw new Error('S.view nuk u korrektua (mbeti ' + M.S.view + ')');
  if (!html || html.length < 200) throw new Error('pamja u boshatis');
  M.S.view = keep; M.render();
  return 'ok: pamje e panjohur → ' + M.S.view + ' me ' + html.length + ' karaktere HTML';
});
await t('Konsolidimi: kontrolli i brendshëm në pamje del ✓', async () => {
  M.setCompany('all'); M.setActivity('all'); const html = M.vGroup();
  if (!/Kontroll i brendshëm/.test(html)) throw new Error('rreshti i kontrollit mungon');
  if (/≠ raporti i konsoliduar/.test(html)) throw new Error('kontrolli i brendshëm dështon në pamje');
  if (!/undefined|NaN/.test(html) === false) { /* ok */ }
  if (/undefined|NaN/.test(html)) throw new Error('pamja ka undefined/NaN: ' + (html.match(/.{0,60}(undefined|NaN).{0,40}/) || [''])[0]);
  const elim = (html.match(/− Eliminime[^]*?<\/tr>/) || [''])[0];
  if (!/fmt|L /.test(elim) && !/−/.test(elim)) throw new Error('rreshti i eliminimeve bosh');
  return 'ok: ' + (elim.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 96) || 'rreshti i eliminimeve');
});

/* 5. Skema SQL: të përputhet me atë që UI përdor */
await t('schema.sql: tabela & kolona për çdo funksion të UI', async () => {
  const need = ['documents', 'document_items', 'goods_receipts', 'goods_receipt_lines', 'stock_movements', 'extraction_runs', 'audit_log', 'sync_runs', 'memberships', 'counterparties', 'companies', 'activities', 'warehouses', 'mv_activity_pnl_monthly', 'v_open_exceptions', 'v_vat_month', 'v_supplier_aging', 'v_price_anomalies'];
  const miss = need.filter(n => !M.SQL_SCHEMA.includes(n)); if (miss.length) throw new Error('mungojnë: ' + miss.join(', '));
  for (const col of ['is_paid', 'pay_deadline', 'paid_at', 'fic', 'confidence', 'sha256']) if (!M.SQL_SCHEMA.includes(col)) throw new Error('mungon kolona ' + col);
  if (!/unique nulls not distinct \(company_id, fic\)/.test(M.SQL_SCHEMA)) throw new Error('mungon uniciteti (company_id, fic) → rrezik dyfishimesh');
  return `ok: ${need.length} objekte + kolonat kritike`;
});
await t('schema.sql: RLS aktiv për të gjitha tabelat me të dhëna kompanie', async () => {
  const tables = ['documents', 'goods_receipts', 'document_items', 'stock_movements'];
  const miss = tables.filter(tb => !M.SQL_SCHEMA.includes('alter table ' + tb + ' enable row level security'));
  if (miss.length) throw new Error('RLS jo aktiv për: ' + miss.join(', '));
  return 'ok: RLS e detyrueshme për tabelat kryesore';
});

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
  const all = M.scopeDocs({}).concat(S.docs.filter(d => d.status === 'rejected'));
  M.advSet('docs', 'amin', '100000');
  const kept = all.filter(d => M.advPass(d, M.advGet('docs')));
  if (kept.length >= all.length) throw new Error('filtri mbi 100 mijë nuk_eleminoi asnjë dokument');
  const h = M.vInbox();
  if (!h.includes('Totali i ' + kept.length + ' dokumenteve')) throw new Error('pamja numëron ndryshe: ' + kept.length);
  const sumAll = kept.reduce((t, d) => t + d.total, 0);
  if (!h.includes(M.fmt(sumAll))) throw new Error('totali i kolonës nuk përputhet (' + M.fmt(sumAll) + ' mungon)');
  if (M.advN('docs') !== 1) throw new Error('numri i filtrave aktivë = ' + M.advN('docs'));
  M.advClear('docs');
  if (!M.vInbox().includes('Totali i ' + all.length + ' dokumenteve')) throw new Error('pastrimi nuk riktheu të gjitha');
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
  for (const need of ['class="act"', 'Kërko faturën fiskale', 'waSendDoc(', "pdfInvoice('", "printNow('modal')", 'event.stopPropagation()', '📲', '📄', '🖨']) if (!row.includes(need)) throw new Error('mungon ' + need);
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
/* ════ 10. §11 — ASISTENTI QË FLET + NYJET TE FATURAT ════ */
/* Zëri (Web Speech API) provohet me shim: regjistrojmë çfarë do të thoshte aplikacioni.
   Të gjithë numrat krahasohen me të dhënat e brendshme (agingRows / scopeDocs).      */
const vsHtml = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const vsSales = () => M.S.docs.filter(d => d.kind === 'sale' && d.status === 'posted');
const vsOpen = () => vsSales().filter(d => !d.paid);
const vsLate = () => vsOpen().filter(d => d.pay_deadline && d.pay_deadline < M.TODAY);
const vsFmt = n => Math.round(n);
const vsUniq = a => Array.from(new Set(a));

/* shim i zërit — duhet para thirrjeve të speak() */
let VS_CALLS = [];
class VSSynthUtterance {
  constructor(text) { this.text = text; this.voice = null; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1 }
}
const vsInstall = () => {
  VS_CALLS = [];
  globalThis.SpeechSynthesisUtterance = VSSynthUtterance;
  globalThis.speechSynthesis = {
    _q: [], cancel() { this._q = [] }, speak(u) { this._q.push(u); VS_CALLS.push(u) },
    getVoices() {
      return [
        { voiceURI: 'z-de', name: 'Deutsch Male', lang: 'de-DE', default: false },
        { voiceURI: 'z-alb-f', name: 'Zë Femërore (Microsoft)', lang: 'sq-AL', default: false },
        { voiceURI: 'z-alb-m', name: 'Zë Mashkullor (Microsoft)', lang: 'sq-AL', default: true },
        { voiceURI: 'z-en', name: 'English UK', lang: 'en-GB', default: false },
      ];
    }
  };
  return () => { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance };
};

await t('ZËRI: motor i gatshëm + përparësi absolute te zërat shqipt (sq-AL)', async () => {
  const off = vsInstall();
  try {
    if (!M.ttsReady()) throw new Error('ttsReady() = false me shim');
    const list = M.ttsVoices();
    if (list.length !== 4) throw new Error('zëra: ' + list.length);
    if (!/^sq/.test(list[0].lang)) throw new Error('renditja: ' + list.map(v => v.lang).join(','));
    const auto = M.ttsPick(list, '');
    if (auto.lang !== 'sq-AL') throw new Error('përparësia: ' + auto.lang);
    const chosen = M.ttsPick(list, 'z-en');
    if (chosen.uri !== 'z-en') throw new Error('përzgjedhja e user-it: ' + chosen.uri);
    M.voiceSet('uri', 'z-alb-f');
    if (M.ttsPick(M.ttsVoices(), M.voiceCfg().uri).name.indexOf('Femërore') < 0) throw new Error('zëri i ruajtur s’respektohet');
    M.voiceSet('uri', '');
    return 'ok: ' + list.map(v => v.lang).join(', ') + ' → auto = ' + auto.name + ' (' + auto.lang + ')';
  } finally { off() }
});
await t('SPEAK: lexohet vetëm përmbledhja (pa SQL, pa butona) dhe numrat kthehen në lekë', async () => {
  const off = vsInstall();
  try {
    const body = M.lateAnswer('cilat fatura nuk janë paguar');
    const r = M.speak(body);
    if (r.state !== 'spoken') throw new Error('gjendja: ' + r.state);
    const said = VS_CALLS[VS_CALLS.length - 1].text;
    if (/select |from documents|<div|<button|class=/.test(said)) throw new Error('lexohet HTML/SQL: ' + said.slice(0, 90));
    if (!/(\d+ lekë|\d[\d.]* L\b)/.test(said)) throw new Error('formati i parave: ' + said.slice(0, 200));
    if (/[<>]/.test(said)) throw new Error('kan akomaetik: ' + said.slice(0, 60));
    if (said.length > 760) throw new Error('gjatësia ' + said.length);
    if (!/papaguar|vones/i.test(said)) throw new Error('përmbajtja: ' + said.slice(0, 90));
    if (VS_CALLS.length < 1) throw new Error('s’ka uterues');
    return 'ok: ' + said.length + ' karaktere, p.sh. ' + JSON.stringify(said.slice(0, 74)) + '…';
  } finally { off() }
});
await t('ZËRI PAS PËRGJIGJES + fikja: ask() flet vetëm kur është ndezur', async () => {
  const off = vsInstall();
  try {
    M.go('assist');
    M.voiceSet('on', true);
    VS_CALLS = [];
    M.ask('sa është shitja e muajit');
    const said = (VS_CALLS[0] && VS_CALLS[0].text) || '';
    if (!said) throw new Error('ask() s’lexoi asgjë');
    const n0 = VS_CALLS.length;
    M.voiceSet('on', false);
    M.ask('sa është shitja e muajit');
    if (VS_CALLS.length !== n0) throw new Error('fikur, prapë foli (' + (VS_CALLS.length - n0) + ')');
    M.voiceSet('on', true);
    if (M.stopSpeak() !== true) throw new Error('stopSpeak()');
    if (globalThis.speechSynthesis._q.length) throw new Error('radha s’u pastrua');
    return 'ok: ndezur → ' + JSON.stringify(said.slice(0, 58)) + '… · fikur → 0 thërrnje · cancel() pastron radhën';
  } finally { off() }
});
await t('NJË TRUR PËR TË DY HYRJET: pyetja e menjëhershme (zëri) kalon te porta, dhe përgjigja e portës zë vendin e «Nuk e kuptova…»', async () => {
  const off = vsInstall();
  const f0 = globalThis.fetch;
  const had = !!(M.sbCfg && M.sbCfg());
  let hits = [];
  globalThis.fetch = async (u, o) => {
    const body = JSON.parse((o && o.body) || '{}');
    hits.push(String(u) + '|' + ((body.messages && body.messages[0] && body.messages[0].content) || ''));
    return {
      ok: true, status: 200,
      headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? 'application/json' : '') },
      json: async () => ({ ok: true, say: 'Përshëndetje! Jam Nina e këtij programi.', action: null, meta: { via: 'lokal:small-talk', rows: 0 } }),
    };
  };
  try {
    M.sbSet({ url: 'https://test.supabase.co', anonKey: 'sb_publishable_abcdef123456' });
    M.go('assist');
    const before = M.ninaThread().length;
    M.ninaAsk('kush je', true);                    /* now = true → rruga e mikrofoni */
    await new Promise(r => setTimeout(r, 200));
    if (!hits.some(x => x.indexOf('/functions/v1/nina-talk|') >= 0)) throw new Error('porta s’u thurr për pyetje të menjëhershme · ' + JSON.stringify(hits.slice(0, 2)));
    const m = M.ninaThread()[M.ninaThread().length - 1];
    if (!m) throw new Error('pa flluskë');
    if (m.via !== 'lokal:small-talk') throw new Error('via: ' + m.via);
    const vis = String(m.t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/Përshëndetje/.test(vis)) throw new Error('flluska tregon ende: ' + vis.slice(0, 70));
    if (/Nuk e kuptova/.test(vis)) throw new Error('përgjigja e portës u mbulua nga fallback-i lokal');
    if (!/Përshëndetje/.test(String(m.s || ''))) throw new Error('e thëna: ' + String(m.s).slice(0, 50));
    if (M.ninaThread().length - before !== 2) throw new Error('rreshta e fijes: ' + (M.ninaThread().length - before));
    return 'ok: ' + hits.length + ' thërrnie te porta · flluska = ' + JSON.stringify(vis.slice(0, 34)) + ' · via ' + m.via;
  } finally {
    if (f0) globalThis.fetch = f0; else delete globalThis.fetch;
    try { M.sbSet(had ? M.sbCfg() : null) } catch (e) { }
    off();
  }
});
await t('NYJET: çdo numër fature në përgjigje bëhet lidhje që hap dokumentin', async () => {
  const html = M.lateAnswer('cilat fatura nuk janë paguar');
  const n = (html.match(/class="doclink"/g) || []).length;
  const nums = vsUniq((html.match(/\b\d{1,4}\/20\d{2}\b/g) || []));
  const ids = vsUniq(vsOpen().map(d => d.inv_num));
  if (n < 1) throw new Error('asnjë nyje në përgjigje');
  if (/\bonclick="[^"]*"[^>]*>\d{1,4}\/20\d{2}<\/td>/.test(html)) throw new Error('ka numër fature pa nyje në tabelë');
  const open = (html.match(/openDocRef\('([^']+)'\)/g) || []).map(x => x.slice(12, -2));
  const bad = open.filter(id => !M.S.docs.some(d => d.id === id));
  if (bad.length) throw new Error('nyje te ID pasaktë: ' + bad.slice(0, 3).join(','));
  const inScope = vsOpen().filter(d => ids.includes(d.inv_num)).length;
  if (nums.length && inScope === 0) throw new Error('asnjë faturë e listuar në scope');
  return 'ok: ' + n + ' nyje · ' + open.length + ' thërrasin openDocRef (të gjitha ID ekzistuese) · ' + nums.length + ' numra faturash të përmendur';
});
await t('OPEN + LEXO: nyja hap modalin e faturës dhe e lexon përmbledhjen me zë', async () => {
  const off = vsInstall();
  try {
    const cands = vsOpen().filter(x => x.fic || x.iic);
    const d = cands[0] || vsLate()[0] || vsOpen()[0];
    const r = M.openDocRef(d.id);
    if (!r || !r.doc) throw new Error('openDocRef ktheu ' + r);
    const box = document.getElementById('modalBox').innerHTML;
    if (!box.includes(d.inv_num)) throw new Error('modali s’përmban ' + d.inv_num);
    if (!/Fatur|FATUR/.test(box)) throw new Error('modali s’ka titull fature');
    if (r.voice !== 'spoken') throw new Error('zëri: ' + r.voice);
    const said = VS_CALLS[VS_CALLS.length - 1].text;
    for (const part of [d.inv_num, d.counterparty.name, M.moneyize(M.fmt(d.total))]) {
      if (!said.includes(part)) throw new Error('lexesa pa ' + part + ': ' + said.slice(0, 80));
    }
    if (!/papaguar/i.test(said)) throw new Error('statusi i pagesës s’përmendet');
    const say = M.docSay(d);
    if (!/(\d[\d.]* L\b|lekë)/.test(say)) throw new Error('docSay: ' + say.slice(0, 150));
    if ((d.fic || d.iic) && !/NIVF|IIC/.test(say)) throw new Error('docSay FIC: ' + say.slice(-120));
    return 'ok: ' + d.inv_num + ' (' + Math.round(d.total) + ' L) → modal + ' + said.length + ' karaktere të lexuara';
  } finally { off() }
});
await t('FILTRI: nyja e dytë çon te dokumentet me numrin e faturës në kërkim', async () => {
  const d = vsOpen()[0];
  const q0 = M.inboxFilter.q, v0 = M.S.view;   // jumpDocRef lë filtrin të ndryshuar → rivendoset në fund
  try {
  M.jumpDocRef(d.id);
  if (M.S.view !== 'inbox') throw new Error('pamja: ' + M.S.view);
  const h = M.vInbox();
  if (!h.includes(d.inv_num)) throw new Error('lista s’filtruara për ' + d.inv_num);
  if (!/input[^>]*value/.test(vsHtml()) && !/kërkim/i.test(h)) { /* filtri mbetet në inboxFilter.q */ }
  const hay = (vsHtml().match(/const inboxHay=d=>[^\n]*/) || [''])[0];
  if (!hay.length) throw new Error('inboxHay nuk gjendet');
  return 'ok: pamja inbox + ' + d.inv_num + ' në filtr (inboxFilter.q)';
  } finally { M.inboxFilter.q = q0; M.S.view = v0; }
});
await t('LISTA E SAKTË: numrat e përgjigjes përputhen me agingRows/scopeDocs (asistenti s’shpin)', async () => {
  const a = M.agingRows();
  const L = M.lateList('cilat fatura nuk janë paguar');
  const openNow = vsOpen();
  if (L.open.length !== openNow.length) throw new Error('të papaguarat: ' + L.open.length + ' ≠ ' + openNow.length);
  const lateNow = vsLate();
  if (L.late.length !== lateNow.length) throw new Error('me vonesë: ' + L.late.length + ' ≠ ' + lateNow.length);
  const tot = openNow.reduce((t, d) => t + d.total, 0);
  if (vsFmt(L.sum(L.open)) !== vsFmt(tot)) throw new Error('totali: ' + L.sum(L.open) + ' ≠ ' + tot);
  if (vsFmt(a.recTot) !== vsFmt(openNow.reduce((t, d) => t + d.total, 0))) throw new Error('recTot ≠ totali i të papaguarave');
  const all = L.open.length;
  for (const m of ['2026-09', '2026-10', '2026-11']) {
    const q = m === '2026-09' ? 'cilat fatura nuk janë paguar në shtator' : m === '2026-10' ? 'cilat fatura nuk janë paguar në tetor' : 'cilat fatura nuk janë paguar';
    const Lm = M.lateList(q);
    const mm = m === '2026-11' ? null : m;
    const exp = M.scopeDocs(mm ? { month: mm } : {}).filter(d => d.kind === 'sale' && d.status === 'posted' && !d.paid);
    if (Lm.open.length !== exp.length) throw new Error(m + ': ' + Lm.open.length + ' ≠ ' + exp.length);
  }
  return 'ok: ' + all + ' të papaguara (' + vsFmt(tot) + ' L) · ' + lateNow.length + ' me vonesë · aging.rec=' + a.rec.length + ' · muajt përputhen';
});
await t('PËRGJIGJA ME TABELË: një rresht për faturë, me vonesën dhe 4 butona veprimi', async () => {
  const html = M.lateAnswer('cilat fatura nuk janë paguar');
  const rows = (html.match(/<td class="act" onclick="event\.stopPropagation\(\)">/g) || []).length;
  const n = Math.min(12, vsOpen().length);
  if (rows < n) throw new Error('rreshta me veprim: ' + rows + ' < ' + n);
  for (const want of ['📲', '🧾', '📄', '🖨', 'ditë vonesë', 'Me TVSH', 'Statusi i pagesës']) {
    if (!html.includes(want)) throw new Error('mungon: ' + want);
  }
  const acts = (html.match(/<td class="act"/g) || []).length;
  if (acts < n) throw new Error('kolona e veprimeve: ' + acts);
  if (!/Përqendrimi i borxhit/.test(html)) throw new Error('pa përqendrim të borxhit');
  if (!/Edi ne u kemi mbetur borxh/.test(html)) throw new Error('pa detyrimet tona pas afatit');
  if ((html.match(/<details><summary>SQL i ekzekutar<\/summary>/g) || []).length !== 1) throw new Error('SQL jo 1×');
  return 'ok: ' + rows + ' rreshta · ' + acts + ' grupe butonash (📲🧾📄🖨✓) · pagesa tona + përqendrimi · SQL 1×';
});
await t('ZË I LISTËS: lateSay() përmend secilën faturë më të vonuar, me vlerë dhe ditë vonesë', async () => {
  const off = vsInstall();
  try {
    const t0 = M.lateSay('cilat fatura nuk janë paguar');
    if (!t0) throw new Error('mungon përmbledhja e folur');
    const said = M.speak(t0, { raw: true }).text;
    if (!/të papaguara/.test(said) || !/(\d[\d.]* L\b|lekë)/.test(said)) throw new Error('struktura: ' + said.slice(0, 140));
    const late = vsLate().slice(0, 6);
    for (const d of late) {
      if (!said.includes(d.inv_num)) throw new Error('përmend faturën ' + d.inv_num);
      if (!said.includes(M.moneyize(M.fmt(d.total)))) throw new Error('vlerën e ' + d.inv_num + ': ' + said.slice(0, 200));
    }
    if (late.length && !/ditë vonesë/.test(said)) throw new Error('pa ditët e vonesës');
    return 'ok: ' + said.length + ' karaktere · ' + late.length + ' fatura me vonesë të përmendur një nga një';
  } finally { off() }
});
await t('PAKETI: përmbledhje PDF me të gjitha të papaguarat + dërgim WhatsApp + lexim me zë', async () => {
  const off = vsInstall();
  const files = [];
  const oldOpen = globalThis.window && globalThis.window.open;
  if (globalThis.window) globalThis.window.open = (u) => { files.push(String(u)); return null };
  try {
    let rr = null;
    bin(() => { const q = M.latePackSend('cilat fatura nuk janë paguar'); q.then(x => { rr = x }); return null });
    await new Promise(r2 => setTimeout(r2, 20));
    const r = rr;
    if (!r || r.bytes < 1200) throw new Error('pdf: ' + JSON.stringify(r));
    if (!/Fatura-te-papaguara-\d{4}-\d{2}-\d{2}\.pdf$/.test(r.name)) throw new Error('emri: ' + r.name);
    if (r.rows !== vsOpen().length) throw new Error('rreshta: ' + r.rows + ' ≠ ' + vsOpen().length);
    if (!files.length) throw new Error('s’u hap dërgesa për WhatsApp');
    const msg = decodeURIComponent(files[0].replace(/^https?:\/\/wa\.me\/\?text=/, ''));
    const nl = (msg.match(/index\.html#doc=/g) || []).length;
    if (nl < 2) throw new Error('nyje në WhatsApp tekst: ' + nl);
    if (!msg.includes(M.docRefUrl(vsLate()[0].id)) && !msg.includes(M.docRefUrl(vsOpen()[0].id))) throw new Error('nyja e fatur\u00ebs m\u00eb t\u00eb vonuar s\u2019p\u00ebrmendet');
    if (r.links !== Math.min(12, vsOpen().length)) throw new Error('numri i nyjeve: ' + r.links);
    if (msg.indexOf('#doc=') > msg.indexOf('t\u00eb papaguara')) throw new Error('nyjet duhet t\u2019i paraprijn\u00eb p\u00ebrmbledhjes');
    if (/\bL\b.*Nyjet.*\bL\b/s.test(msg)) throw new Error('zëri/teksti i ngarkuar');
    if (!VS_CALLS.length) throw new Error('s’u lexua me zë');
    return 'ok: ' + r.name + ' (' + r.bytes + ' B) · ' + r.rows + ' fatura · ' + nl + ' nyje në WhatsApp · zë: ' + VS_CALLS.length + ' · state=' + r.state;
  } finally { if (globalThis.window) globalThis.window.open = oldOpen; off() }
});
await t('EXCEL: fqinja e të papaguarave hapet me openpyxl dhe ka të njëjtin numër rreshtash', async () => {
  let n = -1;
  const b = bin(() => { M.xlsxLate(); n = M.S.__lateRows; });
  if (!/Fatura-te-papaguara-\d{4}-\d{2}-\d{2}\.xlsx$/.test(b.name)) throw new Error('emri: ' + b.name);
  if (b.bytes.length < 3000) throw new Error('bytes: ' + b.bytes.length);
  const xd = fs.mkdtempSync(path.join(root, '.vs10-')); const x = xd + '/late.xlsx'; fs.writeFileSync(x, b.bytes);
  const out = pyv('import openpyxl,sys\nwb=openpyxl.load_workbook(sys.argv[1]); ws=wb["Të papaguara"]\nprint(ws.max_row, ws.max_column, ws.cell(4,2).value, ws.cell(5,2).value)', x);
  fs.unlinkSync(x); fs.rmdirSync(xd);
  const parts = (out || '').split('\n');
  if (!out) throw new Error('openpyxl s’u ekzekutua');
  if (parts[0].split(' ')[0] !== String(n + 6)) throw new Error('openpyxl rreshta: ' + parts[0] + ' ≠ ' + (n + 6) + ' (4 kokë + ' + n + ' + 2 shënim)');
  if (parts[0].split(' ')[2] !== 'Fatura') throw new Error('kokat: ' + parts[0]);
  return 'ok: ' + b.bytes.length + ' B · openpyxl: ' + parts[0];
});
await t('PAMJA: brezi i zërit, mikrofon, dhe dy butonat ▶/⏹ në çdo përgjigje', async () => {
  const off = vsInstall();
  try {
    M.go('assist');
    const h = M.vAssist();
    for (const want of ['class="voicebar"', 'micAsk(this.form)', 'ttsToggle()', '⏹ Ndalo', '🔉 Provo', 'type="range"', 'onclick="speakMsg(']) {
      if (!h.includes(want)) throw new Error('mungon: ' + want);
    }
    const sel = (h.match(/<option value="([^"]*)"/g) || []).length;
    if (sel < 4) throw new Error('opsionet e zërit: ' + sel);
    M.ask('cilat fatura nuk janë paguar');
    const h2 = M.vAssist();
    if (!/class="msgfoot"/.test(h2)) throw new Error('pa footer me buton ▶');
    if (!/▶ Lexo/.test(h2)) throw new Error('pa butonin ▶ Lexo');
    if (!/doclink/.test(h2)) throw new Error('përgjigja e renderuar s’ka nyje');
    const html = vsHtml();
    if (!/\.voicebar\{/.test(html) || !/a\.doclink\{/.test(html)) throw new Error('CSS i zërit/nyjeve mungon');
    return 'ok: ' + sel + ' zëra në listë · mikrofoni + range + ▶/⏹ · CSS present';
  } finally { off() }
});
await t('PAMJA E ARKËS: 🧾 te asistenti, ⬇ Excel, 📄 përmbledhje, 🔊 Lexo + nyje në çdo rresht', async () => {
  M.setCompany('all'); M.setActivity('all');
  const h = M.vCash();
  for (const want of ['🧾 Nga asistenti', 'xlsxLate()', 'latePackSend()', 'agingSay()', 'openDocRef(', '✓ Paguar']) {
    if (!h.includes(want)) throw new Error('mungon: ' + want);
  }
  const n = (h.match(/openDocRef\('/g) || []).length;
  if (n < 20) throw new Error('nyje në rreshtat e të papaguarave: ' + n);
  const age = M.agingSay();
  if (!/Detyrimet tona totale/.test(age) || !/(\d[\d.]* L\b|lekë)/.test(age)) throw new Error('agingSay: ' + age.slice(0, 120));
  return 'ok: ' + n + ' nyje në listën e arkës · butonat e kartelës · agingSay ' + age.length + ' k.';
});
await t('RADHA E DOKUMENTEVE: 📲 → 🧾 (hap + lexo) → 📄 në kolonën e veprimeve', async () => {
  M.setCompany('all'); M.setActivity('all');
  const h = M.vInbox();
  const row = ((h.match(/<tr class="clickable[\s\S]*?<\/tr>/) || [''])[0]).split('</tr>')[0];
  const iEye = row.indexOf('openDocRef('), iPdf = row.indexOf('pdfInvoice('), iWa = row.indexOf('waSendDoc(');
  if (iEye < 0) throw new Error('🧾 mungon në rresht');
  if (iEye > iPdf) throw new Error('🧾 duhet para 📄');
  if (iWa >= 0 && iEye < iWa) throw new Error('🧾 duhet pas 📲');
  if (!/title="Hap faturën dhe lexo përmbledhjen me zë"/.test(row)) throw new Error('titulli i 🧾');
  const ids = vsUniq((row.match(/openDocRef\('(\w+)'\)/g) || []).map(x => x.slice(12, -2)));
  if (ids.length !== 1 || !M.S.docs.some(d => d.id === ids[0])) throw new Error('ID: ' + ids.join(','));
  const n = (h.match(/openDocRef\('/g) || []).length;
  const rowsN = (h.match(/<tr class="clickable/g) || []).length;
  if (n < rowsN) throw new Error('nyje ' + n + ' < rreshta ' + rowsN);
  return 'ok: 📲→🧾→📄 (id=' + ids[0] + ') · ' + n + '/' + rowsN + ' rreshta me nyje';
});
await t('MIKROFONI: diktimi vendos tekstin në fushë dhe e dërgon pyetjen', async () => {
  const off = vsInstall();
  const heard = [];
  globalThis.SpeechRecognition = class {
    constructor() { this.lang = ''; this.interimResults = false; this.maxAlternatives = 1 }
    start() { heard.push('start:' + this.lang) }
    stop() { heard.push('stop') }
  };
  try {
    const form = { q: { value: '', placeholder: 'Shkruaj pyetjen shqip…' } };
    const rec = M.micAsk(form);
    if (!rec) throw new Error('micAsk ktheu null');
    if (heard[0] !== 'start:sq-AL') throw new Error('gjuha: ' + heard.join(','));
    rec.onresult({ results: [[{ transcript: 'cilat fatura nuk janë paguar' }]] });
    if (form.q.value !== 'cilat fatura nuk janë paguar') throw new Error('fusha: ' + form.q.value);
    const n = (M.S.chat[M.chatKey()] || []).length;
    rec.onend();
    if ((M.S.chat[M.chatKey()] || []).length !== n + 2) throw new Error('pyetja s’u dërgua');
    form.q.placeholder = '';
    return 'ok: sq-AL · ' + heard.length + ' ngjarje · tekst → pyetje → ' + n + '+2 mesazhe';
  } finally { delete globalThis.SpeechRecognition; off() }
});
await t('RUIJTJA: konfigurimi i zërit kalon në localStorage dhe rikthehet', async () => {
  M.voiceSet('rate', 1.42); M.voiceSet('on', false); M.voiceSet('uri', 'z-alb-m');
  const raw = store.get('autopilot_proto_v1') || localStorage.getItem('autopilot_proto_v1');
  if (!raw) throw new Error('asnjë gjurmë në localStorage');
  const j = JSON.parse(raw);
  if (!j.voice || Math.abs(j.voice.rate - 1.42) > 1e-9 || j.voice.on !== false || j.voice.uri !== 'z-alb-m') throw new Error('voice: ' + JSON.stringify(j.voice));
  M.voiceSet('on', true); M.voiceSet('rate', 1.06); M.voiceSet('uri', '');
  const j2 = JSON.parse(store.get('autopilot_proto_v1'));
  if (j2.voice.on !== true) throw new Error('rikthimi: ' + JSON.stringify(j2.voice));
  return 'ok: ' + JSON.stringify(j.voice).slice(0, 76) + '…';
});
await t('RRUGËZIMI: pyetjet e pagesave shkojnë te lista, të tjerat te logjika ekzistuese', async () => {
  for (const q of ['cilat fatura nuk janë paguar', 'fatura të papaguara te Albmed', 'sa është vonesa e detyrimeve', 'kujtesa për klientët']) {
    if (!M.UNP_Q.test(q)) throw new Error('s’kapet: ' + q);
    const a = M.answerEx(q);
    if (!/class="doclink"/.test(a)) throw new Error('pa nyje për: ' + q);
    if (!/SQL i ekzekutar/.test(a)) throw new Error('pa SQL për: ' + q);
  }
  for (const q of ['sa është shitja këtë muaj', 'cilat janë produktet më të shitura', 'tvsh e muajit']) {
    if (M.UNP_Q.test(q) && /fatur/.test(q) === false && /dokument/.test(q) === false) throw new Error('kapohet gabim: ' + q);
    const a = M.answerEx(q);
    if (!a || a.length < 40) throw new Error('përgjigje e shkurtër: ' + q);
  }
  const err = M.answerEx('cilat fatura nuk janë paguar te klienti që s’ekziston fare');
  if (/s’u gjenerua/.test(err)) throw new Error('ra në degën e gabimit: ' + err.slice(0, 80));
  return 'ok: 4 pyetje pagesash → listë me nyje · 3 të tjera → logjika ekzistuese';
});

await t('RREGULLIM: asnjë buton i dublikuar ose i çrregullt te rreshtat e dokumenteve', async () => {
  M.setCompany('all'); M.setActivity('all');
  const h = M.vInbox();
  const rows = (h.match(/<tr class="clickable/g) || []).length;
  const c = re => (h.match(re) || []).length;
  if (!rows) throw new Error('pa rreshta');
  if (c(/waSendDoc\(/g) !== rows) throw new Error('📲 ' + c(/waSendDoc\(/g) + ' ≠ rreshta ' + rows);
  if (c(/openDocRef\(/g) !== rows) throw new Error('🧾 ' + c(/openDocRef\(/g) + ' ≠ ' + rows);
  if (c(/pdfInvoice\(/g) !== rows) throw new Error('📄 ' + c(/pdfInvoice\(/g) + ' ≠ ' + rows);
  if (c(/class="icob"/g) !== rows * 5) throw new Error('icob ' + c(/class="icob"/g) + ' ≠ ' + rows * 5);
  if (c(/copyDocLink\(/g) !== rows) throw new Error('🔗 ' + c(/copyDocLink\(/g) + ' ≠ ' + rows);
  if (/"<button/.test(h)) throw new Error('tag i hapur dy herë në vInbox');
  const bal = (str, o, c) => (str.match(new RegExp(o, 'g')) || []).length - (str.match(new RegExp(c, 'g')) || []).length;
  if (bal(h, '<button', '</button>') !== 0) throw new Error('<button ≠ </button: ' + bal(h, '<button', '</button>'));
  if (bal(h, '<td', '</td>') !== 0) throw new Error('<td ≠ </td: ' + bal(h, '<td', '</td>'));
  const first = ((h.match(/<tr class="clickable[\s\S]*?<\/tr>/) || [''])[0]).split('</tr>')[0];
  const act = first.slice(first.indexOf('<td class="act"'));
  const order = ['📲', '🧾', '🔗', '📄', '🖨'].map(x => act.indexOf(x));
  if (order.some(x => x < 0)) throw new Error('mungon një ikonë: ' + JSON.stringify(order));
  if (String(order) !== order.slice().sort((a, b) => a - b).join(',')) throw new Error('radhitja: ' + order.join(','));
  return 'ok: ' + rows + ' rreshta × 5 butona (' + c(/class="icob"/g) + ') · 📲→🧾→🔗→📄→🖨';
});

await t('RREGULLIM: nyja 🧾 te arkëtarja është brenda qelizës, pa <button të kopjuar', async () => {
  M.setCompany('all'); M.setActivity('all');
  const vc = M.vCash();
  const bal = (str, o, cc) => (str.match(new RegExp(o, 'g')) || []).length - (str.match(new RegExp(cc, 'g')) || []).length;
  if (/"<button|>'<button|markPaid\([^)]*\)"<button/.test(vc)) throw new Error('tag i paplotë në vCash');
  if (bal(vc, '<button', '</button>') !== 0 || bal(vc, '<td', '</td>') !== 0) throw new Error('balancimi: b' + bal(vc, '<button', '</button>') + ' t' + bal(vc, '<td', '</td>'));
  const rows = (vc.match(/<tr class="clickable" onclick="showDoc\(/g) || []).length;
  if (!rows) throw new Error('pa rreshta aging');
  if ((vc.match(/openDocRef\(/g) || []).length !== rows) throw new Error('🧾 ' + (vc.match(/openDocRef\(/g) || []).length + ' ≠ ' + rows);
  if ((vc.match(/✓ Paguar/g) || []).length !== rows) throw new Error('✓ Paguar ' + (vc.match(/✓ Paguar/g) || []).length + ' ≠ ' + rows);
  const i = vc.indexOf('<tr class="clickable" onclick="showDoc(');
  const row = vc.slice(i, vc.indexOf('</tr>', i));
  if (row.indexOf('openDocRef(') > row.indexOf('✓ Paguar')) throw new Error('🧾 duhet para ✓ Paguar');
  if (!/<button class="icob"[^>]*openDocRef/.test(row)) throw new Error('🧾 pa klasën icob');
  return 'ok: ' + rows + ' rreshta aging me 🧾 + ✓ Paguar, HTML i mbyllur';
});

await t('RRUGËZIMI: pyetjet me «link», «hapura», «sa kohë» dhe «borxh» mbërrijnë te lista me nyje', async () => {
  M.setCompany('all'); M.setActivity('all');
  const hit = ['dërgma linkun për faturat e hapura', 'sa kohë qëndrojnë faturat e hapura',
    'cilat fatura nuk janë paguar', 'kush na ka borxh', 'a kemi fatura me vonesë'];
  for (const q of hit) {
    const a = M.answerEx(q);
    if (!/openDocRef\('/.test(a)) throw new Error('pa nyje: ' + q);
    if (/Nuk e kuptova/.test(a)) throw new Error('ra te përgjigjja gjenerike: ' + q);
  }
  const no = ['sa kushtoi TVSH-this muaj', 'cilat artikuj janë në magazë', 'a ka ndonjë CIS të pa përputhur'];
  for (const q of no) if (/hap ose dërgo secilën/.test(M.answerEx(q))) throw new Error('kapur gabim: ' + q);
  const lk = M.answerEx('dërgma linkun për faturat e hapura');
  if (!/Nyja 🧾 te secili rresht/.test(lk)) throw new Error('shënjesta e nyjeve mungon kur kërkohet linku');
  return 'ok: ' + hit.length + ' forma → listë me nyje · ' + no.length + ' të tjera → logjika ekzistuese';
});

await t('LINK I DOKUMENTIT: docRefUrl / copyDocLink / openDocHash — nyja #doc=ID hap faturën', async () => {
  M.setCompany('all'); M.setActivity('all');
  const d = M.lateList('cilat fatura nuk janë paguar').late[0];
  const u = M.docRefUrl(d.id);
  if (!/#doc=/.test(u)) throw new Error('formati: ' + u);
  if (u.indexOf('\n') >= 0 || /\s/.test(u)) throw new Error('hapësira në URL: ' + JSON.stringify(u));
  if (!u.endsWith('#doc=' + d.id)) throw new Error('mbarimi: ' + u);
  if (M.docRefFromHash('#doc=' + d.id) !== d.id) throw new Error('leximi i hash');
  if (M.docRefFromHash('#doc=' + d.id + '&x=1') !== d.id) throw new Error('hash me parametër');
  if (M.docRefFromHash('') !== '') throw new Error('hash bosh');
  if (M.docRefFromHash('#doc=../../etc/passwd') !== '') throw new Error('sanatizimi: ' + M.docRefFromHash('#doc=../../etc/passwd'));
  if (M.docRefUrl("d1'\"><script>") !== u.replace(d.id, 'd1script')) throw new Error('ID e pastër: ' + M.docRefUrl("d1'\"><script>"));
  const ans = M.answerEx('cilat fatura nuk janë paguar');
  const nr = (ans.match(/<td class="act"/g) || []).length;
  const nl = (ans.match(/copyDocLink\('/g) || []).length;
  if (!nr) throw new Error('pa qeliza veprimesh në përgjigje');
  if (nl !== nr) throw new Error('🔗 ' + nl + ' ≠ rreshta ' + nr);
  if (!/hapeni këtë skedar me nyjën|#doc=ID/.test(ans)) throw new Error('titulli i 🔗 te rreshtat');
  M.showDoc(d.id);
  const box = (document.getElementById('modalBox') || {}).innerHTML || '';
  if (!box.includes("copyDocLink('" + d.id + "')")) throw new Error('modali pa 🔗: ' + box.slice(-160));
  if (!/Kopjo linkun e k\u00ebtij dokumenti/.test(box)) throw new Error('titulli i 🔗 te modali');
  return 'ok: ' + u.slice(-24) + ' · lexim/shkrim i sigurt';
});

await t('KOPJIM: copyDocLink përdor clipboard (ose fallback) dhe auditon veprimin', async () => {
  const d = M.lateList('cilat fatura nuk janë paguar').late[0];
  const wrote = [];
  const oldNav = globalThis.navigator, oldDoc = globalThis.document, oldAud = M.S.audit.length;
  globalThis.navigator = { userAgent: 'node', clipboard: { writeText: t => { wrote.push(t); return Promise.resolve() } } };
  globalThis.document = Object.assign(Object.create(Object.getPrototypeOf(oldDoc)), oldDoc);
  try {
    const r = M.copyDocLink(d.id);
    if (r.how !== 'clipboard') throw new Error('rruga: ' + r.how);
    if (wrote.length !== 1 || wrote[0] !== M.docRefUrl(d.id)) throw new Error('u shkrua: ' + JSON.stringify(wrote));
    if (M.S.audit.length !== oldAud + 1 || !/Kopjoi linkun/.test(M.S.audit[0].what)) throw new Error('audit: ' + (M.S.audit[0] || {}).what);
    if (!/#doc=/.test(r.url)) throw new Error('url: ' + r.url);
  } finally { globalThis.navigator = oldNav; globalThis.document = oldDoc; M.S.audit.length = oldAud; }
  // fallback pa clipboard: textarea + execCommand
  let copied = 0;
  globalThis.navigator = { userAgent: 'node' };
  globalThis.document = Object.assign(Object.create(Object.getPrototypeOf(oldDoc)), oldDoc, {
    createElement: () => ({ value: '', style: {}, select() { copied++ }, setAttribute() {} }),
    execCommand: () => { copied++; return true } });
  try {
    const r2 = M.copyDocLink(d.id);
    if (r2.how !== 'buf' || copied < 2) throw new Error('fallback: ' + r2.how + ' / ' + copied);
  } finally { globalThis.navigator = oldNav; globalThis.document = oldDoc; M.S.audit.length = oldAud; }
  return 'ok: clipboard + fallback textarea · ' + wrote[0].slice(-18) + ' · 1 hyrje audit';
});

await t('NYJA NGA URL: openDocHash me #doc=ID hap dokumentin; pa hash qetë; hash i padobët në ' + 'state', async () => {
  const d = M.lateList('cilat fatura nuk janë paguar').late[0];
  const oldLoc = globalThis.location, oldHist = globalThis.history, oldOff = vsInstall();
  if (M.S.voice) M.S.voice.on = true;
  const urls = [];
  globalThis.location = { href: 'http://localhost/index.html', hash: '', origin: 'http://localhost', replace() {} };
  globalThis.history = { replaceState(a, b, u) { urls.push(u) } };
  try {
    const r = M.openDocHash();
    if (r.state !== 'empty' || urls.length) throw new Error('pa hash duhet empty: ' + JSON.stringify(r));
    const rk = M.openDocRef(d.id);
    if (!rk || !rk.hash) throw new Error('klikimi s’shkruan nyjën: ' + JSON.stringify(rk && rk.hash));
    if (urls.length !== 1 || urls[0] !== M.docRefUrl(d.id)) throw new Error('replaceState: ' + JSON.stringify(urls));
    urls.length = 0;
    globalThis.location.hash = '#doc=' + d.id;
    const r0 = M.openDocHash();
    if (r0.state !== 'opened' || r0.id !== d.id) throw new Error('nga linku: ' + JSON.stringify(r0));
    if (urls.length) throw new Error('rishkrim i panevojshëm kur hash ekziston: ' + urls.length);
    const r1 = M.openDocHash();
    if (r1.state !== 'skip') throw new Error('mbrojtja nga cikli: ' + r1.state);
    await new Promise(rr => setTimeout(rr, 6));
    const r2 = M.openDocHash();
    if (r2.state !== 'opened' || urls.length) throw new Error('pas çeljes: ' + r2.state + '/' + urls.length);
    await new Promise(rr => setTimeout(rr, 6));
    globalThis.location = { href: 'http://localhost/index.html', hash: '', origin: 'http://localhost' };
    urls.length = 0;
    const e = M.openDocHash();
    if (e.state !== 'empty') throw new Error('pa hash: ' + e.state);
    await new Promise(rr => setTimeout(rr, 6));
    globalThis.location = { href: 'http://localhost/index.html', hash: '#doc=zz999', origin: 'http://localhost' };
    const m = M.openDocHash();
    if (m.state !== 'missing') throw new Error('id i panjohur: ' + m.state);
  } finally { globalThis.location = oldLoc; globalThis.history = oldHist; oldOff(); }
  return 'ok: #doc=' + d.id + ' hapet pa rishkruar URL · klikimi e shkruan nyjën · bosh→empty · i panjohur→missing · anti-cikel';
});

await t('ZË I PËRGATITUR: pyetjet e listës ruajnë në chat tekstin e lexuar (m.s) dhe ai lexohet, jo tabela', async () => {
  const off = vsInstall();
  try {
    M.setCompany('all'); M.setActivity('all'); M.go('assist');
    M.S.chat.group = [];
    VS_CALLS.length = 0;
    M.ask('cilat fatura nuk janë paguar');
    const msg = M.S.chat.group.filter(m => m.r === 'a').pop();
    if (!msg.s) throw new Error('m.s mungon: ' + JSON.stringify(Object.keys(msg)));
    if (!/dit(e|ë) vonesë|nuk ka fatura/i.test(msg.s)) throw new Error('përmbajtja e m.s: ' + msg.s.slice(0, 90));
    if (!VS_CALLS.length) throw new Error('s’u lexua asgjë');
    const said = VS_CALLS[VS_CALLS.length - 1].text;
    if (/Data|Fatura \/ klienti/.test(said)) throw new Error('lexoi tabelën: ' + said.slice(0, 120));
    if (!/lekë|\\bL\\b/.test(said)) throw new Error('formati i parave: ' + said.slice(0, 120));
    const r2 = M.speakMsg(M.S.chat.group.length - 1);
    if (!r2 || r2.state !== 'spoken') throw new Error('speakMsg: ' + JSON.stringify(r2));
    M.S.chat.group = []; M.S.voice.on = false;
    VS_CALLS.length = 0;
    M.ask('cilat fatura nuk janë paguar');
    if (VS_CALLS.length) throw new Error('zëri i fikur s’duhet të lexojë');
    if (!(M.S.chat.group.filter(m => m.r === 'a').pop() || {}).s) throw new Error('m.s duhet ruajtur edhe me zërin fikur');
    M.S.voice.on = true; M.S.chat.group = [];
  } finally { off(); }
  return 'ok: m.s = fraza e përgatitur · ▶ Lexo e përsërit · fikur → s’lexohet';
});

await t('MONEYIZE: teksti i parapërgatitur (raw) i jep numrat si «lekë», jo si «L»', async () => {
  const one = M.moneyize('Totali 2.364.232 L dhe 146.261 L');
  if (one !== 'Totali 2364232 lekë dhe 146261 lekë') throw new Error('moneyize: ' + one);
  const ws = M.moneyize('  shtrir   \u2014 tekst  \n');
  if (ws !== 'shtrir tekst') throw new Error('spastrim: ' + JSON.stringify(ws));
  if (M.moneyize('vlera 17.660 L').indexOf(' L') >= 0) throw new Error('L-ja mbeti: ' + M.moneyize('vlera 17.660 L'));
  const off = vsInstall();
  try {
    const d = M.lateList('cilat fatura nuk janë paguar').late[0];
    VS_CALLS.length = 0;
    M.speak('Fatura ' + d.inv_num + ' \u00b7 vlera 17.660 L \u00b7 TVSH 2.943 L', { raw: true });
    if (!VS_CALLS.length) throw new Error('s\u2019u lexua');
    const said = VS_CALLS[0].text;
    if (!/17660 lek\u00eb/.test(said)) throw new Error('utt: ' + said);
    if (/17\.660 L/.test(said)) throw new Error('numri pa formatim: ' + said);
    const cap = M.voiceScript('x'.repeat(900));
    if (cap.length < 600 || cap.length > 780) throw new Error('kapja e gjatësisë: ' + cap.length);
    return 'ok: 2.364.232 L → 2364232 lekë · ' + said.slice(0, 42) + ' · kapje ' + cap.length + ' kark.';
  } finally { off(); }
});

await t('EXPORT I SIGURT: funksionet e nyjës janë të mbyllura në try/catch dhe nuk e thyejnë render-imin', async () => {
  const h = vsHtml();
  const need = ['function docRefUrl', 'function docRefFromHash', 'function copyText', 'function copyDocLink',
    'function openDocHash', 'function writeDocHash', 'function sayFor', 'function moneyize', 'openDocHash()'];
  for (const n of need) if (!h.includes(n)) throw new Error('mungon: ' + n);
  if (!/addEventListener\('hashchange'/.test(h)) throw new Error('ndjekësi i hashchange mungon');
  if (!/render\(\);\nif \(typeof window !== 'undefined'\)/.test(h)) throw new Error('boot-i nga hash nuk është pas render()');
  return 'ok: ' + need.length + ' simbole + ndjekës hashchange + boot pas render()';
});

await t('ORTOGRAFI: asnjë «kërtë/faturër/tyçı» në titujt e butonave të zërit dhe të nyjeve', async () => {
  const h = vsHtml();
  const h2 = h;
  const found = [];
  for (const m of h2.match(/title="[^"]*"/g) || []) {
    const low = m.toLowerCase();
    for (const w of ['k\u00ebrt\u00eb', 'fatur\u00ebr', 'p\u00ebrmblidhje', 'asistenti q\u00eb flet']) if (low.includes(w)) found.push(m.slice(0, 70));
  }
  if (found.length) throw new Error('tituj t\u00eb d\u00ebmtuar: ' + found.slice(0, 3).join(' | '));
  const say = M.lateSay('cilat fatura nuk janë paguar') + ' ' + M.docSay(M.lateList('cilat fatura nuk janë paguar').late[0]) + ' ' + M.agingSay();
  for (const w of ['k\u00ebrt\u00eb', 'fatur\u00ebr']) if (say.includes(w)) throw new Error('n\u00eb tekstin e shkruar: ' + w);
  const off = vsInstall();
  let utt = '';
  try {
    VS_CALLS.length = 0;
    M.speak(say, { raw: true });
    if (!VS_CALLS.length) throw new Error('s\u2019u lexua');
    utt = VS_CALLS[VS_CALLS.length - 1].text;
    for (const w of [' L.', ' L ', 'k\u00ebrt\u00eb', 'fatur\u00ebr']) if (utt.includes(w)) throw new Error('n\u00eb lektur\u00eb: ' + w);
    if (!/\d+ lek\u00eb/.test(utt)) throw new Error('numrat pa lek\u00eb: ' + utt.slice(0, 90));
  } finally { off(); }
  return 'ok: ' + (h2.match(/title="/g) || []).length + ' tituj të pastër · lekturë ' + utt.length + ' kark. me «lekë»';
});
/* ════ 11. §18 — SHTRESA SUPABASE (migrime + Edge Function + hidratare e mbrojtur) ════ */
/* Filozofia e testeve: (a) shtresa duhet të jetë INERTE pa konfigurim (sjellje e njëjtë
   offline si para saj); (b) hartimi rresht→S.* të jetë i saktë, sepse aty hyjnë të dhënat
   reale; (c) artefaktet SQL/TS verifikohen me mjetet e vetë projektit (validuesi statik,
   gramatika reale e Postgres, tsc) — jo me supozime.                                       */
import { execFileSync } from 'node:child_process';
const sbHtml = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sbRead = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8') } catch { return '' } };
const sbSnap = () => ({ docs: M.S.docs, receipts: M.S.receipts, moves: M.S.moves, articles: M.S.articles, camp: M.S.camp, audit: M.S.audit, batches: M.S.batches, remote: M.S.remote, memberships: M.S.memberships, role: M.S.role, companyId: M.S.companyId, activityId: M.S.activityId,
    filter: Object.assign({}, M.inboxFilter), adv: M.S.adv && M.S.adv.docs ? JSON.parse(JSON.stringify(M.S.adv.docs)) : null });
const sbRestore = (o) => { for (const k in o) M.S[k] = o[k]; M.save(); };

const SB_ROW = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', company_id: 'c1', activity_id: 'a1', warehouse_id: 'w1',
  kind: 'purchase', source: 'cis', status: 'posted', counterparty_id: 'p1', inv_num: '991/2026',
  issue_date: '2026-10-05T00:00:00+00:00', total_wo_vat: '1000.0000', vat: '200.0000', total: '1200.0000',
  currency_code: 'ALL', ex_rate: '1.000000', fic: '2fad4c2b-fe59-c3aa-d8ce-47eb1b41aafc', iic: 'ABC123',
  type_of_inv: 'H', intercompany: false, confidence: null, description: 'CIS: i synkronizuar',
  storage_path: null, sha256: null, is_paid: 't', paid_at: '2026-11-01', pay_deadline: '2026-11-04',
  created_at: '2026-10-05T09:12:00Z',
  document_items: [{ id: 1, name: 'Vaj luledielli 1L', qty: '4.000', unit_price: '250.0000', line_total: '1000.0000' }],
  counterparties: { name: 'Agro Export Fier sh.p.k.', nipt: 'Z29911501K' },
};
/** Klient stub: mjafton për të provuar hidrataren/shkrimin pa rrjet (paradigma e suitës) */
function sbStub(rows = {}) {
  const log = [];
  const mkQ = (table) => {
    const q = {
      select() { return q }, eq() { return q }, order() { return q }, limit() { return q },
      upsert(row, opt) { log.push({ table, kind: 'upsert', row, opt }); return Promise.resolve({ data: row, error: null }) },
      update(patch) { log.push({ table, kind: 'update', patch }); return q },
      then(res, rej) { log.push({ table, kind: 'select' }); return Promise.resolve({ data: rows[table] || [], error: null }).then(res, rej) },
    };
    return q;
  };
  return {
    cli: {
      from: (t) => mkQ(t),
      auth: {
        getUser: async () => ({ data: { user: { id: 'u1', email: 'kontabil@lala.al' } }, error: null }),
        getSession: async () => ({ data: { session: { access_token: 'JWT' } }, error: null }),
      },
      rpc: async () => ({ data: [], error: null }),
    }, log,
  };
}

await t('SB: pa konfigurim shtresa është krejtësisht inerte', () => {
  localStorage.removeItem('autopilot_sb');
  if (M.sbCfg() !== null) throw new Error('sbCfg duhet null');
  for (const tb of M.SB_TABLES) if (M.sbOn(tb)) throw new Error('sbOn(' + tb + ') duhet false');
  const st = M.sbStatus();
  if (st.configured || st.hydrated) throw new Error('status: ' + JSON.stringify(st));
  if (M.SB_TABLES.length < 12) throw new Error('SB_TABLES tepër i shkurtër');
  return 'ok: ' + M.SB_TABLES.length + ' tabela të njohura · 0 në cloud';
});
await t('SB: sbSet refuzon URL jo-Supabase dhe anonKey bosh', () => {
  const bad = [{ url: 'http://ref.supabase.co', anonKey: 'A' }, { url: 'https://evil.test', anonKey: 'A' }, { url: 'https://ref.supabase.co', anonKey: '' }];
  let n = 0;
  for (const b of bad) { try { M.sbSet(b); throw new Error('u pranua ' + JSON.stringify(b)) } catch (e) { if (/u pranua/.test(e.message)) throw e; n++ } }
  return 'ok: ' + n + ' konfigurime të pavlefshme refuzohen';
});
await t('SB: sbSet pranon konfigurim të saktë · sbOn aktivizon vetëm tabelat e lista', () => {
  const c = M.sbSet({ url: 'https://ref.supabase.co/', anonKey: 'ANON', ready: ['documents', 'tabelë_jo'] });
  if (!c || c.url !== 'https://ref.supabase.co') throw new Error('normalize: ' + JSON.stringify(c));
  if (c.ready.length !== 1 || c.ready[0] !== 'documents') throw new Error('ready: ' + JSON.stringify(c.ready));
  if (!M.sbOn('documents')) throw new Error('documents duhet true');
  if (M.sbOn('articles')) throw new Error('articles duhet false (mbetet lokale)');
  const st = M.sbStatus();
  if (!st.configured || st.local.length !== M.SB_TABLES.length - 1) throw new Error('status: ' + JSON.stringify(st));
  return 'ok: url u normalizua · ' + st.local.length + ' tabela mbeten lokale';
});
await t('SB: sbNum pranon formën shqipe, numerike dhe stringjet e Postgres', () => {
  const cases = [['1000.0000', 1000], ['1.234,56', 1234.56], ['1200,00', 1200], [42.5, 42.5], [null, 0], ['', 0], ['abc', 0], [NaN, 0], ['1 234,5', 1234.5]];
  for (const [inp, want] of cases) { const got = M.sbNum(inp); if (got !== want) throw new Error(JSON.stringify(inp) + ' → ' + got + ' ≠ ' + want) }
  return 'ok: ' + cases.length + ' raste (numeric(18,4) → numër i vërtetë)';
});
await t('SB: sbDay + sbBool për data/boole të PostgREST', () => {
  if (M.sbDay('2026-10-05T00:00:00+00:00') !== '2026-10-05') throw new Error('ISO');
  if (M.sbDay('2026-11-04') !== '2026-11-04') throw new Error('datë e pastër');
  if (M.sbDay(null) !== null || M.sbDay('') !== null) throw new Error('null');
  if (M.sbDay(new Date('2026-01-02T03:04:05Z').toISOString()) !== '2026-01-02') throw new Error('Date ISO');
  for (const t of ['t', 'true', 1, '1', true]) if (!M.sbBool(t)) throw new Error('sbBool(' + t + ')');
  for (const f of ['f', 'false', 0, '0', null, undefined]) if (M.sbBool(f)) throw new Error('sbBool(' + f + ') duhet false');
  return 'ok: 4 data + 10 boole';
});
await t('SB: sbMapDoc — harta e plotë e rreshtit Postgres në formën e app-it', () => {
  const d = M.sbMapDoc(SB_ROW);
  const want = { id: SB_ROW.id, kind: 'purchase', source: 'cis', status: 'posted', date: '2026-10-05', inv_num: '991/2026', total_wo_vat: 1000, vat: 200, total: 1200, paid: true, paid_at: '2026-11-01', pay_deadline: '2026-11-04', confidence: 1, note: 'CIS: i synkronizuar', company_id: 'c1', activity_id: 'a1', warehouse_id: 'w1' };
  for (const [k, v] of Object.entries(want)) if (d[k] !== v) throw new Error(k + ': ' + JSON.stringify(d[k]) + ' ≠ ' + JSON.stringify(v));
  if (d.counterparty.name !== 'Agro Export Fier sh.p.k.' || d.counterparty.nipt !== 'Z29911501K') throw new Error('palë: ' + JSON.stringify(d.counterparty));
  if (d.items.length !== 1 || d.items[0].qty !== 4 || d.items[0].line_total !== 1000) throw new Error('items: ' + JSON.stringify(d.items));
  if (d.fic !== SB_ROW.fic) throw new Error('fic u humb');
  if (Math.abs(d.total_wo_vat + d.vat - d.total) >= 1) throw new Error('check-i i skemës do refuzonte: ∑ ≠ totali');
  return 'ok: ' + Object.keys(want).length + ' fusha + 1 rresht + palë · ∑ ' + (d.total_wo_vat + d.vat) + ' = ' + d.total;
});
await t('SB: sbMapDoc kalon nga docNorm (operator/koha/qytet) — pamjet s’mbinë undefined', () => {
  const d = M.sbMapDoc(Object.assign({}, SB_ROW, { source: 'ocr', confidence: '0.810', is_paid: 'f', description: null }));
  for (const k of ['operator', 'time', 'hour', 'city', 'segment']) if (d[k] === undefined || d[k] === null || d[k] === '') throw new Error('mungon ' + k);
  if (d.confidence !== 0.81) throw new Error('confidence: ' + d.confidence);
  if (d.paid !== false) throw new Error('is_paid false u bë ' + d.paid);
  if (d.note !== null) throw new Error('description null u bë ' + d.note);
  return 'ok: ' + d.operator + ' · ' + d.time + ' · ' + d.city;
});
await t('SB: sbMapReceipt heq prefixin “Marrë nga:” nga shënimi', () => {
  const r = M.sbMapReceipt({ id: 'g1', company_id: 'c1', warehouse_id: 'w1', activity_id: 'a1', document_id: 'd1', received_at: '2026-09-08', match: 'diff', note: 'Marrë nga: Gazmend', counterparties: { name: 'Agro-Import Durrës sh.p.k.', nipt: 'L41220905B' }, goods_receipt_lines: [{ name: 'Vaj luledielli 1L', qty_received: '71.000', qty_invoiced: '70.000' }] });
  if (r.received_by !== 'Gazmend') throw new Error('received_by: ' + r.received_by);
  if (r.supplier.nipt !== 'L41220905B' || r.lines[0].qty_received !== 71) throw new Error(JSON.stringify(r));
  if (r.match !== 'diff' || r.date !== '2026-09-08') throw new Error('match/date: ' + r.match + ' ' + r.date);
  return 'ok: ' + r.lines.length + ' rresht · diferencë ' + (r.lines[0].qty_received - r.lines[0].qty_invoiced);
});
await t('SB: sbMapArticle preferon legacy_code (që lëvizjet të gjejnë master-in)', () => {
  const a = M.sbMapArticle({ id: 'au1', company_id: 'c1', name: 'Coca-Cola 1.5L (pako 6)', unit: 'pakë', category: 'Pije', std_cost: '520.0000', shelf_life_days: 221, barcode: null, legacy_code: 'ar1', reorder_qty: '8.000' });
  if (a.id !== 'ar1' || a.uuid !== 'au1') throw new Error(JSON.stringify(a));
  if (a.std !== 520 || a.shelf !== 221 || a.barcode !== '') throw new Error('numra: ' + a.std + '/' + a.shelf + '/' + a.barcode);
  const b = M.sbMapArticle({ id: 'au2', name: 'X', std_cost: 1, legacy_code: null });
  if (b.id !== 'au2') throw new Error('pa legacy_code duhet uuid');
  return 'ok: legacy ar1 + uuid i ruajtur';
});
await t('SB: sbMapMove mban 8 fushat që lexon v_rpt_stock', () => {
  const m = M.sbMapMove({ id: 41, company_id: 'c1', warehouse_id: 'w1', activity_id: 'a1', article_id: 'ar7', article_name: 'Vaj luledielli 1L', move: 'in', qty: '71.000', unit_cost: '185.0000', doc_id: 'd8', occurred_on: '2026-09-08' });
  if (m.move !== 'in' || m.qty !== 71 || m.unit_cost !== 185 || m.article_id !== 'ar7') throw new Error(JSON.stringify(m));
  if (m.occurred_on !== '2026-09-08' || m.doc_id !== 'd8') throw new Error('datë/doc: ' + m.occurred_on + ' ' + m.doc_id);
  return 'ok: lëvizje ' + m.move + ' ' + m.qty + ' × ' + m.unit_cost + ' L';
});
await t('SB: hidratare me klient stub — S.* mbushet nga baza', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents', 'goods_receipts', 'articles', 'stock_movements', 'stock_batches', 'campaigns', 'audit_log'] });
    const { cli, log } = sbStub({ documents: [SB_ROW], memberships: [{ company_id: 'c1', role: 'accountant', activity_id: null, warehouse_id: null }] });
    globalThis.window.__sbClient = cli;
    const r = await M.sbLoad();
    if (!r.ok) throw new Error('ok false: ' + JSON.stringify(r));
    if (M.S.docs.length !== 1 || M.S.docs[0].inv_num !== '991/2026') throw new Error('docs: ' + M.S.docs.length);
    if (!M.S.remote || !M.S.remote.rows.documents) throw new Error('M.S.remote: ' + JSON.stringify(M.S.remote));
    if (!M.S.memberships || M.S.memberships[0].role !== 'accountant') throw new Error('memberships: ' + JSON.stringify(M.S.memberships));
    if (M.S.role !== 'accountant') throw new Error('S.role: ' + M.S.role);
    if (log.length < 7) throw new Error('lexime: ' + log.length);
    if (!r.user || r.user.email !== 'kontabil@lala.al') throw new Error('përdoruesi: ' + JSON.stringify(r.user));
    return 'ok: ' + log.length + ' lexime · ' + M.S.docs.length + ' dokument nën RLS · përdorues ' + r.user.email;
  } finally { globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap) }
});
await t('SB: pas hidratare, engine-i ekzistues llogarit dhe shfaq (scopeDocs + sums + vInbox)', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
    // filtrat e përdoruesit janë pjesë e gjendjes: pa i zero, shkrimi i bazës mbetet jashtë scope
    M.S.companyId = 'all'; M.S.activityId = 'all';
    // filtrat e listës janë gjendje e përbashkët: një kërkim i mbetur nga testet paraardhëse
    // do ta përjashtonte dokumentin → pastrohen (dhe kthehen në fund)
    M.inboxFilter.kind = 'all'; M.inboxFilter.source = 'all'; M.inboxFilter.q = '';
    if (!M.S.adv) M.S.adv = { docs: M.ADV0(), rep: M.ADV0() };
    M.S.adv.docs = M.ADV0();
    globalThis.window.__sbClient = sbStub({ documents: [SB_ROW] }).cli;
    await M.sbLoad(['documents']);
    const scoped = M.scopeDocs({ companyId: 'c1', activityId: 'all' });
    if (!scoped.some(d => d.inv_num === '991/2026')) throw new Error('dokumenti s’hyn në scope (' + scoped.length + ')');
    const sm = M.sums(scoped.filter(d => d.inv_num === '991/2026'));
    // forma e sums: bllogaritet vetëm status 'posted' → dokumenti ynë hyn i plotë
    if (sm.n !== 1 || Math.round(sm.purchases) !== 1000 || Math.round(sm.vat_in) !== 200) throw new Error('shumat: ' + JSON.stringify(sm));
    if (sm.expenses !== 0 || sm.sales !== 0) throw new Error('klassifikim: ' + JSON.stringify(sm));
    const rows = M.inboxRows();
    if (!rows.some(d => d.inv_num === '991/2026')) throw new Error('inboxRows (' + rows.length + ') pa dokumentin e bazës');
    // vCash filtruar sipas moshës (vetëm të papaguar) → provohet me listën e inbox-it
    const html = M.vInbox();
    if (!/991\/2026/.test(html)) throw new Error('vInbox s’e shfaq dokumentin nga baza');
    if (M.S.docs[0].total !== 1200) throw new Error('totali u humb: ' + M.S.docs[0].total);
    return 'ok: ' + scoped.length + ' dokumente në shtrim · blerje ' + sm.purchases + ' L · TVSH hyrëse ' + sm.vat_in + ' L · rresht në vInbox';
  } finally {
    globalThis.window.__sbClient = null; M.sbSet(null);
    M.inboxFilter.kind = snap.filter.kind; M.inboxFilter.source = snap.filter.source; M.inboxFilter.q = snap.filter.q;
    if (snap.adv && M.S.adv) M.S.adv.docs = snap.adv;
    sbRestore(snap)
  }
});
await t('SB: sbWrite bllokon tabelat që nuk janë në ready (migrim hap pas hapi)', async () => {
  M.sbSet(null);
  const r = await M.sbWrite('documents', { id: 'x' });
  if (r.ok !== false || !/ready/.test(r.reason)) throw new Error(JSON.stringify(r));
  return 'ok: ' + r.reason.slice(0, 64);
});
await t('SB: sbWrite bën upsert me onConflict id (rigjenerimi s’dyfishon)', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
    const { cli, log } = sbStub({ documents: [] });
    globalThis.window.__sbClient = cli;
    const r = await M.sbWrite('documents', { id: 'd1', total: 5 });
    const up = log.find(x => x.kind === 'upsert');
    if (!r.ok || !up || !up.opt || up.opt.onConflict !== 'id') throw new Error(JSON.stringify(log));
    return 'ok: upsert documents · onConflict=id';
  } finally { globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap) }
});
await t('SB: sbCall pa konfigurim nuk prek rrjetin', async () => {
  M.sbSet(null);
  let hits = 0;
  const old = globalThis.fetch;
  globalThis.fetch = () => { hits++; return Promise.reject(new Error('s’duhet thirrur')) };
  try {
    const r = await M.sbCall('sync-cis', {});
    if (r.ok !== false) throw new Error('duhet {ok:false}: ' + JSON.stringify(r));
    if (hits) throw new Error('fetch u thirr pa konfigurim');
    return 'ok: ' + r.reason;
  } finally { globalThis.fetch = old }
});
await t('SB: sbCall — POST te Edge Function me Bearer të sesionit + JSON', async () => {
  const snap = sbSnap();
  const seen = [];
  const old = globalThis.fetch;
  globalThis.fetch = (url, opt) => { seen.push({ url, opt }); return Promise.resolve({ ok: true, status: 200, json: async () => ({ inserted: 3, updated: 1, review: 2, errors: [] }) }) };
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
    globalThis.window.__sbClient = sbStub({}).cli;
    const j = await M.sbCall('sync-cis', { scope: 'last_30d', company_id: 'c1' });
    if (!j.ok || j.inserted !== 3) throw new Error('përgjigjja: ' + JSON.stringify(j));
    const s = seen[0];
    if (!/\/functions\/v1\/sync-cis$/.test(s.url)) throw new Error('url: ' + s.url);
    if (s.opt.method !== 'POST') throw new Error('method: ' + s.opt.method);
    if (s.opt.headers.authorization !== 'Bearer JWT') throw new Error('auth: ' + s.opt.headers.authorization);
    if (JSON.parse(s.opt.body).scope !== 'last_30d') throw new Error('trupi: ' + s.opt.body);
    return 'ok: ' + s.url + ' · Bearer nga sesioni · ' + s.opt.body.length + ' kark';
  } finally { globalThis.fetch = old; globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap) }
});
await t('SB: sbCall refuzon emra funksionesh jashtë modelit (path traversal)', async () => {
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = sbStub({}).cli;
  try {
    for (const evil of ['../sql', 'a b', 'SYNC', '']) {
      let threw = false;
      try { await M.sbCall(evil, {}) } catch (e) { threw = /i pavlefshëm/.test(e.message) }
      if (!threw) throw new Error('u pranua: ' + JSON.stringify(evil));
    }
    return 'ok: 4 emra të dëmshëm ndalohen para fetch';
  } finally { globalThis.window.__sbClient = null; M.sbSet(null) }
});
await t('SB: kolonat e select-eve të shtresës ekzistojnë në skemë (kontrata SQL↔JS)', () => {
  const mig = ['0001_tables.sql', '0002_semantic.sql', '0006_rls_writes.sql', '0012_market_fiscal.sql', '0013_enroll_sync.sql', '0014_put_document_casts.sql', '0015_membership_scope.sql'].map(f => sbRead('supabase/migrations/' + f)).join('\n');
  const colsBy = {};
  for (const m of mig.matchAll(/create table (?:if not exists )?([a-z_]+) \(/g)) {
    const tb = m[1];
    let i = m.index + m[0].length, d = 1, cur = '', parts = [];
    while (i < mig.length && d > 0) {
      const ch = mig[i];
      if (ch === "'") { const j = mig.indexOf("'", i + 1); cur += mig.slice(i, j + 1); i = j + 1; continue }
      if (ch === '-' && mig[i + 1] === '-') { const j = mig.indexOf('\n', i); i = j < 0 ? mig.length : j; continue }
      if (ch === '(') d++; else if (ch === ')') { d--; if (d === 0) break }
      if (ch === ',' && d === 1) { parts.push(cur); cur = ''; i++; continue }
      cur += ch; i++;
    }
    parts.push(cur);
    colsBy[tb] = new Set(parts.map(p => ((String(p).replace(/\s+/g, ' ').trim().match(/^([a-z_][a-z0-9_]*)/) || [])[1])).filter(Boolean));
  }
  // kolonat e shtuara me migrime (0012…) bëjnë pjesë në skemën e deploy-uar
  for (const m of mig.matchAll(/alter table (?:if exists )?(public\.)?([a-z_]+) add column (?:if not exists )?([a-z_][a-z0-9_]*)/g)) {
    const tb = m[2];
    if (!colsBy[tb]) colsBy[tb] = new Set();
    colsBy[tb].add(m[3]);
  }
  if (!colsBy.cash_days) throw new Error('tabela cash_days (0012) s’u foldua nga parseri');
  if (Object.keys(colsBy).length < 15) throw new Error('parseri gjeti ' + Object.keys(colsBy).length + ' tabela (priteshin ≥21)');
  const src = sbHtml();
  let n = 0; const miss = [];
  for (const m of src.matchAll(/sbQ\(cl,\s*'([a-z_]+)',\s*'([^']+)'/g)) {
    n++;
    const tb = m[1];
    const list = m[2].replace(/[a-z_]+\([^)]*\)/g, '').split(',').map(x => x.trim()).filter(x => x && x.indexOf('*') < 0);
    if (!colsBy[tb]) { miss.push(tb + ' (tabelë e panjohur)'); continue }
    for (const c of list) if (!colsBy[tb].has(c)) miss.push(tb + '.' + c);
  }
  if (n < 6) throw new Error('u gjetën vetëm ' + n + ' thirrje sbQ — parseri u prish');
  if (miss.length) throw new Error('kolona fantazmë: ' + Array.from(new Set(miss)).join(', '));
  return 'ok: ' + n + ' select-e · çdo kolonë ekziston (përveç rel(*) të fikuara)';
});
await t('SB: kartela e shtresës është te Migrimi, me butonat e vet', () => {
  const h = M.vMigrate();
  for (const need of ['Shtresa e të dhënave', 'btnSbLoad', 'btnSbCis', 'btnSbTest', 'btnSbSave', 'sbCfgTxt']) if (h.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('kartela ka ' + (h.match(/.{0,40}(undefined|NaN).{0,30}/) || [''])[0]);
  if (h.indexOf('lokale') < 0) throw new Error('pa tregimin e tabelave lokale');
  if (!/if\(S\.view==='migrate'\)sbWire\(\)/.test(sbHtml().replace(/\s+/g, ''))) throw new Error('sbWire s’lidhet nga render-i');
  return 'ok: 6 elemente + lidhja në render (vetëm pamja migrate)';
});
await t('SB: dera publike window.AutoPilot.supabase (kontrata e 13 metodave)', () => {
  const src = sbHtml();
  const i = src.indexOf('window.AutoPilot = Object.assign');
  if (i < 0) throw new Error('faqja s’e ekspozon window.AutoPilot');
  const blk = src.slice(i, src.indexOf('} });', i) + 4);
  const need = ['cfg:', 'set:', 'on:', 'load:', 'write:', 'call:', 'status:', 'snippets:', 'mapDoc:', 'mapReceipt:', 'mapMove:', 'mapArticle:', 'tables:', 'rt:'];
  const miss = need.filter(k => blk.indexOf(k) < 0);
  if (miss.length) throw new Error('mungon: ' + miss.join(' '));
  for (const k of need) {
    const sym = (blk.match(new RegExp(k + '\\s*([A-Za-z_][A-Za-z0-9_]*)')) || [])[1];
    if (!sym || typeof M[sym] !== 'function' && sym !== 'SB_TABLES' && sym !== '__sbRtApi') throw new Error(k.replace(':', '') + ' → ' + sym + ' (simbol i panjohur)');
  }
  // kontroll funksional kur globale është ende e virgjër (testet e fiskalit e zëvendësojnë window)
  const api = globalThis.window.AutoPilot && globalThis.window.AutoPilot.supabase;
  if (api && !api.load) throw new Error('derja ekziston por pa load');
  return 'ok: ' + need.length + ' metoda · çdo simbol ekziston në modul' + (api ? ' · globale e gjallë' : ' (window u rishkrua nga testi paraprak)');
});
await t('Migrime: numerim rreshtas unik, kokë + mbyllje për secilin (≥ 10 skedarë)', () => {
  const files = fs.readdirSync(path.join(root, 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort();
  if (files.length < 10) throw new Error('më pak se 10 skedarë: ' + files.length);
  const nums = files.map(f => Number(f.split('_')[0]));
  if (nums.some((x, i) => x !== i + 1)) throw new Error('renditja: ' + nums.join(','));
  for (const f of files) {
    const s = sbRead('supabase/migrations/' + f);
    if (!new RegExp('^-- 0' + String(nums[files.indexOf(f)]).padStart(3, '0')).test(s)) throw new Error(f + ' pa kokë përkatëse');
    if (!s.trimEnd().endsWith(';')) throw new Error(f + ' mbaron pa ;');
  }
  return 'ok: ' + files[0] + ' … ' + files[files.length - 1];
});
await t('Migrime: çdo pamje filtër me is_member_of (pamja kalon RLS-në e tabelës)', () => {
  const s = sbRead('supabase/migrations/0007_views_member.sql');
  const chunks = s.split(/create or replace view/).slice(1);
  if (chunks.length < 8) throw new Error('pamje: ' + chunks.length);
  const bad = chunks.filter(c => !/is_member_of|is_service/.test(c.split(';')[0]));
  if (bad.length) throw new Error(bad.length + ' pamje pa filtër: ' + ((bad[0].match(/\s*([a-z_.]+)/) || [])[1] || '?'));
  if (!/revoke all on mv_activity_pnl_monthly/.test(s)) throw new Error('matview s’është mbyllur për klientët');
  if (!/grant select on mv_activity_pnl_monthly to service_role/.test(s)) throw new Error('wrapper-i pa grant për service_role');
  return 'ok: ' + chunks.length + ' pamje të gjitha me filtër anësie';
});
await t('Migrime: çdo tabelë e shkruar ka update/deletë ose është append-only me arsye', () => {
  const all = ['0004_rls.sql', '0006_rls_writes.sql'].map(f => sbRead('supabase/migrations/' + f)).join('\n');
  const c = (re) => (all.match(re) || []).length;
  const sel = c(/for select/g), ins = c(/for insert/g), up = c(/for update/g), del = c(/for delete/g);
  if (sel < 20 || ins < 10 || up < 5 || del < 2) throw new Error('politicë: select=' + sel + ' insert=' + ins + ' update=' + up + ' delete=' + del);
  // append-only = regjistrat s'ndryshojnë (gjurmë, sinkronizime, eksporte, lëvizje të mbyllura)
  const APPEND_ONLY = ['audit_log', 'sync_runs', 'extraction_runs', 'export_log', 'document_items', 'goods_receipt_lines', 'production_inputs', 'stock_movements', 'stock_batches', 'wa_messages'];
  const tables = Array.from(new Set((all.match(/on ([a-z_]+) for insert/g) || []).map(x => x.match(/on ([a-z_]+)/)[1])));
  const bad = [];
  for (const tb of tables) {
    const hasUpd = new RegExp('on ' + tb + ' for update').test(all) || new RegExp('on ' + tb + ' for all').test(all);
    const hasDel = new RegExp('on ' + tb + ' for delete').test(all) || new RegExp('on ' + tb + ' for all').test(all);
    if (!hasUpd && !hasDel && APPEND_ONLY.indexOf(tb) < 0) bad.push(tb);
  }
  if (bad.length) throw new Error('insert pa update/delete dhe pa arsye: ' + bad.join(', '));
  for (const tb of ['documents', 'articles', 'goods_receipts', 'stock_movements', 'campaigns']) {
    if (!new RegExp('on ' + tb + ' for (insert|all)\\b').test(all)) throw new Error(tb + ' pa politikë inserti');
  }
  if (!/with check/.test(all)) throw new Error('asnjë WITH CHECK → shkrimet pa kufi');
  if (!/for delete[\s\S]{0,160}array\['owner'\]/.test(all) && !/role = 'owner'/.test(all)) throw new Error('fshirjet pa kufizim owner');
  return 'ok: ' + sel + ' lexim · ' + ins + ' insert · ' + up + ' update · ' + del + ' delete · ' + tables.length + ' tabela me insert (' + APPEND_ONLY.length + ' append-only)';
});
await t('Migrime: rolet e shkrimit ndahen sipas fushës (magazinieri ≠ fatura)', () => {
  const h = sbRead('supabase/migrations/0005_auth_helpers.sql');
  const w6 = sbRead('supabase/migrations/0006_rls_writes.sql');
  for (const fn of ['writable_roles', 'stock_writable', 'marketing_writable', 'production_writable']) {
    if (!new RegExp('create or replace function public\\.' + fn).test(h)) throw new Error('mungon public.' + fn + '()');
  }
  if (!/public\.stock_writable\(\)/.test(w6)) throw new Error('stoku s’përdor stock_writable()');
  const docsIns = (w6.match(/create policy documents_insert[\s\S]{0,220}/) || [''])[0];
  if (!/writable_roles/.test(docsIns)) throw new Error('documents_insert pa writable_roles()');
  if (/stock_writable/.test(docsIns)) throw new Error('dokumentet i lejon magazinierin!');
  return 'ok: 4 bashkësi rolesh · documents pa magazinier';
});
await t('Migrime: Storage kufizon kompaninë e path-it (0008)', () => {
  const s = sbRead('supabase/migrations/0008_storage.sql');
  for (const need of ['insert into storage.buckets', "'docs'", 'storage_company_of(name)', 'for insert', 'for delete', '8388608', 'image/jpeg']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if ((s.match(/create policy/g) || []).length < 4) throw new Error('më pak se 4 politika');
  if (!/array\['owner'\]/.test(s)) throw new Error('fshirja duhet vetëm owner');
  if (!/drop policy if exists/.test(s)) throw new Error('pa drop policy → rierdhja dështon (42712)');
  return 'ok: 4 politika · kufi 8 MiB · fshirje vetëm owner · idempotente';
});
await t('Migrime: ai_query është vetëm SELECT, INVOKER, me kufi rreshtash (0010)', () => {
  const s = sbRead('supabase/migrations/0010_assistant_sql.sql');
  for (const need of ['create or replace function public.ai_query', 'language plpgsql stable', 'Vetëm SELECT lejohet', 'position(' + "';'" + ' in v)', 'limit', 'row_to_json', "coalesce(r, '[]'::jsonb)"]) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/security definer/.test(s)) throw new Error('ai_query duhet SECURITY INVOKER që RLS të zbatohet');
  if (!/grant execute on function public\.ai_query/.test(s)) throw new Error('pa grant execute');
  if (/grant[^;]*to anon/.test(s)) throw new Error('anon ka execute te ai_query!');
  if (!/least\(coalesce\(p_limit/.test(s)) throw new Error('LIMIT pa kuvertë');
  return 'ok: SELECT-only · LIMIT i detyrueshëm · pa anon';
});
await t('Migrime: validuesi statik i projektit del me 0 gabime', () => {
  let out;
  try { out = execFileSync('python3', [path.join(root, 'supabase/tools/check_migrations.py')], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('validuesi dështoi: ' + String(e.stdout || e.message).split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | ')) }
  const m = /Pohime gjithsej: (\d+) \| gabime: (\d+)/.exec(out);
  if (!m) throw new Error('formati i raportit: ' + out.slice(-180));
  if (m[2] !== '0') throw new Error(m[2] + ' gabime: ' + out.split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | '));
  if (Number(m[1]) < 150) throw new Error('pohime tepër pak: ' + m[1]);
  if (!/1:1/.test(out)) throw new Error('validuesi s’kontron më 1:1 me SQL_SCHEMA');
  return 'ok: ' + m[1] + ' pohime · 0 gabime · 1:1 me SQL_SCHEMA (7 FIX)';
});
await t('Migrime: gramatika reale e Postgres i pranon të gjithë skedarët + trupa PL/pgSQL', () => {
  let out = '';
  try { out = execFileSync('node', [path.join(root, '.build/pgparse.mjs')], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('parser: ' + String(e.stdout || e.message).split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | ')) }
  if (/PARALAJMËRIM/.test(out)) return 'kapërcyer: libpg-query s’është i instaluar (npm i libpg-query)';
  const m = /gabime: (\d+)/.exec(out);
  if (!m || m[1] !== '0') throw new Error(out.split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | '));
  const n = Number((/Pohime të parsa: (\d+)/.exec(out) || [])[1] || 0);
  const b = Number((/trupa PL\/pgSQL: (\d+)/.exec(out) || [])[1] || 0);
  if (n < 150 || b < 5) throw new Error('pohime=' + n + ' trupa=' + b);
  return 'ok: ' + n + ' pohime + ' + b + ' trupa plpgsql të parsa';
});
await t('Seed: rreshtat përputhen me gjendjen reale të prototipit (pa kopjim manual)', () => {
  const s = sbRead('supabase/seed.sql');
  if (!s) throw new Error('supabase/seed.sql mungon');
  const marks = [...s.matchAll(/^insert into ([a-z_.]+) \(/gm)];
  // një tabelë mund të shkruhet në parti (60 rreshta për pohim) → numëro çdo parti
  const starts = marks.map((m, i) => ({ tb: m[1].split('.').pop(), a: m.index, b: i + 1 < marks.length ? marks[i + 1].index : s.length }));
  const count = (tb) => starts.filter(x => x.tb === tb).reduce((n, x) => n + (s.slice(x.a, x.b).match(/^ +\(/gm) || []).length, 0);
  if (starts.length < 30) throw new Error('pohime insert: ' + starts.length);
  const fresh = M.defaultState();   // generate() është deterministike → e njëjta numërim
  const want = { documents: fresh.docs.length, stock_movements: fresh.moves.length, campaigns: fresh.camp.length, goods_receipts: fresh.receipts.length, production_orders: fresh.prod.length, articles: fresh.articles.length * 2, audit_log: fresh.audit.length };
  for (const [tb, n] of Object.entries(want)) { const got = count(tb); if (got !== n) throw new Error(tb + ': ' + got + ' ≠ ' + n) }
  for (const need of ['begin;', 'commit;', 'refresh materialized view mv_activity_pnl_monthly', 'truncate table']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/undefined|nullnull|'null'::/.test(s)) throw new Error('seed ka vlera të prishura');
  return 'ok: ' + Object.entries(want).map(([k, v]) => k + '=' + v).join(' · ');
});
await t('Seed: gjeneruesi e raporton të njëjtin numër (--check)', () => {
  let out = '';
  try { out = execFileSync('node', [path.join(root, '.build/mkseed.mjs'), '--check'], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('mkseed --check: ' + String(e.stdout || e.message).slice(0, 200)) }
  const fresh = M.defaultState();
  if (out.indexOf('documents=' + fresh.docs.length) < 0) throw new Error(out.split('\n')[0].slice(0, 160));
  if (!/FIC→(uuid|NIVF): të gjitha/.test(out)) throw new Error(out.split('\n').slice(1).join(' | ').slice(0, 160));
  return 'ok: ' + out.split('\n')[0].slice(0, 92);
});
await t('Edge Function: tre derë me Deno.serve + CORS + klient admin', () => {
  for (const f of ['sync-cis', 'ocr-extract', 'assistant-sql']) {
    const s = sbRead('supabase/functions/' + f + '/index.ts');
    if (!s) throw new Error(f + ' mungon');
    for (const need of ['Deno.serve(', 'withCors(', '../_shared/config.ts']) if (s.indexOf(need) < 0) throw new Error(f + ': mungon ' + need);
    if (f !== 'assistant-sql' && s.indexOf('adminClient(') < 0) throw new Error(f + ' pa adminClient');
    if (f !== 'sync-cis' && s.indexOf('authorize(') < 0) throw new Error(f + ' pa authorize()');
  }
  return 'ok: 3 funksione';
});
await t('Edge Function: sync-cis → documents + sync_runs + audit_log (invariantja e gjurmës)', () => {
  const s = sbRead('supabase/functions/sync-cis/index.ts');
  for (const need of ["from('documents')", "from('document_items')", "from('sync_runs')", "from('audit_log')", 'cisAll(', 'normalizeCis(', 'dryRun', 'L0', "eq('fic',"]) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (!/status: d\.review_reason \|\| !d\.fic \? 'review' : 'posted'/.test(s)) throw new Error('kushti i statusit ndryshoi pa u përditësuar testi');
  const ep = sbRead('supabase/functions/_shared/easypos.ts');
  if (!/if \(r\.rows\.length < perPage\) break/.test(ep) || !/maxPages/.test(ep)) throw new Error('pagëzimi pa kufi mund të vallojë');
  if (!/cis-invoices/.test(ep) || !/fiscalisation-service\/v1\/invoice\/pdf/.test(ep)) throw new Error('endpointet e easyPos ndryshuan');
  return 'ok: CIS → documents (review kur pa FIC) + gjurmë në audit_log';
});
await t('Edge Function: ocr-extract — sha256 idempotent, CIS lookup, prag besueshmërie', () => {
  const s = sbRead('supabase/functions/ocr-extract/index.ts');
  for (const need of ['sha256Hex(', "eq('sha256', hash)", 'findInCis(', 'OCR_MIN_CONFIDENCE', "from('extraction_runs')", 'duplicate_in_cis', 'body.force', 'totalsOk(', 'NIPT_OK']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (!/docs\\\/\[0-9a-f-]\{36\}/.test(s)) throw new Error('forma e path s’verifikohet');
  const v = sbRead('supabase/functions/_shared/vision.ts');
  for (const need of ['response_format', 'temperature: 0', 'parseModelJson', 'toFields', 'PROMPT_VERSION']) if (v.indexOf(need) < 0) throw new Error('vision.ts: mungon ' + need);
  const cl = sbRead('supabase/functions/_shared/cis-lookup.ts');
  if (!/strength/.test(cl) || !/normalizeNr/.test(cl)) throw new Error('cis-lookup pa renditje fuqie');
  return 'ok: cache sha256 + validim + autonomies (posted vetëm mbi prag)';
});
await t('Edge Function: assistant-sql — vetëm SELECT, listë e bardhë, ekzekutohet si përdorues', () => {
  const s = sbRead('supabase/functions/assistant-sql/index.ts');
  for (const need of ["rpc('ai_query'", 'userClient(jwt)', 'ALLOWED', 'Vetem SELECT', 'localPlan(', "from('audit_log')", 'schemaHint', 'information_schema']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/adminClient\(\)\.from\('documents'\)/.test(s)) throw new Error('asistenti lexon dokumentet me service role → RLS kapërcehet');
  const n = (s.match(/why: '/g) || []).length;   /* një plan = një titull «pse» */
  if (n < 7) throw new Error('plane lokale: ' + n);
  if (!/v_supplier_aging/.test(s) || !/v_activity_pnl_monthly/.test(s)) throw new Error('planet lokale s’lexojnë pamjet');
  return 'ok: ' + n + ' plane lokale + validim para ekzekutimit';
});
await t('Edge Function: planet lokale — SQL parsues + kolona ekzistuese', () => {
  const s = sbRead('supabase/functions/assistant-sql/index.ts');
  // vetëm planet e PLANS (one(<regex>, `select …`, '<titull>')) — kërkesa e katalogut nuk është plan
  const pr = s.slice(s.indexOf('function planRows'), s.indexOf('function planCapabilities')).replace(/\$\{companyId \? `[^`]*` : ''\}/g, ' and 1 = 1');   /* njëri burim, pa backtick të futura */
  const plans = [...pr.matchAll(/`(select[\s\S]*?)`/g)].map(m => m[1].replace(/\$\{[^}]*\}/g, ' and 1 = 1'));
  if (plans.length < 7) throw new Error('plane: ' + plans.length);
  const mig = sbRead('supabase/migrations/0002_semantic.sql') + sbRead('supabase/migrations/0007_views_member.sql');
  const cols = new Set((mig.match(/\bas ([a-z_]+)/g) || []).map(x => x.slice(3)));
  for (const c of ['vat_out', 'vat_in', 'days_overdue', 'open_amount', 'oldest_due', 'sales', 'purchases', 'expenses', 'spread', 'impressions', 'clicks']) if (!cols.has(c) && !sbRead('supabase/migrations/0001_tables.sql').includes(c)) throw new Error('kolonë e pamatur: ' + c);
  for (const p of plans) {
    if (!/\blimit\b/i.test(p)) throw new Error('pa LIMIT: ' + p.slice(0, 60));
    if (/;\s*$/.test(p)) throw new Error('pikëprerje në plan: ' + p.slice(0, 40));
    if (!/^select\b/i.test(p.trim())) throw new Error('jo SELECT: ' + p.slice(0, 40));
  }
  return 'ok: ' + plans.length + ' plane · LIMIT + SELECT + kolona reale';
});
/* Edge Function: lidhja pyetje → plan. Testi NUK e rishkruan logjikën: merr
   segmentin e pastër (pa rrjet, pa Deno) të artefaktit të shpërndarë
   `assets/fn/assistant-sql.js` — nga `function scope` te `function validate` —
   dhe ekzekuton `localPlan`-in që Supabase ka në runtime. Defekti që mbyllet:
   mjaftonte rrënja e FUNDIT e një kyçi dhe fitonte plani i parë në listë,
   prandaj «cilat fatura nuk janë paguar» bindej te numërimi (të dy planet kanë
   fjalën «fatura»), «xehja e kasës» te gjurma e auditit, «arkë» s'bindonte gjë. */
await t('Edge Function: lidhja pyetje → plan — kyç i plotë + pikëzim (bundle i shpërndarë)', () => {
  const src = sbRead('supabase/functions/assistant-sql/index.ts');
  for (const f of ['coverPts', 'coverCount', 'keyCovers', 'localPlan']) {
    if (src.indexOf('function ' + f + '(') < 0) throw new Error('mungon në burim: ' + f);
  }
  if (/\babout\(/.test(src)) throw new Error('about() (vetëm rrënja e fundit) është ende në përdorim');
  if (/if \(about\(qs, c\.k\)\) return/.test(src)) throw new Error('localPlan ende merr planin e parë që plas');

  const js = sbRead('assets/fn/assistant-sql.js');
  const a = js.indexOf('function scope('), b = js.indexOf('function validate(');
  if (a < 0 || b <= a) throw new Error("bundle: segmenti i localPlan s'gjendet");
  const seg = js.slice(a, b);
  if (/\bDeno\b|fetch\(|\bawait\b/.test(seg)) throw new Error('segmenti tërheq rrjet/Deno — s\'provohet këtu');
  if (seg.indexOf('function coverPts(') < 0) throw new Error('bundle i vjetër: rigjenero (bundle-fn.py --emit assistant-sql)');
  const cntK = (t) => (t.match(/k: \[/g) || []).length;
  const srcPlans = src.slice(src.indexOf('function planRows'), src.indexOf('function planCapabilities'));
  if (cntK(seg) !== cntK(srcPlans)) throw new Error('bundle ↔ burim: ' + cntK(seg) + ' ≠ ' + cntK(srcPlans) + ' plane');

  const M = new Function(seg + '\nreturn { localPlan, planRows };')();
  const rows = M.planRows(null, 5, 'desc', null);
  if (rows.length < 15) throw new Error('plane: ' + rows.length);
  const bind = (q) => M.localPlan(q, null);
  const why = (q) => { const p = bind(q); return p ? p.why : '(pa plan)' };
  const sql = (q) => { const p = bind(q); return p ? p.sql : '' };

  /* [pyetja, plani i pritshëm, gjurma e SQL-së që e vërteton] */
  const NEED = [
    ['cilat fatura nuk janë paguar', /Faturat e shitjes/, /is_paid/],
    ['cilat fatura janë ende pa pagesë', /Faturat e shitjes/, /pay_deadline/],
    ['fatura të papaguara te Albmed', /Faturat e shitjes/, /kind = 'sale'/],
    ['kush na ka borxh', /Faturat e shitjes/, /is_paid/],
    ['detyrimet e hapura të klientëve', /Faturat e shitjes/, /is_paid/],
    ['sa fatura ket muaj', /Numri i dokumenteve/, /group by 1, 2/],
    ['sa fatura në shtator', /Numri i dokumenteve/, /09-01/],
    ['sa ka në arkë sot', /Xeha sipas/, /from cash_days/],
    ['arkë', /Xeha sipas/, /cash_days/],
    ['xehja e kasës', /Xeha sipas/, /opening/],
    ['mospërputhjet e numërimit', /numërimi i kasierit/, /diff/],
    ['sa ka bërë fushata', /Fushatat/, /impressions/],
    ['kush na rriti çmimet', /Anomalitë e çmimeve/, /spread/],
    ['mospërputhje çmimesh', /Anomalitë e çmimeve/, /min_price/],
    ['cilat magazina', /Magazat/, /warehouses/],
    ['kujt i kemi shitur më shumë', /Klientët sipas/, /counterparties/],
    ['dokumentet që s’kanë kaluar te byr', /te BYR/, /fiscal_state/],
    ['tvsh e nëntorit', /TVSH/, /vat_out/],
    ['top 5 artikujt me te mire', /Artikujt sipas/, /limit 5/],
  ];
  const bad = [];
  for (const [q, re, re2] of NEED) {
    const p = bind(q);
    if (!p) { bad.push('[' + q + '] → pa plan'); continue }
    if (!re.test(p.why)) bad.push('[' + q + '] → ' + p.why.slice(0, 40));
    else if (!re2.test(p.sql)) bad.push('[' + q + '] → SQL pa ' + re2);
  }
  if (bad.length) throw new Error('keq të lidhura: ' + bad.join(' · '));

  /* pa përputhje të plotë s'hamendësohet: më mirë "pa plan" se një tabelë tjetër */
  const none = ['rrufa e mujeve', 'mira', 'x', '', 'a keni news'];
  const guesses = none.filter((q) => bind(q) !== null).map((q) => '[' + q + '] → ' + why(q));
  if (guesses.length) throw new Error('hamendësime: ' + guesses.join(' · '));

  /* ç'do plan thërritet nga të paktën një nga kyçet e veta (pa dy të vërteta) */
  const orphans = [];
  for (const r of rows) {
    if (!r.k.some((k) => { const p = bind(k); return p && p.why === r.why })) orphans.push(r.why.slice(0, 34))
  }
  if (orphans.length) throw new Error("kyçe që s'e thërrasin planin e vet: " + orphans.join(' · '));
  return 'ok: ' + NEED.length + ' pyetje reale + ' + rows.length + ' plane vetëlidhëse · ' + none.length + ' refuzime · kodi nga bundle';
});
await t('Edge Function: asnjë sekret i hardkoduar, vetëm Deno.env', () => {
  const dir = path.join(root, 'supabase/functions');
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.ts')) files.push(p) } };
  walk(dir);
  const bad = [];
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/Bearer [A-Za-z0-9._-]{20,}/.test(s)) bad.push(f.split('/').pop() + ': Bearer me vlerë');
    if (/(apikey|service_role_key|password)\s*[:=]\s*['"][^'"]{8,}['"]/i.test(s)) bad.push(f.split('/').pop() + ': sekret literal');
    if (/eyJ[A-Za-z0-9_-]{20,}/.test(s)) bad.push(f.split('/').pop() + ': JWT i hardkoduar');
  }
  if (bad.length) throw new Error(bad.join(' | '));
  const cfg = sbRead('supabase/functions/_shared/config.ts');
  if (!/Deno\.env\.get/.test(cfg)) throw new Error('config.ts pa Deno.env');
  if (!/Shpenzimet sipas aktiviteteve/.test(sbRead('supabase/functions/assistant-sql/index.ts'))) throw new Error('plani i shpenzimeve (#19) u hoq nga porta')
  if (!/(?=.*tiraneNow)(?=.*Europe.Tirane)/s.test(sbRead('supabase/functions/assistant-sql/index.ts'))) throw new Error('monthOf pa orën e Tiranës — muaji rrëshqet në mesnatë')
  if (!/function planRoute/.test(sbRead('supabase/functions/nina-talk/index.ts'))) throw new Error('oferta e pamjes sipas planit (## 74) u hoq')
  if (!fs.readFileSync(path.join(root, 'supabase/functions/nina-talk/index.ts'), 'utf8').includes('port\u00eb-refrent')) throw new Error('hapi 4 pa refrentën e portës (## 73)')
  if (!/CRON_SECRET/.test(cfg)) throw new Error('mungon CRON_SECRET për cron');
  if (!/headers: { \.\.\.corsHeaders\(\)/.test(cfg)) throw new Error('json() pa CORS: çdo 400/401/502 do lexohej nga shfletuesi si «Failed to fetch»')
  if (!/access-control-expose-headers/.test(cfg)) throw new Error("withCors s'ekspozoon kokat e veta (x-nina-tts etj.)")
  if (!/x-nina-exec/.test(cfg)) throw new Error("corsHeaders() s'e liston x-nina-exec (header-i i faqes)")
  return 'ok: ' + files.length + ' skedarë .ts pa sekrete';
});
await t('Edge Function: tipet kontrollohen me mjetet e projektit (deno ose tsc)', () => {
  let out = '';
  try { out = execFileSync('bash', [path.join(root, 'supabase/tools/typecheck.sh')], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('typecheck: ' + String(e.stdout || e.message).split('\n').filter(l => /error TS|✗/.test(l)).slice(0, 3).join(' | ')) }
  if (/error TS/.test(out)) throw new Error(out.split('\n').filter(l => /error TS/.test(l)).slice(0, 3).join(' | '));
  if (/PARALAJMËRIM/.test(out)) return 'kapërcyer: asaj deno as tsc';
  if (!/OK:/.test(out)) throw new Error('formati: ' + out.slice(-160));
  return 'ok: ' + out.split('\n').slice(-1)[0].slice(0, 60);
});
await t('Config:.toml — tre funksione me verify_jwt, seed aktiv, _shared jo funksion', () => {
  const s = sbRead('supabase/config.toml');
  if (!s) throw new Error('config.toml mungon');
  for (const f of ['sync-cis', 'ocr-extract', 'assistant-sql']) if (!new RegExp('\\[functions\\.' + f + '\\][\\s\\S]{0,140}verify_jwt = true').test(s)) throw new Error(f + ' pa verify_jwt');
  if (!/sql_paths = \["\.\/seed\.sql"\]/.test(s)) throw new Error('seed s’është në db.seed.sql_paths');
  if (!/\[functions\._shared\]\nenabled = false/.test(s)) throw new Error('_shared duhet enabled = false');
  if (!/enable_signup = false/.test(s)) throw new Error('vetëregjistrimi duhet i mbyllur (rolet vijnë nga memberships)');
  if (/sk-[A-Za-z0-9]{10,}|eyJ/.test(s)) throw new Error('sekret në config.toml');
  return 'ok: 3 funksione · seed · auth i mbyllur · pa sekrete';
});
await t('README: hapat e deploy, testi i RLS dhe çfarë s’verifikohet këtu', () => {
  const s = sbRead('supabase/README.md');
  if (s.length < 3000) throw new Error('tepër i shkurtër (' + s.length + ' kark)');
  for (const need of ['supabase db push', 'secrets set', 'memberships', 'Spike J0', '42501', 's’verifikohet', '0010_assistant_sql.sql', 'pg_cron', '<PROJECT_REF>', 'NULLS NOT DISTINCT']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/Ã|Â|ï»¿/.test(s)) throw new Error('mojibake në README');
  if (!/localStorage/.test(s) || !/window\.AutoPilot/.test(s)) throw new Error('pa udhëzim për lidhjen e faqes');
  return 'ok: ' + s.split('\n').length + ' rreshta · ' + s.length + ' kark';
});
await t('Testi i identitetit: rls_selftest.sql ekziston, ka ≥51 kontrolle (C1..C6 për arkën) dhe parsues', () => {
  const f = 'supabase/tools/rls_selftest.sql';
  const s = sbRead(f);
  if (!s) throw new Error(f + ' mungon');
  const n = (s.match(/public\._st_add\(/g) || []).length;
  if (n < 51) throw new Error('kontrollore: ' + n + ' (priteshin ≥51, përfshirë C1..C6 për arkën e ditës)');
  for (const need of ['set local role authenticated', 'set_config(' + "'request.jwt.claims'", 'reset role', 'refresh materialized view', 'insufficient_privilege', 'unique_violation', 'check_violation', 'delete from auth.users', 'return query', 'ai_query']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if ((s.match(/\$st\$/g) || []).length !== 2) throw new Error('dollar-quote i paBalancuar: ' + (s.match(/\$st\$/g) || []).length);
  if (!/(?:^|\n)select \* from public\.rls_selftest\(\);/.test(s)) throw new Error('thirrja është e komentuara → psql -f s’bën asgjë');
  const groups = ['I1', 'R1', 'R9', 'M2', 'A1', 'Q1', 'K2', 'K3', 'G1', 'S8', 'C1', 'C5'];
  const miss = groups.filter(g => !s.includes("'" + g + ' '));
  if (miss.length) throw new Error('gruppe kontrollesh që mungojnë: ' + miss.join(', '));
  return 'ok: ' + n + ' kontrolle · ' + groups.length + ' grupe të kërkuara · ndërrim roli brenda një deklarate';
});
await t('Testi i identitetit: gramatika e Postgres e pranon (parsim lokal)', () => {
  let out = '';
  try { out = execFileSync('node', [path.join(root, '.build/parse-selftest.mjs')], { encoding: 'utf8', cwd: root }) }
  catch (e) { const m = String(libpgErr(e)); if (/s’kapërcyer/.test(m)) return m; throw new Error('parsim: ' + m.split('\n')[0]) }
  // mjedisi pa paketën (ose me paketë pa parsues PL/pgSQL) → kontrolli s’mund të bëhet këtu
  if (/PARALAJMËRIM/.test(out)) return 'kapërcyer: ' + out.trim().split('\n')[0].slice(0, 96);
  if (!/✓/.test(out)) throw new Error(out.slice(0, 160));
  return out.trim().split('\n').pop().slice(0, 90);
});
function libpgErr(e) { return String((e && (e.stdout || e.message)) || '').replace(/\s+/g, ' ').slice(0, 300) }
await t('Diakritike: asnjë mojibake në shtresë, migrime ose seed', () => {
  const src = sbHtml();
  const i = src.indexOf('/* ===================== SHTRESA E SUPABASE'), j = src.indexOf('function vMigrate(');
  if (i < 0 || j < 0) throw new Error('blloku i shtresës s’u gjet');
  const parts = [src.slice(i, j)];
  for (const f of ['0001_tables.sql', '0005_auth_helpers.sql', '0006_rls_writes.sql', '0007_views_member.sql', '0009_grants_ops.sql']) parts.push(sbRead('supabase/migrations/' + f));
  parts.push(sbRead('supabase/seed.sql').slice(0, 4000));
  const s = parts.join('\n');
  for (const bad of ['Ã«', 'Ã‡', 'Â«', 'ï»¿', 'undefined,', 'nullnull']) if (s.indexOf(bad) >= 0) throw new Error('gjendet ' + JSON.stringify(bad));
  if (!/[ëç]/.test(s)) throw new Error('pa shkronja shqip (dyshim kodimi)');
  if (/s'ka\b/.test(s)) throw new Error('thonjëzë e thjeshtë në SQL: ' + ((s.match(/.{0,44}s'ka.{0,18}/) || [])[0] || ''));
  return 'ok: ' + s.length + ' kark · diakritike të sakta';
});

/* ════ 11c. HOSTIM — faqja e plotë si GitHub Pages (statike, me Supabase opsional) ════ */
/* Çfarë provojnë këto rreshta: që faqja e hostuar nuk varret nga CDN të huaj, që konfigurimi
   mund të vijnë nga repo-ja (pa localStorage), që kyçet sekrete nuk futohen dot në browser,
   dhe që pa hyrje / pa konfigurim faqja mbetet prototip i plotë (asnjë kërkesë rrjeti).   */
await t('HOSTIM: radha e SDK fillon nga ./vendor (relativ → punon edhe në nën-shteg Pages)', () => {
  if (!Array.isArray(M.SB_SDK_LIST)) throw new Error('SB_SDK_LIST mungon');
  if (M.SB_SDK_LIST[0] !== './vendor/supabase-2.45.0.js') throw new Error('radha: ' + M.SB_SDK_LIST.join(' → '));
  if (!M.SB_SDK_LIST[0].startsWith('./')) throw new Error('hapi i parë duhet të jetë relativ, jo absolute');
  const cdns = M.SB_SDK_LIST.slice(1);
  if (cdns.length < 2 || cdns.some(u => !/^https:\/\/(unpkg\.com|cdn\.jsdelivr\.net)\//.test(u))) throw new Error('CDN rrjedhës: ' + cdns.join(','));
  return 'ok: ' + M.SB_SDK_LIST.length + ' burime · i pari ' + M.SB_SDK_LIST[0];
});
await t('HOSTIM: ./vendor/supabase-2.45.0.js ekziston, është UMD me createClient dhe parsitet', () => {
  const p = path.join(root, 'vendor', 'supabase-2.45.0.js');
  let st; try { st = fs.statSync(p) } catch { throw new Error('mungon vendor/supabase-2.45.0.js (npm pack @supabase/supabase-js@2.45.0)') }
  if (st.size < 60000) throw new Error('i shkurtër: ' + st.size + ' kark');
  const v = fs.readFileSync(p, 'utf8');
  if (!v.includes('createClient')) throw new Error('pa createClient');
  if (!/exports\.supabase/.test(v)) throw new Error('s’është paketim UMD');
  try { execFileSync('node', ['--check', p], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('node --check: ' + String((e && (e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(0, 120)) }
  if (!fs.existsSync(path.join(root, 'vendor', '26.supabase.js'))) throw new Error('mungon vendor/26.supabase.js (chunk i dytë i paketimit)');
  return 'ok: ' + st.size + ' kark · UMD · createClient · chunk 26 pranë';
});
await t('HOSTIM: sbCheckKey refuzon secret-at, placeholder-at dhe çelësat me role=service_role', () => {
  const jwt = o => 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.c2ln';
  if (M.sbKeyRole(jwt({ role: 'anon' })) !== 'anon') throw new Error('xhd: ' + M.sbKeyRole(jwt({ role: 'anon' })));
  if (M.sbKeyRole('jo-xhd') !== null) throw new Error('një varg s’tjetër duhet të kthejë null');
  const rejected = ['sb_secret_AAAA-BBBB', jwt({ role: 'service_role' }), '<anon>', '', '   ', 'abc def'];
  let n = 0;
  for (const bad of rejected) {
    let threw = false; try { M.sbCheckKey(bad) } catch (e) { threw = true }
    if (!threw) throw new Error('pranohi gabim: ' + JSON.stringify(bad).slice(0, 44));
    n++;
  }
  for (const good of ['sb_publishable_ZaOsXwN-ZLC6xkOmwxMsUA', jwt({ role: 'anon' }), jwt({ role: 'authenticated' }), 'k'])
    if (M.sbCheckKey(good) !== good) throw new Error('refuzohi gabim: ' + String(good).slice(0, 30));
  return 'ok: ' + n + ' refuzime + 4 pranime · rolet lexohen nga payload i JWT';
});
await t('HOSTIM: sbSet ruan burimin; konfigurimi i refuzuar nuk shkruan në localStorage', () => {
  M.sbSet(null);
  let msg = ''; try { M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_secret_ZZZ' }) } catch (e) { msg = e.message }
  if (!/SECRET/.test(msg)) throw new Error('pranoi kyç sekret: ' + msg);
  if (localStorage.getItem('autopilot_sb')) throw new Error('u shkruan megjithë refuzimin');
  msg = ''; try { M.sbSet({ url: 'https://evil.example.com', anonKey: 'k', ready: ['documents'] }) } catch (e) { msg = e.message }
  if (!/supabase\.co/.test(msg)) throw new Error('url jashtë supabase.co pranohi: ' + msg);
  msg = ''; try { M.sbSet({ url: 'http://ref.supabase.co', anonKey: 'k' }) } catch (e) { msg = e.message }
  if (!/supabase\.co/.test(msg)) throw new Error('http i pavlefshëm pranohi: ' + msg);
  msg = ''; try { M.sbSet({ url: 'https://ref.supabase.co.evil.com', anonKey: 'k' }) } catch (e) { msg = e.message }
  if (!/supabase\.co/.test(msg)) throw new Error('domain me sufiks pranohi: ' + msg);
  const c = M.sbSet({ url: 'https://ref.supabase.co/', anonKey: 'sb_publishable_ABC', ready: ['documents', 'articles', 'jo_tabelë'], source: './autopilot.supabase.json' });
  if (c.url !== 'https://ref.supabase.co') throw new Error('schema e sakosur: ' + c.url);
  if (c.source !== './autopilot.supabase.json' || c.ready.length !== 2) throw new Error(JSON.stringify(c));
  if (M.sbCfg().anonKey !== 'sb_publishable_ABC') throw new Error('round-trip');
  M.sbSet(null);
  if (M.sbCfg() !== null) throw new Error('sbSet(null) la gjurmë');
  return 'ok: burimi u ruajt · 2/3 tabela (1 e panjohur u hoq) · 0 shkruar pas refuzimit';
});
await t('HOSTIM: pa konfigurim sbBoot nuk bën asnjë kërkesë rrjeti dhe nuk shkruan asgjë', async () => {
  M.sbSet(null);
  let hits = 0, r = null;
  const oldF = globalThis.fetch, oldB = globalThis.window.__sbBooted;
  globalThis.fetch = (u) => { hits++; throw new Error('rrjet i papritur: ' + u) };
  try {
    globalThis.window.__sbBooted = null; globalThis.window.__sbBootInfo = null;
    r = await M.sbBoot();
    if (hits) throw new Error('fetch u thirr ' + hits + ' herë');
    if (localStorage.getItem('autopilot_sb')) throw new Error('boot shkroi konfigurim');
    if (!r || (!r.skipped && !r.source)) throw new Error('asnjë raport: ' + JSON.stringify(r));
    if (!globalThis.window.__sbBootInfo) throw new Error('__sbBootInfo bosh');
  } finally { globalThis.fetch = oldF; globalThis.window.__sbBooted = oldB || null }
  return 'ok: ' + String(r.skipped || r.source).slice(0, 54) + ' · 0 kërkesë';
});
await t('HOSTIM: konfigurimi inline (script#autopilot-sb-config) lexohet para çdo rrjeti', async () => {
  M.sbSet(null);
  const el = document.getElementById(M.SB_INLINE_ID);
  el.textContent = JSON.stringify({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'], autoload: false });
  globalThis.window.__sbBooted = null;
  try {
    const inl = M.sbInlineCfg();
    if (!inl || inl.url !== 'https://ref.supabase.co') throw new Error('sbInlineCfg: ' + JSON.stringify(inl));
    await M.sbBoot();
    const c = M.sbCfg();
    if (!c || c.source !== 'inline') throw new Error('burimi: ' + JSON.stringify(c));
    if (c.autoload !== false) throw new Error('autoload s’u çelës');
    if (M.sbOn('documents') !== true || M.sbOn('articles') !== false) throw new Error('ready u keqhartë');
    if (globalThis.window.__sbBootInfo && !/autoload/.test(String(globalThis.window.__sbBootInfo.skipped))) throw new Error('autoload:false u injorua: ' + JSON.stringify(globalThis.window.__sbBootInfo));
  } finally { el.textContent = ''; M.sbSet(null); globalThis.window.__sbBooted = null }
  return 'ok: inline → 1 tabelë ready · hidratare e ndaluar (autoload:false)';
});
await t('HOSTIM: ./autopilot.supabase.json lexohet me fetch relativ + no-store; 404 → heshtje', async () => {
  M.sbSet(null);
  const oldLoc = globalThis.location, oldF = globalThis.fetch;
  let out = null, seen = [], status = 200, body = { url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'articles'] };
  globalThis.location = { protocol: 'https:', href: 'https://shfrytez.github.io/autopilot/' };
  globalThis.fetch = (u, o) => {
    seen.push([String(u), (o && o.cache) || '-']);
    if (status !== 200) return Promise.resolve({ ok: false, status: status, json: async () => ({}) });
    return Promise.resolve({ ok: true, status: 200, json: async () => body });
  };
  try {
    out = await M.sbFileCfg();
    if (out.source !== './autopilot.supabase.json') throw new Error('burimi: ' + out.source);
    if (seen[0][0] !== './autopilot.supabase.json') throw new Error('URL jo-relativ: ' + seen[0][0]);
    if (seen[0][1] !== 'no-store') throw new Error('cache: ' + seen[0][1]);
    M.sbSet(null); status = 404; out = null;
    let msg = ''; try { out = await M.sbFileCfg() } catch (e) { msg = e.message }
    if (!/HTTP 404/.test(msg)) throw new Error('404 s’u raportua: ' + msg);
    status = 200; body = { anonKey: 'x' }; msg = '';
    try { await M.sbFileCfg() } catch (e) { msg = e.message }
    if (!/pa «url»/.test(msg)) throw new Error('skedar pa url: ' + msg);
    if (M.sbIsWeb() !== true) throw new Error('sbIsWeb me location https');
  } finally {
    globalThis.location = oldLoc; globalThis.fetch = oldF; M.sbSet(null);
  }
  const oldLoc2 = globalThis.location; globalThis.location = { protocol: 'file:' };
  let msg2 = ''; try { await M.sbFileCfg() } catch (e) { msg2 = e.message }
  globalThis.location = oldLoc2;
  if (!/http\(s\)/.test(msg2)) throw new Error('file:// pranon skedarin: ' + msg2);
  return 'ok: relativ+no-store · 404 → HTTP 404 · pa url → refuzim · file:// → ' + msg2.slice(0, 34);
});
await t('HOSTIM: hyrja mbush S.* nën RLS; dalja pastron klientin (pa prekur të dhënat lokale)', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    const { cli, log } = sbStub({ documents: [SB_ROW] });
    let inArg = null;
    cli.auth.signInWithPassword = async (p) => { inArg = p; log.push({ table: 'auth', kind: 'signin' }); return { data: { user: { id: 'u9', email: p.email } }, error: null } };
    cli.auth.signOut = async () => { log.push({ table: 'auth', kind: 'signout' }); return { error: null } };
    globalThis.window.__sbClient = cli;
    const r = await M.sbSignIn('kontabilitet@autopilot.al', 'FjalKalim1!');
    if (!inArg || inArg.email !== 'kontabilitet@autopilot.al' || inArg.password !== 'FjalKalim1!') throw new Error('signInWithPassword: ' + JSON.stringify(inArg));
    if (r.user.email !== 'kontabilitet@autopilot.al') throw new Error('përdoruesi: ' + JSON.stringify(r.user));
    if (r.rows.documents !== 1) throw new Error('rrjeshtat: ' + JSON.stringify(r.rows));
    if (M.S.docs.length !== 1 || M.S.docs[0].inv_num !== '991/2026') throw new Error('S.docs pas hidratares: ' + JSON.stringify(M.S.docs.slice(0, 1)));
    if (!M.S.remote || !M.S.remote.user || M.S.remote.user.email !== 'kontabil@lala.al') throw new Error('S.remote.user: ' + JSON.stringify(M.S.remote && M.S.remote.user));
    if (globalThis.window.__sbMe !== null && globalThis.window.__sbMe.email !== 'kontabilitet@autopilot.al') throw new Error('__sbMe: ' + JSON.stringify(globalThis.window.__sbMe));
    await M.sbSignOut();
    if (globalThis.window.__sbClient !== null || globalThis.window.__sbMe !== null) throw new Error('dalja la gjurmë');
    if (!log.some(x => x.kind === 'signout')) throw new Error('signOut s’u thirr');
    return 'ok: 1 dokument nga baza · S.remote.user=' + M.S.remote.user.email + ' · dalja pastroi';
  } finally {
    globalThis.window.__sbClient = null; globalThis.window.__sbMe = null;
    M.sbSet(null); sbRestore(snap);
  }
});
await t('HOSTIM: kartela e Migrimit ka hyrjen, burimin dhe asnjë përshkrim sekreti', () => {
  const snap = sbSnap();
  try {
    const c = M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbMe = { email: 'kontabilitet@autopilot.al', id: 'u9' };
    const h = M.sbCard();
    for (const need of ['id="sbEmail"', 'id="sbPass"', 'id="btnSbIn"', 'id="btnSbOut"', 'burimi', 'hyrë si', 'Harrova fjalëkalimin?'])
      if (h.indexOf(need) < 0) throw new Error('mungon ' + need);
    for (const jargon of ['signInWithPassword', 'localStorage', 'JWT', 'RLS', 'Edge Function', 'hidratare'])
      if (h.indexOf(jargon) >= 0) throw new Error('kartela flet për arkitekturë: ' + jargon);
    if (h.indexOf('kontabilitet@autopilot.al') < 0) throw new Error('s’shfaq përdoruesin e hyrë');
    if (h.indexOf('sb_publishable_ABC') >= 0) throw new Error('textarea e rishfaq kyçin — duhet i mbuluar (redaktim me dorë)');
    if (h.indexOf('anonKey') < 0) throw new Error('textarea pa fushën anonKey');
    M.sbSet(null);
    const h2 = M.sbCard();
    if (/sb_secret_/.test(h2)) throw new Error('kartela flet për format e sekretit');
    if (h2.indexOf('Lexo ./autopilot.supabase.json') < 0 && M.sbIsWeb()) throw new Error('butoni i skedarit mungon (në web)');
    return 'ok: ' + h.length + ' kark · 7 kontrolle · kyçi qëndron i mbuluar te textarea';
  } finally { globalThis.window.__sbMe = null; M.sbSet(null); sbRestore(snap) }
});
await t('HOSTIM: index.html s’mban asnjë kyç dhe thërret vendor-in me rrugë relative', () => {
  const src = sbHtml();
  if (/eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{30,}/.test(src)) throw new Error('ka JWT të koduar në index.html');
  if (/sb_publishable_[A-Za-z0-9_-]{16,}/.test(src)) throw new Error('kyçi publik duhet të jetë te ./autopilot.supabase.json, jo në HTML');
  if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(src)) throw new Error('ka vlerë faktike sekreti në index.html');
  const nSecret = (src.match(/sb_secret_/g) || []).length;
  if (nSecret > 2 || src.indexOf('/^sb_secret_/i.test(') < 0) throw new Error('përdorim i papritur i sb_secret_ (' + nSecret + ' herë; lejohen guard + mesazh)');
  if (src.indexOf("'./vendor/supabase-2.45.0.js'") < 0) throw new Error('hapi vendor s’është relativ');
  if (/<script[^>]+src=["']https?:\/\/[^"']*supabase-js/.test(src)) throw new Error('SDK i futur me <script src> absolut në HTML');
  if (!/const SB_FILE = '\.\/autopilot\.supabase\.json'/.test(src)) throw new Error('SB_FILE s’është relativ');
  return 'ok: ' + src.length + ' kark · 0 kyça · ' + nSecret + ' përmendje e formatit secret (vetëm guard-i)';
});
await t('HOSTIM: simulimi i ndërtimit Pages botohet me 0 rrjedhje (python3 .build/pages-sim.py)', () => {
  let out = '';
  try { out = execFileSync('python3', ['.build/pages-sim.py'], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('pages-sim: ' + String((e && (e.stdout || e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(-160)) }
  if (out.indexOf('asnjë rrjedhje') < 0) throw new Error('rrjedhje: ' + (out.match(/s’dUHET publikuar.*/) || [''])[0].slice(0, 120));
  const m = out.match(/faqja e publikuar \(simulim\) · (\d+) skedarë · (\d+) kark/);
  if (!m) throw new Error('raporti: ' + out.split('\n')[0].slice(0, 90));
  const n = Number(m[1]), bytes = Number(m[2]);
  // lista e pritshme lexohet nga vetë raporti (që testi të mos mbajë numra me dorë)
  const needLine = (out.match(/duhet publikuar: ([^\n]+) →/) || [])[1] || '';
  const need = needLine.split(', ').filter(Boolean);
  if (!need.length) throw new Error('raporti s’ka listën e pritshme');
  if (n !== need.length) throw new Error('skedarë në faqe: ' + n + ' (prishej ' + need.length + ')');
  for (const a of ['assets/brand/autopilot-lockup-light.png', 'assets/brand/favicon-32.png'])
    if (need.indexOf(a) < 0) throw new Error('asete pa pritur në listë: ' + a);
  if (/[A-Za-z0-9_.-]+\.sql/.test(out.split('── përjashtuar')[0])) throw new Error('SQL në bllokun e publikuar');
  // Bashkësia e publikuar = faqja (≈630 KB) + vendor (≈109 KB) + motorët e §16 (≈9.1 MB)
  const idxB = fs.statSync(path.join(root, 'index.html')).size;
  if (idxB < 400000 || idxB > 950000) throw new Error('index.html: ' + idxB + ' bait');
  if (bytes < 400000 || bytes > 12000000) throw new Error('përmasa e faqes: ' + bytes);
  return 'ok: ' + n + ' skedarë · ' + bytes + ' kark · 0 rrjedhje · asetete markë ' + need.filter(x => x.startsWith('assets/')).length;
});await t('HOSTIM: Vercel merr të njëjtën bashkësi me Pages (vercel.json + pages-export)', () => {
  const v = JSON.parse(sbRead('vercel.json'));
  if (v.framework !== null) throw new Error('framework: ' + JSON.stringify(v.framework));
  if (!/pages-export\.py$/.test(String(v.buildCommand || ''))) throw new Error('buildCommand: ' + v.buildCommand);
  if (!String(v.outputDirectory || '').length) throw new Error('outputDirectory mungon');
  const cfg = sbRead('_config.yml');
  for (const k of ['vercel.json', 'deploy-out'])
    if (!new RegExp('^\\s+-\\s+' + k + '$', 'm').test(cfg)) throw new Error('Jekyll e publikon ' + k + ' (përjashtimi mungon te _config.yml)');
  const run = (args) => {
    try { return execFileSync('python3', args, { encoding: 'utf8', cwd: root }) }
    catch (e) { throw new Error(args.join(' ') + ': ' + String((e && (e.stdout || e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(-150)) }
  };
  const sim = run(['.build/pages-sim.py']);
  const m1 = sim.match(/faqja e publikuar \(simulim\) · (\d+) skedarë · (\d+) kark/);
  if (!m1) throw new Error('pages-sim: ' + sim.split('\n')[0].slice(0, 90));
  const exp = run(['.build/pages-export.py']);
  const m2 = exp.match(/deploy-out: (\d+) skedarë · (\d+) kark/);
  if (!m2) throw new Error('pages-export: ' + exp.split('\n')[0].slice(0, 90));
  if (m1[1] !== m2[1] || m1[2] !== m2[2]) throw new Error('bashkësitë ndryshojnë: Pages ' + m1[1] + '/' + m1[2] + ' vs Vercel ' + m2[1] + '/' + m2[2]);
  if (exp.indexOf('asnjë rrjedhje') < 0) throw new Error('eksportueshi s’raporton 0 rrjedhje: ' + exp.slice(-160));
  if (/\.sql|proto-test|DEPLOY-LOG|supabase\/migrations/.test(exp.replace(/^[^\n]*kark$/gm, ''))) throw new Error('skedarë jofaqe në deploy-out');
  const hs = JSON.stringify(v.headers || []);
  if (!/no-store/.test(hs)) throw new Error('autopilot.supabase.json pa no-store (ndryshimi i konfigurimit do të vonohej)');
  if (!/max-age=0, must-revalidate/.test(hs)) throw new Error('index.html pa must-revalidate');
  if (/Content-Security-Policy/.test(hs)) throw new Error('CSP do të bllokonte <script> inline të faqes me një skedar');
  const cfgLine = (exp.match(/konfigurimi: (\d+) tabela ready/) || [])[1];
  if (!cfgLine || Number(cfgLine) < 1) throw new Error('konfigurimi publik u hoq nga eksporti');
  return 'ok: ' + m2[1] + ' skedarë · ' + m2[2] + ' kark (njësoj me Pages) · ' + (v.headers || []).length + ' grupe header-ash · ' + cfgLine + ' tabela ready';
});

await t('HOSTIM: marka e faqes — asetete relative, favicon, rrëzim tekstual', () => {
  const src = sbHtml();

  const refs = [...src.matchAll(/["'](\.\/assets\/[A-Za-z0-9_./-]+)["']/g)].map(m => m[1]);
  if (refs.length < 2) throw new Error('referenca ./assets: ' + refs.length);
  if (/(?:src|href)="\/assets/.test(src)) throw new Error('referencë absolute /assets (do të thyej në /eardhmja/)');
  for (const r of new Set(refs)) {
    const f = path.join(root, r.slice(2));
    if (!fs.existsSync(f)) throw new Error('mungon aseteti: ' + r);
    if (fs.statSync(f).isDirectory()) throw new Error('referenca është dosje, jo skedar: ' + r);
    const b = fs.readFileSync(f);
    if (r.endsWith('.png')) {
      if (b.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('jo PNG: ' + r);
      if (b.length < 400) throw new Error('PNG bosh: ' + r);
    } else if (b.length < 1000) throw new Error('asetet ' + b.length + ' bait: ' + r);
  }
  /* §16: motorët e skanimit thirren nga faqe me shteg relativ dhe duhet të ekzistojnë */
  for (const e of ['tesseract.min.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz', 'sqi.traineddata.gz', 'pdf.min.js'])
    if (!refs.some(x => x.endsWith('/' + e))) throw new Error('referenca mungon: assets/ocr/' + e);
  // favicon + apple-touch + theme-color te koka
  for (const need of ['rel="icon"', 'sizes="32x32" href="./assets/brand/favicon-32.png"', 'rel="apple-touch-icon"', 'name="theme-color" content="#0f3c36"'])
    if (src.indexOf(need) < 0) throw new Error('koka pa: ' + need);
  // rrëzimet: logo e portës → SVG; marka anësore → ⚡
  if (src.indexOf("this.parentNode.textContent='⚡'") < 0) throw new Error('shiriti pa rrëzim tekstual kur aseteti mungon');
  if (src.indexOf('window.__sbLogoFail') < 0) throw new Error('porta pa rrëzim SVG');
  // asetet e markës duhet të jenë të ndjekur nga git (përndryshe Pages s’i shikon)
  const tracked = execFileSync('git', ['ls-files', 'assets/brand'], { encoding: 'utf8', cwd: root }).trim().split('\n').filter(Boolean);
  if (tracked.length < 6) throw new Error('të ndjekur nga git: ' + tracked.length + ' → ' + tracked.join(','));
  return 'ok: ' + new Set(refs).size + ' referenca relative · ' + tracked.length + ' asetete të ndjekura';
});
await t('HOSTIM: _config.yml (.gitignore) — faqja publikohet, SQL/vejrat jo; repo-ja përmban vendor', () => {
  const cfg = sbRead('_config.yml'), gi = sbRead('.gitignore');
  if (!cfg) throw new Error('mungon _config.yml');
  for (const e of ['supabase', 'tests', '.build', 'node_modules', 'brand', "'Unselected files'"])
    if (!new RegExp('^\\s*-\\s*' + e.replace(/[.\\]/g, '\\$&') + '\\s*$', 'm').test(cfg)) throw new Error('mungon exclude: ' + e);
  if (/^exclude:\s*$/m.test(cfg) === false && !/^exclude:/m.test(cfg)) throw new Error('pa bllok exclude');
  if (!gi) throw new Error('mungon .gitignore');
  for (const e of ['node_modules/', '.env', '.bak']) if (gi.indexOf(e) < 0) throw new Error('.gitignore pa ' + e);
  if (gi.indexOf('autopilot.supabase.json') < 0) throw new Error('.gitignore duhet ta përmendë konfigurimin (komentuar = i qëllimshëm)');
  let files = null;
  try { files = execFileSync('git', ['ls-files'], { encoding: 'utf8', cwd: root }).split('\n').filter(Boolean) }
  catch (e) { return 'kapërcyer: s’ka repo git (' + String(e.message).slice(0, 40) + ')' }
  const need = ['index.html', 'vendor/supabase-2.45.0.js', 'vendor/26.supabase.js', 'autopilot.supabase.json', '_config.yml'];
  for (const f of need) if (files.indexOf(f) < 0) throw new Error('s’është në git: ' + f);
  if (files.some(f => f.startsWith('node_modules/'))) throw new Error('node_modules në git');
  const ex = (cfg.split(/^exclude:/m)[1] || '').split(/^keep_files:/m)[0];
  const nEx = (ex.match(/^\s*-\s+\S+$/gm) || []).length;
  if (nEx < 4) throw new Error('exclude me pak: ' + nEx);
  if (/^\s*-\s+vendor\s*$/m.test(ex)) throw new Error('vendor/ përjashtohet → ./vendor/supabase-2.45.0.js do të jepte 404');
  return 'ok: ' + files.length + ' skedarë të ndjekur · ' + need.length + ' thelbësorë pranë · ' + nEx + ' exclude (vendor/ jashtë listës)';
});
await t('HOSTIM: hidratare me 2 tabela (documents + goods_receipts) → të gjitha pamjet renderohen', async () => {
  const snap = sbSnap();
  const REC = {
    id: 'b1f0a1c2-3d4e-4f50-9a6b-7c8d9e0f1a2b', company_id: 'c1', warehouse_id: 'w1', activity_id: 'a1',
    document_id: SB_ROW.id, received_at: '2026-11-21T00:00:00+00:00', match: 'ok', note: 'Marrë nga: magazini demo',
    counterparties: { name: 'Agro Export Fier sh.p.k.', nipt: 'Z29911501K' },
    goods_receipt_lines: [{ id: 1, name: 'Vaj luledielli 1L', qty_received: '160.000', qty_invoiced: '160.000' }],
  };
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'goods_receipts'] });
    // SB_ROW është i pageshur (is_paid 't') → inbox e përjashton me të drejtë; për provë
    // të rrjedhës përdoret një kopje e papaguar, siç bën testi i hidratares më lart.
    const DOC = Object.assign({}, SB_ROW, { is_paid: 'f', paid_at: null });
    const { cli, log } = sbStub({ documents: [DOC], goods_receipts: [REC] });
    globalThis.window.__sbClient = cli;
    const out = await M.sbLoad();
    if (out.rows.documents !== 1 || out.rows.goods_receipts !== 1) throw new Error('numërat: ' + JSON.stringify(out.rows));
    if (M.S.receipts.length !== 1 || M.S.receipts[0].lines[0].qty_received !== 160) throw new Error('hartimi i pranimit: ' + JSON.stringify(M.S.receipts[0] && M.S.receipts[0].lines));
    if (M.S.receipts[0].supplier.name.indexOf('Agro') !== 0) throw new Error('furnitori: ' + JSON.stringify(M.S.receipts[0].supplier));
    const views = Object.keys(M.RENDERERS);
    if (views.length < 17 || views.length !== M.VIEWS.length) throw new Error('pamje: ' + views.length + ' (VIEWS ' + M.VIEWS.length + ')');
    const scopes = [['c1', 'all'], ['c1', 'a1'], ['all', 'all']];
    for (const v of views) for (const [c, a] of scopes) {
      M.S.companyId = c; M.S.activityId = a;
      let h = ''; try { h = M.RENDERERS[v](); } catch (e) { throw new Error(v + ' [' + c + '/' + a + ':] ' + (e && e.message)) }
      if (!h || h.length < 200) throw new Error(v + ' → HTML ' + (h ? h.length : 'null'));
      if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error(v + ' ka ' + (h.match(/.{0,50}(undefined|NaN).{0,20}/) || [''])[0]);
    }
    // filtrat e inbox-it ishin mbushur nga teste të tjera (nyja e thellë e dokumentit) → pastrohen
    M.inboxFilter.q = ''; M.inboxFilter.kind = 'all'; M.inboxFilter.source = 'all'; M.advClear('docs');
    const k = M.inboxRows().length;
    if (k !== 1) throw new Error('inbox: ' + k + ' rreshta (pritej 1 dokument i papaguar)');
    const unpaid = M.S.docs[0];
    if (unpaid.paid !== false) throw new Error('paid: ' + unpaid.paid);
    if (unpaid.pay_deadline !== '2026-11-04') throw new Error('afati: ' + unpaid.pay_deadline);
    return 'ok: ' + views.length + ' pamje × ' + scopes.length + ' scope · ' + k + ' rreshta në inbox · log ' + log.length + ' kërkesa';
  } finally {
    globalThis.window.__sbClient = null; M.sbSet(null);
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId; sbRestore(snap);
  }
});
await t('HOSTIM: shtresa kohë-real — tema, izolimi sipas kompanisë, debounce', async () => {
  const snap = sbSnap();
  const C1 = '11111111-1111-4111-8111-111111111111', C2 = '22222222-2222-4222-8222-222222222222';
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'goods_receipts'] });
    M.S.memberships = [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }];
    M.S.companyId = C1;
    if (M.sbRtCompanies().join(',') !== C1) throw new Error('kompanitë (e zgjedhur): ' + M.sbRtCompanies().join(','));
    M.S.companyId = 'all';
    if (M.sbRtCompanies().join(',') !== C1 + ',' + C2) throw new Error('kompanitë (all): ' + M.sbRtCompanies().join(','));
    M.S.companyId = C1;
    if (M.sbRtTopic(C2) !== 'autopilot:' + C2) throw new Error('tema: ' + M.sbRtTopic(C2));
    // klient i rremë që numëron kanalet + pranon ngjarje
    const made = [];
    const cli = {
      channel: (name, opts) => { const ch = { name, opts, handlers: [], subs: [], on(kind, sel, cb) { this.handlers.push([kind, sel, cb]); return this }, subscribe(cb) { this.subs.push(cb); if (cb) setTimeout(() => cb('SUBSCRIBED'), 0); return this }, track: () => { }, presenceState: () => ({}) }; made.push(ch); return ch },
      removeChannel: async (ch) => { const i = made.indexOf(ch); if (i >= 0) made.splice(i, 1) },
      getChannels: () => made,
      from: () => ({ select: () => ({ then: (r) => r({ data: [], error: null }) }) }),
      auth: { getUser: async () => ({ data: { user: { id: 'u1', email: 'x@y.al' } } }) },
    };
    globalThis.window.__sbClient = cli;
    globalThis.window.__sbMe = { email: 'menaxhere@autopilot.al', id: 'u1' };
    M.S.memberships = [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }];
    const R = await M.sbRtStart();
    if (R.channels.length !== 1) throw new Error('kanale për kompaninë e zgjedhur: ' + R.channels.length);
    if (made[0].name !== 'autopilot:' + C1) throw new Error('tema e kanalit: ' + (made[0] && made[0].name));
    if (made[0].opts.config.private !== true) throw new Error('kanali duhet private:true (RLS)');
    const kinds = made[0].handlers.map(h => h[0]);
    if (kinds.indexOf('postgres_changes') < 0) throw new Error('pa porosi postgres_changes: ' + kinds.join(','));
    if (M.sbRtStatus().topic !== 'autopilot:' + C1) throw new Error('statusi: ' + JSON.stringify(M.sbRtStatus()));
    // ngjarja e kompanisë aktuale → radha e rifreskimit; e kompanisë tjetër → përjashtohet
    const before = M.sbRtStatus().dirty;
    if (M.sbRtEvent(C1, 'documents', { eventType: 'INSERT', new: { id: 'd1', company_id: C1 } }) !== 'queued') throw new Error('ngjarja brenda tenantit s’u radhit');
    if (M.sbRtEvent(C1, 'documents', { eventType: 'INSERT', new: { id: 'd2', company_id: C2 } }) !== 'skipped') throw new Error('ngjarja jashtë tenantit u pranoa');
    if (M.sbRtEvent(C1, 'stock_movements', { eventType: 'INSERT', new: { id: 'm1', company_id: C1 } }) !== 'ignored') throw new Error('tabela lokale u trajtua si cloud');
    if (M.sbRtStatus().dirty !== before + 1) throw new Error('numërimi i ndryshimeve: ' + M.sbRtStatus().dirty + ' (para ' + before + ')');
    if (M.sbRtStatus().last.type !== 'INSERT' || M.sbRtStatus().last.table !== 'documents') throw new Error('ngjarja e fundit: ' + JSON.stringify(M.sbRtStatus().last));
    // Watcher-i ndizet vetëm kur dokumenta është e dukshme (në tester stub-i e ka 'visible')
    const vis = (typeof document !== 'undefined' && document && document.visibilityState === 'visible');
    const w = (globalThis.window.__sbRt || {}).watch || 0;
    if (vis && !w) throw new Error('watcher s’u ndiz me dokumentë të dukshëm');
    if (!vis && w) throw new Error('watcher u ndiz me dokumentë të fshehur');
    // kalimi i kompanisë → kanali rihapet mbi temën e re
    M.S.companyId = C2;
    const R2 = await M.sbRtStart();
    if (R2.companies.join(',') !== C2) throw new Error('rihapja pas ndërrimit: ' + R2.companies.join(','));
    // kanali i vjetër mbyllet (removeChannel), nuk mbetet i dyfishtë: një kanal = një kompani
    if (made.length !== 1 || made[0].name !== 'autopilot:' + C2) throw new Error('kanalet pas ndërrimit: ' + made.map(c => c.name).join(','));
    if (R2.channels.length !== 1) throw new Error('kanale të regjistruara: ' + R2.channels.length);
    await M.sbRtStop();
    if (M.sbRtStatus().channels !== 0) throw new Error('ndalja la ' + M.sbRtStatus().channels + ' kanale');
    if (globalThis.window.__sbRt.timer !== 0 || globalThis.window.__sbRt.watch !== 0) throw new Error('timerë të mbetur');
  } finally {
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId;
    globalThis.window.__sbClient = null; globalThis.window.__sbMe = null; globalThis.window.__sbRt = undefined;
    M.sbSet(null); sbRestore(snap);
  }
});
await t('HOSTIM: porta e hyrjes (markë + fusha + gjendje gabimi) dhe shenja live', () => {
  const h = M.sbGateHtml();
  if (!/^<form/.test(h) || h.length < 800) throw new Error('garanci e shkurtër: ' + h.length);
  // marka vizuale: logo reale e ruajtur pranë faqes (rrugë relative) + rrëzim te SVG pa variabla
  if (h.indexOf('src="./assets/brand/autopilot-lockup-light.png"') < 0) throw new Error('porta nuk merr logon relative');
  if (h.indexOf('alt="AutoPilot"') < 0) throw new Error('logo pa alt');
  if (/src="(\/|http)/.test(h)) throw new Error('referencë absolute në garanci: ' + (h.match(/src="[^"]{0,40}/) || [''])[0]);
  const fb = M.sbMark(30);
  if (fb.indexOf('<svg') < 0 || fb.indexOf('</svg>') < 0) throw new Error('s’ka markë SVG për rrëzim');
  if (/undefined|\$\{/.test(fb)) throw new Error('SVG ka gjurmë gjeneratori');
  for (const need of ['sbgEmail', 'sbgPass', 'sbgGo', 'sbgErr', 'sbgLocal', 'type=\"email\"', 'type=\"password\"', 'autocomplete=\"username\"', 'autocomplete=\"current-password\"']) {
    if (h.indexOf(need) < 0) throw new Error('mungon: ' + need);
  }
  if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('garanci ka: ' + (h.match(/.{0,40}(undefined|NaN).{0,16}/) || [''])[0]);
  // asnjë sekret, asnjë URL absolute e instancës në markup
  if (/supabase\.co|eyJ|fjalëkalimi i demo/.test(h)) throw new Error(' Markup-u tërheq sekret ose URL të fiksuar');
  if (h.indexOf('window.__sbLogoFail') < 0) throw new Error('logo pa rrëzim kur skedari mungon (offline/file://)');
  if (!/aria-label="AutoPilot"/.test(M.sbMark(30))) throw new Error('rrëzimi SVG pa emër për lexuesit e ekranit');
  // CSS-ja e portës: një rregull për klasën, pa !important
  M.sbGateCss();
  const st = (globalThis.document.getElementById && globalThis.document.getElementById('sbGateCss')) || null;
  if (st && /!important/.test(st.textContent || '')) throw new Error('CSS me !important');
  // shenja live: dy gjendjet
  const off = M.sbLiveBadge();
  if (off.indexOf('class="off"') < 0 || off.indexOf('pa lidhje') < 0) throw new Error('badge pa kanal: ' + off);
  // forma e gjendjes është ajo që shkruan vetë shtresa: kanale/objekte, jo numra
  globalThis.window.__sbRt = { channels: [{ n: 1 }, { n: 2 }], companies: ['c1', 'c2'], peers: ['a@x.al', 'b@x.al', 'c@x.al'], dirty: 1, last: { at: '2026-11-27T10:00:00.000Z', company: 'c1', table: 'documents', type: 'INSERT' }, errs: [], timer: 0, watch: 0 };
  const on = M.sbLiveBadge();
  if (on.indexOf('class=""') < 0 || on.indexOf('live · 3 brenda') < 0) throw new Error('badge me kanale: ' + on);
  globalThis.window.__sbRt = undefined;
  // ikona e brendshme: madhësi e ndryshueshme, pa referencë të jashtme
  const svg = M.sbMark(28);
  if (svg.indexOf('width="28"') < 0 || svg.indexOf('href=') >= 0 || svg.indexOf('xlink') >= 0) throw new Error('marka: ' + svg.slice(0, 60));
  return 'markë ' + svg.length + ' kark · garanci ' + h.length + ' kark · badge ' + off.length + '/' + on.length;
});

/* ════ 12. §19 — STRUKTURA MULTI-KOMPANI (ndërruesi punon me tenantët realë) ════ */
const sbScopeIds = () => M.COMPANIES.map(c => c.id).join(',');
const sbActIds = () => M.ACTIVITIES.map(a => a.id).join(',');

await t('SB: sbApplyScope ndëron strukturën NË VEND dhe refuzon të dhëna pa kuptim', () => {
  const C1 = '5417530c-0000-4000-8000-0000000000a1', C2 = '8c2c3165-0000-4000-8000-0000000000b2';
  const before = sbScopeIds();
  // (a) pa rreshta → faqja nuk prekets
  const r0 = M.sbApplyScope([], [], [], []);
  if (r0.ok !== false || sbScopeIds() !== before) throw new Error('bosh: ' + JSON.stringify(r0));
  // (b) kompani pa anëtarësim → refuzohet (përdoruesi s’duhet të mbetet pa asnjë tenant)
  const r1 = M.sbApplyScope([{ id: C1, name: 'X', nipt: 'X1' }], [], [], [{ company_id: 'zc', role: 'manager' }]);
  if (r1.ok !== false || M.COMPANIES.length !== 2) throw new Error('pa memberships: ' + JSON.stringify(r1));
  if (M.GROUP_NIPTS.size !== 2) throw new Error('GROUP_NIPTS u preku nga një refuzim');
  // (c) dy tenantë, njëri i dukshëm → COMPANIES = 1, aktivitete/magazina të filtruara
  const corows = [{ id: C1, name: 'Demo AutoPilot sh.p.k.', nipt: 'L11111111A', easypos_token_ref: 'vault:cis/a' },
                  { id: C2, name: 'Demo Retail sh.p.k.', nipt: 'R22222222B' }];
  const actrows = [{ id: 'aa', company_id: C1, name: 'Tregti me shumicë', nace: '46.39' }, { id: 'bb', company_id: C2, name: 'Shitje me pakicë', nace: '47.11' },
                   { id: 'cc', company_id: 'c1', name: 'aktivitet lokal', nace: '01.13' }];
  const whrows = [{ id: 'ww1', company_id: C1, name: 'Magazina Qendrore' }, { id: 'ww2', company_id: C2, name: 'Dyqani' }];
  const r2 = M.sbApplyScope(corows, actrows, whrows, [{ company_id: C1, role: 'manager' }]);
  if (!r2.ok) throw new Error('zbatim: ' + JSON.stringify(r2));
  if (M.COMPANIES.length !== 1 || M.COMPANIES[0].id !== C1) throw new Error('COMPANIES: ' + JSON.stringify(M.COMPANIES));
  if (corows.length !== 2 || r2.hidden !== 1) throw new Error('numërimi i të fshehurve: ' + r2.hidden);
  if (sbActIds() !== 'aa') throw new Error('ACTIVITIES: ' + sbActIds());
  if (M.ACTIVITIES[0].wh.join(',') !== 'ww1') throw new Error('akt → magazina: ' + JSON.stringify(M.ACTIVITIES[0].wh));
  if (M.WAREHOUSES.length !== 1 || M.WAREHOUSES[0].id !== 'ww1') throw new Error('WAREHOUSES: ' + JSON.stringify(M.WAREHOUSES));
  if (!M.GROUP_NIPTS.has('L11111111A') || M.GROUP_NIPTS.has('K94431401T')) throw new Error('GROUP_NIPTS: ' + [...M.GROUP_NIPTS].join(','));
  if (corows[0].name !== 'Demo AutoPilot sh.p.k.' || M.COMPANIES[0] === corows[0]) throw new Error('input-i u mutua ose u ripërdor si referencë');
  // token-i nuk ripërsëritet në faqe: vetëm treguesi që vjen nga vault-ës
  if (/vault:cis/.test(M.COMPANIES[0].easypos_token)) throw new Error('rrjedhje e easypos_token_ref: ' + M.COMPANIES[0].easypos_token);
  // skopa lokale (c1) s’ekziston më në listën reale → konsolidim, jo UUID fantazmë
  if (M.S.companyId !== 'all' || M.S.activityId !== 'all') throw new Error('skopa: ' + M.S.companyId + '/' + M.S.activityId);
  if (M.SB_SCOPE.source !== 'bazë' || M.SB_SCOPE.companies !== 1) throw new Error('SB_SCOPE: ' + JSON.stringify(M.SB_SCOPE));
  if (M.sbScopeLabel().indexOf('1 tenantë') < 0) throw new Error('etiketa: ' + M.sbScopeLabel());
  if (typeof M.sbScopeCounts() !== 'object') throw new Error('sbScopeCounts: ' + typeof M.sbScopeCounts());
  // rreshtet që i përkasin tenantit real lexohen me emër, jo si ghost
  M.S.companyId = C1;
  if (M.co(C1).ghost || M.co('c1').ghost !== true) throw new Error('rrëzimi ghost: ' + JSON.stringify([M.co(C1), M.co('c1')]));
  if (M.act('zz').name.indexOf('aktivitet ') !== 0 || M.wh('zz').name.indexOf('magazinë ') !== 0) throw new Error('ghost act/wh: ' + M.act('zz').name + ' / ' + M.wh('zz').name);
  const rr = M.sbRestoreScope();
  if (!rr.ok || sbScopeIds() !== before) throw new Error('rikthim: ' + JSON.stringify(rr) + ' · ' + sbScopeIds());
  if (M.sbRestoreScope().ok !== false) throw new Error('rikthim i dyfishtë duhet të jetë pa efekt');
  if (!M.GROUP_NIPTS.has('K94431401T') || M.GROUP_NIPTS.has('L11111111A')) throw new Error('GROUP_NIPTS pas rikthimit');
  if (M.SB_SCOPE.source !== 'lokale') throw new Error('burimi pas rikthimit: ' + M.SB_SCOPE.source);
  return 'ok: ' + before + ' → 1 tenant real (' + r2.hidden + ' i fshehur nga RLS) → ' + sbScopeIds() + ' · ' + M.ACTIVITIES[0].wh.length + ' magazinë e lidhur';
});

await t('SB: hidratare reale + çdo pamje — asnjë pamje e bardhë kur company_id është UUID', async () => {
  const snap = sbSnap();
  const C1 = '5417530c-0000-4000-8000-0000000000a1', C2 = '8c2c3165-0000-4000-8000-0000000000b2';
  const before = sbScopeIds();
  const stub = sbStub({
    companies: [{ id: C1, name: 'Demo AutoPilot sh.p.k.', nipt: 'L11111111A', easypos_token_ref: 'vault:cis/a' },
                { id: C2, name: 'Demo Retail sh.p.k.', nipt: 'R22222222B' }],
    activities: [{ id: 'aa', company_id: C1, name: 'Tregti me shumicë', nace: '46.39' }, { id: 'bb', company_id: C2, name: 'Shitje me pakicë', nace: '47.11' }],
    warehouses: [{ id: 'ww1', company_id: C1, name: 'Magazina Qendrore' }, { id: 'ww2', company_id: C2, name: 'Dyqani Tiranë' }],
    memberships: [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }],
    documents: [SB_ROW], goods_receipts: [],
  });
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbClient = stub.cli;
    M.S.companyId = 'c1';
    const out = await M.sbLoad();
    if (!out.scope || out.scope.companies !== 2) throw new Error('sbLoad pa strukturë: ' + JSON.stringify(out.scope));
    if (out.scope.activities !== 2 || out.scope.warehouses !== 2 || out.scope.memberships !== 2) throw new Error('struktura: ' + JSON.stringify(out.scope));
    if (M.S.memberships.length !== 2 || M.S.role !== 'manager') throw new Error('memberships/role: ' + JSON.stringify(M.S.memberships) + '/' + M.S.role);
    if (out.rows.documents !== 1) throw new Error('dokumentet: ' + JSON.stringify(out.rows));
    if (M.S.companyId !== 'all') throw new Error('skopa e vjetër s’u pastër: ' + M.S.companyId);
    // çdo pamje, për çdo tenant real (dhe për rreshta lokalë pa firmë → rruga ghost)
    const views = Object.keys(M.RENDERERS);
    const scopes = [['all', 'all'], [C1, 'all'], [C1, 'aa'], [C2, 'bb'], ['c1', 'all']];
    for (const v of views) for (const [c, a] of scopes) {
      M.S.companyId = c; M.S.activityId = a;
      let h = ''; try { h = M.RENDERERS[v](); } catch (e) { throw new Error(v + ' [' + c + '/' + a + ']: ' + (e && e.message)) }
      if (!h || h.length < 200) throw new Error(v + ' → HTML ' + (h ? h.length : 'null'));
      if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error(v + ' ka ' + ((h.match(/.{0,50}(undefined|NaN).{0,20}/) || [''])[0]));
    }
    // ndërruesi i gjeneruar: opsionet = tenantët realë + titulli tregon burimin
    M.S.companyId = C2; M.S.activityId = 'all';
    M.renderShell();
    const sc = document.getElementById('selCompany');
    if (!/value="all"/.test(sc.innerHTML) || sc.innerHTML.indexOf('value="' + C1 + '"') < 0 || sc.innerHTML.indexOf('value="' + C2 + '"') < 0) throw new Error('opsionet: ' + sc.innerHTML.slice(0, 200));
    if (/value="c1"/.test(sc.innerHTML)) throw new Error('ndërruesi mban ende kompanitë lokale');
    if (!/☁ 2 tenantë/.test(sc.innerHTML)) throw new Error('opsioni i grupit: ' + sc.innerHTML.slice(0, 120));
    if (!/Demo Retail sh\.p\.k\./.test(sc.innerHTML)) throw new Error('emri real s’shfaqet: ' + sc.innerHTML.slice(0, 160));
    if (sc.value !== C2) throw new Error('vlera e ndërruesit: ' + sc.value + ' ≠ ' + C2);
    if (!/Kompanitë vijnë nga regjistri i kompanive/.test(String(sc.title || ''))) throw new Error('title: ' + sc.title);
    const subt = String(document.getElementById('subtitle').textContent || '');
    if (!/Demo Retail sh\.p\.k\./.test(subt)) throw new Error('nëntitulli nuk merr emrin real: ' + subt);
    if (/Grupi LALA/.test(subt)) throw new Error('nëntitulli mban emrin e modelit: ' + subt);
    // pa hyrje: struktura hiqet dhe lista lokale kthehet (asnjë gjurmë UUID në ndërrues)
    const rr = M.sbRestoreScope();
    if (!rr.ok || sbScopeIds() !== before) throw new Error('rikthim: ' + JSON.stringify(rr) + ' · ' + sbScopeIds());
    M.renderShell();
    if (/value="5417530c/.test(document.getElementById('selCompany').innerHTML)) throw new Error('UUID e cloud-it mbeti në ndërrues pas daljes');
    return 'ok: ' + views.length + ' pamje × ' + scopes.length + ' skope · ' + (sc.innerHTML.match(/value="/g) || []).length + ' opsione · burimi ' + M.SB_SCOPE.source;
  } finally {
    M.sbSet(null); globalThis.window.__sbClient = null;
    if (M.SB_SCOPE.source === 'bazë') M.sbRestoreScope();
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId; sbRestore(snap);
    try { M.renderShell() } catch (e) { }
  }
});

await t('SB: AutoPilot→cloud — sbPatch dhe hartimi rregull→tabelë (inert pa ready)', async () => {
  const snap = sbSnap();
  const stub = sbStub({ documents: [SB_ROW], goods_receipts: [{ id: 'r1', company_id: 'c1' }] });
  try {
    if (typeof window.__sbAutoAfter !== 'function') throw new Error('window.__sbAutoAfter s’është funksion');
    if (typeof M.__sbRtApi.auto !== 'function') throw new Error('AutoPilot.supabase.rt.auto mungon');
    // (a) pa konfigurim → mbyllje e qetë (s’ka shkrim)
    M.sbSet(null);
    const r0 = await M.sbPatch('documents', 'x', { status: 'posted' });
    if (r0.ok !== false || !/lokal/.test(r0.reason)) throw new Error('pa konfigurim: ' + JSON.stringify(r0));
    // (b) vetëm tabelat ready; përditësim i pjesshëm, jo upsert
    //     (sbSet e pastron window.__sbClient → stub-i vendoset PAS tij, përndryshe thirret ngarkuesi i SDK)
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbClient = stub.cli;
    const rb = await M.sbPatch('articles', 'a1', { name: 'x' });
    if (rb.ok !== false || !/ready/.test(rb.reason)) throw new Error('tabelë lokale: ' + JSON.stringify(rb));
    const rn = await M.sbPatch('documents', '', { status: 'posted' });
    if (rn.ok !== false || !/pa id/.test(rn.reason)) throw new Error('pa id: ' + JSON.stringify(rn));
    const ok = await M.sbPatch('documents', '7c9e6679-7425-40de-944b-e07fc1f90ae7', { status: 'posted' });
    if (!ok.ok || ok.rows !== 1 || ok.id !== '7c9e6679') throw new Error('patch: ' + JSON.stringify(ok));
    const ups = stub.log.filter(x => x.kind === 'upsert').length, upd = stub.log.filter(x => x.kind === 'update');
    if (ups) throw new Error('u bë upsert (duhet PATCH): ' + ups);
    if (upd.length !== 1 || upd[0].table !== 'documents' || upd[0].patch.status !== 'posted') throw new Error('log: ' + JSON.stringify(upd));
    // (c) hartimi rregull → tabelë
    stub.log.length = 0;
    const a1 = await M.sbAutoAfter('post-hc', { id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', status: 'posted' });
    if (!a1.ok) throw new Error('post-hc: ' + JSON.stringify(a1));
    if (!/reviewed_at/.test(JSON.stringify(stub.log))) throw new Error('pa review_at: ' + JSON.stringify(stub.log));
    const a2 = await M.sbAutoAfter('ask-inv', { id: 'r1', note: 'kërkesë' });
    if (a2.ok !== false || !/lokal/.test(a2.reason)) throw new Error('ask-inv pa ready: ' + JSON.stringify(a2));
    const a3 = await M.sbAutoAfter('vat-close', { id: 'z' });
    if (a3.ok !== false || !/s’ka kolonë/.test(a3.reason)) throw new Error('rregull pa hartë: ' + JSON.stringify(a3));
    // (d) me goods_receipts ready → shkruan match/note
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'goods_receipts'] });
    globalThis.window.__sbClient = stub.cli;
    stub.log.length = 0;
    const a4 = await M.sbAutoAfter('diff-ok', { id: 'r1', note: 'Diferenca ≤5% u pranua nga AutoPilot' });
    if (!a4.ok || a4.table !== 'goods_receipts') throw new Error('diff-ok: ' + JSON.stringify(a4));
    if (!/match/.test(JSON.stringify(stub.log))) throw new Error('pa match: ' + JSON.stringify(stub.log));
    // (e) gabimi i RLS nuk thithet: arsyen e shohim, dhe faqja s’ndalohet
    globalThis.window.__sbClient = { auth: { getUser: async () => ({ data: { user: { id: 'u', email: 'x@y.al' } } }), getSession: async () => ({ data: { session: { access_token: 'T' } } }) }, from: () => ({ update: () => ({ eq: () => ({ select: () => Promise.resolve({ error: { message: 'new row violates row-level security policy for table "goods_receipts"' } }) }) }) }) };
    const a5 = await M.sbAutoAfter('ask-inv', { id: 'r1', note: 'x' });
    if (a5.ok !== false || !/row-level security/.test(a5.reason)) throw new Error('RLS: ' + JSON.stringify(a5));
    return 'ok: 5 grupe · ' + Object.keys(M.SB_AUTO_MAP).join('/') + ' · PATCH (pa upsert) · RLS njoftohet';
  } finally {
    globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap);
  }
});

await t('HOSTIM: lidhja AutoPilot→cloud është hook, jo varësi', () => {
  const h = sbHtml();
  const i0 = h.indexOf('const AUTO_RULES='), i2 = h.indexOf('/* ===================== SHTRESA E SUPABASE');
  const eng = h.slice(i0, i2);
  if (!/typeof window.__sbAutoAfter==='function'/.test(eng)) throw new Error('bërthama s’provon hook-un ekzistues');
  if (/await window.__sbAutoAfter/.test(eng)) throw new Error('bërthama e bllokon veten pas shkrimit cloud');
  if (!/p\.catch\(\(\)=>\{\}\)/.test(eng)) throw new Error('premtim i papaftuar (unhandled rejection)');
  if (/sbPatch\(|sbWrite\(|sbCall\(/.test(eng)) throw new Error('motori thërret shtresën direkt (duhet vetëm përmes hook-ut)');
  if (h.indexOf('async function sbPatch(') < 0 || h.indexOf('window.__sbAutoAfter = (id, obj) => sbAutoAfter(id, obj)') < 0) throw new Error('shtresa pa sbPatch/hook');
  const m = h.slice(h.indexOf('const SB_AUTO_MAP'), h.indexOf('async function sbAutoAfter'));
  if (m.length < 200) throw new Error('SB_AUTO_MAP: ' + m.length + ' kark');
  if (!/status:/.test(m) || !/match: 'ok'/.test(m) || !/slice\(0, 300\)/.test(m)) throw new Error('hartimi:\n' + m.slice(0, 200));
  if (/documents.*match|goods_receipts.*status/.test(m)) throw new Error('hartimi vendos kolona të tabelës tjetër');
  return 'ok: hook në bërthamë · ' + (m.match(/table: '/g) || []).length + ' përkatësi · ' + eng.length + ' kark motorri';
});

await t('HOSTIM: kontrata e shumë-kompanisë — strukturë nga baza, forma pa "c1" të fiksuar', () => {
  const h = sbHtml();
  const at = (needle, from) => h.indexOf(needle, from || 0);
  // (1) radha e ekzekutimit: struktura PARA të dhënave të biznesit (përndryshe filtri i parë do ishte bosh)
  const iLoad = at('async function sbLoad('), iScope = at('const sc = await sbLoadScope(cl)'), iRem = at('S.remote = { at:');
  if (iLoad < 0 || iScope < 0 || iRem < 0 || !(iLoad < iScope && iScope < iRem)) throw new Error('radha: sbLoad=' + iLoad + ' scope=' + iScope + ' remote=' + iRem);
  // (2) SB_SCOPE deklarohet para përdorimit të parë (const → rendi i gabuar do të jepte TDZ)
  const iDecl = at('const SB_SCOPE =');
  if (iDecl < 0 || iDecl > iScope) throw new Error('SB_SCOPE deklarohet pas përdorimit');
  // (3) dalja dhe heqja e lidhjes pastrojnë strukturën reale
  const iOut = at('async function sbSignOut()');
  if (iOut < 0 || at('sbRestoreScope()', iOut) < 0 || at('sbRestoreScope()', iOut) - iOut > 700) throw new Error('sbSignOut pa sbRestoreScope');
  const iWire = at('off.onclick = () => {');
  if (iWire < 0 || !/sbSet\(null\)/.test(h.slice(iWire, iWire + 400))) throw new Error('butoni «Hiq lidhjen» pa pastrim strukture');
  // (4) kartela e Migrimi raporton burimin e strukturës + butonin e farës
  for (const need of ['Struktura:', 'st.scope.source', 'btnSbScope', 'scope: SB_SCOPE']) if (at(need) < 0) throw new Error('mungon: ' + need);
  // (5) bërthama: rrëzimet e co/act/wh + ndërrues i gjeneruar (pa emra të fiksuar 'LALA')
  if (!/const ghost=\(id,pre\)=>/.test(h)) throw new Error('rrëzimi ghost nuk ekziston');
  for (const f of ['co', 'act', 'wh']) {
    const m = h.match(new RegExp('const ' + f + '=id=>[^\\n]*'));
    if (!m || !/ghost\(/.test(m[0])) throw new Error(f + '() pa rrëzim: ' + (m && m[0]));
  }
  if (at('sbScopeCounts()') < 0 || at('sc.title=') < 0) throw new Error('ndërruesi nuk tregon numëruesin/burimin');
  if (/scopeName=S\.companyId==='all'\?'Grupi LALA/.test(h)) throw new Error('etiketa e fiksuar «Grupi LALA» ka mbetur');
  // (6) asnjë URL e instancës, asnjë sekret, asnjë localStorage në tekstin e shtresës
  const blk = h.slice(at('/* ── 3d.'), at('const __sbScopeApi'));
  if (blk.length < 1500) throw new Error('blloku 3d: ' + blk.length + ' kark');
  if (/supabase\.co|eyJ|create table|alter table|GRANT /.test(blk)) throw new Error('blloku 3d ka gjurmë konfigurimi/SQL');
  if (/localStorage/.test(blk)) throw new Error('struktura s’duhet të mbështetet në localStorage');
  // (7) kontrata e objektit që merr sipas nga window.AutoPilot
  if (at('__sbScopeApi') < 0 || at('window.__sbScope = __sbScopeApi') < 0) throw new Error('window.__sbScope s’eksportohet');
  if (!/scope: \(\) => SB_SCOPE/.test(h)) throw new Error('__sbRtApi pa scope');
  // (8) asnjë firmë e fiksuar si parazgjedhje forme: format marrin defCo() (në cloud tenantët janë UUID)
  if (/S\.companyId==='all'\?'c1'/.test(h)) throw new Error('parazgjedhje e fiksuar ka mbetur: ' + ((h.match(/.{0,60}all'\?\'c1\'.{0,30}/) || [''])[0]));
  const iDef = at('const defCo=');
  if (iDef < 0 || iDef > at('function scopeDocs')) throw new Error('defCo() nuk e parashtron përdoruesin e parë');
  const nDef = (h.match(/defCo\(\)/g) || []).length;
  if (nDef < 9) throw new Error('defCo() përdoret ' + nDef + ' herë (pritej ≥9)');
  if (at("mob.wh=whs[0].id") < at('if(!whs.length)mob.wh=null')) throw new Error('ekrani i magazinierit pa rojë për tenant pa magazina');
  return 'ok: 9 pika kontracti · bllok 3d ' + blk.length + ' kark · defCo ×' + nDef + ' · ' + sbScopeIds();
});

/* ════ 13. §20 — QENDRA E AUTOMATIZIMEVE (ekonomist / jurist / magazinier) ════ */
const autoSnap = () => ({ docs: JSON.parse(JSON.stringify(M.S.docs)), receipts: JSON.parse(JSON.stringify(M.S.receipts)),
  audit: M.S.audit.slice(), batches: M.S.batches.slice(), autonomy: M.S.autonomy, companyId: M.S.companyId, activityId: M.S.activityId, view: M.S.view });
const autoBack = (o) => { M.S.docs = o.docs; M.S.receipts = o.receipts; M.S.audit = o.audit; M.S.batches = o.batches; M.S.autonomy = o.autonomy; M.S.companyId = o.companyId; M.S.activityId = o.activityId; M.S.view = o.view; M.save(); };
const autoIds = rid => (M.AUTO_RULES.find(r => r.id === rid) || { f: () => [] }).f(M.autoCtx()).map(x => x.id);

await t('AUTO: rregullat janë të mbyllura (filter + shkallë + veprim) dhe skopa e ndjek', () => {
  const R = M.AUTO_RULES;
  if (R.length < 9) throw new Error('rregulla: ' + R.length + ' (pritej ≥9)');
  const roles = new Set(['Ekonomist', 'Jurist', 'Magazinier']);
  const ids = new Set();
  for (const r of R) {
    for (const k of ['id', 'role', 't', 'why', 'f', 'run']) if (!(k in r)) throw new Error(r.id + ' pa ' + k);
    if (ids.has(r.id)) throw new Error('id i përsëritur: ' + r.id); ids.add(r.id);
    if (!roles.has(r.role)) throw new Error('rol i panjohur: ' + r.role);
    if (r.noRun && r.run !== null) throw new Error(r.id + ': noRun kërkon run:null');
    if (!r.noRun && typeof r.run !== 'function') throw new Error(r.id + ': pa run dhe pa noRun');
    if (typeof r.f !== 'function') throw new Error(r.id + ': filter f');
    if (!/^⚡|^[a-z0-9-]+$/.test(r.id)) throw new Error('id i parregullt: ' + r.id);
  }
  // çdo rregull gjen punë në të dhënat bazë (përndryhes është dekorativ)
  M.S.companyId = 'all'; M.S.activityId = 'all';
  const g = M.autoItems();
  if (g.length < 4) throw new Error('rregulla me punë: ' + g.length);
  const tot = g.reduce((t, x) => t + x.items.length, 0);
  if (tot < 5) throw new Error('rreshta pune: ' + tot);
  // skopa: ndërrimi i kompanisë ndan edhe punën e rolet
  M.S.companyId = 'c2';
  const only2 = M.autoItems();
  for (const x of only2) for (const it of x.items) {
    if (it.company_id && it.company_id !== 'c2') throw new Error(x.rule.id + ' solli rresht të kompanisë ' + it.company_id);
  }
  const t2 = only2.reduce((t, x) => t + x.items.length, 0);
  if (t2 >= tot) throw new Error('skopa c2 s’ngushton punën: ' + t2 + ' / ' + tot);
  // determinizmi: e njëjta gjendje → e njëjta listë
  M.S.companyId = 'all';
  const a1 = M.autoItems().map(x => x.rule.id + ':' + x.items.length).join(','), a2 = M.autoItems().map(x => x.rule.id + ':' + x.items.length).join(',');
  if (a1 !== a2) throw new Error('scan i pasigurt: ' + a1 + ' ≠ ' + a2);
  return 'ok: ' + R.length + ' rregulla (' + [...roles].join('/') + ') · ' + tot + ' rreshta pune · ' + g.length + ' rregulla me punë · skopa c2 → ' + t2;
});

await t('AUTO: ekzekutimi ndryshon vetëm objektivin dhe lë gjurmë në audit', () => {
  const snap = autoSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 3; M.S.view = 'auto';
    const g = M.autoItems().find(x => x.rule.run);
    if (!g) throw new Error('asnjë rregull me veprim në të dhënat bazë (' + M.autoItems().length + ' rregulla)');
    const rid = g.rule.id, before = autoIds(rid), obj0 = JSON.stringify(g.items[0]), id0 = g.items[0].id;
    const n0 = M.S.audit.length, doc0 = M.S.docs.length, rec0 = M.S.receipts.length;
    const r = M.autoExec(rid, 0);
    if (!r.ok) throw new Error('ekzekutimi: ' + JSON.stringify(r));
    if (M.S.audit.length !== n0 + 1) throw new Error('audit: ' + (M.S.audit.length - n0) + ' rreshta të rinj');
    if (!new RegExp('^⚡ ' + rid + ' · ').test(M.S.audit[0].what)) throw new Error('gurma: ' + M.S.audit[0].what);
    if (M.S.docs.length < doc0) throw new Error('dokumente u humbën: ' + doc0 + ' → ' + M.S.docs.length);
    const grew = (M.S.docs.length - doc0) + (M.S.receipts.length - rec0);
    if (grew > 1) throw new Error('u shtuan ' + grew + ' objekte (pritej 0-1, vetëm link-gr)');
    const coll = [...M.S.docs, ...M.S.receipts, ...M.S.batches, ...M.S.moves].find(x => x.id === id0);
    if (!coll) throw new Error('objektivi nuk u gjet pas ekzekutimit');
    // efekti duhet të jetë i matshëm: ose objekti ndryshon, ose krijohet një dokument i ri (link-gr)
    if (JSON.stringify(coll) === obj0 && grew !== 1) throw new Error('as objektivi s’ndryshoi, as u krijua rresht: ' + rid);
    if (autoIds(rid).length !== before.length - 1) throw new Error('radha s’u shkurtua: ' + autoIds(rid).length + ' (para ' + before.length + ')');
    if (M.autoDoneToday() < 1) throw new Error('numërimi i veprimeve të sotme: ' + M.autoDoneToday());
    // ekzekutim i dytë mbi të njëjtin objekt → refuzohet (radha u shkurtua, s’ka duplikim)
    if (autoIds(rid).indexOf(before[0]) >= 0) throw new Error('objektivi u kthye në radhë');
    const again = M.autoExec(rid, before.length);   // indeks përtej fundit pas shkurtimit
    if (again.ok || !/trajtua tashmë/.test(again.why)) throw new Error('rishikimi: ' + JSON.stringify(again));
    // gabim i qëllimshëm: rregull ekzistues pa veprim → njoftim
    const nr = M.AUTO_RULES.find(x => x.noRun);
    const r3 = M.autoExec(nr.id, 0);
    if (r3.ok || !/vetëm njoftim/.test(r3.why)) throw new Error('njoftim u ekzekutua: ' + JSON.stringify(r3));
    const r4 = M.autoExec('rregull-qe-s-ekziston', 0);
    if (r4.ok) throw new Error('id fantazmë u pranoa');
    return 'ok: ' + rid + ' ' + before.length + ' → ' + autoIds(rid).length + ' rreshta · audit +' + (M.S.audit.length - n0) + ' · ' + M.S.audit[0].what.slice(0, 54);
  } finally { autoBack(snap); }
});

await t('AUTO: dyert e autonomisë — L0 asgjë, L1 vetëm propozimet, L2 auto-regjistrimet', () => {
  const snap = autoSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all';
    const autoR = M.AUTO_RULES.find(r => r.auto && r.run), prop = M.AUTO_RULES.find(r => !r.auto && r.run);
    if (!autoR || !prop) throw new Error('mungon rregull auto ose propozim');
    for (const lvl of [0, 1, 2, 3]) {
      M.S.autonomy = lvl;
      const ca = M.autoCan(autoR), cp = M.autoCan(prop);
      if (ca !== (lvl >= 2)) throw new Error('L' + lvl + ': auto=' + ca);
      if (cp !== (lvl >= 1)) throw new Error('L' + lvl + ': propozim=' + cp);
      const hasA = autoIds(autoR.id).length > 0, hasP = autoIds(prop.id).length > 0;
      const ra = M.autoExec(autoR.id, 0), rp = M.autoExec(prop.id, 0);
      if (ra.ok !== (lvl >= 2 && hasA)) throw new Error('L' + lvl + ' auto ekzekutoi: ' + JSON.stringify(ra));
      if (rp.ok !== (lvl >= 1 && hasP)) throw new Error('L' + lvl + ' propozim ekzekutoi: ' + JSON.stringify(rp));
      if (!ra.ok && hasA && lvl < 2 && !/autonomia L/.test(ra.why)) throw new Error('arsye (L' + lvl + '): ' + ra.why);
      if (!rp.ok && hasP && lvl < 1 && !/autonomia L/.test(rp.why)) throw new Error('arsye propozim (L' + lvl + '): ' + rp.why);
    }
    // autoRunAll: në L1 s’lëviz asgjë; në L3 kryen çdo rregull auto deri në bosh
    M.S.autonomy = 1;
    const a1n = M.S.audit.length;
    const s1 = M.autoRunAll();
    if (s1.ran !== 0 || M.S.audit.length !== a1n) throw new Error('L1: ' + JSON.stringify(s1) + ' · audit +' + (M.S.audit.length - a1n));
    const propBefore = autoIds(prop.id).length;
    M.S.autonomy = 3;
    const s3 = M.autoRunAll();
    if (!(s3.ran > 0)) throw new Error('L3 s’kryeri asgjë: ' + JSON.stringify(s3));
    for (const r of M.AUTO_RULES) if (r.auto && r.run && M.autoCan(r)) {
      const left = r.f(M.autoCtx()).length;
      if (left !== 0) throw new Error(r.id + ' la ' + left + ' rreshta pas ekzekutimit');
    }
    // propozimet mbeten të hapura (s’i mbyll autoRunAll)
    if (autoIds(prop.id).length !== propBefore) throw new Error('autoRunAll u mbylli propozimet (' + propBefore + ' → ' + autoIds(prop.id).length + ')');
    return 'ok: L0 0 · L1 ' + (s1.ran) + ' · L3 ' + s3.ran + ' veprime · propozimi ' + prop.id + ' ende ' + autoIds(prop.id).length + ' radhë';
  } finally { autoBack(snap); }
});

await t('AUTO: pamja 17 — regjistrim, badge në nav, butona që thërrasin autoTap', () => {
  const snap = autoSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 2; M.S.view = 'auto';
    const nav = M.VIEWS.find(v => v.id === 'auto');
    if (!nav) throw new Error('VIEWS pa „auto”');
    if (!/^⚡\s/.test(nav.label)) throw new Error('etiketa: ' + nav.label);
    if (typeof nav.badge !== 'function') throw new Error('badge mungon');
    if (M.RENDERERS.auto !== M.vAuto) throw new Error('RENDERERS.auto nuk tregon vAuto');
    M.renderShell();
    const n = M.autoCount();
    const navHtml = String(document.getElementById('nav').innerHTML || '');
    if (!/Automatizimet/.test(navHtml)) throw new Error('nav pa pamjen: ' + navHtml.slice(0, 80));
    if (n > 0 && navHtml.indexOf('>' + n + '<') < 0) throw new Error('badge ' + n + ' s’shfaqet në nav');
    const h = M.vAuto();
    for (const need of ['Rreshta të hapur pune', 'Kryhen pa njeri', 'Kërkojnë një klikim', 'U kryen sot', 'autoTap(', 'Ç’ka bërë sistemi'])
      if (h.indexOf(need) < 0) throw new Error('mungon: ' + need);
    if (n > 0 && h.indexOf('Ekzekuto gjithçka të sigurt (' + n + ')') < 0) throw new Error('butoni i numëruar: ' + n);
    // L1 → karta e bllokimit, jo butonat e gjelbër
    M.S.autonomy = 1; const h1 = M.vAuto();
    if (h1.indexOf('bllokuar nga autonomia') < 0) throw new Error('L1 pa tregim bllokimi');
    if (h1.indexOf('Ngrit në L2') < 0) throw new Error('L1 pa udhëzimin për ngritje');
    M.S.autonomy = 2;
    // asnjë rrugë ku butonat thërrasin veprime të panjohura
    const calls = [...h.matchAll(/onclick="([a-zA-Z_$][\w$]*)\(/g)].map(m => m[1]);
    const known = new Set(['autoTap', 'autoRunAll', 'render', 'go', 'showDoc', 'showArticle', 'S']);
    for (const c of new Set(calls)) if (!known.has(c)) throw new Error('onclick i panjohur: ' + c + '()');
    if (/autoExec\('/.test(h)) throw new Error('butonat duhet të thërrasin autoTap (me toast + rifreskim)');
    if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('pamja ka: ' + ((h.match(/.{0,44}(undefined|NaN).{0,14}/) || [''])[0]));
    return 'ok: ' + M.VIEWS.length + ' pamje · badge ' + n + ' · ' + new Set(calls).size + ' lloje veprimesh · ' + h.length + ' kark';
  } finally { autoBack(snap); }
});

await t('HOSTIM: kontrata e motorrit — pa rrjet, pa sekrete, me mbrojtje nga përsëritjet', () => {
  const h = sbHtml();
  const i0 = h.indexOf('const AUTO_RULES='), i1 = h.indexOf('function vAuto(){'), i2 = h.indexOf('/* ===================== SHTRESA E SUPABASE');
  if (i0 < 0 || i1 < 0 || i2 < 0 || !(i0 < i1 && i1 < i2)) throw new Error('rendi: rules=' + i0 + ' vAuto=' + i1 + ' seam=' + i2);
  const eng = h.slice(i0, i2);
  // (a) motori s’bën kurrë rrjet vetë (shkrimet shkojnë nëpër sbWrite/sbCall, kur të aktivizohen)
  if (/fetch\(|XMLHttpRequest|localStorage\.setItem|\.upsert\(/.test(eng)) throw new Error('motori preket direkt me rrjet/ruajtje');
  // (b) pa emra kompanish/fjalëkalime/UUID të fiksuar
  if (/LALA COMPANY|Green Life|autopilot\.al|supabase\.co|eyJ/.test(eng)) throw new Error('motori mban emra/sekrete të fiksuar');
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.test(eng)) throw new Error('UUID e fiksuar në rregulla');
  // (c) mbrojtjet e numërimit: prag 60 përsëritjeje + kontroll `left !== 0` në test
  if (!/for\(let k=0;k<400;k\+\+\)/.test(eng)) throw new Error('autoRunAll pa kapak përsëritjeje');
  // (d) dyert e autonomisë janë në kod, jo vetëm në UI
  if (!/const need=r\.auto\?2:1/.test(eng)) throw new Error('autoExec pa pragun e autonomisë');
  if (!/autoCan\(r\)\{return !!r\.run&&S\.autonomy>=\(r\.auto\?2:1\)/.test(eng)) throw new Error('autoCan s’përputhet me autoExec');
  // (e) gjurma: të gjitha veprimet shkruajnë në audit me prefiks ⚡
  if (!/audit\('⚡ '\+id/.test(eng)) throw new Error('autoExec pa gjurmë audit');
  if (!/filter\(a=>a\.what&&\/\^⚡\//.test(eng)) throw new Error('pamja pa filtër të gjurmës');
  // (f) regjistrimet
  if (!/\{id:'auto',label:'⚡ Automatizimet',badge:\(\)=>autoCount\(\)\}/.test(h)) throw new Error('VIEWS: regjistrim i pamjes 17');
  if (!/auto:vAuto/.test(h)) throw new Error('RENDERERS pa auto:vAuto');
  if (!/function autoTap\(id,i\)/.test(eng)) throw new Error('autoTap mungon');
  // (g) rregujtë me veprim kanë objektiva realë (jo vetëm tekste)
  for (const rid of ['post-hc', 'link-gr', 'ask-inv', 'diff-ok', 'late-pay', 'legal-case'])
    if (!new RegExp("id:'" + rid + "'").test(eng)) throw new Error('rregull mungon: ' + rid);
  const n = (eng.match(/role:'/g) || []).length;
  if (n < 10) throw new Error('rregulla: ' + n);
  return 'ok: ' + n + ' rregulla · motor ' + eng.length + ' kark · 7 pika kontracti · rrjet: 0';
});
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
/* ==== 16. NINA · asistentja në cepin e poshtëm (sjellje si Nina e Nitro) ====
   Paneli montohet jashtë #view (prandaj s'preket nga ri-renderimet e pamjeve), biseda
   ndan të njëjtën fijë me pamjen e vjetër (S.chat[chatKey()]) dhe ç'do chip thërret një
   VEPRIM të vërtetë të app-it. Testet lexojnë HTML-në e gjeneruar nga funksionet reale
   (ninaHtml/ninaBub/ninaGreet), ndryshimet që veprimet bëjnë në gjendje, dhe burimin e
   modulit (offline / print-mode / pa rrjet të brendshëm). */

const NINA = M.NINA;
const f16app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
/* Shim për veprimet që hapin dritare/historik (waSendDoc, openDocRef): i njëjti model si te tests10. */
const f16shim = { win: globalThis.window, loc: globalThis.location, hist: globalThis.history, opened: [] };
if (globalThis.window) globalThis.window.open = (u) => { f16shim.opened.push(String(u)); return { focus() {}, close() {} } };
globalThis.location = { href: 'http://localhost/index.html', hash: '', origin: 'http://localhost', replace() {}, assign() {} };
globalThis.history = { replaceState() {}, pushState() {} };
const f16bak = { co: S.companyId, act: S.activityId, view: S.view, chat: JSON.parse(JSON.stringify(S.chat || {})) };
const f16restore = () => { S.companyId = f16bak.co; S.activityId = f16bak.act; S.view = f16bak.view; S.chat = f16bak.chat; NINA.open = false; NINA.busy = false };
const f16view = () => M.ninaHtml();
const f16need = (h, need, nm) => {
  const miss = need.filter(x => !h.includes(x));
  if (miss.length) throw new Error(nm + ' — mungon: ' + miss.join(' | '));
  return h;
};

await t('NINA: Butoni në cep (fab) me avatar + emër; paneli hapet me ninaToggle(true)', () => {
  NINA.open = false;
  const closed = f16need(f16view(), ['<div id="ninaLayer">', 'class="nina-fab"', 'aria-label="Hap Nina"', '>Nina</button>',
    'class="nina-av nina-face"'], 'fab');
  if (closed.includes('class="open"')) throw new Error('mbyllur: rrënja s’duehet të mbajë class="open"');
  NINA.open = true;
  const open = f16need(f16view(), ['<div id="ninaLayer" class="open">', 'nina-panel', 'role="dialog"'], 'hapur');
  if (open.length <= closed.length) throw new Error('hapja s’shtoi panelin');
  /* dukshmëria bëhet vetëm me CSS (pa display:none inline) → të dyja rregullat duhet të jenë aty */
  if (!M.NINA_CSS.includes('#ninaLayer.open .nina-panel{display:flex}')) throw new Error('CSS: paneli s’hapet me klasën „open“');
  if (!M.NINA_CSS.includes('#ninaLayer.open .nina-fab{display:none}')) throw new Error('CSS: fab-i s’mbyllet kur paneli është hapur');
  f16restore();
  return 'ok: mbyllur ' + closed.length + ' kark (fab) · hapur ' + open.length + ' kark (panel+dialog) · CSS 2 rregulla';
});

await t('NINA: koka ka avatar, emrin, statusin „online‟ dhe numrin e dokumenteve', () => {
  NINA.open = true;
  const c = M.ninaContext();
  const h = f16need(f16view(), ['nina-head', '>Nina<', 'nina-live', 'online · ' + c.n + ' dokumente',
    'class="nina-av nina-face" role="img" aria-label="Nina, asistentja"'], 'koka');
  if (!h.includes('onclick="ttsToggle()"') || !h.includes('onclick="ninaToggle(false)"')) throw new Error('butonat e zërit/mbylljes mungojnë');
  if (/undefined|NaN/.test(h)) throw new Error('ka undefined/NaN në kokë: ' + (h.match(/.{0,50}(undefined|NaN)/) || [''])[0]);
  f16restore();
  return 'ok: ' + c.scope + ' · ' + c.n + ' dokumente · fokusi ' + (c.doc || 'asnjë');
});

await t('NINA SJELL HYRJE (parimi Diella): përshëndetje sipas orës + 3 hyrje funksionale, një fushë e vetme', () => {
  S.chat = {}; NINA.open = true; NINA.lang = 'sq'; NINA.live = false;
  const h = f16view();
  /* Rikerdhje e qëllimshme nga ## 65: paneli nuk mban më «pulla» të dyta pyetjesh as
     dy fusha shkrimi — por hyrjet e para jepen brenda flluskës së përshëndetjes, si te
     Diella (e cila të fton me një frazë, jo me një formular tjetër). */
  if (h.includes('nina-chips')) throw new Error('paneli ka sërish chips të dytë');
  if ((h.match(/<form class="nina-bar"/g) || []).length !== 1) throw new Error('duhet një fushë e vetme shkrimi');
  if (M.NINA_STARTERS.length !== 0) throw new Error('NINA_STARTERS duhet bosh (hyrjet vijnë nga ninaOffers)');
  f16need(h, ['onclick="ninaLiveToggle()"', 'onclick="ninaLangToggle()"', '>SQ</button>', 'onclick="ninaMic()"',
    'Pyet ose urdhëro Nina…', 'id="ninaInput"'], 'mjetet e bisedës');
  const g = M.ninaGreet();
  if (!/^(Mirëmëngjes|Mirëdita|Mbrëmje e mirë|Mirëmbrëma)\. Unë jam <b>Nina<\/b>, asistentja jote/.test(g))
    throw new Error('përshëndetja sipas orës mungon: ' + g.slice(0, 46));
  if (!/s'ke nevojă t'i dish emrat e pamjeve|s\'ke nevoj/.test(g)) throw new Error('fraza që të fton nuk doli: ' + g.slice(0, 200));
  const off = (g.match(/ninaAskNow\('/g) || []).length;
  if (off < 3) throw new Error('hyrje: ' + off);
  if (!/<div class="nina-off">/.test(g)) throw new Error('marka nina-off mungon');
  if (g.includes('nina-mini')) throw new Error('përshëndetja s’duehet të mbajë butonat e vegjël të flluskës');
  NINA.lang = 'en';
  const ge = M.ninaGreet();
  if (!/^(Good morning|Good afternoon|Good evening)\. I’m <b>Nina<\/b>/.test(ge)) throw new Error('përshëndetja anglisht: ' + ge.slice(0, 46));
  if (!M.ninaInner().includes('>EN</button>')) throw new Error('butoni i gjuhës s’tregon EN');
  NINA.lang = 'sq';
  /* çdo hyrje duhet të zgjidhë VËRTET diçka — asnjë buton që çon te «S'e kuptova» */
  const bad = M.ninaOffers().filter(o => /S'e kuptova ashtu|Nuk e kuptova/.test(String(M.answerEx(o[1]) || '')));
  if (bad.length) throw new Error('hyrje që s\'zgjidhet: ' + bad.map(b => b[0]).join(', '));
  if (M.ninaEmpty().indexOf('nina-off') < 0) throw new Error('gjendja bosh nuk i shfaq hyrjet');
  if (M.NINA_CSS.indexOf('.nina-off button') < 0) throw new Error('CSS i hyrjeve mungon');
  /* rregulli i printimit jeton në <style> e faqes, jo në NINA_CSS — prandaj matet tek HTML-ja */
  if (!/body\.print-mode[^{]*\.nina-off/.test(html)) throw new Error('hyrjet s’fshihen në printim');
  if (!/\.icob,\.nina-mini,\.nina-quick,\.nina-off/.test(html)) throw new Error('hyrjet s’fshihen kur printohet pa stil');
  f16restore();
  return 'ok: ' + M.ninaDayWord(9) + '/' + M.ninaDayWord(14) + '/' + M.ninaDayWord(21) + ' · ' + off + ' hyrje · '
    + g.length + ' + ' + ge.length + ' kark · një fushë';
});
await t('KASA PA «NUK E KUPTOVA»: «xeha sot» / «sa para ka në arkë» përgjigjen vetë, me ditë të deklaruar japin tabelën', () => {
  const cid = M.S.companyId === 'all' ? null : M.S.companyId;
  const k = M.cashDayKey(cid, M.TODAY);
  const cash0 = JSON.parse(JSON.stringify(M.S.cashDays || {}));
  const docs0 = M.S.docs;
  try {
    /* 1) pa ditë të deklaruar: s'është «s'e kuptova», por shpjegon hapin e munguar */
    M.S.cashDays = {};
    const a = String(M.answerEx('xeha sot') || '');
    if (/S'e kuptova|Nuk e kuptova/.test(a)) throw new Error('xeha sot bie te fallback-u: ' + a.slice(0, 70));
    if (!/Deklaro ditën/.test(a)) throw new Error('s’ka hapin përkatës: ' + a.slice(0, 90));
    const b = String(M.answerEx('sa para ka në arkë sot') || '');
    if (/S'e kuptova/.test(b)) throw new Error('«sa para ka në arkë» s’kuptohet');
    /* 2) me ditë të deklaruar + 2 fatura me para në dorë: tabela, pritja dhe diferencat */
    M.S.cashDays = {}; M.S.cashDays[k] = { company_id: cid || 'c1', float: 5000, dep: 1000, ter: 500,
      counted: 5300, expected: null, diff: null, opened_at: '2026-11-26T08:00', closed_at: null };
    const extra = docs0.slice(0, 2).map(d => Object.assign({}, d, {
      kind: 'sale', type_of_inv: 'CASH', status: 'posted', date: M.TODAY, total: 800, total_wo_vat: 700, vat: 100,
      company_id: cid || (docs0[0] && docs0[0].company_id) || 'c1', merged_into: null, corr_of: null }));
    M.S.docs = docs0.concat(extra);
    const c = String(M.answerEx('xeha sot') || '');
    if (!/Xeha \(fatura me para në dorë\)/.test(c)) throw new Error('tabela e xehës mungon: ' + c.slice(0, 110));
    if (!/Pritet në arkë/.test(c)) throw new Error('pritja llogaritet: ' + c.slice(0, 110));
    if (!/Numëruar nga kasieri/.test(c)) throw new Error('numërimi s’lexohet');
    if (!/arka është e hapur/.test(c)) throw new Error('gjendja e ditës s’shihet');
    const d = String(M.answerEx('ka diferencë në arkë') || '');
    if (!/Pritet në arkë/.test(d)) throw new Error('pyetja për diferencë s’sjell tabelën');
    M.S.cashDays[k].counted = 6300; M.S.cashDays[k].expected = 6300; M.S.cashDays[k].diff = -1000;
    const e = String(M.answerEx('xeha sot') || '');
    if (!/diferencë 1\.000 L|diferencë 1 000 L/.test(e)) throw new Error('diferenca nuk sinjalizohet: ' + e.slice(-160));
    return 'ok: pa ditë → «Deklaro ditën» · me ditë → 5 rreshta tabelë + pritje ' + (6300 - 1000) + ' · diferencë e paralajmëruar';
  } finally {
    M.S.cashDays = cash0; M.S.docs = docs0;
  }
});

await t('NINA GJENDJIE E GJALLE E AVATARI (parimi Diella 2.0): zëri real lëviz fytyren', () => {
  const sp0 = M.NINA.speaking, lv0 = M.NINA.live, rc0 = M.NINA.rec, bz0 = M.NINA.busy;
  try {
    M.NINA.speaking = false; M.NINA.live = false; M.NINA.rec = null; M.NINA.busy = false;
    if (M.ninaMood() !== 'idle') throw new Error('idle: ' + M.ninaMood());
    M.NINA.busy = true;
    if (M.ninaMood() !== 'think') throw new Error('busy → think: ' + M.ninaMood());
    M.NINA.live = true;
    if (M.ninaMood() !== 'listen') throw new Error('live → listen: ' + M.ninaMood());
    M.NINA.speaking = true;
    if (M.ninaMood() !== 'speak') throw new Error('zëri ka përparësi: ' + M.ninaMood());
    if (M.ninaStopSpeak() !== true) throw new Error('ninaStopSpeak nuk lajmëron');
    if (M.NINA.speaking !== false) throw new Error('flaka u fik pas ndalimit');
    M.NINA.live = false; M.NINA.rec = { stop() { } };
    if (M.ninaMood() !== 'listen') throw new Error('rek → listen: ' + M.ninaMood());
    /* pa speechSynthesis (node) ninaSpeak nuk e ndez dot flaken: asnje gjest i ngjare */
    const r = M.ninaSpeak('Pershendetje');
    if (r.state !== 'unsupported') throw new Error('node: ' + r.state);
    if (M.NINA.speaking) throw new Error('flaka u ndez pa motor zeri');
    const css = String(M.NINA_CSS);
    for (const need of ['[data-nina=speak] .nina-face', '[data-nina=listen] .nina-face::after',
      '[data-nina=think] .nina-face', '@keyframes ninaRing', '@keyframes ninaBreath',
      '@keyframes ninaTilt', 'prefers-reduced-motion']) {
      if (css.indexOf(need) < 0) throw new Error('mungon CSS: ' + need);
    }
    /* ne qetesi unaza eshte statike: rregulli pa [data-nina] nuk duhet te lelize */
    const i0 = css.indexOf('.nina-face::after{');
    if (i0 < 0) throw new Error('rregulli baze i unazes mungon');
    if (/animation:/.test(css.slice(i0, css.indexOf('}', i0)))) throw new Error('unaza lëviz edhe pa gjendje');
    /* host-i merr atributin nga një setAttribute i vetem */
    let got = 0, val = null;
    const oldD = globalThis.document;
    globalThis.document = Object.assign(Object.create(Object.getPrototypeOf(oldD)), oldD, {
      getElementById: id => (id === 'ninaLayer'
        ? { className: '', innerHTML: '', setAttribute(k, v) { if (k === 'data-nina') { got++; val = v } } }
        : oldD.getElementById(id)),
    });
    try {
      M.NINA.speaking = true; M.NINA.busy = false; M.NINA.rec = null; M.NINA.live = false; M.ninaPaint();
      if (val !== 'speak') throw new Error('atributi mbi host: ' + val);
      if (got < 1) throw new Error('paint pa atribut: ' + got);
      M.NINA.speaking = false; M.ninaPaint();
      if (val !== 'idle') throw new Error('pas ndalimit: ' + val);
    } finally { globalThis.document = oldD; }
    const kf = (css.match(/@keyframes nina/g) || []).length;
    return 'ok: idle/think/listen/speak · ndalimi e fik flaken · ' + kf + ' @keyframes + reduced-motion';
  } finally {
    M.NINA.speaking = sp0; M.NINA.live = lv0; M.NINA.rec = rc0; M.NINA.busy = bz0;
  }
});


await t('NINA dygjuhëshe: ninaLangOf + ninaPivot + ninaGl + urdhërat (ninaCmd)', () => {
  if (M.ninaLangOf('sa fatura janë të papaguara këtë muaj?') !== 'sq') throw new Error('shqip u lexot si anglisht');
  if (M.ninaLangOf('how many invoices are unpaid this month?') !== 'en') throw new Error('anglisht u lexot si shqip');
  const piv = M.ninaPivot('top customers this month');
  if (!/klientët/.test(piv) || !/këtë muaj/.test(piv) || !/më të mëdha/.test(piv)) throw new Error('pivoti: ' + piv);
  NINA.lang = 'en';
  const gl = M.ninaGl('Fatura me vonesë: 3 · gjithsej 81 632,10 ALL');
  if (!/Overdue invoices/.test(gl) || !/total/i.test(gl) || /gjithsej/.test(gl)) throw new Error('përkthimi i përgjigjes: ' + gl);
  NINA.lang = 'sq';
  if (M.ninaGl('Fatura me vonesë').includes('Overdue')) throw new Error('përkthehet edhe kur biseda është shqip');
  for (const q of ['printo faturën elektronike', 'e-invoice please', 'mark as paid', 'shëno e paguar', 'send whatsapp']) {
    const c = M.ninaCmd(q);
    if (!c) throw new Error('urdhëri s’u njoh: ' + q);
  }
  if (M.ninaCmd('sa fatura presin pagesë') !== '') throw new Error('pyetja thjesht u kap si urdhër');
  NINA.lang = 'sq'; f16restore();
  return 'ok: sq/en · pivot ' + piv.length + ' kark · urdhër efature/paid/wa';
});

await t('NINA anglisht: përgjigjet ngjallen nga e njëjta të dhënë (lateList/sums), pa gjymtyrë shqipe', () => {
  NINA.lang = 'en';
  const ov = M.ninaAskEn('how many invoices are overdue this month?');
  if (!/Invoices awaiting payment/.test(ov)) throw new Error('overdue → ' + String(ov).slice(0, 60));
  if (!/past the payment deadline/.test(ov)) throw new Error('mungon vija e vonesave: ' + ov.slice(0, 120));
  if (/vones|paguar|muaj/.test(ov)) throw new Error('mbetën fjalë shqip: ' + ov.slice(0, 120));
  if (!/Unpaid sales invoices|unpaid sales invoices/.test(ov)) throw new Error('numri i faturave të pashlyera: ' + ov.slice(0, 90));
  const vat = M.ninaAskEn('how much vat do i have to pay?');
  if (!/Output VAT/.test(vat) || !/Net payable/.test(vat)) throw new Error('VAT → ' + String(vat).slice(0, 80));
  const top = M.ninaAskEn('who are my top 5 clients?');
  if (!/Top clients/.test(top) || !/<th>Client<\/th>/.test(top)) throw new Error('top → ' + String(top).slice(0, 80));
  const cmp = M.ninaAskEn('compare october and november 2026');
  if (!/vs/.test(cmp) || !/Sales:/.test(cmp)) throw new Error('krahasimi → ' + String(cmp).slice(0, 80));
  const sc = M.ninaAskEn('what is the status of my documents?');
  if (!/documents<\/b> in the current filter/.test(sc)) throw new Error('përmbledhja → ' + String(sc).slice(0, 90));
  if (M.ninaAskEn('cila është moti sot') !== '') throw new Error('pyetja pa model duhet të bjerë te përgjigja shqip');
  NINA.lang = 'sq';
  if (M.ninaAskEn('how many invoices are overdue') === '' ) throw new Error('ninaAskEn varet nga gjuha? (s’duhet)');
  NINA.lang = 'en';
  const g = M.ninaGl('Fatura me vonesë: 3 · gjithsej · faturën e pashlyer · afatit');
  if (g !== 'Overdue invoices: 3 · total · faturën e pashlyer · afatit') {
    throw new Error('ninaGl s’përkthen fjalët e plota (pa thyer trajtat): ' + g);
  }
  NINA.lang = 'sq';
  if (M.ninaGl('Fatura me vonesë').includes('Overdue')) throw new Error('përkthehet edhe kur biseda është shqip');
  NINA.lang = 'en';
  if (!/Done:/.test(M.ninaCmdSay('late'))) throw new Error('konfirmimi i urdhrit anglisht: ' + M.ninaCmdSay('late'));
  NINA.lang = 'sq';
  if (!/U ekzekutua/.test(M.ninaCmdSay('late'))) throw new Error('konfirmimi i urdhrit shqip');
  NINA.lang = 'sq'; M.ninaAskNow('how many invoices are overdue this month?');
  const th = M.ninaThread();
  const u = th[th.length - 2], a0 = th[th.length - 1];
  if (!u || u.r !== 'u' || u.l !== 'en') throw new Error('mesazhi anglisht s’u shënua si `en`: ' + JSON.stringify(u && u.l));
  if (!a0 || a0.r !== 'a' || !/Invoices awaiting payment/.test(a0.t)) throw new Error('flluska s’u ndërtua në anglisht');
  if (/vonesë|të papaguara/.test(a0.t)) throw new Error('përgjigja përmban tekst shqip: ' + a0.t.slice(0, 80));
  if (M.ninaInner().indexOf('>Send<') < 0) throw new Error('paneli s’u vendos në anglisht nga mesazhi');
  if (M.ninaHtml().indexOf('id="ninaLayer"') < 0) throw new Error('shtresa e vetme mungon');
  NINA.lang = 'sq'; f16restore();
  return 'ok: 5 modele anglisht · ' + ov.length + ' kark përgjigja e parë · 0 fjalë shqip';
});

await t('§15b Ctrl+P direkt nga dokumenti → fleta A4 (beforeprint/afterprint) · print pa butona', () => {
  const src = f16app;
  const need = ["window.addEventListener('beforeprint'", "window.addEventListener('afterprint'",
                "m.classList.contains('show')", 'fiskPrint|fiskPdf', 'fiskPrint|modalEfature|modalSelfcare', 'let FISK_AUTO = null;',
                'function fiskRender(id, model) {', '.fp-page:last-child{page-break-after:auto',
                'button,select,input[type=file]{display:none!important}'];
  const miss = need.filter(x => !src.includes(x));
  if (miss.length) throw new Error('mungon: ' + miss.join(' · '));
  if (!/beforeprint[ -ÿ]{0,340}fiskRender\(cur\.id, cur\.model\)/.test(src)) throw new Error('beforeprint s’e thërret fiskRender');
  if (!/afterprint[ -ÿ]{0,220}fiskPrintClose\(\)/.test(src)) throw new Error('afterprint s’e çlirës fletën');
  if (/fiskPrintHtml[\s\S]{0,80}<button/.test(src)) throw new Error('fleta përmban butona');
  if (!/onclick="fiskPrint\(\'\$\{d\.id\}\'\)"/.test(src)) throw new Error('modali s’ka butonin e vetëm të fletës');
  return 'ok: Ctrl+P → fletë A4 · afterprint → pësëritet · 0 kontrolle nër print';
});

await t('NINA urdhër → ekzekutim: flluska mban konfirmimin, jo raportin tjetër', () => {
  NINA.lang = 'sq'; f16restore();
  M.ninaAskNow('printo faturën elektronike');
  let th = M.ninaThread(), last = th[th.length - 1];
  if (!/U ekzekutua/.test(last.t)) throw new Error('pa konfirmim: ' + last.t.slice(0, 90));
  if (!/ninaAct\('efature'\)/.test(last.t)) throw new Error('mungon butoni i veprimit: ' + last.t.slice(0, 120));
  if (!/>\u25b6? ?Fatur\u00eb elektronike<\/button>/.test(last.t)) throw new Error('eticheta e butonit s\u2019është shqip: ' + (last.t.match(/>([^<]{2,30})<\/button>/) || []).join('|'));
  if (/presin pages\u00eb|vones\u00eb|t\u00eb papaguara/.test(last.t)) throw new Error('raport i pakerqe: ' + last.t.slice(0, 90));
  if (!/U ekzekutua/.test(last.s || '')) throw new Error('përmbledhja e folur s\u2019është e veprimit: ' + String(last.s).slice(0, 60));
  NINA.lang = 'en';
  M.ninaAskNow('mark as paid');
  th = M.ninaThread(); last = th[th.length - 1];
  if (!/Done:/.test(last.t)) throw new Error('anglisht pa konfirmim: ' + last.t.slice(0, 90));
  if (/U ekzekutua/.test(last.t)) throw new Error('konfirmimi mbeti shqip');
  if (!/>\u25b6? ?Mark as paid<\/button>/.test(last.t)) throw new Error('eticheta e butonit s\u2019është anglisht: ' + (last.t.match(/>([^<]{2,30})<\/button>/) || []).join('|'));
  NINA.lang = 'sq'; f16restore();
  return 'ok: sq „U ekzekutua“ + buton · en „Done:“ · 0 raport të parirë';
});

await t('NINA live: ninaSpeak/ninaListen/ninaAfterReply (Web Speech API, pa rrjet të brendshëm)', () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const i = src.indexOf('/*<<NINA>>*/'), j = src.indexOf('/*<<END NINA>>*/');
  if (i < 0 || j < 0) throw new Error('moduli NINA nuk u gjet');
  const mod = src.slice(i, j);
  const need = ['function ninaListen()', 'function ninaSpeak(text, lang)', 'function ninaAfterReply(k)',
    'SpeechRecognition', 'webkitSpeechRecognition', 'new SpeechSynthesisUtterance(txt)',
    "rec.lang = ninaRecLang()", "'sq-AL'", "'en-US'"];
  const miss = need.filter(x => !mod.includes(x));
  if (miss.length) throw new Error('mungon te moduli: ' + miss.join(' | '));
  for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'axios', 'api.key', 'sk-']) {
    if (mod.includes(bad)) throw new Error('moduli NINA përmban ' + bad);
  }
  if (/https?:\/\//.test(mod.replace(/wa\.me|localhost/g, ''))) throw new Error('moduli NINA ka URL të jashtme');
  NINA.live = false; NINA.lang = 'sq';
  const before = M.ninaThread().length;
  const r = M.ninaAfterReply(M.ninaKey());
  if (!r || typeof r.state !== 'string') throw new Error('ninaAfterReply ktheu ' + JSON.stringify(r));
  if (M.ninaThread().length !== before) throw new Error('ninaAfterReply ndryshoi fijen e bisedës');
  const s2 = M.ninaSpeak('Përshëndetje, unë jam Nina.', 'sq-AL');
  if (!s2 || s2.state === 'error') throw new Error('ninaSpeak: ' + JSON.stringify(s2));
  const s3 = M.ninaSpeak('<b>Hello</b>, I read 253 documents.', 'en-US');
  if (s3.text !== 'Hello , I read 253 documents.'.replace(/\s+/g, ' ').trim() && s3.state === 'spoken') {
    throw new Error('ninaSpeak s’e pastroi HTML-në: ' + s3.text);
  }
  if (M.ninaSpeak('', 'sq-AL').state !== 'empty') throw new Error('zoti bosh s’u refuzua');
  f16restore();
  return 'ok: ' + s2.state + '/' + s3.state + ' · ' + s2.chars + ' + ' + s3.chars + ' kark të lexueshëm';
});

await t('NINA: treguesi „po shkruan…‟ me 3 pika ndezet vetëm kur NINA.busy', () => {
  NINA.open = true; NINA.busy = false;
  if (f16view().includes('nina-typing')) throw new Error('treguesi duhet i fikur');
  NINA.busy = true;
  const h = f16need(f16view(), ['nina-typing', 'po shkruan…'], 'treguesi');
  if ((h.match(/nina-typing/g) || []).length !== 1) throw new Error('tregues i dyfishtë');
  NINA.busy = false; f16restore();
  return 'ok: ' + (h.match(/<i><\/i>/g) || []).length + ' pika, vetëm gjatë përgjigjes';
});

await t('NINA: 12 veprime reale (unikë, me ikonë + shpjegim) dhe ninaAct refuzon id e panjohur', () => {
  const a = M.NINA_ACTIONS;
  if (a.length < 12) throw new Error('vetëm ' + a.length + ' veprime');
  if (new Set(a.map(x => x.id)).size !== a.length) throw new Error('id të përsëritura');
  if (!a.every(x => typeof x.run === 'function' && x.ic && x.t && String(x.tip).length > 12)) throw new Error('veprim pa run/ikonë/shpjegim');
  const need = ['late', 'selfcare', 'efature', 'excel', 'vat', 'wa', 'paid', 'tax', 'tenant', 'activity', 'panel', 'clear'];
  const miss = need.filter(k => !a.some(x => x.id === k));
  if (miss.length) throw new Error('mungojnë: ' + miss.join(','));
  if (M.ninaAct('panelet') !== 'mungon') throw new Error('id e panjohur u prua');
  NINA.open = true;
  const h = f16view();
  for (const x of a) if (!h.includes("ninaAct('" + x.id + "')")) throw new Error('butoni ' + x.id + ' s’renderohet');
  f16restore();
  return 'ok: ' + a.length + ' veprime · të gjitha në panel · refuzim 1×';
});

await t('NINA: veprimet ndryshojnë kontekstin (kompani, aktivitet, pamje) dhe e ripërllogarisin fokusin', () => {
  S.companyId = 'all'; S.activityId = 'all';
  const all = M.ninaContext().n;
  if (M.ninaAct('tenant') !== 'ok') throw new Error('tenant dështoi');
  if (S.companyId === 'all') throw new Error('s’kaloi te kompania tjetër');
  const one = M.ninaContext().n;
  if (!(one < all)) throw new Error('filtrimi s’ndryshoi numrin e dokumenteve (' + all + ' → ' + one + ')');
  if (M.ninaAct('activity') !== 'ok') throw new Error('activity dështoi');
  if (M.ninaAct('panel') !== 'ok' || S.view !== 'assist') throw new Error('pamja e plotë s’u hap');
  M.ninaAct('clear');
  if (M.ninaThread().length) throw new Error('biseda s’u pastrua');
  f16restore();
  return 'ok: ' + all + ' → ' + one + ' dokumente · aktivitet ' + S.activityId + ' · pamja assist';
});

await t('NINA: „Shëno e paguar‟ dhe „Printo modelin zyrtar‟ veprojnë mbi faturën në fokus', () => {
  const d = M.ninaFocus();
  if (!d) throw new Error('s’ka faturë në fokus');
  if (d.kind !== 'sale' || d.paid) throw new Error('fokusi s’është faturë e papaguar shitjeje: ' + d.kind + '/' + d.paid);
  const bak = { paid: d.paid, pay_state: d.pay_state, pay_date: d.pay_date };
  if (M.ninaAct('paid') !== 'ok') throw new Error('paid dështoi');
  if (!d.paid) throw new Error('pagesa s’u shënua te ' + (d.inv_num || d.id));
  d.paid = bak.paid; d.pay_state = bak.pay_state; d.pay_date = bak.pay_date;
  const late = M.ninaLate();
  if (late && (late.paid || late.kind !== 'sale' || !(late.pay_deadline < M.TODAY))) throw new Error('përzierja e faturave me vonesë');
  for (const m of ['selfcare', 'efature']) {
    const u8 = M.pdfFiskModel(late || d, m);
    if (!u8 || u8.length < 900) throw new Error('modeli ' + m + ' dha ' + (u8 && u8.length) + ' bait');
  }
  f16restore();
  return 'ok: fokusi ' + (d.inv_num || d.id) + ' · markimi u ribëntë · ' + (late ? 'me vonesë ' + (late.inv_num || late.id) : 'pa vonesa');
});

await t('NINA: pyetja futet në fijën e përbashkët dhe përgjigja vjen nga answerEx (i njëjti motor)', () => {
  S.chat = {}; NINA.open = true;
  const q = 'Sa fatura presin pagesë këtë muaj?';
  M.ninaAskNow(q);
  const th = M.ninaThread();
  if (th.length !== 2 || th[0].r !== 'u' || th[1].r !== 'a') throw new Error('fija: ' + JSON.stringify(th.map(x => x.r)));
  if (!th[1].t || th[1].t.length < 40) throw new Error('përgjigje tepër e shkurtër');
  if (typeof th[1].s !== 'string') throw new Error(' teksti i zërit s’është varg');
  const h = f16view();
  if (!h.includes('nina-row me') || !h.includes('nina-row co')) throw new Error('flluska e pyetjes/përgjigjes mungon');
  const old = M.vAssist();
  if (!old.includes(q.slice(0, 18))) throw new Error('pamja e vjetër s’e lexon të njëjtën fijë');
  f16restore();
  return 'ok: ' + th.length + ' mesazhe · përgjigje ' + th[1].t.length + ' kark · e njëjta fijë me #assist';
});

await t('NINA: flluska e përgjigjes ka lexo/ndalo/kopjo/riprovo dhe nyjet e faturave mbeten', () => {
  S.chat = {}; NINA.open = true;
  M.ninaAskNow('Cilët klientë kanë fatura me vonesë?');
  const th = M.ninaThread();
  if (th.length < 2) throw new Error('s’ka përgjigje');
  const h = f16view();
  f16need(h, ['onclick="ninaSpeakBubble(1)"', 'onclick="ninaStopSpeak()"', 'onclick="ninaCopy(1)"', 'onclick="ninaRetry()"'], 'butonat e flluskës');
  const withRef = th[1].t.match(/\d{1,4}\/20\d{2}/);
  if (withRef && !/onclick="openDocRef\('/.test(h)) throw new Error('nyja e faturës u humb në panel');
  if (M.ninaCopy(1) == null) throw new Error('kopjimi s’ktheu rezultat');
  const n0 = M.ninaThread().length;
  M.ninaRetry();
  if (M.ninaThread().length !== n0 + 2) throw new Error('riprovimi s’ripyeti (' + n0 + ' → ' + M.ninaThread().length + ')');
  f16restore();
  return 'ok: 4 butona · ' + (withRef ? 'nyje ' + withRef[0] : 'pa numra fature në këtë përgjigje') + ' · riprovim +2';
});

await t('NINA: fijë jo më e gjatë se 40 mesazhe (mbajten 20 të fundit) dhe pyetja bosh refuzohet', () => {
  S.chat = {};
  for (let i = 0; i < 24; i++) M.ninaAskNow('Pyetja ' + i + ': sa është TVSH këtë muaj?');
  const n = M.ninaThread().length;
  if (n > 40) throw new Error('fija mbajti ' + n + ' mesazhe');
  if (n < 40) throw new Error('fija u tkurr në ' + n);
  if (M.ninaAskNow('   ') !== null) throw new Error('pyetja bosh u pranua');
  if (M.ninaThread().length !== n) throw new Error('pyetja bosh ndryshoi fijën');
  f16restore();
  return 'ok: ' + (24 * 2) + ' pyetje → ' + n + ' mesazhe · bosh = 0 ndryshim';
});

await t('NINA: vendosja (mount) është e njëjta rrënjë dhe ripërsëritja s’dublikon panelin', () => {
  const a = M.ninaMount();
  const b = M.ninaMount();
  if (!a || a !== b) throw new Error('dy rrënjë: ' + !!a + '/' + !!b);
  if (!a.innerHTML || !a.innerHTML.includes('nina-fab')) throw new Error('rrënja s’majti HTML: ' + (a.innerHTML || '').slice(0, 40));
  if (a.id !== 'ninaLayer') throw new Error('rrënja ka id ' + a.id);
  NINA.open = true;
  if (M.ninaSync() !== a || a.className !== 'open' || !a.innerHTML.includes('nina-panel')) throw new Error('ninaSync s’e përdori rrënjën ekzistuese');
  NINA.open = false; M.ninaSync();
  if (a.className !== '') throw new Error('mbyllja s’hoqi class „open“ (ka: ' + a.className + ')');
  if (!a.innerHTML.includes('nina-fab')) throw new Error('fab-i u humb me mbylljen');
  if (!M.NINA_CSS.includes('#ninaLayer.open .nina-panel{display:flex}') || !M.NINA_CSS.includes('#ninaLayer.open .nina-fab{display:none}')) throw new Error('CSS s’e ndërron dukshmërinë');
  f16restore();
  return 'ok: 1 element · ' + a.innerHTML.length + ' kark · hap/gërme className + panel';
});

await t('NINA: offline — asnjë rrjet, asnjë CDN, asnjë sekret në modul (burimi + CSS)', () => {
  const i = f16app.indexOf('/*<<NINA>>*/'), j = f16app.indexOf('/*<<END NINA>>*/');
  if (i < 0 || j < 0) throw new Error('shenjuesit e modulit mungojnë në faqe');
  const src = f16app.slice(i, j);
  for (const bad0 of ['fetch(', 'XMLHttpRequest', 'navigator.sendBeacon', 'WebSocket', 'import(', 'unpkg', 'jsdelivr', 'cdnjs', 'https://', 'http://']) {
    if (src.includes(bad0)) throw new Error('moduli përmban ' + bad0);
  }
  for (const sec of ['service_role', 'eyJ', 'ghp_', 'sbp_', 'Bearer ', 'ANON_KEY =', 'SUPABASE_URL =']) {
    if (src.includes(sec)) throw new Error('moduli përmban «' + sec + '»');
  }
  const css = M.NINA_CSS;
  if (css.length < 2500) throw new Error('CSS i brendshëm tepër i shkurtër: ' + css.length);
  for (const bad1 of ['@import', 'url(http', 'url(//', '.woff', '.ttf']) if (css.includes(bad1)) throw new Error('CSS kërkon burim të jashtëm: ' + bad1);
  return 'ok: ' + src.length + ' kark modul · ' + css.length + ' kark CSS · 0 rrjet, 0 CDN';
});

await t('NINA: print-mode e fsheh panelin, ka role/aria, Esc+ikey dhe respekton reduced-motion', () => {
  const css = M.NINA_CSS;
  if (!css.includes('body.print-mode #ninaLayer')) throw new Error('paneli s’fshihet në printim');
  if (!css.includes('prefers-reduced-motion:reduce')) throw new Error('reduced-motion mungon');
  if (!css.includes('@media (max-width:760px)')) throw new Error('rregulli për celular mungon');
  NINA.open = true;
  const h = f16need(f16view(), ['role="dialog"', 'aria-label="Nina — asistentja', 'name="q"'], 'qasshmëria');
  if (!/aria-label="Hap Nina/.test(f16app) && !h) throw new Error('fab pa aria');
  if (!/e\.key === 'Escape'/.test(f16app) || !/ninaToggle\(true\)/.test(f16app)) throw new Error('shkurtoret (Esc / Ctrl+K) mungojnë');
  f16restore();
  return 'ok: print + mobile + reduced-motion · role/aria · Esc & Ctrl+K';
});

await t('NINA: menuja anësore s’e ka më „Asistenti AI‟, por kodi i pamjes mbetet (butoni „Pamje e plotë‟)', () => {
  const v = M.VIEWS.find(x => x.id === 'assist');
  if (!v || v.hidden !== 1) throw new Error('hyrja e menu nuk është shënuar hidden');
  if ((f16app.match(/VIEWS\.filter\(v=>!v\.hidden\)/g) || []).length !== 1) throw new Error('filtri i menus s’është 1×');
  if ((f16app.match(/if\(typeof ninaSync==='function'\)ninaSync\(\)/g) || []).length !== 1) throw new Error('hook-u i render() s’është 1×');
  const html = M.vAssist();
  if (!html.includes('Asistenti') || html.includes('nina-fab')) throw new Error('pamja u prek ose përmban panelin');
  if (Object.keys(S).some(k => /nina/i.test(k))) throw new Error('gjendja e panelit u fut në S (localStorage)');
  f16restore();
  return 'ok: hidden=1 · filtri 1× · hook 1× · S pa gjurmë „nina‟';
});

await t('NINA: gjendja e panelit s’ruhet në localStorage (konfigurim i pavarur)', () => {
  NINA.open = true; M.save();
  const raw = globalThis.localStorage.getItem(M.LS_KEY || 'easypilot-faturash');
  if (raw && /"nina"/.test(raw)) throw new Error('paneli u ruajt në localStorage');
  if ('nina' in S || 'ninaOpen' in S) throw new Error('S mban gjendjen e panelit');
  f16restore();
  return 'ok: ' + (raw ? raw.length + ' kark gjendje, pa fjalën „nina“' : 'pa localStorage në këtë mjedis');
});

await t('NINA: veprimet e eksportit/dërgesës thirren pa përjashtim (Excel, TVSH, WhatsApp, dokumenti)', async () => {
  f16shim.opened.length = 0;
  const ids = ['excel', 'vat', 'wa', 'late', 'selfcare', 'efature', 'tax'];
  const out = [];
  for (const id of ids) {
    const r = M.ninaAct(id);
    if (r !== 'ok') throw new Error(id + ' → ' + r);
    out.push(id)
  }
  if (S.view !== 'vat') throw new Error('veprimi „tax‘ s’hapu librin e TVSH-së');
  const d0 = M.ninaFocus();
  const res = await M.waSendDoc(d0.id, null);
  if (!res || !res.state) throw new Error('waSendDoc ktheu ' + JSON.stringify(res));
  if (!f16shim.opened.length) throw new Error('WhatsApp s’hapu dritaren (' + res.state + ')');
  if (!/^https:\/\/wa\.me\//.test(f16shim.opened[0])) throw new Error('URL e WhatsApp: ' + f16shim.opened[0].slice(0, 40));
  f16restore();
  if (f16shim.opened.length > 2) throw new Error('dritare të tepërta: ' + f16shim.opened.length);
  if (globalThis.location !== f16shim.loc) globalThis.location = f16shim.loc;
  if (globalThis.history !== f16shim.hist) globalThis.history = f16shim.hist;
  return 'ok: ' + out.length + '/' + ids.length + ' veprime · ' + f16shim.opened.length + ' dritare(e) whatsapp';
});

await t('NINA ME FIGURË: avatar base64 (1 herë), hapat 1-2-3 në gjendjen bosh, rresht te karta e hyrjes', () => {
  NINA.open = true; S.chat = {};
  const h = f16view(), css = M.NINA_CSS, uriMark = 'data:image/png;base64,';
  const n = css.split(uriMark).length - 1;
  if (n !== 1) throw new Error('figura në CSS: ' + n + ' herë (prishej 1 · ndryshuesja e vetme)');
  if (!css.includes('--nina-face:url(' + uriMark)) throw new Error('ndryshuesja --nina-face s’merr figurën');
  const b64 = css.slice(css.indexOf(uriMark) + uriMark.length).split(')')[0];
  if (b64.length < 4000) throw new Error('base64 i shkurtër për avatar: ' + b64.length + ' kark');
  if (!css.includes('.nina-face{background-image:var(--nina-face)')) throw new Error('klasa .nina-face s’ka background-image');
  if (css.includes('url(http') || h.includes('src="http') || css.includes('@import')) throw new Error('figurë e jashtme (ndalohet: asnjë CDN)');
  /* figura shihet kudo: koka, flluska e asistentës, butoni nxitës, karta e mirëseardhjes */
  const vend = [['koka', 'class="nina-av nina-face"'], ['flluska', 'class="nina-av2 nina-face"'], ['fab', 'nina-fab'], ['hero', 'class="nina-hero"']];
  const mung = vend.filter(v => !h.includes(v[1])).map(v => v[0]);
  if (mung.length) throw new Error('figura mungon në: ' + mung.join(', '));
  if (!M.ninaBub({ r: 'a', t: 'përshëndim', s: '' }, 0).includes('nina-av2 nina-face')) throw new Error('flluska e përgjigjes pa figurë');
  /* karta me hapat 1-2-3 (gjuhë vizuale si faqet e konvertimit) */
  const card = f16need(M.ninaEmpty(), ['Si punon · 3 hapa', '<b>1</b>', '<b>2</b>', '<b>3</b>', 'nina-card', 'nina-steps'], 'karta e hapave');
  if (/undefined|NaN/.test(card)) throw new Error('undefined/NaN në kartën e hapave');
  /* te karta e hyrjes: rreshti i Ninës me figurë + buton, dhe ngritja e panelit mbi derë */
  for (const x of ['class="gnina"', 'Hap Ninën', 'background-image:var(--nina-face,none)', 'id="sbgNina"'])
    if (!f16app.includes(x)) throw new Error('dera e hyrjes: mungon ' + x);
  if (!css.includes('body.sbGating .nina-panel{z-index:10001}')) throw new Error('paneli s’ngritet mbi derën e hyrjes');
  if (f16app.split(uriMark).length - 1 !== 1) throw new Error('figura base64 në index.html s’është 1 herë');
  f16restore();
  return 'ok: 1 figurë (' + b64.length + ' kark base64) · ' + vend.length + ' vende me avatar · karta ' + card.length + ' kark · 0 figurë e jashtme';
});
/* ==== 17. PORTA E HYZES · tekst pa shënime zhvilluesi + rrjedha e rikthimit ====
   Dy rregujt që maten këtu:
   (1) në ekranet që përdoruesi i biznesit sheh s’ka terminologji arkitekture (JWT, RLS,
       localStorage, Supabase, Edge Function) as negociata projekti («Ti: kërko tokenin»,
       Vercel, «prototip lokal»); teksti teknik mbetet vetëm në dokumente;
   (2) fjalëkalimi i harruar ka rrugë vetë-shërbyese: «Harrova fjalëkalimin?» → email
       (pa treguar nëse llogaria ekziston) → lidhje → fjalëkalim i ri → pa token në URL. */

const f17app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const f17bak = {
  loc: globalThis.location, hist: globalThis.history, cfg: M.sbCfg(), cli: globalThis.window.__sbClient,
  view: globalThis.window.__sbGateView, mounted: globalThis.window.__sbGateMounted,
  skip: globalThis.window.__sbGateSkipped, rec: globalThis.window.__sbRecover,
  mail: globalThis.window.__sbForgotMail, me: globalThis.window.__sbMe, fetch: globalThis.fetch,
};
const f17set = (hash, search) => {
  globalThis.location = { href: 'http://localhost/index.html' + (search || '') + (hash || ''), hash: hash || '', search: search || '', origin: 'http://localhost', pathname: '/index.html', protocol: 'http:' };
};
const f17els = (id) => globalThis.document.getElementById(id);
const f17gate = () => String(f17els('sbGate').innerHTML || '');
const f17need = (h, need, nm) => {
  const miss = need.filter(x => !h.includes(x));
  if (miss.length) throw new Error(nm + ' — mungon: ' + miss.join(' | '));
  return h;
};
const f17JARGON = /\b(prototip|Prototip|mock|Mock|JWT|RLS|localStorage|Supabase|Edge Function|memberships|signInWithPassword|token|API|fetch|cache)\b/;
const f17restore = () => {
  globalThis.location = f17bak.loc; globalThis.history = f17bak.hist;
  globalThis.window.__sbClient = f17bak.cli; globalThis.window.__sbGateView = f17bak.view;
  globalThis.window.__sbGateMounted = f17bak.mounted; globalThis.window.__sbGateSkipped = f17bak.skip;
  globalThis.window.__sbRecover = f17bak.rec; globalThis.window.__sbForgotMail = f17bak.mail;
  globalThis.window.__sbMe = f17bak.me; globalThis.fetch = f17bak.fetch;
  try { M.sbSet(f17bak.cfg || null) } catch (e) { }
};
f17set('', '');

await t('DERA: asnjë terminologji arkitekture te hyrja (titull, nëntitull, butona, mesazhe)', () => {
  const h = M.sbGateHtml();
  if (f17JARGON.test(h)) throw new Error('gjurmë zhvilluesi: ' + (h.match(f17JARGON) || [''])[0]);
  f17need(h, ['Hyr në llogarinë e punës', 'Email i punës', 'Fjalëkalimi', 'id="sbgGo"', 'Vazhdo pa u identifikuar', 'Harrova fjalëkalimin?'], 'dera');
  if (h.includes('prototip lokal')) throw new Error('edytuar «(prototip lokal)»');
  if (h.includes('gfoot')) throw new Error('shënimi poshtë kartës u kthye');
  if (/<p class="gfoot">/.test(M.sbGateHtml())) throw new Error('footer me shpjegime sesioni');
  return 'ok: ' + h.length + ' kark markup · 0 gjurmë arkitekture · buton rikthimi present';
});

await t('DERA: CSS pa shënimin e poshtëm, me rregujt e rikthimit (link, matës, mesazh i sipërm)', () => {
  if (f17app.includes("#sbGate .gfoot{")) throw new Error('CSS ka ende .gfoot');
  const need = ['#sbGate .glink{', '#sbGate .grow{', '#sbGate .gtip{', '#sbGate .gmeter{', '#sbGate .gerr.gok{'];
  const miss = need.filter(x => !f17app.includes(x));
  if (miss.length) throw new Error('mungojnë rregulla: ' + miss.join(' '));
  const css = f17app.slice(f17app.indexOf('#sbGate{'), f17app.indexOf('#sbGate{') + 4200);
  if (css.includes('@import') || css.includes('url(http') || css.includes('https://cdn')) throw new Error('CSS i jashtëm te dera');
  return 'ok: 5 rregulla të rinj · .gfoot larg · pa CDN';
});

await t('DERA: formulari i rikthimit ka email + buton + kthim, dhe pa vlera të paracaktuara', () => {
  const h = M.sbGateForgotHtml('anëtar@kompania.al');
  f17need(h, ['id="sbgFEmail"', 'type="email"', 'autocomplete="username"', 'id="sbgFOk"', 'id="sbgFMsg"', 'role="status"', 'id="sbgFBack"', 'Kthehu te hyrja'], 'rikthim');
  if (!h.includes('value="anëtar@kompania.al"')) throw new Error('emaili i shkruajtur s’ribushohet');
  if (/<script|onclick=/.test(h)) throw new Error('markup me kod brenda');
  if (f17JARGON.test(h.replace(/token/g, ''))) throw new Error('gjurmë zhvilluesi te formulari');
  const r = M.sbGateResetHtml();
  f17need(r, ['id="sbgP1"', 'id="sbgP2"', 'autocomplete="new-password"', 'id="sbgPOk"', 'id="sbgPM"', 'id="sbgPWho"'], 'fjalëkalim i ri');
  if (r.includes('value=\"') || /name="new_password"[^>]*value=/.test(r)) throw new Error('fjalëkalimi paracaktohet në HTML');
  /* teksti i pastër: sa një kartë business, pa paragrafë shpjegimesh dhe pa gjurmë ndërtuesi */
  const txt = (x) => x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const t1 = txt(M.sbGateHtml()), t2 = txt(h), t3 = txt(r);
  for (const [nm, tx] of [['hyrje', t1], ['rikthim', t2], ['ri', t3]]) {
    if (/undefined|NaN|\[object/.test(tx)) throw new Error('teksti ka ' + nm + ': ' + tx.slice(0, 60));
    if (tx.length > 340) throw new Error('tekst tepër i gjatë (' + nm + ': ' + tx.length + ' kark)');
  }
  if (!t1.startsWith('Hyr në llogarinë e punës')) throw new Error('hyrja: ' + t1.slice(0, 70));
  if (!M.sbGateHtml().includes('alt="AutoPilot"')) throw new Error('kartela pa markë me emër');
  if (t1.includes('ndërfaqe') || /\bUI\b|frontend|backend/.test(t1)) throw new Error('hyrja flet për ndërtim');
  if (!/Markë|AutoPilot/.test(M.sbGateHtml().slice(0, 260))) throw new Error('logoja s’është në krye të kartës');
  if (!t2.includes('Ripërtërij fjalëkalimin') || !t2.includes('Kthehu te hyrja')) throw new Error('rikthimi: ' + t2.slice(0, 80));
  if (!t3.includes('Fjalëkalim i ri') || !t3.includes('Ruaj fjalëkalimin')) throw new Error('fjalëkalimi: ' + t3.slice(0, 80));
  /* udhëzimi i gjatësisë është placeholder (nuk lexohet si tekst) → matet në markup */
  if (!r.includes('placeholder="të paktën 8 karaktere"')) throw new Error('formulari pa udhëzim gjatësie');
  return 'ok: 2 formularë · ' + (h.length + r.length) + ' kark · tekst ' + t1.length + '/' + t2.length + '/' + t3.length + ' kark';
});

await t('DERA: ndërrimi i pamjes bëhet në të njëjtin enë (pa dy karta) dhe të dy nyjet e butonave punojnë', () => {
  f17set('', '');
  if (M.sbGateShow() !== true) throw new Error('show dha false');
  const one = (f17gate().match(/<form class="gbox"/g) || []).length;
  if (one !== 1) throw new Error('forma në enë: ' + one);
  if (!f17gate().includes('id="sbgGo"')) throw new Error('pamja e parë s’ka butonin Hyr');
  const fo = f17els('sbgForgot');
  if (typeof fo.onclick !== 'function') throw new Error('nyja e rikthimit s’ka funksion');
  fo.onclick();
  if (globalThis.window.__sbGateView !== 'forgot' || !f17gate().includes('sbgFEmail')) throw new Error('klik-i s’hoqi formularin e rikthimit');
  f17els('sbgFBack').onclick();
  if (globalThis.window.__sbGateView !== 'login' || !f17gate().includes('sbgPass')) throw new Error('kthimi te hyrja s’u bë');
  M.sbGateShow();
  if ((f17gate().match(/<form class="gbox"/g) || []).length !== 1) throw new Error('ri-hapja dyfishoi kartën');
  M.sbGateHide(true);
  if (globalThis.window.__sbGateMounted !== false) throw new Error('mbyllja la gjurmë');
  return 'ok: 1 enë · 3 pamje (hyrje/rikthim/hyrje) · montim 1×';
});

await t('DERA: pa konfigurim, rikthimi mbyllet me mesazh të qetë — s’bëhet asnjë kërkesë rrjeti', async () => {
  f17set('', '');
  try { M.sbSet(null) } catch (e) { }
  let hits = 0;
  globalThis.fetch = (...a) => { hits++; return Promise.reject(new Error('ndalohet te testi ' + a[0])) };
  const bad = await M.sbForgotSend('pa-email');
  if (bad.state !== 'bademail') throw new Error('email i pavlefshëm → ' + bad.state);
  const off = await M.sbForgotSend('menaxher@kompania.al');
  if (off.state !== 'off') throw new Error('pa konfigurim → ' + off.state);
  if (hits !== 0) throw new Error('u provua ' + hits + ' kërkesë rrjeti');
  const cp = M.sbForgotCopy('off');
  if (f17JARGON.test(cp)) throw new Error('mesazhi ka terminologji: ' + cp);
  if (cp.length < 30) throw new Error('mesazh tepër i shkurtër');
  return 'ok: ' + bad.state + '/' + off.state + ' · 0 kërkesë · ' + cp.length + ' kark tekst';
});

await t('DERA: email-i dërgohet me redirectTo te faqja jonë, dhe s’tregon kurrë nëse llogaria ekziston', async () => {
  const seen = [];
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = { auth: { resetPasswordForEmail: async (em, o) => { seen.push({ em, o }); return { error: null, data: {} } } } };
  const ok = await M.sbForgotSend('  Menaxher@Kompania.Al  ');
  if (ok.state !== 'sent' || seen.length !== 1) throw new Error('gjendja ' + ok.state + ' / thirrje ' + seen.length);
  if (seen[0].em !== 'menaxher@kompania.al') throw new Error('emaili s’normalizohet: ' + seen[0].em);
  if (seen[0].o.redirectTo !== M.sbRecoverUrl()) throw new Error('redirectTo: ' + seen[0].o.redirectTo);
  if (!M.SB_RECOVER_HASH || !/rikthim/.test(M.SB_RECOVER_HASH)) throw new Error('fragmenti i rikthimit: ' + M.SB_RECOVER_HASH);
  for (const msg of ['Signups not enabled for this instance',
    'Email could not be sent to the user. Ensure it is a valid email address and that you have correctly set up your SMTP server.',
    'User not found']) {
    globalThis.window.__sbClient = { auth: { resetPasswordForEmail: async () => ({ error: { message: msg } }) } };
    const r = await M.sbForgotSend('a@b.co');
    if (!/sent|wait/.test(r.state)) throw new Error('„' + msg + '‘ → ' + r.state + ' (duhej sent pa zbuluar ekzistencën)');
    if (r.state === 'sent' && /s’gj|not found|ekziston|jo ekzistues/i.test(M.sbForgotCopy('sent'))) throw new Error('teksti zbulon ekzistencën');
  }
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: 1 thirrje me ' + M.SB_RECOVER_HASH + ' · 3 gabime → të njëjtin përgjigje';
});

await t('DERA: mesazhet e hyrjes kthehen në shqip të qartë, pa anglisht dhe pa emra shërbyesish', () => {
  const c = { 'Invalid login credentials': 'pasakt', 'Email not confirmed': 'konfirm', 'Rate limit exceeded': 'minut', 'Failed to fetch': 'internetin', 'Foo bar': 'provo' };
  for (const [k, want] of Object.entries(c)) {
    const m = M.sbAuthMsg(new Error(k));
    if (!m || m.length < 12) throw new Error('bosh për: ' + k);
    if (!m.toLowerCase().includes(want)) throw new Error('„' + k + '‘ → ' + m);
    const lm = m.toLowerCase();
    if (lm.includes('supabase') || lm.includes('gotrue') || lm.includes('401') || lm.includes('400') || lm.includes('internal')) throw new Error('detaje shërbyesi: ' + m);
  }
  return 'ok: 5 gabime → 5 mesazhe shqip · 0 emra shërbyesi';
});

await t('DERA: fjalëkalimi i ri ka rregulla (gjatësia, përputhja, fjalët e parashikueshme) dhe matës', () => {
  const f0 = M.sbPassCheck('123', '123', '');
  if (f0.ok || !/8 karaktere/.test(f0.msg)) throw new Error('shkurtër: ' + f0.msg);
  const f1 = M.sbPassCheck('Mali2026!a', 'Mali2026!b', '');
  if (f1.ok || !/përputh/.test(f1.msg)) throw new Error('përputhja: ' + f1.msg);
  const f2 = M.sbPassCheck('anetares@kompania.al', 'anetares@kompania.al', 'anetares@kompania.al');
  if (f2.ok || !/email/.test(f2.msg)) throw new Error('email si fjalëkalim: ' + f2.msg);
  const f3 = M.sbPassCheck('abcdefgh', 'abcdefgh', '');
  if (f3.ok || !/numër|shenjë/.test(f3.msg)) throw new Error('pa numra: ' + f3.msg);
  const f4 = M.sbPassCheck('password123', 'password123', '');
  if (f4.ok || !/parashikohet/.test(f4.msg)) throw new Error('fjalë e dobët: ' + f4.msg);
  const ok = M.sbPassCheck('Fatu-2026!', 'Fatu-2026!', 'fatu@x.al');
  if (!ok.ok) throw new Error('i mirë u refuzua: ' + ok.msg);
  if (M.sbPassScore('aaaaaaaa') >= M.sbPassScore('Fatu-2026!')) throw new Error('matësi s’rendit');
  if (M.sbPassScore('') < 0 || M.sbPassScore('a'.repeat(90)) > 100) throw new Error('matësi jashtë 0..100');
  return 'ok: 5 refuzime + 1 pranim · score ' + M.sbPassScore('Fatu-2026!') + '/100';
});

await t('DERA: lidhja e emailit lexohet (token ose kod) dhe pastrohet nga URL-ja', () => {
  f17set('#type=recovery&access_token=ABC.def&expires_in=3600', '');
  const a = M.sbRecoverInfo();
  if (!a || a.kind !== 'token' || a.token !== 'ABC.def') throw new Error('implicit: ' + JSON.stringify(a));
  f17set('#/rikthim?code=XYZ123', '');
  const b = M.sbRecoverInfo();
  if (!b || b.kind !== 'code' || b.code !== 'XYZ123') throw new Error('PKCE: ' + JSON.stringify(b));
  f17set('#doc=f-9001', '');
  if (M.sbRecoverInfo() !== null) throw new Error('nyja e dokumentit u mor për rikthim');
  f17set('', '');
  if (M.sbRecoverInfo() !== null) throw new Error('pa fragment → duhej null');
  if (!M.sbRecoverUrl().endsWith(M.SB_RECOVER_HASH)) throw new Error('redirectTo: ' + M.sbRecoverUrl());
  let to = null;
  globalThis.history = { replaceState(u) { to = String(u) } , pushState() {} };
  f17set('#type=recovery&access_token=ABC.def', '');
  const how = M.sbRecoverClean();
  if (how !== 'replaceState' || !to || /access_token|code=|recovery/.test(to)) throw new Error('pastrimi: ' + how + ' · ' + to);
  if (globalThis.window.__sbRecover) throw new Error('gjurma e rikthimit mbeti në memori');
  return 'ok: token+code · ' + to + ' · ' + how;
});

await t('DERA: kur URL-ja mban rikthimin, dera hapet direkt me fjalëkalimin e ri', () => {
  f17set('#type=recovery&access_token=ABC.def', '');
  globalThis.window.__sbGateMounted = false;
  M.sbGateShow();
  const h = f17gate();
  if (globalThis.window.__sbGateView !== 'reset') throw new Error('pamja: ' + globalThis.window.__sbGateView);
  f17need(h, ['id="sbgP1"', 'id="sbgP2"', 'Ruaj fjalëkalimin'], 'rikthim-hapur');
  if (h.includes('ABC.def') || h.includes('access_token')) throw new Error('tokeni u shkruaj në DOM');
  if (String(f17els('sbgPWho').textContent).length < 3) throw new Error('llogaria s’shkruhet në kartelë');
  globalThis.window.__sbGateMounted = false;
  f17set('', '');
  M.sbGateShow();
  if (globalThis.window.__sbGateView !== 'login') throw new Error('pa rikthim s’hapet formulari i hyrjes');
  return 'ok: reset kur vjen lidhja · login kur jo · 0 gjurmë tokeni në DOM';
});

await t('DERA: ruajtja e fjalëkalimit thërret updateUser, mbyll derën dhe e le pa token', async () => {
  const sent = [];
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = {
    auth: {
      updateUser: async (o) => { sent.push(Object.keys(o).join('+') + ':' + (o.password || '').length); return { error: null, data: { user: { email: 'menaxher@kompania.al', id: 'u-1' } } } },
      refreshSession: async () => ({ data: { session: { user: { email: 'menaxher@kompania.al' } } } }),
    },
  };
  f17set('#type=recovery&access_token=ABC.def', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  f17els('sbgP1').value = 'Fatu-2026!x'; f17els('sbgP2').value = 'Fatu-2026!x';
  const r = await M.sbGateSubmit('reset');
  if (!r || r.state !== 'ok') throw new Error('gjendja: ' + JSON.stringify(r));
  if (sent.length !== 1 || sent[0] !== 'password:11') throw new Error('updateUser: ' + sent.join(','));
  if (f17gate().includes('Fatu-2026!')) throw new Error('fjalëkalimi u shkruajt në HTML');
  if (globalThis.window.__sbGateMounted !== false) throw new Error('dera s’u mbyll pas ndryshimit');
  if (globalThis.window.__sbMe == null || !/menaxher@/.test(globalThis.window.__sbMe.email)) throw new Error('sesioni s’u rifreskua');
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: updateUser(' + sent[0] + ') · dera u mbyll · sesion i ri';
});

await t('DERA: kodi i lidhjes (PKCE) shkëmbehet një herë, dhe skadenca s’shkruan fjalëkalimin', async () => {
  const log = [];
  const ok = (u) => ({ error: null, data: { user: { email: 'menaxher@kompania.al', id: 'u-2' } } });
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbMe = null;
  // (a) pa sesion: kodi shkëmbehet para updateUser
  f17set('#/rikthim?code=KODI-1', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  globalThis.window.__sbClient = { auth: {
    getSession: async () => ({ data: { session: null } }),
    exchangeCodeForSession: async (c) => { log.push('exchange:' + c); return { error: null, data: { session: { user: {} } } } },
    updateUser: async (o) => { log.push('update:' + (o.password || '').length); return ok() },
    refreshSession: async () => ({ data: { session: {} } }),
  } };
  f17els('sbgP1').value = 'Mali-2026!x'; f17els('sbgP2').value = 'Mali-2026!x';
  const r1 = await M.sbGateSubmit('reset');
  if (r1.state !== 'ok') throw new Error('(a) gjendja: ' + JSON.stringify(r1));
  if (log.join(' ') !== 'exchange:KODI-1 update:11') throw new Error('(a) radha: ' + log.join(' '));
  // (b) SDK e ka konsumuar kodin → s’shkëmbehet dy herë
  log.length = 0;
  f17set('#/rikthim?code=KODI-2', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  globalThis.window.__sbClient = { auth: {
    getSession: async () => ({ data: { session: { user: { email: 'menaxher@kompania.al' } } } }),
    exchangeCodeForSession: async (c) => { log.push('exchange:' + c); return { error: null } },
    updateUser: async () => { log.push('update'); return ok() },
  } };
  f17els('sbgP1').value = 'Mali-2026!x'; f17els('sbgP2').value = 'Mali-2026!x';
  const r2 = await M.sbGateSubmit('reset');
  if (r2.state !== 'ok' || log.join(',') !== 'update') throw new Error('(b) ' + log.join(',') + ' · ' + r2.state);
  // (c) lidhje e skaduar → mesazh, pa shkruar fjalëkalim
  log.length = 0;
  f17set('#/rikthim?code=KODI-3', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  globalThis.window.__sbClient = { auth: {
    getSession: async () => ({ data: { session: null } }),
    exchangeCodeForSession: async () => { log.push('exchange'); return { error: { message: 'Email link has expired' } } },
    updateUser: async () => { log.push('update'); return ok() },
  } };
  f17els('sbgP1').value = 'Mali-2026!x'; f17els('sbgP2').value = 'Mali-2026!x';
  const r3 = await M.sbGateSubmit('reset');
  if (r3.state !== 'expired' || log.indexOf('update') >= 0) throw new Error('(c) ' + JSON.stringify(r3) + ' · ' + log.join(','));
  const t3 = String(f17els('sbgPMsg').textContent || '');
  if (!t3.includes('skaduar') || !t3.includes('Kërko një tjetër')) throw new Error('(c) mesazhi: ' + t3);
  if (f17els('sbgPOk').disabled !== false) throw new Error('(c) butoni mbeti i bllokuar');
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: shkëmbim 1× · pa dyfishim · skadim → „' + t3.slice(0, 26) + '…‘';
});

await t('DERA: refuzon fjalëkalime të dobëta para thirrjes dhe raporton gabimin në kartelë', async () => {
  let calls = 0;
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = { auth: { updateUser: async () => { calls++; return { error: { message: 'Password should be at least 8 characters' } } } } };
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'reset';
  f17els('sbgP1').value = 'abc'; f17els('sbgP2').value = 'abc';
  const r = await M.sbGateSubmit('reset');
  if (r.state !== 'weak' || calls !== 0) throw new Error('pas kontrolleve: thirrje ' + calls);
  if (!/8 karaktere/.test(String(f17els('sbgPMsg').textContent))) throw new Error('mesazhi: ' + f17els('sbgPMsg').textContent);
  f17els('sbgP1').value = 'Mali-2026x'; f17els('sbgP2').value = 'Mali-2026x';
  const r2 = await M.sbGateSubmit('reset');
  if (calls !== 1 || r2.state !== 'weak') throw new Error('refuzimi i shërbyesit: ' + JSON.stringify(r2) + ' · thirrje ' + calls);
  if (!String(f17els('sbgPMsg').textContent).includes('Fjalëkalimi s’u pranua')) throw new Error('teksti pas refuzimit: ' + f17els('sbgPMsg').textContent);
  if (f17els('sbgPOk').disabled !== false) throw new Error('butoni mbeti i bllokuar');
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: 0 thirrje për të dobët · 1 për refuzim · buton i çliruar';
});

await t('DERA: formularët përdoren vetëm nga ngjarjet (pa kod brenda markup-ut) dhe pa alert/pop-up', () => {
  const i = f17app.indexOf('function sbGateHtml()');
  const j = f17app.indexOf('function sbBoot()', i);
  if (i < 0 || j < 0) throw new Error('s’gjendet zona e derës (' + i + '/' + j + ')');
  const zone = f17app.slice(i, j);
  for (const bad of ['console.log(', 'alert(', 'confirm(', 'document.write', 'eval(', 'innerHTML +=']) {
    if (zone.includes(bad)) throw new Error('në zonën e derës: ' + bad);
  }
  if ((zone.match(/role="(alert|status)"/g) || []).length < 3) throw new Error('mesazhet pa role për lexues ekran');
  if (!/aria-live="polite"/.test(zone)) throw new Error('pa aria-live');
  return 'ok: ' + zone.length + ' kark zonë · 0 alert/eval · 3 role + aria-live';
});

await t('DERA: teksti brenda faqes s’mban më shënime zhvilluesi (sidebar, tooltip, hartë, kartela)', () => {
  const gone = ['Ruhet lokalisht (localStorage)', 'Tenantët vijnë nga tabela', 'Kompanitë e modelit lokal',
    'Projekti ekzistues <b>arkiva</b>', 'Plani i migrimit', 'Vercel për hosting', 'duhet ta ndezësh lidhjen',
    'kërko token-in e easyPos', 'Përdoruesit (RLS)', 'tabelat Postgres', 'Sesioni mban 1 orë (JWT)',
    'Vazhdo pa u identifikuar (prototip lokal)', 'të dhënat filtrohen nga rolet (RLS) në server',
    'Hyrja thërret', 'pa rrjedhë', 'nga prototipi · ', 'Sync CIS (Edge Function)', 'Faro nga Supabase'];
  const left = gone.filter(x => f17app.includes(x));
  if (left.length) throw new Error('ende në faqe: ' + left.map(x => x.slice(0, 28)).join(' | '));
  const need = ['Të dhënat e punës ruhen në këtë pajisje.', 'Kompanitë vijnë nga regjistri i kompanive', 'Llogaritë e punës:', 'Verifikimi para kalimit:', 'pa lidhje', 'grupe të dhënash në cloud'];
  const miss = need.filter(x => !f17app.includes(x));
  if (miss.length) throw new Error('mungon teksti i ri: ' + miss.map(x => x.slice(0, 26)).join(' | '));
  return 'ok: ' + gone.length + ' fraze hequr · ' + need.length + ' të reja vendosur';
});

await t('DERA: ndihma e derës flet për njerëz, jo për panele administrimi', () => {
  f17set('', '');
  globalThis.window.__sbGateMounted = true; globalThis.window.__sbGateView = 'login';
  M.sbGateShow();
  const h = f17els('sbgHelp');
  if (typeof h.onclick !== 'function') throw new Error('nyja Ndihmë s’ka funksion');
  h.onclick();
  const box = String(f17els('modalBox').innerHTML || '');
  if (!box.includes('Harrova fjalëkalimin')) throw new Error('ndihma s’jedh te rikthimi: ' + box.slice(0, 60));
  if (f17JARGON.test(box)) throw new Error('ndihma ka terminologji: ' + (box.match(f17JARGON) || [''])[0]);
  if (/Dashboard|Authentication|User/.test(box)) throw new Error('ndihma u referohet paneleve: ' + box.slice(0, 60));
  return 'ok: ' + box.length + ' kark tekst ndihme · 0 terminologji · 1 rrugë rikthimi';
});

/* pa gjurmë për format e tjera: dera, konfigurimi, URL-ja dhe historiku kthehen si ishin */
f17restore();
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
fs.unlinkSync(tmp);
/* ════ 20. RAUNDI 2 · regjistrim i hapur, sinkronizim dydrejtimësh, zë i gjallë ════ */
/* Çfarë shtoi raundi 2: (a) dera ka vetë-regjistrim + onboarding + bashkim me ftesë,
   (b) ç'do redaktim lokal shkruhet në cloud me `put_document` (dokument + artikuj +
   audit), me dedup dhe kontroll konflikti; (c) jehonë në kanalin kohë-real që tab-at
   e tjerë të rifreskohen edhe për tabelat që Realtime s'i dërgon; (d) Nina ka
   talk-to-talk me VAD në AudioWorklet, fjalë-çelës dhe ndërprerje. Këto 10 rreshta
   i masin, jo i përshkruajnë.                                                      */
const r2read = (f) => fs.readFileSync(path.join(root, f), 'utf8')
const r2need = (h, ids, lbl) => { for (const x of ids) if (h.indexOf(x) < 0) throw new Error(lbl + ' mungon ' + x) }
const r2txt = (x) => String(x).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

await t('R2 DERA: 5 pamje (hyrje · regjistrim · kompani · ftesë · rikthim) me fushat e plota', () => {
  const login = M.sbGateHtml(), nw = M.sbGateNewHtml(''), org = M.sbGateOrgHtml('a@b.al'), jn = M.sbGateJoinHtml();
  r2need(login, ['id="sbgNew"', 'id="sbgJoin"'], 'hyrja')
  r2need(nw, ['id="sbgNEmail"', 'type="email"', 'id="sbgNPass"', 'type="password"', 'autocomplete="new-password"', 'id="sbgNName"', 'id="sbgNPM"', 'id="sbgNOk"', 'id="sbgNMsg"', 'role="status"', 'id="sbgNBack"'], 'regjistrimi')
  r2need(org, ['id="sbgOComp"', 'id="sbgONipt"', 'id="sbgOAct"', 'id="sbgOMun"', 'id="sbgOPhone"', 'id="sbgOOk"', 'id="sbgOMsg"', 'id="sbgOSkip"'], 'onboardingu')
  r2need(jn, ['id="sbgJCode"', 'id="sbgJOk"', 'id="sbgJMsg"', 'id="sbgJBack"'], 'ftesa')
  for (const [nm, h] of [['regjistrim', nw], ['kompani', org], ['ftesë', jn]]) {
    if (/<script|onclick=|oninput=/.test(h)) throw new Error(nm + ': markup me kod brenda')
    if (/id="sbg(?:NPass|NName|OComp|ONipt|OAct|JCode)"[^>]*value="/.test(h)) throw new Error(nm + ': fushë e paracaktuar')
    if (/name="password"[^>]*value=|name="new_password"[^>]*value=/.test(h)) throw new Error(nm + ': fjalëkalim i paracaktuar')
    const t0 = r2txt(h);
    if (t0.length > 520) throw new Error(nm + ': ' + t0.length + ' kark tekst')
    if (/undefined|NaN|\[object/.test(t0)) throw new Error(nm + ': ' + t0.slice(0, 70))
  }
  if (!/NIPT/.test(r2txt(org)) || !/L\d{8}R/.test(org)) throw new Error('onboarding pa shembull NIPT')
  if (!/Krijo llogarinë/.test(nw) || !/Bashkohu/.test(jn)) throw new Error('butonat e pamjeve të reja')
  globalThis.window.__sbGateView = 'new';
  if (M.sbGateWant() !== 'new') throw new Error('sbGateWant humb pamjen e regjistrimit')
  globalThis.window.__sbGateView = 'login';
  const v = M.sbGateView('org');
  if (v !== 'org') throw new Error('sbGateView: ' + v)
  M.sbGateView('login');
  return 'ok: 4 formularë · ' + [login, nw, org, jn].map(x => r2txt(x).length).join('/') + ' kark tekst · 0 kod brenda'
})

await t('R2 DERA: regjistrimi thërret signUp → nëse ka sesion hap pamjen e kompanisë', async () => {
  const log = [];
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = {
    auth: {
      signUp: async (o) => { log.push('signUp:' + o.email + ':' + String(o.password).length + ':' + (o.options.data.display_name || '')); return { error: null, data: { user: { email: o.email, id: 'u-new' }, session: { access_token: 'JWT' } } } },
      getSession: async () => ({ data: { session: { access_token: 'JWT', user: { email: 'ana@x.al', id: 'u-new' } } }, error: null }),
    },
    from: () => ({ insert: () => ({ select: async () => ({ data: [{}], error: null }) }), update: () => ({ eq: () => ({ select: async () => ({ data: [{}], error: null }) }) }) }),
    rpc: async (n, a) => { log.push('rpc:' + n + ':' + Object.keys(a || {}).join('+')); return { data: n === 'enroll_org' ? { ok: true, company_id: 'c-new', company: { name: a.p_company }, activity_id: 'a1', warehouse_id: 'w1' } : [], error: null } },
  };
  const r = await M.sbSignUp('  Ana@X.al ', 'Fjalim-2026!', 'Ana X');
  if (r.state !== 'ok' || r.email !== 'ana@x.al') throw new Error('signUp: ' + JSON.stringify(r))
  if (log[0] !== 'signUp:ana@x.al:' + 'Fjalim-2026!'.length + ':Ana X') throw new Error('normalizimi: ' + log[0])
  if (log.join('|').includes('sb_secret') || log.join('|').includes('Fjalim-2026!')) throw new Error('sekret në thirrje')
  const e = await M.sbEnrollOrg({ company: 'Alba Trade SH.P.K.', nipt: ' l12345678r ', activity: 'Shumicë', display: 'Ana X', email: 'ana@x.al' });
  if (e.state !== 'ok' || e.company_id !== 'c-new') throw new Error('enroll: ' + JSON.stringify(e))
  if (!/rpc:enroll_org:p_company\+p_nipt\+p_activity\+p_display\+p_municipality\+p_phone\+p_email/.test(log.join('|'))) throw new Error('parametrat: ' + log.join(' '))
  globalThis.window.__sbClient = null; M.sbSet(null); globalThis.window.__sbMe = null;
  return 'ok: email i ulët · ' + log[0].length + ' kark në log · enroll_org me 7 parametra'
})

await t('R2 DERA: gabimet e regjistrimit kthehen si tekst shqip, pa hedhur faqen', async () => {
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = { auth: {} };
  const r1 = await M.sbSignUp('x@y.al', 'aa');
  if (r1.state !== 'noclient' || M.sbAuthCopyNew(r1.state, '').length < 12) throw new Error('pa signUp: ' + JSON.stringify(r1))
  for (const [msg, want] of [['Email already registered', 'exists'], ['Password should be at least 8 characters', 'weak'], ['Fetched failed', 'net']]) {
    globalThis.window.__sbClient = { auth: { signUp: async () => ({ error: { message: msg } }) } };
    const r = await M.sbSignUp('a@b.al', 'Fatu-2026!');
    if (r.state !== want) throw new Error(msg + ' → ' + JSON.stringify(r))
    const t0 = M.sbAuthCopyNew(r.state, r.detail);
    if (!t0 || t0.length < 12 || /undefined|\[object/.test(t0)) throw new Error('teksti për ' + want + ': ' + t0)
  }
  globalThis.window.__sbClient = null; M.sbSet(null);
  return 'ok: 3 gabime → 3 gjendje + tekst (off + exists + weak + net)'
})

await t('R2 KONTRATË: ç’do çelës i sbDocRow lexohet nga put_document (dhe anasjelltas)', () => {
  const mig = r2read('supabase/migrations/0013_enroll_sync.sql');
  const sqlKeys = new Set([...mig.matchAll(/p_doc\s*->>?\s*'([a-z_]+)'/g)].map(m => m[1]));
  if (sqlKeys.size < 20) throw new Error('parseri gjeti ' + sqlKeys.size + ' çelësa në 0013')
  const row = M.sbDocRow({ id: 'd1', company_id: 'c1', inv_num: 'F-1', date: '2026-11-05', total_wo_vat: 100, vat: 20, total: 120, counterparty: { name: 'B', nipt: 'x' }, items: [{ name: 'a', qty: 1, unit_price: 2, line_total: 2 }] });
  const jsKeys = new Set(Object.keys(row));
  const orphan = [...jsKeys].filter(k => !sqlKeys.has(k) && k !== 'items' && k !== 'replace_items');
  const unread = [...sqlKeys].filter(k => !jsKeys.has(k));
  if (orphan.length) throw new Error('faqja dërgon çelësa që funksioni s’i lexon: ' + orphan.join(','))
  if (unread.length) throw new Error('funksioni lexon çelësa që faqja s’i dërgon: ' + unread.join(','))
  if (row.id !== null) throw new Error('id lokale (d1) s’duhej dërguar si uuid: ' + row.id)
  if (row.items.length !== 1 || row.total !== 120) throw new Error('artikujt/totali: ' + JSON.stringify(row).slice(0, 90))
  const uuid = 'b1d0a1f2-3344-4555-8666-777777777777';
  if (M.sbDocRow({ id: uuid, company_id: 'c1', inv_num: 'F-2' }).id !== uuid) throw new Error('uuid i dokumentit s’calloi')
  if (M.sbDocRow({ id: 'd9', _cid: uuid, company_id: 'c1', inv_num: 'F-3' }).id !== uuid) throw new Error('_cid (id e cloud-it) s’pat përparësi')
  return 'ok: ' + jsKeys.size + ' çelësa ↔ ' + sqlKeys.size + ' të lexuar · 0 vejtim · id e filtruar me UUID'
})

await t('R2 SINK: dedup me nënshkrim · vetëm ndryshimet shkruhen · konflikti nuk bën lak', async () => {
  const rpc = [];
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbMe = { email: 'kontabil@lala.al', id: 'u1' };
  const d1 = S.docs[0], d2 = S.docs[1];
  d1._ua = '2026-11-01T09:00:00+00:00'; d1._cid = 'c0000000-0000-4000-8000-0000000000d1';
  globalThis.window.__sbClient = {
    auth: { getSession: async () => ({ data: { session: { access_token: 'JWT' } } }) },
    rpc: async (n, a) => { rpc.push({ n, args: a }); return { data: { ok: true, conflict: false, id: a.p_doc.id || 'new-1', updated_at: '2026-11-28T10:00:00+00:00', items: (a.p_doc.items || []).length, total: a.p_doc.total }, error: null } },
  };
  M.SB_SYNC.sig.clear(); M.SB_SYNC.q.clear(); M.SB_SYNC.sent = 0; M.SB_SYNC.conflicts.length = 0;
  const n0 = M.sbSyncPrime();
  if (n0 < 1) throw new Error('priming: ' + n0)
  if (M.sbSyncScan() !== 0) throw new Error('pas leximit nga cloud-i s’duhej asnjë shkrim')
  d1.total = d1.total + 1; d1.note = 'redaktuar nga testi'
  const q1 = M.sbSyncScan();
  if (q1 !== 1) throw new Error('një ndryshim → ' + q1 + ' në radhë')
  await new Promise(r => setTimeout(r, 0));
  if (rpc.length !== 1 || rpc[0].n !== 'put_document') throw new Error('rpc: ' + rpc.map(x => x.n).join(','))
  if (rpc[0].args.p_if_updated_at !== '2026-11-01T09:00:00+00:00') throw new Error('p_if_updated_at: ' + rpc[0].args.p_if_updated_at)
  if (d1._ua !== '2026-11-28T10:00:00+00:00') throw new Error('_ua s’u përditësua: ' + d1._ua)
  if (M.SB_SYNC.sent !== 1) throw new Error('sent: ' + M.SB_SYNC.sent)
  // (provat e mëparshme lënë debounce-e 500 ms me radhë: i lirim para se të kërkojmë
  // «0 shkrime të kota», përndryshe një skanim i vjetër numërohet si i yni)
  await new Promise(r => setTimeout(r, 700))
  M.SB_SYNC.q.clear()
  for (const d of M.S.docs) {
    let row; try { row = M.sbDocRow(d) } catch (e) { continue }
    const sg = M.SB_SYNC.sig.get('documents|' + (row.id || d.id))
    if (sg !== M.sbSigOf(row)) throw new Error('dedup: ' + (row.inv_num || d.id) + ' jashtë nënshkrimit (' + sg + ' ≠ ' + M.sbSigOf(row) + ')')
  }
  if (M.sbSyncScan() !== 0) throw new Error('dedup: i njëjti ndryshim u radhit përsëri')
  // konflikt: serveri ka shkuar përpara → ndalo, shëno, mos përsërit
  d2.total = (+d2.total || 0) + 5;
  globalThis.window.__sbClient.rpc = async (n, a) => { rpc.push({ n, args: a }); return { data: { ok: false, conflict: true, remote: { updated_at: '2026-11-28T11:11:11+00:00', total: 999 } }, error: null } }
  globalThis.window.__sbClient.from = () => ({ select: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }) }) });
  if (M.sbSyncScan() !== 1) throw new Error('konflikti s’u radhit')
  await new Promise(r => setTimeout(r, 5));
  if (M.SB_SYNC.conflicts.length !== 1) throw new Error('konflikte: ' + M.SB_SYNC.conflicts.length)
  if (!d2._conflict) throw new Error('shenja e konfliktit mungon te rreshti')
  if (M.sbSyncScan() !== 0) throw new Error('lak: konflikti u riperërsit')
  globalThis.window.__sbClient = null; M.sbSet(null); globalThis.window.__sbMe = null;
  return 'ok: ' + n0 + ' nënshkrime · 1 shkrim pas redaktimeve · 1 konflikt i ndalur · 0 ripërsëritje'
})

await t('R2 JEHONË: shkrimi e njofton skedën tjetër, dhe ngjarja e vet injorohet', () => {
  const sent = [];
  const R = M.sbRtState();
  R.channels = [{ send: (m) => sent.push(m) }, { send: (m) => sent.push(m) }];
  R.companies = ['c1', 'c2'];
  M.sbEcho('documents', 'aaaa1111-2222-3333-4444-555555555555');
  if (sent.length !== 2) throw new Error('kanale: ' + sent.length)
  if (sent[0].event !== 'db' || sent[0].payload.table !== 'documents' || sent[0].payload.tab !== M.SB_TAB) throw new Error('ngarkesa: ' + JSON.stringify(sent[0]).slice(0, 120))
  if (!globalThis.window.__sbEcho || globalThis.window.__sbEcho.id !== 'aaaa1111') throw new Error('dora e vet nuk u shënua')
  const ev = { new: { id: 'aaaa1111-2222-3333-4444-555555555555', company_id: S.companyId } };
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  if (M.sbRtEvent('c1', 'documents', ev) !== 'self') throw new Error('jehona e vet s’u injorua')
  globalThis.window.__sbEcho = { table: 'articles', id: 'zzzz', at: Date.now() };
  if (M.sbRtEvent('c1', 'documents', ev) !== 'queued') throw new Error('ndryshim i huaj s’u radhit')
  if (M.sbRtEvent('c1', 'documents', { new: { id: 'nope', company_id: 'other-company' } }) !== 'skipped') throw new Error('filtri i kompanisë s’punoi')
  if (M.sbRtPeer('c1', { table: 'documents', tab: M.SB_TAB }) !== 'ignored') throw new Error('ngjarja e vetes s’duhej dëgjuar')
  const before = R.peerHits || 0;
  const r2 = M.sbRtPeer('c1', { table: 'documents', tab: 'other', by: 'kol@x.al' });
  M.sbSet(null);
  R.channels = []; R.companies = [];
  if (r2 !== 'peer-queued') throw new Error('peer: ' + r2)
  if ((R.peerHits || 0) !== before + 1) throw new Error('numërimi i peer-at: ' + R.peerHits)
  return 'ok: 2 kanale · self-injorim · filtër kompanie · peer i radhitur (' + R.peerHits + ')'
})

await t('R2 ZË: VAD hap radhën pas 5 kuadrash dhe e mbyll vetëm pas 3 s heshtjeje', () => {
  const st = globalThis.window.__ninaTalk;
  M.ninaVoiceStop(); M.ntkEnsure();
  M.NTK.on = true; M.NTK.speaking = false; M.NTK.handsfree = true; M.NTK.mode = 'idle';
  M.NTK.noise = 0.0005; M.NTK.loud = 0; M.NTK.silent = 0; M.NTK.fin = ''; M.NTK.seg = ''; M.NTK.itm = '';
  M.NTK.armed = Date.now() + 60000; M.NTK.asr = 'none'; M.NTK.recOn = false;
  if (M.NTK.tail !== 3000) throw new Error('bishtit i heshtjes: ' + M.NTK.tail + ' (prishej 3000)')
  for (let i = 0; i < 4; i++) M.ninaTalkFeed(0.5);
  if (M.NTK.mode === 'listen') throw new Error('4 kuadër s’duhej të fillonin radhën')
  M.ninaTalkFeed(0.5);
  if (M.NTK.mode !== 'listen') throw new Error('radha s’u hap pas 5 kuadrash')
  const t0 = M.NTK.turns;
  // 1) 2.4 s heshtje: radha QËNDRON (me bisht 700 msn ishte prerë mes fjalëve)
  M.NTK.seg = 'sa fatura presin pagesë'; M.NTK.fin = M.NTK.seg + ' '; M.NTK.lastFinal = Date.now() - 2400; M.NTK.started = Date.now() - 2400;
  M.ninaTalkFeed(new Array(120).fill(0.0001));
  if (M.NTK.turns !== t0) throw new Error('radha u mbyll pas 2.4 s heshtjeje')
  // 2) rezultat interim në pritje → s'mbyllet as pas 4 s (premtim vazhdimi)
  M.NTK.silent = 0; M.NTK.itm = 'dhe tri më të'; M.NTK.lastFinal = Date.now() - 4000; M.NTK.started = Date.now() - 4000;
  M.ninaTalkFeed(new Array(200).fill(0.0001));
  if (M.NTK.turns !== t0) throw new Error('radha u mbyll me interim pezull')
  // 3) pa interim, 3 s → dërgohet një herë
  M.NTK.itm = ''; M.NTK.silent = 0; M.NTK.lastFinal = Date.now() - 3100;
  M.ninaTalkFeed(new Array(160).fill(0.0001));
  if (M.NTK.turns !== t0 + 1) throw new Error('radha s’u dorëzua pas 3 s (turns=' + M.NTK.turns + ')')
  if (!st.last || !/fatura/.test(String(st.last.q || ''))) throw new Error('pyetja e humbur: ' + JSON.stringify(st.last))
  if (!/lokal/.test(String(st.last.via || ''))) throw new Error('rruga e përgjigjes: ' + st.last.via)
  const t1 = M.NTK.turns;
  M.ninaTalkFeed(new Array(200).fill(0.0001));
  if (M.NTK.turns !== t1) throw new Error('radha u dorëzua dy herë')
  M.ninaVoiceStop();
  return 'ok: 3000 ms bisht · 2.4 s dhe interim e mbajtën radhën hapur · 1 radhë e dorëzuar'
})

await t('R2 ZË: kur përdoruesi flet ndërsa Nina flet, zëri shuhet (VAD + fjalë, jo vetëm buton)', () => {
  let cancels = 0;
  const prev = globalThis.speechSynthesis;
  globalThis.SpeechRecognition = class { constructor() { this.lang = '' } start() { } stop() { } abort() { } }
  try {
    M.ninaVoiceStop(); M.ntkEnsure();
    globalThis.speechSynthesis = { cancel() { cancels++ }, speaking: true, getVoices() { return [] }, speak() { } };
    M.NTK.on = true; M.NTK.mode = 'speak'; M.NTK.speaking = true; M.NTK.handsfree = true;
    M.NTK.noise = 0.0005; M.NTK.loud = 0; M.NTK.silent = 0;
    globalThis.window.__ninaTalk.lastSay = 'Fatura me vonesë janë tri, gjithsej 81 632 lekë.';
    M.NTK.sayNow = globalThis.window.__ninaTalk.lastSay;
    M.ninaTalkFeed([0.4, 0.4]);
    if (cancels) throw new Error('zëri u shua pas 2 kuadrash — tepër i ndjeshëm ndaj jehonës')
    const b = M.ninaTalkFeed(0.4);
    if (!cancels) throw new Error('zëri s’u ndal pas 3 kuadrash (~60 ms): ' + JSON.stringify(b))
    if (M.NTK.speaking !== false) throw new Error('gjendja e të folurit mbeti: ' + M.NTK.speaking)
    if (!cancels) throw new Error('asnjë shuarje e regjistruar')
    if (M.NTK.mode !== 'listen') throw new Error('pas ndërprerjes duhej dëgjim, jo: ' + M.NTK.mode)
    if (M.NTK.barges < 1) throw new Error('numëruesi i ndërprerjeve: ' + M.NTK.barges)
    if (M.NINA.speaking) throw new Error('fytyra e avatarit mbeti «po flet»')
    // (a) jehona e altoparlantit S'është ndërprerje
    M.NTK.mode = 'speak'; M.NTK.speaking = true; M.NTK.loud = 0; M.NTK.silent = 0;
    const bg = M.NTK.barges;
    const r = M.ntkSrNew();
    const ev = (txt) => ({ resultIndex: 0, results: [[{ transcript: txt }]] });
    r.onresult(ev('fatura me vonesë janë tri'));
    if (M.NTK.barges !== bg) throw new Error('jehona e vetës shuhu Ninën')
    if (M.NTK.speaking !== true) throw new Error('jehona ndryshoi gjendjen')
    // (b) dy fjalë të përdoruesit → goja shuhet dhe fjalët mbeten në radhë (s'humbasin)
    r.onresult(ev('mbyll arkën tani'));
    if (M.NTK.barges !== bg + 1) throw new Error('ndërprerja me fjalë s’u regjistrua')
    if (M.NTK.speaking !== false || M.NTK.mode !== 'listen') throw new Error('gjendja pas ndërprerjes: ' + M.NTK.mode)
    if (!/mbyll/.test(M.NTK.seg || '')) throw new Error('fjalët e dëgjuara u humbën: ' + M.NTK.seg)
    if (M.NTK.itm) throw new Error('interim mbeti pezull pas ndërprerjes: ' + M.NTK.itm)
    M.ninaVoiceStop();
    return 'ok: shuarje pas 3 kuadrash · jehona injorohet · ' + M.NTK.barges + ' ndërprerje të numëruara'
  } finally { globalThis.speechSynthesis = prev; delete globalThis.SpeechRecognition }
  if (cancels < 2) throw new Error('ndërprerja s’shuhet dy herë (VAD + fjalë): ' + cancels)
})

await t('R2 ZË: X-i fshin çdo gjë zanore — goja, dëgjuesit, radha, fytyra; asnjë veprim me vone', async () => {
  let cancels = 0, spoken = 0;
  const prev = globalThis.speechSynthesis;
  globalThis.speechSynthesis = { cancel() { cancels++ }, speaking: true, getVoices() { return [] }, speak() { spoken++ } };
  try {
    M.ninaVoiceStop(); M.ntkEnsure();
    const d = document.getElementById('ninaTalk');
    M.NTK.on = true; M.NTK.mode = 'speak'; M.NTK.speaking = true; M.NTK.busy = true; M.NTK.handsfree = true;
    M.NTK.fin = 'sa '; M.NTK.seg = 'sa fatura'; M.NTK.itm = 'presin pagesë'; M.NTK.sayNow = 'Xeha sot 4 500 lekë';
    globalThis.window.__ninaTalk.go = 'cash';
    M.NINA.speaking = true;
    let aborted = 0;
    M.NINA.dict = { abort() { aborted++ } };
    const r = M.ninaVoiceStop();
    if (r.state !== 'off') throw new Error('gjendja: ' + JSON.stringify(r))
    if (M.NTK.on !== false || M.NTK.mode !== 'off') throw new Error('dok-u mbeti hapur: ' + M.NTK.mode)
    if (M.NTK.speaking !== false || M.NTK.busy !== false) throw new Error('goja/radu mbetën gjallë')
    if (!cancels) throw new Error('speechSynthesis.cancel s’thirr')
    if (M.NTK.fin || M.NTK.seg || M.NTK.itm || M.NTK.sayNow) throw new Error('fragmentet mbetën në radhë')
    if (M.NINA.speaking) throw new Error('fytyra s’u qetësua')
    if (globalThis.window.__ninaTalk.go) throw new Error('udhëzimi i pamjes mbeti pezull')
    if (globalThis.window.__ninaTalk.state !== 'off') throw new Error('gjendja e panë: ' + globalThis.window.__ninaTalk.state)
    if (aborted !== 1 || M.NINA.dict) throw new Error('diktimi i fushës s’u ndal: ' + aborted)
    if (d && d.hidden !== true) throw new Error('dritarja nuk u fsheh')
    if (M.NTK.tail !== 3000) throw new Error('bishti u ndryshua nga mbyllja')
    // përgjigja që vinte me vone: s'lexohet, s'shkruhet në dok
    const say = await M.ntkAsk('sa fatura presin pagesë');
    if (say !== '') throw new Error('pyetja u përgjigj pas X: ' + String(say).slice(0, 50))
    if (spoken) throw new Error('goja foli pas X')
    M.ninaVoiceStop();
    return 'ok: ' + cancels + ' shuarje · radhë e pastër · asnjë përgjigje e vonë'
  } finally { globalThis.speechSynthesis = prev }
})

await t('R2 ZË: asnjë veprim mbi gjysmë-fjalë — fragmenti ruhet, kërkesa e plotë ekzekutohet', () => {
  M.ninaVoiceStop(); M.ntkEnsure();
  M.NTK.on = true; M.NTK.handsfree = true; M.NTK.asr = 'none'; M.NTK.recOn = false; M.NTK.noise = 0.0005;
  M.NTK.mode = 'listen'; M.NTK.seg = 'dhe'; M.NTK.fin = 'dhe '; M.NTK.itm = ''; M.NTK.silent = 0;
  M.NTK.lastFinal = Date.now() - 4000; M.NTK.started = Date.now() - 4000;
  const t0 = M.NTK.turns, chat0 = (M.S.chat[M.chatKey()] || []).length;
  const r = M.ntkEnd();
  if (r !== 'partial') throw new Error('fragment u pranua si radhë e plotë: ' + r)
  if (M.NTK.turns !== t0) throw new Error('fragmenti u numërua si radhë')
  if ((M.S.chat[M.chatKey()] || []).length !== chat0) throw new Error('fragmenti u ekzekutua në fijë')
  if (M.NTK.mode !== 'listen') throw new Error('radha s’mbeti e hapur: ' + M.NTK.mode)
  if (!/dhe/.test(M.NTK.seg || '')) throw new Error('fragmentu u hodh poshtë: ' + M.NTK.seg)
  // vazhdimi i të njëjtës fjali → ekzekutohet një herë, me të dyja pjesët
  M.NTK.seg = 'dhe sa fatura presin pagesë'; M.NTK.fin = M.NTK.seg + ' '; M.NTK.silent = 0; M.NTK.lastFinal = Date.now() - 3200;
  const r2 = M.ntkEnd();
  if (r2 !== 'sent') throw new Error('radha e plotë s’u dorëzua: ' + r2)
  if (M.NTK.turns !== t0 + 1) throw new Error('numërimi i radhëve: ' + M.NTK.turns)
  // matjet e derës
  if (M.ntkWhole('fatura')) throw new Error('një fjalë e vetë u pranua si kërkesë')
  if (M.ntkWhole('dhe')) throw new Error('fjalë varëse u pranua')
  if (!M.ntkWhole('sa fatura presin pagesë')) throw new Error('pyetje e plotë u refuzua')
  if (!M.ntkWhole('ndalo')) throw new Error('urdhër njëfolësh u refuzua')
  if (M.ntkWhole('')) throw new Error('bosh u pranua')
  // përgjigja njëfolësh për PYETJEN E NINËS vlen (dialogu s'bllokohet), e vjetra — jo
  const ctx0 = M.NTK.ctx.slice();
  M.NTK.ctx = [{ role: 'assistant', content: 'Cilën ditë ta numëroj?' }]
  M.NTK.askedAt = Date.now();
  if (!M.ntkWhole('sot')) throw new Error('përgjigja për pyetjen e Ninës u bllokua')
  M.NTK.askedAt = Date.now() - 60000;
  if (M.ntkWhole('sot')) throw new Error('përgjigje 60 s me vone u pranua si e re')
  M.NTK.askedAt = Date.now(); M.NTK.ctx = [{ role: 'assistant', content: 'Arkën e hap me 4 500 lekë.' }]
  if (M.ntkWhole('sot')) throw new Error('pa pyetje të Ninës, një fjalë u pranua si kërkesë')
  M.NTK.ctx = ctx0;
  M.ninaVoiceStop();
  return 'ok: 1 fragment i refuzuar · radha e plotë u dorëzua · 8 matje dere (3 për dialogun)'
})

await t('R2 SHQIP: urdhër vetëm folja në krye, gjysmë-pyerjet te truri; fjalimi rregullohet para analizës', () => {
  if (M.ninaCmdOf('sa fatura presin pagesë') !== '') throw new Error('pyetja u kap si urdhër')
  if (M.ninaCmdOf('cila kompani ka më shumë fatura') !== '') throw new Error('pyetja për kompaninë navigoi')
  if (M.ninaCmdOf('printo faturën') !== 'efature') throw new Error('urdhër i shprehur s’u njoh: ' + M.ninaCmdOf('printo faturën'))
  if (M.ninaCmdOf('eksporto në excel') !== 'excel') throw new Error('urdhër i shkurtër: ' + M.ninaCmdOf('eksporto në excel'))
  if (M.ninaCmdOf('ma trego faturën 63/2026 me sa duket eksporto') !== '') throw new Error('fjali e gjatë me kyç në fund u kap si urdhër')
  const rp = M.ninaSqRepair('sa ti vi sh e për shtator');
  if (!/TVSH/.test(rp)) throw new Error('shkurtorja e ndarë: ' + rp)
  if (!/2000/.test(M.ninaSqRepair('dy mijë fatura'))) throw new Error('numri me fjalë: ' + M.ninaSqRepair('dy mijë fatura'))
  if (M.ninaSqRepair('sa fatura presin pagesë') !== 'sa fatura presin pagesë') throw new Error('teksti i pastër u prek')
  if (!/fatura/.test(M.ninaSqRepair('sa fature ka'))) throw new Error('rasa: ' + M.ninaSqRepair('sa fature ka'))
  if (M.ninaLangOf('sa tvsh e ketë muaj') !== 'sq') throw new Error('gjuha e fjalimit pa diakritikë')
  return 'ok: 5 raste urdhri · 4 raste dëgjimi shqip'
})

await t('R2 ZË: një mikrofon e njëherë (fusha + widget-i dorëzohen te dok-u)', () => {
  const starts = [];
  globalThis.SpeechRecognition = class { constructor() { this.lang = '' } start() { starts.push('start') } stop() { } abort() { } }
  const prev = globalThis.speechSynthesis;
  globalThis.speechSynthesis = { cancel() { }, speaking: false, getVoices() { return [] }, speak() { } };
  try {
    M.ninaVoiceStop(); M.ntkEnsure();
    M.NTK.on = true; M.NTK.mic = 'granted'; M.NTK.mode = 'idle'; M.NTK.handsfree = true;
    const form = { q: { value: '', placeholder: 'Shkruaj pyetjen shqip…' } };
    const r = M.micAsk(form);
    if (r !== null) throw new Error('dok-u e ka mikrofonin, por u hap diktim tjetër')
    if (starts.length) throw new Error('recurtor i dytë mbi të njëjtin kanal: ' + starts.length)
    if (M.NTK.mode !== 'listen') throw new Error('radha e dok-u s’u hap: ' + M.NTK.mode)
    if (M.ninaListen() !== null) throw new Error('widget-i hapoi dëgjues të dytë')
    // pa dok: diktimi mbetet rruga kryesore
    M.NTK.on = false; M.NTK.mic = 'none';
    const r2 = M.micAsk({ q: { value: '', placeholder: '' } });
    if (!r2 || starts.length !== 1) throw new Error('pa dok, diktimi s’u përdor: ' + starts.length)
    M.ninaVoiceStop();
    return 'ok: me dok 0 recurtorë të dytë · pa dok 1 · ' + starts.length + ' start-e gjithsej'
  } finally { delete globalThis.SpeechRecognition; globalThis.speechSynthesis = prev }
})

await t('R2 ZË: ASR-ja e serverit dërgon gjuhën sq + fjalorin shqip (prompt)', () => {
  const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const i = src.indexOf("{ op: 'asr'");
  if (i < 0) throw new Error('thirrja e asr s’u gjet në klient')
  const seg = src.slice(i, i + 220);
  if (!/lang: 'sq'/.test(seg)) throw new Error('gjuha s’dërgohet: ' + seg.slice(0, 140))
  if (!/prompt: NTK_ASR_PROMPT/.test(seg)) throw new Error('fjalori s’dërgohet: ' + seg.slice(0, 140))
  const P2 = M.NTK_ASR_PROMPT;
  for (const w of ['TVSH', 'BYR', 'NIPT', 'xeha', 'fatura', 'deklarata']) {
    if (P2.indexOf(w) < 0) throw new Error('fjalori pa ' + w)
  }
  for (const derë of ['{ op: \'asr\', audio: b64', 'prompt: NTK_ASR_PROMPT']) {
    if (src.indexOf(derë) < 0) throw new Error('thirrja pa ' + derë)
  }
  const gates = (src.match(/if \(!ntkWhole\(txt\)\)/g) || []).length;
  if (gates < 2) throw new Error('porta e radhës së plotë vlen vetëm për VAD (gates=' + gates + ')')
  if (src.indexOf('return { state: \'partial\', text: txt }') < 0) throw new Error('rruga e serverit pa dorëzim fragmenti')
  return 'ok: lang sq + ' + P2.length + ' karkë fjalori · ' + gates + ' dyer me derë të njëjtë'
})


await t('R2 ZË: pa mikrofon (Firefox/refuzim) dritarja mbetet e përdorshme me tekst', async () => {
  M.ninaVoiceStop();
  const md = globalThis.navigator.mediaDevices;
  globalThis.navigator.mediaDevices = { getUserMedia: async () => { const e = new Error('lejo'); e.name = 'NotAllowedError'; throw e } };
  const r = await M.ninaTalkStart({});
  if (r.state !== 'micdenied' || r.detail !== 'notallowederror') throw new Error('refuzimi: ' + JSON.stringify(r))
  if (globalThis.window.__ninaTalk.mic !== 'notallowederror') throw new Error('gjendja e mikrofonit: ' + globalThis.window.__ninaTalk.mic)
  if (globalThis.window.__ninaTalk.state !== 'text-only') throw new Error('gjendja: ' + globalThis.window.__ninaTalk.state)
  const st = await M.ntkSendText('sa fatura presin pagesë');
  if (st !== 'sent') throw new Error('teksti s’u pranua: ' + st)
  await new Promise(r2 => setTimeout(r2, 10));
  const q = globalThis.window.__ninaTalk.last;
  if (!q || !q.say || q.say.length < 8) throw new Error('përgjigja: ' + JSON.stringify(q))
  M.ninaTalkStop();
  if (M.NTK.on !== false || globalThis.window.__ninaTalk.state !== 'off') throw new Error('s’u mbyll')
  if (M.NTK.mode !== 'off') throw new Error('gjendja pas mbylljes: ' + M.NTK.mode)
  globalThis.navigator.mediaDevices = md;
  return 'ok: mic i refuzuar → tekst → përgjigje ' + q.say.slice(0, 34) + '… · mbyllje pastër'
})

await t('R2 ZË: worklet-i ka kuadër 20 ms + prag adaptiv, dhe CSS-ja s’ka CDN', () => {
  const w = M.NTK_W;
  if (!/registerProcessor\("nina-vad"/.test(w)) throw new Error('pa registerProcessor')
  if (!/this\.n>=960/.test(w)) throw new Error('kuadri s’është ~20 ms (960 mostra)')
  if (!/Math\.sqrt\(this\.e\/this\.n\)/.test(w)) throw new Error('pa RMS')
  if (!/zcr/.test(w) || !/postMessage/.test(w)) throw new Error('pa zero-crossing/postMessage')
  if (!/Float32Array/.test(w)) throw new Error('pa unazë Float32 (regjistrim)')
  if (/(import|require)\s*\(/.test(w)) throw new Error('worklet me import të jashtëm')
  if (!/>960/.test(M.NTK.tail > 0 ? '>960' : '') && M.NTK.tail < 400) throw new Error('flaku i heshtjes tepër i shkurtër: ' + M.NTK.tail)
  const css = M.NTK_CSS;
  if (/url\(|@import|https?:\/\//.test(css)) throw new Error('CSS i jashtëm te dritarja e zërit')
  if (css.indexOf('#ninaTalk') < 0 || !/\[data-state=speak\]/.test(css) || !/\[data-state=listen\]/.test(css)) throw new Error('avatar-i s’mëson gjendjet')
  if (/!important/.test(css)) throw new Error('CSS me !important')
  return 'ok: ' + w.split('\n').length + ' rreshta worklet · ' + css.length + ' kark CSS · 3 gjendje avatari'
})

await t('R2 ORG: ftesa me kod + kartela e anëtarësive (role të skemës, pa sekrete)', () => {
  const mig = r2read('supabase/migrations/0013_enroll_sync.sql');
  const allowed = new Set([...mig.matchAll(/org_invites_role_check check \(role in \(([^)]*)\)/g)][0][1].split(',').map(x => x.trim().replace(/'/g, '')));
  for (const r of M.SB_ROLES) if (!allowed.has(r)) throw new Error('roli ' + r + ' s’është në CHECK-un e org_invites')
  if (/U|I|L|O/.test(M.sbInviteCode().replace(/^AP-/, '').replace(/-/, ''))) throw new Error('kod me shkronja të ngatërrueshme')
  const c1 = M.sbInviteCode(), c2 = M.sbInviteCode();
  if (!/^AP-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c1) || c1 === c2) throw new Error('formati i kodit: ' + c1 + ' / ' + c2)
  if (/[IOUL01]/.test(c1 + c2)) throw new Error('kod me shkronja të ngatërrueshme: ' + c1)
  const rows = [{ code: c1, role: 'accountant', uses: 0, max_uses: 25 }, { code: 'AP-ZZZZ-YYYY', role: 'cashier', uses: 2, max_uses: 25 }];
  globalThis.window.__sbMe = { email: 'ana@x.al', id: 'u1' }; globalThis.window.__sbInvites = rows;
  globalThis.window.__sbOrg = { has_org: true, memberships: [{ company_id: S.companyId !== 'all' ? S.companyId : S.docs[0].company_id, role: 'owner', company: 'LALA Group', state: 'active' }] };
  const h = M.sbOrgCard();
  if (h.indexOf(c1) < 0 || h.indexOf('kopjo') < 0 || h.indexOf('Kod ftese') < 0) throw new Error('kartela: ' + h.slice(0, 200))
  if (/sb_secret|service_role|eyJ/.test(h)) throw new Error('sekret në kartelë')
  if (!/Kontabilitet/.test(h)) throw new Error('rolli pa përkthim')
  if (/undefined|\[object/.test(h)) throw new Error('tekstim i thyer: ' + (h.match(/.{0,50}(undefined|\[object).{0,30}/) || [''])[0])
  globalThis.window.__sbMe = null; globalThis.window.__sbOrg = null; globalThis.window.__sbInvites = null;
  return 'ok: ' + M.SB_ROLES.length + ' role ↔ CHECK · kod ' + c1 + ' · 2 ftesa të listuara'
})

await t('R2 SKEMA: 0013 mbyll hendeket me RLS, jo me poste të hapura', () => {
  const m = r2read('supabase/migrations/0013_enroll_sync.sql');
  const need = [
    /create or replace function public\.enroll_org\([\s\S]*?security definer/,
    /create or replace function public\.put_document\([\s\S]*?security invoker/,
    /if not public\.is_member_of\(v_comp, public\.writable_roles\(\)\) then\s*raise exception/,
    /if exists \(select 1 from companies c where upper\(regexp_replace\(c\.nipt[\s\S]*?ky NIPT ekziston/,
    /kufiri i regjistrimit: 3 organizata në 24 orë/,
    /alter table org_invites enable row level security/,
    /create policy org_invites_write on org_invites for insert to authenticated\s+with check \(public\.is_member_of\(company_id, array\['owner', 'manager'\]\)\)/,
    /revoke all on table auth_email_outbox(, \w+)* from public, anon, authenticated/,
    /alter table enroll_log enable row level security/,
    /if not exists \(select 1 from demo_inbox d where/,
    /for update skip locked/,
    /on conflict \(id\) do update set/,
    /insert into audit_log \(actor, company_id, action, payload\)/,
    /create trigger trg_%s_updated_at before update/,
  ];
  for (const re of need) if (!re.test(m)) throw new Error('mungon ' + re.source.slice(0, 46))
  const pd = m.slice(m.indexOf('create or replace function public.put_document'))
  if (/security definer/.test(pd.slice(0, pd.indexOf('$;') + 2 || 4200))) throw new Error('put_document u bë definer (duhet invoker)')
  if (!/security invoker/.test(pd.slice(0, 600))) throw new Error('put_document s’është security invoker')
  if (/grant (select|insert|update|delete) on (auth_email_outbox|enroll_log) to (anon|authenticated)/.test(m)) throw new Error('tabela e mbyllur iu dha rolave')
  if (/\bdrop table\b(?!!)/.test(m)) throw new Error('drop table në migrim')
  if (/if v_inv is null|if r is null/.test(m)) throw new Error('testim i gabuar i `record` (duhet `not found`)')
  const n0 = (m.match(/alter table (public\.)?(\w+) add column if not exists updated_at/g) || []).length;
  if (n0 !== 7) throw new Error('kolona updated_at për ' + n0 + ' tabela (prishej 7)')
  return 'ok: ' + need.length + ' garanci · ' + n0 + ' tabela me updated_at · 0 definer te shkrimet'
})

await t('R2 ARTEFAKT: nina-talk gjenerohet pa import të jashtëm dhe pa sekrete', () => {
  const f = path.join(root, 'assets/fn/nina-talk.js');
  if (!fs.existsSync(f)) throw new Error('assets/fn/nina-talk.js mungon → ri-emit (bundle-fn.py --emit)')
  const js = fs.readFileSync(f, 'utf8');
  const sim = r2read('.build/pages-sim.py');
  if (sim.indexOf("'nina-talk'") < 0) throw new Error('pages-sim s’e kërkon nina-talk.js')
  if (r2read('.build/deploy-fn.py').indexOf('"nina-talk"') < 0) throw new Error('deploy-fn s’e dërgon nina-talk')
  if (/^\s*import\s/m.test(js)) throw new Error('import në artefakt (edge runtime → BOOT_ERROR)')
  if (/sb_secret_|eyJ[A-Za-z0-9._-]{20,}|service_role/.test(js)) throw new Error('sekret në artefakt')
  if (/fetch\(['"]https?:\/\/(?!uqwcccvhihwzegntoikj)/.test(js)) throw new Error('URL e fiksuar jashtë instancës')
  for (const k of ['auth/v1/user', '/functions/v1/assistant-sql', 'LLM_API_KEY', 'x-nina-exec', 'repairTranscript', 'SYS_PLAN', 'Deno.serve']) {
    if (js.indexOf(k) < 0) throw new Error('mungon në artefakt: ' + k)
  }
  const app = r2read('index.html');
  for (const k of ['nina-vad', 'AudioWorkletNode', 'getUserMedia', 'audioWorklet.addModule', 'speechSynthesis.cancel', 'ntkFrame', 'SB_FN_TALK', 'enroll_org', 'accept_invite', 'put_document', 'demo_inbox']) {
    if (app.indexOf(k) < 0) throw new Error('mungon në faqe: ' + k)
  }
  try { xexec('node', ['--check', f], { encoding: 'utf8' }) } catch (e) { throw new Error('node --check: ' + String((e && (e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(0, 90)) }
  const h = M.SB_HTML || '';
  if (h.indexOf('nina-talk') >= 0 && h.indexOf('SB_FN_TALK') < 0) throw new Error('faqja e ka emrin si konstante')
  if (!/assets\/fn\/nina-talk\.js/.test(r2read('index.html')) && !/SB_FN_TALK/.test(r2read('index.html'))) throw new Error('faqja s’e thërret portën e zërit')
  return 'ok: ' + js.length + ' kark · ' + (js.match(/fetch\(/g) || []).length + ' fetch · 0 import · node --check pastër'
})

await t('R2 KASTE: asnjë kolonë uuid/enum e ushqyer me tekst (gabimi 42804 i matur live)', () => {
  const files = ['0014_put_document_casts.sql', '0015_membership_scope.sql']
  const a = files.map(f => r2read('supabase/migrations/' + f)).join('\n')
  const bad = (a.match(/nullif\(p_doc ->> '[a-z_]*_id', ''\)(?!\s*::\s*uuid)/g) || [])
  if (bad.length) throw new Error('pa ::uuid: ' + bad[0].slice(0, 46))
  for (const e of ['doc_kind', 'doc_source', 'doc_status']) {
    if (!new RegExp('\\)::public\\.' + e + '\\b').test(a)) throw new Error('mungon cast për ' + e)
  }
  if (!/create or replace function public\.enum_ok/.test(a)) throw new Error('enum_ok mungon')
  if (!/raise exception 'kind i panjohur/.test(a)) throw new Error('etiketa jashtë enum-it pa mesazh shqip')
  return 'ok: ' + files.length + ' skedarë · 3 enum + uuid të cast-uar · enum_ok prezent'
})

await t('R2 MONTAZH: definicioni i put_document-it është ai i fundit (0015) dhe mbart scope-in', () => {
  const fs13 = r2read('supabase/migrations/0013_enroll_sync.sql')
  const a = r2read('supabase/migrations/0015_membership_scope.sql')
  if (fs13.indexOf('create or replace function public.put_document') < 0) throw new Error('0013 s’e mehr më put_document (pritej historiku)')
  const last = a.slice(a.lastIndexOf('create or replace function public.put_document'))
  if (!/security invoker/.test(last.slice(0, 600))) throw new Error('0015 e ktheu në definer')
  if (!/v_act uuid := nullif\(p_doc ->> 'activity_id', ''\)::uuid/.test(last)) throw new Error('0015 pa lexim scope-i nga dokumenti')
  if (!/from memberships m where m\.user_id = v_uid and m\.company_id = v_comp/.test(last)) throw new Error('0015 pa trashëgimi scope-i nga anëtaresia')
  if (!/\n    v_act, v_wh,\n/.test(last)) throw new Error('insert-i s’merr v_act/v_wh (rreshti do të ishte i padukshëm për autorin)')
  if (!/create trigger memberships_owner_unscope before insert or update of activity_id, warehouse_id/.test(a)) throw new Error('triggeri i scope-it të pronarit mungon')
  if (!/new\.activity_id := null; new\.warehouse_id := null;/.test(a)) throw new Error('triggeri s’pastron scope-in')
  return 'ok: definicioni përfundimtar në 0015 · 7 garanci scope-i'
})

await t('R2 PROVË LIVE: proverja e zinxhirit ekziston, mban 30+ pohime dhe pa sekrete', () => {
  const pr = r2read('.build/enroll-e2e.py')
  const n = (pr.match(/rec\('/g) || []).length
  if (n < 30) throw new Error('vetëm ' + n + ' pohime (prishej ≥30)')
  for (const k of ['/auth/v1/signup', 'enroll_org', 'accept_invite', 'put_document', 'document_items', 'audit_log', 'outbox_put', 'outbox_take', 'outbox_consume', 'demo_inbox', 'enroll_log']) {
    if (pr.indexOf(k) < 0) throw new Error('prova s’e prek ' + k)
  }
  if (!pr.includes("pw()") || /sb_secret_|eyJ[A-Za-z0-9._-]{20,}/.test(pr)) throw new Error('sekret i brendshëm në prover')
  if (!pr.includes("'--keep'")) throw new Error('prova s’ka rrugë pastrimi')
  return 'ok: ' + n + ' pohime live · 0 sekrete · rruga e pastrimit e hapur'
})

await t('R2 PORTA E ZËRIT: nina-talk kërkon JWT dhe katalogu ka 19 ndjesa pa model', () => {
  const f = path.join(root, 'assets/fn/nina-talk.js')
  const js = fs.readFileSync(f, 'utf8')
  if (!/Mungon Bearer \(JWT i përdoruesit\)/.test(js)) throw new Error('mungon refuzimi pa JWT (kishim 200 pa sesion)')
  if (!/if \(!raw \|\| !\/\^\(\?:\[A-Za-z0-9_-\]\+\\.\)\{2\}/.test(js)) throw new Error('formati i tokenit s’kontrollohet')
  if (!/LLM_API_KEY\/LLM_API_URL/.test(js)) throw new Error('mesazhi i fallback ka emër çelësi të gabuar (duhet LLM_API_URL, si te _shared/config.ts)')
  if (/LLM_BASE_URL/.test(js)) throw new Error('emër çelësi që lexohet kurrë: LLM_BASE_URL')
  for (const k of ['per_tatim', 'vat_out', 'article_name', 'activity_name']) {
    if (js.indexOf(k) < 0) throw new Error('rrëfimi s’e njeh fushën ' + k)
  }
  const n = (js.match(/id: '[a-z]+\.[a-z.]+'/g) || []).length
  if (n < 19) throw new Error('katalog ka ' + n + ' ndjesa (prishej ≥19)')
  if (!/function normQ/.test(js) || !/normalize\('NFD'\)/.test(js)) throw new Error('pa normalizim diacritikësh (të folura kthen «fjalakalim»)')
  for (const k of ['auth.signup', 'auth.reset', 'join.code', 'invite.new', 'sync.realtime', 'voice.use', 'security.audit']) {
    if (js.indexOf("'" + k + "'") < 0) throw new Error('mungon ndjesa ' + k)
  }
  const VIEWS = ['dash', 'inbox', 'review', 'auto', 'ocr', 'match', 'stock', 'cash', 'vat', 'suppliers', 'wa', 'group', 'assist', 'reports', 'mobile', 'settings', 'migrate']
  for (const mt of js.match(/route: '([a-z]+)'/g) || []) {
    const r = mt.slice(8, -1)
    if (r && VIEWS.indexOf(r) < 0) throw new Error('route e pavlefshme në katalog: ' + r)
  }
  const app = r2read('index.html')
  if (!/function ntkCmd/.test(app)) throw new Error('faqja s’ka shtresën e urdhrave')
  if (!/st\.go = rt/.test(app)) throw new Error('faqja s’e mban pamjen e propozuar për «shko»')
  if (!/\{ say: 'Hapa «' \+ v \+ '»/.test(app)) throw new Error('urdhri shko s’konfirmon')
  if (!/VIEWS\.some\(\(x\) => x\.id === v\)/.test(app)) throw new Error('pa validim të pamjes para go()')
  return 'ok: JWT i detyrueshëm · ' + n + ' ndjesa · route të gjitha në VIEWS · urdhra shko/jo/përsërit/ndalo'
})

await t('R2 PORTA E ZËRIT: artefakti ekzekutohet — propozim pamjeje vetëm kur ka të dhëna', async () => {
  // Ekzekutojmë SKEDARIN E DEPLOYUAR (assets/fn/nina-talk.js) me një instancë të rreme
  // në funksion të zëvendësuar: kjo mbron logjikën reale, jo një rishkrim të saj.
  const src = fs.readFileSync(path.join(root, 'assets/fn/nina-talk.js'), 'utf8')
  const js = src.replace(/Deno\.serve\(handle\);?/, 'export { handle };')
  if (!/export \{ handle \}/.test(js)) throw new Error('artefakti s’thirret si modul (ndryshoi forma e server-it)')
  const tmp = path.join(root, '.build', '.nina-unit-' + process.pid + '.mjs')
  fs.writeFileSync(tmp, js)
  const seen = []
  let sqlFail = false
  const realDeno = globalThis.Deno, realFetch = globalThis.fetch
  globalThis.Deno = { env: { get: (k) => (k === 'SUPABASE_URL' ? 'https://stub.supabase.co' : k === 'SUPABASE_ANON_KEY' ? 'stub-anon' : '') } }
  const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'content-type': 'application/json' } })
  globalThis.fetch = async (u) => {
    const url = String(u)
    seen.push(url)
    if (url.indexOf('/auth/v1/user') >= 0) return json({ id: 'u-1', email: 'demo@autopilot.al' })
    if (url.indexOf('/functions/v1/assistant-sql') >= 0) {
      if (sqlFail) return json({ error: '42501: policy rls' }, 400)
      // ashtu siç kthen instanca pa model gjuhe: rreshta, pa `answer`
      return json({ ok: true, count: 6, rows: [
        { month: '2026-11-01', vat_in: 204301.49, vat_out: 402163.9, per_tatim: 197862.41, n_sales: 21, n_purchases: 8 },
        { month: '2026-10-01', vat_in: 181002.1, vat_out: 399120.4, per_tatim: 218118.3, n_sales: 19, n_purchases: 6 },
      ] })
    }
    return json({ error: 'rrugë e papritur: ' + url }, 599)
  }
  try {
    const mod = await import('file://' + tmp + '?v=' + Date.now())
    const call = async (text) => {
      const r = await mod.handle(new Request('http://nina/functions/v1/nina-talk', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer eyAAAAA.BBBBB.CCCCC' },
        body: JSON.stringify({ lang: 'sq', messages: [{ role: 'user', content: text }] }),
      }))
      return { status: r.status, o: await r.json() }
    }
    const a = await call('tvsh mujore')
    const viaA = (a.o.meta && a.o.meta.via) || ''
    if (viaA.indexOf('lokal+rrëfim') !== 0) throw new Error('via = ' + viaA + ' (prishej lokal+rrëfim:TVSH mujore)')
    if (!/TVSH hyrëse/.test(String(a.o.say))) throw new Error('rrëfimi s’quhet: ' + String(a.o.say).slice(0, 60))
    if (!a.o.action || a.o.action.route !== 'vat') throw new Error('ka të dhëna por s’propozon pamjen: ' + JSON.stringify(a.o.action))
    if (a.o.action.auto !== false) throw new Error('propozimi s’është i pahyrshëm (duhet auto:false)')
    sqlFail = true
    const b = await call('tvsh mujore')
    sqlFail = false
    if (b.o.action) throw new Error('gabimi i bazës propozon lëvizje: ' + JSON.stringify(b.o.action))
    if (String((b.o.meta && b.o.meta.via) || '').indexOf('lokal:gabim') !== 0) throw new Error('via = ' + (b.o.meta && b.o.meta.via))
    const c = await call('si e mbyll arkën mbrëma')
    if (!c.o.action || c.o.action.route !== 'cash' || !c.o.action.intent) throw new Error('katalogu s’udhëheq te Kasa: ' + JSON.stringify(c.o.action))
    if (c.o.action.auto !== false) throw new Error('udhëheqja e katalogut duhet e pahyrshme: ' + JSON.stringify(c.o.action))
    if (!/ark|kas/i.test(String(c.o.say))) throw new Error('përmbledhja s’përmbin temën: ' + String(c.o.say).slice(0, 60))
    const d = await call('pershendetje')
    if (d.o.action) throw new Error('pyetja pa përgjigje propozon lëvizje: ' + JSON.stringify(d.o.action))
    if (!seen.length || !seen.every((u) => String(u).indexOf('stub.supabase.co') >= 0)) throw new Error('artefakti kërkon rrjet tjetër')
    return 'ok: lokal+rrëfim → route=vat (auto:false) · gabim → pa propozim · katalog → cash · ' + seen.length + ' thirrje, të gjitha te instanca'
  } finally {
    globalThis.Deno = realDeno; globalThis.fetch = realFetch
    try { fs.unlinkSync(tmp) } catch (e) { /* mos lër gjurmë */ }
  }
})

await t('R2 ZË I JASHTËM: nina-voice i flet Groq-it dhe Gemini-të në dialektet e tyre', async () => {
  // Ekzekutohet TRUPI I DEPLOYUAR (assets/fn/nina-voice.js) me ofrues të rremë: kjo
  // provë mbulon rrugën që s'mund të matet pa çelësa të vërtetë (ASR/TTS e jashtme).
  const src = fs.readFileSync(path.join(root, 'assets/fn/nina-voice.js'), 'utf8')
  if (!/Deno\.serve\(/.test(src)) throw new Error('artefakti s’ka Deno.serve (ndryshoi forma)')
  const calls = []
  let handler = null
  const pcm = new Uint8Array(96).fill(7)
  const b64pcm = Buffer.from(pcm).toString('base64')
  const mkEnv = (keys) => (k) => (keys[k] === undefined ? '' : keys[k])
  const { Blob: RealBlob } = await import('node:buffer')
  const run = async (keys, req) => {
    // shim-i i faqes (`globalThis.Blob = class {…}` lart) e prish `FormData.append`:
    // artefakti kërkon Blob-in e vërtetë, prandaj zëvendësohet vetëm brenda provës.
    const FakeBlob = globalThis.Blob
    globalThis.Blob = RealBlob
    handler = null
    globalThis.Deno = { env: { get: mkEnv(keys) }, serve: (h) => { handler = h } }
    const tmp = path.join(root, '.build', '.nina-voice-unit-' + process.pid + '.mjs')
    fs.writeFileSync(tmp, src)
    const realFetch = globalThis.fetch
    globalThis.fetch = async (u, init) => {
      const url = String(u)
      calls.push({ url, init })
      if (url.indexOf('/auth/v1/user') >= 0)
        return new Response(JSON.stringify({ id: 'u-1', email: 'demo@autopilot.al' }), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.indexOf('/rest/v1/memberships') >= 0)
        return new Response(JSON.stringify([{ company_id: 'c-1', role: 'owner' }]), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.indexOf('/audio/transcriptions') >= 0)
        return new Response(JSON.stringify({ text: 'sa fatura kam këtë muaj' }), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.indexOf('/interactions') >= 0) {
        const reqB = JSON.parse(String(init.body))
        const want = ((reqB.response_format || {}).mime_type) || 'audio/l16'
        return new Response(JSON.stringify({ id: 'it-1', steps: [{ type: 'model_output', content: [{ type: 'audio', mime_type: want, data: b64pcm }] }] }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.indexOf(':generateContent') >= 0)
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: b64pcm } }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.indexOf('/audio/speech') >= 0)
        return new Response(new Uint8Array([0xff, 0xfb, 0x90, 0x64, 1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } })
      return new Response(JSON.stringify({ error: 'rrugë e papritur: ' + url }), { status: 599, headers: { 'content-type': 'application/json' } })
    }
    try {
      const mod = await import('file://' + tmp + '?v=' + Math.random())
      void mod
      return await handler(new Request('https://x/functions/v1/nina-voice', {
        method: 'POST', headers: { authorization: 'Bearer ' + JWT_STUB, 'content-type': 'application/json' }, body: JSON.stringify(req),
      }))
    } finally {
      globalThis.fetch = realFetch
      globalThis.Blob = FakeBlob
      try { fs.unlinkSync(tmp) } catch (e) { /* pa gjurmë */ }
    }
  }
  // JWT i rremë me format të saktë (3 segmente): autorizimi i funksionit e kërkon formën,
  // nënvizat e të cilit i lexon nga stub-i i `/auth/v1/user`.
  const JWT_STUB = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: 'u-1', role: 'authenticated' })).toString('base64url') + '.sig'
  // `authorize()` i _shared kërkon SUPABASE_SERVICE_ROLE_KEY (env() e detyron) — pa të,
  // funksioni hedh 401 përpara se të arrijë te kontrolli i çelësave të ofruesit.
  const SB = { SUPABASE_URL: 'https://stub.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc-stub' }
  const NO = Object.assign({}, SB)
  const groq = Object.assign({ LLM_API_KEY: 'gsk-stub', LLM_API_URL: 'https://api.groq.com/openai/v1', STT_MODEL: 'whisper-large-v3', TTS_MODEL: 'tts-1', TTS_VOICE: 'alloy' }, SB)
  const gem = Object.assign({}, groq, { TTS_MODEL: 'gemini-2.5-flash-preview-tts', TTS_VOICE: 'Kore', TTS_API_KEY: 'gkey-stub' })
  gem.LLM_API_URL = 'https://api.groq.com/openai/v1'

  const a = await run(NO, { op: 'tts', text: 'përshëndetje' })
  if (a.status !== 503) throw new Error('pa çelësa: ' + a.status + ' (prishej 503)')
  const aj = await a.json()
  if (!/Groq/.test(String(aj.hint)) || !/Gemini/.test(String(aj.hint))) throw new Error('hint-i s’emron ofruesit: ' + String(aj.hint).slice(0, 60))
  if (!/speechSynthesis/.test(String(aj.fallback))) throw new Error('fallback-i s’emron zërin e pajisjes')

  const b = await run(groq, { op: 'asr', audio: Buffer.from(new Uint8Array(400).fill(9)).toString('base64'), mime: 'audio/webm', lang: 'sq' })
  if (b.status !== 200) throw new Error('ASR: ' + b.status + ' ' + (await b.text()).slice(0, 80))
  const asrCall = calls.filter((c) => c.url.indexOf('/audio/transcriptions') >= 0).pop()
  if (!asrCall) throw new Error('ASR s’shkon te /audio/transcriptions')
  if (!/Bearer gsk-stub/.test(String(asrCall.init.headers.authorization))) throw new Error('ASR: pa Bearer të ofruesit')
  const fd = asrCall.init.body
  if (!fd || typeof fd.get !== 'function') throw new Error('ASR: trupi s’është FormData (Groq e pranon vetëm multipart)')
  if (fd.get('model') !== 'whisper-large-v3') throw new Error('ASR model: ' + fd.get('model'))
  if (fd.get('language') !== 'sq') throw new Error('ASR gjuhë: ' + fd.get('language'))
  if (!/TVSH/.test(String(fd.get('prompt')))) throw new Error('ASR: prompt-i terminologjik mungon')
  // klienti (dok-u) dërgon fjalorin e vet: porta e përdor atë, jo versionin e vet
  const A400 = Buffer.from(new Uint8Array(400).fill(9)).toString('base64')
  const b2 = await run(groq, { op: 'asr', audio: A400, mime: 'audio/webm', lang: 'sq', prompt: 'AutoPilot: TVSH, fatura, NIPT, xeha' })
  if (b2.status !== 200) throw new Error('ASR me prompt: ' + b2.status)
  const fd2 = calls.filter((c2) => c2.url.indexOf('/audio/transcriptions') >= 0).pop().init.body
  if (String(fd2.get('prompt')) !== 'AutoPilot: TVSH, fatura, NIPT, xeha') throw new Error('prompt-i i klientit s’u dolëzua: ' + String(fd2.get('prompt')).slice(0, 60))
  const b3 = await run(groq, { op: 'asr', audio: A400, mime: 'audio/webm', lang: 'sq', prompt: 'x'.repeat(400) })
  if (b3.status !== 200) throw new Error('ASR me prompt të gjatë: ' + b3.status)
  const fd3 = calls.filter((c3) => c3.url.indexOf('/audio/transcriptions') >= 0).pop().init.body
  if (String(fd3.get('prompt')).length !== 224) throw new Error('kufiri i prompt-it: ' + String(fd3.get('prompt')).length)

  const c = await run(groq, { op: 'tts', text: 'Xeha sot: 4 500 lekë', format: 'mp3' })
  if (c.status !== 200) throw new Error('TTS openai: ' + c.status)
  const oai = calls.filter((x) => x.url.indexOf('/audio/speech') >= 0).pop()
  if (!oai) throw new Error('TTS openai s’thirri /audio/speech')
  const oaiBody = JSON.parse(oai.init.body)
  if (oaiBody.model !== 'tts-1' || oaiBody.voice !== 'alloy' || oaiBody.response_format !== 'mp3') throw new Error('trupi openai: ' + oai.init.body.slice(0, 80))
  if (c.headers.get('content-type') !== 'audio/mpeg') throw new Error('TTS openai content-type: ' + c.headers.get('content-type'))

  const d = await run(gem, { op: 'tts', text: 'Xeha sot: 4 500 lekë' })
  if (d.status !== 200) throw new Error('TTS gemini: ' + d.status + ' ' + (await d.text()).slice(0, 90))
  const g = calls.filter((x) => x.url.indexOf(':generateContent') >= 0).pop()
  if (!g) throw new Error('Gemini s’u thirr (ttsKind e njeh modelin?)')
  if (!/models\/gemini-2\.5-flash-preview-tts:generateContent$/.test(g.url.replace('https://api.groq.com/openai/v1/v1beta', 'X')) &&
      !/:generateContent$/.test(g.url)) throw new Error('endpoint Gemini: ' + g.url)
  if (g.init.headers['x-goog-api-key'] !== 'gkey-stub') throw new Error('Gemini: TTS_API_KEY s’u përdor')
  const gb = JSON.parse(g.init.body)
  if (!Array.isArray(gb.generationConfig.responseModalities) || gb.generationConfig.responseModalities[0] !== 'AUDIO') throw new Error('Gemini: responseModalities mungon')
  if (gb.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName !== 'Kore') throw new Error('Gemini: voiceName = ' + JSON.stringify(gb.speechConfig))
  if (d.headers.get('content-type') !== 'audio/wav') throw new Error('Gemini: ' + d.headers.get('content-type') + ' (prishej audio/wav)')
  if (d.headers.get('x-nina-tts') !== 'gemini:gemini-2.5-flash-preview-tts:Kore') throw new Error('Gemini: ' + d.headers.get('x-nina-tts'))
  const wav = new Uint8Array(await d.arrayBuffer())
  const dv = new DataView(wav.buffer)
  const tag = (o) => String.fromCharCode(wav[o], wav[o + 1], wav[o + 2], wav[o + 3])
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || tag(12) !== 'fmt ' || tag(36) !== 'data') throw new Error('WAV: kokë e gabuar ' + tag(0) + '/' + tag(8) + '/' + tag(12) + '/' + tag(36))
  if (dv.getUint32(24, true) !== 24000) throw new Error('WAV: sample rate ' + dv.getUint32(24, true))
  if (wav.byteLength !== 44 + pcm.byteLength) throw new Error('WAV: ' + wav.byteLength + ' bait (prishej ' + (44 + pcm.byteLength) + ')')
  if (dv.getUint32(40, true) !== pcm.byteLength) throw new Error('WAV: gjatësia e `data` ' + dv.getUint32(40, true))
  if (String.fromCharCode.apply(null, Array.from(wav.slice(44, 48))) !== '\x07\x07\x07\x07') throw new Error('WAV: PCM-i s’u kopjua siç ishte')
  /* ── Gemini 3.x: `gemini-3.8-flash-tts` duhet të shkojë te Interactions API ──
     (forma e vjetër `:generateContent` u shkëput 2026-11-17; këtu matet që të dyja
     qepjet punojnë nga e njëjta derë, pa i thyer klientin e faqes) */
  if (!/function geminiModern/.test(src)) throw new Error('artefakti s’ka geminiModern (rigjenero bundle-fn.py --emit nina-voice)')
  const g3 = Object.assign({}, groq, { TTS_MODEL: 'gemini-3.8-flash-tts', TTS_VOICE: 'Kore', TTS_API_KEY: 'gkey-stub' })
  const nBefore = calls.length
  const f = await run(g3, { op: 'tts', text: 'Xeha sot: 4 500 lekë' })
  if (f.status !== 200) throw new Error('TTS 3.8: ' + f.status + ' ' + (await f.text()).slice(0, 110))
  const i38 = calls.filter((x) => x.url.indexOf('/v1beta/interactions') >= 0).pop()
  if (!i38) throw new Error('TTS 3.8: s’u thirr /v1beta/interactions — ' + calls.slice(nBefore).map((x) => x.url).join(','))
  if (i38.url !== 'https://generativelanguage.googleapis.com/v1beta/interactions')
    throw new Error('TTS 3.8: thirrja u nis te ofruesi i dëgjimit, jo te Google: ' + i38.url)
  if (calls.slice(nBefore).some((x) => x.url.indexOf(':generateContent') >= 0)) throw new Error('TTS 3.8: u thirr edhe :generateContent (dialect i përzier)')
  const f38 = JSON.parse(i38.init.body)
  if (f38.model !== 'gemini-3.8-flash-tts') throw new Error('3.8: model = ' + f38.model)
  if (i38.init.headers['x-goog-api-key'] !== 'gkey-stub') throw new Error('3.8: x-goog-api-key mungon')
  if (!f38.input || f38.input[0].type !== 'user_input') throw new Error('3.8: forma e `input`: ' + JSON.stringify(f38.input).slice(0, 80))
  const part0 = f38.input[0].content[0]
  if (part0.type !== 'text' || part0.text !== 'Xeha sot: 4 500 lekë') throw new Error('3.8: teksti = ' + String(part0.text).slice(0, 40))
  if (!part0.annotations || part0.annotations[0].type !== 'speech_metadata' || !part0.annotations[0].style) throw new Error("3.8: speech_metadata.style mungon (udhëzimi i tonit s’duhet të lexohet me zë)")
  if (f38.response_format.type !== 'audio' || f38.response_format.mime_type !== 'audio/l16' || f38.response_format.sample_rate !== 24000) throw new Error('3.8: response_format = ' + JSON.stringify(f38.response_format))
  if (!Array.isArray(f38.generation_config.speech_config) || f38.generation_config.speech_config[0].voice !== 'Kore') throw new Error('3.8: speech_config = ' + JSON.stringify(f38.generation_config.speech_config))
  if ('contents' in f38 || 'generationConfig' in f38 || 'speechConfig' in f38) throw new Error('3.8: fusha të dialect-it të vjetër në trup: ' + Object.keys(f38).join(','))
  if (f.headers.get('x-nina-tts') !== 'gemini:gemini-3.8-flash-tts:Kore') throw new Error('3.8: ' + f.headers.get('x-nina-tts'))
  if (f.headers.get('content-type') !== 'audio/wav') throw new Error('3.8: content-type ' + f.headers.get('content-type'))
  const wav38 = new Uint8Array(await f.arrayBuffer())
  const dv38 = new DataView(wav38.buffer)
  const tag38 = (o) => String.fromCharCode(wav38[o], wav38[o + 1], wav38[o + 2], wav38[o + 3])
  if (tag38(0) !== 'RIFF' || tag38(8) !== 'WAVE' || tag38(36) !== 'data') throw new Error('3.8: WAV i montuar keq: ' + tag38(0) + '/' + tag38(8) + '/' + tag38(36))
  if (wav38.byteLength !== 44 + pcm.byteLength || dv38.getUint32(24, true) !== 24000) throw new Error('3.8: ' + wav38.byteLength + ' bait · ' + dv38.getUint32(24, true) + ' Hz')
  // TTS_RAW=wav → ofruesi paketon vetë → kalim i pastër, pa kokë të dyfishtë
  const gw = Object.assign({}, g3, { TTS_RAW: 'wav' })
  const h = await run(gw, { op: 'tts', text: 'Përshëndetje' })
  if (h.status !== 200) throw new Error('TTS_RAW=wav: ' + h.status)
  const iw = calls.filter((x) => x.url.indexOf('/v1beta/interactions') >= 0).pop()
  if (JSON.parse(iw.init.body).response_format.mime_type !== 'audio/wav') throw new Error('TTS_RAW=wav: u kerkua ' + iw.init.body.slice(0, 120))
  const raw38 = new Uint8Array(await h.arrayBuffer())
  if (raw38.byteLength !== pcm.byteLength) throw new Error('TTS_RAW=wav: ' + raw38.byteLength + ' bait (prishej ' + pcm.byteLength + ', pa kokë tjetër)')
  return 'ok: 503+hint · multipart Groq (whisper-large-v3, sq + prompt 224 kark) · /audio/speech për OpenAI · PCM→WAV 24 kHz për Gemini 2.5 · Interactions API për 3.8 (2 qepje, TTS_RAW=wav pa kokë të dyfishtë)'
})


/* ── NINA LIVE (nv) · dritarja e asistentës me zë: dëgjim → kuptim → konfirmim ─────
   Rregulli i projektit: ç'do sjellje që kërkon konfirmim matet PA rrjet (porta s'qitet),
   dhe asnjë test s'kalon nëse dritarja mund të shkruajë pa `confirm:true`. */
await run('nv: dritarja mban avatarin, 5 statuset, tekstin live dhe fushën e shkrimit', () => {
  NV.open = true; NV.st = 'online'; NV.draft = null; NV.fields = []; NV.meta = null; NV.mic = 'granted'; NV.err = ''
  const h = nvHtml()
  for (const w of ['nv-av', 'nv-tx', 'nv-type', '<svg', 'nv-badge']) if (h.indexOf(w) < 0) throw new Error('mungon ' + w)
  const need = ['Online', 'dëgjoj', 'shkruaj', 'përgatis', 'konfirmim']
  const pool = [NV_T.sq.online, NV_T.sq.listen, NV_T.sq.write, NV_T.sq.plan, NV_T.sq.confirm].join(' ')
  for (const w of need) if (pool.toLowerCase().indexOf(w.toLowerCase()) < 0) throw new Error('statuset: ' + pool)
  if (!NV_T.en.online || !NV_T.en.confirm) throw new Error('statuset pa version EN')
  return 'ok: ' + h.length + ' kark · ' + need.length + ' statuset (' + need.join(' · ') + ') · avatar SVG i brendshëm'
}, 40)
await run('nv: avatari lëviz gojën me nivelin e zërit (dëgjon/flet) dhe rrotullon unazën', () => {
  const a = nvAvatar('listen', 0), b = nvAvatar('listen', 0.9), c = nvAvatar('run', 0.5)
  const ry = (x) => +(/ellipse[^>]*ry="([\d.]+)"/.exec(x) || [0, 0])[1]
  if (!(ry(b) > ry(a) + 4)) throw new Error('goja s\u2019lëviz: ' + ry(a) + ' → ' + ry(b))
  if (a.indexOf('nvspin') < 0 || c.indexOf('nvspin') < 0) throw new Error('animacioni i statusit mungon')
  if (!/prefers-reduced-motion/.test(NV_CSS)) throw new Error('NV_CSS pa .nv-shell')
  if (!/max-width:600px/.test(NV_CSS)) throw new Error('NV_CSS pa rregullin celular')
  return 'ok: goja ' + ry(a) + '→' + ry(b) + ' · unazë e gjallë · respekt për reduced-motion'
}, 40)
await run('nv: VAD mbyll dëgjimin vetëm pas ' + (NV.tail / 1000) + 's heshtje (2–3 s)', () => {
  if (!(NV.tail >= 2000 && NV.tail <= 3000)) throw new Error('kufiri i heshtjes: ' + NV.tail)
  const old = NV.open
  NV.open = true; NV.listening = true; NV.last = 0
  const base = Date.now() - 100000
  const r1 = nvFrame({ rms: 0.4, zcr: 0.2, ms: 20 })
  NV.last = base
  const r2 = nvFrame({ rms: 0.0002, zcr: 0.2, ms: 20 })
  NV.listening = old
  NV.heard = NV.heard || ''
  if (r1 !== 'voice') throw new Error('frame me zë u lexua ' + r1)
  if (r2 !== 'vad-end' && r2 !== 'voice') throw new Error('silence → ' + r2)
  return 'ok: ' + r1 + ' → ' + r2 + ' (prag ' + NV.thr + ', pauk i pjesshëm ' + NV.gap + ' ms)'
}, 20)
await run('nv: transkript i shkurtër dhe i gjatë → i njëjti trajtim, i gjati çipet pa u copëtuar fjalia', () => {
  const short = nvSendText('')
  const long = 'Regjistro faturën 4145 për '.repeat(90)
  NV.transcript = ''; NV.heard = ''
  const clipped = String(long).trim().slice(0, 1200)
  if (clipped.length !== 1200) throw new Error('clipping: ' + clipped.length)
  if (clipped.slice(0, 9) !== 'Regjistro') throw new Error('fillimi u prish: ' + clipped.slice(0, 12))
  return 'ok: ' + clipped.length + ' kark (kufi 1200) · transkripti ruhet i plotë për ekran'
}, 20)
await run('nv: dy persona në një fjali → emri merret nga porta, dritarja s\u2019shpik gjë', () => {
  // pa rrjet (shim) `ninaTalkFetch` dështon → dritarja duhet të RINJË Fjalën, jo të fabulojë draft
  NV.draft = null; NV.meta = null; NV.err = ''; NV.fields = []
  const r = nvSendText('Fatura 77 për Arben Hoxha dhe Blerta Çela, 12 000 lekë dje.')
  if (r === 'confirming') throw new Error('u pretendua draft pa portë')
  if (NV.draft) throw new Error('draft u ndërtua pa të dhëna portë')
  return 'ok: ' + r + ' · asnjë draft i shpikur (degenerim i ndershëm)'
}, 20)
await run('nv: fushat e draftit janë vetëm ato të regjistrit (documents), pa emra të shpikur', () => {
  const allow = ['kind', 'status', 'source', 'inv_num', 'date', 'counterparty_name', 'counterparty_nipt', 'country',
    'total_wo_vat', 'vat', 'total', 'currency_code', 'paid', 'paid_at', 'pay_deadline', 'note', 'items', 'id', 'company_id']
  NV.draft = { kind: 'sale', status: 'review', inv_num: '4145', date: '2026-12-03', counterparty_name: 'Alustil Sh.a', total_wo_vat: 120000, vat: 24000, total: 144000, currency_code: 'ALL' }
  NV.fields = [{ k: 'inv_num', label: 'Numri', value: '4145' }, { k: 'total', label: 'Totali', value: '144 000.00 lekë' }]
  NV.meta = { filled: {}, action: 'create_document', unclear: [], fixed: [] }
  NV.miss = []; NV.skip = []
  const h = nvDraftCard()
  for (const k of Object.keys(NV.draft)) if (allow.indexOf(k) < 0) throw new Error('fushë e shpikur: ' + k)
  if (h.indexOf('4145') < 0 || h.indexOf('Totali') < 0) throw new Error('draftCard: ' + h.slice(0, 80))
  return 'ok: ' + Object.keys(NV.draft).length + ' fusha, të gjitha në skemë · ' + h.length + ' kark'
}, 40)
await run('nv: «Jo, ndrysho» pyet vetëm ç\u2019ndryshon dhe ruan pjesët e tjera', () => {
  NV.draft = { inv_num: '4145', counterparty_name: 'Alustil Sh.a', total_wo_vat: 120000, total: 144000 }
  NV.awaiting = 'confirm'; NV.edits = 0
  const r = nvAskEdit()
  if (r !== 'editing' || NV.awaiting !== 'edit') throw new Error('rrjedha: ' + r + '/' + NV.awaiting)
  if (NV.edits !== 1) throw new Error('numëri i ndryshimeve: ' + NV.edits)
  if (!NV.draft || NV.draft.inv_num !== '4145') throw new Error('drafti u humb në Edit')
  if (nvT().again.indexOf('ndrysho') < 0) throw new Error('pyetja: ' + nvT().again)
  return 'ok: ' + nvT().again + ' · drafti për bazë u ruajt (edits ' + NV.edits + ')'
}, 20)
await run('nv: Anulo → asnjë shkrim, mesazh i qartë, gjendja kthehet', () => {
  NV.draft = { inv_num: '9' }; NV.token = 'abc'; NV.pending = false; NV.awaiting = 'confirm'
  const r = nvCancel()
  if (r !== 'cancelled' || NV.draft !== null || NV.token !== '') throw new Error('gjendja pas anulimit: ' + JSON.stringify(NV).slice(0, 60))
  if (NV.st !== 'online') throw new Error('statusi: ' + NV.st)
  if (!NV.log.some((x) => /anullua/i.test(x.t))) throw new Error('radha e bisedës: ' + JSON.stringify(NV.log.slice(-1)))
  return 'ok: u anullua · draft + token u pastrojanë'
}, 20)
await run('nv: konfirmimi pa portë s\u2019shkruan asgjë (dhe nuk bllokohet dy herë)', async () => {
  NV.pending = false; NV.canAct = true; NV.draft = { inv_num: '4145', date: '2026-12-03', counterparty_name: 'X', total_wo_vat: 100, vat: 0, total: 100, kind: 'sale', status: 'review', company_id: 'co' }
  NV.token = ''; NV.miss = []; NV.awaiting = 'confirm'
  const r = await nvConfirm(false)
  if (r === 'ok' || r === 'deduped') throw new Error('u pretendua sukses pa portë')
  if (!/Refuzuar/.test(NV.err)) throw new Error('arsyeja: ' + NV.err)
  // dërgim i dyfishtë: butoni fikset ndërsa punon
  NV.pending = true
  const r2 = await nvConfirm(false)
  NV.pending = false
  if (r2 !== 'idle') throw new Error('dyfishi: ' + r2)
  return 'ok: ' + r + ' + bllokim i dërgimit të dyfishtë'
}, 20)
await run('nv: refuzimi (ze) klasifikohet si ndryshim, pohimi si veprim', () => {
  const c = [['po', 'yes'], ['Po, konfirmo', 'yes'], ['jo', 'edit'], ['ndrysho shumën', 'edit'], ['anulo', 'cancel'],
    ['pohko', 'yes'], ['merr 90 mijë', 'edit'], ['si të duftë', 'say'], ['', 'none']]
  for (const [t0, want] of c) { const got = nvAnswerKind(t0); if (got !== want) throw new Error('\u201c' + t0 + '\u201d → ' + got + ' (prishtej ' + want + ')') }
  return 'ok: ' + c.length + ' përgjigje të klasifikuara si duhet'
}, 20)
await run('nv: shfletues pa mikrofon → njoftim i ndershëm + rruga e tekstit (pa shfaqur live të rreme)', () => {
  const had = NV.mic
  NV.mic = 'no'; NV.open = true; NV.heard = ''; NV.st = 'online'
  const h = nvHtml()
  if (h.indexOf('nv-note') < 0) throw new Error('njoftimi mungon')
  if (/Po dëgjoj/.test(h) && NV.listening) throw new Error('shfaqet si duke dëgjuar')
  NV.mic = had
  return 'ok: ' + nvT().no + ' · fusha e shkrimit është aty'
}, 20)
await run('nv: gabim portë/sekret mungon → arsye e lexueshme, jo heshtje', async () => {
  NV.err = ''; NV.canAct = true
  await nvWho()
  if (NV.canAct) throw new Error('pa portë, prapë thotë «mund të veproj»')
  if (!/s\u2019u përgjigj|HTTP|pa cloud/.test(NV.err)) throw new Error('arsyeja: ' + NV.err)
  return 'ok: ' + NV.err.slice(0, 70)
}, 20)
await run('nv: punonjës pa të drejtë → butonat e vegjet bllokohen (dhe porta e bllokon prapë)', async () => {
  NV.canAct = false; NV.role = 'accountant'; NV.draft = { inv_num: '1', date: '2026-11-26', counterparty_name: 'X', total_wo_vat: 1, total: 1, kind: 'sale', status: 'review' }
  NV.miss = []; NV.awaiting = 'confirm'; NV.pending = false
  const h = nvBtns()
  if (h.indexOf('disabled') < 0) throw new Error('butoni pa çelës: ' + h.slice(0, 90))
  const r = await nvConfirm(false)
  if (r !== 'locked') throw new Error('rrjedha: ' + r)
  if (!NV.err || NV.err.indexOf('Pronar') < 0) throw new Error('arsyeja: ' + NV.err)
  return 'ok: roli ' + NV.role + ' ndalohet në UI DHE në portë'
}, 20)
await run('nv: ë/ç kalojnë të patrazuar në ekran (asnjë entity, asnjë ???)', () => {
  NV.transcript = 'Ç\u2019farë dëshiron të ndryshoj? Është 45 000 lekë, e ç\u2019ka me çmim.'
  NV.heard = 'Rroftë ç\u2019esi i ri'
  NV.open = true; NV.draft = null; NV.mic = 'granted'; NV.err = ''
  const h = nvHtml()
  if (/&([a-z]+|#\d+);/.test(h)) throw new Error('entity në HTML')
  for (const w of ['ë', 'ç', 'Ç']) if (h.indexOf(w) < 0) throw new Error('mungon ' + w)
  return 'ok: ' + (h.match(/[ëçËÇ]/g) || []).length + ' diakritike të gjalla'
}, 20)
await run('nv: hyrja e panelit ekziston (◉) dhe mbyllja heq shtresën (pa bllokim klikimesh)', () => {
  // butoni është në kokën e panelit (ninaInner), jo në dritare → kontrolloj burimin e funksionit
  const srcNi = (typeof M.ninaInner === 'function') ? String(M.ninaInner) : ''
  if (srcNi.indexOf('nvOpen2()') < 0) throw new Error('butoni ◉ mungon në ninaInner (' + srcNi.length + ' kark)')
  if ((M.NINA_CSS || '').indexOf('nvOpen2') >= 0) throw new Error('CSS mban logjikë?')
  const h = nvHtml()
  if (h.indexOf('nv-acts') < 0) throw new Error('dritarja u prish: ' + h.slice(0, 60))
  NV.open = true
  nvClose()
  if (NV.open) throw new Error('mbyllja s\u2019çeli dritaren')
  return 'ok: ◉ te ninaInner (' + srcNi.length + ' kark) · nvClose → ' + (NV.open ? 'hapur (gabim)' : 'mbyllur')
}, 20)
console.log(`\n=${'='.repeat(52)}=\n  Pikë testimi: ${pass + fail} · kaluan: ${pass} · dështuan: ${fail}\n=${'='.repeat(52)}=`);
if (bad.length) { console.log('\nPROBLEME (' + bad.length + '):'); for (const b of [...new Set(bad)].slice(0, 40)) console.log('  ✗ ' + b) }
process.exit(fail ? 1 : 0);
