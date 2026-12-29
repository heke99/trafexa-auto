'use client';
import {useEffect,useRef,useState} from 'react';
import {listFinanceHistoryAction,type FinanceHistoryItem,type FinanceHistoryPage} from '@/lib/data/finance-history-actions';
import type {FinanceApplication} from '@/lib/data/workspace';
type Props={caseId?:string|null;onShowAll?:()=>void;companyId:string;userId:string;role:string;demo?:boolean;items:FinanceApplication[];disabled?:boolean};
const labels:Record<string,string>={purchase:'Köpfinansiering',stock:'Lagerfinansiering',intake:'Registrerad',awaiting_partner:'Inväntar partner',submitted:'Skickad till partner',withdrawn:'Återtagen'};
function money(v:string){const n=BigInt(v);return `${new Intl.NumberFormat('sv-SE').format(n/100n)},${(n%100n).toString().padStart(2,'0')} kr`;}
const date=(value:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(value));
const stockholmTime=(value:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',dateStyle:'short',timeStyle:'short'}).format(new Date(value));
function FollowUp({item}:{item:FinanceHistoryItem}){
 const action=item.handling;
 if(!action)return <span>Trafexas inkorg · Ingen handläggare tilldelad ännu.</span>;
 return <>
  <strong>{action.owner}</strong>
  <small className="cell-subtext">{action.closedAt?'Avslutat ':'Uppföljning senast '}
   <time dateTime={action.closedAt??action.dueAt}>{stockholmTime(action.closedAt??action.dueAt)} svensk tid</time></small>
  <small className="cell-subtext">{action.nextStep}</small>
 </>;
}
export function FinanceHistory(props:Props){
 return <History key={`${props.companyId}:${props.userId}:${props.role}:${props.caseId??''}`} {...props}/>;
}
function History(props:Props){
 const title=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(props.caseId)title.current?.focus();},[props.caseId]);
 const [page,setPage]=useState<FinanceHistoryPage|null>(null),[before,setBefore]=useState<string|null>(null),[trail,setTrail]=useState<(string|null)[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);const scope=`${props.companyId}:${props.userId}:${props.role}`,current=useRef(scope),loaded=useRef<string|null>(null);current.current=scope;
 useEffect(()=>{let active=true;const expected=scope;setLoading(true);setPage(null);loaded.current=null;setError('');(async()=>{try{const result=props.demo?{ok:true as const,page:{companyId:props.companyId,actorUserId:props.userId,actorRole:props.role,applications:props.items.map(r=>({...r,product:r.product as 'purchase'|'stock',requested_amount_ore:String(r.requested_amount_ore),deposit_ore:String(r.deposit_ore)})),nextCursor:null,totalCount:String(props.items.length)}}:await listFinanceHistoryAction({companyId:props.companyId,before,caseId:props.caseId??null});if(!active||current.current!==expected)return;if(!result.ok){setError(result.message);return;}if(result.page.companyId!==props.companyId||result.page.actorUserId!==props.userId||result.page.actorRole!==props.role||props.caseId&&(result.page.applications.length!==1||result.page.applications[0].id!==props.caseId))throw Error();loaded.current=expected;setPage(result.page);}catch{if(active&&current.current===expected)setError('Finanshistoriken kunde inte verifieras. Försök igen.');}finally{if(active&&current.current===expected)setLoading(false);}})();return()=>{active=false;};},[scope,before,refresh,props.demo,props.companyId,props.userId,props.role,props.items,props.caseId]);
 const linkDeals=!props.demo&&['owner','admin','sales','finance'].includes(props.role);
 const visible=loaded.current===scope?page:null;
 return <section className="surface" aria-label="Finanshistorik" style={{padding:22,minWidth:0}}>
  <header className="panel-heading" style={{flexWrap:'wrap'}}>
   <div><h2 ref={title} tabIndex={-1}>{props.caseId?'Din intresseanmälan':'Dina intresseanmälningar'}</h2>
    <p className="small muted">Mottagare: Trafexa{visible?` · ${visible.totalCount} registrerade`:''}</p></div>
   {props.caseId?<button type="button" className="button button-outline" disabled={props.disabled} onClick={props.onShowAll}>Visa alla ärenden</button>:null}
   <button type="button" className="button button-outline" disabled={props.disabled||loading} onClick={()=>setRefresh(n=>n+1)}>Uppdatera historik</button>
  </header>
  {loading?<p role="status">Hämtar finanshistorik…</p>:null}
  {error?<p className="notice error" role="alert">{error}</p>:null}
  {visible?.applications.length?<div className="table-scroll"><table className="data-table">
   <thead><tr><th>Ärendenummer</th><th>Behov</th><th>Handläggning</th><th>Önskat belopp</th><th>Insats</th><th>Löptid</th><th>Status</th><th>Registrerad</th></tr></thead>
   <tbody>{visible.applications.map(item=><tr key={item.id}>
    <td style={{minWidth:170,whiteSpace:'normal',overflowWrap:'anywhere'}}>{item.id}
     {item.deal_id&&linkDeals?<small className="cell-subtext">
      {item.deal_view==='removed'?'Affären är borttagen':props.disabled?'Kopplad affär':<a href={`/deals?dealId=${item.deal_id}${item.deal_view==='archived'?'&archived=1':''}`}>Visa kopplad affär</a>}
     </small>:null}
    </td>
    <td><strong>{labels[item.product]??item.product}</strong>{item.note?<small className="cell-subtext">{item.note}</small>:null}</td>
    <td style={{minWidth:210,whiteSpace:'normal',overflowWrap:'anywhere'}}><FollowUp item={item}/></td>
    <td className="numeric">{money(item.requested_amount_ore)}</td><td className="numeric">{money(item.deposit_ore)}</td>
    <td>{item.term_months?`${item.term_months} månader`:'Ej angiven'}</td>
    <td>{labels[item.status]??item.status}</td><td><time dateTime={item.created_at}>{date(item.created_at)}</time></td>
   </tr>)}</tbody>
  </table></div>:visible?<p>Inget finansbehov registrerat.</p>:null}
  {!props.caseId?<nav aria-label="Finanshistorikens sidor" style={{display:'flex',gap:12,marginTop:16,flexWrap:'wrap'}}>
   <button type="button" className="button button-outline" disabled={props.disabled||loading||!trail.length} onClick={()=>{setPage(null);setBefore(trail.at(-1)??null);setTrail(t=>t.slice(0,-1));}}>Föregående sida</button>
   <button type="button" className="button button-outline" disabled={props.disabled||loading||!visible?.nextCursor} onClick={()=>{if(!visible?.nextCursor)return;setPage(null);setTrail(t=>[...t,before]);setBefore(visible.nextCursor);}}>Äldre intresseanmälningar</button>
  </nav>:null}
 </section>;
}
