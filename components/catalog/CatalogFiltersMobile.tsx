
"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { CatalogSearchParams } from "./CatalogFilters";

type Props = {
  active: CatalogSearchParams;
  totalProducts: number;
  filteredCount: number;
  children: ReactNode;
};

type ActiveFilter = {
  key: keyof CatalogSearchParams;
  label: string;
};

const STOCK_LABELS: Record<string, string> = {
  available: "Con stock",
  ready: "Con stock",
  insufficient: "Stock insuficiente",
  unavailable: "Sin stock",
};

function getActiveFilters(
  active: CatalogSearchParams,
): ActiveFilter[] {
  const filters: ActiveFilter[] = [];

  const stockLabel = active.inStock
    ? STOCK_LABELS[active.inStock]
    : undefined;

  if (stockLabel) {
    filters.push({
      key: "inStock",
      label: stockLabel,
    });
  }

  if (active.category) {
    filters.push({
      key: "category",
      label: active.category,
    });
  }

  if (active.technique) {
    filters.push({
      key: "technique",
      label: active.technique,
    });
  }

  if (active.sort === "price_asc") {
    filters.push({
      key: "sort",
      label: "Precio: menor a mayor",
    });
  }

  return filters;
}

function removeFilterHref(
  active: CatalogSearchParams,
  key: keyof CatalogSearchParams,
): string {
  const params = new URLSearchParams();

  if (active.inStock && key !== "inStock") {
    params.set("inStock", active.inStock);
  }

  if (active.category && key !== "category") {
    params.set("category", active.category);
  }

  if (active.technique && key !== "technique") {
    params.set("technique", active.technique);
  }

  if (active.sort === "price_asc" && key !== "sort") {
    params.set("sort", active.sort);
  }

  const query = params.toString();

  return query
    ? `/catalogo?${query}`
    : "/catalogo";
}

export function CatalogFiltersMobile({
  active,
  totalProducts,
  filteredCount,
  children,
}: Props) {
  const [open, setOpen] = useState(false);

  const activeFilters = getActiveFilters(active);
  const activeCount = activeFilters.length;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex w-full items-center justify-between gap-3 rounded-bolg-button border border-bolg-border bg-bolg-bg px-4 py-3 text-left transition",
          open && "border-bolg-text",
        )}
        aria-expanded={open}
      >
        <span className="flex items-center gap-3">
          <svg
            width="14"
            height="12"
            viewBox="0 0 14 12"
            fill="none"
            aria-hidden
          >
            <path
              d="M0 1h14M2 6h10M5 11h4"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>

          <span className="text-xs uppercase tracking-[0.2em] text-bolg-text">
            Filtros
          </span>

          {activeCount > 0 && (
            <span className="rounded-full bg-bolg-text px-2 py-0.5 text-[10px] font-medium text-bolg-button-text">
              {activeCount}
            </span>
          )}
        </span>

        <span className="font-bolg-body text-xs tracking-normal text-bolg-text/60">
          {filteredCount} de {totalProducts}
        </span>
      </button>

      {/* Filtros activos siempre visibles */}
      {activeCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {activeFilters.map((filter) => (
            <Link
              key={filter.key}
              href={
                removeFilterHref(
                  active,
                  filter.key,
                ) as never
              }
              scroll={false}
              aria-label={`Eliminar filtro: ${filter.label}`}
              className="inline-flex max-w-full items-center gap-2 rounded-sm border border-bolg-border bg-bolg-text/[0.03] px-3 py-2 font-bolg-body text-[11px] normal-case tracking-normal text-bolg-text/80 transition hover:border-bolg-text"
            >
              <span className="min-w-0">
                {filter.label}
              </span>

              <svg
                width="10"
                height="10"
                viewBox="0 0 12 12"
                fill="none"
                className="shrink-0"
                aria-hidden
              >
                <path
                  d="M2 2L10 10M10 2L2 10"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </Link>
          ))}

          <Link
            href="/catalogo"
            scroll={false}
            onClick={() => setOpen(false)}
            className="px-1 py-2 font-bolg-body text-[11px] normal-case tracking-normal text-bolg-text/60 underline underline-offset-4 transition hover:text-bolg-text"
          >
            Limpiar filtros
          </Link>
        </div>
      )}

      {open && (
        <div className="mt-4 rounded-bolg-card border border-bolg-border bg-bolg-bg p-5">
          {children}
        </div>
      )}
    </div>
  );
}
