'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireCrmContext, CrmError } from '@/lib/crm/context';
import type { CrmResult } from '@/lib/crm/types';

const scope = z.object({companyId:z.string().uuid(),customerId:z.string().uuid(),userId:z.string().uuid()}).strict();
const single = z.string().trim().regex(/^[^\u0000-\u001f\u007f]*$/);
const multiline = z.string().trim().regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/);
const fields = z.object({
  name:single.min(2).max(160), email:single.max(254).regex(/^(?:[^\s@]+@[^\s@]+\.[^\s@]+)?$/).toLowerCase(),
  phone:single.max(60), address:multiline.max(500), notes:multiline.max(2000),
}).strict();
const mutation = scope.extend({expectedVersion:z.number().int().positive().max(2147483646),fields});
const columns = 'id,company_id,name,email,phone,address,notes,contact_version';
type Scope = z.infer<typeof scope>;
export type CustomerFields = z.infer<typeof fields>;
export type CustomerProfileData = {version:number;fields:CustomerFields};
type Result = CrmResult<{profile:CustomerProfileData}>;

async function profile(input: Scope, change?:z.infer<typeof mutation>):Promise<Result> {
  const mode = change?'write':'read';
  try {
    const context=await requireCrmContext(input.companyId,mode);
    if(context.userId!==input.userId)throw new CrmError('access_denied');
    const customer=context.db.from('customers');
    const next=change?.fields;
    // The existing trigger increments contact_version for all writers, including
    // concurrent contract edits. Do not patch kind, identity numbers or frozen documents.
    const request=change&&next
      ?customer.update({name:next.name,email:next.email||null,phone:next.phone||null,address:next.address||null,notes:next.notes||null})
        .eq('company_id',input.companyId).eq('id',input.customerId).eq('contact_version',change.expectedVersion).select(columns)
      :customer.select(columns).eq('company_id',input.companyId).eq('id',input.customerId);
    const {data,error}=await request.maybeSingle();
    if(error)throw new CrmError(error.code==='42501'?'access_denied':'unavailable');
    const fresh=await requireCrmContext(input.companyId,mode);
    if(fresh.userId!==input.userId||fresh.role!==context.role)throw new CrmError('access_denied');
    if(change&&!data)return {ok:false,code:'conflict',message:'Kundkortet har ändrats eller är inte längre tillgängligt. Hämta senaste versionen och jämför innan du rättar igen.'};
    if(!data||data.id!==input.customerId||data.company_id!==input.companyId)throw new CrmError('access_denied');
    if(change){
      if(data.contact_version!==change.expectedVersion+1)throw new CrmError('unavailable');
      revalidatePath('/customers');revalidatePath('/deals');revalidatePath('/dashboard');
    }
    return {ok:true,profile:{version:data.contact_version,fields:{
      name:data.name, email:data.email??'', phone:data.phone??'', address:data.address??'', notes:data.notes??'',
    }}};
  }catch(error){
    if(error instanceof CrmError&&error.code!=='unavailable')return {ok:false,code:error.code,message:'Du har inte längre tillgång till kundkortet.'};
    return {ok:false,code:'unavailable',message:change?'Sparandet kunde inte bekräftas. Kontrollera senaste versionen.':'Kundkortet kunde inte hämtas. Försök igen.'};
  }
}
export async function getCustomerProfileAction(value:Scope):Promise<Result> {
  const parsed=scope.safeParse(value);
  return parsed.success?profile(parsed.data):{ok:false,code:'invalid_input',message:'Välj kunden igen.'};
}
export async function saveCustomerProfileAction(value:z.infer<typeof mutation>):Promise<Result> {
  const parsed=mutation.safeParse(value);
  return parsed.success?profile(parsed.data,parsed.data):{ok:false,code:'invalid_input',message:'Kontrollera kundens namn, kontaktuppgifter och anteckning.'};
}
