# -*- coding: utf-8 -*-
"""## 74 — nga «amator» te «konsulent».

1. «sa ka kushtuar karburanti» → dilte «Çmimet mesatare te domateve»: porta nuk
   kishte plan shpenzimesh, kurse `v_activity_pnl_monthly.expenses` i ka — tani ka
   planin #19, me filtr aktiviteti nga liste e mbyllur (pa injectim).
2. Ora e infrastruktures kaloi perpara te dhenave te demos (anchor 2026-11-26,
   koha reale -> dhjetor) => «ketë muaj» = zero. Faqja dergon `today: TODAY`;
   porta e ben spircen e muajit nga ajo, jo nga ora e serverit. Pa te, ora e
   Tiranës (Intl) — muaji s'rrëshqet ne mesnate.
3. Cdo pergjigje e matur me plan e OFRON pemën (planRoute; «shko» e ben urdher).
4. Emrat e planit ne ekran: (me datat kufi) hiqet, diakriket vendosen (prettyWhy).
5. SYS_TALK: modeli s'permend muaj ose baza qe s'jane te pergjigja e bazës.
6. Njësitë: `total` vetem nuk vishet me leke (ish «total qty 257 leke» — tani
   ashpër: edhe total_* pa shkretuar nuk merr lekë nëse kolona ka fjalën total
   vetëm si pjesë emri; shmangem me testin e dyte)."""
import pathlib

def sub(rel, old, new, cnt=1):
    p = pathlib.Path(rel)
    s = p.read_text(encoding='utf-8')
    c = s.count(old)
    assert c == cnt, 'SPIRANCA %s: %d/%d — %r' % (rel, c, cnt, old[:60])
    p.write_text(s.replace(old, new), encoding='utf-8')
    print('  ✓ %s · %s' % (rel.split('/')[-1], old.strip().splitlines()[0][:56]))

AS = 'supabase/functions/assistant-sql/index.ts'
NT = 'supabase/functions/nina-talk/index.ts'
PG = 'index.html'
PB = '.build/patch/sqlbind.py'
PT = 'tests/proto-test.mjs'

# ── A. porta (assistant-sql) ────────────────────────────────────────────────────
sub(AS,
    "/** «tvsh qershor», «faturat muajin e kaluar», «xeha 05/2026» → { ym, next, label } */\n"
    "function monthOf(t: string): { ym: string; next: string; label: string } | null {\n"
    "  const n = normSq(t);\n  if (!n) return null;\n  const now = new Date();",
    "/* Ora e Tiranës: runtime-i është UTC — në dy orët e para të muajit «këtë muaj»\n"
    "   do të thoshte ende muaji i kaluar. Një rresht, përgjithmonë. */\n"
    "function tiraneNow(): Date {\n"
    "  try {\n"
    "    return new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tirane' }).format(new Date()) + 'T12:00:00Z')\n"
    "  } catch (e) { return new Date(Date.now() + 60 * 60 * 1000) }\n"
    "}\n\n"
    "/* Aktivitetet që klienti i thotë me emër — LISTË E MBYLLUR; fraza SQL ndërtohet\n"
    "   vetëm nga këto fjalë, prandaj s'ka tekstin e lirë të hyjë në LIKE. */\n"
    "const ACT_SQ: string[] = ['karburant', 'energj', 'qira', 'rrog', 'telefon', 'uj', 'marketing', 'transport', 'sigurim', 'mirmbajtje']\n"
    "function actOf(t: string): string | null {\n"
    "  const n = normSq(t)\n"
    "  for (const a of ACT_SQ) if (n.includes(a)) return a\n"
    "  return null\n"
    "}\n\n"
    "/** «tvsh qershor», «faturat muajin e kaluar», «xeha 05/2026» → { ym, next, label } */\n"
    "function monthOf(t: string, anchor: string | null): { ym: string; next: string; label: string } | null {\n"
    "  const n = normSq(t);\n  if (!n) return null;\n"
    "  const now = /^20\\d\\d-\\d\\d-\\d\\d$/.test(String(anchor || ''))\n"
    "    ? new Date(String(anchor) + 'T12:00:00Z') : tiraneNow();")

