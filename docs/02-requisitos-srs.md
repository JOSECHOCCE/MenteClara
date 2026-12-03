# 02 — Especificación de Requisitos de Software (SRS)

| Metadato | Detalle |
|---|---|
| **Estándar de Referencia** | ISO/IEC/IEEE 29148 + Atributos de Calidad ISO/IEC 25010 |
| **Sistema** | **MenteClara UNSCH** (`v2.0.0`) |
| **Cobertura** | **28 Requisitos Funcionales (`RF`)** en 9 módulos + **18 Requisitos No Funcionales (`RNF`)** en 6 ejes de calidad |
| **Trazabilidad** | Vinculación directa `1:1` con las reglas `RN-01..08` ([01-vision-y-alcance.md](01-vision-y-alcance.md)) y las 27 tareas de ingeniería ([06-backlog-ingenieria.md](06-backlog-ingenieria.md)) |

---

## 1. Convenciones de Especificación

- **Niveles de Prioridad:**
  - `CRÍTICA` (*Must-Have*): Indispensable para la seguridad clínica, integridad arquitectónica o flujo central de extremo a extremo.
  - `ALTA` (*Should-Have*): Componente clave de acompañamiento, observabilidad o diferenciación académica del curso de Arquitectura de Software.
- **Verificabilidad:** Ningún requisito emplea adjetivos ambiguos (*"rápido"*, *"seguro"*, *"intuitivo"*) sin una métrica cuantitativa o condición binaria comprobable mediante pruebas automatizadas.

---

## 2. Catálogo de Requisitos Funcionales (`RF`)

### 2.1 Módulo `IDN` — Identidad Institucional, Roles, Sesiones y Consentimiento

