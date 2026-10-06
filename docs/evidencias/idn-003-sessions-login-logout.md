# Evidencia CM-IDN-003: Implementar sesiones y login/logout

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-IDN-003                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal (Sub-bloque B: Identidad, Cuentas y Autenticación) |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-AUTH-03/CA-01..04, RNF-SEC-05/CA-01..03, RNF-SEC-02/CA-01, HU-AUTH-02/CA-01..03, RNF-SEC-03             |

---

## 1. Contexto y Objetivos

Para proveer un mecanismo seguro de autenticación institucional, control de acceso por sesión y protección contra robo de identidad o secuestro de sesiones (session hijacking) en **CampusMente v2**, la tarea **CM-IDN-003** implementa:

1. **Gestión Persistente de Sesiones sin Exposición de Tokens (RNF-SEC-02/CA-01, RNF-SEC-05):**
   - El token de sesión en texto plano (32 bytes aleatorios criptográficos / 64 hex chars) solo se entrega al cliente en la cookie institucional HttpOnly.
   - En la base de datos (tabla `sessions`), se persiste exclusivamente el hash SHA-256 (`token_hash`) generado deterministamente mediante `hashSessionToken()`.
   - Si la base de datos sufriera una exfiltración, los atacantes no pueden reconstruir tokens de sesión válidos ni secuestrar cuentas activas.
2. **Cookies de Sesión Seguras (RNF-SEC-05/CA-03):**
   - La cookie `cm_session` se configura con directivas `HttpOnly` (inaccesible para JavaScript mitigando XSS), `SameSite=Strict` (máxima mitigación contra CSRF), `path="/"` y `Secure` en entornos de producción (HTTPS).
   - Prohibición estricta de almacenar tokens de autenticación en `localStorage` o `sessionStorage`.
3. **Inicio de Sesión y Respuestas Genéricas Anti-Enumeración (RF-AUTH-03/CA-01, CA-02, HU-AUTH-02/CA-01, CA-02):**
   - Endpoint `POST /auth/login` validado con esquema estricto Zod (`loginSchema`).
   - Verificación de contraseña contra el hash scrypt con sal aleatoria.
   - Si el usuario no existe o la contraseña no coincide, el sistema responde de forma idéntica con HTTP 401 `INVALID_CREDENTIALS` y el mensaje genérico: *"Correo electrónico o contraseña incorrectos"*, impidiendo que un atacante determine qué correos están registrados.
   - Si la cuenta está suspendida (`status === SUSPENDED`), se deniega el acceso inmediatamente con HTTP 403 `FORBIDDEN` / `ACCOUNT_SUSPENDED`.
4. **Cierre de Sesión Determinista y Revocación (RF-AUTH-03/CA-03, CA-04, RNF-SEC-05/CA-01, HU-AUTH-02/CA-03):**
   - Endpoint `POST /auth/logout` que invalida la sesión en base de datos (`isValid: false`) y limpia la cookie `cm_session` en el cliente.
   - Una vez cerrada la sesión, cualquier intento de acceder a rutas protegidas (`GET /auth/me` o cualquier endpoint no `@Public()`) responde inmediatamente HTTP 401 `UNAUTHENTICATED`.
5. **Control de Expiración Temporal (RNF-SEC-05/CA-02):**
   - Las sesiones tienen un tiempo de vida máximo (7 días configurables). Una sesión con `expiresAt` en el pasado es rechazada automáticamente por `SessionAuthMiddleware` y exige reautenticación.
6. **Auditoría Append-Only de Accesos (RNF-AUD-01):**
   - Registro de eventos inmutables en `audit_events`: `AUTH_LOGIN` (éxito), `AUTH_LOGIN_FAILED` (fallo o cuenta suspendida con anonimización de IP) y `AUTH_LOGOUT`.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puros (`packages/contracts/src/index.ts`)

- **`hashSessionToken(token)`**: Deriva el hash SHA-256 hex del token de sesión para persistencia segura en la BD.
- **`isSessionExpired(expiresAt)`**: Evalúa de forma segura si una sesión ha caducado.
- **`SESSION_CONSTRAINTS`**: Constantes canónicas (duración de 7 días, límite de inactividad de 24h, tokens de 32 bytes).
- **`AuthenticatedUser`**: Extendido con `fullName?: string` para propagación enriquecida en contextos protegidos.
- **`LoginRequestDto`** y **`SessionDto`**: DTOs canónicos de autenticación y sesión.

### 2.2 Servicio de Sesiones Backend (`apps/api/src/identity/session.service.ts`)

- `createSession(params)`: Genera token criptográfico de 32 bytes, calcula `tokenHash` SHA-256 y persiste la sesión con `expiresAt`.
- `validateSession(rawToken)`: Valida el token contra el hash en base de datos, comprueba `isValid` y expiración, y retorna `AuthenticatedUser` con sus roles.
- `invalidateSession(rawToken)`: Invalida la sesión activa marcando `isValid: false`.
- `invalidateAllUserSessions(userId)`: Invalida todas las sesiones de un usuario en cascada.

### 2.3 Middleware de Autenticación de Sesiones (`apps/api/src/identity/session-auth.middleware.ts`)

