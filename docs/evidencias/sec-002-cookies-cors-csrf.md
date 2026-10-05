# Evidencia CM-SEC-002: Proteger cookies, CORS y CSRF de escrituras

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-SEC-002                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal                                                    |
| **Fecha**           | 2026-10-05                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | Cookies de sesión `HttpOnly`/`SameSite=Strict`, CORS restrictivo institucional, protección CSRF doble submit |

---

## 1. Contexto y Objetivos

En un sistema de salud mental universitario sensible como **CampusMente**, los ataques de Cross-Site Request Forgery (CSRF) y robo de credenciales mediante XSS representan riesgos inaceptables. En concordancia con **RNF-SEC-04**, **RNF-SEC-05** y los estándares OWASP Top 10:

1. **Cero tokens en `localStorage`:** Los tokens de sesión institucional jamás se almacenan en almacenamiento web del navegador vulnerable a XSS. Se gestionan exclusivamente mediante cookies seguras server-side.
2. **Directivas estrictas de cookies:**
   - `cm_session`: Configurada con `httpOnly: true` (inaccesible a JavaScript), `sameSite: "strict"` (máxima mitigación ante envío automático cross-site) y `secure: true` obligatorio en entornos de producción (HTTPS).
   - `cm_csrf`: Configurada con `httpOnly: false` (legible por el cliente web de escritorio para extraer el token e inyectarlo en la cabecera `X-CSRF-Token`), `sameSite: "strict"` y `path: "/"`.
3. **CORS restrictivo y con credenciales:**
   - Lista blanca rigurosa de orígenes permitidos: en desarrollo `FRONTEND_URL` y `localhost:3000`; en producción exclusivamente el dominio oficial del frontend de la UNSCH.
   - Prohibición absoluta de orígenes comodín `*` cuando `credentials: true`.
   - Exposición y autorización explícita de cabeceras seguras (`X-CSRF-Token`, `Content-Type`, `Authorization`).
4. **Protección Anti-CSRF para métodos de mutación:**
   - Los métodos de solo lectura seguros (`GET`, `HEAD`, `OPTIONS`) quedan exentos.
   - Las operaciones de mutación de estado (`POST`, `PUT`, `PATCH`, `DELETE`) exigen validación de Origin/Referer legítimo y correspondencia exacta en tiempo constante (`constantTimeEqual`) entre la cookie `cm_csrf` y el encabezado HTTP `X-CSRF-Token`.
   - Soporte para `@CsrfExempt()` en endpoints específicos de bootstrapping (como la obtención inicial del token CSRF).

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puro (`packages/contracts/src/index.ts`)

- **`COOKIE_NAMES`**: Constantes inmutables `SESSION: "cm_session"` y `CSRF: "cm_csrf"`.
- **`buildSessionCookieOptions(isProduction)`**: Genera las opciones seguras de cookie de sesión (`httpOnly: true`, `sameSite: "strict"`, `maxAge: 7 días`).
- **`buildCsrfCookieOptions(isProduction)`**: Genera las opciones de cookie CSRF (`httpOnly: false`, `sameSite: "strict"`, `maxAge: 24 horas`).
- **`buildCorsConfig(frontendUrl, isProduction)`**: Genera la matriz de orígenes, métodos autorizados, cabeceras permitidas y expuestas (`X-CSRF-Token`).
- **`isOriginAllowed(origin, allowedOrigins)`**: Validador puro de orígenes autorizados.
- **`isSafeHttpMethod(method)`**: Clasifica métodos seguros vs mutaciones.
- **`validateCsrfTokens(cookieToken, headerToken)`**: Validador por comparación en tiempo constante (mitigando ataques de timing).
- **`validateOriginOrReferer(origin, referer, allowedOrigins)`**: Valida orígenes de mutación contra la lista blanca.

### 2.2 Utilidades de Cookies Seguras (`apps/api/src/common/security/cookies/`)

- **`generateCsrfToken()`**: Genera tokens criptográficamente seguros de 32 bytes (64 caracteres hex) con `crypto.randomBytes`.
- **`setSessionCookie(res, sessionToken, isProduction)`**: Asigna la cookie institucional de sesión con flags `HttpOnly` y `SameSite=Strict`.
- **`clearSessionCookie(res, isProduction)`**: Elimina la cookie de sesión durante el cierre de sesión.
- **`setCsrfCookie(res, csrfToken, isProduction)`**: Asigna la cookie CSRF con flag `SameSite=Strict`.

### 2.3 Guardia Global Anti-CSRF (`apps/api/src/common/security/guards/csrf.guard.ts`)

- Intercepta todas las peticiones entrantes.
- Exime rutas con decorador [`@CsrfExempt()`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/common/security/decorators/csrf-exempt.decorator.ts) o métodos seguros (`GET`, `HEAD`, `OPTIONS`).
- Valida `Origin` y `Referer` frente a la lista blanca autorizada (rechaza orígenes externos con 403 `ORIGIN_NOT_ALLOWED`).
- Valida la presencia y coincidencia de la cookie `cm_csrf` con la cabecera `X-CSRF-Token` (rechaza con 403 `INVALID_CSRF_TOKEN`).

