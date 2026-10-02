# CM-QAL-004 — Verificar móvil y navegadores soportados

Bloque: F9. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QAL-001](CM-QAL-001.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-USE-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-COMP-03](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Móvil/tablet/escritorio y motores Chromium Firefox WebKit disponibles; escaneo alternativa y sin instalación adicional.

## Verificación de aceptación

Recorridos sin overflow horizontal; matriz de motor/dispositivo con resultados reales y limitaciones.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-USE-05/CA-01 | Evaluación, simulador, QR y recursos se visualizan correctamente en ancho móvil común. |
| RNF-USE-05/CA-02 | No se requiere desplazamiento horizontal para tareas principales. |
| RNF-COMP-01/CA-01 | La Fase 1 deberá funcionar en las versiones recientes de Chrome, Edge, Firefox y navegadores móviles basados en Chromium/Safari cuando la plataforma de pruebas lo permita. |
| RNF-COMP-02/CA-01 | Las tareas principales deberán funcionar en anchos móviles, tablet y escritorio. |
| RNF-COMP-03/CA-01 | El estudiante deberá usar CampusMente desde un navegador web sin instalar software adicional. |

## Superficies de edición propuestas

- `tests/e2e/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
