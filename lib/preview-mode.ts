// Solo el ambiente Production de Vercel puede enviar correos reales.
// Los previews y el desarrollo local permanecen aislados por defecto.
export const PREVIEW_ONLY = process.env.VERCEL_ENV !== "production";