### 2.4 Controlador de Token CSRF (`apps/api/src/common/security/csrf.controller.ts`)

- Endpoint `GET /api/security/csrf` público y exento de CSRF.
- Emite un nuevo token CSRF o reutiliza el token existente válido.
- Inyecta la cookie `cm_csrf` en la respuesta y retorna `{ success: true, csrfToken }` para el cliente de escritorio.

### 2.5 Configuración Global del API (`apps/api/src/app.module.ts` y `main.ts`)

- Inclusión de `cookie-parser` en el pipeline de middlewares de Express/NestJS.
- Activación de CORS con `buildCorsConfig()`.
- Registro de `CsrfGuard` como guardia global (`APP_GUARD`) en `AppModule`.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos (`packages/contracts/src/index.spec.ts`)

```
✓ Políticas de Seguridad de Cookies, CORS y CSRF (CM-SEC-002) (7 tests)
  ✓ genera opciones seguras de cookie de sesión (HttpOnly, SameSite=Strict)
  ✓ genera opciones de cookie CSRF legibles por JS para doble submit (SameSite=Strict)
  ✓ genera configuración CORS restrictiva con credentials=true y cabeceras CSRF autorizadas
  ✓ valida orígenes permitidos y rechaza sitios maliciosos en CORS
  ✓ identifica métodos HTTP seguros y de mutación para CSRF
  ✓ valida correspondencia de tokens CSRF con comparación segura
  ✓ valida origen y referer para peticiones de mutación frente a cross-site forgery
```

### 3.2 Pruebas Unitarias de Backend (`apps/api/src/common/security/`)

```
✓ src/common/security/cookies/cookie-security.spec.ts (4 tests)
  ✓ genera tokens CSRF criptográficamente aleatorios con longitud suficiente
  ✓ asigna la cookie de sesión con flags HttpOnly y SameSite=Strict en desarrollo y producción
  ✓ elimina la cookie de sesión invalidándola con maxAge 0 o clearCookie
  ✓ asigna la cookie CSRF legible por el frontend con SameSite=Strict

✓ src/common/security/guards/csrf.guard.spec.ts (7 tests)
  ✓ permite sin validación métodos HTTP seguros de solo lectura (GET, HEAD, OPTIONS)
  ✓ permite mutaciones si la ruta está marcada con @CsrfExempt()
  ✓ rechaza peticiones POST/PUT/DELETE si no existe la cookie CSRF
  ✓ rechaza peticiones POST/PUT/DELETE si no existe la cabecera x-csrf-token
  ✓ rechaza mutaciones si los tokens de la cookie y cabecera no coinciden
  ✓ rechaza mutaciones si el Origin proviene de un sitio no autorizado
  ✓ permite la mutación cuando el token coincide y el Origin es legítimo
```

### 3.3 Pruebas de Integración HTTP / Supertest (`apps/api/test/cookies-cors-csrf.api.spec.ts`)

```
✓ test/cookies-cors-csrf.api.spec.ts (9 tests)
  ✓ Endpoint de Obtención de Token CSRF (GET /api/security/csrf)
    ✓ emite un token CSRF nuevo con cookie SameSite=Strict y valor en cuerpo
    ✓ reutiliza el token CSRF si la petición ya incluye una cookie válida
  ✓ CORS y Encabezados de Seguridad
    ✓ responde a preflight OPTIONS con cabeceras CORS y credenciales permitidas
  ✓ Protección Anti-CSRF en Rutas de Mutación (POST/PUT/DELETE)
    ✓ rechaza POST sin cookie ni encabezado CSRF devolviendo 403 Forbidden
    ✓ rechaza POST si cuenta con cookie CSRF pero carece de la cabecera x-csrf-token
    ✓ rechaza POST si la cabecera x-csrf-token no coincide con la cookie enviada
    ✓ rechaza POST si el Origin proviene de un dominio atacante no autorizado
    ✓ permite POST exitosamente cuando el Origin es legítimo y coinciden cookie y header CSRF
    ✓ permite POST sin token CSRF si el endpoint está marcado con @CsrfExempt()
```

---

## 4. Conteo de Pruebas Automatizadas

| Suite de Pruebas                    | Antes de CM-SEC-002 | Nuevas en CM-SEC-002 | Total Después |
| :---------------------------------- | :-----------------: | :------------------: | :-----------: |
| `@campusmente/contracts`            |         14          |          +7          |      21       |
| `@campusmente/config`               |         24          |          0           |      24       |
| `@campusmente/ui`                   |         37          |          0           |      37       |
| `@campusmente/api` (Unitarias)      |         22          |         +11          |      33       |
| `@campusmente/api` (Integración/API) |         22          |          +9          |      31       |
| **TOTAL**                           |       **119**       |       **+27**        |    **146**    |
