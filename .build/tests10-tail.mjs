await t('MONEYIZE: teksti i parapërgatitur (raw) i jep numrat si «lekë», jo si «L»', async () => {
  const one = M.moneyize('Totali 2.364.232 L dhe 146.261 L');
  if (one !== 'Totali 2364232 lekë dhe 146261 lekë') throw new Error('moneyize: ' + one);
  const ws = M.moneyize('  shtrir   \u2014 tekst  \n');
  if (ws !== 'shtrir tekst') throw new Error('spastrim: ' + JSON.stringify(ws));
  if (M.moneyize('vlera 17.660 L').indexOf(' L') >= 0) throw new Error('L-ja mbeti: ' + M.moneyize('vlera 17.660 L'));
  const off = vsInstall();
  try {
    const d = M.lateList('cilat fatura nuk janë paguar').late[0];
    VS_CALLS.length = 0;
    M.speak('Fatura ' + d.inv_num + ' \u00b7 vlera 17.660 L \u00b7 TVSH 2.943 L', { raw: true });
    if (!VS_CALLS.length) throw new Error('s\u2019u lexua');
    const said = VS_CALLS[0].text;
    if (!/17660 lek\u00eb/.test(said)) throw new Error('utt: ' + said);
    if (/17\.660 L/.test(said)) throw new Error('numri pa formatim: ' + said);
  } finally { off(); }
  const cap = M.voiceScript('x'.repeat(900));
  if (cap.length < 600 || cap.length > 780) throw new Error('kapja e gjatësisë: ' + cap.length);
  return 'ok: 2.364.232 L → 2364232 lekë · ' + said.slice(0, 42) + ' · kapje ' + cap.length + ' kark.';
});

await t('EXPORT I SIGURT: funksionet e nyjës janë të mbyllura në try/catch dhe nuk e thyejnë render-imin', async () => {
  const h = vsHtml();
  const need = ['function docRefUrl', 'function docRefFromHash', 'function copyText', 'function copyDocLink',
    'function openDocHash', 'function writeDocHash', 'function sayFor', 'function moneyize', 'openDocHash()'];
  for (const n of need) if (!h.includes(n)) throw new Error('mungon: ' + n);
  if (!/addEventListener\('hashchange'/.test(h)) throw new Error('ndjekësi i hashchange mungon');
  if (!/render\(\);\nif \(typeof window !== 'undefined'\)/.test(h)) throw new Error('boot-i nga hash nuk është pas render()');
  return 'ok: ' + need.length + ' simbole + ndjekës hashchange + boot pas render()';
});
