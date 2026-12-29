'use client';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {listUploadedPdfAction,requestUploadedPdfAction,cancelUploadedPdfAction,retryUploadedPdfMailAction,prepareUploadedPdfArchiveAction} from '@/lib/uploaded-pdf/actions';
import {uploadedPdfSource} from '@/lib/uploaded-pdf/validation';
import {UPLOADED_PDF_MAX_BYTES,canRetryUploadedPdfMail,uploadedPdfLinkStatus,type UploadedPdfPage,type UploadedPdfSource} from '@/lib/uploaded-pdf/types';
import {PdfTemplateWorkspace} from './pdf-template-workspace';
import type {DealSigningObservation} from './direct-deal-form';
import {useDescendantBusy} from './use-descendant-busy';
type Props={companyId:string;userId:string;dealId:string;readOnly?:boolean;onSigningStatusChange?:(status:DealSigningObservation)=>void;onBusyChange?:(busy:boolean)=>void;onAccessDenied?:(message:string)=>void};
export function UploadedPdfSigning(props:Props){return <PdfSigningPanel key={`${props.companyId}:${props.userId}:${props.dealId}:${!!props.readOnly}`} {...props}/>;}
function PdfSigningPanel({companyId,userId,dealId,readOnly=false,onBusyChange,onSigningStatusChange,onAccessDenied}:Props){
 const reads=useRef(0),reading=useRef(false),statusCallback=useRef(onSigningStatusChange),observedStatuses=useRef(new Map<string,string>());statusCallback.current=onSigningStatusChange;
 const field=useId(),alive=useRef(false),operation=useDescendantBusy(onBusyChange),locked=useRef(false),nonce=useRef({file:'',requestId:''}),signNonce=useRef({fingerprint:'',requestId:''});
 const[page,setPage]=useState<UploadedPdfPage|null>(null),[selected,setSelected]=useState<UploadedPdfSource|null>(null),[file,setFile]=useState<File|null>(null),[inputKey,setInputKey]=useState(0),[name,setName]=useState(''),[ack,setAck]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[loading,setLoading]=useState(true),[denied,setDenied]=useState(false),[configured,setConfigured]=useState(false),[cancelReason,setCancelReason]=useState('');
 const [templateOpen,setTemplateOpen]=useState(false),[templateBusy,setTemplateBusy]=useState(false),templateBusyRef=useRef(false);
 const reportTemplateBusy=useCallback((value:boolean)=>{templateBusyRef.current=value;setTemplateBusy(value);onBusyChange?.(value||operation.busyRef.current);},[onBusyChange,operation.busyRef]);
 const notice=useRef<HTMLParagraphElement>(null);
 const [linkClock,setLinkClock]=useState(()=>Date.now());
 const linkExpiry=selected?.expiresAt;
 useEffect(()=>{
  if(!linkExpiry)return;
  const expires=Date.parse(linkExpiry);
  let timer:number|undefined;
  function checkExpiry(){
   window.clearTimeout(timer);
   const now=Date.now();
   setLinkClock(now);
   if(expires>now)timer=window.setTimeout(checkExpiry,Math.min(expires-now,2147483647));
  }
  checkExpiry();
  window.addEventListener('focus',checkExpiry);
  return()=>{window.clearTimeout(timer);window.removeEventListener('focus',checkExpiry);};
 },[linkExpiry]);
 const linkStatus=selected?uploadedPdfLinkStatus(selected,linkClock):null;
 const mailKind=selected?.status==='completed'?'completed':'invitation';
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false;reads.current++;};},[]);
 useEffect(()=>{if(error)notice.current?.focus();},[error]);
 function deny(){setPage(null);setSelected(null);setFile(null);setName('');setAck(false);setCancelReason('');setInputKey(k=>k+1);setDenied(true);setError('Din behörighet till dokumentet kunde inte verifieras.');onAccessDenied?.('Din behörighet till dokumentet kunde inte verifieras.');}
 const [pages,setPages]=useState<(string|null)[]>([null]);
 async function load(background=false,trail=pages,pendingOnly=page?.pendingOnly??false,navigate=false){
  const seq=++reads.current;
  reading.current=true;
  if(!background)setLoading(true);
  try{
   const r=await listUploadedPdfAction({companyId,dealId,beforeId:trail.at(-1),pendingOnly});
   if(!alive.current||seq!==reads.current)return;
   if(!r.ok){if(r.code==='access_denied')deny();if(!background||r.code==='access_denied')setError(r.message);return;}
   if(r.page.actorId!==userId||r.page.companyId!==companyId||r.page.dealId!==dealId){deny();return;}
   setPages(trail);setPage(r.page);setConfigured(r.transportConfigured);
   if(navigate){setName('');setAck(false);setCancelReason('');}
   setSelected(old=>!navigate&&old?r.page.documents.find(d=>d.id===old.id)??null:r.page.documents[0]??null);
  }catch{if(alive.current&&seq===reads.current&&!background)setError('Dokumentlistan kunde inte verifieras.');}
  finally{if(seq===reads.current){reading.current=false;if(alive.current&&!background)setLoading(false);}}
 }
 function browse(trail:(string|null)[],pendingOnly:boolean){
  void begin(()=>load(false,trail,pendingOnly,true),false);
 }
 const refreshPending=useRef<()=>void>(()=>{});
 refreshPending.current=()=>{if(!alive.current||denied||readOnly||reading.current||locked.current||templateBusyRef.current||templateOpen||file||name||ack||cancelReason||document.visibilityState==='hidden'||!page?.documents.some(d=>d.status==='pending'))return;void load(true);};
 const hasPending=!!page?.documents.some(d=>d.status==='pending');
 useEffect(()=>{if(!hasPending||readOnly||denied)return;const refresh=()=>refreshPending.current(),timer=window.setInterval(refresh,15000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};},[hasPending,readOnly,denied]);
 useEffect(()=>{if(!page||denied||readOnly)return;for(const source of page.documents){if(observedStatuses.current.get(source.id)===source.status)continue;observedStatuses.current.set(source.id,source.status);statusCallback.current?.({dealId,signingId:source.id,status:source.status,kind:'uploaded_pdf'});}},[page,denied,readOnly,dealId]);
 async function begin(work:()=>Promise<void>,write=true){if(write&&readOnly||locked.current||templateBusyRef.current||denied)return;locked.current=true;reads.current++;reading.current=false;operation.report(true);setError('');setMessage('');try{await work();}catch{if(alive.current)setError('Resultatet kunde inte bekräftas. Uppdatera dokumentlistan innan du försöker igen.');}finally{locked.current=false;operation.report(false);}}
 function upload(){if(!file)return;void begin(async()=>{const fingerprint=[file.name,file.size,file.lastModified].join(':');if(nonce.current.file!==fingerprint)nonce.current={file:fingerprint,requestId:crypto.randomUUID()};const body=new FormData();body.set('sourceId',nonce.current.requestId);body.set('file',file);const response=await fetch(`/api/uploaded-pdfs/upload?${new URLSearchParams({companyId,dealId})}`,{method:'POST',body,redirect:'error'});const result=await response.json();if(!alive.current)return;if(result.ok!==true){if(result.code==='access_denied')deny();setError(typeof result.message==='string'?result.message:'PDF-uppladdningen kunde inte bekräftas.');return;}const source=uploadedPdfSource(result.source,{companyId,dealId,id:nonce.current.requestId});nonce.current={file:'',requestId:''};setSelected(source);setFile(null);setInputKey(k=>k+1);setAck(false);setName('');setMessage('PDF-originalet är sparat. Granska det före utskick.');setCancelReason('');await load(false,[null],false);});}
 function send(){if(!selected||!ack)return;const source=selected,fullName=name.trim(),fingerprint=JSON.stringify([source.id,source.documentHash,fullName]);if(signNonce.current.fingerprint!==fingerprint)signNonce.current={fingerprint,requestId:crypto.randomUUID()};void begin(async()=>{const r=await requestUploadedPdfAction({companyId,sourceId:source.id,documentHash:source.documentHash,fullName,acknowledged:true,requestId:signNonce.current.requestId});if(!alive.current)return;if(!r.ok){if(r.code==='access_denied')deny();setError(r.message);return;}const verified=uploadedPdfSource(r.source,{companyId,dealId,id:source.id});setSelected(verified);setAck(false);setName('');setMessage(r.delivery==='sent'?'Avtalet har skickats till mejltjänsten.':r.delivery==='unconfigured'?'Ditt godkännande är sparat. Utskicket väntar på mejlkonfiguration.':r.delivery==='key_changed'?'Den sparade inbjudans nyckel behöver kontrolleras. Befintliga personliga länkar har inte ändrats. Kontakta Trafexa före nytt utskick.':'Ditt godkännande är sparat. Kontrollera dokumentets utskicksstatus.');await load();});}
 function cancel(){if(!selected)return;const source=selected;void begin(async()=>{const r=await cancelUploadedPdfAction({companyId,sourceId:source.id,reason:cancelReason.trim()});if(!alive.current)return;if(!r.ok){if(r.code==='access_denied')deny();setError(r.message);return;}setCancelReason('');setMessage('Kundlänken är återkallad. Redan sparade underskrifter och original bevaras.');await load();});}
 function retryMail(){if(!selected||!canRetryUploadedPdfMail(selected,mailKind)){setLinkClock(Date.now());return;}const source=selected;void begin(async()=>{const r=await retryUploadedPdfMailAction({companyId,sourceId:source.id,documentHash:source.documentHash,kind:mailKind,acknowledged:true});if(!alive.current)return;if(!r.ok){if(r.code==='access_denied')deny();setError(r.message);setLinkClock(Date.now());return;}setSelected(uploadedPdfSource(r.source,{companyId,dealId,id:source.id}));setMessage(r.delivery==='sent'?'Dokumentet har skickats till mejltjänsten.':r.delivery==='key_changed'?'Den sparade inbjudans nyckel behöver kontrolleras. Befintliga personliga länkar har inte ändrats. Kontakta Trafexa före nytt utskick.':'Kontrollera utskicksstatus innan du försöker igen.');await load();});}
 function prepareArchive(){if(!selected||selected.status!=='completed'||selected.archive)return;const source=selected;void begin(async()=>{const r=await prepareUploadedPdfArchiveAction({companyId,sourceId:source.id});if(!alive.current)return;if(!r.ok){if(r.code==='access_denied')deny();setError(r.message);return;}const verified=uploadedPdfSource(r.source,{companyId,dealId,id:source.id});if(verified.documentHash!==source.documentHash||verified.status!=='completed'||!verified.archive){setError('Dokumentfilerna kunde inte verifieras. Underskrifterna är sparade.');return;}setSelected(verified);setMessage('PDF-avtalet och signeringsbeviset kan nu hämtas.');await load();},false);}
 const busy=operation.busy||loading||templateBusy,base=selected?`/api/uploaded-pdfs/${selected.id}`:'',query=new URLSearchParams({companyId}).toString();
 const status=(s:UploadedPdfSource)=>s.status==='completed'?'Färdigsignerat':s.status==='unavailable'?'Inte tillgängligt':s.status==='draft'?'Redo att granskas':s.delivery==='sent'?'Skickat – väntar på kundens underskrift':s.delivery==='unknown'?'Utskicket behöver kontrolleras':s.delivery==='rejected'?'Mejltjänsten avvisade utskicket':'Väntar på utskick';
 return <section aria-labelledby={`${field}-heading`} className="surface" style={{padding:20,minWidth:0}}><h3 id={`${field}-heading`}>{readOnly?'Sparade PDF-avtal':'Ladda upp PDF för signering'}</h3><p className="muted">{readOnly?'Arkiverad affär. PDF-original, färdigsignerade avtal och signeringsbevis finns kvar.':<>Fristående PDF-signering. Affärens strukturerade avtal används för betalnings- och leveransflödet. Originalet bevaras och en signeringssida läggs till när båda parter har godkänt.</>}</p>
 {loading?<p role="status">Läser dokument…</p>:null}{error?<p ref={notice} tabIndex={-1} role="alert" className="notice error">{error}</p>:null}{message?<p role="status" className="notice">{message}</p>:null}
 {!denied&&page?<><p>Mottagare: <strong>{page.recipientName}</strong> · {page.recipientEmail||'Mejladress saknas'}</p>{!readOnly?<><button type="button" className="button button-outline" aria-expanded={templateOpen} disabled={busy} onClick={()=>setTemplateOpen(value=>!value)}>{templateOpen?'Dölj PDF-mallar':'Fyll avtal från PDF-mall'}</button>{templateOpen?<PdfTemplateWorkspace companyId={companyId} userId={userId} dealId={dealId} blocked={operation.busy||loading} onBusyChange={reportTemplateBusy} onAccessDenied={()=>deny()} onGenerated={source=>{setSelected(source);setName('');setAck(false);setCancelReason('');setTemplateOpen(false);setMessage('Avtalet är ifyllt. Granska PDF-originalet innan du godkänner och skickar det.');void load(false,[null],false);}}/>:null}<div className="workspace-form"><label htmlFor={`${field}-file`}>PDF-original (högst 4 MB, 1–100 sidor)<input key={inputKey} id={`${field}-file`} type="file" accept="application/pdf,.pdf" disabled={busy} onChange={event=>{const f=event.target.files?.[0]??null;if(f&&f.size>UPLOADED_PDF_MAX_BYTES){setError('PDF-filen får vara högst 4 MB.');setFile(null);}else{setFile(f);setError('');}}}/></label><button type="button" className="button button-outline" disabled={busy||!file||!page.recipientEmail} onClick={upload}>Ladda upp och granska</button></div></>:null}
 <div className="button-row">
  <button type="button" className="button button-outline" aria-pressed={!!page.pendingOnly} disabled={busy} onClick={()=>browse([null],!page.pendingOnly)}>{page.pendingOnly?'Visa alla dokument':'Visa bara väntande'}</button>
  {pages.length>1?<button type="button" className="button button-outline" disabled={busy} onClick={()=>browse(pages.slice(0,-1),page.pendingOnly)}>Nyare dokument</button>:null}
  {page.hasMore?<button type="button" className="button button-outline" disabled={busy} onClick={()=>browse([...pages,page.documents.at(-1)!.id],page.pendingOnly)}>Äldre dokument</button>:null}
 </div>
 {page.documents.length===0?<p role="status">{page.pendingOnly?'Inga väntande dokument på sidan.':'Inga dokument på sidan.'}</p>:null}
 {page.documents.length?<label htmlFor={`${field}-document`}>Dokument<select id={`${field}-document`} value={selected?.id??''} disabled={busy} onChange={event=>{if(locked.current)return;setSelected(page.documents.find(d=>d.id===event.target.value)??null);setName('');setAck(false);setCancelReason('');setError('');setMessage('');}}>{!selected?<option value="">Välj dokument</option>:null}{page.documents.map(d=><option key={d.id} value={d.id}>{d.filename} · {status(d)}</option>)}</select></label>:null}
 {selected?<article style={{marginTop:20,minWidth:0}}><h4 style={{overflowWrap:'anywhere'}}>{selected.filename}</h4><p><strong>{status(selected)}</strong></p>
 {linkStatus==='expired'?<p role="status">Kundlänken har gått ut.</p>:null}
 <a className="text-link" href={`${base}/original?${query}`} target="_blank" rel="noopener noreferrer">Granska PDF-originalet i en ny flik</a>
 {!readOnly&&selected.status==='draft'&&linkStatus==='valid'?<><p className="muted">Din bekräftelse gäller detta PDF-original. En personlig signeringslänk skickas till {selected.recipientEmail}.</p><form className="workspace-form" onSubmit={e=>{e.preventDefault();send();}}><label htmlFor={`${field}-name`}>Ditt fullständiga namn<input id={`${field}-name`} required minLength={2} maxLength={160} autoComplete="name" disabled={busy} value={name} onChange={e=>{setName(e.target.value);setAck(false);}}/></label><label><input type="checkbox" checked={ack} disabled={busy} onChange={e=>setAck(e.target.checked)}/> Jag har granskat originalet och godkänner avtalet för {selected.companyName}. Kunden får signera samma dokument. Originalet bevaras och en signeringssida läggs till.</label>{!configured?<p className="muted">Mejlutskicket är inte konfigurerat. Dokumentet kan granskas men inte skickas ännu.</p>:null}<button type="submit" className="button button-green" disabled={busy||!ack||name.trim().length<2||!configured}>Godkänn och skicka för signering</button></form></>:null}
 {!readOnly&&configured&&canRetryUploadedPdfMail(selected,mailKind,linkClock)?<button type="button" className="button button-outline" disabled={busy} onClick={retryMail}>{selected.status==='completed'?'Skicka färdigsignerat avtal':'Försök skicka avtalet igen'}</button>:null}
 {selected.status==='completed'&&selected.archive?<p className="button-row"><a className="button button-green" href={`${base}/signed?${query}`}>Hämta signerat avtal</a><a className="button button-outline" href={`${base}/evidence?${query}`}>Signeringsbevis</a></p>:selected.status==='completed'?<div><p role="status">Underskrifterna är sparade. PDF-avtalet och signeringsbeviset behöver färdigställas innan de kan hämtas.</p><button type="button" className="button button-outline" disabled={busy} onClick={prepareArchive}>Förbered nedladdning</button></div>:null}
 <details style={{marginTop:16}}><summary>Dokumentdetaljer</summary><p style={{overflowWrap:'anywhere'}}>Originalets SHA-256: {selected.originalSha256}</p><p>Signeringssida läggs till. {selected.pageCount} originalsidor. Kunden behöver inget konto.</p>{selected.linkRevoked?<p>Kundlänken är återkallad.</p>:null}<p>Utskicksstatus: {selected.delivery??'Inget utskick begärt'}. Leverantörens mottagande är inte en bekräftelse på leverans till inkorgen.</p>{selected.companySignature?<p>Säljare: {selected.companySignature.fullName}</p>:null}{selected.customerSignature?<p>Kund: {selected.customerSignature.fullName}</p>:null}</details>
 {!readOnly&&!selected.linkRevoked&&['draft','pending','completed'].includes(selected.status)?<details style={{marginTop:16}}><summary>Återkalla kundlänken</summary><label htmlFor={`${field}-cancel`}>Orsak<input id={`${field}-cancel`} value={cancelReason} disabled={busy} minLength={2} maxLength={1000} onChange={e=>setCancelReason(e.target.value)}/></label><button type="button" className="button button-outline" disabled={busy||cancelReason.trim().length<2} onClick={cancel}>Återkalla kundlänken</button></details>:null}
 </article>:null}<button type="button" className="text-link" disabled={busy} onClick={()=>void begin(load,false)}>Uppdatera dokumentlistan</button></>:null}
 </section>;
}
