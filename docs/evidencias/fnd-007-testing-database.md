# Evidencia de Pruebas Unitarias y API con Base de Datos Temporal — CM-FND-007

Fecha y hora: 2026-10-05T17:05:00-05:00
Tarea: `CM-FND-007` — Configurar pruebas unitarias y API con DB temporal
Estado: **VERIFICADO**

---

## 1. Diseño de Aislamiento y Harness de Pruebas

Para satisfacer los requisitos de confiabilidad, aislamiento y seguridad (RNF-REL-08):
- **Guardia de Seguridad de Base de Datos (`assertTestDatabase`):**
  - Implementado en `@campusmente/config` (`packages/config/src/database-guard.ts`).
  - Lanza un error tipado `DatabaseSafetyError` si cualquier script de pruebas o suite de integración intenta ejecutarse contra una base de datos que no sea de prueba (por ejemplo, rechaza estrictamente `campusmente_db`, `production` o URLs no válidas).
  - Garantiza protección absoluta contra la sobreescritura o eliminación accidental de datos de desarrollo o producción.
- **Configuración de Vitest para API (`apps/api/vitest.config.ts`):**
  - Define `DATABASE_URL` apuntando por defecto al contenedor de pruebas `campusmente_test` (`postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_test?schema=public`).
- **Factories Sintéticas (`apps/api/test/factories/fnd-factories.ts`):**
  - Generación desacoplada y fuertemente tipada de `AuditEvent` y `SystemSetting` con prefijos `TEST_` y UUIDs nativos, asegurando trazabilidad y cero datos PII.
- **Limpieza de Datos Restringida (`apps/api/test/setup.ts`):**
  - Función `cleanTestDatabase(prisma)` que valida obligatoriamente `assertTestDatabase()` antes de purgar registros de prueba.

---

## 2. Pruebas y Comprobaciones Ejecutadas

### 2.1 Pruebas Unitarias del Guardia de Seguridad (`packages/config/src/database-guard.spec.ts`)
Comando:
```powershell
pnpm --filter @campusmente/config run test:unit
```
Salida observada:
```
 ✓ src/database-guard.spec.ts (7 tests) 10ms
   ✓ isTestDatabaseUrl > debe retornar true para URLs válidas que apuntan a bases de datos de prueba
   ✓ isTestDatabaseUrl > debe retornar false para URLs que apuntan a la base de desarrollo principal
   ✓ isTestDatabaseUrl > debe retornar false para URLs que apuntan a entornos de producción
   ✓ isTestDatabaseUrl > debe retornar false para URLs nulas, vacías o con protocolo no soportado
   ✓ assertTestDatabase > no debe lanzar error cuando la URL es una base de datos de prueba válida
   ✓ assertTestDatabase > debe lanzar DatabaseSafetyError al intentar usar la base de desarrollo (campusmente_db)
   ✓ assertTestDatabase > debe lanzar DatabaseSafetyError ante URL vacía o indefinida
 ✓ src/env.spec.ts (5 tests) 13ms

 Test Files  2 passed (2)
      Tests  12 passed (12)
```
- Resultado: **PASS** (7 pruebas unitarias nuevas exitosas).

### 2.2 Pruebas Unitarias en Memoria de Lógica de Salud (`apps/api/src/health/health.service.spec.ts`)
Comando:
```powershell
pnpm --filter @campusmente/api run test:unit
```
Salida observada:
```
 ✓ src/health/health.service.spec.ts (4 tests) 11ms
   ✓ getLiveness > debe retornar estado 'ok', timestamp ISO válido y uptime no negativo
   ✓ getReadiness > debe reportar estado 'ok' y base de datos 'connected' cuando el checker de DB responde true
   ✓ getReadiness > debe reportar estado 'error' y base de datos 'disconnected' cuando el checker de DB responde false
   ✓ getReadiness > debe capturar excepciones del checker de DB y degradar a estado 'error' sin propagar error no controlado
 ✓ src/infrastructure/prisma/prisma.service.spec.ts (3 tests) 153ms

 Test Files  2 passed (2)
      Tests  7 passed (7)
```
- Resultado: **PASS** (4 pruebas unitarias nuevas exitosas).

### 2.3 Pruebas de API e Integración con Persistencia Real (`apps/api/test/app.api.spec.ts`)
Comando:
```powershell
pnpm run test:api
```
Salida observada:
```
 ✓ test/app.api.spec.ts (6 tests) 268ms
   ✓ API Endpoints de Salud (Supertest) > GET /health/live debe responder 200 OK con payload de liveness
   ✓ API Endpoints de Salud (Supertest) > GET /health/ready debe responder 200 OK con readiness de infraestructura
   ✓ Persistencia Real en Base de Datos de Prueba (campusmente_test) > debe persistir un AuditEvent sintético y recuperarlo con tipos e integridad íntegros
   ✓ Persistencia Real en Base de Datos de Prueba (campusmente_test) > debe persistir un SystemSetting sintético y validar campos JSONB
   ✓ Protección de Base de Datos (Database Safety Guard) > debe rechazar explícitamente operaciones contra base de datos no de prueba
   ✓ Protección de Base de Datos (Database Safety Guard) > debe rechazar cadenas vacías o indefinidas para prevenir ejecución desprotegida

 Test Files  1 passed (1)
      Tests  6 passed (6)
```
- Resultado: **PASS** (6 pruebas de API e integración exitosas).

### 2.4 Verificación de Calidad y Formato
Comandos:
```powershell
pnpm run format:check
pnpm run lint
pnpm run typecheck
pnpm run scan:secrets
```
Resultados:
- `format:check`: Prettier código 0 (**PASS**)
- `lint`: ESLint y verificador de límites código 0 (**PASS**)
- `typecheck`: Compilación TypeScript estricta en 5 proyectos código 0 (**PASS**)
- `scan:secrets`: Cero fugas de secretos detectadas (**PASS**)

---

## 3. Conclusión
La tarea `CM-FND-007` queda completamente verificada. El monorepo cuenta con infraestructura automatizada de pruebas unitarias puras en memoria, pruebas de API con Supertest y persistencia real aislada en la base de datos temporal `campusmente_test`, resguardada por el guard de seguridad `assertTestDatabase`.
