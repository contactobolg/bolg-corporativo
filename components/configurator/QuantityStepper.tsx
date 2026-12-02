"use client";

import { useId } from "react";
import { formatCLP } from "@/lib/utils/money";
import { cn } from "@/lib/utils/cn";

type Props = {
  value: number;
  minQty: number;
  onChange: (q: number) => void;
  nextBreak: {
    minQty: number;
    savings: number;
    savingsGross: number;
  } | null;
};

export function QuantityStepper({
  value,
  minQty,
  onChange,
  nextBreak,
}: Props) {
  const id = useId();
  const isBelowMin = value < minQty;

  const dec = () => onChange(Math.max(1, value - 1));
  const inc = () => onChange(value + 1);

  const savingsTotalNet = nextBreak?.savings ?? 0;

  const savingsUnitNet =
    nextBreak && nextBreak.minQty > 0
      ? savingsTotalNet / nextBreak.minQty
      : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label
          htmlFor={id}
          className="text-xs uppercase tracking-[0.2em] text-bolg-text/60"
        >
          Cantidad
        </label>

        <span className="text-[10px] uppercase tracking-[0.18em] text-bolg-text/50">
          Mínimo {minQty} u
        </span>
      </div>

      <div className="mt-3 flex items-stretch gap-2">
        <button
          type="button"
          onClick={dec}
          aria-label="Restar 1"
          className="flex h-12 w-12 items-center justify-center rounded-bolg-button border border-bolg-border text-2xl font-light text-bolg-text transition hover:border-bolg-text"
        >
          −
        </button>

        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          value={value}
          onChange={(e) => {
            const n = Number.parseInt(e.target.value, 10);
            onChange(Number.isFinite(n) && n > 0 ? n : 1);
          }}
          className={cn(
            "h-12 min-w-0 flex-1 rounded-bolg-input border bg-bolg-bg px-4 text-center font-bolg-heading text-2xl font-light tracking-tight outline-none focus:border-bolg-text",
            isBelowMin
              ? "border-bolg-error text-bolg-error"
              : "border-bolg-border text-bolg-text",
          )}
        />

        <button
          type="button"
          onClick={inc}
          aria-label="Sumar 1"
          className="flex h-12 w-12 items-center justify-center rounded-bolg-button border border-bolg-border text-2xl font-light text-bolg-text transition hover:border-bolg-text"
        >
          +
        </button>
      </div>

      {isBelowMin && (
        <p className="mt-2 text-xs text-bolg-error">
          Bajo el mínimo de cotización ({minQty} unidades).
          Sube para tarifa corporativa.
        </p>
      )}

      {nextBreak && savingsTotalNet > 0 && (
        <button
          type="button"
          onClick={() => onChange(nextBreak.minQty)}
          className="mt-3 flex w-full flex-col gap-3 rounded-bolg-button border border-bolg-text/40 bg-bolg-image-bg-light px-4 py-4 text-left text-bolg-text transition hover:border-bolg-text hover:bg-bolg-text/5"
        >
          <span className="flex w-full items-center justify-between gap-3">
            <span className="text-xs font-medium uppercase tracking-[0.18em]">
              Sube a {nextBreak.minQty} unidades
            </span>

            <span aria-hidden="true" className="text-lg">
              →
            </span>
          </span>

          <span className="flex w-full flex-col gap-2 border-t border-bolg-text/15 pt-3">
            <span className="flex items-center justify-between gap-2 text-xs">
              <span>Ahorro unitario</span>

              <span className="shrink-0 font-semibold">
                {formatCLP(savingsUnitNet)} + IVA
              </span>
            </span>

            <span className="flex items-center justify-between gap-2 text-xs">
              <span>Ahorro total por volumen</span>

              <span className="shrink-0 font-semibold">
                {formatCLP(savingsTotalNet)} + IVA
              </span>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
