# Evidencia de Implementación: CM-IDN-008 - Construir Recuperación en Navegador

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-008`
- **Título:** Construir recuperación en navegador
- **Sub-bloque:** B. Identidad, Cuentas y Autenticación
- **Objetivo:** Implementar las pantallas de recuperación y restablecimiento de contraseña en el navegador (`apps/web`), siguiendo estrictamente el protocolo de diseño con Google Stitch (ADR-003), accesibilidad WCAG 2.1 AA, integración con `@campusmente/contracts` y el cliente HTTP de sesión, manejo anti-enumeración de cuentas (`RF-AUTH-04/CA-01`), y soporte de crisis ética (Línea 113 opción 5).
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Protocolo de Diseño Google Stitch (ADR-003)

En cumplimiento de la regla de workspace [`.agents/rules/frontend-stitch.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/.agents/rules/frontend-stitch.md):

1. **Paso 1: Definición de Requisitos y Prompt:**
   - Se definió el prompt estructurado para Google Stitch detallando los 3 estados: Solicitud de enlace institucional, Confirmación de envío uniforme y Formulario de nueva contraseña con validador de fortaleza.
2. **Paso 2: Generación en Google Stitch:**
   - Proyecto Stitch ID: `projects/2886005569843446495` (*CampusMente - Orientación Psicológica UNSCH*).
   - Design System: `Serene Andean Haven` (`assets/6cb0a54db0a94f74a80ecad6158d85ea`).
   - Pantalla: `projects/2886005569843446495/screens/7f151ec28ab34f789e2d6eca4189fd59`.
3. **Paso 3: Ingeniería de Software y Traducción Arquitectónica:**
   - Desacoplamiento del prototipo plano en rutas canónicas de Next.js App Router:
     - `/forgot-password`: Formulario de solicitud de recuperación por correo.
     - `/reset-password`: Formulario de cambio de contraseña mediante token query (`?token=...`).
     - `/recuperar-password`: Redirección 308 amigable en español hacia `/forgot-password`.
   - Conexión con contratos de dominio `@campusmente/contracts`: `validatePasswordPolicy`, `IDENTITY_CONSTRAINTS`.
   - Conexión con cliente de API tipado `authApi.forgotPassword()` y `authApi.resetPassword()`.
   - Manejo de respuestas y errores canónicos `{ error: { code, message } }`.

---

## 3. Requerimientos Funcionales y Técnicos Cumplidos

### A. Solicitud de Restablecimiento (`/forgot-password`)
- **Validación Sintáctica:** Exige formato de correo institucional válido antes de emitir la petición.
- **Respuesta Uniforme Anti-Enumeración (RF-AUTH-04/CA-01, HU-AUTH-03/CA-01):** Tanto para correos existentes como inexistentes o inactivos, la pantalla muestra exactamente la misma retroalimentación positiva de confirmación, previniendo fuga de información sobre la existencia de cuentas.
- **Acceso Directo:** Enlace integrado en la pantalla de inicio de sesión (`/login`) bajo "¿Olvidaste tu contraseña?".

### B. Restablecimiento con Token (`/reset-password?token=...`)
- **Boundary `<Suspense>`:** Envuelve el lector de parámetros `useSearchParams` previniendo errores de renderizado del lado del cliente.
- **Detección de Token Ausente o Inválido (HU-AUTH-03/CA-02):** Si el usuario accede sin token, o si el backend responde `INVALID_RESET_TOKEN` o `EXPIRED_RESET_TOKEN`, la UI presenta un estado de alerta claro y accesible con botón de acción para solicitar un nuevo enlace.
- **Validación de Política de Contraseña (RF-AUTH-01/CA-02):** Medidor visual y validación en tiempo real de longitud mínima (8) y máxima (128) caracteres, coincidencia de confirmación y visibilidad alternable (toggle password).
- **Flujo Exitoso:** Tras confirmarse el cambio en backend (el cual revoca automáticamente todas las sesiones previas en servidor), muestra estado de éxito y botón de redirección inmediata al `/login`.

### C. Accesibilidad Universal (WCAG 2.1 AA)
- Uso de etiquetas `<label>` vinculadas a sus respectivos controles mediante `htmlFor` e `id`.
- Regiones dinámicas con `aria-live="polite"` y `role="alert"` para mensajes de estado y error.
- Enfoque visual visible con anillos de contraste (`focus:ring-2 focus:ring-emerald-500`).
- Navegación íntegra mediante teclado.

### D. Salvaguarda Ética y Soporte Emocional
- Inclusión del banner institucional de derivación ética en el pie de página de ambas rutas:
  - *"CampusMente es una plataforma de orientación psicológica preventiva. Si estás experimentando una situación de emergencia o crisis emocional severa, comunícate de inmediato con la **Línea 113 opción 5** (MINSA, atención gratuita las 24 horas)."*

---

## 4. Cobertura de Pruebas Automatizadas

Se agregaron y verificaron 14 pruebas específicas de frontend:
1. `apps/web/src/lib/api-client.spec.ts` (3 pruebas nuevas / 7 totales):
   - Envío correcto de payload a `/auth/forgot-password`.
   - Envío correcto de payload a `/auth/reset-password`.
   - Extracción normalizada de códigos y mensajes de error desde `{ error: { code, message } }`.
2. `apps/web/src/app/forgot-password/forgot-password.spec.tsx` (5 pruebas):
   - Renderizado inicial con campo de correo, botón de envío y enlace de retorno.
   - Banner de crisis institucional 113 visible.
   - Validación sintáctica de correo electrónico inválido.
   - Flujo exitoso uniforme anti-enumeración.
   - Manejo de error de red o backend.
3. `apps/web/src/app/reset-password/reset-password.spec.tsx` (6 pruebas):
   - Alerta ante ausencia de token en la URL con acción de solicitar nuevo enlace.
   - Renderizado con campos de contraseña cuando el token está presente.
   - Validación de discrepancia entre contraseñas.
   - Rechazo de contraseña que incumple la longitud mínima (8 caracteres).
   - Manejo accesible de token caducado (`EXPIRED_RESET_TOKEN`).
   - Envío exitoso, mensaje de confirmación y botón de inicio de sesión.

---

## 5. Estado de Calidad Global

- **Vitest Suites:** 382 pruebas pasando al 100% (12 pruebas de integración con BD real omitidas por entorno sin contenedor Postgres; total acumulado: 394).
- **TypeScript (`typecheck`):** 0 errores en todos los workspaces.
- **ESLint & Boundaries:** 0 errores, 0 advertencias, límites arquitectónicos de capas estrictamente respetados.
