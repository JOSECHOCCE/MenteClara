# Reporte de Resiliencia, Tolerancia a Fallos Parciales y Mantenimiento Controlado

**Módulo:** Bloque F9 — Verificación Integrada de Calidad  
**Tarea:** CM-QAL-008  
**Especificación:** S8 (*"Flujos centrales continúan en caída parcial; DB ausente estado claro sin inventar contacto; mantenimiento no se confunde con cierre clínico"*)  
**Requisitos Trazables:** RNF-DISP-01, RNF-DISP-02, RNF-DISP-03, RNF-DISP-04, RNF-DISP-07, RNF-RES-03, RNF-RES-04, RNF-RES-05, RNF-RES-06, RNF-RES-07, HU-QA-06 (CA-01, CA-02).  
**Fecha:** 2026-11-04  
**Entorno de Ejecución:** Monorepo CampusMente v2 (Node.js v20+, TypeScript 5, NestJS 10, Vitest)

---

## 1. Resumen Ejecutivo

Este informe consolida las evidencias técnicas y las garantías arquitectónicas implementadas para asegurar la alta disponibilidad, la degradación elegante y el mantenimiento controlado de la plataforma **CampusMente**, certificando que los incidentes de infraestructura o la indisponibilidad de proveedores externos de inteligencia artificial (Google Gemini) jamás comprometen la seguridad clínica ni la integridad operativa de los estudiantes y profesionales universitarios.

---

## 2. Cobertura por Área Crítica

### A. Autonomía de Flujos Centrales ante Caída Parcial de IA (RNF-DISP-01, RNF-DISP-02, HU-QA-06/CA-01)
1. **Detección Determinista de Crisis (RF-CRISIS-01, RNF-DISP-01):**
   - La detección de señales críticas (tanto léxica libre como estructurada en el ítem 9 del PHQ-9) opera **100% en local sin consultar a modelos generativos**.
   - Si Gemini experimenta una caída total (`PROVIDER_CONNECTION_REFUSED_OR_TIMEOUT`), la detección textual y estructurada se ejecuta en tiempo menor a 5 ms, interceptando y bloqueando la llamada al modelo.
2. **Cómputo Psicométrico Local (PHQ-9 y GAD-7 / RNF-DISP-02):**
   - El cálculo de respuestas, suma de ítems, severidad y advertencias psicométricas opera de forma determinista y reproducible en el paquete `@campusmente/contracts`, libre de dependencias de red o inferencias de IA.
3. **Pases QR y Ficha de Preparación Presencial (RNF-DISP-02):**
   - La emisión, firma y verificación de pases QR mediante tokens criptográficos opacos y cifrado autenticado `AES-256-GCM` operan con autonomía completa en el backend y frontend.
4. **Degradación Elegante del Copiloto (RNF-DISP-03, HU-QA-06/CA-02):**
   - Ante fallas de cuota (HTTP 429), timeouts (HTTP 504 / AbortError) o indisponibilidad (HTTP 500/503) del proveedor generativo, el copiloto conmuta automáticamente a modo `FALLBACK`.
   - Ofrece al usuario alternativas manuales directas: exploración de biblioteca psicoeducativa (`OPEN_CAMPUS_RESOURCES`), contacto presencial con bienestar (`CONSULT_PROFESSIONAL`) y checklist guiada (`PREPARE_VISIT_CHECKLIST`).
   - Cero filtración de endpoints upstream, credenciales API, tokens o trazas técnicas de error.

---

### B. Base de Datos Ausente / Inalcanzable (RNF-DISP-04, RNF-RES-03, RNF-RES-04)
1. **Sondas de Salud Desacopladas (`/health/live` y `/health/ready`):**
   - `/health/live` (Liveness probe): Responde `200 OK` con uptime para evitar reinicios en cascada del contenedor si la base de datos atraviesa un hipo de conectividad transitorio.
   - `/health/ready` (Readiness probe): Si PostgreSQL es inalcanzable (`PrismaClientInitializationError`), reporta de manera honesta `503 Service Unavailable` con `database: "disconnected"` y `checks.database: "disconnected"`.
2. **Protocolo Estático de Contingencia de Crisis (`STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`):**
   - Ante la falla catastrófica de conectividad a base de datos, el servicio de crisis activa de forma incondicional el protocolo inmutable fijado en contratos de dominio.
   - **Regla S8 (Cero Números Inventados):** No inventa números de teléfono ni genera cadenas aleatorias. Presenta exclusivamente canales oficiales y verídicos del Estado Peruano:
     - Línea 113 opción 5 MINSA (Salud Mental, 24 horas, gratuito).
     - Servicio de Psicología — Bienestar Universitario UNSCH (Anexo 124).
     - SAMU 106 (Urgencias médicas y rescate).
     - Policía Nacional del Perú 105.
