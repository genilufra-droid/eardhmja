import pathlib
rd = """### 3i″ · Raundi 3 — një sipërfaqe, me root-sh në shqip, me zë të vërtetë (të matura 29-11-2026)

Ankesa e përdoruesit: «duket amator», «ka 2 asistentë», «nuk e kupton shqipen», «nuk është
bashkëbisedim i gjallë». Katër to u trajtuan një nga një, me matje:

- **Një sipërfaqe.** Flluska në cep është hyrja; karta e pamjes «Asistenti AI» e mount-on
  **të njëjtin** dok zëri (`ntkInline` → `#ntkHost`) dhe të njëjtën fijë (`S.chat[chatKey()]`).
  Butoni i mikrofomit (`micAsk`) nuk nis më një dritare tjetër: e fut diktimin në të njëjtën
  bisedë. `ninaPaint()` e rifreskon kartën me guard-in `window.__ntkRepaint` (pa të:
  `render()` → `ninaPaint()` → `render()` = bllokim i faqes, i matur në sandbox).
- **Kuptim i vërtetë shqipje (pa model gjuhe).** Katalogu 19-intent kthehet në përputhje
  rrënjësh: `normQ` (hiq diacritikët) + `stemQ` + `matchSeq`. Rregulli: barazi e sakte ose
  **përputhje filli në të dyja drejtimet** (`ark`~`arken`, `punonje`~`punonjes`, `sa`~`sasi`);
  kyçet me disa fjalë kërkoasin varg të njëpasnjëshëm. Pse: me nënvargje të lira «gjendja e
  stokut» merrte intentin e ftessave (`ftes` ⊂ `gjend` — shkronjat f-t-e-s gjenden të gjitha
  brenda), kurse «hap arkën» nuk njihej sepse kërkohej vetëm fjala e fundit.
  `via` tani mban emrin e planit (`lokal+rrëfim:report.vat`, `…:report.debt`); kur pyetja s'ka
  intent, teksti i papërpunuar dërgohet te `assistant-sql` dhe në përgjigje renditen aftësitë
  reale (`local.plans`) — një listë e vetme planet (`planRows()` → 18 plan) ushqen edhe
  `localPlan()` edhe `planCapabilities()`, që porta të mos mbajë dy lista pyetjesh.
- **Zë i gjallë, me rrënjë në server.** Funksioni i ri `nina-voice` (Edge, nën JWT):
  `POST {op:'asr', audio:<base64>, mime, lang}` → `{ok, text, ms, model}`;
  `POST {op:'tts', text, voice, format, speed}` → `audio/mpeg`; 12 MB maksimumi, pa
  `bytesToB64` të vdekur, pa sekrete në artefakt. Kur çelësat mungojnë kthen **503 me emrat e
  saktë** (`LLM_API_KEY`/`LLM_API_URL`, `STT_*`, `TTS_*`) + tekstin rezervë, dhe faqja e shkruan
  atë në `ntkSt().voice` (`off|gati|pa-çelës|gabim-<status>`) — gjendja e zërit lexohet, nuk
  shpiket. Chromium pa `sq-AL` (0 rezultate, e matur) kalon te ASR-ja e serverit
  (`asrWhy='browser:pa-shqip'`); TTS zgjedh zërin me `ttsPick(ttsVoices())`.
- **Përgjigje asnjëherë e bllokuar.** `ninaAsk()` e ndërton fillimisht përgjigjen nga
  `answerEx()` (e menjëhershme, me zë kur `voiceCfg().on`), pastaj e pasuron me portën e vërtetë;
  shënnja `m.upgradeAt` e pengon shkrimin në mesazh të çfarëdoshëm nëse fija ka lëvizur.

Ikona pa font të veçantë: butonat kanë emra («🎤 Dikto», «⌕ Gjej», «▶ Lexo») që të mos mbeten
katrorë kur mungon fonti emoji — dhe pullat e pyetjeve u hoqën nga karta (rregulli
«NINA pa SUGJERIME» vlen edhe për pamjen e plotë).

"""
p = pathlib.Path('README.md'); s = p.read_text(encoding='utf-8')
anchor = "## 4. Kontrolli (para çdo shtytjeje)"
assert s.count(anchor) == 1
s = s.replace(anchor, rd + anchor, 1)
o = "python3 .build/pages-export.py                     # deploy-out/ (22 skedarë, të njëjtë me Pages) · --check"
if s.count(o) == 1:
    s = s.replace(o, "python3 .build/pages-export.py                     # deploy-out/ (23 skedarë — +assets/fn/nina-voice.js) · --check\n"
                     "python3 .build/bundle-fn.py nina-talk assistant-sql nina-voice   # rigrumo (.build/functions)\n"
                     "python3 .build/bundle-fn.py --tsc  nina-talk assistant-sql nina-voice   # tipe: pastër\n"
                     "python3 .build/bundle-fn.py --emit  nina-talk assistant-sql nina-voice   # assets/fn/*.js (ri-emit KËRKON rigrumbullim paraprak)", 1)
