# Kontroll av befintliga uppgifter

[Kör kontrollfrågorna](verification/befintliga-uppgifter.sql) på en avskild kopia med rättningsplanens migreringar, med behörighet att läsa berörda tabeller även i det privata schemat. Filen öppnar en skrivskyddad transaktion med 30 sekunders frågegräns, visar antal per kontroll och avslutas med rollback. Behåll datum för kopian, kodversion och utfall tillsammans. Ett timeoutfel innebär att kontrollen saknar resultat.

| Kontroll | Tolkning och nästa steg vid träff |
|---|---|
| Webbansökan och finansärende | Antal upprepningar inom 24 timmar efter en liknande rad. Webb jämför kontaktmejl, företagsnamn, organisationsnummer, önskemål och fritext. Finans jämför företag, användare, affär, produkt, villkor, belopp och anteckning, exklusive återkallade ärenden. Jämför kvitton och stäm av avsikten med ansvarig. |
| Kundgrupper | Grupper med samma namn, typ och kontaktfält hos samma handlare. Jämför identitet och affärshistorik. Flera personer kan ha gemensamma kontaktuppgifter. |
| Nätverkssvar | Upprepad identisk text från samma företag i samma tråd inom tio minuter. Kontrollera tidslinjen före eventuell kontakt med mottagaren. |
| Importpris | Antal rader i kvarvarande importkvitton, pris under inköpspris och avvikelse mot nuvarande lagerpris. Granska originalfil, vald kolumn och efterföljande affär. Kvittona kan rensas efter sju dagar och saknar ursprungliga kolumnrubriker. En normal prissänkning kan ge träff. Historiska fel kan saknas helt. |
| Körsträcka | Äldre mätarställningar över 2 000 000 km behöver stämmas av mot underlaget. De lämnas orörda. |
| Öppen inbjudan | Team, ansökningskonto, kundportal, gästdokument och uppladdad PDF räknas separat. Kontrollen avser inbjudningar inom giltighetstiden. PDF kräver köat eller behandlat utskick, saknad kundsignatur och ingen avbruten begäran. Granska leveransstatus, aktuellt dokument och affärsstatus. Antalet bevisar varken leverans eller att en länk går att använda. |
| Annons | Varje såld bil med kanaljobb utom avvisade jobb följs per kanal. Skilj saknad begäran från registrerad begäran utan verifierat borttagande. Följ upp med företagets ägare. Okända kanalsvar räknas dessutom per jobb oavsett lagerstatus och kan överlappa de övriga antalen. |

Tidsfönstren är urval för manuell granskning. Vid träff ska ansvarig bedöma underlaget och dokumentera ett separat beslut före en eventuell rättning. Slå aldrig ihop kundkort automatiskt. Uppdatera inga signerade original eller bokförda poster med hjälp av kontrollfrågorna.

Lokala prov med syntetiska data finns i [lagerprovet](../tests/stock-registration-db/schema.test.mjs) och [annonsprovet](../tests/advertising-priced-send-db/cross-layer.test.mjs).
