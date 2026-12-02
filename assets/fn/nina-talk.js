// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/nina-talk/index.ts + _shared/*.ts
//   riprodho: python3 .build/bundle-fn.py && python3 .build/bundle-fn.py --emit
// ⚠ FILE I GJENERUAR — mos e edito: burimi është supabase/functions/{slug}/index.ts
//   + supabase/functions/_shared/*.ts   ·   riprodho: python3 .build/bundle-fn.py
const MAX_MSGS = 40;
const MAX_CHARS = 2400;
const SQL_TIMEOUT_MS = 14000;
const LLM_TIMEOUT_MS = 22000;
// ── vegla minimale ──────────────────────────────────────────────────────────────
function s(p, k, d) {
    const v = p[k];
    return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d;
}
function arr(p, k) {
    const v = p[k];
    return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [];
}
function env(k) {
    try {
        return Deno.env.get(k) || '';
    }
    catch {
        return '';
    }
}
function num(x) {
    const n = typeof x === 'number' ? x : parseFloat(String(x));
    return isFinite(n) ? n : 0;
}
/** 1234567.5 → "1 234 567,5" (hapësirë si ndarëse mijëshe, presje dhjetore) */
function fmt(n) {
    const s0 = (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');
    const [a, b] = s0.split('.');
    return a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? ',' + b : '');
}
/** fjalimi → tekst i rregulluar: "ti vi sh e" → TVSH, "një mijë e dyqind" → numra */
function repairTranscript(t) {
    return String(t || '')
        .replace(/\b(?:e|ë)\s*-?\s*albania\b/gi, 'e-albania')
        .replace(/\b(?:ti[ -]?vi[ -]?sh|tivish|tvsh[eë])\b/gi, 'TVSH')
        .replace(/\b(?:momfs|moms|momps)\b/gi, 'TVSH')
        .replace(/\bby\.?\s*r\b/gi, 'BYR')
        .replace(/\b(?:nipt|n.i.p.t)\b/gi, 'NIPT')
        .replace(/\b(?:eur|euro|ejro)\b/gi, 'euro')
        .replace(/([0-9]{1,3})\s*mij[eë]\s*([0-9]{3})/g, (_a, x, y) => String(Number(x) * 1000 + Number(y)))
        .replace(/\s+/g, ' ')
        .trim();
}
const INTENTS = [
    {
        id: 'cash.open', a: ['hap', 'nis', 'cel'], b: ['ark', 'kas', 'xeh', 'dita'],
        // «mbyll arkën mbrëma» s'është hapje: mbyllja e ditës e kap numërimin
        anti: ['mbyll', 'mbyllje', 'mbush', 'numeron', 'sa ', 'cilat', 'sesi', 'raport', 'xeha sa'],
        needs: 'data + para në nisje', route: 'cash',
        help: 'Te Kasa: zgjidh ditën, shkruaj paratë në arkë në hapje dhe shtyp «Hap arkën». Xehën e mbledh vetë nga arkë-biletat e asaj dite.',
    },
    {
        id: 'cash.close', a: ['mbyll ark', 'mbyll xeh', 'ark', 'xeha'], b: ['mbyll', 'numeron', 'mbrame', 'sa ka mbet', 'diferenc', 'sa para'],
        needs: 'numërimi i mbrëmjes', route: 'cash',
        help: 'Te Kasa → «Mbyll ditën»: shkruaj sa numërove. Nëse ka diferencë, kërkohet arsye para mbylljes — shkarkimi shkon në audit.',
    },
    {
        id: 'stock.adjust', a: ['stok', 'magazin', 'artikull', 'sasi'], b: ['rregullo', 'korrigjo', 'shto', 'hiq', 'mungon', 'numero'],
        anti: ['sa ', 'cilat'], needs: 'artikulli + sasia reale', route: 'stock',
        help: 'Te Stoku → «Rregullim»: artikulli, sasia reale dhe arsyeja. Lëvizja shënohet me burim manual dhe u shfaq të gjithëve brenda sekondës.',
    },
    {
        id: 'doc.pay', a: ['sheno pages', 'sheno', 'regjistro pages', 'konfirmo pages', 'hyri pages', 'eshty pagesuar'],
        b: ['pages', 'paguar', 'pagim', 'fatur'],
        anti: ['cilat', 'sa ', 'kurat', 'pse ', 'kanon', 'munger'], // pyetjet për mbshtetje → raporti, jo veprimi
        needs: 'fatura', route: 'cash',
        help: 'Te Faturat (Dokumentet) zgjidh dokumentin → «Shëno e paguar». Afati dhe statusi rifreskojnë raportin e mbshtetjeve.',
    },
    {
        id: 'fisk.resend', a: ['rigjej', 'ridergo', 'byr', 'fiskal', 'radha e dergesave'],
        anti: ['numrin e byr', 'byr tone', 'nipt'], b: ['rigjej', 'ridergo', 'dergo', 'riperserit', 'dergeso'],
        needs: 'dokumenti', route: 'inbox',
        help: 'Te fatura → «Ridërgo tek BYR». Shkon në radhën e sync-cis; gjendja dhe gabimi shfaqen te zinxhiri i auditi.',
    },
    {
        id: 'invite.new', a: ['ftes', 'ftoj', 'fto', 'ftej', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'kod ftes'], b: ['ftoj', 'ftej', 'shto', 'shto', 'ftejo', 'fteso', 'jep', 'kod', 'roli', 'menaxhe', 'kontabilitet', 'arkite', 'hyrje', 'duhet'],
        anti: ['harrova', 'fjalakalim'], needs: 'rolli', route: 'settings',
        help: 'Te ⚙️ Autonomia & përdoruesit ka kartën «Ftesat»: zgjidh rolin, shtyp «Ftesë e re» dhe kopjo kodin AP-XXXX-XXXX. Kolegu e hedh atë kod te dera, në «Bashkohu me ftesë» — pa email dhe pa hyrje në panel.',
    },
    {
        id: 'join.code', a: ['bashkohu', 'merr pjese', 'kod ftes', 'kod i ftes'],
        needs: 'kodi i ftesës', route: '',
        help: 'Te dera e hyrjes zgjidh «Bashkohu me ftesë» dhe shkruaj kodin AP-XXXX-XXXX që të dha pronari. Anëtaresia lind menjëherë; të dhënat e kompanive të tjera s’të duken.',
    },
    {
        id: 'org.create', a: ['kompani', 'organizat', 'biznes', 'nipt', 'numrin e byr', 'te dhenat e kompanise'], b: ['krijo', 'regjistro', 'hap', 'themelo'],
        needs: 'emër + NIPT', route: 'migrate',
        help: 'Te dera e hyrjes ka «Regjistro kompani të re»: emri, NIPT (L12345678R ose 8 shifra) dhe aktiviteti. Ti del pronar; kompanitë e tjera s’i sheh dot.',
    },
    {
        id: 'auth.signup', a: ['krijo llogari', 'regjistro llogari', 'hap llogari', 'regjistrim', 'member'], b: ['llogari', 'mua', 'nga zero', 'fare', 'si'],
        needs: 'email + fjalëkalim', route: '',
        help: 'Te dera: «Krijo llogari» — email + fjalëkalim (të paktën 6 karaktere) + emri i shfaqjes. Regjistrimi bëhet direkt me Supabase Auth, pa shkruar njeri. Pas tij zgjidh «Regjistro kompani» ose «Bashkohu me ftesë».',
    },
    {
        id: 'auth.reset', a: ['harrova', 'harruar', 'fjalakalim', 'reset', 'fjalekalim'],
        needs: 'email + kod', route: '',
        help: 'Te dera: «Harrova fjalëkalimin» → shkruaj emailin → merr kodin 6-shifror → vendos fjalëkalimin e ri. Kodi vlen një herë dhe skadon; në këtë instancë (pa SMTP) kodet dalin te paneli «Email-e demo».',
    },
    {
        id: 'sync.realtime',
        a: ['sinkron', 'realtime', 'real time', 'kohe real', 'pse nuk p', 's perkthehet', 'te dhenat',
            'hyne', 'vone hyne', 'me vones', 'ngadal', 'vonese', 'perfundime'],
        // Pa `b` s'fiton dot kundër report.debt (që mban 'me vones' pa 'dhëna'): booster-at
        // janë sinjali se pyetja është për tubin e të dhënave, jo për pagesat.
        b: ['sistemi', 'sistemit', 'dhenat', 'radh', 'migrim', 'sync', 'cron', 'realtime', 'ngadal',
            'kohe', 'real'],
        // 'mbyll' (arka) s'është pyetje për tubin e të dhënave; 'ark'/'xeh' u hoqën:
        // «si shikohet puna e arkës në kohë reale» dëshiron Migrimin, jo raportin e kasës.
        anti: ['mbyll'],
        needs: '—', route: 'migrate',
        help: 'Shkrimet bëhen me put_document (dokumenti + artikuj + audit) dhe çdo tab merr njoftim nga Supabase Realtime: ndryshimi i një kolegu shfaqet brenda ~1 sekondë, pa rifreskim. Konflikti ndalohet me versionin updated_at.',
    },
    {
        id: 'voice.use', a: ['me ze', 'me z', 'microfon', 'zes', 'flaka', 'fli me'],
        needs: '—', route: 'assist',
        help: 'Shtyp butonin e gjelbër „Fol" në cep (ose thuaj «përshëndetje Nina»). Ajo dëgjon deri sa të pushosh së foluri, dhe ti e ndërpren duke folur gjatë përgjigjes. Pa mikrofon (Firefox/desktop) mbetet dritarja me tekst.',
    },
    {
        id: 'scan.doc', a: ['skano', 'skanim', 'foto', 'pdf', 'ngarko', 'fature e re', 'shto fature'],
        b: ['fature', 'dokument', 'skano', 'foto', 'pdf', 'ngarko', 'ura'], needs: 'skedar ose foto', route: 'ocr',
        help: 'Te 📷 Skanim & hyrje: foto ose PDF → modeli lokal i OCR nxjerr fushat (nr., data, NIPT, TVSH, artikuj) → ti ripare → regjistrohet. Asnjë imazh nuk del nga pajisja për OCR.',
    },
    {
        id: 'security.audit', a: ['audit', 'gjurm', 'kush e ndryshoi', 'ndryshim', 'siguri', 'privatesi', 'kush sheh', 'revo'],
        needs: '—', route: 'settings',
        help: 'Ç’do shkrim shkon në audit_log (kush, kur, çfarë). RLS e kufizon leximin në kompanitë ku je anëtar; dokumentet e kompanive të tjera s’të duken as në pyetje. Ndryshimet e rolit bëhen nga pronari me ftesë të re.',
    },
    { id: 'report.vat', a: ['tvsh', 'moms', 'tatim mbi vler', 'libra'], needs: '—', route: 'vat', help: '' },
    { id: 'report.margin', a: ['fitim', 'marz', 'performanc', 'aktivitet'], needs: '—', route: 'reports', help: '' },
    { id: 'report.stock', a: ['stok', 'gjendje magazin', 'sasi', 'artikuj', 'artikull', 'magenta', 'inventa'], needs: '—', route: 'stock', help: '' },
    { id: 'report.debt', a: ['mbetje', 'hulur', 'mangesa', 'detyrim', 'me vones', 'kan vones', 'eshte vones', 'pagu', 'paguar', 'pagat', 'detytim'], needs: '—', route: 'cash', help: '' },
    {
        id: 'report.documents', a: ['sa fatura', 'sa dokumente', 'numri i faturave', 'numri i dokumenteve', 'ket muaj dokumente'],
        b: ['fatura', 'dokumente', 'regjistrime'], needs: '—', route: 'inbox',
        help: 'Të dhënat e periudhës: sa dokumente, sipas llojit (shitje, blerje, pranime) dhe vlera e tyre.',
    },
    {
        id: 'report.price', a: ['kushton', 'cmim', 'cmimet', 'per artikull', 'lista e cmimeve', 'sa kushton'],
        b: ['artikull', 'artikuj', 'mall', 'produkt', 'far'], needs: 'artikulli', route: 'reports',
        help: 'Te 📈 Raporte → «Çmimet»: lista e shitjeve dhe blerjeve për artikull, me marzhin mesatar.',
    },
    {
        id: 'org.info', a: ['numrin e byr', 'byr tone', 'nipt tone', 'te dhenat e kompanise', 'kush jemi ne'],
        b: ['byr', 'nipt', 'numri'], needs: '—', route: 'settings',
        help: 'Te ⚙️ Konfigurimi → «Kompania»: emri, NIPT, Numri i Byroes (NRRC) dhe adresa — të njëjtat delin në çdo faturë.',
    },
    { id: 'report.campaign', a: ['fusha e marketingut', 'marketing', 'kampanj', 'reklama', 'fusha'], needs: '—', route: 'reports', help: '' },
];
function normQ(t) {
    return String(t || '')
        .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
/* Shqipja fleksionon: «faturat/faturave/faturë», «arkën/arkat», «ndryshoi/ndryshimet».
   Përputhja bëhet me RRËNJË (4 shkronja minimum) që forma e gjashtë të mos bjerë në
   «s'u gjegj dot»; kur disa ndjesa përputhen, fiton ajo me më tepër kyça — renditja në
   katalog s'është më fat. */
const Q_SUFFIX = ['uara', 'uesha', 'et', 'at', 'ave', 'ëve', 'as', 'ua', 'un', 'um', 'on', 'os',
    'ja', 'je', 'ri', 'ra', 're', 'me', 'te', 'ne', 'ni', 't', 's', 'a', 'e', 'i', 'o', 'u'];
function stemQ(w) {
    let x = w;
    if (x.length > 5) {
        for (const s of Q_SUFFIX) {
            if (x.length - s.length >= 4 && x.endsWith(s)) {
                x = x.slice(0, -s.length);
                break;
            }
        }
    }
    return x;
}
function qStemSeq(n) { return String(n || '').split(' ').filter(Boolean).map(stemQ); }
function keySeq(k) { return String(k || '').toLowerCase().split(/\s+/).filter(Boolean).map(stemQ); }
/* Përputhje mbi VARG rrënjësh: një kyç me disa fjalë («fature e re», «hap llogari»,
   «sa shkon») duhet të gjendet si i njëjtë dhe i njëpasnjëshëm — ndryshe «fature e re»
   bindej te «cilat fatura nuk janë paguar» (vetëm fjalë e fundit krahasohej).
   Kyçet njëfolore të shkurtra (3 kark: 'sa', 'ark') nuk përputhen si nënvarg i çfarëdoshëm:
   «fasa» s'është «sa», «kark» s'është «ark» — prandaj këtu lejohet vetëm prefiks. */
function matchSeq(qs, ks, cnt) {
    const m = ks.length;
    if (!m || !qs.length)
        return false;
    let hits = cnt ? cnt.n : 0;
    for (let i = 0; i + m <= qs.length; i++) {
        let ok = true;
        for (let w = 0; w < m && ok; w++) {
            const t = qs[i + w], k = ks[w];
            // Rregulli: barazi e sakte ose PERKOHSHMERIA E FILLIMIT ne c'do drejtim
            // ('ark'~'arken', 'punonje'~'punonjes', 'sa'~'sasi'). Pa permbajtje te lire:
            // 'ftes' do te puthillej me 'gjend' (f-t-e-s gjenden te gjitha brenda) — kjo
            // i dha 'gjendja e stokut' nje intent ftesash. Krejt filli duhet perputhur.
            // Prefiksi lejohet edhe për kyçe me disa fjalë kur TË DYJA kanë ≥4 karkë:
            // «në kohë reale» (stem 'reale') duhet të njohë kyçin 'kohe real' ('real'),
            // përndryshe pyetjet e sinkronizimit binin te planet e kasës. Me <4 karkë
            // kërkohet barazi: 'sa'~'sasi' do të thotë ç'do gjë tjetër në shqip.
            ok = (t === k)
                || ((m === 1 ? k.length >= 3 && t.length >= 3 : k.length >= 4 && t.length >= 4)
                    && (t.startsWith(k) || k.startsWith(t)));
        }
        if (ok) {
            hits++;
            if (!cnt)
                return true;
        }
    }
    if (cnt)
        cnt.n = hits;
    return hits > 0;
}
function hitOne(qs, k) { return matchSeq(qs, keySeq(k)); }
function hitsQ(qs, ws) {
    for (const w of ws)
        if (w && matchSeq(qs, keySeq(w)))
            return true;
    return false;
}
function scoreQ(qs, ws) {
    const c = { n: 0 };
    for (const w of ws)
        if (w)
            matchSeq(qs, keySeq(w), c);
    return c.n;
}
/* ── rasa bazë: përshëndetje / identitet / ndihmë ─────────────────────────────────
   Pa këto tre rreshta porta sillej «amator»: pyetja «përshendetje» binte te planet e
   të dhënave, dhe përgjigja ishte «Këtë pa model gjuhe s'e përgjigja dot. Di: …».
   Një asistent që nuk përshëndet nuk është asistent. Këto janë të parat që provohen,
   por vetëm kur pyetja s'ka fjalë të dhënash — «sa fatura ke, përshëndetje» duhet të
   marrin numrat, jo përshëndetjen. */
const SMALL_TALK = [
    {
        // Kyçet shkruhen pa diakritikë: `keySeq` i kalon fjalët te `stemQ`, por NUK u
        // hepin shenjat (normalizimi bëhet vetëm te pyetja) — 'mirëdita' s’përputhej kurrë.
        k: ['pershendetje', 'pershendetes', 'miredita', 'miresia', 'hello', 'nina', 'si je', 'cemi', 'ckemi',
            'kaq', 'kalon', 'mire'],
        say: 'Përshëndetje! Unë jam Nina, asistentja e AutoPilot. Më pyet për TVSH, fatura të papaguara, stok, kasa, prodhim, klientë, BYR, fushata ose audit — numrat i mbledh nga baza jote, dhe s’i shoh dokumentet e kompanive ku s’je anëtar.',
    },
    {
        k: ['kush je', 'cili je', 'cfare je', 'si te quaj', 'emri yt'],
        say: 'Jam Nina, asistentja zanore e AutoPilot. Të dëgjoj me zë, të përgjigjem me numra që dalin nga baza jote dhe të tregoj hapin brenda programit. Asnjë dokument s’del nga aplikacioni kur më pyet.',
    },
    {
        k: ['faleminderit', 'nder', 'ta kisha'],
        say: 'Ju lutem. Kur të duhen numra, më thuaj thjesht pyetjen — unë e gjej vetë nga i shkon.',
    },
    {
        k: ['cfare di', 'ndihme', 'si funksionon', 'per shembull', 'shembuj', 'ndihmat'],
        say: 'Di t’i përgjigjem: TVSH-së mujore, vonesave të pagesës, fitimit sipas aktiviteteve, gjendjes së stokut, xehës së ditës, faturave të papaguara, artikujve më të shitur, anomalive të çmimeve, gjurmës së auditit, prodhimit në sera, fushatave, dhe të ftoj një punonjës në llogari. Thuaj p.sh. «tvsh qershor» ose «top 10 artikuj».',
    },
];
/* Fjalët që e bëjnë pyetjen «për numra»: kur ka një të tillë, small-talk s'hap dot
   derën («sa fatura ke, përshëndetje» → numrat). Këtu s'ka 'kush' as 'cilat': «kush je?»
   pyetet për asistentin, jo për të dhëna — dhe pikërisht për këtë ra ç'do gjë. */
const DATA_WORDS = ['tvsh', 'vat', 'fatur', 'dokument', 'stok', 'magazin', 'ark', 'xeh', 'kasa', 'fitim',
    'marzh', 'klient', 'furnitor', 'vones', 'audit', 'byr', 'nipt', 'prodhim', 'sera', 'fush', 'artikull',
    'cmim', 'kushton', 'raport', 'xhiro', 'pagesa', 'deklarata', 'bilanc', 'sot', 'artikuj', 'kerkesa'];
/* Veto me BARAZI rrënjësh, jo me parashtesë: `hitsQ` e lejonte «kush» të bllokohet
   nga «kushton» (kushton.startsWith(kush) === true), prandaj «kush je?» nuk merrte
   përgjigje. Një veto duhet të jetë e rreptë — ndryshe gjuan fjalët fare të tjera. */
function hasDataWord(qs) {
    const keys = DATA_WORDS.map((w) => stemQ(w.toLowerCase()));
    return qs.some((w) => keys.indexOf(w) >= 0);
}
function smallTalk(t) {
    const n = normQ(t);
    if (!n)
        return '';
    const qs = qStemSeq(n);
    if (hasDataWord(qs))
        return '';
    for (const st of SMALL_TALK)
        if (hitsQ(qs, st.k))
            return st.say;
    return '';
}
function detectIntent(t) {
    const n = normQ(t);
    if (!n)
        return null;
    const qs = qStemSeq(n);
    let best = null, bestScore = 0;
    for (const it of INTENTS) {
        const sa = scoreQ(qs, it.a);
        if (!sa)
            continue; // `b` vetëm e forcon: pa `a` s'ka veprim
        if (it.b && !hitsQ(qs, it.b))
            continue;
        if (it.anti && hitsQ(qs, it.anti))
            continue;
        const sc = sa * 2 + scoreQ(qs, it.b || []);
        if (sc > bestScore) {
            best = it;
            bestScore = sc;
        }
    }
    return best;
}
// ── JWT → user id (si te assistant-sql, raundi 59c: GoTrue kthen {id,…}) ─────────
async function userFromJwt(raw, url, anon) {
    // ashtu si te _shared/auth.ts: pa Bearer të vlefshëm s'ka përgjigje — kjo portë
    // nuk shërben si chatbot publik. (Para këtij ndreqjeje: POST pa JWT → 200, i matur.)
    if (!url)
        throw new Error('SUPABASE_URL mungon');
    if (!raw || !/^(?:[A-Za-z0-9_-]+\.){2}[A-Za-z0-9_-]+$/.test(raw))
        throw new Error('Mungon Bearer (JWT i përdoruesit)');
    const r = await fetch(url + '/auth/v1/user', {
        headers: { apikey: anon || raw, authorization: 'Bearer ' + raw },
    });
    if (!r.ok)
        throw new Error('auth ' + r.status + ': përdorues s’u gjet');
    const o = JSON.parse(await r.text());
    const id = o.id || o.data?.id;
    if (!id)
        throw new Error('auth: pa user id');
    return String(id);
}
async function runSql(url, key, sql, companyId, q) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), SQL_TIMEOUT_MS);
    try {
        const r = await fetch(url + '/functions/v1/assistant-sql', {
            method: 'POST',
            headers: { 'content-type': 'application/json', apikey: key, authorization: 'Bearer ' + key },
            body: JSON.stringify({
                sql, question: String(q || '').slice(0, 500) || undefined,
                company_id: companyId || undefined, limit: 25,
            }),
            signal: ctrl.signal,
        });
        const o = (await r.json().catch(() => ({})));
        if (!r.ok)
            return { ok: false, error: String(o.error || o.rejected || o.message || r.status) };
        return { ok: true, rows: Array.isArray(o.rows) ? o.rows : [], via: s(o, 'via', '') };
    }
    catch (e) {
        return { ok: false, error: 'SQL: ' + String(e.message || e).slice(0, 90) };
    }
    finally {
        clearTimeout(t);
    }
}
// pyetjet që plani lokal i assistant-sql i përgjigje pa model
async function localAnswer(url, key, q, companyId, today) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), SQL_TIMEOUT_MS);
    try {
        const r = await fetch(url + '/functions/v1/assistant-sql', {
            method: 'POST',
            headers: { 'content-type': 'application/json', apikey: key, authorization: 'Bearer ' + key },
            body: JSON.stringify({ question: q, company_id: companyId || undefined, today: today || undefined }),
            signal: ctrl.signal,
        });
        const o = (await r.json().catch(() => ({})));
        if (!r.ok)
            return { error: String(o.error || r.status), plans: Array.isArray(o.plans) ? o.plans : undefined };
        const rows = Array.isArray(o.rows) ? o.rows : [];
        return { say: o.answer ? String(o.answer) : '', rows, count: num(o.count), via: s(o, 'via', 'lokal'), note: s(o, 'note', ''), why: s(o, 'why', ''), plans: Array.isArray(o.plans) ? o.plans : undefined };
    }
    catch (e) {
        return { error: 'assistant-sql: ' + String(e.message || e).slice(0, 90) };
    }
    finally {
        clearTimeout(t);
    }
}
/** rrëfimi i rreshtave, që TTS t'i lexojë numrat si shqip */
const KEY_SQ = {
    per_tatim: 'për tatim', vat_out: 'TVSH dalëse', vat_in: 'TVSH hyrëse', n_sales: 'fatura shitjeje',
    n_purchases: 'fatura blerjeje', n_without_fic: 'pa FIC', rezultati: 'rezultati', sales: 'shitje',
    expenses: 'shpenzime', purchases: 'blerje', vlera: 'vlera', sasia: 'sasia', qty: 'sasia',
    price: 'çmim', unit_price: 'çmim', qmim: 'çmim', total: 'totali', line_total: 'totali i rreshtit',
    spend: 'shpenzim', leads: 'udhërrëfyes', budget: 'buxhet', sales_value: 'shitje', month: 'muaji',
    move: 'lëvizja', kind: 'lloji', channel: 'kanali', name: 'emri', article_name: 'artikulli',
    activity_name: 'aktiviteti', partner_name: 'palë', counterparty_name: 'palë', status: 'gjendja',
    count: 'numër', n: 'numër', diff: 'diferencë', vat: 'TVSH',
    total_qty: 'sasia', avg_price: 'çmimi mesatar', total_cash: 'xeha', cash: 'xeha',
    days_overdue: 'ditë vonesë', oldest_due: 'më i vjetri', open_amount: 'shuma e hapur', klienti: 'klienti',
};
const LABEL_RE = /muaj|month|aktivitet|activity|emra?|name|pal[aë]|partner|artikull|article|artikuj|klient|client|furnitor|prodhues|kanal|channel|kompani|company|dokument|inv_num|nr/i;
const VAL_RE = /vler|total|fitim|rezultat|tvsh|tatim|sasi|qty|qmim|price|spend|shitje|sales|pagesa|expense|budget|leads|count|diff|n_|^n$/i;
/* ── Rrëfim natyral për vesh (parimi i Diellës: gjuhë e thjeshtë dhe natyrale) ──────
   Nuk ri-shkruhet rresht tabela: thuhet kush është entiteti, sa bën, me njësinë e
   vet ('lekë', 'ditë'), data e lexueshme ('më 12 nëntor 2026'), dhe sa rreshta janë
   gjithsej. `subject` merr etiketën e planit (`why`), që fjalia t'i përgjigjet
   PYETJES, jo formatit të SELECT-it. */
