#!/usr/bin/env python3
"""Vendos në index.html dy modelet zyrtare të faturës fiskale (vetëfaturim DPT + platformë elektronike).

Bën tri gjëra, të gjitha me ankorim të verifikuar (një përputhje ose ndalon):
  1) shton në motorrin PDF blloqet që u duhen këtyre dy formateve: `pdfWrap`, `h1`, `rule`,
     `cols` (kolonë me kornizë, rreshta të mbështjellë dhe një ose dy kode QR brenda), `qrrow`,
     `align` te teksti, `lw` te kv dhe `wrap`+`cwRel` te tabela (qelizat shumë-rreshtore);
  2) inline-on `.build/fiskmodels.js` midis shenjuesve /*<<FISK_MODELS>>*/ … /*>>FISK_MODELS>>*/;
  3) lidh butonat: butonat e modelit te dritare e dokumentit, modeli i paracaktuar + ID-të DPT te
     cilësimet e kanalit fiskal, dhe `waSendDoc` që ra nga 'pdfFiskLocal' te `pdfFiskModel`.

--check   krahason modulin e inline-uar me burimin dhe printon numrat (për radhën e kontrollit)
"""
import io
import os
import sys

ROOT = '/home/user'
APP = os.path.join(ROOT, 'index.html')
MOD = os.path.join(ROOT, '.build', 'fiskmodels.js')
OPEN_M = '/*<<FISK_MODELS>>*/'
CLOSE_M = '/*>>FISK_MODELS>>*/'
MARK = '/*FISKPDF2*/'

s = io.open(APP, encoding='utf-8').read()
mod = io.open(MOD, encoding='utf-8').read().strip()
orig_len = len(s)
ops = []


def sub(old, new, count=1, tag=''):
    global s
    if s.count(new) >= count:   # veprimi bërë tashmë (për `new` që e përmban `old`)
        ops.append('tashmë: ' + (tag or old[:22]))
        return
    n = s.count(old)
    if n != count:
        raise SystemExit('ANCHOR %-28s → %d përputhje (prishej %d)\n   %r' % (tag or old[:28], n, count, old[:110]))
    s = s.replace(old, new, count)
    ops.append(tag or old[:24].replace('\n', ' '))


def has(x):
    return x in s


