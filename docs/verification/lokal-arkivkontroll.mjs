// Run only against the disposable local stack, after its migrations.
// Creates synthetic Auth users, company, signatures and immutable archive rows.
// No remote project argument, no external email provider or stored credentials.
import assert from 'node:assert/strict';
import {createHash, randomBytes, randomInt, randomUUID as uuid} from 'node:crypto';
import test from 'node:test';
import {createClient} from '@supabase/supabase-js';
import {localSql, localState} from '../../scripts/local-state.mjs';
import {createLocalFixture} from '../../scripts/local-auth-fixture.mjs';
import {createSourceLoader} from '../../tests/helpers/source-loader.mjs';
import {PDFDocument,StandardFonts} from 'pdf-lib';

async function pdfFixture(){
  const document=await PDFDocument.create();
  const font=await document.embedFont(StandardFonts.Helvetica);
  document.addPage().drawText('AGREED TERMS - STATIC PDF ORIGINAL',{font});
  return document.save({useObjectStreams:false});
}

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const checked = ({data,error},operation) => {
  if (error) throw Error(operation+' failed ('+(error.code ?? error.statusCode ?? error.status ?? 'unknown')+')');
  return data;
};
const rpc = async (client,name,args) => checked(await client.rpc(name,args),name);
const upload = async (bucket,path,bytes) => checked(await bucket.upload(path,bytes,{
  contentType:path.endsWith('.pdf')?'application/pdf':'application/json',upsert:false,
}),'write '+path.split('/').at(-1).split('-')[0]);
async function download(bucket,path) {
  const blob=checked(await bucket.download(path),'read archive object');
  assert.equal(blob.type.split(';')[0],path.endsWith('.pdf')?'application/pdf':'application/json');
  return new Uint8Array(await blob.arrayBuffer());
}
async function denied(bucket,path) {
  const {data,error}=await bucket.download(path);
  assert.ok(!data && error && [400,403,404].includes(Number(error.statusCode ?? error.status)),
    'Expected private object denial, got '+(error?.statusCode ?? error?.status ?? 'no status'));
}
function same(received,expected) {
  assert.equal(received.byteLength,expected.byteLength);
  assert.equal(hash(received),hash(expected));
  assert.ok(Buffer.from(received).equals(Buffer.from(expected)));
}

