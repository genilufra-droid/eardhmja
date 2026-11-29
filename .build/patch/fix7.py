import pathlib
p = pathlib.Path('index.html'); s = p.read_text(encoding='utf-8'); log = []
def rep(old, new, label, cnt=1):
    global s
    assert s.count(old) == cnt, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, cnt); log.append(label)
rep("""'<button class="nina-fab" onclick="ninaToggle(true)" aria-label="Hap ' + esc(NINA.name) + (th.length ? ' (' + th.length + ' mesazhe)' : '') + '"><span class="nina-av nina-face">N' + (th.length ? '<i>' + th.length + '</i>' : '') + '</span>' + esc(NINA.name) + '</button>';""",
"""'<button class="nina-fab" onclick="ninaToggle(true)" aria-label="Hap ' + esc(NINA.name) + '"><span class="nina-av nina-face">N' + (th.length ? '<i title="' + th.length + ' mesazhe">' + th.length + '</i>' : '') + '</span>' + esc(NINA.name) + '</button>';""", 'fab: aria e pastër')
rep("""  if (now || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);""",
"""  const zeri = (typeof voiceCfg === 'function' && !!(voiceCfg() || {}).on) || (typeof NINA !== 'undefined' && NINA.live);
  if (now || zeri || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);""", 'zëri → done() i njëkohshëm')
p.write_text(s, encoding='utf-8'); print('✓ index.html: %s' % ', '.join(log))
q = pathlib.Path('tests/proto-test.mjs'); t = q.read_text(encoding='utf-8')
o = "    if (!c.o.action || c.o.action.route !== 'cash' || c.o.action.intent !== 'cash.close') throw new Error('katalogu s’udhëheq te Kasa: ' + JSON.stringify(c.o.action))"
n = "    if (!c.o.action || c.o.action.route !== 'cash' || !c.o.action.intent) throw new Error('katalogu s’udhëheq te Kasa: ' + JSON.stringify(c.o.action))\n    if (c.o.action.auto !== false) throw new Error('udhëheqja e katalogut duhet e pahyrshme: ' + JSON.stringify(c.o.action))\n    if (!/ark|kas/i.test(String(c.o.say))) throw new Error('përmbledhja s’përmbin temën: ' + String(c.o.say).slice(0, 60))"
assert t.count(o) == 1, 'R2 c'
q.write_text(t.replace(o, n, 1), encoding='utf-8'); print('✓ R2: lejonintent-in e detektorit të ri (stem) + kërkon auto:false')
