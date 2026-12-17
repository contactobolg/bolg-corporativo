"use server";
import {timingSafeEqual} from "node:crypto";
import {policySchema,savePolicy} from "@/lib/delivery/settings";
import {personalizationTechniques,quantityBands,plainQuantityBands} from "@/lib/delivery/calendar";
import {revalidatePath} from "next/cache";
export async function updatePolicy(_previous:string,form:FormData):Promise<string>{
 const secret=process.env.DELIVERY_ADMIN_SECRET;
 const proposed=String(form.get("secret")??"");
 if(!secret||secret.length<32)return "Administración no habilitada.";
 const a=Buffer.from(secret),b=Buffer.from(proposed);
 if(a.length!==b.length||!timingSafeEqual(a,b))return "Clave incorrecta.";
 const optionalNumber=(name:string)=>{const v=String(form.get(name)??"").trim();return v===""?undefined:Number(v)};
 const techniqueOverrides=Object.fromEntries(personalizationTechniques.flatMap(({id})=>{const value=optionalNumber("tech_"+id);return value===undefined?[]:[[id,value]]}));
 const techniqueExtraDays=Object.fromEntries(personalizationTechniques.flatMap(({id})=>{const value=optionalNumber("extra_"+id);return value===undefined?[]:[[id,value]]}));
 const techniqueVolumeExtras=Object.fromEntries(personalizationTechniques.map(({id})=>[id,Object.fromEntries(quantityBands.flatMap(({min})=>{const value=optionalNumber("volume_"+id+"_"+min);return value===undefined?[]:[[String(min),value]]}))]));
 const plainVolumeExtras=Object.fromEntries(plainQuantityBands.map(({min})=>[String(min),optionalNumber("plain_"+min)??0]));
 const result=policySchema.safeParse({techniqueOverrides,techniqueExtraDays,techniqueVolumeExtras,plainVolumeExtras,preparationDays:Number(form.get("preparationDays")),extraDays:Number(form.get("extraDays")),rmDays:Number(form.get("rmDays")),peripheryDays:Number(form.get("peripheryDays")),regionalExtraDays:Number(form.get("regionalExtraDays")),notBefore:String(form.get("notBefore")??""),closedDates:String(form.get("closedDates")??"").split(/[\s,;]+/).filter(Boolean)});
 if(!result.success)return "Revisa los días y el formato de fechas.";
 try{await savePolicy(result.data);revalidatePath("/admin/plazos");return "Configuración guardada."}catch{return "No se pudo guardar. Revisa conexión KV."}
}
