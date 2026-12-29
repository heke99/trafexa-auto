# Trafexa · Samlad flödesgranskning

Jag avråder från bred lansering tills de högprioriterade frågorna har hanterats. I inbytesflödet kunde betalningstypen bytas under pågående inmatning. I offertflödet kunde sparade uppgifter hindra hämtning av PDF. Tidigare risker kring importpris, mottagare och väntande signeringar kvarstår.

Version 3657a8d på grenen work. Den fjärde granskningens riktade körning pågick från 2026-12-29 10.06 UTC till 2026-12-29 10.16 UTC. Alla 778 testfall i 65 utvalda testfiler passerade utan överhopp. Varje testfil räknas i ett område. De egna observationsproven ligger utanför summan.

Registret innehåller 25 tidigare och 9 nya fynd. B1–B2 är ytterligare förbättringsförslag från genomgångarna och T1–T3 gäller testmiljön. P1 bör lösas eller beslutas före bred användning, P2 påverkar det dagliga arbetet och P3 avser tydlighet eller gränsfall. Ett streck betyder att urvalet inte gav ett särskilt fynd.

Fullständig inloggning med två riktiga testkonton, mejlleverans och studsar, extern finanshandläggning, bank, annonskanaler och komplett återställning är ännu inte verifierade. Inga produktionsdata, verkliga mottagare eller betalningar användes.

## Rekommenderad arbetsordning

1. **Rätta inbytesbetalningen och offertens PDF.** Släpp inte igenom ett automatiskt byte från kundinbetalning till långivarbetalning (26). Säkerställ att kundens namn och villkor kan återges innan en offert låses (27).

2. **Förhindra fel pris och fel mottagare.** Kräv aktivt val vid flera priskolumner (11), förnyat samtycke vid bytt annons (19) och åtkomst till alla öppna signeringar (20). Kör T1–T3 parallellt med dessa rättningar.

3. **Säkra belopp och finansärenden.** Stoppa tvetydiga betalningsbelopp (12). Bevara kopplingen till affären (13), bestäm regeln för avbrutna affärer (14) och följ varje registrering fram till en ansvarig (2).

4. **Förtydliga reservationen.** Visa kunden och handlaren om bilen faktiskt hålls kvar när offerten accepteras (1). Gör även mellanskillnad och skuld entydiga i kundens beslutsunderlag (33–34). Ta sedan hand om borttappade utkast (17, 24, 25), felbesked och övriga P2- och P3-punkter.

## Nya observationer i korthet

| Flöde | Vad provet visade | Fynd |
|---|---|---|
| Inbytesbetalning | Ett utkast med 3 000 kr i kundinbetalning visades som betalning till kreditgivare efter omläsning. Ingen betalning bekräftades. | 26 |
| Offert till PDF | Fyra sparade versioner gav i ordning HTTP 200, 500, 500 och 200. | 27 |
| Kundförfrågan | Ett kundkort före omladdning blev två efter återinmatning och nytt försök. | 28 |
| Handlarnätverk | Ett bekräftat svar låg kvar i svarsrutan. I ett annat prov låg senaste svaret på plats 103 av 103. | 29–30 |
| Annonser | Två prisbesked skilde 40 000 kr. Pappersköpet saknar leveransflödets påminnelse om att ta ned annonser. | 31–32 |
| Inbytesoffert | Bekräftelsen visade enbart bilpriset i tre olika betalningslägen. PDF och kundvy beskrev skuldens kontrollstatus olika. | 33–34 |

**Betalningsriktningen i kundens sista steg** · Samma bil kostade 125 000 kr i tre syntetiska offerter. Registrerad skuld var 25 000 kr.

| Inbytesvärde | Netto efter skuld | Korrekt mellanskillnad i underlaget | Belopp i sista rutan |
|---:|---:|---|---:|
| 175 000 kr | 150 000 kr | Kunden får 25 000 kr | 125 000 kr |
| 150 000 kr | 125 000 kr | Ingen mellanskillnad | 125 000 kr |
| 100 000 kr | 75 000 kr | Kunden betalar 50 000 kr | 125 000 kr |

**Omprov av tidigare fynd** · 11–14, 16–20 och 25 kunde återskapas i denna körning. Det inkluderar 10 000 kr i stället för föreslagna 159 000 kr vid omkastade priskolumner, tappad affärskoppling vid 150 000 kr, fel mottagarreferens i intresseformuläret och en väntande PDF som försvann vid dokument 21. De övriga äldre bedömningarna följer med för samma kodversion och har inte alla prövats på nytt. Inga produktändringar har gjorts.

## Täckning per flöde

Godkända avser de namngivna automatiska testen. Kontrollkolumnen omfattar även egna prov och kodläsning. Sista kolumnen anger nästa acceptansprov. Samma fynd kan beröra flera rader.

