# Trafexa – granskning av användarflöden

[Fördjupning med fynd 11–18 och förklaring av skillnaden i signaturhistoriken](FORDJUPAD_FLODESGRANSKNING.md)

Underlag är trafexa-auto, gren work, version 3657a8d. Granskningen gäller den lokala versionen. Ingen produktionsdata har använts. Sökvägar är relativa till projektroten.

**Bedömning** · Förbättra först överlämningarna mellan kund och handlare samt mellan handlare och Trafexa. En kund kan ha accepterat en offert utan att bilen är reserverad. En handlare kan ha registrerat ett finansbehov som saknar en synlig handläggare. Det är i dessa steg som två personer kan lämna samma ärende med olika uppfattning om vad som ska hända.

P1 betyder att frågan bör lösas före bredare användning av berört flöde. P2 påverkar det dagliga arbetet. P3 gäller begriplighet och mindre vanliga gränsfall. Prioriteringen bygger på möjlig konsekvens. Frekvens och ekonomiskt utfall har inte mätts.

## Prioriterade fynd med omprov

### 1 · P1 · Visa skillnaden mellan accepterad offert och reserverad bil

**Avsiktlig affärsregel med kommunikationsrisk.** En befintlig reservation skyddas när kunden accepterar före utgången. Om tidsjobbet hinner först kan samma kund acceptera en giltig offert medan affären ligger kvar som utkast och bilen är tillgänglig. Kundens bekräftelse handlar om offertversionen. Handlaren ser en knapp för att reservera och ett besked om 48 timmar efteråt. Affärsraden saknar aktuell sluttid och förklaring till varför en skyddad reservation står kvar. Detta visar inte att dubbel försäljning har skett.

Visa separat offertstatus och bilstatus vid bekräftelsen och på kvittot. Visa svensk sluttid eller varför bilen hålls kvar. Ge säljaren en uppgift när en accept saknar reservation. Ändra bara själva reservationsregeln efter affärsbeslut. Testa accept före och efter utgång, ett samtidigt försök och en annan affär på samma bil. Verifiera både kundtext och lagerstatus.

Underlag i `tests/reservation-expiry-db/schema.test.mjs:134–145`, `supabase/migrations/20261118090023_stock_commitment_lifecycle.sql:5–92`, `src/components/customer-offer-reviews.tsx:47,64`, `guest-customer-document.tsx` och `dealer-workspace.tsx:324` i samma komponentmapp.

### 2 · P1 · Följ finansbehovet hela vägen till ansvarig person

**Lucka i den granskade appen.** Handlaren får ett kvitto om att Trafexa har registrerat intresset. Superadmin ser antalet inkomna finansförfrågningar. Jag hittar ingen motsvarande inkorg för att öppna, fördela och avsluta dessa ärenden. Webbansökningar om att bli kund har ett separat flöde. Eventuell extern handläggning är okänd. Ingen banköverföring av förfrågan utlovas vid registrering.

Koppla mottagandet till en arbetslista eller en verifierad extern rutin med ansvarig, svarstid, nästa aktivitet och synligt ärendenummer. Testa att en registrering och ett återförsök resulterar i ett enda ärende, att handläggaren kan återkoppla och att handlaren ser nästa steg.

Underlag i `src/components/use-create-request.ts`, `src/components/platform-admin-overview.tsx:27`, `src/components/platform-admin-workspace.tsx` och `supabase/migrations/20261015214221_dealer_create_idempotency.sql:82`.

### 3 · P2 · Behåll affärsreferensen i finanshistoriken

**Bekräftat i kod.** Anmälan tar emot vald affär och databasen sparar kopplingen. Historikens datatyp saknar affärsreferens. Tabellen visar produkt, fritext, belopp, insats, löptid, status och datum. Två likadana förfrågningar samma dag utan anteckning går därför inte att skilja åt i vyn. Dessutom stannar historiken på den äldre sida som var öppen när listan laddas om.

