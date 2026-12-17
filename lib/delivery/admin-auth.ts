import "server-only";
import {createHash,createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies,headers} from "next/headers";
import {PREVIEW_ONLY} from "@/lib/preview-mode";
import {deliveryKvCommand} from "./settings";

const prefix=PREVIEW_ONLY?"corporativo:preview:mejoras-corporativo-v2:admin":"corporativo:admin";
const cookieName="bolg_delivery_admin";
const sessionSeconds=8*60*60;
const rateSeconds=15*60;
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict" as const,path:"/admin/plazos"};

function adminSecret(){
 const secret=process.env.DELIVERY_ADMIN_SECRET;
 return secret&&secret.length>=32?secret:null;
}
export function adminConfigured(){
 return Boolean(adminSecret()&&process.env.KV_REST_API_URL&&process.env.KV_REST_API_TOKEN);
}
function digest(value:string){return createHash("sha256").update(value).digest()}
function keyedDigest(secret:string,value:string){return createHmac("sha256",secret).update(value).digest("hex")}
function sessionKey(secret:string,token:string){return prefix+":session:"+keyedDigest(secret,token)}
function validToken(token:unknown):token is string{return typeof token==="string"&&/^[a-f0-9]{64}$/.test(token)}

export async function adminSessionValid():Promise<boolean>{
 const secret=adminSecret();
 if(!secret||!adminConfigured())return false;
 const token=(await cookies()).get(cookieName)?.value;
 if(!validToken(token))return false;
 try{return await deliveryKvCommand(["GET",sessionKey(secret,token)])==="1"}catch{return false}
}

export async function loginAdmin(proposed:unknown):Promise<string|null>{
 const secret=adminSecret();
 if(!secret||!adminConfigured())return "El acceso de administración todavía no está configurado.";
 if(typeof proposed!=="string"||proposed.length>1024)return "Clave incorrecta.";
 try{
  // Vercel's platform-provided client IP; share one conservative bucket if absent.
  const ip=(await headers()).get("x-vercel-forwarded-for")?.split(",")[0]?.trim()||"unknown";
  const rateKey=prefix+":login:"+keyedDigest(secret,ip);
  const attempts=Number(await deliveryKvCommand(["EVAL","local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return n",1,rateKey,rateSeconds]));
  if(!Number.isSafeInteger(attempts)||attempts<1)throw new Error("Rate limit unavailable");
  if(attempts>10)return "Demasiados intentos. Vuelve a intentarlo en 15 minutos.";
  if(!timingSafeEqual(digest(secret),digest(proposed)))return "Clave incorrecta.";
  const token=randomBytes(32).toString("hex");
  await deliveryKvCommand(["SET",sessionKey(secret,token),"1","EX",sessionSeconds]);
  const jar=await cookies();
  const old=jar.get(cookieName)?.value;
  if(validToken(old))await deliveryKvCommand(["DEL",sessionKey(secret,old)]);
  await deliveryKvCommand(["DEL",rateKey]);
  jar.set(cookieName,token,{...cookieOptions,maxAge:sessionSeconds});
  return null;
 }catch{return "No se pudo iniciar sesión. Intenta nuevamente."}
}

export async function logoutAdmin(){
 const jar=await cookies();
 const token=jar.get(cookieName)?.value;
 const secret=adminSecret();
 try{if(secret&&validToken(token))await deliveryKvCommand(["DEL",sessionKey(secret,token)])}
 finally{jar.set(cookieName,"",{...cookieOptions,maxAge:0})}
}
