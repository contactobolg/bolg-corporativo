
"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { CatalogSearchParams } from "./CatalogFilters";
import {
  ActiveFilters,
  getActiveFilters,
} from "./ActiveFilters";

type Props = {
  active: CatalogSearchParams;
  totalProducts: number;
  filteredCount: number;
  children: ReactNode;
};

export function CatalogFiltersMobile({
  active,
  totalProducts,
  filteredCount,
  children,
}: Props) {
  const [open, setOpen] = useState(false);

  const activeCount = getActiveFilters(active).length;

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

      <ActiveFilters
        active={active}
        className="mt-3"
      />

      {open && (
        <div className="mt-4 rounded-bolg-card border border-bolg-border bg-bolg-bg p-5">
          {children}
        </div>
      )}
    </div>
  );
}
