
"use client";

import { useMemo, useRef, useState } from "react";
import type { CorporateProduct } from "@/lib/shopify/types";
import { NO_PERSONALIZATION_TECHNIQUE_ID } from "@/lib/shopify/types";
import { calculateLinePricing } from "@/lib/quote/pricing";
import { deliveryEstimate, validDate, regions, destinations, formatCivil, type DeliveryPolicy } from "@/lib/delivery/calendar";
import { VariantSelector } from "./VariantSelector";
import { PrintAreaSelector } from "./PrintAreaSelector";
import { PrintTechniqueSelector } from "./PrintTechniqueSelector";
import { QuantityStepper } from "./QuantityStepper";
import { DateSelector, OccasionSelector } from "./TimelineSelector";
import { PricingPanel } from "./PricingPanel";

import { LogoUploader, type LogoState } from "./LogoUploader";
import { LivePreview, type LivePreviewHandle } from "./LivePreview";
import { AddToQuoteButton } from "./AddToQuoteButton";

type Props = {
  product: CorporateProduct;
  inventoryByVariantId: Record<string, number>;
  deliveryPolicy: DeliveryPolicy;
};

export function ProductConfigurator({ product, inventoryByVariantId, deliveryPolicy }: Props) {
  const firstVariant = product.variants[0];
  const firstArea = product.printAreas[0];
  const firstTechnique = product.printTechniques[0];

  const [variantId, setVariantId] = useState<string>(firstVariant?.id ?? "");
  const [areaId, setAreaId] = useState<string>(firstArea?.id ?? "");
  const [techniqueId, setTechniqueId] = useState<string>(firstTechnique?.id ?? "");
  const [quantity, setQuantity] = useState<number>(product.minQty);
  const [requiredDate, setRequiredDate] = useState<string>("");
  const [region,setRegion]=useState("");
  const [commune,setCommune]=useState("");
  const [flexible,setFlexible]=useState(false);
  const [assistance,setAssistance]=useState(false);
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

  const estimate = activeTechnique ? deliveryEstimate({region,commune,quantity,stock:inventoryByVariantId[variantId]??0,reorderDays:product.leadTimeDaysReorder,techniqueDays:activeTechnique.extraLeadDays,techniqueId:activeTechnique.id,policy:deliveryPolicy}) : null;
  const dateValid = !!estimate && (flexible || (requiredDate >= estimate.earliest && validDate(requiredDate)));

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
          <div className="space-y-3"><LogoUploader logo={logo} onChange={setLogo} /><label className="flex gap-2 text-sm"><input type="checkbox" checked={assistance} onChange={e=>setAssistance(e.target.checked)}/> Prefiero que BØLG me asesore con el tamaño y posición del logo</label></div>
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

        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-bolg-text/60">Destino del despacho</p>
          <select aria-label="Región" className="block h-12 w-full rounded-bolg-input border border-bolg-border bg-bolg-bg px-4 font-bolg-body text-base normal-case tracking-normal text-bolg-text outline-none focus:border-bolg-text" value={region} onChange={e=>{setRegion(e.target.value);setCommune("");}}><option value="">Selecciona región</option>{Object.entries(regions).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
          <select aria-label="Comuna" className="block h-12 w-full rounded-bolg-input border border-bolg-border bg-bolg-bg px-4 font-bolg-body text-base normal-case tracking-normal text-bolg-text outline-none focus:border-bolg-text" value={commune} disabled={!region} onChange={e=>setCommune(e.target.value)}><option value="">Selecciona comuna</option>{(destinations[region]??[]).slice().sort((a,b)=>a.name.localeCompare(b.name,"es")).map(c=><option key={c.name}>{c.name}</option>)}</select>
          {estimate && <><p className="text-sm">Primera entrega estimada: <strong>{formatCivil(estimate.earliest)}</strong></p><p className="text-xs">Plazo sujeto a confirmación del pedido, diseño y disponibilidad.</p>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={flexible} onChange={e=>setFlexible(e.target.checked)}/> No tengo una fecha fija; quiero la más cercana</label>
          {!flexible && <DateSelector value={requiredDate} onChange={setRequiredDate} min={estimate.earliest}/>}
          {!flexible && requiredDate && !dateValid && <p role="alert" className="text-sm text-bolg-error">Elige una fecha desde {formatCivil(estimate.earliest)}.</p>}</>}
        </div>

        {/* Contexto al final: no afecta pricing ni stock. */}
        <OccasionSelector value={occasion} onChange={setOccasion} />

        <AddToQuoteButton
          product={product}
          variant={selectedVariant}
          technique={activeTechnique}
          area={selectedArea}
          quantity={quantity}
          requiredDate={flexible ? "" : requiredDate}
          delivery={{region,commune,minimumDeliveryDate:estimate?.earliest??"",flexible}}
          valid={dateValid && (isNoPersonalization || assistance || !!logo)}
          designMode={isNoPersonalization ? "none" : assistance ? "assistance" : "custom"}
          getDesign={()=>previewRef.current?.getDesign()??null}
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
