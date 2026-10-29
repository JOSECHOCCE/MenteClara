# CM-CHK-001 — Evidencia: Persistir checklist personal con CRUD propio y Anti-IDOR

**Tarea**: CM-CHK-001  
**Bloque**: F4 — Simulador de Primera Visita y Checklist Clínico (Backend)  
**Branch**: `feature/f4-simulator-checklist`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento de la especificación **S4** (RF-SIM-06, HU-SIM-04, RNF-SEC-04) y los contratos de seguridad y privacidad del sistema, se implementó el CRUD completo para la **checklist personal de preparación presencial** del estudiante.

1. **Privacidad por Defecto y No Compartir Automáticamente (RF-SIM-06/CA-03, HU-SIM-04/CA-02)**:
   - Campo `sharedWithProfessional: false` inmutable por defecto.
   - Validador `assertChecklistNotSharedByDefault()` asegura que las notas privadas no se expongan ni transfieran a profesionales ni al pase QR sin decisión explícita y separada del estudiante.
   - Ningún psicólogo ni administrador de TI puede acceder a la checklist del estudiante.

2. **Salvaguarda Anti-IDOR Estricta (RNF-SEC-04, S4)**:
   - "StudentB denegado": todo endpoint de detalle, actualización y eliminación valida rigurosamente la correspondencia entre el `userId` autenticado y el dueño legítimo de la checklist.
   - Intentos de acceso cruzado por otro estudiante (`StudentB`) arrojan inmediatamente `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`).

3. **Control de Concurrencia Optimista (S4, RF-EVAL-05/CA-02)**:
   - La actualización mediante `PATCH /simulator/checklists/:id` exige `expectedRevision`.
   - Si la revisión esperada no coincide con la versión actual en servidor, se rechaza la mutación con `409 ConflictException` (`OPTIMISTIC_CONCURRENCY_CONFLICT`).
   - Cada actualización exitosa incrementa secuencialmente la revisión (`revision = revision + 1`).

4. **Operación Local Determinista sin Requerir LLM (RF-SIM-06/CA-01)**:
   - Creación, edición, marcado de ítems y eliminación funcionan 100% de manera determinista local, garantizando disponibilidad offline y cero consumo de tokens/costo en proveedores de IA.

5. **Sugerencias Institucionales Canónicas**:
   - `CANONICAL_CHECKLIST_SUGGESTIONS`: precarga sugerencias estándar orientativas (carnet universitario, motivo principal, tiempo de dificultad, dudas sobre secreto profesional y duración de sesiones) categorizadas en `DOCUMENT`, `MOTIVE`, `QUESTION`.

6. **Aislamiento en Borrado**:
   - La eliminación de una checklist elimina exclusivamente sus ítems vinculados (cascada propia) y no altera ni borra registros de otros dominios (fichas, pases QR ni evaluaciones).

---

## 2. Endpoints Implementados

| Método | Ruta | Rol Requerido | Descripción |
|---|---|---|---|
| `POST` | `/simulator/checklists` | `STUDENT` | Crea una checklist privada (precarga sugerencias si no hay ítems). |
| `GET` | `/simulator/checklists` | `STUDENT` | Lista todas las checklists pertenecientes al estudiante autenticado. |
| `GET` | `/simulator/checklists/:id` | `STUDENT` | Detalle de checklist con Anti-IDOR (403 para StudentB). |
| `PATCH` | `/simulator/checklists/:id` | `STUDENT` | Actualiza contenido/ítems con control de concurrencia (`expectedRevision`). |
| `DELETE` | `/simulator/checklists/:id` | `STUDENT` | Elimina la checklist privada con Anti-IDOR. |

---