const MONEY_RE = /vler|total|fitim|rezultat|tvsh|tatim|qmim|cmim|price|spend|shitje|sales|pages|expense|budget|sum|amount|marzh/i;
const DAYS_RE = /dit|day|vones|skadon|due|age/i;
const MONTHS_SQ = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
/** '2026-11-01' → 'më 1 nëntor 2026' (përndryshe TTS lexhon 'dy zero dy e gjashtë') */
function dateSq(v) {
    const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m)
        return '';
    const mo = Number(m[2]);
    if (!(mo >= 1 && mo <= 12))
        return '';
    return 'më ' + Number(m[3]) + ' ' + (MONTHS_SQ[mo - 1] || '') + ' ' + m[1];
}
/** kokë e lexueshme për datat: '2026-11' → 'nëntor 2026' · '2026-11-01' → '1 nëntor 2026'
    (pa këtë, flluska thoshte «2026-11-01 — TVSH hyrëse…», që është gjurma e robotit) */
function headSq(v) {
    const m2 = String(v || '').match(/^(\d{4})-(\d{2})$/);
    if (m2)
        return (MONTHS_SQ[Number(m2[2]) - 1] || m2[2]) + ' ' + m2[1];
    const m3 = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m3)
        return Number(m3[3]) + ' ' + (MONTHS_SQ[Number(m3[2]) - 1] || m3[2]) + ' ' + m3[1];
    return '';
}
const firstUp = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const firstLow = (t) => t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
/** pret gjatë tekstin në KUFIZH FJALE (jo `slice(0,70)`, që linte «…ndaj numë») dhe
    heq shenjën e fundit, që të mos dyfishohet nga fjalia që e ndjek */
