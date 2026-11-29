#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Spjest testet e zërit te tests/proto-test.mjs (me para kufitare), dhe EXPORTS."""
import io

P = 'tests/proto-test.mjs'
lines = io.open(P, encoding='utf-8').read().split('\n')


def at(n):
    return lines[n - 1]


# ── kufijtë: blloku i vjetër i kontrollit të VAD-it ──────────────────────────────
A, B = 5667, 5690
assert at(A).startswith("await t('R2 ZË: VAD-ja ndan radhët"), at(A)[:60]
assert at(B) == '})', repr(at(B))
assert at(B + 1) == '', repr(at(B + 1))
assert at(B + 2).startswith("await t('R2 ZË: pa mikrofon"), at(B + 2)[:60]

new_block = io.open('.build/patch/voice-tests.txt', encoding='utf-8').read().rstrip('\n').split('\n')
out = lines[:A - 1] + new_block + [''] + lines[B:]
src = '\n'.join(out)

# ── izolimi i kontrollit pasues: mbyll gjithçka para se të hapë dok-un ────────────
old_iso = """await t('R2 ZË: pa mikrofon (Firefox/refuzim) dritarja mbetet e përdorshme me tekst', async () => {
  const md = globalThis.navigator.mediaDevices;"""
new_iso = """await t('R2 ZË: pa mikrofon (Firefox/refuzim) dritarja mbetet e përdorshme me tekst', async () => {
  M.ninaVoiceStop();
  const md = globalThis.navigator.mediaDevices;"""
assert src.count(old_iso) == 1, 'izolimi'
src = src.replace(old_iso, new_iso)

# ── EXPORTS: simbolet e reja që kontrollohen nga jashtë ──────────────────────────
for sym, anchor in [
    ('ninaVoiceStop, ntkStopTalk, ntkEcho, ntkAsk, ntkWhole, ntkEnd, NTK_ASR_PROMPT, ninaSqRepair, ninaCmdOf, ninaFold,',
     'ninaTalkFeed, ninaTalkStart, ninaTalkStop,'),
]:
    assert src.count(anchor) == 1, 'EXPORTS anchor'
    src = src.replace(anchor, anchor + ' ' + sym)

io.open(P, 'w', encoding='utf-8').write(src)
print('blloku: %d rreshta → %d · EXPORTS u shtua' % (B - A + 1, len(new_block)))
