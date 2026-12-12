# API pública de MenteClara en Workers

Este adaptador independiente sirve únicamente solicitudes GET a `/health`,
`/api/v1/public/faculties`, `/api/v1/public/guide/steps` y `/api/v1/public/guide/status`.
La sonda solo comprueba el proceso. La guía devuelve 404 cuando falta el registro de estado.
La API de NestJS sigue atendiendo las operaciones privadas. No redirigir el frontend completo a este Worker.

## Verificación local

Desde la raíz, compilar primero `pnpm --filter @campusmente/contracts build`.
Ejecutar `pnpm --filter @campusmente/worker build` para simular el despliegue con un identificador ficticio.
El paquete usa su propia CLI cf. La simulación no acredita conectividad remota.
Ejecutar `pnpm --filter @campusmente/worker test` para verificar la frontera HTTP.
La prueba de integración necesita `MC_LOCAL_DB` con una URL PostgreSQL de 127.0.0.1 y el catálogo local cargado.

## Conexión prevista

Usar `MC_HYPERDRIVE_ID` con el identificador propio de MenteClara, nunca una URL o contraseña.
El recurso debe usar TLS, caché de consultas desactivada y un rol con lectura limitada a
`faculties`, `schools`, `wellness_guide_steps` y `service_status`.
El Worker no expone una URL pública. Su consumidor previsto es el gateway mediante un Service Binding.
Para revertir esta etapa local se puede retirar el paquete y sus entradas del lockfile sin modificar NestJS.
