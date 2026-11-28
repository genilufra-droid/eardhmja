# Bën pjesën e testeve: (a) zgjeron EXPORTS e runner-it, (b) fut tests7 … tests18
# në vend të bllokut "8. EKSPORTE … fund".
import sys
import re
run = '/home/user/tests/proto-test.mjs'
L = open(run, encoding='utf-8').read().split('\n')

# ── (a) EXPORTS: çdo simbol i §11 duhet të jetë në listën e export (idempotent) ──
EX_ANCHOR = "shareFile,"
EX_NEW = ["pdfDoc", "SCOPE_TXT", "voiceCfg", "voiceSet", "voiceScript", "speak", "stopSpeak", "ttsReady",
          "ttsVoices", "ttsPick", "voiceBar", "voiceAfter", "speakMsg", "micAsk", "chatKey", "lateList",
          "lateSay", "lateAnswer", "agingSay", "latePackSend", "xlsxLate", "answerEx", "docLinks", "docSay",
          "openDocRef", "jumpDocRef", "readDocRef", "msgSpeak", "UNP_Q", "DOCREF_RE", "moneyize", "sayFor",
          "docRefUrl", "docRefFromHash", "copyText", "copyDocLink", "openDocHash", "writeDocHash",
          "sbCfg", "sbSet", "sbOn", "sbStatus", "sbSdk", "sbCli", "sbQ", "sbLoad", "sbWrite", "sbCall",
          "sbCard", "sbWire", "sbNum", "sbDay", "sbBool", "sbId", "sbMapDoc", "sbMapReceipt", "sbMapMove",
          "sbMapArticle", "SB_TABLES", "SB_SDK", "sbSnippets",
          "sbBoot", "sbAutoload", "sbCheckKey", "sbKeyRole", "sbInlineCfg", "sbFileCfg", "sbIsWeb",
          "sbSignIn", "sbSignOut", "sbLoadScript", "SB_SDK_LIST", "SB_SDK_LOCAL", "SB_FILE", "SB_INLINE_ID",
          "sbRtStart", "sbRtStop", "sbRtStatus", "sbRtCompanies", "sbRtEvent", "sbRtTopic",
          "SB_RT_TABLES", "SB_RT_DEBOUNCE", "sbRtState", "__sbRtApi",
          "IIC_RE", "FIC_RE", "normIic", "normFic", "fiscalIssues", "corrDoc", "payUnknown", "payKnown",
          "retransmitFisk", "summarizeCash", "cashDayKey", "cashDayOf", "cashXeh", "cashDayOpenOk", "cashDayExpect",
          "cashDayDeclare", "cashDayMove", "cashDayClose", "cashDayReopen", "autoFlag", "cashCard", "AUTO_RULES",
          "FISK_MODELS", "FISK_MODEL_DEFAULT", "FISK_E16931", "FISK_DOC_TYPES", "FISK_ID_LABELS", "FISK_SET_CO",
          "fiskVatCode", "fiskNumSq", "fiskNumDot", "fiskQty", "fiskModelOk", "fiskModelLabel", "fiskModelFor",
          "fiskModelSet", "fiskIds", "fiskIdSet", "fiskDocType", "fiskCur", "fiskRateOf", "fiskLines", "fiskSplit",
          "fiskPay", "fiskQrs", "fiskParties", "fiskPartyLines", "fiskBlocksSelfcare", "fiskBlocksEfature",
          "pdfFiskModel", "fiskPdf", "pdfWrap", "pdfWidth", "pdfFit",
          "fiskPrintHtml", "fiskPrint", "fiskQrSvg", "FISK_PRINT_CSS", "fiskPrintPages",
          "fiskRender", "fiskDocInModal", "fiskPrintClose",
          "ninaSpeak", "ninaListen", "ninaAfterReply", "ninaCmd", "ninaGl", "ninaPivot", "ninaLangOf",
          "NINA_UI", "NINA_ACTIONS_EN", "ninaT", "ninaRecLang", "ninaSpeakBubble", "ninaLangToggle", "ninaLiveToggle",
          "ninaAskEn", "ninaCmdSay", "ninaNum", "ninaInt", "ninaGl",
          "autoCtx", "autoItems", "autoExec", "autoRunAll", "docNorm",
          "sbGateHtml", "sbGateShow", "sbGateHide", "sbGateCss", "SB_GATE_ID", "sbMark", "sbLiveBadge", "sbGateCss", "renderShell", "sbSnapLocal", "sbApplyScope", "sbRestoreScope", "sbLoadScope", "sbScopeLabel", "sbScopeCounts", "SB_SCOPE", "GROUP_NIPTS", "__sbScopeApi", "ghost", "co", "act", "wh", "AUTO_RULES", "autoItems", "autoCtx", "autoExec", "autoRunAll", "autoCount", "autoOpen", "autoCan", "autoTap", "autoDoneToday", "autoSc", "vAuto", "skado", "sbPatch", "sbAutoAfter", "SB_AUTO_MAP",
          "NINA", "NINA_CSS", "NINA_ACTIONS", "NINA_STARTERS", "ninaKey", "ninaThread", "ninaLate",
          "ninaFocus", "ninaContext", "ninaNextCompany", "ninaNextActivity", "ninaPdf", "ninaAsk",
          "ninaAskNow", "ninaSay", "ninaGreet", "ninaToggle", "ninaStatus", "ninaBub", "ninaCopy",
          "ninaRetry", "ninaAct", "ninaMic", "ninaHtml", "ninaEmpty", "ninaInner", "ninaInner", "ninaPaint", "ninaSync", "ninaMount", "LS_KEY", "TODAY",
          "sbGateForgotHtml", "sbGateResetHtml", "sbGateView", "sbGateWire", "sbGateSubmit", "sbGateHelp",
          "sbForgotCopy", "sbAuthMsg", "sbRecoverUrl", "sbRecoverInfo", "sbRecoverClean", "sbPassScore",
          "sbPassCheck", "sbForgotSend", "sbResetApply", "SB_RECOVER_HASH",]
