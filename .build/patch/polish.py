import pathlib
p = pathlib.Path('index.html'); s = p.read_text(encoding='utf-8'); log = []
def rep(old, new, label):
    global s
    assert s.count(old) == 1, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, 1); log.append(label)
# 1) pa pullë pyetjesh te karta e asistentit (vendim i matura: NINA pa SUGJERIME)
rep("""    <div class="chips">${PROMPTS.map(p=>`<span class="chip" onclick="ask(${JSON.stringify(p)})">${p}</span>`).join('')}</div>""",
    """    <div class="mini muted" style="margin:2px 0 6px">Pyet me shkrim ose me zë — të njëjtat fjalë që kupton te flluska në cep.</div>""",
    'hoqi pullat e pyetjeve')
# 2) butonat me emra (ikonat e vetme mbeten vetëm ku ka tekst pranë)
rep("""title="Dikto me zë (sq-AL)" onclick="micAsk(this.form)">🎤</button>""",
    """title="Dikto me zë (sq-AL) — ose hap dritaren e zërit" onclick="micAsk(this.form)">🎤 Dikto</button>""",
    'Dikto + etiketë')
p.write_text(s, encoding='utf-8'); print('✓ %s · %d kark' % (', '.join(log), len(s)))
