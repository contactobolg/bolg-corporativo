
import type {
  CorporateProduct,
  PrintArea,
  PrintTechnique,
  ProductVariant,
  ShopifyImage,
  VolumeBreak,
} from "./types";
import { NO_PERSONALIZATION_TECHNIQUE_ID } from "./types";

/**
 * Técnica virtual "Sin personalización".
 */
function buildNoPersonalizationTechnique(
  areaIds: string[],
): PrintTechnique {
  return {
    id: NO_PERSONALIZATION_TECHNIQUE_ID,
    label: "Sin personalización",
    description:
      "El producto se entrega en blanco, tal como viene de fábrica. Sin aplicación de logo ni impresión.",
    basePriceUnit: 0,
    extraPositionPrice: 0,
    setupFee: 0,
    extraLeadDays: 0,
    availableAreaIds: areaIds,
  };
}

/**
 * Tipos parciales del response GraphQL.
 */
type RawMoney = { amount: string; currencyCode: string };

type RawImage = {
  url: string;
  altText: string | null;
  width: number;
  height: number;
};

type RawMetafield = { value: string } | null;

/**
 * Elementos multimedia de Shopify.
 * Incluye fotografías, videos y otros formatos.
 */
type RawMediaEdge = {
  node: {
    mediaContentType: string;
    image?: RawImage | null;
  };
};

type RawVariantEdge = {
  node: {
    id: string;
    title: string;
    sku: string | null;
    availableForSale: boolean;
    selectedOptions: { name: string; value: string }[];
    price: RawMoney;
    compareAtPrice?: RawMoney | null;
    image: RawImage | null;
  };
};

export type RawShopifyProduct = {
  id: string;
  handle: string;
  title: string;
  vendor: string;
  productType: string;
  description: string;
  descriptionHtml: string;
  tags: string[];
  featuredImage: RawImage | null;
  images: { edges: { node: RawImage }[] };
  media?: { edges: RawMediaEdge[] };
  variants: { edges: RawVariantEdge[] };
  eligible: RawMetafield;
  minQty: RawMetafield;
  leadTimeReorder: RawMetafield;
  baseCostUsd: RawMetafield;
  volumePricing: RawMetafield;
  printAreas: RawMetafield;
  printTechniques: RawMetafield;
  personalizationImagePosition?: RawMetafield;
};

class MissingMetafieldError extends Error {
  constructor(handle: string, field: string) {
    super(
      `El producto "${handle}" tiene tag CORPORATIVO pero le falta el metafield corporate.${field}. Configúralo en Shopify Admin → Productos → ${handle} → Metafields, o quita el tag CORPORATIVO.`,
    );
    this.name = "MissingMetafieldError";
  }
}

/**
 * Convierte la posición multimedia de Shopify
 * en una posición dentro de la galería de fotografías.
 *
 * Shopify cuenta fotografías, videos y otros formatos.
 * Corporativo muestra únicamente fotografías.
 *
 * Ambas posiciones comienzan desde 1.
 */
function resolvePersonalizationImagePosition(
  raw: RawShopifyProduct,
  images: ShopifyImage[],
): number | undefined {
  const position = Number(
    raw.personalizationImagePosition?.value ?? 0,
  );

  if (!Number.isInteger(position) || position < 1) {
    return undefined;
  }

  const mediaEdges = raw.media?.edges;

  // Compatibilidad con respuestas antiguas sin media.
  if (!mediaEdges) {
    return position <= images.length
      ? position
      : undefined;
  }

  // Buscar el elemento multimedia exacto configurado en Shopify.
  const targetMedia = mediaEdges[position - 1]?.node;

  if (
    !targetMedia ||
    targetMedia.mediaContentType !== "IMAGE" ||
    !targetMedia.image
  ) {
    return undefined;
  }

  // Identificar la fotografía por su URL.
  const targetUrl = targetMedia.image.url;

  const imageIndex = images.findIndex(
    (image) => image.url === targetUrl,
  );

  if (imageIndex >= 0) {
    return imageIndex + 1;
  }

  // Si la fotografía no estaba entre las primeras 50,
  // incorporarla a la galería para permitir el preview.
  images.push(targetMedia.image);

  return images.length;
}

/**
 * Mapper Shopify GraphQL → CorporateProduct.
 */
