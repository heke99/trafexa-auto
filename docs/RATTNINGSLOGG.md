# Trafexa · Arbetslogg för rättningar

[Arbetsordning och acceptanskrav](RATTNINGSPLAN.md) · [Fynd och källkod](SAMLAD_FLODESGRANSKNING.md)

**39 av 39 ursprungliga punkter** och **15 tillkommande fel** klarade den ursprungliga omgången. Vid lanseringskontrollen hittades och rättades **ytterligare tre fel**. Totalt 33 flöden har provats helt eller delvis. Kvarstående externa kontroller framgår per flöde. Se [lanseringskontrollen](LANSERINGSKONTROLL.md) för aktuella resultat och kvarstående hinder.

Arbetskopian på grenen `work` utgår från `3657a8d`. Q samordnade, A arbetade med affärer och ekonomi, B med dokument och kunder och C med lager och kanaler. Q tog också de gemensamma vyerna och punkterna 2, 5, 8, 17, B2, 7 och 9.

**Avgränsning** · Ingen publicering, inga externa utskick, ingen bankkontakt och inga ändringar i verkliga kunduppgifter. Beställaren godkände samtliga fem produktval den 29 december 2026. Bemanning är en separat öppen fråga.

## Kvar före lansering

**Uppdatering 29 december 2026** · Steg 2 godkändes på två lokala instanser med syntetiska data. Se [senaste utfall per steg](LANSERINGSKONTROLL.md). Tabellen nedan anger de ursprungliga kraven.

Gör kontrollerna på den version som ska levereras. Dokumentera utförare, version, miljö, datum och utfall per rad. Använd testkonton och spara avidentifierade bevis. Öppna berörd punkt igen vid avvikelse och kör om anslutande flöden efter rättning.

