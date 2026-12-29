import { readFile } from 'node:fs/promises';
export async function existingDataChecks(db) {
 const sql=await readFile(new URL('../../docs/verification/befintliga-uppgifter.sql',import.meta.url),'utf8');
 const results=await db.exec(sql);
 return Object.fromEntries(results.flatMap(r=>r.rows).map(row=>[row.kontroll,Number(row.antal)]));
}
