# Trafexa · Lanseringskontroll 29 december 2026

**RÖD för bred lansering.** Den lokala kedjan från kundansökan till ett aktiverat konto fungerar. Även lösenordsbyte och hämtning ur ett återställt arkiv är verifierade lokalt. Det saknas mottagare och externa testmiljöer för flera affärskritiska moment. Inga skarpa utskick, publiceringar, banktransaktioner eller förändringar av kunddata har gjorts.

[Beslut och 33 flödesområden](RATTNINGSLOGG.md) · [Plan](RATTNINGSPLAN.md) · [Kontroll av äldre uppgifter](KONTROLL_BEFINTLIGA_UPPGIFTER.md)

## Resultat mot checklistan

| Steg | Status | Vad som återstår |
|---|---|---|
| 1 · Verksamhetsregler | D1–D5 godkända av beställaren | Utse ansvariga för finansinkorg och annonsborttagning. Beställaren har bekräftat att rollerna ännu saknar mottagare. |
| 2 · Supabase och återställning | Godkänt lokalt | Upprepa på avsedd driftlik testvärd och verifiera separat återläsning av en godkänd driftbackup när den finns. |
| 3 · Konto och dokument | Godkänt i testmiljön med lokal inkorg | Riktig leverans och studs hos mottagare, installerad Auth-mall i vald miljö, två fysiska enheter, skärmläsare och fysisk utskrift. |
| 4 · Finans och ekonomi | Lokala belopp, kvitton och filer godkända | Partnerkvitto, faktisk betalningsavstämning och vald ekonomimottagares importkrav. CSV-filen är avsedd för avstämning. |
| 5 · Annonskanaler | Lokala prov med simulerade kanalsvar godkända | Testgrupp, handlarbindning, externt publiceringskvitto, avgift och verifierat borttagande per kanal. |
| 6 · Slutkontroll | 33 flöden redovisas med avgränsningar i loggen | Kontroll på godkänd datakopia och slutprov i den version och miljö som ska publiceras. |

## Uppföljning med testhandlaren

Det första provet omfattade ansökan, godkännande, aktivering, lager, direktavtal, gästsignering, arkivering, delbetalningar och leverans. Ett separat finansärende hanterades i den interna inkorgen. Två problem upptäcktes och rättades efter provet.

- Arkiveringen krävde en tillfällig HTTPS-adress även i den lokala Supabase-miljön. Nu stöds [den lokala CLI-adressen](LOCAL_SETUP.md) för avtal och offerter. Externa adresser kräver fortfarande HTTPS.
- Handlaren hänvisades till betalning medan originalet låg fyra nivåer ned i avtalshistoriken. Ägare och administratörer kan nu öppna originalarkivet direkt i det färdigsignerade Trafexa-avtalet. Affären visar också vem som kan arkivera och var bilen reserveras inför leverans.

Vid omprovet i Chromium registrerades en ny bil på mobilen. Handlaren godkände direktavtalet och kunden signerade på mobilen. Via den vanliga lokala HTTP-adressen gick det att arkivera originalet, kontrollera filerna och hämta en PDF som var identisk med kundens samtliga 15 863 byte. Två manuella testposter på 10 000,50 kr och 178 999,50 kr gav 189 000 kr. Efter en separat reservation och bekräftad leverans visade databasen två underskrifter, två betalningar, ett leveranskvitto, en avslutad affär och en såld bil. All e-post stannade i Mailpit.

De 12 nya migreringarna i underlaget från `4e2baec` ingick i den lokala databasen. Kontrollera migrationshistorik, befintliga uppgifter och återställningsmöjlighet i målmiljön före utrullning. Samordna databasändringarna med applikationsversionen. Omprovet omfattade ingen ändring av driftdata.

## Ursprunglig provad version och miljö

Trafexa Auto, gren `work`, lokal arbetskopia baserad på `3657a8d`. Proven kördes cirka 13.54–14.14 UTC den 29 december 2026. Ingen fjärrversion publicerades. Node 24, npm med låsfil, Next.js 16.4.3, Chromium, Supabase CLI 3.2.0, PostgreSQL 17.12, lokala Auth, PostgREST, Storage, Mailpit och pg_cron. Syntetiska handlare, kunder, ägare, ekonomi, läsroll och plattformsadministratör. Inga riktiga mottagare användes.

