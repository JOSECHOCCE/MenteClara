# CM-CRI-004 — Registrar eventos y acknowledgement mínimos

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CRI-002](CM-CRI-002.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CRISIS-06](../../02-requisitos-funcionales-campusmente.md), [HU-CRISIS-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear evento con fuente/regla/protocolo, nunca narrativa; acknowledgement referencia evento propio o guía manual; distinguir visualización de atención humana.

## Verificación de aceptación

Acknowledge no marca resolución clínica; usuario ajeno no cambia evento; auditoría no contiene texto crítico.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CRISIS-06/CA-01 | El evento contiene fecha, tipo de regla y estado de atención técnica, sin almacenar contenido innecesario. |
| RF-CRISIS-06/CA-02 | El acceso al evento está restringido. |
| RF-CRISIS-06/CA-03 | El evento no se expone en métricas públicas o agregadas con riesgo de reidentificación. |
| HU-CRISIS-04/CA-01 | Escenario: Registro mínimo Dado que se activa un flujo de crisis Cuando el sistema presenta la pantalla prioritaria Entonces registra fecha, tipo de regla y estado técnico Pero no guarda texto sensible completo ni lo incluye en métricas públicas. |

## Superficies de edición propuestas

- `apps/api/src/crisis/**`
- `prisma/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
