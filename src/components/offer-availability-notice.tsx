import type { OfferReview } from '@/lib/offer-review/types';

const labels = {available:'Tillgänglig',reserved:'Reserverad',sold:'Såld',archived:'Arkiverad'};
export function OfferAvailabilityNotice({review,dealer=false}:{review?:OfferReview;dealer?:boolean}) {
  if (!review || !['pending','accepted'].includes(review.status)) return null;
  const state = review.availability;
  if (!state) return <p>Reservationen kunde inte verifieras. Uppdatera offertens status.</p>;
  const expiry = state.expiresAt && new Date(state.expiresAt).toLocaleString('sv-SE', {
    dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Stockholm',
  });
  return <div className="inline-note">
    <strong>Lagerstatus vid kontrollen · {labels[state.stock]}</strong>
    {expiry ? <>
      <p>Reservation för denna affär. {state.protected?'Ursprunglig sluttid':'Sluttid'} {expiry} (svensk tid).</p>
      {state.protected ? <p>Reservationen är skyddad av en accepterad offert eller ett signerat avtal och släpps inte automatiskt.</p>
        : <p>Om reservationen fortfarande gäller när offerten accepteras skyddas den mot automatisk utgång.</p>}
    </> : <>
      <p>Bilen är inte reserverad för denna affär. Ett godkännande av offerten skapar ingen reservation.</p>
      {review.status==='accepted' && (dealer
        ? <a href="/customers" className="button button-outline button-small">Öppna kunduppföljningar</a>
        : <p>Kontakta bilhandlaren för att bekräfta tillgängligheten.</p>)}
    </>}
  </div>;
}
