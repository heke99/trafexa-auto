'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { DealCancellation } from './deal-cancellation';
import { DealTradeIns } from './deal-trade-ins';
import { useCallback, useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Banknote, Building2, CarFront, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardList, FileText, LayoutDashboard, Menu, Network, Plus, Search, Settings, ShieldCheck, Users, X } from 'lucide-react';
import type { InventoryItem, VehicleCost, WorkspaceSnapshot } from '@/lib/data/workspace';
import { createVehicleAction, reserveVehicleAction, releaseReservationAction, updateVehiclePriceAction, signOutAction, selectCompanyAction } from '@/lib/data/actions';
import { Brand } from './brand';
import { StockImport } from './stock-import';
import { DealerRegisters, type DealerRegisterCriteria } from './dealer-registers';
import { VehicleVatField } from './vehicle-vat-field';
import { FinanceRequestForm } from './finance-request-form';
import { CustomerCreateForm } from './customer-create-form';
import { DealerGettingStarted } from './dealer-getting-started';
import type { DealerRegisterDeal, DealerRegisterPage } from '@/lib/registers/types';
import { loadDashboardDeals } from '@/lib/data/register-actions';
import type {DealContractProgress} from '@/lib/contracts/deal-progress';
import { loadVehicleCosts } from '@/lib/data/vehicle-cost-actions';
import { VehicleCostCreateForm } from './vehicle-cost-create-form';
import { DealOffers } from './deal-offers';
import { FinanceHistory } from './finance-history';
import { CustomerLeads } from './customer-leads';
import { canReadInternalFinance, canManageStockIntake, canWriteInternalFinance } from '@/lib/access/dealer-capabilities';
import { formatOre, type InventoryDashboardTotals } from '@/lib/calculations/vehicle-calculation';

const DirectDealForm = dynamic(() => import('./direct-deal-form').then(module => module.DirectDealForm), {loading:()=> <p role="status">Öppnar affären…</p>});
const PaperSaleForm = dynamic(() => import('./paper-sale-form').then(module => module.PaperSaleForm), {loading:()=> <p role="status">Läser in pappersaffären…</p>});
const PdfTemplateWorkspace = dynamic(() => import('./pdf-template-workspace').then(module => module.PdfTemplateWorkspace), {loading:()=> <p role="status">Läser in PDF-mallarna…</p>});
const DealArchiveControl = dynamic(() => import('./deal-archive-control').then(module => module.DealArchiveControl), {loading:()=> <p role="status">Läser in arkiveringen…</p>});
const UploadedPdfSigning = dynamic(() => import('./uploaded-pdf-signing').then(module => module.UploadedPdfSigning), {loading:()=> <p role="status">Läser in PDF-signering…</p>});

const DealerDocumentHub = dynamic(() => import('./dealer-document-hub').then(module => module.DealerDocumentHub), {loading:()=> <p role="status">Läser in dokumentöversikten…</p>});
const DealerNetwork = dynamic(() => import('./dealer-network').then(module => module.DealerNetwork), {loading:()=> <p role="status">Läser in handlarnätverket…</p>});
const CompanyPublicStore = dynamic(() => import('./company-public-store').then(module => module.CompanyPublicStore), {loading:()=> <p role="status">Läser in publik butik…</p>});
const CompanyBranches = dynamic(() => import('./company-branches').then(module => module.CompanyBranches), {loading:()=> <p role="status">Läser in filialregister…</p>});
const CompanyTeam = dynamic(() => import('./company-team').then(module => module.CompanyTeam), {loading:()=> <p role="status">Läser in personal…</p>});
const CompanyStoreProfile = dynamic(() => import('./company-store-profile').then(module => module.CompanyStoreProfile), {loading:()=> <p role="status">Läser in butiksprofilen…</p>});
const VehicleCalculation = dynamic(() => import('./vehicle-calculation').then(module => module.VehicleCalculation), {loading:()=> <p role="status">Läser in kalkylen…</p>});
const PurchaseCondition = dynamic(() => import('./purchase-condition').then(module => module.PurchaseCondition), {loading:()=> <p role="status">Läser in inköps- och skickunderlaget…</p>});
const ContractTemplateWorkspace = dynamic(() => import('./contract-template-workspace').then(module => module.ContractTemplateWorkspace), {loading:()=> <p role="status">Läser in avtalsmallarna…</p>});
const DealFulfilment = dynamic(() => import('./deal-fulfilment').then(module => module.DealFulfilment), {loading:()=> <p role="status">Läser in avstämning och leverans…</p>});
const DealContracts = dynamic(() => import('./deal-contracts').then(module => module.DealContracts), {loading:()=> <p role="status">Läser in avtalsunderlagen…</p>});
const DealTradeInPurchase = dynamic(() => import('./deal-trade-in-purchase').then(module => module.DealTradeInPurchase), {loading:()=> <p role="status">Läser in inbytesköpet…</p>});
const VehiclePhotoGallery = dynamic(() => import('./vehicle-photo-gallery').then(module => module.VehiclePhotoGallery), {loading:()=> <p role="status">Läser in fordonsbilder…</p>});
const AdvertisingWorkspace = dynamic(() => import('./advertising-workspace').then(module => module.AdvertisingWorkspace), {loading:()=> <p role="status">Läser in annonsering…</p>});
const CustomerProfile = dynamic(() => import('./customer-profile').then(module => module.CustomerProfile), {loading:()=> <p role="status">Läser in kundkortet…</p>});
const CustomerContactLog = dynamic(() => import('./customer-contact-log').then(module => module.CustomerContactLog), {loading:()=> <p role="status">Läser in kontaktloggen…</p>});
const CompanyFollowups = dynamic(() => import('./customer-contact-log').then(module => module.CompanyFollowups), {loading:()=> <p role="status">Läser in uppföljningar…</p>});

export type WorkspaceSection = 'dashboard' | 'inventory' | 'customers' | 'deals' | 'finance' | 'network' | 'documents' | 'settings' | 'advertising';
const navigation = [
  { id: 'dashboard', label: 'Översikt', icon: LayoutDashboard }, { id: 'inventory', label: 'Fordonslager', icon: CarFront }, { id: 'customers', label: 'Kunder', icon: Users }, { id: 'deals', label: 'Affärer', icon: ClipboardList }, { id: 'finance', label: 'Finansiering', icon: Banknote }, { id: 'network', label: 'Handlarnätverk', icon: Network }, { id: 'documents', label: 'Dokument', icon: FileText }, { id: 'advertising', label: 'Annonsering', icon: CarFront },
] as const;
const titles: Record<WorkspaceSection, [string, string]> = {
  advertising: ['Annonsering', 'Förbered fordonsannonser och följ verifierad leverans till kanalerna.'], dashboard: ['Din arbetsdag, samlad.', 'Lager, pågående affärer och nästa steg.'], inventory: ['Fordonslager', 'Från inköp till leverans. Alla dina bilar på en plats.'], customers: ['Kunder', 'Kontakter och kunder som hör till din verksamhet.'], deals: ['Affärer', 'Följ bilen och kunden genom affären.'], finance: ['Finansiering', 'Samla ditt behov. Följ anslutning och partnerärenden.'], network: ['Handlarnätverk', 'Nästa bil. Nästa köpare.'], documents: ['Dokument', 'Underlag och avtal som hör till företagets affärer.'], settings: ['Företag & inställningar', 'Ditt konto, din verksamhet och anslutningar.'],
};
const statusLabels: Record<string, string> = { available:'Tillgänglig', registered:'Registrerad', inspection:'Under kontroll', preparation:'Under åtgärd', reserved:'Reserverad', sold:'Såld', delivered:'Levererad', closed:'Avslutad', lead:'Ny förfrågan', draft:'Utkast', offered:'Offert', contracted:'Avtalad', cancelled:'Avbruten', archived:'Arkiverad', completed:'Avslutad', requested:'Mottagen', submitted:'Inskickad', under_review:'Under granskning', approved:'Godkänd', rejected:'Avvisad', inactive:'Ej aktiverad', active:'Aktiv', unconfigured:'Ej ansluten', standard:'Vanlig moms', vmb:'VMB', purchase:'Köpfinansiering', stock:'Lagerfinansiering', business:'Företag', intake:'Förfrågan sparad', unknown:'Ej klassificerad', petrol:'Bensin', diesel:'Diesel', electric:'El', hybrid:'Hybrid', other:'Annat', automatic:'Automat', manual:'Manuell', company:'Företag', person:'Privatperson', owner:'Ägare', admin:'Administratör', sales:'Säljare', finance:'Finansansvarig', viewer:'Läsbehörighet' };
const money = (ore:number) => Number.isSafeInteger(ore) && ore >= 0 ? formatOre(String(ore)).replace(/,00 kr$/, ' kr') : 'Beloppet behöver verifieras';
const countLabel=(count:string|undefined)=>count===undefined?'—':count.replace(/\B(?=(\d{3})+(?!\d))/g,' ');
function demoDashboardTotals(snapshot:WorkspaceSnapshot):InventoryDashboardTotals|undefined {
 const active=snapshot.inventory.filter(item=>!['sold','archived','delivered','closed'].includes(item.status));
 const financial=canReadInternalFinance(snapshot.membership?.role??'');
 if(financial&&active.some(item=>item.purchase_price_ore===null||!Number.isSafeInteger(item.purchase_price_ore)||item.purchase_price_ore<0))return undefined;
 return {companyId:snapshot.organization?.id??'',activeStockCount:String(active.length),availableStockCount:String(active.filter(item=>item.status==='available').length),purchaseValueOre:financial?active.reduce((sum,item)=>sum+BigInt(item.purchase_price_ore!),BigInt(0)).toString():null,activeDealCount:String(snapshot.deals.filter(deal=>!deal.archived&&['draft','reserved'].includes(deal.status)).length),reservedDealCount:String(snapshot.deals.filter(deal=>!deal.archived&&deal.status==='reserved').length),customerCount:String(snapshot.customers.length)};
}
const number = (value:number) => new Intl.NumberFormat('sv-SE').format(value);
function label(value:string) { return statusLabels[value] ?? value; }

function dealCreatedAt(value:string) { const date=new Date(value);return Number.isNaN(date.getTime())?'Datum saknas':new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(date); }
export function day(value:string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : new Date(value).toLocaleDateString('sv-SE',{timeZone:'Europe/Stockholm'});
}
function badgeClass(status:string) { return ['available','active','delivered','closed','completed'].includes(status) ? 'badge-green' : ['reserved','requested','draft','under_review','intake'].includes(status) ? 'badge-amber' : ''; }
function Status({value}:{value:string}) { return <span className={`badge ${badgeClass(value)}`}><span className="badge-dot"/>{label(value)}</span>; }

