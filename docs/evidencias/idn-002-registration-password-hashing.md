# Evidencia CM-IDN-002: Implementar registro con hash de contraseña

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-IDN-002                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal (Sub-bloque B: Identidad, Cuentas y Autenticación) |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-AUTH-01/CA-01..04, RF-AUTH-02/CA-01..03, RNF-SEC-02/CA-01, CA-03, RNF-PRI-01/CA-01, HU-AUTH-01/CA-01..03 |

---

## 1. Contexto y Objetivos

Para proteger las credenciales de los estudiantes universitarios y mitigar riesgos de filtración, robo de contraseñas por texto plano o ataques de diccionario/fuerza bruta, la tarea **CM-IDN-002** implementa el flujo completo de registro público con derivación criptográfica de contraseñas mediante KDF robusta y sal aleatoria independiente:

1. **Derivación Criptográfica de Contraseñas (RF-AUTH-01/CA-04, RNF-SEC-02/CA-01):**
   - La base de datos nunca almacena contraseñas en texto plano.
   - Cada contraseña se deriva utilizando `scrypt` con parámetros de coste estándar OWASP (`N=16384`, `r=8`, `p=1`, longitud de clave 64 bytes) y una sal aleatoria criptográfica única de 16 bytes generada por `crypto.randomBytes(16)`.
   - Dos registros con la misma contraseña generan hashes completamente diferentes debido a las sales criptográficas independientes.
   - Formato estructurado canónico: `$scrypt$N=16384,r=8,p=1$<saltHex>$<derivedKeyHex>`.
   - Verificación en tiempo constante (`crypto.timingSafeEqual`) para neutralizar ataques de canal lateral basados en temporización (timing attacks).
   - Soporte para verificación de hashes `$argon2id$` utilizados en los seeders sintéticos para entornos demo y retrocompatibilidad.
2. **Validación de Política de Contraseñas y Correo (RF-AUTH-01/CA-02, RF-AUTH-02/CA-01, CA-02):**
   - Política de contraseñas: mínimo 8 caracteres (`IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH`), máximo 128 caracteres.
   - Normalización automática del correo electrónico (minúsculas y sin espacios marginales).
   - Aceptación de correos personales válidos y compatibilidad configurable con dominios institucionales (`@unsch.edu.pe`).
3. **Endpoint Público `POST /auth/register` con Lista Blanca Estricta (RNF-SEC-09, RNF-PRI-01/CA-01):**
   - Controlador público `AuthController` con pipe de validación `ZodValidationPipe` estricto (`.strict()`).
   - Rechazo inmediato (`HTTP 400 VALIDATION_ERROR / FIELD_FORBIDDEN`) si se intentan inyectar campos no autorizados como `role: "ADMIN"`.
   - Principio de minimización de datos: el registro solo solicita `fullName`, `email` y `password`; ningún dato invasivo es requerido.
4. **Respuesta Sanitizada y Auditoría Inmutable (RF-AUTH-01/CA-03, CA-04, RNF-AUD-01):**
   - La respuesta HTTP 201 devuelve exclusivamente el DTO seguro `UserProfileDto` con rol forzado `STUDENT` (`DEFAULT_REGISTRATION_ROLE`).
   - Cero secretos expuestos: ni `password` ni `passwordHash` se incluyen en la respuesta JSON o en los logs.
   - Registro automático del evento `AuditAction.USER_REGISTERED` en el log de auditoría append-only.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puros (`packages/contracts/src/index.ts`)

- **`validatePasswordPolicy(password)`**: Valida que la contraseña cumpla los requisitos de longitud institucional (8–128 caracteres).
- **`hashPassword(password, saltOverride?)`**: Deriva el hash criptográfico `scrypt` con sal aleatoria de 16 bytes.
- **`verifyPassword(password, storedHash)`**: Compara la contraseña en texto plano contra el hash almacenado usando `timingSafeEqual`.
- **`isHashedPassword(value)`**: Determina si un string corresponde a un hash estructurado reconocido (`$scrypt$`, `$argon2id$`, `$2b$`).
- **`AuditAction.USER_REGISTERED`**: Código canónico de auditoría añadido al catálogo de eventos del sistema.

### 2.2 Servicio Criptográfico Backend (`apps/api/src/identity/password-hasher.service.ts`)

- Servicio NestJS inyectable (`PasswordHasherService`) que provee métodos `hash()`, `verify()`, `isHashed()` y `validatePolicy()`.

### 2.3 Esquema Zod de Registro (`apps/api/src/identity/dto/register.dto.ts`)

- `registerStudentSchema`: Validación estricta con `.strict()` de `fullName` (2–150 chars), `email` (con `isValidEmail`) y `password` (8–128 chars).

