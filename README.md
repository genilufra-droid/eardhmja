# AutoPilot · back-office me TVSH, stok, pagesa dhe marketing

Një aplikacion i vetëm HTML (pa build, pa server) + një shtresë opsionale Supabase.
**Kjo deget (rrënja e repo-s) është ajo që shërbehet nga GitHub Pages:** `index.html` i
plotë — 11 pamjet, 114 raportet, TVSH-ja, përputhja e pranimeve, Bordi, eksportet xlsx/PDF,
regjistrimi fiskal, zëri dhe thellimi i URL-së `#doc=`.

| Sa | Vlera (e matur, jo e supozuar) |
|---|---|
| `index.html` | 403 421 kark · 4 310 rreshta · i vetmi skedar që kërkon shfletuesi për të punuar |
| `vendor/supabase-2.45.0.js` | 108 678 kark · UMD, `createClient` — SDK i vinçuar në repo, pa detyrim CDN |
| `supabase/migrations/` | 10 skedarë, **të 10 zbatuar** në instancën `uqwcccvhihwzegntoikj` |
| Struktura live | 21 tabela · 8 pamje · 1 matview · 47 politika · RLS aktive 21/21 · Postgres 17.12 |
| Prova e identitetit | `select * from public.rls_selftest()` → **45 kontrolle · 45 kaluan · 0 dështuan** |
| Suite e faqes | `node tests/proto-test.mjs` → **502 pika · 502 kaluan · 0 dështuan** (13 për hostimin) |

---

## 1. Publikimi nga GitHub Pages

```bash
# 1) krijo repo-n (publike ose private — për Pages nuk ka rëndësi)
gh repo create autopilot --public --source=. --push        # ose butonat në web

# 2) pa `gh`, me dorë:
git init -b main && git add -A && git commit -m "AutoPilot · faqja e plotë + shtresa Supabase"
git remote add origin https://github.com/<PËRDORUESI>/autopilot.git
git push -u origin main

# 3) Settings → Pages → Source: “Deploy from a branch” · Branch: main · / (root) → Save
```

Pas 30–90 s: `https://<PËRDORUESI>.github.io/autopilot/` hap prototipin e plotë me të
dhënat demonstrative (localStorage). Çdo shtytje në `main` ripublikon.

**Pse ka `_config.yml`:** faqja shërbehet nga rrënja, por repo-ja mban edhe `supabase/`
(migrimet, skema, 351 430 kark të `seed.sql`) dhe `tests/`. Blloku `exclude:` i thotë
Jekyll t'i kopjojë ato jashtë faqes, që `https://…/supabase/migrations/0001_tables.sql`
të mos shkarkohet nga kushdo. `vendor/` **nuk** përjashtohet — faqja e ka nevojë.
Nëse ndonjëherë dëshiron të publikosh gjithçka (p.sh. për një repo private që shërben edhe
si dokumentacion), fshi `_config.yml` dhe vi `>.nojekyll`:

```bash
rm _config.yml && touch .nojekyll && git commit -am "Pages: pa Jekyll" && git push
```

## 2. Lidhja me Supabase (opsionale, por e gatshme)

`./autopilot.supabase.json` (në të njëjtën dege me `index.html`) e heq hapin manual:

```json
{ "url": "https://uqwcccvhihwzegntoikj.supabase.co",
  "anonKey": "sb_publishable_…",
  "ready": ["documents"], "autoload": false }
```

