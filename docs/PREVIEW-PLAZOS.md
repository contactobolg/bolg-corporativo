# Revisión de plazos y cotizaciones
Esta rama tiene `PREVIEW_ONLY = true`: NO fusionar ni promover a producción.
Las cotizaciones renderizan PDF y ambas plantillas de email, pero nunca envían correos. Las consultas Shopify son de lectura; si faltan las credenciales, se usa el catálogo de ejemplo.
La configuración de plazos usa una clave distinta de producción en KV. Para habilitar escritura en /admin/plazos, configurar KV_REST_API_URL y KV_REST_API_TOKEN y DELIVERY_ADMIN_SECRET (32 o más caracteres aleatorios) solo en Preview, preferiblemente en un almacén separado. Sin KV se muestran valores iniciales y no se puede guardar. No introducir datos de clientes reales.
Antes de publicar: validar mockups y dos correos con datos ficticios; revisar calibraciones, plazos y feriados; establecer autenticación del panel; confirmar integraciones y separación de ambientes; retirar el bloqueo PREVIEW_ONLY solo con autorización.
