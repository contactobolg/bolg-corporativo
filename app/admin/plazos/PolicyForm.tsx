"use client";
import {useActionState,useState} from "react";
import {updatePolicy} from "./actions";
import {productionDays,personalizationTechniques,quantityBands,type DeliveryPolicy} from "@/lib/delivery/calendar";

const fieldClass="h-10 w-full rounded-bolg-input border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-300";
const fields=[["preparationDays","Preparación mínima"],["extraDays","Días extra generales (todos los pedidos)"],["rmDays","Despacho RM centro"],["peripheryDays","Despacho RM periferia"],["regionalExtraDays","Días extra para regiones"]] as const;
export function PolicyForm({policy,canSave}:{policy:DeliveryPolicy;canSave:boolean}){
 const [result,action,pending]=useActionState(updatePolicy,"");
 const [draft,setDraft]=useState(policy);
 const [testTechnique,setTestTechnique]=useState("laser");
 const [testQuantity,setTestQuantity]=useState(100);
 const [shopifyDays,setShopifyDays]=useState(5);
 const update=(group:"techniqueOverrides"|"techniqueExtraDays",id:string,value:string)=>{
   setDraft(p=>{const map={...p[group]};if(value==="")delete map[id];else map[id]=Number(value);return {...p,[group]:map};});
 };
 const updateVolume=(id:string,min:number,value:string)=>setDraft(p=>{const map={...p.techniqueVolumeDays?.[id]};if(value==="")delete map[String(min)];else map[String(min)]=Number(value);return {...p,techniqueVolumeDays:{...p.techniqueVolumeDays,[id]:map}}});
 return <form action={action} className="space-y-8 font-bolg-body normal-case tracking-normal">
 {!canSave&&<p className="border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">El panel está en modo revisión. Puedes simular los plazos, pero para guardar falta configurar el acceso y el almacenamiento KV del entorno de prueba.</p>}
 <section className="space-y-4"><h2 className="text-sm font-medium uppercase tracking-widest">Personalización por cantidad</h2>
 <p className="text-sm text-neutral-600">Días hábiles de producción por técnica y volumen. Los campos vacíos conservan el plazo general de la técnica o el configurado en Shopify. El extra por demanda se suma al plazo correspondiente.</p>
 <div className="overflow-x-auto border border-neutral-200">
 <table className="min-w-[1020px] w-full border-collapse text-left text-sm">
 <thead className="bg-neutral-100 text-xs"><tr><th scope="col" className="p-3">Técnica</th><th scope="col" className="p-2">Base</th>{quantityBands.map(b=><th key={b.min} scope="col" className="p-2 whitespace-nowrap">{b.label} u.</th>)}<th scope="col" className="p-2">Extra demanda</th></tr></thead>
 <tbody>{personalizationTechniques.map(t=><tr key={t.id} className="border-t border-neutral-200"><th scope="row" className="p-3 font-medium">{t.label}{t.note&&<span className="block text-xs font-normal text-neutral-500">{t.note}</span>}</th>
 <td className="p-2"><input type="number" min={0} max={365} name={"tech_"+t.id} aria-label={t.label+" base"} className={fieldClass} placeholder="Shopify" value={draft.techniqueOverrides?.[t.id]??""} onChange={e=>update("techniqueOverrides",t.id,e.target.value)}/></td>
 {quantityBands.map(b=><td key={b.min} className="p-2"><input type="number" min={0} max={365} name={"volume_"+t.id+"_"+b.min} aria-label={t.label+" "+b.label+" unidades"} className={fieldClass} placeholder="Base" value={draft.techniqueVolumeDays?.[t.id]?.[String(b.min)]??""} onChange={e=>updateVolume(t.id,b.min,e.target.value)}/></td>)}
 <td className="p-2"><input type="number" min={0} max={365} name={"extra_"+t.id} aria-label={t.label+" extra por demanda"} className={fieldClass} placeholder="0" value={draft.techniqueExtraDays?.[t.id]??""} onChange={e=>update("techniqueExtraDays",t.id,e.target.value)}/></td></tr>)}</tbody>
 </table></div>
 <div className="rounded-bolg-input border border-neutral-200 bg-neutral-50 p-4 space-y-3"><h3 className="text-xs uppercase tracking-widest">Simular plazo de producción</h3><div className="grid gap-3 sm:grid-cols-3">
 <label className="text-xs">Técnica<select className={"mt-1 "+fieldClass} value={testTechnique} onChange={e=>setTestTechnique(e.target.value)}>{personalizationTechniques.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
 <label className="text-xs">Cantidad<input type="number" min={1} className={"mt-1 "+fieldClass} value={testQuantity} onChange={e=>setTestQuantity(Math.max(1,Number(e.target.value)||1))}/></label>
 <label className="text-xs">Base Shopify (simulada)<input type="number" min={0} className={"mt-1 "+fieldClass} value={shopifyDays} onChange={e=>setShopifyDays(Math.max(0,Number(e.target.value)||0))}/></label>
 </div><p className="text-lg font-medium">Producción: {productionDays(draft,testTechnique,testQuantity,shopifyDays)} días hábiles</p><p className="text-xs text-neutral-500">No incluye preparación, reposición ni despacho.</p></div>
 </section>
 <section className="space-y-4"><h2 className="text-sm font-medium uppercase tracking-widest">Preparación y logística</h2>
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([key,label])=><label key={key} className="block text-sm">{label} (días hábiles)<input className={"mt-1 "+fieldClass} type="number" name={key} min={["preparationDays","rmDays","peripheryDays"].includes(key)?1:0} max={365} defaultValue={policy[key]} required/></label>)}</div>
 <label className="block text-sm">No ofrecer entregas antes de (opcional)<input className={"mt-1 "+fieldClass} type="date" name="notBefore" defaultValue={policy.notBefore}/></label>
 <label className="block text-sm">Cierres extraordinarios y feriados regionales (AAAA-MM-DD, separados por coma o salto de línea)<textarea className="mt-1 block w-full rounded-bolg-input border border-neutral-200 p-3" name="closedDates" defaultValue={policy.closedDates.join("\n")}/></label></section>
 <label className="block text-sm max-w-sm">Clave de administración<input className={"mt-1 "+fieldClass} type="password" name="secret" autoComplete="current-password" required disabled={!canSave}/></label>
 <button className="rounded-bolg-button bg-bolg-button px-6 py-3 text-xs uppercase tracking-widest text-bolg-button-text disabled:opacity-40" disabled={pending||!canSave}>{pending?"Guardando…":"Guardar plazos"}</button>
 <p role="status" className="text-sm">{result}</p></form>
}
