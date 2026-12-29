'use server';
import { PlatformAdminError, requirePlatformAdminContext } from './context';
import type { AdminResult } from './database.types';

type Command = {operation:'list';id?:string} | {operation:'take';id:string;version:number;owner:string;dueAt:string;nextStep:string} | {operation:'close';id:string;version:number;nextStep:string};
export type FinanceCase = {
  id:string;company:string;product:'purchase'|'stock';amount:string;deposit:string;term:number|null;note:string|null;
  createdAt:string;dealId:string|null;version:number;mine:boolean;
  handling:{owner:string;nextStep:string;dueAt:string;takenAt:string;closedAt:null}|null;
};
type Page={items:FinanceCase[];total:string;more:boolean};
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const validText=(s:string,max:number)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const validId=(s:string)=>typeof s==='string'&&uuid.test(s);
const validInteger=(s:string)=>typeof s==='string'&&/^(0|[1-9]\d{0,18})$/.test(s);
const validTime=(s:string)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s));
function valid(command:Command){
  if(command?.operation==='list')return command.id===undefined||validId(command.id);
  if(!command||!validId(command.id)||!Number.isSafeInteger(command.version)||command.version<0||!validText(command.nextStep,500))return false;
  return command.operation==='close'||(command.operation==='take'&&validText(command.owner,80)&&validTime(command.dueAt)&&Date.parse(command.dueAt)>Date.now());
}
function validCase(item:FinanceCase){
  const h=item.handling;
  return validId(item.id)&&typeof item.company==='string'&&['stock','purchase'].includes(item.product)
    &&validInteger(item.amount)&&item.amount!=='0'&&validInteger(item.deposit)&&validTime(item.createdAt)
    &&(item.note===null||typeof item.note==='string')&&(item.dealId===null||validId(item.dealId))
    &&(item.term===null||Number.isSafeInteger(item.term)&&item.term>=1&&item.term<=120)
    &&typeof item.mine==='boolean'&&Number.isSafeInteger(item.version)&&item.version>=0
    &&(item.version===0?h===null&&!item.mine:h&&h.closedAt===null&&validText(h.owner,80)&&validText(h.nextStep,500)&&validTime(h.dueAt)&&validTime(h.takenAt));
}
export async function financeQueueAction(actor:string,command:Command):Promise<AdminResult<{page:Page|null}>>{
  try {
    const before=await requirePlatformAdminContext();
    if(before.userId!==actor)throw new PlatformAdminError('forbidden');
    if(!valid(command))return {ok:false,code:'invalid_input',message:'Ange ansvarig, återkoppling och en framtida svarstid.'};
    const {data,error}=await before.db.rpc('finance_queue',{p_actor:actor,p_command:command});
    const after=await requirePlatformAdminContext();
    if(actor!==after.userId||error?.code==='42501')throw new PlatformAdminError('forbidden');
    if(error?.code==='40001')return {ok:false,code:'conflict',message:'Ärendet har ändrats. Uppdatera listan innan du fortsätter.'};
    if(error||!data||typeof data!=='object'||Array.isArray(data)||data.actor!==actor)throw Error();
    if(command.operation!=='list'){
      if(data.id!==command.id||data.version!==command.version+1)throw Error();
      return {ok:true,page:null};
    }
    const page=data as unknown as Page;
    if(!Array.isArray(page.items)||page.items.length>20||!page.items.every(validCase)||!validInteger(page.total)||typeof page.more!=='boolean'
      ||new Set(page.items.map(row=>row.id)).size!==page.items.length||BigInt(page.total)<BigInt(page.items.length)
      ||page.more&&page.items.length!==20)throw Error();
    return {ok:true,page:{items:page.items,total:page.total,more:page.more}};
  }catch(error){
    if(error instanceof PlatformAdminError&&error.code!=='unavailable')return {ok:false,code:'access_denied',message:'Behörigheten till finansinkorgen har ändrats.'};
    return {ok:false,code:'unavailable',message:'Kunde inte bekräfta ärendets status. Uppdatera listan och kontrollera utfallet.'};
  }
}
