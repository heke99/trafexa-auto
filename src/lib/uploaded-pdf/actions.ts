'use server';
import {z} from 'zod';
import {requireDealerSigningContext} from '@/lib/contracts/signing-context';
import {assertContractPdfName,ContractPdfValidationError} from '@/lib/documents/contract-pdf-font';
import {uploadedPdfId,uploadedPdfSource} from './validation';
import {pdfRpc,uploadedPdfService,freshUploadedPdfDealer,originalPdf,requireUploadedPdfGuest,dispatchUploadedPdf,archiveUploadedPdf,pdfEmailConfigured} from './server';
import {renderUploadedPdfArtifacts} from './pdf';
import {UPLOADED_PDF_CONSENT,canRetryUploadedPdfMail,uploadedPdfLinkStatus,type UploadedPdfResult,type UploadedPdfPage,type UploadedPdfSource} from './types';
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
function failure(e:unknown):UploadedPdfResult<never>{if(e instanceof ContractPdfValidationError)return{ok:false,code:'invalid_input',message:e.message};const code=e&&typeof e==='object'&&'code'in e?String(e.code):'';const c=['42501','access_denied','unauthenticated'].includes(code)?'access_denied':code==='40001'||code==='conflict'?'conflict':code==='22023'||code==='invalid_input'||e instanceof z.ZodError?'invalid_input':'unavailable';return{ok:false,code:c,message:c==='access_denied'?'Din behörighet till dokumentet kunde inte verifieras.':c==='conflict'?'Dokumentet har ändrats. Uppdatera underlaget.':c==='invalid_input'?'Kontrollera namn och bekräfta att du har granskat PDF-originalet.':'Resultatet kunde inte bekräftas. Uppdatera för att kontrollera det sparade dokumentet.'};}
export async function listUploadedPdfAction(value:{companyId:string;dealId:string;pendingOnly?:boolean;beforeId?:string|null}):Promise<UploadedPdfResult<{page:UploadedPdfPage;transportConfigured:boolean}>>{
  try {
    const v=z.object({companyId:uuid,dealId:uuid,pendingOnly:z.boolean().default(false),beforeId:uuid.nullable().default(null)}).strict().parse(value);
    const c=await requireDealerSigningContext(v.companyId);
    const r=await pdfRpc(c.db as never,'list_uploaded_pdf_signings_page',{
      p_company_id:v.companyId,p_deal_id:v.dealId,p_pending_only:v.pendingOnly,p_before_id:v.beforeId,
    }) as Record<string,unknown>;
    if(r.actorId!==c.userId||r.companyId!==v.companyId||r.dealId!==v.dealId||
      r.pendingOnly!==v.pendingOnly||r.beforeId!==v.beforeId||typeof r.hasMore!=='boolean'||
      typeof r.recipientName!=='string'||typeof r.recipientEmail!=='string'||
      !Array.isArray(r.documents)||r.documents.length>20||(r.hasMore&&r.documents.length!==20))throw Error('Invalid page');
    const documents=r.documents.map(d=>uploadedPdfSource(d,v));
    if(documents.some(d=>d.id===v.beforeId||(v.pendingOnly&&d.status!=='pending'))||
      new Set(documents.map(d=>d.id)).size!==documents.length)throw Error('Invalid page contents');
    await freshUploadedPdfDealer(c);
    return{ok:true,page:{...v,actorId:c.userId,recipientName:r.recipientName,recipientEmail:r.recipientEmail,documents,hasMore:r.hasMore},transportConfigured:pdfEmailConfigured()};
   }catch(e){
    const result=failure(e);
    return !result.ok&&result.code!=='access_denied'
      ?{...result,message:'PDF-listan kunde inte läsas in. Kontrollera affären och försök igen.'}
      :result;
  }
}
export async function requestUploadedPdfAction(value:{companyId:string;sourceId:string;documentHash:string;fullName:string;acknowledged:boolean;requestId:string}):Promise<UploadedPdfResult<{source:UploadedPdfSource;delivery:string}>>{try{const v=z.object({companyId:uuid,sourceId:uuid,documentHash:hash,fullName:z.string().trim().min(2).max(160),acknowledged:z.literal(true),requestId:uuid}).strict().parse(value),c=await requireDealerSigningContext(v.companyId,true),service=uploadedPdfService();await assertContractPdfName(v.fullName);
 const current=await pdfRpc(c.db as never,'get_uploaded_pdf_source',{p_company_id:v.companyId,p_source_id:v.sourceId}) as Record<string,unknown>;if(current.actorId!==c.userId)throw Error('Actor changed');const s=uploadedPdfSource(current.source,{companyId:v.companyId,id:v.sourceId});if(s.documentHash!==v.documentHash)throw Error('Document changed');await renderUploadedPdfArtifacts(await originalPdf(service,s),s,{companySignature:{actorId:c.userId,fullName:v.fullName,signedAt:new Date().toISOString(),documentHash:s.documentHash,consentVersion:UPLOADED_PDF_CONSENT}});await freshUploadedPdfDealer(c,true);
 const r=await pdfRpc(c.db as never,'request_uploaded_pdf_signing',{p_company_id:v.companyId,p_source_id:v.sourceId,p_document_hash:v.documentHash,p_full_name:v.fullName,p_acknowledged:true,p_request_id:v.requestId}) as Record<string,unknown>;if(r.actorId!==c.userId||r.requestId!==v.requestId)throw Error('Receipt changed');let source=uploadedPdfSource(r.source,{companyId:v.companyId,id:v.sourceId});await freshUploadedPdfDealer(c,true);const delivery=await dispatchUploadedPdf(service,source.id,'invitation');await freshUploadedPdfDealer(c,true);const read=await pdfRpc(c.db as never,'get_uploaded_pdf_source',{p_company_id:v.companyId,p_source_id:v.sourceId}) as Record<string,unknown>;if(read.actorId!==c.userId)throw Error('Actor changed');source=uploadedPdfSource(read.source,{companyId:v.companyId,id:v.sourceId});await freshUploadedPdfDealer(c,true);return{ok:true,source,delivery};}catch(e){return failure(e);}}
