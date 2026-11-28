# Email-et e Auth në shqip — gati për t'u ngjitur

Këto tekstet zëvendësojnë shshabllonet me parazgjedhje në anglisht. **Ndryshimi bëhet vetëm në panelin
e Supabase** (Auth → *Email Templates*): asnjë rresht kod në `index.html` nuk preket, prandaj
faqja dhe testet mbeten siç janë (594 pika).

## 0. Para se të fillosh

| Hap | Ku | Ç'bëhet |
| --- | --- | --- |
| 1 | Auth → **Providers → Email** | Vendos **SMTP** (`SMTP_HOST`, `SMTP_PORT` 587, `SMTP_USER`, `SMTP_PASS`, `SMTP_SENDER_NAME` = `AutoPilot`, `MAILER_ADMIN_EMAIL` = `noreply@autopilot.al`). Pa SMTP, email-et dërgohen vetëm te pronari i projektit (kufi 2/orë për dërgesë reale). |
| 2 | Auth → **URL Configuration** | `Site URL` = `https://genilufra-droid.github.io/eardhmja/` dhe `Redirect URLs` përfshijnë `https://genilufra-droid.github.io/eardhmja/**` (ridrejtimi i rikthimit shkoi te `#/rikthim`). |
| 3 | Auth → **Rate Limits** | `Email rate limit` = 2/orë (vlerë e matur në instancë) — tekstet më poshtë e përmendin afatin 1 orë, që përputhet me `mailer_otp_exp = 3600` / `jwt_exp = 3600`. |
| 4 | Auth → **Email Templates** | Për çdo shabllon: hap **Subject** dhe **Message body**, ngjit tekstin nga §§ 1–7, ruaj. Ndryshoret `{{ … }}` janë të panelit — mos i rishkruaj. |

Etiketat e panelit përputhen me parametrat e API-së kështu:

| Paneli (etiketa) | Subject | Body |
| --- | --- | --- |
| Invite User | `mailer_subjects_invitation` | `mailer_templates_invitation_content` |
| Confirm Signup | `mailer_subjects_confirmation` | `mailer_templates_confirmation_content` |
| Reset Password | `mailer_subjects_recovery` | `mailer_templates_recovery_content` |
| Magic Link | `mailer_subjects_magic_link` | `mailer_templates_magic_link_content` |
| Change Email Address (Current Email) | `mailer_subjects_email_change` | `mailer_templates_email_change_current_content` |
| Change Email Address (New Email) | `mailer_subjects_email_change` | `mailer_templates_email_change_new_content` |
| Reauthentication | `mailer_subjects_reauthentication` | `mailer_templates_reauthentication_content` |

> Shënim për `email_change`: një subjekt përdoret për të dyja dërgesat (adresën aktuale dhe atë të
> re), ndaj teksti është shkruar pa supozuar destinatarin.

## Kallëpi i përbashkët

Çdo shabllon mban të njëjtën strukturë (ngjyra e markës `#0f766e`, pa figura të jashtme — disa
klientë email bllokojnë URL-të e huaja):

```html
<body style="margin:0;padding:24px 12px;background:#f4f6f9;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e3e8ee;border-radius:14px;padding:28px">
    <p style="margin:0 0 18px;font-weight:700;letter-spacing:.12em;color:#0f766e;font-size:13px">Ⓐ AUTOPILOT</p>
    <!-- TRUPA -->
    <p style="margin:26px 0 0;font-size:12px;line-height:1.6;color:#66717f">
      Ky email u dërgua nga AutoPilot për llogarinë <b>{{ .Email }}</b>.<br>
      Nëse s'e kërkove ti, mund ta shpërflesh pa asnjë veprim.
    </p>
  </div>
</body>
```

---

## 1. Ftesa për t'u bashkuar (Invite User)

**Subject**

```
Ftesë për t'u bashkuar me AutoPilot
```

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Të forcojmë ekipin</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#3b4653">
  Ti je ftuar të punosh në <b>AutoPilot</b> — faturat, TVSH-ja, stoku dhe marketingu në një vend.
