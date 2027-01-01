'use client';
import {useState,useEffect} from 'react';
import {Phone,Menu,X,Plus,Check,ChevronDown, CarFront,PlugZap,Wrench} from 'lucide-react';
import {priceRange} from '@/lib/bil/offer';
import {Brand} from './common';
import RequestForm from './request';
import {type Segment,vehicles,type Lead,channel} from '@/lib/bil/leads';
const carCopy=[
 ['Elbil','Med laddabonnemang och möjlighet att lägga till service.','Med laddabonnemang för en bil eller hela vagnparken.'],
 ['Hybridkombi','För pass med både stadstrafik och längre turer, med plats för bagage.','För blandad körning när ni behöver plats för väskor och utrustning.'],
 ['Minibuss','För större sällskap och flygtransfer. Vi stämmer av antal platser och bagage.','För arbetslag som reser tillsammans eller behöver extra utrymme.']
];
type Vehicle=typeof vehicles[number];
export default function Landing({segment}:{segment:Segment}){
 const taxi=segment==='taxi';
 const [nav,setNav]=useState(false),[via,setVia]=useState(''),[form,setForm]=useState<{purpose:Lead['purpose'],vehicle:Vehicle}|null>(null);
 useEffect(()=>{const c=channel(new URLSearchParams(location.search).get('via'));setVia(c==='Direkt'?'':'?via='+c.toLowerCase())},[])
 function request(vehicle:Vehicle=vehicles[0]){setNav(false);setForm({purpose:'Bilförslag',vehicle})}
 function callback(){setNav(false);setForm({purpose:'Uppringning',vehicle:vehicles[3]})}
 const faq=[
  ['Hur mycket laddning ingår?',taxi?'Vi utgår från hur långt du kör och var du brukar ladda. I offerten ser du hur många kWh som ingår, var du kan ladda och vad extra laddning kostar.':'Vi anpassar abonnemanget efter körsträckan per bil. Offerten visar antal kWh, vilka laddplatser som ingår och vad extra laddning kostar.'],
  ['Vilka kostnader tillkommer?',taxi?'Åkeriet står för försäkring och fordonsskatt. Offerten visar pris för eventuell taxiutrustning, övermil och andra avgifter.':'Företaget står för försäkring och fordonsskatt. Offerten visar pris för övermil och eventuella andra avgifter.']
 ];
 const links=<><a href="#paketet">Elbilspaketet</a><a href="#bilar">Biltyper</a><a href="#fragor">Vanliga frågor</a><a href="/mina-sidor">Mina sidor</a></>;
 return <>
 <a className="skip" href="#main">Till innehållet</a>
 <header className="header"><div className="tx-wrap header-inner"><Brand href="https://www.trafexa.com/"/>
 <nav className="audiences" aria-label="Målgrupp"><a href={'/taxi'+via} aria-current={taxi?'page':undefined}>Taxi</a><a href={'/foretag'+via} aria-current={!taxi?'page':undefined}>Företag</a></nav>
 <nav className="links" aria-label="På sidan">{links}</nav>
 <button className="btn head-btn" onClick={callback}><Phone size={17}/>Bli uppringd</button>
 <button className="iconbtn menu" aria-label={nav?'Stäng meny':'Öppna meny'} aria-expanded={nav} onClick={()=>setNav(!nav)}>{nav?<X/>:<Menu/>}</button></div>
 {nav&&<nav className="mobile-menu" onClick={()=>setNav(false)}>{links}<button onClick={callback}>Bli uppringd</button></nav>}</header>
 <main id="main">
 <section className={'tx-hero '+segment}>
 <div className="photo"><img alt={taxi?'Svart taxibil vid vattnet i Stockholm':'Silverfärgad kombi utanför ett kontor'} src={'/bil/'+segment+'.webp'} fetchPriority="high"/></div>
 <div className="tx-wrap hero-inner"><div className="hero-text">
 <div className="tx-eyebrow">{taxi?'För taxiförare och åkerier':'För små och stora företag'}</div>
 <h1>{taxi?<>Hyr elbil<br/><em>för taxi.</em></>:<>Hyr elbil till<br/><em>företaget.</em></>}</h1>
 <p className="offer-lead">Med laddabonnemang och serviceavtal.</p>
 <div className="hero-price"><strong>Ca {priceRange} kr/mån</strong><span>Per bil exkl. moms · 12 eller 24 månader</span></div>
 <div className="tx-hero-actions"><button className="btn ivory" onClick={()=>request()}>Få en offert</button><a href="#paketet">Se vad som ingår <ChevronDown size={17}/></a></div>
 <div className="promise"><Check size={17} strokeWidth={2}/> Kostnadsfri och obindande förfrågan</div>
 </div></div></section>
 <section className="package" id="paketet" aria-label="Elbilspaketet">
 <div className="tx-wrap includes">
 <article><CarFront aria-hidden/><div><h2>{taxi?'Elbil för dina pass':'En eller flera elbilar'}</h2><p>{taxi?'Vi matchar bil och räckvidd med din dagliga körsträcka.':'Vi tar fram ett pris per bil utifrån hur långt ni kör.'}</p></div></article>
 <article><PlugZap aria-hidden/><div><h2>Laddabonnemang</h2><p>{taxi?'Välj en laddmängd som passar dina körpass.':'Anpassa mängden laddning efter varje bils körsträcka.'}</p></div></article>
 <article><Wrench aria-hidden/><div><h2>Serviceavtal</h2><p>{taxi?'Service ingår i prisexemplet. Du kan också ordna den själv.':'Service ingår i prisexemplet. Ni kan också ordna den själva.'}</p></div></article>
 </div>
 <p className="tx-wrap package-note">Priset beror på bilmodell, körsträcka, avtalstid och hur mycket laddning som ingår.</p>
 </section>
 <section className="tx-wrap garage" id="bilar">
 <div className="subhead"><h2>{taxi?'Vilken bil passar dig?':'Vilken bil passar er?'}</h2><button className="textbtn" onClick={()=>request(vehicles[3])}>Hjälp {taxi?'mig':'oss'} välja</button></div>
 <div className="cars">{carCopy.map(([type,a,b],i)=><article key={type}>
 <button onClick={()=>request(vehicles[i])} className="car-choice" aria-label={'Be om förslag på '+type.toLowerCase()}>
 <span className={'car-photo car-'+i} aria-hidden="true"></span>
 <span className="car-body"><span className="car-title">{type}</span><span className="choose"><Plus size={20}/></span></span></button>
 <p>{taxi?a:b}</p></article>)}</div>
 <p className="note">Prisexemplet gäller elbil. För hybridkombi och minibuss lämnar vi en separat offert.</p>
 </section>
 <section id="fragor" className="tx-wrap questions"><div><h2>Vanliga frågor</h2><p>Pratar du hellre med oss?</p><button className="textbtn" onClick={callback}><Phone size={17}/> Bli uppringd</button></div>
 <div>{faq.map(([q,a])=><details key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div></section>
 </main>
 <footer><div className="tx-wrap foot"><Brand href="https://www.trafexa.com/"/><div>Trafexa Nordic AB <span>·</span> 556855-4884</div><a href="mailto:info@trafexa.com">info@trafexa.com</a><a href="/mina-sidor">Mina sidor</a><a href="https://www.trafexa.com/privacy">Integritetspolicy</a></div></footer>
 {form&&<RequestForm segment={segment} {...form} onClose={()=>setForm(null)}/>}
 </>
}
