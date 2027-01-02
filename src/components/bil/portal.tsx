'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {CarFront,Inbox,MessageSquareText,RefreshCw,Plus,ChevronDown,Phone} from 'lucide-react';
import {refCode,segmentText,stages,channels,number,forecast} from '@/lib/bil/leads';
import {initial,type Case,type Data,type Rental,type Mutation,type Team,type Ticket,stamp,today} from '@/lib/bil/fleet';
import {Brand,Dialog,Select} from './common';
import {Outreach} from './outreach';
import {CarImage,active,Assignment,CustomerCar,Specs,State,VehicleCard,type Change} from './car';
import {signOutAction} from '@/lib/data/actions';
type View='admin'|'superadmin'|'mina-sidor';
type Panel={type:'case'|'add'|'car'|'edit'|'delete'|'team'|'close',id:string}|{type:'transition',id:string,state:'Utlämnad'|'Återlämnad'|'Avbokad'}|{type:'outreach'|'example'}|{type:'approve'|'revoke',id:string};
type Open=(p:Panel|null)=>void;
const example:Rental={id:'',request:'EXEMPEL',state:'Utlämnad',registration:'ABC 123',updated:0,version:0,terms:{type:'Elbil',model:'Elbil',contract:'Illustration',start:'2027-01-01',end:'2028-12-31',monthly:18000,miles:8000,service:true,next:'2027-06-01',kwh:900,station:'',place:''}};
function Empty({title,children}:{title:string,children?:ReactNode}){
 return <div className="empty"><Inbox size={32} strokeWidth={1.45}/><h2>{title}</h2>{children}</div>
}
function Review({item,root,cars,open,save,busy}:{item:Case,root:boolean,cars:Rental[],open:Open,save:Change,busy:boolean}){
 const x=item.lead,d=x.details;
 const [status,setStatus]=useState(item.status),[follow,setFollow]=useState(item.follow),[handler,setHandler]=useState(item.handler),[note,setNote]=useState(item.note),[ok,setOk]=useState(false);
 const [account,setAccount]=useState(''),[verified,verify]=useState(false);
 const changed=handler!==item.handler||note!==item.note||follow!==item.follow||status!==item.status;
 const count=cars.filter(active).length,capacity=d?.quantity||1;
 const values=[['Telefon',x.phone],['Tid för samtal',x.callTime],['Ort',x.city],['Företag',x.company],['Kontaktmejl',x.mail],['Sökandes konto',item.login],['Roll',x.role],['Källa',x.source],['Registrerad',stamp(item.created)],...(d?[
  ['Biltyp',d.vehicle],['Önskad modell',d.model],['Antal bilar',number(d.quantity)],['Årligen per bil',d.miles?number(d.miles)+' mil':'Stäm av vid samtal'],['Löptid',d.term],['Totalt under perioden',d.miles?forecast(d.miles,d.term):''],['Start',d.when],['Upplägg',d.finance],['Laddning',d.charging?'Laddabonnemang':null],['Service',d.service],['Taxitrafiktillstånd',d.permit],['Utrustning',d.taxiKit]
 ]:[])];
 const confirm=status==='Avtal klart'&&item.status!==status;
 return <>
 <div className="quick"><a href={'tel:'+x.phone.replace(/[^+0-9]/g,'')}><Phone size={16}/> {x.phone}</a>{x.mail&&<a href={'mailto:'+x.mail}>{x.mail}</a>}</div>
 <div className="hint">{x.company||x.role} · {x.city}<br/>{d?d.quantity+' × '+d.vehicle+' · '+d.term:'Önskar samtal · '+x.callTime}</div>
 <div className="fields">
 <Select label="Status" value={status} options={count?['Avtal klart']:stages} change={v=>{setStatus(v);setOk(false)}}/>
 <label>Följ upp<input type="date" value={follow} onChange={e=>setFollow(e.target.value)}/></label>
 <label className="span">Ansvarig handläggare<input value={handler} maxLength={65} onChange={e=>setHandler(e.target.value)} placeholder="Namn på handläggare"/></label>
 <label className="span">Intern anteckning<textarea value={note} rows={2} maxLength={1200} onChange={e=>setNote(e.target.value)} placeholder="Visas bara för Trafexas personal"/></label>
 {confirm&&<label className="span service verify"><input type="checkbox" checked={ok} onChange={e=>setOk(e.target.checked)}/>Jag har kontrollerat att avtalet är undertecknat av rätt part.</label>}
 </div>
 <div className="controls save-bar"><button className="btn" disabled={!changed||busy||(confirm&&!ok)} onClick={()=>save({action:'review',id:x.id,version:item.version,status,follow,note,handler})}>Spara ändringar</button></div>
 {item.login?<p className="hint">Kundkonto · <b>{item.login}</b></p>:<details className="more"><summary>Koppla kundkonto<ChevronDown size={18}/></summary>
 <p className="micro">Kontrollera behörigheten med kunden. Använd kontots verifierade e-postadress. Ett nytt konto måste först bjudas in och godkännas av Trafexa.</p>
 <label>Kundkontots e-post<input type="email" autoComplete="off" maxLength={254} value={account} onChange={e=>{setAccount(e.target.value);verify(false)}}/></label>
 <label className="service verify"><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/>Jag har kontrollerat att kontot får se ärendet och kommande biluppgifter.</label>
 <button className="btn secondary" disabled={busy||changed||!verified||!account.trim()} onClick={()=>save({action:'link',id:x.id,version:item.version,email:account.trim(),verified:true})}>Koppla kundkonto</button></details>}
 <div className="subline"><h3>Bilar</h3><span>{count} av {capacity} tilldelade</span></div>
 {cars.map(v=><button className="line" key={v.id} disabled={changed} onClick={()=>open({type:'car',id:v.id})}><strong>{v.registration} · {v.terms.model}</strong><State name={v.state}/></button>)}
 {!item.login?<p className="micro">Koppla ett verifierat kundkonto innan du tilldelar en bil.</p>:item.status==='Avtal klart'&&count<capacity?<button className="btn secondary add" disabled={changed} onClick={()=>open({type:'add',id:x.id})}><Plus size={18}/>Tilldela bil</button>:item.status!=='Avtal klart'?<p className="micro">När det undertecknade avtalet är registrerat som ”Avtal klart” kan du tilldela en bil.</p>:null}
 {changed&&<p className="micro">Spara först för att fortsätta.</p>}
 <details className="more"><summary>Alla uppgifter i ansökan<ChevronDown size={18}/></summary><dl>{values.map(([k,v])=>v?<div key={k}><dt>{k}</dt><dd>{v}</dd></div>:null)}</dl></details>
 {root&&!cars.length&&<button className="textbtn danger remove" disabled={busy||changed} onClick={()=>open({type:'delete',id:x.id})}>Radera ansökan</button>}
 </>
}
function Customer({data,open}:{data:Data,open:Open}){
 const current=data.cars.filter(active),past=data.cars.filter(v=>!active(v));
 const cards=(list:Rental[])=><div className="vgrid">{list.map(v=><VehicleCard key={v.id} v={v} open={()=>open({type:'car',id:v.id})}/>)}</div>;
 return <>
 <div className="section-title"><h2>{current.length===1?'Min bil':'Mina bilar'}</h2>{current.length>1&&<span>{number(current.reduce((n,v)=>n+v.terms.monthly,0))} kr/mån exkl. moms · inkl. planerade bilar</span>}</div>
 {current.length?cards(current):<div className="noCar"><div><h3>{data.mine.length?'Här visas bilen när den är tilldelad.':'Hitta en bil för jobbet.'}</h3><p>{data.mine.length?'Du kan följa din förfrågan längre ner på sidan.':'Be om en offert för taxi eller företag. Här samlar vi sedan biluppgifter, avtal, laddning och service.'}</p><div className="quick"><a className="btn" href="https://www.trafexa.com/taxi">Taxi</a><a className="btn secondary" href="https://www.trafexa.com/foretag">Företag</a></div></div><div className="car-photo car-0" aria-hidden/></div>}
 {current.length>0&&<p className="note">Bilderna visar biltyper. Registreringsnumret identifierar din bil.</p>}
 <div className="section-title"><h2>Mina förfrågningar</h2><a className="textbtn" href="https://www.trafexa.com/taxi">Ny förfrågan</a></div>
 {!data.mine.length?<p>En ny förfrågan visas här när Trafexa har kopplat den till ditt konto.</p>:data.mine.map(x=><details className="caseSummary" key={x.id}><summary><span><b>{segmentText(x.segment==='taxi'?'taxi':'foretag')} · {x.vehicle?x.quantity+' × '+x.vehicle:x.purpose}</b><small>{refCode(x.id)} · {stamp(x.created)}</small></span><State name={x.status}/><ChevronDown size={18}/></summary>
 <p>{x.status==='Mottagen'?'Förfrågan är registrerad hos Trafexa.':x.status==='Avtal klart'?'Ditt avtal är registrerat. Se tilldelade bilar ovan.':x.status==='Underlag behövs'?'Kontakta din handläggare för att komplettera ärendet.':'Hör av dig till Trafexa om du har frågor om ärendet.'}</p>
 <a className="textbtn" href={'mailto:info@trafexa.com?subject='+refCode(x.id)}>Kontakta Trafexa</a></details>)}
 {past.length>0&&<><div className="section-title"><h2>Tidigare bilar</h2></div>{cards(past)}</>}
 </>
}
function Applications({data,open,seed}:{data:Data,open:Open,seed:string}){
 const [who,group]=useState('Alla'),[state,filter]=useState(seed),[q,search]=useState(''),[via,setVia]=useState('Alla kanaler');
 const due=(r:Case)=>r.follow&&r.follow<=today()&&r.status!=='Avslutad';
 const match=data.items.filter(r=>(who==='Alla'||who===segmentText(r.lead.segment))&&(state==='Alla statusar'||(state==='Följ upp nu'?due(r):r.status===state))&&(via==='Alla kanaler'||r.lead.source===via)&&[r.lead.name,r.lead.company,r.lead.city,r.lead.phone,r.lead.mail,r.handler,refCode(r.lead.id)].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 function reset(){search('');filter('Alla statusar');group('Alla');setVia('Alla kanaler')}
 return <>
 <div className="filters"><label>Sök<input type="search" placeholder="Namn, bolag, telefon eller ort" value={q} onChange={e=>search(e.target.value)}/></label>
 <Select label="Målgrupp" value={who} options={['Alla','Taxi','Företag']} change={group}/>
 <Select label="Status" value={state} options={['Alla statusar','Följ upp nu',...stages]} change={filter}/>
 <Select label="Kanal" value={via} options={['Alla kanaler',...channels]} change={setVia}/></div>
 <div className="toolrow"><strong>{match.length} av {data.items.length} ansökningar</strong><button className="textbtn" onClick={reset}>Visa alla</button></div>
 {!match.length?<Empty title={data.items.length?'Ingen träff':'Inga ansökningar ännu'}>{data.items.length?<button className="textbtn" onClick={reset}>Rensa filter</button>:<><p>Här hamnar förfrågningar från både taxi- och företagssidan.</p><div><a className="textbtn" href="https://www.trafexa.com/taxi">Taxisidan</a><a className="textbtn" href="https://www.trafexa.com/foretag">Företagssidan</a></div></>}</Empty>:match.map(r=><button key={r.lead.id} className="row" onClick={()=>open({type:'case',id:r.lead.id})}><span><b>{r.lead.name}</b><small>{r.lead.company||r.lead.city} · {refCode(r.lead.id)}</small></span><span>{segmentText(r.lead.segment)} · {r.lead.purpose}<small>{r.lead.source} · {stamp(r.created)}</small></span><span>{r.lead.details?r.lead.details.quantity+' × '+r.lead.details.vehicle:r.lead.callTime}<small>{r.handler||'Ej tilldelad'} · {r.lead.phone}</small></span><span><State name={r.status}/><small className={due(r)?'danger':''}>{r.follow?'Följ upp '+r.follow:'Ingen uppföljning bokad'}</small></span></button>)}
 </>
}
function Office({data,open,root}:{data:Data,open:Open,root:boolean}){
 const [tab,go]=useState('Ansökningar'),[seed,filter]=useState('Alla statusar'),[n,reset]=useState(0),[q,search]=useState(''),[vstate,pick]=useState('Alla bilar');
 const tabs=['Ansökningar','Bilar','Kontaktärenden',...(root?['Behörigheter','Historik']:[])];
 const live=data.cars.filter(active),pending=data.tickets.filter(t=>!t.finished);
 const boxes:[string,number,string,string][]=[
 ['Nya ansökningar',data.items.filter(x=>x.status==='Ny').length,'Ansökningar','Ny'],
 ['Att följa upp',data.items.filter(x=>x.follow&&x.follow<=today()&&x.status!=='Avslutad').length,'Ansökningar','Följ upp nu'],
 ['Utlämnade bilar',live.filter(x=>x.state==='Utlämnad').length,'Bilar','Utlämnad'],
 ['Öppna ärenden',pending.length,'Kontaktärenden','']
 ];
 const cases=new Map(data.items.map(x=>[x.lead.id,x.lead]));
 const cars=data.cars.filter(v=>(vstate==='Alla bilar'||vstate===v.state)&&[v.registration,v.terms.model,v.terms.contract,cases.get(v.request)?.name,cases.get(v.request)?.company].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 function jump(name:string,value=''){filter(name==='Ansökningar'&&value?value:'Alla statusar');pick(name==='Bilar'&&value?value:'Alla bilar');search('');reset(a=>a+1);go(name)}
 const handed=live.filter(v=>v.state==='Utlämnad'&&v.terms.start<=today()&&v.terms.end>=today());
 return <>
 <div className="totals">{boxes.map(([l,count,name,val])=><button key={l} onClick={()=>jump(name,val)}><strong>{count}</strong><span>{l}</span></button>)}</div>
 {root&&<div className="ledger"><strong>{number(handed.reduce((n,c)=>n+c.terms.monthly,0))} kr/mån</strong><span> Avtalat belopp exkl. moms för utlämnade bilar inom avtalstiden</span></div>}
 <nav className="sections" aria-label="Arbetsområden">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>jump(t)}>{t}{t==='Behörigheter'&&data.team.some(x=>x.level==='pending')?' ('+data.team.filter(x=>x.level==='pending').length+')':''}</button>)}</nav>
 {tab==='Ansökningar'&&<Applications key={n} data={data} open={open} seed={seed}/>}
 {tab==='Bilar'&&<>
 <div className="fleetfind"><label>Sök bil eller kund<input type="search" value={q} onChange={e=>search(e.target.value)} placeholder="Reg.nr, modell, avtal eller kund"/></label><Select label="Status" value={vstate} options={['Alla bilar','Planerad','Utlämnad','Återlämnad','Avbokad']} change={pick}/></div>
 {!cars.length&&<Empty title={data.cars.length?'Inga matchande bilar':'Inga bilar tilldelade'}><p>Öppna en ansökan med status ”Avtal klart” för att tilldela en bil.</p><button className="textbtn" onClick={()=>jump('Ansökningar','Avtal klart')}>Visa klara avtal</button></Empty>}
 {cars.map(v=><button className="row" key={v.id} onClick={()=>open({type:'car',id:v.id})}><span><b>{v.registration}</b><small>{v.terms.model}</small></span><span>{cases.get(v.request)?.company||cases.get(v.request)?.name}<small>{v.terms.contract}</small></span><span>{number(v.terms.monthly)} kr/mån<small>Avtalsslut {v.terms.end}</small></span><span><State name={v.state}/>{v.terms.next&&v.state==='Utlämnad'&&<small>Service {v.terms.next}</small>}</span></button>)}
 </>}
 {tab==='Kontaktärenden'&&<div className="listBox">{!data.tickets.length?<Empty title="Inga kontaktärenden"><p>Här ser du när kunder ber om hjälp med sina bilar.</p></Empty>:[...pending,...data.tickets.filter(t=>t.finished)].map(t=>{
  const v=data.cars.find(c=>c.id===t.vehicle);const lead=v&&cases.get(v.request);
  return <button className="row" key={t.id} onClick={()=>open({type:'close',id:t.id})}><b>{t.category}</b><span>{v?.registration}<small>{lead?.name}</small></span><span>{lead?.phone}<small>{stamp(t.created)}</small></span><State name={t.finished?'Klar':'Öppen'}/></button>})}</div>}
 {tab==='Behörigheter'&&<><p className="guide">Administratörer kan se alla ansökningar och hantera bilar. Endast superadmin kan hantera behörigheter och radera ansökningar utan bilhistorik.</p>
 {data.team.map(t=><div className="line" key={t.account}><div><strong>{t.email}</strong><small>{t.level==='superadmin'?'Superadmin':t.level==='admin'?'Administratör':'Väntar på beslut'}</small></div>
 <div className="quick">{t.level==='pending'&&<button className="textbtn" onClick={()=>open({type:'approve',id:t.account})}>Godkänn</button>}{t.level!=='superadmin'&&<button className="textbtn danger" onClick={()=>open({type:'revoke',id:t.account})}>{t.level==='pending'?'Neka':'Ta bort behörighet'}</button>}</div></div>)}</>}
 {tab==='Historik'&&<><p className="guide">De senaste 100 ändringarna. Tider visas i svensk tid.</p>{!data.events.length?<Empty title="Inga ändringar ännu"/>:data.events.map(x=><div className="line" key={x.id}><span>{x.label}<small>{x.actor}</small></span><span>{x.subject}<small>{stamp(x.created)}</small></span></div>)}</>}
 <div className="aboutView"><button className="textbtn" onClick={()=>open({type:'example'})}>Förhandsgranska kundens bilvy</button></div>
 </>
}
async function api(view:View,change?:Mutation){
 const res=await fetch('/api/bilportal?view='+view,{method:change?'POST':'GET',headers:{'Content-Type':'application/json','X-Trafexa-Form':'1'},body:change?JSON.stringify(change):undefined,cache:'no-store'});
 const payload=await res.json().catch(()=>null) as (Data & {error?:string})|null;
 if(!res.ok||!payload)throw new Error(payload?.error||'Tjänsten svarar inte. Försök igen.');
 return payload;
}
export default function Portal({view}:{view:View}){
 const [data,set]=useState<Data>(initial),[loading,load]=useState(true),[error,fail]=useState(''),[busy,wait]=useState(false),[panel,setPanel]=useState<Panel|null>(null),[msg,notify]=useState('');
 const pending=useRef(false);
 const personal=view==='mina-sidor',root=data.role==='superadmin',staff=root||data.role==='admin',allowed=personal||(view==='admin'?staff:root);
 function open(p:Panel|null){if(!pending.current){setPanel(p);fail('');notify('')}}
 async function refresh(initialLoad=false){
  if(!initialLoad){load(true);notify('')}fail('');
  try{const d=await api(view);set(d);
   const selected=new URLSearchParams(location.search).get('arende')||location.hash.slice(1);
   if(initialLoad&&view!=='mina-sidor'&&selected){
    const found=d.items.find(t=>t.lead.id===selected);
    if(found)setPanel({type:'case',id:found.lead.id});
    else if(d.role==='admin'||d.role==='superadmin')fail('Förfrågan finns inte längre i inkorgen.');
    history.replaceState(null,'',location.pathname)
   }
  }catch(e){set(initial);fail((e as Error).message)}finally{load(false)}
 }
 useEffect(()=>{refresh(true)},[view]);
 useEffect(()=>{
  if(personal||!allowed||busy||panel||loading)return;
  let active=true,inFlight=false;
  async function check(){
   if(inFlight||pending.current||document.hidden)return;
   inFlight=true;
   try{const latest=await api(view);if(active&&!pending.current){set(latest);fail('')}}
   catch{if(active){set(initial);fail('Inkorgen kunde inte uppdateras. Hämta på nytt eller logga in igen.')}}
   finally{inFlight=false}
  }
  const timer=setInterval(check,60000);
  document.addEventListener('visibilitychange',check);
  return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',check)}
 },[view,personal,allowed,busy,panel,loading]);
 const change:Change=async action=>{
  if(pending.current)return;
  wait(true);pending.current=true;fail('');notify('');
  try{await api(view,action);
   let updated;
   try{updated=await api(view)}catch{set(initial);setPanel(null);fail('Ändringen är sparad. Hämta uppgifterna på nytt.');return}
   set(updated);
   let next:Panel|null=null;
   if((action.action==='review'||action.action==='link')&&updated.items.some(x=>x.lead.id===action.id))next={type:'case',id:action.id};
   if((action.action==='assign'||action.action==='edit'||action.action==='transition'||action.action==='contact')&&updated.cars.some(c=>c.id===action.id))next={type:'car',id:action.id};
   setPanel(next);
   notify(action.action==='assign'?'Bilen visas nu på kundens Mina sidor.':action.action==='contact'?'Din kontaktförfrågan har registrerats.':action.action==='requestAccess'?'Din begäran har registrerats.':'Ändringen är sparad.');
  }catch(e){fail((e as Error).message)}finally{pending.current=false;wait(false)}
 };
 const current=panel&&'id' in panel?panel.id:'';
 const ticket=data.tickets.find(t=>t.id===current);
 const car=data.cars.find(c=>c.id===(ticket?ticket.vehicle:current));
 const item=data.items.find(t=>t.lead.id===(car?car.request:current));
 const member=data.team.find(t=>t.account===current);
 const notice=error?<p role="alert" className="tx-alert">{error}</p>:msg?<p role="status" className="tx-notice">{msg}</p>:null;
 const requestOpen=()=>item&&open({type:'case',id:item.lead.id});
 const back=()=>car&&open({type:'car',id:car.id});
 const act=(title:string,body:ReactNode,button:string,action:Mutation,cancel?:()=>void)=><><h2 id="modal-heading">{title}</h2>{body}<div className="controls"><button className="textbtn" disabled={busy} onClick={cancel||(()=>open(null))}>Avbryt</button><button className="btn" disabled={busy} onClick={()=>change(action)}>{button}</button></div></>;
 return <div className="portal">
 <header><div className="tx-wrap portal-head"><Brand href="https://www.trafexa.com/"/><nav aria-label="Meny">
 <a href="https://www.trafexa.com/taxi">Taxi</a><a href="https://www.trafexa.com/foretag">Företag</a><a aria-current={personal?'page':undefined} href="/mina-sidor">Mina sidor</a>
 {personal&&<a href="/my-contracts">Mina avtal</a>}
 {root&&<a href="/admin">Plattformsadmin</a>}
 {staff&&<a aria-current={view==='admin'?'page':undefined} href="/admin/bilar">Admin</a>}
 {root&&<a aria-current={view==='superadmin'?'page':undefined} href="/admin/bilar/superadmin">Superadmin</a>}</nav></div></header>
 <main className="tx-wrap inbox"><div className="tx-eyebrow">{personal?'Trafexa Nordic AB':view==='admin'?'Administration':'Superadmin'}</div>
 <div className="subhead"><h1>{personal?'Mina sidor':view==='admin'?'Kunder och bilar':'Överblick'}</h1>
 <div className="quick">{!personal&&staff&&<button className="btn secondary" onClick={()=>open({type:'outreach'})}><MessageSquareText size={17}/>Sms och mejl</button>}
 <button className="iconbtn" aria-label="Uppdatera" disabled={busy||loading} onClick={()=>refresh()}><RefreshCw size={18}/></button></div></div>
 {!panel&&notice}
 {loading?<p role="status">Hämtar uppgifter…</p>:error&&!panel&&data===initial?<button className="textbtn" onClick={()=>refresh()}>Försök igen</button>:!allowed?<Empty title="Behörighet krävs">
 {view==='superadmin'?<p>Den här sidan är till för Trafexas superadmin.</p>:data.role==='pending'?<p>Din begäran väntar på godkännande.</p>:<><p>Om du arbetar på Trafexa kan du be superadmin att godkänna ditt konto.</p><button disabled={busy} className="textbtn" onClick={()=>change({action:'requestAccess'})}>Begär adminbehörighet</button></>}
 <a className="textbtn" href="/mina-sidor">Till Mina sidor</a></Empty>:personal?<Customer data={data} open={open}/>:<Office data={data} open={open} root={view==='superadmin'}/>}
 </main>
 <footer><div className="tx-wrap foot"><Brand href="https://www.trafexa.com/"/><span>Trafexa Nordic AB · 556855-4884</span><a href="mailto:info@trafexa.com">info@trafexa.com</a><form action={signOutAction}><input type="hidden" name="next" value="/mina-sidor"/><button className="textbtn" type="submit">Logga ut</button></form></div></footer>
 {panel?.type==='outreach'?<Outreach close={()=>open(null)}/>:panel&&<Dialog key={panel.type+current+(item?.version||0)} busy={busy} onClose={()=>open(null)}>
 <div className="tx-eyebrow">{panel.type==='example'?'Exempel på kundvy':personal?'Min bil':item?refCode(item.lead.id)+' · '+segmentText(item.lead.segment):'Trafexa'}</div>
 {notice}
 {panel.type==='example'&&<><h2 id="modal-heading">Så visas bilen</h2><p className="hint">Påhittade avtalsuppgifter för illustration. Inget läggs till i kundregistret.</p><CarImage v={example}/><Specs v={example}/></>}
 {panel.type==='case'&&item&&<><h2 id="modal-heading">{item.lead.name}</h2><Review item={item} root={root} cars={data.cars.filter(c=>c.request===current)} open={open} save={change} busy={busy}/></>}
 {(panel.type==='add'||panel.type==='edit')&&item&&<><h2 id="modal-heading">{car?'Ändra biluppgifter':'Tilldela bil'}</h2><Assignment item={item} car={car} save={change} busy={busy}/></>}
 {panel.type==='delete'&&item&&act('Radera ansökan?',<p>Ansökan från {item.lead.name} tas bort permanent. Det går inte att ångra.</p>,'Ja, radera',{action:'delete',id:current,version:item.version},requestOpen)}
 {panel.type==='car'&&car&&<><h2 id="modal-heading">{car.terms.model}</h2>
 {personal?<CustomerCar v={car} tickets={data.tickets.filter(t=>t.vehicle===car.id)} change={change} busy={busy}/>:<><button className="textbtn" onClick={requestOpen}>Öppna ansökan · {item?.lead.name}</button><Specs v={car}/>
 {car.state==='Planerad'&&<div className="manage"><button className="btn" onClick={()=>open({type:'transition',id:current,state:'Utlämnad'})}>Registrera utlämning</button><button className="textbtn" onClick={()=>open({type:'edit',id:current})}>Ändra uppgifter</button><button className="danger textbtn" onClick={()=>open({type:'transition',id:current,state:'Avbokad'})}>Avboka bil</button></div>}
 {car.state==='Utlämnad'&&<div className="controls"><button className="btn" onClick={()=>open({type:'transition',id:current,state:'Återlämnad'})}>Registrera återlämning</button></div>}</>}</>}
 {panel.type==='transition'&&car&&act(panel.state==='Utlämnad'?'Bekräfta utlämning':panel.state==='Återlämnad'?'Bekräfta återlämning':'Avboka bilen?',<p>{car.registration} · {car.terms.model} · {item?.lead.name}. {panel.state==='Utlämnad'?'Bekräfta att kunden har tagit emot bilen. Uppgifterna låses när du sparar.':'Bilen flyttas till kundens historik och registreringsnumret blir ledigt.'}</p>,'Bekräfta',{action:'transition',state:panel.state,id:current,version:car.version},back)}
 {(panel.type==='approve'||panel.type==='revoke')&&member&&act(panel.type==='approve'?'Godkänn administratör?':member.level==='pending'?'Neka begäran?':'Ta bort behörighet?',<p>{member.email} {panel.type==='approve'?'får tillgång till alla bilansökningar och tilldelningar. Kontrollera att kontot tillhör rätt person.':'kommer bara att ha tillgång till egna kunduppgifter.'}</p>,'Bekräfta',{action:'permission',account:member.account,grant:panel.type==='approve',updated:member.updated})}
 {panel.type==='close'&&ticket&&item&&<><h2 id="modal-heading">{ticket.category} · {car?.registration}</h2><p>{item.lead.name} · {stamp(ticket.created)}</p><a className="textbtn" href={'tel:'+item.lead.phone.replace(/[^+0-9]/g,'')}>{item.lead.phone}</a><p>{item.lead.callTime}</p>
 <div className="controls"><button className="textbtn" onClick={requestOpen}>Ansökan</button>{!ticket.finished?<button className="btn" disabled={busy} onClick={()=>change({action:'resolve',id:ticket.id})}>Markera som klart</button>:<span>Klart {stamp(ticket.finished)}</span>}</div></>}
 </Dialog>}
 </div>
}
