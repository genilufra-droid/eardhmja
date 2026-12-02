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
