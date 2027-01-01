import '@/components/bil/bil.css';
import Landing from "@/components/bil/landing";
import {priceDescription} from '@/lib/bil/offer';
export const metadata={alternates:{canonical:'https://www.trafexa.com/foretag'},title:"Elbil för företag med laddning och service",description:priceDescription+" Be om en offert för en eller flera företagsbilar."};
export default function Page(){return <div className="tx-rental"><Landing segment="foretag"/></div>}
