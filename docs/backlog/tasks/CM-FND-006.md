# CM-FND-006 — Separar configuración pública y secreta

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [fnd-006-config-secrets.md](../../evidencias/fnd-006-config-secrets.md).

## Preparación

Dependencias: [CM-FND-002](CM-FND-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-09](../../03-requisitos-no-funcionales-campusmente.md), [RNF-MOD-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-05](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear ejemplos web/API/CLI con placeholders; validar obligatorias al iniciar; excluir secretos Git y no compartir .env completo con navegador.

## Verificación de aceptación

Falta de variable obligatoria produce error redactado; build de web no contiene secretos sintéticos de prueba.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-09/CA-01 | El repositorio no contiene archivos `.env` reales ni claves activas. |
| RNF-SEC-09/CA-02 | Los secretos se excluyen mediante `.gitignore`. |
| RNF-SEC-09/CA-03 | La CI/CD utiliza secretos protegidos, no variables visibles en código. |
| RNF-MOD-08/CA-01 | El sistema deberá poder ejecutarse en desarrollo, pruebas y demostración mediante variables de entorno y configuración externa, sin cambios de código para secretos o URLs. |
| RNF-COMP-05/CA-01 | Las URLs, claves, base de datos, proveedor LLM, correo y modo de ejecución deberán configurarse externamente por ambiente. |

## Superficies de edición propuestas

- `.gitignore`
- `.env.example`
- `apps/web/**`
- `apps/api/**`
- `packages/config/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
