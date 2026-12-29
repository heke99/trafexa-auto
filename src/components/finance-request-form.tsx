'use client';

import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {ArrowRight,ShieldCheck} from 'lucide-react';
import {createFinanceIntakeRequestAction,type FinanceIntakeCreateInput} from '@/lib/data/create-record-actions';
import {normalizeCreateMoney,normalizeCreateText,useCreateRequest} from './use-create-request';
import type {WorkspaceSnapshot} from '@/lib/data/workspace';
import type {DealerRegisterDeal,DealerRegisterPage} from '@/lib/registers/types';
import {formatOre} from '@/lib/calculations/vehicle-calculation';
import {loadDealerRegisterPage} from '@/lib/data/register-actions';
import {DealerRegisters} from './dealer-registers';

type Props={onOpenCase?:(id:string)=>void;snapshot:WorkspaceSnapshot;companyId:string;demo?:boolean;onBusyChange?:(busy:boolean)=>void};
const date=(value:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(value));
const statuses:Record<string,string>={draft:'Utkast',reserved:'Reserverad',cancelled:'Avbruten',completed:'Slutförd'};
function description(deal:DealerRegisterDeal){return `${statuses[deal.status]} · ${deal.stockItem.vehicles.make} ${deal.stockItem.vehicles.model} · ${deal.stockItem.vehicles.registration_number} · ${deal.customer.name} · ${formatOre(String(deal.sale_price_ore))} · ${date(deal.created_at)}`;}


type Selection = {deal:DealerRegisterDeal;snapshot:WorkspaceSnapshot|null}|'changed'|null;
function checkedSelection(previous:DealerRegisterDeal,deal:DealerRegisterDeal|undefined,snapshot:WorkspaceSnapshot):Selection{
 if(!deal||deal.status==='cancelled'||deal.id!==previous.id||deal.customer_id!==previous.customer_id||
    deal.stock_item_id!==previous.stock_item_id||deal.reservationId!==previous.reservationId||
    !!deal.archived!==!!previous.archived||description(deal)!==description(previous))return 'changed';
 return {deal,snapshot};
}