| Nr | Flöde | Godkända | Undersökt | Fynd | Återstår |
|---:|---|---:|---|---|---|
| 1 | Startsida, mobilmeny, villkor, integritet och cookies | 6 | Cookieval, åtkomst till ansökan och villkorsversion | – | Gör samma resa med tangentbord och skärmläsare. |
| 2 | Webbansökan och ansökans personuppgifter | 7 | Validering och normalisering av offentlig ansökan | 4 | Ladda om efter sparad rad och prova rättelse och gallring. |
| 3 | Admin granskar, avslår, godkänner och bjuder in | 8 | Inbjudningsbeslut och återhämtning efter tappat svar vid kontoskapande | 4 | Avbrott efter beslut, kontrollera inkorg, avslag och nytt försök. |
| 4 | Aktivering, inloggning, återställning och utloggning | 33 | Inloggningsformulär, dubbelklick, aktivering, återställning och målsida | 22 | Följ ett riktigt testmejl genom inloggning, utloggning och återkomst. |
| 5 | Väntande, godkänt och avstängt konto | 7 | Väntande, avslaget och avstängt konto | – | Ändra status medan användaren arbetar i annan flik. |
| 6 | Företagsstart, val av företag och inbjudningar | 16 | Inbjudningslänkar och företagsval vid hämtning av faktura | – | Växla mellan två företag med pågående formulär och tillbaka. |
| 7 | Team, filialer, roller och ägarbyte | 54 | Ägarbyte, medlemsändringar och filialer på mobil | 23 | Jämför båda användarnas öppna uppgifter efter överlämning. |
| 8 | Butiksprofil, publicering och export | 30 | Separata juridiska och publika uppgifter, företagsstart och omläsning | – | Jämför publicerad version, förhandsvisning och export efter byte av bild. |
| 9 | Publik butik och kontakt | 19 | Granskning och publiceringsval i inställningarna för publik butik | 6 | Kontrollera såld bil och två lika annonser utan mejlapp. |
| 10 | Översikt och rollbaserad vägledning | 23 | Tangentbord och fokus, mobilmeny, rollanpassning och registeruppdatering | 5, 9, 23, B2 | Bryt en uppdatering med fler än fyra pågående affärer. |
| 11 | Lager, sökning, filter, sortering och CSV | 62 | Importlås, sökning utanför första sidan, prisval, dubblettkontroll och radfel | 10, 11, 17, 18, 21, 31, B2 | Kontrollera slutpris i affär och dubblett utanför senaste 500. |
| 12 | Fordonskort, pris, bilder och skick | 12 | Fordonsformulär och bilder under pågående eller osäker lagring | 9, 10, 11, 21, 31, 32 | Stäm av lagerpris mot annonser efter prisändring och avbruten bilduppladdning. |
| 13 | Kostnader, vanlig moms, VMB och kalkyl | 17 | Kalkylens underlag och återförsök av kostnad efter tappat svar | 9 | Stäm av samma ören i affär och dokument med saknat respektive noll avdrag. |
| 14 | Kundregister, leads, kontaktlogg och uppföljningar | 19 | Logg, kundförfrågan, omladdning och antal sparade kundkort | 6, 15, 16, 17, 27, 28, B1, T2 | Återanvänd kvittot efter omladdning och kontrollera uppföljning av befintlig kund. |
| 15 | Affär med ny eller befintlig kund | 47 | Byte av arbetssteg, pågående utkast och status i den kompakta affärsvyn | 8, 9, 11, 13, 23, B1 | Låt två inloggade roller slutföra överlämningen och verifiera inkorg. |
| 16 | Offert, versioner, kundgranskning och återkallelse | 30 | Mottagare och arkivering, tecken i PDF, skillnad mellan kundvy och bekräftelse | 1, 8, 27, 33, 34 | Stäm av kundens mellanskillnad och prova teckenstödet före publicering. |
| 17 | Reservation, släpp, automatisk utgång och avbrott | 11 | Avbrott, återförsök och reservation när avtal redan finns | 1, 8 | Kontrollera både kund- och säljarvy när en annan affär tar bilen. |
| 18 | Inbyte, skuld, avräkning och lagerinköp | 40 | Okänd skuld, lagerinköp, tre inbytesutfall och bytt betalningstyp | 26, 33, 34, T3 | Kör två inloggade arbetsplatser och kontrollera att inmatning aldrig byter mottagare. |
| 19 | Avtalsmall, PDF-mall, förhandsvisning och version | 9 | Mallbakgrund, fältplacering, granskning och avbruten förhandsvisning | 24 | Jämför lång text och bilagor i utskrift efter mallbyte. |
| 20 | Strukturerat avtal och underskrifter | 16 | Underskrift med mus eller tangentbord och skilda signeringsordningar i gästvyn | 5, 8, 23, 34 | Jämför hämtade filer på två inloggade enheter och i mottagna mejl. |
| 21 | Uppladdad PDF och fristående signering | 17 | PDF-uppladdning, väntande dokument 20/21 och signering via ursprunglig länk | 7, 8, 20 | Prova återkallelse av äldre länk från handlarens vy. |
| 22 | Pappersavtal och redan såld bil | 2 | Granskning och tappat svar vid pappersförsäljning på 320 och 1 440 px | 8, 32 | Följ även avpublicering hos varje aktiv marknadsplats. |
| 23 | Kundportal, gästlänk, förnyelse och dokumentmejl | 87 | Dokumentlänk, förnyelse, gästbeslut och nya mejlförsök i testmiljön | 20, 22, 33, 34, T1 | Kontrollera gammal och ny länk via riktiga testinkorgar. |
| 24 | Betalningar, leverans och avslut | 7 | Avstämningsåtgärder, beloppsgranskning och ändrat saldo under inmatning | 8, 12, 26, 32, T3 | Stäm av saldo och dubblett efter förlorat svar mot testutdrag. |
| 25 | Avbryt, arkivera, återställ och ta bort affär | 7 | Granskning vid arkivering, återförsök och navigering | 14 | Jämför båda parters dokument efter arkivering av bindande avtal. |
| 26 | Dokumentöversikt, arkiv, bevis och återläsning | 97 | Visning av arkiverade avtal och sökning bland dokumenttyper | 20, 27, T1 | Återställ metadata, båda PDF-typerna, bevis och åtkomst tillsammans. |
| 27 | Finansbehov, historik och partner | 14 | Historik, behörig arbetsvy, omläsning och koppling till avbruten affär | 2, 3, 13, 14, 17, T2 | Följ kvitto till handläggare och eventuell partner med testärende. |
| 28 | Handlarnätverk, publicering, intresse och svar | 3 | 103 samtal, senaste aktivitet, svar efter tappat kvitto och vald annons | 19, 29, 30 | Kör två riktiga testföretag och kontrollera ordning, kvitto och bibehållna utkast. |
| 29 | Annonsutkast, kanalanslutning och annonsjobb | 4 | Navigering, utkast, prisändring och kontroll av flödet efter försäljning | 25, 31, 32 | Stäm av tidstyrning, kanalens kvitto, timeout och ny körning hos leverantör. |
| 30 | Annonsprogram, användning, priser och periodlås | 10 | CSV-filer för användning, låst underlag och rättelser | – | Stäm av verkligt kanalkvitto vid prisbyte och periodlås. |
| 31 | Fakturautkast, moms, utfärdande och kredit | 18 | PDF-filer för utkast, utfärdade fakturor, moms och kredit | – | Jämför original och kredit med ekonomisystemets import. |
| 32 | Fakturamejl, reskontra, betalning och export | 14 | Ekonomiskt PDF-underlag, nedladdning och simulerade mejlbesked | – | Prova verklig teststuds, delbetalning, dubblett och importerad fil. |
| 33 | Plattformens översikt, konton, medlemskap och drift | 32 | Adminmeny, medlemskap och status för e-postleveranser | 2 | Följ ett avvikande antal till en ansvarig och ett avslutat ärende. |

## Nya fynd 26–34

### 26 · P1 · Betalningstypen i utkastet kan ändras från kundinbetalning till betalning till kreditgivare

**Kopplingsfel** · Flöde 18, 24

I ett inbyte med 15 000 kr från kunden och 5 000 kr till kreditgivaren fyllde ägaren i 3 000 kr, referensen KUND-3000 och en notering om kundinbetalning. Jag simulerade att en kollega stämde av hela kunddelen. Efter Läs in aktuell avstämning ändrades betalningstypen automatiskt. Granskningen visade ”Betalning till kreditgivare” med kundens belopp, referens och text. Separat bekräftelse återstod. Noll skrivningar.

