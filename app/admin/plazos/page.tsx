import {getPolicy} from "@/lib/delivery/settings";
import {adminConfigured,adminSessionValid} from "@/lib/delivery/admin-auth";
import {PolicyForm} from "./PolicyForm";
import {LoginForm} from "./LoginForm";
import {signOut} from "./actions";

export const dynamic="force-dynamic";
export const metadata={title:"Administración de plazos",robots:{index:false,follow:false}};

export default async function Page(){
 if(!await adminSessionValid()){
  return <main className="mx-auto max-w-md px-5 py-16 sm:py-24">
   <div className="space-y-5 rounded-bolg-input border border-neutral-200 bg-white p-6 sm:p-9">
    <h1 className="text-xl uppercase tracking-widest">Administración de plazos</h1>
    <p className="text-sm text-neutral-600">Acceso exclusivo para el equipo BØLG.</p>
    {adminConfigured()?<LoginForm/>:<p className="text-sm text-neutral-600">El acceso de administración todavía no está configurado.</p>}
   </div>
  </main>
 }
 return <main className="mx-auto max-w-7xl px-5 py-10 space-y-6 sm:px-8">
  <div className="flex flex-wrap items-center justify-between gap-4">
   <h1 className="text-2xl">Plazos de entrega</h1>
   <form action={signOut}><button className="rounded-bolg-button border border-neutral-300 px-4 py-2 text-xs uppercase tracking-widest">Cerrar sesión</button></form>
  </div>
  <p className="max-w-3xl text-sm text-neutral-600">Ajusta los plazos por técnica, volumen y carga de trabajo. Los cambios guardados se aplican a nuevas estimaciones; sábados, domingos y feriados se excluyen del cálculo.</p>
  <PolicyForm policy={await getPolicy()}/>
 </main>
}
