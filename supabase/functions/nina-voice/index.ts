/**
 * nina-voice — veshë dhe gojë për Ninën (ASR + TTS anash, kur pajisja s'i ka).
 *
 * Pse ekziston: Web Speech API i Chrome/Edge nuk e njeh shqipen — `lang='sq-AL'`
 * del `language-not-supported` (asnjë transkript), prandaj «talk to talk» në
 * shfletues s'bëhet vetë. Ky funksion e çon audion te ofruesi OpenAI-compatible
 * që përdoret tashmë për model gjuhe (`LLM_API_URL` + `LLM_API_KEY`), dhe kthen
 * tekstin (ASR) ose audion (TTS). Pa këto sekrete: 503 me emrat e saktë të
 * çelësave — një pamundësi duhet thënë, jo të duket sikur «s'u gjegj».
 *
 *   POST { op:'asr', audio:'<base64>', mime?, lang? }  → { ok, text, ms, model }
 *   POST { op:'tts', text, voice?, format? }           → audio/mpeg (binar)
 *   GET                                                 → 405
 *
 * Hyrja: vetëm me JWT të përdoruesit (`verify_jwt: true` + `authorize()`), dhe
 * asnjëherë nuk ruan audio: kalon një herë nga Edge Runtime te ofruesi.
 */
import { json, withCors } from '../_shared/config.ts';
import { authorize } from '../_shared/auth.ts';

const MAX_AUDIO_B64 = 12_000_000;   // ≈ 8.5 MB audio (3 min wav 16k / ~1 min webm)
const MAX_TEXT = 1200;

const get = (k: string): string => {
  try { return Deno.env.get(k) || '' } catch { return '' }
};