Visa kort ärendenummer och länk till affären där rollen tillåter det. Visa nyregistreringen direkt från kvittot. Testa med två olika bilar, samma villkor och fler än 50 tidigare anmälningar.

Underlag i `src/components/finance-request-form.tsx:50–59`, `src/lib/data/finance-history-actions.ts:4,21` och `src/components/finance-history.tsx:9–12`.

### 4 · P2 · Samma webbansökan kan komma in två gånger efter omladdning

**Reproducerat i Chromium med simulerat nätavbrott.** Jag skickade identiska fiktiva uppgifter två gånger, laddade om, fyllde i samma uppgifter och försökte två gånger till. De två försöken på respektive sida fick samma begärande-id. Efter omladdning byttes id. Samtliga nätanrop avbröts lokalt. Databasfunktionen känner igen tidigare försök via id, och accepterar flera id för samma adress inom sin gräns. Om första anropet sparas men svaret försvinner kan nästa försök därför skapa en andra ansökan.

Spara en tidsbegränsad referens till det olösta försöket i fliken utan att lagra formulärtext i klartext. Ge sökanden ett tydligt val att kontrollera tidigare försök. Testa med sparad första rad, borttappat svar och omladdning. Kräv en rad och samma kvitto. En avsiktligt ny ansökan ska fortfarande gå att göra.

Underlag i `src/components/pilot-form.tsx:14–52`, `supabase/migrations/20261018185525_web_application_privacy_revision_enforce.sql:22–39` och `tests/web-applications-db/schema.test.mjs:20`.

### 5 · P2 · Översikten kan visa gamla antal bredvid ett fel

**Bekräftat i kod.** När en av de fyra senaste aktiva affärerna väntar på signering uppdaterar översikten affärer med 15 sekunders intervall i aktiv flik. Vid misslyckad omläsning ersätts listan av en varning, men tidigare antal affärer och reservationer finns kvar. Den tomma listan gör dessutom att villkoret för automatisk uppdatering upphör. Manuell uppdatering finns. En väntande signering längre ned i listan startar inte heller uppdateringen.

Visa senaste lyckade hämtning, markera gamla siffror och låt ett tillfälligt fel följas av ett begränsat nytt försök. Prova med fem affärer och endast den äldsta i vänteläge. Bryt därefter anslutningen under uppdatering och kontrollera att kort och lista återgår till samma läge.

Underlag i `src/lib/data/register-actions.ts:139–155` och `src/components/dealer-workspace.tsx:201–245`.

### 6 · P2 · Gör kundkontakten i den publika butiken spårbar

**Förbättring.** Knappen på bilkortet öppnar e-postprogrammet med annonsens rubrik i ämnesraden. Två identiska rubriker blir svåra att skilja åt. Den vägen skapar ingen bekräftad kontakt i Trafexas CRM. På en enhet utan konfigurerad mejlapp kan kunden behöva leta upp adressen själv.

Lägg till publik annonsreferens och kopierbar kontaktväg. Om förfrågan ska följas upp i CRM behövs ett formulär med mottagningsbekräftelse och ansvarig säljare. Testa två bilar med samma rubrik på en mobil utan mejlapp.

Underlag i `src/app/handlare/[slug]/page.tsx:24–27`.

### 7 · P2 · PDF-fliken ber om granskning av ett dokument som inte finns

**Reproducerat i Chromium, 375 px.** Öppna /demo?section=deals, öppna första affären och välj ”Ladda upp PDF”. Utan att välja fil fick jag ”Kontrollera namn och bekräfta att du har granskat PDF-originalet.” Ett lokalt POST-anrop svarade med HTTP 200 men användaren fick ingen fungerande förhandsvisning. Fliken anropar den ordinarie listfunktionen med fiktiva id. Inget dokument laddades upp.

