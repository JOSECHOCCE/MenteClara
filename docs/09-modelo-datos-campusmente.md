# CampusMente
## Modelo de datos y diseño de persistencia

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Modelo de datos y diseño de persistencia |
| **Código** | 09-DATA-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Modelo lógico base para PostgreSQL, Prisma y futuras migraciones |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Modelo conceptual, lógico y reglas de persistencia para Fase 1 |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 370–1394; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento define el modelo de datos de CampusMente para la Fase 1. Establece dominios lógicos, entidades, relaciones, campos, estados, datos sensibles, restricciones de integridad, índices, retención y lineamientos de implementación en **PostgreSQL + Prisma ORM + pgvector**.

El modelo se alinea con las decisiones arquitectónicas aceptadas:

- Cuentas registradas para estudiantes.
- Separación lógica entre identidad, evaluaciones, fichas, QR, contenido y auditoría.
- Cálculos PHQ-9/GAD-7 y crisis procesados localmente.
- Pase QR con token opaco, proyección autorizada, expiración, revocación y auditoría.
- RAG exclusivamente con contenido publicado, con aprobación registrada y vigente.
- Datos sintéticos en desarrollo, pruebas y demostración.

> **Principio de persistencia:** la base de datos conserva solo lo necesario para las funciones aprobadas. La existencia de un campo o tabla no autoriza automáticamente que todos los roles accedan a esa información.

---

# 2. Tecnología y convenciones

## 2.1 Tecnología

| Elemento | Decisión |
|---|---|
| Motor relacional | PostgreSQL |
| ORM | Prisma ORM |
| Migraciones | Prisma Migrate, versionadas y reproducibles |
| Búsqueda semántica RAG | pgvector dentro de PostgreSQL |
| IDs | UUID v4/v7 o CUID, definidos de forma consistente en Prisma |
| Fechas | `timestamptz` almacenado en UTC |
| Soft delete | `deleted_at` cuando corresponda, sujeto a política de retención |
| JSON | `jsonb` solo para configuración, metadatos controlados o payloads no relacionales |
| Datos de demostración | Seeds sintéticos y claramente identificados |

## 2.2 Convenciones de nombres

| Elemento | Convención |
|---|---|
| Tablas | `snake_case` plural: `users`, `assessment_results` |
| Campos | `snake_case`: `created_at`, `expires_at` |
| PK | `id` tipo UUID/CUID |
| FK | `<entidad>_id`: `user_id`, `assessment_id` |
| Estados | Enum o tabla controlada con valores en MAYÚSCULAS: `ACTIVE`, `REVOKED` |
| Timestamps | `created_at`, `updated_at`; opcionalmente `deleted_at` |
| Índices | `idx_<tabla>_<campos>` |
| Únicos | `uq_<tabla>_<campos>` |
| Checks | `chk_<tabla>_<regla>` |

## 2.3 Clasificación de sensibilidad

| Clasificación | Definición | Ejemplos |
|---|---|---|
| **Público** | Contenido general aprobado; su consulta en CampusMente requiere sesión. | Recurso publicado, etapa genérica del simulador. |
| **Interno** | Operación del sistema sin datos clínicos individuales. | Configuración, métricas agregadas, catálogo de roles. |
| **Personal** | Identifica o puede identificar a un usuario. | Nombre, correo, sesión. |
| **Sensible** | Relacionado con salud mental, evaluación, crisis, ficha o QR. | Respuestas PHQ-9/GAD-7, resultados, ficha, selección QR. |
| **Secreto** | Credenciales o claves técnicas. | API key Gemini, SMTP password, secretos de sesión. |

Los secretos no se almacenarán como entidades de negocio en PostgreSQL durante Fase 1; se gestionarán como variables de entorno o servicio de secretos.

---

# 3. Dominios lógicos de datos

| Dominio | Propósito | Entidades principales | Sensibilidad predominante |
|---|---|---|---|
| `identity` | Usuarios, roles, sesiones y consentimiento. | User, Role, UserRole, Session, ConsentVersion, UserConsent. | Personal / sensible limitada |
| `assessment` | Instrumentos, ítems, evaluaciones, respuestas, puntajes y reglas. | Instrument, InstrumentItem, Assessment, AssessmentAnswer, AssessmentResult, RuleSet. | Sensible |
| `crisis` | Protocolos, contactos y eventos técnicos mínimos. | CrisisProtocol, CrisisContact, CrisisEvent. | Interno / sensible mínima |
| `simulator` | Etapas, escenarios y checklist de primera visita. | SimulatorStage, SimulatorScenario, Checklist, ChecklistItem. | Público / sensible si usuario escribe contenido |
| `qr` | Fichas, pases QR, proyección y consulta profesional. | PreparationSheet, QrPass, QrPassSharedField, QrPassAccess. | Sensible |
| `content` | Biblioteca, revisiones, publicación y fragmentos RAG. | ContentResource, ContentVersion, ContentReview, ContentChunk. | Público / interno |
| `orientation` | Tareas LLM, versiones de prompt y telemetría mínima. | OrientationTask, PromptVersion, LlmInteractionEvent. | Interno; no almacenar texto libre completo por defecto |
| `administration` | Auditoría, incidentes, configuraciones y métricas. | AuditEvent, Incident, SystemSetting, MetricSnapshot. | Interno |

---

