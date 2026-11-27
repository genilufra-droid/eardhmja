# ARKIVA — Back office financiar autonom për grupin LALA COMPANY

**Dokumenti i idesë · v2 · 2026-11-26 · i bazuar në hulumtim online (burimet në fund)**

---

## 0. Problemi, i formularizuar saktë

E dhe vetë më saktë se ç'do ta formula I unë:

> "Nuk kemi back office që ti regjistrojë sistematikisht faturat, por grumbullohen ditë caktuar."

Ky nuk është problem *inputi* (ose jo vetëm). Është problem **graviteti i dokumentit**: fatura lind në pikën e shitjes / në magazinë / në xhepin e administratorit, por duhet të përfundojë në një bazë të dhënash. Rruga sot është:

`magazinë → WhatsApp → çekmaje → kontabilist → Excel → pas 3 javësh → pasqyrë e vjetëruar`

Dy gjëra ndodhin aty:
1. **Humbje kohe** — kur regjistrohet fatura e marsit, vendimet e marsit janë marrë tashmë.
2. **Humbje parash** — mall që hyn në magazinë pa faturë (ose me faturë që nuk vjen kurrë) = stok fantazmë + TVSH që nuk zbresim dot + shpenzim që nuk shkruhet si kostë në aktivitetin e duhur.

**Implikimi për produktin:** sistemi i duhur nuk është "aplikacion ku fut faturat", është **sistemi që i mbledh vetë**.

---

## 1. Zbulimi që ndryshon idenë (lexo këtë para se gjithash)

**~70–90% e faturave që të duhen nuk kanë nevojë për OCR fare.**

EasyPOS ka **API publike Cloud** që nuk shërben vetëm për lëshim faturash. Ka dy endpoint-e që janë thelbi i biznesplanit tënd:

| Endpoint | Çfarë kthen |
|---|---|
| `POST /utilities/cis-invoices/sales` | Faturat e lëshuara (shitjet) nga kompania, sipas periudhës, deri 1 000 fatura/faqe |
| `POST /utilities/cis-invoices/purchases` | **Faturat e furnitorëve ku kompania është blerës** — të marra direkt nga Platforma Qendrore e Faturave (CIS) e DPT-së |
| e njëjta me `FIC` | E gjithë fatura me **çdo rresht artikulli** (`Items`) |

Struktura që kthehet është gati e gatshme për bazë: `InvNum`, `IssueDateTime`, `TotPriceWoVAT`, `TotVATAmt`, `TotPrice`, `Seller.IDNum` (NIPT-i i furnitorit), `PayMethods`, `SameTaxes` (normat), `IsEinvoice`, `IsReverseCharge`, korrigjueset, valuta me kurs.

Pse ka rëndësi:
- Çdo faturë B2B/B2G që të vjen **është tashmë e regjistruar, e strukturuar dhe e vërtetuar** në Platformën Qendrore (ligji 87/2019 e detyron shkëmbimin nëpërmjet saj). T'ia kthesh me OCR do të thotë të rishkruash me dorë + me gabime diçka që ekziston si JSON.
- Zero gabime shifrash, zero fatura "humbur" — dhe **mbulim automatik i hendekut**: nëse një furnitor ka lëshuar faturë që nuk e ke parë kurrë, `cis-invoices/purchases` të kthen atë faturë pavarësisht çfarë ndodhi me letrën.
- Për grupin tënd: tokeni jepet **për mjedis + biznes + pajisje**. Një token për secilën kompani → sinkronizimi multi-company del vetiu nga arkitektura, pa e shpikur.

**OCR mbetet — por për "mbetjen", jo për trupin:** fatura kase me para në dorë, dokumente nga subjekte jo-TVSH, dokumente doganore/transporti, fatura të huaja, karburant, dhe çdo letër pa NSLF. Kjo është ndoshta 10–30% e vëllimit, por ~80% e shpenzimeve që sot nuk i sheh kurrë — pikërisht ato që të mungojnë.

