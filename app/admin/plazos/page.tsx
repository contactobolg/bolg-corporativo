import {getPolicy} from "@/lib/delivery/settings";
import {PolicyForm} from "./PolicyForm";
export const dynamic="force-dynamic";
export const metadata={title:"Administración de plazos",robots:{index:false,follow:false}};
export default async function Page(){return <main className="mx-auto max-w-xl p-8 space-y-6"><h1 className="text-2xl">Plazos de entrega</h1><p>Los cambios afectan nuevas estimaciones. Los días de técnica se suman según configuración de Shopify; los tiempos por comuna provienen del tarificador. Los sábados, domingos y feriados se excluyen del cálculo.</p><PolicyForm policy={await getPolicy()}/></main>}
