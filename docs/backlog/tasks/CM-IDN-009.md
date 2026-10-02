# CM-IDN-009 — Versionar textos y aceptaciones de consentimiento

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-003](CM-IDN-003.md), [CM-FND-012](CM-FND-012.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-06](../../02-requisitos-funcionales-campusmente.md), [RNF-PRI-02](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Modelar GENERAL_PRIVACY QR_SHARING LLM_LIMITS con versiones y fechas; textos demo explícitos; contratos consulta/aceptación sin aceptación implícita.

## Verificación de aceptación

Versión nueva material exige aceptación; duplicado no cambia fecha histórica; dueño solo ve sus aceptaciones.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-06/CA-01 | El estudiante no puede iniciar una evaluación persistente sin aceptar el consentimiento vigente. |
| RF-AUTH-06/CA-02 | El sistema registra versión, fecha y hora de aceptación. |
| RF-AUTH-06/CA-03 | Una actualización relevante del consentimiento requiere una nueva aceptación. |
| RNF-PRI-02/CA-01 | Se guarda versión y marca temporal de aceptación. |
| RNF-PRI-02/CA-02 | Los cambios materiales requieren nueva aceptación. |
| RNF-PRI-02/CA-03 | El usuario puede consultar el texto vigente del consentimiento. |
| HU-AUTH-04/CA-01 | Escenario: Consentimiento requerido Dado que un estudiante no tiene consentimiento vigente Cuando intenta iniciar una evaluación, usar el copiloto o generar un QR Entonces el sistema muestra el consentimiento antes de permitir la acción. |
| HU-AUTH-04/CA-02 | Escenario: Aceptación explícita Dado que el estudiante revisa el consentimiento vigente Cuando marca aceptación y confirma Entonces el sistema registra versión, fecha y hora de aceptación Y habilita las funciones que requieren consentimiento. |
| HU-AUTH-04/CA-03 | Escenario: Rechazo Dado que el estudiante no acepta el consentimiento Cuando sale de la pantalla Entonces el sistema no permite evaluación persistente, copiloto ni QR Y mantiene solo funciones no sensibles permitidas. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/identity/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
