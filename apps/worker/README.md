# API pública de MenteClara en Workers

Este adaptador independiente sirve únicamente solicitudes GET a `/health`,
`/api/v1/public/faculties`, `/api/v1/public/guide/steps` y `/api/v1/public/guide/status`.
La sonda solo comprueba el proceso. La guía devuelve 404 cuando falta el registro de estado.
La API de NestJS sigue atendiendo las operaciones privadas. No redirigir el frontend completo a este Worker.

## Verificación local

Desde la raíz, compilar primero `pnpm --filter @campusmente/contracts build`.
Ejecutar `pnpm --filter @campusmente/worker build` para simular el despliegue con la configuración de MenteClara.
El paquete usa su propia CLI cf. La simulación no acredita conectividad remota.
Ejecutar `pnpm --filter @campusmente/worker test` para verificar la frontera HTTP.
La prueba de integración necesita `MC_LOCAL_DB` con una URL PostgreSQL de 127.0.0.1 y el catálogo local cargado.

## Conexión con Neon

El binding `HYPERDRIVE` usa el identificador de `menteclara-neon` en `cloudflare.config.ts`.
Para otro entorno se puede indicar su identificador en `MC_HYPERDRIVE_ID`. Las credenciales
permanecen en Hyperdrive. El rol `mc_public_reader` solo tiene lectura sobre
`faculties`, `schools`, `wellness_guide_steps` y `service_status`.
La caché SQL está desactivada. La prueba remota es optativa. Desde `apps/worker`, con una
sesión de Cloudflare autorizada, definir `MC_REMOTE_DB=true` solo para el proceso de desarrollo
y ejecutar `pnpm exec cf dev`. Consultar `/api/v1/public/faculties` para comprobar la conexión.
Una respuesta con una lista vacía indica que el catálogo aún no tiene datos.
Evitar el seed general de desarrollo en Neon porque también modifica cuentas y contraseñas.

El Worker no expone una URL pública. Su consumidor previsto es el gateway mediante un Service Binding.
Para revertir esta etapa local se puede retirar el paquete y sus entradas del lockfile sin modificar NestJS.
