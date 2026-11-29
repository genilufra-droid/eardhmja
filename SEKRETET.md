# Tutoriali i sekreteve — 3 pjesë, ~10 minuta

Kjo bëhet **një herë**. Pas saj Nina dëgjon shqip me mikrofon (Groq Whisper) dhe
përgjigjet me zë (Gemini TTS). Pa këto vlera, app-i punon njësoj — vetëm që
zëri vjen nga pajisja juaj, jo nga serveri.

Ç'do çelës ka formën `gsk_…` ose `AIza…` dhe ** lexohet një herë e vetme**:
pas kopjimit e gjeni vetëm nëse krijoni një të ri.

---

## PJESA 1 — çelësi i Groq-it (vesha + truri)

1. Hap `https://console.groq.com` → butoni **Sign up** (email + Google).
   Numëlloj karte bankare **s'kërkohet**.
2. Hyr në email, konfirmo adresën, kthehu.
3. Në menynë e majtë kliko **API Keys**.
4. Kliko **Create API Key** → emri: `autopilot` → **Create**.
5. Shfaqet rreshti `gsk_xxxxxxxxxxxx`. Kliko **Copy** dhe
   **paste-oje menjëherë** në një skedar (p.sh. `celsat.txt` në desktop).
   Mbyllni dritaren pa e ruajtur askund tjetër — Groq s'e tregon përsëri.
6. (Opsionale, për kuptuar kufijtë) E njëjta faqe ka **Rates & Pricing**:
   në shtresën falas Whisper lejon rreth 20 kërkesa/minut · 2 000/ditë.

Vlerat që del nga kjo pjesë:

```
LLM_API_KEY = gsk_…            (çelësi i kopjuar te pika 5)
LLM_API_URL = https://api.groq.com/openai/v1
STT_MODEL   = whisper-large-v3
LLM_MODEL   = llama-3.3-70b-versatile
```

> `LLM_MODEL`: hap `https://console.groq.com/models` dhe merr ç'do emër të listës
> «Chat» — `llama-3.3-70b-versatile` është një zgjedhje e mirë. Është thjesht
> tekst, s'ka rrezik: nëse e ndërroni, ndryshon cilësia e fjalisë, jo funksionimi.

---

## PJESA 2 — çelësi i Google (goja)

1. Hap `https://aistudio.google.com/apikey`.
2. Hyr me një llogari Google (e jona personale mjafton).
3. Kliko **Create API key** (Google propozon një *project* — prano/`Create a new
   project` nëse nuk keni asnjë).
4. Kopjo çelësin `AIza…` në të njëjtin skedar `celsat.txt`.
5. Nëse Google thotë «enable Gemini API»: butoni **Enable** pranë çelësit tuaj
   (në AI Studio, seksioni *API keys* → emri i çelësit → **Enable API**).

Vlerat që del nga kjo pjesë:

```
TTS_API_KEY  = AIza…           (çelësi i kopjuar)
TTS_PROVIDER = gemini
TTS_MODEL    = gemini-3.8-flash-tts
TTS_VOICE    = Kore
```

> `gemini-3.8-flash-tts` dhe jo `…flash-lite…`, sepse **shqipja është vetëm te
> Flash**. Emrat e zërave: `Kore`, `Charon`, `Puck`, `Aoede`, `Zephyr`,
> `Fenrir`, `Leda` — zgjidhni atë që ju tingëllon mirë (ndryshohet në një rresht).

---

## PJESA 3 — i vendos në Supabase (një nga tri rrugët)

### Rruga A — nga paneli (s'ka terminal)

1. Hap `https://supabase.com/dashboard/project/uqwcccvhihwzegntoikj`
2. Majtas poshtë → **Project Settings** (ikonën e ingranazhit).
3. Kolona e mesme → **Edge Functions** → tabs **Secrets and keys** (nëse
   paneli e ka ndryshe: kërkoni `secrets` në kutinë e kërkimit të panelit).
4. Butoni **Add new secret** → `Name` = emri (saktësisht si lart, me shkronja
   të mëdha) · `Value` = vlera → **Add secret**. Përsëriteni për secilin.
   Sekreatet për të gjithë funksionet janë një listë e vetme.
5. Thuaj «kontrollo» — e ripërsëris deploy-in (që të futen në memori)
   dhe e mbi-mat: pritet `200 + audio/wav` në vend të `503`.

### Rruga B — më dërgoni mua

Paste-oni në bisedë dy rreshtat (`gsk_…` dhe `AIza…`) dhe i vendos vetë me
connector-in (`create_secrets`), pastaj e mas. Kujdes: ç' shkruani në bisedë
mbetet në historikun e bisedës — pas provës mund t'i aniulloni dhe t'i
rikrijoni në Groq/AI Studio (2 klikime secila).

### Rruga C — Supabase CLI (nëse e përdorni terminalin)

```bash
supabase login
supabase link --project-ref uqwcccvhihwzegntoikj
supabase secrets set \
  LLM_API_KEY=gsk_… \
  LLM_API_URL=https://api.groq.com/openai/v1 \
  LLM_MODEL=llama-3.3-70b-versatile \
  STT_MODEL=whisper-large-v3 \
  TTS_PROVIDER=gemini \
  TTS_API_KEY=AIza… \
  TTS_MODEL=gemini-3.8-flash-tts \
  TTS_VOICE=Kore
```

---

## Si e kuptoni që shkoi mirë

| Test | Prisni |
| --- | --- |
| Nina dëgjon mikrofonin (shqip, me `sq-AL` që Chrome e refuzon) | teksti yni shfaqet në flluskë |
| Nina përgjigjet me zë | valë WAV nga serveri (jo zëri i Android/iPhone) |
| Kontrolli yt im (`vcheck.py`) | `200` me `audio/wav`; nëse ke gabuar një emër: `502` me mesazhin e ofruesit, jo heshtje |

Dhe çfarë nuk ndodh kurrë: pa këto çelësa app-i **s'prishe** — Nina ka
`speechSynthesis` të pajisjes dhe mikrofoni i browserit, thotë ndershëm
«zëri i jashtëm s'është konfiguruar» (ky është 503-i që shihni sot), dhe
asnjëherë nuk shpik numra: të dhënat vijnë vetëm nga regjistrat tuaj.
