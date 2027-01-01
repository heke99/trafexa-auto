import {redirect} from 'next/navigation';
import {getAccountAccessContext} from '@/lib/account-access/context';
import Portal from '@/components/bil/portal';
import '@/components/bil/bil.css';

export const dynamic='force-dynamic';
export const metadata={title:'Bilförfrågningar',robots:{index:false,follow:false}};
export default async function Page(){
 const account=await getAccountAccessContext();
 if(!account) redirect('/login?next=/admin/bilar');
 if(!account.emailVerified||account.status!=='approved')redirect('/account-pending?next=/admin/bilar');
 return <div className="tx-rental"><Portal view="admin"/></div>;
}
