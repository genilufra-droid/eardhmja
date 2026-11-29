import pathlib

P = pathlib.Path('/home/user/supabase/DEPLOY-LOG.md')
s = P.read_text(encoding='utf-8')
old = """### 69d · Ç'mbetet për të mbyllur raundin

1. `main` lokal = `df356fd`; GitHub = `30199e4` — **shtytja kërkon token** (s'ruhet kurrë në
   disk, dhe `ls-remote` pa kredenciale lexon: `30199e4a780c…`). Pas shtytjes:
   `update_edge_function(slug=assistant-sql, verify_jwt=true)` që ta pin-ojë te
   `assets/fn/assistant-sql.js` i `df356fd` (v12 → v13), dhe `sqlbind.py` pritet **11/11**.
2. Sekretet e ofruesve (6 kyçe) — vetëm nga përdoruesi; pastaj `vcheck.py` pret 200 + valë
   WAV në vend të 503."""
new = """### 69d · Publikimi dhe rripa (të matura)

* Shtytja: `30199e4..d72988b` · `git ls-remote` → `d72988b7bf94248597a12416d8b537930e546c7b`;
  token-i u përdor vetëm në rreshtin e komandës — `.git/config` pa kredenciale
  (`grep -c ghp_ .git/config` → **0**), `.build/.secrets/*` jashtë gjurmimit.
* Artefakti në CDN (jsdelivr, i pinjuar te SHA): **43 030 bait · `a9ba1d584108` == lokalja**,
  marre me `fetch` të plotë dhe krahasuar byte për byte.
* `update_edge_function(function_slug=assistant-sql, verify_jwt=true)` →
  **version 13 · ACTIVE** (para: v12). Pin:
  `…/eardhmja@d72988b…/assets/fn/assistant-sql.js`. Ky commit mban artefaktin; commit-i i
  dokumentacionit (ky) e përmban të njëjtin skedar — kontroll: `git show HEAD:assets/fn/…`
  ka të njëjtin hash me `d72988b`, prandaj s'ka nevojë për rrip tjetër.
* `.build/patch/sqlbind.py` kundrejt funksionit të gjallë: **11/11** (para rripit 5/11) —
  26 fatura të papaguara, 5 grupe dokumentesh, 35 fushata, 6 anomali çmimesh, 5 magazë,
  `cash_days` 0 rreshta (tabelë bosh, sjellje e ndershme), `rrufa e mujeve` → «pa plan».
* Rojat e faqes (nuk ndryshoi `index.html`): `proto-test` **644/644** · `nina-probe`
  **21/21** · `live-probe --url <publike> --login … --pwfile …` **15/15 · 0 gabime** ·
  `voicestates` **11/11** · `facecheck` **4/4** (reduced-motion pastër) · Pages
  **756 320 B · `123c95974f70` == lokalja**.

### 69e · E hapur

Sekretet e ofruesit për zërin e gjallë — `LLM_API_KEY`, `LLM_API_URL`, `STT_MODEL`,
`TTS_API_KEY`, `TTS_MODEL`, `TTS_VOICE` (6 kyçe). S'mund t'i shkruaj unë: vlerat vijnë nga
përdoruesi; sapo të jepen, `create_secrets` + `vcheck.py` (pritet 200 + valë WAV në vend
të 503). Asnjë kod s'ndryshon për to — `nina-voice` i lexon nga `Deno.env`."""
assert s.count(old) == 1, 'anchor 69d'
P.write_text(s.replace(old, new, 1), encoding='utf-8')
print('✓ 69d/69e · ' + str(len(s)) + ' kark')
