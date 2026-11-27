/* =========================================================
   5.8 EKSPORT REAL: .xlsx (OOXML) · .PDF (gjeneruar këtu) · printim · WhatsApp
   Asnjë bibliotekë e jashtme, asnjë rrjet: skedarët ngarkohen si blob.
   ========================================================= */
/* ---------- ZIP (store, pa kompretim) ---------- */
const CRC_T = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c } return t })();
function crc32(u8) { let c = -1; for (let i = 0; i < u8.length; i++) c = (c >>> 8) ^ CRC_T[(c ^ u8[i]) & 255]; return (c ^ -1) >>> 0 }
function zipStore(files) {
  const enc = new TextEncoder(); const d = new Date();
  const dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (Math.floor(d.getSeconds() / 2));
  const dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const chunks = []; const cd = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name); const u8 = f.data; const crc = crc32(u8);
    const lh = new Uint8Array(30 + nm.length); const v = new DataView(lh.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, dosT, true); v.setUint16(12, dosD, true); v.setUint32(14, crc, true);
    v.setUint32(18, u8.length, true); v.setUint32(22, u8.length, true); v.setUint16(26, nm.length, true); v.setUint16(28, 0, true);
    lh.set(nm, 30);
    const ch = new Uint8Array(46 + nm.length); const w = new DataView(ch.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(10, 0, true);
    w.setUint16(12, dosT, true); w.setUint16(14, dosD, true); w.setUint32(16, crc, true); w.setUint32(20, u8.length, true); w.setUint32(24, u8.length, true);
    w.setUint16(28, nm.length, true); w.setUint32(42, off, true);
    ch.set(nm, 46);
    chunks.push(lh, u8); cd.push(ch); off += lh.length + u8.length;
  }
  const cdSize = cd.reduce((t, c) => t + c.length, 0);
  const end = new Uint8Array(22); const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
  const out = new Uint8Array(off + cdSize + 22); let p = 0;
  for (const c of chunks) { out.set(c, p); p += c.length }
  for (const c of cd) { out.set(c, p); p += c.length }
  out.set(end, p);
  return out;
}
const xmlEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cellRef = (c, r) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26 } return s + r };
const sheetName = s => String(s).replace(/[[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Faqe';

/* ---------- .xlsx i vërtetë (SpreadsheetML, qeliza numrike me numFmt) ---------- */
const XF = { text: 0, head: 1, L: 2, pct: 3, q: 4, title: 5, sub: 6, d: 7, h: 8, int: 9 };
function xlsxSheet(sh) {
  const cols = sh.cols || []; const rows = sh.rows || [];
  const last = cols.length ? cellRef(cols.length - 1, Math.max(1, rows.length)) : 'A1';
  let x = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${last}"/>`;
  x += sh.freeze ? `<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${sh.freeze + 1}" sqref="A${sh.freeze + 1}"/></sheetView></sheetViews>` : '<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>';
  x += '<sheetFormatPr defaultRowHeight="14.5"/>';
  if (cols.length) x += '<cols>' + cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c}" customWidth="1"/>`).join('') + '</cols>';
  x += '<sheetData>';
  rows.forEach((r, ri) => {
    const rn = ri + 1;
    x += `<row r="${rn}"${r.hi ? ' ht="18" customHeight="1"' : ''}>` + r.c.map((cell, ci) => {
      if (cell == null || cell === '') return '';
      const ref = cellRef(ci, rn);
      if (typeof cell === 'object' && !Array.isArray(cell)) {
        const st = cell.s != null ? ` s="${cell.s}"` : '';
        if (typeof cell.v === 'number' && isFinite(cell.v)) return `<c r="${ref}"${st}><v>${Math.round(cell.v * 1e6) / 1e6}</v></c>`;
        return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(cell.v)}</t></is></c>`;
      }
      if (typeof cell === 'number' && isFinite(cell)) return `<c r="${ref}"${r.hi ? ` s="${XF.head}"` : ''}><v>${Math.round(cell * 1e6) / 1e6}</v></c>`;
      return `<c r="${ref}"${r.hi ? ` s="${XF.head}"` : ''} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(cell)}</t></is></c>`;
    }).join('') + '</row>';
  });
  return x + '</sheetData></worksheet>';
}
function xlsxBuild(sheets) {
  const enc = new TextEncoder();
  const n = sheets.length;
  const files = [];
  files.push({ name: '[Content_Types].xml', data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`) });
  files.push({ name: '_rels/.rels', data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) });
  files.push({ name: 'xl/workbook.xml', data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(sheetName(s.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`) });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`) });
  files.push({ name: 'xl/styles.xml', data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="6"><numFmt numFmtId="164" formatCode="#,##0&quot; L&quot;"/><numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/><numFmt numFmtId="166" formatCode="#,##0.0"/><numFmt numFmtId="167" formatCode="0&quot; ditë&quot;"/><numFmt numFmtId="168" formatCode="0&quot; orë&quot;"/><numFmt numFmtId="169" formatCode="#,##0"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF0F766E"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF66717F"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF101828"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="168" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="169" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`) });
  sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: enc.encode(xlsxSheet(s)) }));
  return zipStore(files);
}
const TRANSL = { 'ë': 'e', 'ç': 'c', 'Ë': 'E', 'Ç': 'C' };
const fname = s => String(s).split('').map(c => TRANSL[c] || c).join('').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'skedar';
function dlBin(name, u8, mime) {
  const b = new Blob([u8], { type: mime || 'application/octet-stream' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* ---------- nga raporti → fletë Excel-i (me numra të vërtetë, jo tekste) ---------- */
function repSheets(res) {
  const sp = res.spec; const nd = (sp.d || []).length;
  const kind = k => ({ L: XF.L, pct: XF.pct, q: XF.q, d: XF.d, h: XF.h }[RM[k] && RM[k].k] || XF.int);
  const rows = [{ c: [{ v: sp.title, s: XF.title }] }, { c: [{ v: `${(CATS.find(c => c[0] === sp.cat) || ['', ''])[1]} · ${sp.id.toUpperCase()} · ${SCOPE_TXT()}`, s: XF.sub }] },
  { c: [{ v: `Burimi: ${res.src} · ${res.n} rreshta burimi → ${res.groups} grupe · filtrat: ${(sp.f || []).join(', ') || '—'}${advSql('rep').length ? ' + UI: ' + advSql('rep').join(' & ') : ''}`, s: XF.sub }] }, { c: [] }];
  rows.push({ hi: 1, c: res.cols.map(c => ({ v: c, s: XF.head })) });
  (res.raw || []).forEach((r, ri) => {
    const cells = r.c.map(c => ({ v: c, s: XF.text }));
    r.v.forEach((v, i) => cells.push({ v: +v, s: kind(sp.m[i]) }));
    (r.x || []).forEach(x => cells.push({ v: x, s: XF.text }));
    rows.push({ c: cells });
  });
  rows.push({ c: [] }); rows.push({ c: [{ v: 'SQL (i njëjti logjikë me tabelën)', s: XF.title }] });
  String(res.sql || '').split('\n').forEach(l => rows.push({ c: [{ v: l, s: XF.sub }] }));
  const cw = res.cols.map((c, i) => {
    let w = String(c).length + 3;
    (res.raw || []).forEach(r => { const t = String(r.c[i] != null ? r.c[i] : (r.v[i - nd] != null ? r.v[i - nd] : '')); if (t.length + 2 > w) w = Math.min(t.length + 2, 46) });
    return Math.max(10, w);
  });
  return [{ name: sheetName(sp.title), cols: cw, freeze: 5, rows }];
}
function xlsxRep(id) {
  const r = REPORTS.find(x => x.id === id) || REPORTS[0]; const res = runReport(r);
  dlBin(fname(r.title) + '.xlsx', xlsxBuild(repSheets(res)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`Excel-i „${esc(r.title)}“ u shkarkua (${res.rows.length} rreshta, qeliza numrike).`);
}
function xlsxRepCat(cat) {
  const list = REPORTS.filter(r => r.cat === (cat || S.rep.cat));
  const sheets = []; const t0 = Date.now();
  for (const r of list) repSheets(runReport(r)).forEach(s => sheets.push(s));
  dlBin(fname(`Raporte ${cat || S.rep.cat} (${list.length})`) + '.xlsx', xlsxBuild(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`${list.length} raporte në një Excel me ${list.length} fletë (${Date.now() - t0} ms, qeliza numrike).`);
}
function xlsxRepAll() {
  const t0 = Date.now(); const sheets = [];
  for (const r of REPORTS) repSheets(runReport(r)).forEach(s => sheets.push(s));
  dlBin(fname(`Të ${REPORTS.length} raportet (${TODAY})`) + '.xlsx', xlsxBuild(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`Të 114 raportet në një Excel (${sheets.length} fletë, ${Date.now() - t0} ms).`);
}
function xlsxRows(name, cols, rows, kinds) {
  const out = [{ c: [{ v: name, s: XF.title }] }, { c: [{ v: `${SCOPE_TXT()} · ${nowStr()}`, s: XF.sub }] }, { c: [] }, { hi: 1, c: cols.map(c => ({ v: c, s: XF.head })) }];
  rows.forEach(r => {
    const cs = [];
    for (let i = 0; i < r.length; i++) {
      const v = r[i];
      if (v == null || v === '') cs.push({ v: '', s: XF.text });
      else if (typeof v === 'number' && isFinite(v)) cs.push({ v, s: (kinds && kinds[i] != null) ? kinds[i] : XF.int });
      else cs.push({ v: String(v), s: XF.text });
    }
    out.push({ c: cs });
  });
  const cw = cols.map((c, i) => { let w = String(c).length + 3; rows.forEach(r => { const t = String(r[i] == null ? '' : r[i]); if (t.length + 2 > w) w = Math.min(t.length + 2, 42) }); return Math.max(9, w) });
  dlBin(fname(name) + '.xlsx', xlsxBuild([{ name: sheetName(name), cols: cw, freeze: 4, rows: out }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  return rows.length;
}

/* ---------- PDF i vërtetë (base-14 Helvetica, WinAnsi) ---------- */
const W_REG = { ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015, '[': 278, ']': 278, '_': 556, '{': 334, '|': 260, '}': 334 };
for (let i = 0; i <= 9; i++) W_REG['' + i] = 556;
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(c => { W_REG[c] = { I: 278, J: 500, L: 556, M: 833, W: 944, T: 611, F: 611, E: 667 }[c] || 667 });
'abcdefghijklmnopqrstuvwxyz'.split('').forEach(c => { W_REG[c] = { i: 222, j: 222, l: 222, f: 278, t: 278, m: 833, r: 333, s: 500, c: 500, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500 }[c] || 556 });
'ëçéèàáâäîïóòöõùúûüÿ'.split('').forEach(c => { W_REG[c] = 'ç'.includes(c) ? 500 : 556 });
W_REG['—'] = 1000; W_REG['–'] = 556; W_REG['…'] = 1000; W_REG['·'] = 250; W_REG['±'] = 584; W_REG['“'] = 333; W_REG['”'] = 333; W_REG['‘'] = 222; W_REG['’'] = 222; W_REG['€'] = 556;
const W_MAP = { '\u2192': '->', '\u2190': '<-', '\u2212': '-', '\u2212\u2009': '-', '\u2265': '>=', '\u2264': '<=', '\u2260': '<>', '\u00b1': '\xb1', '\u2713': 'v', '\u2715': 'x', '\u2211': 'Sum', '\u25b2': '+', '\u25bc': '-', '\u26a0': '!', '\u00b7': '\xb7', '\u2014': '\x97', '\u2013': '\x96', '\u2026': '\x85', '\u201c': '\x93', '\u201d': '\x94', '\u2018': '\x92', '\u2019': '\x91', '\u20ac': '\x80', '\u00d7': 'x', '\u00a0': ' ' };
function pdfText(s) {
  let o = String(s == null ? '' : s);
  o = o.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '');
  o = o.split('').map(c => W_MAP[c] != null ? W_MAP[c] : (c.charCodeAt(0) > 255 ? '?' : c)).join('');
  return o.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}
function pdfWidth(s, size, bold) { let w = 0; for (const ch of s) w += (bold ? (W_REG[ch] || 600) * 1.07 : (W_REG[ch] || 556)); return w / 1000 * size }
function pdfFit(s, max, size, bold) { if (pdfWidth(s, size, bold) <= max) return s; let t = s; while (t.length > 1 && pdfWidth(t + '...', size, bold) > max) t = t.slice(0, -1); return t }
function pdfDoc(o) {
  const landscape = o.landscape !== false;
  const W = landscape ? 841.89 : 595.28, H = landscape ? 595.28 : 841.89;
  const M = 30, size = o.size || 8.4, lh = size + 3.6;
  const avail = W - M * 2;
  /* blloqet → rreshta vizatimorë */
  const items = [];
  for (const b of (o.blocks || [])) {
    if (b.t === 'title') items.push({ k: 'title', s: b.s });
    else if (b.t === 'text') items.push({ k: 'text', s: b.s, size: b.size || size, bold: b.bold, gap: b.gap });
    else if (b.t === 'kv') items.push({ k: 'kv', rows: b.rows });
    else if (b.t === 'table') items.push({ k: 'table', head: b.head, rows: b.rows, numFrom: b.numFrom || 999 });
    else if (b.t === 'qr') items.push({ k: 'qr', payload: b.payload, lines: b.lines || [], box: b.box || 96 });
  }
  /* gjerësitë e kolonave për tabelë */
  const prep = items.map(it => {
    if (it.k !== 'table') return it;
    const n = it.head.length;
    const ws = new Array(n).fill(0);
    const push = (r, i) => { const w = pdfWidth(String(r[i] == null ? '' : r[i]), size, false); if (w > ws[i]) ws[i] = w };
    it.head.forEach((c, i) => { ws[i] = Math.max(ws[i], pdfWidth(String(c), size, true)) });
    it.rows.forEach(r => { for (let i = 0; i < n; i++) push(r, i) });
    let tot = ws.reduce((a, b2) => a + b2, 0) + n * 8;
    const cap = Math.min(240, avail / 3);
    let w2 = ws.map(x => Math.min(Math.max(x + 8, 34), cap));
    let t2 = w2.reduce((a, b3) => a + b3, 0);
    if (t2 > avail) { const sc = avail / t2; w2 = w2.map(x => x * sc) }
    return Object.assign({}, it, { cw: w2, n });
  });
  /* faqësim */
  const pages = []; let cur = []; let y = H - M;
  const newPage = () => { if (cur.length) pages.push(cur); cur = []; y = H - M };
  for (const it of prep) {
    if (it.k === 'title') { if (y < H - M - 50) newPage(); cur.push({ k: 'title', y: y - 8 }); y -= 32; continue }
    if (it.k === 'text') { if (y < M + 40) newPage(); cur.push({ k: 'text', s: it.s, size: it.size, bold: it.bold, y }); y -= (it.gap || (lh + 1)); continue }
    if (it.k === 'kv') {
      for (const r of it.rows) { if (y < M + 40) newPage(); cur.push({ k: 'kv', r, y }); y -= lh }
      y -= 4; continue;
    }
    if (it.k === 'qr') {
      const need = Math.max(it.box, 12 + it.lines.length * 11) + 12;
      if (y - need < M + 30) newPage();
      cur.push({ k: 'qr', payload: it.payload, lines: it.lines, box: it.box, y }); y -= need; continue;
    }
    const perHead = 22, rowsH = lh;
    if (y - perHead - rowsH * 2 < M + 28) newPage();
    cur.push({ k: 'thead', head: it.head, cw: it.cw, numFrom: it.numFrom, y: y - 14 }); y -= perHead;
    for (const r of it.rows) {
      if (y - rowsH < M + 26) { cur.push({ k: 'tline', cw: it.cw, y: y + 2, last: true }); newPage(); y = H - M - 6; cur.push({ k: 'thead', head: it.head, cw: it.cw, numFrom: it.numFrom, y: y - 14 }); y -= perHead }
      cur.push({ k: 'trow', r, cw: it.cw, numFrom: it.numFrom, y, z: (cur.filter(x => x.k === 'trow').length % 2) === 1 }); y -= rowsH;
    }
    cur.push({ k: 'tline', cw: it.cw, y: y + 2, last: true }); y -= 10;
  }
  if (cur.length) pages.push(cur);
  /* stream-et */
  const streams = pages.map((pl, pi) => {
    const L = [];
    L.push('q');
    for (const it of pl) {
      if (it.k === 'title') { L.push(`BT /F2 13.5 Tf 0.06 0.46 0.43 rg 1 0 0 1 ${M} ${it.y} Tm (${pdfText(o.title)}) Tj ET`); L.push(`BT /F1 8.6 Tf 0.4 0.44 0.5 rg 1 0 0 1 ${M} ${it.y - 12} Tm (${pdfText(o.sub || '')}) Tj ET`); continue }
      if (it.k === 'text') { L.push(`BT /${it.bold ? 'F2' : 'F1'} ${it.size} Tf 0.1 0.12 0.15 rg 1 0 0 1 ${M} ${it.y} Tm (${pdfText(it.s)}) Tj ET`); continue }
      if (it.k === 'kv') {
        const k = String(it.r[0] == null ? '' : it.r[0]), v = String(it.r[1] == null ? '' : it.r[1]);
        L.push(`BT /F2 ${size} Tf 0.28 0.32 0.38 rg 1 0 0 1 ${M} ${it.y} Tm (${pdfText(k)}) Tj ET`);
        L.push(`BT /F1 ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${M + 92} ${it.y} Tm (${pdfText(v)}) Tj ET`); continue;
      }
      if (it.k === 'qr') {
        const q = qrEncode(it.payload, { ecc: 'M' });
        const ms = it.box / (q.size + 8);
        L.push(`1 1 1 rg ${(M - 2).toFixed(2)} ${(it.y - it.box - 2).toFixed(2)} ${(it.box + 4).toFixed(2)} ${(it.box + 4).toFixed(2)} re f`);
        L.push('0 0 0 rg');
        const wq = (ms + 0.12).toFixed(3);
        for (let my = 0; my < q.size; my++) for (let mx = 0; mx < q.size; mx++) if (q.rows[my][mx]) L.push(`${(M + 4 * ms + mx * ms).toFixed(2)} ${(it.y - 4 * ms - (my + 1) * ms).toFixed(2)} ${wq} ${wq} re f`);
        const tx = M + it.box + 14;
        it.lines.forEach((ln, i) => { const fs2 = i === 0 ? 9.4 : 8.2; const txt2 = pdfFit(String(ln), W - tx - M, fs2, i === 0); L.push(`BT /${i === 0 ? 'F2' : 'F1'} ${fs2} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${tx.toFixed(2)} ${(it.y - 8 - i * 11).toFixed(2)} Tm (${pdfText(txt2)}) Tj ET`) });
        continue;
      }
      if (it.k === 'thead') {
        L.push(`0.06 0.46 0.43 rg ${M - 4} ${it.y - 4} ${avail + 8} 15 re f`);
        let x = M;
        it.head.forEach((c, i) => {
          const w = it.cw[i]; const txt = pdfFit(String(c), w - 6, size, true);
          const right = i >= it.numFrom;
          const tx = right ? x + w - 3 - pdfWidth(txt, size, true) : x + 3;
          L.push(`BT /F2 ${size} Tf 1 1 1 rg 1 0 0 1 ${tx.toFixed(2)} ${it.y} Tm (${pdfText(txt)}) Tj ET`); x += w;
        }); continue;
      }
      if (it.k === 'tline') { L.push(`0.8 0.84 0.88 RG 0.8 w ${(M - 4).toFixed(2)} ${(it.y + 1.5).toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${(it.y + 1.5).toFixed(2)} l S`); continue }
      if (it.k === 'trow') {
        if (it.z) L.push(`0.965 0.975 0.98 rg ${M - 4} ${it.y - 2.5} ${avail + 8} ${lh} re f`);
        let x = M;
        for (let i = 0; i < it.cw.length; i++) {
          const raw = it.r[i] == null ? '' : String(it.r[i]); const w = it.cw[i]; const num = i >= it.numFrom;
          const txt = pdfFit(raw, w - 6, size, false);
          const tx = num ? x + w - 3 - pdfWidth(txt, size, false) : x + 3;
          L.push(`BT /F1 ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${tx.toFixed(2)} ${it.y} Tm (${pdfText(txt)}) Tj ET`); x += w;
        }
        L.push(`0.9 0.92 0.94 RG 0.4 w ${(M - 4).toFixed(2)} ${(it.y - 3.5).toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${(it.y - 3.5).toFixed(2)} l S`);
        continue;
      }
    }
    L.push('Q');
    const foot = `${o.footer || 'AutoPilot Faturash'} · faqja ${pi + 1}/${pages.length}`;
    L.push(`BT /F1 7.6 Tf 0.45 0.5 0.56 rg 1 0 0 1 ${M} ${M - 6} Tm (${pdfText(foot)}) Tj ET`);
    return L.join('\n');
  });
  /* objekte + xref */
  const objs = [];
  const np0 = 3, f1 = np0 + pages.length * 2, f2 = f1 + 1;
  objs[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objs[2] = `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${np0 + i * 2} 0 R`).join(' ')}] >>`;
  pages.forEach((pl, i) => {
    objs[np0 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${np0 + i * 2 + 1} 0 R >>`;
    objs[np0 + i * 2 + 1] = `<< /Length ${streams[i].length} >>\nstream\n${streams[i]}\nendstream`;
  });
  objs[f1] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
  objs[f2] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offs = [];
  for (let i = 1; i < objs.length; i++) { offs[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n` }
  const xrefAt = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) out += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info << /Title (${pdfText(o.title)}) /Producer (AutoPilot Faturash) >> >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xFF;
  return bytes;
}
function pdfRep(id) {
  const r = REPORTS.find(x => x.id === id) || REPORTS[0]; const res = runReport(r);
  const nd = (r.d || []).length;
  const blocks = [{ t: 'title' }, { t: 'text', s: `${(CATS.find(c => c[0] === r.cat) || ['', ''])[1]} · ${r.id.toUpperCase()} · ${SCOPE_TXT()}`, size: 8.6 },
  { t: 'text', s: `Burimi: ${res.src} · ${res.n} rreshta burimi → ${res.rows.length} rreshta raporti${advN('rep') ? ` · ${advN('rep')} filtra manualë aktivë` : ''}`, size: 8.6, gap: 12 },
  { t: 'table', head: res.cols, rows: res.rows, numFrom: nd }];
  if (S.rep.sql) blocks.push({ t: 'text', s: 'SQL', bold: true, size: 9.5, gap: 12 }, ...String(res.sql).split('\n').map(l => ({ t: 'text', s: l, size: 7.8, gap: 9 })));
  const u8 = pdfDoc({ title: r.title, sub: `${SCOPE_TXT()} · ${TODAY}`, footer: 'AutoPilot Faturash · ' + SCOPE_TXT(), blocks });
  dlBin(fname(r.title) + '.pdf', u8, 'application/pdf');
  toast(`PDF i vërtetë: „${esc(r.title)}“ (${(u8.length / 1024).toFixed(0)} KB, ${res.rows.length} rreshta).`);
}
function pdfDocs(title, cols, rows, numFrom) {
  const u8 = pdfDoc({ title, sub: `${SCOPE_TXT()} · ${nowStr()}`, footer: 'AutoPilot Faturash', blocks: [{ t: 'title' }, { t: 'text', s: `${rows.length} rreshta · filtrat: ${advN('docs') ? advN('docs') + ' aktivë' : 'asnjë'}`, size: 8.6, gap: 12 }, { t: 'table', head: cols, rows, numFrom }] });
  dlBin(fname(title) + '.pdf', u8, 'application/pdf');
  return u8.length;
}
function pdfInvoice(id) {
  const d = S.docs.find(x => x.id === id); if (!d) { toast('Dokumenti nuk u gjet'); return }
  const c = co(d.company_id) || { name: '—', nipt: '' }, a = act(d.activity_id) || { name: '—' };
  const it = (d.items || []).length ? (d.items || []).map(x => [x.name, x.qty, fmt(x.unit_price), fmt(x.line_total)]) : [['—', '', '', fmt(d.total_wo_vat)]];
  const u8 = pdfDoc({
    title: (d.kind === 'sale' ? 'FATURË SHITJEJE' : d.kind === 'purchase' ? 'FATURË BLERJEJE' : 'SHPENZIM') + ' · ' + d.inv_num,
    sub: `${c.name} · aktiviteti ${a.name}`, footer: `${c.name} · NIPT ${c.nipt || '—'}`, landscape: false, size: 9,
    blocks: [{ t: 'title' },
    { t: 'kv', rows: [['Pala', d.counterparty.name + (d.counterparty.nipt ? ' · NIPT ' + d.counterparty.nipt : ' · pa NIPT')], ['Data', d.date], ['Kompania', c.name], ['Aktiviteti', a.name], ['Magazina', (wh(d.warehouse_id) || { name: '—' }).name], ['FIC', d.fic || '— (jo e fiskalizuar)',], ['Statusi', d.status === 'posted' ? 'E regjistruar' : d.status === 'review' ? 'Për shqyrtim' : 'E refuzuar'], ['Burimi', d.source === 'cis' ? 'easyPos Cloud API (CIS)' : d.source.toUpperCase()]] },
    { t: 'text', s: 'Artikujt', bold: true, size: 10.5, gap: 14 },
    { t: 'table', head: ['Artikulli', 'Sasia', 'Çmimi', 'Vlera'], rows: it, numFrom: 1 },
    { t: 'text', s: '', gap: 6 },
    { t: 'kv', rows: [['Pa TVSH', fmt(d.total_wo_vat)], ['TVSH', fmt(d.vat)], ['TOTAL', fmt(d.total) + (d.currency ? ` (${d.currency.code} ${(d.total / d.currency.rate).toFixed(2)} @ ${d.currency.rate})` : '')], ['Afat pagese', d.pay_deadline ? d.pay_deadline + (d.paid ? ' · e paguar ' + (d.paid_at || '') : (d.pay_deadline < TODAY ? ' · VONË' : ' · në afat')) : '—'], [d.currency ? 'Valuta' : 'Pagesa', d.currency ? `${d.currency.code} @ ${d.currency.rate}` : (d.type_of_inv === 'CASH' ? 'Para në dorë' : 'Me faturë / bankë')]] },
    { t: 'text', s: ((S.iban || {})[d.company_id] ? 'Pagesa: ' + (S.iban || {})[d.company_id] + ' · ' : '') + 'Dokumenti u gjenerua nga AutoPilot Faturash më ' + nowStr() + '.', size: 8, gap: 20 }]
  });
  dlBin(fname('Faturë ' + d.inv_num) + '.pdf', u8, 'application/pdf');
  toast('Fatura si PDF u shkarkua (' + (u8.length / 1024).toFixed(0) + ' KB).');
}
/* ---------- printim (Ctrl/⌘+P → PDF me cilësi) ---------- */
function printNow(what) {
  document.body.classList.add('print-mode');
  if (what === 'modal') document.body.classList.add('print-modal');
  setTimeout(() => { try { if (typeof window !== 'undefined' && window.print) window.print() } catch (e) { } document.body.classList.remove('print-mode'); document.body.classList.remove('print-modal') }, 60);
}
/* ---------- WhatsApp: numra, mesazhe, radhë dërgesash ---------- */
const waDigits = s => String(s || '').replace(/\D/g, '').replace(/^0+/, '');
const rq = l => (l && l.qty_received != null) ? l.qty_received : (l && l.qty != null ? l.qty : 0);
const waFmt = n => { const d = waDigits(n); if (!d) return ''; if (d.length === 12 && d.startsWith('355')) { const x = d.slice(3); return `+355 ${x.slice(0, 2)} ${x.slice(2, 5)} ${x.slice(5)}` } if (d.length > 9) return '+' + d.slice(0, d.length - 9) + ' ' + d.slice(-9, -6) + ' ' + d.slice(-6, -3) + ' ' + d.slice(-3); return '+' + d };
function waContact(name) { S.contacts = S.contacts || {}; return S.contacts[name] || (S.contacts[name] = { phone: '', note: '' }) }
function waPhone(name) { const c = (S.contacts || {})[name]; return c && c.phone ? waDigits(c.phone) : '' }
function waSetPhone(name, v) { const c = waContact(name); c.phone = waDigits(v); audit(`Numri i kontaktit për ${name} u përditësua (${c.phone || 'pa numër'})`); save(); render(); toast('Numri u ruajt.') }
function waBody(d) {
  const c = co(d.company_id) || { name: '—', nipt: '' };
  const a = act(d.activity_id) || { name: '' };
  const L = [];
  if (d.kind === 'sale') {
    L.push(`Përshëndetje, ${d.counterparty.name}!`, '');
    L.push(`Fatura ${d.inv_num} · ${d.date}`, `Vlera: ${fmt(d.total)} (pa TVSH ${fmt(d.total_wo_vat)} + TVSH ${fmt(d.vat)})`);
    if (d.counterparty.nipt) L.push(`NIPT juaj: ${d.counterparty.nipt}`);
    if (d.fic) L.push(`FIC: ${d.fic}`);
    L.push(`Afat pagese: ${d.pay_deadline || 'para dorëzimit'}${d.paid ? (d.paid_at && d.paid_at > TODAY ? ` · pagesë e planifikuar ${d.paid_at}` : ` · e paguar ${d.paid_at || 'po'}`) : (d.pay_deadline && d.pay_deadline < TODAY ? ' · E VONUAR' : '')}`);
    const iban = (S.iban || {})[d.company_id]; if (iban) L.push(`Pagesa në ${iban}`);
    L.push('', `${c.name}${c.nipt ? ' · NIPT ' + c.nipt : ''}${a.name ? ' · ' + a.name : ''}`);
    if (!d.paid && d.pay_deadline) L.push('', `Ju lutemi konfirmoni pagesën ose dërgoni faturën e skanuar.`);
  } else if (d.kind === 'purchase') {
    L.push(`Përshëndetje, ${d.counterparty.name}!`, '');
    L.push(`Kemi pranim malli pa faturë për aktivitetin ${a.name}.`, `Ju lutemi dërgoni faturën (PDF) për Periudhën ${MONTH_NAME[monthOf(d.date)] || d.date}:`, d.description ? `Referencë: ${d.description}` : '', `Vlera e përafërt: ${fmt(d.total)}`, '', `Të dhënat tuaja: ${d.counterparty.nipt ? 'NIPT ' + d.counterparty.nipt : 'pa NIPT'}`, `${c.name}`);
  } else {
    L.push(`Përshëndetje, ${d.counterparty.name}!`, '', `Shpenzimi ${d.inv_num} · ${d.date} · ${fmt(d.total)}`, `${c.name}`);
  }
  return L.filter(x => x !== '').join('\n');
}
function waHref(d) { const ph = waPhone(d.counterparty.name); return `https://wa.me/${ph || ''}?text=${encodeURIComponent(waBody(d))}` }
function waReceiptHref(r) {
  const c = co(r.company_id) || { name: '—', nipt: '' };
  const art = (r.lines || []).map(l => `· ${l.name}: ${rq(l)} ${l.unit || 'copë'}${(l.qty_invoiced || 0) !== rq(l) ? (l.qty_invoiced ? ` (fatura thotë ${l.qty_invoiced})` : ' (pa faturë)') : ''}`).join('\n');
  const txt = `Përshëndetje, ${r.supplier.name}!\n\nPranimi ${r.id} nga ${r.date} (${(wh(r.warehouse_id) || { name: '' }).name}) nuk ka faturë.\nArtikujt:\n${art}\n\nJu lutemi dërgoni faturën në.emër tonë: ${c.name}${c.nipt ? ', NIPT ' + c.nipt : ''}.\nFaleminderit.`;
  return `https://wa.me/${waPhone(r.supplier.name) || ''}?text=${encodeURIComponent(txt)}`;
}
function waMark(id, who) { S.waSent = S.waSent || {}; S.waSent[id] = nowStr(); audit(`U hap WhatsApp për dokumentin ${id}${who ? ' (' + who + ')' : ''}`); save() }
function waQueue() {
  const open = scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid && d.pay_deadline).sort((a, b) => a.pay_deadline < b.pay_deadline ? -1 : 1);
  const late = open.filter(d => d.pay_deadline < TODAY);
  const orph = scopeReceipts().filter(r => r.match === 'missing_invoice');
  return { open, late, orph };
}
