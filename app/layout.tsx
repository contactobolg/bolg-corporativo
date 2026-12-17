import {USE_MOCK_PRODUCTS} from "@/lib/shopify/env";
import {PREVIEW_ONLY} from "@/lib/preview-mode";
import type { Metadata } from "next";
import { Mona_Sans, Inter } from "next/font/google";
import { BrandHeader } from "@/components/brand/BrandHeader";
import { BrandFooter } from "@/components/brand/BrandFooter";
import "./globals.css";

const monaSans = Mona_Sans({
  variable: "--font-mona-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

/**
 * Inter como body font oficial de la plataforma corporativa.
 * (En bolg.cl retail se usa Basic Commercial — paga; decisión 2026-05-25:
 * la corporativa usa Inter, gratis y suficientemente cercana en feel.)
 */
const bodyFont = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  ...(PREVIEW_ONLY ? {robots:{index:false,follow:false}} : {}),
  title: {
    default: "BØLG Corporativo — Cotización de productos personalizados",
    template: "%s · BØLG Corporativo",
  },
  description:
    "Plataforma B2B de BØLG. Cotiza mochilas, botellas y productos lifestyle personalizados con tu logo. Stock real, precios por volumen y timeline garantizado.",
  metadataBase: new URL(
    process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://corporativo.bolg.cl",
  ),
  // OpenGraph + Twitter cards para previews al compartir el link (WhatsApp,
  // LinkedIn, Twitter, etc.). La imagen vive en /public/og/ — declararla acá
  // en lugar de app/opengraph-image.png hace que TODAS las rutas hijas la
  // hereden vía metadata composition. Si pusiéramos el archivo en app/, sólo
  // serviría para la ruta raíz y /catalogo, /como-funciona, etc. quedarían
  // sin preview (cada segmento necesitaría su propio archivo).
  openGraph: {
    type: "website",
    locale: "es_CL",
    siteName: "BØLG Corporativo",
    title: "BØLG Corporativo — Regalos corporativos personalizados",
    description:
      "Mochilas, botellas y accesorios BØLG personalizados con tu logo. Precios por volumen, stock real y preview de cómo se ve antes de aprobar.",
    images: [
      {
        url: "/og/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "BØLG Corporativo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BØLG Corporativo — Regalos corporativos personalizados",
    description:
      "Mochilas, botellas y accesorios BØLG personalizados con tu logo. Precios por volumen, stock real y preview de cómo se ve antes de aprobar.",
    images: ["/og/twitter-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-CL"
      className={`${monaSans.variable} ${bodyFont.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-bolg-bg text-bolg-text">
        {PREVIEW_ONLY && <div role="status" className="bg-bolg-text px-4 py-2 text-center text-xs text-white">VERSIÓN DE PRUEBA · No envía correos ni genera pedidos. Usa datos ficticios de contacto. {USE_MOCK_PRODUCTS ? "Catálogo de demostración." : "Catálogo real en modo lectura."}</div>}
        <BrandHeader />
        <main className="flex-1">{children}</main>
        <BrandFooter />
      </body>
    </html>
  );
}
