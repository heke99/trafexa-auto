import 'server-only';
import {after} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {assertSupabaseEnvironment} from '@/lib/runtime/environment';
import {refCode} from './leads';

type Job={id:string;lease:string;segment:string;purpose:string};
async function dispatch(request:string|null){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,secret=process.env.SUPABASE_SECRET_KEY;
 const to=process.env.RENTAL_ALERT_TO?.trim(),key=process.env.RESEND_API_KEY;
 if(process.env.VERCEL_ENV!=='production')return;
 if(!url||!secret||!key||!to||!/^[-a-z0-9._+]+@trafexa\.com$/i.test(to)||process.env.TRANSACTIONAL_EMAIL_DOMAIN_VERIFIED!=='true'){
  console.error('Rental notifications unavailable');return;
 }
 assertSupabaseEnvironment(url);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const queue=(id:string|null,lease:string|null,provider:string|null)=>db.rpc('rental_notice_batch',{
  p_request:id,p_lease:lease,p_provider:provider
 }).abortSignal(AbortSignal.timeout(6000));
 const {data,error}=await queue(request,null,null);
 if(error||!Array.isArray(data))throw new Error('Queue unavailable');
 for(const job of data as Job[]){
  const ref=refCode(job.id),group=job.segment==='taxi'?'Taxi':'Företag';
  const type=job.purpose==='Uppringning'?'Önskar bli uppringd':'Offertförfrågan';
  const subject='Trafexa · '+group+' · '+type+' · '+ref;
  const text='En ny bilförfrågan har kommit in.\n\n'+group+' · '+type+'\nReferens '+ref+'\n\nÖppna ärendet i Trafexa\nhttps://app.trafexa.com/admin/bilar?arende='+job.id+'\n\nLogga in med ditt behöriga Trafexakonto för att se kontaktuppgifterna.';
  let provider:string|null=null;
  try{
   const res=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,'Idempotency-Key':'trafexa/rental/'+job.id},
    body:JSON.stringify({from:'Trafexa <kundtjanst@trafexa.com>',to:[to],subject,text})});
   if(res.ok){const response=await res.json();if(typeof response?.id==='string'&&response.id)provider=response.id}
   else console.error('Rental alert HTTP',res.status);
  }catch{console.error('Rental alert transport unavailable')}
  const done=await queue(job.id,job.lease,provider);
  if(done.error||done.data!==true)console.error('Rental alert state unavailable');
 }
}
// A transient provider outage must never invalidate a committed enquiry.
export function scheduleRentalAlerts(id:string|null=null){
 try{after(async()=>{try{await dispatch(id)}catch{console.error('Rental queue unavailable')}})}
 catch{console.error('Rental dispatch deferred')}
}
