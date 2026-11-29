import pathlib

p = pathlib.Path('/home/user/supabase/functions/nina-voice/index.ts')
s = p.read_text(encoding='utf-8')

# ── 1) zbulimi i dialektit ────────────────────────────────────────────────────
anchor = """const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';"""
assert s.count(anchor) == 1
add = anchor + """

/** Gemini 3.x TTS flet «Interactions API» (`POST /v1beta/interactions`): trupi ka
    `input` + `response_format` + `generation_config.speech_config`, kurse forma e
    vjetër (`…/models/<model>:generateContent` me `responseModalities`) është e
    2.5-ses — e cilës Google e shkëputi më 2026-11-17. Një klient që vendos
    `TTS_MODEL=gemini-3.8-flash-tts` s'duhet të marrë 404 vetëm sepse mielli
    i kaluar e dërgonte tek porta tjetër. */
function geminiModern(model: string): boolean {
  return /^gemini-[3-9]/i.test(String(model || ''));
}"""
s = s.replace(anchor, add, 1)

# ── 2) dy qepje në një derë ───────────────────────────────────────────────────
old = """        const voice = String(body.voice || get('TTS_VOICE') || 'Kore');
        const endpoint = (url ? (/\\/v1beta\\/?$/.test(url) ? url.replace(/\\/+$/, '') : url + '/v1beta') : GEMINI_BASE)
          + '/models/' + encodeURIComponent(model) + ':generateContent';
        const gkey = get('TTS_API_KEY') || key;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': gkey },
          body: JSON.stringify({
            contents: [{ parts: [{ text }] }],
            generationConfig: { responseModalities: ['AUDIO'], temperature: 0.4 },
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
          }),
        });
        const o = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const e = o.error as Record<string, unknown> | undefined;
          return json({ ok: false, error: 'Gemini TTS ' + res.status + ': ' + String((e && e.message) || '').slice(0, 200) }, 502);
        }
        const cand = ((o.candidates as Array<Record<string, unknown>> | undefined) || [])[0];
        const parts = (((cand?.content) as Record<string, unknown> | undefined)?.parts) as Array<Record<string, unknown>> || [];
        const inline = parts.map((x) => x.inlineData as Record<string, unknown> | undefined).find((d) => d && d.data);
        if (!inline) {
          return json({ ok: false, error: 'Gemini TTS: pa audiokare (blocks=' + JSON.stringify((o.promptFeedback || o.blockReason || '')).slice(0, 120) + ')' }, 502);
        }
        const mime = String(inline.mimeType || 'audio/L16;codec=pcm;rate=24000');
        const rate = Number((/rate=(\\d+)/.exec(mime) || [0, '24000'])[1]) || 24000;
        const raw = b64ToBytes(String(inline.data));"""
assert s.count(old) == 1, 'anchor dega gemini'

new = """        const voice = String(body.voice || get('TTS_VOICE') || 'Kore');
        const vbeta = url ? (/\\/v1beta\\/?$/.test(url) ? url.replace(/\\/+$/, '') : url + '/v1beta') : GEMINI_BASE;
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
          return json({
            ok: false,
            error: 'Gemini TTS ' + res.status + (modern ? ' (interactions)' : '') + ': '
              + String((e && e.message) || '').slice(0, 200),
          }, 502);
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
        const rate = Number((/rate=(\\d+)/.exec(mime) || [0, '24000'])[1]) || 24000;
        const raw = b64ToBytes(dataB64);"""
s = s.replace(old, new, 1)

# ── 3) hint-i: vlerat e sakta për 2026-11 ═════════════════════════════════════
oldh = """      hint: 'supabase secrets set LLM_API_KEY=… LLM_API_URL=https://…/v1 STT_MODEL=… TTS_MODEL=… TTS_VOICE=… '
        + '(Groq për ASR: LLM_API_URL=https://api.groq.com/openai/v1 · STT_MODEL=whisper-large-v3; '
        + 'për Gemini TTS: TTS_MODEL=gemini-2.5-flash-preview-tts · TTS_VOICE=Kore · TTS_API_URL=larg, '
        + 'ose TTS_PROVIDER=gemini me TTS_API_KEY të veçantë)',"""
assert s.count(oldh) == 1, 'anchor hint'
newh = """      hint: 'supabase secrets set LLM_API_KEY=… LLM_API_URL=https://…/v1 LLM_MODEL=… STT_MODEL=… '
        + 'TTS_PROVIDER=gemini TTS_MODEL=… TTS_VOICE=… · Groq (kyç falas te console.groq.com/keys): '
        + 'LLM_API_URL=https://api.groq.com/openai/v1 · STT_MODEL=whisper-large-v3; '
        + 'Gemini TTS (kyç te aistudio.google.com/apikey): TTS_MODEL=gemini-3.8-flash-tts · '
        + 'TTS_VOICE=Kore — shqipja ("Tosk Albanian") është vetëm te Flash, jo te '
        + 'Flash-Lite; `gemini-2.5-flash-preview-tts` u shkëput më 2026-11-17 · '
        + 'TTS_API_URL: leje bosh (merret GEMINI_BASE)',"""
s = s.replace(oldh, newh, 1)

p.write_text(s, encoding='utf-8')
print('✓ voice6 · ' + str(len(s)) + ' bait')
