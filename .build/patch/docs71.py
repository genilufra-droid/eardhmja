# -*- coding: utf-8 -*-
"""## 71 — dokumentacioni pas matjes së parë me çelësa REALË.

Ç'troi matja: (1) `llama-3.3-70b-versatile` s'ekziston te ky çelës Groq (404) —
vlera e punueshme është `qwen/qwen3.8-27b`; (2) forma e re e çelësit Google fillon
`AQ.` jo `AIza`; (3) u shtua rreshti `TTS_API_URL` (9 rreshta, jo 8); (4) dy dëmtime
të kodi u fiksan (## 71). Çdo ndryshim ka spirancë të vetme."""
import pathlib

R = pathlib.Path('.')


def sub(rel, old, new, n=1):
    p = R / rel
    s = p.read_text(encoding='utf-8')
    c = s.count(old)
    assert c == n, 'SPIRANCA %s: %d herë (prishej %d) — %r' % (rel, c, n, old[:60])
    p.write_text(s.replace(old, new), encoding='utf-8')
    print('  ✓ %s ← %s' % (rel, old.splitlines()[0].strip()[:56]))


# ── README ## 4.1 ───────────────────────────────────────────────────────────────
README = 'README.md'
sub(README,
    '| `LLM_MODEL` | ç\'do model bisede i Groq-it, p.sh. `llama-3.3-70b-versatile` — e përdorin `nina-talk` + `assistant-sql` |',
    '| `LLM_MODEL` | modeli i bisedes **nga lista e çelësit tuaj** (shih matjen më poshtë). '
    'Më 2026-11-30 një çelës falas Groq kishte 11 modele dhe `llama-3.3-70b-versatile` i '
    'kthente **404**; që punon: `qwen/qwen3.8-27b` (shqip të rrjedhshme + `response_format:'
    'json_object` OK). E përdorin `nina-talk` + `assistant-sql` + `ocr-extract` |')

sub(README,
    '| `TTS_VOICE` | një nga 30 zërat e paracaktuar: `Kore`, `Charon`, `Puck`, `Aoede`, `Zephyr`, … |',
    '| `TTS_VOICE` | një nga 30 zërat e paracaktuar: `Kore`, `Charon`, `Puck`, `Aoede`, `Zephyr`, … |\n'
    '| `TTS_API_URL` | `https://generativelanguage.googleapis.com/v1beta` — **e nevojshme te ndërtimi '
    'i deployuar para ## 71** (ai e ndërtojë `/v1beta/…` mbi adresën e dëgjimit → 404); pas ## 71 '
    'bëhet opsionale, sepse merret `GEMINI_BASE` kur `TTS_API_URL` lihet bosh |')

sub(README,
    'supabase secrets set LLM_API_KEY=gsk_xxx LLM_API_URL=https://api.groq.com/openai/v1 \\\n'
    '  LLM_MODEL=llama-3.3-70b-versatile STT_MODEL=whisper-large-v3 \\\n'
    '  TTS_PROVIDER=gemini TTS_API_KEY=AQABxxx TTS_MODEL=gemini-3.8-flash-tts TTS_VOICE=Kore',
    'supabase secrets set LLM_API_KEY=gsk_xxx LLM_API_URL=https://api.groq.com/openai/v1 \\\n'
    '  LLM_MODEL=qwen/qwen3.8-27b STT_MODEL=whisper-large-v3 \\\n'
    '  TTS_PROVIDER=gemini TTS_API_KEY=xxx TTS_MODEL=gemini-3.8-flash-tts TTS_VOICE=Kore \\\n'
    '  TTS_API_URL=https://generativelanguage.googleapis.com/v1beta')

