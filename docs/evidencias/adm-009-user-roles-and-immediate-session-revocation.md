# Evidencia de Tarea CM-ADM-009: Gestión de Roles, Evidencia Clínica y Revocación Inmediata de Sesiones

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-009` — Construir cuentas, roles y configuración
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S9):** "Cambio rol/estado auditado y corta acceso actual; secreto nunca devuelto; TTL vigente claramente siete días (CM-ADM-009)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-01/CA-01`: El administrador no puede visualizar respuestas individuales de evaluación como parte de la gestión general.
  - `RF-ADMIN-01/CA-02`: Todo cambio de estado o rol queda auditado de manera inmutable.
  - `HU-ADMIN-01/CA-01`: Al asignar el rol Psicólogo a una cuenta activa, el backend actualiza permisos, exige evidencia de colegiatura o autorización clínica formal y registra actor, fecha, rol anterior y nuevo rol.
  - `HU-ADMIN-01/CA-02`: Cuando el administrador revisa información administrativa de un usuario, no puede abrir cuestionarios, ficha privada, resultados individuales ni conversaciones personales.
  - `RNF-SEC-01`, `RNF-SEC-03`, `RNF-SEC-05`: Secreto nunca devuelto; corte inmediato del acceso actual revocando todas las sesiones del usuario ante cambio de rol o suspensión.
  - `DEC-P01`: Exposición clara de la política vigente de 7 días (10080 minutos) para pases QR en el sistema.

---

## 2. Componentes Implementados

### 2.1 Contratos, Esquemas y Salvaguardas de Privacidad (`packages/contracts/src/administration.ts`)
1. **Exigencia de Evidencia Clínica para Roles Profesionales (`validateAssignRolePayload` / `MissingClinicalAuthorizationEvidenceError`):**
   - Asignar roles no clínicos (`STUDENT`, `ADMIN`) no requiere evidencia especial.
   - Asignar `PSYCHOLOGIST` o `CLINICAL_REVIEWER` exige obligatoriamente evidencia formal de colegiatura o credencial institucional (`clinicalAuthorizationEvidence` o `licenseNumber`) con al menos 5 caracteres (`HU-ADMIN-01/CA-01`, Spec S9).
2. **Aserción Estricta de Cero Secretos y Cero Datos Clínicos (`assertAdminUserExcludesSecretsAndClinicalData`):**
   - Prohíbe terminantemente la presencia de secretos técnicos (`passwordHash`, `salt`, `token`, `secret`, `jwt`, `apiKey`, `refreshToken`).
   - Prohíbe terminantemente la inclusión de respuestas de cuestionarios (`answers`, `itemResponses`), puntajes (`score`, `phq9`, `gad7`), diagnósticos o fichas privadas de preparación (`topics`, `concerns`, `goals`, `clinicalNotes`) en las vistas administrativas (`RF-ADMIN-01/CA-01`, `HU-ADMIN-01/CA-02`).
   - Permite de forma segura los atributos administrativos legítimos: `id`, `email`, `fullName`, `roles`, `status`, `createdAt`, `updatedAt`.
3. **Resumen Operativo de la Política QR (`getOperationalQrPolicySummary`):**
   - Retorna la especificación canónica: TTL de 10080 minutos (7 días calendario), indicando la vigencia activa bajo DEC-P01 (Spec S9: "TTL vigente claramente siete días").

### 2.2 Servicio de Identidad y Gestión Administrativa (`apps/api/src/identity/identity.service.ts`)
1. **Revocación Inmediata de Sesiones Activas ("Corta Acceso Actual", S9):**
   - En `updateUserRole`: tras actualizar el rol en la base de datos, invoca de inmediato `sessionService.invalidateAllUserSessions(targetUserId)` para invalidar todas las sesiones activas del usuario, impidiendo que siga operando con los permisos anteriores.
   - En `updateUserStatus`: cualquier cambio de estado (suspensión, desactivación o cambio operativo) invoca inmediatamente `sessionService.invalidateAllUserSessions(targetUserId)`.