# ── 1) MOTORRI PDF ────────────────────────────────────────────────────────────────────────────
if not has(MARK):
    sub('function pdfDoc(o) {',
        MARK + '''
function pdfWrap(s0, max, size, bold) {
  const words = String(s0 == null ? '' : s0).split(/\\s+/).filter(w => w.length);
  if (!words.length) return [''];
  const out = []; let cur = '';
  for (let w of words) {
    if (pdfWidth(w, size, bold) > max) {            /* fjalë më e gjerë se kolona → pritet me forcë */
      let piece = '';
      for (const ch of w) { if (piece && pdfWidth(piece + ch, size, bold) > max) { out.push(piece); piece = ch } else piece += ch }
      w = piece;
    }
    const t = cur ? cur + ' ' + w : w;
    if (cur && pdfWidth(t, size, bold) > max) { out.push(cur); cur = w } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
function pdfDoc(o) {''', 1, 'pdfWrap')

    # 1b) tekst/kv/tabelë: kalohen pronat e reja; shtohen llojet e reja të bllokut
    sub("    else if (b.t === 'text') items.push({ k: 'text', s: b.s, size: b.size || size, bold: b.bold, gap: b.gap });",
        "    else if (b.t === 'text') items.push({ k: 'text', s: b.s, size: b.size || size, bold: b.bold, gap: b.gap, align: b.align });", 1, 'text.align')
    sub("    else if (b.t === 'kv') items.push({ k: 'kv', rows: b.rows });",
        "    else if (b.t === 'kv') items.push({ k: 'kv', rows: b.rows, lw: b.lw, boldVal: b.boldVal });", 1, 'kv.lw')
    sub("    else if (b.t === 'table') items.push({ k: 'table', head: b.head, rows: b.rows, numFrom: b.numFrom || 999 });",
        "    else if (b.t === 'table') items.push({ k: 'table', head: b.head, rows: b.rows, numFrom: b.numFrom || 999, wrap: !!b.wrap, cwRel: b.cwRel });", 1, 'table.wrap')
    sub("    else if (b.t === 'qr') items.push({ k: 'qr', payload: b.payload, lines: b.lines || [], box: b.box || 96 });",
        """    else if (b.t === 'qr') items.push({ k: 'qr', payload: b.payload, lines: b.lines || [], box: b.box || 96 });
    else if (b.t === 'h1') items.push({ k: 'h1', s: b.s, size: b.size || 14, bold: b.bold !== false, align: b.align || 'center', gap: b.gap, color: b.color });
    else if (b.t === 'rule') items.push({ k: 'rule', gap: b.gap == null ? 5 : b.gap, w: b.w || 0.8, dark: b.dark });
    else if (b.t === 'cols') items.push({ k: 'cols', cols: b.cols, box: b.box !== false, gap: b.gap, size: b.size || size, pad: b.pad == null ? 7 : b.pad, cwRel: b.cwRel, titleAlign: b.titleAlign || 'left', align: b.align });
    else if (b.t === 'qrrow') items.push({ k: 'qrrow', items: (b.items || []).filter(x => x && x.payload), box: b.box || 84, gap: b.gap == null ? 12 : b.gap, labelSize: b.labelSize || 7.2 });""", 1, 'h1/rule/cols/qrrow')

    # 1c) prep: gjerësi+lartësi për cols/qrrow, rreshta të mbështjellë për tabelat `wrap`
    sub("""  const prep = items.map(it => {
    if (it.k !== 'table') return it;""",
        """  const prep = items.map(it => {
    if (it.k === 'text' && (it.align === 'center' || it.align === 'right')) it = Object.assign({}, it, { tx: it.align === 'center' ? M + (avail - pdfWidth(String(it.s == null ? '' : it.s), it.size, it.bold)) / 2 : W - M - pdfWidth(String(it.s == null ? '' : it.s), it.size, it.bold) });
    if (it.k === 'cols' || it.k === 'qrrow') {
      const list = it.k === 'cols' ? (it.cols || []) : it.items;
      const n = Math.max(1, list.length);
      const rel = (it.k === 'cols' && it.cwRel && it.cwRel.length === n) ? it.cwRel : new Array(n).fill(1);
      const rs = rel.reduce((a, x) => a + x, 0) || 1;
      const gw = it.k === 'cols' ? 8 : (it.gap == null ? 12 : it.gap);
      const span = avail - gw * (n - 1);
      let cs = [];
      if (it.k === 'cols') {
        cs = list.map((c, i) => {
          const w = span * rel[i] / rs, pad = it.pad, inner = Math.max(26, w - pad * 2);
          const lsz = c.size || Math.max(6.9, it.size - 0.4);
          const lines = (c.lines || []).map(x0 => Array.isArray(x0) ? String(x0[0]).replace(/:\\s*$/, '') + ': ' + String(x0[1]) : String(x0));
          const out = [];
          if (c.title) pdfWrap(String(c.title), inner, it.size, true).forEach(s0 => out.push({ s: s0, size: it.size, bold: true }));
          lines.forEach(s1 => pdfWrap(s1, inner, lsz, false).forEach(s2 => out.push({ s: s2, size: lsz, align: c.align })));
          const qrs = (c.qr || []).filter(q0 => q0 && q0.payload);
          const qb = qrs.length ? Math.min(c.qrBox || 78, Math.max(38, (inner - (qrs.length - 1) * 10) / qrs.length)) : 0;
          const hh = out.reduce((a, x) => a + x.size + 3.1, 0) + (qb ? qb + 14 : 0);
          return { w, lines: out, qrs, qrBox: qb, pad, align: c.align, titleAlign: it.titleAlign, h: hh };
        });
      } else {
        const box = Math.min(it.box, Math.max(38, (span) / n));
        cs = list.map((c, i) => ({ w: box, box, payload: c.payload, label: c.label || '', labelSize: it.labelSize, lines: [], qrs: [] }));
      }
      const h = cs.reduce((m0, c0) => Math.max(m0, c0.h || (c0.box ? c0.box + 13 : 0)), 0);
      return Object.assign({}, it, { cs, ch: h + (it.k === 'cols' ? (it.pad || 7) * 2 : 0), gw, vg: it.k === 'cols' ? (it.gap == null ? 9 : it.gap) : 10 });
    }
    if (it.k !== 'table') return it;""", 1, 'prep:cols')

    sub("""    if (t2 > avail) { const sc = avail / t2; w2 = w2.map(x => x * sc) }
    return Object.assign({}, it, { cw: w2, n });""",
        """    if (t2 > avail) { const sc = avail / t2; w2 = w2.map(x => x * sc) }
    if (!it.wrap) return Object.assign({}, it, { cw: w2, n });
    if (it.cwRel && it.cwRel.length === n) { const rs = it.cwRel.reduce((a, x) => a + x, 0) || 1; w2 = it.cwRel.map(x => avail * x / rs) }
    const hl = it.head.map((h0, i) => pdfWrap(String(h0 == null ? '' : h0), Math.max(18, w2[i] - 6), size, true));
    const hMax = hl.reduce((a, x) => Math.max(a, x.length), 1);
    const cells = it.rows.map(r => { const o = []; for (let i = 0; i < n; i++) o.push(pdfWrap(String(r[i] == null ? '' : r[i]), w2[i] - 6, size, false)); return o });
    const rowh = cells.map(cs3 => Math.max(1, cs3.reduce((a, c3) => Math.max(a, c3.length), 1)));
    return Object.assign({}, it, { cw: w2, n, cells, rowh, hl, hH: 7 + hMax * (size + 2.4) });""", 1, 'prep:wrap')

    # 1d) faqësimi: llogaritet gjatësia e re + degët e llojeve të reja
    sub("""    if (it.k === 'text') { if (y < M + 40) newPage(); cur.push({ k: 'text', s: it.s, size: it.size, bold: it.bold, y }); y -= (it.gap || (lh + 1)); continue }
    if (it.k === 'kv') {
      for (const r of it.rows) { if (y < M + 40) newPage(); cur.push({ k: 'kv', r, y }); y -= lh }
      y -= 4; continue;
    }""",
        """    if (it.k === 'text') { if (y < M + 40) newPage(); cur.push({ k: 'text', s: it.s, size: it.size, bold: it.bold, y, tx: it.tx }); y -= (it.gap || (lh + 1)); continue }
    if (it.k === 'h1') { const h0 = it.size + 6; if (y - h0 < M + 40) newPage(); cur.push({ k: 'h1', s: it.s, size: it.size, bold: it.bold, align: it.align, color: it.color, y: y - it.size }); y -= (it.gap == null ? h0 : it.gap); continue }
    if (it.k === 'rule') { if (y - 4 < M + 34) newPage(); cur.push({ k: 'rule', y: y - 3, w: it.w, dark: it.dark }); y -= (it.gap + 4); continue }
    if (it.k === 'cols' || it.k === 'qrrow') { const need = it.ch + 4; if (y - need < M + 34) newPage(); cur.push({ k: it.k, cs: it.cs, ch: it.ch, gw: it.gw, box: it.box, y: y - 3 }); y -= (need + it.vg); continue }
    if (it.k === 'kv') {
      for (const r of it.rows) { if (y < M + 40) newPage(); cur.push({ k: 'kv', r, y, lw: it.lw, boldVal: it.boldVal }); y -= lh }
      y -= 4; continue;
    }""", 1, 'paginate:new')

    sub("""    for (const r of it.rows) {
      if (y - rowsH < M + 26) { cur.push({ k: 'tline', cw: it.cw, y: y + 2, last: true }); newPage(); y = H - M - 6; cur.push({ k: 'thead', head: it.head, cw: it.cw, numFrom: it.numFrom, y: y - 14 }); y -= perHead }
      cur.push({ k: 'trow', r, cw: it.cw, numFrom: it.numFrom, y, z: (cur.filter(x => x.k === 'trow').length % 2) === 1 }); y -= rowsH;
    }""",
        """    for (let ri = 0; ri < it.rows.length; ri++) {
      const rh = it.cells ? it.rowh[ri] * (size + 2.4) : rowsH;
      if (y - rh < M + 26) { cur.push({ k: 'tline', cw: it.cw, y: y + 2, last: true }); newPage(); y = H - M - 6; cur.push({ k: 'thead', head: it.head, cw: it.cw, numFrom: it.numFrom, y: y - 14 }); y -= perHead }
      const zi = (cur.filter(x => x.k === 'trow' || x.k === 'trow2').length % 2) === 1;
      if (it.cells) cur.push({ k: 'trow2', cells: it.cells[ri], cw: it.cw, numFrom: it.numFrom, y, h: rh, z: zi });
      else cur.push({ k: 'trow', r: it.rows[ri], cw: it.cw, numFrom: it.numFrom, y, z: zi });
      y -= rh;
    }""", 1, 'paginate:rows')

    # 1e) vizatimi: teksti i ankoruar, kv me gjerësi etikete, trow2 + blloqet e reja
    sub("      if (it.k === 'text') { L.push(`BT /${it.bold ? 'F2' : 'F1'} ${it.size} Tf 0.1 0.12 0.15 rg 1 0 0 1 ${M} ${it.y} Tm (${pdfText(it.s)}) Tj ET`); continue }",
        "      if (it.k === 'text') { L.push(`BT /${it.bold ? 'F2' : 'F1'} ${it.size} Tf 0.1 0.12 0.15 rg 1 0 0 1 ${(it.tx == null ? M : it.tx.toFixed(2))} ${it.y} Tm (${pdfText(it.s)}) Tj ET`); continue }\n      if (it.k === 'h1') { const wd = pdfWidth(it.s, it.size, it.bold), x0 = it.align === 'left' ? M : it.align === 'right' ? W - M - wd : M + (avail - wd) / 2; L.push(`BT /${it.bold ? 'F2' : 'F1'} ${it.size} Tf ${it.color || '0.07 0.09 0.12'} rg 1 0 0 1 ${x0.toFixed(2)} ${it.y} Tm (${pdfText(it.s)}) Tj ET`); continue }\n      if (it.k === 'rule') { L.push(`${it.dark ? '0.3 0.34 0.4' : '0.7 0.74 0.79'} RG ${it.w} w ${(M - 4).toFixed(2)} ${it.y.toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${it.y.toFixed(2)} l S`); continue }", 1, 'draw:text/h1/rule')
    sub("        L.push(`BT /F1 ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${M + 92} ${it.y} Tm (${pdfText(v)}) Tj ET`); continue;",
        "        L.push(`BT /${it.boldVal ? 'F2' : 'F1'} ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${(M + (it.lw == null ? 92 : it.lw)).toFixed(2)} ${it.y} Tm (${pdfText(v)}) Tj ET`); continue;", 1, 'draw:kv')
    sub("      if (it.k === 'thead') {",
        """      if (it.k === 'cols' || it.k === 'qrrow') {
        let x = M;
        const top = it.y + 3;
        it.cs.forEach((c) => {
          if (it.k === 'qrrow') {
            const q = qrEncode(String(c.payload || ' '), { ecc: 'M' });
            L.push('1 1 1 rg ' + (x - 2).toFixed(2) + ' ' + (top - it.ch - 2).toFixed(2) + ' ' + (c.box + 4).toFixed(2) + ' ' + (c.box + 4).toFixed(2) + ' re f');
            L.push('0 0 0 rg');
            const ms = c.box / (q.size + 8), ww = (ms + 0.12).toFixed(3);
            for (let my = 0; my < q.size; my++) for (let mx = 0; mx < q.size; mx++) if (q.rows[my][mx]) L.push(`${(x + 4 * ms + mx * ms).toFixed(2)} ${(top - 2 - 4 * ms - (my + 1) * ms).toFixed(2)} ${ww} ${ww} re f`);
            if (c.label) { const lw3 = pdfWidth(c.label, c.labelSize, false); L.push(`BT /F1 ${c.labelSize} Tf 0.1 0.12 0.15 rg 1 0 0 1 ${(x + (c.box - lw3) / 2).toFixed(2)} ${(top - it.ch - 10).toFixed(2)} Tm (${pdfText(c.label)}) Tj ET`) }
            x += c.w + it.gw; return;
          }
          const w = c.w, h = it.ch, pad = c.pad;
          if (it.box !== false && c.lines.length + c.qrs.length) { L.push(`1 1 1 rg ${x.toFixed(2)} ${(top - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`, `0.62 0.68 0.73 RG 0.8 w ${x.toFixed(2)} ${(top - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`) }
          let yy = top - pad - (c.lines.length ? c.lines[0].size : 0);
          c.lines.forEach(ln => {
            const tx = ln.align === 'right' ? x + w - pad - pdfWidth(ln.s, ln.size, ln.bold) : x + pad;
            L.push(`BT /${ln.bold ? 'F2' : 'F1'} ${ln.size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${tx.toFixed(2)} ${yy.toFixed(2)} Tm (${pdfText(ln.s)}) Tj ET`);
            yy -= (ln.size + 3.1);
          });
          if (c.qrs.length) {
            const qb = c.qrBox, tot = c.qrs.length * qb + (c.qrs.length - 1) * 10;
            let qx = x + Math.max(pad, (w - tot) / 2);
            c.qrs.forEach(qp => {
              const mod = qrEncode(qp.payload, { ecc: 'M' }), ms = qb / (mod.size + 8), ww = (ms + 0.12).toFixed(3);
              L.push(`1 1 1 rg ${(qx - 2).toFixed(2)} ${(yy - qb).toFixed(2)} ${(qb + 4).toFixed(2)} ${(qb + 4).toFixed(2)} re f`, '0 0 0 rg');
              for (let my = 0; my < mod.size; my++) for (let mx = 0; mx < mod.size; mx++) if (mod.rows[my][mx]) L.push(`${(qx + 4 * ms + mx * ms).toFixed(2)} ${(yy - 4 * ms - (my + 1) * ms).toFixed(2)} ${ww} ${ww} re f`);
              if (qp.label) { const lw4 = pdfWidth(qp.label, 7.2, false); L.push(`BT /F1 7.2 Tf 0.1 0.12 0.15 rg 1 0 0 1 ${(qx + (qb - lw4) / 2).toFixed(2)} ${(yy - qb - 10).toFixed(2)} Tm (${pdfText(qp.label)}) Tj ET`) }
              qx += qb + 10;
            });
          }
          x += w + it.gw;
        });
        continue;
      }
      if (it.k === 'trow2') {
        const rowlh = size + 2.4, bot = it.y - it.h + rowlh - 3.5, top = it.y + lh - 3.5, band = top - bot;
        if (it.z) L.push(`0.965 0.975 0.98 rg ${M - 4} ${(bot + 1).toFixed(2)} ${avail + 8} ${(band - 1).toFixed(2)} re f`);
        let x = M;
        for (let i = 0; i < it.cw.length; i++) {
          const num = i >= it.numFrom, ls = it.cells[i] || [];
          ls.forEach((ln, li) => {
            const yy = it.y - li * rowlh;
            const tx = num ? x + it.cw[i] - 3 - pdfWidth(ln, size, false) : x + 3;
            L.push(`BT /F1 ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${tx.toFixed(2)} ${yy.toFixed(2)} Tm (${pdfText(ln)}) Tj ET`)
          });
          x += it.cw[i];
        }
        L.push(`0.9 0.92 0.94 RG 0.4 w ${(M - 4).toFixed(2)} ${bot.toFixed(2)} m ${(M - 4 + avail + 8).toFixed(2)} ${bot.toFixed(2)} l S`);
        continue;
      }
      if (it.k === 'thead') {""", 1, 'draw:cols/trow2')
    sub("    const perHead = 22, rowsH = lh;",
        "    const headUp = it.hH ? Math.max(0, it.hH - 16) : 0, perHead = it.hH ? Math.max(27, it.hH + 5) + headUp : 28, rowsH = lh;", 1, 'thead:perHead')
    sub("cur.push({ k: 'thead', head: it.head, cw: it.cw, numFrom: it.numFrom, y: y - 14 });",
        "cur.push({ k: 'thead', head: it.head, cw: it.cw, numFrom: it.numFrom, hl: it.hl, hH: it.hH, y: y - 14 - headUp });", 2, 'thead:push')
    sub("""      if (it.k === 'thead') {
        L.push(`0.06 0.46 0.43 rg ${M - 4} ${it.y - 4} ${avail + 8} 15 re f`);
        let x = M;
        it.head.forEach((c, i) => {
          const w = it.cw[i]; const txt = pdfFit(String(c), w - 6, size, true);
          const right = i >= it.numFrom;
          const tx = right ? x + w - 3 - pdfWidth(txt, size, true) : x + 3;
          L.push(`BT /F2 ${size} Tf 1 1 1 rg 1 0 0 1 ${tx.toFixed(2)} ${it.y} Tm (${pdfText(txt)}) Tj ET`); x += w;
        }); continue;
      }""",
        """      if (it.k === 'thead') {
        L.push(`0.06 0.46 0.43 rg ${M - 4} ${(it.y - 4).toFixed(2)} ${avail + 8} ${(it.hl ? it.hH : 15)} re f`);
        let x = M;
        it.head.forEach((c, i) => {
          const w = it.cw[i];
          const ls = it.hl ? (it.hl[i] || [String(c)]) : [String(c)];
          const right = i >= it.numFrom;
          ls.forEach((ln, li) => {
            const txt = pdfFit(String(ln), w - 6, size, true);
            const yy = it.y + (ls.length - 1 - li) * (size + 2.4);
            const tx = right ? x + w - 3 - pdfWidth(txt, size, true) : x + 3;
            L.push(`BT /F2 ${size} Tf 1 1 1 rg 1 0 0 1 ${tx.toFixed(2)} ${yy.toFixed(2)} Tm (${pdfText(txt)}) Tj ET`)
          });
          x += w;
        }); continue;
      }""", 1, 'thead:wrap')
    ops.append('motorri PDF: ' + ('patchuar' if MARK in s else 'tashmë'))
