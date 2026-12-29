'use client';
import {useEffect,useRef,useState}from'react';
import{getDealerNetworkMoreAction,getDealerNetworkAction,mutateDealerNetworkAction}from'@/lib/dealer-network/actions';
import type{NetworkPage,NetworkListing,NetworkOwn}from'@/lib/dealer-network/types';
import type{Json}from'@/lib/supabase/database.types';
import styles from './dealer-network.module.css';
import {formatOre} from '@/lib/calculations/vehicle-calculation';
type Props={companyId:string;actorUserId:string;role:string;demo?:boolean};
type Request={id:string;payload:Record<string,Json>};
const money=formatOre;
export function DealerNetwork(props:Props){return <NetworkSession key={`${props.companyId}:${props.actorUserId}:${props.role}:${props.demo}`} {...props}/>;}
function NetworkSession({companyId,actorUserId,role,demo=false}:Props){
 const[page,setPage]=useState<NetworkPage|null>(null),[query,setQuery]=useState(''),[applied,setApplied]=useState(''),[offset,setOffset]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[selected,setSelected]=useState<NetworkListing|null>(null),[publish,setPublish]=useState<NetworkOwn|null>(null),[message,setMessage]=useState(''),[consent,setConsent]=useState(false),[request,setRequest]=useState<Request|null>(null);
 const[readReplies,setReadReplies]=useState<Record<string,string>>({});
 const[drafts,setDrafts]=useState<Record<string,string>>({});
 const active=useRef(true),loading=useRef(0),locked=useRef(false);
 const canPublish=['owner','admin'].includes(role),canContact=['owner','admin','sales'].includes(role);
 useEffect(()=>{if(!request)return;const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave);},[request]);
 function clearSelection(){
  setSelected(null);setPublish(null);setConsent(false);setMessage('');
 }
 async function load(text=applied,start=offset,saved:'reply'|'listing'|null=null){
  if(!saved&&(busy||request))return;
  setError('');
  if(!saved)setNotice('');
 const ticket=++loading.current;setBusy(true);try{const result=await getDealerNetworkAction(companyId,text,start);if(!active.current||ticket!==loading.current)return;if(!result.ok){setError(result.error);clearSelection();setPage(null);}else if(result.data.companyId!==companyId||result.data.actorId!==actorUserId||result.data.role!==role){clearSelection();setPage(null);setError('Behörigheten har ändrats. Läs om sidan.');}else{
  const fresh=result.data.items.find(item=>item.id===selected?.id);
  const own=result.data.own.find(item=>item.stockId===publish?.stockId);
  if(saved!=='listing'&&((selected&&(!fresh||fresh.version!==selected.version||
      fresh.vehicle.seller!==selected.vehicle.seller||fresh.vehicle.priceOre!==selected.vehicle.priceOre))
      ||(publish&&(!own||own.version!==publish.version||JSON.stringify(own.source)!==JSON.stringify(publish.source))))){
   clearSelection();
   setError('Den valda annonsen har ändrats eller visas inte längre. Välj bil igen och lämna nytt samtycke.');
  }
  setPage(result.data);setApplied(text);setOffset(start);}}catch{if(active.current){clearSelection();setPage(null);setError('Nätverket kunde inte hämtas. Försök igen.');}}finally{if(active.current&&ticket===loading.current)setBusy(false);}}
 async function more(kind:'own'|'threads'|'messages',inquiryId:string|null=null){
  if(busy||request||!page)return;const afterId=kind==='own'?page.own.at(-1)?.stockId:kind==='threads'?page.threads.at(-1)?.id:page.threads.find(t=>t.id===inquiryId)?.messages[0]?.id;if(!afterId)return;
  const ticket=++loading.current;setBusy(true);setError('');
  try{const result=await getDealerNetworkMoreAction(companyId,kind,afterId,inquiryId,kind==='threads'?page.threads.map(t=>t.id):undefined);if(!active.current||ticket!==loading.current)return;
   if(!result.ok){clearSelection();setPage(null);setError(result.error);return;}
   const d=result.data;if(d.companyId!==companyId||d.actorId!==actorUserId||d.role!==role||d.kind!==kind||d.inquiryId!==inquiryId){clearSelection();setPage(null);setError('Behörigheten har ändrats. Läs om sidan.');return;}
   setPage(current=>!current?null:kind==='own'?{...current,own:[...current.own,...d.own.filter(x=>!current.own.some(y=>y.stockId===x.stockId))],hasMoreOwn:d.hasMore}:kind==='threads'?{...current,threads:[...current.threads,...d.threads.filter(x=>!current.threads.some(y=>y.id===x.id))],hasMoreThreads:d.hasMore}:{...current,threads:current.threads.map(t=>t.id!==inquiryId?t:{...t,messages:[...d.messages.filter(x=>!t.messages.some(y=>y.id===x.id)),...t.messages],hasOlderMessages:d.hasMore})});
  }catch{if(active.current&&ticket===loading.current){clearSelection();setPage(null);setError('Fler poster kunde inte verifieras. Uppdatera nätverket och försök igen.');}}finally{if(active.current&&ticket===loading.current)setBusy(false);}
 }
 useEffect(()=>{active.current=true;if(!demo){try{for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('trafexa-network-pending:'))sessionStorage.removeItem(key);}}catch{/* Storage may be unavailable; network operations use memory only. */}void load('',0);}return()=>{active.current=false;++loading.current;};},[]);
 async function mutate(payload?:Record<string,Json>){if(locked.current||demo)return;locked.current=true;setBusy(true);setError('');setNotice('');let current=request;
 try{if(!current){if(!payload)return;current={id:crypto.randomUUID(),payload};setRequest(current);}const result=await mutateDealerNetworkAction(companyId,current.id,current.payload);if(!active.current)return;
 if(!result.ok){
  setError(result.error);
  if(['40001','42501','22023','access_denied','unauthenticated'].includes(result.code))setRequest(null);
  if(['42501','access_denied','unauthenticated'].includes(result.code)){
   clearSelection();setPage(null);setDrafts({});setReadReplies({});
  }else if(result.code==='40001'&&current.payload.action!=='reply'){
   clearSelection();setPage(null);setError(result.error+' Uppdatera nätverket och välj bil igen.');
  }
  return;
 }
 setRequest(null);
 const {action,inquiryId,message:sent}=current.payload;
 if(action==='reply'&&typeof inquiryId==='string'){
  setDrafts(previous=>{
   if(previous[inquiryId]!==sent)return previous;
   const next={...previous};delete next[inquiryId];return next;
  });
  setNotice('Svaret är skickat. Tid och meddelande visas i samtalet.');
 }else{clearSelection();setNotice('Ändringen är sparad.');}
 await load(applied,offset,action==='reply'?'reply':'listing');return true;
 }catch{if(active.current)setError('Resultatet är osäkert. Återförsök samma begäran nedan.');}finally{locked.current=false;if(active.current)setBusy(false);}}
 if(demo)return <section><h2>Handlarnätverk</h2><p>I ett anslutet konto kan ägare och administratörer välja vilka bilar andra bilhandlare får se. Intresseanmälningar hanteras i appen.</p><p>Demoläget skickar inga intresseanmälningar.</p></section>;
 return <section className={styles.network} aria-label="Handlarnätverk"><h2>Handlarnätverk</h2><p>Endast bilar som handlaren har valt att dela visas. En intresseanmälan reserverar eller köper inte bilen.</p>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {request&&<aside><p>Resultatet är inte bekräftat. Behåll sidan öppen och återförsök samma begäran innan du gör fler ändringar.</p><button disabled={busy} onClick={()=>void mutate()}>Återförsök samma begäran</button></aside>}
 <form onSubmit={e=>{e.preventDefault();setError('');void load(query,0);}}><label>Sök märke, modell eller handlare<input disabled={busy||!!request} value={query} maxLength={100} onChange={e=>setQuery(e.target.value)}/></label><button disabled={busy||!!request}>Sök</button><button type="button" disabled={busy||!!request} onClick={()=>void load()}>Uppdatera</button></form>
 {!page&&busy&&<p role="status">Hämtar nätverket…</p>}
 {page&&<><h3>Bilar från andra handlare</h3>{page.items.length===0?<p>Inga tillgängliga delade bilar matchar sökningen.</p>:<ul>{page.items.map(item=><li key={item.id}><strong>{item.vehicle.make} {item.vehicle.model} · {item.vehicle.year}</strong><p>{item.vehicle.mileageKm.toLocaleString('sv-SE')} km · {item.vehicle.seller} · {money(item.vehicle.priceOre)}</p>{canContact&&<button disabled={busy||!!request} onClick={()=>{setError('');setNotice('');setSelected(item);setPublish(null);setMessage('');setConsent(false);}}>Visa intresse</button>}</li>)}</ul>}
 <nav aria-label="Nätverkssidor"><button disabled={busy||!!request||offset===0} onClick={()=>void load(applied,Math.max(0,offset-50))}>Föregående</button><span> Sida {offset/50+1} </span><button disabled={busy||!!request||!page.hasMore} onClick={()=>void load(applied,offset+50)}>Nästa</button></nav>
 {selected&&<form onSubmit={e=>{e.preventDefault();if(!consent||busy||request||!message.trim())return;void mutate({action:'inquire',listingId:selected.id,version:selected.version,message,consent});}}><h3>Intresse för {selected.vehicle.make} {selected.vehicle.model}</h3><p>Säljare {selected.vehicle.seller} · Annonsreferens {selected.id} · Pris {money(selected.vehicle.priceOre)}</p><label>Meddelande<textarea value={message} maxLength={2000} required disabled={busy||!!request} onChange={e=>setMessage(e.target.value)}/></label><label><input type="checkbox" checked={consent} required disabled={busy||!!request} onChange={e=>setConsent(e.target.checked)}/> Jag godkänner att företagets namn, min verifierade e-postadress och meddelandet delas med säljaren och företagets behöriga användare.</label><button disabled={busy||!!request||!consent||!message.trim()}>Skicka intresseanmälan</button><button type="button" disabled={busy||!!request} onClick={clearSelection}>Avbryt</button></form>}
 {canPublish&&<><h3>Våra bilar i nätverket</h3><p>Bilarna visas i sidor. Läs in fler nedan. Ändrat pris eller ändrade biluppgifter pausar delningen tills du publicerar igen. Reserverade och sålda bilar visas inte för andra handlare.</p>{page.own.length===0?<p>Inga bilar att dela.</p>:<ul>{page.own.map(item=><li key={item.stockId}><strong>{item.title} · {item.registration}</strong><p>{item.live?'Delad i nätverket':item.published?'Pausad – uppdatera publiceringen':'Inte delad'}</p>{item.source&&<button disabled={busy||!!request} onClick={()=>{setError('');setNotice('');setPublish(item);setSelected(null);setConsent(false);}}>Granska publicering</button>}{item.published&&<button disabled={busy||!!request} onClick={()=>void mutate({action:'withdraw',stockId:item.stockId,version:item.version})}>Avpublicera</button>}</li>)}</ul>}{page.hasMoreOwn&&<button disabled={busy||!!request} onClick={()=>void more('own')}>Läs in fler av våra bilar</button>}</>}
 {publish&&<form onSubmit={e=>{e.preventDefault();void mutate({action:'publish',stockId:publish.stockId,version:publish.version,source:publish.source as unknown as Json,consent});}}><h3>Publicera {publish.title}</h3><p>{publish.source&&money(publish.source.priceOre)}. Märke, modell, årsmodell, körsträcka, drivmedel, växellåda, försäljningspris och företagsnamn visas för andra anslutna bilhandlare.</p><label><input type="checkbox" required checked={consent} disabled={busy||!!request} onChange={e=>setConsent(e.target.checked)}/> Jag godkänner att dessa uppgifter delas i handlarnätverket.</label><button disabled={busy||!!request||!consent}>Publicera i nätverket</button><button type="button" disabled={busy||!!request} onClick={clearSelection}>Avbryt</button></form>}
 {canContact&&<><h3>Intresseanmälningar</h3><p>Senaste aktivitet visas först. Uppdatera för att hämta nya svar. Lästmarkeringar gäller medan nätverket är öppet. Meddelanden skickas endast i appen.</p>{page.threads.length===0?<p>Inga intresseanmälningar ännu.</p>:page.threads.map(thread=>{
  const last=thread.messages.at(-1);
  return <article key={thread.id}><h4>{thread.title} · {thread.counterparty}</h4>
  {last&&!last.own&&readReplies[thread.id]!==last.id&&<p><strong>Oläst i denna vy</strong> <button type="button" onClick={()=>setReadReplies(current=>({...current,[thread.id]:last.id}))}>Markera som läst</button></p>}
  <p>{thread.direction==='sent'?'Skickad':'Mottagen'} · Kontakt: {thread.senderEmail}</p>{thread.hasOlderMessages&&<button disabled={busy||!!request} onClick={()=>void more('messages',thread.id)}>Visa äldre meddelanden</button>}<ol>{thread.messages.map(m=><li key={m.id}><strong>{m.own?'Vi':'Motparten'}:</strong> {m.text} <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'})}</time></li>)}</ol><form onSubmit={e=>{e.preventDefault();const text=drafts[thread.id];if(!text?.trim()||busy||request)return;void mutate({action:'reply',inquiryId:thread.id,message:text});}}><label>Svara om {thread.title}<textarea name="message" value={drafts[thread.id]??''} onChange={event=>{const value=event.target.value;setDrafts(current=>({...current,[thread.id]:value}));}} required maxLength={2000} disabled={busy||!!request}/></label><button disabled={busy||!!request||!drafts[thread.id]?.trim()}>Skicka svar</button></form></article>})}{page.hasMoreThreads&&<button disabled={busy||!!request} onClick={()=>void more('threads')}>Läs in fler samtal</button>}</>}
 </>}
 </section>;
}
