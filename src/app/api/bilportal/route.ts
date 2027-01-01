import {scheduleRentalAlerts} from '@/lib/bil/alerts';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createServerSupabaseClient} from '@/lib/supabase/server';
import {mutations} from '@/lib/bil/fleet';
import {readForm,reply} from '@/lib/bil/http';
export const dynamic='force-dynamic';
const failure=()=>reply({error:'Kunde inte hämta eller spara ärendet just nu. Försök igen.'},503);
async function handle(request:Request){
 try{
  const view=new URL(request.url).searchParams.get('view');
  if(!view||!['admin','superadmin','mina-sidor'].includes(view))return reply({error:'Okänd vy.'},400);
  const db=await createServerSupabaseClient() as unknown as SupabaseClient;
  const auth=await db.auth.getUser();
  if(auth.error||!auth.data.user||auth.data.user.is_anonymous||!auth.data.user.email_confirmed_at)
   return reply({error:'Logga in med ett verifierat konto för att fortsätta.'},401);
  let change=null;
  if(request.method==='POST'){
   const input=await readForm(request);
   if(input instanceof Response)return input;
   const result=mutations.safeParse(input);
   if(!result.success)return reply({error:'Kontrollera de angivna uppgifterna och försök igen.'},400);
   change=result.data;
  }
  const {data,error}=await db.rpc('rental_portal',{p_view:view,p_change:change}).abortSignal(AbortSignal.timeout(12500));
  if(error?.code==='42501')return reply({error:'Du saknar behörighet.'},403);
  if(error||!data||typeof data!=='object'||Array.isArray(data))return failure();
  if(data.error==='account')return reply({error:'Hittade inget godkänt konto med den verifierade e-postadressen.'},409);
  if(data.error)return reply({error:'Ändringen kunde inte sparas. Uppdatera sidan och kontrollera uppgifterna, avtalsperioden och att bilen är ledig.'},409);
  if(!change&&view!=='mina-sidor'&&['admin','superadmin'].includes(data.role))scheduleRentalAlerts();
  return reply(data);
 }catch{return failure()}
}
export {handle as GET,handle as POST};