Visa en fiktiv PDF eller informera att uppladdning kräver företagskonto. Skilj läsfel från validering av underskrift. Testa att demon aldrig frågar efter signeringsbekräftelse och att ett riktigt läsfel ger rätt instruktion.

Underlag i `src/components/dealer-workspace.tsx:317–323`, `src/components/uploaded-pdf-signing.tsx:36–39` och `src/lib/uploaded-pdf/actions.ts:10–11`.

### 8 · P2 · Gör nästa steg i affären synligt för rätt roll

**Förbättring.** Offert, reservation och leverans ligger under ”Fler alternativ”. En säljare som vill börja med offert möts först av avtal och signering. PDF och papper har olika rollkrav. En avstängd knapp med förklaring bara vid muspekning är svår att tolka på mobil. Ett fristående PDF-avtal startar dessutom inte samma betalningsflöde som ett strukturerat avtal.

Visa nästa möjliga åtgärd överst, exempelvis ”Skapa offert”, ”Invänta kund” eller ”Registrera betalning”. Förklara avtalsvalets följder innan användaren väljer väg. Visa vem som kan utföra blockerade steg i vanlig text. Prova som säljare och ekonom på mobil med ett nytt utkast och en färdigsignerad affär.

Underlag i `src/components/dealer-workspace.tsx:317–324`, `src/components/deal-fulfilment.tsx` och `src/components/uploaded-pdf-signing.tsx`.

### 9 · P3 · Gör demon konsekvent

**Reproducerat i Chromium.** Översikten visar tre pågående affärer och samtidigt ”Skapa din första affär”. I alla tre står ”Avtalsstatus ej verifierad”. I första affären står ”Säljare saknas”. Sök på Volvo i lagret och öppna bilen. Kortet visar ”Vanlig moms” men kalkylen säger att momsmodellen behöver klassificeras. Kalkylens skillnad före moms stämmer, 289 000 − 240 000 − 6 750,50 = 42 249,50 kr. Det är förklaringen som är motsägelsefull.

Ge exempeldata giltiga statusar, säljare och samma momsmodell i kort och kalkyl. Visa saknat avdragsunderlag separat. Byt ”första affär” mot ”Skapa en affär” när befintliga affärer visas. Behåll demonstrationsläget skrivskyddat.

Underlag i `src/app/demo/page.tsx`, `src/components/dealer-getting-started.tsx:13–17` och `src/components/vehicle-calculation.tsx:43–45`.

### 10 · P3 · Använd samma kilometergräns i alla inmatningsvägar

**Verifierat i valideraren och koden.** En syntetisk CSV-rad med 2 000 001 km fick canImport=true. Formuläret stannar vid 2 000 000 medan servern och CSV-kontrollen accepterar 3 000 000. Bestäm en gemensam gräns och kontrollera värdena precis under, på och över den. Visa alltid enheten tydligt när kilometer blir svenska mil.

Underlag i `src/components/dealer-workspace.tsx:398`, `src/lib/data/actions.ts:97–106` och `src/lib/data/stock-import.mjs:115`.

## Flödeskarta och kvarvarande acceptansprov

Kartläggningen avser flödesfamiljer. Varje rad anger en kontroll som behövs för att bedöma hela resan. Testresultaten längre ned anger vad som faktiskt kördes. En rad här innebär inget generellt godkännande av alla roller och kombinationer.

