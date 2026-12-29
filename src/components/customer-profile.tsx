'use client';

import {useEffect,useRef,useState} from 'react';
import {getCustomerProfileAction,saveCustomerProfileAction,type CustomerFields,type CustomerProfileData} from '@/lib/data/customer-profile-actions';
import type {CustomerContactLogProps} from './customer-contact-log';

type Props = Omit<CustomerContactLogProps,'onChanged'> & {onSaved?:()=>void};
const labels = {name:'Namn / företagsnamn',email:'Mejladress',phone:'Telefon',address:'Adress',notes:'Intern anteckning'};
const keys = Object.keys(labels) as (keyof CustomerFields)[];
export function CustomerProfile(props:Props){
  return <Profile key={`${props.companyId}:${props.userId}:${props.customerId}:${props.canEdit}:${!!props.demo}`} {...props}/>;
}
function Profile({companyId,userId,customerId,canEdit,demo,onBusyChange,onAccessDenied,onSaved}:Props){
  const [current,setCurrent]=useState<CustomerProfileData|null>(null);
  const [draft,setDraft]=useState<CustomerFields|null>(null);
  const [review,setReview]=useState(false),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
  const [error,setError]=useState(''),[conflict,setConflict]=useState(false);
  const seq=useRef(0),locked=useRef(false);
  const changes=keys.filter(key=>draft&&current&&draft[key]!==current.fields[key]);
  async function run(save=false){
    if(demo||locked.current)return;
    const token=++seq.current;
    locked.current=true;setBusy(true);setError('');setSaved(false);
    if(save)onBusyChange?.(true);
    try{
      const scope={companyId,userId,customerId};
      const result=save&&current&&draft
        ?await saveCustomerProfileAction({...scope,expectedVersion:current.version,fields:draft})
        :await getCustomerProfileAction(scope);
      if(token!==seq.current)return;
      if(!result.ok){
        setError(result.message);
        if(result.code==='access_denied'||result.code==='unauthenticated'){
          setCurrent(null);setDraft(null);setReview(false);onAccessDenied?.();
        }else if(result.code==='conflict'||result.code==='unavailable'){
          setConflict(true);
        }
        return;
      }
      setCurrent(result.profile);setDraft(null);setReview(false);setConflict(false);
      if(save){setSaved(true);onSaved?.();}
    }catch{
      if(token===seq.current){setError('Kundkortet kunde inte bekräftas. Hämta senaste versionen.');setConflict(true);}
    }finally{
      if(token===seq.current){locked.current=false;setBusy(false);if(save)onBusyChange?.(false);}
    }
  }
  useEffect(()=>{
    void run();
    return ()=>{seq.current++;locked.current=false;};
  },[]); // Remounted on any scope or permission change.
  if(demo)return null;
  return <section data-unsaved={!!changes.length} aria-label="Kundkort" style={{overflowWrap:'anywhere'}}>
    <h3>Kundkort</h3>
    {busy?<p role="status">{review?'Kontrollerar kundkortet…':'Hämtar kundkortet…'}</p>:null}
    {error?<p role="alert">{error}</p>:null}
    {saved?<p data-saved="true" role="status">Kundkortet har uppdaterats.</p>:null}
    {current&&!draft?<><dl>{keys.map(key=><div key={key}><dt><strong>{labels[key]}</strong></dt>
      <dd style={{whiteSpace:'pre-wrap',marginLeft:0}}>{current.fields[key]||'Ej angivet'}</dd></div>)}</dl>
      {canEdit?<button type="button" className="button button-outline" disabled={busy} onClick={()=>{setSaved(false);setDraft({...current.fields});}}>Rätta kunduppgifter</button>:null}
    </>:null}
    {current&&draft&&!review?<form className="workspace-form" onSubmit={event=>{
      event.preventDefault();if(!changes.length||busy||conflict)return;
      setDraft({...draft,name:draft.name.trim(),email:draft.email.trim().toLowerCase(),phone:draft.phone.trim(),notes:draft.notes.trim(),address:draft.address.trim()});
      setReview(true);setError('');
    }}>
      {keys.map(key=><label key={key}>{labels[key]}
        {key==='notes'||key==='address'?<textarea disabled={busy} value={draft[key]} maxLength={key==='notes'?2000:500} onChange={event=>setDraft({...draft,[key]:event.target.value})}/>:
        <input disabled={busy} type={key==='email'?'email':'text'} required={key==='name'} minLength={key==='name'?2:undefined} maxLength={key==='email'?254:key==='name'?160:60} value={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.value})}/>}
      </label>)}
      <p>Anteckningen visas internt. Ange inga känsliga uppgifter eller kreditunderlag.</p>
      <button className="button button-green" disabled={busy||!changes.length||conflict}>Granska ändringar</button>
      <button type="button" className="text-link" disabled={busy} onClick={()=>setDraft(null)}>Avbryt redigering</button>
    </form>:null}
    {current&&draft&&review?<div>
      <h4>Granska ändringar</h4>
      {changes.map(key=><p key={key} style={{whiteSpace:'pre-wrap'}}><strong>{labels[key]}</strong><br/>{current.fields[key]||'Ej angivet'} → {draft[key]||'Tas bort'}</p>)}
      {!changes.length?<p>Inga ändringar att spara.</p>:null}
      <p>Tidigare offerter och avtal behåller sina uppgifter. Kontrollera även eventuella pågående kundlänkar vid ändrad e-postadress.</p>
      <button type="button" className="button button-green" disabled={busy||conflict||!changes.length} onClick={()=>void run(true)}>Spara ändringar</button>
      <button type="button" className="button button-outline" disabled={busy} onClick={()=>setReview(false)}>Tillbaka till redigering</button>
    </div>:null}
    {conflict||(!current&&!busy)?<button type="button" className="button button-outline" disabled={busy} onClick={()=>void run()}>{draft?'Kasta utkast och hämta senaste versionen':'Hämta senaste versionen'}</button>:null}
  </section>;
}
