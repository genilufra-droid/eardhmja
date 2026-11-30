# Udhëzimi për sekrete — versioni «nuk kam bërë gjë në jetën time»

Lexoje nga lart poshtë. Ç'do hap ka: **ku shkosh** → **ç'klikosh** → **ç'shfaqet** →
**ç'bën nëse nuk shfaqet**. Nëse një hap nuk del, ndalo dhe shkruaj-mu ç'tregon ekrani;
unë të them hapin tjetër. Asgjë s'koshton para dhe asgjë s'prish app-in: derisa këta
dy çelësa të mos futen, Nina flet me zërin e telefonit/computerit tuaj dhe dëgjon
me mikrofonin e browserit — funksionon, vetëm pa zërin e bukur serveri.

### Fjalorthi (3 minuta, pa to s'kuptohet asgjë)

| Fjala | Do të thotë |
| --- | --- |
| **çelës API** (API key) | një fjalëkalim i gjatë që i tregon njërës kompani (Groq, Google) «ky pagesa/kerkesat e mia». Vetë numra+letëra, p.sh. `gsk_Ab3…`. Kush e ka çelësin, ha kredinë tuaj → prandaj nuk dërgohet kurrë në screenshots, email, grupe |
| **secret** te Supabase | një vlerë që ruhet te serveri yntë dhe lexohet nga kodi. S'shfaqet në faqe, s'shkruhet në kod. `supabase secrets set` = «ruaje këtë vlerë te serveri» |
| **ASR** (speech-to-text) | të kthejnë të folurin në tekst |
| **TTS** (text-to-speech) | të kthejnë tekstin në zë |
| **model** | emri i trurit që përdoret, p.sh. `whisper-large-v3` (dëgjim), `gemini-3.8-flash-tts` (folje) |
| **kopjo (copy)** | butoni që e vendos tekstin në «clip» → pastaj `Ctrl+V` (Windows) / `Cmd+V` (Mac) për ta hedhur njëherë |

---

## PJESA 1 — Groq: që Nina të dëgjojë shqip

### 1.1 Regjistrimi
1. Hap browserin, tek rreshti i adresës shkruaj: `https://console.groq.com` → Enter.
2. Kliko **Sign up** (djathtas lart).
3. Zgjidh një nga dyja:
   - **Continue with Google** → zgjidh llogarinë tënde Google → **Allow**. *(më e shpejta)*
   - **Continue with email** → shkruaj emailin → **Send code** → hyr në email →
     shkruaj kodin 6-shifror në dritaren që u hap.
4. Nëse pyet për emër kompanie: shkruaj `AutoPilot` (është vetëm etiketë).
5. Në pyet për kartë bankare: **atro** — s'nevojitet.

**Si e kupton që hyre:** të shfaqet një faqe me menu majtas (*Playground · API Keys · …*).

### 1.2 Krijimi i çelësit
1. Menuja majtas → kliko **API Keys**.
2. Butoni djathtas lart: **Create API Key** (ngjyrë vjollcë/e errët).
3. Një dritare e vogël kërkon emër: shkruaj `autopilot` → **Create API Key** / **Save**.
4. Tani shfaqet çelësi me një rresht të gjatë që fillon `gsk_` + **Copy**.
5. Kliko **Copy**. Pastaj hap Notepad (Windows) / TextEdit (Mac), `Ctrl+V`, ruaje si
   `celsat.txt` në Desktop. **Ky është hapi ku njerëzit e humbin çelësin:**
   sapo ta mbyllni dritaren, Groq s'e tregon më kurrë.
6. Mbyll dritaren me **Done** / **X**.

Nëse e humbët, ose dyshoni që ka shkuar dikundi: *API Keys* → `…` te rreshti →
**Delete** → krijo një tjetër. 30 sekonda, pa pagesë.

