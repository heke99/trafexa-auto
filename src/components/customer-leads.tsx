'use client';

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { readAttempt, validAttempt, writeAttempt, type Attempt } from './pending-attempt';
import { getLeadReceiptAction, findLeadCustomersAction, createCustomerLeadAction, listCustomerLeadsAction, updateLeadStatusAction, type LeadCursor, type LeadStatus, type LeadSummary } from '@/lib/data/lead-actions';

const lifetime=7*24*60*60*1000;
export type CustomerLeadsProps = { companyId: string; userId:string; canEdit: boolean; demo?: boolean };
const statusLabels: Record<LeadStatus, string> = { new: 'Ny', contacted: 'Kontaktad', qualified: 'Kvalificerad', closed: 'Avslutad' };
const demoLeads: LeadSummary[] = [{ id: 'demo-lead', status: 'new', subject: 'Intresserad av en kombi. Följ upp önskemål och budget.', createdAt: '2026-10-13T10:00:00Z', customer: { id: 'demo-contact', name: 'Anna Exempel', email: 'anna@example.invalid', phone: null } }];

/** A company switch creates fresh state, so a previous company's contacts never remain visible. */
export function CustomerLeads(props: CustomerLeadsProps) {
  return <CustomerLeadsPanel key={`${props.companyId}:${props.userId}:${props.canEdit}:${props.demo ? 'demo' : 'live'}`} {...props} />;
}