export async function signUploadedPdfGuestAction(value:{sourceId:string;documentHash:string;fullName:string;acknowledged:boolean;requestId:string}):Promise<UploadedPdfResult<{source:UploadedPdfSource}>>{try{const v=z.object({sourceId:uuid,documentHash:hash,fullName:z.string().trim().min(2).max(160),acknowledged:z.literal(true),requestId:uuid}).strict().parse(value),c=await requireUploadedPdfGuest(v.sourceId);if(c.source.documentHash!==v.documentHash)throw Error('Source changed');await assertContractPdfName(v.fullName);await renderUploadedPdfArtifacts(await originalPdf(c.db,c.source),c.source,{customerSignature:{actorId:null,fullName:v.fullName,signedAt:new Date().toISOString(),documentHash:v.documentHash,consentVersion:UPLOADED_PDF_CONSENT}});
 await requireUploadedPdfGuest(v.sourceId);let source=uploadedPdfSource(await pdfRpc(c.db,'sign_uploaded_pdf_guest',{p_source_id:v.sourceId,p_token_sha256:c.tokenHash,p_document_hash:v.documentHash,p_full_name:v.fullName,p_acknowledged:true,p_request_id:v.requestId}),{id:v.sourceId});await requireUploadedPdfGuest(v.sourceId);try{source=await archiveUploadedPdf(c.db,source,()=>requireUploadedPdfGuest(v.sourceId));await dispatchUploadedPdf(c.db,source.id,'completed');}catch{/* A committed signature is never repeated; the read action repairs an incomplete archive. */}await requireUploadedPdfGuest(v.sourceId);return{ok:true,source};}catch(e){return failure(e);}}
