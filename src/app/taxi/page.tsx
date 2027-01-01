import '@/components/bil/bil.css';
import Landing from "@/components/bil/landing";
import {priceDescription} from '@/lib/bil/offer';
export const metadata={alternates:{canonical:'https://www.trafexa.com/taxi'},title:"Hyr elbil för taxi med laddning och service",description:priceDescription+" Få en offert anpassad till dina körpass och årsmil."};
export default function Page(){return <div className="tx-rental"><Landing segment="taxi"/></div>}
