'use client';
import {useState} from 'react';
import {Copy} from 'lucide-react';
import {priceDescription} from '@/lib/bil/offer';
import {Dialog,Select} from './common';
export function Outreach({close}:{close:()=>void}){
 const [group,select]=useState('Taxi'),[via,source]=useState('SMS'),[copied,setCopy]=useState('');
 const taxi=group==='Taxi',short=via==='SMS',link='https://www.trafexa.com/'+(taxi?'taxi':'foretag')+'?via='+via.toLowerCase();
 const intro=taxi?'Tack för samtalet om elbil för taxi!':'Tack för samtalet om elbil till företaget!';
 const message=short?'Hej! '+intro+' '+priceDescription+' Be om offert här '+link+' / Trafexa':'Hej!\n\n'+intro+' '+priceDescription+'\n\n'+(taxi?'Hur många mil kör du per år och var brukar du ladda?':'Hur många bilar behöver ni och hur långt kör ni per bil varje år?')+' Vi tar fram en offert för 12 eller 24 månader. Service kan väljas bort.\n\n'+link+'\n\nVänliga hälsningar\nTrafexa Nordic AB';
 return <Dialog onClose={close}><div className="tx-eyebrow">Efter första samtalet</div><h2 id="modal-heading">Utkast för kontakt</h2>
 <div className="fields"><Select label="Mottagare" value={group} options={['Taxi','Företag']} change={v=>{select(v);setCopy('')}}/><Select label="Kanal" value={via} options={['SMS','Mejl']} change={v=>{source(v);setCopy('')}}/></div>
 <p className="hint">Länken visar vilken kanal förfrågan kommer från.</p>
 <p className="message">{message}</p><p className="micro">Länk till kundsidan<br/><b>www.trafexa.com/{taxi?'taxi':'foretag'}?via={via.toLowerCase()}</b></p>
 <div className="controls"><button type="button" className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(message);setCopy('Kopierat')}catch{setCopy('Markera och kopiera texten manuellt.')}}}><Copy size={17}/> Kopiera utkast</button><span role="status">{copied}</span></div></Dialog>
}
