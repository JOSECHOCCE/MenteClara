# Evidencia CM-SEC-001: Definir permisos y ownership centrales

| Campo                 | Valor                                                                  |
| --------------------- | ---------------------------------------------------------------------- |
| **Tarea**             | CM-SEC-001                                                             |
| **Bloque**            | F1 — Identidad, Consentimientos y Seguridad Transversal                |
| **Fecha**             | 2026-10-05                                                             |
| **Estado**            | VERIFICADO                                                             |
| **Criterios Clave**   | Matriz endpoint/rol/propiedad, Anti-IDOR, salvaguarda clínica de ADMIN |

---

## 1. Contexto y Objetivos

En cumplimiento con los requerimientos **RNF-SEC-03**, **RNF-SEC-04** y **RNF-REL-04**:
1. Implementar la matriz central de permisos RBAC y propiedad de recursos (**Ownership**).
2. Aplicar la política de **denegación por defecto**: toda ruta exige autenticación salvo que esté explícitamente anotada como `@Public()`.
3. Prohibir de forma absoluta que un usuario con rol `ADMIN` acceda a respuestas individuales de cuestionarios (PHQ-9/GAD-7), fichas de preparación o notas íntimas de salud mental (**RNF-SEC-03/CA-02**).
4. Garantizar que un estudiante no pueda manipular URLs ni identificadores para acceder a los recursos privados de otro estudiante (**Anti-IDOR**, **RNF-SEC-04/CA-01 a CA-03**). Ante intentos de IDOR, el sistema responde `404 Not Found` para no revelar siquiera la existencia de recursos ajenos.
5. Bloquear de inmediato el acceso a usuarios con cuentas `SUSPENDED` o `DEACTIVATED`.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puro (`packages/contracts/src/index.ts`)
- **`ResourceKind`**: Enum de recursos protegidos (`ASSESSMENT_DRAFT`, `ASSESSMENT`, `PREPARATION_SHEET`, `QR_PASS`, `RULE_CONFIGURATION`, `CRISIS_PROTOCOL`, `ADMIN_SETTINGS`, `ADMIN_METRICS`, etc.).
- **`PermissionAction`**: Enum de acciones (`READ`, `CREATE`, `UPDATE`, `DELETE`, `REVIEW`, etc.).
- **`ADMIN_PROHIBITED_CLINICAL_RESOURCES`**: Lista inmutable de recursos clínicos que el rol `ADMIN` no puede consultar.
- **`evaluateAccessPermission(request)`**: Función pura de dominio que valida permisos, estado de cuenta, salvaguarda clínica y ownership.

### 2.2 Decoradores de Seguridad NestJS (`apps/api/src/common/security/decorators/`)
- `@Public()`: Exime a la ruta de la política de denegación por defecto.
- `@Roles(...roles)`: Especifica los roles autorizados para el endpoint.
- `@CheckOwnership(options)`: Activa la verificación de propiedad sobre el parámetro de recurso.
- `@ClinicalResource()`: Marca el endpoint como manejador de datos de salud mental individuales, activando la salvaguarda frente a administradores.
- `@CurrentUser()`: Extrae de forma tipada el usuario autenticado de la petición.

### 2.3 Guards de Backend (`apps/api/src/common/security/guards/`)
- **`RolesGuard`**: Aplica denegación por defecto (401 si no hay sesión), bloqueo de cuentas suspendidas/desactivadas (403) y validación de roles requeridos.
- **`OwnershipGuard`**: Comprueba que el estudiante sea el dueño legítimo del recurso. Si `resourceOwnerId !== user.id`, responde 404 (ocultando existencia).
- **`ClinicalPrivacyGuard`**: Lanza `ForbiddenException` (403) si un usuario con rol `ADMIN` intenta acceder a datos clínicos de estudiantes.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos de Dominio (`packages/contracts/src/index.spec.ts`)
```
✓ @campusmente/contracts - Contratos de Dominio Puros (14 tests)
  ✓ permite a un estudiante acceder a sus propios recursos privados (Ownership legítimo)
  ✓ bloquea con OWNERSHIP_VIOLATION_IDOR si StudentA intenta acceder a recurso de StudentB (RNF-SEC-04)
  ✓ prohíbe terminantemente al ADMIN acceder a evaluaciones o fichas clínicas individuales (RNF-SEC-03/CA-02)
  ✓ bloquea a un estudiante acceder a rutas de configuración de reglas o admin (RNF-SEC-03/CA-01)
  ✓ permite a un psicólogo consultar pases QR pero no editar reglas clínicas
  ✓ permite al revisor clínico gestionar reglas psicométricas y protocolos de crisis
  ✓ deniega de forma absoluta cualquier operación si la cuenta está SUSPENDIDA o DESACTIVADA
```

### 3.2 Pruebas Unitarias de Guards (`apps/api/src/common/security/guards/*.spec.ts`)
```
✓ src/common/security/guards/roles.guard.spec.ts (6 tests)
  ✓ permite acceso sin autenticación si el endpoint es @Public()
  ✓ lanza UnauthorizedException por denegación por defecto
  ✓ lanza ForbiddenException si el usuario está SUSPENDED o DEACTIVATED
  ✓ permite acceso si posee el rol requerido
  ✓ lanza ForbiddenException si no posee el rol requerido

✓ src/common/security/guards/ownership.guard.spec.ts (3 tests)
  ✓ permite acceso al propio recurso
  ✓ lanza NotFoundException ante intento de IDOR (hideExistence=true)
  ✓ lanza ForbiddenException ante intento de IDOR (hideExistence=false)

✓ src/common/security/guards/clinical-privacy.guard.spec.ts (3 tests)
  ✓ prohíbe al ADMIN consultar evaluaciones individuales de estudiantes (403)
  ✓ permite a un estudiante acceder a sus propios datos clínicos
```

### 3.3 Pruebas de Integración HTTP / API (`apps/api/test/security-ownership.api.spec.ts`)
```
✓ test/security-ownership.api.spec.ts (8 tests)
  ✓ permite el acceso a rutas públicas sin usuario autenticado (@Public) (200)
  ✓ deniega por defecto rutas protegidas sin usuario autenticado (401)
  ✓ permite a un estudiante activo acceder a rutas para su rol (200)
  ✓ deniega acceso al estudiante en rutas de psicólogo o administrador (403)
  ✓ bloquea cualquier petición protegida si el usuario tiene estado SUSPENDED (403)
  ✓ permite a StudentA acceder a su propio borrador de evaluación clínica (200)
  ✓ bloquea intento de IDOR devolviendo 404 cuando StudentA intenta leer borrador de StudentB
  ✓ prohíbe terminantemente al ADMIN acceder a evaluaciones clínicas individuales (403)
```

---

## 4. Conteo de Pruebas Automatizadas

| Suite de Pruebas | Antes de CM-SEC-001 | Nuevas en CM-SEC-001 | Total Después |
| :--- | :---: | :---: | :---: |
| `@campusmente/contracts` | 7 | +7 | 14 |
| `@campusmente/config` | 24 | 0 | 24 |
| `@campusmente/ui` | 37 | 0 | 37 |
| `@campusmente/api` (Unitarias) | 10 | +12 | 22 |
| `@campusmente/api` (Integración/API) | 14 | +8 | 22 |
| **TOTAL** | **92** | **+27** | **119** |
