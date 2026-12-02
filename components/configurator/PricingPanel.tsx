
"use client";

import { useState } from "react";
import { formatCLP } from "@/lib/utils/money";
import type { LinePricing } from "@/lib/quote/types";
import type { VolumeBreak } from "@/lib/shopify/types";
import { cn } from "@/lib/utils/cn";

type Props = {
  pricing: LinePricing;
  quantity: number;
  volumePricing: VolumeBreak[];
  onJumpToQuantity?: (q: number) => void;
};

type PriceDetail = {
  label: string;
  net: number;
  iva: number;
  gross: number;
  total?: boolean;
};

export function PricingPanel({
  pricing,
  quantity,
  volumePricing,
  onJumpToQuantity,
}: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const unitTotal =
    pricing.unitPriceNet + pricing.customizationUnitPrice;

  const sortedBreaks = [...volumePricing].sort(
    (a, b) => a.minQty - b.minQty,
  );

  const hasCustomization =
    pricing.customizationUnitPrice > 0;

  const makeDetail = (
    label: string,
    net: number,
    total = false,
  ): PriceDetail => {
    const iva = Math.round(net * 0.19);

    return {
      label,
      net,
      iva,
      gross: net + iva,
      total,
    };
  };

  const unitDetails: PriceDetail[] = [
    makeDetail("Producto", pricing.unitPriceNet),
  ];

  if (hasCustomization) {
    unitDetails.push(
      makeDetail(
        "Personalización",
        pricing.customizationUnitPrice,
      ),
    );
  }

  if (hasCustomization) {
    unitDetails.push(
      makeDetail("Total unitario", unitTotal, true),
    );
  }

  const purchaseDetails: PriceDetail[] = [
    makeDetail(
      "Productos",
      pricing.unitPriceNet * quantity,
    ),
  ];

  if (hasCustomization) {
    purchaseDetails.push(
      makeDetail(
        "Personalización",
        pricing.customizationUnitPrice * quantity,
      ),
    );
  }

  if (pricing.setupFee > 0) {
    purchaseDetails.push(
      makeDetail("Preparación", pricing.setupFee),
    );
  }

  // Conserva los subtotales y totales del motor de
  // cotización, incluyendo posibles ajustes.
  const calculatedNet = purchaseDetails.reduce(
    (sum, item) => sum + item.net,
    0,
  );

  const netDifference =
    pricing.subtotalNet - calculatedNet;

  if (Math.abs(netDifference) > 0.001) {
    purchaseDetails.push(
      makeDetail("Ajuste", netDifference),
    );
  }

  // Reconcilia diferencias de redondeo del IVA.
  const calculatedIva = purchaseDetails.reduce(
    (sum, item) => sum + item.iva,
    0,
  );

  const ivaDifference = pricing.iva - calculatedIva;

  if (ivaDifference !== 0 && purchaseDetails.length > 0) {
  const last =
    purchaseDetails[purchaseDetails.length - 1];

  if (last) {
    last.iva += ivaDifference;
    last.gross = last.net + last.iva;
  }
}

  purchaseDetails.push({
    label: "Total compra",
    net: pricing.subtotalNet,
    iva: pricing.iva,
    gross: pricing.totalGross,
    total: true,
  });

  return (
    <section className="rounded-bolg-card border border-bolg-border bg-[#F7F7F7] p-4 sm:p-6">
      <header>
        <p className="text-xs uppercase tracking-[0.2em] text-bolg-text/60">
          Tu cotización
        </p>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-bolg-heading text-4xl font-light tracking-tight text-bolg-text">
            {formatCLP(unitTotal)}
          </span>

          <span className="font-bolg-body text-sm text-bolg-text/60">
            / unidad + IVA
          </span>
        </div>

        <p className="mt-2 font-bolg-body text-sm normal-case tracking-normal text-bolg-text/70">
          {quantity} unidades
          {" · "}
          {hasCustomization
            ? "Personalización incluida"
            : "Sin personalización"}
        </p>

        {pricing.setupFee > 0 && (
          <p className="mt-1 font-bolg-body text-xs normal-case tracking-normal text-bolg-text/60">
            No incluye costo único de preparación.
          </p>
        )}
      </header>

      {(pricing.savingsVsRegularNet ?? 0) > 0 && (
        <div className="mt-5 inline-flex flex-wrap items-center gap-2 rounded-bolg-button bg-bolg-text px-3 py-2 text-[10px] uppercase tracking-[0.15em] text-bolg-button-text">
          <span
            className="h-1.5 w-1.5 rounded-full bg-emerald-400"
            aria-hidden
          />
          Ahorras{" "}
          {formatCLP(pricing.savingsVsRegularNet ?? 0)}
          {" + IVA vs. precio regular"}
        </div>
      )}

      {/* Desglose desplegable: desktop, tablet y mobile */}
      <div className="mt-5 border-t border-bolg-border">
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls="price-details"
          onClick={() => setDetailsOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-3 py-4 text-left font-bolg-body text-sm text-bolg-text"
        >
          <span>
            {detailsOpen
              ? "Ocultar detalle de precios"
              : "Ver detalle de precios"}
          </span>

          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn(
              "shrink-0 transition-transform duration-200",
              detailsOpen && "rotate-180",
            )}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <div
          id="price-details"
          hidden={!detailsOpen}
        >
          <div className="hidden space-y-6 pb-5 lg:block">
            <DetailTable
              title="Precio por unidad"
              details={unitDetails}
            />
            <DetailTable
              title={`Resumen de compra · ${quantity} unidades`}
              details={purchaseDetails}
            />
          </div>
          <div className="space-y-6 pb-5 lg:hidden">
            <MobileDetails
              title="Precio por unidad"
              details={unitDetails}
            />

            <MobileDetails
              title={`Resumen de compra · ${quantity} unidades`}
              details={purchaseDetails}
            />
          </div>
        </div>
      </div>

      {/* Resumen final siempre visible */}
      <div className="space-y-2 border-t border-bolg-border pt-5 font-bolg-body text-sm normal-case tracking-normal">
        <Row
          label="Subtotal neto"
          value={formatCLP(pricing.subtotalNet)}
        />

        <Row
          label="IVA (19%)"
          value={formatCLP(pricing.iva)}
          muted
        />
      </div>

      <div className="mt-4 border-t border-bolg-border pt-4">
        <p className="text-[10px] uppercase tracking-[0.18em] text-bolg-text/60">
          Total IVA incluido
        </p>

        <p className="mt-2 font-bolg-heading text-4xl font-light tracking-tight text-bolg-text">
          {formatCLP(pricing.totalGross)}
        </p>
      </div>

      {/* Próximo descuento por volumen */}
      {pricing.nextBreak &&
        pricing.nextBreak.savings > 0 &&
        onJumpToQuantity && (
          <button
            type="button"
            onClick={() =>
              onJumpToQuantity(
                pricing.nextBreak!.minQty,
              )
            }
            className="mt-6 flex w-full flex-col gap-3 rounded-bolg-button border border-bolg-text/40 bg-white px-4 py-4 text-left text-bolg-text transition hover:border-bolg-text hover:bg-bolg-text/5"
          >
            <span className="flex w-full items-center justify-between gap-3">
              <span className="text-xs font-medium uppercase tracking-[0.18em]">
                Sube a {pricing.nextBreak.minQty} unidades
              </span>

              <span aria-hidden="true" className="text-lg">
                →
              </span>
            </span>

            <span className="flex w-full flex-col gap-2 border-t border-bolg-text/15 pt-3">
              <span className="flex items-center justify-between gap-2 text-xs">
                <span>Ahorro unitario</span>

                <span className="shrink-0 font-semibold">
                  {formatCLP(
                    pricing.unitPriceNet -
                      pricing.nextBreak.unitPriceNet,
                  )} + IVA
                </span>
              </span>

              <span className="flex items-center justify-between gap-2 text-xs">
                <span>Ahorro total por volumen</span>

                <span className="shrink-0 font-semibold">
                  {formatCLP(
                    pricing.nextBreak.savings,
                  )} + IVA
                </span>
              </span>
            </span>
          </button>
        )}

      {/* Tabla de descuentos por volumen */}
      {sortedBreaks.length > 0 && (
        <div className="mt-6 border-t border-bolg-border pt-5">
          <p className="text-[10px] uppercase tracking-[0.18em] text-bolg-text/60">
            Precios por volumen
          </p>

          <p className="mt-2 font-bolg-body text-xs normal-case tracking-normal text-bolg-text/60">
            Precio unitario neto del producto,
            sin personalización.
          </p>

          <ul className="mt-3 space-y-1.5">
            {sortedBreaks.map((b) => {
              const isActive =
                b.minQty ===
                pricing.appliedBreak.minQty;

              return (
                <li key={b.minQty}>
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      onJumpToQuantity?.(b.minQty)
                    }
                    className={cn(
                      "flex w-full items-baseline justify-between gap-3 rounded-[3px] px-3 py-2.5 text-left transition",
                      isActive
                        ? "bg-bolg-text text-bolg-button-text"
                        : "bg-white text-bolg-text/70 hover:bg-bolg-image-bg-dark hover:text-bolg-button-text",
                    )}
                  >
                    <span className="text-[11px] uppercase tracking-[0.12em]">
                      {b.minQty}+ unidades
                    </span>

                    <span className="shrink-0 font-bolg-body text-sm tracking-normal">
                      {formatCLP(b.unitPriceNet)}
                      <span className="opacity-60">
                        {" "}/u
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/* Tabla de precios para desktop */

function DetailTable({
  title,
  details,
}: {
  title: string;
  details: PriceDetail[];
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.18em] text-bolg-text/60">
        {title}
      </p>

      <table className="mt-3 w-full border-collapse font-bolg-body text-xs normal-case tracking-normal">
        <thead>
          <tr className="border-b border-bolg-border text-bolg-text/55">
            <th
              scope="col"
              className="pb-3 pr-2 text-left font-normal"
            >
              Concepto
            </th>

            <th
              scope="col"
              className="px-1 pb-3 text-right font-normal"
            >
              Neto
            </th>

            <th
              scope="col"
              className="px-1 pb-3 text-right font-normal"
            >
              IVA
            </th>

            <th
              scope="col"
              className="pb-3 pl-1 text-right font-normal"
            >
              IVA incluido
            </th>
          </tr>
        </thead>

        <tbody>
          {details.map((item) => (
            <tr
              key={item.label}
              className={cn(
                "border-b border-bolg-border last:border-b-0",
                item.total
                  ? "font-medium text-bolg-text"
                  : "text-bolg-text/80",
              )}
            >
              <th
                scope="row"
                className="py-3 pr-2 text-left font-inherit"
                style={{ fontWeight: "inherit" }}
              >
                {item.label}
              </th>

              <td className="whitespace-nowrap px-1 py-3 text-right tabular-nums">
                {formatCLP(item.net)}
              </td>

              <td className="whitespace-nowrap px-1 py-3 text-right tabular-nums">
                {formatCLP(item.iva)}
              </td>

              <td className="whitespace-nowrap py-3 pl-1 text-right tabular-nums">
                {formatCLP(item.gross)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Desglose vertical para mobile */

function MobileDetails({
  title,
  details,
}: {
  title: string;
  details: PriceDetail[];
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.18em] text-bolg-text/60">
        {title}
      </p>

      <div className="mt-3 divide-y divide-bolg-border">
        {details.map((item) => (
          <div
            key={item.label}
            className="space-y-2 py-3 font-bolg-body text-sm normal-case tracking-normal"
          >
            <p
              className={cn(
                "text-bolg-text",
                item.total
                  ? "font-semibold"
                  : "font-medium",
              )}
            >
              {item.label}
            </p>

            <Row
              label="Neto"
              value={formatCLP(item.net)}
              muted
            />

            <Row
              label="IVA (19%)"
              value={formatCLP(item.iva)}
              muted
            />

            <Row
              label="IVA incluido"
              value={formatCLP(item.gross)}
              strong
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  muted,
  strong,
}: {
  label: string;
  value: string;
  muted?: boolean;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3",
        muted
          ? "text-bolg-text/60"
          : "text-bolg-text",
        strong && "font-medium",
      )}
    >
      <span>{label}</span>

      <span className="shrink-0 whitespace-nowrap text-right tabular-nums">
        {value}
      </span>
    </div>
  );
}