> **Pozicionimi i idesë:** *Sistemi që e mbush vetë librin e blerjeve nga CIS, skanon atë që CIS nuk e ka, dhe e përputh me atë që ka hyrë fizikisht në magazinë.*

---

## 2. Ku të tjerët mbarojnë (dhe ku fillon ti)

EasyPOS ka gjithashtu backofficë online ("shitje, blerje, klientë, raporte"), magazinë, mbështetje për shumë degë, eksporte për kontabilistë (Excel, PDF, Financa 5, Alpha, Bilanc) dhe menaxhim faturash në hyrje me easyInvoice.

**Mos e ndërto atë.** Ti nuk fiton duke bërë POS tjetër. Fiton në tre shtresa:

| Shtresa | Çfarë është | Pse fiton |
|---|---|---|
| **A. Niveli grup** | Konsolidim i N kompanive × N aktiviteteve/licencave, P&L për aktivitet, eliminim i transaksioneve ndërmjet kompanive të grupit | Ke pikërisht këtë formë: LALA COMPANY sh.p.k. figuron edhe si shoqëri mëmë / ortake në subjekte të tjera |
| **B. 3-way match me magazinën** | Porosi furnitori ↔ **malli që ka hyrë fizikisht** ↔ fatura. Deltat = shqetësimi, jo raporti | Ky është problemi *real* i multi-warehouse. Paratë humbasin këtu, jo në raportim |
| **C. Analisti AI që pyetet në shqip** | "Sa ishte fitimi i aktivitetit X këtë muaj, pse ra marzhi, cilët furnitorë na rritën çmimet?" | Të tjerët japin tabelë; ti do përgjigje + veprim |

### 2.1 Krahasimi real me Accounts.al (Morix sh.p.k.)

Verifikuar nga materialet publike: Instagram `@accounts.al`, postimet e Morix në LinkedIn, Google Play / App Store, dhe dokumentacioni i vjetër i moduleve (që tani është mbrapa login).

Ajo që **kanë**:

| Modul (në fjalët e tyre) | Komenti |
|---|---|
| Fiskalizim faturash me para në dorë / shoqëruese / elektronike | bëjnë edhe lëshimin, jo vetëm regjistrimin |
| "Fiskalizim me API për subjektet që kanë sistemet e tyre" | kanë rrugë integrimi → lajm i mirë për lexim të dhënash |
| Shfaqje e gjendjes së TVSH-së për t'u paguar; ndjek TVSH & KMSH | kalojnë kufirin "back office" drejt kontabilitetit |
| "Krijon dhe mirëmban automatikisht inventarin e një apo më shumë magazinave" | mbulojnë magazinën si gjendje, jo si kontroll hyrjeje |
| Raporte në kohë reale: furnizim, shitje, shpenzim, transferim, shkarkim, asete, shërbime | |
| "persona që kanë disa subjekte të ndryshme që duan t'i kontrollojnë nga një llogari" | shumë-subjekt nga një login → pjesërisht shtresa A |
| "Çmim fiks për numër operatorësh pa limit" | çmim për operator, jo për kompani |

Ajo që **nuk** kanë (hapësira jote):

| Gap | Prova |
|---|---|
| **Nuk e mbushin vetë librin e blerjeve** — blerjet vijnë me **import manual nga SelfCare** | postimi i tyre marketing: *"Kurseni kohë duke importuar faturat e blerjeve nga Self Care. Mjafton të ndiqni hapat"*. Ky është **ekzaktësisht** problemi që përshkrove: ata shesin si veçori një *udhëzim hap-pas-hapi*, jo një sinkronizim |
| **Asnjë OCR / skanim dokumentesh** | përmendet askund në materialet publike |
| **Asnjë AI / asistent / analizë në gjuhë natyrale** | asnjë përmendje; marketingu është te "menaxhim & kontroll" |
| **Pa 3-way match me hyrjen fizike të mallit** | kanë inventar & transferime, por jo përputhje porosi↔mall↔faturë. Ironikisht *ata* e marketingjnë dhimbjen: *"Kush e ka provuar distribucionin e di shumë mirë sa humbje mund të të sjellë dhe aseti më i vogël"* |
| **Pa P&L për aktivitet/licencë dhe pa konsolidim me eliminime** | "disa subjekte nga një llogari" = shumë subjekte në një login, por skedarë të ndarë — jo konsolidim |
| **Jo cloud-first** | kredencialet ruhen *në pajisjen lokale* ("të dhënat e përdoruesit nuk ruhen në serverat e Accounts"); app desktop/iOS/Android |

