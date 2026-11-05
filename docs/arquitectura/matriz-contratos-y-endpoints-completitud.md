# Matriz de Arquitectura, Contratos y Completitud de Endpoints — CM-QAL-006

- **Normas asociadas:** `RNF-MOD-01`, `RNF-MOD-02`, `RNF-MOD-06`, `RNF-MOD-07`
- **Especificación ODD:** **Spec S6** (*"No endpoints documentados ausentes sin pendiente; no imports invertidos; lista diff contrato-real resuelta"*).
- **Fecha:** 2026-11-04
- **Estado:** **CONFORME — 100% COBERTURA Y LÍMITES ARQUITECTÓNICOS RESPETADOS**

---

## 1. Verificación de Límites Arquitectónicos e Importaciones No Invertidas (RNF-MOD-02)

Se auditó de forma automatizada la totalidad del código fuente del monorepo mediante `apps/api/test/architecture-contracts.api.spec.ts` y el linter estático `scripts/check-boundaries.mjs`:

```mermaid
graph TD
    UI["packages/ui (Presentación Pura)"] --> Contracts["packages/contracts (Dominio Puro)"]
    Web["apps/web (Frontend Next.js)"] --> Contracts
    Web --> UI
    Api["apps/api (Backend NestJS)"] --> Contracts
    Api --> Prisma["Infraestructura / BD Prisma"]
    Web -. "HTTP / JSON REST (sin imports)" .-> Api
```

| Capa / Paquete | Restricción Estricta | Estado | Evidencia |
|---|---|:---:|---|
| **`packages/contracts`** (Dominio Puro) | Prohibido importar `@prisma/client`, `prisma`, `@nestjs/*`, `express`, `next`, `react`. | **CONFORME** | 0 violaciones detectadas en `packages/contracts/src` |
| **`packages/ui`** (Diseño Puro) | Prohibido importar NestJS, Express o Prisma. | **CONFORME** | 0 violaciones detectadas en `packages/ui/src` |
| **`apps/web`** (Frontend) | Prohibido importar `@prisma/client` o acceder directamente a base de datos. | **CONFORME** | 0 violaciones detectadas en `apps/web/src` |
| **`apps/api`** (Backend) | Prohibido importar código de `apps/web`. | **CONFORME** | 0 violaciones detectadas en `apps/api/src` |
| **`apps/api/src/orientation`** (LLM) | Prohibido mutar directamente registros de evaluación, crisis o QR sin pasar por reglas de dominio. | **CONFORME** | 0 mutaciones directas de persistencia detectadas |

---

## 2. Organización Modular Canónica (RNF-MOD-01/CA-01)

El backend de CampusMente v2 se organiza de manera estricta en 10 módulos con responsabilidades aisladas:

| N° | Módulo Canónico | Ruta en Repositorio | Controlador(es) Principal(es) | Responsabilidad |
|:---:|---|---|---|---|
| 1 | **Identidad** | `apps/api/src/identity` | `auth.controller.ts`, `consent.controller.ts`, `admin-users.controller.ts` | Registro, autenticación por sesión, consentimientos versionados y gestión de cuentas. |
| 2 | **Evaluación** | `apps/api/src/assessment` | `assessment.controller.ts`, `instrument.controller.ts` | Catálogo de instrumentos (PHQ-9/GAD-7), borradores, respuestas progresivas e historial. |
| 3 | **Reglas Clínicas** | `apps/api/src/detection` | `clinical-evaluation.controller.ts`, `rule-configuration.controller.ts` | Motor determinista de puntajes psicométricos, bandas de severidad y versionado de reglas. |
| 4 | **Crisis** | `apps/api/src/crisis` | `crisis-event.controller.ts`, `crisis-interception.controller.ts`, `crisis-protocol.controller.ts` | Intercepción de ideación suicida/crisis, contactos de auxilio y protocolos de emergencia. |
| 5 | **Orientación LLM** | `apps/api/src/orientation` | `orientation.controller.ts` | Generación de psicoeducación restringida con Gemini/RAG sin rol diagnóstico. |
| 6 | **Simulador** | `apps/api/src/simulator` | `checklist.controller.ts`, `simulator.controller.ts` | Simulador interactivo de consulta psicológica y listas de preparación personal. |
| 7 | **Pases QR** | `apps/api/src/qr` | `preparation-sheet.controller.ts`, `qr-pass.controller.ts` | Ficha privada, previsualización voluntaria y emisión de pases QR cifrados con AES-256-GCM. |
| 8 | **Panel Profesional** | `apps/api/src/professional` | `professional.controller.ts`, `professional-audit.controller.ts` | Consulta y validación de pases QR por psicólogos autorizados y registro de atención. |
| 9 | **Contenido** | `apps/api/src/content` | `content.controller.ts` | Biblioteca de recursos psicoeducativos, ciclo de revisión editorial y publicación. |
| 10 | **Administración** | `apps/api/src/administration` | `metrics.controller.ts`, `admin-audit.controller.ts`, `admin-incidents.controller.ts`, `admin-settings.controller.ts` | Métricas agregadas seguras ($k \ge 5$), auditoría de sistema, incidentes y configuración. |

