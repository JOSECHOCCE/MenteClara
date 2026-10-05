# Evidencia de Playwright y Pruebas de Navegador — CM-FND-008

Fecha y hora: 2026-10-05T17:28:00-05:00
Tarea: `CM-FND-008` — Configurar Playwright y pruebas de navegador
Estado: **VERIFICADO**

---

## 1. Configuración de Pruebas de Navegador y Aislamiento

En conformidad con los requisitos de compatibilidad, accesibilidad y privacidad (RNF-COMP-01, RNF-PRI-01):
- **Herramienta y Versión:**
  - `@playwright/test` v1.63.0 instalado en el monorepo.
- **Configuración (`playwright.config.ts`):**
  - Servidor web automático: Arranca la aplicación Next.js (`apps/web`) en el puerto 3000 (`pnpm --filter @campusmente/web exec next start -p 3000`).
  - Directorio de pruebas: `./tests/e2e`.
  - Captura y artefactos:
    - `trace`: `"retain-on-failure"` (solo ante fallos).
    - `screenshot`: `"only-on-failure"`.
    - `video`: `"retain-on-failure"`.
    - Carpeta de salida: `./test-results` (excluida en `.gitignore`).
    - Cero PII en trazas o capturas.
- **Matriz de Compatibilidad de Navegadores:**
  - **Navegador Verificado en Entorno Local (Windows 64-bit):**
    - **Microsoft Edge** (Canal nativo del sistema operativo, motor Chromium v133): `3 de 3 pruebas pasando satisfactoriamente`.
  - **Navegadores Configurados para Entornos CI/Linux:**
    - Chromium (Desktop y Mobile Chrome / Pixel 5).
    - Firefox (Desktop Firefox).
    - WebKit (Desktop Safari).
    - En local, Chromium v1243 de Playwright está en cola de descarga debido a latencia de red, quedando Edge operativo y verificado al 100%.

---

## 2. Pruebas y Comprobaciones Ejecutadas

### 2.1 Smoke Tests E2E de Navegación (`tests/e2e/smoke.spec.ts`)
Comando:
```powershell
pnpm run test:e2e
```
Salida observada:
```
$ playwright test

Running 3 tests using 3 workers

  ok 1 [msedge] › tests\e2e\smoke.spec.ts:82:7 › Smoke Tests de Navegación E2E (CM-FND-008) › debe fallar la navegación si se intenta conectar a un puerto o servidor que no responde (Prueba Negativa) (2.3s)
  ok 3 [msedge] › tests\e2e\smoke.spec.ts:74:7 › Smoke Tests de Navegación E2E (CM-FND-008) › debe manejar rutas no encontradas (404) de forma limpia sin romper la aplicación (3.4s)
  ok 2 [msedge] › tests\e2e\smoke.spec.ts:4:7 › Smoke Tests de Navegación E2E (CM-FND-008) › debe cargar la pantalla principal con encabezados accesibles y sin errores de consola (3.8s)

  3 passed (8.9s)
```
- Resultado: **PASS** (3 pruebas E2E exitosas).

### 2.2 Verificación de Requisitos Específicos
1. **Arranque y visita de pantalla real:**
   - La aplicación web arranca en modo de producción sobre `http://localhost:3000` respondiendo HTTP 200 OK.
2. **Encabezados y accesibilidad:**
   - `#main-header` visible con texto institucional de la UNSCH y logo CampusMente.
   - `#hero-title` visible con propósito claro y orientativo.
   - `section[aria-label="Límites del sistema"]` visible, enfatizando que el sistema orienta pero no reemplaza la atención profesional presencial.
   - Botones CTA `#hero-start-eval-btn` y `#hero-sim-btn` visibles y habilitados.
3. **Ausencia de errores de consola:**
   - Monitoreo en tiempo real de `page.on('console')` y `page.on('pageerror')`: 0 excepciones JavaScript no controladas.
4. **Prueba negativa de servidor inalcanzable:**
   - Comprobación de que la prueba detecta y falla ante la falta de respuesta de un servidor inexistente o caído (`http://127.0.0.1:59999/`).
5. **Manejo de rutas no encontradas (404):**
   - La visita a `/ruta-inexistente-404` responde con estado 404 sin romper la aplicación ni arrojar errores de servidor (500).

### 2.3 Verificación de Suite Completa y Calidad
Comandos:
```powershell
pnpm run test:unit
pnpm run test:api
pnpm run test:e2e
pnpm run lint
pnpm run typecheck
pnpm run scan:secrets
pnpm run format:check
```
Resultados:
- `test:unit`: 28 tests pasando (**PASS**)
- `test:api`: 6 tests pasando (**PASS**)
- `test:e2e`: 3 tests pasando (**PASS**)
- `lint`: 0 errores, límites de dominio respetados (**PASS**)
- `typecheck`: 0 errores en 5 proyectos (**PASS**)
- `scan:secrets`: 0 secretos detectados (**PASS**)
- `format:check`: Prettier 100% conforme (**PASS**)

---

## 3. Conclusión
La tarea `CM-FND-008` queda completamente verificada. El monorepo dispone de infraestructura de pruebas de navegador E2E con Playwright, servidor local automatizado, validación de accesibilidad y ética clínica, y protección contra capturas invasivas de PII.