**Përfundimet strategjike — këto të kursejnë nga një gabim i shtrenjtë:**

1. **Mos bëhu zëvendësues i sistemit të faturimit.** Lër lëshimin e faturave te easyPOS (që e përdor çdo aktivitet tashmë). Arkiva bëhet **shtresa e inteligjencës mbi të**: lexon nga CIS, kap atë që nuk është fiskalizuar, bashkon kompanitë, përgjigjet. Të hiqet certifikimi AKSHI, të hiqet rreziku ligjor, dhe të hiqet lufta me furnitorët ekzistues.
2. **Fakti që Accounts e marketon "importin nga SelfCare" si kursim kohe është proof i kërkesës.** Dhimbja është aq reale sa një konkurrent e bën slogan. Ti automatizon atë që ata udhëzojnë me dorë.
3. Nëse ndonjëherë e produktizon jashtë grupit, pozicionimi del vetë: *"nuk të kërkojmë të ndryshosh programin e faturimit"*.

*Kufizimet e këtij hulumtimi: accounts.al ridrejton te login-i dhe lista publike e moduleve është e paplotë (postimet numërojnë "1…5" dhe "14", pra ka module që nuk i shoh). Para vendimmarrjes, merr një demo të tyre dhe sunço këtë tabelë.*

---

## 3. Format e produktit

**Emri i punës:** Arkiva (projekti yt Supabase quhet `arkiva` — shkëlqen si emër: arkë + arkiv).
**Një rresht:** *"Back office që e mbush vetë. Ti e kontrollon nga telefoni."*

### 3.1 Katër kanale hyrjeje — asnjëra nuk kërkon të shkruash

1. **Sinkronizimi CIS (shtylla)** — cron çdo 15 min / natën për çdo kompani → `cis-invoices/sales` + `/purchases`. Të dhënat futen të strukturuara në ledger. Ti nuk bën asgjë.
2. **Foto nga telefoni** — PWA (ose buton në WhatsApp) në magazinë: fotografo → vision-LLM → JSON → dedupe automatik kundrejt CIS me `(NIPT furnitori + datë + total)`.
   - *Përputhet* → dokumentit ekzistues i ngjitet imazhi, nuk krijohet faturë e re. Vlera: ke origjinalin + vlerën ligjërore të të dhënave.
   - *Nuk përputhet* → shenjë "jasë-CIS" → kategorizohet si shpenzim → radhë konfirmimi me 1 klik.
3. **Skanim masiv (ditët e grumbullimit)** — folder në Google Drive ose email `fatura@…` → i njëjti pipeline. Kalimi pa dhimbje: njerëzit do të vazhdojnë t'i grumbullojnë, por nuk do të regjistrojnë.
4. **Hyrja në magazinë** — kur malli hyn, skanohet barkodi / plotësohet MRN (Goods Receipt). Kjo është **e vetmja gjë që kërkon disiplinë të vërtetë**, dhe është arsyeja pse ekziston sistemi.

### 3.2 Agjenti AI — një për aktivitet, me kufij të qartë

