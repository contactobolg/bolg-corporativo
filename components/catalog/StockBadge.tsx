
import { cn } from "@/lib/utils/cn";

export type StockScenario =
  | "ready"
  | "partial"
  | "on_demand"
  | "unknown";

type Props = {
  scenario: StockScenario;
  leadTimeDays?: number;
  className?: string;
  catalog?: boolean;
};

const COPY: Record<
  StockScenario,
  { dot: string; label: string }
> = {
  ready: {
    dot: "bg-emerald-500",
    label: "Stock inmediato",
  },
  partial: {
    dot: "bg-amber-500",
    label: "Stock parcial",
  },
  on_demand: {
    dot: "bg-sky-500",
    label: "Bajo pedido",
  },
  unknown: {
    dot: "bg-gray-400",
    label: "Stock por confirmar",
  },
};

const CATALOG_COPY: Record<StockScenario, string> = {
  ready: "Stock disponible",
  partial: "Stock insuficiente para ventas corporativas",
  on_demand: "Sin stock · Bajo pedido",
  unknown: "Stock por confirmar",
};

export function StockBadge({
  scenario,
  leadTimeDays,
  className,
  catalog = false,
}: Props) {
  const c = COPY[scenario];

  const label = catalog
    ? CATALOG_COPY[scenario]
    : c.label;

  const suffix =
    scenario === "on_demand" && leadTimeDays
      ? ` · ${leadTimeDays} d`
      : "";

  return (
    <span
      className={cn(
        "inline-flex items-start gap-1.5 text-[9px] uppercase leading-relaxed tracking-[0.14em] text-bolg-text/70 sm:gap-2 sm:text-[10px] sm:tracking-[0.2em]",
        className,
      )}
    >
      <span
        className={cn(
          "mt-[4px] h-1.5 w-1.5 shrink-0 rounded-full",
          c.dot,
        )}
        aria-hidden
      />

      <span className="min-w-0">
        {label}
        {suffix}
      </span>
    </span>
  );
}