- Lee la cookie `cm_session` en cada petición entrante, resuelve la identidad en `SessionService` e hidrata `req.user` para los guards de autorización (`RolesGuard`).
- Conectado globalmente en `AppModule.configure()`.

### 2.4 Servicio de Identidad Actualizado (`apps/api/src/identity/identity.service.ts`)

- `login(params)`: Normaliza correo, verifica credenciales contra scrypt, valida estado activo, crea sesión persistente y audita `AUTH_LOGIN` / `AUTH_LOGIN_FAILED`.
- `logout(params)`: Invalida sesión en base de datos y audita `AUTH_LOGOUT`.

### 2.5 Controlador de Autenticación (`apps/api/src/identity/auth.controller.ts`)

- `POST /auth/login`: Endpoint público que valida DTO, autentica, inyecta la cookie HttpOnly (`cm_session`) y devuelve el perfil del usuario.
- `POST /auth/logout`: Endpoint público que invalida la sesión y limpia la cookie `cm_session`.
- `GET /auth/me`: Endpoint protegido que requiere sesión activa y retorna el usuario autenticado.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas en `@campusmente/contracts` (`packages/contracts/src/index.spec.ts`)

3 nuevas pruebas unitarias verificando:
1. Generación determinista de hash SHA-256 para tokens de sesión (`hashSessionToken`).
2. Evaluación precisa de expiración de sesiones (`isSessionExpired`).
3. Definición de constantes canónicas de sesión en `SESSION_CONSTRAINTS`.

```
 ✓ packages/contracts/src/index.spec.ts (66 tests)
```

### 3.2 Pruebas Unitarias Backend (`apps/api/src/identity/`)

- `session.service.spec.ts` (5 tests):
  - Creación de sesión persistente almacenando únicamente `tokenHash` SHA-256.
  - Validación de sesión activa retornando `AuthenticatedUser` con roles.
  - Rechazo de sesiones expiradas devolviendo `null`.
  - Rechazo de sesiones revocadas (`isValid: false`) devolviendo `null`.
  - Invalidación de sesión activa en base de datos.
- `identity.service.spec.ts` (8 tests):
  - Registro con hash scrypt.
  - Login exitoso con credenciales válidas emitiendo token y auditando.
  - Rechazo de credenciales incorrectas con mensaje genérico anti-enumeración.
  - Bloqueo de cuentas suspendidas con HTTP 403 `FORBIDDEN`.
  - Invalidación y auditoría en logout.
  - Forzado de rol `STUDENT`.
  - Rechazo de correos inválidos.
  - Captura de colisión 409 `USER_ALREADY_EXISTS`.

```
 ✓ apps/api/src/identity/session.service.spec.ts (5 tests)
 ✓ apps/api/src/identity/identity.service.spec.ts (8 tests)
```

### 3.3 Pruebas de Integración HTTP Supertest (`apps/api/test/identity-session-auth.api.spec.ts`)

8 pruebas de integración de extremo a extremo:
1. **Login exitoso:** Emite cookie HttpOnly (`cm_session`), devuelve perfil seguro sin contraseñas ni hashes (HTTP 200).
2. **Persistencia protegida:** La base de datos almacena el hash SHA-256, jamás el token en plano.
3. **Acceso a ruta protegida:** `GET /auth/me` con cookie válida devuelve HTTP 200 y el usuario autenticado.
4. **Mensaje genérico anti-enumeración:** Contraseña incorrecta y correo no registrado devuelven idéntico error HTTP 401 `INVALID_CREDENTIALS`.
5. **Bloqueo de usuario suspendido:** Intento de login con cuenta suspendida devuelve HTTP 403 `FORBIDDEN`.
6. **Cierre de sesión (logout):** Invalida la sesión en BD (`isValid: false`) y limpia la cookie en el cliente (HTTP 200).
7. **Rechazo tras logout:** Petición posterior a `GET /auth/me` con la cookie de sesión cerrada responde HTTP 401 `UNAUTHENTICATED`.
8. **Rechazo de sesión expirada:** Cookie asociada a sesión con `expiresAt` en el pasado responde HTTP 401.

```
 ✓ apps/api/test/identity-session-auth.api.spec.ts (8 tests)
```

---

## 4. Métricas Canónicas de Calidad

| Métrica | Valor |
| --- | --- |
| **Pruebas previas** | **295** |
| **Pruebas nuevas (CM-IDN-003)** | **18** (3 contratos + 5 unitarias sesión + 2 unitarias identity + 8 integración HTTP) |
| **Total acumulado** | **313** (301 ejecutadas en memoria, 12 skipped en BD real) |
| **Resultados** | **100% PASS (0 fallos)** |
| **Typecheck (`tsc --noEmit`)** | **100% PASS (0 errores en 5 proyectos del monorepo)** |
| **Lint & Boundaries** | **100% PASS (0 errores, 0 warnings, arquitectura respetada)** |

---

## 5. Conclusiones y Próximo Paso

El ciclo completo de vida de sesiones y autenticación queda implementado y asegurado con cookies HttpOnly, SameSite=Strict, persistencia por token hash SHA-256, invalidación determinista y mitigación de ataques de enumeración y secuestro.

**Próxima tarea a ejecutar:** `CM-IDN-004: Construir pantallas de acceso y dashboard por rol` (formularios accesibles de registro y login en Next.js, redirección por rol institucional y feedback visual seguro).
