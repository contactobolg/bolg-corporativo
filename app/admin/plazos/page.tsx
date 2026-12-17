import {getPolicy} from "@/lib/delivery/settings";
import {PolicyForm} from "./PolicyForm";
export const dynamic="force-dynamic";
export const metadata={title:"Administración de plazos",robots:{index:false,follow:false}};
export default async function Page(){
 const canSave=!!(process.env.KV_REST_API_URL&&process.env.KV_REST_API_TOKEN&&process.env.DELIVERY_ADMIN_SECRET&&process.env.DELIVERY_ADMIN_SECRET.length>=32);
 return <main className="mx-auto max-w-7xl px-5 py-10 space-y-6 sm:px-8"><h1 className="text-2xl">Plazos de entrega</h1><p className="max-w-3xl text-sm text-neutral-600">Ajusta los plazos por técnica, volumen y carga de trabajo. Los cambios guardados se aplican a nuevas estimaciones; sábados, domingos y feriados se excluyen del cálculo.</p><PolicyForm policy={await getPolicy()} canSave={canSave}/></main>
}
