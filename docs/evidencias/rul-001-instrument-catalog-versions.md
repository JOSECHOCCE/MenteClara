# Evidencia CM-RUL-001: Fijar catálogo y versiones de instrumentos clínicos

| Campo               | Valor                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-RUL-001                                                                                                      |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Motor Clínico)     |
| **Fecha**           | 2026-10-28                                                                                                      |
| **Estado**          | VERIFICADO                                                                                                      |
| **Criterios Clave** | RF-EVAL-02/CA-01..04, RF-EVAL-03/CA-01..03, RF-EVAL-04/CA-01..03, HU-EVAL-02, HU-EVAL-03, HU-EVAL-04, DOC-22 §5 |

---

## 1. Contexto y Objetivos

Para sentar las bases deterministas del motor de reglas clínicas y la evaluación orientativa en **CampusMente v2**, la tarea **CM-RUL-001** define y fija el catálogo canónico, el modelo de datos relacional y los contratos de dominio para los instrumentos psicométricos estandarizados y las preguntas complementarias de bienestar:

1. **Instrumento PHQ-9 (Patient Health Questionnaire-9 / RF-EVAL-02):**
   - 9 ítems presentados en orden estricto correlativo (1 a 9) con redacción autorizada (`RF-EVAL-02/CA-01`).
   - Opciones de escala Likert permitidas de 4 puntos (0 a 3: "Para nada", "Varios días", "Más de la mitad de los días", "Casi todos los días") (`RF-EVAL-02/CA-02`).
   - Detección determinista del ítem 9 (`phq9_9`: pensamientos de muerte o autolesión) con valor > 0 como señal crítica incondicional para derivación ética inmediata según política de crisis (`RF-EVAL-02/CA-03`, `DEC-P02`, Ley N° 30947).
   - Ausencia absoluta de etiquetas diagnósticas o afirmaciones clínicas patologizantes en la presentación del instrumento (`RF-EVAL-02/CA-04`).
   - Cita bibliográfica formal verificable: Kroenke et al. (2001).

2. **Instrumento GAD-7 (Generalized Anxiety Disorder-7 / RF-EVAL-03):**
   - 7 ítems presentados de forma completa y ordenada (1 a 7) (`RF-EVAL-03/CA-01`).
   - Validación exhaustiva de cada respuesta (0 a 3) antes del procesamiento de resultados, rechazando valores fuera de rango o faltantes (`RF-EVAL-03/CA-02`, `HU-EVAL-03/CA-02`).
   - Estructuración de datos para el cómputo local determinista sin dependencias de red ni cajas negras (`RF-EVAL-03/CA-03`).
   - Cita bibliográfica formal verificable: Spitzer et al. (2006).

3. **Preguntas Complementarias de Contexto (RF-EVAL-04):**
   - Identificadas explícitamente como complementarias no diagnósticas (`RF-EVAL-04/CA-01`).
   - Incorporación obligatoria de la opción "Prefiero no responder" (`PREFER_NOT_TO_ANSWER`) (`RF-EVAL-04/CA-02`).
   - Carácter opcional que no bloquea la evaluación ni altera por sí sola la clasificación clínica (`RF-EVAL-04/CA-03`).

4. **Modelos Relacionales en PostgreSQL (`prisma/schema.prisma`):**
   - Entidad `ClinicalInstrument` (`clinical_instruments`): Agrupador lógico con `code` único (`PHQ9`, `GAD7`, `COMPLEMENTARY`), categoría (`category`), identificador de versión activa (`current_version_id`) y timestamps.
   - Entidad `InstrumentVersion` (`instrument_versions`): Versión inmutable del instrumento; restricción única compuesta `[instrumentId, versionNumber]`, título, instrucciones, periodo de referencia, fuente obligatoria (`source_reference`), indicador demo (`is_demo`), estado editorial (`DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`), vigencia temporal (`valid_from`, `valid_to`), ítems y opciones de escala en formato JSON estructurado.
   - Relaciones inversas en `User`: `createdInstrumentVersions` y `approvedInstrumentVersions`.

5. **Exposición de Contrato API (`/instruments/active`):**
   - Endpoint público `@Public()` `GET /instruments/active` que entrega las definiciones vigentes listas para consumo del flujo de evaluación.
   - Endpoint público `@Public()` `GET /instruments/:code` que entrega la versión activa de un instrumento por su código.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puros (`packages/contracts/src/instruments.ts` e `index.ts`)
- Enums: `InstrumentCode`, `InstrumentCategory`, `InstrumentVersionStatus`.
- Interfaces: `ScaleOption`, `InstrumentItem`, `CanonicalInstrumentDefinition`, `ActiveInstrumentDTO`.
- Catálogos canónicos: `CANONICAL_PHQ9_INSTRUMENT`, `CANONICAL_GAD7_INSTRUMENT`, `CANONICAL_COMPLEMENTARY_INSTRUMENT`.
- Funciones puras:
  - `detectCriticalSignalItem`: Detección de autolesión en ítem 9 con valor > 0.
  - `isValidInstrumentResponse`: Validación de respuestas completas y rangos permitidos.
  - `validateInstrumentItemsOrder`: Validación de orden secuencial 1..N.
  - `hasUniqueItemCodes`: Validación de códigos de ítem únicos.
  - `isInstrumentVersionEffective`: Validación de ventanas de vigencia temporal.

### 2.2 Esquema de Base de Datos (`prisma/schema.prisma`)
- Modelos `ClinicalInstrument` e `InstrumentVersion` con llaves foráneas, índices por categoría/estado y relaciones de auditoría con `User`.

### 2.3 Módulo API NestJS (`apps/api/src/assessment/`)
- `dto/instrument.dto.ts`: Esquemas de validación Zod con validación estructural de ítems y fuentes obligatorias.
- `instrument.service.ts`: Servicio con lectura de versiones publicadas en base de datos y fallback canónico garantizado.
- `instrument.controller.ts`: Controlador con rutas `GET /instruments/active` y `GET /instruments/:code`.
- `assessment.module.ts`: Módulo registrado en `AppModule`.

### 2.4 Pruebas Automatizadas
- `packages/contracts/src/instruments.spec.ts`: 16 pruebas unitarias de contratos, enums, ítems, opciones, señales críticas y funciones puras.
- `apps/api/test/instrument-model.spec.ts`: 8 pruebas de mapeo físico Prisma DMMF y validación de esquemas Zod.
- `apps/api/test/instrument-catalog.api.spec.ts`: 8 pruebas de integración HTTP de los endpoints `/instruments/active` y `/instruments/:code`.

---

## 3. Métricas de Prueba y Verificación (4 Métricas Canónicas)

| Métrica | Valor |
| --- | --- |
| **(1) Pruebas previas en Contracts** | 100 |
| **(2) Pruebas nuevas en Contracts** | 16 (`src/instruments.spec.ts`) |
| **(3) Total acumulado en Contracts** | 116 (100% PASS) |
| **(1) Pruebas previas en API** | 504 |
| **(2) Pruebas nuevas en API** | 16 (8 en `instrument-model.spec.ts`, 8 en `instrument-catalog.api.spec.ts`) |
| **(3) Total acumulado en API** | 520 |
| **(4) Resultado de Verificación** | **PASS** (32 nuevas pruebas, cero regresiones, typecheck y linter limpios) |