Çdo aktivitet/licencë ka një asistent me:
- **Context fiks:** `activity_id`, periudha, regjistri i kategorive, objektivat e marzhit.
- **Mjete (vetëm lexim):** `run_readonly_sql`, `get_metrics(period, dim)`, `compare_periods`, `top_suppliers`, `list_exceptions`, `list_unmatched_receipts`.
- **Rregulli i artë: LLM-ja nuk bën llogaritje.** Ajo shkruan SQL mbi një *semantic layer* (matrika të përcaktuara një herë: `revenue`, `cogs`, `opex`, `gross_margin`, `vat_deductible`, `payables`) dhe pasqyron numrat nga përgjigja. Kurrë `4×0.2` në kokën e modelit. Kjo është diferenca midis një mjeti që përdoret çdo ditë dhe një demosjeje.
- **Detyra autonome javore:** të hënën 07:00, për çdo aktivitet, memo me 5 pika: xhiro, blerje, shpenzime, fitimi, 3 anomali + 3 veprime të propozuara → email/WhatsApp te menaxhimi.
- **Shqip gjuhë kryesore** kudo (prompt-e, kategorizim, raporte) — avantazh ndaj tool-eve globale.

### 3.3 Shkalla e autonomisë (mos e kapërce)

| Niveli | Sjellja | Kur |
|---|---|---|
| L0 | Grumbullon & tregon mungesat | Java 1–4 |
| L1 | Propozon kategorizim, ti konfirmon me 1 klik | |
| L2 | **Auto-poston** kur `confidence ≥ 0.97` dhe totali përputhet me CIS; gjithçka tjetër në radhë përjashtimesh | Muaji 2 |
| L3 | Raporte & alarmet autonome (jo postime autonome që prekin tatimet) | |

Rregull: **asgjë që prek TVSH-në nuk auto-postohet pa audit trail.** `audit_log` + `extraction_run` (modeli, versioni i promptit, confidence) → çdo gabim gjurmohet mbrapsht.

---

## 4. Arkitektura (Supabase-only, 100% cloud)

```
                                     ┌──────────────────────────────────┐
 easyPos Cloud API (1 token/company) │  Supabase                        │
  cis-invoices/sales    ──┐          │                                  │
  cis-invoices/purchases ──┼─► Edge Function: cis-sync (pg_cron 15')   │
                          │         │   ├─ idempotent: (company, FIC)   │
                          │         │   ├─ retry/backoff, pa dyfishim   │
                          ▼         ▼   └─ shkruan documents/*_items ──►│ Postgres 17 + RLS
 folders/Drive ──► ingest ──┐       │                                  │ + pgvector
 email fatura@ ────────────┼───────►│  Storage (origjina, SHA-256,     │
 kamera PWA ────────────────┘        │  immutable, ruajtje 5+ vjeç)     │
                                     │                                  │
        extract-invoice (LLM vision)─┤→ match kundrejt CIS → post/review│
                                     └───────────────┬──────────────────┘
                                                     ▼
                    semantic layer (views + matview) → agjenti analist (chat, shqip)
                                                     → memo javore / alarms
                                                     → eksporte Excel / Financa 5 / CSV
```

Vendime që shmangin telashe:
- **Origjinali ruhet përgjithmonë** me `sha256` (dedup + integritet). Ligji i fiskalizimit i referohet ruajtjes 5-vjeçare të faturës — ruaje atë.
- **Identiteti natyral i faturës:** `FIC` + `IIC` + `InvNum` + NIPT + datë. `unique (company_id, fic)` → rinisja e cron-it nuk dyfishon kurrë.
- **Shifrat `numeric(18,4)`, jo `float`.** Vlerat nga CIS vijnë si **string** (`"100.00"`) → `::numeric` eksplicit, përndryshe futen si tekst.
- **pgvector** për kontrata & dokumente detyrimesh (bazë për analizë), jo për fatura.
- **Realtime** për radhën e përjashtimeve; një ekran, pa refresh.
- **Frontend:** një Next.js app si PWA, me një buton "Shto faturë" në ekranin e shtëpisë — jo një menu me 9 module.

---

## 5. Skema bazë (Draft SQL — gati për `create_migration`)

