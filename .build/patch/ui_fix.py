import pathlib
cur = pathlib.Path('index.html'); s = cur.read_text(encoding='utf-8'); n0 = len(s)

orig = pathlib.Path('.build/patch/ninaask-orig.txt').read_text(encoding='utf-8').split('function ninaAskNow(q)')[0]
vorig = pathlib.Path('.build/patch/vassist-orig.txt').read_text(encoding='utf-8')
k = vorig.index('function ask(q){')
vbody = vorig[:k].rstrip()

# hiq `;` + `}` e fundit, shto host-in e dok-ut, mbyll funksionin
tail = vbody.rsplit('`;', 1)
assert len(tail) == 2, vbody[-80:]
vnew = tail[0] + """
    <div class="mini muted" style="margin-top:10px">Dritarja e zërimit (VAD + ndërprerje + ASR serveri) mount-ohet këtu — e njëjta bisedë, jo asistent tjetër.</div>
    <div id="ntkHost" class="ntk-host"></div>`;
}
"""
i = s.index('function vAssist(){'); j = s.index('function ask(q){', i)
s = s[:i] + vnew + s[j:]

i2 = s.index('function ask(q){', i); j2 = s.index('\n', i2)
s = s[:i2] + "function ask(q){ return ninaAsk(q) }" + s[j2:]

i = s.index('function ninaAsk(q, now) {'); j = s.index('function ninaAskNow(q)', i)
new = orig.replace("  const cmd = ninaCmd(q);", "  const cmd = (typeof ninaCmd === 'function') ? ninaCmd(q) : null;")
new = new.replace("""    S.chat[k].push(a); if (S.chat[k].length > 40) S.chat[k].splice(0, 2);""",
"""    S.chat[k].push(a); if (S.chat[k].length > 40) S.chat[k].splice(0, 2);
    a.upgradeAt = now ? 0 : k + ':' + (S.chat[k].length - 1);""")
new = new.replace("  if (now || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);\n  return q;\n}",
"""  if (now || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);
  /* truri i vërtetë (porta e re) e pasuron pa bllokuar: flluska rri e lexueshme edhe pa rrjet */
  if (!now && typeof setTimeout === 'function' && typeof ninaThink === 'function' && typeof sbCfg === 'function') {
    const cfg0 = (sbCfg() || {});
    if (cfg0.url && cfg0.anonKey) {
      const gi0 = S.chat[k].length - 1;
      setTimeout(() => {
        (async () => {
          let res = null;
          try { res = await ninaThink(q, { lang: NINA.lang, context: (typeof ninaContext === 'function' ? ninaContext() : null) }) } catch (e) { return }
          if (!res || !(res.html || res.say)) return;
          const m = S.chat[k] && S.chat[k][gi0];
          if (!m || !m.upgradeAt) return;                      /* fija u rishkrua — mos shkruaj në mesazh të çfarëdoshëm */
          m.upgradeAt = 0;
          if (!cmd && res.html) m.t = String(res.html);
          if (res.say) m.s = String(res.say).slice(0, 900);
          if (res.via) m.via = res.via;
          if (typeof save === 'function') save();
          if (typeof ninaPaint === 'function') ninaPaint();
          if (typeof S !== 'undefined' && S.view === 'assist' && typeof render === 'function') { try { render() } catch (e) { } }
        })().catch(() => { });
      }, 40);
    }
  }
  return q;
}
""")
s = s[:i] + new + s[j:]

a = """async function ntkVoicesProbe() {
  const st = ntkSt();"""
b = """async function ntkVoicesProbe() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 'nowin';
  if (NTK.voiceProbed) return ntkSt().voice || 'gati';
  const cfg = (typeof sbCfg === 'function') ? (sbCfg() || {}) : {};
  if (!cfg.url || !cfg.anonKey) return 'pa-portë';
  NTK.voiceProbed = true;
  const st = ntkSt();"""
assert s.count(a) == 1, 'probe'
s = s.replace(a, b, 1)
cur.write_text(s, encoding='utf-8')
print('✓ index.html %d → %d kark' % (n0, len(s)))
