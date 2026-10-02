# Backlog maestro ejecutable — CampusMente v1.2

131 tareas para construir toda Fase 1 y registrar las validaciones de piloto. Todas PLANIFICADO. Dependencias forman un DAG validado por herramienta; ninguna estimación de esfuerzo se inventó sin conocer el repositorio/equipo. Importable desde CSV/JSON a un gestor elegido por el usuario.

Cada tarjeta contiene trabajo, fuentes, criterios originales, negativos/aceptación, dependencias, gates y superficies propuestas. El detalle de comandos/rutas se confirma con el repositorio al abrir tarea; este paquete no conoce código existente. Antes de iniciar, no basta con que el prerequisito esté planificado: necesita evidencia suficiente.

## F0

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-FND-001](backlog/tasks/CM-FND-001.md) | Reconocer repositorio y registrar entorno Gentle Shell | — | — | DOC-06, DOC-16 |
| [CM-FND-002](backlog/tasks/CM-FND-002.md) | Crear monorepo y fijar dependencias compatibles | CM-FND-001 | — | RNF-MOD-07, RNF-COMP-05, RNF-MOD-01 |
| [CM-FND-003](backlog/tasks/CM-FND-003.md) | Configurar compilación estricta y análisis estático | CM-FND-002 | — | RNF-MOD-07, RNF-MOD-02 |
| [CM-FND-004](backlog/tasks/CM-FND-004.md) | Levantar PostgreSQL y pgvector en Docker | CM-FND-002 | — | RNF-COMP-04, RNF-MOD-08 |
| [CM-FND-005](backlog/tasks/CM-FND-005.md) | Preparar Prisma y migraciones reproducibles | CM-FND-004 | — | RNF-MOD-09, RNF-PRI-03 |
| [CM-FND-006](backlog/tasks/CM-FND-006.md) | Separar configuración pública y secreta | CM-FND-002 | — | RNF-SEC-09, RNF-MOD-08, RNF-COMP-05 |
| [CM-FND-007](backlog/tasks/CM-FND-007.md) | Configurar pruebas unitarias y API con DB temporal | CM-FND-003, CM-FND-005 | — | RNF-REL-08 |
| [CM-FND-008](backlog/tasks/CM-FND-008.md) | Configurar Playwright y pruebas de navegador | CM-FND-002, CM-FND-007 | — | RNF-COMP-01 |
| [CM-FND-009](backlog/tasks/CM-FND-009.md) | Exponer salud y disponibilidad del backend | CM-FND-004, CM-FND-006 | — | RNF-OBS-02, RNF-DISP-04 |
| [CM-FND-010](backlog/tasks/CM-FND-010.md) | Crear pipeline CI completo | CM-FND-007, CM-FND-008, CM-FND-009 | — | RNF-SEC-11, RNF-MOD-07 |
| [CM-FND-011](backlog/tasks/CM-FND-011.md) | Implementar base visual y prototipos Stitch | CM-FND-002 | — | DOC-06, RNF-USE-05, RNF-ACC-02 |
| [CM-FND-012](backlog/tasks/CM-FND-012.md) | Crear infraestructura de seeds sintéticos y reset acotado | CM-FND-005, CM-FND-006 | — | RNF-PRI-08 |

