"use server";

import { formatRut } from "@/lib/utils/rut";
import { PREVIEW_ONLY } from "@/lib/preview-mode";
import { render } from "@react-email/render";
import {getPolicy} from "@/lib/delivery/settings";
import {deliveryEstimate,resolveRequestedDate,chileToday} from "@/lib/delivery/calendar";
import {getCorporateProductByHandle} from "@/lib/shopify/storefront";
import {getInventoryLevel} from "@/lib/shopify/admin";
import { NO_PERSONALIZATION_TECHNIQUE_ID } from "@/lib/shopify/types";
import { z } from "zod";
import { Resend } from "resend";
import { renderQuotePDFBuffer } from "./pdf";
import { QuoteCreated } from "@/emails/QuoteCreated";
import { QuoteToSales } from "@/emails/QuoteToSales";
import type { CartLine } from "./storage";

/**
 * Server Action de envío de cotización.
 *
 * Flujo:
 *  1. Valida payload con Zod (cliente + carrito).
 *  2. Genera número de cotización Q-YYYYMMDD-XXX.
 *  3. Renderiza PDF con @react-pdf/renderer (server-side, sin DOM).
 *  4. Envía 2 emails vía Resend (cliente + ventas) con el PDF adjunto.
 *  5. Devuelve { ok: true, quoteNumber } o { ok: false, errors }.
 *
 * Modo dry-run exclusivo de Preview/desarrollo. En producción,
 * la ausencia de credenciales de correo se informa como error.
 */

// --- Schema -----------------------------------------------------------------

// Validación liviana del payload de línea. No re-validamos pricing porque viene
// del engine en el cliente; en Fase 5 server-side recalculamos (anti-tampering).
const CartLineSchema = z.object({
  id: z.string(),
  addedAt: z.string(),
  productId: z.string(),
  productHandle: z.string(),
  productTitle: z.string().min(1),
  productImageUrl: z.string(),
  productCategory: z.string(),
  variantId: z.string(),
  variantTitle: z.string(),
  quantity: z.number().int().positive(),
  techniqueId: z.string(),
  techniqueLabel: z.string(),
  areaId: z.string(),
  areaLabel: z.string(),
  requiredDate: z.string(),
  delivery:z.object({region:z.string(),commune:z.string(),minimumDeliveryDate:z.string(),flexible:z.boolean()}),
  designMode:z.enum(["none","assistance","custom"]),
  design:z.object({x:z.number(),y:z.number(),width:z.number().positive(),height:z.number().positive(),rotation:z.number(),widthCm:z.number().nullable(),heightCm:z.number().nullable(),imageUrl:z.string()}).nullable(),
  occasion: z.string().nullable(),
  pricing: z.object({
    unitPriceNet: z.number(),
    customizationUnitPrice: z.number(),
    setupFee: z.number(),
    subtotalNet: z.number(),
    iva: z.number(),
    totalGross: z.number(),
    appliedBreak: z.object({
      minQty: z.number(),
      unitPriceNet: z.number(),
    }),
    nextBreak: z
      .object({
        minQty: z.number(),
        unitPriceNet: z.number(),
        savings: z.number(),
        savingsGross: z.number().optional(),
      })
      .nullable(),
    savingsVsBaseline: z.number(),
    savingsVsBaselineGross: z.number().optional(),
  }),
  // Adjuntos opcionales: logo original del cliente + mockup compuesto.
  // base64 dataURL ("data:image/png;base64,...") o null si no hay logo.
  logoDataUrl: z.string().nullable().optional(),
  logoFileName: z.string().nullable().optional(),
  logoMimeType: z.string().nullable().optional(),
  mockupDataUrl: z.string().nullable().optional(),
});

// RUT chileno: 11.111.111-K (con o sin puntos/guión, dígito verificador 0-9 o K)
const RUT_REGEX = /^[0-9]{1,2}\.?[0-9]{3}\.?[0-9]{3}-?[0-9Kk]$/;

const SubmitSchema = z.object({
  companyName: z
    .string()
    .min(2, "Ingresa la razón social de la empresa")
    .max(120),
  rut: z
    .string()
    .regex(RUT_REGEX, "Formato RUT inválido (ej: 76.123.456-7)")
    .transform(formatRut),
  contactName: z.string().min(2, "Ingresa tu nombre").max(80),
  contactEmail: z.string().email("Email inválido"),
  contactPhone: z
    .string()
    .max(40)
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : null)),
  occasion: z
    .string()
    .max(120)
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : null)),
  notes: z
    .string()
    .max(2000)
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : null)),
  lines: z.array(CartLineSchema).min(1, "El carrito está vacío"),
});

