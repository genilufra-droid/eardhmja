/* ── kuptim i shqipes pa model gjuhe: normalizim + rrënjë + muaj + top-N ─────────
   Shqipja fleksionon: «fatura/faturat/faturave/faturë», «arkën/arka/arkat»,
   «prodhim/prodhimi/prodhimit». Përputhja fjalë-për-fjalë dështonte te forma e
   gjashtë, prandaj këtu krahasohen RRËNJËT e normalizuara (pa diakritikë — ashtu
   si i kthen njohja e zërit në shfletues). */
const SQ_SUFFIX = ['uara', 'uesha', 'et', 'at', 'ave', 'ëve', 'as', 'ua', 'un', 'um', 'on', 'os',
  'ja', 'je', 'ri', 'ra', 're', 'me', 'te', 'ne', 'ni', 't', 's', 'a', 'e', 'i', 'o', 'u', 'ë'];

function normSq(t: string): string {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function stemWord(w: string): string {
  let x = w;
  if (x.length > 5) {
    for (const s of SQ_SUFFIX) {
      if (x.length - s.length >= 4 && x.endsWith(s)) { x = x.slice(0, -s.length); break }
    }
  }
  return x;
}

function stems(t: string): string[] {
  return normSq(t).split(' ').filter(Boolean).map(stemWord);
}

/** Pyetja (të stems) flet për një nga kyçat: përputhje e plotë ose me parashtesë ≥4 shkronja. */
function about(qs: string[], keys: string[]): boolean {
  for (const k of keys) {
    const kk = stems(k);
    if (!kk.length) continue;
    const key = kk[kk.length - 1];
    if (key.length < 3) continue;
    for (const w of qs) {
      if (w === key) return true;
      if (key.length >= 4 && w.length >= 4 && (w.startsWith(key) || key.startsWith(w))) return true;
    }
  }
  return false;
}

const SQ_MONTHS: [string, string][] = [
  ['janar', '01'], ['shkurt', '02'], ['mars', '03'], ['prill', '04'], ['maj', '05'], ['qershor', '06'],
  ['korrik', '07'], ['gusht', '08'], ['shtator', '09'], ['tetor', '10'], ['nendor', '11'], ['dhjetor', '12'],
];

/** «tvsh qershor», «faturat muajin e kaluar», «xeha 05/2026» → { ym, next, label } */
function monthOf(t: string): { ym: string; next: string; label: string } | null {
  const n = normSq(t);
  if (!n) return null;
  const now = new Date();
  const pad = (v: number) => String(v).padStart(2, '0');
  let y = (n.match(/\b(20\d\d)\b/) || [])[1] || String(now.getFullYear());
  let m = '';
  for (const [name, num] of SQ_MONTHS) if (n.includes(name)) { m = num; break }
  if (!m) {
    const d = n.match(/\b(1[0-2]|0?[1-9])\s*\/\s*(20\d\d)\b/);
    if (d) { m = pad(+d[1]); y = d[2] }
  }
  if (!m && /k(e|ë)te muaj|k(ty)?ij muaji|ky muaj|muajin keta/.test(n)) { m = pad(now.getMonth() + 1); y = String(now.getFullYear()) }
  if (!m && /muaj(in)? e kaluar|muaj paraprak|muaji i kaluar|para muaji/.test(n)) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    m = pad(d.getUTCMonth() + 1); y = String(d.getUTCFullYear());
  }
  if (!m) return null;
  const mi = +m, yi = +y;
  const ny = mi === 12 ? yi + 1 : yi, nm = mi === 12 ? 1 : mi + 1;
  return { ym: `${y}-${m}-01`, next: `${ny}-${pad(nm)}-01`, label: `${y}-${m}` };
}

/** Sa rreshta kërkon pyetja dhe në cilin rend (më të vegjlit / më të mëdhatë). */
function want(t: string): { limit: number; dir: 'asc' | 'desc' } {
  const n = normSq(t);
  const num = (n.match(/\b(\d{1,3})\b/) || [])[1];
  let limit = num ? Math.min(Math.max(+num, 1), 200) : 40;
  if (/\b(top|majore|me (te )?mira|me (te )?medha|me shume)\b/.test(n) && !num) limit = 10;
  const low = /\b(me (te )?(ulet|vogla|keq)|mali|min(?:imum)?|me e vogel|me te vogla|munges|mungon|mbetur|pa pagese)\b/.test(n);
  return { limit, dir: low ? 'asc' : 'desc' };
}

function filt(m: { ym: string; next: string } | null, col: string): string {
  return m ? ` and ${col} >= '${m.ym}'::date and ${col} < '${m.next}'::date` : '';
}

