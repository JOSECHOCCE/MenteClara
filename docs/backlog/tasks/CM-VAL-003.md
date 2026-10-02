# CM-VAL-003 — Aprobar tratamiento de datos y operación real

Bloque: PILOTO. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FIN-001](CM-FIN-001.md).

Gates: VALIDACION-DATOS. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [DOC-12](../../12-seguridad-y-privacidad-campusmente.md), [RNF-PRI-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PRI-06](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Definir retención/borrado/backups/soporte/responsabilidades y términos proveedor; evaluar controles adecuados al entorno real.

## Verificación de aceptación

Documentos aprobados por responsables, configuración real y validación seguridad; demo sola no desbloquea piloto.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-PRI-05/CA-01 | La política se documenta antes de piloto con datos reales. |
| RNF-PRI-05/CA-02 | Las solicitudes de eliminación/desactivación se registran. |
| RNF-PRI-05/CA-03 | Los backups, si existen, tienen una política de retención definida. |
| RNF-PRI-06/CA-01 | La documentación indica la finalidad de cada clase de dato. |
| RNF-PRI-06/CA-02 | No se habilita entrenamiento automático con contenido del usuario. |
| RNF-PRI-06/CA-03 | El diseño del adaptador Gemini evita enviar datos reales sensibles en modalidad gratuita. |

## Superficies de edición propuestas

- `docs/validacion/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
