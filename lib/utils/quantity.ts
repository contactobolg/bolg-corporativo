// Un campo vacío es un estado de edición válido; no equivale a una unidad.
export type QuantityInput = number | "";

export function parseQuantityInput(raw: string): QuantityInput | undefined {
  if (raw === "") return "";
  if (!/^\d+$/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : undefined;
}

export function canQuoteQuantity(value: QuantityInput, minimum: number): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}
