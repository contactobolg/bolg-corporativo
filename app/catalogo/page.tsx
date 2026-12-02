
import type { Metadata } from "next";
import { listCorporateProducts } from "@/lib/shopify/storefront";
import { getProductTotalStock } from "@/lib/shopify/admin";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import {
  CatalogFilters,
  applyFilters,
  type CatalogSearchParams,
} from "@/components/catalog/CatalogFilters";
import { CatalogFiltersMobile } from "@/components/catalog/CatalogFiltersMobile";
import { ActiveFilters } from "@/components/catalog/ActiveFilters";
import Image from "next/image";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Catálogo corporativo",
  description:
    "Catálogo BØLG para empresas: mochilas, botellas, vestuario y accesorios. Cotiza con tu logo, precios por volumen y stock real.",
};

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<
    Record<string, string | string[] | undefined>
  >;
}) {
  const sp = await searchParams;
  const active = normalize(sp);
  const all = await listCorporateProducts();

  const stockEntries = await Promise.all(
    all.map(async (p) => {
      const variantIds = p.variants.map((v) => v.id);
      const total = await getProductTotalStock(variantIds);
      return [p.id, total] as const;
    }),
  );

  const stockByProductId =
    Object.fromEntries(stockEntries);

  const filtered = applyFilters(
    all,
    active,
    stockByProductId,
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-6 sm:py-8 lg:px-10 lg:py-12">

      {/* Encabezado del catálogo */}
      <header className="flex flex-col items-center border-b border-bolg-border pb-6 text-center sm:pb-8">
        <Image
          src="/brand/bolg-corporativo-lockup.png"
          alt="BØLG Corporativo"
          width={1902}
          height={936}
          priority
          className="h-20 w-auto sm:h-24 lg:h-28"
        />

        <h1 className="mt-4 font-bolg-body text-xs normal-case tracking-normal text-bolg-text/70 sm:mt-5 sm:text-sm">
          Personaliza con tu logo · Mínimo 10 unidades · Despacho a todo Chile
        </h1>
      </header>

      {/* Filtros mobile */}
      <div className="mt-6 lg:hidden">
        <CatalogFiltersMobile
          active={active}
          totalProducts={all.length}
          filteredCount={filtered.length}
        >
          <CatalogFilters
            products={all}
            active={active}
          />
        </CatalogFiltersMobile>
      </div>

      {/* Catálogo y menú lateral desktop */}
      <div className="mt-8 grid gap-12 lg:mt-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">

        {/* Menú lateral desktop */}
        <div className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <CatalogFilters
            products={all}
            active={active}
          />
        </div>

        {/* Resultados */}
        <div className="min-w-0">

          {/* Filtros activos y contador desktop */}
          <div className="mb-6 hidden min-h-9 items-center justify-between gap-4 lg:flex">
            <div className="min-w-0 flex-1">
              <ActiveFilters active={active} />
            </div>

            <span className="shrink-0 font-bolg-body text-xs normal-case tracking-normal text-bolg-text/60">
              {filtered.length} de {all.length}
            </span>
          </div>

          <ProductGrid
            products={filtered}
            stockByProductId={stockByProductId}
          />
        </div>
      </div>
    </div>
  );
}

function normalize(
  sp: Record<string, string | string[] | undefined>,
): CatalogSearchParams {
  const get = (k: string): string | undefined => {
    const v = sp[k];

    if (Array.isArray(v)) {
      return v[0];
    }

    return v;
  };

  const sort = get("sort");

  return {
    category: get("category"),
    technique: get("technique"),
    inStock: get("inStock"),
    sort: sort === "price_asc"
      ? "price_asc"
      : undefined,
  };
}
