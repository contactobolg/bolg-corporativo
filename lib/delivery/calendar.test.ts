import {describe,it,expect} from "vitest";
import {chileToday,deliveryEstimate,defaultPolicy,businessDay,validDate,formatCivil,destinations} from "./calendar";
describe("Plazos corporativos",()=>{
 const base={region:"RM",commune:"Santiago",quantity:10,stock:20,reorderDays:45,techniqueDays:5,policy:defaultPolicy,today:"2026-12-17"};
 it("calcula fecha en Santiago sin desfase UTC",()=>expect(chileToday(new Date("2026-12-18T01:00:00Z"))).toBe("2026-12-17"));
 it("salta fines de semana y Navidad",()=>expect(deliveryEstimate(base)?.earliest).toBe("2026-12-29"));
 it("suma días por demanda",()=>expect(deliveryEstimate({...base,policy:{...defaultPolicy,extraDays:2}})?.earliest).toBe("2026-12-31"));
 it("no permite destino desconocido",()=>expect(deliveryEstimate({...base,commune:"inexistente"})).toBeNull());
 it("respeta cierre y fecha mínima manual",()=>expect(deliveryEstimate({...base,policy:{...defaultPolicy,notBefore:"2027-01-01"}})?.earliest).toBe("2027-01-04"));
 it("conserva la fecha civil",()=>{expect(formatCivil("2026-12-17")).toContain("17");expect(validDate("2026-02-30")).toBe(false);expect(businessDay("2026-12-25",defaultPolicy)).toBe(false)});
 it("incluye 346 comunas",()=>expect(Object.values(destinations).flat()).toHaveLength(346));
})

describe("Personalización por volumen y demanda",()=>{
 const base={region:"RM",commune:"Santiago",quantity:10,stock:1000,reorderDays:45,techniqueDays:5,techniqueId:"laser",today:"2026-12-17",policy:{...defaultPolicy,techniqueVolumeDays:{laser:{"1":3,"100":8},bordado:{"100":12}},techniqueExtraDays:{laser:2}}};
 it("aplica diferentes días para 10 y 100 unidades",()=>{
  expect(deliveryEstimate(base)?.personalizationDays).toBe(5);
  expect(deliveryEstimate({...base,quantity:100})?.personalizationDays).toBe(10);
  expect(deliveryEstimate({...base,quantity:100})!.earliest>deliveryEstimate(base)!.earliest).toBe(true);
 });
 it("aplica plazos independientes para cada técnica",()=>expect(deliveryEstimate({...base,quantity:100,techniqueId:"bordado"})?.personalizationDays).toBe(12));
 it("usa el valor de Shopify si el tramo no está configurado",()=>expect(deliveryEstimate({...base,quantity:50})?.personalizationDays).toBe(7));
 it("respeta cero explícito y no suma demora de logo a productos en blanco",()=>{
  expect(deliveryEstimate({...base,techniqueId:"sin_personalizacion"})?.personalizationDays).toBe(0);
  expect(deliveryEstimate({...base,policy:{...defaultPolicy,techniqueVolumeDays:{laser:{"1":0}}}})?.personalizationDays).toBe(0);
 });
 it("calcula producción con cantidad agregada sin alterar stock por variante",()=>expect(deliveryEstimate({...base,productionQuantity:100})?.personalizationDays).toBe(10));
});
