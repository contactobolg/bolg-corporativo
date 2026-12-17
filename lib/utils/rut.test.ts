import {describe,expect,it} from "vitest";
import {formatRut,formatRutInput} from "./rut";
describe("Formato automático de RUT",()=>{
 it("formatea RUT de empresa completo",()=>expect(formatRutInput("777263390")).toBe("77.726.339-0"));
 it("acepta pegado con puntos y guion",()=>expect(formatRutInput("77.726.339-0")).toBe("77.726.339-0"));
 it("normaliza K",()=>expect(formatRutInput("12345678k")).toBe("12.345.678-K"));
 it("no agrega separador al teclear los primeros números",()=>expect(formatRutInput("777263")).toBe("777263"));
 it("formatea al salir el RUT corto",()=>expect(formatRutInput("12345678",true)).toBe("1.234.567-8"));
 it("no recorta entradas demasiado largas",()=>expect(formatRutInput("1234567890",true)).toBe("1234567890"));
 it("normaliza RUT recibido en servidor",()=>expect(formatRut("777263390")).toBe("77.726.339-0"));
});
