import {beforeEach,afterEach,describe,expect,it,vi} from "vitest";
const state=vi.hoisted(()=>({
 token:undefined as string|undefined, data:new Map<string,string>(),
 attempts:new Map<string,number>(), set:vi.fn(), command:vi.fn()
}));
vi.mock("server-only",()=>({}));
vi.mock("next/headers",()=>({
 cookies:async()=>({get:()=>state.token?{value:state.token}:undefined,set:state.set}),
 headers:async()=>new Headers({"x-vercel-forwarded-for":"192.0.2.1"})
}));
vi.mock("./settings",()=>({deliveryKvCommand:state.command}));
import {adminConfigured,adminSessionValid,loginAdmin,logoutAdmin} from "./admin-auth";
const password="test-only-"+ "a".repeat(32);
beforeEach(()=>{
 vi.stubEnv("DELIVERY_ADMIN_SECRET",password);
 vi.stubEnv("KV_REST_API_URL","https://example.invalid");
 vi.stubEnv("KV_REST_API_TOKEN","test-only");
 state.token=undefined;state.data.clear();state.attempts.clear();
 state.set.mockReset().mockImplementation((_name,value)=>{state.token=value||undefined});
 state.command.mockReset().mockImplementation(async(args:unknown[])=>{
  const [verb,key="",value=""]=args as string[];
  if(verb==="EVAL"){const k=String(args[3]);const n=(state.attempts.get(k)??0)+1;state.attempts.set(k,n);return n}
  if(verb==="SET"){state.data.set(key,value);return "OK"}
  if(verb==="GET")return state.data.get(key)??null;
  if(verb==="DEL"){state.data.delete(key);state.attempts.delete(key);return 1}
 });
});
afterEach(()=>vi.unstubAllEnvs());
describe("delivery admin access",()=>{
 it("denies an unconfigured environment or absent session",async()=>{
  expect(adminConfigured()).toBe(true);
  expect(await adminSessionValid()).toBe(false);
  vi.stubEnv("DELIVERY_ADMIN_SECRET","");
  expect(adminConfigured()).toBe(false);
  expect(await loginAdmin(password)).toContain("no está configurado");
 });
 it("denies a wrong password",async()=>{
  expect(await loginAdmin("incorrecta")).toBe("Clave incorrecta.");
  expect(state.set).not.toHaveBeenCalled();
  expect(await adminSessionValid()).toBe(false);
 });
 it("issues an opaque 8h session and revokes it on logout",async()=>{
  expect(await loginAdmin(password)).toBeNull();
  const token=state.token;
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  expect(state.set).toHaveBeenCalledWith("bolg_delivery_admin",token,expect.objectContaining({httpOnly:true,sameSite:"strict",path:"/admin/plazos",maxAge:28800}));
  expect(state.command).toHaveBeenCalledWith(["SET",expect.stringContaining(":session:"),"1","EX",28800]);
  expect(await adminSessionValid()).toBe(true);
  await logoutAdmin();
  expect(await adminSessionValid()).toBe(false);
  state.token=token;
  expect(await adminSessionValid()).toBe(false);
 });
 it("denies forged, expired and rotated sessions",async()=>{
  state.token="f".repeat(64);
  expect(await adminSessionValid()).toBe(false);
  await loginAdmin(password);
  vi.stubEnv("DELIVERY_ADMIN_SECRET",password+"rotated");
  expect(await adminSessionValid()).toBe(false);
  vi.stubEnv("DELIVERY_ADMIN_SECRET",password);
  state.data.clear();
  expect(await adminSessionValid()).toBe(false);
 });
 it("blocks repeated guesses and fails closed if KV is unavailable",async()=>{
  for(let i=0;i<10;i++)await loginAdmin("incorrecta");
  expect(await loginAdmin(password)).toContain("Demasiados intentos");
  state.command.mockRejectedValue(new Error("unavailable"));
  expect(await loginAdmin(password)).toContain("No se pudo iniciar");
  state.token="a".repeat(64);
  expect(await adminSessionValid()).toBe(false);
 });
});
