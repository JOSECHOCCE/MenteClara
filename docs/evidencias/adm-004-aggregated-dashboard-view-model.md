# Evidencia de Tarea CM-ADM-004: Dashboard Agregado y Modelo de Vista Seguro

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-004` — Construir dashboard agregado
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S4):** "UI reproduce payload agregado; grupos ocultos no se vuelven cero; admin no obtiene detalle individual (CM-ADM-004)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-03/CA-01`: Los indicadores muestran únicamente agregados, sin detalle individual ni reidentificación.
  - `RF-ADMIN-03/CA-02`: Selección y visualización del período de consulta.
  - `RF-ADMIN-03/CA-03`: Declaración explícita de no equivalencia a diagnóstico poblacional (Ley N° 30947).
  - `RNF-PRI-07/CA-01`: Los paneles no muestran nombres ni respuestas individuales.
  - `RNF-PRI-07/CA-02`: Los grupos pequeños se mantienen ocultos y no se convierten en cero.
  - `HU-ADMIN-03/CA-01`: Visualizar métricas agregadas por período para administración.
  - `HU-ADMIN-03/CA-02`: Protección de identidad: no recibe nombres, correos, textos libres ni respuestas individuales.

---

## 2. Componentes Implementados

### 2.1 Modelo de Vista Seguro (`packages/contracts/src/administration.ts`)
1. **Contrato `DashboardMetricsViewModel`:**
   - Periodo de consulta con fechas ISO y etiqueta formateada para presentación (`startDate`, `endDate`, `label`).
   - Cláusulas legales y de privacidad (`legalDisclaimer` citando la Ley N° 30947 y `kAnonymityNotice` citando la Ley N° 29733 y DOC-22 §8).
   - Tarjetas de agregados clave (`cards`):
     - `totalUsers`: usuarios únicos k-anónimos o suprimidos.
     - `assessmentsStarted`, `assessmentsCompleted`: uso de evaluaciones.
     - `simulatorSessions`: sesiones del simulador de consulta.
     - `resourcesConsulted`: lecturas de biblioteca psicoeducativa.
     - `qrPassesGenerated`, `qrPassesConsulted`, `qrPassesAttended`: pases QR de acompañamiento.
     - `copilotInteractions`: interacciones operativas con el asistente orientador.
   - Observabilidad de módulos (`modulesObservability`):
     - Lista cerrada de módulos del sistema con sus etiquetas legibles, total de eventos, errores acumulados y latencia promedio observada (`avgLatencyMs`).
   - Desgloses demográficos (`demographics`):
     - Facultades (`faculties`) y sedes (`campuses`) con sus estados de supresión y razones de supresión.
2. **Transformación Segura `buildDashboardMetricsViewModel`:**
   - Mapea el resumen agregado `MetricAggregatedSummaryDto` al view-model listo para renderizado.
   - **Garantía Estricta de la Regla S4:** Grupos ocultos NO se convierten en cero:
     - Todo grupo suprimido primariamente preserva `displayValue: "< 10"`.
     - Todo grupo suprimido por protección residual preserva `displayValue: "PROTEGIDO_RESIDUAL"`.
     - Bajo ninguna circunstancia un grupo oculto se transforma en `0` o `"0"`, evitando falsear la presencia estudiantil institucional.
3. **Guarda de Exclusión Individual `assertDashboardExcludesIndividualDetail`:**
   - Inspecciona recursivamente el view-model antes de retornarlo.
   - Rechaza terminantemente cualquier propiedad prohibida (nombres, correos, `studentId`, `phq9Score`, diagnósticos, notas clínicas, textos libres).

### 2.2 Integración en Backend API (`apps/api/src/administration/`)
1. **Método en Servicio (`MetricsService.getDashboardViewModel`):**
   - Obtiene el resumen agregado k-anónimo llamando a `getAggregatedSummary`.
   - Aplica la transformación pura `buildDashboardMetricsViewModel`.
2. **Endpoint Seguro en Controlador (`MetricsController.getDashboard`):**
   - Expone la ruta `@Get("dashboard")` bajo el prefijo `administration/metrics`.
   - Restringido estrictamente a administradores mediante el guard `@Roles(UserRole.ADMIN)`.

---

## 3. Pruebas y Verificación

### 3.1 Pruebas en Contratos (`packages/contracts/src/administration.spec.ts`)
- **Suite:** `9. Tarea CM-ADM-004: Dashboard agregado, garantía de grupos ocultos no-cero y exclusión de detalle individual (Spec S4)`
  - *UI reproduce payload agregado:* verifica tarjetas de métricas, módulos de observabilidad y cláusula legal.
  - *Grupos ocultos no se vuelven cero:* valida que los grupos suprimidos primarios y residuales mantengan `displayValue !== 0` y `displayValue !== "0"`.
  - *Admin no obtiene detalle individual:* verifica que el validador rechace intrusiones de PII (`studentId`, `email`) y contenido clínico (`phq9Score`, `clinicalDiagnosis`).
- **Resultado:** 32 pruebas pasando al 100%.

### 3.2 Pruebas en Backend API (`apps/api/src/administration/`)
- **Controlador (`metrics.controller.spec.ts`):**
  - Verifica delegación al servicio en `@Get("dashboard")` y retorno estructurado del modelo de vista.
  - 4 pruebas pasando al 100%.
- **Servicio (`metrics.service.spec.ts`):**
  - Verifica generación fiel del view-model a partir de eventos reales registrados en base de datos.
  - Verifica que facultades suprimidas en el dashboard mantengan `< 10` y `PROTEGIDO_RESIDUAL` sin volverse cero.
  - Verifica que `assertDashboardExcludesIndividualDetail` pase y que no exista detalle individual en la serialización JSON.
  - 21 pruebas pasando al 100%.

---

## 4. Métricas de Ejecución
- **Total de pruebas en bloque de administración:** 57 pruebas.
- **Pruebas aprobadas:** 57 (100%).
- **Pruebas fallidas:** 0.
- **Tiempo de ejecución enfocado:** ~9.5s total (contracts: ~2.5s, api: ~7.0s).
