# Modelet e dokumentave dhe formatet — studio nga easyPos

Dokument inxhinierik (s'pjesë e faqes së publikuar `index.html`).

**Burimi:** SPA live `https://app.easypos.al/dashboard` — `index.html` (1 622 kark) +
`runtime.33b39040.js` (26 726 B) + `app.853dd994.js` (1 854 408 B) +
`vendors.7ebc93cf.js` (8 182 696 B) + 8 `chunk-*.js`. Skedarët e papunësuar dhe
nxjerrjet nga minerat (`.easypos/mine*.mjs`) janë në `/home/user/.easypos/`,
përmbledhjet në `/home/user/.easypos/out/` (`shtigjet.txt` = 205 shtigje API,
`modeli-document.txt`, `kolonat.txt`, `pdf-fatura.txt`, `fjalor-dokument.txt`,
`regulla.txt`, `regulla2.txt`). Çdo pohim këtu vjen nga ato skedarë.

**Kufiri:** hyrja me kredencialet e dhënë u refuzua —
`POST https://api.easypos.al/auth-service/v1/auth/sign-in` me
`{username:"…@…",password:"…"}` (trupi i saktë sipas kodit të SPA-së) → **HTTP 400**
`{"code":"InvalidCredentials","message":"Kredencialet nuk janë të sakta!"}`. Si pasojë
**asnjë e dhënë reale e klientit nuk u lexua** dhe formatet e payload-eve që shkojnë në
server (vlerat e `pendingType`/`confirmType`, emrat monetarë të rreshtit) mbeten të
paspecifikuara. Tjera u plotësua me specifikimin zyrtar të DPT-së.

---

## 1. Baza e shërbimeve (13, nga `app.js`)

| Konstantja | Adresa | Përdoret për |
| --- | --- | --- |
| `ApiService` | `https://app.easypos.al/backoffice-api/v2` | hyrja, struktura e biznesit, `sa/retransmit-e-invoice`, faturat |
| `MediciApiService` | `https://app2.easypos.al/backoffice-api/v2/medici-service` | dokumentet financiare |
| `PurchasesApiService` | `https://app2.easypos.al/backoffice-api/v2/purchases-service` | blerjet |
| `AuthServiceApi` | `https://api.easypos.al/auth-service/v1` | `auth/sign-in`, `refresh-token`, `validate-fnp`, `sign-out` |
| `WarehouseServiceApi` | `https://api.easypos.al/warehouse-service/v1` | **dokumenti**, tabelat, vlerësimi i stokut |
| `ReportsServiceApi` | `https://api.easypos.al/reports-service/v1` | raportet dhe eksportet (`report-export`) |
| `ReconciliationServiceApi` | `https://api.easypos.al/reconciliation-service/v1` | pagesat dhe përputhjet |
| `ContractsServiceApi` | `https://api.easypos.al/contracts-service/v1` | kontratat |
| `SelfCareServiceApi` | `https://api.easypos.al/self-care-service/v1` | `self-care/taxpayer-info` |
| `CisUtilsServiceApi` | `https://api.easypos.al/cis-utils-service/v1` | **CIS**: `cis/validate`, `easybooks-sync/sync-*` |
| `UsersServiceApi` | `https://api.easypos.al/users-service/v1` | përdoruesit |
| `EasyBiz/EasyBar/EasyPointServiceApi` | `https://api.easypos.al/{easybiz,easybar,easypoint}-service/v1` | module shtesë |
| (e mbivendosur) | `window.mainConfig` → p.sh. `https://backoffice-api:8080` | konfigurimi në deploy |

**`cloud.easypos.al` nuk përmendet kurrë në SPA.** Konfigurimi ynë `S.fisk.base` me atë
host vijon nga dokumentacioni i integrimit që na ka dhënë ofruesi; për SPA-në
adresa e shtegut është `api.easypos.al/<shërbim>/v1`. `syncCIS()` (host: `POST
/utilities/cis-invoices/{purchases|sales}`, `GET /easybooks/fiskal/{iic}`) është
kontratë e brendshme e ofruesit — **mbetet si kontratë që konfirmohet me ta**, jo si
rrugë e vërtetuar nga SPA.

## 2. Hyrja (forma që e kopjuam në stil)

```js
normalizeLoginUsername = x => { const t = String(x).replace(/\s+/g,'').toLowerCase();
  return t.includes('@') ? t : Number(t); }          // pa @ → numër telefoni
post('/auth/sign-in', { username, password })         // asnjë fushë tjetër
localStorage.setItem('token', r.headers.authorization) // çelësi nga HEADER, jo trupi
```

Rrugët e sesionit: `POST /auth/sign-in` · `/auth/refresh-token` ·
`/auth/invalidate-token` · `/auth/sign-out` · `/auth/validate-fnp` (shtresë FNP/2FA;
kodi dërgohet me `POST /sa/employee/send-fnp-verification-code`, verifikohet me
`auth/submitFnpVerification`).

## 3. Modeli i dokumentit (WarehouseService)

```js
POST   /document            { document }                        // krijo
PATCH  /document            { document: v(doc) }                // ndrysho (normalizuar)
POST   /document/pending    { documentId, type, pendingType }
POST   /document/confirm    { documentId, type, confirmType }
POST   /document/set-costs  { … }                               // konfirmim kostosesh
GET    /invoice/invoices    → { invoices: [...] }
```

`v(doc)` heq para PATCH këto fusha (pra ekzistojnë në modelin e plotë që del nga
serveri): `_id · id · __v · businessId · status · voided · voidReason · tags ·
previousTags · createdAt · updatedAt · createdBy · invoiceDate · otherInfo ·
responsible · responsibleId · responsibleName · supplier_id · correctingDocumentId ·
transactionOrderNumber · documentOrderNumber · entryDoc · entryDocId · entryId ·
entryStatus · entryMediciJournal · entryDetailsFromWeed · exitDoc · exitDocId · exitId ·
exitStatus · exitMediciJournal · exitDetailsFromWeed`.

Që nga ky normalizim dalin tri gjëra strukturore:
1. dokumenti = **kokë + `articles[]`**;
2. `invoiceDate`, `responsible`, `otherInfo` mblidhen në **`meta`** (nuk janë fusha
   redaktuese të kokës);
3. fushat e gjendjes (`status`, `voided`, `voidReason`, `tags`) **nuk shkruhen nga
   klienti** — i vendos serveri/rrjedha, jo formulari.

Fusha që SPA i përdor shprehimisht: `memo`, `shopId`, `voided`, `status`, `updatedAt`,
`supplierId`, `supplierName`, `documentType`, `nrdoc`. Artiku mban gjurmë kostoje që
normalizuesi i ruan: `articles[].costSources[{invoiceId, variantId}]`, `quantity`,
`cost`.

### Llojet e dokumentave (nga tekstet e SPA-së)

`Fatura` · `Pro-forma / Preventiv` · `Faturë Shoqëruese` · `Faturat për shitje nga
arka` · `Korrigjuese – Notë Debiti` · `Korrigjuese – Notë Krediti` · `Rifurnizim` ·
`Marrë nga magazina` · `Dokumente magazinore/përgjithshme` · `Transfertë ndërmjet
magazhave` · `Përshtatje Stoku` · `Përshtatje Kostoje` · `Kontroll i inventarit` ·
`Dokument arkë` · `Deficit / Mbi(tepricë)` · `Faturë përmbledhëse (NSLF)`.

Etiketa dhe sjellje që burimi i printimit ruan: `documentType` = „Lloji i Dokumentit"
(vlerë shembull `FSHmag`), `warehouseMessage` = „Kjo faturë nuk e leviz gjendjen e mallit
nga magazina" (⇒ **çfarë lëviz gjendjen është konfigurim serveri**, jo rregull i
fiksuar; te ne e ndjekin `stockRows()`/`sbMapMove`), `bkt`, `refundTerms`,
`operator: operatorCode`, `correctiveInvoicesIICs` / `correctedByInvoicesWith`,
`paymentType ∈ {CASH, NONCASH}`, `paymentTypes[{value:"ACCOUNT"}]`.