p.write_text(s, encoding='utf-8')
print('✓ README: +§3i″ (%d kark) · + komandat e bundle-fn te §4 · §4 llogarit 23 skedarë' % len(rd))

dl = """
## 62 · Raundi 3 — një sipërfaqe, kuptim në shqip, `nina-voice` (2026-11-29; të matura, të pashpallura)

### 62a · Ndryshimet (dega vendore; `nina-talk` e publikuar ende v6)

- `index.html`: 707 426 → **722 705 kark**. `ninaHtml()`/`ninaInner()` ruajnë një fijë;
  `ntkInline` mount-on dok-un te `#ntkHost`; `micAsk` → i njëjti bisedë; `ntkPaintHist` vizaton
  flluskat e njëjta brenda dok-ut; `ntkSrNew.onerror` (`language-not-supported`) → ASR serveri;
  `ntkSay` degë `tts==='server'`; `ninaAsk` = përgjigje e njëkohshme + pasurim nga porta
  (`upgradeAt`); guard `__ntkRepaint`.
- `nina-talk/index.ts` (597 rreshta): `matchSeq` me varg rrënjësh + `scoreQ`; `detectIntent`
  kërkon ≥1 kyç te `a`; +3 intent (`report.documents`→`inbox`, `report.price`→`reports`,
  `org.info`→`settings`); `cash.open`/`cash.close` me `anti`; `doc.pay` i ngushtë (pyetjet
  e mbshtetjeve shkojnë te raporti); `via` mban emrin e planit.
- `assistant-sql/index.ts` (1 036 rreshta në bundle): `planRows()` = **18 plane** (burim i vetëm:
  + dokumente sipas llojit, + kasa sipas ditëve, + çmime për artikull); `planCapabilities()`;
  `body.capabilities`; `cash_days` te `ALLOWED`.
- `nina-voice/index.ts` (i ri): ndërmjetës ASR/TTS mbi çfarëdo ofruesi OpenAI-compatible;
  JWT detyrim, 12 MB, 503 me emrat e çelësave kur mungojnë. Artefaktet: `nina-talk.js`
  31 552 · `assistant-sql.js` 40 325 · `nina-voice.js` 23 942 bait; `node --check` pastër,
  0 import të jashtëm, 0 sekrete.

### 62b · Matjet e raundit

- `tests/proto-test.mjs` → **633/633** (u përditësuan dy kontrolle: planet numërohen te
  `planRows()`/`why:` jo më me `one(/`; kontrolli i artefaktit lejon intentin e detektorit të ri).
- Ekzekutim i artefaktit `nina-talk.js` me rrjet stub: 15/22 pyetje shqipe marrin intentin e
  saktë (mbyll arkën→`cash.close`, hap→`cash.open`, «cilat fatura nuk janë paguar»→`report.debt`,
  «sa fatura kam»→`report.documents`→`inbox`, «numri i BYR tonë»→`org.info`, «sa kushton farë
  domate»→`report.price`, «top 10 artikuj»→`report.stock`); «përshëndetje»/«farë mund të pyes»
  → pa intent (shtyn aftësitë); asnjë thirrje jashtë instancës.
- `nina-probe.py` mbi **të publikuarën (v6)** → 21/21 · `live-probe.py --login` mbi të
  publikuarën → 15/15 · `pages-export.py --check` → 23/23 skedarë, 0 rrjedhje.
- Mbi `deploy-out/` me `http.server` (hyrje reale si `arjan.lala@autopilot.al`): `#msgs .msg` 8
  = `#ntkHist .nina-row` 8, `.nina-fab` 1, `.nina-panel` `display:none`, `.chat .chip` 0,
  0 gabime faqeje (`nina-talk` v6, `nina-voice` jo i deployuar → `voice=gabim-0` = gjendje e
  saktë, jo e maskuar).

### 62c · Ç'mbetet hap (asgjë e spikatur nuk u bë pa leje)

1. **Deploy**: `nina-talk` + `assistant-sql` (artefakte të reja) dhe `nina-voice` (funksion i ri) —
   duhet token GitHub për shtytje dhe `deploy-fn.py` për montim.
2. `nina-voice` kërkon `supabase secrets set LLM_API_KEY=… LLM_API_URL=…/v1 STT_MODEL=… TTS_MODEL=… TTS_VOICE=…`;
   pa to zëri mbetet browser + tekst (503-i e thotë vetë).
3. Të dhëna: `cash_days` 0 rreshta, `v_rpt_items`/`v_vat_month` bosh → planet e kasës dhe të
   artikujtvizatojnë «asnjë rresht» derisa të zgjerohet seed-i.
4. `ninaAsk` ende mban `answerEx()` si rezervë; kur deployohet porta e re, `via` vendoset nga
   `nina-talk` (parandalon tekstin e dyfishtë në flluskë).
"""
q = pathlib.Path('supabase/DEPLOY-LOG.md'); t = q.read_text(encoding='utf-8')
q.write_text(t.rstrip('\n') + '\n' + dl, encoding='utf-8')
print('✓ DEPLOY-LOG: +## 62 (%d rreshta)' % dl.count('\n'))
