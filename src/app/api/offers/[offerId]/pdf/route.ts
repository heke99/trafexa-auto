import { getActiveCompanyContext } from '@/lib/data/company-context';
import { generateOfferPdf, parseOfferSnapshot, formatOfferMoney, formatOfferSignedMoney, OfferCharacterError } from '@/lib/documents/offer-pdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ offerId: string }> }) {
  const { offerId } = await params;
  if (!uuid.test(offerId)) return new Response('Offerten kunde inte hittas.', { status: 404, headers });
  let context: Awaited<ReturnType<typeof getActiveCompanyContext>>;
  try { context = await getActiveCompanyContext(); }
  catch { return new Response('Logga in i rätt företag för att hämta offerten.', { status: 401, headers }); }
  const { data, error } = await context.db.from('offers').select('id,company_id,deal_id,version,snapshot').eq('company_id', context.company).eq('id', offerId).maybeSingle();
  if (error) return new Response('Offerten kunde inte hämtas. Försök igen.', { status: 503, headers });
  if (!data) return new Response('Offerten kunde inte hittas.', { status: 404, headers });
  let snapshot: ReturnType<typeof parseOfferSnapshot> | undefined;
  try {
    snapshot = parseOfferSnapshot(data.snapshot);
    if (snapshot.company.id !== data.company_id || snapshot.deal_id !== data.deal_id || snapshot.version !== data.version) throw new Error('Invalid offer identity');
    const pdf = await generateOfferPdf(snapshot, data.id);
    return new Response(new Uint8Array(pdf), { status: 200, headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="offert-${data.id.toLowerCase()}-v${data.version}.pdf"` } });
  } catch (error) {
    if (snapshot && error instanceof OfferCharacterError) {
      // Historical versions must remain readable even when a font cannot draw
      // an original character. Use plain UTF-8 only and the same parsed whitelist.
      const {company,customer,vehicle,stock,trade_in:trade}=snapshot;
      const lines = [
        error.message,
        'Här visas den sparade versionen i textformat. Originalet ligger kvar oförändrat.',
        'Rätta uppgiften och skapa en ny version om affären tillåter det, annars kontakta supporten.',
        '',
        `Offert v${snapshot.version} · ${company.name} · ${company.organisation_number}`,
        `Upprättad ${snapshot.issued_at} · Giltig till ${snapshot.valid_until}`,
        `Kund · ${[customer.name,customer.email,customer.phone,customer.address].filter(Boolean).join(' · ')}`,
        `Fordon · ${vehicle.make} ${vehicle.model} · ${vehicle.model_year} · ${vehicle.registration_number} · ${vehicle.vin??''} · ${vehicle.mileage_km} km`,
        `Totalpris · ${formatOfferMoney(snapshot.sale_price_ore)}`,
        snapshot.vat.amount_ore ? `Standardmoms 25 % · ${formatOfferMoney(snapshot.vat.amount_ore)}`
          : stock.vat_scheme==='vmb'?'Vinstmarginalbeskattning':'Momsmodellen behöver kontrolleras.',
        ...(trade ? [
          `Inbyte · ${trade.make} ${trade.model} · ${trade.registration} · ${formatOfferMoney(trade.value_ore)}`,
          `Angiven skuld · ${formatOfferMoney(trade.debt_ore)}`,
          `Belopp att betala · ${formatOfferSignedMoney(trade.amount_to_pay_ore)}`,
        ] : []),
        '', 'Villkor', snapshot.terms,
      ];
      return new Response(lines.join('\n'), { status: 422, headers: {...headers,'Content-Type':'text/plain; charset=utf-8'} });
    }
    return new Response('PDF-underlaget kunde inte skapas. Kontrollera offertens uppgifter och försök igen.', { status: 500, headers }); }
}