function b64ToBytes(s: string): Uint8Array {
  const clean = String(s || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const extOf = (mime: string): string =>
  (/wav|wave/i.test(mime) ? 'wav' : /ogg/i.test(mime) ? 'ogg' : /mp3|mpeg/i.test(mime) ? 'mp3' :
    /mp4|m4a/i.test(mime) ? 'm4a' : 'webm');

/* ── dy dialekte TTS në një derë ───────────────────────────────────────────────────
   Kontrata me faqen s'ndryshon (POST {op:'tts',text,voice,format,speed}), por ofruesit
   flasin dy gjuhë:
     · OpenAI dhe portat e përputhshme (Groq, Together, vLLM): `POST <base>/audio/speech`
       → binar MP3.
     · Google Gemini TTS: `POST <host>/v1beta/models/<model>:generateContent` me
       `responseModalities:["AUDIO"]` → base64 **PCM i papërpunuar** (pa kokë WAV).
   Udhëzuesi i operatorit (Axhenda Online) përdor të dytin — pa degën «gemini» këtu,
   `TTS_MODEL=gemini-2.5-flash-preview-tts` do të binte në 404 te /audio/speech, dhe
   Nina do të dëgjonte vetë silencin. Prandaj zbulimi bëhet nga emri i modelit/URL. */
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/** Gemini 3.x TTS flet «Interactions API» (`POST /v1beta/interactions`): trupi ka
    `input` + `response_format` + `generation_config.speech_config`, kurse forma e
    vjetër (`…/models/<model>:generateContent` me `responseModalities`) është e
    2.5-ses — e cilës Google e shkëputi më 2026-11-17. Një klient që vendos
    `TTS_MODEL=gemini-3.8-flash-tts` s'duhet të marrë 404 vetëm sepse mielli
    i kaluar e dërgonte tek porta tjetër. */
function geminiModern(model: string): boolean {
  return /^gemini-[3-9]/i.test(String(model || ''));
}
type TtsKind = 'openai' | 'gemini';
function ttsKind(url: string, model: string): TtsKind {
  const p = (get('TTS_PROVIDER') || '').toLowerCase();
  if (p === 'gemini' || p === 'google') return 'gemini';
  if (p === 'openai' || p === 'groq' || p === 'azure') return 'openai';
  return (/googleapis\.com|generativelanguage/i.test(url) || /^gemini[-.]/i.test(model)) ? 'gemini' : 'openai';
}
/* Kuota e ofruesit e kthyer në gjë të dobishme: «Rate limit exceeded … (limit: 10
   requests per day on Free Tier). Please retry in 13h35m» lexohet këtu si minuta,
   që faqja (a) t'ja thotë klientit dhe (b) të mos e rishpërthejë kuotën me thirrje
   që s'mund të dalin dot gjatë dritares. */
function quotaInfo(status: number, msg: string): Record<string, unknown> | null {
  const m = String(msg || '');
  if (status !== 429 && !/rate limit|per day on Free Tier/i.test(m)) return null;
  const hh = /(\d+)\s*h(ours?)?\s*(\d+)?/i.exec(m);
  const mm = /(\d+)\s*m(in)?/i.exec(m);
  const mins = hh ? Number(hh[1]) * 60 + (hh[2] ? Number(hh[2]) : 0) : (mm ? Number(mm[1]) : 60);
  return {
    quota: true, retryAfterMin: mins,
    hint: 'Kuota falas e ofruesit të zërit u mbarua për sot (Google AI Studio: 10 '
      + 'kërkesë/ditë për gemini-3.8-flash-tts; Groq për dëgjim: 2 000/ditë). Deri atëherë '
      + 'Nina flet me zërin e pajisjes — ose aktivizo pagesën te aistudio.google.com '
      + '(shih https://ai.dev/rate-limit). Riprovo pas ' + mins + ' minutash.',
  };
}

/** Kokë WAV 44-bajtëshe: Gemini kthen PCM 16-bit mono, shfletuesi lyp kontejner. */
function pcmToWav(pcm: Uint8Array, rate: number, channels = 1): Uint8Array {
  const out = new Uint8Array(44 + pcm.byteLength);
  const dv = new DataView(out.buffer);
  const tag = (off: number, t: string) => { for (let i = 0; i < 4; i++) out[off + i] = t.charCodeAt(i) };
  tag(0, 'RIFF'); dv.setUint32(4, 36 + pcm.byteLength, true); tag(8, 'WAVE');
  tag(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, channels, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * channels * 2, true);
  dv.setUint16(32, channels * 2, true); dv.setUint16(34, 16, true);
  tag(36, 'data'); dv.setUint32(40, pcm.byteLength, true);
  out.set(pcm, 44);
  return out;
}

Deno.serve((req: Request) => withCors(req, async (r) => {
  if (r.method !== 'POST') return json({ error: 'vetëm POST (op: asr | tts)' }, 405);
  try { await authorize(r) } catch (e) {
    return json({ error: (e as Error).message }, (e as { status?: number }).status ?? 401);
  }
  let body: Record<string, unknown> = {};
  try { body = (await r.json()) as Record<string, unknown> } catch { return json({ error: 'trupi s’është JSON' }, 400) }
  const op = String(body.op || '').toLowerCase();
  const key = get('LLM_API_KEY') || get('STT_API_KEY');
  const base = (get('STT_API_URL') || get('LLM_API_URL')).replace(/\/+$/, '');
  if (!key || !base) {
    return json({
      ok: false,
      error: 'ASR/TTS s’është i konfiguruar: mungojnë LLM_API_KEY dhe LLM_API_URL (ose STT_API_URL/STT_API_KEY).',
      hint: 'supabase secrets set LLM_API_KEY=… LLM_API_URL=https://…/v1 LLM_MODEL=… STT_MODEL=… '
        + 'TTS_PROVIDER=gemini TTS_MODEL=… TTS_VOICE=… · Groq (kyç falas te console.groq.com/keys): '
        + 'LLM_API_URL=https://api.groq.com/openai/v1 · STT_MODEL=whisper-large-v3; '
        + 'Gemini TTS (kyç te aistudio.google.com/apikey): TTS_MODEL=gemini-3.8-flash-tts · '
        + 'TTS_VOICE=Kore — shqipja ("Tosk Albanian") është vetëm te Flash, jo te '
        + 'Flash-Lite; `gemini-2.5-flash-preview-tts` u shkëput më 2026-11-17 · '
        + 'TTS_API_URL: leje bosh (merret GEMINI_BASE)',
      fallback: op === 'asr' ? 'përdor fushën e tekstit (mikrofoni i shfletuesit s’e njeh shqipen)' : 'zëri i pajisjes (speechSynthesis) mbetet i vlefshëm',
    }, 503);
  }

  if (op === 'asr') {
    const b64 = String(body.audio || '');
    if (b64.length < 320) return json({ ok: false, error: 'audio e shkurtër (provoni të flisni më gjatë)' }, 400);
    if (b64.length > MAX_AUDIO_B64) return json({ ok: false, error: 'kalon ' + Math.round(MAX_AUDIO_B64 / 1e6) + ' MB — ndajeni në copa' }, 413);
    const mime = String(body.mime || 'audio/webm');
    const t0 = Date.now();
    try {
      const fd = new FormData();
      const bytes = b64ToBytes(b64);
      fd.append('file', new Blob([bytes.buffer as ArrayBuffer], { type: mime }), 'nina.' + extOf(mime));
      fd.append('model', get('STT_MODEL') || 'whisper-1');
      fd.append('language', String(body.lang || 'sq'));
      // klienti i dërgueshëm (dok-u i bisedës) sjell fjalorin e plotë të biznesit;
      // pa të mbetet lista bazë. Whisper e përdor `prompt` si anshmëri orthografie.
      fd.append('prompt', (String(body.prompt || '').trim().slice(0, 224))
        || 'Shqip standard, numra dhe data; terminologji: TVSH, faturë, xehë, stok, BYR.');
      const res = await fetch(base + '/audio/transcriptions', {
        method: 'POST', headers: { authorization: 'Bearer ' + key }, body: fd,
      });
      const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + String(o.error || o.message || '').slice(0, 200) }, 502);
      const text = String(o.text || '').trim();
      return json({ ok: true, text, ms: Date.now() - t0, model: get('STT_MODEL') || 'whisper-1', lang: String(body.lang || 'sq') });
    } catch (err) {
      return json({ ok: false, error: 'ASR: ' + String((err as Error).message || err).slice(0, 160) }, 502);
    }
  }

  if (op === 'tts') {
    const text = String(body.text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
    if (!text) return json({ ok: false, error: 'teksti bosh' }, 400);
    const model = get('TTS_MODEL') || 'tts-1';
    const ttsUrl = (get('TTS_API_URL') || '').replace(/\/+$/, '');
    const url = ttsUrl || base;
    const kind = ttsKind(url, model);
    const t0 = Date.now();
    try {
      if (kind === 'gemini') {
        // `voice` nga faqja fiton mbi TTS_VOICE (klonimi/zoimi i zërit zgjidhet aty);
        // Gemini i pranon emrat e paracaktuar: Kore, Puck, Charon, Fenrir, Zephyr, …
        const voice = String(body.voice || get('TTS_VOICE') || 'Kore');
        /* Shtëpia e Gemini: `TTS_API_URL` vetëm kur operatori e vendosi vetë; përndryshe
           Google. Baza e ASR-së (sot Groq) s'është Google — me çelësat e parë realë
           (2026-11-26) kjo këtu dha: «Unknown request URL: POST /openai/v1/v1beta/
           interactions». Pra adresa merret nga Google kur e tregon ajo vetë, ose merret
           GEMINI_BASE — kurrë te ofruesi i dëgjimit. */
        const gh = ttsUrl || (/generativelanguage\.googleapis\.com/i.test(url) ? url : '');
        const vbeta = gh ? (/\/v1beta\/?$/.test(gh) ? gh : gh + '/v1beta') : GEMINI_BASE;
        const modern = geminiModern(model);
        const gkey = get('TTS_API_KEY') || key;
        const endpoint = modern ? vbeta + '/interactions'
          : vbeta + '/models/' + encodeURIComponent(model) + ':generateContent';
        /* 3.x e mban `text` si transkript të fjalëpërfjellë: udhëzimet e tonit
           s'hyjnë aty (përndryshe Nina i lexon me zë), por te `speech_metadata.style`. */
        const style = get('TTS_STYLE') || 'clear and informative, steady pace';
        const payload: Record<string, unknown> = modern
          ? {
            model,
            input: [{
              type: 'user_input',
              content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }],
            }],
            // `audio/l16` → PCM i pastër 24 kHz, që koka WAV të vendoset këtu (faqja
            // merr `audio/wav`); nëse preferohet WAV i gatshëm, vendos TTS_RAW=wav.
            response_format: get('TTS_RAW') === 'wav'
              ? { type: 'audio', mime_type: 'audio/wav', sample_rate: 24000 }
              : { type: 'audio', mime_type: 'audio/l16', sample_rate: 24000 },
            generation_config: { speech_config: [{ voice }] },
          }
          : {
            contents: [{ parts: [{ text }] }],
            generationConfig: { responseModalities: ['AUDIO'], temperature: 0.4 },
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
          };
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': gkey },
          body: JSON.stringify(payload),
        });
        const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const e = o.error as Record<string, unknown> | undefined;
          const em = String((e && e.message) || '').slice(0, 200);
          const q = quotaInfo(res.status, em);
          return json({
            ok: false,
            error: 'Gemini TTS ' + res.status + (modern ? ' (interactions)' : '') + ': ' + em,
            ...(q || {}),
          }, q ? 429 : 502);
        }
        /* Audio-ja: te 3.x është `steps[].content[]` (item `audio` me `data` base64),
           te 2.5 `candidates[].content.parts[].inlineData`. */
        let dataB64 = '';
        let mime = '';
        if (modern) {
          const steps = Array.isArray(o.steps) ? (o.steps as Array<Record<string, unknown>>) : [];
          for (let i = steps.length - 1; i >= 0 && !dataB64; i--) {
            const st = steps[i] || {};
            if (st.type && String(st.type) !== 'model_output') continue;
            const cs = Array.isArray(st.content) ? (st.content as Array<Record<string, unknown>>) : [];
            for (let j = cs.length - 1; j >= 0; j--) {
              const it = cs[j] || {};
              if (it.type === 'audio' && it.data) { dataB64 = String(it.data); mime = String(it.mime_type || ''); break }
            }
          }
        } else {
          const cand = ((o.candidates as Array<Record<string, unknown>> | undefined) || [])[0];
          const parts = (((cand?.content) as Record<string, unknown> | undefined)?.parts) as Array<Record<string, unknown>> || [];
          const inline = parts.map((x) => x.inlineData as Record<string, unknown> | undefined).find((d) => d && d.data);
          if (inline) { dataB64 = String(inline.data); mime = String(inline.mimeType || 'audio/L16;codec=pcm;rate=24000') }
        }
        if (!dataB64) {
          return json({
            ok: false,
            error: 'Gemini TTS: pa audiokare (' + (modern ? 'steps' : 'blocks') + '='
              + JSON.stringify((o.promptFeedback || o.blockReason || o.status || '')).slice(0, 120) + ')',
          }, 502);
        }
        const rate = Number((/rate=(\d+)/.exec(mime) || [0, '24000'])[1]) || 24000;
        const raw = b64ToBytes(dataB64);
        // `/wav` në `mime` do të thotë se ofruesi e paketoi vetë → dërgohet siç është.
        const buf = /wav/i.test(mime) ? raw : pcmToWav(raw, rate);
        return new Response(buf.buffer as ArrayBuffer, {
          status: 200,
          headers: {
            'content-type': 'audio/wav', 'content-length': String(buf.byteLength),
            'x-nina-tts': 'gemini:' + model + ':' + voice, 'x-nina-ms': String(Date.now() - t0),
            'cache-control': 'no-store', 'access-control-allow-origin': '*',
          },
        });
      }
      const tkey = get('TTS_API_KEY') || key;
      const res = await fetch(url + '/audio/speech', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tkey },
        body: JSON.stringify({
          model, voice: String(body.voice || get('TTS_VOICE') || 'alloy'),
          input: text, response_format: String(body.format || 'mp3'), speed: Number(body.speed || 1.05),
        }),
      });
      if (!res.ok) {
        const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        const em = String(o.error || o.message || '').slice(0, 200);
        const q = quotaInfo(res.status, em);
        return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + em, ...(q || {}) }, q ? 429 : 502);
      }
      const buf = await res.arrayBuffer();
      const fmt = String(body.format || 'mp3');
      return new Response(buf, {
        status: 200,
        headers: {
          'content-type': fmt === 'wav' ? 'audio/wav' : 'audio/mpeg',
          'content-length': String(buf.byteLength),
          'x-nina-tts': 'openai:' + model, 'x-nina-ms': String(Date.now() - t0),
          'cache-control': 'no-store',
          'access-control-allow-origin': '*',
        },
      });
    } catch (err) {
      return json({ ok: false, error: 'TTS: ' + String((err as Error).message || err).slice(0, 160) }, 502);
    }
  }

  return json({ ok: false, error: 'op i panjohur: ' + (op || '—') + ' (asr | tts)' }, 400);
}));
