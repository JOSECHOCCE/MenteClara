# Evidencia CM-CNT-008: Preparar catálogo demo y revisión de textos psicoeducativos

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-CNT-008                                                                                                 |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Módulo Editorial) |
| **Fecha**           | 2026-10-27                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RNF-PRI-08, RF-CONT-03/CA-01, RF-CONT-06/CA-01, CM-FND-012, DOC-09 §10                                     |

---

## 1. Contexto y Objetivos

Para asegurar demostraciones fiables, reproducibles y éticamente alineadas con las normativas peruanas (Ley N° 30947 de Salud Mental) en **CampusMente v2**, la tarea **CM-CNT-008** implementa la semilla modular del catálogo psicoeducativo (`SeedModuleId.F6_CONTENT`):

1. **Catálogo Psicoeducativo Sintético Rotulado (RNF-PRI-08):**
   - Todos los recursos incorporan el marcador mandatorio `SYNTHETIC_SEED_TAG` (`"DEMO_SYNTHETIC_UNSCH_2026"`).
   - Textos estructurados en Markdown con redacción empática, no patologizante y orientada a los desafíos cotidianos de los estudiantes de la UNSCH (ansiedad ante exámenes, estrés, hábitos de sueño, desánimo transitorio vs. depresión y canales de urgencia en Huamanga).

2. **Fuentes Clínicas y Académicas Formales Obligatorias (RF-CONT-06/CA-01):**
   - Todo recurso publicado cuenta con atribución bibliográfica verificable en el campo `sourceReference`:
     - Guías Técnicas de Salud Mental del MINSA Perú (2020, 2021, 2023).
     - Manual de Intervención en Crisis y Estrés de OPS/OMS (2022).
     - Directorio Nacional de Centros de Salud Mental Comunitarios (CSMC Huamanga).
     - Reglamentos y protocolos de Bienestar Universitario UNSCH (2024).

3. **Verificación de Aislamiento Clínico (RF-CONT-03/CA-01):**
   - El catálogo incluye 6 recursos publicados oficiales (`PUBLISHED`) y 1 recurso en borrador (`DRAFT`, `borrador-estrategias-procrastinacion-demo`).
   - Esto permite demostrar empíricamente en tests y despliegues que los borradores no se filtran hacia el catálogo de estudiantes.

4. **Idempotencia Estricta y Reset Acotado (CM-FND-012):**
   - El seeder implementa el contrato `ModuleSeeder` con métodos `seed(prisma)` y `reset(prisma)`.
   - Se registra en el orquestador central `defaultSeedRegistry` de `scripts/seeders/seed-registry.ts`.
   - Evento de auditoría append-only con identificador determinístico `F2_CONTENT_AUDIT_ID` (`00000000-0000-4000-8000-000000000003`).

---

## 2. Componentes Implementados

### 2.1 Módulo Seeder (`scripts/seeders/content.seeder.ts`)
- `SYNTHETIC_CONTENT_CATALOG`: Catálogo de 7 recursos con metadatos completos y contenido pedagógico.
- `contentSeeder`: Implementación modular de `ModuleSeeder` bajo `SeedModuleId.F6_CONTENT`.
- Registro central en `scripts/seeders/seed-registry.ts`.

### 2.2 Pruebas Automatizadas (`apps/api/test/content-seed.api.spec.ts`)
- 7 pruebas unitarias y de integración cubriendo:
  1. Registro correcto en `SeedRegistry` con `SeedModuleId.F6_CONTENT`.
  2. Marcador `SYNTHETIC_SEED_TAG` en todos los títulos.
  3. Cobertura de categorías y fuentes institucionales (MINSA, OMS, OPS, UNSCH).
  4. Presencia de borrador clínico para pruebas de aislamiento.
  5. Sembrado inicial y evento de auditoría determinístico.
  6. Idempotencia estricta en re-ejecución sin duplicación.
  7. Reset acotado de recursos, versiones y auditoría.

---

## 3. Métricas de Prueba y Verificación

| Métrica | Valor |
| --- | --- |
| **Pruebas previas en Contracts** | 100 |
| **Pruebas nuevas en Contracts** | 0 |
| **Total acumulado en Contracts** | 100 (100% pass) |
| **Pruebas previas en Apps/API** | 477 pass (12 skipped) |
| **Pruebas nuevas en Apps/API** | 7 (suite `content-seed.api.spec.ts`) |
| **Total acumulado en Apps/API** | 484 pass (12 skipped) |
| **Total global del monorepo** | **584 pass (100% pass)** |

---

## 4. Trazabilidad de Commits y Evidencia

- Seeder: `scripts/seeders/content.seeder.ts`
- Registro: `scripts/seeders/seed-registry.ts`
- Pruebas: `apps/api/test/content-seed.api.spec.ts`