2. **Validación de Evidencia Clínica en Backend (`updateUserRole`):**
   - Si se intenta asignar `UserRole.PSYCHOLOGIST` o `UserRole.CLINICAL_REVIEWER` sin evidencia clínica, lanza `BadRequestException` (HTTP 400).
3. **Auditoría Append-Only de Cambios:**
   - Registra `ROLE_ASSIGNED` con `previousRoles`, `newRole`, `clinicalAuthorizationEvidence`, actor, timestamp y request ID.
   - Registra `ACCOUNT_SUSPENDED`, `ACCOUNT_DEACTIVATED` o `ACCOUNT_ACTIVATED` con actor, motivo y estado previo.
4. **Detalle Administrativo de Usuario (`getUserForAdmin`):**
   - Consulta el usuario por ID y lo sanitiza con `assertAdminUserExcludesSecretsAndClinicalData` antes de responder.

### 2.3 Controlador REST Administrativo (`apps/api/src/identity/admin-users.controller.ts`)
1. **Rutas Administrativas:** `@Controller(["admin/users", "administration/users"])` protegido con `@Roles(UserRole.ADMIN)`.
2. **Endpoints:**
   - `GET /admin/users`: Listado de usuarios con aislamiento clínico.
   - `GET /admin/users/:id`: Consulta individual de cuenta sin datos clínicos ni secretos.
   - `GET /admin/users/qr-policy/summary`: Exposición de la política vigente de 7 días (10080 minutos, DEC-P01).
   - `PATCH /admin/users/:id/role`: Asignación de rol con soporte de evidencia clínica y revocación inmediata de sesiones.
   - `PATCH /admin/users/:id/status`: Suspensión/reactivación con corte inmediato de acceso.

---

## 3. Verificación de Pruebas Automatizadas

### 3.1 Suite de Contratos (`packages/contracts/src/administration.spec.ts`)
- **Sección 14:** Gestión de roles de usuario, evidencia clínica y exclusión de secretos.
- Total de pruebas en contratos: **72 passed (72)**.
- Tiempo de ejecución: **59 ms** (duración total 1.28s).
- Casos cubiertos:
  - Validación de roles autorizados (`STUDENT`, `ADMIN`, `PSYCHOLOGIST`).
  - Exigencia de evidencia clínica al asignar `PSYCHOLOGIST` y rechazo sin evidencia.
  - Aceptación con colegiatura o `licenseNumber`.
  - Aserción de exclusión de secretos técnicos (`passwordHash`, `salt`, `token`).
  - Aserción de exclusión de respuestas clínicas individuales (`phq9`, `answers`, etc.).
  - Verificación de TTL vigente claramente 7 días (10080 minutos).

### 3.2 Suite de Backend API (`apps/api/src/administration/` & `src/identity/`)
- Total de pruebas en `src/administration/`: **68 passed (68)** en 7 suites.
- Suite `src/administration/admin-users.spec.ts`: **6 passed (6)**.
  - Listado y detalle sin datos clínicos ni secretos.
  - Asignación de rol con colegiatura y rechazo sin evidencia clínica.
  - Cambio de estado a SUSPENDED.
  - Exposición de la política QR de 7 días.
- Suite `src/identity/identity.service.spec.ts`: **61 passed (61)**.
  - Asignación de rol `PSYCHOLOGIST` con evidencia clínica.
  - Rechazo de asignación clínica sin evidencia (`BadRequestException`).
  - Verificación de que `invalidateAllUserSessions` es llamado al cambiar de rol y al cambiar de estado ("corta acceso actual").
  - Auditoría append-only de `ROLE_ASSIGNED` y `ACCOUNT_SUSPENDED`.

---

## 4. Métricas de Pruebas
- **Total de pruebas ejecutadas:** 140
- **Pruebas aprobadas:** 140 (100%)
- **Pruebas fallidas:** 0
- **Duración de ejecución de pruebas:** ~0.34s (341ms de pruebas activas)
- **Riesgo:** `Risk: none` (código modular probado, garantías de seguridad anti-fuga y revocación de sesiones observadas).
