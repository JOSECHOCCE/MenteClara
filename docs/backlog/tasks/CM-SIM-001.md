# CM-SIM-001 — Modelar recorrido y escenarios publicados

Bloque: F4. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-004](CM-CNT-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-SIM-01](../../02-requisitos-funcionales-campusmente.md), [RF-SIM-02](../../02-requisitos-funcionales-campusmente.md), [RF-SIM-03](../../02-requisitos-funcionales-campusmente.md), [HU-SIM-02](../../05-historias-de-usuario-campusmente.md), [HU-SIM-03](../../05-historias-de-usuario-campusmente.md), [HU-SIM-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Vincular etapas/escenarios a versión aprobada publicada; orden encargado registro enfermería triaje espera psicología; no agenda digital.

## Verificación de aceptación

Lectura excluye contenido viejo; cada etapa refiere a contenido versionado; ninguna cita/cola digital nueva.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-SIM-01/CA-01 | El recorrido no presenta una agenda digital inexistente. |
| RF-SIM-01/CA-02 | Cada etapa indica que forma parte del proceso presencial real. |
| RF-SIM-01/CA-03 | El contenido puede ser actualizado por personal autorizado. |
| RF-SIM-02/CA-01 | Se explica el propósito de registro, enfermería, triaje y psicología. |
| RF-SIM-02/CA-02 | El contenido usa lenguaje sencillo y no estigmatizante. |
| RF-SIM-02/CA-03 | El contenido identifica información pendiente de validación institucional. |
| RF-SIM-03/CA-01 | Cada escenario ofrece orientación concreta y respetuosa. |
| RF-SIM-03/CA-02 | El simulador evita asegurar resultados clínicos o confidencialidad no confirmada. |
| RF-SIM-03/CA-03 | El estudiante puede recorrer escenarios en cualquier orden. |
| HU-SIM-02/CA-01 | Escenario: Recorrido completo Dado que el estudiante abre el simulador Cuando navega por las etapas del recorrido Entonces el sistema muestra encargado de registro, enfermería/triaje y psicología En el orden correcto del flujo presencial institucional. |
| HU-SIM-02/CA-02 | Escenario: Sin agenda digital Dado que el estudiante termina el recorrido Cuando busca una acción de atención Entonces el sistema explica que debe realizar registro presencial manual Y no ofrece una agenda digital inexistente. |
| HU-SIM-02/CA-03 | Escenario: Uso móvil Dado que el estudiante abre el simulador desde un teléfono Cuando navega por las etapas Entonces puede completar el recorrido sin desplazamiento horizontal ni controles inaccesibles. |
| HU-SIM-03/CA-01 | Escenario: Selección de preocupación Dado que el estudiante está en el simulador Cuando selecciona “No sé qué decir al encargado” Entonces el sistema muestra una explicación y frases sugeridas opcionales Sin obligarlo a revelar más información de la necesaria. |
| HU-SIM-03/CA-02 | Escenario: Confidencialidad Dado que el estudiante selecciona “Tengo miedo de que me juzguen” Cuando consulta la explicación correspondiente Entonces el sistema muestra información de confidencialidad aprobada Y diferencia claramente información validada de contenido pendiente de validación. |
| HU-SIM-05/CA-01 | Escenario: Acceso por etapa Dado que el estudiante abre el simulador Cuando selecciona “Enfermería y triaje” Entonces el sistema muestra directamente esa etapa Y permite volver al recorrido completo. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/simulator/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
