import {formatOre} from '@/lib/calculations/vehicle-calculation';
import type {OfferSnapshot} from '@/lib/documents/offer-pdf';

/** Use only the amount frozen in the version being accepted or signed. */
export function DocumentPriceSummary({snapshot}:{snapshot:OfferSnapshot}){
 const trade=snapshot.trade_in;
 const net=trade?.amount_to_pay_ore==null?null:BigInt(trade.amount_to_pay_ore);
 return <p>
  Bilpris: {formatOre(snapshot.sale_price_ore)}
  {trade?<><br/><strong>
   {net===null?'Mellanskillnaden kan inte beräknas':net===0n?'Ingen mellanskillnad (0,00 kr)':net<0n
    ?`Du får ${formatOre(String(-net))} efter inbyte`
    :`Du betalar ${formatOre(String(net))} efter inbyte`}
  </strong></>:null}
 </p>;
}