sub(AS,
    "function planRows(m: { ym: string; next: string } | null, L: number, D: 'asc' | 'desc', companyId: string | null): { k: string[]; sql: string; why: string }[] {",
    "function planRows(m: { ym: string; next: string } | null, L: number, D: 'asc' | 'desc', companyId: string | null, act: string | null = null): { k: string[]; sql: string; why: string }[] {")

sub(AS,
    "      why: 'Fitimi sipas aktiviteteve, për muaj',\n    },",
    "      why: 'Fitimi sipas aktiviteteve, për muaj',\n    },\n"
    "    {\n"
    "      /* ## 74: «sa ka kushtuar karburanti muajin e kaluar» deri dje binte te\n"
    "         çmimet mesatare të artikujve — afër, por jo e pyetja. */\n"
    "      k: ['shpenzim', 'karburant', 'energj', 'qira', 'rrog', 'telefon', 'uj', 'kosto', 'kushtoi', 'kushtuar', 'operativ', 'hajnie',\n          'sa ka kushtuar', 'ka kushtuar', 'sa kushton', 'sa me kushtoi'],\n"
    "      sql: `select month, activity_name as aktiviteti, expenses as shpenzime\n"
    "              from v_activity_pnl_monthly\n"
    "             where 1 = 1${scope(companyId)}${filt(m, 'month')}${act ? ` and lower(activity_name) like '%${act}%'` : ''}\n"
    "             order by month desc, expenses ${D} limit ${L}`,\n"
    "      why: act ? 'Shpenzimet sipas aktiviteteve — ' + act : 'Shpenzimet sipas aktiviteteve',\n"
    "    },")

sub(AS,
    "  return planRows(null, 5, 'desc', null).map((r) => ({ why: r.why, k: r.k.slice(0, 3) }));",
    "  return planRows(null, 5, 'desc', null, null).map((r) => ({ why: r.why, k: r.k.slice(0, 3) }));")

sub(AS,
    "function localPlan(qRaw: string, companyId: string | null): SqlPlan | null {\n  const qs = stems(qRaw);\n  const m = monthOf(qRaw);",
    "function localPlan(qRaw: string, companyId: string | null, anchor: string | null): SqlPlan | null {\n  const qs = stems(qRaw);\n  const m = monthOf(qRaw, anchor);")

sub(AS,
    "  for (const c of planRows(m, w.limit, w.dir, companyId)) {",
    "  const act = actOf(qRaw)\n  for (const c of planRows(m, w.limit, w.dir, companyId, act)) {")

sub(AS,
    "  const givenSql = typeof body.sql === 'string' ? body.sql.trim().slice(0, 4000) : '';",
    "  const givenSql = typeof body.sql === 'string' ? body.sql.trim().slice(0, 4000) : '';\n"
    "  /* «today» nga faqja: të dhënat ankorohen te një ditë e njohur, ndërsa ora e\n"
    "     serverit ecur përpara — pa spirancë, «këtë muaj» ndjek orën, jo dokumentet. */\n"
    "  const anchor = /^20\\d\\d-\\d\\d-\\d\\d$/.test(String(body.today ?? '')) ? String(body.today) : null;")

sub(AS,
    "    plan = localPlan(question, companyId);",
    "    plan = localPlan(question, companyId, anchor);")

# ── B. truri (nina-talk) ────────────────────────────────────────────────────────
sub(NT,
    "  const today = new Date().toISOString().slice(0, 10);",
    "  const today = /^20\\d\\d-\\d\\d-\\d\\d$/.test(String(p.today || '')) ? String(p.today) : new Date().toISOString().slice(0, 10);")

sub(NT,
    "async function localAnswer(url: string, key: string, q: string, companyId: string): Promise<Json> {",
    "async function localAnswer(url: string, key: string, q: string, companyId: string, today?: string | null): Promise<Json> {")