**Åtgärd och omprov** · Bind utkastet till typen av betalning och avstämningens version. Kräv ett uttryckligt nytt val om saldot försvinner. Flytta aldrig bankreferens och belopp automatiskt. Prova hel och partiell avstämning från en annan arbetsplats samt manuellt byte av betalningstyp.

Chromium 390 px med simulerad ändring · `src/components/deal-fulfilment.tsx:29,37–45,70,80–82`

### 27 · P1 · Sparad offert kan ge serverfel när PDF hämtas

**Dokumentfel** · Flöde 14, 16, 26

Fyra versioner sparades och lästes tillbaka. Först gav Åsa Öberg med vanliga villkor en PDF. Därefter gav kundnamnet 李明 respektive en bilsymbol i villkoren HTTP 500. Kontrollversionen med ursprungliga uppgifter gav 200 igen. Det inbäddade typsnittet saknar de tecknen. Användaren får ett allmänt fel utan fältangivelse. SQL och PDF-rutten kördes med en lokal koppling till testföretaget. Detta prov gäller offertens PDF, inte alla signeringsvägar.

**Åtgärd och omprov** · Förhandskontrollera att exakt kundnamn och villkor kan återges före låsning. Stöd kompletterande typsnitt och visa berört fält före sparande om ett tecken saknas. Prova även radbrytningar och långa namn. Återläs den genererade filen med oförändrad stavning.

PGlite + ordinarie PDF-rutt · `src/lib/data/offer-actions.ts:57–74, src/lib/documents/offer-pdf.ts:104–114 och src/app/api/offers/[offerId]/pdf/route.ts:17–23`

### 28 · P2 · Omladdning efter tappat svar kan skapa två kundkort och två förfrågningar

**Dubblett** · Flöde 14

Samma kundförfrågan sparades två gånger med förlorat svar. Före omladdning fanns en enda rad. Efter omladdning syntes den redan i listan. När jag fyllde i samma uppgifter och skickade igen skapades ett nytt id. Databasen innehöll då två förfrågningar med två olika kundkort. Detta är handlarens kundregister, separat från webbansökan i fynd 4.

**Åtgärd och omprov** · Behåll referensen till ett oklart försök i samma flik. Visa tidigare kvitto och alternativ för befintlig kund. Prova borttappat svar, omladdning, nytt försök och en avsiktligt ny förfrågan för samma kund.

Chromium + PGlite via testkoppling · `src/components/customer-leads.tsx:30–31,68–87 och supabase/migrations/20261013160452_customer_leads.sql:53–70`

### 29 · P2 · Bekräftat svar ligger kvar som oskickad text efter återförsök

**Dubblett** · Flöde 28

Ett svar sparades men första kvittot tappades. Återförsöket använde samma id och tråden innehöll rätt antal svar. Efter kvittot låg hela svaret kvar i den aktiva svarsrutan. Ytterligare ett klick på Skicka svar skapade ett nytt id och två likadana svar i databasen. Det krävdes alltså en ny användaråtgärd.

**Åtgärd och omprov** · Rensa just den berörda trådens oförändrade utkast när kvittot kommer via någon av vägarna. Visa skickat svar och tid. Prova två samtidiga utkast och bevara texten i den andra tråden.

Chromium + PGlite via testkoppling · `src/components/dealer-network.tsx:28–31,36,44`

### 30 · P2 · Nytt svar kan ligga kvar på tredje sidan i handlarnätverket

**Spårbarhet** · Flöde 28

Jag skapade 103 testsamtal och skickade det senaste svaret från det andra företaget i den äldsta tråden. Efter omläsning hamnade det på plats 103. Första sidan rymmer 50. Texten ”Samtalen visas med de senaste först” syftar i praktiken på när samtalet startade. Det nya svaret hittades efter två extra hämtningar.

**Åtgärd och omprov** · Sortera efter senaste aktivitet, med en stabil ordning även vid lika tider. Visa olästa svar. Prova medan listan är öppen och kontrollera att ingen tråd tappas bort eller visas dubbelt vid sidbyte.

PGlite med två företag · `supabase/migrations/20261118090155_network_pagination.sql:21–26,45–52 och src/components/dealer-network.tsx:44`

### 31 · P2 · Annonsredigeraren visar ett äldre pris som aktuellt lagerpris

**Visningsfel** · Flöde 11, 12, 29

Bilvalet visade aktuellt lagerpris 249 000 kr. Redigeraren sade samtidigt ”Annonspris från fordonslagret” och visade 289 000 kr från den sparade versionen. Jag ändrade bara beskrivningen. Den nya utkastversionen fick 249 000 kr. Skillnaden var 40 000 kr. Hjälptexten nämner att pris hämtas vid sparande. Inga annonser skickades.

**Åtgärd och omprov** · Visa ”Pris i sparad version” och ”Aktuellt lagerpris” intill varandra. Visa differensen före sparande och bekräfta priset vid publicering. Prova prisökning, sänkning och samma pris.

Chromium med simulerade annonssvar + kod · `src/components/advertising-workspace.tsx:284,289,293 och supabase/migrations/20261013212229_advertising.sql:154,292–305`

### 32 · P2 · Pappersförsäljning saknar påminnelse om externa annonser

**Processlucka** · Flöde 12, 22, 24, 29

Pappersflödet markerar bilen som såld. Granskning och kvitto nämner bankbetalning, men den manuella uppgiften att ta ned externa annonser saknas. Det ordinarie leveransflödet påminner både före och efter. Den granskade Blocket-adaptern hanterar skapande och uppdatering. Inget faktiskt kvarliggande annonsobjekt har verifierats hos en kanal.

**Åtgärd och omprov** · Visa samma påminnelse på alla försäljningsvägar. Skapa en uppgift per aktiv kanal med ansvarig och kvitto på avpublicering. Prova redan såld bil, pappersavtal och normal leverans. Håll extern status separat från intern lagerstatus.

Kod + pappersflödets lokala tester · `src/components/paper-sale-form.tsx:26–27, deal-fulfilment.tsx:66,80, src/lib/advertising/blocket-provider.ts:54,121–126 och supabase/migrations/20261114092944_manual_paper_sales.sql:107`

### 33 · P2 · Kundens sista bekräftelseruta visar bara bilpriset vid inbyte

**Vägledning** · Flöde 16, 18, 23

Med bilpris 125 000 kr och skuld 25 000 kr provades tre inbytesvärden. Den tidigare rutan och PDF-underlaget visade korrekta belopp. I sista bekräftelsen stod enbart 125 000 kr bredvid bilen i alla tre fallen, även när kunden skulle få 25 000 kr, betala noll respektive betala 50 000 kr. Ingen accept skickades.

**Åtgärd och omprov** · Visa både bilpris och tydligt märkt mellanskillnad i den fokuserade bekräftelserutan, med rätt betalningsriktning. Skriv ”Ingen mellanskillnad” vid noll. Stäm av mot PDF och betalningsunderlag.

