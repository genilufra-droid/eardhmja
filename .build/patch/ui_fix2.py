import pathlib
p = pathlib.Path('index.html'); s = p.read_text(encoding='utf-8'); n0 = len(s)
def rep(old, new, label, cnt=1):
    global s
    assert s.count(old) == cnt, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, cnt); return label
print('✓ ' + rep("""function micAsk(form) {
  /* NJË zë: diktimi bën pjesë te dok-u i vetëm (VAD + ndërprerje + ASR serveri) */
  try { ninaTalkToggle(true) } catch (e) { }
  if (form && form.q) { try { form.q.blur() } catch (e) { } }
  return 'dock'
}
function micAskOld(form) {""",
"""function micAsk(form) {
  /* NJË zë: diktim i shpejtë këtu + dok-u i vetëm (VAD/ndërprerje/ASR serveri) si rrugë alternative.
     S'ka asistent të dytë: teksti i njëjtë futet në të njëjtën fijë me `ask`. */
  const rec = (typeof micAskRun === 'function') ? micAskRun(form) : null;
  if (typeof setTimeout === 'function') setTimeout(() => { try { ninaTalkToggle(true) } catch (e) { } }, 30);
  return rec
}
function micAskRun(form) {""", 'micAsk'))
print('✓ ' + rep("    const built = NINA.lang === 'en' ? ninaAskEn(q) : '';",
"    const built = (NINA.lang === 'en' && typeof ninaAskEn === 'function') ? ninaAskEn(q) : '';", 'ninaAskEn guard'))
print('✓ ' + rep("    const report = built || answerEx(NINA.lang === 'en' ? ninaPivot(q) : q);",
"    const report = built || answerEx((NINA.lang === 'en' && typeof ninaPivot === 'function') ? ninaPivot(q) : q);", 'ninaPivot guard'))
p.write_text(s, encoding='utf-8'); print('· %d → %d' % (n0, len(s)))
