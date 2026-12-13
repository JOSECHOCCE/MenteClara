# API de MenteClara en Workers

El Worker web reenvía las solicitudes de la API al Worker privado. La ruta `/health` solo comprueba el proceso.

## Recuperación del análisis

La evaluación conserva un resultado inmediato. La cola `menteclara-analysis` recibe solo el identificador
de la evaluación. El consumidor vuelve a comprobar el consentimiento y excluye las alertas de crisis.
Tres fallos consecutivos de la IA, incluidas respuestas inválidas o esperas de más de 12 segundos,
abren el circuito durante 60 segundos. El siguiente intento válido lo cierra si tiene éxito.
El estado se comparte en PostgreSQL mediante la clave reservada `workers-ai:analysis`.

Cloudflare reintenta una vez después de 65 segundos. Si el segundo intento falla, el mensaje pasa a
`menteclara-analysis-dlq`. La revisión es manual. Si se decide reintentar tras resolver el incidente,
reenviar solo el identificador a la cola original. Los resultados ya completados se omiten.

## Métricas en Cloudflare

En Workers & Pages, abrir `menteclara-unsch-api` y consultar los registros de Observability.
Usar el mismo intervalo para comparar el volumen, la latencia y los errores.

| Evento | Qué revisar |
| --- | --- |
| `api_request` | Percentil 95 de `duration_ms` y proporción de respuestas con `status` de 500 a 599. Los 401 y 403 indican accesos rechazados. |
| `analysis` | Duración por intento y recuento por `outcome`. `completed` guardó la recomendación, `skipped` omitió el trabajo, `ai_unavailable` indica fallo de inferencia, `circuit_open` una pausa y `failed` otro error. |
| `analysis_enqueue_failed` | Falló el envío a la cola. El resultado inicial sigue disponible. |

Para los reintentos, filtrar `retry=true`. Si aparece `retries_exhausted=true`, comprobar en
Queues el número real de mensajes pendientes de `menteclara-analysis-dlq`.
El indicador de último intento no confirma por sí mismo la entrega en la DLQ.
En la cola principal, revisar el tamaño y la antigüedad del trabajo más antiguo.

Los eventos propios excluyen rutas, datos de sesión, texto del estudiante e identificadores.
La configuración desactiva los registros automáticos de invocación y las trazas de la API.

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
