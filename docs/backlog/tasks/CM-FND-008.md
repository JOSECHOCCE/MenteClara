# CM-FND-008 — Configurar Playwright y pruebas de navegador

Bloque: F0. Estado: **VERIFICADO**. Evidencia: [fnd-008-playwright-smoke.md](../../evidencias/fnd-008-playwright-smoke.md).

## Preparación

Dependencias: [CM-FND-002](CM-FND-002.md), [CM-FND-007](CM-FND-007.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-COMP-01](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Configurar servidores de prueba y navegadores admitidos; captura de evidencia sin datos personales; smoke de navegación real.

## Verificación de aceptación

Smoke arranca app y visita pantalla; falla si el servidor no arranca; registrar navegadores no disponibles.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-COMP-01/CA-01 | La Fase 1 deberá funcionar en las versiones recientes de Chrome, Edge, Firefox y navegadores móviles basados en Chromium/Safari cuando la plataforma de pruebas lo permita. |

## Superficies de edición propuestas

- `tests/e2e/**`
- `playwright.config.ts`
- `package.json`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
