'use client';
import {useState,useRef,useEffect,type FormEvent} from 'react';
import {Check,ChevronDown,PlugZap,CarFront} from 'lucide-react';
import {Dialog,Select,callApi} from './common';
import {type Segment,type Lead,segmentText,vehicles,terms,forecast,times,services,deals,roles,equipment,permits,callTimes,schema,channel} from '@/lib/bil/leads';
import {packageName,priceRange} from '@/lib/bil/offer';
type D=NonNullable<Lead['details']>;
type Props={segment:Segment,purpose:Lead['purpose'],vehicle:D['vehicle'],onClose:()=>void};
export default function RequestForm({segment,purpose,vehicle,onClose}:Props){
 const taxi=segment==='taxi',call=purpose==='Uppringning';
 const [step,go]=useState(call?2:1),[busy,wait]=useState(false),[error,fail]=useState(''),[code,setCode]=useState('');
 const heading=useRef<HTMLHeadingElement>(null),id=useRef('');
 const [data,setData]=useState({name:'',phone:'',company:'',mail:'',city:'',role:(taxi?roles[0]:roles[3]) as Lead['role'],callTime:callTimes[0] as Lead['callTime']});
 const [d,setD]=useState<D>({vehicle,charging:vehicle===vehicles[0],term:terms[2],miles:null,quantity:1,when:times[4],finance:deals[0],service:vehicle===vehicles[0]?services[3]:services[2],model:'',permit:taxi?permits[3]:null,taxiKit:taxi?equipment[0]:null});
 const withService=d.service===services[3];
 const packageLabel=d.charging?packageName:d.vehicle;
 function info(p:Partial<typeof data>){setData(v=>({...v,...p}));fail('')}
 function spec(p:Partial<D>){setD(v=>({...v,...p}));fail('')}
 useEffect(()=>{const el=heading.current;el?.focus({preventScroll:true});el?.closest('dialog')?.scrollTo(0,0)},[step])
 async function submit(e:FormEvent){
  e.preventDefault();if(busy)return;
  if(step===1){if(!d.quantity||d.quantity>5000||!Number.isInteger(d.quantity)||d.miles!==null&&(!Number.isInteger(d.miles)||d.miles<100||d.miles>40000)){fail('Ange antal bilar och hela mil per år, eller lämna körsträckan tom.');return}
   fail('');go(2);return}
  if(!id.current)id.current=crypto.randomUUID();
  const result=schema.safeParse({...data,company:data.role===roles[1]?'':data.company,segment,purpose,id:id.current,source:channel(new URLSearchParams(location.search).get('via')),details:call?null:d})
  if(!result.success){
   const f=result.error.issues[0]?.path?.[0];
   fail(f==='phone'?'Ange ett telefonnummer med 7–15 siffror.':f==='city'?'Ange en ort med minst två bokstäver.':f==='mail'?'Kontrollera e-postadressen.':f==='name'?'Skriv ditt namn med minst två bokstäver.':'Kontrollera fälten och försök igen.');return}
  wait(true);fail('');
  try{const res=await callApi('POST',result.data);if(!res.reference)throw new Error('Vi kunde inte bekräfta att förfrågan sparats.');setCode(res.reference);go(3)}catch(e){fail((e as Error).message)}finally{wait(false)}
 }
 return <Dialog onClose={onClose} busy={busy}>
 {step===3?<div className="success">
 <span className="check"><Check/></span><h2 id="modal-heading" ref={heading} tabIndex={-1}>Tack för din förfrågan!</h2>
 <p>{call?'Vi har tagit emot ditt önskemål om att bli uppringd.':'Vi har tagit emot din offertförfrågan.'}</p>
 <p>Din referens är <strong>{code}</strong>.</p><p>Vi kontaktar dig på telefon. Spara referensen tills dess.</p>
 <div className="controls"><button type="button" className="btn" onClick={onClose}>Tillbaka till sidan</button></div>
 </div>:<>
 <div className="tx-eyebrow">{segmentText(segment)}{call?'':' · Steg '+step+' av 2'}</div>
 <h2 tabIndex={-1} ref={heading} id="modal-heading">{step===1?'Få en offert':call?'Bli uppringd':'Hur når vi dig?'}</h2>
 <form onSubmit={submit}>
 <fieldset disabled={busy} key={step}>
 {step===1?<><div className="fields">
 <div className="span package-choice">
 <div className="package-title">{d.charging?<PlugZap size={21}/>:<CarFront size={21}/>}{packageLabel}</div>
 {d.charging&&<><label className="service"><input type="checkbox" checked={withService} onChange={e=>spec({service:e.target.checked?services[3]:services[0]})}/>Ta med serviceavtal</label>
 <div aria-live="polite" className="estimate">{withService?<>Ca {priceRange} kr/mån per bil exkl. moms med laddning och service.</>:'Du får ett separat pris för elbil med laddning utan serviceavtal.'}</div></>}
 </div>
 <label>Antal bilar<input type="number" min={1} max={5000} required inputMode="numeric" value={d.quantity||''} onChange={e=>spec({quantity:+e.target.value})}/></label>
 <label>Mil per år och bil (valfritt)<input type="number" min={100} max={40000} inputMode="numeric" placeholder={taxi?'T.ex. 8 000':'T.ex. 2 000'} value={d.miles??''} onChange={e=>spec({miles:e.target.value===''?null:+e.target.value})}/></label>
 <Select label="Avtalstid" options={terms} value={d.term} change={v=>spec({term:v})}/>
 {taxi?<Select label="Jag är" options={roles.slice(0,3)} value={data.role} change={v=>{info({role:v});if(v===roles[1])spec({permit:permits[3]})}}/>:<Select label="Önskad start" options={times} value={d.when} change={v=>spec({when:v})}/>}
 {d.miles!==null&&d.miles>=100&&d.miles<=40000&&<div className="span hint" aria-live="polite">Under avtalstiden blir det <b>{forecast(d.miles,d.term)}.</b></div>}
 {data.role===roles[1]&&<p className="hint span">Vi börjar med ett samtal med dig. För att teckna avtal behöver åkeriet vara med.</p>}
 </div>
 <details className="more"><summary>Fler önskemål (valfritt)<ChevronDown size={18}/></summary><div className="fields">
 <label>Önskad modell<input maxLength={65} placeholder="Märke och modell" value={d.model} onChange={e=>spec({model:e.target.value})}/></label>
 <Select label="Upplägg" options={deals} value={d.finance} change={v=>spec({finance:v})}/>
 {taxi&&<Select label="Önskad start" options={times} value={d.when} change={v=>spec({when:v})}/>}
 {!d.charging&&<Select label="Service" value={d.service} options={services.slice(0,3)} change={v=>spec({service:v})}/>}
 {taxi&&data.role!==roles[1]&&<Select label="Taxitrafiktillstånd" value={d.permit!} options={permits} change={v=>spec({permit:v})}/>}
 {taxi&&<Select label="Taxiutrustning" value={d.taxiKit!} options={equipment} change={v=>spec({taxiKit:v})}/>}</div>
 </details></>:<>
 {!call&&<div className="recap"><span><b>{packageLabel}</b>{d.charging&&(withService?' och service':' utan service')}<br/>{d.quantity} {d.quantity===1?'bil':'bilar'} · {d.term==='Jämför båda'?'12 och 24 månader':d.term}</span><button className="textbtn" type="button" onClick={()=>{fail('');go(1)}}>Ändra</button></div>}
 <div className="fields">
 <label>Namn<input autoComplete="name" maxLength={70} minLength={2} placeholder="För- och efternamn" required value={data.name} onChange={e=>info({name:e.target.value})}/></label>
 <label>Telefon<input type="tel" autoComplete="tel" maxLength={23} placeholder="Ditt telefonnummer" required value={data.phone} onChange={e=>info({phone:e.target.value})}/></label>
 <label>Ort<input autoComplete="address-level2" required maxLength={60} minLength={2} placeholder="Var ska bilen användas?" value={data.city} onChange={e=>info({city:e.target.value})}/></label>
 <Select label="Bäst att ringa" options={callTimes} value={data.callTime} change={v=>info({callTime:v})}/>
 {call&&taxi&&<Select label="Jag är" options={roles.slice(0,3)} value={data.role} change={v=>info({role:v})}/>}
 {!call&&<><label>E-post (valfritt)<input type="email" autoComplete="email" maxLength={120} value={data.mail} onChange={e=>info({mail:e.target.value})}/></label>
 {data.role!==roles[1]&&<label>Företag (valfritt)<input autoComplete="organization" maxLength={90} value={data.company} onChange={e=>info({company:e.target.value})}/></label>}</>}
 </div>
 <p className="micro">Trafexa Nordic AB använder uppgifterna för att hantera din förfrågan. Du binder dig inte till något. <a href="https://www.trafexa.com/privacy#bil" target="_blank" rel="noopener noreferrer">Integritetspolicy</a></p>
 </>}
 {error&&<p className="tx-error" role="alert">{error}</p>}
 <div className="controls">{step===2&&!call&&<button type="button" className="textbtn" onClick={()=>{fail('');go(1)}}>Tillbaka</button>}<button className="btn" type="submit">{busy?'Skickar…':step===1?'Till kontaktuppgifter':call?'Be om samtal':'Skicka förfrågan'}</button></div>
 </fieldset></form>
 </>}
 </Dialog>
}
