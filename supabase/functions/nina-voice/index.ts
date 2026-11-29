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
      hint: 'supabase secrets set LLM_API_KEY=… LLM_API_URL=https://…/v1 STT_MODEL=… TTS_MODEL=… TTS_VOICE=…',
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
      fd.append('prompt', 'Shqip standard, numra dhe data; terminologji: TVSH, faturë, xehë, stok, BYR.');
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
    try {
      const res = await fetch((get('TTS_API_URL') || base).replace(/\/+$/, '') + '/audio/speech', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model: get('TTS_MODEL') || 'tts-1', voice: String(body.voice || get('TTS_VOICE') || 'alloy'),
          input: text, response_format: String(body.format || 'mp3'), speed: Number(body.speed || 1.05),
        }),
      });
      if (!res.ok) {
        const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + String(o.error || o.message || '').slice(0, 200) }, 502);
      }
      const buf = await res.arrayBuffer();
      const fmt = String(body.format || 'mp3');
      return new Response(buf, {
        status: 200,
        headers: {
          'content-type': fmt === 'wav' ? 'audio/wav' : 'audio/mpeg',
          'content-length': String(buf.byteLength),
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
