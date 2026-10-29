# Evidencia de Implementación: CM-CRI-003 — Exponer guía urgente y fallback fijo

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-CRI-003` |
| **Título** | Exponer guía urgente y fallback fijo |
| **Bloque / Sub-bloque** | F2 — Contenido, Reglas y Crisis / Sub-bloque C: Protocolo de Crisis y Seguridad Inmediata |
| **Criterios Clave** | RF-CRISIS-03/CA-01..03, RF-CRISIS-04/CA-01..03, RNF-DISP-01/CA-01, HU-CRISIS-02/CA-01..02, HU-CRISIS-03/CA-01, Ley N° 30947, DOC-22 §6 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el endpoint y la arquitectura de contingencia incondicional para la entrega inmediata de orientación de crisis a estudiantes autenticados:

1. **Dominio Puro y Fallback Estático (`packages/contracts/src/crisis.ts`):**
   - **`STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`:**
     * Protocolo de contingencia estático inmutable compilado en memoria (`HARD_STATIC_FALLBACK`).
     * Garantiza disponibilidad incondicional (RNF-DISP-01/CA-01) ante caídas de red, timeout o inaccesibilidad de base de datos o modelos de lenguaje.
     * Incorpora líneas oficiales reales del Estado Peruano y la universidad: Línea 113 opción 5 MINSA (24/7), SAMU 106, Policía 105 y Bienestar Universitario UNSCH (066-312230).
     * Prohibición estricta de números inventados (RF-CRISIS-04/CA-01).
   - **Despatologización y Empatía (RF-CRISIS-03/CA-01):**
     * Textos despatologizantes validados formalmente que no afirman diagnósticos clínicos (`"no realiza diagnósticos clínicos ni sustituye la atención médica"`).
     * Pasos estructurados e inmutables de seguridad inmediata (`"Mantente a salvo y respira con calma"`).
   - **Recursos Seguros de Retorno (`CANONICAL_SAFE_RETURN_RESOURCES` / RF-CRISIS-03/CA-03):**
     * Rutas y recursos seguros accesibles sin perder la urgencia (Biblioteca Psicoeducativa de Contención `/content/library`, Servicio de Psicología UNSCH `/wellbeing/visit-info`).
   - **Modos de Contingencia (`CrisisGuidanceFallbackMode`):**
     * `ACTIVE_PUBLISHED`: Versión formalmente aprobada y publicada.
     * `DEMO_CONTINGENCY`: Base de datos operativa pero sin protocolo publicado activo.
     * `HARD_STATIC_FALLBACK`: Falla catastrófica de infraestructura o base de datos.

2. **Servicio y Controlador API NestJS (`apps/api/src/crisis/`):**
   - **`CrisisProtocolService.getStudentGuidance`:**
     * Consulta el protocolo publicado activo con sus contactos ordenados por prioridad y recursos seguros.
     * Envuelto en bloque resiliente: ante cualquier excepción de base de datos o infraestructura, captura el error y responde incondicionalmente con `STATIC_HARD_FALLBACK_CRISIS_GUIDANCE` (RNF-DISP-01/CA-01).
     * Emite evento de auditoría `CRISIS_GUIDANCE_CONSULTED` a `AuditService` de forma no bloqueante.
   - **`CrisisProtocolController.getStudentGuidance` (`GET /crisis/guidance`):**
     * Endpoint protegido con sesión activa de estudiante (no `@Public()`), respondiendo `401 Unauthorized` si no existe cookie de sesión válida.
     * Responde `200 OK` con la guía consolidada, contactos oficiales y recursos seguros de retorno.

---

## 3. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas** | **742** | Monorepo base acumulado hasta CM-CRI-002 (+12 skipped) |
| **Pruebas nuevas** | **11** | 4 en contracts (`crisis.spec.ts`), 7 en integración API (`crisis-guidance.api.spec.ts`) |
| **Total acumulado** | **753** | 179 en `@campusmente/contracts` + 574 en `@campusmente/api` (+12 skipped en API = 765 total) |
| **Resultado** | **100% PASS** | 0 fallos, 0 errores, suites focalizadas en 1.54s y 6.75s |

---

## 4. Archivos Creados / Modificados

- `packages/contracts/src/crisis.ts`: Añadido `SafeReturnResource`, `CANONICAL_SAFE_RETURN_RESOURCES`, `CrisisGuidanceFallbackMode`, `STATIC_HARD_FALLBACK_CRISIS_GUIDANCE` y actualización de `ActiveCrisisGuidanceResponse`.
- `packages/contracts/src/crisis.spec.ts`: 4 casos de prueba para fallback fijo, despatologización y recursos seguros.
- `apps/api/src/crisis/crisis-protocol.service.ts`: Actualización de `getActiveProtocol` con `safeResources` y `fallbackMode`, e implementación de `getStudentGuidance` con captura de excepciones hacia `STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`.
- `apps/api/src/crisis/crisis-protocol.controller.ts`: Endpoint `@Get("guidance")` con autenticación obligatoria.
- `apps/api/test/crisis-guidance.api.spec.ts`: 7 pruebas de integración API cubriendo 401 sin sesión, 200 OK con sesión, despatologización, números oficiales, recursos seguros, falla catastrófica de base de datos y auditoría.
- `docs/evidencias/cri-003-urgent-guidance-fixed-fallback.md`: Este documento de evidencia.

---

## 5. Risk Assessment

`Risk: none` — La implementación del endpoint `GET /crisis/guidance` y el fallback estático incondicional amplía la disponibilidad de seguridad del sistema y no modifica contratos preexistentes ni esquemas destructivos.