export async function refreshUploadedPdfGuestAction(sourceId:string):Promise<UploadedPdfResult<{source:UploadedPdfSource}>>{try{const c=await requireUploadedPdfGuest(uploadedPdfId(sourceId));let source=c.source;if(source.status==='completed')try{source=await archiveUploadedPdf(c.db,source,()=>requireUploadedPdfGuest(sourceId));}catch{}await requireUploadedPdfGuest(sourceId);return{ok:true,source};}catch(e){return failure(e);}}
export async function cancelUploadedPdfAction(value:{companyId:string;sourceId:string;reason:string}):Promise<UploadedPdfResult<{cancelled:true}>>{try{const v=z.object({companyId:uuid,sourceId:uuid,reason:z.string().trim().min(2).max(1000)}).strict().parse(value),c=await requireDealerSigningContext(v.companyId,true);if(await pdfRpc(c.db as never,'cancel_uploaded_pdf',{p_company_id:v.companyId,p_source_id:v.sourceId,p_reason:v.reason})!==true)throw Error('Cancellation not verified');await freshUploadedPdfDealer(c,true);return{ok:true,cancelled:true};}catch(e){return failure(e);}}
/** Explicit retry of a known non-acceptance, never a status-read side effect. */
export async function retryUploadedPdfMailAction(value:{companyId:string;sourceId:string;documentHash:string;kind:'invitation'|'completed';acknowledged:boolean}):Promise<UploadedPdfResult<{source:UploadedPdfSource;delivery:string}>>{
 try {
  const v=z.object({companyId:uuid,sourceId:uuid,documentHash:hash,kind:z.enum(['invitation','completed']),acknowledged:z.literal(true)}).strict().parse(value);
  const context=await requireDealerSigningContext(v.companyId,true);
  const readSource=async()=>{
   const result=await pdfRpc(context.db as never,'get_uploaded_pdf_source',{p_company_id:v.companyId,p_source_id:v.sourceId}) as Record<string,unknown>;
   if(result.actorId!==context.userId)throw Error('Actor changed');
   return uploadedPdfSource(result.source,{id:v.sourceId,companyId:v.companyId});
  };
  let source=await readSource();
  if(source.documentHash!==v.documentHash)throw Object.assign(Error('Delivery changed'),{code:'40001'});
  if(uploadedPdfLinkStatus(source)==='expired')return {ok:false,code:'conflict',message:'Kundlänken har gått ut.'};
  if(!canRetryUploadedPdfMail(source,v.kind))throw Object.assign(Error('Delivery changed'),{code:'40001'});

  const service=uploadedPdfService();
  if(v.kind==='completed')source=await archiveUploadedPdf(service,source,()=>freshUploadedPdfDealer(context,true));
  await freshUploadedPdfDealer(context,true);
  if(uploadedPdfLinkStatus(source)==='expired')return {ok:false,code:'conflict',message:'Kundlänken har gått ut.'};
  const delivery=await dispatchUploadedPdf(service,source.id,v.kind);
  await freshUploadedPdfDealer(context,true);
  source=await readSource();
  await freshUploadedPdfDealer(context,true);
  return {ok:true,source,delivery};
 } catch(error) {return failure(error);}
}


/** Finish derived artifacts for existing signatures; this read repair never sends mail. */
export async function prepareUploadedPdfArchiveAction(value:{companyId:string;sourceId:string}):Promise<UploadedPdfResult<{source:UploadedPdfSource}>>{try{const v=z.object({companyId:uuid,sourceId:uuid}).strict().parse(value),c=await requireDealerSigningContext(v.companyId),r=await pdfRpc(c.db as never,'get_uploaded_pdf_source',{p_company_id:v.companyId,p_source_id:v.sourceId})as Record<string,unknown>;if(r.actorId!==c.userId)throw Object.assign(Error('Actor changed'),{code:'access_denied'});const before=uploadedPdfSource(r.source,{id:v.sourceId,companyId:v.companyId});await freshUploadedPdfDealer(c);const source=await archiveUploadedPdf(uploadedPdfService(),before,()=>freshUploadedPdfDealer(c));await freshUploadedPdfDealer(c);return{ok:true,source};}catch(e){return failure(e);}}