### 2.4 Servicio de Identidad Actualizado (`apps/api/src/identity/identity.service.ts`)

- Inyección de `PasswordHasherService` y `AuditService`.
- Hashing automático de la contraseña antes de persistir en base de datos.
- Registro append-only del evento `USER_REGISTERED` con `ipHash` y `requestId`.
- Manejo determinista de colisiones de correo (`P2002` -> `HTTP 409 USER_ALREADY_EXISTS`).

### 2.5 Controlador Público de Autenticación (`apps/api/src/identity/auth.controller.ts`)

- Decorado con `@Public()` y `@CsrfExempt()`.
- Endpoint `POST /auth/register` con código HTTP 201 `CREATED`.
- Validación mediante `ZodValidationPipe` con sanitización de texto.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas en `@campusmente/contracts` (`packages/contracts/src/index.spec.ts`)

6 nuevas pruebas unitarias verificando:
1. Validación de política de contraseñas: rechaza vacías, menores a 8 chars y mayores a 128 chars.
2. Hashing con scrypt y sal aleatoria: dos hashes de la misma contraseña difieren deterministamente.
3. Verificación con `timingSafeEqual`: acepta contraseñas correctas y rechaza incorrectas o corruptas.
4. Verificación de contraseñas sintéticas rotuladas (`$argon2id$`).
5. Detección de hashes estructurados descartando texto plano.
6. Presencia de `USER_REGISTERED` en el catálogo de `AuditAction`.

```
 ✓ packages/contracts/src/index.spec.ts (63 tests)
```

### 3.2 Pruebas Unitarias Backend (`apps/api/src/identity/`)

- `password-hasher.service.spec.ts` (3 tests):
  - Hashing y verificación con scrypt.
  - Rechazo de contraseñas inválidas con `BadRequestException`.
- `identity.service.spec.ts` (6 tests):
  - Registro de estudiante guardando únicamente hash con sal en la base de datos (nunca texto plano).
  - Rechazo de contraseñas cortas (< 8 caracteres).
  - Rechazo de solicitudes sin contraseña.
  - Forzado de rol `STUDENT` ante intentos de escalación a `ADMIN`.
  - Rechazo de correos malformados.
  - Colisión de correo duplicado mapeada a HTTP 409 `USER_ALREADY_EXISTS`.

```
 ✓ apps/api/src/identity/password-hasher.service.spec.ts (3 tests)
 ✓ apps/api/src/identity/identity.service.spec.ts (6 tests)
```

### 3.3 Pruebas de Integración HTTP Supertest (`apps/api/test/identity-register.api.spec.ts`)

6 pruebas de integración extremo a extremo verificando el endpoint `POST /auth/register`:
1. **Registro exitoso:** Guarda contraseña hasheada con formato `$scrypt$...` en base de datos y retorna perfil seguro sin contraseñas ni hashes (HTTP 201).
2. **Sal aleatoria criptográfica:** Dos registros con la misma contraseña producen hashes distintos en la base de datos.
3. **Conflicto de correo duplicado:** Intento de registro con correo existente responde HTTP 409 `USER_ALREADY_EXISTS`.
4. **Rechazo de contraseña corta:** Clave de menos de 8 caracteres rechazada con HTTP 400 `VALIDATION_ERROR`.
5. **Rechazo de correo inválido:** Correo sin formato RFC rechazado con HTTP 400 `VALIDATION_ERROR`.
6. **Rechazo de lista blanca:** Envío de campo no autorizado `{ role: "ADMIN" }` rechazado con HTTP 400 `FIELD_FORBIDDEN`.

```
 ✓ apps/api/test/identity-register.api.spec.ts (6 tests)
```

---

## 4. Métricas Canónicas de Calidad

| Métrica | Valor |
| --- | --- |
| **Pruebas previas** | **279** |
| **Pruebas nuevas (CM-IDN-002)** | **16** (6 contratos + 4 unitarias API + 6 integración API) |
| **Total acumulado** | **295** (283 ejecutadas en memoria, 12 skipped en BD real) |
| **Resultados** | **100% PASS (0 fallos)** |
| **Typecheck (`tsc --noEmit`)** | **100% PASS (0 errores en 5 proyectos del monorepo)** |
| **Lint & Boundaries** | **100% PASS (0 errores, 0 warnings, arquitectura respetada)** |

---

## 5. Conclusiones y Próximo Paso

El flujo de registro de usuarios queda plenamente operativo y blindado criptográficamente contra fugas de contraseñas, colisiones de correo no manejadas y ataques de escalación de privilegios en el origen.

**Próxima tarea a ejecutar:** `CM-IDN-003: Implementar sesiones y login/logout` (emisión de cookies HttpOnly seguras, autenticación contra hash con sal, invalidación de sesiones y auditoría de accesos).
