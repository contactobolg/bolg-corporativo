# Revisión de plazos y cotizaciones
El ambiente se determina con `VERCEL_ENV`. Solo `production` habilita los envíos reales de Resend y el catálogo real obligatorio. Preview y desarrollo local conservan la protección de prueba, sin indexación ni correos reales.
Las cotizaciones Preview renderizan PDF y ambas plantillas de email. Las consultas Shopify son de lectura; si faltan las credenciales en Preview, se usa el catálogo de ejemplo.
La configuración de plazos y las sesiones usan claves KV distintas para producción y Preview. Variables necesarias: KV_REST_API_URL, KV_REST_API_TOKEN y DELIVERY_ADMIN_SECRET (32 o más caracteres aleatorios), configuradas en sus respectivos ambientes. La sesión dura 8 horas; se puede cerrar desde /admin/plazos.
Antes de publicar: validar mockups, correos de prueba, calibraciones, plazos, feriados, inicio/cierre de sesión, integraciones y separación de ambientes. Al migrar la política inicialmente, copiar la clave Preview a la clave productiva sin reemplazar un valor existente.
No introducir datos de clientes reales en Preview. No repetir la migración de política después de publicar; cada ambiente mantiene sus propios cambios.
