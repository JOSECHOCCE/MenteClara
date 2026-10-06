# Evidencia CM-IDN-001: Crear modelo y contratos de identidad

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-IDN-001                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal (Sub-bloque B: Identidad, Cuentas y Autenticación) |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-AUTH-01/CA-01..04, RF-AUTH-02/CA-01..03, HU-AUTH-01/CA-01..03, RNF-SEC-03, RNF-SEC-04                   |

---

## 1. Contexto y Objetivos

Como base estructural para el sub-bloque de **Identidad, Cuentas y Autenticación** de **CampusMente v2**, la tarea **CM-IDN-001** establece el modelo de datos relacional y los contratos canónicos de dominio para la gestión segura de cuentas:

1. **Modelos Relacionales en PostgreSQL (`prisma/schema.prisma`):**
   - Entidad `User`: Llave primaria UUID, correo electrónico único y normalizado (`email` con `@unique`), hash de contraseña (`password_hash`), nombre completo (`full_name`), estado de cuenta (`status` con enum `AccountStatus`: `ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, `DELETED`), timestamps de auditoría (`created_at`, `updated_at`, `last_login_at`).
   - Entidad `Role`: Catálogo canónico de roles de sistema (`STUDENT`, `PSYCHOLOGIST`, `REVIEWER`, `ADMIN`) con código único e inmutable.
   - Entidad `UserRoleAssignment`: Relación many-to-many explícita (`user_id`, `role_id`) con llave compuesta única (`@@id([userId, roleId])`) para trazabilidad de roles y escalación controlada.
   - Entidad `Session`: Gestión de sesiones persistentes con identificador de sesión seguro, token de refresco opcional, metadatos de contexto (`ip_hash`, `user_agent`), revocación explícita (`revoked_at`, `revocation_reason`) y expiración temporal (`expires_at`).
2. **Contratos Puros de Dominio (`@campusmente/contracts`):**
   - Normalización canónica de correos (`normalizeEmail`): Limpieza de espacios en blanco y conversión estricta a minúsculas (`RF-AUTH-01/CA-01`).
   - Validación sintáctica y de dominio institucional (`isValidEmail`): Expresión regular RFC 5322 simplificada, rechazo de caracteres maliciosos o formatos truncados y opción de filtrado por dominios autorizados (`RF-AUTH-01/CA-02`, `RF-AUTH-02/CA-02`).
   - Asignación inmutable de rol inicial (`DEFAULT_REGISTRATION_ROLE = UserRole.STUDENT`): Todo registro público fuerza el rol de estudiante; cualquier intento de inyección de roles privilegiados (`ADMIN`, `PSYCHOLOGIST`) en el payload es ignorado de forma determinista (`RF-AUTH-01/CA-03`).
   - Sanitización de perfiles de usuario (`sanitizeUserDto`): Omisión absoluta de contraseñas, hashes (`passwordHash`) o secretos antes de serializar respuestas al cliente (`RF-AUTH-01/CA-04`).
3. **Manejo Canónico de Conflictos y Concurrencia:**
   - Detección de colisión única por base de datos (`P2002`) mapeada a error canónico HTTP 409 con código `USER_ALREADY_EXISTS` y mensaje pedagógico anti-colisión (`RF-AUTH-01/CA-01`, `HU-AUTH-01/CA-02`).
4. **Seeder Modular Sintético (`scripts/seeders/identity.seeder.ts`):**
   - Catálogo inicial de 4 roles del sistema y 7 cuentas de prueba sintéticas rotuladas (`studentA`, `studentB`, `psychologistA`, `psychologistB`, `reviewer`, `admin`, `suspendedStudent`), registrado en el `SeedRegistry`.

---

## 2. Componentes Implementados

### 2.1 Esquema de Base de Datos y Migración SQL

- **`prisma/schema.prisma`**:
  - Modelos `User`, `Role`, `UserRoleAssignment`, `Session` con llaves foráneas, índices de búsqueda y etiquetas de auditoría.
- **`prisma/migrations/20261006170000_create_identity_and_sessions/migration.sql`**:
  - DDL de migración que crea las tablas `users`, `roles`, `user_roles`, `sessions` con restricciones de integridad referencial (`ON DELETE CASCADE`) y llaves únicas.

### 2.2 Contratos de Dominio (`packages/contracts/src/index.ts`)

- **`normalizeEmail(email: string): string`**: Normaliza correos a minúsculas y elimina espacios iniciales/finales.
- **`isValidEmail(email: string, options?: { allowedDomains?: string[] }): boolean`**: Valida formato y dominios permitidos.
- **`sanitizeUserDto(user: any): UserProfileDto`**: Filtra deterministamente cualquier campo sensible (`passwordHash`, tokens).
- **`DEFAULT_REGISTRATION_ROLE`**: Constante fijada a `UserRole.STUDENT`.
- **`IDENTITY_CONSTRAINTS`**: Restricciones de longitud para contraseñas, nombres y correos.
- **`ApiErrorCode.USER_ALREADY_EXISTS`** y **`ApiErrorCode.INVALID_CREDENTIALS`**: Códigos canónicos para errores de identidad.

### 2.3 Servicio de Identidad Backend (`apps/api/src/identity/identity.service.ts`)

- Normaliza correos antes de persistir.
- Mapea colisiones de base de datos (`P2002`) a `ConflictException` (HTTP 409).
- Asigna obligatoriamente el rol `STUDENT` ignorando privilegios intentados en el registro público.
- Retorna únicamente DTOs sanitizados mediante `sanitizeUserDto`.

### 2.4 Seeder Modular de Identidad (`scripts/seeders/identity.seeder.ts`)

- Inicializa roles canónicos (`STUDENT`, `PSYCHOLOGIST`, `REVIEWER`, `ADMIN`).
- Inserta usuarios sintéticos representativos vinculados al `SYNTHETIC_SEED_TAG`.
- Integrado y registrado en `scripts/seeders/seed-registry.ts`.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos Puros (`packages/contracts/src/index.spec.ts`)

5 nuevas pruebas agregadas verificando:
- Normalización determinista de correos (`normalizeEmail`).
- Validación sintáctica y de dominios permitidos (`isValidEmail`).
- Asignación de rol predeterminado `STUDENT` (`DEFAULT_REGISTRATION_ROLE`).
- Sanitización estricta de perfiles eliminando contraseñas y hashes (`sanitizeUserDto`).
- Validación de restricciones de longitud en identidad (`IDENTITY_CONSTRAINTS`).

```
 ✓ packages/contracts/src/index.spec.ts (57 tests)
```

### 3.2 Pruebas Unitarias de `IdentityService` (`apps/api/src/identity/identity.service.spec.ts`)

4 pruebas unitarias cubriendo:
1. Creación exitosa de estudiante con rol `STUDENT` forzado y retorno sanitizado.
2. Neutralización de intentos de escalación a `ADMIN` en el registro.
3. Rechazo de correos inválidos con `BadRequestException`.
4. Captura de colisión `P2002` y emisión de `ConflictException` (409 `USER_ALREADY_EXISTS`).

```
 ✓ apps/api/src/identity/identity.service.spec.ts (4 tests)
```

### 3.3 Pruebas de Integración HTTP Supertest (`apps/api/test/identity-model.api.spec.ts`)

4 pruebas de integración extremo a extremo verificando el pipeline completo de NestJS:
1. **Registro exitoso de estudiante:** Crea cuenta con rol `STUDENT` y oculta hash de contraseña (RF-AUTH-01/CA-03, CA-04, HU-AUTH-01/CA-01).
2. **Carrera de registros concurrentes con el mismo correo:** Dos peticiones concurrentes con el mismo correo resultan en una sola cuenta creada (HTTP 201) y la concurrente rechazada con HTTP 409 `USER_ALREADY_EXISTS` (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02).
3. **Neutralización de escalación de privilegios:** Envío de `{ role: "ADMIN" }` resulta en cuenta asignada con rol `STUDENT` (RF-AUTH-01/CA-03).
4. **Rechazo de sintaxis inválida:** Correo sin formato RFC responde HTTP 400 `VALIDATION_ERROR` (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02, HU-AUTH-01/CA-03).

```
 ✓ apps/api/test/identity-model.api.spec.ts (4 tests)
```

---

## 4. Métricas Canónicas de Calidad

| Métrica | Valor |
| --- | --- |
| **Pruebas previas** | **266** |
| **Pruebas nuevas (CM-IDN-001)** | **13** (5 contratos + 4 unitarias + 4 integración) |
| **Total acumulado** | **279** (267 ejecutadas en memoria, 12 skipped en DB real) |
| **Resultados** | **100% PASS (0 fallos)** |
| **Typecheck (`tsc --noEmit`)** | **100% PASS (0 errores en 5 proyectos)** |
| **Lint & Boundaries** | **100% PASS (ESLint limpio y arquitectura respetada)** |

---

## 5. Conclusiones y Próximo Paso

La base de datos relacional, los contratos y el servicio de identidad quedan completamente blindados contra colisiones de correo no manejadas, escalaciones de privilegios en el origen y exposición de credenciales.

**Próxima tarea a ejecutar:** `CM-IDN-002: Implementar registro con hash de contraseña` (integración con Argon2id, sal determinista y fortalecimiento del flujo de registro).
