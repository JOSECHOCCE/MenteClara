# CM-EVA-008 — Exponer y mostrar historial propio

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-006](CM-EVA-006.md), [CM-IDN-004](CM-IDN-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-EVAL-08](../../02-requisitos-funcionales-campusmente.md), [RNF-PRI-03](../../03-requisitos-no-funcionales-campusmente.md), [HU-EVAL-06](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

GET /assessments/mine y /:id paginados; conservar versión histórica; política de consulta después de revocación documentada sin nuevas evaluaciones.

## Verificación de aceptación

StudentB/admin no ve detalle; cambio de reglas no altera resultado anterior; historial distingue CRISIS_ROUTED.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-EVAL-08/CA-01 | Solo el propietario puede consultar sus evaluaciones. |
| RF-EVAL-08/CA-02 | El sistema muestra fecha, tipo de evaluación y resultado orientativo. |
| RF-EVAL-08/CA-03 | El sistema no permite que un administrador no clínico consulte el detalle individual. |
| RNF-PRI-03/CA-01 | Las respuestas no duplican correo o nombre del estudiante. |
| RNF-PRI-03/CA-02 | El acceso a datos de identidad y evaluación está segmentado por permiso. |
| RNF-PRI-03/CA-03 | La documentación explica los límites de seudonimización. |
| HU-EVAL-06/CA-01 | Escenario: Consulta propia Dado que el estudiante tiene evaluaciones procesadas Cuando abre su historial Entonces ve únicamente sus evaluaciones, fechas y resultados orientativos. |
| HU-EVAL-06/CA-02 | Escenario: Intento de acceso ajeno Dado que un usuario manipula un identificador de evaluación Cuando intenta consultar una evaluación de otro estudiante Entonces el backend deniega el acceso Y no revela datos de la evaluación solicitada. |

## Superficies de edición propuestas

- `apps/api/src/assessment/**`
- `apps/web/app/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
