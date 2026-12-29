'use client';
import {useEffect,useRef,useState} from 'react';
import {financeQueueAction,type FinanceCase} from '@/lib/platform-admin/finance-queue';
import {formatOre} from '@/lib/calculations/vehicle-calculation';

type Props={actorUserId:string;onBusyChange:(busy:boolean)=>void;onDenied:(message:string)=>void};
type Command=Parameters<typeof financeQueueAction>[1];
const date=(s:string)=>new Date(s).toLocaleString('sv-SE',{dateStyle:'short',timeStyle:'short'});
export function PlatformFinanceQueue({actorUserId,onBusyChange,onDenied}:Props){
  const [page,setPage]=useState<{items:FinanceCase[];total:string;more:boolean}|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const generation=useRef(0);
  const [reloadRequired,setReloadRequired]=useState(false);
  async function run(command:Command){
    const request=++generation.current;
    setBusy(true);onBusyChange(true);setError('');setNotice('');
    try{
      let result=await financeQueueAction(actorUserId,command);
      if(generation.current!==request)return;
      if(result.ok&&command.operation!=='list'){
        setPage(null);setNotice(command.operation==='close'?'Ärendet är avslutat.':'Ansvar och svarstid sparade.');
        result=await financeQueueAction(actorUserId,{operation:'list'});
      }
      if(generation.current!==request)return;
      if(!result.ok){
        if(result.code==='access_denied'){setPage(null);onDenied(result.message);return;}
        setReloadRequired(result.code!=='invalid_input');setError(result.message);return;
      }
      setReloadRequired(false);setPage(result.page);
    }catch{if(generation.current===request){setReloadRequired(true);setError('Inget kvitto kunde hämtas. Uppdatera och kontrollera utfallet.');}}
    finally{if(generation.current===request){setBusy(false);onBusyChange(false);}}
  }
  useEffect(()=>{
    void run({operation:'list'});
    return()=>{++generation.current;onBusyChange(false);};
  },[actorUserId]);
  return <section className="surface admin-panel" aria-label="Finansinkorg">
    <h2>Öppna finansärenden {page&&'· '+page.total}</h2>
    <p>Äldsta ärendet först. Handlaren ser ansvarig, svarstid och återkoppling i finanshistoriken. Inget skickas till en bank.</p>
    <button className="button button-outline" disabled={busy} onClick={()=>run({operation:'list'})}>Uppdatera från början</button>
    {busy&&<p role="status">Hämtar aktuellt läge…</p>}{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
    {page?.items.length===0&&<p>Inga öppna ärenden på denna sida.</p>}
    {page?.items.map(item=><details key={item.id+':'+item.version} style={{overflowWrap:'anywhere',paddingBlock:'1rem'}}>
      <summary>{item.company} · {item.product==='stock'?'Lager':'Köp'} · {formatOre(item.amount)} · {item.handling?item.handling.owner+' · '+(Date.parse(item.handling.dueAt)<Date.now()?'Försenat · ':'')+date(item.handling.dueAt):'Väntar på handläggare'}</summary>
      <p>Ärende {item.id} · Inkom {date(item.createdAt)}</p>
      {item.dealId&&<p>Affär {item.dealId}</p>}
      <p>Insats {formatOre(item.deposit)} {item.term&&'· '+item.term+' månader'}</p>
      {item.note&&<p>{item.note}</p>}
      {item.handling&&<p>Planerad återkoppling · {item.handling.nextStep}</p>}
      <form className="workspace-form" onSubmit={event=>{
        event.preventDefault();
        if(busy||reloadRequired)return;
        const values=new FormData(event.currentTarget);
        const common={id:item.id,version:item.version,nextStep:String(values.get('step')).trim()};
        if((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='close'){
          if(common.nextStep)void run({...common,operation:'close'});
          else setError('Ange ett avslutsbesked.');
        }else void run({...common,operation:'take',owner:String(values.get('owner')).trim(),dueAt:new Date(String(values.get('deadline'))).toISOString()});
      }}>
        <label>Handläggarens visningsnamn<input name="owner" required maxLength={80} defaultValue={item.mine?item.handling?.owner:''}/></label>
        <label>Svara senast (lokal tid)<input type="datetime-local" required name="deadline"/></label>
        <label>Nästa steg eller avslutsbesked<textarea name="step" required maxLength={500}/></label>
        <button className="button button-green" disabled={busy||reloadRequired}>{item.mine?'Uppdatera svarstid':'Ta över ärendet'}</button>
        {item.mine&&<button className="button button-outline" value="close" formNoValidate disabled={busy||reloadRequired}>Avsluta med besked</button>}
      </form>
    </details>)}
    {page?.more&&<button className="button button-outline" disabled={busy} onClick={()=>run({operation:'list',id:page.items.at(-1)?.id})}>Nästa sida</button>}
  </section>;
}