Chromium 390 × 780 + genererad offert-PDF · `src/components/guest-customer-document.tsx:52,57 och src/lib/documents/offer-pdf.ts:169–174`

### 34 · P2 · Skuldens kontrollstatus beskrivs olika i kundvyn och PDF-filen

**Vägledning** · Flöde 16, 18, 20, 23

I alla tre proven läste kunden att skulden inte verifierats hos kreditgivaren. PDF-filen kallade samma 25 000 kr ”Bekräftad skuld” utan att ange av vem. Motsvarande text finns i avtalsgeneratorn enligt kodläsning. Beloppet var korrekt. Ingen kontroll hos kreditgivare ingick.

**Åtgärd och omprov** · Ange ”Skuld enligt inbytesunderlaget” och samma information om verifiering i offert, avtal och kundvy. Om kontroll faktiskt genomförts bör källa och tid anges. Prova noll och positiv skuld i både portal och dokument.

Chromium + textextraktion ur offert-PDF + kod · `src/components/guest-customer-document.tsx:57, src/lib/documents/offer-pdf.ts:170 och src/lib/documents/contract-pdf.ts:109`

## Tidigare fynd 1–25

### 1 · P1 · Accepterad offert kan sakna reservation

**Regelrisk** · Flöde 16, 17

Om tidsjobbet släpper bilen först kan kunden fortfarande acceptera en giltig offert. Affären är då ett utkast och bilen tillgänglig. Om kunden accepterar först skyddas reservationen. Sluttiden är otydlig i affärsvyn. Ingen dubbel försäljning observerades.

**Åtgärd och omprov** · Visa båda statusarna för kund och säljare, med sluttid eller skäl till fortsatt reservation. Skapa en säljuppgift när bilen är fri. Prova båda tidsordningarna och en konkurrerande affär.

PostgreSQL · `tests/reservation-expiry-db/schema.test.mjs:134–145`

### 2 · P1 · Finansbehov saknar synlig handläggning

**Processlucka** · Flöde 27, 33

Handlaren får ett kvitto och administratören ett antal. Ingen motsvarande inkorg för fördelning, återkoppling och avslut hittades i appen. Eventuell extern rutin är okänd.

**Åtgärd och omprov** · Ge varje ärende en ägare, svarstid och spårbart nummer. Följ ett kvitto till ett enda avslutat ärende och ett svar hos handlaren.

Kod · `src/components/platform-admin-overview.tsx:27, platform-admin-workspace.tsx, use-create-request.ts`

### 3 · P2 · Finanshistoriken saknar affärsreferens

**Spårbarhet** · Flöde 27

Databasen sparar affärskopplingen. Historiksvaret utelämnar den. Två likadana förfrågningar samma dag kan bli oskiljbara. Efter registrering kan en äldre sida ligga kvar.

**Åtgärd och omprov** · Visa ärendenummer och affärslänk. Öppna den nya posten från kvittot. Prova två likadana belopp och över 50 rader.

Kod · `src/lib/data/finance-history-actions.ts:4,21 och src/components/finance-history.tsx:9–12`

### 4 · P2 · Återförsök efter omladdning kan ge dubbla ansökningar

**Regelrisk** · Flöde 2, 3

Vid avbrutna anrop återanvändes samma id i fliken, men efter omladdning fick identiska uppgifter nytt id. Databasen känner igen id. Två sparade rader påvisades aldrig i detta prov.

**Åtgärd och omprov** · Spara en tidsbegränsad försöksreferens utan formulärtext. Tappa bort svaret efter lagring, ladda om och kräv en rad med samma kvitto. Tillåt en avsiktligt ny ansökan.

Chromium + kod · `src/components/pilot-form.tsx:14–52 och tests/web-applications-db/schema.test.mjs:20`

### 5 · P2 · Översikten kan visa gamla antal och sluta uppdateras

**Visningsfel** · Flöde 10, 20

Automatisk omläsning beror på väntande signering bland de fyra senaste affärerna. Läsfel kan tömma listan, lämna gamla antal och stoppa timern. Manuell uppdatering finns.

**Åtgärd och omprov** · Markera tid för senaste lyckade hämtning och försök igen vid tillfälliga fel. Prova fem affärer med den äldsta i vänteläge och bryt anslutningen.

Kod · `src/components/dealer-workspace.tsx:201–245 och src/lib/data/register-actions.ts:139–155`

### 6 · P2 · Kontakt från bilkort saknar unik annonsreferens

**Förbättring** · Flöde 9, 14

E-postlänken använder rubriken. Två likadana rubriker blir svåra att skilja åt. Ingen automatisk kontaktpost eller mottagningsbekräftelse skapas.

**Åtgärd och omprov** · Lägg till publik annonsreferens och kopierbar adress. Prova två lika annonser på mobil utan e-postapp. Använd formulär om kontakten ska följas upp i CRM.

Kod · `src/app/handlare/[slug]/page.tsx:24–27`

### 7 · P2 · Demon ber om bekräftelse före filval

**Visningsfel** · Flöde 21

På 375 px gav första affären → Ladda upp PDF en uppmaning att bekräfta granskning av ett original innan någon fil valts. Anropet svarade 200.

**Åtgärd och omprov** · Visa ett exempel eller förklara att konto krävs. Separera läsfel från validering av signatur. Prova fliken med och utan fil.

Chromium · `src/components/uploaded-pdf-signing.tsx:36–39 och src/lib/uploaded-pdf/actions.ts:10–11`

### 8 · P2 · Nästa steg och avtalsvalets följder är svåra att se

**Förbättring** · Flöde 15, 16, 17, 20, 21, 22, 24

Offert, reservation och leverans ligger under Fler alternativ. Rollbesked kan kräva muspekare. Fristående PDF startar inte samma betalningsflöde som ett strukturerat avtal.

**Åtgärd och omprov** · Visa nästa tillåtna steg samt vem som behövs. Förklara konsekvens före val av avtal. Prova säljare och ekonom på mobil från utkast till slutbetalning.

Kod · `src/components/dealer-workspace.tsx:317–324, deal-fulfilment.tsx och uploaded-pdf-signing.tsx`

### 9 · P3 · Demon motsäger sig om moms, säljare och status

**Visningsfel** · Flöde 10, 12, 13, 15

Tre affärer visas samtidigt som användaren uppmanas skapa sin första. Status är ej verifierad, en säljare saknas och Volvo har vanlig moms på kortet men behöver klassificeras i kalkylen. Differensen 42 249,50 kr stämde.

**Åtgärd och omprov** · Samordna exempeldata och texter. Jämför samma bil och affär i översikt, lager och kalkyl. Visa saknat momsunderlag separat.

Chromium · `src/app/demo/page.tsx och src/components/vehicle-calculation.tsx:43–45`

