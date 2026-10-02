# CM-FND-012 — Crear infraestructura de seeds sintéticos y reset acotado

Bloque: F0. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-005](CM-FND-005.md), [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-PRI-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear registro de seeds/factories idempotentes y guard de DB demo; en F0 solo entidades ya migradas. Perfiles studentA/B, psychologistA/B, reviewer/admin y suspendido se materializan en CM-IDN-001; contenido/consentimientos en sus tareas. No insertar en tablas inexistentes.

## Verificación de aceptación

Seed inicial sobre DB vacía y repetición seguros; reset rechaza DB no demo. Cada migración posterior ejecuta su seed sintético y prueba ownership con dos usuarios.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-PRI-08/CA-01 | Los datos semilla incluyen usuarios y respuestas ficticias. |
| RNF-PRI-08/CA-02 | El repositorio no contiene información real de estudiantes. |
| RNF-PRI-08/CA-03 | Las presentaciones no incluyen información sensible real. |

## Superficies de edición propuestas

- `prisma/**`
- `scripts/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
