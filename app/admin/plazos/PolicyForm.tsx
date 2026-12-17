"use client";
import {useActionState} from "react";
import {updatePolicy} from "./actions";
import type {DeliveryPolicy} from "@/lib/delivery/calendar";
const fields=[["preparationDays","Preparación mínima (días hábiles)"],["extraDays","Días hábiles adicionales por demanda"],["rmDays","Despacho RM centro"],["peripheryDays","Despacho RM periferia"],["regionalExtraDays","Días adicionales para todas las regiones"]] as const;
export function PolicyForm({policy}:{policy:DeliveryPolicy}){
 const [result,action,pending]=useActionState(updatePolicy,"");
 return <form action={action} className="space-y-5 font-bolg-body normal-case tracking-normal">
 {fields.map(([key,label])=><label key={key} className="block">{label}<input className="block w-full border p-3" type="number" name={key} min={["preparationDays","rmDays","peripheryDays"].includes(key)?1:0} max={365} defaultValue={policy[key]} required/></label>)}
 <fieldset className="space-y-3"><legend>Plazos de personalización (vacío: valor de Shopify)</legend>{([["laser","Grabado láser"],["bordado","Bordado"],["serigrafia_1c","Serigrafía 1 color"],["serigrafia_full","Serigrafía full"],["transfer_dtf","Transfer DTF"]] as const).map(([id,label])=><label key={id} className="block">{label}<input type="number" min={0} max={365} className="block w-full border p-3" name={"tech_"+id} defaultValue={policy.techniqueOverrides?.[id]??""}/></label>)}</fieldset>
 <label className="block">No ofrecer entregas antes de (opcional)<input className="block w-full border p-3" type="date" name="notBefore" defaultValue={policy.notBefore}/></label>
 <label className="block">Cierres extraordinarios y feriados regionales (AAAA-MM-DD, separados por coma o salto de línea)<textarea className="block w-full border p-3" name="closedDates" defaultValue={policy.closedDates.join("\n")}/></label>
 <label className="block">Clave de administración<input className="block w-full border p-3" type="password" name="secret" autoComplete="current-password" required/></label>
 <button className="border bg-bolg-button text-bolg-button-text p-3" disabled={pending}>{pending?"Guardando…":"Guardar plazos"}</button>
 <p role="status">{result}</p></form>
}
