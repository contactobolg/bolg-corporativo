import communes from "./communes.json";
export const regions: Record<string,string> = {AP:"Arica y Parinacota",TA:"Tarapacá",AN:"Antofagasta",AT:"Atacama",CO:"Coquimbo",VS:"Valparaíso",RM:"Metropolitana",LI:"O’Higgins",ML:"Maule",NB:"Ñuble",BI:"Biobío",AR:"La Araucanía",LR:"Los Ríos",LL:"Los Lagos",AI:"Aysén",MA:"Magallanes"};
export const destinations: Record<string,{name:string;days:number;periphery?:boolean}[]> = communes;
export type DeliveryPolicy={preparationDays:number;extraDays:number;rmDays:number;peripheryDays:number;regionalExtraDays:number;notBefore:string;closedDates:string[]; techniqueOverrides?:Record<string,number>};
export const defaultPolicy: DeliveryPolicy={preparationDays:1,extraDays:0,rmDays:1,peripheryDays:1,regionalExtraDays:0,notBefore:"",closedDates:[]};
export function chileToday(now=new Date()):string {
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 return ["year","month","day"].map(k=>p.find(x=>x.type===k)?.value).join("-");
}
export function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
export function addDays(s:string,n:number){const d=new Date(s+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function formatCivil(s:string){return validDate(s)?new Intl.DateTimeFormat("es-CL",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"}).format(new Date(s)):"Sin fecha fija"}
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
export function deliveryEstimate(input:{region:string;commune:string;quantity:number;stock:number;reorderDays:number;techniqueDays:number;techniqueId?:string;policy:DeliveryPolicy;today?:string}){
 const {region,commune,quantity,stock,reorderDays,techniqueDays,policy:p}=input;
 const dest=destinations[region]?.find(d=>d.name===commune);if(!dest)return null;
 const shippingDays=region==="RM"?(dest.periphery?p.peripheryDays:p.rmDays):dest.days+p.regionalExtraDays;
 const today=input.today??chileToday();
 const stockDate=quantity>stock?addDays(today,Math.max(0,reorderDays)):today;
 const start=rollBusiness(stockDate,p);
 const ready=addBusiness(start,p.preparationDays+p.extraDays+Math.max(0,(input.techniqueId ? p.techniqueOverrides?.[input.techniqueId] : undefined) ?? techniqueDays),p);
 const earliest=addBusiness(ready,shippingDays,p);
 return {earliest:rollBusiness(p.notBefore>earliest?p.notBefore:earliest,p),ready,shippingDays};
}