| Flöde | Viktigaste kontroll eller förbättring |
|---|---|
| Startsida, mobilmeny, villkor, integritet och cookies | Följ kontaktlänkar och kontrollera att cookieinformationen går att öppna igen på liten skärm. |
| Webbansökan och ansökans personuppgifter | Säkerställ ett kvitto efter omladdning enligt fynd 4. Kontrollera även rättelse och gallring. |
| Admin granskar, avslår, godkänner och bjuder in | Stäm av kontostatus och faktisk leverans var för sig. Testa avbrott mellan godkännande och mejl. |
| Aktivering, inloggning, återställning och utloggning | Öppna länk på annan enhet, återgå till avsedd sida och prova redan använd länk. |
| Väntande, godkänt och avstängt konto | Visa begripligt nästa steg även vid ändrad status under pågående arbete. |
| Företagsstart, val av företag och inbjudningar | Kontrollera aktivt företag efter byte och retur till öppet formulär. |
| Team, filialer, roller och ägarbyte | Kontrollera båda parters vyer efter ägarbyte. Visa vilka pågående ärenden som behöver ny ansvarig. |
| Butiksprofil, publicering och export | Ändra intern profil och förhandsgranska exakt vilken version och vilka bilder som blir publika. |
| Publik butik och kontakt | Kontrollera avpublicering av såld bil och kontakt från likadana annonser, se fynd 6. |
| Översikt och rollbaserad vägledning | Jämför siffror med register efter signering, utgången reservation och nätfel, se fynd 5 och 9. |
| Lager, sökning, filter, sortering och CSV | Registret använder sidindelning. Importen har separat dubblettkontroll för hela lagret. Prova befintlig bil utanför de 500 senaste. |
| Fordonskort, pris, bilder och skick | Prova två samtidiga prisändringar och ett avbrutet bilduppladdningsförsök. Kontrollera aktuell annons efteråt. |
| Kostnader, vanlig moms, VMB och kalkyl | Skilj saknat avdragsunderlag från bekräftat nollbelopp. Stäm av svenska kronor och ören i alla dokument. |
| Kundregister, leads, kontaktlogg och uppföljningar | Följ från ny kontakt till utförd aktivitet. Visa vem som tar över en förfallen uppföljning. |
| Affär med ny eller befintlig kund | Kontrollera kunduppgifter mot sparad avtalsversion efter rättelse av kundkortet. |
| Offert, versioner, kundgranskning och återkallelse | Öppna gammal länk efter ny version och förklara vilken version som fortfarande gäller. |
| Reservation, släpp, automatisk utgång och avbrott | Stäm av bilstatus och skyddad överenskommelse i båda tidsordningarna enligt fynd 1. |
| Inbyte, skuld, avräkning och lagerinköp | Följ inbytet från offert till separat lagerpost. Stäm av både positiv och negativ mellanskillnad före leverans. |
| Avtalsmall, PDF-mall, förhandsvisning och version | Jämför utskrift med granskad version efter mallbyte. Kontrollera långa namn och bilagor. |
| Strukturerat avtal och underskrifter | Prova båda signeringsordningarna och jämför kundens och handlarens slutliga original. |
| Uppladdad PDF och fristående signering | Kontrollera original och signeringssida. Visa hur den övriga affären ska slutföras, se fynd 7–8. |
| Pappersavtal och redan såld bil | Stäm av försäljningsdatum, lagerstatus och historik efter ett avbrutet registreringsförsök. |
| Kundportal, gästlänk, förnyelse och dokumentmejl | Prova gammal och ny länk och jämför dokumentet. Förnyelse ska inte skapa ny signering eller betalning. |
| Betalningar, leverans och avslut | Kontrollera återstående saldo, betalningsreferens och leverans efter förlorat svar. |
| Avbryt, arkivera, återställ och ta bort affär | Visa skillnaden mellan att dölja en affär och hantera ett bindande avtal. Följ dokumenten efteråt. |
| Dokumentöversikt, arkiv, bevis och återläsning | Återställ metadata, filer och behörigheter tillsammans i isolerad miljö för båda PDF-vägarna. |
| Finansbehov, historik och partner | Följ kvittot till ansvarig person enligt fynd 2–3. Verifiera extern hantering separat. |
| Handlarnätverk, publicering, intresse och svar | Följ samma bil från två företag. Kontrollera trådens historik, svar och avpublicering vid försäljning. |
| Annonsutkast, kanalanslutning och annonsjobb | Skilj godkänd anslutning från publicering. Verifiera tidsstyrning, mottagarkvitto och osäkert utfall. |
| Annonsprogram, användning, priser och periodlås | Kontrollera prisbyte mitt i månaden, avslutad period och rättelse efter låsning. |
| Fakturautkast, moms, utfärdande och kredit | Följ samma underlag till fryst PDF, nummerserie och kredit. Kontrollera öresavrundning. |
| Fakturamejl, reskontra, betalning och export | Stäm av misslyckad leverans, delbetalning, dubblett, restbelopp och exporterad rad. |
| Plattformens översikt, konton, medlemskap och drift | Låt avvikande antal leda till en handlingsbar lista. Kontrollera vilka uppgifter som kan hanteras av respektive roll. |

