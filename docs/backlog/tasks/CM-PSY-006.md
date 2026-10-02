# CM-PSY-006 — Verificar flujo QR profesional de extremo a extremo

Bloque: F6. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-PSY-002](CM-PSY-002.md), [CM-PSY-005](CM-PSY-005.md), [CM-QRP-010](CM-QRP-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-03](../../05-historias-de-usuario-campusmente.md), [RNF-REL-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Dos estudiantes/profesionales, selección exacta, consulta/reapertura/revocación/descarga y carreras con DB real.

## Verificación de aceptación

Casos TC-QR-REV01..08 ejecutados; seguridad de binding comprobada sin mocks de transacción.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-REL-08/CA-01 | El proyecto deberá incluir pruebas automatizadas para los componentes críticos: autenticación, RBAC, cálculo de cuestionarios, crisis, QR, filtros LLM y autorización de API. |
| HU-QA-03/CA-01 | Escenario: QR revocado Dado que un QR fue revocado Cuando se intenta consultarlo con un psicólogo autenticado Entonces el acceso se deniega Y no se muestra el resumen. |
| HU-QA-03/CA-02 | Escenario: QR manipulado Dado que se altera un carácter del token QR Cuando se intenta consultarlo Entonces el sistema no revela si existe un pase relacionado. |
| HU-QA-03/CA-03 | Escenario: Usuario sin rol Dado que un estudiante intenta usar endpoint de consulta profesional Cuando envía token válido Entonces el backend deniega acceso. |

## Superficies de edición propuestas

- `tests/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