### 10 · P3 · Olika maxgränser för körsträcka

**Validering** · Flöde 11, 12

2 000 001 km passerade CSV. Formuläret stannar vid 2 miljoner medan import och server tillåter 3 miljoner.

**Åtgärd och omprov** · Dela gräns och enhet. Prova värden under, på och över gränsen i formulär, import och server.

Valideringsprov · `src/components/dealer-workspace.tsx:398, src/lib/data/actions.ts:97–106 och stock-import.mjs:115`

### 11 · P1 · Kolumnordningen kan ändra försäljningspriset

**Validering** · Flöde 11, 12, 15

Med Pris först lagrades 10 000 kr för en bil inköpt för 120 000 kr. Med Försäljningspris först föreslogs 159 000 kr. Båda förslagen validerades utan särskild varning. Förhandsgranskning och manuellt val finns.

**Åtgärd och omprov** · Kräv uttryckligt val mellan konkurrerande priskolumner. Vänd ordningen, kontrollera lagrat pris och föreslaget pris i nästa affär. Prova också en entydig fil.

PGlite · `src/lib/data/stock-import.mjs:5–16,49–52 och src/components/stock-import.tsx:54,111–124`

### 12 · P1 · Felplacerat mellanslag godtas som belopp

**Validering** · Flöde 24

På mobil blev inmatningen ”100 50” ett förslag på 10 050,00 kr. Bekräftelse återstod. Noll betalningar skrevs.

**Åtgärd och omprov** · Godta 10 050,00 och 100,50 men stoppa ”100 50”. Kontrollera belopp i öre. Jämför reglerna med fakturabetalning och import.

Chromium · `src/components/deal-fulfilment.tsx:37–45`

### 13 · P1 · Vald affär kan försvinna ur finansanmälan

**Kopplingsfel** · Flöde 15, 27

Direkt inskick innehöll affärens id. Ny sökning utan nytt val eller en ny kopia av samma företagsdata gav ett anrop utan id. Beloppet 150 000 kr låg kvar. Hjälptexten ändrades.

**Åtgärd och omprov** · Separera sökresultat från valt ärende. Kräv aktivt bortval eller nytt godkännande efter omkontroll. Prova båda fallen och avsiktligt fristående behov.

Chromium med simulerat svar · `src/components/finance-request-form.tsx:29–59`

### 14 · P1 · Avbruten affär kan få nytt finansärende

**Regelrisk** · Flöde 25, 27

Väljaren visade inte status. Efter avbrott lagrade databasen samtidigt cancelled för affären och intake för den nya förfrågan. Inget skickades till bank.

**Åtgärd och omprov** · Besluta om efterhandsärenden tillåts. Stoppa kopplingen eller visa status och kräv skäl. Prova avbrott mellan val och inskick samt återförsök av ett sparat ärende.

Chromium + PGlite · `src/components/dealer-registers.tsx:25–29 och supabase/migrations/20261015214221_dealer_create_idempotency.sql:67–83`

### 15 · P2 · CRM visar tom lista vid läsfel

**Visningsfel** · Flöde 14

Kontaktlogg och uppföljningar visade både fel och besked om att inga rader fanns. Även tidigare rader kan försvinna vid misslyckad sidväxling.

**Åtgärd och omprov** · Visa tomläge först efter lyckad läsning. Prova fel på första och nästa sida, lyckat nytt försök och ändrad behörighet separat.

Chromium med simulerat fel · `src/components/customer-contact-log.tsx:43–54,117,139–156`

### 16 · P2 · Intern anteckning syns inte i kundkortet

**Visningsfel** · Flöde 14

Skapandefunktionen sparar texten. Registervyn fick kunden med ”Ring vid lunch”. Varken listan eller dialogen visade texten. Kontaktloggen avser andra uppgifter.

**Åtgärd och omprov** · Visa anteckning separat för rätt roller. Prova spara, öppna på nytt, rätta och kontrollera att texten stannar internt.

Chromium + kod · `src/components/customer-create-form.tsx:22–31, dealer-workspace.tsx:249,262,273 och src/lib/data/register-actions.ts:87`

### 17 · P2 · Escape tömmer tre formulär utan fråga

**Utkast förloras** · Flöde 11, 14, 27

Registreringsnummer, kundnamn och finansbelopp var tomma efter stängning och återöppning på 390 respektive 1 440 px. Sex av sex försök. Det gällde osparade värden.

**Åtgärd och omprov** · Fråga innan ändringar kastas. Låt tomma formulär stängas direkt. Prova Escape, klick utanför och företagsbyte utan överföring av data mellan företag.

Chromium · `src/components/dealer-workspace.tsx:335–344`

### 18 · P3 · CSV-felet hänvisar till fel fysisk rad

**Visningsfel** · Flöde 11

Rubrik på rad 1, tom rad 2 och ogiltig körsträcka på rad 3 gav fel för rad 2. Importen stoppades korrekt.

**Åtgärd och omprov** · Behåll fysiskt radnummer och visa registreringsnummer. Prova flera tomrader och citerade radbrytningar.

Importprov · `src/lib/data/stock-import.mjs:34–43`

### 19 · P1 · Intresseanmälan kan gå till en annan handlare än den som visas

**Kopplingsfel** · Flöde 28

Säljaren öppnade Visa intresse för en Volvo V60 hos A, skrev text och kryssade i samtycke. Efter sökning syntes bara samma modell hos B. Formuläret angav bara bilmodell. Skicka gav fortfarande annons A i det simulerade anropet. Inget skickades externt.

**Åtgärd och omprov** · Visa handlare, annonsreferens och pris i formuläret. Kräv nytt val och nytt samtycke när vald annons försvinner. Prova sökning, sidbyte och uppdatering med två identiska bilar.

Chromium 390 px · `src/components/dealer-network.tsx:17,28–31,37–41`

### 20 · P1 · Väntande PDF försvinner hos handlaren men kan ännu signeras

**Spårbarhet** · Flöde 21, 23, 26

Efter 20 uppladdningar på samma affär syntes den första som väntande. Efter nummer 21 visades fortfarande 20, den första saknades och dokumentöversikten visade noll. Direkt läsning gav pending. Gästens ursprungliga testlänk fungerade och efter signering visade arkivet ett dokument. Återkallelse från listan kräver att dokumentet kan väljas.

**Åtgärd och omprov** · Inför sidindelning och ett filter för alla väntande dokument. Prova 20, 21 och 41 filer. Återkalla äldsta länken från handlarvyn och kontrollera att kunden får rätt besked. Prova även slutförd signering.

Uppladdningsrutt + PGlite med simulerad lagring och mejl · `supabase/migrations/20261113104040_uploaded_pdf_signing.sql:50 och src/components/uploaded-pdf-signing.tsx:39–42,55–64`

