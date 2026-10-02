# CM-CNT-008 — Preparar catálogo demo y revisión de textos

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-001](CM-CNT-001.md), [CM-IDN-009](CM-IDN-009.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-LLM-12](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-01](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Seeds generales de siete categorías, FAQ presencial y seis tareas; etiquetar revisión sintética, mensajes sin diagnóstico ni promesas; matriz fuente/versión.

## Verificación de aceptación

Checklist editorial completa; ninguna aprobación demo se presenta como profesional real; cero historias de estudiantes reales.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-LLM-12/CA-01 | Cada contenido publicado conserva responsable y fecha de revisión. |
| RNF-LLM-12/CA-02 | Ningún contenido generado automáticamente se publica sin revisión/autorización. |
| RNF-USE-01/CA-01 | La interfaz, recursos, resultados y mensajes de error deberán usar español claro, respetuoso y centrado en la persona. Se evitarán etiquetas, culpabilización, dramatización innecesaria o frases que invaliden la experiencia del usuario. |

## Superficies de edición propuestas

- `prisma/**`
- `docs/contenidos/**`
- `tests/fixtures/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