function cutAt(t, max) {
    const x0 = String(t || '').trim();
    if (x0.length <= max)
        return x0.replace(/[:;.\s]+$/, '');
    const i = x0.lastIndexOf(' ', max);
    return (i > 24 ? x0.slice(0, i) : x0.slice(0, max)).replace(/[:;.\s]+$/, '');
}
/* Plani U GJET dhe U KRYE, por tabela s'është e mbushur — kjo thuhet, nuk kthehet
   te «Nuk e kuptova». Rasti real: `sa para ka në arkë sot` me `cash_days` bosh (e
   matur në faqen live: 0 rreshta). Qepë e vetme që prej ## 71c: e përdorin hapi 3
   (pa model) dhe hapi 4 (kur SELECT-i i modelit refuzohet) — që e njëjta e dhënë
   e munguar të mos thuhet me dy fjalime të ndryshme. */
/* Emri i planit si fjalë e klientit: pa bishta teknikë, me diakritikë të plotë. */
const WHY_FIX = [
    [/\s*\(me datat kufi\)/g, ''], [/\(më e madhja në krye\)/g, ''],
    [/\bper\b/g, 'për'], [/\bdites\b/g, 'ditës'], [/\bkasas\b/g, 'kasës'],
    [/\bte shitura\b/g, 'të shitura'], [/\bte shiturat\b/g, 'të shiturat'], [/\bbesim\b/g, 'besim'],
];
function prettyWhy(w, up = true) {
    let x = String(w || '').trim();
    for (const [re, r] of WHY_FIX)
        x = x.replace(re, r);
    x = x.replace(/\s+/g, ' ').replace(/\.+$/, '');
    return x ? (up ? firstUp(x) : firstLow(x)) : x;
}
function zeroRowsSay(local) {
    if (!local)
        return '';
    const nd = s(local, 'note', '');
    return 'E gjeta rrugën te ' + prettyWhy(cutAt(s(local, 'why', ''), 96), false)
        + ', por për këtë periudhë nuk ka asnjë të dhënë'
        + (nd ? ' — ' + nd.slice(0, 80) : '')
        + '. Nëse i ke regjistruar në një program tjetër, ato këtu s\'kanë si të shfaqen — hap pamjen përkatëse.'
        + ' Ose më pyet për fatura, stok ose TVSH.';
}
/** Rreshti i vetëm me VETËM vlera bosh = agregat mbi të dhëna që s'janë
   regjistruar këtu (p.sh. `sum()` mbi `cash_days` pa rreshta). «0» për këtë
   do të ishte përgjigje e shpikur, jo e munguar — prandaj numërohet si mungesë. */
