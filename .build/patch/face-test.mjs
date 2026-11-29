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
    try { M.NINA.speaking = true; M.NINA.busy = false; M.NINA.rec = null; M.NINA.live = false; M.ninaPaint(); }
    finally { globalThis.document = oldD; }
    if (val !== 'speak') throw new Error('atributi mbi host: ' + val);
    if (got !== 1) throw new Error('setAttribute ' + got + ' here');
    const kf = (css.match(/@keyframes nina/g) || []).length;
    return 'ok: idle/think/listen/speak · ndalimi e fik flaken · ' + kf + ' @keyframes + reduced-motion';
  } finally {
    M.NINA.speaking = sp0; M.NINA.live = lv0; M.NINA.rec = rc0; M.NINA.busy = bz0;
  }
});
