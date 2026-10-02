# CM-FND-001 — Reconocer repositorio y registrar entorno Gentle Shell

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [docs/evidencias/entorno-inicial.md](../../evidencias/entorno-inicial.md).

## Preparación

Dependencias: ninguna; inspección inicial.

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-06](../../06-arquitectura-software-campusmente.md), [DOC-16](../../16-despliegue-y-operacion-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Identificar raíz Git y código existente; registrar versiones de Node, gestor de paquetes, Docker y Gentle Shell; preservar configuración del harness y descartar sobrescrituras de AGENTS.md.

## Verificación de aceptación

Informe de rutas, versiones y diagnóstico observado; ninguna credencial impresa y ningún archivo existente sobrescrito.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

Esta tarea deriva de contratos/arquitectura/operación; su verificación específica está definida arriba.

## Superficies de edición propuestas

- `docs/evidencias/**`
- `docs/planes/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
