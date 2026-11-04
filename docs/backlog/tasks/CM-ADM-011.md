# CM-ADM-011 — Medir satisfacción y tiempos con guion sintético

Bloque: F8. Estado inicial: **COMPLETADO**. Evidencia: [adm-011-usability-report-and-synthetic-script.md](../../evidencias/adm-011-usability-report-and-synthetic-script.md).

## Preparación

Dependencias: [CM-ADM-003](CM-ADM-003.md).

Gates: PARTICIPANTES. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-01](../../01-vision-y-definicion-campusmente.md), [RNF-USE-10](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Instrumento de usabilidad, tareas y métricas satisfacción/tiempo; datos sintéticos y observaciones minimizadas; sin convertir encuesta en instrumento clínico.

## Verificación de aceptación

Reporte de sesiones de prueba con tiempos/errores/utilidad; si no hay participantes queda pendiente, nunca inventado.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-USE-10/CA-01 | Antes de la presentación final, el sistema debería probarse con usuarios ficticios o compañeros bajo guion de prueba, registrando tareas completadas, errores, tiempo y percepción de claridad. |

## Superficies de edición propuestas

- `docs/usabilidad/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
