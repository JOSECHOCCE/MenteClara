# CM-QRP-002 — Implementar selección granular y preview exacta

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-001](CM-QRP-001.md), [CM-EVA-008](CM-EVA-008.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-02](../../02-requisitos-funcionales-campusmente.md), [RF-QR-03](../../02-requisitos-funcionales-campusmente.md), [RNF-PRI-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-05](../../03-requisitos-no-funcionales-campusmente.md), [HU-QR-03](../../05-historias-de-usuario-campusmente.md), [RNF-PRI-10](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST preview con al menos un campo propio disponible; assessment/ficha opcionales; selección desmarcada; negar ORIENTATION_LEVEL sin resultado.

## Verificación de aceptación

Cliente que pide campo ajeno/prohibido falla; preview contiene exactamente valores/orden seleccionados.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-02/CA-01 | Cada campo compartible tiene control explícito de selección. |
| RF-QR-02/CA-02 | El sistema no preselecciona automáticamente contenido sensible no necesario. |
| RF-QR-02/CA-03 | El estudiante entiende qué verá el psicólogo antes de confirmar. |
| RF-QR-03/CA-01 | La vista previa coincide con lo que podrá consultar el psicólogo. |
| RF-QR-03/CA-02 | El sistema muestra vigencia y condiciones de uso del QR. |
| RF-QR-03/CA-03 | El estudiante puede regresar y editar antes de confirmar. |
| RNF-PRI-04/CA-01 | No existe compartición automática de respuestas crudas, historial LLM ni ficha sin confirmación. |
| RNF-PRI-04/CA-02 | El pase puede revocarse según la política vigente. |
| RNF-PRI-04/CA-03 | El psicólogo ve exactamente el conjunto de campos autorizados. |
| RNF-PRI-10/CA-01 | Los campos QR sensibles comienzan deseleccionados. |
| RNF-PRI-10/CA-02 | Los permisos elevados no se asignan automáticamente. |
| RNF-PRI-10/CA-03 | El historial de LLM no se comparte con psicólogos por defecto. |
| RNF-EXP-05/CA-01 | Antes de crear QR, el sistema deberá mostrar exactamente qué campos verá el psicólogo, cuándo vence el pase y si puede revocarse. |
| HU-QR-03/CA-01 | Escenario: Selección granular Dado que el estudiante inicia la creación de un QR Cuando visualiza los campos compartibles Entonces puede seleccionar o deseleccionar cada campo de forma explícita. |
| HU-QR-03/CA-02 | Escenario: Campos sensibles por defecto Dado que se cargan los campos disponibles Cuando el estudiante no realiza ninguna selección Entonces el sistema no preselecciona respuestas crudas, historial LLM ni notas privadas. |
| HU-QR-03/CA-03 | Escenario: Vista previa Dado que el estudiante eligió campos Cuando solicita continuar Entonces el sistema muestra una vista previa exacta de lo que verá el psicólogo. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