## 4. Statuset dhe rrjedha

* Porta e pritjes: `?status=pending` (lista `t_pending_documents`); rrjedha
  `setDocumentPending` → `confirmDocument` → `voidDocument` (`voided` + `voidReason`).
* Vlerat e `pendingType`/`confirmType` **nuk u panë** (pa hyrje).
* Rregull i zbatuar nga klienti: **„Fatura duhet të fiskalizohet përpara se të bëhet
  fatura korrigjuese!"** — korrigjimi mbi dokument të pafiskalizuar ndalohet.

## 5. Formatet e tabelave operative (i njëjti modul)

```js
buildTableRequest({ tableEntity, startRow = 0, endRow = 25, filterModel = {},
  filterModelExt = { orExt: {} }, mandatoryFilters = {}, sortModel = [], valueCols = [],
  contextConfig, exportAll, excludeTotals = true })
→ { tableEntity, tableOptions: { startRow, endRow, filterModel, filterModelExt,
    mandatoryFilters, sortModel, valueCols, excludeTotals,
    contextConfig: { …, app: 'backoffice' }, export? } }
// fillimi i faqes 2500 rreshta, kapak 50 000; filtri =
// { filterType: 'text'|'objectId'|'boolean', type: 'equals'|'blank', filter: [...] }
```

