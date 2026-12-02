
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import type { CorporateProduct } from "@/lib/shopify/types";

export type CatalogSearchParams = {
  category?: string;
  technique?: string;
  inStock?: string;
  sort?: "price_asc" | "price_desc";
};

type Props = {
  products: CorporateProduct[];
  active: CatalogSearchParams;
};

export function CatalogFilters({ products, active }: Props) {
  const categories = Array.from(
    new Set(products.map((p) => p.category)),
  ).sort();

  const techniques = Array.from(
    new Set(
      products.flatMap((p) =>
        p.printTechniques.map((t) => t.label),
      ),
    ),
  ).sort();

  return (
    <aside className="space-y-10">
      <FilterGroup
        label="Categoría"
        items={[
          {
            label: "Todas",
            value: undefined,
            active: !active.category,
          },
          ...categories.map((c) => ({
            label: c,
            value: c,
            active: active.category === c,
          })),
        ]}
        paramKey="category"
        current={active}
      />

      <FilterGroup
        label="Técnica de impresión"
        items={[
          {
            label: "Todas",
            value: undefined,
            active: !active.technique,
          },
          ...techniques.map((t) => ({
            label: t,
            value: t,
            active: active.technique === t,
          })),
        ]}
        paramKey="technique"
        current={active}
      />

      <FilterGroup
        label="Stock"
        items={[
          {
            label: "Todos",
            value: undefined,
            active: ![
              "available",
              "insufficient",
              "unavailable",
              "ready",
            ].includes(active.inStock ?? ""),
          },
          {
            label: "Con stock",
            value: "available",
            active:
              active.inStock === "available" ||
              active.inStock === "ready",
          },
          {
            label: "Stock insuficiente",
            value: "insufficient",
            active: active.inStock === "insufficient",
          },
          {
            label: "Sin stock",
            value: "unavailable",
            active: active.inStock === "unavailable",
          },
        ]}
        paramKey="inStock"
        current={active}
      />

      <FilterGroup
        label="Ordenar por"
        items={[
          {
            label: "Precio: mayor a menor",
            value: undefined,
            active:
              !active.sort || active.sort === "price_desc",
          },
          {
            label: "Precio: menor a mayor",
            value: "price_asc",
            active: active.sort === "price_asc",
          },
        ]}
        paramKey="sort"
        current={active}
      />
    </aside>
  );
}

type FilterItem = {
  label: string;
  value: string | undefined;
  active: boolean;
};

function FilterGroup({
  label,
  items,
  paramKey,
  current,
}: {
  label: string;
  items: FilterItem[];
  paramKey: keyof CatalogSearchParams;
  current: CatalogSearchParams;
}) {
  return (
    <div>
      <h3 className="text-xs uppercase tracking-[0.2em] text-bolg-text/60">
        {label}
      </h3>

      <ul className="mt-4 space-y-2">
        {items.map((item) => {
          const next: CatalogSearchParams = {
            ...current,
            [paramKey]: item.value,
          };

          const qs = buildQuery(next);
          const href = qs ? `/catalogo?${qs}` : "/catalogo";

          return (
            <li key={`${paramKey}-${item.label}`}>
              <Link
                href={href as never}
                className={cn(
                  "block py-1 font-bolg-body text-sm normal-case tracking-normal transition",
                  item.active
                    ? "text-bolg-text underline underline-offset-4"
                    : "text-bolg-text/60 hover:text-bolg-text",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function buildQuery(p: CatalogSearchParams): string {
  const sp = new URLSearchParams();

  if (p.category) sp.set("category", p.category);
  if (p.technique) sp.set("technique", p.technique);
  if (p.inStock) sp.set("inStock", p.inStock);

  if (p.sort === "price_asc") {
    sp.set("sort", p.sort);
  }

  return sp.toString();
}

/**
 * Estados de disponibilidad corporativa.
 */
export type CorporateStockStatus =
  | "available"
  | "insufficient"
  | "unavailable"
  | "unknown";

/**
 * Determina la disponibilidad según el stock real
 * y el mínimo de compra corporativa del producto.
 */
export function getCorporateStockStatus(
  product: CorporateProduct,
  stock: number | undefined,
): CorporateStockStatus {
  if (stock === undefined || !Number.isFinite(stock)) {
    return "unknown";
  }

  const minQty =
    Number.isFinite(product.minQty) && product.minQty > 0
      ? product.minQty
      : 10;

  if (stock <= 0) {
    return "unavailable";
  }

  if (stock < minQty) {
    return "insufficient";
  }

  return "available";
}

/**
 * Prioridad de visualización en el catálogo.
 */
const STOCK_PRIORITY: Record<CorporateStockStatus, number> = {
  available: 0,
  insufficient: 1,
  unavailable: 2,
  unknown: 3,
};

export function applyFilters(
  products: CorporateProduct[],
  p: CatalogSearchParams,
  stockByProductId: Record<string, number>,
): CorporateProduct[] {
  let out = [...products];

  const getStatus = (product: CorporateProduct) =>
    getCorporateStockStatus(
      product,
      stockByProductId[product.id],
    );

  // Filtro por categoría.
  if (p.category) {
    out = out.filter((x) => x.category === p.category);
  }

  // Filtro por técnica de personalización.
  if (p.technique) {
    out = out.filter((x) =>
      x.printTechniques.some(
        (t) => t.label === p.technique,
      ),
    );
  }

  // Filtro por disponibilidad corporativa.
  if (
    p.inStock === "available" ||
    p.inStock === "ready"
  ) {
    out = out.filter(
      (x) => getStatus(x) === "available",
    );
  } else if (p.inStock === "insufficient") {
    out = out.filter(
      (x) => getStatus(x) === "insufficient",
    );
  } else if (p.inStock === "unavailable") {
    out = out.filter(
      (x) => getStatus(x) === "unavailable",
    );
  }

  // Primero disponibilidad y después precio.
  out.sort((a, b) => {
    const stockPriority =
      STOCK_PRIORITY[getStatus(a)] -
      STOCK_PRIORITY[getStatus(b)];

    if (stockPriority !== 0) {
      return stockPriority;
    }

    if (p.sort === "price_asc") {
      return firstPrice(a) - firstPrice(b);
    }

    return firstPrice(b) - firstPrice(a);
  });

  return out;
}

function firstPrice(p: CorporateProduct): number {
  return p.volumePricing[0]?.unitPriceNet ?? 0;
}