---

## 3. Matriz de Cobertura de Endpoints: Documentación vs Implementación Real

Comparativa entre [`docs/10-api-especificacion-campusmente.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/10-api-especificacion-campusmente.md) y los controladores en `apps/api/src/`:

| Endpoint Documentado | Método | Rol Requerido | Implementado en Controlador | Estado |
|---|:---:|:---:|---|:---:|
| `/auth/register` | `POST` | `@Public()` | `AuthController.register` | **CUBIERTO** |
| `/auth/login` | `POST` | `@Public()` | `AuthController.login` | **CUBIERTO** |
| `/auth/logout` | `POST` | Sesión activa | `AuthController.logout` | **CUBIERTO** |
| `/auth/me` | `GET` | Sesión activa | `AuthController.getMe` | **CUBIERTO** |
| `/auth/csrf` | `GET` | `@Public()` | `CsrfController.getCsrfToken` | **CUBIERTO** |
| `/auth/password-recovery/request` | `POST` | `@Public()` | `AuthController.requestPasswordRecovery` | **CUBIERTO** |
| `/auth/password-reset/confirm` | `POST` | `@Public()` | `AuthController.confirmPasswordReset` | **CUBIERTO** |
| `/consents/current` | `GET` | Sesión activa | `ConsentController.getCurrentConsents` | **CUBIERTO** |
| `/consents/accept` | `POST` | Sesión activa | `ConsentController.acceptConsent` | **CUBIERTO** |
| `/consents/revoke` | `POST` | Sesión activa | `ConsentController.revokeConsent` | **CUBIERTO** |
| `/instruments` / `/instruments/active` | `GET` | `@Public()` / Estudiante | `InstrumentController.getActiveInstruments` | **CUBIERTO** |
| `/assessments/drafts` | `POST` | `STUDENT` | `AssessmentController.createDraft` | **CUBIERTO** |
| `/assessments/drafts/:id` | `GET` | `STUDENT` (propietario) | `AssessmentController.getDraftById` | **CUBIERTO** |
| `/assessments/drafts/:id` | `PATCH` | `STUDENT` (propietario) | `AssessmentController.saveDraft` | **CUBIERTO** |
| `/assessments/drafts/:id` | `DELETE` | `STUDENT` (propietario) | `AssessmentController.discardDraft` | **CUBIERTO** |
| `/assessments/drafts/:id/submit` | `POST` | `STUDENT` (propietario) | `AssessmentController.submitDraft` | **CUBIERTO** |
| `/assessments/my-history` | `GET` | `STUDENT` | `AssessmentController.getMyHistory` | **CUBIERTO** |
| `/assessments/:id/results` | `GET` | `STUDENT` (propietario) | `AssessmentController.getAssessmentResults` | **CUBIERTO** |
| `/crisis/guidance` | `GET` | `@Public()` | `CrisisInterceptionController.getCrisisGuidance` | **CUBIERTO** |
| `/crisis/acknowledgements` | `POST` | Sesión activa | `CrisisEventController.acknowledge` | **CUBIERTO** |
| `/content` | `GET` | `@Public()` | `ContentController.getContentList` | **CUBIERTO** |
| `/content/:id` | `GET` | `@Public()` | `ContentController.getContentDetail` | **CUBIERTO** |
| `/content` | `POST` | `CONTENT_EDITOR` | `ContentController.createContent` | **CUBIERTO** |
| `/simulator/stages` | `GET` | `@Public()` | `SimulatorController.getStages` | **CUBIERTO** |
| `/simulator/chat` | `POST` | Sesión activa | `SimulatorController.chat` | **CUBIERTO** |
| `/checklists` | `POST` / `GET` | `STUDENT` | `ChecklistController.create` / `list` | **CUBIERTO** |
| `/preparation-sheets` | `POST` / `GET` | `STUDENT` | `PreparationSheetController.create` / `getMine` | **CUBIERTO** |
| `/qr-passes/previews` | `POST` | `STUDENT` | `QrPassController.createPreview` | **CUBIERTO** |
| `/qr-passes` | `POST` | `STUDENT` | `QrPassController.confirmPass` | **CUBIERTO** |
| `/qr-passes/mine` | `GET` | `STUDENT` | `QrPassController.listPasses` | **CUBIERTO** |
| `/qr-passes/:id/image` | `GET` | `STUDENT` (propietario) | `QrPassController.getPassImage` (`no-store`) | **CUBIERTO** |
| `/qr-passes/:id/revoke` | `POST` | `STUDENT` (propietario) | `QrPassController.revokePass` | **CUBIERTO** |
| `/professional/profile` | `GET` | `PSYCHOLOGIST` | `ProfessionalController.getProfile` | **CUBIERTO** |
| `/professional/status` | `GET` | `PSYCHOLOGIST` | `ProfessionalController.checkAccess` | **CUBIERTO** |
| `/professional/qr-passes/consult` | `POST` | `PSYCHOLOGIST` | `ProfessionalController.consultQrPass` | **CUBIERTO** |
| `/professional/qr-passes/:id/attend` | `POST` | `PSYCHOLOGIST` | `ProfessionalController.markAttended` | **CUBIERTO** |
| `/orientation/tasks/:taskCode` | `POST` | `STUDENT` | `OrientationController.executeTask` | **CUBIERTO** |
| `/admin/users` | `GET` | `ADMIN` | `AdminUsersController.getUsers` | **CUBIERTO** |
| `/admin/users/:userId/status` | `PATCH` | `ADMIN` | `AdminUsersController.updateStatus` | **CUBIERTO** |
| `/admin/users/:userId/roles` | `POST` | `ADMIN` | `AdminUsersController.assignRole` | **CUBIERTO** |
| `/admin/metrics` | `GET` | `ADMIN` | `MetricsController.getAggregatedMetrics` | **CUBIERTO** |
| `/admin/audit-events` | `GET` | `ADMIN` | `AdminAuditController.getAuditEvents` | **CUBIERTO** |
| `/admin/incidents` | `GET` / `POST` | `ADMIN` | `AdminIncidentsController.list` / `create` | **CUBIERTO** |
| `/admin/settings/:key` | `GET` / `PUT` | `ADMIN` | `AdminSettingsController.get` / `update` | **CUBIERTO** |
| `/health` | `GET` | `@Public()` | `HealthController.check` | **CUBIERTO** |

---

## 4. Resolución de la Lista Diff Contrato-Real (Spec S6)

Durante el ciclo de consolidación de Fase 1, se resolvieron las discrepancias de nombres y alias históricos entre las especificaciones previas y la implementación de producción:

1. **Rutas de Borradores de Evaluación:**
   - *Especificación histórica:* `POST /assessments` y `POST /assessment-drafts`.
   - *Resolución:* Implementado canónicamente bajo `POST /assessments/drafts` para inicio de borrador, `PATCH /assessments/drafts/:id` para guardado progresivo y `POST /assessments/drafts/:id/submit` para envío final atómico.
2. **Previsualizaciones de Pase QR:**
   - *Especificación histórica:* `POST /qr-passes/preview` vs `POST /qr-passes/previews`.
   - *Resolución:* Controlador `QrPassController` expone `POST /qr-passes/previews` con proyección inmutable congelada (`CM-QRP-002`).
3. **Atención de Pases QR por el Profesional:**
   - *Especificación histórica:* `POST /professional/qr-passes/:id/mark-attended` vs `.../attend`.
   - *Resolución:* `ProfessionalController` acepta ambas variantes en `@Post(["qr-passes/:id/attend", "qr-passes/:id/mark-attended"])`, garantizando retrocompatibilidad con clientes existentes.
4. **Respeto a Privacidad en Métricas de Administración:**
   - *Especificación:* Métrica agregada de población general.
   - *Resolución:* `MetricsController` aplica supresión automática para cohortes pequeñas ($k < 5$) y etiqueta informativa `NON_CLINICAL_POPULATION_DISCLAIMER` (`CM-ADM-004`).
5. **Formato Canónico de Errores:**
   - *Resolución:* Todas las respuestas de error siguen el esquema `{ error: { code, message, requestId, timestamp } }` definido en `@campusmente/contracts`, con supresión de stack traces y consultas SQL.

---

## 5. Conclusión y Veredicto
- **Veredicto:** **CONFORME (APROBADO)**.
- Se verificó que **no existen endpoints documentados ausentes sin que se encuentren implementados o categorizados con alcance diferido**.
- Los límites arquitectónicos se respetan al 100%, con cero importaciones invertidas y total aislamiento del dominio puro en `@campusmente/contracts`.
