import communes from "./communes.json";
export const regions: Record<string,string> = {AP:"Arica y Parinacota",TA:"Tarapacá",AN:"Antofagasta",AT:"Atacama",CO:"Coquimbo",VS:"Valparaíso",RM:"Metropolitana",LI:"O’Higgins",ML:"Maule",NB:"Ñuble",BI:"Biobío",AR:"La Araucanía",LR:"Los Ríos",LL:"Los Lagos",AI:"Aysén",MA:"Magallanes"};
export const destinations: Record<string,{name:string;days:number;periphery?:boolean}[]> = communes;
export const quantityBands = [
  {min:10,label:"10–19"}, {min:20,label:"20–29"}, {min:30,label:"30–49"},
  {min:50,label:"50–99"}, {min:100,label:"100–199"}, {min:200,label:"200–499"}, {min:500,label:"500+"},
] as const;
export const plainQuantityBands = [
  {min:10,label:"10–50"}, {min:51,label:"51–100"}, {min:101,label:"101–200"}, {min:201,label:"201+"},
] as const;
export const personalizationTechniques = [
  {id:"laser",label:"Grabado láser",note:"Producción interna"},
  {id:"bordado",label:"Bordado",note:"Proveedor externo"},
  {id:"serigrafia_1c",label:"Serigrafía 1 color",note:""},
  {id:"serigrafia_full",label:"Serigrafía full",note:""},
  {id:"transfer_dtf",label:"Transfer DTF",note:""},
  {id:"sublimacion",label:"Sublimación",note:""},
] as const;
export type DeliveryPolicy={preparationDays:number;extraDays:number;rmDays:number;peripheryDays:number;regionalExtraDays:number;notBefore:string;closedDates:string[]; techniqueOverrides?:Record<string,number>; plainVolumeExtras:Record<string,number>; techniqueVolumeExtras?:Record<string,Record<string,number>>; techniqueExtraDays?:Record<string,number>};
const defaultTechniqueExtras={"10":3,"20":5,"30":7,"50":9,"100":15,"200":18,"500":25};
export const defaultPolicy: DeliveryPolicy={
 preparationDays:2,extraDays:0,rmDays:1,peripheryDays:1,regionalExtraDays:0,notBefore:"",closedDates:[],
 plainVolumeExtras:{"10":0,"51":2,"101":4,"201":6},
 techniqueOverrides:Object.fromEntries(personalizationTechniques.map(t=>[t.id,t.id==="laser"?3:10])),
 techniqueVolumeExtras:Object.fromEntries(personalizationTechniques.map(t=>[t.id,{...defaultTechniqueExtras}])),
};
export function chileToday(now=new Date()):string {
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 return ["year","month","day"].map(k=>p.find(x=>x.type===k)?.value).join("-");
}
export function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
// Sin fecha manual (o una igual a la primera posible) se prefiere la entrega más cercana.
export function resolveRequestedDate(requested:string,earliest:string):string|null {
 if(!validDate(earliest))return null;
 if(requested==="")return "";
 if(!validDate(requested)||requested<earliest)return null;
 return requested===earliest?"":requested;
}
export function addDays(s:string,n:number){const d=new Date(s+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function formatCivil(s:string){return validDate(s)?new Intl.DateTimeFormat("es-CL",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"}).format(new Date(s)):"Sin fecha fija"}
export function formatCivilWeekday(s:string){
 if(!validDate(s))return "Sin fecha fija";
 const value=new Intl.DateTimeFormat("es-CL",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(s));
 return value.charAt(0).toUpperCase()+value.slice(1);
}
// Los tramos son adicionales a la base, no acumulativos entre sí.
function bandMin(bands:readonly [{min:number},...{min:number}[]],quantity:number){
 return String([...bands].reverse().find(b=>quantity>=b.min)?.min??bands[0].min);
}
export function durationBreakdown(policy:DeliveryPolicy,techniqueId:string|undefined,quantity:number,shopifyDays:number){
 const plain=techniqueId==="sin_personalizacion";
 const base=plain?policy.preparationDays:techniqueId?policy.techniqueOverrides?.[techniqueId]??shopifyDays:shopifyDays;
 const volume=plain?policy.plainVolumeExtras[bandMin(plainQuantityBands,quantity)]??0:techniqueId?policy.techniqueVolumeExtras?.[techniqueId]?.[bandMin(quantityBands,quantity)]??0:0;
 const demand=plain||!techniqueId?0:policy.techniqueExtraDays?.[techniqueId]??0;
 return {base,volume,demand,total:Math.max(0,base)+volume+demand};
}
export function productionDays(policy:DeliveryPolicy,techniqueId:string|undefined,quantity:number,shopifyDays:number){
 return techniqueId==="sin_personalizacion"?0:durationBreakdown(policy,techniqueId,quantity,shopifyDays).total;
}
function weekday(s:string){return new Date(s+"T00:00:00Z").getUTCDay()}
function holidays(y:number){
 const out=new Set(["01-01","05-01","05-21","07-16","08-15","09-18","09-19","11-01","12-08","12-25"].map(x=>y+"-"+x));
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),v=h+l-7*m+114;
 const easter=y+"-"+String(Math.floor(v/31)).padStart(2,"0")+"-"+String(v%31+1).padStart(2,"0");
 out.add(addDays(easter,-2));out.add(addDays(easter,-1));
 for(const md of ["06-29","10-12"]){const s=y+"-"+md,w=weekday(s);out.add(addDays(s,w===2||w===3?1-w:w===4||w===5?8-w:0))}
 const oct=y+"-10-31",w=weekday(oct);out.add(addDays(oct,w===2?-4:w===3?2:0));
 const sep=weekday(y+"-09-18");if(sep===2)out.add(y+"-09-17");if(sep===3)out.add(y+"-09-20");
 if(weekday(y+"-01-01")===0)out.add(y+"-01-02");
 if(y===2026||y===2027)out.add(y+"-06-21");
 return out;
}
export function businessDay(s:string,p:DeliveryPolicy){return validDate(s)&&weekday(s)!==0&&weekday(s)!==6&&!holidays(Number(s.slice(0,4))).has(s)&&!p.closedDates.includes(s)}
export function rollBusiness(s:string,p:DeliveryPolicy){while(!businessDay(s,p))s=addDays(s,1);return s}
export function addBusiness(s:string,n:number,p:DeliveryPolicy){s=rollBusiness(s,p);while(n>0){s=addDays(s,1);if(businessDay(s,p))n--;}return s}
export function deliveryEstimate(input:{region:string;commune:string;quantity:number;stock:number;reorderDays:number;techniqueDays:number;techniqueId?:string;productionQuantity?:number;policy:DeliveryPolicy;today?:string}){
 const {region,commune,quantity,stock,reorderDays,techniqueDays,policy:p}=input;
 const dest=destinations[region]?.find(d=>d.name===commune);if(!dest)return null;
 const shippingDays=region==="RM"?(dest.periphery?p.peripheryDays:p.rmDays):dest.days+p.regionalExtraDays;
 const today=input.today??chileToday();
 const stockDate=quantity>stock?addDays(today,Math.max(0,reorderDays)):today;
 const start=rollBusiness(stockDate,p);
 const duration=durationBreakdown(p,input.techniqueId,input.productionQuantity??quantity,techniqueDays);
 const plain=input.techniqueId==="sin_personalizacion";
 const personalizationDays=plain?0:duration.total;
 const preparationDays=plain?duration.total:0;
 const ready=addBusiness(start,duration.total+p.extraDays,p);
 const earliest=addBusiness(ready,shippingDays,p);
 return {earliest:rollBusiness(p.notBefore>earliest?p.notBefore:earliest,p),ready,shippingDays,personalizationDays,preparationDays};
}