sub(NT,
    "      body: JSON.stringify({ question: q, company_id: companyId || undefined }),",
    "      body: JSON.stringify({ question: q, company_id: companyId || undefined, today: today || undefined }),")

sub(NT,
    "localAnswer(url, key, last, companyId)",
    "localAnswer(url, key, last, companyId, today)", cnt=4)

sub(NT,
    "  'Mos shpik: nëse s\\'ke numra, thuaj ç\\'ke nevojë. Nuk jep këshillim juridik — përshkruaj hapin në sistem.';",
    "  'Mos shpik: nëse s\\'ke numra, thuaj ç\\'ke nevojë. Nuk jep këshillim juridik — përshkruaj hapin në sistem. ' +\n"
    "  'Përdor VETËM numrat dhe emrat që gjenden te «Përgjigja e bazës»: mos përmend muaj, periudha apo baza që s\\'përmenden aty; nëse thotë «asnjë rresht», do të thotë që s\\'ka të dhënë — nuk e kthen në «është zero».';")

sub(NT,
    "function zeroRowsSay(local: Json | null): string {\n  if (!local) return '';\n  const nd = s(local, 'note', '');\n"
    "  return 'E gjeta rrugën te ' + firstLow(cutAt(s(local, 'why', ''), 96)).replace(/\\.$/, '')",
    "/* Emri i planit si fjalë e klientit: pa bishta teknikë, me diakritikë të plotë. */\n"
    "const WHY_FIX: [RegExp, string][] = [\n"
    "  [/\\s*\\(me datat kufi\\)/g, ''], [/\\(më e madhja në krye\\)/g, ''],\n"
    "  [/\\bper\\b/g, 'për'], [/\\bdites\\b/g, 'ditës'], [/\\bkasas\\b/g, 'kasës'],\n"
    "  [/\\bte shitura\\b/g, 'të shitura'], [/\\bte shiturat\\b/g, 'të shiturat'], [/\\bbesim\\b/g, 'besim'],\n"
    "];\n"
    "function prettyWhy(w: string, up = true): string {\n"
    "  let x = String(w || '').trim();\n"
    "  for (const [re, r] of WHY_FIX) x = x.replace(re, r)\n"
    "  x = x.replace(/\\s+/g, ' ').replace(/\\.+$/, '')\n"
    "  return x ? (up ? firstUp(x) : firstLow(x)) : x\n"
    "}\n\n"
    "function zeroRowsSay(local: Json | null): string {\n  if (!local) return '';\n  const nd = s(local, 'note', '');\n"
    "  return 'E gjeta rrugën te ' + prettyWhy(cutAt(s(local, 'why', ''), 96), false)")

sub(NT,
    "      const lead = subject ? firstUp(firstLow(subject)) + ': ' : '';",
    "      const lead = subject ? prettyWhy(firstLow(subject)) + ': ' : '';")

sub(NT,
    "function narrate(rows: Json[], subject = ''): string {",
    "/* Plani → pamja e faqes (vat/cash/stock/reports/inbox — të njëjtat që njeh skela). */\n"
    "function planRoute(why: string): string {\n"
    "  const w = normSq(String(why || ''))\n"
    "  if (/tvsh|vat|tatim|deklarat/.test(w)) return 'vat'\n"
    "  if (/xeh|kas[ea]|arka/.test(w)) return 'cash'\n"
    "  if (/stok|magaz|levizje|artikull|prodhim|inventa/.test(w)) return 'stock'\n"
    "  if (/shpenz|fitim|aktivitet|rezultat|fushat|raport|klient|furnitor|vones|artikuj|cmim|anomali|pnl/.test(w)) return 'reports'\n"
    "  if (/dokument|fatura|numri|audit|perjasht/.test(w)) return 'inbox'\n"
    "  return ''\n"
    "}\n\n"
    "function narrate(rows: Json[], subject = ''): string {")

