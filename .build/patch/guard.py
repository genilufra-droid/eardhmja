import pathlib
p = pathlib.Path('index.html'); s = p.read_text(encoding='utf-8')
a = """  try { ntkPaintHist() } catch (e) { }
  /* karta e pamjes «Asistenti» lexon te njejten fijë: rifresko me render() qe mos
     mbetej prapa (një bisedë = një gjendje, pa dy burime) */
  if (typeof S !== 'undefined' && S.view === 'assist' && typeof render === 'function') { try { render() } catch (e) { } }"""
b = """  try { ntkPaintHist() } catch (e) { }
  /* karta e pamjes «Asistenti» lexon të njëjtën fijë: rifresko me render() që mos
     mbetet prapa (një bisedë = një gjendje, pa dy burime). Guard: render() thërret
     vetë ninaPaint() — pa të do të përsëitej në pafundësi. */
  if (typeof S !== 'undefined' && S.view === 'assist' && typeof render === 'function' && !window.__ntkRepaint) {
    window.__ntkRepaint = 1; try { render() } catch (e) { } window.__ntkRepaint = 0;
  }"""
assert s.count(a) == 1, 'anchor ninaPaint'
p.write_text(s.replace(a, b, 1), encoding='utf-8'); print('✓ guard i shtuar te ninaPaint')
