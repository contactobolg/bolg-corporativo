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
