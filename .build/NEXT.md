# Gjendja pas §12 + §13 + §14 + §15 (28-11-2026) — të gjitha të shtyera

## E mbyllur dhe e matur
- **§12 — dy modelet zyrtare** (`selfcare` + `efature`, shitje dhe blerje), pa asnjë numër të
  llogaritur në model: `.build/fiskmodels.js` (24 774 kark) → inline me
  `.build/install-fiskmodels.py` (7 patch-e të motorrit + 12 shenjues); `--check` → `moduli 1:1`.
- **§15 — `efature` 1:1 me `uploads/ABI ESSE.pdf`** (5 faqe: seksione me vijë nënë, kartat e
  palëve me 8 rreshta, tabelë 11-koloneshe, `TOTAL NË ALL` 5 rreshta, një bllok pagese për
  llogari, 2 QR, `Specifikimi i hollësishëm` me `Shuma bazë` 4 shifra/pikë, footer DPT/AKSHI +
  `faqja n/N`). Verifikimi bëhet me **renderim**: `node .build/dump15.mjs` (s'ruhet → rishkruhet
  ç'do raund) + `pip install pymupdf` + lexim imazhi, jo vetëm `extract_text()`.
- **§13 + figura e Ninës**: `.build/nina.js` (38 810 kark) me `--nina-face` (18 714 kark base64,
  një figurë, 0 URL të jashtme), kartën „Si punon · 3 hapa" kur biseda është bosh, rreshtin
  `.gnina` te karta e hyrjes (`#sbgNina` → `ninaToggle(true)`) dhe `body.sbGating` (paneli
  10000/10001 mbi derën 9999). Burimi i figurës: `.build/nina-avatar.png` → `python3
  .build/mknina.py` (`--check` = 1:1).
- **§14 — pa shënime zhvilluesi**: `.build/sbseam.js` (68 993 kark) + `install-copy.py --check`;
  në faqe: `prototip lokal` 0 · `Sesioni mban 1 orë` 0 · `(RLS)` 0 · `src="http` 0 · `url(http` 0.
  Rikthimi i fjalëkalimit funksional (PKCE te `sbResetApply`, pa token në URL, pa zbulim
  ekzistence; `POST /auth/v1/recover` → `200 {}` si me email ekzistues ashtu jo).
- `index.html` = **548 982 kark · 556 498 bait · 5 988 rreshta**
  · **shtyer te GitHub si `c710de9`** → Pages `built` 10:03:05Z → faqja e gjallë **556 498 bait** me **sha256 identike** me lokalin (`c0698bfd0fb0b07e…`) · testet **594 · 594 · 0**
  (§15 18 · §16 17 · §17 16) · `pdf-geo-check` 6/6 · `check_migrations` 221/0/2 · `typecheck.sh`
  OK · `mkseed --check` OK · `pages-sim` 10 skedarë · 0 rrjedhje.

## Kontrolli që duhet ribërë pas çdo ndryshimi
```
python3 .build/reinstall-seam.py && python3 .build/splice-tests.py
python3 .build/install-fiskmodels.py --check   # §12/§15: 12 shenjues ×1 · moduli 1:1
python3 .build/install-nina.py --check         # §13: 10 shenjues ×1 · moduli 1:1
python3 .build/mknina.py --check               # figura: 1:1 me .build/nina-avatar.png
python3 .build/install-copy.py --check         # §14: 0 gjurmë zhvilluesi · fraqet ×1
node tests/proto-test.mjs                      # 594 pika · 594 ✓ · 0 ✗
node .build/pdf-geo-check.mjs                  # gjeometria e PDF-ve: 6 dokumente · 0 anormale
python3 .build/pages-sim.py                    # 10 skedarë · 0 rrjedhje · ./assets ✓
awk '/<script>/{f=1;next} /<\/script>/{f=0} f' index.html > /tmp/all.js && node --check /tmp/all.js
python3 supabase/tools/check_migrations.py     # 221 pohime · 0 gabime · 2 paralajmërime
bash supabase/tools/typecheck.sh && node .build/mkseed.mjs --check
node .build/check-plans.mjs                    # kërkon `npm i pg` (s'ruhet midis mesazheve)
DEMO_PW=$(cat /tmp/demopw) node .build/scope-live.mjs   # live 32/32 (kërkon /tmp/demopw)
```
Provat vizuale (s'riprodhohen pa `pip install playwright && playwright install chromium` dhe
`pip install pymupdf`): `.build/proof/nina-{gate-card,gate-row,panel,fab}.png`,
`.build/proof/{sale-f1,sale-f2,sale-f5,mostra-f1}.png`.

## E hapur
0. **Revokimi i token-ave** — dy PAT-e klasike qarkulluan në bisedë; asnjë s'u ruhit në depo
   (`shred -u /tmp/ghtok`; `.git/config` dhe `~/.git-credentials` pa gjurmë). Për shtytjet e
   ardhshme: `fine-grained` me `Contents:write` (+ `Pages:read` për statusin e ndërtimit).
1. **Email-et e Auth në shqip** — tekstet e përkthyera janë në `supabase/AUTH-EMAILS-SQ.md`;
   mbetet vetëm ngjitja në panel:
   `mailer_subjects_recovery` = „Cakto fjalëkalimin e ri për llogarinë tënde";
   `mailer_templates_recovery_content` me `{{ .ConfirmationURL }}` + „lidhja vlen 1 orë · nëse
   s'e kërkove, shpërfille"; + `invite`, `confirmation`, `magic_link`, `email_change`,
   `reauthentication` (`{{ .Token }}`). Vendoset **vetëm në panelin Supabase → Auth → Email
   templates**; 13 abllone janë anglisht; `SMTP_* = null` → dërgohen te pronari i projektit.

2. `security_update_password_require_current_password = false` (që `updateUser` të punojë me
   sesionin e rikthimit) — të shihet nëse rregullohet kur të aktivizohet SMTP.
3. `uploads/*`, `supabase/*`, `tests/*`, `.build/*` s'publikohen (matur: 404 te faqja e gjallë) —
   parimi i „mjetet jashtë faqes" mbetet i vlefshëm.
