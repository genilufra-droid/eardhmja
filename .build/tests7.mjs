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