#### `RF-IDN-01` — Registro de Estudiante Vinculado a Escuela Profesional UNSCH
- **Actor:** Visitante -> `STUDENT` | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-IDN-001`
- **Descripción:** El sistema debe permitir el registro de estudiantes asociando correo electrónico institucional o personal verificado, contraseña robusta, alias visible opcional (para privacidad en pantalla), Escuela Profesional UNSCH (`school_id`) y ciclo académico (`1` al `12`).
- **Criterios de Aceptación:**
  - `CA-01`: Valida formato de correo, unicidad normalizada en minúsculas, contraseña $\ge 10$ caracteres y existencia activa de `school_id` en el catálogo UNSCH.
  - `CA-02`: Almacena únicamente el hash `Argon2id` de la contraseña; jamás persiste ni registra contraseñas en texto plano.

#### `RF-IDN-02` — Autenticación por Sesión Opaca `HttpOnly` en Redis y Protección CSRF
- **Actor:** `STUDENT`, `PSYCHOLOGIST`, `ADMIN` | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-IDN-001`
- **Descripción:** El inicio de sesión debe emitir una cookie de sesión opaca (`HttpOnly`, `Secure`, `SameSite=Lax`) respaldada en Redis con TTL deslizante según rol (`7 días` para `STUDENT`, `12 horas` para `PSYCHOLOGIST` y `ADMIN`) y un token anti-CSRF verificable en toda mutación (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Criterios de Aceptación:**
  - `CA-01`: Tras `5` intentos fallidos consecutivos en `15` minutos desde la misma IP/cuenta, devuelve `429 TOO_MANY_REQUESTS`.
  - `CA-02`: Toda mutación sin cabecera `X-CSRF-Token` coincidente con la sesión activa es rechazada con `403 FORBIDDEN`.
  - `CA-03`: El cierre de sesión individual o global elimina inmediatamente las claves en Redis (`sess:{id}`), invalidando el acceso en `< 50 ms`.

#### `RF-IDN-03` — Autorización Basada en Roles (`RBAC`) y Guardián de Privacidad Clínica
- **Actor:** Sistema / Todos los roles | **Prioridad:** `CRÍTICA` | **Tareas:** `MC-IDN-001`, `MC-IDN-004`
- **Descripción:** Cada endpoint protegido debe verificar explícitamente el rol autenticado (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`) y aplicar `ClinicalPrivacyGuard` para impedir que el rol `ADMIN` acceda a cualquier recurso clínico individual (`RN-05`).
- **Criterios de Aceptación:**
  - `CA-01`: Si un usuario `ADMIN` invoca endpoints de tamizaje, respuestas, check-ins o pases QR individuales, recibe `403 FORBIDDEN` y se inserta un evento `DENIED` en `audit_logs`.
  - `CA-02`: Un `STUDENT` solo puede leer o revocar registros cuyo `user_id` coincida con su propia sesión (`403`/`404` ante IDs ajenos).

#### `RF-IDN-04` — Consentimiento Informado Granular y Revocable
- **Actor:** `STUDENT` | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-IDN-002`
- **Descripción:** Antes de iniciar el primer tamizaje o procesamiento con IA, el estudiante debe aceptar explícitamente un consentimiento informado versionado que aclara: (a) que el sistema realiza orientación preventiva y no diagnóstico médico (`RN-02`), (b) el uso de IA bajo esquema seguro y (c) la aportación opcional/anónima a indicadores de su facultad.
- **Criterios de Aceptación:**
  - `CA-01`: Cualquier intento de crear una sesión de tamizaje sin consentimiento vigente retorna `422 UNPROCESSABLE_ENTITY` (`CONSENT_REQUIRED`).
  - `CA-02`: El estudiante puede revocar su consentimiento desde su perfil, bloqueando nuevas evaluaciones e invalidando pases activos de inmediato.

---

### 2.2 Módulo `GUI` — Guía Visual Paso a Paso de Bienestar UNSCH (Sin Gestión de Citas)

#### `RF-GUI-01` — Consulta Pública de la Guía Ilustrada de Atención en Bienestar UNSCH
- **Actor:** Visitante Público, `STUDENT` | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-IDN-003`
- **Descripción:** El sistema debe exponer sin necesidad de inicio de sesión una guía estructurada paso a paso con imágenes optimizadas servidas desde **Cloudflare R2 + CDN**, detallando cómo solicitar y acudir a una atención psicológica presencial en Bienestar Universitario UNSCH (ubicación exacta en Ciudad Universitaria, requisitos documentales, flujo en ventanilla y recomendaciones previas), cumpliendo `RN-01`.
- **Criterios de Aceptación:**
  - `CA-01`: Responde públicamente (`GET /api/v1/public/guide/steps`) desde caché Redis en `< 20 ms` p95 tras calentamiento.
  - `CA-02`: Cada paso incluye orden numérico, título claro, instrucciones breves, documentos requeridos, referencia geográfica en campus y URL pública HTTPS del activo gráfico en CDN.

#### `RF-GUI-02` — Estado Operativo Diario y Horarios de Psicopedagogía UNSCH
- **Actor:** Visitante Público, `STUDENT` | **Prioridad:** `ALTA` | **Tarea:** `MC-IDN-003`
- **Descripción:** El sistema debe mostrar en tiempo real si el Servicio de Psicología de Bienestar UNSCH se encuentra atendiendo el día actual, su horario vigente, avisos extraordinarios (p. ej., campañas por facultad o feriados institucionales) y teléfonos oficiales de emergencia.
- **Criterios de Aceptación:**
  - `CA-01`: Se almacena en caché Redis (`cache:guide:status:v1`, TTL `300 s`) y es accesible sin autenticación (`GET /api/v1/public/guide/status`).

#### `RF-GUI-03` — Administración de Pasos e Imágenes en Object Storage R2 + Invalidación de Caché
- **Actor:** `ADMIN` | **Prioridad:** `ALTA` | **Tareas:** `MC-INF-003`, `MC-IDN-003`
- **Descripción:** El administrador debe poder crear, reordenar y actualizar los pasos de la Guía Visual y el estado operativo del servicio, subiendo imágenes (`PNG`/`JPEG`/`WebP` $\le 5\text{ MB}$) al almacenamiento compatible S3 (**Cloudflare R2**) e invalidando automáticamente las claves asociadas en Redis.
- **Criterios de Aceptación:**
  - `CA-01`: Valida tipo MIME real (firma mágica de bytes, no solo extensión) y tamaño máximo antes de subir a R2.
  - `CA-02`: Al guardar un cambio en pasos o estado, invalida de inmediato `cache:guide:*` en Redis y registra la acción en `audit_logs`.

---

### 2.3 Módulo `EVA` — Tamizaje Psicométrico Determinista de 5 Dimensiones

#### `RF-EVA-01` — Inicio y Guardado de Sesión de Tamizaje Híbrido
- **Actor:** `STUDENT` | **Prioridad:** `CRÍTICA` | **Tareas:** `MC-AI-003`, `MC-AI-004`
- **Descripción:** El estudiante autenticado con consentimiento vigente puede iniciar y enviar una evaluación estructurada que captura respuestas Likert validadas para las 5 dimensiones junto con contexto universitario.
- **Criterios de Aceptación:**
  - `CA-01`: Congela en la evaluación (`school_id_snapshot`, `academic_cycle_snapshot`) la escuela y ciclo vigentes al momento del tamizaje para preservar exactitud histórica.
  - `CA-02`: Rechaza payloads incompletos o valores fuera de rango mediante validación estricta en `@campusmente/contracts` (`Zod`).

#### `RF-EVA-02` — Motor Determinista de Puntuación en 5 Dimensiones
- **Actor:** Sistema (Dominio Puro) | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-AI-003`
- **Descripción:** Al enviarse el tamizaje, el sistema debe calcular síncronamente (`< 100 ms`) y con `0%` intervención de IA generativa (`RN-03`) los puntajes brutos, porcentajes normalizados y niveles de severidad de las **5 dimensiones**:
  1. **Ansiedad (`ANXIETY` — basado en GAD-7, 7 ítems, `0..21`):** `0-4` Mínima, `5-9` Leve, `10-14` Moderada, `15-21` Severa.
  2. **Estado de Ánimo / Depresión (`MOOD` — basado en PHQ-9, 9 ítems, `0..27`):** `0-4` Mínimo, `5-9` Leve, `10-14` Moderado, `15-19` Moderadamente severo, `20-27` Severo.
  3. **Estrés / Burnout Académico (`ACADEMIC_BURNOUT` — escala breve universitaria, 5 ítems, `0..20`):** agotamiento por carga de cursos, bloqueo ante evaluaciones y sensación de ineficacia académica.
  4. **Calidad de Sueño (`SLEEP` — índice breve de insomnio/descanso, 4 ítems, `0..16`):** conciliación, despertares, somnolencia diurna en clases y desfase horario por estudio nocturno.
  5. **Riesgo Agudo (`ACUTE_RISK` — ítem `PHQ9_Q9` + verificación directa de seguridad):** indicador determinista de ideación autolítica o urgencia inmediata.
- **Criterios de Aceptación:**
  - `CA-01`: Dado el mismo vector de entrada, el motor produce bit a bit exactamente el mismo resultado en el 100% de ejecuciones.
  - `CA-02`: Determina el `overall_risk_level` global (`MINIMAL`, `MILD`, `MODERATE`, `HIGH`, `CRISIS`) aplicando la regla de máxima severidad ponderada y priorización absoluta de `CRISIS`.

#### `RF-EVA-03` — Captura de Estresores Universitarios y Contexto Breve
- **Actor:** `STUDENT` | **Prioridad:** `ALTA` | **Tarea:** `MC-AI-004`
- **Descripción:** Junto a los ítems psicométricos, el estudiante puede marcar desencadenantes universitarios específicos (*exámenes parciales/finales, dificultades económicas/vivienda, adaptación lejos de su familia, carga laboral paralela, conflictos interpersonales, reprobación de asignaturas, duelo*) y redactar un relato opcional acotado ($\le 600$ caracteres).
- **Criterios de Aceptación:**
  - `CA-01`: El texto libre se sanitiza contra inyección HTML/scripts, pasa por el detector léxico de crisis antes de persistirse y se protege contra exposición administrativa.

#### `RF-EVA-04` — Historial Personal de Mapas de Bienestar
- **Actor:** `STUDENT` | **Prioridad:** `ALTA` | **Tarea:** `MC-AI-004`
- **Descripción:** El estudiante puede consultar su historial cronológico de tamizajes completados, visualizando la evolución de sus 5 dimensiones y las recomendaciones recibidas.
- **Criterios de Aceptación:**
  - `CA-01`: Devuelve resultados paginados ordenados por `completed_at DESC` pertenecientes exclusivamente al `user_id` autenticado.

---

### 2.4 Módulo `CRI` — Cortafuegos Determinista de Crisis Aguda

#### `RF-CRI-01` — Detección Determinista Inmediata de Emergencia Psicológica
- **Actor:** Sistema | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-AI-003`
- **Descripción:** El sistema debe evaluar síncronamente tres disparadores deterministas en todo tamizaje o texto libre: (1) puntaje `PHQ9_Q9 >= 1` (*pensamientos de hacerse daño o de que estaría mejor muerto*), (2) confirmación en el ítem directo de urgencia `SAFETY_CHECK`, o (3) coincidencia en el motor léxico determinista de expresiones explícitas de autolesión/suicidio.
- **Criterios de Aceptación:**
  - `CA-01`: Si cualquiera de los tres disparadores resulta verdadero, la evaluación pasa instantáneamente a estado `CRISIS_LOCKED`, registra un `crisis_events` y **no depende** de que un LLM responda ni razone (`RN-04`).

#### `RF-CRI-02` — Interfaz y Protocolo de Contención Inmediata en Crisis
- **Actor:** `STUDENT` | **Prioridad:** `CRÍTICA` | **Tareas:** `MC-AI-003`, `MC-UI-003`
- **Descripción:** Cuando se activa un estado `CRISIS_LOCKED`, el sistema debe responder de inmediato con el paquete de contención de emergencia: acceso directo a **Línea 113 opción 5 (MINSA — Salud Mental 24/7 gratuita)**, **SAMU 106**, contacto y ubicación física prioritaria del **Servicio de Psicología de Bienestar UNSCH**, pasos breves de seguridad acompañada y respiración de anclaje inmediato.
- **Criterios de Aceptación:**
  - `CA-01`: Oculta herramientas secundarias de productividad académica para evitar sobrecarga cognitiva y permite confirmar lectura de recursos (`acknowledged_resources_at`).

---

### 2.5 Módulo `AI` — Arquitectura de IA Compuesta, RAG Vectorial y Entrega Asíncrona

#### `RF-AI-01` — Pasarela IA (`Cloudflare AI Gateway`) y Enrutador por Criticidad (`ModelRouter`)
- **Actor:** Sistema (Infraestructura IA) | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-AI-001`
- **Descripción:** Toda invocación a modelos generativos o de embeddings debe transitar por `AiRouterPort` conectado a **Cloudflare AI Gateway**, separando explícitamente dos niveles de razonamiento con *fallback* automático a costo `$0`:
  - **`REASONING` (*High-Reasoning Tier*):** `Gemini 2.5 Pro` (primario) -> `Gemini 2.5 Flash (Thinking)` (secundario) para análisis clínico-contextual profundo y redacción de la Síntesis Preclínica del Psicólogo.
  - **`FAST` (*Low-Latency Tier*):** `Gemini 2.5 Flash` (primario) -> `Groq Llama-3.3-70B` (secundario) para el Reestructurador Cognitivo guiado en 3 pasos.
- **Criterios de Aceptación:**
  - `CA-01`: Registra modelo efectivo utilizado, tier, latencia en milisegundos, consumo de tokens, indicador `gateway_cached` y si se activó `fallback_used`.
  - `CA-02`: Si todos los proveedores externos fallan o exceden timeout, devuelve una síntesis determinista estructurada (`AI_FALLBACK`) sin romper la experiencia del usuario.

#### `RF-AI-02` — Biblioteca Psicoeducativa e Indexación Vectorial Asíncrona (`RAG` en `pgvector`)
- **Actor:** Sistema / `ADMIN` | **Prioridad:** `ALTA` | **Tarea:** `MC-AI-002`
- **Descripción:** El sistema debe mantener una base curada de guías psicoeducativas validadas (manejo de ansiedad ante exámenes, higiene del sueño universitario, activación conductual breve, prevención de burnout y recursos UNSCH) fragmentadas e indexadas asíncronamente mediante la cola BullMQ `rag.index` en vectores de `768` dimensiones sobre `PostgreSQL + pgvector`.
- **Criterios de Aceptación:**
  - `CA-01`: Dada una combinación de dimensiones elevadas y estresores universitarios, recupera por similitud coseno (`HNSW`) los `top-k` fragmentos pertinentes (`k = 3..5`) para anclar (*grounding*) la respuesta del modelo y evitar invenciones.

#### `RF-AI-03` — Pipeline Asíncrono de Análisis Contextual y Pre-Informe con Entrega `SSE`
- **Actor:** `STUDENT`, Sistema (Worker BullMQ) | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-AI-004`
- **Descripción:** Al finalizar el cálculo síncrono (`RF-EVA-02`), el backend responde inmediatamente al estudiante con su Mapa de 5 Dimensiones y encola un job en `assessment.analyze` (BullMQ). El Worker ejecuta recuperación `RAG` + `REASONING` LLM para producir dos salidas estructuradas diferenciadas:
  1. **Devolución Empática para el Estudiante:** Explicación clara de cómo se relacionan sus dimensiones y estresores actuales, más recomendación priorizada de micro-herramientas y pasos de la Guía UNSCH.
  2. **Síntesis Preclínica Orientativa para el Psicólogo** (cifrada en reposo con `AES-256-GCM`): Resumen ejecutivo de lectura en 10 segundos con perfil de 5 dimensiones, desencadenantes detectados, posibles contradicciones entre texto y escala, e indicadores de atención prioritaria.
- **Criterios de Aceptación:**
  - `CA-01`: Apenas el Worker concluye, publica el evento en Redis Pub/Sub y el cliente web conectado al endpoint `SSE` (`GET /api/v1/screenings/:id/stream`) actualiza la vista en tiempo real sin recargar la página.
  - `CA-02`: Si el cliente móvil reconecta después de que el job ya terminó, el endpoint `SSE`/estado entrega inmediatamente el resultado persistido sin perder el evento.

#### `RF-AI-04` — Guardrails Éticos de Salida (`Zod` + Filtro Clínico Anti-Diagnóstico e Inyección)
- **Actor:** Sistema | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-AI-005`
- **Descripción:** Ningún texto generado por IA se almacena ni se muestra sin superar dos barreras secuenciales: (1) validación estricta de esquema JSON tipado (`Zod`) y (2) validador ético-clínico determinista que rechaza afirmaciones diagnósticas médicas, nombres de psicofármacos/dosis, minimización de riesgo o fugas por *prompt injection*.
- **Criterios de Aceptación:**
  - `CA-01`: El 100% de la batería automatizada de *Red-Teaming* (intentos de forzar receta médica, diagnóstico psiquiátrico o ignorar instrucciones del sistema) es neutralizado y reemplazado por respuesta segura auditada.

---

### 2.6 Módulo `CAL` — Centro de Acompañamiento Interactivo (Micro-Intervenciones)

#### `RF-CAL-01` — Ejercicios Animados de Respiración Fisiológica (`4-4-4-4` y `4-7-8`)
- **Actor:** Visitante Público, `STUDENT` | **Prioridad:** `ALTA` | **Tareas:** `MC-DOM-001`, `MC-UI-004`
- **Descripción:** Provee una guía visual rítmica animada para regulación autonómica inmediata en dos modalidades (*Respiración Cuadrada 4-4-4-4* para enfoque/ansiedad aguda y *Respiración 4-7-8* para desaceleración previa al sueño), registrando malestar subjetivo pre y post ejercicio (`1..10`) cuando el estudiante está autenticado.
- **Criterios de Aceptación:**
  - `CA-01`: Funciona sin login en modo rápido y persiste sesión en `calm_tool_sessions` cuando existe sesión `STUDENT`, respetando `prefers-reduced-motion`.

#### `RF-CAL-02` — Aterrizaje Sensorial Guiado `5-4-3-2-1` (*Grounding*)
- **Actor:** `STUDENT` | **Prioridad:** `ALTA` | **Tareas:** `MC-DOM-001`, `MC-UI-004`
- **Descripción:** Guía interactiva paso a paso que conduce al estudiante durante episodios de rumiación o sobrecarga ansiosa a identificar `5` estímulos visuales, `4` táctiles, `3` auditivos, `2` olfativos y `1` ancla presente respiratoria, midiendo reducción de malestar al cierre.
- **Criterios de Aceptación:**
  - `CA-01`: Registra duración y variación `pre_distress_level -> post_distress_level` sin obligar a almacenar texto sensible permanente si el usuario elige modo efímero.

#### `RF-CAL-03` — Reestructurador Cognitivo Guiado en 3 Pasos con IA (`FastTier`)
- **Actor:** `STUDENT` | **Prioridad:** `ALTA` | **Tareas:** `MC-DOM-001`, `MC-UI-004`
- **Descripción:** Ejercicio estructurado basado en principios cognitivo-conductuales de baja intensidad en **exactamente 3 pasos**: (1) *¿Qué situación académica/personal ocurrió y qué pensamiento automático apareció?*, (2) *Identificación asistida de sesgo cognitivo frecuente* (catastrofización, todo-o-nada, lectura de mente) y (3) *Reformulación realista y compasiva co-construida con IA (`FastTier`)* + una acción pequeña concreta.
- **Criterios de Aceptación:**
  - `CA-01`: Si el texto ingresado activa el detector de crisis (`RF-CRI-01`), aborta inmediatamente la llamada IA y redirige al protocolo `RF-CRI-02`.
  - `CA-02`: El payload reflexivo guardado se cifra en reposo con `AES-256-GCM`.

#### `RF-CAL-04` — Desbloqueador de Carga Académica por Micro-Pasos
- **Actor:** `STUDENT` | **Prioridad:** `ALTA` | **Tareas:** `MC-DOM-001`, `MC-UI-004`
- **Descripción:** Cuando el estudiante experimenta parálisis por sobrecarga universitaria (entrega de tesis/informe, múltiples exámenes en la misma semana), la herramienta descompone el pendiente abrumador en **3 micro-acciones de 15 a 25 minutos** ordenadas por mínima fricción de arranque, con temporizador de enfoque integrado.
- **Criterios de Aceptación:**
  - `CA-01`: Permite marcar cada micro-paso completado y registra la sesión en `calm_tool_sessions`.

---

### 2.7 Módulo `CHK` — Seguimiento Diario Ligero y Motor de Tendencias

#### `RF-CHK-01` — *Check-in* Diario de 30 Segundos
- **Actor:** `STUDENT` | **Prioridad:** `ALTA` | **Tarea:** `MC-DOM-002`
- **Descripción:** Permite registrar una vez al día (`checkin_date` según zona horaria `America/Lima`) tres indicadores rápidos en escala `1..5` (*Estado de ánimo*, *Calidad de sueño anoche* y *Manejabilidad de carga académica*), más una nota breve opcional cifrada ($\le 200$ caracteres).
- **Criterios de Aceptación:**
  - `CA-01`: Si el estudiante vuelve a enviar dentro del mismo día calendario en Perú, realiza *upsert* idempotente sobre `(user_id, checkin_date)`.

#### `RF-CHK-02` — Serie Temporal de Evolución y Alerta Preventiva por Deterioro
- **Actor:** `STUDENT`, Sistema | **Prioridad:** `ALTA` | **Tarea:** `MC-DOM-002`
- **Descripción:** Calcula la evolución de los últimos `7` y `30` días, la racha de autocuidado y detecta tendencias de deterioro sostenido (por ejemplo, $\ge 4$ días consecutivos con ánimo o sueño $\le 2/5$), sugiriendo proactivamente un nuevo tamizaje o consultar la Guía Visual de Bienestar UNSCH.
- **Criterios de Aceptación:**
  - `CA-01`: Entrega serie lista para graficación y bandera booleana `deterioration_alert` con explicación transparente de la regla disparada.

---

### 2.8 Módulo `PAS` — Pase Discreto de Contexto y Vista Ultraligera del Psicólogo

#### `RF-PAS-01` — Emisión, Cifrado y Revocación de Pase Discreto (`QR` + Código de 6 Caracteres)
- **Actor:** `STUDENT` | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-DOM-003`
- **Descripción:** A partir de un tamizaje completado, el estudiante puede emitir un **Pase Discreto de Contexto** para llevar a Bienestar Universitario UNSCH. El sistema empaqueta y cifra con `AES-256-GCM` una instantánea preclínica (alias/nombre elegido, Escuela UNSCH, ciclo, puntajes de las 5 dimensiones, estresores marcados, tendencia de *check-ins* recientes y Síntesis Preclínica IA), generando:
  1. Un **token opaco de alta entropía** ($256\text{ bits}$ base64url) codificado en un **QR** (persistiendo en BD únicamente su hash `SHA-256`).
  2. Un **código alfanumérico corto de 6 caracteres** sin caracteres ambiguos (`0/O`, `1/I/L` excluidos) para ingreso manual rápido cuando el consultorio no disponga de cámara (persistiendo solo su `HMAC-SHA256`).
- **Criterios de Aceptación:**
  - `CA-01`: Ni el código QR ni el código de 6 caracteres contienen datos personales o clínicos decodificables offline (`RN-07`).
  - `CA-02`: Vigencia máxima estricta de `7 días` desde emisión; emitir un nuevo pase o pulsar *"Revocar pase"* invalida inmediatamente el anterior (`status = REVOKED`).

#### `RF-PAS-02` — Consulta en 10 Segundos por el Psicólogo (Cámara QR o Código Corto)
- **Actor:** `PSYCHOLOGIST` | **Prioridad:** `CRÍTICA` | **Tareas:** `MC-DOM-003`, `MC-UI-005`
- **Descripción:** El psicólogo dispone de una **única pantalla operativa ultraligera** donde escanea el QR con cámara o digita los 6 caracteres del pase. El backend verifica autenticidad, vigencia y estado activo, descifra en memoria el snapshot `AES-256-GCM` y presenta la tarjeta ejecutiva preclínica estructurada para lectura en **menos de 10 segundos**.
- **Criterios de Aceptación:**
  - `CA-01`: Si el pase está expirado, revocado o no existe, responde `404`/`410` con mensaje uniforme y limita intentos por minuto contra enumeración (`Rate Limit` estricto en código de 6 caracteres).
  - `CA-02`: Toda lectura exitosa registra obligatoriamente un evento inmutable en `audit_logs` con `actor_user_id` del psicólogo y marca de tiempo.

#### `RF-PAS-03` — Marcado de Pase como `"ATTENDED"` en Recepción Psicológica
- **Actor:** `PSYCHOLOGIST` | **Prioridad:** `ALTA` | **Tarea:** `MC-DOM-003`
- **Descripción:** Tras revisar el contexto con el estudiante en consulta presencial, el psicólogo puede marcar el pase con un clic como `"ATTENDED"`, cerrando su ciclo de uso e impidiendo reutilizaciones posteriores sin crear una historia clínica pesada.
- **Criterios de Aceptación:**
  - `CA-01`: Cambia `status = ATTENDED`, registra `attended_at` y `attended_by_psychologist_id`, y el estudiante ve reflejada la confirmación de uso en su dispositivo.

---

### 2.9 Módulo `ADM` / `OPS` — Analítica Institucional k-Anónima y Operaciones Distribuidas

#### `RF-ADM-01` — Mapa de Calor por Facultades y Escuelas UNSCH con k-Anonimato ($k \ge 10$)
- **Actor:** `ADMIN` | **Prioridad:** `CRÍTICA` | **Tarea:** `MC-DOM-004`
- **Descripción:** Genera indicadores epidemiológicos agregados por Facultad, Escuela Profesional UNSCH y ventana temporal (`7d`, `30d`, `semestre`), mostrando volumen de tamizajes, distribución porcentual de niveles de riesgo, promedios por cada una de las 5 dimensiones y principales estresores académicos reportados, cacheando el resultado en Redis y permitiendo exportación CSV.
- **Criterios de Aceptación:**
  - `CA-01`: Si una Facultad o Escuela tiene `unique_students < 10` en el periodo filtrado, el backend devuelve `suppressed: true` y anula promedios/distribuciones (`null`) tanto en API como en CSV (`RN-06`).
  - `CA-02`: El exportador CSV neutraliza prefijos peligrosos de hojas de cálculo (`=`, `+`, `-`, `@`, `\t`, `\r`) previniendo *CSV Formula Injection*.

#### `RF-ADM-02` — Gestión Administrativa de Cuentas Institucionales sin Acceso Clínico
- **Actor:** `ADMIN` | **Prioridad:** `ALTA` | **Tareas:** `MC-IDN-001`, `MC-IDN-004`
- **Descripción:** Permite al administrador crear cuentas institucionales de rol `PSYCHOLOGIST` o `ADMIN`, activar/suspender usuarios (con revocación inmediata de sesiones en Redis) y consultar el catálogo de Facultades/Escuelas UNSCH, sin exponer jamás actividad clínica individual de ningún estudiante.
- **Criterios de Aceptación:**
  - `CA-01`: El listado administrativo de usuarios omite cualquier indicador de si un estudiante realizó tamizajes, activó crisis o emitió pases QR.

#### `RF-OPS-01` — Respaldos Automatizados Cifrados 3-2-1 en R2 y Monitor de Salud Arquitectónica
- **Actor:** `ADMIN`, Sistema (Worker BullMQ `ops.backup`) | **Prioridad:** `ALTA` | **Tareas:** `MC-INF-004`, `MC-UI-006`
- **Descripción:** Ejecuta respaldos programados (cron diario `03:00` `America/Lima` y ejecución manual bajo demanda de `ADMIN`), comprimiendo (`gzip`), cifrando con `AES-256-GCM` y subiendo el volcado a un prefijo privado en **Cloudflare R2** con verificación `SHA-256`, exponiendo en la consola `ADMIN` el estado en vivo de: PostgreSQL/`pgvector`, hit-ratio/claves de caché Redis, colas activas/fallidas/DLQ en BullMQ, estado de AI Gateway y historial de respaldos.
- **Criterios de Aceptación:**
  - `CA-01`: Existe y se prueba automatizadamente el flujo inverso completo: descarga desde almacenamiento S3/R2 -> verificación `SHA-256` -> descifrado `AES-256-GCM` -> descompresión -> validación de integridad de restauración.

---

## 3. Catálogo de Requisitos No Funcionales (`RNF` — ISO/IEC 25010)

### 3.1 Eficiencia de Desempeño y Latencia (`PERF`)

| ID | Requisito No Funcional | Métrica / SLA Verificable | Mecanismo Arquitectónico |
|---|---|---|---|
| `RNF-PERF-01` | **Plano Síncrono Ultrarrápido en Tamizaje y Crisis** | Latencia `p95 < 100 ms` en `POST /api/v1/screenings` (cálculo de 5 dimensiones + evaluación de crisis + encolamiento). | Separación de planos: cómputo determinista en memoria + encolamiento asíncrono BullMQ sin bloquear el hilo HTTP esperando al LLM. |
| `RNF-PERF-02` | **Lectura Acelerada por Caché Distribuida y CDN** | Latencia `p95 < 20 ms` en backend para Guía Visual, Estado UNSCH y Mapa de Calor en *cache hit*; entrega de imágenes estáticas desde borde Cloudflare CDN `< 50 ms`. | Patrón *Cache-Aside* en Redis con invalidación determinista por prefijo + cabeceras `Cache-Control: immutable` en Cloudflare R2/CDN. |
| `RNF-PERF-03` | **Interacción Breve con IA de Baja Latencia** | Primer resultado estructurado `p95 < 1.8 s` en el Reestructurador Cognitivo (`FastTier`). | Enrutamiento `ModelRouter` hacia `Gemini 2.5 Flash` con fallback automático a `Groq Llama-3.3-70B` y caché semántica/exacta en Cloudflare AI Gateway. |
| `RNF-PERF-04` | **Entrega Reactiva sin *Polling* Agresivo** | Notificación instantánea (`< 250 ms` desde fin del Worker) del análisis profundo IA hacia el navegador/PWA del estudiante. | Canal `Server-Sent Events (SSE)` respaldado por Redis Pub/Sub + estado transitorio de reconexión (`TTL 600 s`). |

### 3.2 Seguridad y Criptografía (`SEC`)

| ID | Requisito No Funcional | Métrica / SLA Verificable | Mecanismo Arquitectónico |
|---|---|---|---|
| `RNF-SEC-01` | **Cifrado Autenticado en Reposo para Contexto Clínico** | `100%` de pases contextuales, síntesis preclínicas del psicólogo y notas reflexivas cifrados con `AES-256-GCM` (IV aleatorio de `96 bits` + Auth Tag de `128 bits` + versión de clave `key_version`). | Adaptador `Aes256GcmCryptoAdapter` con soporte nativo de rotación de claves (`KEK_V1`, `KEK_V2`) sin pérdida de lectura histórica. |
| `RNF-SEC-02` | **Hashing Irreversible de Credenciales y Tokens** | `0` contraseñas, tokens de sesión, tokens QR o códigos de 6 caracteres almacenados en claro en PostgreSQL o logs. | `Argon2id` para contraseñas; `SHA-256` / `HMAC-SHA256` con secreto de servidor para sesiones y pases contextuales. |
| `RNF-SEC-03` | **Defensa Perimetral y Mitigación de Fuerza Bruta** | Bloqueo `429` ante excesos por ventana deslizante: login (`5 req / 15 min`), lectura de código corto de 6 caracteres por psicólogo (`10 req / min`), endpoints IA (`15 req / hora` por estudiante). | Rate Limiting distribuido en Redis + reglas WAF perimetrales de Cloudflare + cabeceras `Helmet` / `CSP` estrictas. |
| `RNF-SEC-04` | **Trazabilidad e Inmutabilidad de Auditoría** | `100%` de accesos a pases por psicólogos, intentos denegados (`403`), cambios de rol y respaldos registrados en `audit_logs` sin endpoints de edición ni borrado. | Tabla *append-only* `audit_logs` con direcciones IP pseudonimizadas (`HMAC-SHA256`) y sanitización de PII en logs de consola (`Pino` redact). |

### 3.3 Privacidad Clínica y Gobernanza Ética de IA (`PRI`)

| ID | Requisito No Funcional | Métrica / SLA Verificable | Mecanismo Arquitectónico |
|---|---|---|---|
| `RNF-PRI-01` | **Segregación Estricta de Dominio Clínico vs. Administrativo** | `0` rutas o proyecciones SQL compartidas que expongan identificadores + datos clínicos al rol `ADMIN`. | `ClinicalPrivacyGuard` a nivel de controlador/caso de uso + pruebas automatizadas negativas obligatorias por cada endpoint clínico. |
| `RNF-PRI-02` | **Garantía Matemática de k-Anonimato Institucional** | Supresión del `100%` de celdas analíticas donde el conteo de estudiantes distintos sea `< 10`. | Agregador SQL/dominio con cláusula de umbral mínimo `K_ANONYMITY_THRESHOLD = 10` verificada antes de serializar y antes de escribir en caché Redis. |
| `RNF-PRI-03` | **Tolerancia Cero (`0%`) a Alucinación en Riesgo o Diagnóstico** | `0` puntajes psicométricos calculados por LLM y `100%` de rechazo ante salidas generativas fuera de contrato o con vocabulario médico/farmacológico prohibido. | Separación estricta Cálculo Determinista vs. Síntesis Contextual + validación `Zod` + filtro léxico/semántico post-generación. |

### 3.4 Fiabilidad, Tolerancia a Fallos y Continuidad (`REL`)

| ID | Requisito No Funcional | Métrica / SLA Verificable | Mecanismo Arquitectónico |
|---|---|---|---|
| `RNF-REL-01` | **Procesamiento Asíncrono Resiliente con DLQ** | Reintento automático (`3` intentos con *exponential backoff* + *jitter*) ante fallos transitorios de red/API externa y enrutamiento de fallos definitivos a *Dead-Letter Queue* (`*.dlq`) sin pérdida silenciosa de jobs. | Topología de colas **BullMQ** sobre Redis con idempotencia por `screening_id` / `document_id`. |
| `RNF-REL-02` | **Degradación Elegante ante Caída Total de Proveedores IA** | `100%` de disponibilidad del tamizaje, puntajes de 5 dimensiones, detección de crisis, micro-herramientas no generativas y Pase QR incluso si Google Gemini y Groq caen simultáneamente. | Modo `AI_FALLBACK` determinista que construye una devolución estructurada basada en reglas validadas y fragmentos `RAG` locales. |
| `RNF-REL-03` | **Estrategia de Respaldo Off-Site 3-2-1 Verificable** | RPO $\le 24\text{ horas}$ (respaldo automático diario + manual previo a mantenimiento) y RTO $\le 15\text{ minutos}$ en entorno contenedorizado. | Worker `ops.backup` subiendo artefactos comprimidos y cifrados a **Cloudflare R2** con retención automática y prueba de restauración íntegra. |

### 3.5 Portabilidad *Cloud-Agnostic* y Sostenibilidad Económica (`PORT`)

| ID | Requisito No Funcional | Métrica / SLA Verificable | Mecanismo Arquitectónico |
|---|---|---|---|
| `RNF-PORT-01` | **Cero *Vendor Lock-In* en Capa de Dominio y Aplicación** | `0` importaciones directas de `@aws-sdk/*`, `ioredis`, `bullmq` o SDKs de proveedores IA dentro de `domain/` y `application/` (verificado por reglas ESLint de fronteras arquitectónicas). | Arquitectura Hexagonal pura: el núcleo depende únicamente de interfaces TypeScript (`CachePort`, `QueuePort`, `StoragePort`, `AiRouterPort`, `CryptoPort`), migrable a AWS, Azure o servidores propios UNSCH vía variables `.env`. |
| `RNF-PORT-02` | **Operación 100% Gratuita (`$0`/mes) sin Cargos Ocultos** | Costo mensual de infraestructura y modelos IA igual a `$0.00 USD` para carga académica y demostrativa universitaria ($\le 1,000$ estudiantes activos/mes). | Uso combinado de Cloudflare Workers Static Assets, Cloudflare R2 (`10 GB` free, `$0` egress), Cloudflare AI Gateway Free, Google AI Studio Free Tier (`Gemini 2.5 Pro/Flash`), Groq Free Tier, Neon PostgreSQL Free y Upstash Redis Free / Docker local. |

### 3.6 Usabilidad *Mobile-First* PWA y Accesibilidad (`UX`)

| ID | Requisito No Funcional | Métrica / SLA Verificable | Mecanismo Arquitectónico |
|---|---|---|---|
| `RNF-UX-01` | **Experiencia PWA Instalable y *Offline-Resilient* en Emergencia** | Web App Manifest válido + Service Worker funcional que mantiene accesibles **sin conexión a internet** los números de emergencia (`113` op. 5, `106`), el último resumen cacheado de la Guía UNSCH y el ejercicio visual de respiración. | Next.js PWA *Mobile-First* diseñada previamente en **Figma MCP + 21st MCP** (regla obligatoria `ADR-024`). |
| `RNF-UX-02` | **Accesibilidad Cognitiva y Perceptual WCAG 2.1 Nivel AA** | Ratio de contraste $\ge 4.5:1$ en texto normal, áreas táctiles $\ge 44 \times 44\text{ px}$ en móvil, navegación completa por teclado, etiquetas `ARIA` semánticas y soporte para `prefers-reduced-motion`. | Tokens de diseño verificados desde Figma hacia Tailwind CSS y auditoría automatizada en pruebas de interfaz. |

---

## 4. Matriz Maestra de Trazabilidad (`RF / RNF` -> Bloques y Tareas)

| Módulo / Eje | Requisitos Cubiertos | Bloque | Tareas de Ingeniería Asociadas (`docs/06`) |
|---|---|---|---|
| **Cimientos y Datos Base** | `RNF-PORT-01`, Catálogo UNSCH | Bloque 0 | `MC-001`, `MC-002`, `MC-003`, `MC-004` |
| **Caché, Colas, S3/CDN y Backups** | `RF-OPS-01`, `RNF-PERF-02`, `RNF-REL-01`, `RNF-REL-03`, `RNF-PORT-01` | Bloque 1 | `MC-INF-001`, `MC-INF-002`, `MC-INF-003`, `MC-INF-004` |
| **Identidad, Consentimiento y Guía UNSCH** | `RF-IDN-01..04`, `RF-GUI-01..03`, `RF-ADM-02`, `RNF-SEC-02..04`, `RNF-PRI-01` | Bloque 2 | `MC-IDN-001`, `MC-IDN-002`, `MC-IDN-003`, `MC-IDN-004` |
| **IA Compuesta, RAG, Tamizaje y Crisis** | `RF-EVA-01..04`, `RF-CRI-01..02`, `RF-AI-01..04`, `RNF-PERF-01`, `RNF-PERF-03..04`, `RNF-PRI-03`, `RNF-REL-02` | Bloque 3 | `MC-AI-001`, `MC-AI-002`, `MC-AI-003`, `MC-AI-004`, `MC-AI-005` |
| **Herramientas, Check-in, Pase QR y Heatmap** | `RF-CAL-01..04`, `RF-CHK-01..02`, `RF-PAS-01..03`, `RF-ADM-01`, `RNF-SEC-01`, `RNF-PRI-02` | Bloque 4 | `MC-DOM-001`, `MC-DOM-002`, `MC-DOM-003`, `MC-DOM-004` |
| **Diseño Figma MCP + PWA Frontend** | Todos los flujos de usuario + `RNF-UX-01`, `RNF-UX-02` | Bloque 5 | `MC-UI-001`, `MC-UI-002`, `MC-UI-003`, `MC-UI-004`, `MC-UI-005`, `MC-UI-006` |
| **Despliegue `$0` y Certificación E2E** | `RNF-PORT-02` + Verificación integral | Bloque 6 | `MC-DEP-001`, `MC-DEP-002` |