### 1.3 Sa kushton
`console.groq.com` → majtas **Settings** → **Billing / Rates**: shtresa falas
(rralla 20 kërkesa/minut për dëgjim). Për një dyqan që flet me Ninën 50 herë në ditë
mjaton me tepricë.

---

## PJESA 2 — Google: që Nina të flasë bukur

### 2.1 Çelësi
1. Hap `https://aistudio.google.com/apikey` → Enter.
2. Kërkon llogari Google → zgjidh adresën tënde → **Continue**.
3. Faqja quhet *API keys*. Kliko **Create API key** (buton i madh).
4. Nëse thotë *Select a project*: zgjidh ç'do projekt, ose **Create a new project**
   → emër `autopilot` → **Create**. (është thjesht një dosje në Google Cloud)
5. Del `AIzaSy…` me **Copy** pranë → **Copy** → `Ctrl+V` në të njëjtin `celsat.txt`.

### 2.2 Aktivizimi (shpesh hyn vetë)
Në nën çelësin tënd lexon *Gemini API is not enabled* → kliko **Enable** / **Go to
Google Cloud Console** → **Enable** → kthehu mbrapsht. Nëse nuk e sheh këtë mesazh:
gjithçka është gati, ndjeto.

### 2.3 Provë me sy (1 minutë, pa kod)
1. `https://aistudio.google.com/generate-speech`
2. Shkruaj: `Xeha e sotme është 4 500 lekë.`
3. Model: **Gemini 3.8 Flash TTS** · Zëri: **Kore** → **Generate speech** → **Play**.
4. Në e dëgjuat shqip: çelësi yntë punon dhe `TTS_MODEL`/`TTS_VOICE` që do të
   fusim te Supabase janë të saktë. Në dëgjuat diçka të çuditshme,
   ndrysho modelin në `…flash-tts` (jo `lite`) dhe provo përsëri.

---

## PJESA 3 — i fut te Supabase

### 3.a Nga paneli (e përdorura)
1. Hap `https://supabase.com/dashboard/project/uqwcccvhihwzegntoikj`
   (nëse kërkon login: `supabase.com` → **Sign in** → e njëjta llogari që
   përdorët kur u bë projekti).
2. Majtas poshtë: ikona e ingranazhit **Project Settings**.
3. Kolona e dytë/majtas, seksioni *Configuration* → **Edge Functions** (në disa
   panele quhet *Functions & Edge Runtime* ose *Infrastructure*).
4. Sipër listës: tabs **Secrets and keys** (ose thjesht **Secrets**).
5. Butoni djathtas: **Add new secret** → dy fusha: `Name` dhe `Value`.
6. Plotëso një nga një — **emrat shkruhen saktësisht kështu, me shkronja të mëdha**:

```
LLM_API_KEY    vlera: aq si ke në celsat.txt (fillon gsk_)
LLM_API_URL    vlera: https://api.groq.com/openai/v1
LLM_MODEL      vlera: qwen/qwen3.8-27b
STT_MODEL      vlera: whisper-large-v3
TTS_PROVIDER   vlera: gemini
TTS_API_KEY    vlera: aq si ke në celsat.txt (fillon AIza… ose AQ.… —
               të dyja formatet e AI Studio-s punojnë)
TTS_MODEL      vlera: gemini-3.8-flash-tts
TTS_API_URL    vlera: https://generativelanguage.googleapis.com/v1beta
TTS_VOICE      vlera: Kore
```

7. Pas ç'do `Add secret` lista rritet. **9 rreshta gjithsej.**
   `TTS_API_URL` mund ta lësh bosh vetëm nëse funksioni është versioni i ## 71 e
   tutaj (atëherë e di vetë adresën e Google). Kur ke dyshim, plotësoje: nuk ben
   dëm ta lësh me vlerë.
8. Rregulli: asnjë hapësirë para ose pas vlerës, as thonjza `"` — `gsk_Ab3…` pastër.
   Në e futët me thonjza, Supabase i ruan si pjesë të vlerës → ofruesi kthen 401.

