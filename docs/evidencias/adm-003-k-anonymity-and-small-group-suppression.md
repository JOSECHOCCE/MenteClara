# Evidencia de Tarea CM-ADM-003: Privacidad K-Anónima y Supresión de Grupos Pequeños

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-003` — Agregar y suprimir grupos pequeños
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S3):** "Grupos9/10 y totales residuales probados; no inferir un usuario mediante filtros; sin diagnóstico poblacional (CM-ADM-003)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-03/CA-01`: Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante.
  - `RF-ADMIN-03/CA-02`: El período de consulta se puede seleccionar.
  - `RF-ADMIN-03/CA-03`: Las métricas señalan que no equivalen a diagnóstico poblacional (Ley N° 30947).
  - `RNF-PRI-07/CA-01`: Los paneles no muestran nombres ni respuestas individuales.
  - `RNF-PRI-07/CA-02`: Los grupos pequeños se agrupan, ocultan o se señalan como no disponibles según umbral configurable.
  - `HU-ADMIN-03/CA-01`: Visualizar métricas por período para administración.
  - `HU-ADMIN-03/CA-02`: Protección de identidad: no recibe nombres, correos, textos libres ni respuestas individuales.

---

## 2. Componentes Implementados

### 2.1 Contratos de Privacidad K-Anónima (`packages/contracts/src/administration.ts`)
1. **Umbral Demo de 10 Usuarios Distintos (`K_ANONYMITY_THRESHOLD = 10`):**
   - Establecido conforme a `DOC-22 §8`.
   - Constantes de interfaz: `SUPPRESSED_DISPLAY_LABEL = "< 10"`, `RESIDUAL_PROTECTION_LABEL = "PROTEGIDO_RESIDUAL"`.
2. **Algoritmo de Supresión Primaria y Secundaria (`applyKAnonymitySuppression`):**
   - **Supresión Primaria:** Cualquier grupo o facultad con menos de 10 usuarios distintos (evaluado contra el umbral) queda enmascarado (`suppressed: true`, `uniqueUsersCount: null`, `displayValue: "< 10"`, `suppressionReason: "PRIMARY_SMALL_GROUP"`).
   - **Supresión Secundaria (Residual):** Para mitigar el vector de ataque por deducción matemática donde un atacante resta $Total - \sum Visibles$ para obtener el conteo exacto del grupo pequeño, el algoritmo suprime complementariamente el grupo visible más pequeño (`suppressionReason: "RESIDUAL_DIFFERENCE_PROTECTION"`).
3. **No Inferencia Mediante Filtros Estrechos (`computeSafePopulationDisplay`):**
   - Si la combinación de filtros de consulta (ej. facultad + sede + rango de fechas) da como resultado una población total $< 10$ usuarios, el total general se suprime a nivel de raíz (`isSuppressed: true`, `displayUsersCount: "< 10"`, `uniqueUsersCount: null`) y todos los subgrupos se enmascaran.
4. **Mismo Algoritmo Canónico para UI y Exportación:**
   - La estructura `MetricGroupEntryDto` provee los campos `suppressed: boolean`, `displayValue: string | number` y `suppressionReason` para que tanto el panel visual como la exportación CSV apliquen exactamente las mismas reglas matemáticas.

### 2.2 Agregación en el Backend (`apps/api/src/administration/metrics.service.ts`)
- `MetricsService.getAggregatedSummary`:
  - Acumula eventos y usuarios únicos salted (`actorHash`) por `facultyCode` y por `campus`.
  - Calcula el total general de usuarios distintos de la consulta.
  - Aplica `applyKAnonymitySuppression` a `byFaculty` y `byCampus`.
  - Evalúa la seguridad de la población total mediante `computeSafePopulationDisplay`.
  - Inyecta la cláusula legal de la Ley N° 30947 (`NON_CLINICAL_POPULATION_DISCLAIMER`).

---

## 3. Pruebas y Verificación

### 3.1 Contratos (`packages/contracts/src/administration.spec.ts`)
- **Total:** 29 pruebas unitarias pasando al 100%.
- Casos de Spec S3 probados:
  - Prueba de límite estricto: grupo con 9 usuarios es suprimido primariamente (`< 10`).
  - Prueba de límite estricto: grupo con 10 usuarios se muestra visible (conteo 10).
  - Prueba contra ataque por inferencia: grupo A (50), grupo B (15), grupo C (5). Grupo C se suprime primariamente y grupo B se suprime secundariamente (`RESIDUAL_DIFFERENCE_PROTECTION`).
  - Prueba de filtro estrecho: población total con 6 usuarios suprime el total y todos los desgloses.
  - Validación de esquema DTO con `isSuppressed` y disclaimer de la Ley N° 30947.

### 3.2 Backend API (`apps/api/src/administration/`)
- **Total:** 21 pruebas unitarias pasando al 100%.
  - `metrics.service.spec.ts` (18 pruebas):
    - Supresión global cuando la consulta produce menos de 10 usuarios distintos.
    - Visibilidad y supresión de grupos 9 vs 10 con protección residual en facultades.
    - Mantenimiento de múltiples grupos visibles cuando no hay riesgo residual.
    - Validación de fechas y errores por módulo.
  - `metrics.controller.spec.ts` (3 pruebas):
    - Exposición de endpoints y delegación de contexto de usuario.

---

## 4. Métricas de Ejecución
- **Total de pruebas ejecutadas:** 50
- **Pruebas pasadas:** 50
- **Pruebas fallidas:** 0
- **Duración acumulada de pruebas:** ~160ms de ejecución de pruebas (~2.8s contracts, ~7.0s api)

---

## 5. Veredicto y Conclusión
- **Estado de Tarea:** **COMPLETADO (100%)**
- **Cumplimiento de Spec S3:** **100% CUMPLIDO**.
- **K-Anonimato:** Umbral estricto de 10 usuarios distintos verificado en 9 vs 10.
- **Protección Residual:** Ataques por resta entre totales y desgloses mitigados mediante supresión secundaria.
- **Filtros Estrechos:** Poblaciones $< 10$ no permiten inferir usuarios individuales.
- **Ley N° 30947:** Descargo legal presente en toda respuesta agregada.
