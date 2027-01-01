import {z} from 'zod';
export const audience=['taxi','foretag'] as const;
export type Segment=typeof audience[number];
export const channels=['Direkt','SMS','Mejl','Telefon','Partner'] as const;
export function channel(raw:string|null){return channels.find(c=>c.toLowerCase()===raw?.toLowerCase())||'Direkt'}
export const stages=['Ny','Kontaktad','Underlag behövs','Offert skickad','Avtal klart','Avslutad'] as const;
export const vehicles=['Elbil','Hybridkombi','Minibuss','Hjälp mig välja'] as const;
export const times=['Så snart som möjligt','Inom 1–3 månader','Om 3–6 månader','Senare eller osäkert','Ej angivet'] as const;
export const roles=['Eget åkeri','Anställd förare','Startar åkeri','Företag'] as const;
export const terms=['12 månader','24 månader','Jämför båda'] as const;
export const deals=['Långtidshyra','Leasing via finanspartner','Jämför alternativen'] as const;
export const services=['Egen service','Visa pris med service','Jämför med och utan','Med serviceavtal'] as const;
export const equipment=['Vill diskutera utrustning','Vi ordnar själva','Behöver hjälp'] as const;
export const permits=['Har tillstånd','Ansökan pågår','Inte ännu','Vet inte'] as const;
export const callTimes=['När som helst på vardagar','Förmiddag','Eftermiddag'] as const;
export const purposes=['Bilförslag','Uppringning'] as const;
const safe=(max:number)=>z.string().trim().max(max).refine(v=>!/[\u0000-\u001f]/.test(v));
export const schema=z.object({
 id:z.string().uuid(),source:z.enum(channels),segment:z.enum(audience),purpose:z.enum(purposes),role:z.enum(roles),
 name:z.string().trim().min(2).max(70).regex(/^[\p{L}\p{M} .’'\-]+$/u),phone:z.string().trim().max(23).regex(/^\+?[0-9 ()-]+$/).refine(v=>/^[0-9]{7,15}$/.test(v.replace(/\D/g,''))),
 company:safe(90),mail:z.union([z.literal(''),z.string().trim().max(120).email()]),city:z.string().trim().min(2).max(60).regex(/^[\p{L}\p{M} '’\-.]+$/u),
 callTime:z.enum(callTimes),
 details:z.object({vehicle:z.enum(vehicles),charging:z.boolean().optional(),quantity:z.number().int().min(1).max(5000),miles:z.number().int().min(100).max(40000).nullable(),term:z.enum(terms),when:z.enum(times),finance:z.enum(deals),service:z.enum(services),model:safe(65),permit:z.enum(permits).nullable(),taxiKit:z.enum(equipment).nullable()}).strict().nullable()
}).strict().superRefine((x,c)=>{
 if((x.details?.charging&&x.details.vehicle!=='Elbil')||(x.role==='Företag')!==(x.segment==='foretag')||(x.details!==null)!==(x.purpose==='Bilförslag')||(x.details&&((x.details.permit!==null)!==(x.segment==='taxi')||(x.details.taxiKit!==null)!==(x.segment==='taxi'))))c.addIssue({code:'custom',message:'Kontrollera valen.'});
});
export type Lead=z.infer<typeof schema>;
export type Row={lead:Lead,created:number,status:typeof stages[number],follow:string};
export const change=z.object({id:z.string().uuid(),status:z.enum(stages),follow:z.union([z.literal(''),z.string().date()])}).strict();
export const refCode=(id:string)=>'TR-'+id.slice(0,8).toUpperCase();
export const number=(n:number)=>n.toLocaleString('sv-SE');
export const segmentText=(s:Segment)=>s==='taxi'?'Taxi':'Företag';
export function forecast(miles:number,term:string){
 return term==='Jämför båda'?number(miles)+' respektive '+number(miles*2)+' mil per bil':number(miles*(term==='24 månader'?2:1))+' mil per bil';
}
