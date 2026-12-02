/* ── nxjerrja e fushave nga e folmja ──────────────────────────────────────────
   Rregulla të vendosura (numra, data, numër fature, klasifikim). Modeli vjen vetëm
   pastaj dhe vetëm për boshet.
   RREGULL NDËRTIMOR: të gjitha modelet këtu janë ASCII të pastër dhe matohen mbi tekst
   të FOLDUAR (`norm` / `normSoft` / `foldKeep`: ë→e, ç→c). Ndërrrimi me diakritike
   (shih ## 75: `[ée]` e shkruar gabim si `é`) hesht pa gabim — prandaj roja
   `act-eval.mjs` e ndalon: asnjë kark jo-ASCII në literal regex, përveç vetë funksioneve
   të shtrirjes. */

/** Shuma/numri: «45 000», «1.245.500», «45mijë», «1,2 milion», «2.5 miliard». */
function numOf(t: string): number | null {
  const re = /(\d{1,3}(?:[ .]\d{3})+|\d+(?:[.,]\d{1,2})?)(?:\s*(mij[e]?|mil[iy]+|mn|mnj|mlrd|miliard[e]?))?\b/g;
  let best: number | null = null, mm: RegExpExecArray | null;
  while ((mm = re.exec(t))) {
    let v = Number(mm[1].replace(/[ .]/g, "").replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) continue;
    const u = mm[2] || "";
    if (/miliard|mlrd/.test(u)) v *= 1e9;
    else if (/mil[iy]/.test(u)) v *= 1e6;
    else if (u) v *= 1e3;
    if (best === null || v > best) best = v;
  }
  return best === null ? null : r2(best);
}
function curOf(t: string): { code: string; said: boolean } {
  if (/(euro|eur)/.test(t)) return { code: "EUR", said: true };
  if (/(dollar|usd)/.test(t)) return { code: "USD", said: true };
  if (/(leke|all)/.test(t)) return { code: "ALL", said: true };
  return { code: "ALL", said: false };
}
/** Data në shqip: sot/dje/paradje/nesër, «5.12», «më 3 dhjetor 2026», «muajin e kaluar». */
function dateOf(raw: string, today: string): { date: string | null; unclear: string | null } {
  const t = normSoft(raw);
  if (/\bsot\b/.test(t)) return { date: today, unclear: null };
  if (/\bdje\b|\bdjeve\b/.test(t)) return { date: shiftDate(today, -1), unclear: null };
  if (/\bparadje\b|\bparadjeve\b/.test(t)) return { date: shiftDate(today, -2), unclear: null };
  if (/\bneser\b/.test(t)) return { date: shiftDate(today, 1), unclear: null };
  let m = t.match(/\b(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2,4}))?\b/);
  if (m && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) {
    const mo = +m[2], d = +m[1];
    const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3])
      : (mo < +today.slice(5, 7) ? +today.slice(0, 4) + 1 : +today.slice(0, 4));   // kaluar → vit tjetër
    const iso = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return isDate(iso) ? { date: iso, unclear: null } : { date: null, unclear: "datë e pamundur: " + iso };
  }
  m = t.match(/\b(\d{1,2})\s+(janar|shkurt|mars|prill|maj|qershor|korrik|gusht|shtator|tetor|nentor|dhjetor)\b(?:\s*(\d{4}))?/)
    || t.match(/\b(janar|shkurt|mars|prill|maj|qershor|korrik|gusht|shtator|tetor|nentor|dhjetor)\b(?:\s*(\d{4}))?/);
  if (m) {
    const w = m[2] || m[1];
    const mi = MONTHS.findIndex((x) => norm(x) === w);
    if (mi >= 0) {
      const day = m[1] && m[2] ? +m[1] : null;
      const y = m[3] ? +m[3] : (mi + 1 < +today.slice(5, 7) ? +today.slice(0, 4) + 1 : +today.slice(0, 4));
      if (day === null) return { date: null, unclear: "u përmend vetëm muaji " + w + ", pa ditë" };
      const iso = `${y}-${String(mi + 1).padStart(2, "0")}-${String(Math.min(31, day)).padStart(2, "0")}`;
      return isDate(iso) ? { date: iso, unclear: null } : { date: null, unclear: "datë e pamundur: " + iso };
    }
  }
  if (/muajin e kaluar/.test(t)) return { date: lastDayPrevMonth(today), unclear: "«muajin e kaluar» pa ditë → u mor fundi i muajit të kaluar" };
  if (/kete muaj|muajin kete/.test(t)) return { date: today, unclear: null };
  return { date: null, unclear: null };
}
/** Numri i dokumentit: «fatura 4145», «faturën 4145», «nr. 88/2026», «QIRA-2026-09». */
function invNumOf(raw: string): string | null {
  const t = normSoft(String(raw || ""));
  let m = t.match(/\b(?:fatura|faturen?|fte|nr\.?|numri|no\.?)\s*[:#-]?\s*([a-z]{0,4}[-/]?\d{1,6}(?:[/-]\d{2,4})?)/);
  if (m) return m[1].toUpperCase();
  m = t.match(/\b([a-z]{2,4}-\d{2,6}(?:-\d{2,4})?)\b/i);
  return m ? m[1].toUpperCase() : null;
}
/** Ndarës për emrat: fjalë strukturore të regjistrit (teksti këtu është i folduar). */
const STOP_WORDS = ["nji", "dy", "tre", "kater", "pes", "gjashte", "shtate", "tet", "neune", "dhyjte",
  "totali", "total", "shuma", "shume", "fatura", "fature", "klienti", "klient", "furnitori", "furnitor",
  "arsye", "muaji", "muaj", "sot", "dje", "neser", "paradje", "data", "date", "ora", "ores", "tvsh",
  "leke", "euro", "dollar", "pagesa", "pagese", "dhe", "ku", "qe", "si", "deri", "afati", "afat",
  "skadence", "mire", "eshte", "jan", "ka", "me", "pa", "per", "nga", "ne", "te", "se", "saj", "tij",
  "nipt", "nr", "numri", "regjistro", "krijo", "ndrysho", "hiq", "shto", "anulo", "konfirmo", "pohko",
  "hap", "mbyll", "postuar", "refuzuar", "paguar", "pershkrim", "shenim", "qellim", "kese", "asaj", "onte"];
const STOP_RE = new RegExp("^(?:" + STOP_WORDS.join("|") + ")$", "i");
/* Fjalë-çelës me të mëdha (NIPT/TVSH/…), jo emra të tillë. */
const KEYWORD_CAPS = /^(?:NIPT|TVSH|AL|BYR|LLK|USD|EUR|ALL|PK|PKA|PRJ|KES|OK|DPT|IN)|^[A-Z]{2,3}\d*$/;
function cleanName(c: string): string {
  const out: string[] = [];
  /* apostrofit s'i mbërrehet goja: «Ç'Ben» lexohet «Ç Ben» — pa këtë hapi do të
     jepte «C’Ben» (shkronja e parë + shenja e murrëzimit që ka ngelur në mes). */
  for (const w of String(c || "").replace(/[’‘`'\u02BC\u02B9]/g, "").replace(/\s+/g, " ").split(" ")) {
    const x = w.replace(/[^\p{L}\p{N}.'’-]/gu, "");
    if (!x) continue;
    const f = x.normalize("NFC").replace(/ë/g, "e").replace(/ç/g, "c").toLowerCase();
    if (/^[0-9]+([.,][0-9]+)?$/.test(f) || STOP_RE.test(f) || KEYWORD_CAPS.test(x)) break;
    out.push(x);
    if (out.length >= 5) break;
  }
  return out.join(" ").trim();
}
/** Pala: «për [Emri]», «nga [Emri]», «në emër të [Emri]», NIPT-i. */
function partyOf(raw: string): { name: string | null; nipt: string | null } {
  const s0 = String(raw || "");
  /* NIPT: 8–22 karaktere. ROJA (e matur 2026-11-26): me `[A-Z0-9]` vetëm dhe me `{6,20}`
     binin NIPT-të 8-shkronjëshe si `L21415019D` — pra të gjithë regjistri ekzistues. */
  const nmt = s0.match(/\bnipt\s*[:#]?\s*([A-Za-z0-9](?:-?[A-Za-z0-9]){7,21})\b/i);
  const nipt = nmt ? (nmt[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 22) : null;
  /* 1) emri brenda thonjëzave — forma më e sigurt që përkthimi zanor e jep. Bëhet PARA
     heqjes së presjeve (thonjtë rrijnë rreth tyre) dhe me apostrofët e hequr; pjesët pas
     të parës lejohen me të vogël, sepse gjinësia u ndryshon shkronjat («Qendra e Mobile»). */
  const QU = String.fromCharCode(34);
  const sq = s0.replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, QU).replace(/[\u2019\u2018`]/g, "").normalize("NFC");
  const SEG = "[A-Z][\\p{L}\\p{N}.&\\-]*";
  const SEG2 = "[\\p{L}\\p{N}.&\\-]+";
  const q = sq.match(new RegExp(QU + "\\s*(" + SEG + "(?:\\s+" + SEG2 + "){0,3})\\s*" + QU, "gu"));
  const t = foldKeep(s0).replace(/[,;:!?()]+/g, " ").replace(/[\u201C\u201D\u2018\u2019"]/g, " ").replace(/\s+/g, " ");
  if (q) { const c = cleanName(foldKeep(q[1])); if (c.length > 2) return { name: c.slice(0, 88), nipt }; }
  /* 2) «për [klientin] Emri», «nga Emri», «në emër të Emrit» — emëruesi i rolit dhe
     fjalët lidhëse të gjinisë («e», «s») përjashtohen para emrit, se goja i thotë.
     ROJA e dytë (e matur live 2026-11-26): forma vepruese «regjistro/krijo/shëno
     faturën e Ndërmarrjes X» nuk ka ndjelmë «për», prandaj vepra + emëruesi + gjinësia
     lejohen si parashtesë — pa të, emri i palë humbte dhe drafti mbetej «pa palë». */
  const NOUN = "(?:(?:klient|klientin|klienti|kliente?t?|furnitor|furnitorin|furnitori|furnitore?t?|palen|firmen|firma|kompaninen|kompania|nderrmarrje?n?|llogari?n?|fature?n?|fatures|hyrje?n?|hyrjes|dalje?n?|daljes|shpenzim[i]?|shpenzimit|dorezim|pagese?|pageses|klienti?|klientit|furnitorit|nderrmarrjes|kompanise|firmes)\\s+)*";
  const LIG = "(?:(?:e|s|se|te|sajte)\\s+)?";
  const VERB = "(?:(?:regjistro|regjistroni|krijo|krijoni|sheno|shenoni|vendos|vendose|fut|futni|dergo|ndrysho|ndryshoni|harto)\\s+)?";
  const re = new RegExp("\\b(?:per|nga|ne emer te|per firmen|per kompaninen|pale|" + VERB + ")\\s+"
    + NOUN + LIG + "(" + SEG + "(?:\\s+" + SEG + "){0,4})", "gu");
  let mm: RegExpExecArray | null;
  while ((mm = re.exec(t))) {
    const from = (mm.index || 0) + mm[0].indexOf(mm[1]);
    const c = cleanName(t.slice(from, from + mm[0].length + 24));
    if (c.length > 2) return { name: c.slice(0, 88), nipt };
  }
  return { name: null, nipt };
}
function kindOf(t: string): { kind: string; why: string } {
  if (/(shpenzim|derivate|karburant|qira|rroge?|ujjesjelles|drita|internet|telefon|reklam|marketing|taksa|hipotek|orenta|bankomat)/.test(t)) return { kind: "expense", why: "fjalë shpenzimi" };
  if (/(blerje|blerjes|furnitor|hyrje mall|arsye blerje|mall per shitje\?)/.test(t) && !/shit[ee]?/.test(t)) return { kind: "purchase", why: "fjalë blerjeje" };
  if (/(shitje|shitjes|klient|llogari|porosi|dorezim|fature per|arketime)/.test(t)) return { kind: "sale", why: "fjalë shitjeje" };
  return { kind: "sale", why: "pa shenja blerjeje/shpenzimi → shitje (parazgjedhja e dritës manuale)" };
}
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
function statusOf(t: string): { status: string; danger: string | null } {
  if (/(refuzo|refuzuar|hedh poshte|ansullo|jo kjo fature|s e pranoj|pa vlere)/.test(t)) return { status: "rejected", danger: "Dokumenti do shënohej i refuzuar. A je i sigurt që dëshiron ta refuzosh?" };
  if (/(postoje|postuar|postone|aprov|mirato|e miratuar|fatoje)/.test(t)) return { status: "posted", danger: null };
  return { status: "review", danger: null };
}
function itemsOf(raw: string, wo: number | null): Json[] {
  const t = foldKeep(String(raw || "")).replace(/\s+/g, " ");
  const m = t.match(/\b(\d+(?:[.,]\d+)?)\s*(njesi|copa|pes|kg|gram|litra?|m2|metra?|kuti|pallet)\b(?:\s*(?:per|me|@)\s*(\d[\d .,]*))?/i);
  if (!m) return [];
  const qty = Number(m[1].replace(",", "."));
  if (!(qty > 0)) return [];
  const priceM = m[3] ? numOf(norm(m[3])) : null;
  const unit = priceM !== null ? priceM : (wo !== null ? r2(wo / qty) : null);
  const after = t.slice((m.index || 0) + m[0].length, (m.index || 0) + m[0].length + 44)
    .replace(/^[\s.,;:-]+/, "").split(/\s+(?:per|me|pa|plus|total|tvsh|deri|ne)\b/i)[0].trim();
  const nm = (after || (t.match(/\b(?:per|me)\s+([A-Z][\p{L}]{3,24}(?:-[A-Z0-9]{2,8})?)/u) || [])[1] || "Vije nga zëri").slice(0, 120);
  return [{ name: nm, qty, unit_price: unit, line_total: unit !== null ? r2(unit * qty) : wo }];
}

/** Draft nga transkripti. `filled` shëndon burimin e ç'do vlere (rojë kundër shpikjes). */
function parseLocal(text: string, today: string): { draft: Json; filled: Record<string, string>; unclear: string[]; skipped: string[] } {
  const raw = String(text || "").slice(0, MAX_T);
  const t = norm(raw);
  const filled: Record<string, string> = {}, unclear: string[] = [], skipped: string[] = [];
  const kind = kindOf(t);
  const dt = dateOf(raw, today);
  const cur = curOf(t);
  const vat = vatOf(t);
  const p = partyOf(raw);
  const st = statusOf(t);
  const inv = invNumOf(raw);
  const items = itemsOf(raw, vat.wo);
  const dl = t.match(/(?:derit?\s*(?:me\s*)?|afat[iy]?\s*(?:i\s*)?(?:pageses)?\s*(?:derit?\s*)?(?:me\s*)?|skadence\s*(?:me\s*)?|mbyllet\s*(?:me\s*)?)(\d{1,2}(?:\s*(?:[.\/-]\d{1,2}){1,2}|\s*[a-z]{3,10})?(?:\s*\d{4})?)/i);
  const pd = t.match(/(?:paguar|pagesuar|u\s+marre|eshte\s+marre|u\s+krye|u\s+hetuar)\s+(?:me\s+|nga\s+|ne\s+)?([0-9a-z.,\/ -]{3,26})/i);
  const nt = foldKeep(raw).match(/(?:per shenim|shenim(?:i)?|arsye(?:ja)?|per qellim)\s*[:\-]?\s*(.{6,160})/i);
  const draft: Json = {
    kind: kind.kind, source: "manual", status: st.status,
    inv_num: inv || "", date: dt.date || "",
    counterparty_name: p.name || "", counterparty_nipt: p.nipt || "", country: "AL",
    total_wo_vat: vat.wo, vat: vat.vat, total: vat.total, currency_code: cur.code,
    paid: /(?:ska|jo|pa|endej|nuk|ende)\s+(?:e\s+)?paguar|e\s+papaguar/.test(t) ? false : /(?:esht|u)\s+(?:paguar|marre|krye|hetuar)|\bpaguar\b|\bpagesuar\b/.test(t),
    paid_at: "", pay_deadline: "", note: nt ? nt[1].trim().replace(/[\s.,;:]+$/, "").slice(0, 400) : "",
    items,
  };
  filled.kind = "rregull";
  if (dt.date) filled.date = "rregull";
  if (inv) filled.inv_num = "rregull";
  if (p.name) filled.counterparty_name = "rregull";
  if (p.nipt) filled.counterparty_nipt = "rregull";
  if (vat.wo !== null) { filled.total_wo_vat = "rregull"; filled.total = "rregull" }
  if (vat.vat !== null) filled.vat = "rregull";
  if (cur.said) filled.currency_code = "rregull";
  if (st.status !== "review") filled.status = "rregull";
  if (nt) filled.note = "rregull";
  if (dl) { const g = dateOf(dl[1], today); if (g.date) { draft.pay_deadline = g.date; filled.pay_deadline = "rregull" } }
  if (pd) { const g = dateOf(pd[1], today); if (g.date) { draft.paid_at = g.date; draft.paid = true; filled.paid_at = "rregull"; filled.paid = "rregull" } }
  const TRIG: Record<string, RegExp> = {
    "orë": /\bor[ee]?n?\b|\bore\b|\d{1,2}[:.]\d{2}\b|\bme\s+(?:ora|o\.)\s*\d/i,
    "prioritet": /\bprioritet|\burgjenc|\be rendes/i,
    "përgjegjës": /\bp[ee]rgjegj|\bcakto(?:ja)?\s+(?:person|punonj|pyet)/i,
    "kategori": /\bkategor/i,
    "adresë": /\badres/i,
    "titull": /\btitull/i,
    "përshkrim": /\bp[ee]rshkrim/i,
  };
  for (const k of Object.keys(TRIG)) {
    if (TRIG[k].test(t)) skipped.push(k + " — " + NOT_IN_SCHEMA[k]);
  }
  if (!dt.date) unclear.push(dt.unclear || "data mungon (p.sh. «më 3 dhjetor» ose «sot»)");
  if (vat.vat === null && vat.wo !== null) unclear.push("TVSH s'u përmend → regjistrohet pa TVSH (vat 0)");
  if (!p.name && /(?:fature|shpenzim|blerje)/.test(t)) unclear.push("palën s'e gjeta (emri i klientit/furnitorit)");
  return { draft, filled, unclear, skipped };
}