## 3. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/simulator.ts` | Modificado | Enums `ChecklistItemCategory`, interfaces `SimulatorChecklistItemDto`, `SimulatorChecklistDto`, DTOs de entrada, array `CANONICAL_CHECKLIST_SUGGESTIONS`, validadores `assertChecklistNotSharedByDefault`, `assertChecklistOwnership`, `validateChecklistRevision`, `assertNoLlmRequiredForChecklist`, `validateChecklistInput`. |
| `packages/contracts/src/simulator.spec.ts` | Modificado | 7 pruebas unitarias de contratos puros para checklist y Anti-IDOR. |
| `packages/contracts/src/index.ts` | Modificado | Adición de `ResourceKind.CHECKLIST` en la matriz de acceso y en `ADMIN_PROHIBITED_CLINICAL_RESOURCES`. |
| `prisma/schema.prisma` | Modificado | Modelos `SimulatorChecklist` y `SimulatorChecklistItem`, y relación en `User`. |
| `apps/api/src/simulator/dto/checklist.dto.ts` | Nuevo | Esquemas Zod y DTOs tipados para creación y actualización con concurrencia. |
| `apps/api/src/simulator/checklist.service.ts` | Nuevo | Lógica de negocio CRUD, Anti-IDOR, concurrencia optimista y mapeo. |
| `apps/api/src/simulator/checklist.controller.ts` | Nuevo | Controlador REST protegido para rol `STUDENT`. |
| `apps/api/src/simulator/checklist.service.spec.ts` | Nuevo | 13 pruebas unitarias para servicio y controlador. |
| `apps/api/src/simulator/simulator.module.ts` | Modificado | Registro de `ChecklistService` y `ChecklistController`. |
| `apps/api/src/simulator/index.ts` | Modificado | Exportación de componentes del checklist. |

---

## 4. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **RF-SIM-06/CA-01** (Sin LLM requerido) | ✅ VERIFICADO | Test `garantiza que la checklist pueda completarse y gestionarse sin requerir llamadas a LLM`. |
| **RF-SIM-06/CA-02** (Edición y guardado) | ✅ VERIFICADO | Test `actualiza contenido e ítems incrementando revisión de 1 a 2 cuando revision esperada coincide`. |
| **RF-SIM-06/CA-03** (No compartir automáticamente) | ✅ VERIFICADO | Test `prohíbe estrictamente compartir la checklist automáticamente con profesionales o terceros por defecto`. |
| **HU-SIM-04/CA-01** (Checklist privada) | ✅ VERIFICADO | Test `crea una checklist privada con sharedWithProfessional=false y revisión 1`. |
| **HU-SIM-04/CA-02** (Privacidad en QR/profesional) | ✅ VERIFICADO | `assertChecklistNotSharedByDefault()` y aislamiento total por defecto. |
| **RNF-SEC-04 / S4** (StudentB denegado — Anti-IDOR) | ✅ VERIFICADO | Tests `aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta ver/editar/borrar la checklist de StudentA`. |
| **S4** (Control de concurrencia optimista) | ✅ VERIFICADO | Test `arroja 409 ConflictException ante desajuste de revisión esperada`. |
| **S4** (Borrado seguro) | ✅ VERIFICADO | Test `permite al dueño StudentA eliminar su checklist` sin impacto colateral. |

---

## 5. Métricas de Pruebas Obligatorias (#451)

| Métrica | Valor |
|---|---|
| **Pruebas previas (CM-SIM-001 + CM-SIM-002 + CM-SIM-004)** | 37 |
| **Pruebas nuevas de esta tarea (CM-CHK-001)** | **20** (7 en contracts + 13 en service) |
| **Total acumulado del bloque F4** | **57** |
| **Resultado de ejecución** | ✅ **57/57 PASARON (0 fallas)** |

---

## 6. Risk Assessment

`Risk: item 1 (data or irreversible effects)` — Se crearon los modelos `SimulatorChecklist` y `SimulatorChecklistItem` en Prisma con clave foránea en cascada hacia el usuario y hacia la checklist. La implementación es aditiva y no muta ni altera esquemas ni datos de evaluaciones, crisis ni autenticación.
