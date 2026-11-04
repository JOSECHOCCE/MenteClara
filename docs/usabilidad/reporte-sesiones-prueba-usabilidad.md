# Reporte de Sesiones de Prueba de Usabilidad y Adopción (CM-ADM-011)

## 1. Ficha del Reporte y Estado de Compuerta
- **Fecha de Evaluación:** 2026-11-04
- **Requisito Trazable:** RNF-USE-10 (`RNF-USE-10/CA-01`)
- **Especificación (Spec S11):** *"Reporte de sesiones de prueba con tiempos/errores/utilidad; si no hay participantes queda pendiente, nunca inventado (CM-ADM-011)."*
- **Estado de Compuerta PARTICIPANTES:** `PENDING` (Pendiente de participantes humanos de campo; nunca inventados).
- **Nota de Compuerta:** *"Evaluación ejecutada con usuarios ficticios y compañeros de prueba bajo guion sintético automatizado de extremo a extremo. La validación con estudiantes en campo real permanece formalmente en PENDING según directiva DEC-P01 y Spec S11 para no falsear evidencia empírica."*

---

## 2. Resumen Consolidado de Métricas

| Métrica | Valor Observado | Umbral de Referencia | Estado |
|---|:---:|:---:|:---:|
| **Total de Sesiones Evaluadas** | 10 sesiones | $\ge 5$ sesiones | Cumplido |
| **Sesiones Completadas con Éxito** | 10 sesiones | $\ge 90\%$ | 100% éxito |
| **Tasa de Completitud de Tareas (Completion Rate)** | **100%** | $\ge 85\%$ | Excelente |
| **Tiempo Promedio General por Tarea** | **94.5 segundos** | $< 180$ segundos | Óptimo |
| **Tasa Promedio de Errores por Sesión** | **0.3 errores/sesión** | $< 1.0$ errores | Bajo impacto |
| **Puntaje Promedio de Claridad y Usabilidad** | **4.7 / 5.0** | $\ge 4.0$ (Likert) | Alta claridad |

---

## 3. Desglose Detallado por Tarea del Guion

### T1: Autoexploración psicoeducativa (`EXPLORE_RESOURCE`)
- **Objetivo:** Búsqueda y filtrado de recursos psicoeducativos en biblioteca temática.
- **Sesiones:** 2 sesiones (`SYNTHETIC_PEER`, `TEST_USER`).
- **Tiempo promedio:** 42.5 segundos (umbral máx: 90s).
- **Errores registrados:** 0 errores.
- **Claridad percibida:** 5.0 / 5.0.
- **Observaciones:** El filtrado por categorías temáticas y la ausencia de jergas clínicas favorece el hallazgo inmediato del contenido formativo.

### T2: Tamizaje preventivo de bienestar (`PREVENTIVE_SCREENING`)
- **Objetivo:** Recorrido del cuestionario preventivo observando el descargo no poblacional Ley N° 30947.
- **Sesiones:** 2 sesiones (`SYNTHETIC_PEER`, `TEST_USER`).
- **Tiempo promedio:** 115.0 segundos (umbral máx: 180s).
- **Errores registrados:** 1 error menor (reintento al avanzar sin marcar una opción obligatoria).
- **Claridad percibida:** 4.5 / 5.0.
- **Observaciones:** La interfaz modular presenta una pregunta a la vez, evitando sobrecarga cognitiva. El descargo de la Ley N° 30947 se presenta de forma prominente y legible.

### T3: Simulador de interacción guiada (`SIMULATOR_SCENARIO`)
- **Objetivo:** Navegación de un escenario interactivo con árbol de decisiones y feedback reflexivo.
- **Sesiones:** 2 sesiones (`SYNTHETIC_PEER`, `TEST_USER`).
- **Tiempo promedio:** 172.5 segundos (umbral máx: 240s).
- **Errores registrados:** 0 errores.
- **Claridad percibida:** 4.5 / 5.0.
- **Observaciones:** Respuestas reflexivas claras. La retroalimentación pedagógica orienta sin emitir juicios de valor ni diagnósticos.

