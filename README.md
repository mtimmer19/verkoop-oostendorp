# Verkoop Oostendorp

Een app voor de verkoopafdeling van Oostendorp Ommen met de voorraad, de poetslijst en de uitdeuklijst. Hij werkt los van Claude, in de browser en als app op je telefoon of computer. Collega's loggen in met hun werkmail en een eigen wachtwoord.

De app bestaat uit drie onderdelen, allemaal gratis:

| Onderdeel | Waar | Wat het doet |
|---|---|---|
| **Database** | Supabase | Bewaart de auto's, de lijsten en het team, en regelt het inloggen. Wijzigingen zie je meteen bij collega's. |
| **Website / app** | GitHub Pages | De app zelf. |
| **Automatische sync** | GitHub Actions | Leest ma t/m za 4× per dag de occasions en Exclusive-auto's op oostendorpommen.nl en werkt de voorraad bij. |

Reken op ongeveer 30 minuten voor de installatie. Doe de stappen in deze volgorde.

---

## Stap 1 · Supabase-project aanmaken

1. Ga naar **supabase.com** en maak een gratis account aan (klik op *Start your project*).
2. Klik op **New project**.
   - Name: `verkoop-oostendorp`
   - Database Password: kies een sterk wachtwoord en bewaar het goed. Je hebt het voor de app niet nodig.
   - Region: **Central EU (Frankfurt)**
3. Wacht tot het project klaar is (ongeveer 1 minuut).

## Stap 2 · Database inrichten

1. Open in Supabase links **SQL Editor** en klik op **New query**.
2. Open het bestand `supabase/schema.sql` uit deze map en kopieer de hele inhoud in het venster.
3. Vervang op de **laatste regel** `jouw.naam@oostendorpommen.nl` door je eigen e-mailadres.
4. Klik op **Run**. Onderaan moet *Success* verschijnen.

## Stap 3 · Bevestigingsmail uitzetten

De app werkt met een e-mailadres en een eigen wachtwoord. Supabase hoeft dus geen mails te sturen. Zet daarom de bevestigingsmail uit:

1. Ga in Supabase links naar **Authentication** (het poppetje).
2. Klik op **Sign In / Providers**. In oudere versies heet dit *Providers*.
3. Klik op **Email** en zet **Confirm email** uit.
4. Klik op **Save**.

Je hebt geen Brevo en geen eigen mailserver nodig. Heb je die al half ingesteld, dan kun je dat zo laten of uitzetten; voor de app maakt het niet uit.

## Stap 4 · Sleutels opzoeken

Ga in Supabase naar **Project Settings → API** (of *Data API / API Keys*). Je hebt drie dingen nodig:

- **Project URL**, bijvoorbeeld `https://abcdefgh.supabase.co`
- **anon public** key: die zet je in de app.
- **service_role** key: die gaat alleen naar GitHub (stap 7). Deze sleutel is geheim. Zet hem nooit in `config.js` en deel hem met niemand.

Open nu `config.js` in een teksteditor (Teksteditor op de Mac, Kladblok op Windows). Vul de Project URL en de anon key in tussen de aanhalingstekens en sla het bestand op.

## Stap 5 · GitHub-repository maken en bestanden uploaden

1. Maak een gratis account aan op **github.com**.
2. Klik rechtsboven op **+ → New repository**.
   - Repository name: `verkoop-oostendorp`
   - Kies **Public**. GitHub Pages is alleen gratis voor openbare repositories. In de bestanden staat niets geheims, want de gegevens staan in Supabase en zijn beveiligd.
   - Klik op **Create repository**.
3. Klik op **uploading an existing file**. Sleep alles uit deze map erin: `index.html`, `app.js`, `config.js`, `sw.js`, `manifest.webmanifest`, `README.md` en de mappen `icons`, `sync` en `supabase`.
   Upload geen map `node_modules` als die er staat.
4. Klik op **Commit changes**.
5. **Het sync-bestand apart toevoegen.** Mappen die met een punt beginnen worden vaak niet meegesleept.
   - Klik op **Add file → Create new file**.
   - Typ als naam precies: `.github/workflows/sync.yml`
   - Plak de inhoud van het bestand `.github/workflows/sync.yml` uit deze map.
     Op de Mac zie je die map met **Cmd + Shift + punt** in Finder. Je kunt het bestand ook openen via de map `.github`.
   - Klik op **Commit changes**.

## Stap 6 · Website aanzetten (GitHub Pages)

1. Ga in je repository naar **Settings → Pages**.
2. Kies bij *Source* **Deploy from a branch**, bij *Branch* **main** en map **/ (root)**, en klik op **Save**.
3. Na 1 à 2 minuten staat bovenaan je adres, bijvoorbeeld
   `https://jouwnaam.github.io/verkoop-oostendorp/`

## Stap 7 · Automatische sync instellen

1. Ga in GitHub naar **Settings → Secrets and variables → Actions → New repository secret**.
2. Maak er twee aan:
   - Name `SUPABASE_URL`, met als waarde de Project URL
   - Name `SUPABASE_SERVICE_KEY`, met als waarde de **service_role** key
3. Ga naar het tabblad **Actions**. Als GitHub vraagt om workflows aan te zetten, klik dan op *I understand… enable*.
4. Klik links op **Voorraad sync → Run workflow → Run workflow**.
5. Na ongeveer een halve minuut verschijnt er een groen vinkje. Klik erop: onder *Advertenties ophalen* staat bijvoorbeeld "Klaar: 25 te koop, 8 verkocht, 33 nieuw, 0 van de site verdwenen."