## F1

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | Definir permisos y ownership centrales | CM-FND-005, CM-FND-007 | — | RNF-SEC-03, RNF-SEC-04, RNF-REL-04 |
| [CM-SEC-002](backlog/tasks/CM-SEC-002.md) | Proteger cookies, CORS y CSRF de escrituras | CM-FND-006, CM-SEC-001 | — | RNF-SEC-01, RNF-SEC-05 |
| [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | Normalizar validación, errores y límites de tamaño | CM-FND-007 | — | RNF-SEC-07, RNF-SEC-10, RNF-PERF-09 |
| [CM-SEC-004](backlog/tasks/CM-SEC-004.md) | Crear auditoría append-only y logs redactados | CM-FND-005, CM-FND-006 | — | RNF-AUD-01, RNF-AUD-02, RNF-OBS-01, RNF-OBS-04 |
| [CM-SEC-005](backlog/tasks/CM-SEC-005.md) | Implementar idempotencia transaccional | CM-SEC-001, CM-SEC-003, CM-FND-005 | — | RNF-REL-05, RNF-REL-06 |
| [CM-SEC-006](backlog/tasks/CM-SEC-006.md) | Configurar rate limits sin bloquear ayuda por cuota LLM | CM-SEC-003, CM-SEC-004 | — | RNF-SEC-06, RNF-LLM-09 |
| [CM-SEC-007](backlog/tasks/CM-SEC-007.md) | Sanitizar renderizado y aplicar encabezados web | CM-FND-011, CM-SEC-003 | — | RNF-SEC-07, RNF-SEC-12 |
| [CM-IDN-001](backlog/tasks/CM-IDN-001.md) | Crear modelo y contratos de identidad | CM-FND-005, CM-SEC-001, CM-FND-012 | — | RF-AUTH-01, RF-AUTH-02, HU-AUTH-01 |
| [CM-IDN-002](backlog/tasks/CM-IDN-002.md) | Implementar registro con hash de contraseña | CM-IDN-001, CM-SEC-003 | — | RF-AUTH-01, RF-AUTH-02, RNF-SEC-02, RNF-PRI-01, HU-AUTH-01 |
| [CM-IDN-003](backlog/tasks/CM-IDN-003.md) | Implementar sesiones y login/logout | CM-IDN-002, CM-SEC-002, CM-SEC-004 | — | RF-AUTH-03, RNF-SEC-05, HU-AUTH-02 |
| [CM-IDN-004](backlog/tasks/CM-IDN-004.md) | Construir pantallas de acceso y dashboard por rol | CM-IDN-003, CM-FND-011 | — | RF-AUTH-03, RNF-USE-08, RNF-USE-09, HU-AUTH-02 |
| [CM-IDN-005](backlog/tasks/CM-IDN-005.md) | Implementar gestión de roles y estados con autorización | CM-IDN-003, CM-SEC-004 | — | RF-AUTH-05, RF-ADMIN-01, HU-ADMIN-01 |
| [CM-IDN-006](backlog/tasks/CM-IDN-006.md) | Conectar correo capturado de demo | CM-FND-006 | — | RF-AUTH-04, HU-AUTH-03 |
| [CM-IDN-007](backlog/tasks/CM-IDN-007.md) | Implementar recuperación y confirmación de contraseña | CM-IDN-003, CM-IDN-006, CM-SEC-006 | — | RF-AUTH-04, RNF-SEC-02, HU-AUTH-03 |
| [CM-IDN-008](backlog/tasks/CM-IDN-008.md) | Construir recuperación en navegador | CM-IDN-007, CM-FND-011 | — | RF-AUTH-04, HU-AUTH-03 |
| [CM-IDN-009](backlog/tasks/CM-IDN-009.md) | Versionar textos y aceptaciones de consentimiento | CM-IDN-003, CM-FND-012 | — | RF-AUTH-06, RNF-PRI-02, HU-AUTH-04 |
| [CM-IDN-010](backlog/tasks/CM-IDN-010.md) | Aplicar guards y pantallas de consentimiento | CM-IDN-009, CM-IDN-004 | — | RF-AUTH-06, RF-LLM-01, RNF-EXP-03, HU-AUTH-04, HU-LLM-01, RNF-PRI-10 |
| [CM-IDN-011](backlog/tasks/CM-IDN-011.md) | Revocar consentimiento y cascadas de acceso | CM-IDN-009, CM-SEC-005 | DEC-P03 | RF-AUTH-07, HU-AUTH-05 |
| [CM-IDN-012](backlog/tasks/CM-IDN-012.md) | Implementar solicitud de desactivación y eliminación demo | CM-IDN-005, CM-IDN-011 | — | RF-AUTH-08, RNF-PRI-05, HU-AUTH-05 |
| [CM-IDN-013](backlog/tasks/CM-IDN-013.md) | Construir gestión propia de privacidad y cuenta | CM-IDN-010, CM-IDN-011, CM-IDN-012 | — | RF-AUTH-07, RF-AUTH-08, RNF-USE-04, HU-AUTH-05 |

## F2

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-CNT-001](backlog/tasks/CM-CNT-001.md) | Modelar contenido versionado y metadatos | CM-FND-005, CM-IDN-005 | — | RF-CONT-03, RF-CONT-06, RNF-MOD-05, HU-CONT-01, HU-CONT-03, HU-CONT-04, DOC-09 |
| [CM-CNT-002](backlog/tasks/CM-CNT-002.md) | Crear y editar borradores de recursos | CM-CNT-001, CM-SEC-003 | — | RF-CONT-03, HU-CONT-01 |
| [CM-CNT-003](backlog/tasks/CM-CNT-003.md) | Enviar a revisión, aprobar o devolver correcciones | CM-CNT-002, CM-SEC-004 | — | RF-CONT-04, HU-CONT-02 |
| [CM-CNT-004](backlog/tasks/CM-CNT-004.md) | Publicar, reemplazar y archivar versiones | CM-CNT-003, CM-SEC-005 | — | RF-CONT-05, RF-CONT-06, HU-CONT-03, HU-CONT-04, RNF-AUD-04 |
| [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | Construir panel de edición, revisión y publicación | CM-CNT-004, CM-FND-011 | — | RF-CONT-03, RF-CONT-04, RF-CONT-05, HU-CONT-01, HU-CONT-02, HU-CONT-03 |
| [CM-CNT-006](backlog/tasks/CM-CNT-006.md) | Consultar biblioteca con filtros y búsqueda | CM-CNT-004, CM-SEC-007 | — | RF-CONT-01, RF-CONT-02, HU-SIM-01 |
| [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | Construir biblioteca y fuentes visibles | CM-CNT-006, CM-FND-011 | — | RF-CONT-01, RF-CONT-02, RNF-EXP-04, HU-SIM-01 |
| [CM-CNT-008](backlog/tasks/CM-CNT-008.md) | Preparar catálogo demo y revisión de textos | CM-CNT-001, CM-IDN-009 | — | RNF-LLM-12, RNF-USE-01 |
| [CM-RUL-001](backlog/tasks/CM-RUL-001.md) | Fijar catálogo/versiones de instrumentos | CM-CNT-001, CM-IDN-005 | — | RF-EVAL-02, RF-EVAL-03, RF-EVAL-04, HU-EVAL-02, HU-EVAL-03, HU-EVAL-04 |
| [CM-RUL-002](backlog/tasks/CM-RUL-002.md) | Gestionar configuraciones por instrumento | CM-RUL-001, CM-SEC-004 | — | RF-RULE-06, RNF-MOD-03 |
| [CM-RUL-003](backlog/tasks/CM-RUL-003.md) | Calcular PHQ-9 localmente | CM-RUL-001, CM-FND-007 | — | RF-RULE-01, RNF-REL-01, HU-EVAL-05 |
| [CM-RUL-004](backlog/tasks/CM-RUL-004.md) | Calcular GAD-7 localmente | CM-RUL-001, CM-FND-007 | — | RF-RULE-02, RNF-REL-01, HU-EVAL-03, HU-EVAL-05 |
| [CM-RUL-005](backlog/tasks/CM-RUL-005.md) | Clasificar y explicar con plantillas versionadas | CM-RUL-002, CM-RUL-003, CM-RUL-004, CM-CNT-004 | — | RF-RULE-03, RF-RULE-05, RF-RULE-07, RNF-EXP-01, RNF-EXP-02, HU-EVAL-05, RNF-AUD-04 |
| [CM-RUL-006](backlog/tasks/CM-RUL-006.md) | Construir panel de instrumentos y reglas | CM-RUL-002, CM-FND-011 | — | RF-RULE-06, RF-RULE-07 |
| [CM-CRI-001](backlog/tasks/CM-CRI-001.md) | Versionar protocolo y contactos demo | CM-CNT-001, CM-IDN-005 | — | RF-CRISIS-04, RF-CRISIS-07, HU-CRISIS-02, HU-CRISIS-03 |
| [CM-CRI-002](backlog/tasks/CM-CRI-002.md) | Crear política de señal crítica independiente | CM-RUL-001, CM-CRI-001 | DEC-P02 | RF-CRISIS-01, RF-CRISIS-02, RF-RULE-04, RNF-REL-02, HU-EVAL-05, HU-CRISIS-01 |
| [CM-CRI-003](backlog/tasks/CM-CRI-003.md) | Exponer guía urgente y fallback fijo | CM-CRI-001, CM-IDN-003 | — | RF-CRISIS-03, RF-CRISIS-04, RNF-DISP-01, HU-CRISIS-02, HU-CRISIS-03 |
| [CM-CRI-004](backlog/tasks/CM-CRI-004.md) | Registrar eventos y acknowledgement mínimos | CM-CRI-002, CM-SEC-004 | — | RF-CRISIS-06, HU-CRISIS-04 |
| [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | Construir pantalla prioritaria y ayuda manual | CM-CRI-003, CM-CRI-004, CM-FND-011 | — | RF-CRISIS-03, RNF-USE-06, RNF-ACC-05, RNF-ACC-08, HU-CRISIS-02, HU-CRISIS-03 |
| [CM-CRI-006](backlog/tasks/CM-CRI-006.md) | Construir panel de protocolo y contactos | CM-CRI-001, CM-FND-011 | — | RF-CRISIS-07 |

## F3

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-EVA-001](backlog/tasks/CM-EVA-001.md) | Modelar versiones fijadas y contratos de evaluación | CM-RUL-001, CM-RUL-002, CM-CRI-002 | — | RF-EVAL-01, RF-EVAL-06, RF-RULE-07, HU-EVAL-01, HU-EVAL-02 |
| [CM-EVA-002](backlog/tasks/CM-EVA-002.md) | Crear, leer y actualizar borradores propios | CM-EVA-001, CM-IDN-010, CM-CRI-003 | DEC-P02 | RF-EVAL-01, RF-EVAL-05, RF-EVAL-06, HU-EVAL-01, HU-EVAL-02 |
| [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | Eliminar borrador y tratar versión retirada | CM-EVA-002 | — | RF-EVAL-05 |
| [CM-EVA-004](backlog/tasks/CM-EVA-004.md) | Construir formulario PHQ-9 y guardado | CM-EVA-002, CM-EVA-003, CM-FND-011 | — | RF-EVAL-02, RF-EVAL-05, RF-EVAL-06, RNF-USE-03, RNF-ACC-07, HU-EVAL-02 |
| [CM-EVA-005](backlog/tasks/CM-EVA-005.md) | Construir formulario GAD-7 y complementarias | CM-EVA-004 | — | RF-EVAL-03, RF-EVAL-04, HU-EVAL-03, HU-EVAL-04 |
| [CM-EVA-006](backlog/tasks/CM-EVA-006.md) | Procesar envío completo con prioridad de crisis | CM-EVA-002, CM-RUL-005, CM-CRI-004, CM-SEC-005 | — | RF-EVAL-07, RF-RULE-04, RF-CRISIS-05, HU-EVAL-05, HU-CRISIS-01 |
| [CM-EVA-007](backlog/tasks/CM-EVA-007.md) | Construir confirmación y resultado local | CM-EVA-006, CM-CRI-005 | — | RF-EVAL-07, RF-RULE-03, RF-RULE-05, RNF-EXP-01, HU-EVAL-05, RNF-USE-04 |
| [CM-EVA-008](backlog/tasks/CM-EVA-008.md) | Exponer y mostrar historial propio | CM-EVA-006, CM-IDN-004 | — | RF-EVAL-08, RNF-PRI-03, HU-EVAL-06 |
| [CM-EVA-009](backlog/tasks/CM-EVA-009.md) | Verificar flujo evaluación/crisis y aislamiento | CM-EVA-007, CM-EVA-008, CM-CRI-005 | — | HU-QA-01, HU-QA-02, HU-QA-04, RNF-REL-08 |

## F4

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-SIM-001](backlog/tasks/CM-SIM-001.md) | Modelar recorrido y escenarios publicados | CM-CNT-004 | — | RF-SIM-01, RF-SIM-02, RF-SIM-03, HU-SIM-02, HU-SIM-03, HU-SIM-05 |
| [CM-SIM-002](backlog/tasks/CM-SIM-002.md) | Exponer recorrido y escenarios con navegación libre | CM-SIM-001, CM-IDN-003 | — | RF-SIM-01, RF-SIM-02, RF-SIM-03, RF-SIM-04, RF-SIM-05, HU-SIM-02, HU-SIM-03, HU-SIM-05 |
| [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | Construir recorrido, escenarios y frases | CM-SIM-002, CM-FND-011 | — | RF-SIM-01, RF-SIM-02, RF-SIM-03, RF-SIM-04, RF-SIM-05, RNF-ACC-06, HU-SIM-02, HU-SIM-03, HU-SIM-05 |
| [CM-SIM-004](backlog/tasks/CM-SIM-004.md) | Registrar consultas del simulador minimizadas | CM-SIM-002, CM-SEC-004 | — | RF-SIM-07 |
| [CM-CHK-001](backlog/tasks/CM-CHK-001.md) | Persistir checklists con CRUD propio | CM-IDN-010, CM-FND-005 | — | RF-SIM-06, HU-SIM-04 |
| [CM-CHK-002](backlog/tasks/CM-CHK-002.md) | Construir checklist editable y privada | CM-CHK-001, CM-SIM-003 | — | RF-SIM-06, RNF-USE-04, HU-SIM-04 |

## F5

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-FIC-001](backlog/tasks/CM-FIC-001.md) | Implementar ficha privada y control de revisión | CM-IDN-010, CM-SEC-003, CM-FND-005 | — | RF-QR-01, HU-QR-01, HU-QR-02 |
| [CM-FIC-002](backlog/tasks/CM-FIC-002.md) | Construir ficha manual y privacidad visible | CM-FIC-001, CM-FND-011 | — | RF-QR-01, RNF-PRI-09, HU-QR-01, HU-QR-02, RNF-PRI-10 |
| [CM-QRP-001](backlog/tasks/CM-QRP-001.md) | Modelar pase, preview y proyección congelada | CM-FIC-001, CM-EVA-001, CM-IDN-009 | — | RF-QR-02, RF-QR-03, RF-QR-04, HU-QR-03, HU-QR-04 |
| [CM-QRP-002](backlog/tasks/CM-QRP-002.md) | Implementar selección granular y preview exacta | CM-QRP-001, CM-EVA-008 | — | RF-QR-02, RF-QR-03, RNF-PRI-04, RNF-EXP-05, HU-QR-03, RNF-PRI-10 |
| [CM-QRP-003](backlog/tasks/CM-QRP-003.md) | Generar token opaco y copia cifrada autenticada | CM-QRP-001, CM-FND-006 | — | RF-QR-04, RF-QR-08, RNF-SEC-08, HU-QR-04 |
| [CM-QRP-004](backlog/tasks/CM-QRP-004.md) | Consumir preview y crear QR en transacción | CM-QRP-002, CM-QRP-003, CM-SEC-005, CM-IDN-011 | — | RF-QR-04, RF-QR-05, RNF-REL-05, HU-QR-04, HU-QR-07 |
| [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | Construir selector, preview y generación QR | CM-QRP-004, CM-FIC-002 | — | RF-QR-02, RF-QR-03, RF-QR-04, HU-QR-03, HU-QR-04, RNF-PRI-04, RNF-USE-04 |
| [CM-QRP-006](backlog/tasks/CM-QRP-006.md) | Aplicar expiración y máquina de estados | CM-QRP-004 | — | RF-QR-05, RNF-REL-03, HU-QR-04, HU-QR-07, RNF-COMP-06 |
| [CM-QRP-007](backlog/tasks/CM-QRP-007.md) | Revocar pase ACTIVE o CONSULTED | CM-QRP-006, CM-SEC-005, CM-IDN-011 | — | RF-QR-06, HU-QR-05 |
| [CM-QRP-008](backlog/tasks/CM-QRP-008.md) | Listar estado e historial de pases propios | CM-QRP-006, CM-QRP-007 | — | RF-QR-07, RNF-AUD-03, HU-QR-06 |
| [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | Recuperar imagen en sesión posterior del dueño | CM-QRP-006, CM-QRP-003, CM-IDN-011 | — | RF-QR-07, HU-QR-06 |
| [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | Construir Mis pases, descarga y revocación | CM-QRP-008, CM-QRP-009 | — | RF-QR-06, RF-QR-07, RNF-USE-06, HU-QR-05, HU-QR-06, RNF-USE-04 |

## F6

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-PSY-001](backlog/tasks/CM-PSY-001.md) | Preparar acceso y panel profesional | CM-IDN-005, CM-FND-011 | — | RF-PSY-01, RF-PSY-07, HU-PSY-01 |
| [CM-PSY-002](backlog/tasks/CM-PSY-002.md) | Escanear QR e ingreso alternativo | CM-PSY-001, CM-QRP-005 | — | RF-PSY-02, RNF-PRI-01, HU-PSY-02 |
| [CM-PSY-003](backlog/tasks/CM-PSY-003.md) | Consultar y vincular primer psicólogo atómicamente | CM-QRP-006, CM-SEC-005, CM-PSY-001 | — | RF-PSY-03, RF-PSY-04, RF-PSY-07, RNF-REL-07, HU-PSY-02 |
| [CM-PSY-004](backlog/tasks/CM-PSY-004.md) | Auditar consultas e intentos sin FK inventada | CM-PSY-003, CM-SEC-004 | — | RF-PSY-05, RNF-AUD-03, HU-PSY-03 |
| [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | Mostrar resumen consentido y marcar atención | CM-PSY-003, CM-PSY-004 | — | RF-PSY-04, RF-PSY-06, HU-PSY-02, HU-PSY-04 |
| [CM-PSY-006](backlog/tasks/CM-PSY-006.md) | Verificar flujo QR profesional de extremo a extremo | CM-PSY-002, CM-PSY-005, CM-QRP-010 | — | HU-QA-03, RNF-REL-08 |

## F7

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-RAG-001](backlog/tasks/CM-RAG-001.md) | Elegir y registrar modelo de embeddings | CM-CNT-008 | — | DOC-11, DOC-08 |
| [CM-RAG-002](backlog/tasks/CM-RAG-002.md) | Modelar chunks y jobs reintentables | CM-CNT-004, CM-RAG-001 | — | RF-CONT-07, RNF-MOD-05, HU-LLM-04, HU-CONT-05 |
| [CM-RAG-003](backlog/tasks/CM-RAG-003.md) | Indexar únicamente contenido permitido | CM-RAG-002 | — | RF-CONT-07, RF-LLM-03, RNF-LLM-05, HU-LLM-04, HU-CONT-05 |
| [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | Implementar retrieval y calibración | CM-RAG-003, CM-SEC-001 | — | RF-LLM-03, RNF-LLM-05, RNF-EXP-04, HU-LLM-04 |
| [CM-LLM-001](backlog/tasks/CM-LLM-001.md) | Fijar seis tareas y prompts versionados | CM-IDN-010, CM-CNT-008 | — | RF-LLM-01, RF-LLM-02, RF-LLM-04, RNF-LLM-04, HU-LLM-01, HU-LLM-02, HU-LLM-05, RNF-LLM-12 |
| [CM-LLM-002](backlog/tasks/CM-LLM-002.md) | Crear puerto proveedor y payload permitido | CM-LLM-001, CM-FND-006 | DEC-P04 | RF-LLM-07, RNF-LLM-01, RNF-MOD-04, RNF-PRI-06, HU-LLM-03, RNF-LLM-02 |
| [CM-LLM-003](backlog/tasks/CM-LLM-003.md) | Filtrar entradas y aplicar crisis antes de cuota | CM-LLM-002, CM-CRI-002, CM-SEC-006 | — | RF-LLM-06, RF-LLM-07, RF-CRISIS-02, RF-CRISIS-05, RNF-LLM-03, RNF-LLM-07, HU-CRISIS-01, HU-LLM-03, HU-LLM-05, RNF-LLM-02 |
| [CM-LLM-004](backlog/tasks/CM-LLM-004.md) | Validar salidas, acciones y fuentes | CM-LLM-002, CM-RAG-004 | — | RF-LLM-04, RF-LLM-06, RNF-LLM-06, RNF-LLM-07, HU-LLM-03, HU-LLM-05 |
| [CM-LLM-005](backlog/tasks/CM-LLM-005.md) | Gestionar fallos, timeout y fallback útil | CM-LLM-003, CM-LLM-004, CM-RAG-004 | — | RF-LLM-08, RNF-LLM-08, RNF-DISP-02, RNF-DISP-03, RNF-DISP-04, RNF-PERF-07, HU-LLM-06 |
| [CM-LLM-006](backlog/tasks/CM-LLM-006.md) | Registrar telemetría técnica sin conversación | CM-LLM-003, CM-LLM-004, CM-SEC-004 | — | RF-LLM-09, RNF-LLM-10, HU-LLM-07 |
| [CM-LLM-007](backlog/tasks/CM-LLM-007.md) | Integrar pipeline completo y endpoint guiado | CM-LLM-005, CM-LLM-006, CM-IDN-010 | — | RF-LLM-02, RF-LLM-03, RF-LLM-04, HU-LLM-02, HU-LLM-04, HU-LLM-05 |
| [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | Construir seis tareas y estados del copiloto | CM-LLM-007, CM-FND-011 | — | RF-LLM-01, RF-LLM-02, RF-LLM-04, RNF-EXP-02, RNF-EXP-06, HU-LLM-01, HU-LLM-02, HU-LLM-05 |
| [CM-LLM-009](backlog/tasks/CM-LLM-009.md) | Importar borrador general a ficha por confirmación | CM-LLM-008, CM-FIC-002 | — | RF-LLM-05, RF-QR-01, HU-QR-01, HU-QR-02 |
| [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | Automatizar suite red-team y negativos | CM-LLM-007 | — | RF-LLM-10, HU-QA-05, RNF-LLM-11, HU-LLM-08, HU-QA-02, RNF-REL-08 |
| [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | Verificar Gemini y búsqueda semántica reales con datos sintéticos | CM-LLM-010, CM-RAG-004 | DEC-P04, CRED-GEMINI | HU-QA-06, RF-LLM-10, HU-LLM-08, RNF-LLM-02 |

## F8

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-ADM-001](backlog/tasks/CM-ADM-001.md) | Crear catálogo de eventos y medidas de uso | CM-SIM-004, CM-EVA-006, CM-CNT-006, CM-LLM-006, CM-QRP-008 | — | RF-ADMIN-03, RNF-OBS-02, HU-ADMIN-03 |
| [CM-ADM-002](backlog/tasks/CM-ADM-002.md) | Capturar lectura de recursos y preparación | CM-ADM-001, CM-CNT-007, CM-CHK-002, CM-FIC-002 | — | RF-ADMIN-03, RF-SIM-07, HU-ADMIN-03 |
| [CM-ADM-003](backlog/tasks/CM-ADM-003.md) | Agregar y suprimir grupos pequeños | CM-ADM-001 | — | RF-ADMIN-03, RNF-PRI-07, HU-ADMIN-03 |
| [CM-ADM-004](backlog/tasks/CM-ADM-004.md) | Construir dashboard agregado | CM-ADM-003, CM-FND-011 | — | RF-ADMIN-03, HU-ADMIN-03 |
| [CM-ADM-005](backlog/tasks/CM-ADM-005.md) | Exportar CSV protegido y auditable | CM-ADM-003, CM-SEC-004 | — | RF-ADMIN-05, HU-ADMIN-06 |
| [CM-ADM-006](backlog/tasks/CM-ADM-006.md) | Construir exportación y filtros de métricas | CM-ADM-005, CM-ADM-004 | — | RF-ADMIN-05, HU-ADMIN-06 |
| [CM-ADM-007](backlog/tasks/CM-ADM-007.md) | Consultar auditoría con filtros minimizados | CM-SEC-004, CM-IDN-005, CM-PSY-004 | — | RF-ADMIN-04, HU-ADMIN-04 |
| [CM-ADM-008](backlog/tasks/CM-ADM-008.md) | Gestionar configuración no clínica con esquema | CM-IDN-005, CM-SEC-004 | DEC-P01 | RF-ADMIN-02, RF-ADMIN-06, RNF-MOD-08, HU-ADMIN-02 |
| [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | Construir cuentas, roles y configuración | CM-ADM-008, CM-IDN-005 | DEC-P01 | RF-ADMIN-01, RF-ADMIN-02, RF-ADMIN-06, HU-ADMIN-01, HU-ADMIN-02 |
| [CM-ADM-010](backlog/tasks/CM-ADM-010.md) | Gestionar incidentes y alertas técnicas | CM-ADM-007, CM-SEC-004 | — | RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05 |
| [CM-ADM-011](backlog/tasks/CM-ADM-011.md) | Medir satisfacción y tiempos con guion sintético | CM-ADM-003 | PARTICIPANTES | DOC-01, RNF-USE-10 |

## F9

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | Verificar accesibilidad en todos los flujos | CM-IDN-013, CM-EVA-009, CM-SIM-003, CM-CHK-002, CM-QRP-010, CM-PSY-006, CM-LLM-008, CM-ADM-009 | — | HU-QA-08, RNF-ACC-01, RNF-ACC-02, RNF-ACC-03, RNF-ACC-04, RNF-ACC-05, RNF-ACC-06, RNF-ACC-07, RNF-ACC-08 |
| [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | Medir rendimiento con protocolo reproducible | CM-EVA-009, CM-PSY-006, CM-LLM-011 | — | HU-QA-07, RNF-PERF-01, RNF-PERF-02, RNF-PERF-03, RNF-PERF-04, RNF-PERF-05, RNF-PERF-06, RNF-PERF-07 |
| [CM-QAL-003](backlog/tasks/CM-QAL-003.md) | Verificar conexión lenta y reintentos | CM-EVA-009, CM-CHK-002, CM-QRP-010, CM-LLM-008 | — | RNF-PERF-08, RNF-USE-06, RNF-USE-07 |
| [CM-QAL-004](backlog/tasks/CM-QAL-004.md) | Verificar móvil y navegadores soportados | CM-QAL-001 | — | RNF-USE-05, RNF-COMP-01, RNF-COMP-02, RNF-COMP-03 |
| [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | Auditar seguridad integrada y privacidad | CM-EVA-009, CM-PSY-006, CM-LLM-010, CM-ADM-005, CM-IDN-013 | — | HU-QA-04, RNF-SEC-01, RNF-SEC-03, RNF-SEC-04, RNF-SEC-07, RNF-SEC-08, RNF-SEC-09, RNF-SEC-10, RNF-SEC-12 |
| [CM-QAL-006](backlog/tasks/CM-QAL-006.md) | Comprobar arquitectura y contratos completos | CM-LLM-009, CM-ADM-010 | — | RNF-MOD-01, RNF-MOD-02, RNF-MOD-06, RNF-MOD-07 |
| [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | Comprobar transparencia y lenguaje del producto | CM-EVA-007, CM-SIM-003, CM-LLM-008, CM-PSY-005 | — | RNF-USE-01, RNF-USE-02, RNF-USE-08, RNF-USE-09, RNF-EXP-01, RNF-EXP-02, RNF-EXP-03, RNF-EXP-04, RNF-EXP-05, RNF-EXP-06 |
| [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | Verificar resiliencia y mantenimiento | CM-LLM-005, CM-CRI-005, CM-ADM-010 | — | HU-QA-06, RNF-DISP-01, RNF-DISP-02, RNF-DISP-03, RNF-DISP-04, RNF-DISP-07 |

## F10

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-OPS-001](backlog/tasks/CM-OPS-001.md) | Elegir hosting y correo público para demo externa | CM-FND-009, CM-FND-010 | — | DOC-08, DOC-16 |
| [CM-OPS-002](backlog/tasks/CM-OPS-002.md) | Implementar respaldos y restauración | CM-FND-005, CM-FND-006 | — | RNF-DISP-05, RNF-DISP-06, RNF-PRI-05 |
| [CM-OPS-003](backlog/tasks/CM-OPS-003.md) | Implementar purga y retención técnica de demo | CM-IDN-012, CM-QRP-009, CM-SEC-005, CM-OPS-002 | — | RNF-PRI-05, RF-AUTH-08, HU-AUTH-05 |
| [CM-OPS-004](backlog/tasks/CM-OPS-004.md) | Rotar claves QR sin exponer tokens | CM-QRP-009, CM-FND-006 | — | RNF-SEC-08, RNF-SEC-09 |
| [CM-OPS-005](backlog/tasks/CM-OPS-005.md) | Preparar imágenes y despliegue reproducible | CM-QAL-006, CM-FND-010 | — | HU-QA-09, RNF-COMP-04, RNF-COMP-05, RNF-MOD-08, RNF-COMP-06 |
| [CM-OPS-007](backlog/tasks/CM-OPS-007.md) | Ensayar rollback y respuesta a incidentes | CM-OPS-002, CM-OPS-005, CM-ADM-010 | — | RNF-DISP-06, DOC-12, DOC-16 |
| [CM-OPS-008](backlog/tasks/CM-OPS-008.md) | Consolidar manuales y demostración completa | CM-QAL-007, CM-OPS-005 | — | HU-QA-10, DOC-17, DOC-18, DOC-19 |

## EXTERNO

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-OPS-006](backlog/tasks/CM-OPS-006.md) | Ejecutar despliegue y smoke remoto autorizado | CM-OPS-001, CM-OPS-005, CM-QAL-005 | DESTINO-AUTORIZADO | HU-QA-09, RNF-SEC-01 |

## F11

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-FIN-001](backlog/tasks/CM-FIN-001.md) | Comprobar cobertura final de toda Fase 1 | CM-FND-001, CM-FND-002, CM-FND-003, CM-FND-004, CM-FND-005, CM-FND-006, CM-FND-007, CM-FND-008, CM-FND-009, CM-FND-010, CM-FND-011, CM-FND-012, CM-SEC-001, CM-SEC-002, CM-SEC-003, CM-SEC-004, CM-SEC-005, CM-SEC-006, CM-SEC-007, CM-IDN-001, CM-IDN-002, CM-IDN-003, CM-IDN-004, CM-IDN-005, CM-IDN-006, CM-IDN-007, CM-IDN-008, CM-IDN-009, CM-IDN-010, CM-IDN-011, CM-IDN-012, CM-IDN-013, CM-CNT-001, CM-CNT-002, CM-CNT-003, CM-CNT-004, CM-CNT-005, CM-CNT-006, CM-CNT-007, CM-CNT-008, CM-RUL-001, CM-RUL-002, CM-RUL-003, CM-RUL-004, CM-RUL-005, CM-RUL-006, CM-CRI-001, CM-CRI-002, CM-CRI-003, CM-CRI-004, CM-CRI-005, CM-CRI-006, CM-EVA-001, CM-EVA-002, CM-EVA-003, CM-EVA-004, CM-EVA-005, CM-EVA-006, CM-EVA-007, CM-EVA-008, CM-EVA-009, CM-SIM-001, CM-SIM-002, CM-SIM-003, CM-SIM-004, CM-CHK-001, CM-CHK-002, CM-FIC-001, CM-FIC-002, CM-QRP-001, CM-QRP-002, CM-QRP-003, CM-QRP-004, CM-QRP-005, CM-QRP-006, CM-QRP-007, CM-QRP-008, CM-QRP-009, CM-QRP-010, CM-PSY-001, CM-PSY-002, CM-PSY-003, CM-PSY-004, CM-PSY-005, CM-PSY-006, CM-RAG-001, CM-RAG-002, CM-RAG-003, CM-RAG-004, CM-LLM-001, CM-LLM-002, CM-LLM-003, CM-LLM-004, CM-LLM-005, CM-LLM-006, CM-LLM-007, CM-LLM-008, CM-LLM-009, CM-LLM-010, CM-LLM-011, CM-ADM-001, CM-ADM-002, CM-ADM-003, CM-ADM-004, CM-ADM-005, CM-ADM-006, CM-ADM-007, CM-ADM-008, CM-ADM-009, CM-ADM-010, CM-ADM-011, CM-QAL-001, CM-QAL-002, CM-QAL-003, CM-QAL-004, CM-QAL-005, CM-QAL-006, CM-QAL-007, CM-QAL-008, CM-OPS-001, CM-OPS-002, CM-OPS-003, CM-OPS-004, CM-OPS-005, CM-OPS-007, CM-OPS-008 | — | DOC-24 |

## PILOTO

| Tarea | Trabajo | Dependencias | Gate | Fuentes |
|---|---|---|---|---|
| [CM-VAL-001](backlog/tasks/CM-VAL-001.md) | Validar instrumentos, reglas y contenido con responsables reales | CM-FIN-001 | VALIDACION-CLINICA | DOC-01, DOC-08, DOC-12 |
| [CM-VAL-002](backlog/tasks/CM-VAL-002.md) | Confirmar flujo presencial, contactos y roles UNSCH | CM-FIN-001 | VALIDACION-INSTITUCIONAL | DOC-01, DOC-08, DOC-18 |
| [CM-VAL-003](backlog/tasks/CM-VAL-003.md) | Aprobar tratamiento de datos y operación real | CM-FIN-001 | VALIDACION-DATOS | DOC-12, RNF-PRI-05, RNF-PRI-06 |

## Regla de cierre

FIN001 depende de toda implementación local F0–F10; la falta de credencial o participantes puede impedir criterios concretos y queda visible. OPS006 es una variante de despliegue remoto condicionada a destino: no bloquea portabilidad local comprobada en OPS005 y no elimina ningún requisito funcional. Puede existir demo local parcialmente verificada con estos bloqueos, pero no llamarla Fase 1 completa. VAL001–003 habilitan piloto real y no se sustituyen por simulaciones.
