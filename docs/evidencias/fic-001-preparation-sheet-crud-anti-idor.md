# CM-FIC-001 — Evidencia: Ficha privada y control de revisión con Anti-IDOR

**Tarea**: CM-FIC-001  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento de la especificación **S1** (RF-QR-01, HU-QR-01, HU-QR-02, RNF-SEC-04) y el diseño canónico de arquitectura clínica (DOC-22 §58), se implementó el CRUD completo para la **Ficha Privada de Preparación Personal** del estudiante, dotada de control de revisión optimista, sanitización XSS y salvaguardas Anti-IDOR estrictas.

1. **Privacidad Absoluta y Soberanía del Estudiante (RF-QR-01, HU-QR-01)**:
   - La ficha de preparación personal pertenece única y exclusivamente al estudiante autenticado.
   - Prohibición categórica de acceso para administradores de TI y psicólogos sin pase QR voluntario activo (`ResourceKind.PREPARATION_SHEET` incorporado en `ADMIN_PROHIBITED_CLINICAL_RESOURCES`).
   - Cero telemetría invasiva o envío de texto libre a proveedores externos de IA.

2. **Límites Estrictos y Fuentes Autorizadas (RF-QR-01/CA-01..02)**:
   - Secciones de texto libre con límites estrictos de longitud: `concerns`, `questions` y `goals` tienen un límite máximo de 2000 caracteres cada una (`PREPARATION_SHEET_MAX_TEXT_LENGTH`).
   - Catálogo de temas seleccionados (`selectedTopicIds`) acotado a un máximo de 10 identificadores únicos (`PREPARATION_SHEET_MAX_TOPICS`).
   - Atribución de origen mediante `PreparationSheetSource`: `MANUAL`, `LLM_DRAFT` o `MIXED`.

3. **Salvaguarda Anti-IDOR Rigurosa (RNF-SEC-04, S1)**:
   - Validación sistemática de propiedad en cada operación: `assertPreparationSheetOwnership()`.
   - Si un usuario distinto (`StudentB`) intenta consultar, modificar o eliminar la ficha de `StudentA`, el sistema rechaza la petición arrojando inmediatamente `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`).

4. **Control de Concurrencia Optimista y Revisión (S1, RF-QR-01/CA-03)**:
   - Cada creación asigna `revision = 1`.
   - Toda actualización parcial mediante `PATCH /preparation-sheets/:id` exige el parámetro `expectedRevision`.
   - Si `expectedRevision !== currentRevision`, se deniega la mutación con `409 ConflictException` (`OPTIMISTIC_CONCURRENCY_CONFLICT`).
   - Cada mutación exitosa incrementa de manera atómica la revisión (`revision = revision + 1`), garantizando trazabilidad e invalidación de previsualizaciones QR obsoletas.

5. **Sanitización Robusta contra Inyecciones XSS (RNF-SEC-04, S1)**:
   - Función `sanitizePreparationSheetTexts()` que depura etiquetas HTML peligrosas (`<script>`, `<iframe>`), pseudo-protocolos `javascript:` y manejadores `onerror`/`onload` preservando el texto legítimo.

---

## 2. Endpoints Implementados

| Método | Ruta | Rol Requerido | Descripción |
|---|---|---|---|
| `POST` | `/preparation-sheets` | `STUDENT` | Crea una nueva ficha privada para el estudiante con revisión inicial 1. |
| `GET` | `/preparation-sheets` | `STUDENT` | Lista todas las fichas privadas del estudiante autenticado. |
| `GET` | `/preparation-sheets/:id` | `STUDENT` | Consulta el detalle de la ficha propia; deniega con 403 a StudentB (Anti-IDOR). |
| `PATCH` | `/preparation-sheets/:id` | `STUDENT` | Actualiza la ficha con concurrencia optimista (`expectedRevision`); incrementa revisión. |
| `DELETE` | `/preparation-sheets/:id` | `STUDENT` | Elimina la ficha privada; deniega con 403 si no es el dueño legítimo. |

