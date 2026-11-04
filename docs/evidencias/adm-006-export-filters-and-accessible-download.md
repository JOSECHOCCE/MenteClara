# Evidencia de Tarea CM-ADM-006: Verificación de Descarga Real, Filtros y Preservación de Grupos Suprimidos

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-006` — Construir exportación y filtros de métricas
- **Bloque:** F8 — Administración y Métricas
- **Especificación (Spec S6):** "Descarga real CSV verificable; filtros fuera de catálogo rechazados; grupos suprimidos se conservan (CM-ADM-006)."
- **Requisitos Cubiertos:**
  - `RF-ADMIN-05/CA-01`: La exportación excluye identificadores personales y textos libres.
  - `RF-ADMIN-05/CA-02`: El sistema registra la exportación en auditoría append-only.
  - `RNF-PRI-07/CA-01`: Cero nombres, correos o respuestas individuales en archivos generados.
  - `RNF-PRI-07/CA-02`: Los grupos pequeños se agrupan, ocultan o se señalan como no disponibles según umbral configurable.
  - `HU-ADMIN-06/CA-01`: Administrador solicita exportación CSV filtrada; contiene únicamente datos agregados permitidos y genera registro de auditoría.

---

## 2. Componentes Implementados

### 2.1 Validación Estricta de Filtros de Catálogo (`packages/contracts/src/administration.ts`)
1. **Lista Blanca Cerrada de Filtros (`ALLOWED_METRIC_QUERY_KEYS`):**
   - Parámetros autorizados: `startDate`, `endDate`, `module`, `facultyCode`, `campus`, `format`.
   - **Regla S6 (Filtros fuera de catálogo rechazados):** Cualquier parámetro adicional o ajeno (ej. `diagnosticCategory`, `studentId`, `extraParam`) es rechazado de inmediato con error descriptivo: `Filtro fuera de catálogo no permitido: '<key>' (S6)`.
2. **Validación de Dominios Cerrados:**
   - `module`: Validado estrictamente contra `MetricModuleCode`. Módulos fuera de catálogo son rechazados (`Módulo fuera de catálogo: '<val>' (S6)`).
   - `facultyCode` y `campus`: Validados como strings no vacíos bajo regex estricto `/^[A-Za-z0-9_-]{2,60}$/`.
   - `format`: Validado exclusivamente para `csv` o `json`.

### 2.2 Descarga Real CSV y Mensaje si no hay Datos (`packages/contracts/src/administration.ts`)
1. **Mensaje Accesible ante Ausencia de Registros:**
   - Si para el período o combinación de filtros no existen eventos registrados (`uniqueUsersCount === 0` o todos los totales en 0), el archivo CSV incluye en el encabezado:
     `# Mensaje: Sin registros operativos para el período o filtros seleccionados.`
   - Las secciones demográficas y de módulos reportan: `Sin datos en el período o filtro,N/D,NO,`.
   - Se conservan el período consultado, los ceros operativos y el descargo legal de la Ley N° 30947.
2. **Preservación Estricta de Grupos Suprimidos (Regla S6):**
   - Cuando se filtra por una facultad o sede con menos de 10 usuarios distintos, la población total bajo el filtro se suprime en la raíz (`isSuppressed: true`, `displayUsersCount: "< 10"`).
   - La fila correspondiente en el CSV mantiene de forma garantizada:
     `FAC_ARQUITECTURA,< 10,SI,PRIMARY_SMALL_GROUP`
   - Jamás se expone el conteo exacto ni se convierte en `0` o `"0"`.

### 2.3 Endpoints y Verificación Backend (`apps/api/src/administration/`)
1. **Rutas Accesibles de Descarga:**
   - `GET /administration/metrics/export.csv` y `GET /administration/metrics/export`
   - `GET /admin/metrics/export.csv` y `GET /admin/metrics/export`
   - Cabeceras RFC:
     - `Content-Type: text/csv; charset=utf-8`
     - `Cache-Control: no-store, no-cache, must-revalidate`
     - `Content-Disposition: attachment; filename="metricas_agregadas_<start>_a_<end>.csv"`
2. **Control de Acceso y Auditoría:**
   - Restricción exclusiva al rol `ADMIN` mediante `@Roles(UserRole.ADMIN)`.
   - Registro auditable obligatorio en `AuditService` (`EXPORT_AGGREGATED_METRICS_CSV`) con resultado `SUCCESS` y metadatos no clínicos.

---

## 3. Pruebas y Verificación

### 3.1 Pruebas en Contratos (`packages/contracts/src/administration.spec.ts`)
- **Suite:** `11. Tarea CM-ADM-006: Filtros fuera de catálogo rechazados y preservación de grupos suprimidos en descarga (Spec S6)`
  - *Filtros fuera de catálogo:* rechaza `diagnosticCategory`, `studentId`, `extraParam`.
  - *Módulos no autorizados:* rechaza `PSYCHOLOGICAL_EVALUATIONS_UNAUTHORIZED`.
  - *Caracteres peligrosos / inyecciones:* rechaza `facultyCode: "!!!DROP TABLE"` y `campus: "???<script>"`.
  - *Filtros válidos:* acepta combinaciones legítimas con `format: "csv"`.
  - *Mensaje si no hay registros:* verifica presencia de `# Mensaje: Sin registros operativos para el período o filtros seleccionados.` y preservación de período y descargo Ley N° 30947.
  - *Preservación de grupos suprimidos:* verifica que cohortes pequeñas conserven `< 10` y `PROTEGIDO_RESIDUAL`.
- **Resultado:** 42 pruebas pasando al 100%.

### 3.2 Pruebas en Backend API (`apps/api/src/administration/`)
- **Controlador (`metrics.controller.spec.ts`):**
  - Verifica rechazo cuando el servicio detecta filtros fuera de catálogo.
  - Verifica alias de descarga `GET /admin/metrics/export` con cabeceras `no-store` y `Content-Disposition`.
  - 7 pruebas pasando al 100%.
- **Servicio (`metrics.service.spec.ts`):**
  - Verifica rechazo con `BadRequestException` ante parámetros desconocidos, módulos fuera de catálogo o facultades inválidas.
  - Verifica generación de descarga real verificable con mensaje explícito ante ausencia de datos en el filtro.
  - Verifica conservación estricta de grupos suprimidos (`< 10`) y registro auditable con `isSuppressed: true`.
  - 26 pruebas pasando al 100%.

---

## 4. Métricas de Ejecución
- **Total de pruebas en bloque de administración:** 75 pruebas.
- **Pruebas aprobadas:** 75 (100%).
- **Pruebas fallidas:** 0.
- **Tiempo de ejecución enfocado:** ~13.2s total (contracts: ~2.9s, api: ~10.3s).
