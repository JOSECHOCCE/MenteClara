# CM-IDN-010 — Aplicar guards y pantallas de consentimiento

Bloque: F1. Estado: **COMPLETADO**. Evidencia: [idn-010-consent-guards-screens.md](../../evidencias/idn-010-consent-guards-screens.md).

## Preparación

Dependencias: [CM-IDN-009](CM-IDN-009.md), [CM-IDN-004](CM-IDN-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-06](../../02-requisitos-funcionales-campusmente.md), [RF-LLM-01](../../02-requisitos-funcionales-campusmente.md), [RNF-EXP-03](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-04](../../05-historias-de-usuario-campusmente.md), [HU-LLM-01](../../05-historias-de-usuario-campusmente.md), [RNF-PRI-10](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Mostrar finalidad/límites; separar sesión de consentimiento; exigir códigos por función y permitir biblioteca/simulador sin evaluación.

## Verificación de aceptación

Evaluación/LLM/QR sin consentimiento correcto denegados; recursos autenticados accesibles sin evaluación.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-06/CA-01 | El estudiante no puede iniciar una evaluación persistente sin aceptar el consentimiento vigente. |
| RF-AUTH-06/CA-02 | El sistema registra versión, fecha y hora de aceptación. |
| RF-AUTH-06/CA-03 | Una actualización relevante del consentimiento requiere una nueva aceptación. |
| RF-LLM-01/CA-01 | El estudiante acepta explícitamente el aviso antes de la primera interacción. |
| RF-LLM-01/CA-02 | El aviso incluye una ruta visible hacia ayuda profesional y crisis. |
| RF-LLM-01/CA-03 | La aceptación queda asociada a la versión vigente del aviso. |
| RNF-PRI-10/CA-01 | Los campos QR sensibles comienzan deseleccionados. |
| RNF-PRI-10/CA-02 | Los permisos elevados no se asignan automáticamente. |
| RNF-PRI-10/CA-03 | El historial de LLM no se comparte con psicólogos por defecto. |
| RNF-EXP-03/CA-01 | Antes de funciones sensibles y en resultados relevantes, CampusMente deberá comunicar que no sustituye evaluación profesional ni servicios de emergencia. |
| HU-AUTH-04/CA-01 | Escenario: Consentimiento requerido Dado que un estudiante no tiene consentimiento vigente Cuando intenta iniciar una evaluación, usar el copiloto o generar un QR Entonces el sistema muestra el consentimiento antes de permitir la acción. |
| HU-AUTH-04/CA-02 | Escenario: Aceptación explícita Dado que el estudiante revisa el consentimiento vigente Cuando marca aceptación y confirma Entonces el sistema registra versión, fecha y hora de aceptación Y habilita las funciones que requieren consentimiento. |
| HU-AUTH-04/CA-03 | Escenario: Rechazo Dado que el estudiante no acepta el consentimiento Cuando sale de la pantalla Entonces el sistema no permite evaluación persistente, copiloto ni QR Y mantiene solo funciones no sensibles permitidas. |
| HU-LLM-01/CA-01 | Escenario: Aviso inicial Dado que el estudiante usa el copiloto por primera vez o el aviso cambió Cuando abre el módulo Entonces ve límites, rutas de ayuda y alcance permitido Y debe aceptarlos explícitamente antes de continuar. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `apps/api/src/identity/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