```sql
-- Struktura e grupit: kompani ≠ aktivitet. Një kompani, shumë aktivitete/licenca.
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null, nipt text unique not null,           -- p.sh. K94431401T
  easypos_client_id text,                                   -- çelësi i autorizimit për token
  fiscal_unit_code text,                                     -- NjF / njësi organizative
  vat_registered boolean default true,
  created_at timestamptz default now()
);

create table activities (                                    -- licence / veprimtari
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  name text not null, nace_code text, licence_no text,
  profit_regime text check (profit_regime in ('standard','marzhi','self_tax','exempt')),
  parent_activity_id uuid references activities(id),
  is_active boolean default true
);

create table warehouses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  activity_id uuid references activities(id),
  name text not null, location text, is_primary boolean default false
);

-- përdoret auth.users i Supabase (nuk e rikrijojmë); +
create table memberships (
  user_id uuid references auth.users(id) on delete cascade,
  company_id uuid references companies(id),
  activity_ids uuid[], warehouse_ids uuid[],
  role text not null check (role in ('owner','group_admin','company_admin','warehouse','accountant','viewer')),
  primary key (user_id, company_id, role)
);

-- Ledger-i: një tabelë për të dyja drejtimet; "source" tregon nga erdhi
create table documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  activity_id uuid references activities(id),
  direction text not null check (direction in ('sales','purchase','expense')),
  source text not null check (source in ('cis','ocr','email','manual','pos','bank')),
  doc_kind text,                              -- NORMAL | ELEKTRONIKE | SELFISSUE | EXPORT | KORRIGJUESE | KASE
  fiscal_no text, inv_num text, fic uuid, iic text, eic uuid,
  issue_date date not null,
  period_month date generated always as (date_trunc('month', issue_date)) stored,
  counterparty_nipt text, counterparty_name text,
  total numeric(18,4) not null, vat_base numeric(18,4), vat_amount numeric(18,4),
  currency char(3) default 'ALL', fx_rate numeric(12,6) default 1,
  is_paid boolean default false, pay_deadline date,
  status text not null default 'posted'
    check (status in ('pending_review','posted','void','disputed','dupe')),
  confidence numeric(4,3),                     -- për OCR
  raw jsonb,                                   -- payload-i i plotë CIS ose JSON i ekstraktuar
  storage_refs text[],                         -- origjinal(et) në Supabase Storage
  extracted_by text, prompt_version text,      -- audit i ekstraktimit
  cis_matched boolean generated always as (fic is not null) stored,
  unique nulls not distinct (company_id, fic)
);
create index on documents (company_id, period_month, direction, activity_id);
create index on documents (counterparty_nipt, issue_date);

create table document_items (
  id bigint generated always as identity primary key,
  document_id uuid references documents(id) on delete cascade,
  line_no int, article_id text, name text,
  qty numeric(18,4), unit text, unit_price numeric(18,6),
  vat_rate numeric(5,2), vat_code text, line_total numeric(18,4)
);

-- Përputhja me magazinën: këtu gjenden paratë
create table goods_receipts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  warehouse_id uuid not null references warehouses(id),
  received_at timestamptz not null default now(),
  supplier_nipt text, po_ref text, invoice_id uuid references documents(id),
  match_state text not null default 'unmatched'
    check (match_state in ('unmatched','matched','partial','disputed')),
  created_by uuid, note text
);
create table goods_receipt_lines (
  id bigint generated always as identity primary key,
  receipt_id uuid references goods_receipts(id) on delete cascade,
  article_code text, name text, qty_ordered numeric(18,3),
  qty_received numeric(18,3), qty_invoiced numeric(18,3),
  unit_cost numeric(18,6), currency char(3) default 'ALL'
);

-- Furnitorët i përbashkët për grupin
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  nipt text unique not null, name text, qkb_status text,
  qkb_checked_at timestamptz,
  is_internal boolean default false,            -- brenda grupit → eliminohet në konsolidim
  risk_flags text[]
);

-- Semantic layer (matview për shpejtësi). Një dokument pa aktivitet të caktuar
-- është bucket i vërtetë "i paetiketuar" — duhet të dallohet, jo të humbasë.
create materialized view mv_activity_pnl_monthly as
select d.company_id, d.activity_id, (d.activity_id is null) as unassigned, d.period_month,
  sum(case when d.direction='sales'    then d.total else 0 end) as revenue,
  sum(case when d.direction='purchase' then d.total else 0 end) as purchases,
  sum(case when d.direction='expense'  then d.total else 0 end) as expenses,
  sum(case when d.direction='purchase' and not d.is_paid then d.total else 0 end) as open_payables,
  sum(case when d.direction='purchase' then coalesce(d.vat_amount,0) else 0 end) as vat_deductible,
  sum(case when d.direction='sales'    then coalesce(d.vat_amount,0) else 0 end) as vat_collected
from documents d
where d.status = 'posted'
group by 1,2,3,4;
create unique index on mv_activity_pnl_monthly (company_id, activity_id, unassigned, period_month);

-- RLS: çdo rresht mbyllet pas kompanive të përdoruesit
alter table documents enable row level security;
create policy documents_org on documents using (
  exists (select 1 from memberships m
          where m.user_id = auth.uid() and m.company_id = documents.company_id)
);
```

