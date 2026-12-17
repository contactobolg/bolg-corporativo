import "server-only";
import {PREVIEW_ONLY} from "@/lib/preview-mode";
import {z} from "zod";
import {defaultPolicy,validDate,type DeliveryPolicy} from "./calendar";
const days=z.number().int().min(0).max(365);
export const policySchema=z.object({preparationDays:days.min(1),extraDays:days,rmDays:days.min(1),peripheryDays:days.min(1),regionalExtraDays:days,notBefore:z.string().refine(x=>!x||validDate(x)),closedDates:z.array(z.string().refine(validDate)).max(365),techniqueOverrides:z.record(z.string(),days).optional(),plainVolumeExtras:z.record(z.string(),days),techniqueVolumeExtras:z.record(z.string(),z.record(z.string(),days)).optional(),techniqueExtraDays:z.record(z.string(),days).optional()});
const key=PREVIEW_ONLY?"corporativo:preview:mejoras-corporativo-v2:delivery-policy:v2":"corporativo:delivery-policy:v2";
export async function deliveryKvCommand(args:unknown[]){
 const url=process.env.KV_REST_API_URL,token=process.env.KV_REST_API_TOKEN;
 if(!url||!token)throw new Error("KV no configurado");
 const res=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(args),cache:"no-store"});
 if(!res.ok)throw new Error("No se pudo acceder a configuración");
 const data=await res.json();if(data.error)throw new Error("Error de configuración");return data.result;
}
export async function getPolicy():Promise<DeliveryPolicy>{
 if(!process.env.KV_REST_API_URL&&!process.env.KV_REST_API_TOKEN)return defaultPolicy;
 const raw=await deliveryKvCommand(["GET",key]);return raw?policySchema.parse(JSON.parse(raw)):defaultPolicy;
}
export async function savePolicy(p:DeliveryPolicy){await deliveryKvCommand(["SET",key,JSON.stringify(policySchema.parse(p))])}
