'use client';
import {useState,type FormEvent} from 'react';
import {CarFront,PlugZap,Wrench,Check,Phone} from 'lucide-react';
import {Select} from './common';
import {number,refCode} from '@/lib/bil/leads';
import {type Rental,type Terms,type Ticket,type Mutation,type Case,bodyTypes,categories,stamp,today,carTerms} from '@/lib/bil/fleet';
export type Change=(action:Mutation)=>Promise<void>;
export function State({name}:{name:string}){
 const tone=['Utlämnad','Avtal klart','Klar','Aktiv'].includes(name)?'green':['Avslutad','Återlämnad','Avbokad'].includes(name)?'grey':'sand';
 return <span className={'state '+tone}>{name}</span>
}
export const active=(v:Rental)=>v.state==='Planerad'||v.state==='Utlämnad';
export function CarImage({v}:{v:Rental}){
 const pos=bodyTypes.indexOf(v.terms.type);
 return pos===3?<div className="car-photo neutral"><CarFront size={65}/></div>:<span className={'car-photo car-'+pos} role="img" aria-label={'Illustration av '+v.terms.type.toLowerCase()}/>
}
export function VehicleCard({v,open}:{v:Rental,open:()=>void}){
 return <button className="vehicleCard" onClick={open}>
 <div className="vImg"><CarImage v={v}/><State name={v.state}/></div>
 <div className="vInfo"><span className="plate">{v.registration}</span>
 <h3>{v.terms.model}</h3>
 <span>{number(v.terms.monthly)} kr/mån exkl. moms</span>
 <span className="vLabels">{v.terms.kwh>0&&<span><PlugZap size={16}/>Laddning</span>}{v.terms.service&&<span><Wrench size={16}/>Service</span>}</span>
 <span className="textbtn">Visa bil och avtal</span></div></button>
}
export function Specs({v}:{v:Rental}){
 const t=v.terms;
 return <><div className="plateRow"><span className="plate">{v.registration}</span><State name={v.state}/></div>
 <dl>{[['Avtalsnummer',t.contract],['Avtalsperiod',t.start+' – '+t.end],['Pris exkl. moms',number(t.monthly)+' kr/mån'],['Avtalad körsträcka',number(t.miles)+' mil/år'],['Laddning',t.kwh?number(t.kwh)+' kWh/mån':'Ingår inte'],['Laddnätverk',t.station],['Service',t.service?'Ingår':'Eget ansvar'],['Nästa service',t.next],['Utlämningsplats',t.place],['Ansökan',refCode(v.request)]].map(([k,val])=>val?<div key={k}><dt>{k}</dt><dd>{val}</dd></div>:null)}</dl>
 <p className="micro">Det här är en sammanfattning. Fullständiga villkor finns i det undertecknade avtalet.</p></>
}
export function CustomerCar({v,tickets,change,busy}:{v:Rental,tickets:Ticket[],change:Change,busy:boolean}){
 const [category,pick]=useState<typeof categories[number]>('Service');
 const open=tickets.some(t=>t.category===category&&!t.finished);
 return <><Specs v={v}/>
 {active(v)&&<div className="support">
 <h3>Behöver du hjälp?</h3><p>Be Trafexa kontakta dig på numret i din ansökan.</p>
 <Select label="Vad gäller det?" options={categories} value={category} change={pick}/>
 <button className="btn" disabled={busy||open} onClick={()=>change({action:'contact',category,id:v.id})}>{open?<><Check size={17}/>Kontakt begärd</>:<><Phone size={17}/>Be om kontakt</>}</button>
 <p className="micro">För ärenden som kan vänta. Vid akut skada använder du kontaktvägen i ditt avtal.</p></div>}
 {tickets.length>0&&<><h3 className="item-head">Mina ärenden</h3>{tickets.map(t=><div key={t.id} className="line"><span>{t.category}<small>{stamp(t.created)}</small></span><State name={t.finished?'Klar':'Mottagen'}/></div>)}</>}</>
}
function endDate(start:string,months:number){const d=new Date(start+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
export function Assignment({item,car,save,busy}:{item:Case,car?:Rental,save:Change,busy:boolean}){
 const d=item.lead.details;
 const [plate,setPlate]=useState(car?.registration||''),[ok,verify]=useState(false),[error,fail]=useState('');
 const [t,set]=useState<Terms>(car?.terms||{
  model:d?.model||'',type:d?.vehicle&&d.vehicle!=='Hjälp mig välja'?d.vehicle:'Annan bil',contract:'',start:today(),end:d?.term==='Jämför båda'||!d?'':endDate(today(),d.term==='24 månader'?24:12),
  monthly:0,miles:d?.miles||0,service:d?.service==='Med serviceavtal'||d?.service==='Visa pris med service',next:'',kwh:0,station:'',place:''});
 function edit(part:Partial<Terms>){set(old=>({...old,...part}));fail('');verify(false)}
 function submit(e:FormEvent){
  e.preventDefault();if(!ok||busy)return;
  if(!carTerms.safeParse(t).success){fail('Kontrollera avtalsnumret, datum och belopp. Servicedatumet ska ligga inom avtalstiden.');return}
  if(car)save({action:'edit',id:car.id,version:car.version,terms:t});
  else save({action:'assign',version:item.version,id:crypto.randomUUID(),request:item.lead.id,registration:plate,terms:t,verified:true});
 }
 return <form className="assign" onSubmit={submit}><fieldset disabled={busy}>
 <div className="hint"><b>{item.lead.company||item.lead.name}</b> · {refCode(item.lead.id)}<br/>Bilen visas på det kopplade kundkontot{item.login?' ('+item.login+')':''}.</div>
 <div className="fields">
 <label>Registreringsnummer<input value={plate} required maxLength={7} pattern="[A-Za-z]{3} ?[0-9]{2}[0-9A-Za-z]" placeholder="ABC 123" onChange={e=>{verify(false);setPlate(e.target.value.toUpperCase())}} disabled={!!car}/></label>
 <Select label="Biltyp" value={t.type} options={bodyTypes} change={type=>edit({type})}/>
 <label>Märke och modell<input required maxLength={70} value={t.model} onChange={e=>edit({model:e.target.value})}/></label>
 <label>Avtalsnummer<input required maxLength={60} value={t.contract} onChange={e=>edit({contract:e.target.value})}/></label>
 <label>Avtalsstart<input required type="date" value={t.start} onChange={e=>edit({start:e.target.value})}/></label>
 <label>Avtalsslut<input required type="date" min={t.start} value={t.end} onChange={e=>edit({end:e.target.value})}/></label>
 <label>Kr/mån exkl. moms<input type="number" min="1" max="1000000" required value={t.monthly||''} onChange={e=>edit({monthly:+e.target.value})}/></label>
 <label>Mil per år<input type="number" min="1" max="50000" required value={t.miles||''} onChange={e=>edit({miles:+e.target.value})}/></label>
 <label>Laddning i kWh/mån<input type="number" min="0" max="20000" placeholder="0 om det saknas" value={t.kwh||''} onChange={e=>edit({kwh:+e.target.value,station:+e.target.value?t.station:''})}/></label>
 <label>Laddnätverk (valfritt)<input value={t.station} maxLength={100} disabled={!t.kwh} onChange={e=>edit({station:e.target.value})}/></label>
 <label>Utlämningsplats (valfritt)<input maxLength={90} value={t.place} onChange={e=>edit({place:e.target.value})}/></label>
 <label>Nästa service (valfritt)<input type="date" min={t.start} max={t.end} disabled={!t.service} value={t.next} onChange={e=>edit({next:e.target.value})}/></label>
 <label className="span service"><input type="checkbox" checked={t.service} onChange={e=>edit({service:e.target.checked,next:e.target.checked?t.next:''})}/>Serviceavtal ingår</label>
 <label className="span service verify"><input type="checkbox" required checked={ok} onChange={e=>verify(e.target.checked)}/>Jag har kontrollerat avtalet och att mottagarkontot får se biluppgifterna.</label>
 </div>{error&&<p className="tx-error" role="alert">{error}</p>}
 <div className="controls"><button type="submit" className="btn" disabled={!ok}>{car?'Spara biluppgifter':'Tilldela bil och visa på Mina sidor'}</button></div>
 </fieldset></form>
}