| Ordning | Ansvar | Kvarstående kontroll | Underlag för godkännande |
|---|---|---|---|
| 1 | Produktansvariga | [D1–D5](#beslutslogg) är godkända. Utse handläggare för finans och ansvariga för annonsborttagning. | Namngivna ansvariga, fastställda regler och godkända omprov vid ändring. |
| 2 | Drift och Q | Kör hela Supabase-installationen på en större testvärd enligt [verifiering och återställning](#verifiering-och-återställning). Återställ i separat miljö med Auth och Storage. | Ren installation, typjämförelse, samma dokument, bevis, åtkomst och hämtade filer efter återläsning. |
| 3 | Kund och dokument | Testa inbjudan, återställning, två signaturer och utskick med två enheter och testinkorgar. Prova skärmläsare och fysisk utskrift. | Rätt mottagare, obruten återkomst till rätt avtal och identiska signerade original. Läsbar utskrift och fungerande navigering. |
| 4 | Affär och ekonomi | Följ handläggning och betalning i testmiljö med berörd partner. Kontrollera även fakturastuds, kredit och import i ekonomisystemet. | Mottagningskvitto, rätt mottagare, korrekt moms och restsaldo. Ingen ny post vid omförsök. |
| 5 | Lager och kanaler | Följ två testföretag och kanalernas svar vid tidsgräns, prisbyte, periodlås och försäljning. | Ett svar per avsikt, korrekt debitering och bekräftat borttagande i varje kanal. |
| 6 | Q och verksamhetsansvariga | Stäm av samtliga 33 rader nedan och [kontrollera äldre uppgifter](KONTROLL_BEFINTLIGA_UPPGIFTER.md) på godkänd kopia före införande. | Avvikelser har ägare och beslut. Ändringar av verkliga uppgifter och publicering kräver separat beslut. |

## Ursprungliga punkter

Verifierad avser lokalt omprov mot syntetiska data. Sista bokstaven anger granskningsspår för korsgranskningen. Samlad körning och externa förutsättningar redovisas separat. Revidera status om något fall faller vid integration.

| Steg | ID | Uppgift | Ägare | Prioritet | Status | Följdfel | Revision, omprov och granskare |
|---|---|---|---|---|---|---|---|
| 1 | T1 | Förnyelse av dokumentlänk | Q | P1 | Verifierad | – | customer-document-renewal-native · 15/15 inkl. uppgradering, gamla original och parallell förnyelse. Snabbare återställning godkänd · A |
| 1 | T2 | Kund och finans i tom databas | Q | P1 | Verifierad | – | dealer-create-db/cross-layer · 4/4 två gånger i två nya databaser · A |
| 1 | T3 | Betalning och leverans i PostgreSQL | Q | P1 | Verifierad | – | deal-fulfilment-db/schema · 14/14 inkl. 23505, oförändrat saldo och avtal före avräkning · A |
| 1 | 26 | Betalning byter kategori | A | P1 | Verifierad | – | deal-fulfilment-ui · kategori vid hel och partiell betalning · B |
| 1 | 27 | Sparad offert saknar fungerande PDF | B | P1 | Verifierad | – | offer-pdf-coverage, offer-pdf, offer-actions · Åsa och 李明 ger PDF. Symbol stoppas före publicering · Q |
| 1 | 11 | Priset styrs av kolumnordning | C | P1 | Verifierad | N-C-001 | stock-import, stock-registration-db · aktivt prisval och samma pris i affären · A |
| 2 | 12 | Tvetydiga belopp | A | P1 | Verifierad | N-A-001 | validation och deal-fulfilment-ui · tvetydiga tal stoppas även på servern · B |
| 2 | 13 | Finans tappar affär | A | P1 | Verifierad | – | finance-request-form-ui · behåll vald affär och belopp · B |
| 2 | 14 | Finans på avbruten affär | A | P1 | Verifierad | – | finance-history-db · avbruten affär stoppas, tidigare kvitto fungerar · B |
| 2 | 2 | Ansvar för finansärenden | Q | P1 | Verifierad | N-A-002, N-Q-002, N-Q-007 | platform-overview-db, platform-admin-ui, finance-history-db · övertagande, äldre version, återkoppling och stängning · A |
| 2 | 20 | Väntande PDF försvinner | B | P1 | Verifierad | – | uploaded-pdf-ui · 41 dokument, återkallelse av äldre länk, kund nekas efteråt · Q |
| 2 | 1 | Offertaccept och reservation | B | P1 | Verifierad | – | offer-availability · tillgänglighet, giltighet och säljuppgift utan automatisk reservation · Q |
| 2 | 19 | Fel mottagare i nätverket | C | P1 | Verifierad | – | dealer-network-ui · två Volvo, byte av mottagare kräver nytt godkännande · A |
| 3 | 3 | Finanshistorik | A | P2 | Verifierad | N-A-003 | finance-history-actions, finance-history-db · uppslag via kvitto bortom första 50, rollfilter och handläggning · B |
| 3 | 33 | Mellanskillnad vid inbyte | A | P2 | Verifierad | – | guest, account och PDF · samma nettobelopp på offert och avtal · B |
| 3 | 34 | Skuldens kontrollstatus | A | P2 | Verifierad | – | guest, account och PDF · skuldstatus framgår · B |
| 3 | 4 | Webbansökan efter omladdning | B | P2 | Verifierad | – | web-intake-ui · 8/8 inkl. omladdning, återanvänt kvitto och ny ansökan · Q |
| 3 | 28 | Dubbla kundkort och förfrågningar | B | P2 | Verifierad | – | verification/kundforfragan · ett kort och en förfrågan efter två tappade svar · Q |
| 3 | 15 | Tom lista vid CRM-fel | B | P2 | Verifierad | – | CRM-prov · tillfälligt läsfel, återläsning och Strict Mode · Q |
| 3 | 16 | Intern kundanteckning | B | P2 | Verifierad | – | customer-profile-actions och customer-profile-ui · anteckning i kundkortet · Q |
| 3 | B1 | Rätta kund utan ny affär | B | P2 | Verifierad | N-Q-003, N-Q-006 | customer-profile-actions och customer-profile-ui · versionskonflikt, två roller och fryst offert · Q |
| 3 | 29 | Dubbla svar i nätverket | C | P2 | Verifierad | – | dealer-network-ui · förlorat svar ger inte dubbel registrering · A |
| 3 | 30 | Senaste svar hamnar sist | C | P2 | Verifierad | – | dealer-network-pagination-db · 103 trådar exakt en gång vid ny aktivitet · A |
| 3 | 31 | Pris i annonsutkast | C | P2 | Verifierad | N-C-003 | annonsprov · ändrat pris kräver aktivt val, inaktuell granskning stoppas. ads-db/schema 11/11 · A |
| 3 | 32 | Avpublicering efter försäljning | C | P2 | Verifierad | – | annonsprov · ansvar, två kanaler och manuella kvitton. Ingen verifierad extern avpublicering · A |
| 4 | 5 | Inaktuella antal på översikten | Q | P2 | Verifierad | – | compact-deals-ui · femte affären, avbrott och återanslutning. Tre läsfel, återanslutning och separat serverprov godkända · C |
| 4 | 23 | Säljarens överlämning | A | P2 | Verifierad | – | direct-deal · säljare lämnar över till admin, en affär och ett utskick · B |
| 4 | 8 | Nästa steg i affären | Q | P2 | Verifierad | – | compact-deals-ui · mobil, säljarens offert och ekonomens betalning · C |
| 4 | 17 | Osparade dialoger | Q | P2 | Verifierad | N-Q-003, N-Q-005, N-Q-008 | dealer-workspace-ux · 6/6 för tre dialoger, 390 och 1440 px, Escape, kryss, utanför och sidbyte. Även vid granskning av uppdaterat kundkort · Q |
| 4 | 24 | Avtalsmall tappas vid läsfel | B | P2 | Verifierad | – | mallprov · omhämtning och utkast · Q |
| 4 | 22 | Inloggning från kundavtal | B | P3 | Verifierad | – | inloggningsprov · kundavtal och återkomst · Q |
| 4 | 25 | Annonsutkast töms | C | P2 | Verifierad | N-C-002 | annonsprov · uppdatering behåller utkast · A |
| 4 | 6 | Kontakt från publik butik | C | P2 | Verifierad | N-C-004 | publik butik · särskiljbara referenser och kopierbar kontakt · A |
| 4 | 21 | Inköpsdatum förskjuts | C | P2 | Verifierad | – | Chromium · samma kalenderdatum i Stockholm, UTC och New York · A |
| 5 | B2 | Översiktens lagerhämtning | Q | P3 | Verifierad | N-Q-004 | platform-overview-db · fem identiska rader per urval, se mätning nedan · C |
| 5 | 7 | Missvisande PDF-demo | Q | P2 | Verifierad | – | compact-deals-ui och uploaded-pdf-signing · 375 px, ingen skarp modul, korrekt läsfel · C |
| 5 | 9 | Motstridig demo | Q | P3 | Verifierad | N-Q-001 | vehicle-calculation-ui och compact-deals-ui · tre affärer, Alex Exempel, vanlig moms och 42 249,50 kr · C |
| 5 | 10 | Körsträcka | C | P3 | Verifierad | – | stock-registration-db · gräns vid 2 000 000 km och historik · A |
| 5 | 18 | Fel radnummer i CSV | C | P3 | Verifierad | – | stock-import · fysisk rad efter tomrader och flerradiga fält · A |

## Nya fel

Tabellen omfattar även fel i testmiljön och ändringar som behövde korrigeras under arbetet. De räknas separat från de ursprungliga 39 punkterna.

| ID | Moderpunkt och flöden | Upptäckt på revision | Ursprung och prioritet | Förväntat och observerat | Ägare och status | Rättning och omprov | Granskare |
|---|---|---|---|---|---|---|---|
| N-A-001 | 12, 22 | 3657a8d | Befintligt · P1 | Tvetydiga belopp godtogs även i pappersavtal | A · Verifierad | Delad beloppskontroll | Q |
| N-C-001 | 11 | 3657a8d | Befintligt · P3 | Reservtext gav fel besked till säljare om import | C · Verifierad | Rolltext och importprov | Q |
| N-A-002 | 2, 27, 33 | Arbetskopia | Följdfel · P1 | Adminvyn accepterade ett avrundningskänsligt numeriskt öresbelopp | A · Verifierad | Kontrollera öressträng från RPC, integrerat finansprov | Q |
| N-Q-001 | 9, 13 | Arbetskopia | Följdfel · P2 | Demokalkylen läste momsmodell innan underlaget var klart | Q · Verifierad | Vänta på källa. Två godkända demoprov inkl. 42 249,50 kr | C |
| N-C-002 | 25, 29 | Arbetskopia | Följdfel · P2 | Borttagen bild kan ligga kvar osynligt i annonsutkast | C · Verifierad | 7/7 för galleri, oförändrade val och osäkert kvitto | A |
| N-Q-002 | 2, 33 | Arbetskopia | Följdfel · P2 | Tomt avslutsbesked spärrade även rättat formulär fram till omladdning | Q · Verifierad | Tillåt rättelse efter valideringsfel. Behåll spärr vid oklart sparande | A |
| N-C-003 | 31, 29 | Arbetskopia | Följdfel · P2 | SQL-provet använde tidigare parameterlista för annonssparande | C · Verifierad | Ny signatur och bevarat prov av äldre anrop. Hela ads-db/schema godkänt | Q |
| N-A-003 | 3, 27 | Arbetskopia | Följdfel · P2 | Handlarvyn visade dagen men tappade klockslaget för nästa svar | A · Verifierad | Svensk tid och klockslag i finanshistorik | B |
| N-Q-003 | 17, B1, 14 | Arbetskopia | Följdfel · P2 | Ett kundutkast i granskningssteget saknade synliga formulärfält och kunde stängas | Q · Verifierad | Egen ändringsmarkering i kundkortet och prov med Escape i granskningssteget | B |
| N-C-004 | 6, 8 | 3657a8d | Befintligt · P2 | Butiksgranskningen saknade bilder och publik referens | C · Verifierad | Samma bilder och referens i förhandsvisning, butik och export | Q |
| N-Q-004 | B2, 10, 11 | Arbetskopia | Följdfel · P2 | Provkopplingen för fem roller kände bara till den gamla lagerfrågan | Q · Verifierad | Jämförde båda verkliga frågorna och provade rollbyte. 7/7 i internal-finance-db/cross-layer | Q |
| N-Q-005 | 17, 11 | Arbetskopia | Följdfel · P3 | Tidigare fokusprov antog stängning utan bekräftelse | Q · Verifierad | Bekräfta först, kontrollera fokus och noll skrivningar. 27/27 i omprov av arbetsyta och kundkort | Q |
| N-Q-006 | B1, 14 | Arbetskopia | Följdfel · P2 | Offertprovet saknade kundkortet som öppnas från uppföljningar | Q · Verifierad | Jämförde valda kundens id, företag och ändringsrätt mot kontaktloggen. 19/19 i offer-archive-ui | Q |
| N-Q-007 | 2, 33 | Arbetskopia | Följdfel · P2 | Två adminprov saknade testkoppling för finansinkorgen | Q · Verifierad | Lade till samma lokala koppling som i adminprovet. 23/23 i platform-account-identity-ui och platform-memberships-ui | Q |
| N-Q-008 | 17, 11 | Arbetskopia | Provfel · P3 | Bilprovet väntade på navigering medan provet självt höll sparandet öppet | Q · Verifierad | Vänta på verkligt inskick innan navigeringskontrollen. 3/3 i vehicle-form-pending-ui | Q |

### Tillkommande vid lanseringskontrollen

| ID | Område | Fel | Åtgärd och lokalt utfall |
|---|---|---|---|
| L1 | Första lokala administratören | Registrering krävde redan en godkänd inbjudan. | Import av en isolerad testidentitet. Vanlig inloggning och administratörsstatus verifierades även efter omstart. |
| L2 | Databastyper | Det låsta CLI-verktyget gav en annan typfil än den tidigare fristående genereringen. | Samma formatering vid generering och kontroll. Katalogtest och typkontroll passerade. |
| L3 | Lösenordsåterställning | Giltig GoTrue-länk med PKCE-prefix avvisades. | Bevara prefixet i återställningsflödet. Godkänt med två separata webbläsarsessioner och den svenska mallen. |

## Beslutslogg

| ID | Fråga | Ansvar | Beslut, källa och datum | Kontroll |
|---|---|---|---|---|
| D1 | Reservation vid offertaccept | Försäljning | Godkänd av beställaren i chatten, 2026-12-29 · Behåll reservationsregeln och skapa säljuppgift | 1 |
| D2 | Finans på avbruten affär | Ekonomi | Godkänd av beställaren i chatten, 2026-12-29 · Inga nya kopplingar till avbruten affär. Behåll kvitton | 14 |
| D3 | Ägare och svarstid för finans | Finanshandläggning | Godkänd av beställaren i chatten, 2026-12-29 · Intern inkorg för plattformsadmin. Ansvarig anger svarstid per ärende. Ingen avtalad generell svarstid känd | 2, 3 |
| D4 | Rättelse och anteckningar på kundkort | Kundregister | Godkänd av beställaren i chatten, 2026-12-29 · Läsning enligt befintligt medlemskap. Ägare, administratör och säljare rättar kontaktfält. Kundtyp och identitetsnummer lämnas oförändrade | 16, B1 |
| D5 | Gemensam kilometergräns | Lager | Godkänd av beställaren i chatten, 2026-12-29 · 2 000 000 km för nya värden. Bevara historik | 10 |

## Slutprov per flödesområde

Lokala omprov på arbetskopian från 3657a8d med syntetiska roller i Chromium, PGlite eller PostgreSQL 17.6. Tabellen skiljer lokalt godkända delprov från kvarstående kontroller. **Godkänd lokalt** gäller den beskrivna provade delen. Kontakt med externa banker, partner, kanaler eller mottagare ingår inte. Dessa kontroller är blockerade tills testmiljö och behörig mottagare finns. Samlad regression redovisas separat.

| Nr | Flöde | Kontroll från granskningen | Resultat | Revision och bevis |
|---|---|---|---|---|
| 1 | Startsida, mobilmeny, villkor, integritet och cookies | Gör samma resa med tangentbord och skärmläsare. | Godkänd lokalt | cookie-ui och verification/webb · besökare, tangentbord, stängt mobilval, ändrat och sparat cookieval. Manuell skärmläsarresa återstår. |
| 2 | Webbansökan och ansökans personuppgifter | Ladda om efter sparad rad och prova rättelse och gallring. | Godkänd lokalt | public-application-ui och web-applications-db · besökare, samma referens efter avbrott och omladdning, ny avsiktlig ansökan. Ingen gallring i drift. |
| 3 | Admin granskar, avslår, godkänner och bjuder in | Avbrott efter beslut, kontrollera inkorg, avslag och nytt försök. | Godkänd lokalt | application-invitation-actions · administratör, version, beslut, orsak och nytt försök. Extern mottagarinkorg saknas. |
| 4 | Aktivering, inloggning, återställning och utloggning | Följ ett riktigt testmejl genom inloggning, utloggning och återkomst. | Godkänd lokalt | admin-login-navigation och verification/webb · kundens avtalsreferens bevarad till lösenordsåterställning. Handlaren har egen inloggning. Verkligt testmejl och inloggning via mejlet återstår. |
| 5 | Väntande, godkänt och avstängt konto | Ändra status medan användaren arbetar i annan flik. | Godkänd lokalt | verification/kontostatus · två Chromium-vyer och PGlite. Avstängning i andra fliken nekade nästa sparande med noll rader. Efter godkännande och omladdning sparades en rad. Syntetisk inloggning. |
| 6 | Företagsstart, val av företag och inbjudningar | Växla mellan två företag med pågående formulär och tillbaka. | Godkänd lokalt | dealer-workspace-ux · två företag i samma mobilvy. Kund- och finansutkast stannar i rätt företag och rensas vid byte A → B → A. Simulerat företagsbyte. |
| 7 | Team, filialer, roller och ägarbyte | Jämför båda användarnas öppna uppgifter efter överlämning. | Godkänd lokalt | company-ownership-ui och company-ownership-db · två samtidiga ägarvyer, exakt en accept och rätt ägare efter uppdatering. Identiteter i testmiljön. |
| 8 | Butiksprofil, publicering och export | Jämför publicerad version, förhandsvisning och export efter byte av bild. | Godkänd lokalt | company-store-profile och butiksexport · handlarens bildbyte, publicerad annons, förhandsvisning och export. Syntetisk bildlagring. |
| 9 | Publik butik och kontakt | Kontrollera såld bil och två lika annonser utan mejlapp. | Godkänd lokalt | public-dealer-store-ui · besökare, två lika annonser, olika referenser och kopierbar kontakt på 390 px. Ingen extern mejlklient. |
| 10 | Översikt och rollbaserad vägledning | Bryt en uppdatering med fler än fyra pågående affärer. | Godkänd lokalt | compact-deals-ui och register-actions · ägare, femte affären väntar, räknare döljs vid läsfel och återkommer efter anslutning. Simulerat nätavbrott. |
| 11 | Lager, sökning, filter, sortering och CSV | Kontrollera slutpris i affär och dubblett utanför senaste 500. | Godkänd lokalt | stock-registration-db och verification/flodesprov · ägare, 159 000 kr till affär. Dubblett upptäckt efter 501 nyare fordon. Syntetisk CSV. |
| 12 | Fordonskort, pris, bilder och skick | Stäm av lagerpris mot annonser efter prisändring och avbruten bilduppladdning. | Godkänd lokalt | vehicle-photos, purchase-condition-actions och advertising-ui · avbruten lagring, ändrat pris och sparade bildval. Separata lokala prov. |
| 13 | Kostnader, vanlig moms, VMB och kalkyl | Stäm av samma ören i affär och dokument med saknat respektive noll avdrag. | Godkänd lokalt | vehicle-calculation och verification/flodesprov · vanlig moms 31 800 kr i PDF, noll i avdrag skilt från saknat underlag. VMB separat. Testunderlag. |
| 14 | Kundregister, leads, kontaktlogg och uppföljningar | Återanvänd kvittot efter omladdning och kontrollera uppföljning av befintlig kund. | Godkänd lokalt | customer-profile-ui, lead-actions och dealer-guest-complete-journey · rätt kund, samma kvitto och intern anteckning utanför kundens dokument, bevis och mejl. Mejl fångade lokalt. |
| 15 | Affär med ny eller befintlig kund | Låt två inloggade roller slutföra överlämningen och verifiera inkorg. | Godkänd lokalt | direct-deal-ui · säljare registrerar, admin öppnar samma affär, ett utskick. Simulerade identiteter och inkorg. |
| 16 | Offert, versioner, kundgranskning och återkallelse | Stäm av kundens mellanskillnad och prova teckenstödet före publicering. | Godkänd lokalt | offer-review-ui och verification/inbytesoffert · kundens avräkning i tre riktningar. Offert i PDF med kinesiskt namn, symbol stoppad före sparande. Textkontroll med pdftotext. |
| 17 | Reservation, släpp, automatisk utgång och avbrott | Kontrollera både kund- och säljarvy när en annan affär tar bilen. | Godkänd lokalt | stock-agreement-lifecycle-db och offer-availability · konkurrerande affär, utgång, skydd och uppföljning utan ny reservation. Samtidighet i lokal databas. |
| 18 | Inbyte, skuld, avräkning och lagerinköp | Kör två inloggade arbetsplatser och kontrollera att inmatning aldrig byter mottagare. | Godkänd lokalt | deal-fulfilment-ui och trade-in-settlement · ekonomens mottagare och referens efter kollegans hela eller partiella avstämning. Kollegans svar simulerat. |
| 19 | Avtalsmall, PDF-mall, förhandsvisning och version | Jämför lång text och bilagor i utskrift efter mallbyte. | Godkänd lokalt | contract-ui · ägare, mallnamn och villkor kvar efter läsfel, rensas när åtkomst upphör. Fysisk utskrift med bilagor återstår. |
| 20 | Strukturerat avtal och underskrifter | Jämför hämtade filer på två inloggade enheter och i mottagna mejl. | Godkänd lokalt | dealer-guest-complete-journey · kund och handlare, två underskrifter och identiska signerade original. Två verkliga inkorgar och enheter återstår. |
| 21 | Uppladdad PDF och fristående signering | Prova återkallelse av äldre länk från handlarens vy. | Godkänd lokalt | uploaded-pdf-ui och verification/pdfhistorik · ägare, 20, 21 och 41 PDF-filer. Äldre länk återkallas, original bevarat. Simulerad filförvaring. |
| 22 | Pappersavtal och redan såld bil | Följ även avpublicering hos varje aktiv marknadsplats. | Godkänd lokalt | paper-sales och advertising-removals · ägare, försäljning, kanaluppföljning och manuella kvitton. Verklig avpublicering hos kanal återstår. |
| 23 | Kundportal, gästlänk, förnyelse och dokumentmejl | Kontrollera gammal och ny länk via riktiga testinkorgar. | Godkänd lokalt | customer-document-renewal-native · gammal och ny generation, samtidiga försök och bevarad signatur. Riktiga testinkorgar återstår. |
| 24 | Betalningar, leverans och avslut | Stäm av saldo och dubblett efter förlorat svar mot testutdrag. | Godkänd lokalt | deal-fulfilment-db/schema och deal-fulfilment-ui · ekonom, en bokning, återförsök, korrekt restsaldo och leverans. Externt testutdrag återstår. |
| 25 | Avbryt, arkivera, återställ och ta bort affär | Jämför båda parters dokument efter arkivering av bindande avtal. | Godkänd lokalt | deal-cancellation-actions och compact-deals-ui · avbruten affär, arkiv och skydd för tecknat avtal. Jämförelse mellan två riktiga sessioner återstår. |
| 26 | Dokumentöversikt, arkiv, bevis och återläsning | Återställ metadata, båda PDF-typerna, bevis och åtkomst tillsammans. | Godkänd lokalt | verification/aterstallning och test:archive-restore · återläsning i separat databas. Fem identiska filer, metadata, bevis och behörigheter. Lokal lagring och simulerad Auth. |
| 27 | Finansbehov, historik och partner | Följ kvitto till handläggare och eventuell partner med testärende. | Godkänd lokalt | finance-history-db och platform-overview-db · handlarens kvitto, uppslag bland 503 ärenden, admin tar över, återkopplar och avslutar. Ingen extern partner. |
| 28 | Handlarnätverk, publicering, intresse och svar | Kör två riktiga testföretag och kontrollera ordning, kvitto och bibehållna utkast. | Godkänd lokalt | dealer-network-ui och dealer-network-pagination-db · två handlare, tappat svar och 103 trådar exakt en gång. Syntetiska företag. |
| 29 | Annonsutkast, kanalanslutning och annonsjobb | Stäm av tidstyrning, kanalens kvitto, timeout och ny körning hos leverantör. | Godkänd lokalt | advertising-ui och advertising-priced-send-db · ägare, utkast, pris, kanalval, tappat svar och uppföljning av såld bil. Extern tidstyrning, kanalens kvitto och avpublicering återstår. |
| 30 | Annonsprogram, användning, priser och periodlås | Stäm av verkligt kanalkvitto vid prisbyte och periodlås. | Godkänd lokalt | advertising-billing-csv och advertising-usage · prisbyte, periodlås och utvalda kanaler i debitering. Verkligt kanalkvitto återstår. |
| 31 | Fakturautkast, moms, utfärdande och kredit | Jämför original och kredit med ekonomisystemets import. | Godkänd lokalt | advertising-invoice-pdf, advertising-credit-pdf och advertising-issuance-format · ekonom, versionsbundna belopp, moms, original och kredit. Extern import återstår. |
| 32 | Fakturamejl, reskontra, betalning och export | Prova verklig teststuds, delbetalning, dubblett och importerad fil. | Godkänd lokalt | advertising-invoice-email-delivery, advertising-payment-actions och advertising-payment-export · ekonom, bilagor, betalning, restsaldo och export. Teststuds, bank och extern import återstår. |
| 33 | Plattformens översikt, konton, medlemskap och drift | Följ ett avvikande antal till en ansvarig och ett avslutat ärende. | Godkänd lokalt | platform-overview-db och platform-admin-ui · administratör, övertagande och avslut ändrar både lista och räknare. Rollbyten provas separat. Lokal adminidentitet. |

## Överlämning efter varje steg

Antalen gäller de riktade omproven i arbetskopian. Externa kontroller räknas separat.

| Steg | Integrerad revision | Verifierade av 39 | Nya totalt | Nya verifierade | Nya öppna inkl. blockerade | Hinder och nästa uppgift |
|---|---|---|---|---|---|---|
| Planstart | 3657a8d som referens | 0 | 0 | 0 | 0 | Kontrollera aktuell version och starta steg 0 |
| Delprov | 3657a8d med lokala ändringar | 2 | 4 | 0 | 4 | Integrerade prov och oberoende granskning pågår |
| Korsgranskning | Lokal arbetskopia | 34 | 9 | 5 | 4 | Samlade körningar pågår. Annonsprov, återanslutning och dialoger följs upp |
| Efter omprov | Lokal arbetskopia | 38 | 10 | 10 | 0 | Återstår kontroll av snabbare återläsning i T1 samt samlad regression |
| Efter samlade delprov | Lokal arbetskopia | 38 | 12 | 12 | 0 | Separata omprov av lagerfråga, annonssignatur och fokus godkända |
| Efter T1 | Lokal arbetskopia | 39 | 14 | 14 | 0 | Slutkörningar pågår. Externa beroenden redovisas per flöde |
| Slutprov | Arbetskopian nedan | 39 | 15 | 15 | 0 | De lokala testserierna gick igenom. Före lanseringskontrollen återstod Supabase, externa prov och verksamhetens beslut. |

## Verifiering och återställning

Detta avsnitt dokumenterar första omgången. Vid nästa körning användes en annan Docker-installationsteknik i samma miljö. Kontrollsumman för den nya versionen finns i [lanseringskontrollen](LANSERINGSKONTROLL.md).

Kontrollsumma för den lokala ändringen i program, tillgångar, SQL och testfiler, exklusive dokumentation. Sortera ändrade och nya ej ignorerade sökvägar i src, assets, scripts, supabase, tests och next.config.ts. Beräkna SHA-256 över motsvarande rader från sha256sum. För 164 filer blev resultatet `0cfbe6faba5756032ee6908508c9d077e2d6797142f669672d1f2891993041dd`.

- `npm test` gav först 2 591 av 2 597 under arbetet. Efter rättningar och kompletterade tester gav slutkörningen **2 600 av 2 600** på knappt 33 minuter. Noll fel, avbrutna eller överhoppade testfall.
- `npm run test:native` passerade för 29 av 29 filer i nätverksisolerade PostgreSQL 17.6-containrar. 200 godkända prov inklusive förberedande körningar, inga överhoppade.
- Den första fullständiga lokala Supabase-kontrollen stoppades av diskutrymmet. **Löst i lanseringskontrollen.** `npm run local:start` nådde projektets gräns på 4 GiB ledigt diskutrymme under hämtningen av Supabase Postgres. `npm run local:stop` slutfördes. Inga containrar lämnades igång. Det som då återstod var en ren start, `local:bootstrap`, `local:verify` och `db:types:check` följt av `local:stop`. De fristående resultaten nedan är lokal evidens för databasschemat.

- Riktade prov för samtliga 39 punkter och 15 tillkommande fel passerade. Kända fel i tidigare testkopplingar räknas också som följdfel. T1 gav 15/15 med den nya återläsningen på 148 sekunder, jämfört med 407 sekunder vid tidigare lokal återläsning. Båda körningarna kontrollerade original och signaturer.
- `npm run test:database` gav först 449/455. Efter uppdaterade testkopplingar för annonspris och översikt gav samma kommando 455/455, utan hoppade prov. `npm run typecheck` och `npm run build` gick igenom efter produktändringarna.

- Matrisen innehåller 375 provfiler. Det är 288 vanliga, 58 databasfiler och 29 för isolerad PostgreSQL. Sex filer tillkom och ingen togs bort. De nya gäller kundkortets server och gränssnitt, förfrågan om befintlig kund, lagerstatus vid offertaccept, PDF-tecken och lagerregistrering.
- Rulla ut de tolv nya migreringarna i nummerordning före programversionen. Befintliga offerter, underskrifter, bokningar, dokument och kvitton ska ligga kvar. Historiska körsträckor påverkas inte av kontrollen på nya värden.
- Om en vy behöver återställas, byt tillbaka den berörda programdelen först. Behåll utökade funktioner, händelser och kvitton. Äldre anrop till nätverk och annonser kan använda parametrarnas standardvärden. Återställ inte en äldre bearbetning som tappar prisgranskning eller dubblerar uppgifter. Pausa i stället det berörda skrivflödet tills en korrigerande version har provats.
- Vid databasfel, ta en kopia, jämför senaste kvitton och läs tillbaka original med [återställningsprovet](verification/aterstallning.mjs). Använd en separat korrigerande migrering efter granskning av skillnaden. Ingen automatisk radering eller sammanslagning av poster.
- Finansinkorgen kräver en namngiven handläggare och en tidsfrist per övertaget ärende. Verifiera bemanning före införande. Externa kanaler kräver fortfarande manuellt bekräftad avpublicering.

## Underlag från lokala omprov

- Lokalt produktionsbygge och typkontroll gick igenom. På den byggda versionen provades 375 och 1 440 px i Chromium. Båda visade rätt datum och differens. Inga POST-anrop eller sidfel i demoprovet. Inköpsdatumet var också oförändrat vid tidszonsbyte i `verification/webb.cjs`. Lösenordsåterställningen behöll kundens avtalslänk.
- `npm run test:archive-restore` gav 23/23 lokalt.
- Kontroller för äldre uppgifter och syntetiska prov finns i [kontrollunderlaget](KONTROLL_BEFINTLIGA_UPPGIFTER.md). Ingen driftdata har lästs eller skrivits.
- PostgreSQL 17.6 med projektets lokala testtabeller för Auth och Storage samt schemaläggarens testkatalog laddade alla migreringar i ordning. Efter jämförelse av genereringsalternativen gav postgres-meta v0.100.0 med projektets PostgREST-typversion 14.18 exakt samma typer som arbetskopian via `generate-database-types.mjs --check --from-verified-file`. Detta är en separat kontroll från hela Supabase-installationen.

Uppgifterna ovan gäller lokala ändringar på basrevisionen. Namnen i tabellen avser prov under `tests/` om ingen annan plats anges. Ett grönt delprov innebär inte att hela flödet är godkänt. Nya ändringar efter ett delprov ska kontrolleras på nytt.

### B2 · Lagerfrågan före och efter

`tests/platform-overview-db/schema.test.mjs`, syntetiska data i PGlite. Tiden gäller en körning inklusive behörighetskontroll och avkodning, utan nätverk. Svarsstorlek i byte efter JSON-kodning. Varje mätning jämförde de fem första raderna fält för fält.

| Antal bilar | Rader före → efter | Byte före → efter | Millisekunder före → efter |
|---|---|---|---|
| 5 | 5 → 5 | 2 670 → 2 670 | 50 → 35 |
| 500 | 500 → 5 | 254 625 → 2 670 | 86 → 9 |
| 5 000 | 500 → 5 | 254 625 → 2 670 | 58 → 27 |

Lagerregistret använder fortsatt den ursprungliga frågan. Dubblettkontroll och totalsiffror görs separat. Tiderna är exempel från lokal körning.