Entitetet: `t_invoice_documents · t_pending_documents · t_warehouse_transactions ·
t_warehouse_transactions_logs · t_batch · t_article_variants ·
t_warehouse_evaluation_report · t_warehouse_batch_evaluation_report · t_ftm · t_fpsm ·
t_fproc · t_cspa · t_articles_sale_purchase · t_employees · t_operator_logs ·
t_business_activities`.

Rreshti i lëvizjes (konfirmuar te bloku `arka-banka`): `datetime · memo(FSD|FSH) ·
book · input · output · totalCost · voided · _original_journal · meta.{ shopId,
documentId, invoiceId, invoiceReferenceId, variantId }`, me numra `$numberDecimal` dhe
id `$oid`. Koka e librit: `SPB_YEAR · SPB_MONTH · TOT_VAT_CALCULATED ·
TOT_VAT_DEDUCTIBLE · RMNG_VAT_DEDUCTIBLE · VAT_TO_BE_PAID · SPB_BOOK_STATUS_ID` +
`-SALES_PURCHASE_BOOK`.

Kolonat e rreshtave **i dërgon serveri me emra SPI**; SPA mban vetëm listën fallback
(`out/kolonat.txt`): shitjet `INV_INVOICE_NUMBER · INV_IVS_IIC · INV_IVS_FIC ·
SPB_REPORT_DATE · INV_BUYER_NAME/_DISTRICT/_TIN · SPB_TOT_INCLUDING_VAT ·
SPB_TOT_EXEMPTED · SPB_TOT_WITHOUT_VAT · SPB_TOT_EXP_OF_GOODS · SPB_TOT_WITH_ZERO_VAT ·
SPB_SBY_TAXBASE1..3 · SPB_SBY_VAT1..3 · SPB_MGN_TAXBASE1..3 · SPB_MGN_VAT1..3 ·
SPB_RCG_TAXBASE/_VAT · SPB_BDT_TAXBASE/_VAT` `-SALES_BOOK_ITEM`; blerjet me
`INV_SELLER_NAME/_DISTRICT/_TIN · SPB_TOT_NO_VAT · SPB_TOT_IMP_OF_EXEMPTED_GOODS ·
SPB_DIT_* · SPB_DSR_* · SPB_IGD_* · SPB_ADT_* · SPB_DPIT_WITHOUT_VAT · SPB_IIED_VAT ·
SPB_DFR_TAXBASE3/VAT3 · SPB_IIT_TAXBASE1/VAT1` `-PURCHASE_BOOK_ITEM`. Këta emërues
nuk janë në fjalorin e SPA-së (janë çelës tekstit kur serveri nuk dërgon etiketë) —
për krahasime duhet përdorur **kodi SPI**, jo titulli në shqip.

## 6. Formatet fiskale që e përcaktojnë dokumentin (DPT, v4)

Specifikimi „Shërbimi i Fiskalizimit — Specifikime Funksionale v04" (tatime.gov.al,
i marrë 2026-11-27):

| Shkurtesa | Kuptimi | Te ne |
| --- | --- | --- |
| NSLF | siguria e lëshuesit, **32 shifra hex**, gjenerohet nga softueri para dërgesës | `documents.iic` |
| NIVF | identifikuesi unik i faturës, **numrik**, kthehet nga CIS | `documents.fic` |
| NSLFSH / NIVFSH | po këto për faturën shoqëruese (transport pa ndryshim pronësie) | ❌ s'ka fushë |
| NIPT / NUIS | identifikimi i tatimpaguesit | `counterparty.nipt` |
| ECD / ECDC | arka / kodi i arkës (regjistrimi i pajisjes, deklarimi i xehut) | ❌ s'ka modul arkë fizike — te ne `vCash()` është „Detyrimet & pagesat" |

