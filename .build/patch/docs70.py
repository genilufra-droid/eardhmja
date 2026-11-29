import pathlib

# ── README: si i gjesh dhe si i vendos sekreatet ───────────────────────────────
R = pathlib.Path('/home/user/README.md')
r = R.read_text(encoding='utf-8')
anchor = "## 5. Ç'është ende e hapur (i njëjti listë si `supabase/README.md`)"
assert r.count(anchor) == 1
block = """### 4.1 · Sekreatet e ofruesve të zërit: nga i gjesh, si i vendos

Asnjëra prej këtyre vlerave s'mundet të «gjendet» në projekt — janë çelësa që **krijohen
nga ti** te ofruesi; emrat e modeleve janë konstante publike. Kod i vetmi që i lexon është
`Deno.env.get` në `supabase/functions/_shared/config.ts` (s'ka vlerë të hardkoduar:
`node tests/proto-test.mjs` e provon), prandaj pa to `nina-voice` kthen 503 me hint — me
të drejtë.

| Çelësi | Vlera / nga vjen |
| --- | --- |
| `LLM_API_KEY` | **Groq** → `console.groq.com/keys` → *Create API key* (pa kartë bankare) |
| `LLM_API_URL` | `https://api.groq.com/openai/v1` (porta OpenAI-compatible e Groq-it) |
| `LLM_MODEL` | ç'do model bisede i Groq-it, p.sh. `llama-3.3-70b-versatile` — e përdorin `nina-talk` + `assistant-sql` |
| `STT_MODEL` | `whisper-large-v3` (i njëjti kyç Groq; `STT_API_KEY`/`STT_API_URL` janë alternative nëse NDASH kyçin e dëgjimit) |
| `TTS_PROVIDER` | `gemini` — detyron qepjen e Google-it (përndryshe zbulohej nga emri i modelit) |
| `TTS_API_KEY` | **Google AI Studio** → `aistudio.google.com/apikey` → *Create API key* |
| `TTS_MODEL` | `gemini-3.8-flash-tts` · ⚠ `gemini-2.5-flash-preview-tts` **u shkëput më 2026-11-17** dhe `gemini-3.8-flash-lite-tts` s'e ka shqipen (tabla e gjuhëve: «Tosk Albanian» vetëm te Flash) |
| `TTS_VOICE` | një nga 30 zërat e paracaktuar: `Kore`, `Charon`, `Puck`, `Aoede`, `Zephyr`, … |
| `TTS_STYLE` | opsionale — udhëzimi i tonit te `speech_metadata` (3.x e lexon tekstin si transkript të fjalëpërfjellë) |
| `TTS_RAW` | opsionale — `wav` nëse dëshiron që ofruesi ta paketojë vetë WAV-in (përndryshe kthehet PCM `audio/l16` 24 kHz dhe koka WAV i vendoset këtu) |

Vendosjen e bën një nga tri rrugët (të njëjtat vlera):

```bash
# 1) CLI, nga dosje ku ka `supabase/config.toml` (login + link një herë)
supabase login && supabase link --project-ref uqwcccvhihwzegntoikj
supabase secrets set LLM_API_KEY=gsk_xxx LLM_API_URL=https://api.groq.com/openai/v1 \\
  LLM_MODEL=llama-3.3-70b-versatile STT_MODEL=whisper-large-v3 \\
  TTS_PROVIDER=gemini TTS_API_KEY=AQABxxx TTS_MODEL=gemini-3.8-flash-tts TTS_VOICE=Kore
```

2. **Paneli**: Project Settings → *Edge Functions* → *Secrets* → *Add new secret* (emri +
   vlera), një nga një; pas shpëtimit funksioni rindizet vetë (s'ka nevojë për deploy).
3. **Klienti API**: `POST /v1/projects/{ref}/secrets` me body `[{name, value}]` — kjo është
   rruga që përdor `create_secrets` i connector-it kur vlerat të jepen në bisedë.

Kontrolli pas vendosjes (pritet 200 + `audio/wav` për TTS, 200 + tekst për ASR):

```bash
python3 .build/patch/vcheck.py                     # 405 · 401 · 503+hint (para sekreteve)
python3 .build/patch/sqlbind.py                    # 11 pyetje → plan i saktë te assistant-sql
```

Kyçet janë të njëjtët që kërkon edhe `ocr-extract`/`sync-cis` për leximin e faturave
(`LLM_API_KEY` + `LLM_API_URL` + `LLM_MODEL`) — një Groq key u mjafton të tria derës,
përveç numërimit të fotove që kërkon një model vizioni.

"""
r = r.replace(anchor, block + anchor, 1)
R.write_text(r, encoding='utf-8')

