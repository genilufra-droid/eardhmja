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
export { COMPANIES, ACTIVITIES, WAREHOUSES, SAMPLES, PROMPTS, VIEWS, SQL_SCHEMA, generate, defaultState, scopeDocs, scopeReceipts, sums, render, go, setCompany, setActivity, vDash, vInbox, vReview, vOCR, vMatch, vStock, vCash, vVat, vSuppliers, vGroup, vAssist, vReports, vMobile, vSettings, vMigrate, RENDERERS, stockRows, vatBook, agingRows, groupMatch, supplierAgg, openManual, manualSave, mCalc, markPaid, mobAdd, mobSave, newReceipt, saveReceipt, remind, acceptDiff, confirmReceipt, answer, ask, decide, showDoc, chart, memo, reason, exportCSV, exportVATCSV, exportSeed, exportFull, importSeed, syncCIS, runOCR, pickSample, saveOCR, resetData, S, mob, ocr, inboxFilter, load, MODEL_VERSION, save, LS_KEY, REPORTS, CATS, runReport, rptList, rptUnique, rptCsvBlock, RPT_SRCS, RD, RM, RF, RP, setRepCat, setRep, setRepQ, toggleRepSql, toggleRepCons, exportRep, exportRepCat, exportRepAll, SCOPE_TXT, fmt, fmtK, vatOf, ADV0, advGet, advN, advMin, advPass, advSql, advBar, advSet, advClear, advToggle, advPreset, findHits, findRender, findGo, openFind, showArticle, showPartner, inboxSort, setInboxSort, sortIco, inboxHay, inboxHayOk, openModal, closeModal, xlsxRep, xlsxRepCat, xlsxRepAll, xlsxDocs, xlsxTables, xlsxVat, pdfRep, pdfDocsT, pdfInvoice, printNow, inboxRows, actExport, vWa, waBody, waHref, waQueue, waSeed, waReceiptHref, waStatementHref, waPhone, waFmt, waSetPhone, waMark, waIban, xlsxSheets, TODAY, fiskCfg, fiskSet, fiskBody, fiskEndpoint, fiskFetch, fiskBytes, b64ToU8, shareFile, moneyize, sayFor, docRefUrl, docRefFromHash, copyText, copyDocLink, openDocHash, writeDocHash, pdfDoc, voiceCfg, voiceSet, voiceScript, speak, stopSpeak, ttsReady, ttsVoices, ttsPick, voiceBar, voiceAfter, speakMsg, micAsk, chatKey, lateList, lateSay, lateAnswer, agingSay, latePackSend, xlsxLate, answerEx, docLinks, docSay, openDocRef, jumpDocRef, readDocRef, msgSpeak, UNP_Q, DOCREF_RE, pdfFiskLocal, waSendDoc, qrEncode, qrPick, FISK_TYPES, DPT_VERIFY, fiskReady, fiskTokenFor, fiskFileName };
`;
const tmp = path.join(root, '.proto-eval.mjs');
fs.writeFileSync(tmp, code + EXPORTS);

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
  createElement: mk, addEventListener() {}, querySelectorAll: () => [], body: { appendChild() {}, removeChild() {} },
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

const fs2 = await import('node:fs');
const blobs = [];
const oldCreate = URL.createObjectURL, oldRevoke = URL.revokeObjectURL;
URL.createObjectURL = (b) => { blobs.push(b); return 'blob:1' };
URL.revokeObjectURL = () => {};
const oldOpen = globalThis.window.open; globalThis.window.open = () => null;
M.setCompany('all'); M.setActivity('all');
const r = await M.latePackSend('cilat fatura nuk janë paguar');
URL.createObjectURL = oldCreate; URL.revokeObjectURL = oldRevoke; globalThis.window.open = oldOpen;
const buf = Buffer.from(await blobs[0].arrayBuffer());
fs2.writeFileSync('/home/user/.pdfchk.pdf', buf);
console.log('PDF:', buf.length, 'B (r.bytes ' + r.bytes + ') | nyje:', r.links, '| state:', r.state);
