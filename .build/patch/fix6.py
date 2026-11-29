import pathlib, re
p = pathlib.Path('index.html'); s = p.read_text(encoding='utf-8'); n0 = len(s); log = []
i = s.index('function ninaAsk(q, now) {'); j = s.index('function ninaAskNow(q)', i)
head = s[i:s.index("  NINA.busy = true; NINA.key = k; ninaPaint();", i) + len("  NINA.busy = true; NINA.key = k; ninaPaint();")]
new_head = """function ninaAsk(q, now) {
  q = String(q == null ? '' : q).trim(); if (!q) return null;
  NINA.lang = ninaLangOf(q);                     /* përdoruesi flet shqip ose anglisht */
  const cmd = (typeof ninaCmd === 'function') ? ninaCmd(q) : null;
  const k = ninaKey(); S.chat[k] = S.chat[k] || [];
  S.chat[k].push({ r: 'u', t: q, l: NINA.lang });
  /* përgjigja ndertohet menjehere (eshte lokala) — `delay` ndez vetem treguesin 'po shkruan' */
  const built = (NINA.lang === 'en' && typeof ninaAskEn === 'function') ? ninaAskEn(q) : '';
  const report = built || answerEx((NINA.lang === 'en' && typeof ninaPivot === 'function') ? ninaPivot(q) : q);
  const raw = cmd ? '' : report;
  const fb = (NINA.lang === 'en' && !built && !cmd)
    ? '<div class="mini muted">' + ninaT().fallback + '</div>' : '';
  const act0 = (typeof NINA_ACTIONS !== 'undefined' ? NINA_ACTIONS.find(x => x.id === cmd) : null) || {};
  const lbl = cmd ? (NINA.lang === 'en' ? String(((NINA_ACTIONS_EN || {})[cmd] || [cmd])[0]) : String(act0.t || cmd)) : '';
  const note = cmd ? '<div class="nina-mini"><button onclick="ninaAct(\\'' + cmd + '\\')">▶ ' + esc(lbl) + '</button></div>' + ninaCmdSay(cmd) : '';
  const sayTxt = (typeof moneyize === 'function')
    ? moneyize(cmd ? ninaCmdSay(cmd) : sayFor(q))
    : (cmd ? ninaCmdSay(cmd).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim() : sayFor(q));
  const a = { r: 'a', t: raw + fb + note, s: sayTxt, c: cmd };
  S.chat[k].push(a); if (S.chat[k].length > 40) S.chat[k].splice(0, 2);
  a.upgradeAt = now ? 0 : k + ':' + (S.chat[k].length - 1);
  NINA.busy = true; NINA.key = k; ninaPaint();
"""
# trupat e mbetur: hiq ndërtimin e dyfishtë brenda done(), lërve vetëm veprimin + zërin
tail = s[s.index("  const done = () => {", i):j]
tail_new = """  const done = () => {
    NINA.busy = false; save(); ninaPaint(); ninaAfterReply(k);
    if (cmd && typeof setTimeout === 'function') setTimeout(() => ninaAct(cmd), 320); else if (cmd) ninaAct(cmd);
  };
  if (now || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);
"""
up_i = tail.index("  /* truri i vërtetë")
tail_new += tail[up_i:]
s = s[:i] + new_head + "\n" + tail_new + s[j:]
log.append('ninaAsk: përgjigje e njëkohshme + pasurim nga porta')
# FAB: numri të mos e prishë tekstin e butonit
o = """'<button class="nina-fab" onclick="ninaToggle(true)" aria-label="Hap ' + esc(NINA.name) + '"><span class="nina-av nina-face">N</span>' + esc(NINA.name) + (th.length ? ' <span style="opacity:.8;font-weight:400">· ' + th.length + '</span>' : '') + '</button>';"""
n = """'<button class="nina-fab" onclick="ninaToggle(true)" aria-label="Hap ' + esc(NINA.name) + (th.length ? ' (' + th.length + ' mesazhe)' : '') + '"><span class="nina-av nina-face">N' + (th.length ? '<i>' + th.length + '</i>' : '') + '</span>' + esc(NINA.name) + '</button>';"""
assert s.count(o) == 1, 'fab'
s = s.replace(o, n, 1); log.append('fab: numri brenda avatarit (teksti mbaron me emrin)')
p.write_text(s, encoding='utf-8'); print('✓ index.html %d → %d · %s' % (n0, len(s), ' · '.join(log)))
