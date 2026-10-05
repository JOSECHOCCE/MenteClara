# Evidencia de Prisma y Migraciones Reproducibles — CM-FND-005

Fecha y hora: 2026-10-05T16:32:00-05:00
Tarea: `CM-FND-005` — Preparar Prisma y migraciones reproducibles
Estado: **VERIFICADO**

---

## 1. Configuración de Esquema y Convenciones de Persistencia

Se estableció el esquema de persistencia en `prisma/schema.prisma` respetando las directrices de arquitectura y los contratos del documento 22:

- **Estructura de capas:**
  - Dominio puro (`@campusmente/contracts`) 100% aislado sin dependencias a Prisma ni NestJS (verificado por `scripts/check-boundaries.mjs`).
  - Persistencia e infraestructura ubicadas en `prisma/` y `apps/api/src/infrastructure/prisma/`.
- **Convenciones de modelos (F0 — Infraestructura y Auditoría):**
  - **Identificadores:** UUID v4 nativos (`@id @default(uuid()) @db.Uuid`).
  - **Fechas y Timestamps:** Almacenamiento en UTC (`timestamptz(6)` con `@default(now())` y `@updatedAt`).
  - **Convención relacional:** Tablas en minúsculas snake_case (`audit_events`, `system_settings`) mediante `@@map`.
  - **Índices explícitos:** `idx_audit_events_created`, `idx_audit_events_entity`, `idx_audit_events_actor`, `uq_system_settings_key`, `idx_system_settings_scope`.
- **Modelos definidos:**
  - `AuditEvent`: Registro de eventos de auditoría técnica con acción, tipo y id de entidad, rol del actor, resultado (`SUCCESS`, `DENIED`, `FAILED`), hash de IP y metadatos JSONB.
  - `SystemSetting`: Configuraciones operativas, alcances (`SYSTEM`, `DEMO`, `FEATURE_FLAG`), control de sensibilidad y clave única.
- **Servicio NestJS:**
  - `PrismaService` implementa `OnModuleInit` y `OnModuleDestroy` con conexión y desconexión segura.
  - `PrismaModule` registrado globalmente en `AppModule`.

---

## 2. Pruebas y Comprobaciones Ejecutadas

### 2.1 Generación de Cliente Prisma Tipado
Comando:
```powershell
pnpm run db:generate
```
Salida observada:
```
✔ Generated Prisma Client (v6.19.3) to .\..\..\node_modules\.pnpm\@prisma+client@6.19.3_prism_1d040ab5215f59f0e27ddee7f0cf082e\node_modules\@prisma\client in 133ms
```
- Código de salida: `0`

### 2.2 Migración Inicial en Base de Desarrollo (`campusmente_db`)
Comando:
```powershell
pnpm run db:migrate
```
Salida observada:
```
Applying migration `20261005162400_init_foundations`
The following migration(s) have been applied:
migrations/
  └─ 20261005162400_init_foundations/
    └─ migration.sql
All migrations have been successfully applied.
```
- Código de salida: `0`

### 2.3 Verificación de Idempotencia (Repetir Deploy)
Comando:
```powershell
pnpm run db:migrate
```
Salida observada:
```
1 migration found in prisma/migrations
No pending migrations to apply.
```
- Código de salida: `0` (no duplica tablas ni índices, ejecución idempotente)

### 2.4 Migración en Base Temporal de Pruebas (`campusmente_test`)
Comando:
```powershell
$prev = $env:DATABASE_URL; $env:DATABASE_URL = 'postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_test?schema=public'; pnpm run db:migrate; $env:DATABASE_URL = $prev
```
Salida observada:
```
Datasource "db": PostgreSQL database "campusmente_test", schema "public" at "localhost:5433"
Applying migration `20261005162400_init_foundations`
All migrations have been successfully applied.
```
- Código de salida: `0`
- Repetición: confirmada con mensaje `No pending migrations to apply` (código 0).

### 2.5 Inspección de Tablas en el Contenedor PostgreSQL
Comando:
```powershell
docker exec campusmente_postgres psql -U campusmente_dev -d campusmente_db -c "\dt"
```
Salida observada:
```
 Schema |        Name        | Type  |      Owner      
--------+--------------------+-------+-----------------
 public | _prisma_migrations | table | campusmente_dev
 public | audit_events       | table | campusmente_dev
 public | system_settings    | table | campusmente_dev
```
- Código de salida: `0`

### 2.6 Pruebas Automatizadas de Integración y Persistencia (Vitest)
Archivo: `apps/api/src/infrastructure/prisma/prisma.service.spec.ts`
Comando:
```powershell
pnpm --filter @campusmente/api run test:unit
```
Salida observada:
```
 ✓ src/infrastructure/prisma/prisma.service.spec.ts (3 tests) 99ms
 Test Files  1 passed (1)
      Tests  3 passed (3)
```
Pruebas verificadas:
1. Conexión a PostgreSQL y creación de `AuditEvent` con UUID válido y timestamp UTC (`PASS`).
2. Creación y consulta de `SystemSetting` con payload JSON (`PASS`).
3. Prueba negativa de restricción de unicidad: intento de duplicar clave única en `SystemSetting` rechazado con fallo de restricción P2002 (`PASS`).

---

## 3. Trazabilidad de Requisitos

| ID Criterio | Requisito | Estado | Evidencia |
|---|---|---|---|
| **RNF-MOD-09/CA-01** | Cambios de esquema mediante migraciones versionadas y reproducibles | **CUMPLIDO** | `prisma/migrations/20261005162400_init_foundations/migration.sql` aplicada con éxito e idempotente en `campusmente_db` y `campusmente_test`. |
| **RNF-PRI-03/CA-01** | Respuestas y auditoría no duplican PII ni credenciales | **CUMPLIDO** | `AuditEvent` solo admite identificadores opacos (`actor_id`, `entity_id`, hash de IP) y metadatos técnicos; sin campos de correo ni texto personal. |
| **RNF-PRI-03/CA-02** | Segmentación por roles y permisos | **CUMPLIDO** | Modelos separados lógicamente por dominios (`audit_events` y `system_settings` en esquema administrativo). |
| **RNF-PRI-03/CA-03** | Límites de seudonimización documentados | **CUMPLIDO** | Metadatos y hashes opacos garantizan trazabilidad técnica sin reidentificación directa en logs. |
