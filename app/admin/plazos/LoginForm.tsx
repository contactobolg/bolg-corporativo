"use client";
import {useActionState} from "react";
import {signIn} from "./actions";

export function LoginForm(){
 const [result,action,pending]=useActionState(signIn,"");
 return <form action={action} className="space-y-4 font-bolg-body normal-case tracking-normal">
  <label className="block text-sm" htmlFor="admin-secret">Clave de administración</label>
  <input id="admin-secret" className="h-11 w-full rounded-bolg-input border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-300" type="password" name="secret" autoComplete="current-password" required maxLength={1024}/>
  <button className="w-full rounded-bolg-button bg-bolg-button px-6 py-3 text-xs uppercase tracking-widest text-bolg-button-text disabled:opacity-40" disabled={pending}>{pending?"Ingresando…":"Ingresar"}</button>
  {result&&<p role="alert" className="text-sm text-red-700">{result}</p>}
 </form>
}
