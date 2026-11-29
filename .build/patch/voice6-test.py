import pathlib

p = pathlib.Path('/home/user/tests/proto-test.mjs')
s = p.read_text(encoding='utf-8')

# ── a) ofruesi i rremë njeh edhe Interactions API-në (dialekti i 3.x) ──────────
old = """      if (url.indexOf(':generateContent') >= 0)
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: b64pcm } }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } })"""
new = """      if (url.indexOf('/interactions') >= 0) {
        const reqB = JSON.parse(String(init.body))
        const want = ((reqB.response_format || {}).mime_type) || 'audio/l16'
        return new Response(JSON.stringify({ id: 'it-1', steps: [{ type: 'model_output', content: [{ type: 'audio', mime_type: want, data: b64pcm }] }] }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.indexOf(':generateContent') >= 0)
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: b64pcm } }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } })"""
assert s.count(old) == 1, 'anchor fake-fetch'
s = s.replace(old, new, 1)

# ── b) rastet e reja: 3.8 flash-tts (interactions) + TTS_RAW=wav ──────────────
old2 = """  return 'ok: 503+hint · multipart Groq (whisper-large-v3, sq + prompt 224 kark) · /audio/speech për OpenAI · PCM→WAV 24 kHz për Gemini (44+96 bait)'"""
new2 = """  /* ── Gemini 3.x: `gemini-3.8-flash-tts` duhet të shkojë te Interactions API ──
     (forma e vjetër `:generateContent` u shkëput 2026-11-17; këtu matet që të dyja
     qepjet punojnë nga e njëjta derë, pa i thyer klientin e faqes) */
  if (!/function geminiModern/.test(src)) throw new Error('artefakti s’ka geminiModern (rigjenero bundle-fn.py --emit nina-voice)')
  const g3 = Object.assign({}, groq, { TTS_MODEL: 'gemini-3.8-flash-tts', TTS_VOICE: 'Kore', TTS_API_KEY: 'gkey-stub' })
  const nBefore = calls.length
  const f = await run(g3, { op: 'tts', text: 'Xeha sot: 4 500 lekë' })
  if (f.status !== 200) throw new Error('TTS 3.8: ' + f.status + ' ' + (await f.text()).slice(0, 110))
  const i38 = calls.filter((x) => x.url.indexOf('/v1beta/interactions') >= 0).pop()
  if (!i38) throw new Error('TTS 3.8: s’u thirr /v1beta/interactions — ' + calls.slice(nBefore).map((x) => x.url).join(','))
  if (calls.slice(nBefore).some((x) => x.url.indexOf(':generateContent') >= 0)) throw new Error('TTS 3.8: u thirr edhe :generateContent (dialect i përzier)')
  const f38 = JSON.parse(i38.init.body)
  if (f38.model !== 'gemini-3.8-flash-tts') throw new Error('3.8: model = ' + f38.model)
  if (i38.headers['x-goog-api-key'] !== 'gkey-stub') throw new Error('3.8: x-goog-api-key mungon')
  if (!f38.input || f38.input[0].type !== 'user_input') throw new Error('3.8: forma e `input`: ' + JSON.stringify(f38.input).slice(0, 80))
  const part0 = f38.input[0].content[0]
  if (part0.type !== 'text' || part0.text !== 'Xeha sot: 4 500 lekë') throw new Error('3.8: teksti = ' + String(part0.text).slice(0, 40))
  if (!part0.annotations || part0.annotations[0].type !== 'speech_metadata' || !part0.annotations[0].style) throw new Error("3.8: speech_metadata.style mungon (udhëzimi i tonit s’duhet të lexohet me zë)")
  if (f38.response_format.type !== 'audio' || f38.response_format.mime_type !== 'audio/l16' || f38.response_format.sample_rate !== 24000) throw new Error('3.8: response_format = ' + JSON.stringify(f38.response_format))
  if (!Array.isArray(f38.generation_config.speech_config) || f38.generation_config.speech_config[0].voice !== 'Kore') throw new Error('3.8: speech_config = ' + JSON.stringify(f38.generation_config.speech_config))
  if ('contents' in f38 || 'generationConfig' in f38 || 'speechConfig' in f38) throw new Error('3.8: fusha të dialect-it të vjetër në trup: ' + Object.keys(f38).join(','))
  if (f.headers.get('x-nina-tts') !== 'gemini:gemini-3.8-flash-tts:Kore') throw new Error('3.8: ' + f.headers.get('x-nina-tts'))
  if (f.headers.get('content-type') !== 'audio/wav') throw new Error('3.8: content-type ' + f.headers.get('content-type'))
  const wav38 = new Uint8Array(await f.arrayBuffer())
  const dv38 = new DataView(wav38.buffer)
  const tag38 = (o) => String.fromCharCode(wav38[o], wav38[o + 1], wav38[o + 2], wav38[o + 3])
  if (tag38(0) !== 'RIFF' || tag38(8) !== 'WAVE' || tag38(36) !== 'data') throw new Error('3.8: WAV i montuar keq: ' + tag38(0) + '/' + tag38(8) + '/' + tag38(36))
  if (wav38.byteLength !== 44 + pcm.byteLength || dv38.getUint32(24, true) !== 24000) throw new Error('3.8: ' + wav38.byteLength + ' bait · ' + dv38.getUint32(24, true) + ' Hz')
  // TTS_RAW=wav → ofruesi paketon vetë → kalim i pastër, pa kokë të dyfishtë
  const gw = Object.assign({}, g3, { TTS_RAW: 'wav' })
  const h = await run(gw, { op: 'tts', text: 'Përshëndetje' })
  if (h.status !== 200) throw new Error('TTS_RAW=wav: ' + h.status)
  const iw = calls.filter((x) => x.url.indexOf('/v1beta/interactions') >= 0).pop()
  if (JSON.parse(iw.init.body).response_format.mime_type !== 'audio/wav') throw new Error('TTS_RAW=wav: u kerkua ' + iw.init.body.slice(0, 120))
  const raw38 = new Uint8Array(await h.arrayBuffer())
  if (raw38.byteLength !== pcm.byteLength) throw new Error('TTS_RAW=wav: ' + raw38.byteLength + ' bait (prishej ' + pcm.byteLength + ', pa kokë tjetër)')
  return 'ok: 503+hint · multipart Groq (whisper-large-v3, sq + prompt 224 kark) · /audio/speech për OpenAI · PCM→WAV 24 kHz për Gemini 2.5 · Interactions API për 3.8 (2 qepje, TTS_RAW=wav pa kokë të dyfishtë)'"""
assert s.count(old2) == 1, 'anchor return'
s = s.replace(old2, new2, 1)
p.write_text(s, encoding='utf-8')
print('✓ testi u zgjeruar')