function CustomerLeadsPanel({ companyId, userId, canEdit, demo = false }: CustomerLeadsProps) {
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [leads, setLeads] = useState<LeadSummary[]>(demo ? demoLeads : []);
  const [cursor, setCursor] = useState<LeadCursor>();
  const [loaded, setLoaded] = useState(demo);
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const attemptKey = `trafexa:lead:v1:${companyId}:${userId}`;
  const [attempt,setAttempt] = useState<Attempt|null>(null);
  const [existing,setExisting]=useState(false);
  const [customerId,setCustomerId]=useState('');
  const [query,setQuery]=useState('');
  const [options,setOptions]=useState<NonNullable<LeadSummary['customer']>[]>([]);
  const [more,setMore]=useState<string|null>(null);
  useEffect(()=>{
    if(userId&&!demo&&canEdit)setAttempt(readAttempt(attemptKey,lifetime));
  },[userId,attemptKey,demo,canEdit]);
  const [uncertain,setUncertain]=useState(false);
  const retry = useRef<{ body: string; submission: string; fields:[string,string][] } | undefined>(undefined);
  const alive = useRef(true);
  const readSequence = useRef(0), accessVerified = useRef(demo);

  useEffect(() => { alive.current = true; return () => { alive.current = false; readSequence.current++; accessVerified.current = false; }; }, []);
  function clearRead(message: string, foreign = false) {
    accessVerified.current = false; setLeads([]); setCursor(undefined); setLoaded(false); setListError(message);
    setOptions([]);setMore(null);setCustomerId('');setQuery('');
    if (foreign) { retry.current = undefined;setUncertain(false); setName(''); setEmail(''); setPhone(''); setSubject(''); setMessage(''); }
  }
  async function fetchLeads(older = false) {
    const token = ++readSequence.current;
    accessVerified.current = false; setLoading(true); setLoaded(false); setListError('');
    if (!older) { setLeads([]); setCursor(undefined); }
    try {
      const result = await listCustomerLeadsAction(companyId, older ? cursor : undefined);
      if (!alive.current || token !== readSequence.current) return;
      if (!result.ok) { clearRead(result.message); return; }
      if (result.companyId !== companyId) { clearRead('Kundförfrågningarnas företag kunde inte verifieras. Öppna kundlistan igen.', true); return; }
      accessVerified.current = true;
      setLeads(current => older ? [...current, ...(result.leads ?? [])].filter((lead, index, all) => all.findIndex(entry => entry.id === lead.id) === index) : result.leads ?? []);
      setCursor(result.nextBefore); setLoaded(true);
    } catch { if (alive.current && token === readSequence.current) clearRead('Kundförfrågningarna kunde inte hämtas. Försök igen.'); }
    finally { if (alive.current && token === readSequence.current) setLoading(false); }
  }
  useEffect(() => {
    if (!open || demo) return;
    startTransition(async () => { await fetchLeads(); });
    return () => { readSequence.current++; accessVerified.current = false; };
  }, [open, demo, companyId]);

  function refresh(older = false) {
    if (demo || pending) return;
    startTransition(async () => {
      setError(''); await fetchLeads(older);
    });
  }

  function resetAttempt() {
    if(userId)writeAttempt(attemptKey,null);
    setAttempt(null);retry.current=undefined;setUncertain(false);
  }
  function checkReceipt(){
    if(!attempt||!userId||pending||!accessVerified.current)return;
    startTransition(async()=>{
      setError('');setMessage('');
      try{
        const result=await getLeadReceiptAction(companyId,userId,attempt.id);
        if(!alive.current)return;
        if(!result.ok){setError(result.message);return;}
        resetAttempt();setMessage(result.message);
        setName('');setEmail('');setPhone('');setSubject('');setCustomerId('');
        await fetchLeads();
      }catch{if(alive.current)setError('Kvittot kunde inte kontrolleras. Försök igen.');}
    });
  }
  function searchCustomers(cursor?:string) {
    if(!userId||pending||!accessVerified.current)return;
    startTransition(async()=>{
      setError('');setMessage('');setCustomerId('');setOptions([]);setMore(null);
      try {
        const result=await findLeadCustomersAction(companyId,userId,query.trim(),cursor);
        if(!alive.current||!accessVerified.current)return;
        if(!result.ok){setError(result.message);return;}
        setOptions(result.customers);setMore(result.cursor);
        if(!result.customers.length)setMessage('Inga kunder matchar sökningen.');
      }catch{if(alive.current)setError('Kunderna kunde inte hämtas. Försök igen.');}
    });
  }
  function createLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demo || !canEdit || !accessVerified.current || pending || !event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    form.set('company_id', companyId);
    if(userId)form.set('expected_user_id',userId);
    if(existing&&!customerId&&!uncertain)return;
    if(existing)form.set('existing_customer_id',customerId);
    if(attempt&&!validAttempt(attempt,lifetime)){
      setError('Försöket är äldre än sju dagar. Kontrollera kundlistan innan du startar en ny förfrågan.');return;
    }
    const currentAttempt=attempt??{id:crypto.randomUUID(),startedAt:Date.now()};
    if(userId)writeAttempt(attemptKey,currentAttempt);
    setAttempt(currentAttempt);
    const body=JSON.stringify(Array.from(form.entries()));
    if(!retry.current||(!uncertain&&retry.current.body!==body))retry.current={body,submission:currentAttempt.id,fields:Array.from(form.entries()).map(([key,value])=>[key,String(value)])};
    const frozen=new FormData();for(const [key,value]of retry.current.fields)frozen.set(key,value);
    frozen.set('submission_id', retry.current.submission);
    startTransition(async () => {
      setError(''); setMessage('');
      try {
        const result = await createCustomerLeadAction(frozen);
        if (!alive.current) return;
        if (!result.ok) { setError(result.message);setUncertain(result.uncertain!==false);if(result.uncertain===false){if(!attempt)resetAttempt();else retry.current=undefined;}return; }
        setMessage(result.message); setName(''); setEmail(''); setPhone(''); setSubject('');setCustomerId('');resetAttempt();
        try { await fetchLeads(); }
        catch { if (alive.current) setError('Förfrågan är sparad, men listan kunde inte uppdateras. Uppdatera listan för att se den.'); }
      } catch { if (alive.current) {setUncertain(true);setError('Sparandet kunde inte bekräftas. Försök igen med samma uppgifter inom sju dagar.');} }
    });
  }

  function changeStatus(lead: LeadSummary, status: LeadStatus) {
    if (demo || !canEdit || !accessVerified.current || pending) return;
    const form = new FormData();
    form.set('company_id', companyId); form.set('lead_id', lead.id);
    form.set('previous_status', lead.status); form.set('status', status);
    startTransition(async () => {
      setError(''); setMessage('');
      try {
        const result = await updateLeadStatusAction(form);
        if (!alive.current) return;
        if (!result.ok) {
          setError(result.message);
          if (result.conflict) {
            try { await fetchLeads(); }
            catch { if (alive.current) setError(`${result.message} Uppdatera listan manuellt om den inte kan hämtas.`); }
          }
          return;
        }
        setLeads((current) => current.map((row) => row.id === lead.id ? { ...row, status } : row));
        setMessage(result.message);
      } catch { if (alive.current) setError('Statusen kunde inte bekräftas. Uppdatera listan innan du försöker igen.'); }
    });
  }

  const busy = pending || loading;
  const writesDisabled = busy || !loaded;
  const fieldsDisabled=writesDisabled||uncertain;
  return <details className="surface" style={{ marginTop: 24 }} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary id={`${fieldId}-heading`} style={{ padding: 20, cursor: 'pointer', fontWeight: 600 }}>Kundförfrågningar</summary>
    {open ? <section aria-labelledby={`${fieldId}-heading`} style={{ padding: 20, paddingTop: 0 }}>
      <p className="muted">Samla nya kundkontakter och följ förfrågan från första kontakt till avslut.</p>
      {demo ? <p className="inline-note">Demoläge · exempel och läsvisning. Kundförfrågningar sparas i ett inloggat företagskonto.</p> : !canEdit ? <p className="inline-note">Din roll har läsbehörighet. Ägare, administratörer och säljare kan registrera och uppdatera förfrågningar.</p> : null}
      {loading ? <p role="status">Hämtar kundförfrågningar…</p> : null}
      {loaded && !loading && !leads.length ? <p className="muted">Inga kundförfrågningar har registrerats ännu.</p> : null}
      {leads.length ? <div className="table-scroll"><table className="data-table">
        <caption className="sr-only">Företagets kundförfrågningar</caption>
        <thead><tr><th>Kund / kontakt</th><th>Ärende / anteckning</th><th>Skapad</th><th>Status</th></tr></thead>
        <tbody>{leads.map((lead) => <tr key={lead.id}>
          <td><strong>{lead.customer?.name ?? 'Kontakt saknas'}</strong><span className="cell-subtext">{[lead.customer?.email, lead.customer?.phone].filter(Boolean).join(' · ') || 'Kontaktuppgift saknas'}</span></td>
          <td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: 420 }}>{lead.subject}</td>
          <td>{new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeZone: 'Europe/Stockholm' }).format(new Date(lead.createdAt))}</td>
          <td>{!demo && canEdit ? <LeadStatusForm key={`${lead.id}:${lead.status}`} lead={lead} disabled={writesDisabled} onSave={changeStatus} /> : <span className="badge">{statusLabels[lead.status]}</span>}</td>
        </tr>)}</tbody>
      </table></div> : null}
      {!demo ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
        <button className="button button-outline button-small" type="button" disabled={busy} onClick={() => refresh()}>Uppdatera listan</button>
        {cursor ? <button className="button button-outline button-small" type="button" disabled={busy} onClick={() => refresh(true)}>Visa äldre förfrågningar</button> : null}
      </div> : null}
      {!demo && canEdit ? <form onSubmit={createLead} className="workspace-form" style={{ marginTop: 24 }}>
        <h3>Ny kundförfrågan</h3>{uncertain?<p role="status">Resultatet är osäkert. Uppgifterna är låsta tills samma begäran har bekräftats. Återförsök sparandet nedan.</p>:null}
        {attempt&&userId?<div className="inline-note">
          <p>En tidigare förfrågan saknar bekräftelse. Kontrollera kvittot eller skicka samma uppgifter igen inom sju dagar.</p>
          <button type="button" className="button button-outline" disabled={writesDisabled} onClick={checkReceipt}>Kontrollera tidigare kvitto</button>
          <button type="button" className="text-link" disabled={writesDisabled} onClick={()=>{resetAttempt();setError('');}}>Starta en ny förfrågan</button>
        </div>:null}
        {loaded?<label>Kundkort<select disabled={fieldsDisabled} value={existing?'existing':'new'} onChange={event=>{setExisting(event.target.value==='existing');setCustomerId('');}}>
          <option value="new">Skapa nytt kundkort</option><option value="existing">Använd befintligt kundkort</option>
        </select></label>:null}
        {existing?<div>
          <label>Sök kund<input value={query} maxLength={100} disabled={fieldsDisabled} onChange={e=>{setQuery(e.target.value);setCustomerId('');setOptions([]);setMore(null);}}/></label>
          <button type="button" className="button button-outline" disabled={fieldsDisabled} onClick={()=>searchCustomers()}>Hämta kunder</button>
          {options.length?<label>Befintlig kund<select required disabled={fieldsDisabled} value={customerId} onChange={e=>setCustomerId(e.target.value)}>
            <option value="">Välj kund</option>
            {options.map(c=><option key={c.id} value={c.id}>{[c.name,c.email,c.phone].filter(Boolean).join(' · ')}</option>)}
          </select></label>:null}
          {more?<button type="button" className="text-link" disabled={fieldsDisabled} onClick={()=>searchCustomers(more)}>Nästa sida med kunder</button>:null}
        </div>:<>
        <label htmlFor={`${fieldId}-name`}>Namn<input id={`${fieldId}-name`} name="name" required minLength={2} maxLength={160} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} disabled={fieldsDisabled} /></label>
        <div className="field-pair">
          <label htmlFor={`${fieldId}-email`}>E-post<input id={`${fieldId}-email`} name="email" type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={fieldsDisabled} /></label>
          <label htmlFor={`${fieldId}-phone`}>Telefon<input id={`${fieldId}-phone`} name="phone" type="tel" maxLength={60} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} disabled={fieldsDisabled} /></label>
        </div>
        <p className="small muted">Ange minst e-post eller telefon.</p></>}
        <label htmlFor={`${fieldId}-subject`}>Ärende / anteckning<textarea id={`${fieldId}-subject`} name="subject" required maxLength={2000} rows={3} value={subject} onChange={(event) => setSubject(event.target.value)} disabled={fieldsDisabled} /></label>
        <button className="button button-green" type="submit" disabled={writesDisabled || (existing ? !customerId&&!uncertain : !email.trim() && !phone.trim())}>{pending ? 'Sparar…' : 'Spara kundförfrågan'}</button>
      </form> : null}
      {message ? <p className="notice notice-success" role="status">{message}</p> : null}
      {error ? <p className="notice notice-error" role="alert">{error}</p> : null}
      {listError ? <p className="notice notice-error" role="alert">{listError}</p> : null}
    </section> : null}
  </details>;
}

function LeadStatusForm({ lead, disabled, onSave }: { lead: LeadSummary; disabled: boolean; onSave: (lead: LeadSummary, status: LeadStatus) => void }) {
  const id = useId();
  const [status, setStatus] = useState(lead.status);
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSave(lead, status); }
  return <form onSubmit={submit} style={{ position: 'relative', display: 'flex', gap: 8, alignItems: 'center' }}>
    <label className="sr-only" htmlFor={id}>Status för {lead.customer?.name ?? 'kundförfrågan'}</label>
    <select id={id} value={status} onChange={(event) => setStatus(event.target.value as LeadStatus)} disabled={disabled}>
      {Object.entries(statusLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
    <button type="submit" className="button button-outline button-small" disabled={disabled || status === lead.status}>Spara</button>
  </form>;
}
