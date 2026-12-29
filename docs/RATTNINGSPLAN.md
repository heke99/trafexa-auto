# Trafexa · Rättningsplan för alla 39 punkter

**Startläge** · 0 av 39 verifierade i rättningsarbetet. 34 fynd, två förbättringsförslag och tre testfel. Underlag är version `3657a8d`. Kontrollera aktuell version före start. Alla ID motsvarar [granskningen](SAMLAD_FLODESGRANSKNING.md) och [felregistret](FELREGISTER.html). [Arbetsloggen](RATTNINGSLOGG.md) följer rättningar, nytillkomna fel och beslut.

**Utfall i arbetskopian** · 39 av 39 punkter och 15 tillkommande fel har klarat riktade lokala omprov. [Rättningsloggen](RATTNINGSLOGG.md) visar provade delar av alla 33 flödesområden, godkända verksamhetsbeslut och [återstående kontroller före lansering](RATTNINGSLOGG.md#kvar-före-lansering).

**Första passet** · Samordnaren börjar med T1–T3. Samtidigt börjar A med betalningstypen i punkt 26, B med offertens PDF i punkt 27 och C med prisimporten i punkt 11. Första målet är fyra resultat som kan visas upp tillsammans. Testmatrisen fungerar från tom databas, en betalning stannar hos rätt part, en sparad offert går att hämta och rätt pris hamnar i lagret.

| Steg | Resultat | Q · samordning | A · affär och ekonomi | B · dokument och kund | C · lager och kanaler |
|---|---|---|---|---|---|
| 0 | Baslinje, arbetsfördelning och beslut | Gemensam start | D2, D3 | D1, D4 | D5 |
| 1 | Första rättningar och fungerande testmiljö | T1 → T2 → T3 | 26 | 27 | 11 |
| 2 | Övriga P1 | Omprov och integration | 12 → 13 → 14 → 2 | 20 → 1 | 19 |
| 3 | Sammanhängande ärenden | Omprov och integration | 3 → 33 → 34 | 4 → 28 → 15 → 16 → B1 | 29 → 30 → 31 → 32 |
| 4 | Bevarat arbete och tydliga nästa steg | Omprov och integration | 5 → 23 → 8 | 17 → 24 → 22 | 25 → 6 → 21 |
| 5 | Konsekventa regler och prestanda | Omprov och integration | B2 | 7 → 9 | 10 → 18 |
| 6 | Slutprov i alla 33 flödesområden | Gemensam verifiering och beslut om beredskap | Betalning, finans, faktura | Kund, avtal, arkiv | Lager, nätverk, annonser |

Pilarna anger rekommenderad arbetsordning inom ett spår. Spåren kan löpa parallellt. Q samordnar och granskar. Om färre agenter används går samma plan att köra i nummerordning efter steg. En ledig agent tar ett oberoende omprov eller nästa lediga punkt efter avstämning med Q.

## Steg 0 · Gör arbetet reproducerbart

1. **Q** kontrollerar gren, aktuell revision, lokala ändringar, `AGENTS.md` och relevanta Next.js-guider. Se till att alla har samma rapporter och observationsprov, även om underlaget ännu bara finns lokalt. Läs [befintlig plan](PLAN_PROGRESS.md) för pågående arbeten.
2. **Q** registrerar utfallet före ändringar. Förra granskningen hade 778 godkända riktade fall, samtidigt som endast 26 av 29 filer i den tidigare separata PostgreSQL-körningen var godkända. Dessa är historiska mätpunkter. Spara nya resultat per revision.
3. **A, B och C** tar var sin punkt i loggen. Använd separata arbetskopior vid parallell kodändring. Q fördelar gemensamma filer, bland annat `dealer-workspace.tsx`, delad beloppsvalidering och databasens genererade typer. En skribent åt gången per gemensam fil. Numrera nya migreringar i överenskommen ordning. Kör aldrig samma PostgreSQL-testbehållare samtidigt.
4. **Q** ordnar isolerade testdata med två företag, handlare, säljare, ekonom, administratör och kund. Använd simulerade mottagare för utveckling. Planera separata prov för testinkorgar och leverantörernas testmiljöer. Skriv inte om äldre avtal, kvitton, betalningar eller kundposter för att få ett test att gå igenom.

### Beslut godkända av beställaren den 29 december 2026

Förslagen nedan är planens ursprungliga alternativ. [Beslutsloggen](RATTNINGSLOGG.md#beslutslogg) anger godkänt utfall per punkt.

| ID | Ansvarig | Förslag att ta ställning till | Berör |
|---|---|---|---|
| D1 | Produktansvarig för försäljning | Behåll dagens reservationsregel. Visa bilstatus och skapa en uppgift vid accept utan reservation. Automatisk ny reservation kräver eget beslut. | 1 |
| D2 | Ekonomiansvarig | Stoppa nya köpfinansieringar på avbrutna affärer. Om efterhandsärenden behövs, definiera tillåten roll, skäl och särskild status. | 14 |
| D3 | Ansvarig för finanshandläggning | Utse mottagare och svarstid. Använd en intern inkorg om ingen befintlig rutin med mottagningskvitto kan verifieras. | 2, 3 |
| D4 | Ansvarig för kundregistret | Bekräfta vilka roller som får läsa anteckningar och rätta vilka fält. Behåll nuvarande rättigheter tills beslut finns. | 16, B1 |
| D5 | Lageransvarig | Fastställ gemensam kilometergräns. Inventera befintliga värden och de gränser som dokument, inbyte och kanaler klarar innan valet mellan två och tre miljoner km. | 10 |

## Instruktion till varje agent

> Ta nästa lediga ID i ditt spår. Läs ursprungsfyndet, kör det mot aktuell version och skriv ett test som visar felet. Rätta grundorsaken. Sök efter samma beteende i andra formulär, dokument, anrop och databasskrivningar som använder samma kod. Rätta också de nya fel du hittar eller orsakar enligt rutinen nedan. Kör om ursprungsfallet och angränsande flöden. Redovisa ändrade filer, före- och efterresultat, revision och kvarvarande hinder till Q. Fortsätt med nästa oberoende uppgift tills kön är tom.

### När ett nytt fel uppstår eller upptäcks

1. **Registrera direkt.** Använd ett unikt ID som `N-A-001`, koppla till ursprungspunkt och flödesnummer. Skriv minsta reproduktion, väntat och faktiskt utfall. Kontrollera om samma grundorsak redan finns. Q ansvarar för gemensam logg, agenten för att felet blir omhändertaget.
2. **Avgör vad som hänt.** Kör motsvarande fall med samma testdata på basversionen och arbetsversionen. Klassificera som orsakat av ändringen, tidigare befintligt eller ännu oklart. Klassificera testfel separat. Ett oklart resultat förblir öppet.
3. **Rätta med rätt prioritet.** Ett följdfel som den egna ändringen skapat rättas i samma arbete före integration, oavsett prioritet. Vid risk för fel belopp, mottagare, avtal, förlorade data eller dubbla bokningar pausas den berörda vägen direkt. Q flyttar upp felet först i kön. Andra spår fortsätter.
4. **Ta hand om befintliga fel också.** När felet ligger inom samma flöde tar den upptäckande agenten det direkt med eget test. Om en annan agent äger filen överlämnar Q uppgiften med namngiven mottagare och acceptansprov. Fristående fel får en egen ändring i samma rättningsomgång. De ingår i slutkontrollen även när grunduppgiften kan stängas separat.
5. **Omprova tills felet är borta.** Verifiera både den nya och den ursprungliga reproduktionen samt minst ett angränsande normalfall. När en gemensam funktion ändras, kör samtliga berörda flöden. Ett nytt fel i omprovet startar om rutinen. Vid hinder dokumenteras vad som saknas och nästa möjliga kontroll.
6. **Stäng med bevis.** En annan agent granskar ändringen på integrerad version. Q bockar av punkten först när alla orsakade följdfel är verifierade och rättningen håller där. Återöppna vid återfall. Ett fel som redan är rättat i en senare version får stängas med verifierande test och hänvisning till rättningen.

**Exempel** · Om ändringen i 26 gör att en delbetalning försvinner efter uppdatering, öppnar A `N-A-001` kopplat till 26. A återställer korrekt delbetalning, lägger till ett test för både hel och partiell avstämning och provar om 26. Q kontrollerar bankreferens och saldo efter omläsning innan båda kan stängas. Exemplet är fiktivt.

## Arbetskö punkt för punkt

Varje ruta är ett ursprungligt ID. P1 ska åtgärdas eller få sin beslutade regel införd först. P2 påverkar det dagliga arbetet. P3 gäller tydlighet och gränsfall. B är förbättringar och T är brister i testsviten. Flödesnumren kommer från [flödeskartan](SAMLAD_FLODESGRANSKNING.md).

### Steg 1 · Första P1-rättningarna och testmiljön

- [x] **T1 · Förnyelse av dokumentlänk** — Q · P1 · Flöde 23, 26\
  Dela upp historisk uppgradering och aktuell databas. Kör migreringar i ordning. Kontrollera fältet approval_method och äldre signaturvärden. Sätt tidsgräns.\
  **Godkänt när** · Båda vägarna körs klart. Parallell förnyelse ger samma original, ingen ny signatur eller betalning.

- [x] **T2 · Kund och finans i tom databas** — Q · P1 · Flöde 14, 27\
  Lägg testets förberedelse i den ordinarie matrisen. Isolera testdata mellan körningar.\
  **Godkänt när** · Kör från tom databas två gånger. Alla fyra delprov går igenom utan manuella steg.

- [x] **T3 · Betalning och leverans i PostgreSQL** — Q · P1 · Flöde 18, 24\
  Verifiera beslutad avtalsregel. Kontrollera stabil felkod och faktiskt saldo vid dubbel bankreferens och avräkning utan avtal. Rätta test eller produkt utifrån resultatet.\
  **Godkänt när** · En dubbel referens ger en bokning. Nekad avräkning lämnar saldot orört. Rätt underlag godtas. Alla 14 grupper verifieras.

- [x] **26 · Betalning byter kategori** — A · P1 · Flöde 18, 24\
  Bind utkast till affär, betalningstyp och version. Stoppa granskningen om en kollega redan stämt av posten. Visa vad som ändrats. Kräv nytt val utan att flytta bankuppgifter.\
  **Godkänt när** · Uppdatera med 3 000 kr ifyllt efter hel och partiell avstämning. Kundens belopp, referens och text hamnar aldrig på långivaren. Prova även manuellt byte.

- [x] **27 · Sparad offert saknar fungerande PDF** — B · P1 · Flöde 14, 16, 26\
  Kontrollera teckenstödet innan versionen låses. Lägg till lämpligt kompletterande typsnitt. Visa fält och tecken vid hinder. Ta fram en separat återhämtningsväg för redan sparade offerter.\
  **Godkänt när** · Prova Åsa Öberg, 李明 och bilsymbol i villkor. Namn återges exakt. Tecken som saknar stöd får begripligt besked före låsning. Inget nytt sparat underlag ger HTTP 500. Bevarade original ändras inte.

- [x] **11 · Priset styrs av kolumnordning** — C · P1 · Flöde 11, 12, 15\
  Stoppa automatisk mappning när flera rubriker matchar samma pris. Kräv aktivt val med exempelbelopp och validera valet även vid import.\
  **Godkänt när** · Prova Pris och Försäljningspris i båda ordningarna med 10 000 och 159 000 kr. Inget sparas utan val. Kontrollera lager och nästa affär efter valet.

**Kontroll efter steg 1** · Kör hela den ordinarie PostgreSQL-matrisen efter T1–T3. Vid oförändrad matris ska 29 av 29 filer lyckas. Nya tester räknas också. En rättning får aldrig bestå i att hoppa över ett prov eller göra kontrollen svagare.

### Steg 2 · Övriga P1-fynd

- [x] **12 · Tvetydiga belopp** — A · P1 · Flöde 24\
  Inför en gemensam tolkning av svenska belopp. Validera gruppering före normalisering och spara exakta ören. Samordna med C för importen.\
  **Godkänt när** · 100 50 stoppas. 100,50 ger 10 050 öre och 10 050,00 ger 1 005 000 öre. Jämför betalning, faktura och CSV. Kontrollera avvisning utan skrivning.

- [x] **13 · Finans tappar affär** — A · P1 · Flöde 15, 27\
  Håll affärsvalet separat från sökresultatet. Kontrollera samma id på nytt vid ändrat underlag. Kräv aktivt bortval eller nytt val när kopplingen ändras.\
  **Godkänt när** · Med 150 000 kr ifyllt bevaras id efter avbruten sökning och identisk omläsning. Ändrad affär kräver ny granskning. Avsiktligt fristående behov fungerar.

- [x] **14 · Finans på avbruten affär** — A · P1 · Flöde 25, 27\
  Visa affärsstatus och tillämpa beslut D2 i både väljaren och databasen vid sparande. Bevara gamla kvitton.\
  **Godkänt när** · Avbryt i annan flik mellan val och inskick. Kontrollera beslutat utfall samt att återförsök av redan godkänd registrering ger samma kvitto.

- [x] **2 · Ansvar för finansärenden** — A · P1 · Flöde 27, 33\
  Koppla registreringen till arbetslista eller verifierad extern rutin enligt D3. Visa ärendenummer, ansvarig, svarstid, nästa aktivitet och avslut. Hantera utebliven mottagning.\
  **Godkänt när** · En registrering och ett återförsök ger ett ärende. Handläggaren kan ta över och avsluta. Handlaren ser återkoppling och räknaren stämmer med listan.

- [x] **20 · Väntande PDF försvinner** — B · P1 · Flöde 21, 23, 26\
  Inför sidindelning med stabil sortering och filter för väntande dokument. Gör äldre länkar åtkomliga för uppföljning och återkallelse. Låt arkivet särskilja väntande och signerade dokument.\
  **Godkänt när** · Prova 20, 21 och 41 PDF:er. Återkalla äldsta länken via handlarvyn och kontrollera kundvyn. Signera en annan och verifiera ett bevarat original.

- [x] **1 · Offertaccept och reservation** — B · P1 · Flöde 16, 17\
  Visa separata besked om accept, lagerstatus, sluttid och skyddad reservation för båda parter. Skapa säljuppgift när accept saknar reservation. Följ D1.\
  **Godkänt när** · Acceptera före och efter utgång, även med konkurrerande affär. Kontrollera kundkvitto, lager och säljuppgift. Ingen oavsiktlig ny reservation.

- [x] **19 · Fel mottagare i nätverket** — C · P1 · Flöde 28\
  Visa handlare, annonsreferens och pris i formuläret. Stoppa inskick och begär nytt val och samtycke när vald annons försvinner eller byter version.\
  **Godkänt när** · Två likadana Volvo hos A och B. Sök, bläddra och uppdatera efter valet. Ingen skrivning med gammalt samtycke. Efter nytt val går exakt ett meddelande till B.

**Kontroll efter steg 2** · Alla tio P1-fynd och tre testfel ska ha dokumenterade omprov. Prova att sälja samma bil, tappa svar och ändra saldo från en annan vy. Om ett systemberoende saknas fortsätter oberoende arbete medan berörd punkt är öppen.

### Steg 3 · Ärenden genom flera systemdelar

- [x] **3 · Finanshistorik** — A · P2 · Flöde 27\
  Återanvänd ärendenumret från punkt 2. Visa affärslänk för rätt roll och öppna registreringen direkt från kvittot.\
  **Godkänt när** · Två lika belopp samma dag kan skiljas åt. Från en äldre sida med över 50 poster visas rätt nytt ärende.

- [x] **33 · Mellanskillnad vid inbyte** — A · P2 · Flöde 16, 18, 23\
  Visa både bilpriset och vem som ska betala vilket belopp i sista bekräftelsen. Använd samma frysta underlag i kundvy, PDF och betalning.\
  **Godkänt när** · Med bilpris 125 000 kr och skuld 25 000 kr ska tre fall visa att kunden får 25 000 kr, går jämnt ut eller betalar 50 000 kr.

- [x] **34 · Skuldens kontrollstatus** — A · P2 · Flöde 16, 18, 20, 23\
  Skriv skuld enligt inbytesunderlaget i kundvy, offert och avtal. Ange vilken kontroll som faktiskt gjorts. Ändra texten framåt i nya versioner.\
  **Godkänt när** · Prova skuld noll och positiv skuld. Läs ut text ur både offert- och avtals-PDF. Ingen antydan om kreditgivarkontroll utan belägg.

- [x] **4 · Webbansökan efter omladdning** — B · P2 · Flöde 2, 3\
  Spara tidsbegränsad försöksreferens i fliken för oklart utfall. Undvik formulärtext i webbläsarlagring. Erbjud att kontrollera tidigare kvitto.\
  **Godkänt när** · Spara i databasen, tappa svaret, ladda om och skicka igen. Kräv en rad och samma kvitto. En avsiktligt ny ansökan ska kunna göras.

- [x] **28 · Dubbla kundkort och förfrågningar** — B · P2 · Flöde 14\
  Anpassa återförsöket i punkt 4 till inloggad användare och företag. Återläs kvittot. Skilj ny förfrågan för befintlig kund från nytt kundkort.\
  **Godkänt när** · Tappa två svar och ladda om. Samma försök ger ett kundkort och en förfrågan. Prova ny avsiktlig förfrågan, företagsbyte och utgånget försök.

- [x] **15 · Tom lista vid CRM-fel** — B · P2 · Flöde 14\
  Skilj laddning, lyckad tom lista och fel. Låt användaren försöka från samma plats vid tillfälligt sidfel. Rensa uppgifter om åtkomsten ändras.\
  **Godkänt när** · Bryt första och nästa läsning i kontaktlogg och uppföljningar. Ingen falsk tomlista. Återupptagning ger rätt rader en gång.

- [x] **16 · Intern kundanteckning** — B · P2 · Flöde 14\
  Visa anteckningen på kundkortet för avsedda roller, separat från kontaktloggen. Kontrollera även dokumentutdata.\
  **Godkänt när** · Spara Ring vid lunch och öppna kunden igen. Anteckningen syns internt och saknas i kundens offert, avtal och mejl.

- [x] **B1 · Rätta kund utan ny affär** — B · P2 · Flöde 14, 15\
  Inför fristående redigering för befintliga godkända roller enligt D4. Kontrollera versionskonflikt och visa vad som kommer att ändras.\
  **Godkänt när** · Två användare rättar samma kund. Senaste ändring skrivs inte över av en gammal version. Nästa offert har rätt data och tidigare original är oförändrade.

- [x] **29 · Dubbla svar i nätverket** — C · P2 · Flöde 28\
  Låt både första kvittot och återförsök tömma just det bekräftade, oförändrade utkastet. Visa skickat svar och tid.\
  **Godkänt när** · Tappa kvittot, skicka samma försök igen och kontrollera ett sparat svar. Tomt svar kan inte skickas. En annan tråds text finns kvar.

- [x] **30 · Senaste svar hamnar sist** — C · P2 · Flöde 28\
  Sortera på senaste aktivitet med stabil ordning vid lika tider. Anpassa sidindelningen samtidigt och markera nya svar.\
  **Godkänt när** · Svara i äldsta av 103 samtal. Efter omläsning ligger det överst. Läs alla sidor och stäm av 103 unika trådar även vid samtidiga svar.

- [x] **31 · Pris i annonsutkast** — C · P2 · Flöde 11, 12, 29\
  Visa sparat annonspris och aktuellt lagerpris separat med differens. Bekräfta ändringen när den är relevant. Läs om före publicering.\
  **Godkänt när** · 289 000 kr i annons och 249 000 kr i lager visar 40 000 kr skillnad. Prova höjning, sänkning, oförändrat pris och enbart textändring.

- [x] **32 · Avpublicering efter försäljning** — C · P2 · Flöde 12, 22, 24, 29\
  Ge pappersförsäljning och ordinarie leverans samma påminnelse och ansvarig uppgift per kanal. Särskilj såld bil, begärd avpublicering och bekräftat borttagande.\
  **Godkänt när** · Testa båda vägarna, redan såld bil, två kanaler och tappat kanalsvar. Kvarstående uppgift är synlig tills borttagandet har verifierats.

**Kontroll efter steg 3** · Kontrollera hela kedjan från kundkort till finans, dokument, avstämning och annonsstatus. B samordnar ändringar i delade dokumentfiler med A. C återanvänder prisregeln från 11 och betalningsformatet från 12.

### Steg 4 · Arbetsytan och osparade uppgifter

- [x] **5 · Inaktuella antal på översikten** — A · P2 · Flöde 10, 20\
  Hämta behovet av uppdatering oberoende av de fyra synliga affärerna. Visa senaste lyckade hämtning och gör begränsade återförsök.\
  **Godkänt när** · Låt enbart femte affären vänta på signatur. Bryt nätet och återanslut. Lista, reservationer och totalsiffror återgår till samma läge.

- [x] **23 · Säljarens överlämning** — A · P2 · Flöde 7, 10, 15, 20\
  Ange före registrering att säljaren sparar och vem som får godkänna och skicka. Visa nästa ansvariga roll efter sparande.\
  **Godkänt när** · Säljare förbereder och administratör skickar från en annan vy. En affär och ett utskick, utan utökade rättigheter.

- [x] **8 · Nästa steg i affären** — A · P2 · Flöde 15, 16, 17, 20, 21, 22, 24\
  Prioritera rätt åtgärd för status och roll. Förklara konsekvenserna av strukturerat avtal, fristående PDF och papper innan användaren väljer.\
  **Godkänt när** · Säljare och ekonom hittar nästa steg på mobil utan muspekning. Kontrollera offert, reservation, signering, betalning och leverans.

- [x] **17 · Osparade dialoger** — B · P2 · Flöde 11, 14, 27\
  Inför en gemensam kontroll av ändrade värden vid Escape, stängning, klick utanför och navigering. Skydda även pågående eller oklara sparanden.\
  **Godkänt när** · Testa fordons-, kund- och finansdialog på 390 och 1 440 px. Avbryt stängning behåller data. Tom dialog stängs direkt. Inget utkast följer med till annat företag.

- [x] **24 · Avtalsmall tappas vid läsfel** — B · P2 · Flöde 19\
  Skilj redigerat utkast från den hämtade listan. Bevara text inom samma företag vid tillfälligt fel. Visa tomläge först efter en lyckad läsning.\
  **Godkänt när** · Skriv namn och villkor, simulera läsfel och försök igen. Båda fälten finns kvar. Vid ändrad åtkomst försvinner tidigare uppgifter.

- [x] **22 · Inloggning från kundavtal** — B · P3 · Flöde 4, 23\
  Ge avtalslistan och direktlänken korrekt kundtext. Behåll målet genom inloggning och lösenordsåterställning.\
  **Godkänt när** · Öppna med och utan avtalsreferens. Jämför offert, avtal och vanlig handlarinloggning. Kontrollera faktisk målsida efter återkomst.

- [x] **25 · Annonsutkast töms** — C · P2 · Flöde 29\
  Separera uppdatering av kontostatus från redigerade fält. Behåll text och bildval. Hantera ändrat pris enligt punkt 31.\
  **Godkänt när** · Uppdatera ny och befintlig annons på mobil. Rubrik, text och giltiga bilder ligger kvar. Inget sparas eller skickas av uppdateringen.

- [x] **6 · Kontakt från publik butik** — C · P2 · Flöde 9, 14\
  Lägg till unik publik annonsreferens och kopierbar kontaktväg. Markera när mejlappen öppnats. Visa mottagningskvitto endast vid faktisk registrering.\
  **Godkänt när** · Två likadana bilkort går att särskilja, även på telefon utan mejlapp. Kontrollera publicerade kontaktuppgifter och frånvaro av falskt CRM-kvitto.

- [x] **21 · Inköpsdatum förskjuts** — C · P2 · Flöde 11, 12\
  Hantera rena datum som kalenderdatum. Formatera tidsstämplar i avsedd tidszon. Granska fordonskort och övriga ställen som använder samma formatterare.\
  **Godkänt när** · 2026-10-01 förblir 1 oktober i Stockholm, UTC och New York. Prova även sommartidsbyte och årsskifte.

**Kontroll efter steg 4** · Prova återförsök, omladdning, stängning och byte av företag på mobil och dator. Q granskar gemensamma dialoger efter integration. Låt C använda samma stängningsbeteende för annonsutkast som B har infört i 17.

### Steg 5 · Enhetliga regler, demo och prestanda

- [x] **B2 · Översiktens lagerhämtning** — A · P3 · Flöde 10, 11\
  Mät med 5, 500 och 5 000 bilar. Ge översikten en begränsad fråga för fem rader. Behåll separata totalsiffror, register och dubblettkontroll.\
  **Godkänt när** · Dokumentera antal rader, svarsstorlek och tid före och efter. Fem rätt bilar visas. En dubblett utanför senaste 500 upptäcks fortfarande.

- [x] **7 · Missvisande PDF-demo** — B · P2 · Flöde 21\
  Använd ett lokalt exempel eller en tydlig läslägestext. Separera misslyckad listläsning från signeringsvalidering.\
  **Godkänt när** · Öppna första affären på 375 px utan fil. Ingen fråga om granskat original och inget skarpt anrop med demo-id. Kontrollera även verkligt läsfel i testmiljön.

- [x] **9 · Motstridig demo** — B · P3 · Flöde 10, 12, 13, 15\
  Samordna affärsantal, säljare, status och momsmodell. Skilj saknat avdragsunderlag från okänd momsmodell.\
  **Godkänt när** · Översikt, affär, fordonskort och kalkyl stämmer överens. Exempelbilens differens är 42 249,50 kr. Demon är skrivskyddad.

- [x] **10 · Körsträcka** — C · P3 · Flöde 11, 12\
  Tillämpa beslutad gräns D5 i formulär, import, server och lagring. Markera kilometer respektive svenska mil. Bevara redan sparade värden.\
  **Godkänt när** · Prova gränsen minus ett, exakt gräns och plus ett i alla vägar. Kontrollera kilometer mot visade mil och ett äldre värde över vald gräns.

- [x] **18 · Fel radnummer i CSV** — C · P3 · Flöde 11\
  Spåra den fysiska startraden innan tomrader tas bort. Visa registreringsnummer när det finns.\
  **Godkänt när** · Rubrik på rad 1, tom rad 2 och fel på rad 3 pekar på rad 3. Prova flera tomrader, citerade radbrytningar och båda avgränsarna.

**Kontroll efter steg 5** · Kontrollera att demo och skarp kod håller samma inmatningsregler, att demodata aldrig skickas och att optimeringen av översikten inte försämrar lagerregistret.

## Steg 6 · Slutprov och överlämning

### Kontroll för varje ändring

- Förvandla reproduktionen till ett regressionstest med uttryckliga krav i ordinarie testsvit. Börja med [observationsproven](verification/) där de finns. Några av dem skriver ut ett fel och avslutas ändå med lyckad processkod. Ett lyckat kommando räcker därför inte som bevis.
- Kontrollera både användarens kvitto och det sparade resultatet efter omläsning. Jämför id, status, belopp i öre, antal rader och eventuell utskickskö. Prova normalfall, avbrott, återförsök och samtidig ändring när de är relevanta. Testa ändrade vyer på mobil och dator.
- Håll ändringen liten nog att kunna återställa separat. Dokumentera hur den stängs av eller återställs. Vid schemaändring ska äldre data fungera under övergången. Verifiera både uppgradering och nyinstallation på kopior. Äldre signerade original och bokförda poster ska kunna återläsas utan ändring.

### Teknisk kontroll på integrerad version

Följ projektets [verifieringsflöde](../.github/workflows/verification.yml) med Node 24, installerade testberoenden, PDF-verktyg och isolerad PostgreSQL 17.6. I en ny arbetskopia körs `npm ci --ignore-scripts` och `npm run test:setup`. Kör riktade tester under arbetet och den samlade sviten efter integration. Q registrerar resultat per körning.

| Kontroll | Körning | Krav |
|---|---|---|
| Omfattning | `npm run test:matrix` | Kontrollera att nya och gamla tester ingår. Förklara varje förändring i antalet. |
| App och typer | `npm run typecheck`, `npm test`, `npm run build` | Samtliga lyckas på samma revision. |
| Databas | `npm run test:database`, `npm run test:native` | Ordinarie matris inklusive T1–T3 går igenom utan manuella ändringar. |
| Återläsning | `npm run test:archive-restore` | Stäm av original och bevis. Komplettera med ett fullständigt återställningsprov i separat miljö. |
| Lokal Supabase | `npm run local:start`, `npm run local:bootstrap`, `npm run local:verify`, `npm run db:types:check` | Kör på separat testinstans med tillräckligt diskutrymme. Avsluta den egna instansen med `npm run local:stop` även vid fel. I CI kräver detta separat val av `verify_clean_stack`. |

### Sammanhängande användarprov

Bocka av varje område separat i [loggens 33 rader](RATTNINGSLOGG.md). Fördela proverna så att en annan agent än den som gjorde ändringen kontrollerar utfallet. Inkludera även områden utan ursprungliga fynd.

| Flöden | Resa | Slutbevis |
|---|---|---|
| 1–9 | Besökare → webbansökan → beslut → inbjudan och återställning → rätt företag, team och butik | Ett ärende, rätt mottagare, rätt målsida, korrekt publik information. Prova även avslag, utgången länk och företagsbyte. |
| 10–18 | Lager → kostnad och moms → kund → offert → reservation → inbyte | Samma bil, kund, pris och mellanskillnad i alla vyer. Kontrollera samtidigt arbete från två fönster. |
| 19–26 | Mall → avtal → två signaturer → betalning → leverans → arkiv | Prova strukturerat avtal, uppladdad PDF och papper separat. Bekräfta respektive vägs dokument, saldo och lagerstatus. Testa återkallelse, avbrott, arkivering och återställning. |
| 27–28 | Finansbehov och handlarnätverk | Följ ett ärende till ansvarig och ett svar till rätt handlare. Jämför bägge företagens vyer efter tappat kvitto. |
| 29–33 | Annons → publicering → månadsunderlag → faktura, kredit, betalning och export → administration | Kontrollera leverantörskvitto, avpublicering, priser, moms, restsaldo och korrekt översikt. Bekräfta att återförsök inte dubbelfaktureras. |

### När arbetet kan avslutas

1. **Alla rättningar** · 39 av 39 verifierade, varje nytt fel har egen avslutad kontroll, inga öppna följdfel och alla tillämpliga beslut är dokumenterade. Vid avvikelse återgår berörd punkt till sin agent.
2. **Alla flöden** · 33 av 33 områden har dokumenterat utfall på slutversionen. Markera saknade testkonton, inkorgar, kanal- eller partneråtkomst och fullständig återläsning som blockerade där det behövs. Ett simulerat svar styrker bara den lokala delen. Redovisa lokal och extern verifiering var för sig.
3. **Befintliga uppgifter** · Ta fram kontroller för misstänkta dubbla ärenden, avvikande importpriser, öppna länkar och oavslutade annonsuppgifter. Verifiera dem med syntetiska data. Eventuella åtgärder i verkliga kunduppgifter kräver separat genomgång och spårbart beslut. Slå inte ihop kundkort automatiskt.
4. **Överlämning** · Q redovisar vad som rättats, nya fel, kvarvarande hinder och återställningsväg. Rekommendera bred lansering först när alla nödvändiga kontroller är godkända. Publicering och ändringar i drift ingår inte i denna plan.
