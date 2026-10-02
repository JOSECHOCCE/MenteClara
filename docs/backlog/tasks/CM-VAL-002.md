# CM-VAL-002 — Confirmar flujo presencial, contactos y roles UNSCH

Bloque: PILOTO. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FIN-001](CM-FIN-001.md).

Gates: VALIDACION-INSTITUCIONAL. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-01](../../01-vision-y-definicion-campusmente.md), [DOC-08](../../08-adr-campusmente.md), [DOC-18](../../18-manual-administrador-y-profesional-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Confirmar ubicación/horarios/etapas/contactos/profesionales y dominio real; mantener registro manual y triaje; pruebas de acceso institucional.

## Verificación de aceptación

Datos institucionales con fuente/responsable/fecha; no números ni dominio inventados; autorización profesional real verificable.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

Esta tarea deriva de contratos/arquitectura/operación; su verificación específica está definida arriba.

## Superficies de edición propuestas

- `docs/validacion/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