## Vad som har verifierats

**Lokal bedömning** · Huvudflödet med gästsignering har starkt lokalt teststöd. Det finns kvarstående fel i den ordinarie PostgreSQL-testkörningen. Jag kan inte ge ett fullständigt klartecken för drift.

| Kontroll | Resultat | Räckvidd |
|---|---|---|
| Kartläggning | 21 sidfiler, 39 ruttfiler, 218 migrationsfiler | Dynamiska vägar inkluderar nio handlarvyer. Antal filer är inte antal verifierade användarresor. |
| Bygge och typer | npm run build och npm run typecheck utan rapporterade fel | Next.js 16.4.3, Node 24.22.1, TypeScript, npm och package-lock.json. |
| Huvudsvit | 2 528 av 2 528 godkända, inga överhoppade | npm test med Node, webbläsarprov, isolerad SQL och simulerade tjänster. |
| Separat databassvit | 450 av 450 godkända, inga överhoppade | npm run test:database med 57 valda testfiler. |
| Egna webbläsarprov | 28 av 30 sidladdningar gav HTTP 200 | Chromium vid 375 och 1 366 px. Startsida, glömt lösenord, tre informationssidor och nio demovyer öppnades utan horisontellt sidöverflöde. Inloggningen gav 500 vid båda bredderna på grund av saknad lokal Supabase-konfiguration. Detta belägger inget inloggningsfel i drift. |
| Interaktion på mobilbredd | Tre sökningar gav en träff var | Öppnade fordonskort, kundens kontaktlogg och affär. Escape stängde de två dialogerna. Separata försök med webbansökan och PDF-flik beskrivs i fynd 4 och 7. |

**Viktiga slutresultat.** I `tests/dealer-guest-complete-journey.test.mjs` gick båda signeringsordningarna igenom från fryst offert via två underskrifter och avtalsoriginal till manuell betalning och leverans. Förnyad läslänk gav samma original utan ytterligare betalning eller signering. Ett separat webbläsartest genom API och migrerad SQL bekräftade ett enda sparat ärende efter borttappat svar när formuläret låg kvar. Det täcker inte omladdningen i fynd 4. Lokala rollprov omfattade bland annat byte av företag, ändrade medlemskap samt synlighet för interna kostnader. Ingen verklig bankbetalning ingick.

### Brister i testsviten

Tre testproblem kunde isoleras i separata omkörningar. Ändringarna nedan gjordes i minnet för diagnos och ingår inte i repot. Resultaten ska inte räknas som godkända originaltester.