Radha e zbulimit është (parakuptohet pa pyetur): `window.__AUTOPILOT_SB` →
`<script type="application/json" id="autopilot-sb-config">` brenda HTML → `./autopilot.supabase.json`
→ `localStorage` (ç'ruan kartela **Migrimi → Shtresa e të dhënave**). `autoload: true` bën
hidrataren nëse ka sesion; `ready` është lista e tabelave që Supabase i zëvendëson (mbetja
mbetet lokale — kjo është marrëveshja e migrimit hap pas hapi).

Kodi refuzon në hyrje çelësin e gabuar: `sb_secret_…` dhe një JWT me `role=service_role`
nuk pranohen kurrë në browser (faqja publike e ka kodin e hapur); `url` duhet të përputhet
me `^https://<ref>.supabase.co$`. Kyçi publik (publishable/anon) është i pari për
të qenën publik — sigurinë e mban RLS-ja, jo fshehtja e kyçit.

## 3. Hyrja dhe rolet (të matura mbi instancën, 27-11-2026)

Karta e Migrimit ka `email + fjalëkalim → Hyr` (`auth.signInWithPassword`), pastaj
`⟳ Faro nga Supabase`. `./autopilot.supabase.json` ka `ready: ["documents","goods_receipts"]`
(dokumente + pranime nga baza, pjesa tjetër mbetet lokale).

5 përdorues demo (të njëjtin fjalëkalim, i dërguar në bisedë — **jo në repo**):

| Email | Roli në `memberships` | `GET documents` | `POST documents` | `POST goods_receipts` (Qendrore) | (tjetër) | `PATCH pranimet` | `DELETE documents` |
|---|---|---|---|---|---|---|---|
| `menaxhere@…` | `manager` | 1 rresht | **201** | `403` (s’ është magazinier) | 4 rreshta stok | 2 rreshta | 0 (`owner` vetëm) |
| `kontabilitet@…` | `accountant` | 1 | **201** | `403` | 4 | 2 | 0 |
| `kase@…` | `cashier` | 1 | **`403 · 42501`** | `403` | 4 | **0 rreshta** | 0 |
| `magaziniere@…` | `warehouse` + `warehouse_id`=Qendrore | 1 | `403` | **201** | **2 rreshta** (vetëm magazina e vet) | 2 | 0 |
| `marketing@…` | `marketing` | 1 | `403` | `403` | 4 | **0 rreshta** | 0 |

Që rreshtat të mos jenë thjesht të parë, por të matur: kolonat vijnë nga të njëjtat
kërkesa REST që bën shfletuesi (`.build/role-matrix.mjs`), dhe duket edhe kufizimi i
revokuar — `documents_read` / `stock_read` / `v_rpt_stock` filtojnë nga
`memberships.warehouse_id`, prandaj magazinierit i dalin 2 nga 4 lëvizje.
Ky është saktësisht ai që do të trashëgojë `vision.ts`.

Rreshtat e demonstrimit: 1 kompani (`Demo AutoPilot sh.p.k.` · NIPT `L42618903P`), 2 magazinë,
1 faturë prurjeje `187/2026` (40 000 + 8 000 TVSH = 48 000 L) me 1 resht, 1 kundërshtar,
2 pranime (njëra `ok`, tjetra `missing_invoice` → exception-at e Bordit), 4 lëvizje stok.
Për t’i hequr: `delete from public.documents; delete from public.goods_receipts;
delete from public.stock_movements; delete from public.companies;` +
`delete from auth.users where email like '%@autopilot.al';`.
Krijuar me `POST /auth/v1/signup` (jo me insert manual — shih `supabase/DEPLOY-LOG.md` §31);
`disable_signup` u kthye në `true` dhe `mailer_autoconfirm` në `false` pas provës.

## 4. Kontrolli (para çdo shtytjeje)

```bash
node tests/proto-test.mjs                     # 502 pika (13 për hostimin)
python3 supabase/tools/check_migrations.py    # 177 pohime · 0 gabime · 2 paralajmërime placeholder
node .build/pgparse.mjs                       # gramatika reale e Postgres për 177 deklarata
node .build/parse-selftest.mjs && node .build/check-plans.mjs
./supabase/tools/typecheck.sh                 # Edge Functions (Deno)
node .build/mkseed.mjs --check                # seed ↔ skema
python3 .build/reinstall-seam.py              # ripërsërit .build/sbseam.js → index.html
python3 .build/pages-sim.py                   # ç'do të botojë Pages (4 skedarë · 512 486 kark)
```

Ndryshimet logjike bëhen te `.build/sbseam.js` (burimi i shtresës), jo te `index.html`;
migrimet gjenerohen nga `.build/supabase-extra.py` + `.build/mkappschema.py`.

## 5. Ç'është ende e hapur (i njëjti listë si `supabase/README.md`)

1. **Spike J0** — token-at easyPos Cloud (pa to, `sync-cis`/`ocr-extract` nuk kanë burim). Kontakt: WhatsApp `+355 69 708 8899`, `support@easypos.al`.
2. Edge Functions **s' janë të deployuara**: `POST https://uqwcccvhihwzegntoikj.supabase.co/functions/v1/sync-cis` → `404 NOT_FOUND` (i matur). Burimet janë në `supabase/functions/`; `supabase functions deploy` kërkon `EASYPOS_BASE` si sekret projekti.
3. `seed.sql` (351 430 kark) s'është ngarkuar — u zgjodh struktura vetëm.
4. Te 0009, `cron.schedule('sync-cis', …)` ka `<PROJECT_REF>` (përdoruesi duhet ta zëvendësojë); `refresh-mv-pnl` është aktiv çdo 15 min.
5. `vision.ts` (UI e Android-a) thërret të njëjtat Edge Functions → bllokohet nga 1.
