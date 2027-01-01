import { NextResponse } from 'next/server';
export const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex'}});
export async function readForm(request:Request){
 if(request.headers.get('x-trafexa-form')!=='1')return reply({error:'Ogiltig begäran.'},403);
 const origin=request.headers.get('origin');const allowed=new Set(['https://trafexa.com','https://www.trafexa.com','https://app.trafexa.com',process.env.NEXT_PUBLIC_SITE_URL,process.env.VERCEL_URL?`https://${process.env.VERCEL_URL}`:undefined,process.env.VERCEL_BRANCH_URL?`https://${process.env.VERCEL_BRANCH_URL}`:undefined]);
 if(process.env.NODE_ENV!=='production') {
  allowed.add('http://localhost:3000');
  allowed.add('http://127.0.0.1:3000');
 }
 if(!origin||!allowed.has(origin))return NextResponse.json({error:'Begäran kunde inte godkännas.'},{status:403});
 if(Number(request.headers.get('content-length')??0)>8192)return NextResponse.json({error:'Formuläret är för stort.'},{status:413});
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'Formuläret måste skickas som JSON.'},{status:415});
 // Enforce the limit on received bytes, including streamed requests without Content-Length.
 let data:Record<string,unknown>;
 const reader=request.body?.getReader();
 if(!reader)return NextResponse.json({error:'Kontrollera formuläret.'},{status:400});
 let bodyExpired=false;
 const bodyTimeout=setTimeout(()=>{bodyExpired=true;void reader.cancel().catch(()=>{});},5000);
 try {
  const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';
  while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;
   if(size>8192){await reader.cancel().catch(()=>{});return NextResponse.json({error:'Formuläret är för stort.'},{status:413});}
   body+=decoder.decode(chunk.value,{stream:true});
  }
  if(bodyExpired)return NextResponse.json({error:'Det tog för lång tid att ta emot formuläret. Försök igen.'},{status:408});
  body+=decoder.decode();const parsed:unknown=JSON.parse(body);
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return NextResponse.json({error:'Kontrollera formuläret.'},{status:400});
  data=parsed as Record<string,unknown>;
 }catch{void reader.cancel().catch(()=>{});return NextResponse.json({error:bodyExpired?'Det tog för lång tid att ta emot formuläret. Försök igen.':'Kontrollera formuläret.'},{status:bodyExpired?408:400});}
 finally{clearTimeout(bodyTimeout);reader.releaseLock();}

 return data;
}
