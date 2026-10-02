# CM-SEC-001 — Definir permisos y ownership centrales

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-005](CM-FND-005.md), [CM-FND-007](CM-FND-007.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-REL-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear matriz endpoint/rol/propiedad y guards servidor con denegación por defecto; prohibir admin no clínico de evaluaciones/fichas.

## Verificación de aceptación

Casos por cuatro roles, cuenta suspendida y studentA/B demuestran denegación; UI oculta controles sin reemplazar backend.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-03/CA-01 | Un estudiante no puede acceder a rutas del psicólogo o administrador. |
| RNF-SEC-03/CA-02 | Un administrador no clínico no puede consultar respuestas individuales de cuestionarios. |
| RNF-SEC-03/CA-03 | Un psicólogo solo puede consultar pases QR válidos y consentidos. |
| RNF-SEC-03/CA-04 | Los cambios de rol son auditables. |
| RNF-SEC-04/CA-01 | Manipular una URL o petición no permite acceder a recursos de otro rol. |
| RNF-SEC-04/CA-02 | La API valida la propiedad de cada recurso antes de devolverlo. |
| RNF-SEC-04/CA-03 | Las pruebas incluyen intentos de IDOR (Insecure Direct Object Reference). |
| RNF-REL-04/CA-01 | La misma política de acceso deberá aplicarse en interfaz, API, servicios y consulta de base de datos. La ocultación visual no reemplaza autorización. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
