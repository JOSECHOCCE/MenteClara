# Evidencia de Implementación: CM-IDN-005 - Gestión de Roles y Estados con Autorización

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-005`
- **Título:** Implementar gestión de roles y estados con autorización
- **Sub-bloque:** B. Identidad, Cuentas y Autenticación
- **Objetivo:** Implementar los endpoints y lógica de servicio para que administradores institucionales (`ADMIN`) puedan gestionar roles (`PATCH /admin/users/:id/role`) y estados de cuenta (`PATCH /admin/users/:id/status`), así como listar usuarios con aislamiento clínico estricto (`GET /admin/users`), invalidando sesiones activas de inmediato ante suspensión/desactivación y auditando cada operación de forma inmutable (append-only).
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos y Criterios Cumplidos

### A. Listado Administrativo de Usuarios (`GET /admin/users`)
1. **Autorización Estricta (RF-AUTH-05/CA-01):**
   - Protegido por `RolesGuard` con `@Roles(UserRole.ADMIN)`.
   - Rechaza solicitudes anónimas con `401 UnauthorizedException` (`UNAUTHENTICATED`).
   - Rechaza solicitudes de estudiantes u otros roles no autorizados con `403 ForbiddenException` (`FORBIDDEN`).
2. **Aislamiento Clínico Total (RF-ADMIN-01/CA-01, RNF-SEC-01):**
   - El payload `AdminUserListItemDto` incluye exclusivamente: `id`, `email`, `fullName`, `status`, `createdAt`, `updatedAt`, `roles`.
   - Garantizado por contrato y sanitización: **no expone** `passwordHash`, contraseñas en texto plano, evaluaciones, notas clínicas ni respuestas a tamizajes.

### B. Gestión Administrativa de Roles (`PATCH /admin/users/:id/role`)
1. **Asignación de Roles por ADMIN (RF-AUTH-05/CA-02):**
   - Permite modificar el rol del usuario objetivo (ej. promover `STUDENT` a `PSYCHOLOGIST`).
   - Validación estricta con Zod (`updateUserRoleSchema.strict()`): rechaza valores no institucionales con `400 BadRequestException`.
2. **Auditoría Append-Only Inmutable (RF-AUTH-05/CA-03):**
   - Registra evento `ROLE_ASSIGNED` mediante `AuditService.record` incluyendo:
     - `actorId`: ID del administrador ejecutante.
     - `actorRole`: `UserRole.ADMIN`.
     - `entityId`: ID del usuario modificado.
     - `metadata`: `previousRoles` y `newRole`.
3. **Salvaguarda contra Auto-Degradación del Administrador:**
   - Si un administrador intenta rebajar su propio rol siendo el único administrador activo del sistema, el sistema bloquea la acción con `403 ForbiddenException`.

### C. Gestión de Estados de Cuenta e Invalidación de Sesiones (`PATCH /admin/users/:id/status`)
1. **Suspensión y Desactivación Inmediata (RF-ADMIN-01/CA-02, RNF-SEC-03, RNF-SEC-05):**
   - Permite a `ADMIN` cambiar el estado a `ACTIVE`, `SUSPENDED` o `DEACTIVATED`.
   - Al suspender o desactivar una cuenta, se invoca `SessionService.invalidateAllUserSessions(targetUserId)`, marcando inmediatamente todas las sesiones activas como inválidas (`isValid = false`).
   - Peticiones subsiguientes con cookies de sesión emitidas previamente son rechazadas de inmediato con `401 UnauthorizedException` o `403 ForbiddenException`.
2. **Auditoría Inmutable de Estados:**
   - Registra eventos de auditoría append-only según el estado resultante:
     - `ACCOUNT_SUSPENDED` ante suspensión (con motivo/razón registrado).
     - `ACCOUNT_DEACTIVATED` ante desactivación.
     - `ACCOUNT_ACTIVATED` ante reactivación.
3. **Salvaguardas de Continuidad y Autoprotección:**
   - Un administrador no puede auto-suspenderse ni auto-desactivar su propia cuenta (`403 ForbiddenException`).
   - Se prohíbe suspender al único administrador activo del sistema (`403 ForbiddenException`).

---

## 3. Cobertura de Pruebas Automatizadas

Se agregaron pruebas unitarias y de integración HTTP E2E:
1. `apps/api/test/identity-admin-users.api.spec.ts` (8 pruebas HTTP supertest E2E):
   - `1. Rechaza peticiones anónimas a /admin/users con HTTP 401 UNAUTHENTICATED`
   - `2. Rechaza peticiones de estudiantes a /admin/users con HTTP 403 FORBIDDEN (RF-AUTH-05/CA-01)`
   - `3. Permite a ADMIN listar usuarios sin revelar contraseñas ni datos clínicos (RF-ADMIN-01/CA-01, RNF-SEC-01)`
   - `4. Permite a ADMIN cambiar rol de estudiante a PSYCHOLOGIST y registra auditoría (RF-AUTH-05/CA-02, CA-03)`
   - `5. Rechaza rol institucional inválido con HTTP 400 (ZodValidationPipe)`
   - `6. Permite a ADMIN suspender una cuenta, e invalida inmediatamente todas sus sesiones activas (RF-ADMIN-01/CA-02, RNF-SEC-03, RNF-SEC-05)`
   - `7. Cuenta suspendida es bloqueada inmediatamente en peticiones posteriores (RNF-SEC-03)`
   - `8. Administrador no puede auto-suspenderse ni auto-degradar su propia cuenta (RF-ADMIN-01)`
2. `apps/api/src/identity/identity.service.spec.ts` (13 pruebas unitarias, 5 nuevas para administración):
   - `listUsersForAdmin retorna usuarios sin contraseñas ni datos clínicos (RF-ADMIN-01/CA-01, RNF-SEC-01)`
   - `updateUserRole actualiza rol y audita ROLE_ASSIGNED (RF-AUTH-05/CA-02, CA-03)`
   - `updateUserRole rechaza auto-degradación si es el único admin activo (RF-AUTH-05)`
   - `updateUserStatus suspende cuenta, invalida todas las sesiones y audita ACCOUNT_SUSPENDED (RF-ADMIN-01/CA-02, RNF-SEC-03, RNF-SEC-05)`
   - `updateUserStatus rechaza auto-suspensión del propio admin (RF-ADMIN-01)`

**Resultados globales tras CM-IDN-005:**
- `@campusmente/contracts`: 67 pruebas PASS
- `@campusmente/database`: 64 pruebas PASS
- `@campusmente/ui`: 15 pruebas PASS
- `@campusmente/api`: 180 pruebas PASS (100% de la suite)
- `@campusmente/web`: 22 pruebas PASS
- **Total acumulado:** **348 pruebas pasando** (0 fallas, 12 omitidas voluntariamente).
- `pnpm typecheck`: 0 errores en los 5 proyectos.
- `pnpm lint`: 0 errores, límites arquitectónicos intactos.