3. **Filtro Global de Excepciones (`GlobalExceptionFilter`):**
   - Intercepta excepciones de infraestructura de persistencia, traduciéndolas a código HTTP 503 `ApiErrorCode.SERVICE_UNAVAILABLE`.
   - Redacta de forma estricta credenciales de conexión (`postgresql://...`), contraseñas en URLs, consultas SQL y trazas de ejecución en la respuesta al cliente.

---

### C. Mantenimiento Controlado vs Cierre Clínico (RNF-DISP-07, RNF-RES-05, RNF-RES-06, RNF-RES-07)
1. **Guardia de Mantenimiento (`MaintenanceGuard`):**
   - Activable mediante variable de entorno `MAINTENANCE_MODE=true` o configuración operativa `system.maintenance_mode`.
   - Intercepta peticiones del cliente respondiendo `503 Service Unavailable` con código canónico `ApiErrorCode.MAINTENANCE_MODE`.
2. **Distinción Clínica Obligatoria (Regla S8):**
   - **Garantía Ética Fundamental:** El payload y la interfaz gráfica (`MaintenanceNotice` en `@campusmente/ui`) incluyen la leyenda inmutable:
     > *"El sistema se encuentra en mantenimiento técnico de infraestructura programado. Tu proceso de atención, derivación o apoyo psicológico NO ha sido cerrado, cancelado ni dado de alta por esta interrupción técnica."*
   - Asegura que ningún estudiante interprete una indisponibilidad técnica del software como un alta médica o abandono de su proceso terapéutico.
3. **Inmutabilidad de Registros Clínicos (RNF-RES-07):**
   - La entrada en modo mantenimiento no altera tablas clínicas, no cancela citas y no transiciona evaluaciones a estados cerrados (`CLOSED` o `ARCHIVED`).
4. **Exenciones y Bypass Operativo:**
   - Sondas `/health/live` y `/health/ready` permanecen operativas para balanceadores de carga y orquestadores Kubernetes/Docker.
   - Controladores con decorador `@MaintenanceExempt()` operan normalmente.
   - Administradores autenticados con rol `ADMIN` pueden acceder a `/admin/settings` para deshabilitar el mantenimiento y restablecer la plataforma.

---

## 3. Matriz de Resultados de Verificación

| Control / Criterio | Requisito | Resultado Observado | Veredicto |
|---|---|---|---|
| Detección de crisis sin IA | RNF-DISP-01 | Detección léxica y PHQ-9 ítem 9 operan 100% deterministas en <1ms | **PASS** |
| Scoring PHQ-9 y GAD-7 sin IA | RNF-DISP-02 | Evaluaciones psicométricas calculadas localmente sin dependencias | **PASS** |
| Criptografía QR sin IA | RNF-DISP-02 | AES-256-GCM y tokens opacos funcionales en local | **PASS** |
| Degradación elegante de Copiloto | RNF-DISP-03 | Conmuta a FALLBACK ante 429/timeout/500 con alternativas manuales | **PASS** |
| Recursos seguros RAG | RNF-DISP-03 | Entrega recursos institucionales aprobados ante falta de contexto | **PASS** |
| Reporte de salud ante DB caída | RNF-RES-03 | `/health/ready` responde 503 con `database: "disconnected"` honesto | **PASS** |
| Contingencia estática de crisis | RNF-RES-04 | Entrega canales oficiales del MINSA y UNSCH sin inventar números | **PASS** |
| Sanitización de errores de BD | RNF-DISP-04 | Cero filtración de credenciales postgres, SQL o stack traces | **PASS** |
| Bloqueo 503 en Mantenimiento | RNF-DISP-07 | Peticiones interceptadas con código `MAINTENANCE_MODE` | **PASS** |
| Aviso clínico de No Cierre | RNF-RES-05 | Aclaración explícita de no-cierre incluida en payload y UI | **PASS** |
| Preservación de Línea 113 en mant. | RNF-RES-06 | Canales de emergencia 24/7 accesibles estáticamente en mantenimiento | **PASS** |
| Exención de sondas y Admin | RNF-RES-07 | Sondas de salud y ruta de settings accesibles por Admin | **PASS** |

---

## 4. Veredicto Final

**CONFORME — 100% de los criterios cumplidos.**  
La arquitectura de CampusMente v2 satisface holísticamente la especificación S8 y todos los requisitos no funcionales de resiliencia, disponibilidad y mantenimiento controlado.