Vanaf nu loopt de sync vanzelf van maandag tot en met zaterdag rond 7:45, 10:45, 13:45 en 19:45. In de zomertijd is dat een uur later.

## Stap 8 · Inloggen en collega's toevoegen

1. Open je adres en klik op **Account aanmaken**. Gebruik het e-mailadres dat je in stap 2 op de laatste regel hebt gezet, en kies een wachtwoord van minstens 8 tekens.
2. Klik bovenin op **Team** en voeg het e-mailadres van elke collega toe.
3. Stuur je collega's het adres. Zij kiezen de eerste keer ook **Account aanmaken**, met hun eigen wachtwoord. Daarna blijven ze ingelogd.

Iemand die niet in het team staat, kan wel een account aanmaken maar ziet niets. De database laat alleen teamleden toe.

**Wachtwoord vergeten?** Ga in Supabase naar **Authentication → Users**, zoek de collega op, klik op de drie puntjes en kies **Delete user**. De collega maakt daarna opnieuw een account aan met hetzelfde e-mailadres. Alle lijsten en auto's blijven gewoon staan.

**Op je telefoon zetten als app**

- **iPhone:** open het adres in Safari, tik op de deelknop en kies **Zet op beginscherm**.
- **Android:** open het adres in Chrome, open het menu (⋮) en kies **App installeren**.
- **Computer (Chrome of Edge):** klik op het installatie-icoon in de adresbalk of op **Installeer app** in de app.

---

## Goed om te weten

- **Wat de sync doet:** hij leest de occasions en Exclusive-pagina's van oostendorpommen.nl, plus per auto de kleur, transmissie en het vermogen. Nieuwe auto's komen erbij en prijzen en km-standen worden bijgewerkt. Een auto met het label **Verkocht** blijft in de voorraad staan (met het label Verkocht, ook te kiezen voor poetser en restyler) zolang hij nog op de site staat; filter **Verkocht** toont alleen die auto's. Verdwijnt hij van de site, dan gaat hij naar "Offline / van de site". Een auto die helemaal van de site verdwijnt wordt **Offline**. Er wordt nooit iets verwijderd, en kentekens en notities die jullie zelf invullen blijven altijd staan. Vindt de sync niets, bijvoorbeeld omdat de website is omgebouwd, dan past hij niets aan en kleurt de run in GitHub rood.
- **Accu laden:** elke auto in voorraad toont wanneer de 12V-accu weer aan de lader moet (standaard elke 28 dagen, per auto aan te passen). Na het laden tik je op het accu-label → *Net opgeladen*. Filter *Accu laden* toont alles wat nu of binnen 5 dagen moet. Staat een auto aan de lader, tik dan in 12V op *Aan het laden*: na 4 uur meldt de app dat hij vol is en welke auto daarna aan de lader kan (of dat alles bij is). Daarna tik je op het groene vinkje. Auto's aan de druppellader (⋯ → *Aan de druppellader*) tellen niet af; haal je ze eraf, dan begint de teller vanaf die dag. Database: ook `accu_druppel` in `cars`.
- **Verhuur:** via ⋯ → *Markeer als verhuur* krijgt een auto het label Verhuur. Hij telt dan niet af voor de accu en staat in 12V onderaan met een wazige foto. Database: kolom `verhuur` in `cars`. Database: kolommen `accu_geladen`, `accu_dagen` en `accu_laden_sinds` in `cars`.
- **Auto openen:** tik op een auto (foto of naam) voor de uitgebreide pagina. Daar plan je de **aankomende service** (datum en wat er moet gebeuren), voeg je een **prijsopgave**, **historie** (PDF) en eigen **foto’s** toe, en zie je de status van 12V, hoogvolt, poetser en restyler. Bestanden staan in Supabase Storage (bucket `auto-bestanden`, alleen voor teamleden; max. 25 MB per bestand, foto’s worden verkleind). Database: tabel `bestanden` en kolommen `service_datum` en `service_notitie` in `cars`. Filter *Service gepland* toont alle auto’s met een service-datum.
- **Koopovereenkomst en offerte:** op de pagina van een auto, blok *Verkoop*. Gegevens van de auto komen van de site (model met pk's), datum deel 1 en de inruilauto komen via het kenteken van de open data van de RDW. De koopovereenkomst vult het Oostendorp-formulier (`sjablonen/koopovereenkomst.pdf`) in de browser in met pdf-lib; de offerte wordt in dezelfde huisstijl opgebouwd. Elk document wordt gedownload en bewaard bij de auto (soort *verkoop*). Optioneel komt de inruilauto als handmatige auto in de voorraad.
- **Gratis abonnementen:** Supabase Free kan een project pauzeren als het lang niet gebruikt wordt. Door de dagelijkse sync gebeurt dat in de praktijk niet. Als het toch gebeurt, klik je in Supabase op *Restore*.
- **Iets aanpassen in de app:** wijzig het bestand in GitHub (potloodje → *Commit changes*). Na een minuut staat de nieuwe versie online. Op telefoons verschijnt hij nadat de app opnieuw is geopend.
- **Eigen adres:** wil je later iets als `verkoop.oostendorpommen.nl`? Dat stel je in onder Settings → Pages → *Custom domain*, samen met degene die jullie domein beheert.