# ── DEPLOY-LOG: ## 70 ──────────────────────────────────────────────────────────
L = pathlib.Path('/home/user/supabase/DEPLOY-LOG.md')
d = L.read_text(encoding='utf-8')
d = d.rstrip('\n') + """

## 70 · 2026-11-26 — `nina-voice`: qepja e dytë e Gemini TTS (Interactions API) + hint i përditësuar

Pyetja e operatorit: «nga i gjej këto vlera për `supabase secrets set`». Përgjigja u
dokumentua te `README.md ## 4.1`, por pyetja zbuloi edhe një defekt real: hint-i yne
(u shkrua në ## 68) urdhëronte `TTS_MODEL=gemini-2.5-flash-preview-tts`, dhe Google e
shkëputi atë model më **2026-11-17** (9 ditë më parë); tabela e modeleve të
supported-atë tani ka `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`,
`gemini-3.1-flash-tts-preview`, `gemini-2.5-pro-preview-tts`. Nëse ndjekje udhëzimin,
`nina-voice` do të merrte 404/400 te `:generateContent` — Nina do të dëgjonte vetë
silencin, pikërisht defekti që qepja `ttsKind` u ndërtua të parandalonte.

### 70a · Ç'ndryshoi

1. **`geminiModern(model)`** — emrat `gemini-3…9…` flasin «Interactions API»
   (`POST <base>/v1beta/interactions` me `input[]` + `response_format` +
   `generation_config.speech_config[]`); 2.5-ja mbetet te `:generateContent`
   (`contents[]` + `responseModalities`) që klienti ekzistues të mos bjerë.
2. **Trupi i ri**: `input:[{type:'user_input',content:[{type:'text',text,
   annotations:[{type:'speech_metadata',style}]}]}` +
   `response_format:{type:'audio',mime_type:'audio/l16',sample_rate:24000}` +
   `speech_config:[{voice}]`. Stili i tonit **nuk** futet në `text` (3.x e lexon
   verbatim), vjen nga `TTS_STYLE`; kërkohet PCM sepse koka WAV vendoset nga
   `pcmToWav`, dhe `TTS_RAW=wav` e kalon paketimimin te ofruesi pa kokë të dyfishtë.
3. **Parse i dyfishtë i përgjigjes**: `steps[].content[]` (`type:'audio'`, `data`
   base64) te 3.x, `candidates[].content.parts[].inlineData` te 2.5 — të dyja
   përfundojnë në të njëjtin `audio/wav` me `x-nina-tts: gemini:<model>:<voice>`.
4. **Hint-i** tani emron vlerat e sakta dhe burimin e tyre (`console.groq.com/keys`,
   `aistudio.google.com/apikey`), paralajmëron për shkëputjen e 2.5 dhe shënon se
   shqipja («Tosk Albanian») ekziston vetëm te `gemini-3.8-flash-tts`, jo te Lite.

### 70b · Matjet

* `bundle-fn.py nina-voice` → `--tsc` **pastër** → `--emit`: `assets/fn/nina-voice.js`
  **29 560 → 33 215 bait**.
* `node tests/proto-test.mjs` → **644/644 · 0**. Testi `R2 ZË I JASHTËM` ka 4 raste të
  reja dhe ekzekuton **artefaktin e shpërndarë** me ofrues të rremë:
  3.8 → `/v1beta/interactions` (asnjë `:generateContent`, trupi pa fushat e dialektit
  të vjetër, `x-goog-api-key` nga `TTS_API_KEY`, WAV 44+96 bait @ 24 kHz) ·
  `TTS_RAW=wav` → kalim i pastër 96 bait · 2.5 → `:generateContent` + PCM→WAV (s'ndryshoi)
  · Groq ASR → multipart `whisper-large-v3` + `language=sq` + prompt 224 karkë · pa
  sekrete → 503 me hint që emron Groq + Gemini.
* Ndërfaqja me faqen s'preket: e njëjta derë `POST {op:'tts'|'asr',…}`, i njëjti
  `audio/wav`, `verify_jwt: true`, asnjë ruajtje audiou.

### 70c · Ç'duhet nga operatori (vlerat, jo kodi)

`LLM_API_KEY`/`LLM_API_URL`/`LLM_MODEL` (Groq) + `TTS_PROVIDER=gemini`/`TTS_API_KEY`/
`TTS_MODEL=gemini-3.8-flash-tts`/`TTS_VOICE` (Google AI Studio) — tabela dhe rrugët e
vendosjes te `README.md ## 4.1`. Me to në vend, `vcheck.py` pret 200 (TTS binar) në vend
të 503; pa to, sjellja e sotme (503 + `speechSynthesis` i pajisjes) është sjellja e
dokumentuar, jo defekt.
"""
L.write_text(d, encoding='utf-8')
print('✓ README §4.1 + ## 70 · ' + str(len(r)) + ' / ' + str(len(d)) + ' kark')
