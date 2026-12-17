import {describe,it,expect} from "vitest";
import {chileToday,deliveryEstimate,defaultPolicy,businessDay,validDate,formatCivil,destinations,durationBreakdown,productionDays,resolveRequestedDate} from "./calendar";
describe("Plazos corporativos",()=>{
 const base={region:"RM",commune:"Santiago",quantity:10,stock:20,reorderDays:45,techniqueDays:5,techniqueId:"laser",policy:defaultPolicy,today:"2026-12-17"};
 it("calcula fecha en Santiago sin desfase UTC",()=>expect(chileToday(new Date("2026-12-18T01:00:00Z"))).toBe("2026-12-17"));
 it("salta fines de semana y Navidad",()=>expect(deliveryEstimate(base)?.earliest).toBe("2026-12-29"));
 it("suma días por demanda",()=>expect(deliveryEstimate({...base,policy:{...defaultPolicy,extraDays:2}})?.earliest).toBe("2026-12-31"));
 it("no permite destino desconocido",()=>expect(deliveryEstimate({...base,commune:"inexistente"})).toBeNull());
 it("respeta cierre y fecha mínima manual",()=>expect(deliveryEstimate({...base,policy:{...defaultPolicy,notBefore:"2027-01-01"}})?.earliest).toBe("2027-01-04"));
 it("conserva la fecha civil",()=>{expect(formatCivil("2026-12-17")).toContain("17");expect(validDate("2026-02-30")).toBe(false);expect(businessDay("2026-12-25",defaultPolicy)).toBe(false)});
 it("incluye 346 comunas",()=>expect(Object.values(destinations).flat()).toHaveLength(346));
})

describe("Personalización por volumen y demanda",()=>{
 const base={region:"RM",commune:"Santiago",quantity:10,stock:1000,reorderDays:45,techniqueDays:5,techniqueId:"laser",today:"2026-12-17",policy:defaultPolicy};
 it.each([[10,6],[19,6],[20,8],[29,8],[30,10],[35,10],[49,10],[50,12],[99,12],[100,18],[199,18],[200,21],[499,21],[500,28]])("láser: %i unidades = %i días", (quantity,expected)=>{
  expect(productionDays(defaultPolicy,"laser",quantity,5)).toBe(expected);
 });
 it("suma base de otras técnicas al tramo",()=>expect(productionDays(defaultPolicy,"bordado",35,5)).toBe(17));
 it("aplica solo extra de la técnica seleccionada",()=>{
  const p={...defaultPolicy,techniqueExtraDays:{laser:2,bordado:5}};
  expect(productionDays(p,"laser",35,5)).toBe(12);
  expect(productionDays(p,"bordado",35,5)).toBe(22);
 });
 it("usa Shopify si la base está vacía; tramo vacío suma cero",()=>{
  const p={...defaultPolicy,techniqueOverrides:{},techniqueVolumeExtras:{laser:{"30":7}}};
  expect(productionDays(p,"laser",35,5)).toBe(12);
  expect(productionDays(p,"laser",50,5)).toBe(5);
 });
 it("respeta base y extra cero explícitos",()=>{
  const p={...defaultPolicy,techniqueOverrides:{laser:0},techniqueVolumeExtras:{laser:{"10":0}}};
  expect(productionDays(p,"laser",10,5)).toBe(0);
 });
 it("calcula cantidad agregada sin alterar stock por variante",()=>expect(deliveryEstimate({...base,productionQuantity:100})?.personalizationDays).toBe(18));
 it("35 grabados: 3 + 7 + 2 despacho; no suma preparación en blanco",()=>{
  const result=deliveryEstimate({...base,quantity:35,policy:{...defaultPolicy,rmDays:2}})!;
  expect(result.personalizationDays).toBe(10);
  expect(result.preparationDays).toBe(0);
  expect(result.ready).toBe("2027-01-04");
  expect(result.earliest).toBe("2027-01-06");
 });
 it.each([[10,2],[50,2],[51,4],[100,4],[101,6],[200,6],[201,8],[500,8]])("sin logo: %i unidades = %i días", (quantity,expected)=>{
  const p={...defaultPolicy,techniqueExtraDays:{laser:99}};
  expect(durationBreakdown(p,"sin_personalizacion",quantity,99).total).toBe(expected);
  const result=deliveryEstimate({...base,quantity,techniqueId:"sin_personalizacion",policy:p})!;
  expect(result.preparationDays).toBe(expected);
  expect(result.personalizationDays).toBe(0);
 });
 it("sin logo suma extra general y despacho sin duplicar base",()=>{
  const p={...defaultPolicy,rmDays:2,extraDays:1};
  expect(deliveryEstimate({...base,techniqueId:"sin_personalizacion",quantity:51,policy:p})?.earliest).toBe("2026-12-29");
 });
});


describe("Fecha de entrega opcional",()=>{
 const earliest="2026-12-29";
 it("acepta omitir la fecha manual",()=>expect(resolveRequestedDate("",earliest)).toBe(""));
 it("considera la misma fecha como entrega automática",()=>expect(resolveRequestedDate(earliest,earliest)).toBe(""));
 it("conserva una fecha posterior",()=>expect(resolveRequestedDate("2027-01-15",earliest)).toBe("2027-01-15"));
 it("rechaza una fecha anterior a la primera entrega",()=>expect(resolveRequestedDate("2026-12-28",earliest)).toBeNull());
 it("rechaza una fecha inválida",()=>expect(resolveRequestedDate("2027-02-30",earliest)).toBeNull());
 it("requiere destino con primera entrega válida",()=>expect(resolveRequestedDate("","")).toBeNull());
 it("mantiene la entrega automática si el plazo aumenta",()=>expect(resolveRequestedDate("","2027-01-04")).toBe(""));
});
