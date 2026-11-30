# -*- coding: utf-8 -*-
"""## 72 — «Nuk flet»: dy arsye, të dyja reale, dhe asnjëra nuk shihej.

Arsyeja e parë (jashtë nesh): kuota falas e Google AI Studio për
`gemini-3.8-flash-tts` është **10 kërkesë/ditë** — u konsumua nga provat. Ofruesi
kthen 429 me «retry in 13h35m».

Arsyeja e dytë (NAJA, dhe kjo e fiksuara): `json()` i `_shared/config.ts` — që e
përdorin GJITHA funksionet për ç'do 400/401/502/503 — nuk vinte
`access-control-allow-origin`. Shfletuesi e quajti të tillë response «Failed to
fetch» (net::ERR_FAILED), pra faqja nuk lexonte arsyen: as gabimin, as orën e
rilimit → `st.voice='gabim-0'`, `NTK.tts='browser'`, dhe Nina heshte pa shpjegim.

Ndreqjet: (1) CORS te `json()` + `withCors` i bashkon kokat ç'do përgjigjeje;
(2) 429 përkthehet në `hint` + `retryAfterMin`, status 429 (jo 502 i errët);
(3) faqja e nderon orën: brenda dritares së kuotës s'ka thirrje të reja, përdoret
menjëherë zëri i pajisjes (kursen kuotën për pyetjet me vlerë)."""
import pathlib

R = pathlib.Path('.')


def sub(rel, old, new):
    p = R / rel
    s = p.read_text(encoding='utf-8')
    c = s.count(old)
    assert c == 1, 'SPIRANCA %s: %d herë — %r' % (rel, c, old[:70])
    p.write_text(s.replace(old, new), encoding='utf-8')
    print('  ✓ %s ← %s' % (rel, old.splitlines()[0].strip()[:56]))


CFG = 'supabase/functions/_shared/config.ts'

# ── 1) CORS në ç'do përgjigje JSON (jo vetëm te OPTIONS) ─────────────────────────
sub(CFG,
    "export function json(body: unknown, status = 200): Response {\n"
    "  return new Response(JSON.stringify(body), {\n"
    "    status,\n"
    "    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },\n"
    "  });\n"
    "}",
    "export function json(body: unknown, status = 200): Response {\n"
    "  return new Response(JSON.stringify(body), {\n"
    "    status,\n"
    "    // `corsHeaders()` KETU, jo vetëm te OPTIONS: pa to, ç'do 400/401/502/503 lexohet nga\n"
    "    // shfletuesi si «Failed to fetch» (net::ERR_FAILED) — faqja s'e sheh arsyen, dhe\n"
    "    // Nina hesht pa shpjegim. E matur 2026-11-26 me 429-ën e kuotës së Googles.\n"
    "    headers: { ...corsHeaders(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },\n"
    "  });\n"
    "}")

sub(CFG,
    "export function withCors(req: Request, fn: (req: Request) => Promise<Response>): Promise<Response> {\n"
    "  if (req.method === 'OPTIONS') {\n"
    "    return Promise.resolve(new Response('ok', { headers: corsHeaders() }));\n"
    "  }\n"
    "  return fn(req);\n"
    "}",
    "export async function withCors(req: Request, fn: (req: Request) => Promise<Response>): Promise<Response> {\n"
    "  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders() });\n"
    "  const res = await fn(req);\n"
    "  // Kokat CORS u shtohen Ç'DO përgjigjeje (edhe ato që ndërtohen me dorë, si audio/WAV),\n"
    "  // pa i mbivendosur ato që funksioni vendosi vetë.\n"
    "  const h = new Headers(res.headers);\n"
    "  const cors = corsHeaders();\n"
    "  for (const k of Object.keys(cors)) if (!h.has(k)) h.set(k, cors[k]);\n"
    "  if (!h.has('access-control-expose-headers')) {\n"
    "    h.set('access-control-expose-headers', 'content-type, x-nina-tts, x-nina-ms, sb-error-code');\n"
    "  }\n"
    "  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });\n"
    "}")

sub(CFG,
    "    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',",
    "    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-nina-exec',")