# 4. Modelo entidad-relación global

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : grants
    USERS ||--o{ SESSIONS : owns
    USERS ||--o{ USER_CONSENTS : accepts
    CONSENT_VERSIONS ||--o{ USER_CONSENTS : versioned_by

    USERS ||--o{ ASSESSMENTS : completes
    INSTRUMENTS ||--o{ INSTRUMENT_ITEMS : contains
    ASSESSMENTS ||--o{ ASSESSMENT_ANSWERS : contains
    INSTRUMENT_ITEMS ||--o{ ASSESSMENT_ANSWERS : answered_for
    ASSESSMENTS ||--o{ ASSESSMENT_RESULTS : produces
    RULE_SETS ||--o{ ASSESSMENT_RESULTS : calculated_with
    ASSESSMENTS ||--o{ CRISIS_EVENTS : may_trigger
    CRISIS_PROTOCOLS ||--o{ CRISIS_CONTACTS : includes
    CRISIS_PROTOCOLS ||--o{ CRISIS_EVENTS : used_by

    USERS ||--o{ PREPARATION_SHEETS : owns
    PREPARATION_SHEETS ||--o{ QR_PASSES : source_for
    USERS ||--o{ QR_PASSES : creates
    QR_PASSES ||--o{ QR_PASS_SHARED_FIELDS : contains
    QR_PASSES ||--o{ QR_PASS_ACCESSES : audited_by
    USERS ||--o{ QR_PASS_ACCESSES : psychologist_accesses

    CONTENT_RESOURCES ||--o{ CONTENT_VERSIONS : has
    CONTENT_VERSIONS ||--o{ CONTENT_REVIEWS : reviewed_by
    USERS ||--o{ CONTENT_REVIEWS : performs
    CONTENT_VERSIONS ||--o{ CONTENT_CHUNKS : split_into

    USERS ||--o{ CHECKLISTS : owns
    CHECKLISTS ||--o{ CHECKLIST_ITEMS : contains
    SIMULATOR_STAGES ||--o{ SIMULATOR_SCENARIOS : includes

    PROMPT_VERSIONS ||--o{ LLM_INTERACTION_EVENTS : uses
    ORIENTATION_TASKS ||--o{ LLM_INTERACTION_EVENTS : performs
    USERS ||--o{ LLM_INTERACTION_EVENTS : initiates

    USERS ||--o{ AUDIT_EVENTS : causes
    USERS ||--o{ INCIDENTS : assigned_to
```

> El diagrama global omite algunas FK opcionales para mantener legibilidad. Las relaciones completas se describen en las secciones de cada dominio.

---

# 5. Dominio identity

## 5.1 `users`

Representa una cuenta registrada. CampusMente no tendrá modo anónimo en Fase 1; todas las funciones requieren sesión.

| Campo | Tipo PostgreSQL/Prisma | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | Identificador primario. |
| `email` | varchar(320) | ✅ | Personal | Correo único del usuario; se acepta cualquier correo válido en prototipo. |
| `email_verified_at` | timestamptz | ❌ | Personal | Fecha de verificación si se implementa. |
| `display_name` | varchar(120) | ✅ | Personal | Nombre de uso mostrado en interfaz. |
| `password_hash` | varchar | ✅ | Secreto protegido | Hash seguro; nunca contraseña original. |
| `status` | enum `USER_STATUS` | ✅ | Interno | `PENDING`, `ACTIVE`, `SUSPENDED`, `DEACTIVATED`, `DELETED`. |
| `last_login_at` | timestamptz | ❌ | Interno | Último acceso exitoso. |
| `created_at` | timestamptz | ✅ | Interno | Creación de cuenta. |
| `updated_at` | timestamptz | ✅ | Interno | Última actualización. |
| `deleted_at` | timestamptz | ❌ | Interno | Borrado lógico si aplica. |

**Restricciones:**

- `uq_users_email` sobre `email`, considerando normalización a minúsculas.
- No exponer `password_hash` en DTOs o logs.
- La contraseña debe persistirse mediante hash resistente con salt.

## 5.2 `roles`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(50) | ✅ | Código único: `STUDENT`, `PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`. |
| `name` | varchar(100) | ✅ | Nombre legible. |
| `description` | text | ❌ | Propósito del rol. |
| `created_at` | timestamptz | ✅ | Auditoría. |

## 5.3 `user_roles`

Relación N:M para permitir que una persona tenga roles adicionales autorizados.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `user_id` | FK → users | ✅ | Usuario. |
| `role_id` | FK → roles | ✅ | Rol asignado. |
| `assigned_by_user_id` | FK → users | ❌ | Administrador que asignó. |
| `assigned_at` | timestamptz | ✅ | Fecha de asignación. |
| `revoked_at` | timestamptz | ❌ | Revocación si aplica. |

**Restricción:** único activo por combinación usuario/rol.

## 5.4 `sessions`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK de sesión. |
| `user_id` | FK → users | ✅ | Personal | Propietario. |
| `session_token_hash` | varchar | ✅ | Secreto protegido | Hash de token de sesión; nunca token original. |
| `expires_at` | timestamptz | ✅ | Interno | Expiración. |
| `created_at` | timestamptz | ✅ | Interno | Inicio. |
| `last_used_at` | timestamptz | ❌ | Interno | Último uso. |
| `revoked_at` | timestamptz | ❌ | Interno | Invalidación explícita. |
| `ip_hash` | varchar | ❌ | Personal minimizado | Hash opcional para seguridad; no IP plana por defecto. |
| `user_agent_summary` | varchar | ❌ | Interno | Resumen técnico opcional, limitado. |

## 5.5 Consentimiento

### `consent_versions`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(50) | ✅ | Ej.: `GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`. |
| `version` | varchar(30) | ✅ | Versión legible. |
| `content_markdown` | text | ✅ | Texto de consentimiento. |
| `effective_from` | timestamptz | ✅ | Inicio de vigencia. |
| `effective_to` | timestamptz | ❌ | Fin de vigencia. |
| `status` | enum | ✅ | `DRAFT`, `PUBLISHED`, `ARCHIVED`. |
| `created_by_user_id` | FK → users | ✅ | Responsable. |
| `approved_by_user_id` | FK → users | ❌ | Revisor autorizado. |
| `created_at` | timestamptz | ✅ | Auditoría. |

### `user_consents`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `user_id` | FK → users | ✅ | Estudiante. |
| `consent_version_id` | FK → consent_versions | ✅ | Versión aceptada. |
| `status` | enum | ✅ | `ACCEPTED`, `REVOKED`. |
| `accepted_at` | timestamptz | ✅ | Momento de aceptación. |
| `revoked_at` | timestamptz | ❌ | Momento de revocación. |
| `source` | varchar(50) | ✅ | `WEB`. |

---

# 6. Dominio assessment

## 6.1 `instruments`

Catálogo de instrumentos estructurados. Permite versionar PHQ-9, GAD-7 y cuestionarios complementarios sin codificar contenido en tablas de evaluación.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(50) | ✅ | `PHQ9`, `GAD7`, `COMPLEMENTARY_WELLBEING`. |
| `name` | varchar(150) | ✅ | Nombre visible. |
| `version` | varchar(30) | ✅ | Versión del instrumento. |
| `description` | text | ❌ | Información para administración. |
| `scoring_type` | enum | ✅ | `SUM`, `CUSTOM_RULES`, `NONE`. |
| `is_active` | boolean | ✅ | Disponible para nuevas evaluaciones. |
| `source_reference` | text | ✅ | Fuente/autorización. |
| `created_at` | timestamptz | ✅ | Auditoría. |

**Restricción:** único por `(code, version)`.

## 6.2 `instrument_items`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `instrument_id` | FK → instruments | ✅ | Interno | Instrumento. |
| `item_code` | varchar(50) | ✅ | Interno | Ej.: `PHQ9_Q01`. |
| `display_order` | smallint | ✅ | Interno | Orden visual. |
| `question_text` | text | ✅ | Público/interno | Texto aprobado del ítem. |
| `answer_options` | jsonb | ✅ | Interno | Valores/etiquetas permitidas. |
| `min_value` | smallint | ✅ | Interno | Rango mínimo. |
| `max_value` | smallint | ✅ | Interno | Rango máximo. |
| `is_required` | boolean | ✅ | Interno | Requerido para procesar. |
| `is_crisis_related` | boolean | ✅ | Interno | Marca ítems sujetos a regla de seguridad. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

## 6.3 `assessments`

Representa una sesión de evaluación de un estudiante.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `user_id` | FK → users | ✅ | Personal | Propietario. |
| `assessment_type` | enum | ✅ | Interno | `INITIAL`, `FOLLOW_UP`, `DEMO`. |
| `status` | enum | ✅ | Sensible | `DRAFT`, `SUBMITTED`, `PROCESSED`, `CRISIS_ROUTED`, `DELETED`. |
| `started_at` | timestamptz | ✅ | Sensible | Inicio. |
| `submitted_at` | timestamptz | ❌ | Sensible | Confirmación de envío. |
| `processed_at` | timestamptz | ❌ | Sensible | Procesamiento local. |
| `deleted_at` | timestamptz | ❌ | Sensible | Eliminación lógica si aplica. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |
| `updated_at` | timestamptz | ✅ | Interno | Auditoría. |

## 6.4 `assessment_answers`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `assessment_id` | FK → assessments | ✅ | Sensible | Evaluación padre. |
| `instrument_item_id` | FK → instrument_items | ✅ | Interno | Ítem respondido. |
| `numeric_value` | smallint | ❌ | Sensible | Valor para puntaje. |
| `text_value` | text | ❌ | Sensible | Solo para respuestas complementarias permitidas; evitar texto libre si no es necesario. |
| `option_code` | varchar(50) | ❌ | Sensible | Opción seleccionada. |
| `is_prefer_not_to_answer` | boolean | ✅ | Sensible | Marca de no respuesta voluntaria. |
| `answered_at` | timestamptz | ✅ | Sensible | Momento de respuesta. |

**Restricciones:**

- Único por `(assessment_id, instrument_item_id)`.
- Validar rango contra `instrument_items.min_value/max_value` en backend.
- `text_value` no debe enviarse a Gemini Free Tier.

## 6.5 `rule_sets`

Conjunto versionado de reglas para clasificación orientativa y crisis.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(50) | ✅ | Ej.: `ASSESSMENT_RULES`. |
| `version` | varchar(30) | ✅ | Versión. |
| `configuration` | jsonb | ✅ | Umbrales/reglas estructuradas. |
| `status` | enum | ✅ | `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`. |
| `source_reference` | text | ✅ | Fuente/justificación. |
| `created_by_user_id` | FK → users | ✅ | Creador. |
| `approved_by_user_id` | FK → users | ❌ | Revisor clínico. |
| `effective_from` | timestamptz | ❌ | Inicio. |
| `effective_to` | timestamptz | ❌ | Fin. |
| `created_at` | timestamptz | ✅ | Auditoría. |

## 6.6 `assessment_results`

Resultado local/orientativo, nunca diagnóstico.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `assessment_id` | FK → assessments | ✅ | Sensible | Evaluación. |
| `instrument_id` | FK → instruments | ✅ | Interno | Instrumento evaluado. |
| `score` | smallint | ❌ | Sensible | Puntaje calculado. |
| `orientation_level` | enum | ✅ | Sensible | `MINIMAL`, `MILD`, `MODERATE`, `HIGH`, `CRITICAL`. |
| `recommendation_code` | varchar(100) | ✅ | Interno | Código de recomendación aprobada. |
| `rule_set_id` | FK → rule_sets | ✅ | Interno | Regla aplicada. |
| `instrument_version` | varchar(30) | ✅ | Interno | Trazabilidad. |
| `explanation_snapshot` | jsonb | ✅ | Sensible | Motivos/plantilla de explicación no diagnóstica. |
| `calculated_at` | timestamptz | ✅ | Sensible | Fecha cálculo. |

**Restricciones:**

- Único por `(assessment_id, instrument_id)`.
- No exponer a roles administrativos no clínicos.
- No usar como fuente directa en Gemini Free Tier.

---

# 7. Dominio crisis

## 7.1 `crisis_protocols`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(50) | ✅ | Código del protocolo. |
| `version` | varchar(30) | ✅ | Versión. |
| `title` | varchar(200) | ✅ | Título administrativo. |
| `message_markdown` | text | ✅ | Mensaje fijo, claro y aprobado. |
| `status` | enum | ✅ | `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`. |
| `source_reference` | text | ✅ | Fuente institucional. |
| `approved_by_user_id` | FK → users | ❌ | Revisor. |
| `reviewed_at` | timestamptz | ❌ | Fecha de revisión. |
| `created_at` | timestamptz | ✅ | Auditoría. |

## 7.2 `crisis_contacts`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `crisis_protocol_id` | FK → crisis_protocols | ✅ | Interno | Protocolo padre. |
| `contact_type` | enum | ✅ | Público validado | `PHONE`, `EMAIL`, `LOCATION`, `URL`, `IN_PERSON`. |
| `label` | varchar(200) | ✅ | Público validado | Nombre a mostrar. |
| `value` | text | ✅ | Público validado | Número, email, ubicación o URL. |
| `display_order` | smallint | ✅ | Interno | Orden. |
| `is_active` | boolean | ✅ | Interno | Disponible. |
| `verified_at` | timestamptz | ✅ | Interno | Fecha de confirmación. |
| `verified_by_user_id` | FK → users | ❌ | Interno | Responsable. |

## 7.3 `crisis_events`

Registro técnico mínimo. No es historia clínica ni debe almacenar narrativas personales.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `user_id` | FK → users | ❌ | Sensible | Usuario si existe sesión; minimizar acceso. |
| `assessment_id` | FK → assessments | ❌ | Sensible | Evaluación que originó evento. |
| `trigger_source` | enum | ✅ | Interno | `ASSESSMENT`, `LLM_INPUT`, `MANUAL_HELP`. |
| `trigger_rule_code` | varchar(100) | ❌ | Interno | Regla activada; no texto libre. |
| `crisis_protocol_id` | FK → crisis_protocols | ✅ | Interno | Protocolo mostrado. |
| `status` | enum | ✅ | Interno | `DISPLAYED`, `ACKNOWLEDGED`, `CLOSED_TECHNICALLY`. |
| `created_at` | timestamptz | ✅ | Sensible mínima | Momento. |

---

# 8. Dominio simulator

## 8.1 `simulator_stages`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(50) | ✅ | `REGISTRATION`, `NURSING_TRIAGE`, `WAITING`, `PSYCHOLOGY`. |
| `title` | varchar(200) | ✅ | Título visible. |
| `description_markdown` | text | ✅ | Contenido validado. |
| `display_order` | smallint | ✅ | Orden del flujo. |
| `status` | enum | ✅ | `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`. |
| `content_version` | varchar(30) | ✅ | Versión. |
| `source_reference` | text | ❌ | Validación institucional. |
| `updated_at` | timestamptz | ✅ | Auditoría. |

## 8.2 `simulator_scenarios`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `stage_id` | FK → simulator_stages | ✅ | Etapa relacionada. |
| `code` | varchar(80) | ✅ | Ej.: `EMBARRASSMENT_REQUESTING_HELP`. |
| `title` | varchar(200) | ✅ | Preocupación/escenario. |
| `prompt_markdown` | text | ✅ | Situación. |
| `guidance_markdown` | text | ✅ | Orientación aprobada. |
| `suggested_phrase` | text | ❌ | Frase opcional. |
| `display_order` | smallint | ✅ | Orden. |
| `status` | enum | ✅ | Estado publicación. |
| `created_at` | timestamptz | ✅ | Auditoría. |

## 8.3 `checklists`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `user_id` | FK → users | ✅ | Personal | Propietario. |
| `title` | varchar(200) | ✅ | Personal | Título privado. |
| `status` | enum | ✅ | Personal | `ACTIVE`, `ARCHIVED`, `DELETED`. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |
| `updated_at` | timestamptz | ✅ | Interno | Auditoría. |

## 8.4 `checklist_items`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `checklist_id` | FK → checklists | ✅ | Personal | Lista padre. |
| `text` | text | ✅ | Sensible potencial | Nota del estudiante. |
| `is_completed` | boolean | ✅ | Personal | Estado. |
| `display_order` | smallint | ✅ | Interno | Orden. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

---

# 9. Dominio QR: ficha, pase y consulta profesional

## 9.1 `preparation_sheets`

Ficha privada del estudiante. No equivale a historia clínica y no se comparte automáticamente.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `user_id` | FK → users | ✅ | Personal | Propietario. |
| `title` | varchar(200) | ✅ | Personal | Título privado. |
| `concerns_text` | text | ❌ | Sensible | Preocupaciones que desea comunicar. |
| `duration_text` | text | ❌ | Sensible | Tiempo aproximado, si desea escribirlo. |
| `impact_text` | text | ❌ | Sensible | Impacto percibido. |
| `questions_text` | text | ❌ | Sensible | Preguntas para psicólogo. |
| `goals_text` | text | ❌ | Sensible | Objetivo de consulta. |
| `source` | enum | ✅ | Interno | `MANUAL`, `LLM_DRAFT`, `MIXED`. |
| `status` | enum | ✅ | Interno | `DRAFT`, `ACTIVE`, `ARCHIVED`, `DELETED`. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |
| `updated_at` | timestamptz | ✅ | Interno | Auditoría. |
| `deleted_at` | timestamptz | ❌ | Interno | Soft delete. |

**Regla:** los campos de texto nunca se envían automáticamente a Gemini Free Tier y nunca se comparten con psicólogos sin selección/confirmación QR.

## 9.2 `qr_passes`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `user_id` | FK → users | ✅ | Personal | Creador/propietario. |
| `preparation_sheet_id` | FK → preparation_sheets | ❌ | Sensible | Ficha origen opcional. |
| `token_hash` | varchar | ✅ | Secreto protegido | SHA-256 de token aleatorio para búsqueda; la copia recuperable se guarda cifrada autenticada, nunca plana. |
| `token_ciphertext` | bytea | ✅ | Secreto protegido | Token cifrado AES-256-GCM. |
| `token_nonce` | bytea | ✅ | Interno | Nonce único por clave para cifrado autenticado. |
| `token_tag` | bytea | ✅ | Interno | Tag de autenticación. |
| `token_key_id` | varchar | ✅ | Interno | Identificador de clave, sin almacenar la clave. |
| `bound_psychologist_user_id` | FK → users | ❌ | Personal | Profesional vinculado por primera consulta exitosa. |
| `attended_at` | timestamptz | ❌ | Sensible | Marca operativa de atención; no invalida el pase. |
| `status` | enum | ✅ | Sensible | `ACTIVE`, `CONSULTED`, `REVOKED`, `EXPIRED`. |
| `expires_at` | timestamptz | ✅ | Sensible | Expiración. |
| `revoked_at` | timestamptz | ❌ | Sensible | Revocación. |
| `consulted_at` | timestamptz | ❌ | Sensible | Fecha de la primera consulta exitosa; las siguientes quedan en qr_pass_accesses. |
| `policy_version` | varchar(30) | ✅ | Interno | Política aplicada. |
| `created_at` | timestamptz | ✅ | Sensible | Creación. |
| `updated_at` | timestamptz | ✅ | Sensible | Actualización. |

**Restricciones:**

- Índice único sobre `token_hash`.
- Conservar hash de búsqueda y copia cifrada autenticada para recuperar la imagen del propietario. No almacenar ni registrar el token en texto plano.
- `expires_at > created_at`.
- El QR codificado contiene token original opaco, no `id`, `user_id` ni datos de salud.

## 9.3 `qr_pass_shared_fields`

Proyección exacta y persistida de lo autorizado en la vista previa. Es importante no reconstruir el contenido desde datos actuales, porque la ficha o resultado puede cambiar después.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `qr_pass_id` | FK → qr_passes | ✅ | Sensible | Pase padre. |
| `field_code` | enum/varchar | ✅ | Sensible | Lista cerrada: `ORIENTATION_LEVEL`, `SELECTED_TOPICS`, `CONCERNS`, `QUESTIONS`, `GOALS`. |
| `display_label` | varchar(200) | ✅ | Sensible | Etiqueta que verá el psicólogo. |
| `display_value` | text | ✅ | Sensible | Valor congelado autorizado. |
| `display_order` | smallint | ✅ | Interno | Orden. |
| `source_type` | enum | ✅ | Interno | `ASSESSMENT_RESULT`, `PREPARATION_SHEET`, `MANUAL_SELECTION`. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

**Reglas:**

- No incluir respuestas crudas de cuestionarios, conversaciones completas, correos, contraseñas, token ni logs.
- La proyección coincide exactamente con la vista previa aprobada.
- Todo cambio exige generar un nuevo pase, no mutar uno ya activo/consultado.

## 9.4 `qr_pass_accesses`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `qr_pass_id` | FK → qr_passes | ✅ | Sensible | Pase consultado. |
| `psychologist_user_id` | FK → users | ✅ | Personal | Profesional autenticado. |
| `accessed_at` | timestamptz | ✅ | Sensible | Fecha/hora. |
| `outcome` | enum | ✅ | Interno | `SUCCESS`, `EXPIRED`, `REVOKED`, `DENIED_ROLE`, `BOUND_TO_OTHER_PROFESSIONAL`. |
| `ip_hash` | varchar | ❌ | Personal minimizado | Hash opcional para seguridad. |
| `user_agent_summary` | varchar | ❌ | Interno | Resumen técnico. |

**Regla:** no almacenar en auditoría una copia del resumen autorizado completo.

---

# 10. Dominio content y RAG

## 10.1 `content_resources`

Representa el recurso lógico, independientemente de sus versiones.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `slug` | varchar(200) | ✅ | Público | Identificador URL amigable. |
| `category` | enum | ✅ | Público | `ANXIETY`, `STRESS`, `SLEEP`, `DEPRESSION_INFO`, `FIRST_VISIT`, `CRISIS`, `SYSTEM_HELP`. |
| `resource_type` | enum | ✅ | Público | `ARTICLE`, `FAQ`, `EXERCISE`, `SIMULATOR_CONTENT`, `CRISIS_GUIDANCE`. |
| `current_version_id` | FK → content_versions | ❌ | Interno | Versión publicada actual. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |
| `updated_at` | timestamptz | ✅ | Interno | Auditoría. |

## 10.2 `content_versions`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `content_resource_id` | FK → content_resources | ✅ | Interno | Recurso padre. |
| `version_number` | integer | ✅ | Interno | Secuencial por recurso. |
| `title` | varchar(250) | ✅ | Público cuando se publica | Título. |
| `summary` | text | ❌ | Público cuando se publica | Resumen. |
| `body_markdown` | text | ✅ | Público cuando se publica | Contenido. |
| `source_reference` | text | ✅ | Interno/público | Fuente validada. |
| `status` | enum | ✅ | Interno | `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`. |
| `valid_from` | timestamptz | ❌ | Interno | Inicio vigencia. |
| `valid_to` | timestamptz | ❌ | Interno | Fin vigencia. |
| `created_by_user_id` | FK → users | ✅ | Interno | Autor. |
| `approved_by_user_id` | FK → users | ❌ | Interno | Revisor clínico. |
| `published_at` | timestamptz | ❌ | Interno | Fecha publicación. |
| `archived_at` | timestamptz | ❌ | Interno | Fecha archivado. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

**Restricción:** único por `(content_resource_id, version_number)`.

## 10.3 `content_reviews`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `content_version_id` | FK → content_versions | ✅ | Versión revisada. |
| `reviewer_user_id` | FK → users | ✅ | Revisor con rol clínico. |
| `decision` | enum | ✅ | `APPROVED`, `CHANGES_REQUESTED`, `REJECTED`. |
| `comments` | text | ❌ | Observaciones internas. |
| `reviewed_at` | timestamptz | ✅ | Auditoría. |

## 10.4 `content_chunks`

Fragmentos utilizables por RAG. No almacenar información personal de estudiantes.

| Campo | Tipo PostgreSQL | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `content_version_id` | FK → content_versions | ✅ | Interno | Versión origen. |
| `chunk_index` | integer | ✅ | Interno | Posición. |
| `chunk_text` | text | ✅ | Público controlado | Fragmento. |
| `embedding` | vector(n) | ❌/✅ según estrategia | Interno | Vector pgvector. |
| `token_count` | integer | ❌ | Interno | Tamaño aproximado. |
| `status` | enum | ✅ | Interno | `ACTIVE`, `STALE`, `REMOVED`. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

**Restricciones:**

- Único por `(content_version_id, chunk_index)`.
- Indexar y recuperar solo versiones `PUBLISHED` con revisión aprobada registrada, versión actual y vigencia válida.
- Al archivar una versión, los chunks pasan a `STALE`/`REMOVED` y no se recuperan.

---

# 11. Dominio orientation / LLM

## 11.1 `orientation_tasks`

Catálogo de tareas guiadas. Evita un chatbot terapéutico libre.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `code` | varchar(80) | ✅ | Ej.: `UNDERSTAND_ORIENTATION`, `PREPARE_VISIT`, `KNOW_VISIT_PROCESS`; catálogo completo en documento 11. |
| `name` | varchar(200) | ✅ | Nombre visible. |
| `description` | text | ✅ | Propósito y límite. |
| `is_active` | boolean | ✅ | Disponible. |
| `requires_consent_code` | varchar(50) | ✅ | Consentimiento requerido. |
| `created_at` | timestamptz | ✅ | Auditoría. |

## 11.2 `prompt_versions`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `orientation_task_id` | FK → orientation_tasks | ✅ | Interno | Tarea asociada. |
| `version` | varchar(30) | ✅ | Interno | Identificador. |
| `system_instruction` | text | ✅ | Interno restringido | Instrucción del sistema. |
| `input_template` | text | ❌ | Interno | Plantilla de contexto. |
| `status` | enum | ✅ | Interno | `DRAFT`, `IN_REVIEW`, `APPROVED`, `ACTIVE`, `ARCHIVED`. |
| `approved_by_user_id` | FK → users | ❌ | Interno | Revisor. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

**Regla:** no exponer `system_instruction` por APIs públicas ni al usuario final.

## 11.3 `llm_interaction_events`

Telemetría mínima. No persistir el prompt/respuesta completa por defecto.

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `user_id` | FK → users | ❌ | Personal minimizado | Usuario si política lo permite; puede pseudonimizarse. |
| `orientation_task_id` | FK → orientation_tasks | ✅ | Interno | Tarea. |
| `prompt_version_id` | FK → prompt_versions | ❌ si bloqueo previo | Interno | Prompt aplicado; NULL solo cuando el bloqueo ocurre antes de seleccionar versión, con outcome/motivo registrados. |
| `outcome` | enum | ✅ | Interno | `SUCCESS`, `BLOCKED_INPUT`, `CRISIS_ROUTED`, `BLOCKED_OUTPUT`, `PROVIDER_ERROR`, `RATE_LIMITED`, `FALLBACK`. |
| `input_classification` | varchar(100) | ❌ | Interno | Categoría, no texto original. |
| `output_classification` | varchar(100) | ❌ | Interno | Categoría, no salida completa. |
| `retrieved_content_ids` | jsonb | ❌ | Interno | IDs/versiones de chunks, no duplicar texto. |
| `latency_ms` | integer | ❌ | Interno | Métrica. |
| `provider_model` | varchar(100) | ❌ | Interno | Modelo configurado. |
| `created_at` | timestamptz | ✅ | Interno | Auditoría. |

---

# 12. Dominio administration

## 12.1 `audit_events`

| Campo | Tipo | Obligatorio | Clasificación | Descripción |
|---|---|:---:|---|---|
| `id` | UUID/CUID | ✅ | Interno | PK. |
| `actor_user_id` | FK → users | ❌ | Personal | Actor autenticado si existe. |
| `event_type` | varchar(100) | ✅ | Interno | Ej.: `ROLE_ASSIGNED`, `QR_CONSULTED`, `CONTENT_PUBLISHED`. |
| `entity_type` | varchar(100) | ✅ | Interno | Tipo de entidad. |
| `entity_id` | varchar(100) | ❌ | Interno | ID de entidad afectada. |
| `outcome` | enum | ✅ | Interno | `SUCCESS`, `DENIED`, `FAILED`. |
| `metadata` | jsonb | ❌ | Interno minimizado | Datos técnicos permitidos; nunca secretos/textos clínicos completos. |
| `ip_hash` | varchar | ❌ | Personal minimizado | Hash opcional. |
| `created_at` | timestamptz | ✅ | Interno | Fecha. |

## 12.2 `incidents`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `title` | varchar(250) | ✅ | Resumen técnico. |
| `description` | text | ❌ | No incluir datos personales/sensibles. |
| `category` | enum | ✅ | `SECURITY`, `LLM`, `AVAILABILITY`, `DATA`, `OTHER`. |
| `severity` | enum | ✅ | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`. |
| `status` | enum | ✅ | `OPEN`, `IN_REVIEW`, `MITIGATED`, `CLOSED`. |
| `reported_by_user_id` | FK → users | ❌ | Responsable. |
| `assigned_to_user_id` | FK → users | ❌ | Responsable actual. |
| `resolved_at` | timestamptz | ❌ | Cierre. |
| `created_at` | timestamptz | ✅ | Auditoría. |
| `updated_at` | timestamptz | ✅ | Auditoría. |

## 12.3 `system_settings`

Solo para configuración operativa no clínica o configuración aprobada con trazabilidad.

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `key` | varchar(150) | ✅ | Única. Ej.: `QR_DEFAULT_TTL_MINUTES`. |
| `value_json` | jsonb | ✅ | Valor. |
| `scope` | enum | ✅ | `SYSTEM`, `DEMO`, `FEATURE_FLAG`. |
| `is_sensitive` | boolean | ✅ | No usar para secretos; solo marcar configuración restringida. |
| `updated_by_user_id` | FK → users | ❌ | Responsable. |
| `updated_at` | timestamptz | ✅ | Auditoría. |

## 12.4 `metric_snapshots`

| Campo | Tipo | Obligatorio | Descripción |
|---|---|:---:|---|
| `id` | UUID/CUID | ✅ | PK. |
| `metric_code` | varchar(100) | ✅ | Ej.: `ASSESSMENTS_COMPLETED`. |
| `period_start` | timestamptz | ✅ | Inicio. |
| `period_end` | timestamptz | ✅ | Fin. |
| `dimensions_json` | jsonb | ❌ | Dimensiones agregadas sin reidentificación. |
| `value_numeric` | numeric | ✅ | Valor. |
| `calculated_at` | timestamptz | ✅ | Fecha cálculo. |

---

# 13. Relaciones y cardinalidades críticas

| Relación | Cardinalidad | Regla |
|---|---|---|
| User → Assessment | 1:N | Un estudiante puede completar muchas evaluaciones; cada evaluación pertenece a un usuario. |
| Assessment → AssessmentAnswer | 1:N | Una evaluación contiene respuestas por ítem. |
| Assessment → AssessmentResult | 1:N | Puede producir resultado por instrumento aplicado. |
| RuleSet → AssessmentResult | 1:N | Cada resultado conserva la regla usada. |
| Assessment → CrisisEvent | 1:N opcional | Un evento puede originarse en evaluación. |
| User → PreparationSheet | 1:N | Fichas privadas del estudiante. |
| PreparationSheet → QrPass | 1:N opcional | Una ficha puede originar múltiples pases a lo largo del tiempo. |
| QrPass → QrPassSharedField | 1:N | Proyección exacta de campos autorizados. |
| QrPass → QrPassAccess | 1:N | Auditoría de consultas/intentos. |
| ContentResource → ContentVersion | 1:N | Recurso con historial versionado. |
| ContentVersion → ContentChunk | 1:N | Fragmentos para RAG. |
| User → UserRole ← Role | N:M | Roles administrados y auditados. |
| User → UserConsent ← ConsentVersion | N:M temporal | Un usuario acepta versiones específicas. |

---

# 14. Índices recomendados

| Tabla | Índice | Propósito |
|---|---|---|
| `users` | `uq_users_email` | Login y unicidad de correo. |
| `sessions` | `idx_sessions_token_hash`, `idx_sessions_user_expires` | Validación rápida y limpieza. |
| `user_roles` | `idx_user_roles_user_active`, `idx_user_roles_role_active` | Autorización. |
| `assessments` | `idx_assessments_user_created`, `idx_assessments_status` | Historial propio y procesamiento. |
| `assessment_answers` | `uq_answers_assessment_item` | Evitar doble respuesta por ítem. |
| `assessment_results` | `idx_results_assessment`, `idx_results_level` | Consulta de resultados y métricas agregadas. |
| `crisis_events` | `idx_crisis_events_created`, `idx_crisis_events_trigger` | Auditoría mínima. |
| `qr_passes` | `uq_qr_passes_token_hash`, `idx_qr_passes_user_status`, `idx_qr_passes_expires` | Consulta/expiración/propiedad. |
| `qr_pass_accesses` | `idx_qr_accesses_pass_created`, `idx_qr_accesses_psychologist` | Auditoría de QR. |
| `content_resources` | `uq_content_resources_slug`, `idx_content_category` | Biblioteca. |
| `content_versions` | `idx_content_versions_status_validity` | Solo contenido publicado/vigente. |
| `content_chunks` | índice vectorial `ivfflat`/`hnsw` según pgvector | Búsqueda semántica. |
| `audit_events` | `idx_audit_events_created`, `idx_audit_events_actor_type` | Administración/auditoría. |
| `llm_interaction_events` | `idx_llm_events_created_outcome` | Telemetría. |
| `metric_snapshots` | `idx_metrics_code_period` | Dashboard. |

---

# 15. Integridad referencial y reglas de eliminación

## 15.1 Política general

No se deberán eliminar físicamente datos sensibles de forma automática sin política de retención aprobada. Para la Fase 1 se recomienda una combinación de desactivación, archivado y anonimización futura, documentando claramente qué operaciones ocurren.

## 15.2 Reglas de FK

| Entidad padre | Entidad hija | Acción recomendada | Justificación |
|---|---|---|---|
| User | Assessment | `RESTRICT` / soft delete | Evita borrar resultados por accidente. |
| Assessment | AssessmentAnswer | `CASCADE` solo dentro de transacción de eliminación autorizada | Las respuestas no existen sin evaluación. |
| Assessment | AssessmentResult | `CASCADE` solo dentro de eliminación autorizada | Resultado depende de evaluación. |
| User | PreparationSheet | `RESTRICT` / soft delete | Proteger contenido sensible. |
| QrPass | QrPassSharedField | `CASCADE` | Proyección no existe sin pase. |
| QrPass | QrPassAccess | `RESTRICT` | Preservar auditoría; anonimizar si corresponde. |
| ContentResource | ContentVersion | `RESTRICT` | Mantener historial/versionado. |
| ContentVersion | ContentChunk | `CASCADE` o marcado `STALE` | Sin versión no existe chunk; preservar control de índice. |
| User | AuditEvent | `SET NULL` en actor si se anonimizara usuario | Preserva auditoría sin identidad directa. |

---

# 16. Seguridad y privacidad del modelo

## 16.1 Matriz de acceso por entidad

| Entidad | Estudiante propietario | Psicólogo autorizado | Revisor clínico | Administrador no clínico |
|---|:---:|:---:|:---:|:---:|
| User/perfil propio | ✅ | Solo propio | Solo propio | ✅ Administrativo limitado |
| Assessment/answers | ✅ Propio | ❌ | ❌ salvo autorización futura | ❌ |
| AssessmentResult | ✅ Propio | Solo si se proyectó al QR | ❌ salvo reglas/estadísticas | ❌ individual |
| CrisisEvent | Acceso limitado propio si se decide | ❌ | Según protocolo | ❌ detalle individual |
| PreparationSheet | ✅ Propia | Solo campos proyectados QR | ❌ | ❌ |
| QrPass | ✅ Propio | Consulta token válido | ❌ salvo auditoría autorizada | Estado/auditoría sin resumen |
| QrPassSharedField | ✅ Vista previa propia | ✅ Solo pase válido | ❌ | ❌ |
| Content publicado | ✅ | ✅ | ✅ | ✅ |
| Content borrador/revisión | ❌ | Según permiso | ✅ | Según permiso técnico |
| PromptVersion | ❌ | ❌ | Según permiso/revisión | Técnico restringido |
| AuditEvent | ❌ | Solo accesos propios según política | Según permiso | ✅ minimizado |
| MetricSnapshot | ❌ | Según permiso | Según permiso | ✅ agregado |

## 16.2 Datos prohibidos en Gemini Free Tier

No deben salir de PostgreSQL hacia Gemini en Fase 1:

- `users.email`, `users.display_name` y cualquier identificador directo.
- `assessment_answers` reales de estudiantes.
- `assessment_results.score` y `orientation_level` individuales reales: no enviar. Retirar identificadores no elimina automáticamente su sensibilidad.
- `preparation_sheets.*_text` reales.
- `qr_passes.token_hash`, token original, IDs internos o campos compartidos reales.
- `crisis_events` y texto asociado a una señal crítica.
- Logs/auditoría con metadatos personales.

## 16.3 Proyección QR como frontera de privacidad

El psicólogo no consulta `assessment_answers`, `assessment_results` completos ni `preparation_sheets` directamente. Consulta `qr_pass_shared_fields`, que es una proyección creada con aprobación explícita del estudiante.

---

# 17. Mapeo inicial a Prisma

El siguiente ejemplo es ilustrativo; el archivo `schema.prisma` definitivo se generará durante implementación y puede ajustar tipos/enums específicos.

```prisma
model User {
  id          String   @id @default(uuid())
  email       String   @unique
  displayName String   @map("display_name")
  passwordHash String  @map("password_hash")
  status      UserStatus @default(ACTIVE)
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  roles       UserRole[]
  assessments Assessment[]
  sheets      PreparationSheet[]
  qrPasses    QrPass[]

  @@map("users")
}

model Assessment {
  id          String           @id @default(uuid())
  userId      String           @map("user_id")
  status      AssessmentStatus @default(DRAFT)
  startedAt   DateTime         @default(now()) @map("started_at")
  submittedAt DateTime?        @map("submitted_at")
  processedAt DateTime?        @map("processed_at")
  createdAt   DateTime         @default(now()) @map("created_at")
  updatedAt   DateTime         @updatedAt @map("updated_at")

  user        User             @relation(fields: [userId], references: [id])
  answers     AssessmentAnswer[]
  results     AssessmentResult[]

  @@index([userId, createdAt])
  @@map("assessments")
}

model QrPass {
  id                  String       @id @default(uuid())
  userId              String       @map("user_id")
  preparationSheetId  String?      @map("preparation_sheet_id")
  tokenHash           String       @unique @map("token_hash")
  tokenCiphertext     Bytes        @map("token_ciphertext")
  tokenNonce          Bytes        @map("token_nonce")
  tokenTag            Bytes        @map("token_tag")
  tokenKeyId          String       @map("token_key_id")
  boundPsychologistUserId String?   @map("bound_psychologist_user_id")
  attendedAt          DateTime?    @map("attended_at")
  status              QrPassStatus @default(ACTIVE)
  expiresAt           DateTime     @map("expires_at")
  revokedAt           DateTime?    @map("revoked_at")
  consultedAt         DateTime?    @map("consulted_at")
  createdAt           DateTime     @default(now()) @map("created_at")
  updatedAt           DateTime     @updatedAt @map("updated_at")

  user                User         @relation(fields: [userId], references: [id])
  sharedFields        QrPassSharedField[]
  accesses            QrPassAccess[]

  @@index([userId, status])
  @@index([expiresAt])
  @@map("qr_passes")
}

model ContentVersion {
  id                String         @id @default(uuid())
  contentResourceId String         @map("content_resource_id")
  versionNumber     Int            @map("version_number")
  title             String
  bodyMarkdown      String         @map("body_markdown")
  status            ContentStatus  @default(DRAFT)
  createdAt         DateTime       @default(now()) @map("created_at")

  chunks            ContentChunk[]

  @@unique([contentResourceId, versionNumber])
  @@map("content_versions")
}
```

---

# 18. Datos semilla de demostración

El proyecto deberá incluir seeds totalmente ficticios para probar flujos.

| Grupo | Ejemplos de seed |
|---|---|
| Roles | Student, Psychologist, Clinical Reviewer, Admin. |
| Usuarios | Estudiante Demo, Psicóloga Demo, Revisor Demo, Admin Demo; correos `.test` o dominios ficticios. |
| Instrumentos | PHQ-9, GAD-7 y preguntas complementarias configuradas. |
| Reglas | Rule set demo con versión visible y reglas de crisis controladas. |
| Contenido | Recursos de demostración marcados con fuente/estado. |
| Simulador | Etapas registro → enfermería/triaje → psicología; escenarios de incertidumbre. |
| QR | Pases ficticios activos, revocados y expirados. |
| LLM | Tareas guiadas, prompts de prueba y eventos de telemetría sintéticos. |
| Auditoría | Eventos ficticios para panel administrativo. |

**Regla:** No utilizar nombres, correos, evaluaciones, conversaciones ni QR de personas reales sin aprobación institucional y consentimiento aplicable.

---

# 19. Migraciones y evolución del esquema

## 19.1 Reglas de migración

- Cada cambio de esquema debe crearse mediante una migración Prisma versionada.
- Las migraciones deben poder ejecutarse desde una base vacía.
- Todo cambio de entidad sensible debe incluir revisión de privacidad, DTOs, permisos y pruebas.
- Las migraciones deben probarse con datos seed sintéticos en desarrollo/CI.
- No modificar manualmente producción/demostración sin una migración documentada.

## 19.2 Orden sugerido de migraciones

| Migración | Contenido |
|---:|---|
| 001 | Roles, users, user_roles, sessions y consentimientos. |
| 002 | Instruments, items, assessments, answers, rule sets y results. |
| 003 | Crisis protocols, contacts y events. |
| 004 | Content resources, versions, reviews y simulator stages/scenarios. |
| 005 | Preparation sheets, checklists, QR passes, shared fields y accesses. |
| 006 | Audit events, settings, incidents y metric snapshots. |
| 007 | Habilitar pgvector, content chunks e índices vectoriales. |
| 008 | LLM tasks, prompt versions y telemetría mínima. |

---

# 20. Decisiones pendientes relacionadas con datos

| ID | Decisión | Estado | Impacto |
|---|---|---|---|
| DATA-01 | UUID v4 | Decisión técnica de construcción | PK consistente; los ejemplos asm_/qrp_ son ilustrativos, no formato real. |
| DATA-02 | Consultas vinculadas al primer psicólogo | Cerrada | FK de vinculación, estados y auditoría por consulta. |
| DATA-03 | QR de siete días | Cerrada | Validación de `expires_at` en cada acceso. |
| DATA-04 | Método de embeddings | Pendiente | Dimensión `vector(n)`, costos y proceso de indexación. |
| DATA-05 | Retención y anonimización | Pendiente | `deleted_at`, purga, backups y solicitudes de usuario. |
| DATA-06 | Cifrado adicional a nivel de columnas | Pendiente | Protección de ficha/respuestas y gestión de claves. |
| DATA-07 | Guardado y eliminación de borradores propios | Incluido en Fase 1 | Persistencia privada, versión fijada y controles de propiedad. |

---

# 21. Criterios de aceptación del documento

Este modelo se considera aprobado cuando:

- [ ] PostgreSQL y Prisma son la base de persistencia definida.
- [ ] Las entidades cubren los módulos M01 a M10 de Fase 1.
- [ ] Las evaluaciones, fichas y QR se clasifican como datos sensibles y tienen controles de acceso definidos.
- [ ] El QR usa token opaco y proyección persistida, no datos codificados.
- [ ] Las relaciones soportan auditoría, revocación, expiración y trazabilidad.
- [ ] RAG utiliza solo `content_chunks` de contenido publicado, con aprobación registrada y vigente.
- [ ] La telemetría LLM no persiste prompts/respuestas personales completos por defecto.
- [ ] El documento permite construir `schema.prisma`, migraciones y endpoints sin inventar el modelo de datos.

---

# 22. Siguiente documento

El siguiente entregable será:

> **10-api-especificacion-campusmente.md**

Definirá contratos REST, autenticación basada en cookies, endpoints, DTOs de solicitud/respuesta, errores, permisos y reglas de seguridad para el frontend Next.js y backend NestJS.


---

# Integridad adicional de datos

La primera consulta del QR adquiere bloqueo de fila y establece `bound_psychologist_user_id` en la misma transacción que estado/auditoría. El rol de la cuenta vinculada se comprueba en cada acceso. Intentos con tokens desconocidos se registran en auditoría general sin token ni FK inventada; `qr_pass_accesses` exige un pase existente.

Crear `qr_pass_previews`: id UUID, propietario, selección y proyección congeladas, referencias/versiones de origen, versión del consentimiento, created_at, expires_at, consumed_at. Caducidad técnica inicial: diez minutos. No almacenar token en esta entidad. Confirmar valida dueño, vigencia y revisiones de origen; consume preview y crea pase en una transacción. Un cambio requiere nueva preview.

La evaluación fija versiones de instrumento y reglas al inicio. Versiones publicadas usadas en resultados históricos son inmutables. Un borrador con versiones retiradas exige reinicio informado; nunca se recalifica silenciosamente. No agrupar PHQ-9/GAD-7 bajo umbrales genéricos compartidos: cada instrumento conserva su configuración revisable, y la crisis es una política separada. Los seeds de reglas demo son sintéticos y no acreditan validación clínica.

Métricas de evaluaciones iniciadas proceden de crear el borrador, no de contar únicamente evaluaciones enviadas. Los enum de contenido usan IN_REVIEW consistentemente; aprobar se registra con revisor y versión, publicar cambia el estado a PUBLISHED conservando esa aprobación.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-02 | CORREGIDO_DOCUMENTALMENTE | Edición 1.2 con correcciones puntuales, precedencia y original separado; mapa de cambios. |
| AUD-03 | CORREGIDO_DOCUMENTALMENTE | Registrar consolidación 1.2 y procedencia, sin atribuir aprobación al autor. |
| AUD-07 | CORREGIDO_DOCUMENTALMENTE | Exigir workflow aprobación/publicación antes de lectura; fuente institucional validada para piloto. |
| AUD-10 | POR_IMPLEMENTAR | Agregar create/read/patch/delete, CAS, versiones fijadas, retiro, reanudación y verificación. |
| AUD-11 | POR_IMPLEMENTAR | Contratos explícitos, estados de solicitud, cascade acceso y purga con evidencia. |
| AUD-13 | POR_IMPLEMENTAR | Base técnica de 22 y tarea OpenAPI previa a código por flujo; comparación final de contratos. |
| AUD-14 | POR_IMPLEMENTAR | GET/detail/PATCH draft/submit-review/approve/publish/archive con revisión CAS y autorización. |
| AUD-15 | POR_IMPLEMENTAR | IDs inmutables en draft/assessment/result y snapshots de referencia; retiro no recalifica historia. |
| AUD-16 | POR_IMPLEMENTAR | Record transaccional actor/ruta/keyhash/payloadhash/resultado/expiry; revisar autorización vigente antes de replay. |
| AUD-17 | POR_IMPLEMENTAR | Hash/expiry/consumedAt e invalidación de sesiones; correo capturado de demo primero. |
| AUD-18 | POR_IMPLEMENTAR | Catálogo, deduplicación y eventos mínimos; envío directo también cuenta inicio sin crear borrador ficticio. |
| AUD-19 | CORREGIDO_DOCUMENTALMENTE | Fuente catalogada topics en ficha, IDs permitidos y label aprobado; no inferir de respuestas sensibles. |
| AUD-20 | CORREGIDO_DOCUMENTALMENTE | Usar seis códigos de 10/11/14; eliminar alias antiguo del ejemplo, no agregar séptima tarea. |
| AUD-21 | CORREGIDO_DOCUMENTALMENTE | Estados canónicos; OBSERVADO/RECHAZADO son decisiones registradas y retornan DRAFT, sin aprobación vigente. |
| AUD-22 | CORREGIDO_DOCUMENTALMENTE | Preview independiente10 min; pase ACTIVE/CONSULTED→REVOKED o EXPIRED; atención no terminal. |
| AUD-23 | PENDIENTE_DECISION | DEC-P01: no decidir alcance unilateral; demo provisional7 d; cambio política para nuevos pases no muta existentes. |
| AUD-29 | CORREGIDO_DOCUMENTALMENTE | promptVersionId opcional solo bloqueo temprano con motivo; nunca FK ficticia ni texto completo. |
| AUD-33 | PENDIENTE_DECISION | ADR020 y calibración con corpus; mock no equivale a RAG real; credenciales faltantes bloquean smoke real. |
| AUD-38 | POR_IMPLEMENTAR | Separar10 min preview/24 hidempotencia/30 dlogs/7 dbackup demo; borrado y restauración impiden reaparición sin política aprobada. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
