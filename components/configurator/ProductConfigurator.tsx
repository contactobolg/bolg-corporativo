
"use client";

import { useMemo, useRef, useState } from "react";
import type { CorporateProduct } from "@/lib/shopify/types";
import { NO_PERSONALIZATION_TECHNIQUE_ID } from "@/lib/shopify/types";
import { calculateLinePricing } from "@/lib/quote/pricing";
import { analyzeStock } from "@/lib/quote/stock-analysis";
import { VariantSelector } from "./VariantSelector";
import { PrintAreaSelector } from "./PrintAreaSelector";
import { PrintTechniqueSelector } from "./PrintTechniqueSelector";
import { QuantityStepper } from "./QuantityStepper";
import { DateSelector, OccasionSelector } from "./TimelineSelector";
import { PricingPanel } from "./PricingPanel";
import { StockAnalysis } from "./StockAnalysis";
import { LogoUploader, type LogoState } from "./LogoUploader";
import { LivePreview, type LivePreviewHandle } from "./LivePreview";
import { AddToQuoteButton } from "./AddToQuoteButton";

type Props = {
  product: CorporateProduct;
  inventoryByVariantId: Record<string, number>;
};

function defaultRequiredDateIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 60);
  return d.toISOString().slice(0, 10);
}

export function ProductConfigurator({ product, inventoryByVariantId }: Props) {
  const firstVariant = product.variants[0];
  const firstArea = product.printAreas[0];
  const firstTechnique = product.printTechniques[0];

  const [variantId, setVariantId] = useState<string>(firstVariant?.id ?? "");
  const [areaId, setAreaId] = useState<string>(firstArea?.id ?? "");
  const [techniqueId, setTechniqueId] = useState<string>(firstTechnique?.id ?? "");
  const [quantity, setQuantity] = useState<number>(product.minQty);
  const [requiredDate, setRequiredDate] = useState<string>(defaultRequiredDateIso());
  const [occasion, setOccasion] = useState<string | null>(null);
  const [logo, setLogo] = useState<LogoState>(null);

  // Ref al LivePreview para capturar el mockup compuesto (producto + logo)
  // al momento de agregar la línea al carrito.
  const previewRef = useRef<LivePreviewHandle | null>(null);

  const selectedVariant = useMemo(
    () => product.variants.find((v) => v.id === variantId) ?? firstVariant ?? null,
    [product.variants, variantId, firstVariant],
  );

  const selectedArea = useMemo(
    () => product.printAreas.find((a) => a.id === areaId) ?? firstArea ?? null,
    [product.printAreas, areaId, firstArea],
  );

  const activeTechnique = useMemo(() => {
    const compatible = product.printTechniques.filter((t) =>
      t.availableAreaIds.includes(areaId),
    );
    const current = compatible.find((t) => t.id === techniqueId);
    return current ?? compatible[0] ?? null;
  }, [product.printTechniques, areaId, techniqueId]);

  // "Sin personalización" apaga todo el bloque de logo/zona/mockup.
  const isNoPersonalization =
    activeTechnique?.id === NO_PERSONALIZATION_TECHNIQUE_ID;

  const pricing = useMemo(() => {
    if (!activeTechnique) return null;
    try {
      return calculateLinePricing({
        product,
        quantity,
        technique: activeTechnique,
        printPositions: 1,
        variant: selectedVariant,
      });
    } catch {
      return null;
    }
  }, [product, quantity, activeTechnique, selectedVariant]);

  const stockAnalysis = useMemo(() => {
    if (!activeTechnique) return null;
    const inventoryAvailable = inventoryByVariantId[variantId] ?? 0;
    try {
      return analyzeStock({
        inventoryAvailable,
        requiredQuantity: quantity,
        requiredDate: new Date(requiredDate),
        leadTimeDaysReorder: product.leadTimeDaysReorder,
        personalizationDays: activeTechnique.extraLeadDays,
      });
    } catch {
      return null;
    }
  }, [
    activeTechnique,
    inventoryByVariantId,
    variantId,
    quantity,
    requiredDate,
    product.leadTimeDaysReorder,
  ]);

  // Imagen principal antes de subir un logo.
  const previewImage = useMemo(() => {
    return selectedVariant?.image ?? product.featuredImage;
  }, [selectedVariant, product.featuredImage]);

  // Imagen de personalización configurada en Shopify.
  // El metafield utiliza posiciones desde 1 y el array desde 0.
  const personalizationImage = useMemo(() => {
    const position = product.personalizationImagePosition;

    if (
      activeTechnique?.id === "laser" &&
      typeof position === "number" &&
      Number.isInteger(position) &&
      position >= 1 &&
      position <= product.images.length
    ) {
      return product.images[position - 1];
    }

    // Mantener las imágenes específicas de las zonas de impresión
    // para productos sin metacampo o con otras técnicas.
    if (selectedArea?.imageUrl?.includes("cdn.shopify.com/s/")) {
      return {
        url: selectedArea.imageUrl,
        altText: `${product.title} · ${selectedArea.label}`,
        width: 1200,
        height: 1200,
      };
    }

    return previewImage;
  }, [
    product.personalizationImagePosition,
    product.images,
    product.title,
    activeTechnique?.id,
    selectedArea,
    previewImage,
  ]);

  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
      {/* Columna izquierda: preview Konva sticky */}
      <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <LivePreview
          ref={previewRef}
          productImage={previewImage}
          allImages={product.images.length > 0 ? product.images : [product.featuredImage]}
          personalizationImage={personalizationImage}
          area={selectedArea}
          logoUrl={isNoPersonalization ? null : logo?.previewUrl ?? null}
          hideLogoPrompt={isNoPersonalization}
        />
      </div>

      {/* Columna derecha: logo + selectores + pricing + stock */}
      <div className="min-w-0 space-y-10">
        {/* Paso 1: sube tu logo. Escondido cuando la técnica
            es "Sin personalización". */}
        {!isNoPersonalization && (
          <LogoUploader logo={logo} onChange={setLogo} />
        )}

        {product.variants.length > 0 && (
          <VariantSelector
            variants={product.variants}
            selectedId={variantId}
            onChange={setVariantId}
          />
        )}

        {/* La zona de impresión no aplica cuando no hay personalización. */}
        {!isNoPersonalization && product.printAreas.length > 0 && (
          <PrintAreaSelector
            areas={product.printAreas}
            selectedId={areaId}
            onChange={setAreaId}
          />
        )}

        {/* Orden del flujo:
            técnica → fecha → cantidad → cotizador en vivo → contexto. */}

        {activeTechnique && (
          <PrintTechniqueSelector
            techniques={product.printTechniques}
            selectedId={activeTechnique.id}
            onChange={setTechniqueId}
            availableForAreaId={areaId}
          />
        )}

        <DateSelector value={requiredDate} onChange={setRequiredDate} />

        <QuantityStepper
          value={quantity}
          minQty={product.minQty}
          onChange={setQuantity}
          nextBreak={pricing?.nextBreak ?? null}
        />

        {pricing && (
          <PricingPanel
            pricing={pricing}
            quantity={quantity}
            volumePricing={product.volumePricing}
            onJumpToQuantity={setQuantity}
          />
        )}

        {stockAnalysis && (
          <StockAnalysis
            analysis={stockAnalysis}
            requiredDate={new Date(requiredDate)}
          />
        )}

        {/* Contexto al final: no afecta pricing ni stock. */}
        <OccasionSelector value={occasion} onChange={setOccasion} />

        <AddToQuoteButton
          product={product}
          variant={selectedVariant}
          technique={activeTechnique}
          area={selectedArea}
          quantity={quantity}
          requiredDate={requiredDate}
          occasion={occasion}
          pricing={pricing}
          logo={isNoPersonalization ? null : logo}
          captureMockup={() =>
            isNoPersonalization
              ? null
              : previewRef.current?.captureMockup() ?? null
          }
        />
      </div>
    </div>
  );
}

