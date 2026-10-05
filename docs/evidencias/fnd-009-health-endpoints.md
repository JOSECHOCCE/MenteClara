# Evidencia de Endpoints de Salud y Disponibilidad del Backend — CM-FND-009

Fecha y hora: 2026-10-05T17:40:00-05:00
Tarea: `CM-FND-009` — Exponer salud y disponibilidad del backend
Estado: **VERIFICADO**

---

## 1. Diseño y Separación de Liveness vs Readiness

En conformidad con las directrices de arquitectura, observabilidad y resiliencia (RNF-OBS-02, RNF-DISP-04):
- **Liveness Probe (`GET /health/live`):**
  - Mide estrictamente si el proceso Node.js y su bucle de eventos están activos y respondiendo peticiones HTTP.
  - **Desacoplamiento total:** No depende de PostgreSQL ni de servicios externos. Si la base de datos se encuentra caída o reiniciando, `/health/live` continúa respondiendo **HTTP 200 OK**, impidiendo que Kubernetes o Docker reinicien innecesariamente el contenedor.
  - Payload mínimo: `{ "status": "ok", "timestamp": "...", "uptimeSeconds": 123 }`.
- **Readiness Probe (`GET /health/ready`):**
  - Mide si la aplicación está lista para aceptar tráfico y procesar operaciones que requieren persistencia.
  - Comprobaciones integradas:
    1. **Conectividad a Base de Datos:** Ping ligero `SELECT 1` sobre PostgreSQL / pgvector.
    2. **Estado de Migraciones:** Consulta a la tabla `_prisma_migrations` para constatar que las migraciones de esquema se encuentran aplicadas.
  - Códigos de respuesta HTTP:
    - **HTTP 200 OK:** Base de datos conectada y migraciones aplicadas (`status: "ok"`).
    - **HTTP 503 Service Unavailable:** Base de datos caída o migraciones pendientes/desconocidas (`status: "error"`).
- **Protección contra Fuga de Datos Internos (RNF-DISP-04/CA-01):**
  - Todas las excepciones de infraestructura son capturadas internamente.
  - Las respuestas nunca exponen cadenas de conexión, contraseñas, URLs internas, nombres de host o volcados de error / stack traces.

---

## 2. Pruebas y Comprobaciones Ejecutadas

### 2.1 Pruebas Unitarias de Lógica de Salud (`apps/api/src/health/health.service.spec.ts`)
Comando:
```powershell
pnpm --filter @campusmente/api run test:unit
```
Salida observada:
```
 ✓ src/health/health.service.spec.ts (7 tests) 13ms
   ✓ Liveness Probe (getLiveness) > debe retornar estado 'ok', timestamp ISO válido y uptime no negativo
   ✓ Liveness Probe (getLiveness) > debe mantenerse en estado 'ok' independientemente del estado de la base de datos
   ✓ Readiness Probe (getReadiness) > debe reportar estado 'ok' cuando base de datos y migraciones están activas y aplicadas
   ✓ Readiness Probe (getReadiness) > debe degradar a estado 'error' y database 'disconnected' cuando el checker de DB responde false (Prueba Negativa)
   ✓ Readiness Probe (getReadiness) > debe capturar excepciones en la comprobación de DB y retornar 'error' sin propagar excepción no controlada
   ✓ Readiness Probe (getReadiness) > debe reportar 'error' si la base de datos responde pero las migraciones están pendientes
   ✓ Readiness Probe (getReadiness) > debe capturar excepciones en el checker de migraciones y marcar estado 'unknown'
 ✓ src/infrastructure/prisma/prisma.service.spec.ts (3 tests) 183ms

 Test Files  2 passed (2)
      Tests  10 passed (10)
```
- Resultado: **PASS** (7 pruebas unitarias de salud exitosas).

### 2.2 Pruebas de Integración de API con Supertest (`apps/api/test/app.api.spec.ts`)
Comando:
```powershell
pnpm run test:api
```
Salida observada:
```
 ✓ test/app.api.spec.ts (7 tests) 395ms
   ✓ API Endpoints de Salud (Supertest) > GET /health/live debe responder 200 OK con payload de liveness y sin secretos
   ✓ API Endpoints de Salud (Supertest) > GET /health/ready debe responder 200 OK con readiness de infraestructura y migraciones
   ✓ API Endpoints de Salud (Supertest) > ante DB caída: /health/live debe mantenerse en 200 OK y /health/ready debe degradar a 503 Service Unavailable (Prueba Negativa)
   ✓ Persistencia Real en Base de Datos de Prueba (campusmente_test) > debe persistir un AuditEvent sintético y recuperarlo con tipos e integridad íntegros
   ✓ Persistencia Real en Base de Datos de Prueba (campusmente_test) > debe persistir un SystemSetting sintético y validar campos JSONB
   ✓ Protección de Base de Datos (Database Safety Guard) > debe rechazar explícitamente operaciones contra base de datos no de prueba
   ✓ Protección de Base de Datos (Database Safety Guard) > debe rechazar cadenas vacías o indefinidas para prevenir ejecución desprotegida

 Test Files  1 passed (1)
      Tests  7 passed (7)
```
- Resultado: **PASS** (Comprobación de 200 OK, degradación a 503 y cero fuga de secretos verificadas).

### 2.3 Verificación de Suite Completa y Calidad Monorepo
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
- `test:unit`: 31 tests pasando (**PASS**)
- `test:api`: 7 tests pasando (**PASS**)
- `test:e2e`: 3 tests pasando (**PASS**)
- `lint`: 0 errores, límites arquitectónicos respetados (**PASS**)
- `typecheck`: 0 errores en los 5 proyectos (**PASS**)
- `scan:secrets`: 0 secretos detectados (**PASS**)
- `format:check`: Prettier 100% conforme (**PASS**)

---

## 3. Conclusión
La tarea `CM-FND-009` queda completamente verificada. El backend dispone de endpoints de liveness y readiness desacoplados, con comprobación real de base de datos y migraciones, degradación a HTTP 503 sin fuga de secretos y suite automatizada de pruebas unitarias y de integración.
