# Evidencia de Tarea CM-ADM-008: Configuración Operativa No Clínica y Política de TTL de Pases QR

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-008` — Gestionar configuración no clínica con esquema
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S8):** "PUT sin CSRF falla; no reactivar viejos pases; TTL distinto10080 no aplica sin decisión de alcance explícita (CM-ADM-008)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-02/CA-01`: El administrador no modifica umbrales clínicos ni contactos de crisis salvo que tenga rol clínico autorizado.
  - `RF-ADMIN-02/CA-02`: Los cambios de configuración se registran en auditoría append-only.
  - `RF-ADMIN-06/CA-01`: La política de vigencia se aplica a nuevos pases emitidos en el futuro.
  - `RF-ADMIN-06/CA-02`: Los cambios de configuración no reactivan pases revocados o expirados ni extienden su fecha de caducidad.
  - `RNF-MOD-08/CA-01`: Configuración modular mediante variables de entorno y almacenamiento persistente sin tocar código de infraestructura.
  - `HU-ADMIN-02/CA-01`: Administrador actualiza la duración predeterminada de nuevos QR; el sistema aplica el valor a pases futuros y registra el cambio.
  - `HU-ADMIN-02/CA-02`: Restricción clínica: cuando un administrador sin rol clínico intenta cambiar una regla de crisis o umbral clínico, la operación es denegada.
  - `DEC-P01`: Política provisional de 7 días (10080 minutos) en Fase 1; TTL distinto bloqueado sin decisión de alcance explícita.

---

## 2. Componentes Implementados

### 2.1 Contratos, Esquemas y Validaciones (`packages/contracts/src/administration.ts`)
1. **Lista Blanca Cerrada de Claves Permitidas (`ALLOWED_SYSTEM_SETTING_KEYS` / `validateSystemSettingKey`):**
   - Claves autorizadas: `qr.ttl_minutes`, `metrics.k_anonymity_threshold`, `session.timeout_minutes`, `observability.log_level`, `notifications.email_enabled`, `system.maintenance_mode`.
   - Rechazo de claves no autorizadas o fuera de catálogo con `ProhibitedSystemSettingError`.
2. **Prohibición Estricta de Claves y Contenido Clínico o Secreto (`PROHIBITED_CLINICAL_OR_SECRET_SETTING_PATTERNS` / `assertNoClinicalOrSecretSetting`):**
   - Lista de patrones bloqueados: `phq`, `gad`, `crisis`, `clinical_threshold`, `diagnostic_threshold`, `clinical`, `triage`, `diagnosis`, `secret`, `password`, `jwt`, `token`, `credential`, `privatekey`, `apikey`.
   - Si un administrador intenta consultar o actualizar claves como `phq9_threshold`, `crisis_contacts` o `jwt_secret`, la petición es rechazada de inmediato (`RF-ADMIN-02/CA-01`, `HU-ADMIN-02/CA-02`).
3. **Compuerta DEC-P01 y Regla S8 para TTL de Pases QR (`DEFAULT_QR_TTL_MINUTES = 10080`):**
   - El TTL predeterminado y canónico en Fase 1 es de 10080 minutos (7 días).
   - Cualquier intento de configurar un TTL distinto de 10080 minutos sin proporcionar una decisión de alcance explícita (`explicitScopeDecision`) es bloqueado con `DecP01ScopeDecisionRequiredError`.
   - Se valida que el TTL se encuentre en el rango permitido (entre 60 y 43200 minutos).
4. **Control de Concurrencia Optimista (CAS) (`expectedRevision` / `SettingRevisionConflictError`):**
   - Exige `expectedRevision >= 1`.
   - Si la revisión en base de datos difiere de la esperada por el cliente, se arroja `ConflictException` (HTTP 409).
5. **Aserción de No Reactivación de Pases Viejos (`assertSettingUpdatePreservesExistingPasses`):**
   - Certifica que la actualización de la política de QR tiene un impacto de 0 mutaciones sobre los pases ya emitidos (`RF-ADMIN-06/CA-02`).

