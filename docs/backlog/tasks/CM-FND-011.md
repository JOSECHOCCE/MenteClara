# CM-FND-011 — Implementar base visual y prototipos Stitch

Bloque: F0. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-002](CM-FND-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-06](../../06-arquitectura-software-campusmente.md), [RNF-USE-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-02](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear DESIGN.md y componentes accesibles; registrar prototipos Stitch de acceso/evaluación/crisis y traducir diseño a código revisado.

## Verificación de aceptación

Componentes con labels/foco y estados visibles; prototipos identificados por referencia, sin afirmar aprobación clínica.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-USE-05/CA-01 | Evaluación, simulador, QR y recursos se visualizan correctamente en ancho móvil común. |
| RNF-USE-05/CA-02 | No se requiere desplazamiento horizontal para tareas principales. |
| RNF-ACC-02/CA-01 | Los controles deberán tener etiquetas asociadas, jerarquía de encabezados coherente y elementos semánticos apropiados para lectores de pantalla. |

## Superficies de edición propuestas

- `DESIGN.md`
- `packages/ui/**`
- `apps/web/**`
- `docs/diseno/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