"use client";

import { useMemo, useRef, useState } from "react";
import type { CorporateProduct } from "@/lib/shopify/types";
import { NO_PERSONALIZATION_TECHNIQUE_ID } from "@/lib/shopify/types";
import { calculateLinePricing } from "@/lib/quote/pricing";
import { analyzeStock } from "@/lib/quote/stock-analysis";
import { VariantSelector } from "./VariantSelector";
import { PrintAreaSelector } from "./PrintAreaSelector";
import { PrintTechniqueSelector } from "./PrintTechniqueSelector";
import { QuantityStepper } from "./QuantityStepper";
import { DateSelector, OccasionSelector } from "./TimelineSelector";
import { PricingPanel } from "./PricingPanel";
import { StockAnalysis } from "./StockAnalysis";
import { LogoUploader, type LogoState } from "./LogoUploader";
import { LivePreview, type LivePreviewHandle } from "./LivePreview";
import { AddToQuoteButton } from "./AddToQuoteButton";

type Props = {
  product: CorporateProduct;
  inventoryByVariantId: Record<string, number>;
};

function defaultRequiredDateIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 60);
  return d.toISOString().slice(0, 10);
}

export function ProductConfigurator({ product, inventoryByVariantId }: Props) {
  const firstVariant = product.variants[0];
  const firstArea = product.printAreas[0];
  const firstTechnique = product.printTechniques[0];

  const [variantId, setVariantId] = useState<string>(firstVariant?.id ?? "");
  const [areaId, setAreaId] = useState<string>(firstArea?.id ?? "");
  const [techniqueId, setTechniqueId] = useState<string>(firstTechnique?.id ?? "");
  const [quantity, setQuantity] = useState<number>(product.minQty);
  const [requiredDate, setRequiredDate] = useState<string>(defaultRequiredDateIso());
  const [occasion, setOccasion] = useState<string | null>(null);
  const [logo, setLogo] = useState<LogoState>(null);

  // Ref al LivePreview para capturar el mockup compuesto (producto + logo)
  // al momento de agregar la línea al carrito.
  const previewRef = useRef<LivePreviewHandle | null>(null);

  const selectedVariant = useMemo(
    () => product.variants.find((v) => v.id === variantId) ?? firstVariant ?? null,
    [product.variants, variantId, firstVariant],
  );

  const selectedArea = useMemo(
    () => product.printAreas.find((a) => a.id === areaId) ?? firstArea ?? null,
    [product.printAreas, areaId, firstArea],
  );

  const activeTechnique = useMemo(() => {
    const compatible = product.printTechniques.filter((t) =>
      t.availableAreaIds.includes(areaId),
    );
    const current = compatible.find((t) => t.id === techniqueId);
    return current ?? compatible[0] ?? null;
  }, [product.printTechniques, areaId, techniqueId]);

  // "Sin personalización" apaga todo el bloque de logo/zona/mockup.
  const isNoPersonalization =
    activeTechnique?.id === NO_PERSONALIZATION_TECHNIQUE_ID;

  const pricing = useMemo(() => {
    if (!activeTechnique) return null;
    try {
      return calculateLinePricing({
        product,
        quantity,
        technique: activeTechnique,
        printPositions: 1,
        variant: selectedVariant,
      });
    } catch {
      return null;
    }
  }, [product, quantity, activeTechnique, selectedVariant]);

  const stockAnalysis = useMemo(() => {
    if (!activeTechnique) return null;
    const inventoryAvailable = inventoryByVariantId[variantId] ?? 0;
    try {
      return analyzeStock({
        inventoryAvailable,
        requiredQuantity: quantity,
        requiredDate: new Date(requiredDate),
        leadTimeDaysReorder: product.leadTimeDaysReorder,
        personalizationDays: activeTechnique.extraLeadDays,
      });
    } catch {
      return null;
    }
  }, [
    activeTechnique,
    inventoryByVariantId,
    variantId,
    quantity,
    requiredDate,
    product.leadTimeDaysReorder,
  ]);

  // Imagen principal antes de subir un logo.
  const previewImage = useMemo(() => {
    return selectedVariant?.image ?? product.featuredImage;
  }, [selectedVariant, product.featuredImage]);

  // Imagen de personalización configurada en Shopify.
  // El metafield utiliza posiciones desde 1 y el array desde 0.
  const personalizationImage = useMemo(() => {
    const position = product.personalizationImagePosition;

    if (
      activeTechnique?.id === "laser" &&
      typeof position === "number" &&
      Number.isInteger(position) &&
      position >= 1 &&
      position <= product.images.length
    ) {
      return product.images[position - 1];
    }

    // Mantener las imágenes específicas de las zonas de impresión
    // para productos sin metacampo o con otras técnicas.
    if (selectedArea?.imageUrl?.includes("cdn.shopify.com/s/")) {
      return {
        url: selectedArea.imageUrl,
        altText: `${product.title} · ${selectedArea.label}`,
        width: 1200,
        height: 1200,
      };
    }

    return previewImage;
  }, [
    product.personalizationImagePosition,
    product.images,
    product.title,
    activeTechnique?.id,
    selectedArea,
    previewImage,
  ]);

  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
      {/* Columna izquierda: preview Konva sticky */}
      <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <LivePreview
          ref={previewRef}
          productImage={previewImage}
          allImages={product.images.length > 0 ? product.images : [product.featuredImage]}
          personalizationImage={personalizationImage}
          area={selectedArea}
          logoUrl={isNoPersonalization ? null : logo?.previewUrl ?? null}
          hideLogoPrompt={isNoPersonalization}
        />
      </div>

      {/* Columna derecha: logo + selectores + pricing + stock */}
      <div className="min-w-0 space-y-10">
        {/* Paso 1: sube tu logo. Escondido cuando la técnica
            es "Sin personalización". */}
        {!isNoPersonalization && (
          <LogoUploader logo={logo} onChange={setLogo} />
        )}

        {product.variants.length > 0 && (
          <VariantSelector
            variants={product.variants}
            selectedId={variantId}
            onChange={setVariantId}
          />
        )}

        {/* La zona de impresión no aplica cuando no hay personalización. */}
        {!isNoPersonalization && product.printAreas.length > 0 && (
          <PrintAreaSelector
            areas={product.printAreas}
            selectedId={areaId}
            onChange={setAreaId}
          />
        )}

        {/* Orden del flujo:
            técnica → fecha → cantidad → cotizador en vivo → contexto. */}

        {activeTechnique && (
          <PrintTechniqueSelector
            techniques={product.printTechniques}
            selectedId={activeTechnique.id}
            onChange={setTechniqueId}
            availableForAreaId={areaId}
          />
        )}

        <DateSelector value={requiredDate} onChange={setRequiredDate} />

        <QuantityStepper
          value={quantity}
          minQty={product.minQty}
          onChange={setQuantity}
          nextBreak={pricing?.nextBreak ?? null}
        />

        {pricing && (
          <PricingPanel
            pricing={pricing}
            quantity={quantity}
            volumePricing={product.volumePricing}
            onJumpToQuantity={setQuantity}
          />
        )}

        {stockAnalysis && (
          <StockAnalysis
            analysis={stockAnalysis}
            requiredDate={new Date(requiredDate)}
          />
        )}

        {/* Contexto al final: no afecta pricing ni stock. */}
        <OccasionSelector value={occasion} onChange={setOccasion} />

        <AddToQuoteButton
          product={product}
          variant={selectedVariant}
          technique={activeTechnique}
          area={selectedArea}
          quantity={quantity}
          requiredDate={requiredDate}
          occasion={occasion}
          pricing={pricing}
          logo={isNoPersonalization ? null : logo}
          captureMockup={() =>
            isNoPersonalization
              ? null
              : previewRef.current?.captureMockup() ?? null
          }
        />
      </div>
    </div>
  );
}
