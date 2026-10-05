# Evidencia CM-FND-012: Crear infraestructura de seeds sintéticos y reset acotado

| Campo                 | Valor                                                          |
| --------------------- | -------------------------------------------------------------- |
| **Tarea**             | CM-FND-012                                                     |
| **Bloque**            | F0 — Fundaciones y Entorno                                     |
| **Fecha**             | 2026-10-05                                                     |
| **Estado**            | VERIFICADO                                                     |
| **Criterios Clave**   | Idempotencia estricta, guardia de BD demo/test, reset acotado   |

---

## 1. Contexto y Objetivos

El objetivo de CM-FND-012 según el backlog maestro y RNF-PRI-08 es:
1. Establecer la infraestructura modular y reproducible de seeds sintéticos (`scripts/seed.ts`, `scripts/seeders/`).
2. Garantizar que todos los datos sembrados sean **estrictamente sintéticos y ficticios** rotulados con `DEMO_SYNTHETIC_UNSCH_2026`.
3. Implementar guardias de base de datos (`assertSeedableDatabase`, `assertResettableDatabase`) en `@campusmente/config` que impidan terminantemente la ejecución accidental contra entornos de producción (`NODE_ENV=production` o URLs de producción).
4. Cumplir la regla de seguridad del backlog: **"reset rechaza DB no demo"** (la operación destructiva de reset solo procede en bases de datos explícitamente marcadas como `demo` o `test`).
5. En F0, sembrar únicamente entidades actualmente migradas (`system_settings` y `audit_events`), preparando el registro extensible para incorporar `F1_IDENTITY`, `F2_EVALUATIONS`, etc., a medida que sus tablas sean migradas.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio (`packages/contracts/src/index.ts`)
- **`SYNTHETIC_SEED_TAG`**: `"DEMO_SYNTHETIC_UNSCH_2026"` para trazabilidad y auditoría.
- **`SeedModuleId`**: Enum con los bloques modulares (`F0_FOUNDATIONS`, `F1_IDENTITY`, `F2_EVALUATIONS`, etc.).
- **`SeedModuleResult`** y **`SeedExecutionReport`**: Estructuras de reporte de ejecución.
- **`SyntheticSettingDefinition`**: Tipado de configuración para `SystemSetting`.

### 2.2 Guardias de Seguridad (`packages/config/src/database-guard.ts`)
- **`isProductionDatabaseUrl(url)`**: Identifica hostnames o rutas que contienen `prod`, `production`, `cloud-sql`, etc.
- **`isDemoOrTestDatabaseUrl(url)`**: Verifica que el nombre de la BD contenga `demo`, `test` o termine en `_demo`, `_test`.
- **`isSeedableDatabaseUrl(url, allowLocalDev)`**: Permite demo, test y base local de desarrollo (`campusmente_db`), rechazando producción de forma absoluta.
- **`assertSeedableDatabase(url, { nodeEnv })`**: Lanza `DatabaseSafetyError` si `nodeEnv === 'production'`, si la URL es de producción o si no es una base seedable autorizada.
- **`assertResettableDatabase(url, { nodeEnv })`**: Lanza `DatabaseSafetyError` si no es explícitamente una base `demo` o `test`, bloqueando resets destructivos en `campusmente_db` y producción.

### 2.3 Seeder Fundacional F0 (`scripts/seeders/f0-foundations.seeder.ts`)
- Sembrado idempotente con `upsert` de 5 configuraciones en `system_settings`:
  - `app.platform_name`: Nombre de la plataforma institucional (UNSCH).
  - `app.demo_mode`: Configuración del modo demo con indicador sintético.
  - `clinical.disclaimer`: Descargo ético de orientación temprana universitaria.
  - `crisis.emergency_contacts`: Contactos ficticios de demostración (Línea 113, Unidad de Psicología UNSCH).
  - `content.lifecycle_default`: Estado inicial para contenidos y reglas.
- Sembrado idempotente con `upsert` de 1 evento de auditoría en `audit_events`:
  - UUID determinístico: `00000000-0000-4000-8000-000000000001`.
  - Acción: `SYSTEM_BOOTSTRAP_SEEDED`.
- Reset acotado (`reset()`): Elimina únicamente las configuraciones y el evento sembrados por este módulo, sin tocar datos ajenos.