test('Loopback Auth, Storage, signed contracts, uploaded originals and restored evidence',async t=>{
  process.env.npm_config_offline='true';
  process.env.SUPABASE_NO_UPDATE_CHECK='true';
  const {url,publishable,secret}=localState();
  const localFetch=(input,init)=>{
    if (new URL(input.url ?? input).origin!==url) throw Error('Only local Supabase is allowed');
    return fetch(input,{...init,redirect:'error',signal:init?.signal ?? AbortSignal.timeout(20000)});
  };
  const connect=key=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:localFetch}});
  const service=connect(secret);
  const company=uuid(),deal=uuid(),stock=uuid(),vehicle=uuid(),customer=uuid();
  const actors={};
  for (const role of ['owner','finance','viewer','buyer']) {
    const email=role+'-'+company+'@example.invalid',password=randomBytes(28).toString('base64url')+'aA7!';
    const id=await createLocalFixture(email,password);
    assert.match(id,/^[a-f0-9-]{36}$/);
    const db=connect(publishable);
    checked(await db.auth.signInWithPassword({email,password}),'local sign-in');
    assert.equal(checked(await db.auth.getUser(),'verify local account').user.id,id);
    t.after(async()=>{checked(await db.auth.signOut({scope:'local'}),'local sign-out');});
    actors[role]={id,db,email};
  }
  const {owner,finance,viewer,buyer}=actors;
  // Only random IDs, validated Auth UUIDs and internally generated addresses are interpolated.
  localSql(`begin;
    insert into private.account_approvals(user_id,status,updated_by) values
      ${Object.values(actors).map(({id})=>`('${id}','approved','${owner.id}')`).join(',')};
    insert into public.companies(id,name,organisation_number,created_by) values
      ('${company}','Synthetic Archive','99${randomInt(10000000,100000000)}','${owner.id}');
    insert into public.memberships(company_id,user_id,role) values
      ('${company}','${owner.id}','owner'),('${company}','${finance.id}','finance'),('${company}','${viewer.id}','viewer');
    insert into public.customers(id,company_id,name,email) values ('${customer}','${company}','Test Buyer','${buyer.email}');
    insert into public.vehicles(id,company_id,registration_number,make,model,model_year) values
      ('${vehicle}','${company}','ARK${randomInt(100,1000)}','Volvo','V60',2022);
    insert into public.stock_items(id,company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme) values
      ('${stock}','${company}','${vehicle}',10000000,12000000,'standard');
    insert into public.deals(id,company_id,stock_item_id,customer_id,sale_price_ore,created_by) values
      ('${deal}','${company}','${stock}','${customer}',12000000,'${owner.id}');
    commit;`);
  t.diagnostic('Four local Auth sessions and one isolated company created');
  const native='native-contract-originals',uploaded='uploaded-contracts',backup='archive-check-'+company;
  checked(await service.storage.createBucket(backup,{public:false,allowedMimeTypes:['application/pdf','application/json']}),'create private copy');
  const paths=[];
  t.after(async()=>{
    if(paths.length) checked(await service.storage.from(backup).remove(paths),'remove temporary copies');
    checked(await service.storage.deleteBucket(backup),'remove temporary bucket');
  });
  for (const name of [native,uploaded,backup]) {
    assert.equal(checked(await service.storage.getBucket(name),'check bucket').public,false);
  }
  // Recover from a separate private bucket, never overwrite a signed object.
  async function restore(bucket,path,bytes) {
    const copy='snapshot/'+path;
    await upload(service.storage.from(backup),copy,bytes);
    paths.push(copy);
    await denied(viewer.db.storage.from(backup),copy);
    const restored=await download(service.storage.from(backup),copy);
    same(restored,bytes);
    await upload(bucket,path,restored);
    same(await download(bucket,path),bytes);
  }

  // Local in-memory transport receives just this synthetic invitation.
  let invite;
  const loader=await createSourceLoader({
    '@/lib/contracts/signing-context':{},
    '@/lib/email/account-invitation-transport':{async sendAccountInvitation({body}){
      const mail=JSON.parse(body);
      assert.deepEqual(mail.to,[buyer.email]);
      invite=new URL(mail.text.match(/https:\/\/[^\s]+/)[0]);
      return {status:'sent',providerId:uuid()};
    }},
  });
  const sign=(actor,name,args)=>rpc(actor.db,name,{...args,p_request_id:uuid()});
  const scope={p_company_id:company,p_deal_id:deal};
  const sourceId=uuid(),sourceRoot=company+'/uploaded-pdfs/'+sourceId+'/';
  const original=await pdfFixture(),pdfTools=loader.load('@/lib/uploaded-pdf/pdf');
  const info=await pdfTools.inspectUploadedPdf(original);
  const originalPath=sourceRoot+'original-'+info.sha256+'.pdf';
  await restore(service.storage.from(uploaded),originalPath,original);
  const draftFile=await rpc(service,'register_uploaded_pdf_source',{...scope,p_actor_id:owner.id,p_source_id:sourceId,
    p_filename:'agreement.pdf',p_sha256:info.sha256,p_byte_size:info.byteSize,p_page_count:info.pageCount});
  const fileArgs={p_source_id:sourceId,p_document_hash:draftFile.documentHash,p_acknowledged:true};
  await sign(owner,'request_uploaded_pdf_signing',{...fileArgs,p_company_id:company,p_full_name:'Test Owner'});
  const server=loader.load('@/lib/uploaded-pdf/server');
  // No real credentials or provider. The module above captures the message locally.
  const mockSettings={CONTRACT_EMAIL_ENABLED:'true',TRANSACTIONAL_EMAIL_DOMAIN_VERIFIED:'true',
    SUPABASE_SECRET_KEY:'synthetic-local-only',RESEND_API_KEY:'synthetic-local-only',UPLOADED_PDF_LINK_SECRET:randomBytes(32).toString('hex')};
  for (const [key,value] of Object.entries(mockSettings)) {
    const before=process.env[key];
    t.after(()=>{if(before===undefined)delete process.env[key];else process.env[key]=before;});
    process.env[key]=value;
  }

  assert.equal(await server.dispatchUploadedPdf(service,sourceId,'invitation'),'sent');
  assert.equal(invite.searchParams.get('id'),sourceId);
  const token=invite.searchParams.get('token');
  assert.ok(server.validPdfToken(token));
  const parse=loader.load('@/lib/uploaded-pdf/validation').uploadedPdfSource;
  const expected={id:sourceId,companyId:company,dealId:deal};
  const signedFile=parse(await rpc(service,'sign_uploaded_pdf_guest',{...fileArgs,p_token_sha256:hash(token),
    p_full_name:'Test Buyer',p_request_id:uuid()}),expected);
  assert.equal(signedFile.status,'completed');
  const artifacts=await pdfTools.renderUploadedPdfArtifacts(original,signedFile);
  for(const [suffix,bytes] of [['signed-'+hash(artifacts.pdf)+'.pdf',artifacts.pdf],['evidence-'+hash(artifacts.evidence)+'.json',artifacts.evidence]]){
    await restore(service.storage.from(uploaded),sourceRoot+suffix,bytes);
  }
  await rpc(service,'archive_uploaded_pdf',{p_source_id:sourceId,p_pdf_sha256:hash(artifacts.pdf),p_evidence_sha256:hash(artifacts.evidence)});
  const sourceArgs={p_company_id:company,p_source_id:sourceId};
  const fileSource=parse((await rpc(owner.db,'get_uploaded_pdf_source',sourceArgs)).source,expected);
  const readUploaded=loader.load('@/lib/uploaded-pdf/download').uploadedPdfArtifact;
  for (const [kind,path,bytes] of [['original',fileSource.objectPath,original],['signed',fileSource.archive.pdfPath,artifacts.pdf],['evidence',fileSource.archive.evidencePath,artifacts.evidence]]) {
    same((await readUploaded(service,fileSource,kind)).bytes,bytes);
    for(const actor of [owner,viewer,buyer]) await denied(actor.db.storage.from(uploaded),path);
  }
  assert.equal((await viewer.db.rpc('get_uploaded_pdf_source',sourceArgs)).error?.code,'42501');
  t.diagnostic('Uploaded original, signed PDF and evidence restored via server-only Storage access');

  const template=(await sign(owner,'create_contract_template_version',{p_company_id:company,p_template_id:uuid(),p_expected_version:0,
    p_title:'Native Archive Terms',p_body:'Seller {{company.name}} Buyer {{customer.name}} Price {{offer.price_ore}}'})).template;
  const approved={p_company_id:company,p_template_version_id:template.id};
  await sign(owner,'review_contract_template',{...approved,p_expected_approval_version:1,p_status:'approved',p_reason:'Reviewed test terms'});
  const offer=await rpc(owner.db,'create_offer_version',{company,deal,submission:uuid(),terms:'Native original archive fixture',
    valid_until:new Date(Date.now()+86400000).toISOString().slice(0,10),gross_confirmed:true});
  const review=(await sign(owner,'publish_offer_review',{...scope,p_offer_id:offer})).review;
  await sign(buyer,'respond_offer_review',{p_review_id:review.id,p_expected_version:1,p_decision:'accepted',
    p_responder_name:'Test Buyer',p_reason:null,p_ack_version:'2026-10-14'});
  const draft=(await sign(owner,'create_sale_contract_draft',{...scope,...approved,p_offer_id:offer,p_expected_template_approval_version:2})).draft;
  const signing=(await sign(owner,'request_contract_signing',{...scope,p_draft_id:draft.id,p_acknowledged:true})).signing;
  const signingArgs={p_signing_id:signing.id,p_company_id:company};
  const contractArgs={...signingArgs,p_document_hash:signing.documentHash,p_acknowledged:true,p_consent_version:'2026-10-14',
    p_strokes:[{points:[{x:0,y:0},{x:5,y:20},{x:10,y:0}]}]};
  await sign(buyer,'sign_contract',{...contractArgs,p_company_id:null,p_expected_revision:1,p_full_name:'Test Buyer'});
  await sign(owner,'sign_contract',{...contractArgs,p_expected_revision:2,p_full_name:'Test Owner'});
  const row=await rpc(owner.db,'get_contract_signing',signingArgs);
  const validated=loader.load('@/lib/contracts/signing-validation').signing(row.signing,owner.id,{companyId:company,dealId:deal,role:'owner'});
  const renderer=loader.load('@/lib/documents/signed-contract-pdf');
  const signed=renderer.parseCompletedContract(validated);
  const {pdf,evidence}=await renderer.generateSignedContractArtifacts(signed);
  const root=company+'/native-contracts/'+signing.id+'/v1/';
  const pdfPath=root+'signed-'+hash(pdf)+'.pdf',proofPath=root+'evidence-'+hash(evidence)+'.json';
  await restore(owner.db.storage.from(native),pdfPath,pdf);
  await restore(owner.db.storage.from(native),proofPath,evidence);
  await denied(finance.db.storage.from(native),pdfPath);
  await rpc(service,'register_contract_signing_archive',{...signingArgs,p_actor_user_id:owner.id,p_request_id:uuid(),
    p_document_content_sha256:signed.documentHash,p_revision:3,p_pdf_sha256:hash(pdf),p_pdf_bytes:pdf.length,
    p_evidence_sha256:hash(evidence),p_evidence_bytes:evidence.length,p_renderer_version:'trafexa-native-v1'});
  const tools=loader.load('@/lib/documents/native-contract-archive');
  for(const actor of [owner,finance,buyer]){
    const record=await rpc(actor.db,'get_contract_signing_archive',{...signingArgs,p_company_id:actor===buyer?null:company});
    const archive=tools.parseContractArchive(record.archive,{companyId:company,signingId:signing.id});
    tools.assertContractArchiveSource(archive,signed);
    const bucket=actor.db.storage.from(native);
    const restored={pdf:await download(bucket,archive.pdf.objectPath),evidence:await download(bucket,archive.evidence.objectPath)};
    same(restored.pdf,pdf);
    same(restored.evidence,evidence);
    tools.verifyContractArchiveFiles(archive,restored,signed);
  }
  localSql(`update public.memberships set status='suspended' where user_id='${finance.id}' and company_id='${company}';`);
  for(const actor of [viewer,finance]){
    assert.equal((await actor.db.rpc('get_contract_signing_archive',signingArgs)).error?.code,'42501');
    for (const path of [pdfPath,proofPath]) await denied(actor.db.storage.from(native),path);
  }
  same(await download(owner.db.storage.from(native),pdfPath),pdf);
  assert.equal(paths.length,5);
  t.diagnostic('Native files restored for owner, buyer and finance. Viewer and suspended finance denied. Five objects identical.');
});
