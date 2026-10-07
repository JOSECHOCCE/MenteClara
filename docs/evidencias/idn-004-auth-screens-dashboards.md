# Evidencia de Implementación: CM-IDN-004 - Pantallas de Acceso y Dashboards por Rol

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-004`
- **Título:** Construir pantallas de acceso y dashboard por rol
- **Sub-bloque:** B. Identidad, Cuentas y Autenticación
- **Objetivo:** Construir la interfaz de usuario en Next.js (`apps/web`) para autenticación (login y registro) y paneles especializados por rol (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`) bajo estándares estrictos de accesibilidad WCAG 2.1 AA, manejo seguro de cookies HttpOnly y separación de privilegios con aislamiento clínico garantizado.
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos y Criterios Cumplidos

### A. Pantalla de Inicio de Sesión (`/login`)
1. **Accesibilidad y Formulario Semántico:**
   - Campos de correo electrónico (`type="email"`, `autocomplete="email"`) y contraseña (`type="password"`, `autocomplete="current-password"`).
   - Validación reactiva en cliente previniendo envíos con campos en blanco.
   - Estado de carga reactivo (`isLoading`, `aria-busy="true"`).
2. **Mitigación de Enumeración de Cuentas (RF-AUTH-03/CA-02, HU-AUTH-02/CA-02):**
   - Presentación de alerta genérica (*"Correo electrónico o contraseña incorrectos"*) ante HTTP 401 tanto para correos no registrados como para contraseñas erróneas.
3. **Bloqueo Inmediato de Cuentas Suspendidas (403 / ACCOUNT_SUSPENDED):**
   - Detección del estado suspendido y despliegue de alerta clara de acceso restringido instando al contacto con Bienestar Universitario.
4. **Redirección Determinista por Rol:**
   - Resolución automática mediante `getUserPrimaryRole()` hacia:
     - `STUDENT` -> `/dashboard/student`
     - `PSYCHOLOGIST` -> `/dashboard/psychologist`
     - `ADMIN` -> `/dashboard/admin`

### B. Pantalla de Registro Institucional (`/register`)
1. **Formulario y Validaciones Estrictas (RF-AUTH-01, RNF-SEC-02):**
   - Campos para Nombre Completo (mínimo 3 caracteres), Correo Institucional/Personal y Contraseña con Confirmación.
   - Validación de política de contraseñas (mínimo 8 caracteres, máximo 128 caracteres) y verificación de coincidencia exacta.
2. **Gestión de Colisiones (HTTP 409):**
   - Presentación de mensaje accesible y claro cuando el correo ya existe (*"El correo electrónico ya se encuentra registrado"*).
3. **Confirmación y Redirección Fluida:**
   - Feedback de éxito y redirección automática hacia `/login`.

### C. Dashboards Especializados por Rol y Principio de Mínimo Privilegio (`RNF-SEC-01`)
1. **Portal Estudiantil (`/dashboard/student`):**
   - Saludo empático personalizado (*"Hola, {user.fullName} 👋"*).
   - **Banner Persistente de Ética y Crisis (ADR-003):** Botón rojo destacado para llamada directa a la **Línea 113 (Opción 5 - MINSA)** ante urgencias emocionales.
   - Accesos a los módulos de Autoevaluación orientativa, Preparación de visita presencial y Gestión de privacidad y consentimientos.
2. **Panel de Psicología Clínica (`/dashboard/psychologist`):**
   - Saludo profesional (*"Bienvenido(a), Lic. {user.fullName} 🩺"*).
   - Banner de deber ético y secreto profesional (Ley N° 30947).
   - Herramientas para revisión de pases QR, alertas de atención oportuna y notas clínicas cifradas.
3. **Consola de Administración (`/dashboard/admin`):**
   - **Banner Crítico de Aislamiento Clínico Garantizado (RNF-SEC-01 / CM-SEC-001):** Declaración explícita e inmutable de que los administradores de TI no poseen acceso a respuestas de estudiantes, diagnósticos ni notas confidenciales de salud mental.
   - Módulos para administración de identidades, logs de auditoría append-only y monitoreo de rate limits.
4. **Layout y Gestión de Sesión (`DashboardLayout`):**
   - Encabezado con badge del rol activo, datos del usuario autenticado y botón accesible de "Cerrar Sesión" que invoca `POST /auth/logout` y limpia el estado del navegador.

---

## 3. Cobertura de Pruebas Automatizadas

