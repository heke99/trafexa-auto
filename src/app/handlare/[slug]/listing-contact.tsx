'use client';

import { useState } from 'react';

type Contact = { email: string; title: string; reference: string };

export function ListingContact({ email, title, reference }: Contact) {
  const [attempted, setAttempted] = useState(false);
  const subject = `Förfrågan om ${title} · Annons ${reference}`;
  return <>
    <p>Annonsreferens <span style={{ userSelect: 'all' }}>{reference}</span></p>
    <a className="button button-outline" href={`mailto:${email}?subject=${encodeURIComponent(subject)}`}
      onClick={() => setAttempted(true)}>Kontakta handlaren om bilen</a>
    {attempted && <p role="status">Webbläsaren har ombetts öppna din mejlapp. Skicka meddelandet där.
      Trafexa har inte skickat eller registrerat någon förfrågan.</p>}
    <details>
      <summary>Kopiera e-post och ämnesrad</summary>
      <p>Om mejlappen inte öppnas kan du kopiera uppgifterna till valfri e-posttjänst.</p>
      <label>E-post<input style={{ width:'100%' }} readOnly value={email} onFocus={event=>event.target.select()}/></label>
      <label>Ämnesrad<textarea style={{ width:'100%' }} readOnly rows={4} value={subject} onFocus={event=>event.target.select()}/></label>
    </details>
  </>;
}
