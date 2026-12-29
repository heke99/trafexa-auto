// Self-contained local restore proof. All users, companies, mail transport
// and bucket contents are synthetic. No external service or filesystem target.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {asRole} from '../../tests/crm-db/helpers.mjs';
import {fixture,C,D,U,V,SOURCE,id} from '../../tests/helpers/uploaded-pdf/fixture.mjs';

const native=n=>'fc110000-0000-4000-8000-'+String(n).padStart(12,'0');
const company=native(101), deal=native(501), owner=native(1), finance=native(4);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const queryAs=(db,user,text,params=[])=>asRole(db,'authenticated',user,async tx=>(await tx.query(text,params)).rows);
const hub=async(db,user,tenant)=>(await queryAs(db,user,"select public.dealer_document_hub_page_v2($1,'','contract',null) as result",[tenant]))[0].result.rows;
const uploaded=async(db,user)=>(await queryAs(db,user,"select public.get_uploaded_pdf_source($1,$2) as result",[C,SOURCE]))[0].result.source;
const lookup=async(db,user,signing)=>(await queryAs(db,user,"select public.get_contract_signing_archive($1,$2) as result",[signing,company]))[0].result;

test('Restore one database with both signed PDF formats, evidence and role checks in a fresh PGlite instance',async t=>{
  const h=await fixture(t);
  const upload=await h.upload();
  assert.equal(upload.response.status,200);
  assert.equal((await h.send(upload.result.source)).ok,true);
  await h.openMail();
  const result=await h.actions.signUploadedPdfGuestAction({
    sourceId:SOURCE,documentHash:upload.result.source.documentHash,fullName:'Testkund Exempel',acknowledged:true,requestId:id(891),
  });
  assert.equal(result.ok,true);
  assert.equal(result.source.status,'completed');
  assert.equal(h.state.objects.size,3);

  // The native SQL fixture supplies its own account approvals, including
  // a pending user. End the older *test-only* auto-approval fixture here.
  const source=(await readFile(new URL('../../supabase/tests/native_contract_archive.sql',import.meta.url),'utf8'))
    .split('-- BEGIN NATIVE ARCHIVE FIXTURES')[1].split('-- END NATIVE ARCHIVE FIXTURES')[0];
  await h.db.exec('begin; drop trigger approved_established_test_fixture on auth.users;'+source+'commit;');
  const signingId=(await h.db.query('select id from private.contract_signings where deal_id=$1',[deal])).rows[0].id;
  const renderer=h.loader.load('@/lib/documents/signed-contract-pdf');
  async function signedSource(db){
    const row=(await queryAs(db,owner,'select public.get_contract_signing($1,$2) as data',[signingId,company]))[0];
    const signed=h.loader.load('@/lib/contracts/signing-validation').signing(row.data.signing,owner,{companyId:company,dealId:deal,role:'owner'});
    return renderer.parseCompletedContract(signed);
  }
  const signed=await signedSource(h.db);
  const {pdf,evidence}=await renderer.generateSignedContractArtifacts(signed);
  const path=company+'/native-contracts/'+signingId+'/v1/';
  const pdfPath=path+'signed-'+hash(pdf)+'.pdf', evidencePath=path+'evidence-'+hash(evidence)+'.json';
  for(const [name,bytes,mime] of [[pdfPath,pdf,'application/pdf'],[evidencePath,evidence,'application/json']]){
    h.state.objects.set(name,{bytes,mime});
    await h.db.query("insert into storage.objects(bucket_id,name,owner_id,metadata) values('native-contract-originals',$1,$2,$3)",
      [name,owner,{size:bytes.length,mimetype:mime}]);
  }
  await asRole(h.db,'service_role',null,tx=>tx.query(
    "select public.register_contract_signing_archive($1,$2,$3,$4,$5,3,$6,$7,$8,$9,'trafexa-native-v1')",
    [company,signingId,owner,native(881),signed.documentHash,hash(pdf),pdf.length,hash(evidence),evidence.length]));
  const beforeNative=await lookup(h.db,owner,signingId),beforeUploaded=await uploaded(h.db,U);
  // As in the real service the database catalog and actual object bytes
  // are separate. Take independent snapshots before mutating the source.
  const savedFiles=structuredClone(h.state.objects);
  const expected=new Map([...savedFiles].map(([key,{bytes}])=>[key,hash(bytes)]));
  const snapshot=await h.db.dumpDataDir('none');
  h.state.objects.clear();
  await h.db.query("update public.memberships set status='suspended' where user_id=$1 and company_id=$2",[U,C]);
  await assert.rejects(uploaded(h.db,U),{code:'42501'});

  const restored=await h.db.constructor.create({loadDataDir:snapshot});
  t.after(()=>restored.close());
  assert.notEqual(restored,h.db);
  const files=structuredClone(savedFiles);
  savedFiles.clear();
  assert.equal(files.size,5);
  const catalog=await restored.query("select name,metadata from storage.objects where bucket_id in ('native-contract-originals','uploaded-contracts')");
  assert.equal(catalog.rows.length,5);
  for(const {name,metadata} of catalog.rows){
    const {bytes,mime}=files.get(name);
    assert.equal(hash(bytes),expected.get(name));
    assert.equal(bytes.length,Number(metadata.size));
    assert.equal(mime,metadata.mimetype);
  }
  assert.deepEqual(await lookup(restored,owner,signingId),beforeNative);
  assert.deepEqual(await uploaded(restored,U),beforeUploaded);
  assert.deepEqual((await hub(restored,finance,company)).map(row=>row.downloadId),[signingId]);
  assert.deepEqual((await hub(restored,U,C)).map(row=>row.downloadId),[SOURCE]);
  const nativeArchive=h.loader.load('@/lib/documents/native-contract-archive');
  const archive=nativeArchive.parseContractArchive((await lookup(restored,finance,signingId)).archive,{companyId:company,signingId});
  const restoredSigned=await signedSource(restored);
  nativeArchive.assertContractArchiveSource(archive,restoredSigned);
  nativeArchive.verifyContractArchiveFiles(archive,{pdf:files.get(archive.pdf.objectPath).bytes,evidence:files.get(archive.evidence.objectPath).bytes},restoredSigned);
  const readUploaded=h.loader.load('@/lib/uploaded-pdf/download').uploadedPdfArtifact;
  const sourcePdf=h.validation.uploadedPdfSource(await uploaded(restored,U),{id:SOURCE,companyId:C,dealId:D});
  const storage={from(bucket){assert.equal(bucket,'uploaded-contracts');return {async download(name){
    const stored=files.get(name);
    return {data:new Blob([stored.bytes],{type:stored.mime})};
  }};}};
  const get=async kind=>(await readUploaded({storage},sourcePdf,kind)).bytes;
  const proof=JSON.parse(new TextDecoder().decode(await get('evidence')));
  assert.equal(proof.sourceId,SOURCE);
  assert.equal(proof.originalPdfSha256,hash(await get('original')));
  assert.equal(proof.signedPdfSha256,hash(await get('signed')));
  assert.equal(proof.documentContentSha256,sourcePdf.documentHash);
  assert.equal(proof.company.signedAt,sourcePdf.companySignature.signedAt);
  assert.equal(proof.customer.signedAt,sourcePdf.customerSignature.signedAt);
  await assert.rejects(hub(restored,V,C),{code:'42501'});
  await assert.rejects(uploaded(restored,V),{code:'42501'});
  await assert.rejects(lookup(restored,U,signingId),{code:'42501'});
  await assert.rejects(lookup(restored,native(6),signingId),{code:'42501'});
  await restored.query("update public.memberships set status='suspended' where user_id=$1 and company_id=$2",[U,C]);
  await assert.rejects(uploaded(restored,U),{code:'42501'});
});