### 21 · P2 · Inköpsdatum flyttas en dag i vissa tidszoner

**Visningsfel** · Flöde 11, 12

I demon visade samma Volvo 2026-10-01 i Stockholm och 2026-09-30 i New York. Ett datum utan klockslag blir en tidpunkt som formateras i lokal tidszon. Visningen ändrades, lagrat datum var oförändrat.

**Åtgärd och omprov** · Hantera kalenderdatum separat från tidsstämplar. Kontrollera samma inköp i Stockholm, UTC och New York, även vid månadsskifte.

Chromium 375 px · `src/components/dealer-workspace.tsx:74,263,273 och src/app/demo/page.tsx`

### 22 · P3 · Avtalskunden möts av handlarens inloggningstext

**Vägledning** · Flöde 4, 23

Länken till /my-contracts med avtalsreferens visade ”Logga in till ditt företags lager, kunder och affärer”. Kundofferten har egen vägledning. Avtalsreferensen fanns kvar även i länken till glömt lösenord.

**Åtgärd och omprov** · Visa kundtext för både avtalslistan och ett valt avtal. Prova med och utan avtalsreferens och jämför med offertlänken.

Chromium · `src/app/login/page.tsx:25–28`

### 23 · P2 · Säljaren uppmanas skicka avtal som behöver en annan roll

**Vägledning** · Flöde 7, 10, 15, 20

Vägledningen för sales säger att säljaren ska skicka för signering. I direktflödet sparar säljaren affären och behöver sedan ägare eller administratör. Det riktade rollprovet bekräftade ett sparanrop och noll utskick.

**Åtgärd och omprov** · Beskriv överlämningen före registrering och visa vem som kan ta över. Prova hela kedjan med säljare och administratör i två fönster.

Kod + Chromium · `src/components/dealer-getting-started.tsx:17–20, direct-deal-form.tsx:125,163 och tests/direct-deal-ui.test.mjs:91`

### 24 · P2 · Misslyckad uppdatering tömmer påbörjad avtalsmall

**Utkast förloras** · Flöde 19

En ägare skrev mallnamn och egna avtalsvillkor. Vid simulerat läsfel efter Uppdatera avtalsmallar visades både fel och ”Inga avtalsmallar att visa”. När nästa hämtning lyckades var båda fälten tomma.

**Åtgärd och omprov** · Skilj tillfälligt nätfel från ändrad åtkomst. Behåll utkast under omförsök inom samma företag och visa tomläge bara vid lyckad läsning. Prova att båda texterna återkommer.

Chromium · `src/components/contract-template-workspace.tsx:17–18,26–29`

### 25 · P2 · Uppdatera annonskonto raderar osparad annonstext och bildval

**Utkast förloras** · Flöde 29

Vid 390 px valde ägaren en bil, skrev egen rubrik och beskrivning och markerade en bild. Efter lyckad uppdatering stod Volvo V60 i rubriken, beskrivningen var tom och bilden avmarkerad. Noll anrop för skapande, sparande eller utskick.

**Åtgärd och omprov** · Separera statusuppdatering från omläsning av redigeraren. Fråga innan ändringar ersätts. Upprepa med ny och befintlig annons och ändrat lagerpris.

Chromium · `src/components/advertising-workspace.tsx:77–88,110–115,279,287–290`

## Övriga förbättringar

### B1 · P2 · Fristående rättelse av kunduppgifter är svår att hitta

**Förbättring** · Flöde 14, 15

Kundkortet öppnar kontaktloggen. Befintliga kunduppgifter kan kompletteras i direktflödet. Ingen separat redigering hittades från kundlistan.

**Åtgärd och omprov** · Ge avsedda roller en tydlig rättelseväg. Kontrollera att ny kundinformation används framåt och att gamla avtalsversioner bevaras.

Kod · `src/components/dealer-workspace.tsx:249,262,273 och direct-deal-form.tsx:114–123,176`

### B2 · P3 · Översikten kan hämta upp till 500 bilar för att visa fem

**Förbättring** · Flöde 10, 11

Översikten anropar lagerfunktionen. Lagerregistret har egen sidindelning och importens dubblettkontroll är separat. Ingen faktisk fördröjning i drift har mätts.

**Åtgärd och omprov** · Mät med 5, 500 och 5 000 bilar. Begränsa översiktens svar till de fem poster som visas och kontrollera totalsiffrorna separat.

Kod · `src/lib/data/workspace.ts:46–65, src/components/dealer-workspace.tsx:245 och supabase/migrations/20261015205827_internal_vehicle_financial_visibility.sql:32`

## Fel i ordinarie testkörning

### T1 · P1 · Förnyelseprovet kör migreringar i fel ordning

**Testfel** · Flöde 23, 26

Ordinarie PostgreSQL-prov stannade. En funktion saknades. Med kronologisk uppgradering och det tillagda fältet approval_method = drawn klarades 14 av 14 i diagnosen. Övriga jämförda värden var lika.

**Åtgärd och omprov** · Separera historiskt prov och uppgradering till aktuellt schema. Lägg till tidsgräns. Kör oförändrad standardmatris efter rättning.

PostgreSQL 17.6 · `tests/customer-document-renewal-native.mjs:17,37,44`

### T2 · P1 · Testet av kund och finans saknar databasförberedelse

**Testfel** · Flöde 14, 27

Matrisen startar med tom databas. Efter testets egen förberedelse klarades 4 av 4 separat.

**Åtgärd och omprov** · Kör förberedelsen i matrisen och verifiera från tom testdatabas.

PostgreSQL 17.6 · `tests/dealer-create-db/cross-layer.mjs:6 och scripts/test-matrix.mjs:6–9,45–49`

### T3 · P1 · Betalningsprovet väntar sig äldre felsvar

**Testfel** · Flöde 18, 24

Återanvänd bankreferens avvisades med ny text. Avräkning gav krav på avtal i stället för saknat stöd. Med justerade förväntningar gick 14 grupper igenom.

**Åtgärd och omprov** · Bekräfta regeln, kontrollera stabila felkoder och oförändrat saldo. Kör sedan om originalmatrisen.

PostgreSQL 17.6 · `tests/deal-fulfilment-db/schema.mjs:23,40`

## Testunderlag och begränsningar

Projektet är trafexa-auto, commit `3657a8d2970f5fbf69cb6af6793abcc99ac2cfaf`. Granskningen bygger på lokalt byggd Next.js 16.4.3, Node 24.22.1, Chromium, testdubblar, isolerad SQL och tidigare körning i PostgreSQL 17.6. Ingen driftsättning ingick. Projektets 21 sidfiler och 39 ruttfiler grupperas efter användaruppgift. De 33 raderna täcker de identifierade flödesfamiljerna. Enskilda kombinationer av roll, enhet, samtidighet och integration återstår.

