# CM-OPS-008 — Consolidar manuales y demostración completa

Bloque: F10. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QAL-007](CM-QAL-007.md), [CM-OPS-005](CM-OPS-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-10](../../05-historias-de-usuario-campusmente.md), [DOC-17](../../17-manual-de-usuario-campusmente.md), [DOC-18](../../18-manual-administrador-y-profesional-campusmente.md), [DOC-19](../../19-manual-demostracion-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Actualizar manuales a rutas/UI reales; guion caso ordinario/crítico/QR/profesional/seis tareas/admin; diagramas renderizados y Plan B.

## Verificación de aceptación

Demo ensayada sintética, manual coincide app; capturas de resultados ejecutados sin PASS anticipado.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| HU-QA-10/CA-01 | Escenario: Datos sintéticos Dado que se carga el ambiente de demostración Cuando se revisan usuarios, evaluaciones, fichas y QR Entonces todos los datos son ficticios y claramente identificados como demo. |
| HU-QA-10/CA-02 | Escenario: Guion de demostración Dado que se prepara presentación Cuando se ejecuta el guion Entonces se demuestra como mínimo registro, evaluación segura, crisis simulada, simulador, QR, consulta profesional y límite/degradación LLM. |

## Superficies de edición propuestas

- `docs/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