</p>
<p style="margin:0 0 6px;font-size:14px;line-height:1.7;color:#3b4653">
  Kliko butonin më poshtë për të vendosur fjalëkalimin. Lidhja vlen <b>1 orë</b>.
</p>
<a href="{{ .ConfirmationURL }}"
   style="display:inline-block;margin:14px 0 4px;padding:12px 22px;background:#0f766e;color:#fff;
          border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Prano ftesën</a>
<p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Nëse butoni s'punon, kopjoje këtë adresë te shfletuesi:<br>
  <span style="word-break:break-all">{{ .ConfirmationURL }}</span>
</p>
```

## 2. Verifikimi i adresës (Confirm Signup)

**Subject**

```
Verifiko adresën tënde të email-it
```

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Një hap mbetet</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#3b4653">
  Për të aktivizuar llogarinë tënde në <b>AutoPilot</b>, kliko butonin më poshtë. Lidhja vlen
  <b>1 orë</b>.
</p>
<a href="{{ .ConfirmationURL }}"
   style="display:inline-block;margin:6px 0 4px;padding:12px 22px;background:#0f766e;color:#fff;
          border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Verifiko email-in</a>
<p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Pas verifikimit hyn tek <b>Hyr në llogarinë e punës</b>. Adresa:<br>
  <span style="word-break:break-all">{{ .ConfirmationURL }}</span>
</p>
```

## 3. Rivendosja e fjalëkalimit (Reset Password)

**Subject**

```
Cakto fjalëkalimin e ri për llogarinë tënde
```

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Fjalëkalim i ri</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#3b4653">
  Mund të caktoni fjalëkalimin e ri për llogarinë tuaj të punës në <b>AutoPilot</b>. Lidhja vlen
  <b>1 orë</b> dhe përdoret vetëm një herë.
</p>
<a href="{{ .ConfirmationURL }}"
   style="display:inline-block;margin:6px 0 4px;padding:12px 22px;background:#0f766e;color:#fff;
          border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Cakto fjalëkalimin</a>
<p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Nëse butoni s'punon, kopjoje këtë adresë te shfletuesi:<br>
  <span style="word-break:break-all">{{ .ConfirmationURL }}</span>
</p>
<p style="margin:10px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Nëse s'e kërkove ndryshimin, <b>shpërfille këtë email</b> — fjalëkalimi yt i tanishëm nuk
  ndryshon.
</p>
```

## 4. Hyrja pa fjalëkalim (Magic Link)

**Subject**

```
Lidhja jote e hyrjes në AutoPilot
```

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Hyr menjëherë</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#3b4653">
  Kjo lidhje të fut direkt në <b>AutoPilot</b>. Vlen <b>1 orë</b> dhe punon një herë të vetme.
</p>
<a href="{{ .ConfirmationURL }}"
   style="display:inline-block;margin:6px 0 4px;padding:12px 22px;background:#0f766e;color:#fff;
          border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Hyr në AutoPilot</a>
<p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Adresa e lidhjes:<br><span style="word-break:break-all">{{ .ConfirmationURL }}</span>
</p>
```

## 5. Ndryshimi i adresës — te email-i aktuale (Change Email Address · Current)

**Subject** *(e përbashkët me §§ 6)*

```
Konfirmo ndryshimin e adresës së email-it
```

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Ndryshim adrese</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#3b4653">
  dikush ka kërkuar që llogaria jote në <b>AutoPilot</b> të kalohet te një adresë tjetër email-i.
  Për të pohuar, kliko butonin. Lidhja vlen <b>1 orë</b>.
</p>
<a href="{{ .ConfirmationURL }}"
   style="display:inline-block;margin:6px 0 4px;padding:12px 22px;background:#0f766e;color:#fff;
          border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Pohoj ndryshimin</a>