Kufijtë që ndalin lëshimin (DPT, dhe SPA i ripërcakton me mesazhe):
1. **> 1000 artikuj** në faturë → ndaje në disa fatura;
2. mungesë fushash të detyrueshme → refuzim XSD;
3. **> 150 000 Lekë** me para në dorë → ndrysho mënyrën e pagesës;
4. `IsIssuerInVAT` jo përputhet me regjistrin e TVSH-së;
5. pa NIVF → **ri-fiskalizim brenda 48 orësh me të njëjtën NSLF**; mesazhi i
   përsëritur duhet të mbajë shënimin e ripërsëritjes, përndryshe regjistrohet si
   lëshim tjetër;
6. koha që planifikohet për përgjigjen e CIS: **2 sekonda**;
7. fatura periodike: periudhë ≤ 1 muaj; fatura përmbledhëse: **numri i kartës** + NSLF
   e çdo fature individuale të përfshirë.

Emrat monetarë të rreshtit nuk janë në SPA (`subTotal`, `totalWithVat`, `vatTotal`
→ 0 përputhje në `app.853dd994.js`) — i njeh vetëm serveri; të paspecifikuar këtu.

## 7. Printimi i dokumentit (pdfmake, `out/pdf-fatura.txt`)

Logo 60 000 px në kokë + „generatedBy easyPOS" · blini me **`qr: link`** · `{iic}` ·
`{fic}` · `{eic}` **vetëm kur ekziston** · `bkt` · `refundTerms` ·
`operator: operatorCode` · `preventive:"Pro-forma / Preventiv"` · `invoice:"Fatura"` ·
`wtn:"Faturë Shoqëruese"` · etiketat **NIVF / NSLF / EIC**.

Eksporti PDF: `POST report-export` me `sale-invoice-pdf` / `purchase-invoice-pdf`

```js
{ invoiceIds:[String(id)],
  invoiceIdentifier: iic → "nslf" | eic/EIC → "eic" | origId → "origId" | "id",
  pdfOperation:"download", mode:"selected", selectedCount:1, format:"pdf" }
```

## 8. Regullat e automatizimit te tregu (fjalori i SPA-së → gjendja jonë)

Këto janë frazë funksionale të easyPos (nxjerrë në `out/regulla.txt`, `out/regulla2.txt`);
gjendja jonë u kontrollua te `index.html` për emra realë funksionesh/rregullash —
AutoPilot-i ynë ka 10 rregulla: `post-hc · link-gr · ask-inv · diff-ok · late-pay ·
legal-case · legal-nipt · legal-exp · stock-neg · vat-close` (`const AUTO_RULES`), dhe
vetëm 3 shkruajnë në cloud (`const SB_AUTO_MAP`: `post-hc`, `ask-inv`, `diff-ok`).