export type SubmitInput = z.input<typeof SubmitSchema>;
export type PreviewFile = { filename:string; mime:string; base64:string };
export type SubmitResult =
  | { ok: true; quoteNumber: string; dryRun: boolean; previewFiles?:PreviewFile[]; previewOmitted?:string[] }
  | { ok: false; errors: Record<string, string>; formError?: string };

// --- Quote number -----------------------------------------------------------

function generateQuoteNumber(now: Date = new Date()): string {
  const civil=chileToday(now).replaceAll("-","");
  // Sufijo random de 4 chars para evitar colisiones sin storage server-side.
  // En Fase 5 (Vercel KV) reemplazamos por contador incremental atómico.
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `Q-${civil}-${suffix}`;
}

// --- Resend setup -----------------------------------------------------------

const RESEND_API_KEY = process.env.RESEND_API_KEY;
// benjamin@bolg.cl: alias en Cloudflare Email Routing que reenvía a Gmail.
// Lo usamos como FROM y como destino interno para que no haya buzones
// huérfanos: todo lo que reciba este alias llega al Gmail del fundador.
// Cuando exista un buzón comercial propio (ej: ventas@bolg.cl), lo cambiamos
// vía env vars sin tocar código.
const RESEND_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || "benjamin@bolg.cl";
const RESEND_INTERNAL_EMAIL =
  process.env.RESEND_INTERNAL_EMAIL || "benjamin@bolg.cl";
const VALIDITY_DAYS = 15;

// --- Action -----------------------------------------------------------------