---

## 6. Pipeline-i OCR (pjesa "inteligjente")

```
foto/PDF → Storage → [prep] → [extract] → [normalizim] → [përputhje CIS] → [post] → [radhë përjashtimesh]
```

1. **Prep:** dy profile për fushë; korrigjim perspektive; PDF → imazhe 300 dpi; skanim dy-anështë → bashko.
2. **Extract me vision-LLM + JSON schema e detyruar** (`response_format: json_schema`), jo prompt i lirë:
   ```
   { supplier_nipt, supplier_name, invoice_no, issue_date, currency,
     lines: [{name, qty, unit_price, vat_rate, line_total}],
     total_net, total_vat, total_gross, document_language, document_confidence }
   ```
   Pse vision-LLM dhe jo OCR klasike me template: faturat shqiptare janë mozaik formatshe (A4, termike 80mm, fatura kase, dokumente doganore, fatura italianisht) — modelet e leximit të faqes i durojnë të gjitha. Vendos modelin me **testin tënd me 100 dokumente reale**, jo me blogje.
3. **Normalizim & validim:**
   - `total_net + total_vat ≈ total_gross` (tolerancë ~1 Lek) → nëse jo, `confidence` poshtë + review.
   - NIPT: formati + **verifikim statusi në QKB** (kërkimi publik është falas; ka edhe API nga palë të treta mbi të dhënat e QKB-së) → furnitor `Çregjistruar / Në likuidim` = alarm dedukshmerie.
   - Numra: `1.234,56` (shqip) vs `1,234.56` — detaji që e thyen ekstraktin më shpesh se sa mendohet.
4. **Përputhja kundrejt CIS** (ky hap e bën automatike): `(company, counterparty_nipt, datë ±3 ditë, total ±1%)` → nëse gjen FIC, imazhi i ngjitet dokumentit ekzistues. Ky hap e zerë dyfishimin — plaga klasike e çdo back office-i.
5. **Kategorizim** sipas një klasifikuesi të brendshëm (kont-plan minimal për aktivitet). Nuk të duhet kontabilitet me shënim të dyfishtë — ai mbetet te kontabilisti; të duhet **përshkrimi i saktë i kostos për aktivitet**.
6. **Post me prag** + radhë përjashtimesh me SLA ("përpunohet brenda 24 orësh").

---

## 7. Plani 5-javor (+ testi vendimtar i javës 0)

**J0 · Spike pa kod — 1–2 ditë. Bëje këtë para gjithçkaje.**
Kërko token për mjedisin dev te easyPos (kanali që dokumentojnë vetë). Pastaj për **një** kompani:
```
POST /utilities/cis-invoices/purchases {FromDate:"2026-10-01", ToDate:"2026-10-31", Page:1}
POST /utilities/cis-invoices/sales     {të njëjtat}
```
Numro: sa fatura blerjeje ka në muaj? Sa i ke regjistruar manualisht sot? Sa **mungojnë** në Excelin tuaj? Nëse mungesa > 3%, vlera e sistemit është e vërtetuar e matshme që para se të shkruash rreshtin e parë kod.
Pyet edhe: a ka endpoint për **inventar / hyrje-dalje malli**, apo duhet "dëgjuesi i faturave" lokal / eksport CSV (përmenden si veçori `Local API`, `Cloud API`, `dëgjues faturash`).

