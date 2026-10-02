# CM-SEC-003 — Normalizar validación, errores y límites de tamaño

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-007](CM-FND-007.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-07](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-10](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PERF-09](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Validar DTOs por listas permitidas; manejar excepciones sin stacks; límites específicos de formularios y entradas LLM; códigos/documentación compartidos.

## Verificación de aceptación

Campos desconocidos y payload sobredimensionado se rechazan; error DB/proveedor redactado; no logs del body sensible.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-07/CA-01 | Formularios rechazan valores fuera de los rangos permitidos. |
| RNF-SEC-07/CA-02 | El texto del usuario no puede ejecutar scripts al visualizarse. |
| RNF-SEC-07/CA-03 | Las consultas a base de datos usan mecanismos parametrizados u ORM seguro. |
| RNF-SEC-07/CA-04 | Las cargas de archivos, si se incorporan en el futuro, se bloquearán hasta definir un control específico. |
| RNF-SEC-10/CA-01 | Un fallo de base de datos no expone SQL ni credenciales. |
| RNF-SEC-10/CA-02 | Un error de Gemini no expone prompt de sistema, API key o detalles internos. |
| RNF-SEC-10/CA-03 | El detalle técnico se registra solo en logs protegidos. |
| RNF-PERF-09/CA-01 | El sistema debería limitar la longitud de textos libres y solicitudes LLM para controlar costos, seguridad, latencia y exposición de datos. |

## Superficies de edición propuestas

- `apps/api/src/common/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
