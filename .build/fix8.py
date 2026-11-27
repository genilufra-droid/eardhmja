import re
p = '/home/user/.build/feat2.js'
s = open(p, encoding='utf-8').read()
E = []

# 1) content-type-et e sakta të OOXML
E.append(('application/vnd.openxmlformats-package.spreadsheetml.sheet.main+xml',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'))
E.append(('application/vnd.openxmlformats-package.spreadsheetml.worksheet+xml',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'))
E.append(('application/vnd.openxmlformats-package.spreadsheetml.styles+xml',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml'))

# 2) sheetView duhet PARA sheetData (rendi skemës CT_Worksheet)
E.append(("""  if (cols.length) x += '<cols>'""",
          """  if (sh.freeze) x += `<sheetView workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView>`;
  if (cols.length) x += '<cols>'"""))
E.append(("""  return x + '</sheetData>' + (sh.freeze ? `<sheetView workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView>` : '') + '</worksheet>';""",
          """  return x + '</sheetData></worksheet>';"""))

# 3) numri i masës → numFmt ( funksion i thjeshtë e i saktë )
E.append(("""  const kind = k => ({ L: XF.L, pct: XF.pct, q: XF.q, d: XF.d, h: XF.h, s: XF.text }[RM[k] && RM[k].k] != null ? ({ L: XF.L, pct: XF.pct, q: XF.q, d: XF.d, h: XF.h }[RM[k] && RM[k].k] || XF.int) : XF.int);""",
          """  const kind = k => ({ L: XF.L, pct: XF.pct, q: XF.q, d: XF.d, h: XF.h }[RM[k] && RM[k].k] || XF.int);"""))

# 4) hartë WinAnsi: karakteret tipografike në bajtet e sakta
E.append(("""W_REG['—'] = 1000; W_REG['–'] = 556; W_REG['…'] = 1000; W_REG['·'] = 250; W_REG['±'] = 584; W_REG['“'] = 333; W_REG['”'] = 333; W_REG['‘'] = 222; W_REG['’'] = 222; W_REG['€'] = 556;
const W_MAP = { '→': '->', '←': '<-', '≥': '>=', '≤': '<=', '≠': '<>', '±': '+/-', '✓': 'v', '✕': 'x', '∑': 'Sum', '▲': 'M', '▼': 'm', '⚠': '!', '·': '·', '—': '—', '–': '-', '…': '...', '“': '"', '”': '"', '‘': "'", '’': "'", '€': 'EUR', '×': 'x', '⁄': '/', '→': '->' };""",
          """const W_MAP = { '\\u2192': '->', '\\u2190': '<-', '\\u2265': '>=', '\\u2264': '<=', '\\u2260': '<>', '\\u00b1': '\\xb1', '\\u2713': 'v', '\\u2715': 'x', '\\u2211': 'Sum', '\\u25b2': '+', '\\u25bc': '-', '\\u26a0': '!', '\\u00b7': '\\xb7', '\\u2014': '\\u2014'.length ? '\\x97' : '', '\\u2013': '\\x96', '\\u2026': '\\x85', '\\u201c': '\\x93', '\\u201d': '\\x94', '\\u2018': '\\x92', '\\u2019': '\\x91', '\\u20ac': '\\x80', '\\u00d7': 'x', '\\u00a0': ' ' };
'\\u2014\\u2013\\u2026\\u00b7\\u00b1\\u201c\\u201d\\u2018\\u2019\\u20ac'.split('').forEach((c, i) => { W_REG[['\\u2014', '\\u2013', '\\u2026', '\\u00b7', '\\u00b1', '\\u201c', '\\u201d', '\\u2018', '\\u2019', '\\u20ac'][i]] = [1000, 556, 1000, 250, 584, 333, 333, 222, 222, 556][i] });"""))

# 5) rreshtat ndarës: hiq hack-un, vizato vetëm vijën bazë
E.append(("""        L.push(`0.9 0.92 0.94 RG 0.4 w ${(M - 4).toFixed(2)} ${(it.y - 3.5).toFixed(2)} ${(avail + 8).toFixed(2)} m l S`.replace(' m l ', ' m 0 m '));
        L.push(`${(M - 4).toFixed(2)} ${(it.y - 3.5).toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${(it.y - 3.5).toFixed(2)} l S`);""",
          """        L.push(`0.9 0.92 0.94 RG 0.4 w ${(M - 4).toFixed(2)} ${(it.y - 3.5).toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${(it.y - 3.5).toFixed(2)} l S`);"""))
E.append(("""      if (it.k === 'tline') { let x = M; L.push(`0.85 0.88 0.91 RG 0.6 w`); for (let i = 0; i < it.cw.length - 1; i++) { x += it.cw[i]; L.push(`${x.toFixed(2)} ${H - M - 6} m ${x.toFixed(2)} ${it.y + 14} l S`) } L.push(`${(M - 4).toFixed(2)} ${it.y + 2} ${(avail + 8).toFixed(2)} 0.6 re S`); continue }""",
          """      if (it.k === 'tline') { L.push(`0.8 0.84 0.88 RG 0.8 w ${(M - 4).toFixed(2)} ${(it.y + 1.5).toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${(it.y + 1.5).toFixed(2)} l S`); continue }"""))

# 6) emra skedarësh të lexueshëm (pa diakritika të humbura)
E.append(("""function dlBin(name, u8, mime) {""",
          """const TRANSL = { 'ë': 'e', 'ç': 'c', 'Ë': 'E', 'Ç': 'C' };
const fname = s => String(s).split('').map(c => TRANSL[c] || c).join('').replace(/[^\\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'skedar';
function dlBin(name, u8, mime) {"""))
E.append(("""  dlBin(`raporti--${r.id}-${r.cat}.xlsx`,""", """  dlBin(`raporti--${fname(r.title)}.xlsx`,"""))
E.append(("""  dlBin(`raphe-${cat || S.rep.cat}-${list.length}-raporte.xlsx`,""", """  dlBin(`raporte-${cat || S.rep.cat}-${list.length}.xlsx`,"""))
E.append(("""  dlBin(`AutoPilot-114-raporte.xlsx`,""", """  dlBin('AutoPilot-' + REPORTS.length + '-raporte.xlsx',"""))
E.append(("""  dlBin(`raporti--${r.id}.pdf`,""", """  dlBin(`raporti--${fname(r.title)}.pdf`,"""))
E.append(("""  dlBin(title.replace(/[^\\w-]/g, '') + '.pdf', u8, 'application/pdf');""",
          """  dlBin(fname(title) + '.pdf', u8, 'application/pdf');"""))
E.append(("""  dlBin(name.replace(/[^\\w-]/g, '') + '.xlsx',""", """  dlBin(fname(name) + '.xlsx',"""))
E.append(("""  dlBin(`fatura--${String(d.inv_num).replace(/[^\\w-]/g, '-')}.pdf`, u8, 'application/pdf');""",
          """  dlBin(`fatura--${fname(d.inv_num)}.pdf`, u8, 'application/pdf');"""))

# 7) PDF: titulli brenda stream duhet të jetë një bllok i vetëm (tani përdor y të fiksuar) → riparo pozicionin
E.append(("""    if (it.k === 'title') { if (y < H - M - 40) newPage(); cur.push({ k: 'title', y }); y -= 22; continue }""",
          """    if (it.k === 'title') { if (y < H - M - 44) newPage(); cur.push({ k: 'title', y: y - 8 }); y -= 26; continue }"""))
E.append(("""    if (it.k === 'title') { L.push(`BT /F2 13.5 Tf 0.06 0.46 0.43 rg 1 0 0 1 ${M} ${H - M - 6} Tm (${pdfText(o.title)}) Tj ET`); L.push(`BT /F1 8.6 Tf 0.4 0.44 0.5 rg 1 0 0 1 ${M} ${H - M - 19} Tm (${pdfText(o.sub || '')}) Tj ET`); continue }""",
          """    if (it.k === 'title') { L.push(`BT /F2 13.5 Tf 0.06 0.46 0.43 rg 1 0 0 1 ${M} ${it.y} Tm (${pdfText(o.title)}) Tj ET`); L.push(`BT /F1 8.6 Tf 0.4 0.44 0.5 rg 1 0 0 1 ${M} ${it.y - 12} Tm (${pdfText(o.sub || '')}) Tj ET`); continue }"""))

bad = []
for a, b in E:
    if a not in s:
        bad.append(a[:56])
    else:
        s = s.replace(a, b, 1)
open(p, 'w', encoding='utf-8').write(s)
print('fix8 MISS:', bad if bad else 'asnjë', '| aplikuar:', len(E) - len(bad), '/', len(E))