| Java | Dalja | "Mbaruar" do të thotë |
|---|---|---|
| **1** | Supabase: schema + RLS + pg_cron `cis-sync` | Faturat e një muaji për kompaninë #1 në DB, pa dyfishime, total që përputhet 1:1 me librin e blerjeve në SelfCare |
| **2** | PWA foto → extract → dedupe kundrejt CIS + radhë përjashtimesh | 30 fatura reale (përfshi kase & 5 të huaja): ≥85% auto-post pa redaktim |
| **3** | Hyrje magazinë + 3-way match + raporti "mall i marrë pa faturë" | Lista javore e devijimeve, e ndarë sipas magazinës |
| **4** | Semantic layer + `mv_activity_pnl_monthly` + agjenti chat (shqip, readonly SQL) | "Sa ishte fitimi i aktivitetit X?" → numra që përputhen me pasqyrën + 3 anomali |
| **5** | Memo autonome e hënës + eksporte për kontabilist + alarme (NIPT joaktiv, TVSH e zbritshme që mungon, çmim furnitori që rritet, pagesë e vonuar) | Kontabilisti merr skedarin dhe nuk të pyet më për asgjë |

---

## 8. Rreziqet (të ndershme)

| Rreziku | Masa |
|---|---|
| **CIS aksesohet vetëm nga softuer i certifikuar / e-Albania** — nuk ka API publike tatimore për palë të treta | Mos bëhu ofrues fiskalizimi (kërkon regjistrim AKSHI + certifikime). Bëhu **klient i API-së së easyPos** për lexim; lër lëshimin e faturave atje ku është. Të kursen certifikimin dhe ~80% të kompleksitetit ligjor |
| **Varësia nga easyPos** — APIja hapet me kërkesë, kushtet/kuotat mund të ndryshojnë | Abstraksion `fiscal_source` (adapter). Plan B: import eksporti i librave nga SelfCare + skedarët e kontabilistit (Financa 5 / Alpha) si ngarkesë mujore |
| OCR gabon në shifra (1↔7, 0↔8) | Validim kontekstual (`net+vat=gross`, `qty×price=line`, përputhje me porosi), prag → review. Asnjë shifër e pavaliduar nuk postohet |
| **Disiplina e magazinës** — pa hyrje malli, 3-way match është dekorativ | Fillo me 1 magazinë & 1 aktivitet; buton i vetëm në PWA; KPI: orët mall→faturë |
| Dyfishim faturash midis kanaleve | `unique (company_id, fic)` + dedupe para-postim me NIPT+datë+total; status `dupe`, jo fshirje |
| Ngatërrohet me kontabilitet | Pozicionim: **sistem menaxhimi & përshkrimi i kostos**, jo zëvendësues i kontabilistit. Eksportojmë, nuk deklarojmë |
| Premtimi "AI bën çdo gjë vetë" | Shko në L2 me prag, jo L4. Çdo veprim autonom me `audit_log` |

---

## 9. KPI-të që duhen parë pas 60 ditësh

1. **Koha mesatare mall→faturë** (nga grumbullim javor në 24–48 orë).
2. **Fatura blerjeje që mungonin** — numri i parë që të paguan: TVSH e zbritshme e rikuperuar.
3. **% e dokumenteve pa hyrje dorazi** (objektivi > 80%).
4. Devijime 3-way match të mbyllura brenda muajit.
5. Orët e kontabilistit për muaj — zakonisht −50%.

Shenja tregtare për rastin tënd: për LALA COMPANY, pasqyrat publike tregojnë ~78.3M Lek ardhura vs ~71.1M shpenzime, fitim neto ~2.8M → marzh ~3.6%. Çdo **1% shpenzimi që zbulohet dhe kontrollohet** është më i madh se gjithë fitimi neto i regjistruar atë vit. Argumenti për sistemin nuk është "rehati", është **kontroll i kostos në biznes me marzh të ngushtë**.

---

## Burimet

