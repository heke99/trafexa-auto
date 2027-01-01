'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {X, ChevronDown} from 'lucide-react';
export function Brand({href='/'}:{href?:string}){
 return <a className="tx-brand" href={href} aria-label="Trafexa, till startsidan"><svg width="29" height="31" viewBox="0 0 29 31" fill="none" aria-hidden="true"><path d="M2 3H27V9H17V28H11V9H2V3Z" fill="currentColor"/><path d="M21 14H27V20H21V14Z" fill="currentColor" opacity=".5"/></svg><span>trafexa<span>.</span></span></a>
}
export function Dialog({onClose,children,busy=false}:{onClose:()=>void,children:ReactNode,busy?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();document.body.style.overflow='hidden';return()=>{el.close();document.body.style.overflow=''}},[])
 return <dialog ref={ref} aria-labelledby="modal-heading" onCancel={e=>{e.preventDefault();if(!busy)onClose()}} onClick={e=>{if(e.target===ref.current&&!busy)onClose()}}>
 <div className="sheet"><button type="button" className="iconbtn close" aria-label="Stäng" onClick={onClose} disabled={busy}><X size={21}/></button>{children}</div></dialog>
}
export function Select({label,options,value,change}:{label:string,options:readonly string[],value:string,change:(v:any)=>void}){
 return <label>{label}<span className="select"><select value={value} onChange={e=>change(e.target.value)}>{options.map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={17} aria-hidden/></span></label>
}
export async function callApi(method:string,body?:unknown){
 let response;
 try{response=await fetch('/api/forfragningar',{method,cache:'no-store',headers:{'Content-Type':'application/json','X-Trafexa-Form':'1'},body:body?JSON.stringify(body):undefined})}catch{throw new Error('Anslutningen bröts. Kontrollera nätverket och försök igen.')}
 const json=await response.json().catch(()=>null) as {error?:string,reference?:string,items?:import('@/lib/bil/leads').Row[]}|null;
 if(!response.ok||!json)throw new Error(json?.error||'Det gick inte att få ett svar. Försök igen.');
 return json;
}