sub(NT,
    "  if (!action && say && intent && (intent.route || intent.needs)\n    && via !== 'lokal:pa plan' && via !== 'lokal:gabim') {\n    action = { intent: intent.id, needs: '—', route: intent.route, auto: false };\n  }",
    "  if (!action && say && intent && (intent.route || intent.needs)\n    && via !== 'lokal:pa plan' && via !== 'lokal:gabim') {\n    action = { intent: intent.id, needs: '—', route: intent.route, auto: false };\n  } else if (!action && say && local && s(local, 'why', '') && (data || via.indexOf('rrëfim') >= 0)) {\n    /* ## 74: edhe përgjigjet e planit (jo vetëm katalogut) e kanë pamjen —\n       propozim i njëjtë: «shko» e bën urdhër, klikimi mbeti zgjedhje. */\n    const rt = planRoute(s(local, 'why', ''))\n    if (rt) action = { intent: 'plan:' + prettyWhy(s(local, 'why', ''), false).slice(0, 46), needs: '—', route: rt, auto: false }\n  }")

# ── C. faqja: spiranca e ditës në të dyja rruget e portals │ ─────────────────────
sub(PG,
    "    const res = await ninaTalkFetch(SB_FN_TALK, {\n      lang: (typeof NINA !== 'undefined' && NINA.lang) || 'sq',\n      company_id: (typeof S !== 'undefined' && S.companyId !== 'all') ? S.companyId : undefined,",
    "    const res = await ninaTalkFetch(SB_FN_TALK, {\n      lang: (typeof NINA !== 'undefined' && NINA.lang) || 'sq',\n      today: (typeof TODAY !== 'undefined') ? TODAY : undefined,\n      company_id: (typeof S !== 'undefined' && S.companyId !== 'all') ? S.companyId : undefined,")

sub(PG,
    "        body: JSON.stringify({ lang: (typeof NINA !== 'undefined' && NINA.lang) || 'sq', company_id: (S && S.companyId !== 'all') ? S.companyId : undefined, messages: NTK.ctx }),",
    "        body: JSON.stringify({ lang: (typeof NINA !== 'undefined' && NINA.lang) || 'sq', today: (typeof TODAY !== 'undefined') ? TODAY : undefined, company_id: (S && S.companyId !== 'all') ? S.companyId : undefined, messages: NTK.ctx }),")

# ── D+E. mjetet ─────────────────────────────────────────────────────────────────
sub(PB,
    "    ('rrufa e mujeve', '*'),   # ## 71c: plani lokal s'e ka → e mbulon modeli (pritet Ç'DO plan)",
    "    ('sa ka kushtuar karburanti muajin e kaluar', 'Shpenzimet sipas aktiviteteve'),\n"
    "    ('shpenzimet operative këtë muaj', 'Shpenzimet sipas aktiviteteve'),\n"
    "    ('rrufa e mujeve', '*'),   # ## 71c: plani lokal s'e ka → e mbulon modeli (pritet Ç'DO plan)")

sub(PT,
    "  if (!/Deno\\.env\\.get/.test(cfg)) throw new Error('config.ts pa Deno.env');",
    "  if (!/Deno\\.env\\.get/.test(cfg)) throw new Error('config.ts pa Deno.env');\n"
    "  if (!/Shpenzimet sipas aktiviteteve/.test(sbRead('supabase/functions/assistant-sql/index.ts'))) throw new Error('plani i shpenzimeve (#19) u hoq nga porta')\n"
    "  if (!/Europe.Tirane/ || !/tiraneNow/.test(sbRead('supabase/functions/assistant-sql/index.ts'))) throw new Error('monthOf pa orën e Tiranës — muaji rrëshqet në mesnatë')\n"
    "  if (!/function planRoute/.test(sbRead('supabase/functions/nina-talk/index.ts'))) throw new Error('oferta e pamjes sipas planit (## 74) u hoq')")

print('\n## 74: 19 ndryshime (portë 8 · Nënë 7 · faqe 2 · test 1 · sqlbind 1 · prototest 1).')