function emptyAgg(rows) {
    if (rows.length !== 1)
        return false;
    const ks = Object.keys(rows[0] || {});
    return ks.length > 0 && ks.every((k) => {
        const v = rows[0][k];
        return v === null || v === undefined || v === '';
    });
}
/* ## 73: agregat i vetëm me zero pa asnjë etiketë = provë e varfër, si null-i —
   nuk thuhet kurrë «numri është zero» pa e përforcuar me portën (e matur: modeli
   filtronte për muajin tjetër dhe kthente count 0 me tërë zërin). */
function zeroAgg(rows) {
    if (rows.length !== 1)
        return false;
    const o = (rows[0] || {});
    const ks = Object.keys(o);
    if (!ks.length || ks.length > 2)
        return false;
    return ks.every((k) => {
        const v = o[k];
        return (typeof v === 'number' && v === 0) || (typeof v === 'string' && /^0(\.0+)?$/.test(v.trim()));
    });
}
/* SYS_TALK e ndalon emrin e tabelave, modeli e shkel (i matur: «… stock_movements
   kind='sale')». Mbrojtja mekanike: emrat zëvendësohen me shqipen e tyre — s'është
   fshehje e mungesës, por fjala e thënë me zë pa jargon. */
const TABLE_SQ = [
    [/\bstock_movements\b/gi, 'lëvizjet e stokut'],
    [/\bcash_days\b/gi, 'xehën e kasës'],
    [/\baudit_log\b/gi, 'regjistrin e auditit'],
    [/\bcounterparties\b/gi, 'palët'],
    [/\bstock_batches\b/gi, 'lotët e stokut'],
    [/\bgoods_receipts\b/gi, 'marrjet e mallit'],
    [/\bdocuments\b/gi, 'dokumentet'],
    [/\barticles\b/gi, 'artikujt'],
    [/\bcampaigns\b/gi, 'fushatat'],
    [/\bsync_runs\b/gi, 'sinkronizimet'],
];
function scrubTables(t) {
    let out = String(t || '');
    for (const [re, sq] of TABLE_SQ)
        out = out.replace(re, sq);
    return out;
}
/* Plani → pamja e faqes (vat/cash/stock/reports/inbox — të njëjtat që njeh skela). */
function planRoute(why) {
    const w = normQ(String(why || ''));
    if (/tvsh|vat|tatim|deklarat/.test(w))
        return 'vat';
    if (/xeh|kas[ea]|arka/.test(w))
        return 'cash';
    if (/stok|magaz|levizje|artikull|prodhim|inventa/.test(w))
        return 'stock';
    if (/shpenz|fitim|aktivitet|rezultat|fushat|raport|klient|furnitor|vones|artikuj|cmim|anomali|pnl/.test(w))
        return 'reports';
    if (/dokument|fatura|numri|audit|perjasht/.test(w))
        return 'inbox';
    return '';
}
/* Vlerat standarde të SKOK/autocentrës që klienti s'i lexon dot të pa-përkthyera. */
const DOC_SQ = {
    sale: 'shitje', purchase: 'blerje', expense: 'shpenzim', payment: 'pagesë', refund: 'ripagesë',
    posted: 'e postuar', review: 'në rishikim', rejected: 'e refuzuar', draft: 'vijëzime', void: 'e anulluar',
    receipt: 'marrje', adjust: 'rregullim', transfer: 'transferim', open: 'e hapur', closed: 'e mbyllur',
};
function sqVal(v) { return DOC_SQ[v.toLowerCase()] || v; }
function narrate(rows, subject = '') {
    if (!rows.length)
        return '';
    const first = rows[0];
    const ks = Object.keys(first);
    // emri i entitetit (artikull/aktivitet/palë) vlen më shumë se data për vesh
    const label = ks.find((k) => /aktivitet|activity|artikull|article|pal[aë]|partner|kompani|company|kanal|channel|emra?|name|nr$|inv_num/i.test(k))
        || ks.find((k) => LABEL_RE.test(k));
    /* kur s'ka kolonë-emër (group-by me kodet `kind`/`status`), tekstet bëhen kokë:
       pa to, «numri 40, vlera …» nuk thotë asgjë se Ç' lloj dokumentesh janë */
    const txtHead = label ? [] : ks.filter((k) => typeof first[k] === 'string' && !/(_at|date|muaj|month)$/i.test(k)
        && !(first[k] == null)).slice(0, 2);
    const numv = ks.filter((k) => k !== label && txtHead.indexOf(k) < 0 && typeof first[k] === 'number');
    const vals = (numv.length ? numv : ks.filter((k) => k !== label && first[k] !== null && first[k] !== undefined))
        .filter((k) => !label || k !== label)
        .slice(0, 3);
    const said = (x, k) => {
        const v = x[k];
        const nm = KEY_SQ[k] || k.replace(/_/g, ' ');
        if (typeof v === 'number') {
            const unit = /qty|sasi|count|numr|fatura|artikuj|linja/.test(k) ? '' : MONEY_RE.test(k) ? ' lekë' : DAYS_RE.test(k) ? ' ditë' : '';
            return nm + ' ' + fmt(v) + unit;
        }
        if (v === null || v === undefined)
            return '';
        if (typeof v === 'boolean')
            return nm + ' ' + (v ? 'po' : 'jo');
        if (typeof v === 'string' && DOC_SQ[v.toLowerCase()])
            return sqVal(v);
        const d = dateSq(v);
        if (d)
            return 'më ' + d.replace(/^më /, '');
        return nm + ' ' + String(v);
    };
    if (label || vals.length) {
        const max = rows.length === 1 ? 1 : 2;
        const lines = rows.slice(0, max).map((x) => {
            const parts = vals.map((k) => said(x, k)).filter(Boolean);
            const heads = txtHead.map((k) => said(x, k)).filter(Boolean);
            const head = label ? (headSq(x[label]) || String(x[label])) : heads.join(' · ');
            return (head ? head + ' — ' : '') + parts.join(', ');
        }).filter((t) => t.length > 3);
        if (lines.length) {
            const lead = subject ? prettyWhy(firstLow(subject)) + ': ' : '';
            const more = rows.length > max
                ? ' Gjithsej ' + rows.length + ' rreshta — të tjerët i sheh në ekran.'
                : '';
            const joiner = lines.length > 1 ? '. Ndërsa ' : '';
            return lead + lines[0] + joiner + (lines.length > 1 ? lines[1] : '') + '.' + more;
        }
    }
    const key = VAL_RE.test(ks[0] || '') ? ks[0] : ks.find((k) => VAL_RE.test(k));
    if (key)
        return rows.slice(0, 3).map((x) => fmt(num(x[key]))).join(', ') + ' — gjithsej ' + rows.length + ' rreshta.';
    return rows.length === 1
        ? 'Një rresht: ' + ks.slice(0, 4).map((k) => String(first[k])).join(', ')
        : 'Gjithsej ' + rows.length + ' rreshta.';
}
// ── modeli (vetëm kur operatori e ka konfiguruar) ───────────────────────────────
function llmCfg() {
    const key = env('LLM_API_KEY');
    const url = env('LLM_API_URL');
    if (!key || !url)
        return null;
    return { url, key, model: env('LLM_MODEL') || 'gpt-4o-mini' };
}
async function llmChat(sys, msgs, cfg, wantJson, maxTok) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), LLM_TIMEOUT_MS);
    try {
        const r = await fetch(cfg.url.replace(/\/+$/, '') + '/chat/completions', {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key },
            body: JSON.stringify({
                model: cfg.model,
                messages: [{ role: 'system', content: sys }, ...msgs],
                temperature: wantJson ? 0 : 0.3,
                max_tokens: maxTok,
                ...(wantJson ? { response_format: { type: 'json_object' } } : {}),
            }),
            signal: ctrl.signal,
        });
        const txt = await r.text();
        let o = {};
        try {
            o = JSON.parse(txt);
        }
        catch {
            return 'ERR ' + r.status + ': ' + txt.slice(0, 140);
        }
        if (!r.ok)
            return 'ERR ' + r.status + ': ' + s(o, 'error', txt.slice(0, 140));
        const ch = (Array.isArray(o.choices) ? o.choices[0] : undefined);
        return String((ch?.message?.content ?? ch?.text ?? ''));
    }
    catch (e) {
        return 'ERR ' + String(e.message || e).slice(0, 90);
    }
    finally {
        clearTimeout(t);
    }
}
const SYS_TALK = (lang) => 'Ti je Nina, asistentja zanore e AutoPilot (ERP shqiptar: TVSH, stok, kasë, fushata, fiskalizim BYR). ' +
    'Përgjigju në ' + lang + '. 1 deri në 3 fjali, për gojë: pa lista, pa emra tabelash, numra të shkruar si 1 240 000 lekë. ' +
    'Mos shpik: nëse s\'ke numra, thuaj ç\'ke nevojë. Nuk jep këshillim juridik — përshkruaj hapin në sistem. ' +
    'Përdor VETËM numrat dhe emrat që gjenden te «Përgjigja e bazës»: mos përmend muaj, periudha apo baza që s\'përmenden aty; nëse thotë «asnjë rresht», do të thotë që s\'ka të dhënë — nuk e kthen në «është zero».';
