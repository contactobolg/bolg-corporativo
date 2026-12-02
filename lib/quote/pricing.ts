import type {
  CorporateProduct,
  PrintTechnique,
  ProductVariant,
  VolumeBreak,
} from "@/lib/shopify/types";
import { IVA_RATE } from "@/lib/utils/money";
import type { LinePricing } from "./types";

export type PricingInput = {
  product: CorporateProduct;
  quantity: number;
  technique: PrintTechnique;
  printPositions: number;
  variant?: ProductVariant | null;
};

/**
 * Calcula los precios corporativos, personalización,
 * IVA y ahorros por volumen.
 */
export function calculateLinePricing(
  input: PricingInput,
): LinePricing {
  const {
    product,
    quantity,
    technique,
    printPositions,
    variant,
  } = input;

  if (quantity <= 0) {
    throw new RangeError(
      "La cantidad debe ser positiva.",
    );
  }

  if (printPositions < 1) {
    throw new RangeError(
      "Debe haber al menos una zona de impresión.",
    );
  }

  const sortedBreaks = [...product.volumePricing].sort(
    (a, b) => a.minQty - b.minQty,
  );

  const baselineBreak = sortedBreaks[0];

  if (!baselineBreak) {
    throw new Error(
      `El producto ${product.handle} no tiene volume_pricing configurado.`,
    );
  }

  const appliedBreak = findApplicableBreak(
    sortedBreaks,
    quantity,
  );

  const nextBreak = findNextBreak(
    sortedBreaks,
    appliedBreak,
    quantity,
    product.minQty,
  );

  const unitPriceNet = appliedBreak.unitPriceNet;

  const extraPositions = Math.max(
    0,
    printPositions - 1,
  );

  const customizationUnitPrice =
    technique.basePriceUnit +
    extraPositions * technique.extraPositionPrice;

  const setupFee = technique.setupFee;

  const subtotalNet =
    quantity *
      (unitPriceNet + customizationUnitPrice) +
    setupFee;

  const iva = subtotalNet * IVA_RATE;
  const totalGross = subtotalNet + iva;

  /**
   * Conservamos el ahorro histórico respecto
   * al primer tramo corporativo.
   */
  const savingsVsBaseline =
    quantity *
    Math.max(
      0,
      baselineBreak.unitPriceNet - unitPriceNet,
    );

  const savingsVsBaselineGross =
    savingsVsBaseline * (1 + IVA_RATE);

  /**
   * Ahorro respecto al PVP regular de la variante.
   * Shopify entrega el precio con IVA incluido.
   */
  const regularPrice =
    variant?.priceRegular ?? variant?.priceRetail;

  const regularPriceNet =
    regularPrice &&
    regularPrice.currencyCode === "CLP" &&
    Number.isFinite(regularPrice.amount) &&
    regularPrice.amount > 0
      ? regularPrice.amount / (1 + IVA_RATE)
      : null;

  const savingsVsRegularNet =
    regularPriceNet !== null
      ? Math.round(
          quantity *
            Math.max(
              0,
              regularPriceNet - unitPriceNet,
            ),
        )
      : 0;

  /**
   * Ahorro al comprar las unidades del próximo
   * tramo al nuevo precio en vez del actual.
   */
  const nextSavingsNet = nextBreak
    ? nextBreak.minQty *
      Math.max(
        0,
        unitPriceNet - nextBreak.unitPriceNet,
      )
    : 0;

  const result = {
    unitPriceNet,
    customizationUnitPrice,
    setupFee,
    subtotalNet,
    iva,
    totalGross,

    appliedBreak: {
      minQty: appliedBreak.minQty,
      unitPriceNet: appliedBreak.unitPriceNet,
    },

    nextBreak: nextBreak
      ? {
          minQty: nextBreak.minQty,
          unitPriceNet: nextBreak.unitPriceNet,
          savings: nextSavingsNet,
          savingsGross:
            nextSavingsNet * (1 + IVA_RATE),
        }
      : null,

    savingsVsBaseline,
    savingsVsBaselineGross,
    savingsVsRegularNet,
  };

  return result;
}

/**
 * Encuentra el tramo aplicable a la cantidad.
 */
function findApplicableBreak(
  sortedBreaks: VolumeBreak[],
  quantity: number,
): VolumeBreak {
  let applied: VolumeBreak | undefined;

  for (const b of sortedBreaks) {
    if (b.minQty <= quantity) {
      applied = b;
    } else {
      break;
    }
  }

  return applied ?? sortedBreaks[0]!;
}

/**
 * Busca el siguiente tramo que realmente
 * ofrece un precio unitario inferior.
 *
 * Si existen tramos con precios iguales,
 * los omite automáticamente.
 */
function findNextBreak(
  sortedBreaks: VolumeBreak[],
  current: VolumeBreak,
  quantity: number,
  minQty: number,
): VolumeBreak | undefined {
  return sortedBreaks.find(
    (b) =>
      b.minQty > quantity &&
      b.minQty >= minQty &&
      b.minQty > current.minQty &&
      b.unitPriceNet < current.unitPriceNet,
  );
}