Kontrollsumma för 171 ändrade eller nya filer i program, tester, skript, SQL, tillgångar, Next-konfiguration och paketfiler, exklusive dokumentation, är `ee6c0e86b540a16f2fca7115bf1d2c1b1eccad1662433be0640bde5bd498c823`. Beräknad före incheckning med följande kommando.

```sh
git ls-files --modified --others --exclude-standard -z -- src tests assets supabase scripts next.config.ts package.json package-lock.json | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum
```

## Tekniska kontroller

- **Ren databas.** `npm run local:start` läste in 230 av 230 migreringar, till och med `20261118130004`. Projektets diskgränser var aktiva. För att få plats med Docker vfs packades de officiella PostgreSQL- och Storage-avbildningarnas filsystem om till ett lager vardera med bibehållen startkonfiguration. De lokala hälsokontrollerna körde sina ordinarie anrop mot loopback utan att gå via den externa proxyn. Inga kontroller stängdes av.
- **L1 · Testadministratör.** Första `local:bootstrap` nekades av kravet på en godkänd inbjudan. En isolerad [testimport](../scripts/local-auth-fixture.mjs) skapar nu den första användaren och identiteten atomiskt i den namngivna lokala databasen. Inga ändringar i registreringsreglerna. Omkörning med befintligt konto gick också igenom.
- **Driftberoenden.** `npm run local:verify` bekräftade Auth, fem nödvändiga databasfunktioner, fyra privata lagringsutrymmen och aktivt reservationsjobb varje minut. Även frågorna i `supabase/verification/runtime-contracts.sql` passerade på den återlästa instansen.
- **L2 · Genererade typer.** Första `db:types:check` visade skillnad mot den äldre fristående genereringen. CLI 3.2.0 levererar bland annat relationsmarkörer och utelämnar den äldre PostgREST-markören. Genereringen använder nu låst formatering och bevarar den granskade anpassningen för RPC-parametrar. Efter `npm run db:types` passerade `npm run db:types:check` både före och efter återläsning. Katalogprovet verifierade att typerna omfattar de autentiserade funktionerna.
- **Regression.** 92 av 92 riktade tester godkända utan överhoppade fall. De omfattar bland annat återställning, inbjudan, kontovyer, mejlmallar, navigering, tillgänglighetsfel och databaskatalogen. En ny kopia klarade även `npm ci --ignore-scripts`, `npm run test:matrix`, `npm run typecheck` och `npm run build`. Samtliga 171 kontrollerade filer stämde med arbetskopian. Testmatrisen listar testfiler och kör dem inte. Föregående omgångs 2 600 ordinarie, 455 databas- och 200 PostgreSQL-prov gäller den tidigare arbetskopian. De räknas inte som en ny helkörning.

## Konton och arkiv

**P0 · Ansökan och aktivering.** Mobilvy → webbansökan → HTTP 201 → plattformsadministratör granskar i datorvy → ett välkomstmejl i Mailpit → aktivering på mobil → exakt ett bekräftat och godkänt konto → inloggning och företagsstart. Applikationens transport till Resend ersattes i testprocessen med en lokal mottagare som endast accepterade den syntetiska adressen. Resend rapporterade verifierad sändardomän för trafexa.com. Ingen extern leverans kan härledas ur den statusen.

**P0 · L3 · Lösenordsbyte.** Standardmallen fungerade i samma webbläsare med återkomst till Mina avtal. Trafexas svenska mall använder en direkt återställningslänk. Den riktiga Auth-tjänsten gav en kod med prefixet `pkce_` och 56 hextecken. Den gamla formatkontrollen visade fel formulär. [Rättningen](../src/lib/auth/password-recovery-token.ts) bevarar prefixet genom formuläret fram till Auths ordinarie verifiering. [Två nya regressionsfall](../tests/password-recovery-cross-device.test.mjs) täcker den giltiga formen och felaktiga format.

