# Trafexa – fördjupad flödesgranskning

Andra granskningen av version 3657a8d. [Första rapporten och kartan över 33 områden](FLODESGRANSKNING.md).

**Börja med lagerimporten.** Två filer med samma bil och samma belopp gav olika prisförslag beroende på kolumnordning. I nästa steg bör teamet åtgärda beloppsinmatningen och säkerställa att en vald affär inte tappas bort eller redan är avbruten när ett finansbehov registreras.

De åtta observationerna nedan är nya i denna fördjupning. De är prioriterade efter möjlig konsekvens. Frekvens i drift är okänd. Ingen ändring har gjorts i appen eller ordinarie tester.

## Ekonomi och affärsstatus

### 11 · Hög · Den första av två priskolumner vinner

En fiktiv bil hade inköpspris 120 000 kr. I CSV-filen fanns både det generella fältet ”Pris” med 10 000 kr och det mer specifika ”Försäljningspris” med 159 000 kr.

| Kolumnordning | Automatisk koppling | Resultat |
|---|---|---|
| Pris före Försäljningspris | Pris | Validering utan fel. Efter import lästes **10 000 kr** från lagret. |
| Försäljningspris före Pris | Försäljningspris | Validerat förslag **159 000 kr**. |

Skillnaden var 149 000 kr. Förhandsgranskningen visar valt belopp och användaren kan ändra kopplingen. Systemet ger ingen särskild varning om dubbla kandidater. Inget annonserades eller såldes i provet.

**Åtgärd och omprov.** Kräv ett uttryckligt val om två kolumner passar ett prisfält. Visa båda rubrikerna och exempelvärdena intill varandra. Prova båda ordningarna och en fil med endast en tydlig kolumn. Kontrollera lagrat pris och föreslaget pris i nästa affär.

Kod i `src/lib/data/stock-import.mjs:5–16,49–52`, `src/components/stock-import.tsx:54,111–124`, `src/lib/data/import-actions.ts:48–57` och `src/components/direct-deal-form.tsx:92`.

### 12 · Hög · Felplacerat mellanslag godtas som belopp

I betalningsvyn på mobilbredd skrev jag `100 50` och valde ”Granska inbetalning”. Trafexa föreslog **10 050,00 kr**. Komponenten tar bort alla mellanrum innan den kontrollerar beloppet. Avsikten med en sådan inmatning är okänd. Användaren måste bekräfta beloppet separat och i testet uppmättes noll skrivningar.

**Åtgärd och omprov.** Godta svenska tusentalsgrupper, till exempel `10 050,00`. Be användaren rätta `100 50` i fältet. Kontrollera att `100,50` blir exakt 10 050 öre. Använd samma regler i lagerimport, manuell betalning och fakturabetalning.

Kod i `src/components/deal-fulfilment.tsx:37–45`, `src/components/advertising-payment-panel.tsx:18` och `src/lib/data/stock-import.mjs:55–65`.

### 13 · Hög · Finansbehov tappar vald affär före inskick

I formuläret valde jag en affär och fyllde i 150 000 kr. Tre separata försök gav följande resultat i det anrop som lämnade komponenten.

| Åtgärd efter valet | Belopp | Affär i anropet |
|---|---:|---|
| Skicka direkt | 150 000 kr | Vald affär |
| Sök igen och stäng väljaren utan att välja en ny affär | 150 000 kr | Saknas |
| Ge vyn en ny kopia av samma företagsdata | 150 000 kr | Saknas |

Den andra sökningen nollställer valet. I det tredje provet avgjorde dataobjektets identitet om valet skulle behållas, trots oförändrade sakuppgifter. Formulärets hjälptext går över till ”utan kopplad affär”. En tidigare aktiv koppling kan därmed försvinna utan en särskild bekräftelse. Här kontrollerades anropet till en simulerad mottagare. Fyndet är separat från att historiken i första granskningen saknade referensen.

**Åtgärd och omprov.** Skilj på nuvarande val och sökresultat. Behåll valet tills användaren ersätter det eller väljer ”Ta bort koppling”. Vid ändrat underlag, kontrollera affären på nytt och stoppa inskick tills handlaren bekräftat det nya läget. Kontrollera även att avsiktligt fristående förfrågningar fortfarande fungerar.

Kod i `src/components/finance-request-form.tsx:29–39,43–50,59` och `src/components/dealer-registers.tsx:118–125`.

### 14 · Hög · Ny köpfinansiering kan kopplas till en avbruten affär

I webbläsarprovet gick det att välja en avbruten affär och skicka dess id. Bil, kund, pris och datum visas i väljaren, men status saknas på raden. I ett separat databasprov skapade jag ett utkast, avbröt det via ordinarie funktion och registrerade därefter en ny förfrågan om köpfinansiering. Återläsningen visade samtidigt `cancelled` på affären och `intake` på finansärendet. Detta var en intern intresseanmälan. Inget skickades till bank.

**Beslut och omprov.** Bestäm om efterhandsärenden ska vara tillåtna. Om ja, visa status och begär en förklaring. Annars bör både väljaren och databasen stoppa nya kopplingar till avbrutna affärer. Prova särskilt att en kollega avbryter affären efter valet men före inskick. Återförsök av redan sparade kvitton ska fortfarande fungera.