| Underlag | Resultat | Tolkning |
|---|---|---|
| Tidigare bygge och typkontroll | Godkända | npm run build och npm run typecheck |
| Tidigare huvudsvit och databassvit | 2 528/2 528 respektive 450/450 | Överlappande underlag. Summeras inte med den nya körningen. |
| Tidigare separat PostgreSQL-matris | 26/29 testfiler | Två fel och ett avbrutet prov. Diagnoskörningarna för T1–T3 ändrar inte originalresultatet. |
| Tredje granskningen | 963/963 i 92 filer | Tidigare urval. Körningarna överlappar och ska inte summeras. |
| Ny typkontroll | Godkänd | npm run typecheck |
| Nytt riktat urval | 778/778 i 65 filer | Inga överhopp, avbrott eller underkända fall. Filförteckning per flöde nedan. |
| Kompletterande observationer | Nio lokala observationsskript | Åtta nya fynd återgavs i egna prov. Fynd 32 bygger på kodjämförelse med stöd av lokala tester. Ett avslutat prov innebär inte att avvikelsen är rättad. |

**Tidigare verifierade slutlägen.** Ansökan med förlorat svar i öppen flik gav en sparad rad. Direktförsäljning nådde en sparad utskickskö på två skärmbredder. I ett separat gästflöde fungerade båda signeringsordningarna från offert till original, manuell betalning och leverans. Förnyad läslänk gav samma original utan extra signatur eller betalning. Två samtidiga prisändringar med samma startvärde kunde inte skriva över varandra i SQL-provet. Dokumentregistret hanterade 53 rader och betalningsexporten 51 poster.

**Konto och drift.** En lokal testkonfiguration gav nu HTTP 200 på inloggningssidan. Den tidigare felkoden 500 vid saknade inställningar räknas därför inte som produktfel. Full Supabase-start avbröts tidigare vid projektets diskgräns på 4 GiB. Lokal bootstrap, miljökontroll och jämförelse av genererade databastyper återstår. Rollproven använde syntetiska användare. Kör en sammanhängande resa med två testkonton från ansökan till hämtat original.

**Tjänster utanför appen.** Prova aktivering, signeringsmejl, förnyelse, fakturamejl och studs i separata testinkorgar. Verifiera Blockets tidsstyrning, förnyad beredskap och kvitto efter avbruten publicering. Ingen färdig Wayke-transport hittades i denna version. Kontrollera partnerns faktiska mottagande, bankavstämning, prestanda med större lager samt samlad återläsning av metadata, behörigheter, bevis och filer. Lokal återläsning av ett arkivpaket lyckades.

**Avgränsning.** Endast granskningsmaterial har lagts till. Testservern avslutades. Inga ändringar i produktkod eller ordinarie tester och inga externa publiceringar. Frekvens och ekonomisk skada i drift är okända.

## Upprepa observationerna

Kör från projektroten med projektets Node 24, installerade beroenden och förberedda testverktyg. Använd syntetiska värden och en lokalt byggd testmiljö. Läs utskrifterna och jämför med respektive fynd.

| Fynd | Prov | Kontrollpunkt |
|---|---|---|
| 12, 26 | [inbytesbetalning.mjs](verification/inbytesbetalning.mjs) | Beloppsformat samt ändrat saldo och betalningstyp i Chromium. Ingen bekräftelse. |
| 27 | [offerttecken.mjs](verification/offerttecken.mjs) | Fyra SQL-versioner och ordinarie PDF-rutt med simulerad företagskontext |
| 28 | [kundforfragan.mjs](verification/kundforfragan.mjs) | Webbläsare kopplad till SQL via testfunktioner. Jämför id samt antal förfrågningar och kundkort. |
| 29–30 | [natverk.mjs](verification/natverk.mjs) | Webbläsare med testkoppling till SQL, tappat kvitto och 103 samtal |
| 31 | [annons.mjs](verification/annons.mjs) | Jämför bilval, redigerare och simulerat utkast utan publicering |
| 32 | [Pappersflöde](../src/components/paper-sale-form.tsx) och [leverans](../src/components/deal-fulfilment.tsx) | Jämför granskning och kvitto, inga kanalbesked ingick |
| 33–34 | [inbytesoffert.mjs](verification/inbytesoffert.mjs) | Tre syntetiska offerter i Chromium och utdrag via pdftotext |
| 11, 14, 18 | [flodesprov.mjs](verification/flodesprov.mjs) | Import, finans och felrad i lokal SQL eller validerare |
| 13, 14, 16, 17 | [arbetsyta.mjs](verification/arbetsyta.mjs) | Affärsval, anteckning och Escape |
| 19 | [natverk.mjs](verification/natverk.mjs) | Endast B visas, anropet avser A |
| 20 | [pdfhistorik.mjs](verification/pdfhistorik.mjs) | 20 → 21 filer, pending → completed, arkiv 0 → 1 |
| 21, 22 | [webb.cjs](verification/webb.cjs) | Datum och kundtext i två tidszoner på lokal server |
| 23 | [direct-deal-ui.test.mjs](../tests/direct-deal-ui.test.mjs) | Jämför provet ”a sales actor” med säljarens vägledning |
| 24 | [avtalsmall.mjs](verification/avtalsmall.mjs) | Misslyckad omläsning, lyckat nytt försök, två tomma fält |
| 25 | [annons.mjs](verification/annons.mjs) | Rubrik, beskrivning och bildval efter kontoåterläsning |

```sh
node docs/verification/offerttecken.mjs
node --test --test-concurrency=1 docs/verification/{inbytesbetalning,inbytesoffert,kundforfragan}.mjs
node docs/verification/flodesprov.mjs
node docs/verification/arbetsyta.mjs
node --test --test-concurrency=1 docs/verification/{natverk,pdfhistorik,avtalsmall,annons}.mjs
node --test --test-name-pattern='a sales actor' tests/direct-deal-ui.test.mjs
```