**EasyPOS / fiskalizimi**
- Dokumentacioni i API-së Cloud (endpoint-et `cis-invoices/sales` & `cis-invoices/purchases`, `docId`, PDF base64, token për mjedis+biznes+pajisje): https://easypos.al/api/sq/cloud
- Veçoritë easyPos & easyInvoice (backoffice online për shitje/blerje/klientë/raporte, shumë degë, magazinë & artikuj, menaxhim i faturave në hyrje, libra shitje/blerjeje nga SelfCare, eksporte Financa 5/Alpha/Bilanc, Local API + Cloud API + dëgjues faturash): https://easypos.al/en
- Si merret akses në API (kërkesë, dokumentacion): https://easypos.al/blog/api-publike-easypos-easyinvoice

**Kuadri ligjor (DPT / AKSHI)**
- Ligji nr. 87/2019 "Për faturën dhe sistemin e monitorimit të qarkullimit" (shkëmbim detyrimisht nëpërmjet Platformës Qendrore; prodhuesit e software-it regjistrohen te AKSHI; ruajtje 5-vjeçare; fatura korrigjuese): https://tatime.gov.al/wp-content/uploads/2026/09/Ligj-Nr.87-2019-Per-faturen-dhe-sistemin-e-monitorimit-te-qarkullimit-i-ndryshuar.pdf
- Specifikimet funksionale të Shërbimit të Fiskalizimit v4: https://tatime.gov.al/wp-content/uploads/2026/10/Fiscalisation-Service-Functional_alb_v04.pdf
- SelfCare / Platforma Qendrore e Faturave — modulet & hyrja me e-Albania: https://vos.al/en/selfcare/ · https://fature.al/platforma-qendrore-self-care-tatime

**Accounts.al / Morix (konkurrenti që kërkove të shihje)**
- Instagram `@accounts.al` (3 307 ndjekës; "Program fiskalizimi & menaxhimi për të gjitha bizneset"; postimet: import manual i faturave të blerjeve nga Self Care, humbjet në distribucion, instalim & trajnim në subjekt): https://www.instagram.com/accounts.al/
- Morix në LinkedIn — lista e moduleve (fiskalizim para në dorë / shoqëruese / elektronike, API për subjekte me sisteme të veta, gjendja e TVSH-së për t'u paguar, çmim fiks për operatorë pa limit, menaxhim asetesish), inventar automatik i një apo më shumë magazinave, shumë subjekte nga një llogari, ndjekje TVSH & KMSH: https://fr.linkedin.com/company/morix · https://cn.linkedin.com/company/morix
- App: kredencialet ruhen në pajisjen lokale, Accounts 1.9.68: https://app.accounts.al/ · Google Play (fatura + printues Bluetooth + shitje): https://play.google.com/store/apps/details?id=al.accounts&hl=en_US
- Udhëzuesi i modulit "Sistem financiar dhe fiskalizimi" (magazinë, arka, lloj proçesi, monedhë/kurs) — i indexuar, tani mbrapa login: https://accounts.al/e-fature/efature

**Të dhënat e grupit**
- LALA COMPANY — NIPT K94431401T, SH.P.K., Lushnje, 2009, Arjan Lala; objekt: import-eksport, shumicë/pakicë ushqimor, industrial, ndërtim, automjete & makineri bujqësore: https://opencorporates.al/sq/nipt/k94431401t
- Green Life Company — LALA COMPANY figuroni si shoqëriëmëmë me 50%: https://opencorporates.al/sq/nipt/M24404401R
- Pasqyrat vjetore publike (ardhura/shpenzime/fitim): https://www.companywall.al/kompania/lala-company/MM93gucq/personat

**QKB (për verifikimin e furnitorëve)**
- Kërkimi publik falas (NIPT/emër/status/administrator): https://sherbimekontabiliteti.al/guida/regjistri-tregtar-qkb/ · udhëzues për due diligence: https://sherbimekontabiliteti.al/guida/kerko-biznesin/
- API e palëve të treta mbi të dhënat e QKB-së (dossier me status, administratorë, licenca): https://qkb.atlas-studio.eu/