| Rregulli i easyPos (nga SPA) | AutoPilot-i ynë |
| --- | --- |
| „Faturat automatike … kontrollohen kur hapni ose riktheheni te aplikacioni dhe ndërsa aplikacioni është i hapur" | ✅ watcher-at e `sbRtStatus` (`visibility`/`pageshow`/`focus`) |
| „Duke përpunuar faturat automatike…" | ✅ `autoRunAll` me toast progresi |
| „Faturat automatike nuk u përpunuan. Kontrolloni lidhjen dhe hyrjen në llogari." | ⚠️ logjika ekziston (`sbAutoAfter` → `{ok:false,reason}` + `toast('AutoPilot · cloud: …')`); teksti mund t'i afrohet këtij formulimi |
| „Kur ka konfigurime gati për ekzekutim, easyPos do të kërkojë konfirmim para fiskalizimit" | ✅ „Drejto të gjitha" kërkon pohim një-klik (`autoRunAll`) |
| „Kontabilizimi u ndal sepse disa hyrje nuk kanë kosto. Kontrolloni kostot dhe konfirmoni përsëri." | ✅ `post-hc` nuk e kalon dot dokumentin pa kosto → mbetet `review`; vetëm `auto:true` e çon në `posted` |
| „Faturat në pritje për fiskalizim shfaqen këtu." · „Kontrolloni dhe ritransmetoni faturat që nuk janë fiskalizuar." · „Nuk ka fatura të pa fiskalizuara" | ⚠️ `syncCIS()` i sjell faturat dhe `docNorm` shënon `cis_hit`, por s'ka radhë me riresje (`retransmit-e-invoice` te ata) |
| „Gjendja e arkës llogaritet si: Vlera fillestare + depozitime − tërheqje + xhiro" · „Deklaro arkën automatikisht në fillim të ditës me 0 lekë" | ❌ **s'ka modul arkë fizike**: te ne `vCash` = „Detyrimet & pagesat" (`markPaid`, `pay_deadline`), pa xeh/denominime/hapje-dita |
| „…Faturat automatike mund të bllokohen në fillim të ditës pa hapjen automatike të arkës" | ❌ e nënvlefshme nga e njëjta mungesë |
| „Lejohen vetëm NSLF me 32 shifra hex" · „ose NIVF numerik" | ⚠️ seed-i ynë: `iic` = 32 hex uppercase ✓, por `fic` = UUID me viza (DPT: NIVF numrik) |
| „Anullim automatik i faturës me NSLF:" · „Hiq vetëm artikuj të caktuar … lëshohet një faturë korrigjuese për çdo NSLF" · „Kthe në pozitive vetëm artikujt me sasi negative" | ⚠️ s'ka rrjedhë korrigjuesesh (as Notë Debiti/Krediti); `stock-neg` vetëm raporton |
| „Kjo pagesë ka tashmë një faturë të ruajtur." · „Kjo faturë ishte përfshirë më sipër në listë." | ⚠️ dedupe bëhet vetëm në pipeline-in OCR (`sha256 → dedupe`, shih log-un te `#ocr`); ashtu edhe `link-gr`/`ask-inv` lidhin një herë |
| „Rezultati i pagesës është i panjohur. Kontrolloni terminalin ose bankën përpara çdo riprovimi." · „Terminali ktheu një shumë tjetër." | ❌ s'ka gjendje „e panjohur" pagese |
| „Klienti i zgjedhur nuk mund të përdoret në një faturë elektronike" · „Klienti i faturës nuk gjendet i regjistruar në program!" | ⚠️ `legal-nipt` kontrollon NIPT-in e palës, jo regjistrimin CIS të blerësit për faturë elektronike |
| „Ka {0} rreshta me SKU të artikujve të fshirë që kërkojnë zgjedhje." · „Artikuj të fshirë ose pa kod, nuk përfshihen ({0})" | ✅ `ask-inv` + `sbMapArticle` (nuk supozohet asnjë artiku) |
| „Kategoria nuk mund të fshihet, sigurohuni që nuk ka artikuj që po përdorin këtë kategori…" | ⚠️ s'ka modul kategorish që të bllokojë fshirjen |
| „Monedha ose kursi i këmbimit nuk është i vlefshëm për pagesën me kartë." · „Shuma minimale për pagesë me kartë në terminal është {0} ALL." | ❌ s'ka kontrolle monedhe/kursi në hyrje |
| „Printo kodin QR të detajeve të pagesës në formatin A4" | ✅ `qrGen`/`qrEncode` brenda `pdfInvoice` + `fiskBytes` |
| „Eksporto/Importoni faturat apo veprimet me arkën të pa fiskalizuara …" | ⚠️ `#vat=` ka eksporte (`exportVATCSV`, `xlsxVat`), jo import |
| „Fatura përmbledhëse e thjeshtuar" · „Faturat e përmbledhura (NSLF)" | ❌ s'ka faturë përmbledhëse/periodike |

## 9. Përputhja me skemën tonë (`documents` / `document_items` / `goods_receipts` / `stock_movements`)

