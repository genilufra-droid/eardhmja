#!/usr/bin/env python3
"""## 75 · shton dritaren «Nina Live» në index.html (pa rindërtim).

Vendos: NV_CSS + bllokun nv.js brenda <script> të vetëm të faqes (që `proto-test` t'i
shohë funksionet si të faqes), një buton ◉ në kokën e panelit ekzistues, dhe emrat e
rej te EXPORTS e testit. Asnjë fshirje, asnjë ridrejtim i rrugëve ekzistuese.
"""
import pathlib

R = pathlib.Path('.')
HTML = R / 'index.html'
JS = (R / '.build/nv.js').read_text(encoding='utf-8')
CSS = (R / '.build/nv.css').read_text(encoding='utf-8')
START = '/* ══ NINA LIVE · bllok i gjeneruar — mos e edito: burimi .build/nv.js + .build/nv.css ══ */'
END = '/* ══ fund NINA LIVE ══ */'
MARK = 'const NV_CSS = `'
s = HTML.read_text(encoding='utf-8')

assert '`' not in CSS, 'CSS me backtick → prish template literal'
block = START + '\nconst NV_CSS = `' + CSS + '`;\n\n' + JS + '\n' + END

if START in s or MARK in s:
    # riparimi: fillo nga markeri i bllokut, pavarësisht sa herë është futur më parë
    i0 = s.index(START) if START in s else s.index(MARK)
    i1 = s.index(END) + len(END)
    # shëno nëse ka copë të mbetur (NV_CSS i dyfishtë) — pastrohet me një hap shtesë
    dup = s.count(MARK) - s[:i0].count(MARK) - 1
    s = s[:i0] + block + s[i1:]
    print('• blloku u RIFRESDUA (' + str(len(block)) + ' bait)' + (' · u largua ' + str(dup) + ' kopje e mbetur' if dup > 0 else ''))
else:
    anchor = 'try { ninaMount() } catch (e) { }'
    assert s.count(anchor) == 1, 'anchor: ninaMount'
    s = s.replace(anchor, block + '\n\n' + anchor)
    assert s.count('const NV_CSS = `') == 1, 'NV_CSS një herë'

    print('✓ blloku u fut para mount-it të panelit (' + str(len(block)) + ' bait)')

BTN = "onclick=\"nvOpen2()\""
if BTN not in s:
    a2 = "    + '<button title=\"' + (NINA.lang === 'en' ? 'Close' : 'Mbyll') + '\" onclick=\"ninaToggle(false)\">✕</button></div></div>'"
    assert s.count(a2) == 1, 'anchor: butoni Mbyll i panelit'
    new = ("    + '<button title=\"' + (NINA.lang === 'en' ? 'big voice window' : 'Dritarja e madhe me zë — Nina Live') + '\" onclick=\"nvOpen2()\">◉</button>'\n") + a2
    s = s.replace(a2, new)
    print('✓ butoni ◉ në kokën e panelit të Ninës')
else:
    print('• butoni ◉ ekziston')

HTML.write_text(s, encoding='utf-8')
print('✓ index.html: ' + str(len(HTML.read_text(encoding='utf-8').split('\n'))) + ' rreshta')

# ── EXPORTS e proto-test: emrat e rinj (testet i thërrasin nga këto) ──────────
TP = R / 'tests/proto-test.mjs'
t = TP.read_text(encoding='utf-8')
i = t.index('const EXPORTS = `')
j = t.index('`;', i + 20)
head, body, tail = t[:i], t[i:j], t[j:]
have = set(body.replace('export {', ' ').replace('}', ' ').split(','))
have = {x.strip().split(' ')[-1] for x in have if x.strip()}
need = ['NV', 'NV_T', 'NV_CSS', 'nvHtml', 'nvAvatar', 'nvAnswerKind', 'nvFrame', 'nvOpen2', 'nvOpen', 'nvClose',
        'nvSendText', 'nvConfirm', 'nvCancel', 'nvAskEdit', 'nvToggleMute', 'nvDraftCard', 'nvBtns', 'nvT', 'nvArm', 'nvSay',
        'nvWho', 'nvPaint', 'nvMount', 'nvFinish', 'nvHasMic', 'nvStopAll', 'nvPartial', 'nvRetryAsr', 'nvHush', 'nvSt',
        'ninaInner', 'NINA_CSS']
add = [n for n in need if n not in have]
if add:
    k = body.rindex(',')
    body = body[:k] + ', ' + ', '.join(add) + body[k:]
    TP.write_text(head + body + tail, encoding='utf-8')
    print('✓ EXPORTS +' + ', '.join(add))
else:
    print('• EXPORTS i plotë')