# ── 1e) MOTORRI: `page` (ndarim i detyruar faqesh), `kv` me vlera dhe etiketa të mbështjellë-
#        një rreshta, footer me shumë rreshta, ndreqja e tezës WinAnsi për thonjëzat.
#        Duhen për modelin e platformës: 5 faqe si mostra + "Shuma bazë" + blloqet DPT/AKSHI.
sub("    else if (b.t === 'qrrow') items.push({ k: 'qrrow', items: (b.items || []).filter(x => x && x.payload), box: b.box || 84, gap: b.gap == null ? 12 : b.gap, labelSize: b.labelSize || 7.2 });",
    """    else if (b.t === 'qrrow') items.push({ k: 'qrrow', items: (b.items || []).filter(x => x && x.payload), box: b.box || 84, gap: b.gap == null ? 12 : b.gap, labelSize: b.labelSize || 7.2 });
    else if (b.t === 'page') items.push({ k: 'page' });""", 1, 'motorri:page')

sub("""    if (it.k !== 'table') return it;""",
    """    if (it.k === 'kv') {
      const lwk = it.lw == null ? 92 : it.lw, vw = Math.max(60, avail - lwk - 4), wk = Math.max(40, lwk - 6);
      return Object.assign({}, it, { rows2: it.rows.map(rr => { const ls = pdfWrap(rr[1], vw, size, !!it.boldVal), lsk = pdfWrap(rr[0], wk, size, true); return { r: rr, ls, lsk, n: Math.max(1, ls.length, lsk.length) } }) });
    }
    if (it.k !== 'table') return it;""", 1, 'motorri:kv-wrap')