sub(README,
    'Vendosjen e bën një nga tri rrugët (të njëjtat vlera):',
    '**Emrat e modeleve mos i kopfo — matini me çelësin tuaj.** Lista ndryshon midis '
    'llogarive (dhe me shtresën pagese), prandaj pyet direkt ofruesin:\n\n'
    '```bash\n'
    '# çfarë dëgjimi/teksti ka ky çelës Groq (11 për rastin tonë, pa llama-3.3)\n'
    'curl -s https://api.groq.com/openai/v1/models -H "Authorization: Bearer $GROQ" \\\n'
    '  | python3 -c "import sys,json;print(*[m[\'id\'] for m in json.load(sys.stdin)[\'data\']],sep=\'\\n\')"\n'
    '# çfarë TTS ka ky çelës Google (65 model, 5 me «tts»)\n'
    "curl -s 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200' \\\n"
    '  -H "x-goog-api-key: $GOOGLE" \\\n'
    '  | python3 -c "import sys,json;print(*[m[\'name\'] for m in json.load(sys.stdin)[\'models\'] if \'tts\' in m[\'name\']],sep=\'\\n\')"\n'
    '```\n\n'
    'Thirrjet e matura (2026-11-30): `POST /v1beta/interactions` me `gemini-3.8-flash-tts` +\n'
    '`Kore` → **200**, PCM 24 kHz që paketohet WAV; i njëjti WAV te `whisper-large-v3` →\n'
    '**200** me tekstin e dërguar («kasaja … 100 000 lekë» u dëgjua si «kaseta … 100.000 lek»).\n'
    'Qepja `nina-talk` për të njëjtin çelës: `via=model+sql`, `model=qwen/qwen3.8-27b`.\n\n'
    'Vendosjen e bën një nga tri rrugët (të njëjtat vlera):')

# ── SEKRETET.md (tutoriali për fillestarë) ──────────────────────────────────────
SEK = 'SEKRETET.md'
sub(SEK, 'LLM_MODEL      vlera: llama-3.3-70b-versatile',
    'LLM_MODEL      vlera: qwen/qwen3.8-27b')
sub(SEK, 'TTS_API_KEY    vlera: aq si ke në celsat.txt (fillon AIza)',
    'TTS_API_KEY    vlera: aq si ke në celsat.txt (fillon AIza… ose AQ.… —\n'
    '               të dyja formatet e AI Studio-s punojnë)')
sub(SEK, 'TTS_MODEL      vlera: gemini-3.8-flash-tts\n',
    'TTS_MODEL      vlera: gemini-3.8-flash-tts\n'
    'TTS_API_URL    vlera: https://generativelanguage.googleapis.com/v1beta\n')
sub(SEK, '7. Pas ç\'do `Add secret` lista rritet. **8 rreshta gjithsej.**',
    '7. Pas ç\'do `Add secret` lista rritet. **9 rreshta gjithsej.**\n'
    '   (Në të eger `TTS_API_URL` është me shenjën e dytë: kur hyn në punë versioni i\n'
    '   ## 71, ai rresht bëhet i tepërt — por s\'ben dëm ta lësh.)')
sub(SEK, 'Thuaj «kontrollo». Unë bëj këto:',
    'Thuaj «kontrollo». Unë bëj këto (kur t\'i kesh dhënë çelësat, s\'ke nevojë të bësh\n'
    'gjë: i fut unë, i mas unë, të tregoj numrat):')
sub(SEK, '| `nina-voice` pa çelësa → 503 | tani **200** me `audio/wav` |\n'
    '| `vcheck.py` | `405` (GET) · `401` (pa Bearer) · `200` (me sesion) |',
    '| `nina-voice` pa çelësa → 503 | tani **200** me `audio/wav` (i matura: 149 324 bait,\n'
    '  `x-nina-tts: gemini:gemini-3.8-flash-tts:Kore`, 3.3 s) |\n'
    '| `vcheck.py` (15 matje) | `405` · `401` · `400` ×3 · **TTS 200** · **ASR 200** me\n'
    '  tekstin e plotë — rrjedha e plotë: Nina flet → Whisper dëgjon → kthehet tekst |\n'
    '| `sqlgate71.py` (7 matje) | `sql` i gatshëm pranohet, `DELETE` / `pg_shadow` /\n'
    '  dy pohime / `SELECT *` pa LIMIT refuzohen, pa `question` → e njëjta 400 si dje |')
sub(SEK, 'Në del **502 me "model not found"** → emri i modelit (`TTS_MODEL`) është shkruar\n'
    'keq.',
    'Në del **502 me "model not found"** → emri i modelit (`TTS_MODEL`) është shkruar\n'
    'keq, OSE çelësi yt s\'e ka atë model (në Google: `v1beta/models` të liston 5 ç\'kanë\n'
    '"tts"). Nëse teksti kthen **404** te Groq, është `LLM_MODEL` — ndryshoje me një emër\n'
    'nga lista e çelësit (p.sh. `qwen/qwen3.8-27b`).')

print('\n## 71 dokumentacioni: README 4 · SEKRETET 6 — të gjitha me spirancë të vetme.')
