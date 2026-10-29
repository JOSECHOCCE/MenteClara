# CM-QRP-002 — Evidencia: Generar previsualización voluntaria con proyección inmutable

**Tarea**: CM-QRP-002  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento de la especificación **S3** (RF-QR-02, RF-QR-03, HU-QR-03, RNF-PRI-04, RNF-PRI-10, RNF-EXP-05) y DOC-22 §121, se implementó la generación de previsualizaciones voluntarias con **selección granular estricta** y **proyección inmutable minimizada**.

1. **Selección Granular y Rechazo de Campos Prohibidos (S3 / RF-QR-02/CA-01..02)**:
   - Esquema estricto `createQrPassPreviewDtoSchema.strict()` y validador puro `assertShareableFieldsSelection()`.
   - Si el cliente solicita un campo ajeno o prohibido (ej. diagnósticos, puntajes crudos, secretos), la petición falla inmediatamente con `400 Bad Request`.
   - Se exige la selección explícita de al menos un campo (`AT_LEAST_ONE_FIELD_REQUIRED`).

2. **Resolución Condicional de Fuentes y Negación de ORIENTATION_LEVEL (S3 / DOC-22 §121)**:
   - "Sin assessment no hay ORIENTATION_LEVEL": si el estudiante incluye `ORIENTATION_LEVEL` pero no suministra una evaluación o la evaluación no cuenta con un resultado aprobado/disponible, el sistema rechaza la solicitud arrojando `400 BadRequestException` (`ASSESSMENT_REQUIRED_FOR_ORIENTATION_LEVEL` / `ASSESSMENT_RESULT_UNAVAILABLE`).
   - Los campos de ficha (`SELECTED_TOPICS`, `CONCERNS`, `QUESTIONS`, `GOALS`) se resuelven exclusivamente desde la ficha de preparación propia del estudiante.

3. **Minimización y Proyección Exacta (RNF-PRI-04/CA-03, S3)**:
   - La función `buildProjectionFromSources()` genera una proyección congelada que contiene **única y exclusivamente los campos seleccionados**.
   - Los campos no seleccionados quedan estrictamente omitidos (`undefined`) en la proyección, incluso si la fuente contiene datos.
   - Si ninguno de los campos seleccionados tiene contenido disponible en las fuentes, se rechaza la creación con `400 BadRequestException` (`NO_SHAREABLE_CONTENT_AVAILABLE`).

4. **Salvaguarda Anti-IDOR Rigurosa**:
   - Validación sistemática de pertenencia tanto de la ficha (`preparationSheet.userId === userId`) como de la evaluación (`assessment.userId === userId`).
   - Intentos de acceso o consumo por parte de `StudentB` sobre recursos de `StudentA` son denegados con `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`).

5. **Aviso de Política y Condiciones de Uso (RNF-EXP-05/CA-01, RF-QR-03/CA-02)**:
   - La respuesta de previsualización incluye `policyNotice` con vigencia de 10 minutos para preview, 7 días para el pase QR, confirmación de revocabilidad (`canRevoke: true`), no compartición de historial LLM (`noLlmHistoryShared: true`) y exclusión de puntajes clínicos crudos (`rawClinicalScoresExcluded: true`).

---

## 2. Endpoints Implementados

| Método | Ruta | Rol Requerido | Descripción |
|---|---|---|---|
| `POST` | `/qr-passes/previews` | `STUDENT` | Genera una previsualización voluntaria con proyección congelada inmutable (S3). |
| `GET` | `/qr-passes/previews/:id` | `STUDENT` | Consulta previsualización propia con verificación de integridad y Anti-IDOR. |
| `GET` | `/qr-passes/:id` | `STUDENT` | Consulta detalle de pase propio sin exponer material criptográfico secreto. |

---

## 3. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-pass.ts` | Modificado | Interfaces `BuildProjectionInput`, `QrPreviewPolicyNotice`, y funciones `buildProjectionFromSources` y `getQrPreviewPolicyNotice`. |
| `packages/contracts/src/qr-pass.spec.ts` | Modificado | 5 nuevas pruebas unitarias para minimización exacta, negación de orientación sin resultado y condiciones de uso. |
| `apps/api/src/qr/qr-pass.service.ts` | Modificado | Método `generatePreviewFromSources` con resolución de fuentes, Anti-IDOR, congelamiento de revisión y emisión de aviso de política. |
| `apps/api/src/qr/qr-pass.service.spec.ts` | Modificado | 6 nuevas pruebas unitarias para resolución desde fuentes, Anti-IDOR en ficha/evaluación y proyección exacta. |
| `apps/api/src/qr/qr-pass.controller.ts` | Nuevo | Controlador REST NestJS `@Controller("qr-passes")` con endpoints de previews y pases. |
| `apps/api/src/qr/qr-pass.controller.spec.ts` | Nuevo | 3 pruebas unitarias para delegación de controlador con autenticación de usuario. |
| `apps/api/src/qr/qr.module.ts` | Modificado | Registro de `QrPassController` en el módulo. |
| `apps/api/src/qr/index.ts` | Modificado | Exportación de `QrPassController`. |

---

## 4. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **S3 / RF-QR-02** (Campo ajeno/prohibido falla) | ✅ VERIFICADO | Test `rechaza campos no autorizados o ajenos a la lista cerrada` y `createQrPassPreviewDtoSchema.strict()`. |
| **S3 / RF-QR-03** (Preview contiene exactamente lo seleccionado) | ✅ VERIFICADO | Tests `proyecta EXACTAMENTE los campos seleccionados y omite los no autorizados`. |
| **S3 / DOC-22 §121** (Negar ORIENTATION_LEVEL sin resultado) | ✅ VERIFICADO | Tests `niega ORIENTATION_LEVEL si no se proporciona resultado de evaluación` (400 BadRequest). |
| **S3 / RNF-PRI-04** (Anti-IDOR estricto en fuentes) | ✅ VERIFICADO | Tests `deniega con 403 Forbidden a StudentB que intenta usar la ficha o evaluación de StudentA`. |
| **RNF-EXP-05/CA-01** (Aviso de política, vigencia y revocabilidad) | ✅ VERIFICADO | Test `retorna aviso y condiciones de uso del QR conforme a la política` (`getQrPreviewPolicyNotice`). |

---

## 5. Métricas de Pruebas

Conforme a la preferencia de workspace #451:

| Métrica | Valor |
|---|---|
| **Pruebas previas (CM-FIC-001 + CM-QRP-001)** | 57 |
| **Pruebas nuevas de esta tarea (CM-QRP-002)** | 14 (5 en contracts + 6 en service + 3 en controller) |
| **Total acumulado del bloque F5** | 71 |
| **Resultado de ejecución** | ✅ **71/71 PASARON (0 fallas)** |

---

## 6. Risk Assessment

`Risk: item 3 (contracts others consume: endpoints públicos POST /qr-passes/previews y GET /qr-passes/previews/:id con esquemas Zod estrictos y Anti-IDOR)`
