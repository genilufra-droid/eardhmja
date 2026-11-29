import pathlib

p = pathlib.Path('index.html')
s = p.read_text(encoding='utf-8')
n = 0


def rep(a, b, tag):
    global s, n
    assert s.count(a) == 1, tag + ' → ' + str(s.count(a))
    s = s.replace(a, b)
    n += 1


# 1) NINA merr fushën `speaking` (ndezjeh nga TTS reale, jo dekorim)
rep("const NINA = { name: 'Nina', open: false, busy: false, greeted: false, delay: 380, timer: null, key: null,",
    "const NINA = { name: 'Nina', open: false, busy: false, greeted: false, delay: 380, timer: null, key: null, speaking: false,",
    'NINA.speaking')

# 2) `ninaSpeak` ndez/fik flamurin mbi ngjarjet e speechSynthesis
rep("  try { speechSynthesis.speak(u) } catch (e) { return { state: 'error', text: txt } }\n"
    "  return { state: 'spoken', text: txt, lang: u.lang, voice: v ? String(v.name) : 'default', chars: txt.length };",
    "  const beat = () => { NINA.speaking = false; try { ninaPaint() } catch (e) { } };\n"
    "  try { u.onend = beat; u.onerror = beat } catch (e) { }\n"
    "  try { speechSynthesis.speak(u) } catch (e) { NINA.speaking = false; return { state: 'error', text: txt } }\n"
    "  NINA.speaking = true; try { ninaPaint() } catch (e) { }\n"
    "  return { state: 'spoken', text: txt, lang: u.lang, voice: v ? String(v.name) : 'default', chars: txt.length };",
    'ninaSpeak flags')

rep("function ninaStopSpeak() { try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { } return true }",
    "function ninaStopSpeak() { NINA.speaking = false; try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel() } catch (e) { } try { ninaPaint() } catch (e) { } return true }",
    'ninaStopSpeak')

# 3) gjendja e fytyrës: një funksion, i lexueshëm edhe nga testet
rep("function ninaStatus() {\n"
    "  const c = ninaContext(), t = ninaT();",
    "/* Cilësia e fytyrës vjen nga gjendja e vërtetë, jo nga animacion të rastësishme:\n"
    "   speak = speechSynthesis po flet · listen = mikrofoni (rek or live) · think = kërkim · idle = qetësi. */\n"
    "function ninaMood() {\n"
    "  if (NINA.speaking) return 'speak';\n"
    "  if (NINA.rec || NINA.live) return 'listen';\n"
    "  if (NINA.busy) return 'think';\n"
    "  return 'idle';\n"
    "}\n"
    "function ninaStatus() {\n"
    "  const c = ninaContext(), t = ninaT();",
    'ninaMood')

# 4) attribute mbi host (paint + mount)
rep("  const host = document.getElementById('ninaLayer'); if (!host) return ninaMount();\n"
    "  host.className = NINA.open ? 'open' : '';",
    "  const host = document.getElementById('ninaLayer'); if (!host) return ninaMount();\n"
    "  host.className = NINA.open ? 'open' : '';\n"
    "  try { host.setAttribute('data-nina', ninaMood()) } catch (e) { }",
    'paint attr')

rep("  host.className = NINA.open ? 'open' : '';\n  host.innerHTML = ninaInner();\n  const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight;\n  return host",
    "  host.className = NINA.open ? 'open' : '';\n  try { host.setAttribute('data-nina', ninaMood()) } catch (e) { }\n"
    "  host.innerHTML = ninaInner();\n  const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight;\n  return host",
    'mount attr')

# 5) stili: unazë + frymëmarrje + kthesë e lehtë, të gjitha të lidhura me gjendjen
rep(".nina-face{background-image:var(--nina-face);background-size:cover;background-position:center 24%;background-repeat:no-repeat}",
    ".nina-face{background-image:var(--nina-face);background-size:cover;background-position:center 24%;background-repeat:no-repeat;position:relative}\n"
    ".nina-face::after{content:\"\";position:absolute;inset:-3px;border-radius:50%;border:2px solid transparent;pointer-events:none}\n"
    "#ninaLayer[data-nina=listen] .nina-face::after{border-color:rgba(20,184,166,.6);animation:ninaRing 1.2s ease-out infinite}\n"
    "#ninaLayer[data-nina=speak] .nina-face::after{border-color:rgba(99,102,241,.55);animation:ninaRing .82s ease-out infinite}\n"
    "#ninaLayer[data-nina=think] .nina-face{animation:ninaTilt 2.4s ease-in-out infinite}\n"
    "#ninaLayer[data-nina=speak] .nina-face{animation:ninaBreath 1.5s ease-in-out infinite}\n"
    "@keyframes ninaRing{0%{transform:scale(.94);opacity:.9}100%{transform:scale(1.15);opacity:0}}\n"
    "@keyframes ninaBreath{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}\n"
    "@keyframes ninaTilt{0%,100%{transform:rotate(0)}32%{transform:rotate(-2deg)}66%{transform:rotate(2deg)}}\n"
    "@media (prefers-reduced-motion:reduce){#ninaLayer .nina-face,#ninaLayer .nina-face::after{animation:none!important}}",
    'face css')

p.write_text(s)
print('patch i aplikuar:', n, 'pjesë')