export async function submitQuoteAction(
  _prevState: SubmitResult | null,
  formData: FormData,
): Promise<SubmitResult> {
  if (!PREVIEW_ONLY && !RESEND_API_KEY) {
    console.error("[submitQuoteAction] Resend no configurado");
    return { ok: false, errors: {}, formError: "El envío no está disponible en este momento. Escríbenos directamente a contacto@bolg.cl." };
  }
  // 1. Parsear payload.
  let raw: Record<string, unknown>;
  try {
    const linesJson = formData.get("linesJson");
    if(typeof linesJson==="string" && Buffer.byteLength(linesJson)>3_500_000)return {ok:false,errors:{},formError:"Los adjuntos son demasiado grandes. Reduce el tamaño de los logos o divide la cotización."};
    if (typeof linesJson !== "string") {
      return {
        ok: false,
        errors: {},
        formError: "Carrito no recibido. Recarga la página e intenta de nuevo.",
      };
    }
    raw = {
      companyName: formData.get("companyName"),
      rut: formData.get("rut"),
      contactName: formData.get("contactName"),
      contactEmail: formData.get("contactEmail"),
      contactPhone: formData.get("contactPhone") || undefined,
      occasion: formData.get("occasion") || undefined,
      notes: formData.get("notes") || undefined,
      lines: JSON.parse(linesJson),
    };
  } catch (err) {
    console.error("[submitQuoteAction] parse error", err);
    return {
      ok: false,
      errors: {},
      formError: "No pudimos leer los datos del formulario.",
    };
  }

  // 2. Validar con Zod.
  const parsed = SubmitSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !errors[key]) {
        errors[key] = issue.message;
      }
    }
    return { ok: false, errors, formError: errors.lines ? "Vuelve a configurar los productos con los datos de despacho y diseño." : undefined };
  }

  const data = parsed.data;
  try {
    const policy=await getPolicy();
    for(const line of data.lines){
      const product=await getCorporateProductByHandle(line.productHandle);
      const technique=product?.printTechniques.find(t=>t.id===line.techniqueId);
      if(!product||!technique||!product.variants.some(v=>v.id===line.variantId)||line.quantity<product.minQty)throw new Error("Producto o técnica no disponible.");
      if(technique.id!==NO_PERSONALIZATION_TECHNIQUE_ID && (line.designMode==="none" || (line.designMode==="custom" && (!line.design||!line.logoDataUrl||!line.mockupDataUrl?.startsWith("data:image/png;base64,")))))throw new Error("Falta información del mockup. Configura el producto nuevamente.");
      const stock=await getInventoryLevel(line.variantId);
      const totalQuantity=data.lines.filter(l=>l.variantId===line.variantId).reduce((sum,l)=>sum+l.quantity,0);
      const productionQuantity=data.lines.filter(l=>l.techniqueId===line.techniqueId).reduce((sum,l)=>sum+l.quantity,0);
      const estimate=deliveryEstimate({productionQuantity,region:line.delivery.region,commune:line.delivery.commune,quantity:totalQuantity,stock:stock.availableForCorporate,reorderDays:product.leadTimeDaysReorder,techniqueDays:technique.extraLeadDays,techniqueId:technique.id,policy});
      const requestedDate = estimate ? resolveRequestedDate(line.delivery.flexible ? "" : line.requiredDate, estimate.earliest) : null;
      if (!estimate || requestedDate === null) throw new Error("El destino o la fecha ya no están disponibles. Vuelve a configurar el producto.");
      line.delivery.minimumDeliveryDate=estimate.earliest;
      line.requiredDate=requestedDate;
      line.delivery.flexible=!requestedDate;
    }
  }catch(err){return {ok:false,errors:{},formError:err instanceof Error?err.message:"No pudimos validar los plazos."}}
  const createdAt = new Date();
  const quoteNumber = generateQuoteNumber(createdAt);

  // 3. Renderizar PDF.
  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await renderQuotePDFBuffer({
      quoteNumber,
      createdAt,
      validityDays: VALIDITY_DAYS,
      customer: {
        companyName: data.companyName,
        rut: data.rut,
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone ?? undefined,
      },
      lines: data.lines as CartLine[],
    });
  } catch (err) {
    console.error("[submitQuoteAction] PDF render error", err);
    return {
      ok: false,
      errors: {},
      formError:
        "No pudimos generar el PDF de la cotización. Inténtalo de nuevo o escríbenos a benjamin@bolg.cl.",
    };
  }

  // 4. Enviar emails (o dry-run en Preview/desarrollo).
  const pdfFilename = `Cotizacion-${quoteNumber}-BOLG.pdf`;

  // Construir y comprobar los adjuntos también en modo de revisión.
  const lineAttachments = buildLineAttachments(data.lines as CartLine[]);
  if (PREVIEW_ONLY) {
    try {
      const customer = { companyName:data.companyName, rut:data.rut, contactName:data.contactName, contactEmail:data.contactEmail, contactPhone:data.contactPhone };
      const lines = data.lines as CartLine[];
      const [clientHtml,salesHtml]=await Promise.all([
        render(QuoteCreated({ quoteNumber,createdAt,validityDays:VALIDITY_DAYS,customer,lines })),
        render(QuoteToSales({ quoteNumber,createdAt,customer,occasion:data.occasion,notes:data.notes,lines })),
      ]);
      console.info("[submitQuoteAction] Preview PDF y plantillas renderizados", {quoteNumber,lines:lines.length,attachments:lineAttachments.length});
      // Return the exact generated bytes only to this requester, never store or send them.
      // Bound the response below Vercel's serverless payload limit.
      const files=[
        {filename:"Correo-cliente.html",mime:"text/html;charset=utf-8",content:Buffer.from(clientHtml)},
        {filename:"Correo-interno-BOLG.html",mime:"text/html;charset=utf-8",content:Buffer.from(salesHtml)},
        {filename:pdfFilename,mime:"application/pdf",content:pdfBuffer},
        ...lineAttachments.map(file=>({...file,mime:file.filename.endsWith(".png")?"image/png":file.filename.endsWith(".json")?"application/json":"application/octet-stream"})),
      ];
      const previewFiles:PreviewFile[]=[];
      const previewOmitted:string[]=[];
      let remaining=2_900_000;
      for(const f of files){
        const base64=f.content.toString("base64");
        if(base64.length+f.filename.length+100>remaining){previewOmitted.push(f.filename);continue;}
        previewFiles.push({filename:f.filename,mime:f.mime,base64});
        remaining-=base64.length+f.filename.length+100;
      }
      return {ok:true,quoteNumber,dryRun:true,previewFiles,previewOmitted};
    } catch (err) {
      console.error("[submitQuoteAction] Preview render error", err);
      return { ok: false, errors: {}, formError:"No pudimos renderizar las plantillas de correo de prueba." };
    }
  }
  const resend = new Resend(RESEND_API_KEY);

  try {
    // Email al cliente con PDF adjunto + mockups + logo.
    const clientEmail = await resend.emails.send({
      from: `BØLG Corporativo <${RESEND_FROM_EMAIL}>`,
      to: data.contactEmail,
      replyTo: RESEND_INTERNAL_EMAIL,
      subject: `Cotización ${quoteNumber} · BØLG Corporativo`,
      react: QuoteCreated({
        quoteNumber,
        createdAt,
        validityDays: VALIDITY_DAYS,
        customer: {
          companyName: data.companyName,
          contactName: data.contactName,
          contactEmail: data.contactEmail,
        },
        lines: data.lines as CartLine[],
      }),
      attachments: [
        {
          filename: pdfFilename,
          content: pdfBuffer,
        },
        ...lineAttachments,
      ],
    });

    if (clientEmail.error) {
      console.error("[submitQuoteAction] client email error", clientEmail.error);
    }

    // Email interno a ventas (con el mismo PDF adjunto y reply-to al cliente
    // para que un "Responder" vaya directo a él).
    const salesEmail = await resend.emails.send({
      from: `BØLG Corporativo <${RESEND_FROM_EMAIL}>`,
      to: RESEND_INTERNAL_EMAIL,
      replyTo: data.contactEmail,
      subject: `[Lead] ${quoteNumber} · ${data.companyName}`,
      react: QuoteToSales({
        quoteNumber,
        createdAt,
        customer: {
          companyName: data.companyName,
          rut: data.rut,
          contactName: data.contactName,
          contactEmail: data.contactEmail,
          contactPhone: data.contactPhone,
        },
        occasion: data.occasion,
        notes: data.notes,
        lines: data.lines as CartLine[],
      }),
      attachments: [
        {
          filename: pdfFilename,
          content: pdfBuffer,
        },
        ...lineAttachments,
      ],
    });

    if (salesEmail.error) {
      console.error("[submitQuoteAction] sales email error", salesEmail.error);

    }
    if (clientEmail.error || salesEmail.error) {
      return { ok: false, errors: {}, formError: "No pudimos completar el envío de tu cotización. Escríbenos a contacto@bolg.cl mencionando este código: " + quoteNumber };
    }
  } catch (err) {
    console.error("[submitQuoteAction] resend error", err);
    return {
      ok: false,
      errors: {},
      formError:
        "Tu cotización se generó pero el envío del email falló. Escríbenos a benjamin@bolg.cl mencionando este código: " +
        quoteNumber,
    };
  }

  return { ok: true, quoteNumber, dryRun: false };
}