export function FinanceRequestForm(props:Props){
 const {snapshot,companyId,demo=false}=props;
 const role=snapshot.membership?.role??'viewer';
 if(companyId!==snapshot.organization?.id||!['owner','admin','sales','finance'].includes(role))return <p role="status">Du har inte behörighet att anmäla finansbehov i det aktiva företaget.</p>;
 return <ScopedFinanceRequestForm key={`${companyId}:${snapshot.user.id}:${role}:${demo}`} {...props}/>;
}
function ScopedFinanceRequestForm({snapshot,companyId,demo=false,onBusyChange,onOpenCase}:Props){
 const [fields,setFields]=useState({product:'purchase' as 'purchase'|'stock',requestedAmount:'',deposit:'0',termMonths:'',note:''});
 const [pickerOpen,setPickerOpen]=useState(false);
 const [restartReview,setRestartReview]=useState(false),[restartAck,setRestartAck]=useState(false),[restartNotice,setRestartNotice]=useState('');
 const restartHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(restartReview)restartHeading.current?.focus();},[restartReview]);
 const [selection,setSelection]=useState<Selection>(null);
 const [verified,setVerified]=useState<{page:DealerRegisterPage;snapshot:WorkspaceSnapshot}|null>(null);
 const [receiptId,setReceiptId]=useState<string|null>(null);
 const summaryId=useId();
 const request=useCreateRequest<Omit<FinanceIntakeCreateInput,'requestId'>>({companyId,actorId:snapshot.user.id,kind:'finance_intake',onBusyChange,action:async input=>{
  const result=await createFinanceIntakeRequestAction(input);
  if(!result.ok&&input.dealId&&result.invalidatedDealId===input.dealId){
   setSelection('changed');
   setVerified(null);
  }
  return result;
 },onSuccess:receipt=>{setReceiptId(receipt.recordId);setFields({product:'purchase',requestedAmount:'',deposit:'0',termMonths:'',note:''});setSelection(null);},onDenied:()=>{setFields({product:'purchase',requestedAmount:'',deposit:'0',termMonths:'',note:''});setSelection(null);setVerified(null);}});
 const frozen=request.pending||request.state.status==='unknown';
 const choice=selection==='changed'?null:selection;
 const selected=choice&&(choice.snapshot===snapshot||frozen)?choice.deal:null;
 const blockedLink=!!selection&&!selected;
 const disabled=demo||request.pending||request.state.status==='unknown'||request.denied||request.conflicted;
 const change=(key:keyof typeof fields,value:string)=>{request.edit();setRestartNotice('');setFields(current=>({...current,[key]:value}));};
 const clearSelection=useCallback(()=>{setSelection(null);setVerified(null);},[]);
 const recheckSelection=useCallback(()=>{
  setVerified(null);
  setSelection(current=>current&&current!=='changed'?{...current,snapshot:null}:current);
 },[]);
 const invalidateSelection=useCallback(()=>{setSelection(current=>current?'changed':null);setVerified(null);},[]);
 const verifySelection=useCallback((page:DealerRegisterPage)=>{
  setVerified({page,snapshot});
  setSelection(current=>{
   if(!current||current==='changed'||page.kind!=='deals')return current;
   const deal=page.rows.find(row=>row.id===current.deal.id);
   // A changed filter or page is not evidence that the chosen deal is gone.
   return deal?checkedSelection(current.deal,deal,snapshot):current;
  });
 },[snapshot]);
 // A fresh workspace can omit the deal, including when its picker is closed.
 // Reuse a matching fresh picker row, otherwise verify by exact id.
 useEffect(()=>{
  if(!choice||choice.snapshot===snapshot||frozen||pickerOpen&&verified?.snapshot!==snapshot)return;
  let active=true;
  const previous=choice.deal;
  void loadDealerRegisterPage({kind:'deals',expectedCompanyId:companyId,query:previous.id,status:previous.archived?'archived':'all'}).then(result=>{
   if(!active)return;
   const page=result.ok?result.page:null;
   const deal=page?.kind==='deals'&&page.companyId===companyId&&page.actorId===snapshot.user.id&&page.role===snapshot.membership?.role
    ?page.rows.find(row=>row.id===previous.id):undefined;
   setSelection(current=>current===choice?checkedSelection(previous,deal,snapshot):current);
  }).catch(()=>{if(active)setSelection(current=>current===choice?'changed':current);});
  return()=>{active=false;};
 },[choice,snapshot,frozen,pickerOpen,verified,companyId]);
 if(request.denied)return <p role="alert">{request.state.message}</p>;
 return <>
  <div className="inline-note"><ShieldCheck size={19}/><p>Detta är en intresseanmälan till Trafexa. Ingen kreditupplysning tas och ingen ansökan skickas till en bank.</p></div>
  <section aria-label="Kopplad affär" style={{marginBlock:'16px'}}>
   <p id={summaryId}>{selected?<>Vald affär: <strong>{description(selected)}</strong></>:selection==='changed'?<span role="status">Affären har ändrats eller kunde inte verifieras. Välj affär på nytt eller ta bort kopplingen innan du skickar.</span>:choice?'Kontrollerar vald affär…':'Ingen kopplad affär. Du kan anmäla behovet utan att välja en affär.'}</p>
   <button type="button" className="button button-outline" aria-expanded={pickerOpen} disabled={request.pending||request.state.status==='unknown'||request.denied||request.conflicted} onClick={()=>setPickerOpen(value=>!value)}>{pickerOpen?'Stäng affärsväljaren':selected?'Byt affär':'Välj affär'}</button>
   {selection?<button type="button" className="button button-outline" disabled={disabled} onClick={()=>{request.edit();setSelection(null);}}>Ta bort koppling</button>:null}
  </section>
  {pickerOpen?<DealerRegisters blocked={request.pending||request.state.status==='unknown'} kind="deals" companyId={companyId} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo} snapshot={snapshot} onRefresh={recheckSelection} onReadFailure={invalidateSelection} onPage={verifySelection} renderRows={page=>page.kind==='deals'?<ul style={{listStyle:'none',padding:0}}>{page.rows.map(deal=><li key={deal.id} style={{paddingBlock:12,borderBottom:'1px solid var(--border)',overflowWrap:'anywhere'}}><p>{description(deal)}</p><button type="button" className="button button-outline" aria-pressed={selected?.id===deal.id} disabled={deal.status==='cancelled'||disabled||verified?.page!==page||verified.snapshot!==snapshot} onClick={()=>{request.edit();setSelection({deal,snapshot});}}>Välj {deal.stockItem.vehicles.registration_number}</button></li>)}</ul>:null}/>:null}
  <form method="post" className="workspace-form" aria-label="Anmäl finansbehov" onSubmit={event=>{event.preventDefault();if(disabled||blockedLink)return;setRestartNotice('');void request.submit({companyId,product:fields.product,dealId:selected?.id??null,requestedAmount:normalizeCreateMoney(fields.requestedAmount),deposit:normalizeCreateMoney(fields.deposit),termMonths:normalizeCreateText(fields.termMonths).replace(/^0+(?=\d)/,''),note:normalizeCreateText(fields.note)});}}>
   {request.state.message?<p data-saved={request.state.status==='success'} role={request.state.status==='success'?'status':'alert'}>{request.state.message}
    {request.state.status==='success'&&receiptId?<span style={{display:'block',overflowWrap:'anywhere'}}>Ärendenummer {receiptId} · Trafexas inkorg. {onOpenCase?<button className="button button-outline" type="button" onClick={()=>onOpenCase(receiptId)}>Visa ärendet</button>:null}</span>:null}
   </p>:null}
  {request.state.status==='unknown'?<button type="button" className="button button-outline" onClick={request.retry}>Kontrollera samma begäran</button>:null}
  {request.conflicted&&!restartReview?<button type="button" className="button button-outline" onClick={()=>{setRestartReview(true);setRestartAck(false);}}>Granska ny finansbegäran</button>:null}
  {request.conflicted&&restartReview?<section className="surface" style={{padding:16,display:'grid',gap:12}} aria-label="Granska ny finansbegäran"><h3 ref={restartHeading} tabIndex={-1}>Börja om efter kontroll</h3><p>Den tidigare begäran har andra sparade uppgifter. Kontrollera registrerade intresseanmälningar innan du börjar om. Belopp och beskrivning behålls, men affärskopplingen tas bort och måste väljas och verifieras igen.</p><label style={{display:'flex',flexDirection:'row',alignItems:'flex-start',gap:10}}><input type="checkbox" style={{width:18,height:18,flexShrink:0,marginTop:2}} checked={restartAck} onChange={event=>setRestartAck(event.target.checked)}/><span>Jag har kontrollerat registrerade intresseanmälningar och vill börja om med en ny begäran.</span></label><button type="button" className="button button-outline" disabled={!restartAck} onClick={()=>{if(!restartAck||!request.restartConflict())return;clearSelection();setPickerOpen(false);setRestartReview(false);setRestartAck(false);setRestartNotice('Uppgifterna kan granskas på nytt. Välj affären igen om intresseanmälan ska kopplas till en affär. Inget har skickats.');}}>Börja om med finansbegäran</button><button type="button" className="button button-outline" onClick={()=>{setRestartReview(false);setRestartAck(false);}}>Avbryt omstart</button></section>:null}
  {restartNotice?<p role="status">{restartNotice}</p>:null}
   <input type="hidden" name="expected_company_id" value={companyId}/><input type="hidden" name="deal_id" value={selected?.id??''}/>
   {demo?<p className="form-privacy">Demonstration i läsläge. Ingen intresseanmälan skickas.</p>:null}
   <label>Vad gäller behovet?<select name="product" value={fields.product} onChange={e=>change('product',e.target.value)} disabled={disabled}><option value="purchase">Köpfinansiering för kund</option><option value="stock">Lagerfinansiering för företaget</option></select></label>
   <p aria-describedby={summaryId}>{selected?'Intresseanmälan kopplas till vald affär ovan.':blockedLink?'Kontrollera affärskopplingen ovan.':'Intresseanmälan skickas utan kopplad affär.'}</p>
   <div className="field-pair"><label>Önskat finansbelopp, kr<input name="requested_amount" value={fields.requestedAmount} onChange={e=>change('requestedAmount',e.target.value)} type="number" min="1" step="0.01" required disabled={disabled}/></label><label>Kontantinsats, kr<input name="deposit" value={fields.deposit} onChange={e=>change('deposit',e.target.value)} type="number" min="0" step="0.01" required disabled={disabled}/></label></div>
   <label><span>Önskad löptid, månader <span className="optional">valfritt</span></span><input name="term_months" value={fields.termMonths} onChange={e=>change('termMonths',e.target.value)} type="number" min="1" max="120" disabled={disabled}/></label>
   <label>Beskriv behovet<textarea name="note" value={fields.note} onChange={e=>change('note',e.target.value)} rows={3} maxLength={2000} placeholder="Vad vill du finansiera? Lämna inga personnummer eller kreditunderlag här." disabled={disabled}/></label>
   <button type="submit" className="button button-green" disabled={disabled||blockedLink}>{request.pending?'Sparar…':<>Skicka intresseanmälan <ArrowRight size={17}/></>}</button>
  </form>
 </>;
}
