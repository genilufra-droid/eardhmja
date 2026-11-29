import pathlib

P = pathlib.Path('/home/user/supabase/DEPLOY-LOG.md')
s = P.read_text(encoding='utf-8')

# 1) 68e, pika 2: tërhiqet nga "të hapura" — vetëm pjesa e seksionit 68 (anchors përsëriten)
head, tail = s[:s.index('## 68 ·')], s[s.index('## 68 ·'):]
old2 = """2. **`assistant-sql::about()`** (e matshme, e lanë në paqë): krahason vetëm rrënjën e fundit të
   një kyçi, prandaj «cilat fatura nuk janë paguar» i binde planit të numërimit të dokumenteve
   (kyçi `sa fatura` → rrënja e fundit `fatura`) dhe jo planit `fatura te papaguara`; në faqe
   s'ka efekt sepse `lateAnswer()` përgjigjet përpara. Rregullimi kërkon ndryshim të rendit të
   planeve + provë të re për çiftimin pyetje→plan, prandaj lihet për raundin tjetër."""
new2 = """2. **`assistant-sql::about()`** — **mbyllur në ## 69** (kyç i plotë + pikëzim, provë që
   ekzekuton artefaktin e shpërndarë)."""
assert tail.count(old2) == 1, 'anchor 68e2'
s = head + tail.replace(old2, new2, 1)

# 2) seksioni i ri
s = s.rstrip('\n') + """

## 69 · 2026-11-26 — Supabase: lidhja pyetje → plan te `assistant-sql` (kyç i plotë, pa hamendësime)

Kërkesa: «Implemento ca duhet supabase». Parë u mat ç'ka në projekt: `list_secrets`
(project `uqwcccvhihwzegntoikj`) kthen **vetëm 8 kyçet e platformës**
(`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEYS`,
`SUPABASE_SECRET_KEYS`, `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `CRON_SECRET`) — asnjë
`LLM_*`/`STT_MODEL`/`TTS_*`, prandaj `nina-voice` (v3 ACTIVE) kthen **503 + hint** me të drejtë:
talk-to-talk-i i gjallë s'mund të fiksohet nga kodi, i duhen çelësat e ofruesit nga përdoruesi.
Puna e mbetur pa kredenciale ishte pika 2 e `## 68e` — defekti i çiftimit pyetje→plan.

### 69a · Defekti, i matur te versioni i gjallë (para ndryshimit)

`about()`-i krahasonte **vetëm rrënjën e fundit** të një kyçi dhe `localPlan` ndalonte te plani i
parë që plasnte; korpusi 11-pyujesh kundrejt funksionit të deployuar (`v12`) dha **5/11**:

| pyetja | ç'bindte v12 (live) |
| --- | --- |
| cilat fatura nuk janë paguar | Numri i dokumenteve sipas llojit dhe statusi |
| kush na ka borxh | Çmimet mesatare dhe sasitë sipas artikullit |
| detyrimet e hapura të klientëve | Vonesat e pagesës sipas furnitorit |
| xehja e kasës / sa ka bërë fushata | (pa plan) |
| cilat magazina | Lëvizjet e stokut për artikull |

Në faqe s'ka efekt (`lateAnswer()` përgjigjet përpara); efekti është te ç'do klient tjetër
(që thërret funksionit direkt) — prandaj u rregullua aty, jo te lista e rendit.

### 69b · Rregulli i ri

* `coverPts(qs, k)` — 2 pikë për fjalë-për-fjalë, 1 pikë kur fjalja e pyetjes **mbi** rrënjën e
  kyçit (`arkë → arke ⊇ ark`); drejtimi i njëanshëm është thelbësor: leja anasjelltas bënte
  «kush» = «kushton» (dhe pyetja për çmimet e rritura binte te lista e çmimeve).
* `keyCovers` — të **gjitha** rrënjët e një kyçi duhet të gjenden: kyçet ruhen si fraze
  (`fatura te papaguara`), andaj një përputhje e vetme nuk mjafton.
* `localPlan` — pikëzim `100 + pikët` për ç'do kyç të mbuluar plot, fiton pikëzimi **jo rendi**;
  pa asnjë përputhje të plotë kthehet `null` → përgjigja «pa plan» me listën e aftësive
  (hamendësimi jepte tabelë tjetër, që është më keq se asnjë tabelë).
* `about()` u fshi (ishte i vetmi thërritës `localPlan`) — s'lihet kod i vdekur me defekt njohurie.
* Kyçe shtesë për forma natyrale: `fushata` · `rriti/ngriti/u rriten/mosperputhje cmimesh` (vëre:
  shqipja «rrit-» me dy r, jo «rit-» — testi e kapi) · `xehja`, `arke` · `kujt i kemi shitur` ·
  `detyrimet e klienteve` · `fatura qe nuk jane paguar`, `nuk jane paguar`, `kush na ka borxh`,
  `detyrimet e hapura`.

### 69c · Matjet pas ndryshimit (lokale)

* `python3 .build/bundle-fn.py assistant-sql` → `--tsc` **pastër** → `--emit`
  `assets/fn/assistant-sql.js` **43 030 bait** · `sha256[:12] a9ba1d584108`.
* `node tests/proto-test.mjs` → **644/644 · 0** (643 + 1). Testi i ri
  («lidhja pyetje → plan — kyç i plotë + pikëzim (bundle i shpërndarë)») **s'e rishkruan**
  logjikën: merr segmentin pa rrjet të artefaktit (`function scope` → `function validate`),
  e fut me `new Function` dhe ekzekuton `localPlan`-in që Supabase mban në runtime —
  19 pyetje reale (me gjurmë SQL: `is_paid`, `pay_deadline`, `cash_days`, `impressions`,
  `spread`, `warehouses`, `fiscal_state`, `vat_out`, `limit 5`, `09-01`) + 5 refuzime
  (`rrufa e mujeve`, `mira`, `x`, bosh, `a keni news`) + vetëlidhja e **18/18** planeve nga
  kyçet e veta + kontroll që bundle-i dhe burimi kanë numër njëjtë planesh (bundle i
  vjetër → dështon testi, që mos të matet kodi i gabuar).
* Krahasimi algoritëm i vjetër ↔ i ri mbi 164 pyetje (`.build/patch/plancmp.mjs`):
  30 ndryshime, të gjitha nga plan i gabuar → plan i saktë (p.sh. `magazin`/`cilat magazina` →
  Magazat, `pa pagese`/`jcime te hapura` → Faturat e shitjes, `arkiva` → Numri i dokumenteve);
  asnjë pyetje që bindej sakt nuk humbi planin.

### 69d · Ç'mbetet për të mbyllur raundin

1. `main` lokal = `df356fd`; GitHub = `30199e4` — **shtytja kërkon token** (s'ruhet kurrë në
   disk, dhe `ls-remote` pa kredenciale lexon: `30199e4a780c…`). Pas shtytjes:
   `update_edge_function(slug=assistant-sql, verify_jwt=true)` që ta pin-ojë te
   `assets/fn/assistant-sql.js` i `df356fd` (v12 → v13), dhe `sqlbind.py` pritet **11/11**.
2. Sekretet e ofruesve (6 kyçe) — vetëm nga përdoruesi; pastaj `vcheck.py` pret 200 + valë
   WAV në vend të 503.
"""
P.write_text(s, encoding='utf-8')
print('✓ ## 69 · ' + str(len(s)) + ' kark')