// --- Attachments helpers ----------------------------------------------------

type ResendAttachment = {
  filename: string;
  content: Buffer;
};

/**
 * Convierte cada línea del carrito en sus adjuntos (mockup + logo) con dedupe.
 *
 *  - Mockups: 1 por línea con logo (slug del producto en el filename para que
 *    el equipo BØLG pueda mapear rápido).
 *  - Logos: dedupe por contenido del dataUrl. Si el cliente subió el mismo
 *    archivo 3 veces (uso típico: mismo logo para varias líneas), va una
 *    sola copia con nombre "logo-1.png". Si subió 2 distintos, "logo-1" y
 *    "logo-2".
 */
function buildLineAttachments(lines: CartLine[]): ResendAttachment[] {
  const attachments: ResendAttachment[] = [];
  // Map dataUrl → ordinal asignado (1, 2, ...) para dedupe estable.
  const logoOrdinals = new Map<string, number>();

  for (const [idx, line] of lines.entries()) {
    const lineNumber = idx + 1;

    if(line.design){attachments.push({filename:`L${lineNumber}-datos-diseno.json`,content:Buffer.from(JSON.stringify({area:line.areaLabel,mode:line.designMode,canvasPixels:900,...line.design},null,2))});}
    // Mockup: uno por línea (siempre distinto por la composición con el
    // producto específico). Si captureMockup devolvió null, no agregamos.
    if (line.mockupDataUrl) {
      const buf = dataUrlToBuffer(line.mockupDataUrl);
      if (buf) {
        attachments.push({
          filename: `L${lineNumber}-mockup-${line.productHandle}.png`,
          content: buf,
        });
      }
    }

    // Logo: dedupe por contenido. Solo agregamos cuando lo vemos por primera vez.
    if (line.logoDataUrl) {
      if (!logoOrdinals.has(line.logoDataUrl)) {
        const ordinal = logoOrdinals.size + 1;
        logoOrdinals.set(line.logoDataUrl, ordinal);
        const buf = dataUrlToBuffer(line.logoDataUrl);
        if (buf) {
          const ext = extFromMime(line.logoMimeType ?? null);
          // Si hay más de un logo distinto en el carrito, los enumeramos
          // (logo-1, logo-2). Si es único, simplemente "logo-original".
          const baseName = lines.some(
            (l) =>
              l.logoDataUrl &&
              l.logoDataUrl !== line.logoDataUrl,
          )
            ? `logo-${ordinal}`
            : "logo-original";
          attachments.push({
            filename: `${baseName}${ext}`,
            content: buf,
          });
        }
      }
    }
  }

  return attachments;
}

/** Parsea "data:image/png;base64,XXXX..." → Buffer. Null si formato inválido. */
function dataUrlToBuffer(dataUrl: string): Buffer | null {
  const match = dataUrl.match(/^data:[^;]+;base64,(.+)$/);
  if (!match) return null;
  try {
    return Buffer.from(match[1]!, "base64");
  } catch {
    return null;
  }
}

/** Mime → extensión con punto (".png", ".svg"). Fallback ".bin". */
function extFromMime(mime: string | null): string {
  if (!mime) return ".bin";
  if (mime === "image/png") return ".png";
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/svg+xml") return ".svg";
  if (mime === "image/webp") return ".webp";
  return ".bin";
}
