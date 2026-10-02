# CM-FND-003 — Configurar compilación estricta y análisis estático

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [docs/evidencias/fnd-003-static-analysis.md](../../evidencias/fnd-003-static-analysis.md).

## Preparación

Dependencias: [CM-FND-002](CM-FND-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-MOD-07](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-02](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Configurar TypeScript estricto, ESLint, formato y límites de importación dominio/infraestructura; definir scripts lint typecheck format:check.

## Verificación de aceptación

Un import prohibido de Prisma/Nest en dominio se detecta con fixture temporal; configuración válida pasa lint/typecheck.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-MOD-02/CA-01 | Los módulos críticos deberán comunicarse mediante interfaces o contratos explícitos. El módulo LLM no deberá modificar directamente evaluaciones, decisiones de crisis ni datos QR. |
| RNF-MOD-07/CA-01 | El proyecto debería aplicar convenciones de formato, análisis estático, revisiones asistidas por IA y revisión humana antes de fusionar cambios críticos. |

## Superficies de edición propuestas

- `packages/config/**`
- `apps/**`
- `package.json`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
