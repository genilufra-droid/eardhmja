#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vija e katërt: urdhër vetëm folja në krye të fjalisë (pa navigim me kyç të
rastësishëm), goja e dok-u s'lexohet kur dritarja është mbyllur, dhe ASR-ja e
serverit merr një «prompt» fjalori shqip (bias për TVSH/BYR/NIPT/xehë…)."""
import io, sys
P = 'index.html'
s = io.open(P, encoding='utf-8').read()
done = []


def rep(label, old, new):
    global s
    c = s.count(old)
    if c != 1:
        print('DUPSKO ▸ %s : %d përputhje' % (label, c))
        sys.exit(1)
    s = s.replace(old, new)
    done.append(label)


rep('ninaCmdOf.lead',
    """function ninaCmdOf(q) {
  const s0 = String(q == null ? '' : q).trim();
  if (!s0 || /[?]/.test(s0)) return '';
  const cmd = (typeof ninaCmd === 'function') ? ninaCmd(s0) : '';
  if (!cmd) return '';
  const w = ninaFold(s0).split(' ').filter(Boolean);
  if (w.length > 3) return '';
  if (/(fatur|tvsh|stok|ark|xeh|kasa|klient|furnitor|raport|deklarata|muaj|vones|pages|detyrim|bilanc|fitim|marzh|prodhim|dokument|sot|shitje|blerje|sasi|cmim)/.test(ninaFold(s0))) return '';
  return cmd
}""",
    """const NINA_CMD_LEAD = {
  selfcare: ['vetefaturim', 'selfinvoice', 'selfcare', 'dpt'],
  efature: ['printo', 'print', 'fature', 'fatura', 'einvoice', 'invoice', 'platforma', 'qendrore'],
  wa: ['dergo', 'send', 'whatsapp'],
  paid: ['sheno', 'mark', 'paid'],
  excel: ['eksporto', 'export', 'excel', 'csv'],
  vat: ['libri', 'ledger', 'book'],
  tax: ['deklarata', 'declaration', 'return'],
  tenant: ['kompanin', 'company', 'tenant', 'ndrysho'],
  clear: ['pastro', 'clear']
};
function ninaCmdOf(q) {
  const s0 = String(q == null ? '' : q).trim();
  if (!s0 || /[?]/.test(s0)) return '';
  const n = ninaFold(s0);
  const w = n.split(' ').filter(Boolean);
  if (!w.length || w.length > 5) return '';
  /* fjalë pyetëse kudo në fjali = kërkesë numrash: aty përgjigjet truri, jo navigimi */
  if (/(^|\\s)(sa|cili|cilat|ciles|cilit|cila|kur|pse|perse|sesi|si|kush|cfare|fare|je|ka|ku|je|ki|prap|edhe)(\\s|$)/.test(n)) return '';
  const cmd = (typeof ninaCmd === 'function') ? ninaCmd(s0) : '';
  if (!cmd) return '';
  /* urdhri njihet kur FOLJA E PARË e mbart: «printo faturën» → po; «sa printime ka,
     fatura e re» → jo. Kyç i rastësishëm në mes të fjalisë s'vepron asgjë. */
  const lead = NINA_CMD_LEAD[cmd];
  if (!lead) return cmd;
  const hit = (x) => { for (const y of lead) if (y === x || (y.length >= 4 && x.length >= 4 && (y.startsWith(x) || x.startsWith(y)))) return true; return false };
  if (hit(w[0])) return cmd;
  if (w.length <= 3 && w.some(hit)) return cmd;           /* fjali e shkurtër: folja kudo në të */
  return '';
}""")

rep('ntkSay.mbyllur',
    """function ntkSay(text) {
  const t = String(text == null ? '' : text).replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim();
  if (!t) { ntkArm(NTK.handsfree ? 'idle' : 'ready'); return { state: 'empty' } }""",
    """function ntkSay(text) {
  const t = String(text == null ? '' : text).replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim();
  if (!t) { ntkArm(NTK.handsfree ? 'idle' : 'ready'); return { state: 'empty' } }
  /* dritarja u mbyll (X / Esc) ndërsa përgjigja po vinte: s'ka gojë që flet pas vdekjes */
  if (!NTK.on) return { state: 'off' }""")

rep('asr.prompt',
    """  const r = await ninaTalkFetch('nina-voice', { op: 'asr', audio: b64, mime: 'audio/webm', lang: 'sq' }, 45000);""",
    """  const r = await ninaTalkFetch('nina-voice', { op: 'asr', audio: b64, mime: 'audio/webm', lang: 'sq', prompt: NTK_ASR_PROMPT }, 45000);""")

rep('asr.prompt.def',
    """function ntkRecStart() {""",
    """/* Fjalor i biznesit shqip: Whisper e merr «prompt» si anshmëri — pa të, «TVSH»
   del «ti vi sh», «NIPT» del «nipt/night», «xeha» del «sheha». Një rresht i vetëm
   e shtyn modelin nga ortografia e saktë (testuar në rrugën e serverit). */
const NTK_ASR_PROMPT = 'AutoPilot: TVSH, fatura, faturat, pagesa, e papaguar, vonesë, BYR, NIPT, xeha, arkë, depozite, tërheqje, stok, magazinë, klientë, furnitorë, deklarata mujore, bilanc, fitim, marzh, prodhim, sera, fushatë, audit, shtator, tetor, nëntor.';
function ntkRecStart() {""")

io.open(P, 'w', encoding='utf-8').write(s)
print('shkruar: %s' % ', '.join(done))
