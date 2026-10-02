# CM-VAL-001 — Validar instrumentos, reglas y contenido con responsables reales

Bloque: PILOTO. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FIN-001](CM-FIN-001.md).

Gates: VALIDACION-CLINICA. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-01](../../01-vision-y-definicion-campusmente.md), [DOC-08](../../08-adr-campusmente.md), [DOC-12](../../12-seguridad-y-privacidad-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Obtener versión autorizada/idioma y revisión profesional de reglas textos prompts/recursos; no simular identidad del revisor.

## Verificación de aceptación

Acta/fuentes/revisor/fecha reales adjuntos; faltantes BLOQUEAN_PILOTO y nunca reemplazados por firma de agente.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

Esta tarea deriva de contratos/arquitectura/operación; su verificación específica está definida arriba.

## Superficies de edición propuestas

- `docs/validacion/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
