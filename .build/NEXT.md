# Gjendja pas §12 + §13 + §14 + §15 (28-11-2026)

## E mbyllur dhe e matur (lokalisht; §15 ende pa shtytje)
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
- `index.html` = **548 982 kark · 556 498 bait · 5 988 rreshta** · testet **594 · 594 · 0**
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
1. **Shtytja e §15** — duhet token GitHub (`fine-grained`, `Contents:write`); asnjë sekret s'ka
   në depo dhe `/tmp/ghtok` shred-ohet pas çdo raundi. Radha: `git add index.html .build tests
   _config.yml supabase/DEPLOY-LOG.md README.md` → commit → push → `GET /repos/…/pages/builds/latest`
   deris `status=built` → `curl -s …/eardhmja/index.html | sha256sum` = `sha256sum index.html`
   (live sot: `2808f65` · **529 689 bait**, pra versioni i ri është 26 809 bait më i madh).
2. **Email-et e Auth në shqip** (delivrabli i zgjedhur nga përdoruesi, ende pa skedar):
   `mailer_subjects_recovery` = „Cakto fjalëkalimin e ri për llogarinë tënde";
   `mailer_templates_recovery_content` me `{{ .ConfirmationURL }}` + „lidhja vlen 1 orë · nëse
   s'e kërkove, shpërfille"; + `invite`, `confirmation`, `magic_link`, `email_change`,
   `reauthentication` (`{{ .Token }}`). Vendoset **vetëm në panelin Supabase → Auth → Email
   templates**; 13 abllone janë anglisht; `SMTP_* = null` → dërgohen te pronari i projektit.
3. `_config.yml` (`description` i ri) i pamodifikuar te commit-i — përfshihet në shtytjen e §15.
4. `security_update_password_require_current_password = false` (që `updateUser` të punojë me
   sesionin e rikthimit) — të shihet nëse rregullohet kur të aktivizohet SMTP.
5. `uploads/*`, `supabase/*`, `tests/*`, `.build/*` s'publikohen (matur: 404 te faqja e gjallë) —
   parimi i „mjetet jashtë faqes" mbetet i vlefshëm.