### 3.b Nëse nuk e gjeni menu-në
Shkruani në kutinë e kërkimit të panelit (sipër djathtas): `secrets` → zgjidh
*Project Settings → Edge Functions → Secrets*. Emrat e menuve ndryshojnë pak sa
përsa Supabase rinovon panelin; rreshtat dhe emrat e sekreteve janë gjithnjë të njëjtë.

### 3.c Rruga e shkurtër (pa kolltikime fare)
Më dërgoni këtu në bisedë dy rreshtat (`gsk_…` dhe `AIza…`). Unë:
1. i fut me `create_secrets` në projektin `uqwcccvhihwzegntoikj`;
2. rifreskoj funksionet (`update_edge_function`, që lexojnë mjedisin e ri);
3. mas me `vcheck.py` + thirrje reale `tts`/`asr` dhe ju tregoj numrat.
Kujdes: ç'paste-oni në bisedë mbetet në historikun e saj. Pas provës, nëse jeni të kënaqur, bëni
një gjë: te Groq *Delete key* + *Create API key* të ri; njësoj te Google. Kështu çelësi
që shkroi këtu pushon së vlerësuari.

---

## Pas 3.a: si provohet

Thuaj «kontrollo». Unë bëj këto (kur t'i kesh dhënë çelësat, s'ke nevojë të bësh
gjë: i fut unë, i mas unë, të tregoj numrat):

| çfarë matet | ç'duhet të dalë |
| --- | --- |
| `nina-voice` pa çelësa → 503 | tani **200** me `audio/wav` (i matura: 149 324 bait,
  `x-nina-tts: gemini:gemini-3.8-flash-tts:Kore`, 3.3 s) |
| `vcheck.py` (15 matje) | `405` · `401` · `400` ×3 · **TTS 200** · **ASR 200** me
  tekstin e plotë — rrjedha e plotë: Nina flet → Whisper dëgjon → kthehet tekst |
| `sqlgate71.py` (7 matje) | `sql` i gatshëm pranohet, `DELETE` / `pg_shadow` /
  dy pohime / `SELECT *` pa LIMIT refuzohen, pa `question` → e njëjta 400 si dje |
| në faqe: klik **Fol** → thuaj «sa fatura nuk janë paguar» | teksti + përgjigje e lexuar me zë |

Në del **502 me "model not found"** → emri i modelit (`TTS_MODEL`) është shkruar
keq, OSE çelësi yt s'e ka atë model (në Google: `v1beta/models` të liston 5 ç'kanë
"tts"). Nëse teksti kthen **404** te Groq, është `LLM_MODEL` — ndryshoje me një emër
nga lista e çelësit (p.sh. `qwen/qwen3.8-27b`). Në del **401** → çelësi u shkrua keq / me thonjza / me hapësirë.
Në del **429** → mbaroi kuota e orës (falas ka kufij); prisni një orë, ose
shtroni planet «Dev» te Groq.

---

## Si t'i fshini nëse shkoi keq
Panel Supabase → e njëjta faqe *Secrets* → **Delete** te rreshti. Në Groq:
*API Keys* → `…` → **Delete**. Në Google: *API keys* → **Delete key**.
Asnjëra nuk e prek app-in: pa sekrete kthehemi te sjellja e sotme (zëri i pajisjes).

## Rregullat e artë
1. Çelësat nuk dërgohen kurrë në: email, WhatsApp, grupe, screenshots, `index.html`, GitHub.
2. Për këtë punë s'ka nevojë të shkruani asnjë kod — vetëm 8 rreshta në një formular.
3. Në një hap nuk e gjeni butonin: ndal, shkruaj-mu ç'lexoni në ekran.
4. Ky dokument s'publikohet në faqe (`_config.yml → exclude: SEKRETET.md`), që
   rrugët e panelit të mos lexohen nga kushdo.
