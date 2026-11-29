#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""## 68 në DEPLOY-LOG + rregullimi i dy rreshtave të VJETËR në README (700 ms · dy
mikrofona). Ç'do pohim mban numrin e matura, jo premtime."""
import io

LOG = 'supabase/DEPLOY-LOG.md'
log = io.open(LOG, encoding='utf-8').read()
assert log.rstrip().endswith('`SpeechRecognition`, prandaj mikrofoni matet si `asr:\'none\'`.') or 'asr:\'none\'`.' in log[-400:], log[-200:]
assert log.count('## 68 ') == 0

ENTRY = """
## 68 · 2026-11-29 — ritulli i pipeline-it të zërit: 3 s deri në fund, ndërprerje e vërtetë, X që fshin, asnjë gjysmë-fjalë

Kërkesa (shqip, me fjalët e përdoruesit): «përmirësoje të kuptojë më mirë shqip · të ndalojë kur
useri flet · të zhduket kur useri klikon X · të dëgjojë userin deri në fund dhe të presë 3 sekonda
kur useri nuk flet më, te vazhdojë ekzekutimin · të jetë inteligjente të dëgjojë dhe të shfaqë
ç'kërkon useri, jo ç'mendon vete». Pesë defekte u lexuan nga kodi (jo nga hamendja), pesë u mbyllën.
`index.html` 741 222 → **755 883 kark** (+267/−37 rreshta); `tests/proto-test.mjs` +201/−22.

### 68a · Ç'ndryshoi

1. **Deri në fund, pastaj 3 s.** `NTK.tail: 700 → **3000**`; radha s'mbyllet më nëse ka rezultat
   interim në pritje (`NTK.itm`, vendosur në `r.onresult` dhe pastruar në `ntkSrStop`/`ntkBegin`)
   ose nëse heshtja nuk ka filluar pas të folurit të fundit (`Date.now() - NTK.lastFinal >=
   tail - 60`). Kapaku i radhës 32 s → **45 s** (fjalimi i ngadalshëm s'pritet në mes).
2. **Ndërprerja me vërtetë.** `ntkSay` nuk e mbyll më mikrofonin gjatë leximit (`ntkSrStop(true)`
   vetëm kur handsfree është fik; përndryshe `ntkSrStart()`), `ntkFrame` shuan gojën pas **3
   kuadrash** zë (~60 ms, para 6), dhe `r.onresult` e shuan sapë dëgjon ≥2 fjalë që s'janë jehonë
   e vargut që Nina po lexon (`ntkEcho`, prag 0.6 — përndryshe altoparlanti e shkëputej vetë) dhe
   i **ruan ato fjalë** në radhën e re (`ntkBarge(heard)` → `NTK.fin/seg`). `ntkStopTalk()` bëhet
   dera e vetme e shuarjes: browser + `NTK.audio` i serverit + `ninaStopSpeak()` (fytyra).
   Goja e serverit mban handle (`NTK.audio = a`) që të mos vazhdojë pas X-it.
3. **X → `ninaVoiceStop()`.** Para ishte `at('ntkX', () => ninaTalkStop())`, që lënt
   `NINA.speaking`, diktimin e fushës dhe MediaRecorder-in e serverit gjallë. Tani: `ntkStopTalk`
   + `NTK.abort` + `ninaTalkStop` + `ninaStopListen` + `NINA.dict` (regjistrohet te `micAskRun`) +
   ndalimi i `NTK.rec2`; pastrohen `NTK.fin/seg/itm/sayNow`, `st.go`, `NINA.busy`, fusha e dok-u,
   dhe `data-state`; `ninaPaint()` e kthen fytyrën në `idle`. `ntkAsk` e vonë kthehet `''`
   (radhën e ka prerë X ose ndërprerja → s'lexohet, s'shkruhet), `ntkSay` me `NTK.on` false
   kthen `{state:'off'}`. `NTK.talkOff` çregullohet te `ninaTalkStart`/`ntkBegin`.
4. **S'vepron me gjysmë-fjalë.** `ntkWhole(txt)` në **të dyja** dyert (`ntkEnd` dhe
   `ntkRecStopAsk`, pra njëjtë për browser SR dhe ASR serveri): <2 fjalë, fjalë varëse në fund
   («dhe», «për»), ose pa temë të njohur jashtë dritares së hapur → `state:'partial'`, fragmenti
   echoohet në dok («Të dëgjova «…» — mbaroje fjalinë»), radha mbetet e hapur, **asnjë numër nuk
   llogaritet dhe asnjë pamje nuk hapet**. Urdhrat e widget-it kalojnë nga `ninaCmdOf`: vetëm
   folja në krye (ose fjali ≤3 fjalë), ≤5 fjalë, pa fjalë pyetëse — «cila kompani ka më shumë
   fatura» s'navigon më te ndërruesi i kompanisë.
5. **Një mikrofon e njëherë.** `micAsk` (fusha e pyetjes) nuk e hap më diktimin paralel kur dok-u
   e ka kanalin (`NTK.on && NTK.mic==='granted'` → `ntkBegin('ask-field')`, pa `setTimeout`
   për `ninaTalkToggle(true)` që hapej mbi të); `ninaListen()` bën të njëjtin dorëzim; kur dok-u
   s'ka mikrofon, diktimi mbetet rruga kryesore, dhe nëse as ai s'ka ç'të dëgjojë hapet dok-u
   (ASR e serverit). `ninaAfterReply` lexon vetëm kur radha s'është e dok-u (`NTK.localTurn`,
   try/finally te `ntkLocal`) — e njëjta përgjigje s'thuhet dy herë nga dy motorra.

### 68b · Shqipja e dëgjuar

- `ninaSqRepair(q)` (para analizës, **jo** në flluskë: në fijë lexohet ai që tha personi):
  «ti vi sh e» → `TVSH`, `by r` → `BYR`, `n.i.p.t` → `NIPT`, «dy mijë» → `2000`,
  «faturën/fature» → `fatura`, «arkën» → `arka`. `ninaLangOf` lexohet mbi tekstin e rregulluar
  (pa diakritikë prapë shqip), `answerEx`/`sayFor`/`ninaThink` marrin `qa` — një trur për
  të gjitha hyrjet.
- `NTK.wake` merr edhe `nine|nena` (ASR e dëgjon «Nina» kështu).
- Dok-u dërgon `prompt` te `nina-voice` (fjalor 233 karkë: TVSH/fatura/NIPT/xeha/deklarata/
  muajt); porta e re e përdor atë (me 224 karkë kufi) dhe bjen te lista bazë pa të —
  `assets/fn/nina-voice.js` u ri-emitua (29 302 → **29 560 bait**, `tsc` pastër, 0 import të
  jashtëm).

### 68c · Matjet

- `node tests/proto-test.mjs` → **643/643** (6 kontrolle të reja: bishti 3 s + interim + dorëzim
  njëherësh; ndërprerja VAD/fjalë/jehonë; X-i me 14 pohime + «përgjigja e vonë s'lexohet»;
  `ntkWhole` 5 matje dere; `ninaCmdOf`/`ninaSqRepair` 9 raste; «një mikrofon e njëherë»;
  prompt-i te ASR-ja e serverit, me 2 thirrje të reja te koka e `nina-voice` që tani
  ekzekuton bundle-in e depozitës).
- `.build/patch/voicestates.py` mbi `http://127.0.0.1:8099` (Chromium real): **11/11** —
  `idle·none/none`, `dok→listen·ninaRing`, `dok→speak·ninaBreath`, `dok→think·ninaTilt`,
  X → `on:false · mode:off · fin/seg/itm empty · hidden · mood=idle · faceAnim=none`,
  `tail:3000`, pas 2 kuadrash ende flet / pas 3 kuadrash `speechSynthesis.speaking=false`,
  fragmenti `dhe` → `partial` pa radhë të re; **0 gabime faqeje**. Prova:
  `.build/proof/68-voice-states.png`.
- `.build/live-probe.py --login` (sesion i vërtetë, lokalja) → **pohime R2 15/15 · 0 gabime ·
  0 kërkesa te `supabase.co` jashtë konfigurimit**; `.build/live-probe.py` pa sesion → 0 gabime.
- `.build/nina-probe.py` (porta e publikuar `nina-talk` v14) → **21/21** — asnjë regresion nga
  `qa`/`ninaCmdOf`. `.build/pages-export.py` → 23 skedarë · 17 tabela · «✓ asnjë rrjedhje».

### 68d · Të hapura (të matura, jo premtime)

1. **Publikimi**: duhet shtytje në GitHub (token jepet vetëm nga përdoruesi, nuk ruhet
   kurrë) dhe pastaj `python3 .build/deploy-fn.py <SHA> nina-voice` për të rirregulluar
   pin-in (v2 → v3), që `prompt`-i i klientit të dëgjohet nga porta. `index.html` publik
   ende `568624f8c1e1` = para këtij ritulli.
2. **Talk-to-talk i gjallë**: `nina-voice` kthen 503 derisa të jepen `LLM_API_KEY`/`LLM_API_URL`/
   `STT_MODEL` dhe `TTS_API_KEY`/`TTS_MODEL`/`TTS_VOICE`; pa to zëri është `speechSynthesis` i
   shfletueshit dhe dëgjimi tek ASR-së së browserit (Chromium i sandbox-it: 0 rezultate për
   `sq-AL`, prandaj matet `asr:'none'`).
3. **`assistant-sql::about()`** (e matshme, e lanë në paqë): krahason vetëm rrënjën e fundit të
   një kyçi, prandaj «cilat fatura nuk janë paguar» i binde planit të numërimit të dokumenteve
   (kyçi `sa fatura` → rrënja e fundit `fatura`) dhe jo planit `fatura te papaguara`; në faqe
   s'ka efekt sepse `lateAnswer()` përgjigjet përpara. Rregullimi kërkon ndryshim të rendit të
   planeve + provë të re për çiftimin pyetje→plan, prandaj lihet për raundin tjetër.
"""
io.open(LOG, 'a', encoding='utf-8').write(ENTRY.lstrip('\n'))

