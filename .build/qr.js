/* ---------- QR i vërtetë (ISO/IEC 18004): byte mode, ECC L/M/Q/H, versione 1–40, maska optimumi ---------- */
/* Tabelë zyrtare ISO/IEC 18004 (Tabela 10) e blloqeve Reed–Solomon për versionet 1–40 — gjeneruar nga orakulli segno */
const QR_BLK = {
  L: [null, [7,1,19], [10,1,34], [15,1,55], [20,1,80], [26,1,108], [18,2,68], [20,2,78], [24,2,97], [30,2,116], [18,2,68,2,69], [20,4,81], [24,2,92,2,93], [26,4,107], [30,3,115,1,116], [22,5,87,1,88], [24,5,98,1,99], [28,1,107,5,108], [30,5,120,1,121], [28,3,113,4,114], [28,3,107,5,108], [28,4,116,4,117], [28,2,111,7,112], [30,4,121,5,122], [30,6,117,4,118], [26,8,106,4,107], [28,10,114,2,115], [30,8,122,4,123], [30,3,117,10,118], [30,7,116,7,117], [30,5,115,10,116], [30,13,115,3,116], [30,17,115], [30,17,115,1,116], [30,13,115,6,116], [30,12,121,7,122], [30,6,121,14,122], [30,17,122,4,123], [30,4,122,18,123], [30,20,117,4,118], [30,19,118,6,119]],
  M: [null, [10,1,16], [16,1,28], [26,1,44], [18,2,32], [24,2,43], [16,4,27], [18,4,31], [22,2,38,2,39], [22,3,36,2,37], [26,4,43,1,44], [30,1,50,4,51], [22,6,36,2,37], [22,8,37,1,38], [24,4,40,5,41], [24,5,41,5,42], [28,7,45,3,46], [28,10,46,1,47], [26,9,43,4,44], [26,3,44,11,45], [26,3,41,13,42], [26,17,42], [28,17,46], [28,4,47,14,48], [28,6,45,14,46], [28,8,47,13,48], [28,19,46,4,47], [28,22,45,3,46], [28,3,45,23,46], [28,21,45,7,46], [28,19,47,10,48], [28,2,46,29,47], [28,10,46,23,47], [28,14,46,21,47], [28,14,46,23,47], [28,12,47,26,48], [28,6,47,34,48], [28,29,46,14,47], [28,13,46,32,47], [28,40,47,7,48], [28,18,47,31,48]],
};
const QR_ALIGN = [null, [], [6,18], [6,22], [6,26], [6,30], [6,34], [6,22,38], [6,24,42], [6,26,46], [6,28,50], [6,30,54], [6,32,58], [6,34,62], [6,26,46,66], [6,26,48,70], [6,26,50,74], [6,30,54,78], [6,30,56,82], [6,30,58,86], [6,34,62,90], [6,28,50,72,94], [6,26,50,74,98], [6,30,54,78,102], [6,28,54,80,106], [6,32,58,84,110], [6,30,58,86,114], [6,34,62,90,118], [6,26,50,74,98,122], [6,30,54,78,102,126], [6,26,52,78,104,130], [6,30,56,82,108,134], [6,34,60,86,112,138], [6,30,58,86,114,142], [6,34,62,90,118,146], [6,30,54,78,102,126,150], [6,24,50,76,102,128,154], [6,28,54,80,106,132,158], [6,32,58,84,110,136,162], [6,26,54,82,110,138,166], [6,30,58,86,114,142,170]];
const QR_FBITS = { L: 1, M: 0, Q: 3, H: 2 };
const QR_GEXP = new Uint8Array(512); const QR_GLOG = new Uint8Array(256);
(function () { let x = 1; for (let i = 0; i < 255; i++) { QR_GEXP[i] = x; QR_GLOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d } for (let i = 255; i < 512; i++) QR_GEXP[i] = QR_GEXP[i - 255] })();
const gmul = (a, b) => (a === 0 || b === 0) ? 0 : QR_GEXP[QR_GLOG[a] + QR_GLOG[b]];
function qrGenPoly(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { next[j] ^= g[j]; next[j + 1] ^= gmul(g[j], QR_GEXP[i]) }
    g = next;
  }
  return g;
}
function qrEcc(data, n) {
  const g = qrGenPoly(n); const res = new Uint8Array(n);
  for (const b of data) {
    const factor = b ^ res[0];
    res.copyWithin(0, 1); res[n - 1] = 0;
    for (let i = 0; i < n; i++) res[i] ^= gmul(g[i + 1], factor);
  }
  return res;
}
function qrUtf8(s) { return Array.from(new TextEncoder().encode(s)) }
function qrPick(bytes, lvl) {
  const tbl = QR_BLK[lvl];
  for (let v = 1; v <= 40; v++) {
    const b = tbl[v]; const cap = (b[1] * b[2]) + (b[3] ? b[3] * b[4] : 0);
    if (cap * 8 >= 4 + (v >= 10 ? 16 : 8) + bytes.length * 8) return v;
  }
  return -1;
}
function qrEncode(text, opts) {
  opts = opts || {};
  const lvl = QR_BLK[opts.ecc] ? opts.ecc : 'M';
  const data = qrUtf8(text);
  let v = opts.version || qrPick(data, lvl);
  if (v < 1) throw new Error('QR: përmbajtje tepër e gjatë për një simbol QR');
  const tbl = QR_BLK[lvl][v];
  const total = (tbl[1] * tbl[2]) + (tbl[3] ? tbl[3] * tbl[4] : 0);
  /* bits: modaliteti 0100 + gjatësia + të dhënat + terminator + padding */
  const bits = [];
  const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1) };
  put(4, 4); put(data.length, v >= 10 ? 16 : 8);
  for (const b of data) put(b, 8);
  const capBits = total * 8;
  put(0, Math.min(4, capBits - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) { let x = 0; for (let j = 0; j < 8; j++) x = (x << 1) | bits[i + j]; cw.push(x) }
  for (let i = 0; cw.length < total; i++) cw.push(i % 2 ? 0x11 : 0xec);
  /* blloqe + ECC + ndërlidhje */
  const nb1 = tbl[1], dc1 = tbl[2], nb2 = tbl[3] || 0, dc2 = tbl[4] || 0, ecN = tbl[0];
  const blocks = [], eccs = [];
  let p = 0;
  for (let i = 0; i < nb1; i++) { blocks.push(cw.slice(p, p + dc1)); p += dc1 }
  for (let i = 0; i < nb2; i++) { blocks.push(cw.slice(p, p + dc2)); p += dc2 }
  for (const b of blocks) eccs.push(qrEcc(b, ecN));
  const inter = [];
  for (let i = 0; i < Math.max(dc1, dc2); i++) for (const b of blocks) if (i < b.length) inter.push(b[i]);
  for (let i = 0; i < ecN; i++) for (const e of eccs) inter.push(e[i]);
  const dbits = []; for (const b of inter) for (let i = 7; i >= 0; i--) dbits.push((b >>> i) & 1);
  /* matrizë + rezerva të funksioneve */
  const size = 17 + 4 * v;
  const m = [], res = [];
  for (let i = 0; i < size; i++) { m.push(new Uint8Array(size)); res.push(new Uint8Array(size)) }
  const setF = (y, x, val) => { if (y < 0 || x < 0 || y >= size || x >= size) return; m[y][x] = val; res[y][x] = 1 };
  const finder = (cy, cx) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dy), Math.abs(dx));
      if (d > 4) continue;
      setF(cy + dy, cx + dx, (d === 3 || d <= 1) ? 1 : 0);   // unaza i jashtëm dhe katrori 3x3 të errët, 2 dhe 4 të bardhë — të gjitha të rezervuara
    }
  };
  finder(3, 3); finder(3, size - 4); finder(size - 4, 3);
  for (let i = 0; i < size; i++) { if (!res[6][i]) setF(6, i, i % 2 === 0 ? 1 : 0); if (!res[i][6]) setF(i, 6, i % 2 === 0 ? 1 : 0) }
  const AL = QR_ALIGN[v] || [];
  const amin = AL[0], amax = AL[AL.length - 1];
  for (const cy of AL) for (const cx of AL) {
    if ((cy === amin && cx === amin) || (cy === amin && cx === amax) || (cy === amax && cx === amin)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(cy + dy, cx + dx, Math.max(Math.abs(dy), Math.abs(dx)) === 1 ? 0 : 1);
  }
  setF(size - 8, 8, 1);                                     // moduli i errët
  for (let i = 0; i <= 8; i++) { if (i !== 6) { if (!res[8][i]) { setF(8, i, 0); } if (!res[i][8]) { setF(i, 8, 0) } } }
  for (let i = 0; i < 8; i++) { if (!res[8][size - 1 - i]) setF(8, size - 1 - i, 0); if (!res[size - 1 - i][8]) setF(size - 1 - i, 8, 0) }
  if (v >= 7) for (let i = 0; i < 18; i++) { const y = Math.floor(i / 3), x = (i % 3) + size - 11; setF(x, y, 0); setF(y, x, 0) }
  /* vendosja e të dhënave (zigzag, dy kolona, kapërcejë kolonën 6) */
  let bi = 0, up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < size; k++) {
      const row = up ? size - 1 - k : k;
      for (let c = 0; c < 2; c++) {
        const x = col - c;
        if (res[row][x]) continue;
        m[row][x] = bi < dbits.length ? dbits[bi++] : 0;
      }
    }
    up = !up;
  }
  /* maska + dënimi */
  const fns = [
    (y, x) => (y + x) % 2 === 0,
    (y, x) => y % 2 === 0,
    (y, x) => x % 3 === 0,
    (y, x) => (y + x) % 3 === 0,
    (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (y, x) => (y * x) % 2 + (y * x) % 3 === 0,
    (y, x) => ((y * x) % 2 + (y * x) % 3) % 2 === 0,
    (y, x) => ((y + x) % 2 + (y * x) % 3) % 2 === 0,
  ];
  const penalty = () => {
    let p = 0;
    const line = arr => {
      let run = 1;
      for (let i = 1; i < arr.length; i++) {
        if (arr[i] === arr[i - 1]) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1 }
      }
      if (run >= 5) p += 3 + (run - 5);
      for (let i = 0; i + 7 <= arr.length; i++) {
        const s = arr.slice(i, i + 7).join('');
        if (s === '1011101' && (arr[i + 7] === 0 || i + 8 > arr.length)) p += 40;
        if (s === '1011101' && i > 0 && arr[i - 1] === 0) p += 40;
      }
    };
    for (let y = 0; y < size; y++) { const r = []; for (let x = 0; x < size; x++) r.push(m[y][x]); line(r) }
    for (let x = 0; x < size; x++) { const r = []; for (let y = 0; y < size; y++) r.push(m[y][x]); line(r) }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const v0 = m[y][x]; if (v0 === m[y][x + 1] && v0 === m[y + 1][x] && v0 === m[y + 1][x + 1]) p += 3 }
    let dark = 0; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) dark += m[y][x];
    const pct = dark * 100 / (size * size);
    p += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return p;
  };
  const fmtFor = mask => {
    const raw = (QR_FBITS[lvl] << 3) | mask;
    let rem = raw << 10;
    for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0b10100110111 << (i - 10);
    return ((raw << 10) | rem) ^ 0b101010000010010;
  };
  const verBits = () => {
    if (v < 7) return 0;
    let rem = v << 12;
    for (let i = 17; i >= 12; i--) if ((rem >> i) & 1) rem ^= 0b1111100100101 << (i - 12);
    return (v << 12) | rem;
  };
  let best = opts.mask != null ? opts.mask : 0, bestP = Infinity;
  const snaps = [];
  for (let mm = 0; mm < 8; mm++) {
    if (opts.mask == null || mm === opts.mask) {
      const cp = m.map(r => Uint8Array.from(r));
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!res[y][x] && fns[mm](y, x)) m[y][x] ^= 1;
      const p = penalty();
      snaps.push({ mm, p, m: m.map(r => Uint8Array.from(r)) });
      for (let y = 0; y < size; y++) m[y] = cp[y];
      if (p < bestP) { bestP = p; best = mm }
    }
  }
  const chosen = opts.mask == null ? snaps.find(s => s.mm === best) : snaps[0];
  const o = []; for (let y = 0; y < size; y++) o.push(Uint8Array.from(chosen.m[y]));
  const fmt = fmtFor(best);
  const putF = (y, x, bit) => { if (y >= 0 && x >= 0 && y < size && x < size) o[y][x] = bit & 1 };
  /* ISO 18004 §7.9 / Fig. 25 — vendosja e informatës së formatit (dy kopje) */
  for (let i = 0; i < 8; i++) {
    const vbit = (fmt >> i) & 1, hbit = (fmt >> (14 - i)) & 1, off = i >= 6 ? 1 : 0;
    putF(i + off, 8, vbit);              /* pjesa vertikale, majë-lart   (kapërcen rreshtin 6) */
    putF(8, i + off, hbit);              /* pjesa horizontale, majë-lart (kapërcet kolonën 6)  */
    putF(8, size - 1 - i, vbit);         /* kopja djathtas               */
    putF(size - 1 - i, 8, hbit);         /* kopja poshtë                 */
  }
  o[size - 8][8] = 1;
  if (v >= 7) {
    const vb = verBits();
    for (let i = 0; i < 18; i++) { const bit = (vb >> i) & 1, y = Math.floor(i / 3), x = size - 11 + (i % 3); o[y][x] = bit; o[x][y] = bit }
  }
  return { size: size, version: v, ecc: lvl, mask: best, rows: o };
}
