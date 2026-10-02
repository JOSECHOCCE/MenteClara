# CM-CRI-001 — Versionar protocolo y contactos demo

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-001](CM-CNT-001.md), [CM-IDN-005](CM-IDN-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CRISIS-04](../../02-requisitos-funcionales-campusmente.md), [RF-CRISIS-07](../../02-requisitos-funcionales-campusmente.md), [HU-CRISIS-02](../../05-historias-de-usuario-campusmente.md), [HU-CRISIS-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

CRUD protocolos/contactos con fuente/responsable/verificación/vigencia; aprobación demo separada; rutas GET/list/edit/submit/publish/archive.

## Verificación de aceptación

Protocolo no revisado no publica; contactos ficticios explícitos; no inventar teléfonos reales.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CRISIS-04/CA-01 | El sistema no usa números de emergencia inventados. |
| RF-CRISIS-04/CA-02 | Cada contacto posee fecha de revisión y responsable de validación. |
| RF-CRISIS-04/CA-03 | Si no existen contactos validados en entorno de demostración, el sistema muestra claramente que debe configurarlos antes de uso real. |
| RF-CRISIS-07/CA-01 | Cada cambio exige trazabilidad de responsable, fecha y versión. |
| RF-CRISIS-07/CA-02 | No se permite publicar un contacto sin fuente o fecha de revisión. |
| HU-CRISIS-02/CA-01 | Escenario: Pantalla de crisis Dado que se activa una señal crítica Cuando el estudiante llega a la vista de crisis Entonces ve un mensaje claro que indica que CampusMente no reemplaza ayuda humana inmediata Y ve contactos/rutas con fuente y fecha de validación. |
| HU-CRISIS-02/CA-02 | Escenario: Contactos no configurados en demo Dado que el entorno no tiene contactos institucionales validados Cuando se activa la pantalla de crisis Entonces el sistema advierte que no está habilitado para uso real Y no inventa números ni contactos. |
| HU-CRISIS-03/CA-01 | Escenario: Acceso manual Dado que el estudiante está en una pantalla principal del sistema Cuando selecciona “Necesito ayuda urgente” Entonces el sistema abre la pantalla de crisis Sin exigir completar cuestionarios ni usar Gemini. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/crisis/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