Se crearon e integraron 4 suites de pruebas en `@campusmente/web` y se amplió `@campusmente/contracts`:
1. `apps/web/src/app/login/login.spec.tsx` (7 pruebas unitarias y de integración de componentes):
   - Renderizado de campos semánticos y enlaces institucionales.
   - Validación de campos vacíos en cliente.
   - Error genérico anti-enumeración ante HTTP 401.
   - Alerta ante cuenta suspendida HTTP 403.
   - Redirección post-login por rol (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`).
2. `apps/web/src/app/register/register.spec.tsx` (6 pruebas de componentes):
   - Renderizado con campos accesibles.
   - Validación de longitud mínima de nombre.
   - Validación de longitud mínima de contraseña (8 caracteres).
   - Validación de coincidencia de confirmación.
   - Captura y feedback ante error 409 (correo duplicado).
   - Alerta de confirmación y flujo de redirección.
3. `apps/web/src/app/dashboard/dashboards.spec.tsx` (4 pruebas):
   - Renderizado del dashboard estudiantil con soporte de crisis 113.
   - Renderizado del dashboard de psicología con resguardo deontológico.
   - Renderizado del dashboard de administración con banner de aislamiento clínico (`RNF-SEC-01`).
   - `DashboardLayout` con badge de rol, nombre y cierre de sesión funcional.
4. `apps/web/src/lib/api-client.spec.ts` (4 pruebas):
   - Invocación con `credentials: 'include'` para cookie HttpOnly.
   - Manejo de error genérico 401 en ApiError.
   - `getMe()` resolviendo null en sesión revocada/ausente.
   - `logout()` seguro.
5. `packages/contracts/src/index.spec.ts` (1 prueba nueva):
   - Resolución de rol prioritario en `getUserPrimaryRole()`.

**Total de Pruebas Nuevas:** 22 pruebas  
**Total Acumulado del Monorepo:** 335 pruebas (100% PASS, 323 en memoria, 12 skipped en BD real local, 0 fallos).

---

## 4. Archivos Creados y Modificados

- `apps/web/next.config.mjs` (rewrites para `/api/:path*` y directiva CSP ajustada)
- `apps/web/src/test-setup.ts` (configuración de jest-dom para vitest)
- `apps/web/vitest.config.ts` (configuración de vitest con jsdom y alias `@`)
- `apps/web/src/lib/api-client.ts` (cliente de autenticación con cookies HttpOnly)
- `apps/web/src/lib/api-client.spec.ts` (pruebas del cliente API)
- `apps/web/src/lib/auth-context.tsx` (contexto y hook `useAuth`)
- `apps/web/src/app/providers.tsx` (envoltorio cliente de providers)
- `apps/web/src/app/layout.tsx` (integración de Providers)
- `apps/web/src/app/page.tsx` (enlaces de navegación al login y register)
- `apps/web/src/app/login/page.tsx` (pantalla accesible de login)
- `apps/web/src/app/login/login.spec.tsx` (suite de login)
- `apps/web/src/app/register/page.tsx` (pantalla accesible de registro)
- `apps/web/src/app/register/register.spec.tsx` (suite de registro)
- `apps/web/src/app/dashboard/layout.tsx` (layout compartido de dashboards)
- `apps/web/src/app/dashboard/page.tsx` (redirección inteligente por rol)
- `apps/web/src/app/dashboard/student/page.tsx` (dashboard de estudiante)
- `apps/web/src/app/dashboard/psychologist/page.tsx` (dashboard de psicólogo)
- `apps/web/src/app/dashboard/admin/page.tsx` (dashboard de administrador)
- `apps/web/src/app/dashboard/dashboards.spec.tsx` (suite de dashboards)
- `packages/contracts/src/index.ts` (`RegisterRequestDto`, `getUserPrimaryRole`, `role?`)
- `packages/contracts/src/index.spec.ts` (prueba para `getUserPrimaryRole`)

---

## 5. Actualización Visual con Google Stitch (ADR-003 / Commit 98386e7)

- **Prototipo Stitch Generado:** Pantalla `projects/2886005569843446495/screens/4786dc1bac09448aa2d6abe823ee5340` (*CampusMente UNSCH - Portal de Autenticación de Alto Impacto*).
- **Mejoras Implementadas:**
  - Layout Split-Screen con estética *Serene Andean Haven*: panel izquierdo hero con fondo mesh (`custom-mesh-bg`), badge institucional de la UNSCH, tipografía de alto impacto y 3 tarjetas con glassmorphism de pilares deontológicos y éticos.
  - Contenedor interactivo con tabs de píldora para alternar fluidamente entre Login y Registro.
  - Cabecera superior con sello institucional oficial y botón de emergencia directo a la **Línea de Crisis 113**.
  - Medidor dinámico de fortaleza de contraseñas de 4 barras con feedback en tiempo real.
  - Alternador accesible para mostrar/ocultar contraseñas.
  - Barra inferior de inspección rápida de dashboards por rol (`/dashboard/student`, `/dashboard/psychologist`, `/dashboard/admin`).
  - Cobertura: 100% PASS en las 36 pruebas de `@campusmente/web` y 394 pruebas del monorepo.