1. **Förnyelse av dokumentlänk.** Standardkörningen stannade och fick avbrytas. Testet utelämnar tio äldre migreringar men laddar senare mejlkod som behöver funktionen customer_document_email_latest. PostgreSQL rapporterade att funktionen saknades. Med en historisk startpunkt precis före 20261018171440 och därefter de tio avsedda migreringarna klarades 14 av 14 fall. Ett separat försök att inkludera samtliga senare migreringar i samma jämförelse gav skillnad i den sparade ögonblicksbilden. Det återstår att förklara skillnaden mot dagens schema. Det är inte bevis för ändrat avtalsinnehåll. Dela upp det historiska provet och ett eget prov mot aktuell version. Lägg till tidsgräns. Se `tests/customer-document-renewal-native.mjs:17,37,44` och `supabase/migrations/20261118000614_transactional_email_company_holds.sql:38`.
2. **Skapa kund och finansbehov.** `tests/dealer-create-db/cross-layer.mjs:6` förutsätter en redan skapad testdatabas. `scripts/test-matrix.mjs:6–9,45–49` startar en ny behållare utan denna förberedelse. När testets egen bootstrap kördes först gick 4 av 4 fall igenom. Lägg till förberedelsen i den ordinarie körningen.
3. **Betalning och leverans.** `tests/deal-fulfilment-db/schema.mjs:23,40` väntar sig ”unique” men får ”Bank reference already used”. Dubbelreferensen avvisades. Därefter förväntar sig testet att avräkning vid inbyte saknar stöd, medan den aktuella regeln kräver avtal. Med endast dessa två förväntningar anpassade klarades alla 14 grupper. Kontrollera avsedd regel med produktansvarig, använd stabila felkoder och kontrollera att saldot förblir oförändrat efter avvisad betalning.

**Samlat PostgreSQL-resultat** · 26 av 29 ordinarie testfiler godkändes på PostgreSQL 17.6. Två extra förberedande körningar räknas inte dubbelt. Efter stoppet kördes kvarvarande filer var för sig med samma testverktyg. De tre avvikelserna ovan kvarstår i repot. Bland de godkända proven finns reservationens båda tidsordningar i fynd 1, direktförsäljning, parallell pappersförsäljning, inbytesinköp, publik butik och samtidig PDF-signering.

## Vad som återstår före ett driftbeslut

- **Inloggad resa.** Den lokala Supabase-starten avbröts av projektets gräns på 4 GiB ledigt diskutrymme under hämtningen av Docker-avbildningar. Därför kördes inte lokal bootstrap, miljöverifiering eller jämförelsen av genererade databastyper. Gör ett sammanhängande prov i separat testmiljö med två användare, från webbansökan och godkännande till aktivering, affär, signering och nedladdat original.
- **Mejl.** Supabase Auth och Resend har olika uppgifter. Kontrollera leverans, studs och utgången länk i riktiga testinkorgar. Ett accepterat utskick bevisar bara att mejltjänsten tog emot det. Fakturamejl har en egen webhook. Se `docs/TRANSACTIONAL_EMAIL_SETUP.md`.
- **Annonser och finans.** Verifiera Blockets tidsstyrning och förnyelse av beredskap samt kvitto efter avbruten publicering. Jag hittar ingen färdig leverantörstransport till Wayke i projektet. Extern schemaläggning, partneråtkomst och bankers handläggning har inte verifierats. Se `src/lib/advertising/blocket-runtime.ts:79–118`, `vercel.json` och `docs/API_REVIEW_20261115.md`.
- **Arkiv och prestanda.** Gör ett återställningsprov för metadata, behörigheter, PDF och bevis tillsammans. Mät laddtid med större lager. Översikten hämtar upp till 500 lagerposter för att visa fem, medan lagerregistret har egen sidindelning. Ingen faktisk produktionsfördröjning har uppmätts. Se `src/lib/data/workspace.ts:46–65`, `src/components/dealer-workspace.tsx:245,248` och `docs/CONTRACT_ARCHIVE_BACKUP.md`.

**Föreslagen arbetsordning** · Börja med offertens bilstatus och finansärendets ansvariga person. Åtgärda samtidigt testernas förutsättningar så att en hel körning blir tillförlitlig. Ta därefter webbansökans återförsök, historik och översikt. Avsluta med säljstöd, demo och inmatningsregler. Endast rapporten har lagts till i projektet. Testservrar och testbehållare är avslutade. Inga ändringar har publicerats.
