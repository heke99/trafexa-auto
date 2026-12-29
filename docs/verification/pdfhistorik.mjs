// Observation med PGlite och simulerad lagring och e-post.
import test from "node:test";
import assert from "node:assert/strict";
import {
  fixture,
  pdfFixture,
  C,
  D,
  U,
  SOURCE,
  id,
} from "../../tests/helpers/uploaded-pdf/fixture.mjs";

test("Följ ett väntande dokument när nya PDF-utkast tillkommer", async (t) => {
  const h = await fixture(t);
  const bytes = await pdfFixture();
  const first = await h.upload(bytes);
  assert.equal(first.response.status, 200);
  assert.equal((await h.send(first.result.source)).ok, true);
  for (let i = 1; i <= 20; i++) {
    const current = await h.upload(bytes, id(600 + i), "extra-" + i + ".pdf");
    assert.equal(current.response.status, 200);
    if (i === 19 || i === 20) {
      const list = await h.actions.listUploadedPdfAction({
        companyId: C,
        dealId: D,
      });
      assert.ok(list.ok);
      assert.equal(list.page.hasMore,i===20);
      const older = list.page.hasMore ? await h.actions.listUploadedPdfAction({
        companyId:C,dealId:D,beforeId:list.page.documents.at(-1).id,
      }) : list;
      const pending = await h.actions.listUploadedPdfAction({companyId:C,dealId:D,pendingOnly:true});
      assert.ok(older.ok && pending.ok);
      assert.equal(older.page.documents.at(-1).id,SOURCE);
      assert.deepEqual(pending.page.documents.map(d=>d.id),[SOURCE]);
      console.log({antal:i+1,sida:list.page.hasMore?2:1,ursprunglig:older.page.documents.at(-1).status});
    }
  }
  const hub = await h.rpc("authenticated", U, "dealer_document_hub_page_v2", {
    p_company_id: C,
    p_query: "",
    p_kind: "contract",
    p_cursor: null,
  });
  assert.equal(hub.error, null);
  assert.equal(hub.data.rows.length,0);
  const original = await h.rpc("authenticated", U, "get_uploaded_pdf_source", {
    p_company_id: C,
    p_source_id: SOURCE,
  });
  console.log({
    iDokument: hub.data.rows.length,
    ursprungligStatus: original.data.source.status,
  });
  await h.openMail();
  const signed = await h.actions.signUploadedPdfGuestAction({
    sourceId: SOURCE,
    documentHash: first.result.source.documentHash,
    fullName: "Test Buyer",
    acknowledged: true,
    requestId: id(860),
  });
  console.log({ signeringGodkänd: signed.ok, status: signed.source?.status });
  const after = await h.rpc("authenticated", U, "dealer_document_hub_page_v2", {
    p_company_id: C,
    p_query: "",
    p_kind: "contract",
    p_cursor: null,
  });
  assert.ok(signed.ok);
  assert.equal(signed.source.status,'completed');
  assert.equal(after.data.rows.length,1);
  assert.deepEqual(h.state.objects.get(first.result.source.objectPath).bytes,new Uint8Array(bytes));
  assert.deepEqual((await h.actions.listUploadedPdfAction({companyId:C,dealId:D,pendingOnly:true})).page.documents,[]);
  console.log({ efterSignering: after.data?.rows.length });
});
