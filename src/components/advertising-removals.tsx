import type { RemovalPage, RemovalTask } from '@/lib/advertising/database.types';
import { channelNames } from './channel-connections';

export function AdvertisingRemovals({ page, canEdit, busy, onPage, onRecord, after }: {
  page: RemovalPage;
  canEdit: boolean;
  busy: boolean;
  onPage: (cursor: string | null) => void;
  onRecord: (task: RemovalTask, reference: string) => void;
  after: string | null;
}) {
  if (!page.items.length && !after) return null;
  return <section className="surface" aria-label="Avpublicering efter försäljning">
    <h3>Avpublicering efter försäljning</h3>
    <p>Företagets ägare ansvarar för kontroll hos varje kanal. Gör avpubliceringen hos kanalen.
      Här registrerar du uppföljningen manuellt. Trafexa skickar ingen begäran till kanalen.</p>
    {page.items.map(task => <article key={task.id + task.revision + task.status} style={{ overflowWrap: 'anywhere' }}>
      <h4>{task.registration} · {channelNames[task.channel]}</h4>
      <p>{task.status==='sold' ? 'Bilen är såld. Kontrollera annonsen och begär avpublicering hos kanalen.' :
        task.status==='requested' ? 'Avpublicering begärd. Väntar på bekräftelse från kanalen.' :
          'Borttagande manuellt verifierat.'}</p>
      {task.recordedAt && <p>{task.reference} · {new Date(task.recordedAt).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'})}</p>}
      {canEdit && task.status!=='verified' && <form className="workspace-form" onSubmit={event=>{
        event.preventDefault();
        const reference=String(new FormData(event.currentTarget).get('reference')??'').trim();
        if (reference) onRecord(task,reference);
      }}>
        <label>{task.status==='sold' ? 'Referens för begäran' : 'Referens till kanalens bekräftelse'}
          <input name="reference" required pattern=".*\S.*" maxLength={160} disabled={busy}/>
        </label>
        <button type="submit" className="button button-outline" disabled={busy}>{task.status==='sold' ?
          'Registrera gjord begäran' : 'Jag har verifierat att annonsen är borttagen'}</button>
      </form>}
    </article>)}
    {after && <button type="button" className="text-link" disabled={busy} onClick={()=>onPage(null)}>Första sidan</button>}
    {page.hasMore && <button type="button" className="text-link" disabled={busy} onClick={()=>onPage(page.items.at(-1)!.id)}>Nästa sida med avpubliceringar</button>}
  </section>;
}