sub("""    if (it.k === 'kv') {
      for (const r of it.rows) { if (y < M + 40) newPage(); cur.push({ k: 'kv', r, y, lw: it.lw, boldVal: it.boldVal }); y -= lh }
      y -= 4; continue;
    }""",
    """    if (it.k === 'page') { if (cur.length) newPage(); continue }
    if (it.k === 'kv') {
      for (const r of (it.rows2 || it.rows.map(x => ({ r: x, ls: [String(x[1] == null ? '' : x[1])], lsk: [String(x[0] == null ? '' : x[0])], n: 1 })))) {
        const need = r.n * lh; if (y - need < M + 40) newPage(); cur.push({ k: 'kv', r: r.r, ls: r.ls, lsk: r.lsk, y, lw: it.lw, boldVal: it.boldVal }); y -= need }
      y -= 4; continue;
    }""", 1, 'motorri:kv-paginate')

sub("""      if (it.k === 'kv') {
        const k = String(it.r[0] == null ? '' : it.r[0]), v = String(it.r[1] == null ? '' : it.r[1]);
        L.push(`BT /F2 ${size} Tf 0.28 0.32 0.38 rg 1 0 0 1 ${M} ${it.y} Tm (${pdfText(k)}) Tj ET`);
        L.push(`BT /${it.boldVal ? 'F2' : 'F1'} ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${(M + (it.lw == null ? 92 : it.lw)).toFixed(2)} ${it.y} Tm (${pdfText(v)}) Tj ET`); continue;
      }""",
    """      if (it.k === 'kv') {
        const lskv = (it.lsk && it.lsk.length) ? it.lsk : [String(it.r[0] == null ? '' : it.r[0])];
        const lsv = (it.ls && it.ls.length) ? it.ls : [String(it.r[1] == null ? '' : it.r[1])];
        lskv.forEach((ln, li) => L.push(`BT /F2 ${size} Tf 0.28 0.32 0.38 rg 1 0 0 1 ${M} ${(it.y - li * lh).toFixed(2)} Tm (${pdfText(ln)}) Tj ET`));
        lsv.forEach((ln, li) => L.push(`BT /${it.boldVal ? 'F2' : 'F1'} ${size} Tf 0.08 0.1 0.13 rg 1 0 0 1 ${(M + (it.lw == null ? 92 : it.lw)).toFixed(2)} ${(it.y - li * lh).toFixed(2)} Tm (${pdfText(ln)}) Tj ET`));
      }""", 1, 'motorri:kv-draw')

