# Evidencia de Tarea CM-QAL-003: Verificación de Conexión Lenta, Reintentos y Resiliencia

## 1. Información General y Trazabilidad
- **Tarea:** `CM-QAL-003` — Verificar conexión lenta y reintentos
- **Bloque:** F9 — Verificación Integrada de Calidad
- **Especificación (Spec S3):** *"Borrador/checklist/ficha no pierden confirmado; QR/envío no duplicados; error no expone stack (CM-QAL-003)."*
- **Requisitos Verificados:**
  - `RNF-PERF-08/CA-01`: La interfaz mantiene formularios estables ante conectividad lenta y no pierde respuestas confirmadas sin informar al usuario.
  - `RNF-USE-06/CA-01`: El sistema comunica cargas, éxito, errores, guardado, expiración QR, bloqueo LLM y estado de crisis con mensajes visibles y comprensibles.
  - `RNF-USE-07/CA-01`: La interfaz y los contratos previenen acciones irreversibles o sensibles accidentales mediante confirmaciones, vistas previas y controles anti-duplicación.

---

## 2. Mecanismos de Resiliencia Verificados

### 2.1 Preservación de Confirmado ante Conexión Lenta y Fallos Parciales
- **Comportamiento en Lotes:** Al procesar confirmaciones múltiples (por ejemplo, consentimientos o fichas de preparación), cada ítem confirmado se actualiza de manera incremental en el estado local de la UI. Si la conexión se interrumpe en un ítem subsiguiente (p. ej., error 504 Gateway Timeout o interrupción de red), el ítem previo permanece en estado "Consentimiento vigente aceptado" y la casilla queda deshabilitada.
- **Protección de Evaluaciones:** Conforme a la regla `canDiscardAssessment`, una evaluación confirmada o completada (`COMPLETED`) jamás puede ser descartada o borrada por el cliente; únicamente los borradores preliminares (`DRAFT`) admiten descarte.

### 2.2 Prevención de Acciones y Pases Duplicados (Anti-Doble Clic e Idempotencia)
- **Frontend Anti-Doble Clic:** Los formularios (`LoginPage`, `ConsentPage`, `PrivacyManagementPage`) adquieren de inmediato el estado `isLoading = true` o `isSubmitting = true`. El botón se deshabilita (`disabled = true`) y muestra el indicador visual de ocupación (`"Ingresando..."` o `"Guardando consentimientos..."`). Cualquier pulsación concurrente en ráfaga es descartada de forma no destructiva sin emitir solicitudes de red duplicadas.
- **Backend Transaccional e Idempotencia QR:** En `QrPassService.issuePassFromPreview`, la emisión del pase se realiza dentro de una transacción atómica `prisma.$transaction`. La previsualización se marca con `consumedAt = now`. Si un reintento de red o doble envío alcanza el backend con el mismo identificador de previsualización, la operación es rechazada con `409 ConflictException (PREVIEW_ALREADY_CONSUMED)`, garantizando que jamás se generen pases QR duplicados.

### 2.3 Supresión Absoluta de Stack Traces y Fugas Internas
- **Filtro Global de Excepciones (`GlobalExceptionFilter`):** Las respuestas de error hacia el cliente son normalizadas bajo el esquema canónico `ApiErrorPayload`. Los errores de base de datos (Prisma P2002/P2025), caídas de red y fallos 500 son redactados a mensajes humanos genéricos sin incluir campos `stack`, sentencias SQL ni nombres de tablas.
- **Protección en la Interfaz de Usuario:** Cuando ocurre un fallo en el cliente (`TypeError: Failed to fetch` o `ApiError`), el componente despliega el mensaje comprensible dentro de un contenedor accesible con `role="alert"`. Se verificó mediante inspección del DOM completo que ninguna traza de Node.js (`at PostgresDriver`, `task_queues`, `apps/api/src`, `node_modules`) es expuesta al estudiante.

---

## 3. Artefactos y Suites de Prueba

- **Suite Enfocada de Resiliencia:** [`apps/web/src/app/resilience-network.spec.tsx`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web/src/app/resilience-network.spec.tsx) (5 pruebas que validan preservación de confirmados, anti-doble clic y cero stack traces).
- **Filtro Global y Contratos:** [`apps/api/src/common/filters/global-exception.filter.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/common/filters/global-exception.filter.ts) y [`packages/contracts/src/assessment.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/assessment.ts).

---

## 4. Métricas de Pruebas Observadas
- **Suite Enfocada (`resilience-network.spec.tsx`):**
  - **Total:** 5
  - **Pasadas:** 5 (100%)
  - **Fallidas:** 0
  - **Duración:** 705 ms (tests) / 5.82 s (runner total)
- **Suite Completa Frontend (`apps/web`):**
  - **Archivos:** 13 passed (13)
  - **Pruebas:** 125 passed (125)
  - **Fallidas:** 0
  - **Duración:** 20.66 s

---

## 5. Declaración de Riesgo
`Risk: none`
No se modificaron contratos ni APIs públicas. Se agregaron pruebas de resiliencia y verificación de estabilidad de red y manejo de errores seguros.
