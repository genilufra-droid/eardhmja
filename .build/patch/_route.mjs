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
        say: 'Përshëndetje! Unë jam Nina. Pyet për TVSH, fatura të papaguara, stok, kasa, prodhim, klientë, BYR, fushata ose audit — përgjigjet vijnë nga baza jote, dhe unë s’i shoh dokumentet e kompanive ku s’je anëtar.',
    },
    {
        k: ['kush je', 'cili je', 'cfare je', 'si te quaj', 'emri yt'],
        say: 'Jam Nina, asistentja zanore e AutoPilot. Dëgjoj me zë, përgjigjem me numra nga baza dhe të tregoj hapin në sistem; asnjë dokument nuk del nga aplikacioni për përgjigje.',
    },
    {
        k: ['faleminderit', 'nder', 'ta kisha'],
        say: 'Ju lutem. Nëse do diçka me numra, mjapton të thuash pyetjen.',
    },
    {
        k: ['cfare di', 'ndihme', 'si funksionon', 'per shembull', 'shembuj', 'ndihmat'],
        say: 'Di: TVSH mujore, vonesat e pageses, fitimi sipas aktiviteteve, gjendja e stokut, xeha e ditës, faturat e papaguara, artikujt më të shitur, anomalitë e çmimeve, gjurma e auditi, prodhimi në sera, fushatat e marketingut, dhe si të ftoj një punonjës. thuaj «tvsh qershor» ose «top 10 artikuj».',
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

export { detectIntent, smallTalk };