# renditja e bllokut të footer-it: rreshti i parë duhet të jetë sipër (si te mostra)
_ord = "${(M - 1 - (fls.length - 1 - fi) * 8.4).toFixed(2)}"
if s.count(_ord) == 1:
    s = s.replace(_ord, "${(M - 1 - fi * 8.4).toFixed(2)}")
    ops.append('motorri:footer-order')

sub("""    const foot = `${o.footer || 'AutoPilot Faturash'} · faqja ${pi + 1}/${pages.length}`;
    L.push(`BT /F1 7.6 Tf 0.45 0.5 0.56 rg 1 0 0 1 ${M} ${M - 6} Tm (${pdfText(foot)}) Tj ET`);""",
    """    const fls = (Array.isArray(o.footer) ? o.footer.slice() : [o.footer || 'AutoPilot Faturash']).map(x => String(x));
    fls[fls.length - 1] += ` · faqja ${pi + 1}/${pages.length}`;
    fls.forEach((fl, fi) => L.push(`BT /F1 7.4 Tf 0.45 0.5 0.56 rg 1 0 0 1 ${M} ${(M - 1 - fi * 8.4).toFixed(2)} Tm (${pdfText(pdfFit(fl, avail, 7.4, false))}) Tj ET`));""", 1, 'motorri:footer-lines')

