# Evidencia de Tarea CM-ADM-007: Auditoría Administrativa sin Datos Clínicos y con Cero Secretos

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-007` — Consultar auditoría con filtros minimizados
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S7):** "Admin no ve cuerpo de ficha; query ajena no filtra identidad excesiva; salida sin secretos (CM-ADM-007)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-04/CA-01`: Los registros se filtran por fecha, tipo y actor cuando corresponda.
  - `RF-ADMIN-04/CA-02`: La auditoría no revela contenido sensible innecesario ni texto personal o clínico.
  - `RNF-PRI-07`: Protección de privacidad y minimización de datos en consultas operativas.
  - `HU-ADMIN-04/CA-01`: Administrador filtra auditoría por fecha, tipo o actor; visualiza eventos autorizados sin revelar texto personal ni respuestas clínicas completas.
  - `HU-ADMIN-04/CA-02`: Inmutabilidad de auditoría: intentos de modificación o borrado son terminantemente rechazados.
  - `CM-SEC-004`, `CM-IDN-005`, `CM-PSY-004`: Contratos de seguridad, identidades y auditoría append-only sin FKs inventadas.

---

## 2. Componentes Implementados

### 2.1 Contratos, Validación y Sanitización (`packages/contracts/src/administration.ts`)
1. **Parámetros de Consulta Permitidos (`ALLOWED_ADMIN_AUDIT_QUERY_KEYS` / `validateAdminAuditQuery`):**
   - Lista blanca cerrada: `page`, `limit`, `startDate`, `endDate`, `action`, `entityType`, `actorId`, `outcome`.
   - Rechazo inmediato de parámetros no autorizados o query keys ajenas con `ProhibitedAuditQueryError` (S7).
   - Validaciones de formato y límites: fechas ISO 8601 válidas (`startDate <= endDate`), paginación `page >= 1`, `1 <= limit <= 100`, sanitización de strings alfanuméricos.
2. **Exclusión Estricta de Secretos Técnicos (`PROHIBITED_AUDIT_SECRET_KEYS`):**
   - Lista negra: `password`, `passwordHash`, `token`, `secret`, `jwt`, `apiKey`, `api_key`, `accessToken`, `refreshToken`, `salt`, `pin`, `otp`, `privateKey`, `credential`.
   - Los sanitizadores eliminan estas claves en cualquier nivel del objeto de metadatos de auditoría.
3. **Exclusión Estricta de Cuerpos Clínicos y Fichas de Preparación (`PROHIBITED_AUDIT_CLINICAL_BODY_KEYS`):**
   - Lista negra clínica: `topics`, `concerns`, `clinicalNotes`, `answers`, `responses`, `phq9`, `gad7`, `diagnosticCategory`, `symptoms`, `rawNotes`, `content`, `narrative`, `messageBody`.
   - En eventos de fichas (`PREPARATION_SHEET_CREATED`, `PREPARATION_SHEET_UPDATED`, etc.), se preservan los metadatos de ciclo de vida (`sheetId`, `status`, `actorId`, `timestamp`), pero el cuerpo clínico se purga por completo antes de retornar los datos al administrador.
4. **Función de Aserción de Privacidad (`assertAdminAuditEventExcludesSecretsAndClinicalBody`):**
   - Valida recursivamente cada evento de auditoría sanitizado para garantizar que jamás se fuguen secretos técnicos ni información clínica confidencial.

### 2.2 Servicio Backend (`apps/api/src/administration/admin-audit.service.ts`)
1. **Consulta Paginada y Filtrado con RBAC:**
   - Rol `ADMIN`: Puede consultar eventos en rango de fechas, filtrar por `action`, `entityType`, `actorId`, y `outcome`. Cada evento retornado es sanitizado con `sanitizeAuditEventForAdmin`.
   - Rol `PSYCHOLOGIST`: Solo tiene permitido consultar sus propios eventos operativos (`actorId === currentUser.id`). Si no especifica `actorId`, el servicio lo autocompleta con su ID; si intenta consultar registros de otro actor, el servicio rechaza la petición con `ForbiddenException` (HTTP 403: "Los profesionales únicamente tienen permitido consultar eventos de auditoría de su propia autoría").
2. **Garantía de Inmutabilidad (HU-ADMIN-04/CA-02, RNF-AUD-02):**
   - Métodos `update` y `delete` arrojan `AuditImmutabilityError` para certificar la naturaleza append-only del log de auditoría.

### 2.3 Controlador REST y Verificación de Inmutabilidad (`apps/api/src/administration/admin-audit.controller.ts`)
1. **Rutas:** `@Controller(["administration/audit-events", "admin/audit-events", "admin/audit"])`.
2. **Método `@Get()`:** Protegido con `@UseGuards(RolesGuard)` y `@Roles(UserRole.ADMIN, UserRole.PSYCHOLOGIST)`. Retorna la colección paginada y sanitizada.
3. **Métodos Bloqueados:** `@Put(":id")`, `@Patch(":id")` y `@Delete(":id")` arrojan de inmediato `MethodNotAllowedException` (HTTP 405) impidiendo cualquier manipulación de registros de auditoría.

---

## 3. Verificación de Pruebas Automatizadas

### 3.1 Suite de Contratos (`packages/contracts/src/administration.spec.ts`)
- **Sección 12:** Regla S7 — Auditoría administrativa sin datos clínicos ni secretos.
- Total de pruebas en contratos: **47 passed (47)**.
- Tiempo de ejecución: **133 ms** (duración total 9.29s).
- Casos cubiertos:
  - Whitelist de parámetros de consulta y rechazo de campos no autorizados.
  - Purgado de secretos técnicos (`passwordHash`, `jwt`, `apiKey`, etc.).
  - Purgado de cuerpo de ficha de preparación (`topics`, `concerns`, `answers`, etc.).
  - Preservación de metadatos operativos (`sheetId`, `status`, `resourceSlug`).
  - Validación de rango de fechas y límites de paginación.

### 3.2 Suite de Backend API (`apps/api/src/administration/`)
- Total de suites ejecutadas: **4 passed (4)** (`admin-audit.service.spec.ts`, `metrics.service.spec.ts`, `metrics.controller.spec.ts`, `admin-audit.controller.spec.ts`).
- Total de pruebas en API: **46 passed (46)**.
- Tiempo de ejecución de pruebas: **447 ms** (duración total 27.64s).
- Casos de auditoría administrativa cubiertos:
  - Paginación y conteo total de auditoría.
  - Rechazo de filtros fuera de lista blanca con `BadRequestException`.
  - Sanitización en servicio eliminando datos clínicos y secretos.
  - Restricción de psicólogos a sus propios eventos (autofill de `actorId` y rechazo con `ForbiddenException` ante intentos ajenos).
  - Lanzamiento de `AuditImmutabilityError` en mutaciones de servicio.
  - Controlador delegando correctamente con usuario autenticado.
  - Bloqueo de mutaciones en controlador con `MethodNotAllowedException` en `PUT`, `PATCH` y `DELETE`.

---

## 4. Métricas de Pruebas
- **Total de pruebas ejecutadas:** 93
- **Pruebas aprobadas:** 93
- **Pruebas fallidas:** 0
- **Duración de ejecución de pruebas:** ~0.58s (580ms de pruebas activas)
- **Riesgo:** `Risk: none` (código nuevo modular, aislado con contratos cerrados y pruebas unitarias completas).
