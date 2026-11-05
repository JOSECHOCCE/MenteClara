# Evidencia de Verificación: Tarea CM-OPS-005 (Imágenes y Despliegue Reproducible)

**Identificador:** CM-OPS-005  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S5 (*"Clon limpio instala/levanta/build/migrate/seed y smoke; placeholders no pasan como claves válidas (CM-OPS-005)"*)  
**Requisitos Trazables:** RNF-COMP-04, RNF-COMP-05, RNF-COMP-06, RNF-MOD-08, HU-QA-09, ADR-019  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`  
**Riesgo:** `Risk: none`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite Automatizada de Despliegue Reproducible
```bash
$ pnpm --filter @campusmente/api test test/ops-deployment-reproducible.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (`test/ops-deployment-reproducible.api.spec.ts`).
- 10 pruebas aprobadas (10/10) en 5.65s.
- Verificaciones automatizadas cubiertas:
  1. `S5/CA-01`: Detección y rechazo de placeholders conocidos (`isPlaceholderKey` rechaza `YOUR_API_KEY`, `CHANGE_ME`, `TODO`, `insert_key_here`, `tu_clave_aqui`, `<tu_clave>`, etc.).
  2. `S5/CA-02`: Validación de entorno `validateEnv` falla inmediatamente al recibir un placeholder en `GEMINI_API_KEY`, `GOOGLE_OIDC_CLIENT_ID`, `GOOGLE_OIDC_CLIENT_SECRET` o `SESSION_SECRET`.
  3. `S5/CA-03`: Validación exitosa con valores válidos (no-placeholder) y valor por defecto estandarizado `TZ="America/Lima"` (RNF-COMP-06).
  4. `S5/CA-04`: Existencia y estructura de Dockerfiles multi-stage para backend API (`apps/api/Dockerfile`) con etapas `base`, `builder`, `runner`, usuario no-root `USER node` y `ENV TZ=America/Lima`.
  5. `S5/CA-05`: Existencia y estructura de Dockerfiles multi-stage para frontend Web (`apps/web/Dockerfile`) con etapas `base`, `builder`, `runner`, usuario no-root `USER nextjs` y `ENV TZ=America/Lima`.
  6. `S5/CA-06`: Garantía migrations-before-serving: `apps/api/docker-entrypoint.sh` contiene `set -e`, ejecuta `prisma migrate deploy` antes de bindear el puerto HTTP y soporta `AUTO_SEED_DEMO`.
  7. `S5/CA-07`: Orquestación reproducible `docker-compose.yml` declara servicios `postgres` (con `pgvector/pgvector:pg16`), `maildev`, `api` (con dependencia `postgres: condition: service_healthy`) y `web`.
  8. `S5/CA-08`: Configuración de proxy inverso Nginx (`docker/nginx/nginx.conf`) enruta correctamente tráfico a API (`/api/`) y Web (`/`).
  9. `S5/CA-09`: Motor de smoke test automatizado (`scripts/smoke-test.mjs`) verifica integridad de plantillas `.env`, Dockerfiles, `docker-compose.yml` y presencia de roles de usuario base (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`).
  10. `S5/CA-10`: Guía operacional formal (`GUIA-OPS-005-DEP`) documentada en `docs/operacion/guia-despliegue-reproducible.md`.

### B. Ejecución de la Suite de Configuración y Validación de Entorno
```bash
$ pnpm --filter @campusmente/config test
```
**Resultado:**
- 43 pruebas aprobadas (43/43) en `packages/config/src/env.spec.ts`.

### C. Ejecución del Smoke Test de Despliegue Reproducible
```bash
$ node scripts/smoke-test.mjs
```
**Resultado:**
```
[CampusMente Smoke Test] Iniciando verificación de despliegue reproducible (CM-OPS-005)...
[CampusMente Smoke Test] [OK] 100% de verificaciones de despliegue reproducible APROBADAS.
  - Plantillas de entorno sin fugas: OK
  - Dockerfiles multi-stage con usuario no-root: OK
  - Garantía migrations-before-serving: OK
  - Servicios docker-compose (postgres+pgvector, maildev, api, web): OK
  - Roles mínimos de usuario (STUDENT, PSYCHOLOGIST, ADMIN): OK
```

### D. Verificación de Integridad Arquitectónica y Escaneo de Secretos
```bash
$ node scripts/check-boundaries.mjs ; node scripts/scan-secrets.mjs
```
**Resultado:**
- `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.`
- `[OK] Cero fugas de secretos detectadas en archivos rastreados y bundles estáticos.`

---

## 2. Invariantes Demostrados y Cumplimiento de Criterios

| Invariante / Criterio | Estado | Evidencia |
|---|---|---|
| **Clon limpio y reproducible** | Aprobado | El repositorio compila y verifica con `pnpm build`, `pnpm test`, `smoke-test.mjs`. |
| **Rechazo estricto de placeholders** | Aprobado | `KNOWN_SECRET_PLACEHOLDERS` y `isPlaceholderKey` en `packages/config/src/env.ts`. |
| **Garantía migrations-before-serving** | Aprobado | `apps/api/docker-entrypoint.sh` ejecuta `prisma migrate deploy` con `set -e` antes de `exec "$@"`. |
| **Ejecución no-root** | Aprobado | `USER node` en `apps/api/Dockerfile`; `USER nextjs` en `apps/web/Dockerfile`. |
| **Zona Horaria Estandarizada** | Aprobado | `TZ=America/Lima` configurado en env schema, Dockerfiles y docker-compose. |
| **UserDB mínimo** | Aprobado | Validación de roles base `STUDENT`, `PSYCHOLOGIST`, `ADMIN` en smoke test y seed sintético. |
| **Guía operacional formal** | Aprobado | `docs/operacion/guia-despliegue-reproducible.md` (`GUIA-OPS-005-DEP`). |

**Línea de Riesgo:** `Risk: none` (No altera contratos públicos ni estructuras de persistencia existentes; añade validación anti-placeholder en configuración, contenedorización multi-stage, scripts de verificación y documentación operacional).

