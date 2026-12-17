import {describe,it,expect} from "vitest";
import {parseQuantityInput,canQuoteQuantity} from "./quantity";

describe("Edición de cantidad corporativa",()=>{
 it("permite borrar los dos dígitos y volver a escribir 35",()=>{
  expect(parseQuantityInput("10")).toBe(10);
  expect(parseQuantityInput("1")).toBe(1);
  expect(parseQuantityInput("")).toBe("");
  expect(parseQuantityInput("3")).toBe(3);
  expect(parseQuantityInput("35")).toBe(35);
 });
 it("no permite cotizar un campo vacío ni cantidades bajo el mínimo",()=>{
  for(const value of ["",0,1,9] as const)expect(canQuoteQuantity(value,10)).toBe(false);
  expect(canQuoteQuantity(10,10)).toBe(true);
  expect(canQuoteQuantity(35,10)).toBe(true);
 });
 it.each(["-1","1.5","2e3","abc","9007199254740992"])("rechaza %s",raw=>expect(parseQuantityInput(raw)).toBeUndefined());
});