# tezën WinAnsi: 0x91 = ‘ dhe 0x92 = ’ (ishin të shkëmbyera → thonjëzat printoheshin përmbys)
sub("'\\u2018': '\\x92', '\\u2019': '\\x91'", "'\\u2018': '\\x91', '\\u2019': '\\x92'", 1, 'motorri:WinAnsi-peq')


# ── 2) MODULI ────────────────────────────────────────────────────────────────────────────────
if OPEN_M in s and CLOSE_M in s:
    a = s.index(OPEN_M)
    b = s.index(CLOSE_M)
    cur = s[a + len(OPEN_M):b].strip()
    if cur != mod:
        s = s[:a + len(OPEN_M)] + '\n' + mod + '\n' + s[b:]
        ops.append('moduli: u rifreskua')
    else:
        ops.append('moduli: 1:1 me burimin')
else:
    anchor = "/* --- veprimi i butonit 📲: merr dokumentin nga easyPos, përndryshe e gjeneron sipas standardit --- */"
    sub(anchor, OPEN_M + '\n' + mod + '\n' + CLOSE_M + '\n' + anchor, 1, 'moduli:vendos')

# ── 3) LIDHJET ME UI-n ───────────────────────────────────────────────────────────────────────
sub("      else { bytes = pdfFiskLocal(d); mime = 'application/pdf'; name = fiskFileName(d, 'pdf'); from = note ? 'paraqitje vendase (' + x.err + ')' : 'paraqitje vendase sipas Udhëzimit 16/2020' }",
    "      else { bytes = pdfFiskModel(d); mime = 'application/pdf'; name = fiskFileName(d, 'pdf'); from = note ? 'paraqitje vendase (' + x.err + ')' : 'paraqitje vendase · modeli ' + fiskModelLabel(fiskModelFor(d)) }", 1, 'waSendDoc')

sub("""      <label class="fl"><span>Formati i dokumentit</span><select onchange="fiskSet('pdfType',this.value)" style="padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px">${FISK_TYPES.map(t=>`<option value="${t[0]}" ${fiskCfg().pdfType===t[0]?'selected':''}>${esc(t[1])}</option>`).join('')}</select></label>""",
    """      <label class="fl"><span>Formati i dokumentit</span><select onchange="fiskSet('pdfType',this.value)" style="padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px">${FISK_TYPES.map(t=>`<option value="${t[0]}" ${fiskCfg().pdfType===t[0]?'selected':''}>${esc(t[1])}</option>`).join('')}</select></label>
      <label class="fl"><span>Modeli zyrtar i faturës</span><select onchange="fiskModelSet(this.value)" style="padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px">${FISK_MODELS.map(t=>`<option value="${t[0]}" ${fiskModelFor(null)===t[0]?'selected':''}>${esc(t[1])}</option>`).join('')}</select></label>
      ${['business','operator','bank','swift'].map(k=>`<label class="fl"><span>${FISK_ID_LABELS[k]}</span><input value="${esc(fiskIds(FISK_SET_CO())[k]||'')}" placeholder="${esc(FISK_ID_PH[k])}" onchange="fiskIdSet(FISK_SET_CO(),'${k}',this.value)" style="min-width:150px;padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px;font-family:var(--mono,monospace)"></label>`).join('')}""", 1, 'cilësimet:select')

sub("""    <div class="mini muted" style="margin-top:8px\">Kërkesa: <span class="mono">POST {base}/fiscalisation-service/v1/invoice/pdf</span>""",
    """    <div class="mini muted" style="margin-top:8px">Fatura tatimore (shitje DHE blerje) printohet gjithmonë me njërën nga dy formatet zyrtare: <span class="mono">vetëfaturim DPT</span> — kreu i qendërzuar, dy QR (pagesa + fiskalizim), blloku SHITËSI/BLERËSI/pagesa, tabela 8-shtyllëshe, PA TVSH/TVSH/TOTALI PER TU PAGUAR/TOTALI ALL, Kodi TVSH-së, Shënimet, nënshkrimet; ose <span class="mono">platforma elektronike</span> — EN 16931 me kodin e llojit (388/381/383), INFORMACIONE TË FATURËS, ARTIKUJT 11-shtyllësh, SHPËRNDARJA E TVSH-SË, INFORMACIONI I PAGESËS dhe kokëhilën DPT/AKSHI. Të dyja lexohen vetëm nga dokumenti: NSLF = <span class="mono">iic</span>, NIVF = <span class="mono">fic</span>, asnjë numër nuk ri-llogaritet. Butonat janë te dritarja e dokumentit.</div>
    <div class="mini muted" style="margin-top:8px">Kërkesa: <span class="mono">POST {base}/fiscalisation-service/v1/invoice/pdf</span>""", 1, 'cilësimet:shpjegim')

