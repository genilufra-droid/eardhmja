/** TVSH: «pa TVSH 20%» → shuma është pa TVSH; «me TVSH» → shuma e përmendur është totali.
    ROJA (e matur live 2026-11-26): numri pas fjalës «TVSH» është PËRQINDSJE vetëm kur e
    ndjek `%` ose «për qind» — përndryshe «pa TVSH 120 mijë» lexohej si shkalla **12%**
    (14 400 për 120 000, kur duhej 24 000). Pa shkallë të shprehur → asnjë llogaritje:
    TVSH-ja nuk hamendësohet kurrë; mbetet bosh dhe numërohet tek `missing`. */
function rateOf(t: string): number | null {
  const m = t.match(/tvsh\s+(\d{1,2}(?:[.,]\d+)?)\s*(?:%|per\s+qind)/)
    || t.match(/tvsh\s*(\d{1,2}(?:[.,]\d+)?)\s*%/)
    || t.match(/(\d{1,2}(?:[.,]\d+)?)\s*(?:%|per\s+qind)\s*tvsh/);
  if (!m) return null;
  const v = Number(m[1].replace(",", "."));
  return Number.isFinite(v) && v > 0 && v < 100 ? v / 100 : null;
}
/** Shuma që i referohet TVSH-s: hiqet fraksioni i shkallës që `numOf` do ta numëronte. */
function moneyForVat(t: string): string {
  return t
    .replace(/\b(?:pa|me|plus)\s+tvsh\s*(?:\d{1,2}(?:[.,]\d+)?\s*(?:%|per\s+qind))?/g, " ")
    .replace(/\btvsh\s*(?:\d{1,2}(?:[.,]\d+)?\s*(?:%|per\s+qind))?/g, " ")
    .replace(/\b\d{1,2}(?:[.,]\d+)?\s*(?:%|per\s+qind)\s*tvsh\b/g, " ");
}
function vatOf(t: string): { wo: number | null; vat: number | null; total: number | null; incl: boolean } {
  const rate = rateOf(t);
  const incl = /me\s+tvsh|tvsh\s+e\s+perfshire|gjithsej\s+me|total\s+me\s+tvsh/.test(t);
  const bare = numOf(moneyForVat(t));
  if (rate === null) return { wo: bare, vat: null, total: bare, incl: false };
  if (bare === null) return { wo: null, vat: null, total: null, incl };
  if (incl) { const wo = r2(bare / (1 + rate)); return { wo, vat: r2(bare - wo), total: bare, incl: true } }
  return { wo: bare, vat: r2(bare * rate), total: r2(bare * (1 + rate)), incl: false };
}