type SigningObservation={dealId:string;signingId:string;status:'draft'|'pending'|'completed'|'unavailable';kind:'native'|'uploaded_pdf'};
function DealStatus({status,archived,progress}:{status:string;archived:boolean;progress?:DealContractProgress}) {
 if(archived||['cancelled','completed','closed','delivered'].includes(status))return <Status value={archived?'archived':status}/>;
 const contract=!progress?'Avtalsstatus ej verifierad':progress.status==='completed'&&progress.companySigned&&progress.customerSigned&&progress.source?'Signerat avtal':progress?.status==='pending'?'Inväntar signering':progress?.status==='unavailable'||progress?.status==='completed'?'Signering behöver kontrolleras':null;
 if(!contract)return <Status value={status}/>;
 return <div style={{display:'flex',flexWrap:'wrap',gap:6}} aria-label="Avtalsstatus"><span className={`badge ${contract==='Signerat avtal'?'badge-green':progress?.status==='pending'?'badge-amber':''}`}><span className="badge-dot"/>{contract}</span>{status==='reserved'?<Status value="reserved"/>:null}</div>;
}

export function DealerWorkspace({ snapshot, section = 'dashboard', demo = false, demoContactUrl = 'https://www.trafexa.com/#kontakt', notice, canManagePlatform = false }: { snapshot: WorkspaceSnapshot; section?: WorkspaceSection; demo?: boolean; demoContactUrl?: string; canManagePlatform?: boolean; notice?: {type:'error'|'success';message:string} }) {
  const router=useRouter();
  const [dealRevision,setDealRevision]=useState(0);
  const [contactRevision,setContactRevision]=useState(0),[inventoryRevision,setInventoryRevision]=useState(0);
  const refreshInventory=useCallback(()=>{setInventoryRevision(value=>value+1);router.refresh();},[router]);
  const refreshContacts=useCallback(()=>{setContactRevision(value=>value+1);router.refresh();},[router]);
  const [dashboardRefreshing,startDashboardRefresh]=useTransition(),dashboardRefreshAt=useRef(0);
  const refreshDealStatus=useCallback(()=>{setDealRevision(value=>value+1);router.refresh();},[router]);
  const [menuOpen,setMenuOpen] = useState(false);
  const [mobileMenu,setMobileMenu] = useState(false);
  const menuToggleRef=useRef<HTMLButtonElement>(null);
  const menuWasOpen=useRef(false);
  const sidebarRef=useRef<HTMLElement>(null);
  const scopeKey=`${snapshot.organization?.id??''}:${snapshot.user.id}:${snapshot.membership?.role??''}:${!!demo}`;
  const [dashboardView,setDashboardView]=useState({scope:scopeKey,snapshot,failures:0});
  const dashboardServerSnapshot=useRef(snapshot);
  const dashboardReadEpoch=useRef(0);
  const dashboardHolding=useRef(false),dashboardFresh=useRef<{baseline:WorkspaceSnapshot}|null>(null);
  const [workspaceDenied,setWorkspaceDenied]=useState<{scope:string;message:string}|null>(null);
  const dealScopeRef=useRef(scopeKey),dealBusyRef=useRef(false);dealScopeRef.current=scopeKey;
  const [dealBusy,setDealBusy]=useState(false);
  const busySources=useRef(new Set<string>()),[vehicleCostBusy,setVehicleCostBusy]=useState(false),[purchaseBusy,setPurchaseBusy]=useState(false),[photoBusy,setPhotoBusy]=useState(false);
  const [settingsBusy,setSettingsBusy]=useState(new Set<string>()),[storeRevision,setStoreRevision]=useState(0);
  const refreshStoreProfile=useCallback(()=>setStoreRevision(value=>value+1),[]);
  const reportSourceBusy=useCallback((source:string,value:boolean)=>{if(dealScopeRef.current!==scopeKey)return;if(value)busySources.current.add(source);else busySources.current.delete(source);const blocked=busySources.current.size>0;if(blocked&&section==='dashboard'&&!dealBusyRef.current){dashboardReadEpoch.current++;dashboardHolding.current=true;dashboardFresh.current=null;}dealBusyRef.current=blocked;setDealBusy(blocked);},[scopeKey,section]);
  const reportDealBusy=useCallback((value:boolean)=>reportSourceBusy('workspace',value),[reportSourceBusy]);
  const reportCustomerProfileBusy=useCallback((value:boolean)=>reportSourceBusy('customer-profile',value),[reportSourceBusy]);
  const reportVehicleFormBusy=useCallback((value:boolean)=>reportSourceBusy('vehicle-form',value),[reportSourceBusy]);
  const reportVehicleCostBusy=useCallback((value:boolean)=>{if(dealScopeRef.current!==scopeKey)return;setVehicleCostBusy(value);reportSourceBusy('vehicle-cost',value);},[scopeKey,reportSourceBusy]);
  const reportImportBusy=useCallback((value:boolean)=>reportSourceBusy('stock-import',value),[reportSourceBusy]);
  const reportAdvertisingBusy=useCallback((value:boolean)=>reportSourceBusy('advertising',value),[reportSourceBusy]);
  const reportPurchaseBusy=useCallback((value:boolean)=>{if(dealScopeRef.current!==scopeKey)return;setPurchaseBusy(value);reportSourceBusy('purchase-condition',value);},[scopeKey,reportSourceBusy]);
  const reportPhotoBusy=useCallback((value:boolean)=>{if(dealScopeRef.current!==scopeKey)return;setPhotoBusy(value);reportSourceBusy('vehicle-photos',value);},[scopeKey,reportSourceBusy]);
  const reportSettingBusy=useCallback((source:string,value:boolean)=>{if(dealScopeRef.current!==scopeKey)return;setSettingsBusy(current=>{const next=new Set(current);if(value)next.add(source);else next.delete(source);return next;});reportSourceBusy(`settings:${source}`,value);},[scopeKey,reportSourceBusy]);
  const reportStoreBusy=useCallback((value:boolean)=>reportSettingBusy('store',value),[reportSettingBusy]),reportPublicStoreBusy=useCallback((value:boolean)=>reportSettingBusy('public-store',value),[reportSettingBusy]),reportBranchesBusy=useCallback((value:boolean)=>reportSettingBusy('branches',value),[reportSettingBusy]),reportTeamBusy=useCallback((value:boolean)=>reportSettingBusy('team',value),[reportSettingBusy]);
  const reportNativeTemplatesBusy=useCallback((value:boolean)=>reportSettingBusy('native-templates',value),[reportSettingBusy]),reportPdfTemplatesBusy=useCallback((value:boolean)=>reportSettingBusy('pdf-templates',value),[reportSettingBusy]);
  useEffect(()=>{busySources.current.clear();dealBusyRef.current=false;setDealBusy(false);setVehicleCostBusy(false);setPurchaseBusy(false);setPhotoBusy(false);setSettingsBusy(new Set());},[scopeKey]);
  useEffect(()=>{
    if(section!=='dashboard'||dashboardView.scope!==scopeKey){dashboardHolding.current=false;dashboardFresh.current=null;dashboardServerSnapshot.current=snapshot;setDashboardView(current=>current.scope===scopeKey&&current.snapshot===snapshot?current:{scope:scopeKey,snapshot,failures:0});return;}
    if(dealBusy||dealBusyRef.current)return;
    if(dashboardHolding.current){
      if(!dashboardFresh.current){dashboardFresh.current={baseline:snapshot};startDashboardRefresh(()=>router.refresh());return;}
      if(dashboardRefreshing||snapshot===dashboardFresh.current.baseline)return;
      dashboardHolding.current=false;dashboardFresh.current=null;
    }
    if(dashboardServerSnapshot.current===snapshot)return;
    dashboardServerSnapshot.current=snapshot;
    setDashboardView(current=>current.snapshot===snapshot?current:{scope:scopeKey,snapshot,failures:0});
  },[section,scopeKey,snapshot,dealBusy,dashboardRefreshing,router,dashboardView.scope]);
  useEffect(()=>{if(!dealBusy)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[dealBusy]);
  const [dialogSelection,setDialogSelection] = useState<{scope:string;value:'vehicle'|'customer'|'deal'|'finance'}|null>(null);
  const dialog=dialogSelection?.scope===scopeKey?dialogSelection.value:null;
  const setDialog=(value:'vehicle'|'customer'|'deal'|'finance'|null)=>setDialogSelection(value?{scope:scopeKey,value}:null);
  const [selectedVehicleSelection,setVehicleSelection] = useState<{scope:string;item:InventoryItem}|null>(null);
  const selectedVehicle=selectedVehicleSelection?.scope===scopeKey?selectedVehicleSelection.item:null;
  const setSelectedVehicle=(item:InventoryItem|null)=>{if(item&&dealBusyRef.current)return;setVehicleSelection(item?{scope:scopeKey,item}:null);};
  const [caseSelection,setCaseSelection]=useState<{scope:string;id:string}|null>(null);
  const [customerSelection,setCustomerSelection] = useState<{scope:string;id:string;name:string}|null>(null);
  const selectedCustomer=customerSelection?.scope===scopeKey?customerSelection:null;
  const clearRegisterSelection=useCallback(()=>{setVehicleSelection(null);setCustomerSelection(null);},[]);
  const synchronizeRegisterPage=useCallback((page:DealerRegisterPage,criteria:DealerRegisterCriteria)=>{
    const completeRegister=criteria.query===''&&criteria.status==='all'&&criteria.cursor===null&&page.filteredCount===page.totalCount&&page.rows.length===page.totalCount;
    if(page.kind==='inventory')setVehicleSelection(current=>{if(!current||current.scope!==scopeKey)return current;const item=page.rows.find(row=>row.id===current.item.id);return item?{scope:scopeKey,item}:completeRegister?null:current;});
    if(page.kind==='customers')setCustomerSelection(current=>{if(!current||current.scope!==scopeKey)return current;const customer=page.rows.find(row=>row.id===current.id);return customer?{scope:scopeKey,id:customer.id,name:customer.name}:completeRegister?null:current;});
  },[scopeKey]);
  const closeMenu=(restoreFocus=false)=>{
    setMenuOpen(false);
    if(restoreFocus)menuToggleRef.current?.focus();
  };
  useEffect(()=>{
    const media=window.matchMedia('(max-width: 760px)');
    const syncMenu=()=>{setMobileMenu(media.matches);if(!media.matches)setMenuOpen(false);};
    syncMenu();
    media.addEventListener('change',syncMenu);
    return ()=>media.removeEventListener('change',syncMenu);
  },[]);
  useEffect(()=>{
    if(menuWasOpen.current&&!menuOpen&&mobileMenu)menuToggleRef.current?.focus();
    menuWasOpen.current=menuOpen;
  },[menuOpen,mobileMenu]);
  useEffect(()=>{
    if(!menuOpen||!mobileMenu)return;
    const firstLink=sidebarRef.current?.querySelector<HTMLAnchorElement>('a[aria-current="page"]')??sidebarRef.current?.querySelector<HTMLAnchorElement>('a');
    firstLink?.focus();
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){
        event.preventDefault();
        setMenuOpen(false);
        menuToggleRef.current?.focus();
        return;
      }
      if(event.key!=='Tab')return;
      const controls=Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')??[]);
      const first=controls[0],last=controls.at(-1);
      if(!first||!last)return;
      if(event.shiftKey&&(document.activeElement===first||!sidebarRef.current?.contains(document.activeElement))){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!sidebarRef.current?.contains(document.activeElement))){event.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',onKeyDown);
    return ()=>{document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',onKeyDown);};
  },[menuOpen,mobileMenu]);
  useEffect(() => { setMenuOpen(false);setCaseSelection(null);setDialogSelection(null);setVehicleSelection(null);setCustomerSelection(null); }, [scopeKey,section]);
  useEffect(()=>{
    if(section!=='dashboard'||dealBusyRef.current)return;
    setVehicleSelection(current=>{if(!current||current.scope!==scopeKey)return current;const item=snapshot.inventory.find(row=>row.id===current.item.id);return item?{scope:scopeKey,item}:null;});
  },[scopeKey,section,snapshot,dealBusy]);
  const route=(id:string)=>demo ? `/demo?section=${id}` : `/${id}`;
  const canEdit=!demo && ['owner','admin','sales'].includes(snapshot.membership?.role??'');
  const canFinance=!demo && ['owner','admin','sales','finance'].includes(snapshot.membership?.role??'');
  const canReadFinancials=canReadInternalFinance(snapshot.membership?.role??'');
  const canWriteFinancials=!demo&&canWriteInternalFinance(snapshot.membership?.role??'');
  const canIntake=!demo&&canManageStockIntake(snapshot.membership?.role??'');
  const canCreate=section==='inventory'?canIntake:section==='finance'?canFinance:canEdit;
  function openCustomer(customer:{id:string;name:string}) {if(!dealBusyRef.current&&snapshot.organization)setCustomerSelection({...customer,scope:scopeKey});}
  const dashboardSnapshot=dashboardView.scope===scopeKey?dashboardView.snapshot:snapshot;
  const totals=demo?demoDashboardTotals(snapshot):dashboardSnapshot.dashboardTotals?.companyId===snapshot.organization?.id?dashboardSnapshot.dashboardTotals:undefined;
  const activeDeals=dashboardSnapshot.deals.filter(d=>!d.archived&&!['closed','delivered','cancelled','completed'].includes(d.status));
  // The latest four are only a preview. A pending signature can be further down the register.
  const dealReadFailed=!!dashboardSnapshot.contractProgressError;
  const dashboardPending=dealReadFailed?dashboardView.failures<3:
    dashboardSnapshot.dealsNeedRefresh??(Number(totals?.activeDealCount)>4||activeDeals.some(deal=>deal.contractProgress?.status==='pending'));
  const dealCounts=dealReadFailed?undefined:totals;
  const dashboardCompany=snapshot.organization?.id, dashboardActor=snapshot.user.id, dashboardRole=snapshot.membership?.role;
  const refreshDashboardDealRows=useCallback(()=>{
    if(!dashboardCompany||dealBusyRef.current||dashboardHolding.current)return;
    const currentServerSnapshot=dashboardServerSnapshot.current;
    const readEpoch=++dashboardReadEpoch.current;
    startDashboardRefresh(async()=>{
      try{
        const result=await loadDashboardDeals(dashboardCompany);
        if(dealScopeRef.current!==scopeKey||dealBusyRef.current||dashboardReadEpoch.current!==readEpoch||dashboardServerSnapshot.current!==currentServerSnapshot)return;
        if(result&&(result.companyId!==dashboardCompany||result.actorId!==dashboardActor||result.role!==dashboardRole)){
          setWorkspaceDenied({scope:scopeKey,message:'Företaget eller behörigheten har ändrats. Läs in sidan igen.'});
          return;
        }
        const checkedAt=result?new Date().toISOString():undefined;
        setDashboardView(current=>current.scope!==scopeKey?current:{...current,failures:result?0:current.failures+1,snapshot:{
          ...current.snapshot,dealsNeedRefresh:result?.needsRefresh,dealsCheckedAt:checkedAt??current.snapshot.dealsCheckedAt,deals:result?.rows??[],contractProgressError:result?undefined:'Pågående affärer kunde inte hämtas. Försök igen.',
          dashboardTotals:result&&current.snapshot.dashboardTotals?{...current.snapshot.dashboardTotals,
            activeDealCount:result.activeDealCount,reservedDealCount:result.reservedDealCount}:current.snapshot.dashboardTotals
        }});
      }catch{
        if(dealScopeRef.current===scopeKey&&!dealBusyRef.current&&dashboardReadEpoch.current===readEpoch&&dashboardServerSnapshot.current===currentServerSnapshot)setDashboardView(current=>current.scope!==scopeKey?current:{
          ...current,failures:current.failures+1,snapshot:{...current.snapshot,deals:[],contractProgressError:'Pågående affärer kunde inte hämtas. Försök igen.'}
        });
      }
    });
  },[dashboardCompany,dashboardActor,dashboardRole,scopeKey]);
  useEffect(()=>{
    if(section!=='dashboard'||demo||dealBusy||dashboardRefreshing||(!dashboardPending&&!dealReadFailed))return;
    let active=true;
    const refresh=()=>{if(!active||document.visibilityState==='hidden'||dealBusyRef.current||Date.now()-dashboardRefreshAt.current<1000)return;dashboardRefreshAt.current=Date.now();refreshDashboardDealRows();};
    // After three failed reads stop polling but still react to a real reconnection.
    const timer=dashboardPending?window.setInterval(refresh,15000):undefined;
    window.addEventListener('online',refresh);
    if(dashboardPending){
      window.addEventListener('focus',refresh);
      document.addEventListener('visibilitychange',refresh);
    }
    return()=>{
      active=false;
      window.clearInterval(timer);
      window.removeEventListener('online',refresh);
      window.removeEventListener('focus',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[section,scopeKey,demo,dealBusy,dashboardRefreshing,dashboardPending,dealReadFailed,refreshDashboardDealRows]);
  const createLabel=section==='inventory'?'Lägg till bil':section==='customers'?'Lägg till kund':section==='deals'?'Skapa affär':section==='finance'?'Anmäl finansbehov':null;
  function openCreate() { setDialog(section==='inventory'?'vehicle':section==='customers'?'customer':section==='deals'?'deal':'finance'); }
  if(workspaceDenied?.scope===scopeKey)return <main className="workspace-main"><p role="alert">{workspaceDenied.message}</p><button type="button" className="button button-outline" onClick={()=>window.location.reload()}>Läs in behörigheten igen</button></main>;
  return <div className="workspace" onClickCapture={event=>{const anchor=(event.target as HTMLElement).closest?.('a');if(dealBusyRef.current&&anchor&&!anchor.getAttribute('href')?.startsWith('#')&&!anchor.getAttribute('href')?.startsWith('mailto:'))event.preventDefault();}}><a className="skip-link" href="#workspace-main">Till innehållet</a>{menuOpen?<button className="sidebar-overlay" tabIndex={-1} aria-hidden="true" aria-label="Stäng menyn" onClick={()=>closeMenu(true)}/>:null}
    <aside ref={sidebarRef} id="dealer-navigation" role={mobileMenu&&menuOpen?'dialog':undefined} aria-modal={mobileMenu&&menuOpen?true:undefined} aria-label={mobileMenu&&menuOpen?'Navigationsmeny':undefined} className={`workspace-sidebar${menuOpen?' sidebar-open':''}`} inert={mobileMenu&&!menuOpen} aria-hidden={mobileMenu&&!menuOpen?true:undefined} onClick={event=>{if(event.target instanceof Element&&event.target.closest('a'))closeMenu(true);}}><Brand light href={demo?'/demo':'/dashboard'}/>{mobileMenu&&menuOpen?<button type="button" className="icon-button" style={{position:'absolute',right:16,top:26,color:'inherit'}} aria-label="Stäng navigationsmenyn" onClick={()=>closeMenu(true)}><X size={22}/></button>:null}<div className="sidebar-workspace-label">HANDLARENS ARBETSYTA</div><nav aria-label="Arbetsytans meny">{navigation.map(item=><Link key={item.id} href={route(item.id)} className={section===item.id?'nav-item is-active':'nav-item'} aria-current={section===item.id?'page':undefined}><item.icon size={19} strokeWidth={1.6}/><span>{item.label}</span>{section===item.id?<span className="nav-active-dot"/>:null}</Link>)}</nav><div className="sidebar-bottom">{!demo?<Link href="/invitations" className="nav-item"><Users size={19} strokeWidth={1.6}/>Mina inbjudningar</Link>:null}{!demo&&canManagePlatform?<Link href="/admin" className="nav-item"><ShieldCheck size={19} strokeWidth={1.6}/>Superadmin</Link>:null}<Link href={route('settings')} className={section==='settings'?'nav-item is-active':'nav-item'} aria-current={section==='settings'?'page':undefined}><Settings size={19} strokeWidth={1.6}/>Företag & inställningar</Link><a href="mailto:info@trafexa.com" className="nav-item"><CircleHelp size={19} strokeWidth={1.6}/>Kontakta Trafexa</a><div className="sidebar-pilot"><span className="status-dot"/>Trafexa Dealer<span>Byggd för din bilaffär.</span></div></div></aside>
    <div className="workspace-body" inert={menuOpen&&mobileMenu}><header className="workspace-topbar"><div className="topbar-left"><button ref={menuToggleRef} className="icon-button mobile-menu-button" aria-label={menuOpen?'Stäng menyn':'Öppna menyn'} aria-expanded={menuOpen} aria-controls="dealer-navigation" onClick={()=>setMenuOpen(open=>!open)}><Menu size={22}/></button><span className="topbar-breadcrumb">Arbetsyta <ChevronRight size={13}/> <strong>{titles[section][0]==='Din arbetsdag, samlad.'?'Översikt':titles[section][0]}</strong></span></div><Link href={`${route('settings')}#settings-account`} className="company-switch" aria-label={snapshot.organization?`Företagsinställningar för ${snapshot.organization.name}. Byt företag.`:'Välj företag'} style={{minWidth:0,maxWidth:'50%'}}><Building2 size={16}/><span style={{minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={snapshot.organization?.name}>{snapshot.organization?.name??'Välj företag'}</span><span className="account-avatar">{(snapshot.user.email||'T').slice(0,2).toUpperCase()}</span></Link></header>
    {demo?<div className="demo-banner"><span><ShieldCheck size={17}/><strong>Demonstration i läsläge.</strong> Alla uppgifter är fiktiva. Inga ansökningar eller ändringar skickas.</span><Link href={demoContactUrl}>Prata med Trafexa <ArrowUpRight size={15}/></Link></div>:null}
    <main id="workspace-main" className="workspace-main"><div className="workspace-heading"><div style={{minWidth:0,overflowWrap:'anywhere'}}><p className="eyebrow">{snapshot.organization?.name??'Trafexa'}</p><h1>{titles[section][0]}</h1><p>{titles[section][1]}</p></div>{createLabel?<button className="button button-green" onClick={openCreate} disabled={!canCreate||dealBusy} title={!canCreate?(demo?'Demonstrationen är i läsläge.':'Din roll har inte behörighet att skapa poster.'):undefined}><Plus size={17}/>{createLabel}</button>:<span className="workspace-version">{demo?'EXEMPELDATA':'TRAFEXA DEALER'}</span>}</div>
      {notice?<div className={`notice ${notice.type}`} role={notice.type==='error'?'alert':'status'}>{notice.message}</div>:null}
      {section==='dashboard'?<>{!demo&&!totals&&<p role="alert">{snapshot.dashboardTotalsError??'Företagets totalsiffror kunde inte verifieras. Läs in sidan igen.'}</p>}<div className="stats-grid"><Metric label="Bilar i lager" value={countLabel(totals?.activeStockCount)} note={`${countLabel(totals?.availableStockCount)} tillgängliga`} icon={<CarFront size={19}/>}/><>{canReadFinancials?<Metric label="Inköpsvärde, lager" value={totals&&totals.purchaseValueOre!==null?formatOre(totals.purchaseValueOre):'—'} note="Registrerade inköpspriser" icon={<ArrowDownLeft size={19}/>}/>:<Metric label="Tillgängliga bilar" value={countLabel(totals?.availableStockCount)} note="Redo för en affär" icon={<CarFront size={19}/>}/>}</><Metric label="Pågående affärer" value={countLabel(dealCounts?.activeDealCount)} note={dealReadFailed?'Antal ej verifierat':`${countLabel(dealCounts?.reservedDealCount)} ${dealCounts?.reservedDealCount==='1'?'reservation':'reservationer'}`} icon={<ClipboardList size={19}/>}/><Metric label="Kunder" value={countLabel(totals?.customerCount)} note="I företagets kundregister" icon={<Users size={19}/>}/></div><div className="dashboard-columns"><section className="surface"><PanelHeading title="Senaste bilarna" aside={<Link href={route('inventory')}>Visa lagret <ArrowRight size={15}/></Link>}/>{snapshot.inventory.length?<InventoryTable items={snapshot.inventory.slice(0,5)} onSelect={setSelectedVehicle}/>:<EmptyState icon={<CarFront/>} title="Ditt lager börjar här." text="Lägg till den första bilen med inköpspris, försäljningspris och momsmodell." action={canIntake?<button className="button button-outline" onClick={()=>setDialog('vehicle')}><Plus size={16}/>Lägg till bil</button>:null}/>}</section><DealerGettingStarted snapshot={snapshot} demo={demo}/></div><section className="surface activity-panel"><PanelHeading title="Pågående affärer" aside={<Link href={route('deals')}>Alla affärer <ArrowRight size={15}/></Link>}/>{dashboardSnapshot.dealsCheckedAt&&<p className="small muted">Affärer senast verifierade <time dateTime={dashboardSnapshot.dealsCheckedAt}>{dealCreatedAt(dashboardSnapshot.dealsCheckedAt)}</time> (svensk tid)</p>}{dashboardSnapshot.contractProgressError?<div className="quiet-empty"><p role="alert">{dashboardSnapshot.contractProgressError}</p><button type="button" className="button button-outline" disabled={dealBusy||dashboardRefreshing} onClick={refreshDashboardDealRows}>Uppdatera avtalsstatus</button></div>:activeDeals.length?<DealsTable onStatusChanged={refreshDealStatus} onBusyChange={reportDealBusy} items={activeDeals.slice(0,4)} snapshot={dashboardSnapshot} canEdit={canEdit} demo={demo}/>:<div className="quiet-empty">Inga pågående affärer ännu. En affär skapas från en kund och en bil i lagret.</div>}</section></>:null}
      {(section==='dashboard'||section==='customers')&&snapshot.organization?<CompanyFollowups refreshToken={contactRevision} key={`${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership?.role??''}:${section}`} companyId={snapshot.organization.id} userId={snapshot.user.id} canEdit={canEdit} demo={demo} onSelectCustomer={openCustomer}/>:null}
      {section==='advertising'&&snapshot.organization?<AdvertisingWorkspace onBusyChange={reportAdvertisingBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership?.role??''}`} companyId={snapshot.organization.id} role={snapshot.membership?.role??'viewer'} userId={snapshot.user.id} demo={demo}/>:null}
      {section==='inventory'?<>{canManageStockIntake(snapshot.membership?.role??'')?<StockImport userId={snapshot.user.id} onCompleted={refreshInventory} onBusyChange={reportImportBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={scopeKey} canImport={canIntake} demo={demo} companyId={snapshot.organization?.id} existingRegistrations={snapshot.inventory.map(item=>item.vehicles.registration_number)}/>:null}<DealerRegisters refreshToken={inventoryRevision} blocked={dealBusy} kind="inventory" companyId={snapshot.organization?.id??''} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo} snapshot={snapshot} onCriteriaChange={clearRegisterSelection} onPage={synchronizeRegisterPage} renderRows={page=>page.kind==='inventory'?<InventoryTable items={page.rows} onSelect={setSelectedVehicle}/>:null}/><p className="small muted">Totalpriser inklusive eventuell moms.</p></>:null}
      {section==='customers'?<><DealerRegisters blocked={dealBusy} refreshToken={contactRevision} kind="customers" companyId={snapshot.organization?.id??''} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo} snapshot={snapshot} onCriteriaChange={clearRegisterSelection} onPage={synchronizeRegisterPage} renderRows={page=>page.kind==='customers'?<CustomersTable items={page.rows} onSelect={openCustomer}/>:null}/><CustomerLeads userId={snapshot.user.id} key={scopeKey} companyId={snapshot.organization?.id??''} canEdit={canEdit} demo={demo}/></>:null}
      {section==='deals'?<><DealerRegisters refreshToken={dealRevision} blocked={dealBusy} kind="deals" companyId={snapshot.organization?.id??''} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo} snapshot={snapshot} onCriteriaChange={clearRegisterSelection} renderRows={page=>page.kind==='deals'?<DealsTable onStatusChanged={refreshDealStatus} onBusyChange={reportDealBusy} items={page.rows} snapshot={snapshot} canEdit={canEdit} demo={demo}/>:null}/><div className="inline-note"><ShieldCheck size={19}/><p>En reservation håller bilen för en affär. Kreditbeslut, betalning och leverans är separata steg som ska bekräftas innan bilen lämnas ut.</p></div></>:null}
      {section==='finance'?<><div className="finance-intro-panel"><div><span className="eyebrow">Partneranslutning</span><h2>Finansiering börjar med rätt anslutning.</h2><p>Registrera ditt finansbehov till Trafexa. En intresseanmälan är inte en kreditansökan och skickas inte automatiskt till en bank.</p></div><span className="badge badge-amber">{snapshot.dealer_approvals.some(a=>a.status==='approved')?'Se produktgodkännanden':'Ingen aktiv finansanslutning'}</span></div><div className="finance-kind-grid"><div className="finance-kind"><Banknote size={23}/><h3>Köpfinansiering</h3><p>Finansiering för kunden i en bilaffär. Kräver godkänd handlare, produkt och partnerprocess.</p></div><div className="finance-kind"><CarFront size={23}/><h3>Lagerfinansiering</h3><p>Finansiering av bilar i ditt lager. Kreditlimit och lösen följer partnerns villkor.</p></div></div><FinanceHistory caseId={caseSelection?.scope===scopeKey?caseSelection.id:null} onShowAll={()=>setCaseSelection(null)} key={scopeKey} companyId={snapshot.organization?.id??''} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo} items={snapshot.finance_applications} disabled={dealBusy}/></>:null}
      {section==='network'&&snapshot.organization?<DealerNetwork key={scopeKey} companyId={snapshot.organization.id} actorUserId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo}/>:null}
      {section==='documents'&&snapshot.organization?<DealerDocumentHub key={scopeKey} companyId={snapshot.organization.id} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo}/>:null}
      {section==='settings'?<>
        <section className="surface" aria-label="Hitta rätt inställning" style={{padding:22,marginBottom:24}}><h2 style={{fontSize:16,marginBottom:12}}>Hitta rätt inställning</h2><nav aria-label="Inställningsområden" style={{display:'flex',flexWrap:'wrap',gap:'12px 24px'}}><a className="text-link" href="#settings-account">Företag & konto</a>{snapshot.organization&&['owner','admin'].includes(snapshot.membership?.role??'')?<><a className="text-link" href="#settings-store">Butik & offentlig synlighet</a><a className="text-link" href="#settings-branches">Filialer</a>{!demo?<a className="text-link" href="#settings-team">Personal & ägarroll</a>:null}</>:null}{snapshot.organization&&['owner','admin','finance'].includes(snapshot.membership?.role??'')?<a className="text-link" href="#settings-contracts">Avtalsmallar</a>:null}</nav></section>
        <div inert={dealBusy} id="settings-account" className="settings-grid" style={{scrollMarginTop:24,overflowWrap:'anywhere'}} tabIndex={-1}><section className="surface"><PanelHeading title="Ditt företag"/><dl className="detail-list"><div><dt>Företagsnamn</dt><dd>{snapshot.organization?.name??'—'}</dd></div><div><dt>Organisationsnummer</dt><dd>{snapshot.organization?.organisation_number??'—'}</dd></div><div><dt>Din roll</dt><dd>{label(snapshot.membership?.role??'viewer')}</dd></div><div><dt>Inloggad som</dt><dd>{snapshot.user.email}</dd></div></dl><div className="settings-note">Företagets ägare och administratörer hanterar personalens åtkomst. Butiksuppgifter och offentlig synlighet hanteras nedan. Kontakta Trafexa för hjälp med företagets juridiska uppgifter.</div>{!demo?<a className="text-link settings-link" href="/onboarding">Anslut ett annat företag <ArrowUpRight size={16}/></a>:null}</section><section className="surface"><PanelHeading title="Anslutningar"/><div className="integration-row"><span><ShieldCheck size={18}/>Finanspartners</span><span className="badge">{snapshot.dealer_approvals.filter(a=>a.status==='approved').length} produktgodkännanden</span></div><div className="integration-row"><span><FileText size={18}/>Dokumentsignering</span><span className="badge badge-green">Inbyggd</span></div><div className="integration-row"><span><Building2 size={18}/>Bokföring</span><Status value="unconfigured"/></div><div className="integration-row"><span><CarFront size={18}/>Fordonsdata</span><Status value="unconfigured"/></div><div className="settings-note">Signering finns i Affärer. Externa anslutningar blir aktiva när avtal, behörighet och teknisk integration har verifierats.</div></section><section className="surface"><PanelHeading title="Dina företagsmedlemskap"/>{snapshot.memberships.map(membership=><div className="membership-row" key={membership.company_id}><div><strong>{membership.companies.name}</strong><span>{label(membership.role)} · {membership.companies.organisation_number}</span></div>{membership.company_id===snapshot.organization?.id?<span className="badge badge-green">Aktivt företag</span>:<form action={selectCompanyAction}><input type="hidden" name="company_id" value={membership.company_id}/><PendingButton small disabled={demo||dealBusy}>Byt företag</PendingButton></form>}</div>)}</section>{!demo?<section className="surface"><PanelHeading title="Kontosäkerhet"/><div className="account-actions"><Link className="text-link" href="/forgot-password">Återställ lösenord <ArrowUpRight size={15}/></Link><form action={signOutAction}><PendingButton small disabled={dealBusy}>Logga ut</PendingButton></form></div></section>:null}</div>
        {snapshot.organization&&['owner','admin'].includes(snapshot.membership?.role??'')?<><section id="settings-store" aria-label="Butik och offentlig synlighet" tabIndex={-1} style={{scrollMarginTop:24,marginTop:24}}><div inert={dealBusy&&!settingsBusy.has('store')}><CompanyStoreProfile onChanged={refreshStoreProfile} onBusyChange={reportStoreBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`store:${scopeKey}`} companyId={snapshot.organization.id} userId={snapshot.user.id} role={snapshot.membership?.role??''} demo={demo}/></div><div inert={dealBusy&&!settingsBusy.has('public-store')}><CompanyPublicStore refreshToken={storeRevision} onBusyChange={reportPublicStoreBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`public-store:${scopeKey}`} companyId={snapshot.organization.id} userId={snapshot.user.id} role={snapshot.membership?.role??''} demo={demo}/></div></section><section id="settings-branches" aria-label="Företagets filialregister" tabIndex={-1} style={{scrollMarginTop:24}}><div inert={dealBusy&&!settingsBusy.has('branches')}><CompanyBranches onBusyChange={reportBranchesBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`branches:${scopeKey}`} companyId={snapshot.organization.id} userId={snapshot.user.id} role={snapshot.membership?.role??''} demo={demo}/></div></section>{!demo?<section inert={dealBusy&&!settingsBusy.has('team')} id="settings-team" aria-label="Personal och ägarroll" tabIndex={-1} style={{scrollMarginTop:24}}><CompanyTeam onBusyChange={reportTeamBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership!.role}`} companyId={snapshot.organization.id} companyRole={snapshot.membership!.role as 'owner'|'admin'} userId={snapshot.user.id}/></section>:null}</>:null}
        {snapshot.organization?<section id="settings-contracts" aria-label="Företagets avtalsmallar" tabIndex={-1} style={{scrollMarginTop:24,marginTop:24}}><div inert={dealBusy&&!settingsBusy.has('native-templates')}><ContractTemplateWorkspace onBusyChange={reportNativeTemplatesBusy} key={`templates:${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership?.role}:${!!demo}`} companyId={snapshot.organization.id} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo}/></div>{!demo&&['owner','admin'].includes(snapshot.membership?.role??'')?<div inert={dealBusy&&!settingsBusy.has('pdf-templates')}><PdfTemplateWorkspace key={`pdf-templates:${scopeKey}`} companyId={snapshot.organization.id} userId={snapshot.user.id} onBusyChange={reportPdfTemplatesBusy} onAccessDenied={message=>{setWorkspaceDenied({scope:scopeKey,message});router.refresh();}}/></div>:null}</section>:null}
      </>:null}
    </main><footer className="workspace-footer"><span>Trafexa · För din bilaffär.</span><span>Behöver du hjälp? <a href="mailto:info@trafexa.com">Kontakta oss <ArrowUpRight size={12}/></a></span></footer></div>
    {dialog==='deal'?<NewDealDialog key={scopeKey} snapshot={snapshot} demo={demo} onClose={()=>setDialog(null)} onBusyChange={reportDealBusy} onStatusChanged={refreshDealStatus}/>:dialog?<Modal key={scopeKey+dialog} guardDraft busy={dealBusy} title={dialog==='vehicle'?'Lägg till bil':dialog==='customer'?'Lägg till kund':'Anmäl finansbehov'} onClose={()=>setDialog(null)}>{dialog==='vehicle'?<VehicleForm onBusyChange={reportVehicleFormBusy} companyId={snapshot.organization?.id??''}/>:dialog==='customer'?<CustomerCreateForm onBusyChange={reportDealBusy} onCompleted={refreshContacts} snapshot={snapshot} companyId={snapshot.organization?.id??''} demo={demo}/>:<FinanceRequestForm onOpenCase={id=>{setCaseSelection({scope:scopeKey,id});setDialog(null);}} onBusyChange={reportDealBusy} snapshot={snapshot} companyId={snapshot.organization?.id??''} demo={demo}/>}</Modal>:null}
    {selectedCustomer&&snapshot.organization?<Modal guardDraft title="Kundens kontaktlogg" busy={dealBusy} onClose={()=>{if(!dealBusyRef.current)setCustomerSelection(null);}}><CustomerProfile onBusyChange={reportCustomerProfileBusy} onSaved={refreshContacts} key={`profile:${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership?.role??''}:${selectedCustomer.id}`} companyId={snapshot.organization.id} customerId={selectedCustomer.id} userId={snapshot.user.id} canEdit={canEdit} demo={demo} onAccessDenied={()=>setCustomerSelection(null)}/><CustomerContactLog onBusyChange={reportDealBusy} onChanged={refreshContacts} key={`${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership?.role??''}:${selectedCustomer.id}`} companyId={snapshot.organization.id} customerId={selectedCustomer.id} userId={snapshot.user.id} canEdit={canEdit} demo={demo} onAccessDenied={()=>setCustomerSelection(null)}/></Modal>:null}
    {selectedVehicle?<Modal title={`${selectedVehicle.vehicles.make} ${selectedVehicle.vehicles.model}`} busy={dealBusy} onClose={()=>{if(!dealBusyRef.current)setSelectedVehicle(null);}}><div inert={dealBusy}><div className="vehicle-detail-heading"><span className="registration-plate">{selectedVehicle.vehicles.registration_number}</span><Status value={selectedVehicle.status}/></div><dl className="detail-list"><div><dt>Årsmodell</dt><dd>{selectedVehicle.vehicles.model_year}</dd></div><div><dt>Miltal</dt><dd>{number(selectedVehicle.vehicles.mileage_km/10)} mil</dd></div><div><dt>Drivmedel</dt><dd>{label(selectedVehicle.vehicles.fuel)||'—'}</dd></div><div><dt>Växellåda</dt><dd>{label(selectedVehicle.vehicles.gearbox)||'—'}</dd></div>{canReadFinancials?<div><dt>Inköpspris</dt><dd>{selectedVehicle.purchase_price_ore===null?'Inköpspriset kunde inte verifieras':money(selectedVehicle.purchase_price_ore)}</dd></div>:null}<div><dt>Totalpris inklusive eventuell moms</dt><dd>{money(selectedVehicle.asking_price_ore)}</dd></div><div><dt>Momsmodell</dt><dd>{label(selectedVehicle.vat_scheme)}</dd></div><div><dt>Inköpsdatum</dt><dd>{day(selectedVehicle.acquired_on)}</dd></div></dl><p className="form-privacy">{canReadFinancials?'Registrerade priser. Inköpspris är ett internt underlag och visas inte i handlarnätverket.':'Försäljningspriset är totalpris inklusive eventuell moms.'}</p>{canEdit?<form action={updateVehiclePriceAction} key={selectedVehicle.asking_price_ore} className="price-edit-form"><PendingFormFields onBusyChange={reportVehicleFormBusy}><input type="hidden" name="expected_company_id" value={snapshot.organization?.id}/><input type="hidden" name="stock_item_id" value={selectedVehicle.id}/><input type="hidden" name="expected_asking_price_ore" value={selectedVehicle.asking_price_ore}/><label>Uppdatera totalpris, kr inklusive eventuell moms<input name="asking_price" type="number" min="0.01" step="0.01" required defaultValue={selectedVehicle.asking_price_ore/100}/></label><PendingButton small>Spara pris</PendingButton></PendingFormFields></form>:null}</div><div inert={dealBusy&&!photoBusy}>{snapshot.organization&&<VehiclePhotoGallery userId={snapshot.user.id} onBusyChange={reportPhotoBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`${scopeKey}:${selectedVehicle.id}`} companyId={snapshot.organization.id} stockId={selectedVehicle.id} canEdit={canEdit} demo={demo}/>}</div><div inert={dealBusy&&!purchaseBusy}>{snapshot.organization&&canReadFinancials&&<PurchaseCondition onBusyChange={reportPurchaseBusy} onAccessDenied={message=>setWorkspaceDenied({scope:scopeKey,message})} key={`purchase:${snapshot.organization.id}:${snapshot.user.id}:${snapshot.membership?.role}:${selectedVehicle.id}:${selectedVehicle.status}`} companyId={snapshot.organization.id} stockItemId={selectedVehicle.id} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} demo={demo}/>}</div><div inert={dealBusy&&!vehicleCostBusy}>{canReadFinancials?<VehicleCosts onBusyChange={reportVehicleCostBusy} key={`${scopeKey}:${selectedVehicle.id}`} item={selectedVehicle} demoCosts={snapshot.vehicle_costs.filter(cost=>cost.stock_item_id===selectedVehicle.id)} canEdit={canWriteFinancials} demo={demo} companyId={snapshot.organization?.id??''} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} revision={snapshot}/>:null}</div><div inert={dealBusy}><Link href={route('deals')} className="button button-green" onClick={()=>setSelectedVehicle(null)}>Till affärer <ArrowRight size={17}/></Link></div>{snapshot.organization&&['owner','admin','finance'].includes(snapshot.membership?.role??'')&&['available','sold'].includes(selectedVehicle.status)?<details inert={dealBusy&&!busySources.current.has('workspace')} className="compact-deal-legacy"><summary>Såld med pappersavtal</summary><PaperSaleForm companyId={snapshot.organization.id} userId={snapshot.user.id} role={snapshot.membership?.role??'viewer'} stockItemId={selectedVehicle.id} demo={demo} onBusyChange={reportDealBusy} onAccessDenied={()=>{setSelectedVehicle(null);router.refresh();}} onCompleted={()=>{setSelectedVehicle({...selectedVehicle,status:'sold'});router.refresh();}}/></details>:null}{selectedVehicle.status==='reserved'?<p className="muted">Registrera ett pappersavtal i bilens reserverade affär under Affärer.</p>:null}</Modal>:null}
  </div>;
}

