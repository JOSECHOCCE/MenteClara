# Evidencia de Implementación: CM-IDN-009 - Versionar Textos y Aceptaciones de Consentimiento

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-009`
- **Título:** Versionar textos y aceptaciones de consentimiento
- **Sub-bloque:** C. Consentimiento Informado y Privacidad
- **Objetivo:** Modelar los propósitos de consentimiento (`GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`), versionado semántico de textos legales demo, persistencia inmutable de aceptaciones por estudiante en PostgreSQL/Prisma (`ConsentVersion` y `UserConsent`), contratos puros en `@campusmente/contracts`, endpoints REST (`GET /consents/current`, `GET /consents/me`, `POST /consents/accept`), idempotencia histórica estricta, y registro de auditoría append-only (`RNF-AUD-01`).
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos y Criterios Cumplidos

### A. Modelo de Persistencia y Migración SQL (`prisma/`)
1. **Modelo `ConsentVersion`:**
   - `id`: UUID clave primaria.
   - `code`: `VARCHAR(50)` para propósitos canónicos (`GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`).
   - `version`: `VARCHAR(30)` para versionado semántico (ej. "1.0").
   - `title`: `VARCHAR(150)` y `description`: `VARCHAR(255)`.
   - `contentMarkdown`: `TEXT` con el articulado ético y legal completo.
   - `requiredFor`: `JSONB` indicando módulos dependientes (`ASSESSMENT`, `ORIENTATION_LLM`, `QR_PASS`).
   - `effectiveFrom` y `effectiveTo`: Timestamps UTC para vigencia temporal.
   - `status`: `VARCHAR(30)` (`DRAFT`, `PUBLISHED`, `ARCHIVED`).
   - Restricción de unicidad compuesta: `uq_consent_versions_code_version` en `(code, version)`.
2. **Modelo `UserConsent`:**
   - `id`: UUID clave primaria.
   - `userId`: FK referenciando a `users` con borrado en cascada.
   - `consentVersionId`: FK referenciando a `consent_versions` con borrado en cascada.
   - `status`: `VARCHAR(30)` (`ACCEPTED`, `REVOKED`).
   - `acceptedAt`: `TIMESTAMPTZ(6)` de registro de aceptación.
   - `revokedAt`: `TIMESTAMPTZ(6)` nulo o con timestamp de revocación.
   - `source`: `VARCHAR(50)` ("WEB").
   - `ipHash`: `VARCHAR(128)` con hash SHA-256 anonimizado de la dirección IP.
   - Restricción de unicidad compuesta: `uq_user_consents_user_version` en `(userId, consentVersionId)`.
3. **Migración SQL:**
   - `prisma/migrations/20261007000000_create_consent_versions_and_user_consents/migration.sql`.

### B. Contratos de Dominio Puros (`packages/contracts`)
1. **Enums y Constantes:**
   - `ConsentCode` (`GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`).
   - `ConsentVersionStatus` (`DRAFT`, `PUBLISHED`, `ARCHIVED`).
   - `ConsentStatus` (`ACCEPTED`, `REVOKED`).
   - `AuditAction.CONSENT_ACCEPTED` y `AuditAction.CONSENT_REVOKED`.
   - `ApiErrorCode.CONSENT_REQUIRED` con mapeo a HTTP 422 (`RNF-EXP-03`, `DOC-22`).
2. **Catálogo Canónico Inicial (`CANONICAL_CONSENT_VERSIONS`):**
   - Textos de versión 1.0 para Privacidad General (no diagnóstico, aislamiento clínico), Copiloto LLM (no es psicólogo ni atiende emergencias, derivación a Línea 113) y Compartición de Pase QR (control del alumno, acceso temporal).
3. **Funciones de Dominio:**
   - `isConsentCodeValid`: Validador de tipos.
   - `findCanonicalConsentVersion`: Búsqueda en catálogo.
   - `computeUserConsentSummary`: Evaluación de consentimientos aceptados contra versiones vigentes, requiriendo re-aceptación ante cambios materiales (`RF-AUTH-06/CA-03`, `RNF-PRI-02/CA-02`).

### C. Lógica de Servicio y Seguridad (`ConsentService`)
1. **Consulta de Versiones Vigentes (`getActiveConsents`):**
   - Retorna versiones `PUBLISHED` con vigencia activa.
   - Cruza con las aceptaciones del estudiante autenticado para poblar `accepted: true/false` y `acceptedAt`.
2. **Resumen Estructurado (`getUserConsentSummary`):**
   - Calcula flags `generalAccepted`, `llmAccepted`, `qrSharingAccepted` para consumo de guards y navegación.
3. **Aceptación Explícita e Idempotente (`acceptConsent`):**
   - Verifica existencia y vigencia de la versión (404 ante versiones inexistentes o inactivas).
   - **Idempotencia Histórica (Criterio CM-IDN-009):** Si el estudiante ya aceptó dicha versión, **preserva intacta la fecha original (`acceptedAt`) sin duplicar registros**.
   - Reactivación tras revocación (`status = ACCEPTED`, `revokedAt = null`).
   - **Auditoría Append-Only (RNF-AUD-01):** Registra evento `CONSENT_ACCEPTED` con código de consentimiento, versión y fecha.

### D. Endpoints REST y Validación (`ConsentController`)
1. `GET /consents/current` y `GET /consents/active`: Protegidos por sesión, devuelven las versiones vigentes con estado personalizado.
2. `GET /consents/me`: Resumen sintético de consentimientos del usuario.
3. `POST /consents/accept`: Protegido por sesión y `CsrfGuard`. Valida DTO con Zod (`acceptConsentSchema`) y retorna 201 Created.

---

## 3. Cobertura de Pruebas Automatizadas

Se añadieron y verificaron **21 pruebas nuevas**:

1. **`packages/contracts/src/index.spec.ts` (+5 pruebas nuevas / 78 totales):**
   - Códigos canónicos y validación `isConsentCodeValid`.
   - Estados de versión y estados de usuario.
   - Acciones de auditoría y error 422 `CONSENT_REQUIRED`.
   - Catálogo canónico v1.0 y búsqueda por código.
   - Cálculo de resumen y exigencia de re-aceptación ante cambio material de versión a 2.0.
2. **`apps/api/src/identity/consent.service.spec.ts` (+8 pruebas nuevas):**
   - Consulta de versiones vigentes con `accepted=false` inicial.
   - Reflejo de consentimientos aceptados en el usuario.
   - Exigencia de nueva firma ante versión 2.0.
   - Resumen estructurado (`getUserConsentSummary`).
   - Creación exitosa de consentimiento y auditoría `CONSENT_ACCEPTED`.
   - Idempotencia: preservación estricta de fecha histórica ante llamadas repetidas.
   - Reactivación de consentimiento previamente revocado.
   - Rechazo con `NotFoundException` ante versión no existente o no publicada.
3. **`apps/api/test/consents.api.spec.ts` (+8 pruebas nuevas):**
   - 401 `UNAUTHENTICATED` en `GET /consents/current` sin sesión.
   - Listado 200 OK con versiones vigentes y `accepted=false` para estudiante autenticado.
   - Resumen 200 OK en `GET /consents/me` con pendientes.
   - 403 `FORBIDDEN` en `POST /consents/accept` sin token CSRF.
   - 201 `CREATED` en `POST /consents/accept` con CSRF válido y auditoría append-only.
   - Inmediata visibilidad de `accepted=true` en `GET /consents/current` y `GET /consents/me`.
   - Idempotencia: segundo `POST /consents/accept` responde 201 preservando `acceptedAt` original.
   - 404 ante versión inexistente (ej. "99.9").

---

## 4. Estado de Calidad Global

- **Vitest Suites:** 403 pruebas pasando al 100% (+ 12 pruebas omitidas por entorno sin contenedor Postgres; total acumulado: **415**).
- **TypeScript (`typecheck`):** 0 errores en los 5 workspaces (`contracts`, `config`, `ui`, `api`, `web`).
- **ESLint & Boundaries:** 0 errores, 0 advertencias, límites arquitectónicos de capas estrictamente respetados.