<p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Nëse s'e kërkove, <b>mos kliko asgjë</b> — adresa jote mbetet siç është.
</p>
```

## 6. Ndryshimi i adresës — te email-i e re (Change Email Address · New)

**Subject**: si te §§ 5 (`mailer_subjects_email_change`)

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Pothuaj gati</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#3b4653">
  Për të mbyllur kalimin e llogarisë <b>AutoPilot</b> te kjo adresë, kliko butonin. Lidhja vlen
  <b>1 orë</b>.
</p>
<a href="{{ .ConfirmationURL }}"
   style="display:inline-block;margin:6px 0 4px;padding:12px 22px;background:#0f766e;color:#fff;
          border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Verifiko adresën e re</a>
<p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#66717f">
  Nëse s'e kërkove, anashaloje këtë email: adresa e re nuk aktivizohet.
</p>
```

## 7. Rivërtifikimi (Reauthentication)

**Subject**

```
Kodi yt i verifikimit për AutoPilot
```

**Message body**

```html
<h1 style="margin:0 0 10px;font-size:22px;color:#141a22">Kodi i verifikimit</h1>
<p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#3b4653">
  Për të vazhduar, shkruaj këtë kod te dera e AutoPilot. Vlen <b>1 orë</b>.
</p>
<p style="margin:0 0 14px;font-size:32px;letter-spacing:8px;font-weight:700;color:#0f766e;
   background:#f4f6f9;border:1px solid #e3e8ee;border-radius:10px;padding:14px 18px;text-align:center">
  {{ .Token }}
</p>
<p style="margin:0;font-size:12px;line-height:1.7;color:#66717f">
  Asnjëherë mos e ndaj këtë kod me dikë tjetër.
</p>
```

---

## Si të kontrollosh pas ruajtjes

1. **Parashikim në panel**: Auth → *Email Templates* → butoni **Preview** për ç'do shabllon;
   kontrollo që `{{ .ConfirmationURL }}`/`{{ .Token }}` zëvendësohen (nëse shfaqen si tekstit të
   gjatë, formati `Subject` mban ndryshore jo të njohura).
2. **Test i rrjedhës reale** (pa zbuluar ekzistencën):

   ```bash
   URL='https://uqwcccvhihwzegntoikj.supabase.co'
   # email ekzistues dhe jo-ekzistues → të dyja duhet të kthejnë 200 me trup bosh
   curl -s -o /dev/null -w '%{http_code}\n' -X POST "$URL/auth/v1/recover" \
     -H 'Content-Type: application/json' -H "apikey: $ANON" -H "Authorization: Bearer $ANON" \
     -d '{"email":"menaxhere@autopilot.al","redirect_to":"https://genilufra-droid.github.io/eardhmja/#/rikthim"}'
   curl -s -o /dev/null -w '%{http_code}\n' -X POST "$URL/auth/v1/recover" -H 'Content-Type: application/json' \
     -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -d '{"email":"silla@invecioz.al"}'
   ```

   `ANON` = `ANON_KEY` nga `./autopilot.supabase.json` (çelësi publik `publishable`, jo `service_role`).
3. Përmbajtja e email-it që mbërrin: titullin „Cakto fjalëkalimin e ri për llogarinë tënde‟,
   butoni „Cakto fjalëkalimin‟, afati „vlen 1 orë‟, dhe rreshti „nëse s'e kërkove… shpërfille‟ —
   të njëjtat frazë që ka faqja pas klikimit të **Harrova fjalëkalimin?**, që përdoruesi të mos
   shohë dy versione të ndryshme të së njëjtës mesazhe.

## Zëvendësim me API (opsionale, pa ndërhyrë në panel)

```bash
# kërkon SUPABASE_ACCESS_TOKEN (personal, me të drejta për projektin) — mos e ruaj në depo
REF=uqwcccvhihwzegntoikj
curl -s -X PATCH "https://api.supabase.com/v1/projects/$REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H 'Content-Type: application/json' \
  -d '{"mailer_subjects_recovery":"Cakto fjalëkalimin e ri për llogarinë tënde"}'
```

Për trupat, dërgo `mailer_templates_recovery_content` me HTML-në e §§ 3 (JSON e koduar, një
rresht). Pas PATCH, `GET …/config/auth | jq '.mailer_subjects_recovery'` duhet të tregojë
subjektin e ri; faqja e publikuar s'ndikon aspak.