function Metric({label:heading,value,note,icon}:{label:string;value:string;note:string;icon:ReactNode}) { return <div className="metric"><div><span>{heading}</span>{icon}</div><strong>{value}</strong><p>{note}</p></div>; }
function PanelHeading({title,aside}:{title:string;aside?:ReactNode}) { return <div className="panel-heading"><h2>{title}</h2>{aside}</div>; }
function SearchInput({value,onChange,placeholder}:{value:string;onChange:(value:string)=>void;placeholder:string}) { return <label className="search-field"><Search size={16}/><span className="sr-only">{placeholder}</span><input type="search" value={value} onChange={event=>onChange(event.target.value)} placeholder={placeholder}/></label>; }
function EmptyState({icon,title,text,action}:{icon:ReactNode;title:string;text:string;action?:ReactNode}) { return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{text}</p>{action}</div>; }
function InventoryTable({items,onSelect}:{items:InventoryItem[];onSelect:(item:InventoryItem)=>void}) { return <div className="table-scroll"><table className="data-table inventory-table"><thead><tr><th>Fordon</th><th>Reg.nr</th><th>Miltal</th><th>Pris</th><th>Status</th><th><span className="sr-only">Visa bil</span></th></tr></thead><tbody>{items.map(item=><tr key={item.id}><td><div className="vehicle-name"><span className="vehicle-thumbnail"><CarFront size={25} strokeWidth={1.4}/></span><div><button className="table-name-button" onClick={()=>onSelect(item)}>{item.vehicles.make} {item.vehicles.model}</button>{item.vehicles.dataIssue?<span className="cell-subtext notice error">{item.vehicles.dataIssue}</span>:null}<span className="cell-subtext">{item.vehicles.model_year} · {label(item.vehicles.fuel)||'Drivmedel ej angivet'}</span></div></div></td><td><span className="registration-small">{item.vehicles.registration_number}</span></td><td>{number(item.vehicles.mileage_km/10)} mil</td><td className="numeric"><strong>{money(item.asking_price_ore)}</strong><span className="cell-subtext">{label(item.vat_scheme)}</span></td><td><Status value={item.status}/></td><td><button className="icon-button" aria-label={`Visa ${item.vehicles.make} ${item.vehicles.model}`} onClick={()=>onSelect(item)}><ArrowUpRight size={17}/></button></td></tr>)}</tbody></table></div>; }
function CustomersTable({items,onSelect}:{items:WorkspaceSnapshot['customers'];onSelect:(customer:{id:string;name:string})=>void}) {
 return <div className="table-scroll"><table className="data-table"><thead><tr><th>Kund</th><th>Mejl</th><th>Telefon</th><th>Typ</th><th>Tillagd</th></tr></thead><tbody>{items.map(customer=><tr key={customer.id}><td><div className="customer-name"><span className="customer-avatar">{customer.name.slice(0,2).toUpperCase()}</span><button type="button" className="table-name-button" onClick={()=>onSelect({id:customer.id,name:customer.name})}>{customer.name}</button></div></td><td>{customer.email?<a href={`mailto:${customer.email}`}>{customer.email}</a>:'—'}</td><td>{customer.phone?<a href={`tel:${customer.phone}`}>{customer.phone}</a>:'—'}</td><td>{label(customer.kind)}</td><td className="muted">{day(customer.created_at)}</td></tr>)}</tbody></table></div>;
}
function DealsTable(props:{items:(WorkspaceSnapshot['deals'][number]|DealerRegisterDeal)[];snapshot:WorkspaceSnapshot;canEdit:boolean;demo?:boolean;onBusyChange?:(busy:boolean)=>void;onStatusChanged?:()=>void}) {
 return <ScopedDealsTable key={`${props.snapshot.organization?.id}:${props.snapshot.user.id}:${props.snapshot.membership?.role}:${!!props.demo}`} {...props}/>;
}
function ScopedDealsTable({items,snapshot,canEdit,demo=false,onBusyChange,onStatusChanged}:{items:(WorkspaceSnapshot['deals'][number]|DealerRegisterDeal)[];snapshot:WorkspaceSnapshot;canEdit:boolean;demo?:boolean;onBusyChange?:(busy:boolean)=>void;onStatusChanged?:()=>void}) {
 const router=useRouter(),heading=useRef<HTMLHeadingElement>(null),busyRef=useRef(false);
 const sourceBusy=useRef(new Set<string>()),archiveTrigger=useRef<HTMLButtonElement|null>(null);
 const [removedIds,setRemovedIds]=useState(new Map<string,'archive'|'restore'|'delete'>());
 useEffect(()=>{setRemovedIds(current=>new Map([...current].filter(([id])=>items.some(row=>row.id===id))));},[items]);
 const [showOffer,setShowOffer]=useState(false);
 const [archiveTarget,setArchiveTarget]=useState<{dealId:string;operation:'archive'|'restore'|'delete'}|null>(null),[selectedId,setSelectedId]=useState<string|null>(null),[tab,setTab]=useState<'contract'|'pdf'|'trade'|'paper'|'more'>('contract'),[busy,setBusy]=useState(false),[denied,setDenied]=useState('');
 const selected=items.find(item=>item.id===selectedId),companyId=snapshot.organization?.id,role=snapshot.membership?.role??'viewer';
 const refreshStatus=()=>{if(onStatusChanged)onStatusChanged();else router.refresh();};
 const reportBusy=useCallback((blocked:boolean)=>{busyRef.current=blocked;setBusy(blocked);onBusyChange?.(blocked);},[onBusyChange]);
 const reportSourceBusy=useCallback((source:string,value:boolean)=>{if(value)sourceBusy.current.add(source);else sourceBusy.current.delete(source);reportBusy(sourceBusy.current.size>0);},[reportBusy]);
 const reservationBusy=useCallback((value:boolean)=>reportSourceBusy('reservation',value),[reportSourceBusy]);
 const directBusy=useCallback((value:boolean)=>reportSourceBusy('direct',value),[reportSourceBusy]),pdfBusy=useCallback((value:boolean)=>reportSourceBusy('pdf',value),[reportSourceBusy]),paperBusy=useCallback((value:boolean)=>reportSourceBusy('paper',value),[reportSourceBusy]),tradeBusy=useCallback((value:boolean)=>reportSourceBusy('trade',value),[reportSourceBusy]),tradeUnderlayBusy=useCallback((value:boolean)=>reportSourceBusy('trade-underlay',value),[reportSourceBusy]),fulfilBusy=useCallback((value:boolean)=>reportSourceBusy('fulfil',value),[reportSourceBusy]),archiveBusy=useCallback((value:boolean)=>reportSourceBusy('archive',value),[reportSourceBusy]),cancelBusy=useCallback((value:boolean)=>reportSourceBusy('cancel',value),[reportSourceBusy]),offersBusy=useCallback((value:boolean)=>reportSourceBusy('offers',value),[reportSourceBusy]),contractsHistoryBusy=useCallback((value:boolean)=>reportSourceBusy('contracts-history',value),[reportSourceBusy]);
 const signingObservations=useRef(new Map<string,string>()),latestSigningScope=useRef({items,selectedId,onStatusChanged});latestSigningScope.current={items,selectedId,onStatusChanged};
 const signingChanged=useCallback((observation:SigningObservation)=>{
  const current=latestSigningScope.current;if(observation.dealId!==current.selectedId||!['draft','pending','completed','unavailable'].includes(observation.status)||!['native','uploaded_pdf'].includes(observation.kind))return;
  const row=current.items.find(item=>item.id===observation.dealId);if(!row)return;
  const key=`${observation.dealId}:${observation.kind}:${observation.signingId}`,signature=observation.status;
  if(signingObservations.current.get(key)===signature)return;signingObservations.current.set(key,signature);
  const known=row.contractProgress,expected=observation.status;
  if(known?.status==='completed'&&known.companySigned&&known.customerSigned&&expected!=='completed')return;
  if(known?.status===expected&&known.source===observation.kind)return;
  current.onStatusChanged?.();
 },[]);
 useEffect(()=>()=>onBusyChange?.(false),[onBusyChange]);
 useEffect(()=>{if(selectedId)heading.current?.focus();},[selectedId,tab]);
 function denyAccess(message:string){reportBusy(false);setSelectedId(null);setArchiveTarget(null);setDenied(message);}
 function open(id:string,next:typeof tab='contract'){if(busyRef.current)return;setArchiveTarget(null);setShowOffer(false);setSelectedId(id);setTab(next);}
 function archive(id:string,operation:'archive'|'restore'|'delete',button:HTMLButtonElement){archiveTrigger.current=button;if(busyRef.current)return;setArchiveTarget({dealId:id,operation});}
 if(denied)return <div className="quiet-empty"><p role="alert">{denied}</p><button type="button" className="button button-outline" onClick={()=>window.location.reload()}>Läs in behörigheten igen</button></div>;
 return <div className="compact-deals" aria-label="Affärslista">{items.filter(item=>{const op=removedIds.get(item.id);return !op||op!=='delete'&&('archived'in item&&item.archived===true)===(op==='archive');}).map(item=>{
  const customer='customer' in item?item.customer:snapshot.customers.find(c=>c.id===item.customer_id);
  const vehicle='stockItem' in item?item.stockItem:snapshot.inventory.find(c=>c.id===item.stock_item_id);
  const progress=item.contractProgress;
  const archived='archived'in item&&item.archived===true,seller=(item as {createdBy?:{id:string;name:string|null}}).createdBy;
  const expanded=selected?.id===item.id,editable=canEdit&&!archived&&['draft','reserved'].includes(item.status);
  const active=!archived&&['draft','reserved'].includes(item.status);
  const accounting=['owner','admin','finance'].includes(role);
  const sales=['owner','admin','sales'].includes(role);
  const signed=progress?.status==='completed';
  const signing=progress?.status==='pending';
  const signedNative=signed&&progress.source==='native';
  return <article className={`compact-deal${expanded?' is-open':''}`} key={item.id}>
   <div className="compact-deal-row"><div className="compact-deal-title"><strong>{customer?.name??'Kund'}</strong><span>{vehicle?`${vehicle.vehicles.make} ${vehicle.vehicles.model} · ${vehicle.vehicles.registration_number}`:'Bil i företagslagret'}</span><span className="cell-subtext">Skapad <time dateTime={item.created_at} title="Svensk tid (Europe/Stockholm)">{dealCreatedAt(item.created_at)}</time></span></div><strong className="compact-deal-price">{money(item.sale_price_ore)}</strong><DealStatus status={item.status} archived={archived} progress={progress}/><div className="compact-deal-actions compact-deal-primary-actions"><button type="button" className="button button-outline" aria-expanded={expanded} disabled={busy} onClick={()=>expanded?(setSelectedId(null),setTab('contract')):open(item.id)}>{expanded?'Stäng affär':'Öppna affär'}</button><button type="button" className="button button-outline" disabled={busy||archived} onClick={()=>open(item.id,'trade')}>Inbytesunderlag</button>{!demo&&companyId&&['owner','admin'].includes(role)?<><button type="button" className="button button-outline" disabled={busy} onClick={e=>archive(item.id,archived?'restore':'archive',e.currentTarget)}>{archived?'Återställ i listan':'Arkivera'}</button><button type="button" className="button button-outline" disabled={busy} onClick={e=>archive(item.id,'delete',e.currentTarget)}>Radera affär</button></>:null}</div></div>
   {archiveTarget?.dealId===item.id&&companyId?<div className="compact-deal-detail"><DealArchiveControl key={`${item.id}:${archiveTarget.operation}`} operation={archiveTarget.operation} archived={archived} companyId={companyId} userId={snapshot.user.id} role={role} dealId={item.id} demo={demo} onBusyChange={archiveBusy} onCancel={()=>{setArchiveTarget(null);queueMicrotask(()=>archiveTrigger.current?.focus());}} onAccessDenied={()=>denyAccess('Din behörighet till affären kunde inte verifieras.')} onCompleted={()=>{setRemovedIds(current=>new Map([...current,[item.id,archiveTarget.operation]]));setArchiveTarget(null);setSelectedId(null);if(onStatusChanged)onStatusChanged();else router.refresh();}}/></div>:null}
   {expanded&&companyId?<section className="compact-deal-detail" aria-label="Vald affär"><div className="compact-deal-detail-heading"><div><p className="eyebrow">Affär · Skapad {dealCreatedAt(item.created_at)}</p><h3 ref={heading} tabIndex={-1}>{customer?.name??'Kund'} · {money(item.sale_price_ore)}</h3><p className="small muted">Säljare (affärens skapare): <strong>{seller?.name??'Säljare saknas'}</strong></p></div><button type="button" className="text-link" disabled={busy} onClick={()=>setSelectedId(null)}>Stäng</button></div>
    {active&&<section aria-label="Nästa steg i affären" className="compact-deal-trade">
      <strong>{signedNative?'Kontrollera originalarkivet före betalning':signed?'Stäm av betalningen före leverans':signing?'Följ underskrifterna':sales?'Granska pris och tillgänglighet':accounting?'Kontrollera avtalsunderlaget':'Följ affärens status'}</strong>
      <p className="muted">Lagerstatus vid hämtning · {vehicle?label(vehicle.status):'Okänd'}. {item.status==='reserved'?'Kontrollera reservationens giltighet före kundbesked.':'En accepterad offert reserverar inte automatiskt bilen.'}</p>
      {signedNative&&<p>{['owner','admin'].includes(role)?'Öppna originalarkivet under Avtal och signering. Arkivera originalet om det saknas.':'Ägare eller administratör behöver kontrollera att det signerade originalet är arkiverat.'}</p>}
      {signed&&item.status==='draft'&&<p>Före leverans behöver en säljare, ägare eller administratör reservera bilen under Fler alternativ.</p>}
      {signed&&!accounting&&<p>Ekonom, administratör eller ägare tar över betalning och leverans.</p>}
      {signing&&progress.source==='uploaded_pdf'&&!['owner','admin'].includes(role)&&<p>Ägare eller administratör följer underskrifterna på uppladdad PDF.</p>}
      {!signing&&!signed&&role!=='viewer'&&<p className="small">Trafexas avtal kopplar underskrifterna till affären. En fristående PDF hanterar enbart signering. Ett pappersavtal registrerar en redan genomförd försäljning.</p>}
      <div className="compact-deal-actions">
        {sales&&!signed&&!signing&&<button type="button" className="button button-outline" disabled={busy} onClick={()=>{setShowOffer(true);setTab('more');}}>Granska offert och reservation</button>}
        {signing&&progress.source==='uploaded_pdf'&&['owner','admin'].includes(role)&&<button type="button" className="button button-outline" disabled={busy} onClick={()=>setTab('pdf')}>Följ PDF-signering</button>}
        {accounting&&(signed||role==='finance')&&tab!=='trade'&&<button type="button" className="button button-outline" disabled={busy} onClick={()=>{setShowOffer(false);setTab('more');}}>Till betalning och leverans</button>}
      </div>
    </section>}
    {!archived?<div className="compact-deal-tabs" aria-label="Affärens innehåll">{([['contract','Avtal och signering'],['pdf','Ladda upp PDF'],['trade','Inbytesunderlag'],['paper','Pappersavtal'],['more','Fler alternativ']] as const).map(([id,name])=><button type="button" key={id} aria-pressed={tab===id} disabled={busy||(id==='pdf'&&!['owner','admin'].includes(role))||(id==='paper'&&!['owner','admin','finance'].includes(role))} title={id==='pdf'&&!['owner','admin'].includes(role)?'PDF-signering hanteras av företagets ägare eller administratör.':undefined} onClick={()=>{if(!busyRef.current)setTab(id);}}>{name}</button>)}</div>:<p className="inline-note">Affären är arkiverad och visas i läsläge. Avtal och dokument finns kvar.</p>}
    {tab==='contract'||archived?<>{!archived&&['owner','admin','sales'].includes(role)?<DirectDealForm key={`direct:${item.id}`} snapshot={snapshot} companyId={companyId} dealId={item.id} demo={demo} onBusyChange={directBusy} onSigningStatusChange={signingChanged} onAccessDenied={denyAccess} onCompleted={refreshStatus}/>:<p className="muted">Affärens avtal och underskrifter hanteras av en behörig säljare, ägare eller administratör. Du kan läsa tillgängliga dokument nedan.</p>}<details className="compact-deal-legacy" open={archived||!['owner','admin','sales'].includes(role)}><summary>Avtalshistorik och dokument</summary><DealContracts onBusyChange={contractsHistoryBusy} onAccessDenied={denyAccess} companyId={companyId} userId={snapshot.user.id} role={role} dealId={item.id} demo={demo} readOnly={archived}/></details></>:null}
    {archived&&vehicle&&['owner','admin','finance'].includes(role)?<details className="compact-deal-legacy"><summary>Registrerat pappersavtal</summary><PaperSaleForm companyId={companyId} userId={snapshot.user.id} role={role} stockItemId={vehicle.id} dealId={item.id} demo={demo} readOnly onBusyChange={paperBusy} onAccessDenied={denyAccess}/></details>:null}
    {archived&&!demo&&['owner','admin'].includes(role)?<details className="compact-deal-legacy"><summary>Uppladdade PDF-avtal och underskrifter</summary><UploadedPdfSigning key={`archived-pdf:${item.id}`} companyId={companyId} userId={snapshot.user.id} dealId={item.id} readOnly onBusyChange={pdfBusy} onSigningStatusChange={signingChanged} onAccessDenied={denyAccess}/></details>:null}
    {tab==='pdf'&&!archived?demo?<p className="inline-note">PDF-signering visas i läsläge i demon. I en riktig affär kan en ägare eller administratör ladda upp och granska ett original före signering.</p>:<UploadedPdfSigning key={`pdf:${item.id}`} companyId={companyId} userId={snapshot.user.id} dealId={item.id} onBusyChange={pdfBusy} onSigningStatusChange={signingChanged} onAccessDenied={denyAccess}/>:null}
    {tab==='trade'&&!archived?<div className="compact-deal-trade"><p className="muted">Lägg först inbytesunderlaget i affären och välj det i avtalet innan kunden signerar. Registrera därefter det faktiska inbytesköpet och stäm av betalningarna före leverans.</p><div className="compact-deal-actions"><button type="button" className="button button-outline" disabled={busy} onClick={()=>{if(!busyRef.current)setTab('contract');}}>Till avtalet</button><button type="button" className="button button-outline" disabled={busy||!['owner','admin','finance'].includes(role)} onClick={()=>{if(!busyRef.current)setTab('more');}}>Betalning och leverans</button></div><DealTradeIns onBusyChange={tradeUnderlayBusy} onAccessDenied={denyAccess} companyId={companyId} dealId={item.id} canEdit={!demo&&editable} demo={demo}/>{['owner','admin','finance'].includes(role)?<DealTradeInPurchase companyId={companyId} userId={snapshot.user.id} role={role} dealId={item.id} demo={demo} onBusyChange={tradeBusy} onAccessDenied={denyAccess}/>:null}</div>:null}
    {tab==='paper'&&!archived&&vehicle&&['owner','admin','finance'].includes(role)?<PaperSaleForm companyId={companyId} userId={snapshot.user.id} role={role} stockItemId={vehicle.id} dealId={item.id} demo={demo} onBusyChange={paperBusy} onAccessDenied={denyAccess} onCompleted={refreshStatus}/>:null}
    {tab==='more'&&!archived?<div className="compact-deal-more"><details open={showOffer} onToggle={event=>setShowOffer(event.currentTarget.open)}><summary>Offert före avtal</summary><p className="muted">Valfritt när du vill låta kunden granska ett prisförslag innan avtalet skickas.</p><DealOffers onBusyChange={offersBusy} onAccessDenied={denyAccess} dealId={item.id} canCreate={editable} canArchive={!demo&&['owner','admin','finance'].includes(role)} companyId={companyId} userId={snapshot.user.id} role={role} demo={demo}/></details><details open><summary>Reservation och leverans</summary>{item.status==='draft'?<form action={reserveVehicleAction}><PendingFormFields onBusyChange={reservationBusy}><input type="hidden" name="expected_company_id" value={companyId}/><input type="hidden" name="deal_id" value={item.id}/><PendingButton disabled={!canEdit||demo}>Reservera bil</PendingButton></PendingFormFields></form>:item.status==='reserved'&&item.reservationId&&item.contractProgress?.status!=='completed'?<form action={releaseReservationAction}><PendingFormFields onBusyChange={reservationBusy}><input type="hidden" name="expected_company_id" value={companyId}/><input type="hidden" name="deal_id" value={item.id}/><input type="hidden" name="reservation_id" value={item.reservationId}/><PendingButton disabled={!canEdit||demo}>Släpp reservation</PendingButton></PendingFormFields></form>:null}{['owner','admin','finance'].includes(role)?<DealFulfilment companyId={companyId} userId={snapshot.user.id} role={role} dealId={item.id} demo={demo} onBusyChange={fulfilBusy} onAccessDenied={denyAccess} onDelivered={refreshStatus}/>:null}</details>{progress?.status==='completed'&&['draft','reserved'].includes(item.status)?<p className="inline-note">Avtalet är signerat. Kontakta Trafexa om affären behöver avslutas på annat sätt.</p>:['draft','reserved','cancelled'].includes(item.status)?<details><summary>Avbryt affären</summary><DealCancellation companyId={companyId} dealId={item.id} status={item.status as 'draft'|'reserved'|'cancelled'} canEdit={!demo&&canEdit} demo={demo} onBusyChange={cancelBusy} onCancelled={refreshStatus}/></details>:null}</div>:null}
   </section>:null}
  </article>;
 })}</div>;
}
function NewDealDialog({snapshot,demo,onClose,onBusyChange,onStatusChanged}:{snapshot:WorkspaceSnapshot;demo:boolean;onClose:()=>void;onBusyChange?:(busy:boolean)=>void;onStatusChanged?:()=>void}) {
 const router=useRouter(),[busy,setBusy]=useState(false);
 const report=useCallback((value:boolean)=>{setBusy(value);onBusyChange?.(value);},[onBusyChange]);
 useEffect(()=>()=>onBusyChange?.(false),[onBusyChange]);
 return <Modal title="Skapa affär" busy={busy} onClose={()=>{router.refresh();onClose();}}><DirectDealForm snapshot={snapshot} companyId={snapshot.organization?.id??''} demo={demo} onBusyChange={report} onAccessDenied={()=>{router.refresh();onClose();}} onPrepared={()=>onStatusChanged?onStatusChanged():router.refresh()} onCompleted={()=>onStatusChanged?onStatusChanged():router.refresh()} onSigningStatusChange={()=>onStatusChanged?onStatusChanged():router.refresh()}/></Modal>;
}
function Modal({title,onClose,children,busy=false,guardDraft=false}:{guardDraft?:boolean;title:string;onClose:()=>void;children:ReactNode;busy?:boolean}) {
 const baseline=useRef(new Map<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement,string>());
 const headingId=useId(),ref=useRef<HTMLDialogElement>(null),opener=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  const dialog=ref.current,active=document.activeElement;
  if(active instanceof HTMLElement&&!dialog?.contains(active))opener.current=active;
  if(dialog&&!dialog.open)dialog.showModal();
  if(dialog&&guardDraft){
   for(const field of dialog.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('input,select,textarea'))baseline.current.set(field,fieldValue(field));
  }
  return()=>{if(opener.current?.isConnected)opener.current.focus({preventScroll:true});};
 },[]);
 function fieldValue(field:HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement){
  return field instanceof HTMLInputElement&&['checkbox','radio'].includes(field.type)?String(field.checked):field.value;
 }
 function changed(){
  if(!guardDraft||!ref.current)return false;
  if(ref.current.querySelector('[data-unsaved="true"]'))return true;
  return Array.from(baseline.current).some(([field,original])=>
   ref.current?.contains(field)&&!field.form?.querySelector('[data-saved="true"]')&&fieldValue(field)!==original
  );
 }
 function remember(target:EventTarget){
  if(guardDraft&&(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement||target instanceof HTMLSelectElement)&&!baseline.current.has(target)){
   baseline.current.set(target,fieldValue(target));
  }
 }
 function allowDiscard(){return !busy&&(!changed()||window.confirm('Du har osparade ändringar. Vill du kasta dem och stänga?'));}
 useEffect(()=>{
  if(!guardDraft)return;
  function unload(event:BeforeUnloadEvent){if(busy||changed()){event.preventDefault();event.returnValue='';}}
  function navigate(event:Event){
   const navigation=event as Event&{destination?:{sameDocument:boolean}};
   if(navigation.destination?.sameDocument&&event.cancelable&&!allowDiscard())event.preventDefault();
  }
  window.addEventListener('beforeunload',unload);
  const navigation=(window as Window&{navigation?:EventTarget}).navigation;
  navigation?.addEventListener('navigate',navigate);
  return()=>{window.removeEventListener('beforeunload',unload);navigation?.removeEventListener('navigate',navigate);};
 },[busy,guardDraft]);
 function close(){if(allowDiscard())ref.current?.close();}
 return <dialog ref={ref} aria-labelledby={headingId} className="workspace-dialog" onFocusCapture={event=>remember(event.target)} onCancel={event=>{event.preventDefault();close();}} onClose={onClose} onClick={event=>{if(event.target===ref.current)close();}}><div className="dialog-heading"><h2 id={headingId}>{title}</h2><button type="button" className="icon-button" onClick={close} disabled={busy} aria-label="Stäng"><X size={22}/></button></div><div className="dialog-content">{children}</div></dialog>;
}
function PendingFormFields({children,onBusyChange}:{children:ReactNode;onBusyChange:(busy:boolean)=>void}) {
 const {pending}=useFormStatus();
 useEffect(()=>{onBusyChange(pending);},[pending,onBusyChange]);
 useEffect(()=>()=>onBusyChange(false),[onBusyChange]);
 return <fieldset disabled={pending} style={{border:0,padding:0,margin:0,minWidth:0,display:'contents'}}>{children}</fieldset>;
}
function PendingButton({children,disabled=false,small=false}:{children:ReactNode;disabled?:boolean;small?:boolean}) { const {pending}=useFormStatus();return <button type="submit" disabled={pending||disabled} className={small?'button button-outline button-small':'button button-green'}>{pending?'Sparar…':children}</button>; }
function VehicleCosts({item,demoCosts,canEdit,demo,companyId,userId,role,revision,onBusyChange}:{item:InventoryItem;demoCosts:VehicleCost[];canEdit:boolean;demo:boolean;companyId:string;userId:string;role:string;revision:WorkspaceSnapshot;onBusyChange:(busy:boolean)=>void}) {
 const [reload,setReload]=useState(0),[costBusy,setCostBusy]=useState(false),[calculationBusy,setCalculationBusy]=useState(false);
 const childSources=useRef(new Set<string>()),held=costBusy||calculationBusy;
 const reportChild=useCallback((source:string,value:boolean)=>{if(value)childSources.current.add(source);else childSources.current.delete(source);onBusyChange(childSources.current.size>0);},[onBusyChange]);
 const reportCostBusy=useCallback((value:boolean)=>{setCostBusy(value);reportChild('cost',value);},[reportChild]);
 const reportCalculationBusy=useCallback((value:boolean)=>{setCalculationBusy(value);reportChild('calculation',value);},[reportChild]);
 const [writeDenied,setWriteDenied]=useState(false);
 const [read,setRead]=useState<{key:string;costs:VehicleCost[]|null;error:string;loading:boolean}|null>(null);
 const [,startRead]=useTransition();
 const sequence=useRef(0);
 const key=JSON.stringify([companyId,userId,role,item.id]);
 const current=read?.key===key?read:null;
 const costs=writeDenied?null:demo?demoCosts:current&&!current.loading&&!current.error?current.costs:null;
 const loading=!demo&&!writeDenied&&(!current||current.loading);
 const error=writeDenied?'Din behörighet till bilens kostnader kunde inte verifieras. Läs in sidan igen.':demo?'':current?.error??'';
 const hasLoadedCosts=!writeDenied&&(demo||Boolean(current?.costs));
 function denyCosts(){sequence.current++;setWriteDenied(true);setRead({key,costs:null,error:'Din behörighet till bilens kostnader kunde inte verifieras. Läs in sidan igen.',loading:false});}
 useEffect(()=>{
  if(demo||writeDenied||held)return;
  const token=++sequence.current;let cancelled=false;
  setRead(previous=>({key,costs:previous?.key===key?previous.costs:null,error:'',loading:true}));
  startRead(async()=>{
   try {
    const result=await loadVehicleCosts({stockItemId:item.id,expectedCompanyId:companyId});
    if(cancelled||token!==sequence.current)return;
    if(!result.ok){setRead(previous=>({key,costs:previous?.key===key?previous.costs:null,error:result.error,loading:false}));return;}
    if(result.companyId.toLowerCase()!==companyId.toLowerCase()||result.actorId.toLowerCase()!==userId.toLowerCase()||result.role!==role||result.stockItemId!==item.id){setRead(previous=>({key,costs:previous?.key===key?previous.costs:null,error:'Företaget eller behörigheten har ändrats. Läs in sidan igen.',loading:false}));return;}
    setRead({key,costs:result.costs,error:'',loading:false});
   } catch {if(!cancelled&&token===sequence.current)setRead(previous=>({key,costs:previous?.key===key?previous.costs:null,error:'Bilens kostnader kunde inte hämtas. Försök igen.',loading:false}));}
  });
  return ()=>{cancelled=true;sequence.current++;};
 },[key,reload,item.id,companyId,userId,role,revision,demo,writeDenied,held]);
 const orderedCosts=costs?[...costs].sort((a,b)=>b.incurred_on.localeCompare(a.incurred_on)||b.created_at.localeCompare(a.created_at)):null;
 const labels:Record<VehicleCost['category'],string>={repair:'Reparation / rekond',transport:'Transport',inspection:'Besiktning',finance:'Finanskostnad',other:'Övrigt'};
 const amount=money;
 return <section className="surface" style={{marginTop:24,marginBottom:24}} aria-label="Bilens kostnader och kalkyl">
  <PanelHeading title="Kostnader & kalkyl" aside={demo?<span className="badge">Fiktiva kostnader</span>:undefined}/>
  <p className="settings-note">Kostnadsunderlagen listas här. Den verifierade kalkylen nedan hämtar aktuella belopp och momsunderlag för bilen.</p>
  {loading?<p role="status" className="quiet-empty">Hämtar bilens kostnader…</p>:null}
  {error?<div className="quiet-empty"><p role="alert">{error}</p>{!writeDenied?<button type="button" className="button button-outline button-small" onClick={()=>setReload(value=>value+1)}>Försök igen med kostnaderna</button>:null}</div>:null}
  {orderedCosts?orderedCosts.length?<div className="table-scroll"><table className="data-table"><caption className="sr-only">Registrerade kostnader för {item.vehicles.registration_number}</caption><thead><tr><th>Datum</th><th>Kostnad</th><th>Belopp</th></tr></thead><tbody>{orderedCosts.map(cost=><tr key={cost.id}><td>{cost.incurred_on}</td><td><strong className="cell-subtext" style={{overflowWrap:'anywhere'}}>{cost.description}</strong><span className="cell-subtext">{labels[cost.category]}</span></td><td className="numeric">{amount(cost.amount_ore)}</td></tr>)}</tbody></table></div>:<p className="quiet-empty">Inga kostnader har registrerats på bilen ännu.</p>:null}
  {canEdit&&hasLoadedCosts?<div inert={calculationBusy}><VehicleCostCreateForm onBusyChange={reportCostBusy} companyId={companyId} stockItemId={item.id} userId={userId} role={role} demo={demo} disabled={loading||Boolean(error)||costs===null} onCreated={()=>setReload(value=>value+1)} onDenied={denyCosts}/></div>:null}
  {costs!==null?<div inert={costBusy}><VehicleCalculation expectedCompanyId={companyId} onBusyChange={reportCalculationBusy} item={item} costs={costs} canEdit={canEdit} demo={demo} onDenied={denyCosts}/></div>:null}
 </section>;
}
function VehicleForm({companyId,onBusyChange}:{companyId:string;onBusyChange:(busy:boolean)=>void}) { return <form action={createVehicleAction} className="workspace-form"><PendingFormFields onBusyChange={onBusyChange}><input type="hidden" name="expected_company_id" value={companyId}/><p className="form-intro">Registrera bilen och priserna. Fyll i fordonsuppgifterna och kontrollera priserna mot underlaget.</p><div className="field-pair"><label>Registreringsnummer<input name="registration_number" required minLength={2} maxLength={15} autoFocus placeholder="ABC 123"/></label><label>Årsmodell<input name="model_year" required type="number" min="1900" max={new Date().getFullYear()+2} placeholder="2022"/></label></div><div className="field-pair"><label>Märke<input name="make" required maxLength={80} placeholder="Volvo"/></label><label>Modell<input name="model" required maxLength={120} placeholder="V60 B4"/></label></div><div className="field-pair"><label>Mätarställning, km<input name="mileage_km" required type="number" min="0" max="2000000" placeholder="48200"/></label><label>Drivmedel<select name="fuel"><option value="petrol">Bensin</option><option value="diesel">Diesel</option><option value="electric">El</option><option value="hybrid">Hybrid / laddhybrid</option><option value="other">Annat</option></select></label></div><label>Växellåda<select name="gearbox"><option value="automatic">Automat</option><option value="manual">Manuell</option></select></label><div className="field-pair"><label>Inköpets totalbelopp inklusive eventuell moms, kr<input name="purchase_price" type="number" step="0.01" min="0" required placeholder="240000"/></label><label>Totalpris, kr inklusive eventuell moms<input name="asking_price" type="number" step="0.01" min="0.01" required placeholder="289000"/></label></div><VehicleVatField/><p className="form-privacy">Inköpspriset registreras enligt företagets inköpsunderlag. Försäljningspriset ska vara totalpris inklusive eventuell moms. Kontrollera momsmodellen för den aktuella bilen.</p><PendingButton>Lägg till bil <ArrowRight size={17}/></PendingButton></PendingFormFields></form>; }
