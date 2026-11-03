# Evidencia de Implementación — CM-PSY-001: Preparar acceso y panel profesional

## Metadatos
- **Tarea**: CM-PSY-001
- **Bloque**: F6 — Consulta Profesional y Vinculación (Backend)
- **Especificación**: S1 ("Student/admin sin rol no acceden API/panel; rol quitado corta sesión ya existente (RF-PSY-01, RF-PSY-07, HU-PSY-01)")
- **Fecha**: 2026-11-03
- **Rama**: `feature/f6-professional-consultation-binding`
- **Ruta de implementación**: `inline` (ODD)

---

## 1. Alcance y Trazabilidad

En cumplimiento de **RF-PSY-01**, **RF-PSY-07**, **HU-PSY-01** y **DOC-22 §3, §117**:
- **Control de Acceso RBAC en Servidor (RF-PSY-01/CA-01, RF-PSY-07/CA-01)**:
  - Controlador `ProfessionalController` (`@Controller("professional")`) protegido estrictamente con `@Roles(UserRole.PSYCHOLOGIST)`.
  - Los estudiantes (`STUDENT`) y administradores sin rol psicólogo (`ADMIN`) son categóricamente denegados con HTTP 403 `ForbiddenException` (`UNAUTHORIZED_ROLE: Se requiere rol de Psicólogo autorizado para acceder al panel profesional`).
- **Bloqueo a Cuentas Suspendidas o Inactivas (RF-PSY-01/CA-02)**:
  - Un psicólogo con estado `SUSPENDED` o `DEACTIVATED` no puede consultar pases ni acceder a endpoints profesionales (HTTP 403 `ForbiddenException: Cuenta profesional suspendida`).
- **Corte Inmediato ante Revocación de Rol (S1: rol quitado corta sesión ya existente)**:
  - `SessionService.validateSession` y `ProfessionalService.getProfile` consultan en vivo los roles actualizados en base de datos (`userRoles`).
  - Si a un psicólogo activo se le revoca el rol `PSYCHOLOGIST` o se le suspende en la base de datos, cualquier llamada posterior a endpoints profesionales es denegada en el acto con HTTP 403, invalidando la capacidad de operar con la sesión existente.
- **Registro de Auditoría de Acceso Profesional (RF-PSY-01/CA-03)**:
  - Cada verificación de acceso exitoso al panel profesional genera un evento inmutable `AuditAction.PROFESSIONAL_ACCESS_VERIFIED` con `AuditOutcome.SUCCESS`, registrando `actorId`, `actorRole: PSYCHOLOGIST` y minimización de metadatos.
- **Seguridad y Minimización de Errores (RF-PSY-07/CA-02)**:
  - Los mensajes de error de autorización no exponen credenciales, hashes ni detalles internos de la base de datos.

---

## 2. Artefactos Modificados y Creados

1. `packages/contracts/src/professional.ts`:
   - DTOs `ProfessionalProfileDto` y `ProfessionalAccessCheckDto`.
   - Validadores puros de dominio `assertProfessionalAuthorized` y `assertProfessionalNotSuspended`.
2. `packages/contracts/src/professional.spec.ts`:
   - 10 pruebas unitarias verificando autorización de rol, rechazo de estudiantes/admins, rechazo de suspendidos e integridad de argumentos.
3. `packages/contracts/src/index.ts`:
   - Re-export de contratos de `./professional` y adición de acción de auditoría `PROFESSIONAL_ACCESS_VERIFIED` a `AuditAction`.
4. `apps/api/src/professional/professional.service.ts`:
   - Implementación de `ProfessionalService` con métodos `getProfile` y `checkAccess`, verificación en vivo de base de datos y emisión de auditoría.
5. `apps/api/src/professional/professional.controller.ts`:
   - Endpoints `GET /professional/profile` y `GET /professional/status` con guarda de rol `PSYCHOLOGIST`.
6. `apps/api/src/professional/professional.module.ts`:
   - Módulo NestJS con importación de `PrismaModule` y `AuditModule`.
7. `apps/api/src/professional/professional.service.spec.ts`:
   - 8 pruebas unitarias cubriendo acceso exitoso con auditoría, bloqueo a estudiantes (403), bloqueo a admins (403), bloqueo a suspendidos (403), corte inmediato ante rol revocado en BD (403), corte ante suspensión en BD (403), 404 usuario no encontrado y no filtración de datos sensibles.
8. `apps/api/src/professional/professional.controller.spec.ts`:
   - 2 pruebas unitarias validando delegación de `getProfile` y `checkAccess`.
9. `apps/api/src/app.module.ts`:
   - Registro de `ProfessionalModule` en la aplicación NestJS.

---

## 3. Métricas de Pruebas (Preferencia #451)

- **Pruebas anteriores del monorepo**: 899 pruebas pasando (0 fallos).
- **Nuevas pruebas añadidas**: 20 pruebas (10 en contracts + 10 en api).
- **Total acumulado del monorepo**: 919 pruebas pasando (0 fallos).
- **Resultado pass/fail**: 919/919 pasando (0 fallos).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