/** Rreshtat e planet: NJË burim i vetëm — ushqen si planet lokale ashtu edhe
    `capabilities`, që klienti të mos mbajë listë tjetër aftësish (pa dy të vërteta). */
function planRows(m: { ym: string; next: string } | null, L: number, D: 'asc' | 'desc', companyId: string | null): { k: string[]; sql: string; why: string }[] {
  return [
    {
      k: ['vones', 'manges', 'detyrim', 'hulur', 'aging', 'mbshtetje', 'sa kemi hulur', 'kush nuk ka pagesuar'],
      sql: `select p.name as furnitor, a.oldest_due, a.days_overdue, a.open_amount
              from v_supplier_aging a join counterparties p on p.id = a.counterparty_id
             where 1 = 1${scope(companyId, 'a.')}
             order by a.days_overdue ${D}, a.open_amount desc limit ${L}`,
      why: 'Vonesat e pageses sipas furnitorit',
    },
    {
      k: ['tvsh', 'vat', 'dft', 'deklarata', 'moms', 'tatim'],
      sql: `select month, vat_out, vat_in, round(coalesce(vat_out, 0) - coalesce(vat_in, 0), 0) as per_tatim,
                   n_sales, n_purchases, n_without_fic
              from v_vat_month where 1 = 1${scope(companyId)}${filt(m, 'month')}
             order by month desc limit ${L}`,
      why: 'TVSH mujore: dalje - hyreje, dhe dokumente pa FIC',
    },
    {
      k: ['fitim', 'humor', 'pnl', 'rezultat', 'aktivitet', 'performanc', 'marzh', 'sa kemi fituar'],
      sql: `select month, activity_name, sales, purchases, expenses,
                   round(sales - purchases - expenses, 0) as rezultati
              from v_activity_pnl_monthly where 1 = 1${scope(companyId)}${filt(m, 'month')}
             order by month desc, rezultati ${D} limit ${L}`,
      why: 'Fitimi sipas aktiviteteve, mujore',
    },
    {
      k: ['magazin', 'stok', 'sasi', 'mbingark', 'artikuj', 'nevoj', 'leverx', 'inventa', 'gjendja e mallrave'],
      sql: `select article_name, move, sum(qty) as sasia, sum(qty * coalesce(unit_cost, 0)) as vlera
              from v_rpt_stock where 1 = 1${scope(companyId)}${filt(m, 'occurred_on')}
             group by 1, 2 order by vlera ${D} nulls last limit ${L}`,
      why: 'Lëvizjet e stokut per artikull dhe lloj',
    },
    {
      k: ['fushe', 'marketing', 'klik', 'impresion', 'roas', 'agjensi', 'kanal', 'leads'],
      sql: `select name, channel, start_date, spend, impressions, clicks, leads, revenue_attributed,
                   round(revenue_attributed - spend, 0) as mbetje
              from campaigns where 1 = 1${scope(companyId)}${filt(m, 'start_date')}
             order by start_date desc limit ${L}`,
      why: 'Fushatat: spend kunder te ardhurave te attributed',
    },
    {
      k: ['perjasht', 'problem', 'e hapur', 'risk', 'dyshim', 'pritje'],
      sql: `select kind, count(*) as numri, min(days_open) as me_i_rifreshit, max(days_open) me_i_vjeter
              from v_open_exceptions where 1 = 1${scope(companyId)}
             group by 1 order by numri desc limit ${L}`,
      why: 'Perjashtimet e hapura (inventarizim i munguar, OCR besim i ulet)',
    },
    {
      k: ['cmim', 'anomali', 'shtrenjt', 'lir', 'konflikt'],
      sql: `select article, min_price, max_price, spread, suppliers
              from v_price_anomalies where 1 = 1${scope(companyId)}
             order by spread ${D} limit ${L}`,
      why: 'Anomalite e cmimeve midis furnitoreve',
    },
    {
      k: ['ark', 'xeha', 'para ne ark', 'depozite', 'terheqje', 'mbyllje', 'hapje', 'cila eshte xeha'],
      sql: `select day, state, opening, deposited, withdrawn, expected, declared, diff,
                   round(coalesce(diff, 0), 2) as diferenca
              from cash_days where 1 = 1${scope(companyId, '')}${filt(m, 'day')}
             order by day desc limit ${L}`,
      why: 'Xeha sipas dites: hapje + depozita - terheqje, diferenca ndaj numërimit',
    },
    {
      k: ['audit', 'kush e ndryshoi', 'kush e fshi', 'gjurm', 'ndryshim', 'veprim', 'kush e pagesoi'],
      sql: `select at, actor, action, left(payload::text, 140) as payload
              from audit_log where 1 = 1${scope(companyId, '')}${filt(m, 'at')}
             order by at desc limit ${L}`,
      why: 'Gjurma e auditi: kush, kur, çfarë',
    },
    {
      k: ['prodhim', 'sera', 'rendiment', 'batch', 'urdheres prodhimi', 'kosove'],
      sql: `select produced_on, line_name, batch_no, planned_qty, actual_qty, yield_pct,
                   round(cost_total, 2) as kosto, case when own_retail then 'veter' else 'jo' end as rrjeti, status
              from production_orders where 1 = 1${scope(companyId)}${filt(m, 'produced_on')}
             order by produced_on desc nulls last limit ${L}`,
      why: 'Urdhëresat e prodhimit: e planifikuar kundrejt të realizuarës, rendimenti',
    },
    {
      k: ['magazat', 'magazinat', 'cilat magazina', 'per magaz'],
      sql: `select w.name as magazina, count(s.id) as levizje,
                   round(coalesce(sum(s.qty * coalesce(s.unit_cost, 0)), 0), 2) as vlera
              from warehouses w
              left join stock_movements s on s.warehouse_id = w.id${companyId ? ` and s.company_id = '${companyId}'::uuid` : ''}
             where 1 = 1${scope(companyId, 'w.')}
             group by 1 order by vlera desc nulls last limit ${L}`,
      why: 'Magazat: lëvizjet dhe vlera e qarkullimit',
    },
    {
      k: ['artikull me i mire', 'top artikuj', 'me i shituri', 'shitjet per artikull', 'cilat artikuj'],
      sql: `select i.name as artikulli, sum(i.qty) as sasia, round(sum(i.line_total), 2) as shitje,
                   count(distinct d.id) as fatura
              from document_items i join documents d on d.id = i.document_id
             where d.kind = 'sale'${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             group by 1 order by shitje ${D} nulls last limit ${L}`,
      why: 'Artikujt sipas vlerës së shitjes',
    },
    {
      k: ['klient', 'bleres', 'partner', 'kush blen', 'klientet me te medha'],
      sql: `select p.name as klienti, count(d.id) as fatura, round(sum(d.total), 2) as vlera,
                   max(d.issue_date) as fatura_e_fundit
              from documents d join counterparties p on p.id = d.counterparty_id
             where d.kind = 'sale'${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             group by 1 order by vlera ${D} nulls last limit ${L}`,
      why: 'Klientët sipas vlerës së shitjeve',
    },
    {
      k: ['fatura te papaguara', 'pa pagese', 'sa me ka mbetur', 'detytime te klienteve', 'jcime te hapura'],
      sql: `select d.inv_num, p.name as klienti, d.issue_date, d.pay_deadline, round(d.total, 2) as totali,
                   (current_date - d.pay_deadline) as vonesa_dite
              from documents d left join counterparties p on p.id = d.counterparty_id
             where d.kind = 'sale' and coalesce(d.is_paid, false) = false${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             order by vonesa_dite desc nulls last limit ${L}`,
      why: "Faturat e shitjes që s'janë paguar, me vonesën në ditë",
    },
    {
      k: ['fiskal', 'fic', 'pafiskalizuar', 'byr', 'radhe', 'dergim', 'pa fike'],
      sql: `select d.inv_num, d.fiscal_state, d.fiscal_attempts, left(coalesce(d.fiscal_error, ''), 90) as gabimi,
                   d.issue_date, round(d.total, 2) as totali
              from documents d
             where coalesce(d.fiscal_state, '') <> 'ok'${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             order by d.issue_date desc nulls last limit ${L}`,
      why: "Dokumentet që s'kanë kaluar te BYR (gjendja, ratëkëmbjet, gabimi)",
    },
  ];
}

/** Etiketat e aftësive, nga e njëjta listë (që UI të mos mbajë version tjetër). */
function planCapabilities(): { why: string; k: string[] }[] {
  return planRows(null, 5, 'desc', null).map((r) => ({ why: r.why, k: r.k.slice(0, 3) }));
}

/** Planet lokale: të njëjtat përgjigje që prototipi i jep, plus muaji, top-N
    dhe 8 forma pyetjesh që deri tani kërkonin model gjuhe. */
function localPlan(qRaw: string, companyId: string | null): SqlPlan | null {
  const qs = stems(qRaw);
  const m = monthOf(qRaw);
  const w = want(qRaw);
  for (const c of planRows(m, w.limit, w.dir, companyId)) {
    if (about(qs, c.k)) return { sql: c.sql, why: c.why, rejected: null };
  }
  return null;
}