# (hiqet) showDoc:butonat — zëvendësohet me showDoc:fleta më poshtë, një buton i vetëm

# ── §15b · print i pastër: butonat e dokumentit hapin FLETËN e modelit (jo pamjen e app-it) ──
sub("""    + `<button class="icob" title="Printo" onclick="showDoc('${d.id}');printNow('modal')">🖨</button>`""",
    """    + `<button class="icob" title="Printo faturën sipas modelit (faqe A4 pa menu, pa butona)" onclick="fiskPrint('${d.id}')">🖨</button>`""",
    1, 'print:filiza')

# (hiqet) print:modal-selfcare/efature — modali ka një buton të vetëm (showDoc:fleta)

# ── §15c · modal i qetë: NJË buton veprimi për faturën, të tjerat në «Më shumë» ──
# Rajoni zëvendësohet i tërë (idempotent): funksionon si me kodin e vjetër (12 butona,
# dyfishim modeli) ashtu me këtë. Asnjë veprim s'humbet — shkojnë te dropdown-i.
_NEWFOOT = """  <div class="flex dof" style="margin-top:14px;justify-content:flex-end">
    <button class="btn sm primary" title="Hap fletën A4 të modelit zyrtar — print i pastër (pa butona); PDF i së njëjtës fletë dhe ndërrimi i modelit janë aty" onclick="fiskPrint('${d.id}')">🖨 Fatura · print / PDF</button>
    <a class="btn sm" target="_blank" rel="noopener" href="${waHref(d)}" onclick="waMark('${d.id}','${waEsc(d.counterparty.name)}')">📲 Dërgo në WhatsApp</a>${(S.waSent||{})[d.id]?`<span class="mini muted">hapur ${S.waSent[d.id]}</span>`:''}
    <button class="btn sm ghost" title="Ndrysho vlerat e dokumentit" onclick="openManual('${d.id}')">✎ Redakto</button>
    ${d.status==='review'?`<button class="btn danger" onclick="decide('${d.id}','rejected')">Refuzo</button><button class="btn sm primary" onclick="decide('${d.id}','posted')">✓ Konfirmo &amp; regjistro</button>`:''}
    <details class="more"><summary title="Veprime të rralla">⋯ Më shumë</summary><div class="more-pop">
      ${d.status==='posted'&&!d.corr_of?`<button class="btn sm" title="DPT: fatura duhet të jetë fiskalizuar para korrigjimit" onclick="corrDoc('${d.id}','nk')">↩ Notë Krediti</button><button class="btn sm" onclick="corrDoc('${d.id}','nd')">↪ Notë Debiti</button>`:''}
      ${d.kind==='sale'&&!d.paid?`<button class="btn sm" title="terminali s ktheu përgjigje" onclick="payUnknown('${d.id}')">? Pagesë e panjohur</button>`:''}
      ${d.pay_state==='unknown'?`<button class="btn sm" title="terminali konfirmoi pagesën" onclick="payKnown('${d.id}')">✓ Konfirmo nga terminali</button>`:''}
      <button class="btn sm" title="Shkarko PDF-në e fletës zyrtare pa e hapur në ekran" onclick="fiskPdf('${d.id}')">⬇ PDF i modelit</button>
      <button class="btn sm" title="Paraqitja e brendshme e dokumentit (jo formulari zyrtar i DPT-së)" onclick="pdfInvoice('${d.id}')">📄 Fatura si PDF</button>
      <button class="btn sm" title="Kopjo linkun e këtij dokumenti (hap faturën me nyjën #doc=ID)" onclick="copyDocLink('${d.id}')">🔗 Kopjo linkun</button>
      <button class="btn sm" title="Printo vetë dritaren e dokumentit, jo fletën zyrtare A4" onclick="printNow('modal')">🖨 Printo pamjen</button>
    </div></details>
    <button class="btn" onclick="closeModal()">Mbyll</button></div>"""
_OLD_A = '  <div class="flex" style="margin-top:14px;justify-content:flex-end">'
_NEW_A = '  <div class="flex dof" style="margin-top:14px;justify-content:flex-end">'
_END = 'Mbyll</button></div>'
_sd = s.find('function showDoc(id){')
if _sd < 0:
    ops.append('SHOWDOC: funksioni showDoc s’u gjet — Ndreqse')
_sd_end = s.find('\nfunction ', _sd + 10) if _sd >= 0 else -1
_i = -1
if _sd >= 0:
    for _anc in (_OLD_A, _NEW_A):
        _k = s.find(_anc, _sd, _sd_end if _sd_end > 0 else None)
        if _k >= 0:
            _i = _k
            break
if _i >= 0:
    _j = s.find(_END, _i)
    if _j > _i:
        _j += len(_END)
        if s[_i:_j] != _NEWFOOT:
            s = s[:_i] + _NEWFOOT + s[_j:]
            ops.append('showDoc:fleta')
        else:
            ops.append('tashmë: showDoc:fleta')
    else:
        ops.append('SHOWDOC: fundi i rajonit s’u gjet — Ndreqse')
else:
    ops.append('SHOWDOC: fillimi i raferit s’u gjet — Ndreqse')