| Objekti easyPos | Te ne | Gjendja |
| --- | --- | --- |
| dokument + `articles[]` (`POST /document`) | `documents` + `document_items` (`docNorm`) | ✅ |
| `meta.{invoiceDate, responsible, otherInfo}` | `documents.date` · `created_by`/`created_at` · `description` | ✅ |
| `nrdoc` + viti (`438/2026`) | `documents.inv_num` (seed: `` `${seq}/2026` `` → `187/2026`) | ✅ e njëjta formë |
| `paymentType ∈ {CASH, NONCASH}` | `documents.type_of_inv ∈ {CASH, NONCASH}` | ✅ emër tjetër, vlera njëjtë |
| `NSLF (IIC)` / `NIVF (FIC)` / EIC | `iic` (32-hex ✓) / `fic` (UUID — DPT kërkon numrik) | ⚠️ |
| fatura shoqëruese (NSLFSH / NIVFSH) | — | ❌ |
| `t_warehouse_transactions` | `stock_movements` + `sbMapMove` | ✅ |
| `t_ftm` (futje) / `t_fpsm` (dalje) | `goods_receipts` / `documents(kind:'sale')` | ✅ |
| `costSources[{invoiceId, variantId}]` | `confirmReceipt` + `match ∈ {ok, diff, missing_invoice}` | ✅ koncepti; pa gjurmë shumë-fature |
| `t_batch` | artikuj me `cost`/`qty` (pa seri/batch të detyrueshëm) | ⚠️ |
| libri i TVSH-së (`SPB_*`) | `vatBook()` + `xlsxVat` / `pdfVat` / `exportVATCSV` | ✅ (emrat e kolonave SPI mungojnë) |
| `pending`/`confirm`/`voided`+`voidReason` | `status ∈ {draft, review, posted, rejected}` + `audit()` | ✅ (cikli ynë është më i gjatë se ai) |
| `access ∈ {none, read, readWrite}` për module | RLS: `writable_roles()`, `stock_writable()`, `marketing_writable()`, `production_writable()`, `is_member_of()` | ✅ modeli ynë e ndan edhe shkrimin |
| SPI `SPB_*` / `INV_*` (kolonat e librave) | — (kolonat tona kanë emra shqip) | ⚠️ për import/eksport në formatin e tyre duhen kodet SPI |

## 10. Breshkat që dalin nga ky studio → statusi pas zbatimit (2026-11-27)

Të 8 u zbatuan me kod, jo si shënim. Ndërtimi: `.build/patch-market.py` (19 nën-ndryshime
në `index.html`) për logjikën e app-it; `supabase/migrations/0012_market_fiscal.sql` +
`.build/sbseam.js` për strukturën e cloud-it. Matja: `node tests/proto-test.mjs` →
**542 pika · 542 kaluan · 0 dështuan**, ku 18 njësi (`§21` dhe `§21b` të suitës) i
verifikojnë pikërisht këto rregulla; gjurmimi hap pas hapi te
`supabase/DEPLOY-LOG.md` §48.