För provet med svensk mall användes en extra lokal Auth-process med samma återlästa databas. Standardprocessen fick inte fram mallen genom den interna proxyn. Den extra processen hämtade mallen direkt från den interna lokala mallservern. Endast appadressen i testmallen byttes till localhost. Ett återställningsmejl nådde Mailpit. En andra, separat webbläsarsession öppnade länken, valde nytt lösenord och loggade in. Den svenska mallen för inte över dokumentdestinationen mellan enheterna enligt [mejlbeskrivningen](AUTH_EMAIL_SETUP.md). Mina avtal valdes uttryckligen vid den nya inloggningen.

**P0 · Arkiv efter återläsning.** [Arkivprovet](verification/lokal-arkivkontroll.mjs) använde fyra riktiga lokala Auth-inloggningar, två avtalstyper, båda parters underskrifter via verksamhetens databasfunktioner och två privata Storage-utrymmen. Tre PDF-filer och två JSON-bevis återlästes byte för byte. Ägare, kund och ekonomi kunde läsa det arkiverade inbyggda avtalet. Läsrollen och därefter avstängd ekonomi nekades. Uppladdade avtal hämtades via serverns läsfunktion.

Därefter stoppades originalinstansen. Båda volymerna kopierades från skrivskyddade källor till separata volymer. En annan lokal Supabase-instans startades från dessa. Samtliga sex användaridentiteter och alla fem objekt med sökvägar och innehåll hade samma sammanlagda kontrollsumma. Administratören kunde logga in och rollen bekräftades. Testkunden öppnade sedan originalarkivet i Chromium vid 375 och 1 440 px. Båda sessionerna kontrollerade originalen, hämtade identisk PDF och signeringsbevis samt laddade ned varsitt verifierat arkivpaket på 25 600 byte.

**P1 · Tillgänglighet.** Tangentbordsordning, tillgängliga namn och övergången från inloggning till glömt lösenord fungerade vid 320 och 1 440 px utan horisontell överrinning på återställningssidan. Skärmläsare och fysisk utskrift har inte provats.

## Ekonomi och kanaler

- **P0 · Ekonomi.** Sex prov med syntetiska roller. [Fakturaprovet](verification/ekonomi.mjs) läste tillbaka två PDF-filer och fem CSV-filer med oberoende läsare. En faktura på 1 000,50 kr gav 900,00 kr kvar efter 100,50 kr i delbetalning. Helkredit följd av 0,50 kr sen betalning gav 101,00 kr i överskott. Omförsök skapade inga dubbletter. Simulerad studs och klagomål spärrade mottagaren. Finansärendet följdes till handläggare med ärende-ID, svarstid och avslut.
- **P1 · Kanaler.** 78 godkända lokala prov inklusive [tre nya kedjor](verification/kanalkvitto.mjs). Ett godkänt pris på 125,75 kr låg kvar efter prisbyte till 990 kr och periodlås. Vid uteblivet svar utan begärans-ID gjordes tre statusläsningar, ingen omsändning och ingen debitering. Sent kvitto efter försäljning öppnade borttagningsuppgiften igen. Riktig avpublicering måste bekräftas manuellt. Wayke har ingen skrivadapter. Bytbil kräver egen verifiering. Automatisk publicering där ska inte utlovas.
- **P0 · Äldre uppgifter.** De 16 skrivskyddade kontrollerna kördes i tom lokal databas och på den återlästa syntetiska kopian. Båda transaktionerna avslutades med rollback. Ingen träff i den syntetiska kopian säger något om befintlig driftdata.

## Avslut och kvarvarande testdata

Båda instanserna stoppades med `npm run local:stop`. Inga containrar eller provservrar lämnades igång. Kommandot sparar lokala volymer med de syntetiska kontona och arkiven. De två ompackade avbildningarna finns bara med lokala testnamn. En ny körning på en maskin med samma Docker-drivrutin kan behöva mer utrymme för de ordinarie avbildningarna. Det manuella CI-jobbet har inte startats.

## Rekommendation

Avvakta bred lansering. Håll externa utskick, fakturamejl och kanalpublicering avstängda tills en testmiljö, testmottagare och ansvariga finns. Kontrollera då även köjobb, leverantörskvitton, ekonomisystemets faktiska krav och mottagarens inkorg. Verifiera vald miljös backup och de 16 äldre datakontrollerna på en godkänd kopia. Publicering och åtgärder på äldre poster kräver separata beslut.
