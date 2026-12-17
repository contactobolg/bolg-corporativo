
"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {canQuoteQuantity, type QuantityInput} from "@/lib/utils/quantity";
import type { CorporateProduct } from "@/lib/shopify/types";
import { NO_PERSONALIZATION_TECHNIQUE_ID } from "@/lib/shopify/types";
import { calculateLinePricing } from "@/lib/quote/pricing";
import { deliveryEstimate, resolveRequestedDate, addDays, regions, destinations, formatCivil, formatCivilWeekday, productionDays, type DeliveryPolicy } from "@/lib/delivery/calendar";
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
  const defaultTechnique = product.printTechniques.find(
    (technique) => technique.id === NO_PERSONALIZATION_TECHNIQUE_ID,
  ) ?? product.printTechniques[0];

  const [variantId, setVariantId] = useState<string>(firstVariant?.id ?? "");
  const [areaId, setAreaId] = useState<string>(firstArea?.id ?? "");
  const [techniqueId, setTechniqueId] = useState<string>(defaultTechnique?.id ?? "");
  const [quantityInput, setQuantity] = useState<QuantityInput>(product.minQty);
  const quantity = Number(quantityInput);
  const quantityValid = canQuoteQuantity(quantityInput,product.minQty);
  const [useLaterDate, setUseLaterDate] = useState(false);
  const [requiredDate, setRequiredDate] = useState<string>("");
  const [region,setRegion]=useState("");
  const [commune,setCommune]=useState("");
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
    if (!activeTechnique || !quantityValid) return null;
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
  }, [product, quantity, quantityValid, activeTechnique, selectedVariant]);

  const stock = inventoryByVariantId[variantId]??0;
  const requiresReorder = quantityValid && quantity > stock;
  const availableAlternatives = requiresReorder ? product.variants.filter(v=>v.id!==variantId && (inventoryByVariantId[v.id]??0)>=quantity) : [];
  const estimate = activeTechnique && quantityValid ? deliveryEstimate({region,commune,quantity,stock,reorderDays:product.leadTimeDaysReorder,techniqueDays:activeTechnique.extraLeadDays,techniqueId:activeTechnique.id,policy:deliveryPolicy}) : null;
  const requestedDate = estimate ? resolveRequestedDate(useLaterDate ? requiredDate : "", estimate.earliest) : null;
  const dateValid = requestedDate !== null && (!useLaterDate || !!requestedDate);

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
            productionDaysFor={(t)=>productionDays(deliveryPolicy,t.id,quantityValid?quantity:product.minQty,t.extraLeadDays)}
          />
        )}



        <QuantityStepper
          value={quantityInput}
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

        <section aria-labelledby="delivery-heading" className="space-y-4">
          <h4 id="delivery-heading" className="text-xs uppercase tracking-[0.2em] text-bolg-text/60">Datos de despacho</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([
              {label:"Región",value:region,disabled:false,options:Object.entries(regions).map(([id,name])=>({id,name})),onChange:(v:string)=>{setRegion(v);setCommune("");}},
              {label:"Comuna",value:commune,disabled:!region,options:(destinations[region]??[]).slice().sort((a,b)=>a.name.localeCompare(b.name,"es")).map(c=>({id:c.name,name:c.name})),onChange:setCommune},
            ]).map(field=><label key={field.label} className="block min-w-0 text-xs text-bolg-text/60">
              {field.label}
              <div className="relative mt-1">
                <select aria-label={field.label} value={field.value} disabled={field.disabled} onChange={e=>field.onChange(e.target.value)}
                  className="block h-11 w-full appearance-none truncate rounded-bolg-input border border-neutral-200 bg-neutral-50 px-3 pr-9 font-bolg-body text-sm normal-case tracking-normal text-bolg-text outline-none focus:border-neutral-400 focus:ring-1 focus:ring-neutral-300 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-400">
                  <option value="">Selecciona {field.label.toLowerCase()}</option>
                  {field.options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
                <svg aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </div>
            </label>)}
          </div>
          {requiresReorder && <div role="status" className="rounded-bolg-input border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm leading-relaxed tracking-normal">
            <p className="font-medium text-bolg-text">Disponibilidad limitada</p>
            <p className="mt-1 text-bolg-text/75">La cantidad solicitada supera nuestro stock disponible. La fecha estimada incluye el plazo de reposición.</p>
            <p className="mt-2 text-bolg-text/75">Si necesitas recibir antes, puedes reducir la cantidad o revisar otros modelos y colores.</p>
            {availableAlternatives.length>0 && <div className="mt-3 flex flex-wrap items-center gap-2">
              {availableAlternatives.map(v=><button key={v.id} type="button" onClick={()=>setVariantId(v.id)} className="rounded-bolg-button border border-bolg-border bg-white px-3 py-2 text-xs text-bolg-text hover:border-bolg-text">Ver {v.title}</button>)}
            </div>}
            <Link href={"/catalogo?"+new URLSearchParams({inStock:"available",category:product.category}).toString()} className="mt-3 inline-block text-xs font-medium text-bolg-text underline underline-offset-4">Ver alternativas con stock</Link>
          </div>}
          {estimate && <div className="space-y-4">
            <div className="rounded-bolg-input border border-neutral-200 bg-neutral-50 px-4 py-3" aria-live="polite">
              <p className="text-[10px] uppercase tracking-[0.16em] text-bolg-text/55">Primera entrega estimada*</p>
              <p className="mt-1 font-bolg-heading text-lg font-medium tracking-normal">{formatCivilWeekday(estimate.earliest)}</p>
            </div>
            <DateSelector value={requiredDate} onChange={setRequiredDate} min={addDays(estimate.earliest, 1)}
              checked={useLaterDate} onCheckedChange={(checked) => {
                setUseLaterDate(checked);
                if (!checked) setRequiredDate("");
              }}/>
            {useLaterDate && requiredDate && !dateValid && <p role="alert" className="text-xs text-red-700">Elige una fecha posterior al {formatCivil(estimate.earliest)}.</p>}
            <p className="text-[11px] leading-relaxed tracking-normal text-neutral-500">* Plazo sujeto a confirmación del pedido, diseño y disponibilidad.</p>
          </div>}
        </section>

        {/* Contexto al final: no afecta pricing ni stock. */}
        <OccasionSelector value={occasion} onChange={setOccasion} />

        <AddToQuoteButton
          product={product}
          variant={selectedVariant}
          technique={activeTechnique}
          area={selectedArea}
          quantity={quantity}
          requiredDate={requestedDate ?? ""}
          delivery={{region,commune,minimumDeliveryDate:estimate?.earliest??"",flexible:!requestedDate}}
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