---

## 3. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/preparation-sheet.ts` | Nuevo | Contratos puros, enums (`PreparationSheetSource`), esquemas Zod, constantes de límites, interfaces DTO y validadores (`assertPreparationSheetOwnership`, `validatePreparationSheetRevision`, `sanitizePreparationSheetTexts`). |
| `packages/contracts/src/preparation-sheet.spec.ts` | Nuevo | 10 pruebas unitarias de contratos puros (validaciones, concurrencia, límites, Anti-IDOR y sanitización). |
| `packages/contracts/src/index.ts` | Modificado | Exportación de contratos de preparation sheet y registro de `ResourceKind.PREPARATION_SHEET` en matriz de privacidad. |
| `prisma/schema.prisma` | Modificado | Modelo `PreparationSheet` con índices `[userId]`, `[userId, createdAt]` y relación `User.preparationSheets`. |
| `apps/api/src/qr/dto/preparation-sheet.dto.ts` | Nuevo | DTOs de creación y actualización parcial con validación Zod. |
| `apps/api/src/qr/preparation-sheet.service.ts` | Nuevo | Servicio NestJS con CRUD completo, control de revisión, concurrencia y validación Anti-IDOR. |
| `apps/api/src/qr/preparation-sheet.controller.ts` | Nuevo | Controlador REST con autenticación JWT y guardia de roles. |
| `apps/api/src/qr/qr.module.ts` | Nuevo | Módulo NestJS que declara el servicio y controlador. |
| `apps/api/src/qr/index.ts` | Nuevo | Archivo barril exportando DTOs, servicio, controlador y módulo. |
| `apps/api/src/app.module.ts` | Modificado | Registro de `QrModule` en los imports de la aplicación API. |
| `apps/api/src/qr/preparation-sheet.service.spec.ts` | Nuevo | 13 pruebas unitarias de servicio y Anti-IDOR con mocks de Prisma. |

---

## 4. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **S1 / RF-QR-01** (CRUD de fichas con texto límites y revisión) | ✅ VERIFICADO | Límites de 2000 caracteres validados por contratos y tests de longitud. |
| **S1 / RF-QR-01/CA-02** (Fuentes válidas) | ✅ VERIFICADO | Enum `PreparationSheetSource` (`MANUAL`, `LLM_DRAFT`, `MIXED`). |
| **S1 / RNF-SEC-04** (Anti-IDOR estricto) | ✅ VERIFICADO | Tests `StudentB denegado con 403 Forbidden` en lectura, actualización y eliminación. |
| **S1 / RF-QR-01/CA-03** (Concurrencia optimista) | ✅ VERIFICADO | Tests `rechaza actualización si expectedRevision no coincide (409 Conflict)`. |
| **S1 / RNF-SEC-04** (Sanitización XSS) | ✅ VERIFICADO | Test `sanitiza etiquetas script y atributos peligrosos de inyección`. |
| **S1** (No envío a proveedor externo) | ✅ VERIFICADO | Persistencia y lógica 100% en base de datos local PostgreSQL / Prisma. |

---

## 5. Métricas de Pruebas

Conforme a la preferencia de workspace #451:

| Métrica | Valor |
|---|---|
| **Pruebas previas (inicio de Bloque F5)** | 0 |
| **Pruebas nuevas de esta tarea (CM-FIC-001)** | 23 (10 en contracts + 13 en service) |
| **Total acumulado del bloque F5** | 23 |
| **Resultado de ejecución** | ✅ **23/23 PASARON (0 fallas)** |

---

## 6. Risk Assessment

`Risk: item 1 (data or irreversible effects)` — Se incorporó el modelo `PreparationSheet` en `prisma/schema.prisma` con índices relacionales y clave foránea referenciando `User`. Los cambios son puramente aditivos y conservan intacta la integridad del esquema existente.