src = '\n'.join(L)
if EX_ANCHOR not in src:
    print('splice: anchori i EXPORTS s’u gjet'); sys.exit(2)
_i = next(k for k, l in enumerate(L) if EX_ANCHOR in l)
_have = set(L[_i].replace('export {', ' ').replace('}', ' ').replace('`', ' ').replace(';', ' ').replace(',', ' ').split())
_app = open('/home/user/index.html', encoding='utf-8').read()
_missing = [n for n in EX_NEW if n not in _have]
_absent = [n for n in _missing if not re.search(r'(function|const|let)\s+' + n + r'\b', _app)]
_missing = [n for n in _missing if n not in _absent]
if _absent:
    print('EXPORTS: përshikasi %s (s’ekzistojnë në app)' % ', '.join(_absent)); sys.exit(2)
if _missing:
    L[_i] = L[_i].replace(EX_ANCHOR, EX_ANCHOR + ' ' + ', '.join(_missing) + ',')
    src = '\n'.join(L)
    print('EXPORTS: u shtuan %d simbole: %s' % (len(_missing), ', '.join(_missing)))
else:
    print('EXPORTS: gati')

# kontrolli i formatit: çdo token i listës duhet të jetë identifikues i vetëm
_toks = [x.strip() for x in L[_i].replace('export {', ' ').replace('}', ' ').replace('`', ' ').replace(';', ' ').split(',')]
_bad = [x for x in _toks if x and not re.match(r'^[A-Za-z_$][A-Za-z0-9_$]*$', x)]
if _bad:
    print('EXPORTS: tokenë të dytshëm: %s' % ', '.join(repr(x) for x in _bad[:6])); sys.exit(2)

# ── (a2) de-dupe i listës së export (që 'Duplicate export' të mos kthehet) ──
src2 = '\n'.join(L)
k = src2.index('export {')
close = src2.index('}', k)
body = src2[k + len('export {'):close]
names = [x.strip() for x in body.replace('\n', ' ').split(',') if x.strip()]
seen, uniq = set(), []
for n in names:
    if n not in seen:
        seen.add(n); uniq.append(n)
if len(uniq) != len(names):
    src2 = src2[:k] + 'export { ' + ', '.join(uniq) + ' ' + src2[close:]
    L = src2.split('\n')
    print('EXPORTS: %d → %d simbole unike' % (len(names), len(uniq)))

# ── (b) blloqet e testeve ──
A = next(k for k, l in enumerate(L) if '============ 8. EKSPORTE' in l)
B = next(k for k, l in enumerate(L) if l.startswith('fs.unlinkSync(tmp);'))
parts = []
for f in ('tests7.mjs', 'tests9.mjs', 'tests10.mjs', 'tests11.mjs', 'tests14.mjs', 'tests15.mjs', 'tests16.mjs', 'tests17.mjs', 'tests18.mjs'):
    parts += open('/home/user/.build/' + f, encoding='utf-8').read().rstrip('\n').split('\n')
L[A:B] = parts
open(run, 'w', encoding='utf-8').write('\n'.join(L))
print('splice: %d..%d ← tests7+9+10+11+14+15+16+17+18 → %d rreshta gjithsej' % (A + 1, B, len(L)))
