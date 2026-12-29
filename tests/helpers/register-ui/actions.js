export function loadDealerRegisterPage(input) { return window.fixture.read('register', input); }
export function loadDashboardDeals(companyId) { return window.fixture.read('dashboardDeals', { companyId }); }
export function searchDealOptions(input) { return window.fixture.read('options', input); }
export function loadVehicleCostPage(input) { return window.fixture.read('costs', input); }
export function createDealAction(form) { return window.fixture.mutate('createDeal', Object.fromEntries(form)); }
export function createVehicleCostAction(form) { return window.fixture.mutate('createCost', Object.fromEntries(form)); }
export async function createVehicleCostRequestAction(input) { const result=await window.fixture.mutate('createCost',input); if(result!==undefined)return result; const [whole,fraction='']=input.amount.replace(',','.').split('.'); return {ok:true,receipt:{companyId:input.companyId,actorId:window.fixture.scope.actorId,requestId:input.requestId,kind:'vehicle_cost',recordId:'90000000-0000-4000-8000-000000000001',stockItemId:input.stockItemId,category:input.category,description:input.description,amountOre:(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'))).toString(),incurredOn:input.incurredOn,createdAt:'2026-11-12T12:00:00Z'}}; }
export function loadVehicleCosts(input){return window.fixture.read('costs',input);}
export function createVehicleAction(form){return deferredVehicleAction('createVehicle',form);}
export function createCustomerAction(form){return window.fixture.mutate('createCustomer',Object.fromEntries(form));}
export function reserveVehicleAction(form){return deferredVehicleAction('reserveVehicle',form);}
export function createFinanceRequestAction(form){return window.fixture.mutate('createFinanceRequest',Object.fromEntries(form));}
export function releaseReservationAction(form){return deferredVehicleAction('releaseReservation',form);}
export function updateVehiclePriceAction(form){return deferredVehicleAction('updateVehiclePrice',form);}
export function signOutAction(form){return window.fixture.mutate('signOut',Object.fromEntries(form));}
export function selectCompanyAction(form){return window.fixture.mutate('selectCompany',Object.fromEntries(form));}

async function deferredVehicleAction(kind,form){const result=await window.fixture.mutate(kind,Object.fromEntries(form));if(result?.wait)return new Promise(resolve=>(window.fixture.vehicleDeferred??=[]).push(resolve));return result;}
export async function getCustomerProfileAction({customerId}){
 const row=window.fixture.profile;
 if(row?.id!==customerId)return {ok:false,code:'access_denied',message:'Kunden saknas'};
 return {ok:true,profile:{version:row.version||1,fields:{name:row.name,email:row.email||'',phone:row.phone||'',address:row.address||'',notes:row.notes||''}}};
}
export async function saveCustomerProfileAction(input){
 const f=window.fixture;
 if((f.profile.version||1)!==input.expectedVersion)return {ok:false,code:'conflict',message:'Kundkortet har ändrats.'};
 f.profile={...f.profile,...input.fields,version:input.expectedVersion+1};
 return getCustomerProfileAction(input);
}