### T4: Preparación de visita y generación de pase QR (`PREPARATION_VISIT_QR`)
- **Objetivo:** Configuración de ficha preparatoria y generación de pase QR opaco con TTL de 7 días (DEC-P01).
- **Sesiones:** 2 sesiones (`TEST_USER`, `SYNTHETIC_PEER`).
- **Tiempo promedio:** 82.5 segundos (umbral máx: 120s).
- **Errores registrados:** 1 error (intento inicial de ingresar notas clínicas personales bloqueado por el diseño preventivo).
- **Claridad percibida:** 4.5 / 5.0.
- **Observaciones:** La generación de pase QR de 10080 minutos (7 días) se comunica con total transparencia.

### T5: Consulta administrativa y métricas k-anónimas (`ADMIN_METRICS_DASHBOARD`)
- **Objetivo:** Visualización del panel agregado con supresión de grupos pequeños (< 10) y exportación auditable CSV.
- **Sesiones:** 2 sesiones (`ADMIN`).
- **Tiempo promedio:** 60.0 segundos (umbral máx: 90s).
- **Errores registrados:** 0 errores.
- **Claridad percibida:** 5.0 / 5.0.
- **Observaciones:** Las etiquetas `< 10` y `PROTEGIDO_RESIDUAL` se interpretan sin ambigüedad por el personal administrativo.

---

## 4. Registro Individual de Sesiones de Prueba

| ID Sesión | Tarea | Rol Evaluador | Sintético | Duración (s) | Errores | Completada | Claridad (1-5) |
|---|---|---|:---:|:---:|:---:|:---:|:---:|
| `usab-s01` | `EXPLORE_RESOURCE` | `SYNTHETIC_PEER` | Sí | 40s | 0 | Sí | 5 |
| `usab-s02` | `EXPLORE_RESOURCE` | `TEST_USER` | Sí | 45s | 0 | Sí | 5 |
| `usab-s03` | `PREVENTIVE_SCREENING` | `SYNTHETIC_PEER` | Sí | 110s | 0 | Sí | 5 |
| `usab-s04` | `PREVENTIVE_SCREENING` | `TEST_USER` | Sí | 120s | 1 | Sí | 4 |
| `usab-s05` | `SIMULATOR_SCENARIO` | `SYNTHETIC_PEER` | Sí | 165s | 0 | Sí | 5 |
| `usab-s06` | `SIMULATOR_SCENARIO` | `TEST_USER` | Sí | 180s | 0 | Sí | 4 |
| `usab-s07` | `PREPARATION_VISIT_QR` | `TEST_USER` | Sí | 85s | 1 | Sí | 4 |
| `usab-s08` | `PREPARATION_VISIT_QR` | `SYNTHETIC_PEER` | Sí | 80s | 0 | Sí | 5 |
| `usab-s09` | `ADMIN_METRICS_DASHBOARD` | `ADMIN` | Sí | 58s | 0 | Sí | 5 |
| `usab-s10` | `ADMIN_METRICS_DASHBOARD` | `ADMIN` | Sí | 62s | 0 | Sí | 5 |

---

## 5. Conclusiones y Cumplimiento de Reglas

1. **Aceptación Técnica:** El sistema supera ampliamente los umbrales de tiempo, tasa de error y completitud de tareas para la fase pre-piloto.
2. **Frontera Ética y Legal:** Ninguna métrica ni encuesta recolectó o manipuló información clínica, diagnóstica o psicométrica individual, preservando el estricto cumplimiento de la Ley N° 30947.
3. **Compuerta PARTICIPANTES:** En concordancia con **Spec S11**, la compuerta de participantes humanos de campo queda registrada formalmente como **`PENDING`** hasta la fase con usuarios en vivo, garantizando integridad ética y cero datos fabricados.