Kod i `src/components/finance-request-form.tsx:14,49–50`, `src/components/dealer-registers.tsx:25–29` och `supabase/migrations/20261015214221_dealer_create_idempotency.sql:67–83`.

## Kundarbete, formulär och import

### 15 · Medel · CRM visar tom lista även när hämtningen misslyckas

Vid simulerat läsfel fick jag ”Uppföljningarna kunde inte hämtas” och samtidigt ”Inga uppföljningar att visa”. Kontaktloggen visade motsvarande kombination. Användaren kan tolka en misslyckad läsning som att dagens arbetslista är tom. Koden tömmer även tidigare lästa rader om hämtning av nästa sida misslyckas.

Visa tomläge först efter en lyckad läsning utan rader. Vid tillfälligt fel på nästa sida bör användaren kunna försöka igen från samma position. Kontrollera separat att uppgifter försvinner vid ändrad behörighet. Se `src/components/customer-contact-log.tsx:43–54,117,139–156`.

### 16 · Medel · Intern kundanteckning går inte att läsa i kundkortet

När en kund skapas finns ”Intern anteckning”. Uppgiften sparas av skapandefunktionen och följer med registersvaret. Jag gav registervyn en kund med ”Ring vid lunch” och öppnade kunden. Varken listan eller dialogen visade texten. Dialogen öppnar kontaktloggen, som innehåller andra uppgifter.

Visa anteckningen för avsedda roller på kundkortet. Skilj den visuellt från tidsstämplade kontakter. Prova ny kund, omläsning, ändring och att en intern anteckning inte följer med till kundens offert. Se `src/components/customer-create-form.tsx:22–31`, `src/lib/data/register-actions.ts:87` och `src/components/dealer-workspace.tsx:249,262,273`.

### 17 · Medel · Escape raderar påbörjade formulär utan fråga

På 390 och 1 440 pixlars bredd fyllde jag i registreringsnummer, kundnamn respektive finansbelopp i tre olika dialoger. Efter Escape och återöppning var fältet tomt i alla sex försök. Detta gäller osparade uppgifter. Ingen tidigare sparad post gick förlorad.

Fråga om ändringarna ska kastas när ett ändrat formulär stängs. Låt ett tomt formulär stängas direkt. Prova även klick utanför dialogen och företagsbyte. Se `src/components/dealer-workspace.tsx:335–344`.

### 18 · Lägre · Importen hänvisar till fel fysisk rad

En CSV med rubrik på rad 1, tom rad 2 och ogiltig mätarställning på rad 3 gav fel för rad 2. Tomma rader tas bort innan radnumren skapas. Importen stoppades korrekt.

Visa fysisk rad eller ett tydligt postnummer tillsammans med registreringsnummer. Testa flera tomrader och citerade fält med radbrytningar. Se `src/lib/data/stock-import.mjs:34–43`.

## Förnyade dokumentlänkar – förklarad skillnad i den första granskningen

Jag körde om uppgraderingsprovet i PostgreSQL 17.6 med en separat testanpassning i minnet. Jag började före migration 20261018171440, skapade historiska data och lade därefter på de 46 återstående migreringarna i tidsordning. I jämförelsen av de gamla raderna lade jag till exakt ett förväntat fält, `approval_method = drawn`, enligt `supabase/migrations/20261113104058_direct_deal_contracts.sql:15`.

Två tidigare signaturrader hade fått det nya fältet. Alla äldre värden i jämförelsen var lika. **14 av 14 delprov godkändes i den anpassade körningen**, inklusive parallell förnyelse och hantering av tidigare mejlförsök. Förra rapportens öppna fråga om skillnaden är därmed besvarad för dessa testdata. Ordinarie testfil och dess migrationsordning är fortfarande oförändrade.

## Så upprepas granskningen

Från projektroten efter npm ci och npm run test:setup, med projektets Node 24-miljö, kan följande två observationsprov köras.

- [Databas och import](verification/flodesprov.mjs) körs med `node docs/verification/flodesprov.mjs`. Det använder PGlite i minnet och syntetiska rader för fynd 11, 14 och 18.
- [Arbetsytan i Chromium](verification/arbetsyta.mjs) körs med `node docs/verification/arbetsyta.mjs`. Det använder projektets komponenter och simulerade svar för fynd 13, 14, 16 och 17. Resultaten skrivs ut för jämförelse. Att skriptet avslutas betyder inte att ett fel är rättat.
- Betalnings- och CRM-proven utfördes separat i tillfälliga kopior av testmiljöerna i `tests/deal-fulfilment-ui.test.mjs` och `tests/crm-ui.test.mjs`. Fyll i beloppet från fynd 12 respektive simulera läsfel i båda kontaktvyerna enligt fynd 15.

Granskningen gäller lokala komponenter, databasfunktioner och angivna scenarier. Det fanns ingen komplett inloggad Supabase-miljö. Extern postleverans, bank och annonskanaler ingick inte. Inga skarpa kunduppgifter, betalningar eller externa utskick användes.