export function mapShopifyProductToCorporate(
  raw: RawShopifyProduct,
): CorporateProduct {
  const eligible = raw.eligible?.value === "true";
  const tagCorporate = raw.tags.includes("CORPORATIVO");

  if (!eligible && !tagCorporate) {
    throw new Error(
      `El producto "${raw.handle}" no es elegible para corporativo (sin tag CORPORATIVO ni metafield corporate.eligible=true).`,
    );
  }

  if (!raw.minQty?.value)
    throw new MissingMetafieldError(raw.handle, "min_qty");

  if (!raw.leadTimeReorder?.value)
    throw new MissingMetafieldError(raw.handle, "lead_time_days_reorder");

  if (!raw.volumePricing?.value)
    throw new MissingMetafieldError(raw.handle, "volume_pricing");

  if (!raw.printAreas?.value)
    throw new MissingMetafieldError(raw.handle, "print_areas");

  if (!raw.printTechniques?.value)
    throw new MissingMetafieldError(raw.handle, "print_techniques");

  const minQty = Number.parseInt(raw.minQty.value, 10);

  const leadTimeDaysReorder = Number.parseInt(
    raw.leadTimeReorder.value,
    10,
  );

  const baseCostUsd = raw.baseCostUsd?.value
    ? Number.parseFloat(raw.baseCostUsd.value)
    : 0;

  const volumePricing = parseVolumePricing(
    raw.volumePricing.value,
    raw.handle,
  );

  const printAreas = parsePrintAreas(
    raw.printAreas.value,
    raw.handle,
  );

  const parsedTechniques = parsePrintTechniques(
    raw.printTechniques.value,
    raw.handle,
  );

  const printTechniques: PrintTechnique[] = [
    ...parsedTechniques,
    buildNoPersonalizationTechnique(
      printAreas.map((a) => a.id),
    ),
  ];

  // Conserva el orden original de las fotografías.
  const images = raw.images.edges.map(
    (e) => e.node satisfies ShopifyImage,
  );

  // Convierte la posición multimedia de Shopify
  // en la posición correcta dentro de las fotografías.
  const personalizationImagePosition =
    resolvePersonalizationImagePosition(raw, images);

  return {
    id: raw.id,
    handle: raw.handle,
    title: raw.title,
    vendor: raw.vendor,
    category: deriveCategory(raw.productType, raw.handle),
    description: raw.description,
    descriptionHtml: raw.descriptionHtml,
    featuredImage: raw.featuredImage ?? {
      url: "",
      altText: raw.title,
      width: 1200,
      height: 1200,
    },
    images,
    ...(personalizationImagePosition !== undefined
      ? { personalizationImagePosition }
      : {}),
    variants: raw.variants.edges.map(
      (e) => mapVariant(e.node),
    ),
    minQty,
    leadTimeDaysReorder,
    baseCostUsd,
    volumePricing,
    printAreas,
    printTechniques,
    tags: raw.tags,
  };
}

/**
 * Categoría visible en el catálogo corporativo.
 */
function deriveCategory(
  productType: string,
  handle: string,
): string {
  const h = handle.toLowerCase();

  if (h.startsWith("mochila-") || h.startsWith("bolso-"))
    return "Mochilas y Bolsos";

  if (h.startsWith("botella-"))
    return "Botellas";

  if (
    h.startsWith("mug-") ||
    h.startsWith("taza-") ||
    h.startsWith("tazon-")
  ) {
    return "Mugs y Tazas";
  }

  if (
    h.startsWith("jockey-") ||
    h.startsWith("billetera-") ||
    h.startsWith("llavero-")
  ) {
    return "Accesorios";
  }

  const pt = productType.toLowerCase();

  if (pt.includes("mochila") || pt.includes("bolso"))
    return "Mochilas y Bolsos";

  if (pt.includes("botella"))
    return "Botellas";

  if (
    pt.includes("mug") ||
    pt.includes("taza") ||
    pt.includes("tazón")
  ) {
    return "Mugs y Tazas";
  }

  if (
    pt.includes("jockey") ||
    pt.includes("billetera") ||
    pt.includes("llavero")
  ) {
    return "Accesorios";
  }

  return productType || "Productos";
}

/**
 * Mapea la variante y determina su PVP regular.
 *
 * Si existe un precio de comparación válido y superior
 * al precio vigente, se utiliza como PVP regular.
 * De lo contrario, se utiliza el precio vigente.
 *
 * Ambos precios incluyen IVA.
 */
function mapVariant(
  v: RawVariantEdge["node"],
): ProductVariant {
  const retailAmount = Number.parseFloat(v.price.amount);

  const compareAtAmount = v.compareAtPrice
    ? Number.parseFloat(v.compareAtPrice.amount)
    : 0;

  const hasValidCompareAtPrice =
    Number.isFinite(compareAtAmount) &&
    compareAtAmount > retailAmount &&
    v.compareAtPrice?.currencyCode === v.price.currencyCode;

  const regularAmount = hasValidCompareAtPrice
    ? compareAtAmount
    : retailAmount;

  return {
    id: v.id,
    title: v.title,
    sku: v.sku,
    availableForSale: v.availableForSale,
    selectedOptions: v.selectedOptions,

    priceRetail: {
      amount: retailAmount,
      currencyCode: v.price.currencyCode as "CLP" | "USD",
    },

    priceRegular: {
      amount: regularAmount,
      currencyCode: v.price.currencyCode as "CLP" | "USD",
    },

    image: v.image,
  };
}

function parseVolumePricing(
  raw: string,
  handle: string,
): VolumeBreak[] {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed))
      throw new Error("no es un array");

    return parsed
      .map(
        (b: { minQty?: number; unitPriceNet?: number }) => ({
          minQty: Number(b.minQty),
          unitPriceNet: Number(b.unitPriceNet),
        }),
      )
      .sort((a, b) => a.minQty - b.minQty);
  } catch (err) {
    throw new Error(
      `corporate.volume_pricing inválido en "${handle}". Debe ser JSON array de {minQty, unitPriceNet}. Detalle: ${(err as Error).message}`,
    );
  }
}

function parsePrintAreas(
  raw: string,
  handle: string,
): PrintArea[] {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed))
      throw new Error("no es un array");

    return parsed as PrintArea[];
  } catch (err) {
    throw new Error(
      `corporate.print_areas inválido en "${handle}". Debe ser JSON array de PrintArea. Detalle: ${(err as Error).message}`,
    );
  }
}

function parsePrintTechniques(
  raw: string,
  handle: string,
): PrintTechnique[] {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed))
      throw new Error("no es un array");

    return parsed as PrintTechnique[];
  } catch (err) {
    throw new Error(
      `corporate.print_techniques inválido en "${handle}". Debe ser JSON array de PrintTechnique. Detalle: ${(err as Error).message}`,
    );
  }
}