sub("    body.print-mode .card{border:none;box-shadow:none;padding:0;margin:0 0 10px}",
    "    body.print-mode .card{border:none;box-shadow:none;padding:0;margin:0 0 10px}\n"
    "    body.print-mode .icob,body.print-mode .btn,body.print-mode .nina-mini,body.print-mode .nina-quick,\n"
    "    body.print-mode .actions,body.print-mode .modal .noprint{display:none!important}", 1, 'print:pa-butona')

# ── SCRIM i shkronjave që nuk i ka WinAnsi (²³ nga emërtimet e mallit) ──
if "'\\u00b2': '2'" not in s:
    sub("const W_MAP = { '\\u2192': '->'", "const W_MAP = { '\\u00b2': '2', '\\u00b3': '3', '\\u00d7': 'x', '\\u2022': '-', '\\u2192': '->'", 1, 'W_MAP:²³')

# Ctrl+P i drejtpërdrejtë (pa butonin e printimit) s'duhet të sjellë butona në letër
_REDUNDANT = "    .icob,.nina-mini,.nina-quick,.nina-chips,.nina-bar,.nina-fab,.nina-panel,#sbGate,.doclink{visibility:visible}\n"
if _REDUNDANT in s:                     # pastron versionin e ndërmjetëm të këtij patch-i
    s = s.replace(_REDUNDANT, "", 1)
sub("    body.print-mode .actions,body.print-mode .modal .noprint{display:none!important}",
    "    body.print-mode .actions,body.print-mode .modal .noprint{display:none!important}\n"
    "    .icob,.nina-mini,.nina-quick,.nina-bar,.nina-fab,.nina-panel,.actions,.noprint,#sbGate{display:none!important}",
    1, 'print:ctrl-p')

sub("    .icob,.nina-mini,.nina-quick,.nina-bar,.nina-fab,.nina-panel,.actions,.noprint,#sbGate{display:none!important}",
    "    .icob,.nina-mini,.nina-quick,.nina-bar,.nina-fab,.nina-panel,.actions,.noprint,#sbGate{display:none!important}\n"
    "    button,select,input[type=file]{display:none!important} @page{margin:12mm}", 1, 'print:pa-kontrolle')

SENTINELS = ['function pdfWrap',
             '<div class="flex dof" style="margin-top:14px;justify-content:flex-end">',
             '⋯ Më shumë', '🖨 Fatura · print / PDF', 'const FISK_UI_CSS', '.fp-sw button.on',
             'function fiskModelShort(m)', "FISK_MODEL_SHORT = { selfcare: 'Vetëfaturim DPT'",
             '.more .more-pop{position:absolute;right:0;bottom:calc(100% + 6px);z-index:30;width:max-content',
             '<span class="fp-sw" title="Modeli zyrtar">',
             'function fiskDocInModal()', '/*FISKPDF2*/', '<span>Modeli zyrtar i faturës</span>',
                          'printohet gjithmonë me njërën nga dy formatet zyrtare', 'bytes = pdfFiskModel(d)',
             "it.k === 'trow2'", 'pdfWrap(s0, max, size, bold)', "const gw = it.k === 'cols' ? 8",
             "it.hl ? (it.hl[i] || [String(c)])", "sect('INFORMACIONE T\u00cb FATUR\u00cbS')",
             "if (it.k === 'page') { if (cur.length) newPage(); continue }", "rows2: it.rows.map",
             "const FISK_PAGE_FOOT = [", "lsv.forEach", "fiskDateSq(pay.deadline)", "const FISK_SPEC_HDR =",
             'function fiskPrintHtml(d, model)', 'const FISK_PRINT_CSS',
             'function fiskRender(id, model) {', 'function fiskDocInModal()',
           "window.addEventListener('beforeprint'", "window.addEventListener('afterprint'",
           'body.fp-on>*:not(#fiskPrint){display:none!important}',
             'body.fp-on #fiskPrint, #fiskPrint{display:block!important;position:static!important;',
             'Printo faturën sipas modelit', 'body.print-mode .icob,body.print-mode .btn',
             'button,select,input[type=file]{display:none!important} @page{margin:12mm}',
             '.icob,.nina-mini,.nina-quick,.nina-bar,.nina-fab,.nina-panel,.actions,.noprint,#sbGate{display:none!important}']

if '--check' in sys.argv:
    s2 = io.open(APP, encoding='utf-8').read()
    bad = [x for x in SENTINELS if s2.count(x) != 1]
    if bad:
        raise SystemExit('--check: shenjues me numër të prishur: ' + ', '.join('%s=%d' % (x[:22], s2.count(x)) for x in bad))
    if OPEN_M in s2 and CLOSE_M in s2:
        a, b = s2.index(OPEN_M) + len(OPEN_M), s2.index(CLOSE_M)
        if s2[a:b].strip() != mod:
            raise SystemExit('--check: moduli i inline-uar ≠ .build/fiskmodels.js → xhiro instaluesin pa --check')
    else:
        raise SystemExit('--check: shenjuesit e modulit mungojnë')
    print('  instaluesi §12/§15: --check OK · %d shenjues nga 1 herë · moduli 1:1 me burimin (%d kark)'
          % (len(SENTINELS), len(mod)))
    raise SystemExit(0)

io.open(APP, 'w', encoding='utf-8').write(s)
print('index.html: %d → %d kark (+%d)' % (orig_len, len(s), len(s) - orig_len))
for o in ops:
    print('  · ' + o)