### 2.2 Servicio Backend (`apps/api/src/administration/admin-settings.service.ts`)
1. **Lectura Segura (`getSetting`):**
   - Valida la clave contra la lista blanca.
   - Retorna la configuración almacenada en `SystemSetting` o el valor por defecto si aún no ha sido persistida (revisión 1).
2. **Actualización Segura y Auditoría (`updateSetting`):**
   - Valida el payload con `validateUpdateSystemSetting`.
   - Ejecuta verificación CAS con `expectedRevision`.
   - Incrementa atómicamente la revisión (`nextRevision = currentRevision + 1`).
   - Registra el evento en `AuditService` (`action: "CONFIG_UPDATED"`, `entityType: "SYSTEM_SETTING"`, `entityId: key`) con la revisión previa, nueva y `explicitScopeDecision`.
   - Asegura cero modificaciones sobre pases existentes en la tabla `qr_passes`.

### 2.3 Controlador REST y Protección CSRF (`apps/api/src/administration/admin-settings.controller.ts`)
1. **Endpoints:**
   - `GET /administration/settings/:key` (y alias `/admin/settings/:key`), protegido con `@Roles(UserRole.ADMIN)`.
   - `PUT /administration/settings/:key` (y alias `/admin/settings/:key`), protegido con `@Roles(UserRole.ADMIN)` y el guardia global `CsrfGuard`.
2. **Regla S8: "PUT sin CSRF falla":**
   - Verificado mediante pruebas unitarias en `admin-settings.controller.spec.ts`: peticiones PUT sin cookie CSRF (`cm_csrf`), sin cabecera `x-csrf-token`, o con tokens discrepantes son rechazadas con `ForbiddenException` (HTTP 403). Solo prosperan cuando el token CSRF es legítimo y coincide.

---

## 3. Verificación de Pruebas Automatizadas

### 3.1 Suite de Contratos (`packages/contracts/src/administration.spec.ts`)
- **Sección 13:** Configuración no clínica, concurrencia (CAS) y TTL de pases QR.
- Total de pruebas en contratos: **63 passed (63)**.
- Tiempo de ejecución: **95 ms** (duración total 1.22s).
- Casos cubiertos:
  - Whitelist de claves operativas y rechazo de claves no autorizadas.
  - Bloqueo de claves clínicas (`phq9_threshold`, `crisis_contacts`) y secretos (`jwt_secret`, `db_password`).
  - Bloqueo de TTL distinto de 10080 sin `explicitScopeDecision` (Spec S8 / DEC-P01).
  - Aceptación de TTL distinto de 10080 con `explicitScopeDecision` formal.
  - Validación de rango de TTL (60 a 43200 minutos).
  - Validación de tipos para k-anonymity (5-50) y niveles de observabilidad.
  - Aserción de no reactivación de pases existentes.

### 3.2 Suite de Backend API (`apps/api/src/administration/`)
- Total de suites ejecutadas: **6 passed (6)**.
- Total de pruebas en API: **62 passed (62)**.
- Tiempo de ejecución de pruebas: **196 ms** (duración total 3.79s).
- Casos de administración y configuraciones cubiertos:
  - `AdminSettingsService`: retorno de defaults, lectura de BD, rechazo de claves prohibidas.
  - `AdminSettingsService`: actualización con incremento de revisión, CAS conflict con 409, registro en auditoría append-only.
  - `AdminSettingsService`: bloqueo de TTL !== 10080 sin decisión de alcance y aceptación con decisión.
  - `AdminSettingsService`: garantía de que no se mutan pases históricos.
  - `AdminSettingsController`: delegación de GET y PUT con rol ADMIN.
  - `CsrfGuard`: verificación estricta de que PUT sin cookie o sin cabecera CSRF falla con 403 Forbidden (Spec S8).

---

## 4. Métricas de Pruebas
- **Total de pruebas ejecutadas:** 125
- **Pruebas aprobadas:** 125 (100%)
- **Pruebas fallidas:** 0
- **Duración de ejecución de pruebas:** ~0.29s (291ms de pruebas activas)
- **Riesgo:** `Risk: none` (código modular nuevo, tipado estricto, compuertas de seguridad CSRF y DEC-P01 verificadas).