# ── 2) nina-voice: 429-ja e ofruesit përkthehet, dhe dërgohet si 429 ────────────
NV = 'supabase/functions/nina-voice/index.ts'
sub(NV,
    "/** Kokë WAV 44-bajtëshe: Gemini kthen PCM 16-bit mono, shfletuesi lyp kontejner. */",
    "/* Kuota e ofruesit e kthyer në gjë të dobishme: «Rate limit exceeded … (limit: 10\n"
    "   requests per day on Free Tier). Please retry in 13h35m» lexohet këtu si minuta,\n"
    "   që faqja (a) t'ja thotë klientit dhe (b) të mos e rishpërthejë kuotën me thirrje\n"
    "   që s'mund të dalin dot gjatë dritares. */\n"
    "function quotaInfo(status: number, msg: string): Record<string, unknown> | null {\n"
    "  const m = String(msg || '');\n"
    "  if (status !== 429 && !/rate limit|per day on Free Tier/i.test(m)) return null;\n"
    "  const hh = /(\\d+)\\s*h(ours?)?\\s*(\\d+)?/i.exec(m);\n"
    "  const mm = /(\\d+)\\s*m(in)?/i.exec(m);\n"
    "  const mins = hh ? Number(hh[1]) * 60 + (hh[2] ? Number(hh[2]) : 0) : (mm ? Number(mm[1]) : 60);\n"
    "  return {\n"
    "    quota: true, retryAfterMin: mins,\n"
    "    hint: 'Kuota falas e ofruesit të zërit u mbarua për sot (Google AI Studio: 10 '\n"
    "      + 'kërkesë/ditë për gemini-3.8-flash-tts; Groq për dëgjim: 2 000/ditë). Deri atëher '\n"
    "      + 'Nina flet me zrin e paisjes — ose aktivizo pagesn te aistudio.google.com '\n"
    "      + '(shih https://ai.dev/rate-limit). Riprovo pas ' + mins + ' minutash.',\n"
    "  };\n"
    "}\n"
    "\n"
    "/** Kokë WAV 44-bajtëshe: Gemini kthen PCM 16-bit mono, shfletuesi lyp kontejner. */")

sub(NV,
    "        if (!res.ok) {\n"
    "          const e = o.error as Record<string, unknown> | undefined;\n"
    "          return json({\n"
    "            ok: false,\n"
    "            error: 'Gemini TTS ' + res.status + (modern ? ' (interactions)' : '') + ': '\n"
    "              + String((e && e.message) || '').slice(0, 200),\n"
    "          }, 502);\n"
    "        }",
    "        if (!res.ok) {\n"
    "          const e = o.error as Record<string, unknown> | undefined;\n"
    "          const em = String((e && e.message) || '').slice(0, 200);\n"
    "          const q = quotaInfo(res.status, em);\n"
    "          return json({\n"
    "            ok: false,\n"
    "            error: 'Gemini TTS ' + res.status + (modern ? ' (interactions)' : '') + ': ' + em,\n"
    "            ...(q || {}),\n"
    "          }, q ? 429 : 502);\n"
    "        }")

sub(NV,
    "      if (!res.ok) {\n"
    "        const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;\n"
    "        return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + String(o.error || o.message || '').slice(0, 200) }, 502);",
    "      if (!res.ok) {\n"
    "        const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;\n"
    "        const em = String(o.error || o.message || '').slice(0, 200);\n"
    "        const q = quotaInfo(res.status, em);\n"
    "        return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + em, ...(q || {}) }, q ? 429 : 502);")

# ── 3) faqja: arsyeja shihet, dhe koha e kuotës nderohet ────────────────────────
sub('index.html',
    "  if (!r.ok || !r.blob || typeof Audio !== 'function') {\n"
    "    NTK.tts = 'browser'; const st = ntkSt(); st.tts = 'browser'; ntkFoot();",
    "  if (!r.ok || !r.blob || typeof Audio !== 'function') {\n"
    "    NTK.tts = 'browser'; const st = ntkSt(); st.tts = 'browser';\n"
    "    st.ttsErr = String(r.error || ('HTTP ' + r.status)).slice(0, 160);\n"
    "    /* Kuota e ofruesit (429 + retryAfterMin): brenda dritares s'hapet asnjë thirrje\n"
    "       tjetër — zëri i pajisjes përdoret menjëherë, dhe kuota e pakufizuar s'shpenzohet\n"
    "       për gjëra që dihen që do dështojnë. */\n"
    "    if (r.j && r.j.quota && r.j.retryAfterMin) NTK.ttsSkipUntil = Date.now() + (+r.j.retryAfterMin || 60) * 60000;\n"
    "    ntkFoot();")

sub('index.html',
    "  if (NTK.tts === 'server' && typeof fetch === 'function') { ntkTtsServer(t); return { state: 'server', chars: t.length } }",
    "  if (NTK.tts === 'server' && typeof fetch === 'function' && Date.now() > (NTK.ttsSkipUntil | 0)) { ntkTtsServer(t); return { state: 'server', chars: t.length } }")

# ── 4) roja te proto-test (që të mos kthehet mbrapsht) ──────────────────────────
sub('tests/proto-test.mjs',
    "  if (!/CRON_SECRET/.test(cfg)) throw new Error('mungon CRON_SECRET për cron');",
    "  if (!/CRON_SECRET/.test(cfg)) throw new Error('mungon CRON_SECRET për cron');\n"
    "  if (!/headers: { \\.\\.\\.corsHeaders\\(\\)/.test(cfg)) throw new Error('json() pa CORS: çdo 400/401/502 do lexohej nga shfletuesi si «Failed to fetch»')\n"
    "  if (!/access-control-expose-headers/.test(cfg)) throw new Error(\"withCors s'ekspozoon kokat e veta (x-nina-tts etj.)\")\n"
    "  if (!/x-nina-exec/.test(cfg)) throw new Error(\"corsHeaders() s'e liston x-nina-exec (header-i i faqes)\")")
print('\n## 72: 9 ndryshime (config 3 · nina-voice 3 · faqja 2 · proto-test 1).')