| # | Breshka (nga studi) | Si u mbyll | Ku matet |
|---|---|---|---|
| 1 | `fic` duhet të jetë numerik (NIVF), tek ne ishte UUID | Kolona `documents.fic` kalon `uuid` → `text` (0012 pika 1) — me `uuid` çdo NIVF real hidhej me `22P02`. Validimi `FIC_RE` pranon **NIVF numerik ose UUID**, që 4 891 rreshtat ekzistues (seed + cloud) të mos shënohen të prishur | `tests14 · „formatet DPT"` |
| 2 | Validim forme për `iic` (32 hex) në hyrje manuale | `IIC_RE` + `normIic` (separatoret hiqen, uppercase); `openManual`/`manualSave` refuzojnë formatin e gabuar para regjistrimit, me mesazh nën fushë; `docNorm` i pastron edhe vlerat që vijnë nga OCR/skeda | `tests14 · „formularin manual"` |
| 3 | Faturimi automatik ndalon kur arka e ditës s'është deklaruar | `S.cashDays[k]` + `cashDayDeclare/Move/Close/Reopen` (formula e tregut: `pret = hapja + depozitime − tërheqje + xhiro`), karta `cashCard()` te Detyrimet & pagesat, gate `S.auto.blockNoCash` në `autoExec`, rregulli `cash-declare` (hap ditën me 0 Lekë) | `tests14 · „arka e ditës"`, `„gate"`, `„cash-declare"` |
| 4 | Faturë përmbledhëse / periodike (NSLF i përbashkët, ≤ 1 muaj) | `summarizeCash(muaj)`: dokument `is_summary` me `summary{count,from,to,iics}`, origjinalet marrin `merged_into` dhe përjashtohen nga `scopeDocs`/`vatBook`/`cashXeh` → pa dyfishim; `v_vat_month` e ka të njëjtin filtr në bazë | `tests14 · „përmbledhëse"` |
| 5 | Korrigjueset NK/ND + rregulli „fiskalizohet para korrigjimit" | `corrDoc(id,'nk'|'nd')` me rreshta negativë, `corr_of`/`corr_type` + lidhja anësore `corrected_with`/`corrected_at`, guard i bllokuar kur fatura burim s'ka NIVF; butonat te paneli i dokumentit | `tests14 · „korrigjueset + libër TVSH"` |
| 6 | Radha e ritransmetimit fiskal (48 h, e njëjta NSLF) | Rregulli `fisk-queue` (`posted`, pa NIVF, me NSLF, jo shpenzim) + `retransmitFisk()` që numëron provat (`fiscal_attempts`) dhe shënon `fiscal_state`; në cloud shkruan `SB_AUTO_MAP['fisk-queue']` | `tests14 · „ritransmetim"`, `„fisk-queue"` |
| 7 | Gjendje „pagesë e panjohur" para riprovimit | `pay_state ∈ {ok,unknown}` me `payUnknown`/`payKnown`; `markPaid` ka guard për `unknown`; filtrat `late-pay`/`legal-case` përjashtojnë të panjohurat (ashtu si mesazhi i tregut: „Kontrolloni terminalin ose bankën përpara çdo riprovimi") | `tests14 · „pagesë e panjohur"` |
| 8 | `sbAutoAfter` shkruante vetëm 3 fusha; të tjerët mbeteshin lokalë | 0012 u dha kolona; select-i i seam-it dhe `sbMapDoc` i mbajnë 8 kolonat e reja; `sbWrite` pranon `onConflict` të personalizuar; arka shkruhet me unatin natyral `company_id,day` (rruga e veprimit, jo e skenës) | `tests14 · „§10-CLOUD"` (3 njësi) |

**Rregulli i roleve për arkën** (zbuluar gjatë matjes live): `writable_roles()` është
`['owner','manager','accountant']` — mjafton për dokumenta, por arkën e ditës në treg e
hap kasieri. Prandaj 0012 ka `cash_writable()` (shton `cashier`,`warehouse`) vetëm për
`cash_days`; me `writable_roles()` do të jepte `42501` te `kase@…` dhe gate-i «pa arkë,
pa faturim» do ta bllokonte punën. Matja: `.build/cash-live.mjs` → 16/16.

**Devijime të dokumentuara (që dihen, jo që harruan)**
1. Arka mbahet **një herë për kompani-për-ditë** (`unique (company_id, day)`), sepse kështu e
   modelon app-i; hapja për magazinë (te tregu bëhet me magazinë+kasier) kërkon ndryshim
   kyçi në `cashDayKey` — e hapur.
2. Rikthimi te `/retransmit-e-invoice` dhe PDF-ja `/fiscalisation-service/v1/invoice/pdf`
   shënohen në radhë dhe shkruhen në bazë, por thirrja reale s'bëhet pa token prodhimi
   (`fiskReady()`); me token, e njëjta rrjedhë përdor `fiskBody()`/`fiskFetch()`.
3. ~~`autopilot.supabase.json` nuk e ka `cash_days` te `ready`~~ — **mbyllur**: 0012 u
   aplikua live (2026-11-27) dhe lista u zgjerua; verifikimi me introspektim është te
   `supabase/DEPLOY-LOG.md` §48.
4. `seed.sql` s'prekët: strukturë e re, por asnjë vlerë e detyrueshme (kolonat kanë
   `default`), dhe `node .build/mkseed.mjs --check` e ripërsërit gjenerimin me
   `git diff` bosh — provë që app-i dhe seed-i s'rrënuan.

---

*Asnjë kredencial nuk u ruajt në repo; provimi i hyrjes (`.easypos/probe.mjs`) e lexon
fjalëkalimin nga `/tmp/epass`. Për pjesën e mbetur (payload real i `/document`, vlerat e
`pendingType`, kampionë `invoice/invoices`) mjafton hyrja e saktë — pastaj `probe.mjs`
xhiron dhe ky dokument përditësohet me të dhënat e gjalla.*
