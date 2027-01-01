import {z} from 'zod';
import {stages,type Row} from './leads';
export const categories=['Service','Laddning','Skada','Avtal','Återlämning'] as const;
export type Access='superadmin'|'admin'|'pending'|'customer';
export const states=['Planerad','Utlämnad','Återlämnad','Avbokad'] as const;
export const bodyTypes=['Elbil','Hybridkombi','Minibuss','Annan bil'] as const;
export const dateText=(v:string)=>v?v.split('-').reverse().join('/'):'—';
export const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Stockholm'});
export const stamp=(n:number)=>new Date(n).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm',dateStyle:'short',timeStyle:'short'});
const id=z.string().uuid(),ver=z.number().int().nonnegative();
const short=(max:number)=>z.string().trim().max(max).regex(/^[^\x00-\x1f]*$/);
const optionalDate=z.union([z.literal(''),z.string().date()]);
export const carTerms=z.object({
 model:short(70).refine(v=>v.length>=2),type:z.enum(bodyTypes),contract:short(60).refine(v=>v.length>=2),
 start:z.string().date(),end:z.string().date(),monthly:z.number().int().min(1).max(1000000),miles:z.number().int().min(1).max(50000),
 service:z.boolean(),next:optionalDate,kwh:z.number().int().min(0).max(20000),station:short(100),place:short(90)
}).strict().superRefine((v,ctx)=>{
 if(v.start>=v.end || (v.next&&(!v.service||v.next<v.start||v.next>v.end)) || (!v.kwh&&v.station))ctx.addIssue({code:'custom',message:'Kontrollera avtalsperiod, service och laddning.'});
});
export type Terms=z.infer<typeof carTerms>;
export type Rental={id:string,request:string,registration:string,state:typeof states[number],terms:Terms,version:number,updated:number};
export type Ticket={id:string,vehicle:string,category:typeof categories[number],created:number,finished:number|null};
export type Case=Row&{version:number,note:string,handler:string,login:string};
export type Mine={id:string,created:number,status:string,segment:string,purpose:string,vehicle:string,quantity:number};
export type Team={account:string,email:string,level:Access,updated:number};
export type Log={id:string,label:string,subject:string,actor:string,created:number};
export type Data={role:Access,items:Case[],mine:Mine[],cars:Rental[],tickets:Ticket[],team:Team[],events:Log[]};
export const initial:Data={role:'customer',items:[],mine:[],cars:[],tickets:[],team:[],events:[]};
export const mutations=z.discriminatedUnion('action',[
 z.object({action:z.literal('requestAccess')}).strict(),
 z.object({action:z.literal('permission'),account:short(255),grant:z.boolean(),updated:ver}).strict(),
 z.object({action:z.literal('review'),id,version:ver,status:z.enum(stages),follow:optionalDate,note:z.string().trim().max(1200),handler:short(65)}).strict(),
 z.object({action:z.literal('delete'),id,version:ver}).strict(),
 z.object({action:z.literal('link'),id,version:ver,email:z.string().trim().email().max(254),verified:z.literal(true)}).strict(),
 z.object({action:z.literal('assign'),id,version:ver,request:id,registration:z.string().trim().toUpperCase().transform(v=>v.replace(/\s/g,'')).pipe(z.string().regex(/^[A-Z]{3}\d{2}[A-Z0-9]$/)),terms:carTerms,verified:z.literal(true)}).strict(),
 z.object({action:z.literal('edit'),id,version:ver,terms:carTerms}).strict(),
 z.object({action:z.literal('transition'),id,version:ver,state:z.enum(['Utlämnad','Återlämnad','Avbokad'])}).strict(),
 z.object({action:z.literal('contact'),id,category:z.enum(categories)}).strict(),
 z.object({action:z.literal('resolve'),id}).strict()
]);
export type Mutation=z.input<typeof mutations>;
export const publicStatus=(status:string)=>status==='Ny'?'Mottagen':status;