R = 'README.md'
r = io.open(R, encoding='utf-8').read()


def rep(old, new, label):
    global r
    assert r.count(old) == 1, (label, r.count(old))
    r = r.replace(old, new)
    print('✓', label)


ROW_OLD = """| **Nina fol me ty, ti flet me Ninën** | pulsanti i parë „Fol\" — VAD në AudioWorklet (5 kuadër për fillim, 700 ms për fund), ndërprerja (barge-in) gjatë të folurit, `POST /functions/v1/nina-talk`, dhe teksti si rrugë rezervë kur mikrofoni refuzohet (`state: text-only`) | `node tests/proto-test.mjs` → rreshtat `R2 ZË` |"""
ROW_NEW = """| **Nina fol me ty, ti flet me Ninën** | pulsanti i parë „Fol\" — VAD në AudioWorklet (5 kuadër për fillim, **3 s heshtje për fund**, pa interim pezull), ndërprerja gjatë të folurit me **VAD 3 kuadër ose ≥2 fjalë** (jehona e altoparlantit injorohet), **X → `ninaVoiceStop()`** që shuan gojën, ndalon ç'do dëgjues dhe pastron radhën fytyrën, ekzekutim **vetëm mbi kërkesë të plotë** (`ntkWhole`: fragmenti echoohet, s'vepron), `POST /functions/v1/nina-talk`, dhe teksti si rrugë rezervë kur mikrofoni refuzohet (`state: text-only`) | `node tests/proto-test.mjs` → 6 rreshtat `R2 ZË` + `.build/patch/voicestates.py` (11/11 në Chromium) |"""
rep(ROW_OLD, ROW_NEW, 'table rreshti i zërit')

rep("""hapet vetë, `SpeechRecognition` (`sq-AL` / `en-US`) dëgjon, `ninaSpeak` e lexon përgjigjen me zë""",
    """hapet vetë, `SpeechRecognition` (`sq-AL` / `en-US`) dëgjon — kur dok-u i bisedës e ka mikrofonin,
`micAsk`/`ninaListen` dorëzohen aty (një mikrofon e njëherë) dhe `ninaAfterReply` nuk e lexon dy herë
të njëjtën radhë, `ninaSpeak` e lexon përgjigjen me zë""",
    'single mic')

io.open(R, 'w', encoding='utf-8').write(r)
print('DEPLOY-LOG ## 68 + README u shkruan')
