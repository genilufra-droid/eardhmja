import pathlib, hashlib
log = pathlib.Path('supabase/DEPLOY-LOG.md')
entry = """
## 63 · 2026-11-29 — deploy *inline* pa token: nina-talk v9 · nina-voice v1 · assistant-sql v10

**Zbulimi që thyeu bllokimin.** Dy raunde me radhë thashë se deploy-i kërkonte token GitHub-i.
S'është e vërtetë për Edge Functions: connector-i Supabase i merr trupat direkt
(`create_edge_function` / `update_edge_function` me fushën `body`). Token duhet vetëm për
**faqen** (Pages = `index.html` + `assets/`). Kjo ndryshoi rendin e punës: funksionet shkojnë
tani, faqa kur të vijë momenti i tokenit.

### Ç'u deployua (projekti `uqwcccvhihwzegntoikj`)

| funksion | versioni | trupi | `verify_jwt` |
|---|---|---|---|
| `nina-talk` | **v9** | 36 020 B, artefakti `assets/fn/nina-talk.js` i vendosur plotësisht brenda | `true` |
| `nina-voice` | **v1** | 23 942 B inline (`83fb8710-7032-4be8-80ff-63c4f485ecfb`) | `true` |
| `assistant-sql` | **v10** | trupa i re i planit 18-planësh | `false` (autorizon vetë) |

### Ndryshime në kod që solli v9 (përgjigje direkte ndaj ankesave)

1. **`SMALL_TALK` + hapi 1.5 në `handle()`.** Ankesa «duket amator» kishte shkak konkret:
   `përshendetje` bindej te planet e të dhënave dhe kthente «Këtë pa model gjuhe s'e
   përgjigja dot. Di: …». Tani përshëndetja, «kush je», «faleminderit» dhe «cfarë di»
   përgjigjen vetë, pa rrjet. Veto `hasDataWord()` me **barazi rrënjësh** — jo me
   parashtesë: `hitsQ` e lejon «kush» të bllokohet nga «kushton» (`kushton.startsWith('kush')`),
   gjë që e hante pyetjen «kush je?».
2. **`matchSeq`: prefiksi lejohet edhe për kyçe multi-fjalësh** kur të dyja anët kanë ≥4 karkë
   («në kohë reale» → `reale` vs `real`). Para kësaj rregulli mbahej vetëm për kyçe njëfolorë.
3. **`sync.realtime` u ndreq dy herë:** `anti` u ngushtua në `['mbyll']` (pse `ark`/`xeh`
   e përpinin «puna e arkës në kohë reale»), dhe `b` mori `kohe`/`real`. `a` shtoi
   `te dhenat`, `hyne`, `me vones`, `ngadal`, `vonese`. Tani:
   «a po të hyjnë të dhënat me vonesë» → `sync.realtime [migrate]` dhe
   «a po hyjnë faturat me vonesë» → `report.debt [cash]` (nuk vjedh raportin e pagesave).
4. **Mesazhet e dështimit u rishkruan** pa «mungesë model gjuhe si justifikim»: tani
   Jepshembuj të qartë + çfarë lexon (`lexoj: …`).

### 0016_rpt_items_keys.sql — pamja i jep kyçet që SQL-ja pret

`sa kushton farë domate` kthente **HTTP 400 · column "s.article_id" does not exist**. Plani
bashkonte `articles` me `v_rpt_items.article_id`, dhe pamja (0002/0007) nuk e kishte.
Zgjidhja u bë në bazë, jo vetëm në plan: `v_rpt_items` tani nxjerr `article_id`,
`occurred_on` (alias i `issue_date`, emri që përdor `v_rpt_stock`) dhe `unit_cost`.
Kjo shërben dy herë: plani ynë dhe **ç'do SQL që gjeneron një LLM** — të tre emrat janë
ato që një model i shkruan natyrshëm. `create or replace view` ruan oid-in → 21 grantet
nga 0009 dhe RLS mbetën (e kontrolluar me `information_schema.role_table_grants`).
Në të njëjtin editim u ndreq plani i dytë i kasës (`day_date`/`opening_cash`/`counted_cash`
→ kolonat reale `day`/`expected`/`declared`/`diff`/`state`, plani 400onte) — ky rregullim
është në `assets/fn/assistant-sql.js` (40 883 B) por **s'është deployuar ende**: v10 live
i shmang gabimet falë 0016 + planit të parë të kasës që e ka çelësin `ark`. Do të nisë me
deploy-in tjetër.

### Si u mat

```
.build/patch/vcheck.py      nina-voice: 405 GET · 401 pa Bearer · 503+hint me JWT  ✓
.build/patch/plansql.py     18 planet e_bundle-it ekzekutohen një nga një te baza   ✓ 3→0 të thyer
.build/patch/acheck.py      assistant-sql LIVE: 5 pyetje + capabilities=18 plane     ✓
.build/patch/why.py          nina-talk LIVE me JWT real: ç'dsheh përdoruesi tani       ✓
.build/nina-probe.py         21 pohime kundër funksionit LIVE                        ✓ 21/21 (para: 20/21)
node tests/proto-test.mjs                                                   ✓ 633/633
python3 .build/bundle-fn.py --tsc && --emit                                 ✓ tsc pastër, 0 import të jashtëm
python3 .build/pages-export.py --check                                      ✓ 23 ↔ 23 skedarë
```

Rreshtat live pas v9: `përshendetje` → përshëndetje reale · `cilat fatura nuk janë paguar`
→ `lokal+rrëfim:report.debt` me 117 fatura / 12 302 033,57 L · `a mund ta marr numrin e BYR`
→ `katalog · org.info` · `gjendja e stokut` → rreshta realë · `sa kushton farë domate`
→ `katalog · report.price` (rrugë e saktë; 27 rreshta me çmime i ka `assistant-sql`).

### Ç'mbetet hapur (s'është fshehurje, është varësi nga të dhëna që s'i kam)

- **Faqja e publikuar** është ende `351d487e18eb` (717 684 B) — pa `ntkInline`, `#ntkHost`,
  `__ntkRepaint`, `Dikto`, `nina-voice`. Prandaj «2 asistentë» dhe pamja «amator» duken ende:
  kodi është degë, jo faqe. Duhet **token GitHub** për `git push` (një përdorim, i fshirë menjëherë).
- **Talk-to-talk real**: `nina-voice` është i ngritur dhe sillet saktë, por pa
  `LLM_API_KEY`/`LLM_API_URL`/`STT_MODEL`/`TTS_MODEL`/`TTS_VOICE` (sekrete projekti) nuk ka
  ASR/TTS — kjo është arsyeja e vetme, dhe 503+`hint` e thotë vetë. Udhëzuesi që dërgove
  (Groq `whisper-large-v3` + Gemini TTS, si te «Axhenda Online») përputhet me këtë kontratë:
  më jap çelësat, i vendos me `create_secrets`.
- Chromium i këtu: 0 rezultate për `sq-AL` në Web Speech API — matje, jo dyshim.
"""
t = log.read_text(encoding='utf-8')
assert '\n## 63 ·' not in t
log.write_text(t.rstrip() + '\n' + entry.lstrip('\n'))
h = hashlib.sha256(pathlib.Path('assets/fn/nina-talk.js').read_bytes()).hexdigest()[:12]
print('DEPLOY-LOG.md →', len(log.read_text().splitlines()), 'rreshta')
print('sha256(assets/fn/nina-talk.js)[:12] =', h)
