import {scheduleRentalAlerts} from '@/lib/bil/alerts';
import { createClient } from '@supabase/supabase-js';
import { schema,refCode } from '@/lib/bil/leads';
import { readForm,reply } from '@/lib/bil/http';
import { assertSupabaseEnvironment } from '@/lib/runtime/environment';

export async function POST(request:Request) {
 const input=await readForm(request);
 if(input instanceof Response)return input;
 const parsed=schema.safeParse(input);
 if(!parsed.success)return reply({error:'Kontrollera kontaktuppgifter och önskemål.'},400);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 const unavailable=()=>reply({error:'Vi kunde inte bekräfta att förfrågan sparats. Försök igen eller mejla info@trafexa.com.'},503);
 if(!url||!key)return unavailable();
 try{
  assertSupabaseEnvironment(url);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await db.rpc('submit_rental_request',{p_payload:parsed.data}).abortSignal(AbortSignal.timeout(10000));
  if(error)return unavailable();
  if(data==='limited')return reply({error:'Flera förfrågningar på kort tid. Vänta en stund eller mejla info@trafexa.com.'},429);
  if(data==='invalid')return reply({error:'Kontrollera kontaktuppgifterna och försök igen.'},400);
  if(data==='conflict')return reply({error:'En tidigare version av förfrågan är redan sparad. Mejla info@trafexa.com om den behöver ändras.'},409);
  if(data!==refCode(parsed.data.id))return unavailable();
  scheduleRentalAlerts(parsed.data.id);
  return reply({reference:data},201);
 }catch{return unavailable()}
}
