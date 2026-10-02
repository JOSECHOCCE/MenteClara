# CM-QRP-010 — Construir Mis pases, descarga y revocación

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-008](CM-QRP-008.md), [CM-QRP-009](CM-QRP-009.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-06](../../02-requisitos-funcionales-campusmente.md), [RF-QR-07](../../02-requisitos-funcionales-campusmente.md), [RNF-USE-06](../../03-requisitos-no-funcionales-campusmente.md), [HU-QR-05](../../05-historias-de-usuario-campusmente.md), [HU-QR-06](../../05-historias-de-usuario-campusmente.md), [RNF-USE-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Lista/detalle/estado, recuperar PNG, confirmar revocación y explicar límite de lo ya visto; no muestra token en listados.

## Verificación de aceptación

Recorrido sesión nueva descargar/revocar; PNG deja de consultarse después de revocar; vacío/error claros.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-06/CA-01 | La revocación solicita confirmación. |
| RF-QR-06/CA-02 | Un QR revocado no puede ser consultado posteriormente. |
| RF-QR-06/CA-03 | La revocación se registra con fecha y hora. |
| RF-QR-07/CA-01 | Se muestra estado: borrador, activo, consultado, revocado o expirado. |
| RF-QR-07/CA-02 | Si fue consultado, se muestra fecha/hora y rol profesional autorizado, según política de transparencia. |
| RNF-USE-04/CA-01 | El usuario deberá poder revisar decisiones sensibles antes de confirmarlas: envío de evaluación, creación de QR, campos a compartir, revocación y eliminación. |
| RNF-USE-06/CA-01 | El sistema deberá comunicar cargas, éxito, errores, guardado, expiración QR, bloqueo LLM y estado de crisis con mensajes visibles y comprensibles. |
| HU-QR-05/CA-01 | Escenario: Revocación confirmada Dado que el estudiante posee un QR activo Cuando solicita revocarlo y confirma Entonces el sistema cambia su estado a revocado Y el token deja de permitir acceso al resumen. |
| HU-QR-05/CA-02 | Escenario: Consulta posterior Dado que un QR fue revocado Cuando un psicólogo intenta consultarlo Entonces el sistema deniega el acceso Y no revela información del resumen. |
| HU-QR-06/CA-01 | Escenario: Historial propio Dado que el estudiante tiene pases creados Cuando abre la lista de pases Entonces ve únicamente sus pases con estado, fecha de creación y vigencia. |
| HU-QR-06/CA-02 | Escenario: Pase consultado Dado que un psicólogo consultó un pase según política Cuando el estudiante revisa el estado Entonces puede ver que el pase fue consultado y la fecha/hora permitida por la política. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