const SYS_PLAN = (today) => 'Ti je planifikuesi i AutoPilot. Sot: ' + today + '. Ktheh VETM JSON: {"mode":"answer|sql|action","sql":"…","intent":"…","say":"…"}.\n' +
    'mode=sql — pyetje për shifra mbi këto tabela Postgres (RLS i kufizon automatikisht në kompanitë e përdoruesit): ' +
    'documents(id,company_id,counterparty_id,inv_num,issue_date date,total_wo_vat,vat,total,currency_code,status posted|review|rejected,fiscal_state none|queued|sent|done|error,is_paid bool,pay_deadline date,confidence numeric,fic,iic,created_by uuid,created_at timestamptz), ' +
    'counterparties(id,name,nipt), articles(id,code,name,unit,price_wo_vat,price_vat), ' +
    'stock_movements(id,company_id,article_id,qty numeric me shenjë,day date,kind sale|receipt|adjust|transfer), ' +
    'cash_days(company_id,day,opening,deposited,withdrawn,expected,declared,diff,state open|closed), ' +
    'campaigns(id,name,channel,start_date,end_date,budget,spend,leads,sales_value,status), audit_log(actor,company_id,action,payload jsonb,at). ' +
    'TVSH mujore: group by date_trunc(\'month\', issue_date) shuma total_wo_vat e vat. Gjendja e stokut: join articles me sum(qty) nga stock_movements.\n' +
    'mode=action — ndryshim i të dhënave; intents të lejuara: cash.open, cash.close, stock.adjust, doc.pay, fisk.resend, invite.new, org.create. say = një fjali + ç\'duhet.\n' +
    'mode=answer — ndihmë navigationi ose pyetje rreth sistemit.';