För webbprovet startades det lokala bygget med testvärden i en separat terminal. Ingen Supabase-tjänst behövs för de anonyma sidorna i detta prov.

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=local-fixture-only NEXT_PUBLIC_APP_URL=http://127.0.0.1:3110 node_modules/.bin/next start -H 127.0.0.1 -p 3110
# I en annan terminal
node docs/verification/webb.cjs
```

[Första granskningen](FLODESGRANSKNING.md) och [fördjupningen](FORDJUPAD_FLODESGRANSKNING.md) innehåller längre beskrivningar för 1–18. Den förklarade skillnaden i signaturhistoriken i fördjupningen ersätter den öppna frågan i första rapporten.

## Körda testfiler i fjärde granskningen

Varje fil kördes separat med `node --test tests/<namn>.test.mjs`. Antal godkända fall anges i parentes.

| Flöde | Testfiler |
|---:|---|
| 1 | `cookie-ui` (4), `policy-revision` (2) |
| 2 | `public-application-ui` (7) |
| 3 | `account-invitation-send-actions` (5), `account-invitation-recovery-db` (3) |
| 4 | `account-journey-ui` (28), `admin-login-navigation` (5) |
| 5 | `account-access-routing` (7) |
| 6 | `company-invitations-navigation` (13), `company-context-download-status` (3) |
| 7 | `company-ownership-ui` (16), `company-branches-ui` (14), `company-team-ui` (24) |
| 8 | `company-store-profile-ui` (30) |
| 9 | `public-dealer-store-ui` (19) |
| 10 | `dealer-workspace-ux` (17), `dealer-register-refresh-ui` (6) |
| 11 | `stock-import-ui` (7), `register-ui` (55) |
| 12 | `vehicle-form-pending-ui` (3), `vehicle-photo-ui` (9) |
| 13 | `vehicle-calculation-ui` (13), `vehicle-cost-create-ui` (4) |
| 14 | `customer-leads-ui` (9), `crm-ui` (10) |
| 15 | `compact-deals-ui` (44), `dealer-modal-continuity-ui` (3) |
| 16 | `offer-review-ui` (11), `offer-archive-ui` (19) |
| 17 | `deal-cancellation-ui` (6), `stock-agreement-lifecycle-db` (5) |
| 18 | `trade-in-ui` (8), `trade-in-purchase-ui` (32) |
| 19 | `pdf-template-ui` (9) |
| 20 | `signing-ui` (13), `signature-keyboard-ui` (3) |
| 21 | `uploaded-pdf-ui` (17) |
| 22 | `paper-sales-ui` (2) |
| 23 | `customer-contract-deeplink-ui` (3), `customer-document-renewal-ui` (36), `customer-email-delivery-ui` (24), `guest-customer-ui` (24) |
| 24 | `deal-fulfilment-actions` (7) |
| 25 | `deal-archive-ui` (7) |
| 26 | `contract-archive-ui` (90), `document-hub-ui` (7) |
| 27 | `finance-history-ui` (4), `dealer-finance-access-ui` (10) |
| 28 | `dealer-network-pagination-db` (1), `dealer-network-validation` (2) |
| 29 | `advertising-navigation` (2), `dealer-advertising-continuity-ui` (2) |
| 30 | `advertising-usage-csv` (3), `advertising-billing-csv` (3), `advertising-corrections-csv` (4) |
| 31 | `advertising-credit-pdf` (4), `advertising-issued-pdf` (5), `advertising-invoice-pdf` (5), `advertising-vat-pdf` (4) |
| 32 | `advertising-financial-pdf` (4), `advertising-financial-download` (6), `advertising-invoice-email-webhook-route` (4) |
| 33 | `admin-header-ui` (3), `platform-memberships-ui` (20), `email-delivery-ui` (9) |

## Tidigare urval i tredje granskningen

Varje fil kördes separat med `node --test tests/<namn>.test.mjs`. Antal godkända fall anges i parentes.

| Flöde | Testfiler |
|---:|---|
| 1 | `cookie-ui` (4), `policy-revision` (2) |
| 2 | `demo-requests` (14), `web-intake-ui` (3) |
| 3 | `account-approval-actions` (11), `account-invitation-renew-actions` (5) |
| 4 | `account-activation-cross-device` (3), `auth-recovery` (12), `password-session-warning` (2) |
| 5 | `account-access-routing` (7) |
| 6 | `company-context` (15), `company-invitations-navigation` (13) |
| 7 | `company-team` (21), `company-ownership` (10), `company-branches` (11) |
| 8 | `company-store-profile-http` (5), `company-store-profile` (14) |
| 9 | `public-dealer-store` (9), `public-dealer-store-media` (10) |
| 10 | `workspace-deal-progress` (2), `dealer-journey-continuity` (4) |
| 11 | `stock-import` (16), `stock-import-actions` (5), `register-actions` (15) |
| 12 | `vehicle-photos` (19), `purchase-condition-actions` (8) |
| 13 | `vehicle-calculation` (8), `vehicle-cost-create-actions` (6) |
| 14 | `customer-contact-actions` (10), `lead-actions` (12) |
| 15 | `direct-deal-backend` (8), `direct-deal-browser-journey` (2), `direct-deal-ui` (27) |
| 16 | `offer-review-actions` (15), `offer-pdf` (11) |
| 17 | `stock-agreement-lifecycle-db` (5), `deal-cancellation-actions` (6) |
| 18 | `trade-in-settlement` (9), `trade-in-settlement-browser` (2) |
| 19 | `pdf-templates` (11), `pdf-template-ui` (9), `contract-ui` (20) |
| 20 | `dealer-guest-complete-journey` (3), `contract-signing-actions` (5) |
| 21 | `uploaded-pdf-signing` (17), `uploaded-pdf-repair` (8) |
| 22 | `paper-sales-actions` (4), `paper-sales` (4) |
| 23 | `customer-contract-deeplink-routing` (5), `guest-document-link-cross-device` (1), `customer-document-renewal-actions` (7) |
| 24 | `deal-fulfilment-actions` (7), `deal-fulfilment-ui` (24) |
| 25 | `deal-archives` (5), `deal-removal-actions` (2) |
| 26 | `contract-backup-roundtrip` (1), `document-hub-db` (9) |
| 27 | `finance-history-actions` (5), `finance-request-form-ui` (11) |
| 28 | `dealer-network-db` (2), `dealer-network-pagination-actions` (3), `dealer-network-ui` (12) |
| 29 | `advertising-provider-v5` (19), `advertising-worker` (24), `blocket-runtime` (14), `advertising-ui` (19) |
| 30 | `advertising-billing-actions` (8), `advertising-corrections-actions` (6), `advertising-usage-actions` (3), `advertising-program-ui` (8), `advertising-billing-ui` (17), `advertising-corrections-ui` (11), `advertising-usage-ui` (4) |
| 31 | `advertising-invoice-actions` (6), `advertising-issuance-actions` (6), `advertising-credit-actions` (6), `advertising-vat-allocation` (6), `advertising-invoice-ui` (12), `advertising-credit-ui` (14), `advertising-financial-ui` (14), `advertising-issuance-ui` (17) |
| 32 | `advertising-invoice-email-webhook-route` (4), `advertising-payment-actions` (7), `advertising-payment-export` (10), `advertising-receivables-actions` (7), `advertising-payment-ui` (46), `advertising-invoice-email-ui` (21), `advertising-receivables-ui` (26) |
| 33 | `platform-overview-actions` (6), `platform-membership-actions` (13), `email-queue-observability` (3), `platform-admin-ui` (70) |