### 2.4 Registro y CLI (`scripts/seeders/seed-registry.ts`, `scripts/seed.ts`, `prisma/seed.ts`)
- `SeedRegistry`: Gestiona la ejecución modular secuencial y el cálculo de métricas.
- `scripts/seed.ts`: CLI ejecutable con soporte para:
  - `pnpm db:seed`: Ejecución normal idempotente.
  - `pnpm db:seed:reset` o `--reset`: Reset acotado previo a la siembra.
  - `--reset-only`: Solo ejecutar limpieza acotada.
  - `--module=<id>`: Ejecutar un módulo específico.
  - `--url=<url>`: Especificar URL de conexión explícita.
- `prisma/seed.ts`: Enlace para que `prisma db seed` ejecute el CLI centralizado.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Idempotencia Comprobada
- **Ejecución 1 en `campusmente_test`**:
  ```
  ✓ [F0_FOUNDATIONS] Creados: 6 | Actualizados: 0 | Omitidos: 0 (66ms)
  Total Registros : Creados: 6 | Actualizados: 0 | Duración: 66ms
  ```
- **Ejecución 2 en `campusmente_test` (Idempotente)**:
  ```
  ✓ [F0_FOUNDATIONS] Creados: 0 | Actualizados: 6 | Omitidos: 0 (56ms)
  Total Registros : Creados: 0 | Actualizados: 6 | Duración: 56ms
  ```
  *Cero duplicados generados. La base de datos mantiene integridad referencial.*

### 3.2 Reset Acotado Comprobado
- **Ejecución con `--reset` en `campusmente_test`**:
  ```
  [Seguridad] Validando que la base sea demo/test para reset acotado...
  [Seguridad] Validando que la base permita ejecución de seeds...
  ✓ [F0_FOUNDATIONS] Creados: 6 | Actualizados: 0 | Omitidos: 0
  ```
- **Ejecución con `--reset-only` en `campusmente_test`**:
  ```
  [Reset Acotado Completado] Registros eliminados: 6
    - Módulo F0_FOUNDATIONS: 6 registros eliminados
  ```

### 3.3 Pruebas de Seguridad Negativas
1. **Intento de reset sobre base no-demo (`campusmente_db`)**:
   - Salida: `[DatabaseSafetyError] Reset bloqueado: La operación destructiva de reset solo está permitida en bases de datos explícitamente marcadas como 'demo' o 'test'.`
   - Código de salida: 1 (Bloqueado).
2. **Intento de seed con `NODE_ENV=production`**:
   - Salida: `[DatabaseSafetyError] Operación bloqueada: No se permite ejecutar seeds sintéticos en entorno de producción (NODE_ENV=production).`
   - Código de salida: 1 (Bloqueado).
3. **Intento de seed o reset contra URL de producción**:
   - Salida: `[DatabaseSafetyError] Operación bloqueada: La URL apunta a un entorno de producción.`
   - Código de salida: 1 (Bloqueado).

---

## 4. Conteo de Pruebas Automatizadas

| Suite de Pruebas | Antes de CM-FND-012 | Nuevas en CM-FND-012 | Total Después |
| :--- | :---: | :---: | :---: |
| `@campusmente/contracts` | 6 | +1 | 7 |
| `@campusmente/config` | 12 | +12 | 24 |
| `@campusmente/ui` | 37 | 0 | 37 |
| `@campusmente/api` (Unitarias) | 10 | 0 | 10 |
| `@campusmente/api` (Integración/API) | 7 | +7 (`seed.api.spec.ts`) | 14 |
| **TOTAL** | **72** | **+20** | **92** |

---

## 5. Resumen de Archivos Afectados

- `packages/contracts/src/index.ts`: Añadidos contratos de seeds y datos sintéticos.
- `packages/contracts/src/index.spec.ts`: Pruebas de contratos de seeds.
- `packages/config/src/database-guard.ts`: Guardias de base de datos para seeds y reset.
- `packages/config/src/database-guard.spec.ts`: 12 nuevas pruebas de seguridad de BD.
- `scripts/seeders/seed-types.ts`: Contrato de seeder modular.
- `scripts/seeders/f0-foundations.seeder.ts`: Seeder F0 con upsert idempotente y reset.
- `scripts/seeders/seed-registry.ts`: Orquestador de módulos de seed.
- `scripts/seed.ts`: CLI de seeds con parseo de banderas y guardias.
- `prisma/seed.ts`: Enlace a scripts/seed.ts para Prisma CLI.
- `apps/api/test/seed.api.spec.ts`: 7 pruebas de integración en BD real `campusmente_test`.
- `package.json`: Scripts `db:seed` y `db:seed:reset`.
- `apps/api/package.json`: Bloque `prisma.seed`.