// ── router ──────────────────────────────────────────────────────────────────────
async function handle(req) {
    const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8' };
    if (req.method === 'OPTIONS') {
        return new Response(null, {
            headers: { ...H, 'access-control-allow-headers': 'authorization,apikey,content-type,x-nina-exec', 'access-control-allow-methods': 'POST,OPTIONS', 'access-control-max-age': '600' },
        });
    }
    if (req.method !== 'POST')
        return new Response(JSON.stringify({ error: 'vetëm POST' }), { status: 405, headers: H });
    const url = env('SUPABASE_URL');
    const anon = env('SUPABASE_ANON_KEY');
    if (!url)
        return new Response(JSON.stringify({ error: 'SUPABASE_URL mungon' }), { status: 500, headers: H });
    let p = {};
    try {
        p = (await req.json());
    }
    catch {
        return new Response(JSON.stringify({ error: 'trupi s\'është JSON' }), { status: 400, headers: H });
    }
    const raw = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    let uid = '';
    try {
        uid = await userFromJwt(raw, url, anon);
    }
    catch (e) {
        return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 401, headers: H });
    }
    const key = raw || anon; // leximi nën RLS-në e përdoruesit
    const lang = s(p, 'lang', 'sq');
    const msgs = arr(p, 'messages').slice(-MAX_MSGS);
    let last = '';
    for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === 'user') {
            last = s(msgs[i], 'content', '');
            break;
        }
    }
    last = repairTranscript(last || s(p, 'text', '')).slice(0, 900);
    const chars = msgs.reduce((a, m) => a + s(m, 'content', '').length, 0);
    if (!last)
        return new Response(JSON.stringify({ error: 'pyetja bosh' }), { status: 400, headers: H });
    if (chars > MAX_CHARS) {
        return new Response(JSON.stringify({ error: 'biseda kalon ' + MAX_CHARS + ' karkë — mbyll dhe hap sesion tjetër' }), { status: 413, headers: H });
    }
    const companyId = s(p, 'company_id', '');
    const wantExec = (req.headers.get('x-nina-exec') || '') === '1';
    const cfg = llmCfg();
    const today = /^20\d\d-\d\d-\d\d$/.test(String(p.today || '')) ? String(p.today) : new Date().toISOString().slice(0, 10);
    const intent = detectIntent(last);
    let say = '';
    let sql = '';
    let data = null;
    let local = null;
    let action = null;
    let via = 'lokal';
    // 1) kur ka model: plan i parë (mode/intent/sql/say)
    if (cfg) {
        const js = await llmChat(SYS_PLAN(today), [{ role: 'user', content: JSON.stringify({ q: last, company_id: companyId }) }], cfg, true, 420);
        if (!js.startsWith('ERR')) {
            try {
                const o = JSON.parse(js.replace(/^[\s\S]*?(\{[\s\S]*\})[\s\S]*$/, '$1'));
                const md = s(o, 'mode', 'answer');
                say = s(o, 'say', '');
                sql = md === 'sql' ? s(o, 'sql', '') : '';
                const it = s(o, 'intent', '') || (intent ? intent.id : '');
                if (md === 'action' || (intent && it && !say)) {
                    const known = INTENTS.find((x) => x.id === it);
                    action = { intent: it || 'i panjohur', needs: known ? known.needs : 'parametra', route: known ? known.route : '', auto: false };
                    if (!say && known)
                        say = known.help;
                }
                via = 'model';
            }
            catch {
                via = 'model:i pa plan';
            }
        }
        else {
            via = 'model:' + js.slice(0, 60);
        }
    }
    // 1.5) përshëndetje/identitet/ndihmë — pa model, pa SQL, pa rrjet
    if (!say && !intent) {
        const st = smallTalk(last);
        if (st) {
            say = st;
            via = 'lokal:small-talk';
        }
    }
    // 2) katalogu i ndihmës (edhe pa model) → udhëzim, jo veprim.
    //    U VËNË PAS hapit 3 që nga ky ridotim: «sa kushton farë domate» e ka edhe
    //    udhëzimin (katalog) edhe të dhënën (27 rreshta çmimesh) — dhe të dhëna fiton.
    //    Udhëzimi mbetet rrjedha e fundit: pyetje si «mbyll arkën nesër» s'kanë plan,
    //    por kanë tekst të mirë në katalog.
    /* Pyetje MATËSE: kërkon numër, jo udhëzim. Parregullsia e rendit (plani lokal para
       katalogut) vlen vetëm për këto — përndryshe «si e mbyll arkën mbrëma» do merte
       ç'kthen SELECT-i (p.sh. xeha e ditës) në vend të udhëzimit që kërkon klienti.
       Fjalët e para të pyetjes, pa diakritike të nevojshme: 'sa', 'cilat', 'gjendja',
       'top', 'xeha', 'vlera', 'numri', 'kimë'. Pjesa dytë kap trajtat e mesit
       («sa para ka në arkë», «a e dimë sa…») — «mbrëma»/«mbeta» s'gjabohen se kufijtë
       e fjalës kërkohen me \b. */
    function isMeasureAsk(q) {
        const t = String(q || '').toLowerCase().trim();
        return /^(sa|sat|cila|cili|cilat|cilin|gjendja|gjendjem|top|lista|listat|xeha|xeh|mbshtjellja|vlera|numri|numrat|shifra|shifrat|fitimi|marzhi|kontr|faturen|faturat|artikujt|artikujt|kush\ska|s'ka)\b/.test(t)
            || /\b(sa|vlera|totali|gjendja|numri|më\s+e\s+vonuara|sa\s+ka|kushton|kushtojn\s?t\b|ish\s?t)\b/.test(t);
    }
    // 3) pa model: pyetjet që plani lokal i assistant-sql i mbulon
    if (!say && !cfg) {
        {
            // pyetja dërgohet siç është: planin e zgjedh `assistant-sql` (rrënjë + muaj + top-N),
            // që të mos mbahen dy lista pyetjesh të mbështetura (një te porta, tjetër te truri)
            const q = intent ? intent.id : 'pyetje-e-lirshme';
            /* kur klienti kërkon numër (ose kur katalogu nuk ka asgjë për të thënë), e dhëna
               e planit lokal i paraprihet udhëzimit; përndryshe udhëzimi është përgjigja */
            const preferData = isMeasureAsk(last) || !(intent && intent.help);
            local = await localAnswer(url, key, last, companyId, today);
            const told = local && Array.isArray(local.rows) ? narrate(local.rows) : '';
            if (preferData && local && typeof local.say === 'string' && local.say) {
                say = local.say;
                via = 'lokal:' + q;
            }
            else if (preferData && told) {
                /* pa model gjuhe: `assistant-sql` kthen rreshtat por jo fjalinë — rrëfimin e bëjmë
                   këtu. `narrate()` e thotë vetë sa rreshta janë, prandaj numri s'thet dy herë. */
                const n = num(local && local.count);
                say = /gjithsej/i.test(told) ? told : told + (n > 3 ? ' Gjithsej ' + n + ' rreshta.' : '');
                via = 'lokal+rrëfim:' + q;
            }
            else if (local && local.error) {
                say = 'Nuk arrita te baza: ' + String(local.error).slice(0, 90);
                via = 'lokal:gabim';
            }
            else if (preferData && local && local.why && num(local.count) === 0) {
                say = zeroRowsSay(local);
                via = 'lokal:0-rreshta';
            }
            else if (!(intent && intent.help)) {
                const caps = Array.isArray(local && local.plans) ? local.plans : [];
                const di = caps.map((x) => s(x, 'why', '')).filter(Boolean).slice(0, 4).join(' · ');
                say = 'Pa model gjuhe kjo pyetje mbetet jashtë njohurive të mia. Ma thuaj me një nga këto: '
                    + '«sa fatura kam këtë muaj», «gjendja e stokut», «kush ka vonesa pagese», «xeha sot», '
                    + '«top 10 artikuj» — dhe për TVSH me emrin e muajit: «tvsh qershor».'
                    + (di ? ' Di gjithashtu: ' + di + '.' : '');
                via = 'lokal:pa plan';
            }
        }
    }
    if (!say && intent && intent.help) {
        say = intent.help;
        action = { intent: intent.id, needs: intent.needs, route: intent.route, auto: false };
        via = 'katalog';
    }
    // 4) SQL i gjeneruar nga modeli → assistant-sql (nën RLS) → rrëfim
    if (cfg && sql && /^\s*(with|select)\b/i.test(sql)) {
        const r = await runSql(url, key, sql, companyId, last);
        data = r;
        via = 'model+sql';
        if (r.ok) {
            const rows = r.rows || [];
            /* ## 73 — refrenta e portës: SELECT-i i modelit që kthehet bosh ose vetëm me
               zero agregati është provë e varfër (shpesh datë e keq muaji, e matur
               2026-11-30 me çelës: «sa fatura këtë muaj» → filtr dhjetori → 0 → «është
               zero»). Pyetet porta; nëse ka rreshta, flet ajo; nëse jo, e thotë hapur. */
            const thin = !rows.length || emptyAgg(rows) || zeroAgg(rows);
            if (thin) {
                const loc = local || (await localAnswer(url, key, last, companyId, today));
                const rowsL = loc && Array.isArray(loc.rows) ? loc.rows : [];
                if (rowsL.length && !emptyAgg(rowsL) && !zeroAgg(rowsL)) {
                    say = narrate(rowsL, (s(loc, 'why', '') || s(loc, 'plan', '')) || 'përgjigja nga porta');
                    via = 'model+sql:portë-refrent';
                    data = { ok: true, rows: rowsL, count: num(loc && loc.count) };
                    local = loc;
                }
                else if (loc && loc.why) {
                    say = zeroRowsSay(loc);
                    via = 'model+sql:pa-tehena';
                    local = loc;
                }
                else {
                    say = 'Asgjë s\'u regjistrua për këtë kërkesë — s\'ka rreshta as në planin e portës.';
                    via = 'model+sql:bosh';
                }
            }
            else {
                const told = narrate(rows, local ? (s(local, 'why', '') || s(local, 'plan', '')) : 'përgjigja nga baza');
                const fr = await llmChat(SYS_TALK(lang), [{ role: 'user', content: 'Pyetja: ' + last + '\nPërgjigja e bazës: ' + told }], cfg, false, 200);
                say = !fr.startsWith('ERR') && fr.trim() ? fr.trim() : told;
            }
        }
        else {
            /* SELECT-i i modelit u refuzua nga `validate()` ose dështoi te Postgres →
               hiqet nga qafa: pyetja dërgohet te porta (`assistant-sql`), që planifikon me
               rregullat e veta nën të njëjtin rrip. Rruga me çelësa s'duhet të jetë kurrë
               më e dobët se rruga pa to (e njëjta që funksiononte dje). */
            local = await localAnswer(url, key, last, companyId, today);
            const told = local ? s(local, 'say', '') : '';
            const rowsL = local && Array.isArray(local.rows) ? local.rows : [];
            if (told) {
                say = told;
                via = 'model:sql-i-refuzuar+porta';
            }
            else if (rowsL.length && !emptyAgg(rowsL)) {
                /* `assistant-sql` i kthen rreshtat pa fjali (fjalën e bën porta vetëm kur s'ka
                   plan) → rrëfimi bëhet këtu, si te hapi 3, që numrat të mos mbeten pa zë. */
                say = narrate(rowsL, local ? (s(local, 'why', '') || 'përgjigja nga porta') : 'përgjigja nga porta');
                via = 'model:sql-i-refuzuar+rrëfim';
            }
            else if (local && local.why && (num(local.count) === 0 || emptyAgg(rowsL))) {
                /* porta e ka planin, por të dhënat s'janë regjistruar këtu (0 rreshta OSE
                   një agregat bosh) — e njëjta fjali
                   si te hapi 3, që klienti të mos dëgjojë «ma përsërit me fjalë të tjera»
                   kur gabimi është te baza, jo te pyetja. */
                say = zeroRowsSay(local);
                via = 'model:sql-i-refuzuar:pa-tehena';
            }
            else {
                say = 'Plani i modelit u refuzua: ' + String(r.error).slice(0, 90) + '. Ma përsërit me fjalë të thjeshta.';
                via = 'model:sql-i-refuzuar:pa-plan';
            }
        }
    }
    // 4.5) kur pyetja kërkon NUMRA, e dhëna i paraprihet bisedës: modeli herë thotë
    //      «nuk ka tabelë …» (madje emëron tabelat) ndërsa porta ka plan të matur me
    //      rreshta. E matur 2026-11-26 me çelës real: «fitimi sipas aktiviteteve» kishte
    //      26 rreshta që klienti s'i dëgjoi. Kosto: ~1 thirrje brenda projektit (mature
    //      250 ms) — dhe vetëm kur hapi 4 s'koi me SELECT-in e modelit.
    if (cfg && !data && isMeasureAsk(last)) {
        local = await localAnswer(url, key, last, companyId, today);
        const rowsL = local && Array.isArray(local.rows) ? local.rows : [];
        const told = rowsL.length && !emptyAgg(rowsL)
            ? narrate(rowsL, local ? (s(local, 'why', '') || 'përgjigja nga porta') : 'përgjigja nga porta') : '';
        if (told) {
            say = told;
            via = 'model+portë:rrëfim';
            data = { ok: true, rows: rowsL, count: num(local && local.count) };
        }
        else if (local && typeof local.say === 'string' && local.say) {
            say = s(local, 'say', '');
            via = 'model+portë';
        }
        else if (local && local.why && (num(local.count) === 0 || emptyAgg(rowsL))) {
            say = zeroRowsSay(local);
            via = 'model+portë:pa-tehena';
        }
    }
    // Propozim, jo urdhër (si te Diella): kur pyetja u përgjigj me të dhëna ose me
    // udhëzim, dera i përmet klientit të ofrojë pamjen përkatëse — lëvizja bëhet vetëm
    // me «shko» me zë. Prej ## 71e JASHTË hapit 3: me model të ndezur rrjedha s'kalon
    // aty, dhe pa këtë propozimi humbte (e matur: 6 pyetje katalogu → action=null).
    // `route` OSE `needs`: dy pyetjet e derës (auth.reset, auth.signup) s'kanë pamje për
    // të hapësh — udhëzimi mjafton, dhe klienti e ka të dobishëm të dijë se ç'i duhet.
    if (!action && say && intent && (intent.route || intent.needs)
        && via !== 'lokal:pa plan' && via !== 'lokal:gabim') {
        action = { intent: intent.id, needs: '—', route: intent.route, auto: false };
    }
    else if (!action && say && local && s(local, 'why', '') && (data || via.indexOf('rrëfim') >= 0 || via.indexOf('pa-tehena') >= 0)) {
        /* ## 74: edhe përgjigjet e planit (jo vetëm katalogut) e kanë pamjen —
           propozim i njëjtë: «shko» e bën urdhër, klikimi mbeti zgjedhje. */
        const rt = planRoute(s(local, 'why', ''));
        if (rt)
            action = { intent: 'plan:' + prettyWhy(s(local, 'why', ''), false).slice(0, 46), needs: '—', route: rt, auto: false };
    }
    if (!say) {
        say = cfg
            ? 'S\'u gjegj dot — ma përsërit shkurt.'
            : 'Këtë s\'e përgjigja dot pa model gjuhe. Më pyet për TVSH, stok, xehë, fatura të papaguara, '
                + 'fitim sipas aktiviteteve, audit, prodhim, klientë, BYR, fushata ose çmime.';
        via = via === 'lokal' ? 'lokal:pa përgjigje' : via;
    }
    say = scrubTables(String(say).replace(/\s+/g, ' ').trim().slice(0, 900));
    // kur klienti e kërkon dhe veprimi ka parametra të mjaftueshëm: udhëzimi përcillet,
    // por ekzekutimi bëhet nga faqja (me audit) — ky funksion s'shkruan.
    if (action && wantExec)
        action = { ...action, armed: true };
    return new Response(JSON.stringify({
        ok: true,
        say,
        lang,
        uid: uid ? uid.slice(0, 8) + '…' : null,
        intent: action ? action.intent : null,
        action,
        meta: {
            via,
            model: cfg ? cfg.model : null,
            fallback: cfg ? null : 'LLM_API_KEY/LLM_API_URL s\'janë të konfiguruar → përgjigjet nga plani lokal (kufizimi i matur në 59d)',
            rows: data && data.ok ? data.rows.length : local && typeof local.count === 'number' ? local.count : 0,
            chars,
            turns: msgs.length,
            today,
        },
    }), { headers: H });
}
Deno.serve(handle);
