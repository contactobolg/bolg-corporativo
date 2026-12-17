"use server";
import {timingSafeEqual} from "node:crypto";
import {policySchema,savePolicy} from "@/lib/delivery/settings";
import {revalidatePath} from "next/cache";
export async function updatePolicy(_previous:string,form:FormData):Promise<string>{
 const secret=process.env.DELIVERY_ADMIN_SECRET;
 const proposed=String(form.get("secret")??"");
 if(!secret||secret.length<32)return "Administración no habilitada.";
 const a=Buffer.from(secret),b=Buffer.from(proposed);
 if(a.length!==b.length||!timingSafeEqual(a,b))return "Clave incorrecta.";
 const techniqueOverrides=Object.fromEntries(["laser","bordado","serigrafia_1c","serigrafia_full","transfer_dtf"].flatMap(id=>{const v=String(form.get("tech_"+id)??"").trim();return v?[[id,Number(v)]]:[]}));
 const result=policySchema.safeParse({techniqueOverrides,preparationDays:Number(form.get("preparationDays")),extraDays:Number(form.get("extraDays")),rmDays:Number(form.get("rmDays")),peripheryDays:Number(form.get("peripheryDays")),regionalExtraDays:Number(form.get("regionalExtraDays")),notBefore:String(form.get("notBefore")??""),closedDates:String(form.get("closedDates")??"").split(/[\s,;]+/).filter(Boolean)});
 if(!result.success)return "Revisa los días y el formato de fechas.";
 try{await savePolicy(result.data);revalidatePath("/admin/plazos");return "Configuración guardada."}catch{return "No se pudo guardar. Revisa conexión KV."}
}
