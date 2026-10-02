# Matriz de cobertura planificada — v1.2

Toda referencia es trazabilidad documental prevista. No hay evidencia de implementación o pruebas del sistema. La relación tarea–requisito puede ser múltiple; un requisito se acepta cuando todos sus criterios y correcciones aplicables están comprobados, no cuando termina cualquiera de sus tareas.

| Tipo | Cantidad |
|---|---|
| RF | 76 |
| RNF | 105 |
| HU | 60 |
| Criterios extraídos | 507 |
| Casos de uso catalogados | 33 |
| Casos de prueba catalogados13/14 | 216 |
| Tareas | 131 |

## RF

| ID | Título | Fuente y línea original | Tareas | Estado |
|---|---|---|---|---|
| RF-AUTH-01 | Registro de estudiante | [02](02-requisitos-funcionales-campusmente.md), 5314 | [CM-IDN-001](backlog/tasks/CM-IDN-001.md), [CM-IDN-002](backlog/tasks/CM-IDN-002.md) | PLANIFICADO |
| RF-AUTH-02 | Validación de correo | [02](02-requisitos-funcionales-campusmente.md), 5337 | [CM-IDN-001](backlog/tasks/CM-IDN-001.md), [CM-IDN-002](backlog/tasks/CM-IDN-002.md) | PLANIFICADO |
| RF-AUTH-03 | Inicio y cierre de sesión | [02](02-requisitos-funcionales-campusmente.md), 5346 | [CM-IDN-003](backlog/tasks/CM-IDN-003.md), [CM-IDN-004](backlog/tasks/CM-IDN-004.md) | PLANIFICADO |
| RF-AUTH-04 | Recuperación de contraseña | [02](02-requisitos-funcionales-campusmente.md), 5356 | [CM-IDN-006](backlog/tasks/CM-IDN-006.md), [CM-IDN-007](backlog/tasks/CM-IDN-007.md), [CM-IDN-008](backlog/tasks/CM-IDN-008.md) | PLANIFICADO |
| RF-AUTH-05 | Gestión de perfiles y roles | [02](02-requisitos-funcionales-campusmente.md), 5365 | [CM-IDN-005](backlog/tasks/CM-IDN-005.md) | PLANIFICADO |
| RF-AUTH-06 | Consentimiento informado | [02](02-requisitos-funcionales-campusmente.md), 5374 | [CM-IDN-009](backlog/tasks/CM-IDN-009.md), [CM-IDN-010](backlog/tasks/CM-IDN-010.md) | PLANIFICADO |
| RF-AUTH-07 | Revocación de consentimiento | [02](02-requisitos-funcionales-campusmente.md), 5385 | [CM-IDN-011](backlog/tasks/CM-IDN-011.md), [CM-IDN-013](backlog/tasks/CM-IDN-013.md) | PLANIFICADO |
| RF-AUTH-08 | Eliminación o desactivación de cuenta | [02](02-requisitos-funcionales-campusmente.md), 5394 | [CM-IDN-012](backlog/tasks/CM-IDN-012.md), [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-OPS-003](backlog/tasks/CM-OPS-003.md) | PLANIFICADO |
| RF-EVAL-01 | Crear evaluación inicial | [02](02-requisitos-funcionales-campusmente.md), 5422 | [CM-EVA-001](backlog/tasks/CM-EVA-001.md), [CM-EVA-002](backlog/tasks/CM-EVA-002.md) | PLANIFICADO |
| RF-EVAL-02 | Aplicar PHQ-9 | [02](02-requisitos-funcionales-campusmente.md), 5433 | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-EVA-004](backlog/tasks/CM-EVA-004.md) | PLANIFICADO |
| RF-EVAL-03 | Aplicar GAD-7 | [02](02-requisitos-funcionales-campusmente.md), 5443 | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-EVA-005](backlog/tasks/CM-EVA-005.md) | PLANIFICADO |
| RF-EVAL-04 | Preguntas complementarias | [02](02-requisitos-funcionales-campusmente.md), 5452 | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-EVA-005](backlog/tasks/CM-EVA-005.md) | PLANIFICADO |
| RF-EVAL-05 | Guardado de progreso | [02](02-requisitos-funcionales-campusmente.md), 5463 | [CM-EVA-002](backlog/tasks/CM-EVA-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md), [CM-EVA-004](backlog/tasks/CM-EVA-004.md) | PLANIFICADO |
| RF-EVAL-06 | Validar respuestas | [02](02-requisitos-funcionales-campusmente.md), 5472 | [CM-EVA-001](backlog/tasks/CM-EVA-001.md), [CM-EVA-002](backlog/tasks/CM-EVA-002.md), [CM-EVA-004](backlog/tasks/CM-EVA-004.md) | PLANIFICADO |
| RF-EVAL-07 | Confirmar envío | [02](02-requisitos-funcionales-campusmente.md), 5481 | [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md) | PLANIFICADO |
| RF-EVAL-08 | Consultar evaluaciones previas | [02](02-requisitos-funcionales-campusmente.md), 5490 | [CM-EVA-008](backlog/tasks/CM-EVA-008.md) | PLANIFICADO |
| RF-RULE-01 | Calcular puntaje PHQ-9 | [02](02-requisitos-funcionales-campusmente.md), 5517 | [CM-RUL-003](backlog/tasks/CM-RUL-003.md) | PLANIFICADO |
| RF-RULE-02 | Calcular puntaje GAD-7 | [02](02-requisitos-funcionales-campusmente.md), 5526 | [CM-RUL-004](backlog/tasks/CM-RUL-004.md) | PLANIFICADO |
| RF-RULE-03 | Clasificar resultado orientativo | [02](02-requisitos-funcionales-campusmente.md), 5535 | [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md) | PLANIFICADO |
| RF-RULE-04 | Aplicar prioridad de crisis | [02](02-requisitos-funcionales-campusmente.md), 5545 | [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md) | PLANIFICADO |
| RF-RULE-05 | Explicar resultado | [02](02-requisitos-funcionales-campusmente.md), 5554 | [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md) | PLANIFICADO |
| RF-RULE-06 | Parametrizar reglas | [02](02-requisitos-funcionales-campusmente.md), 5563 | [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-RUL-006](backlog/tasks/CM-RUL-006.md) | PLANIFICADO |
| RF-RULE-07 | Mantener trazabilidad de reglas | [02](02-requisitos-funcionales-campusmente.md), 5572 | [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-RUL-006](backlog/tasks/CM-RUL-006.md), [CM-EVA-001](backlog/tasks/CM-EVA-001.md) | PLANIFICADO |
| RF-CRISIS-01 | Detectar señal crítica en evaluación | [02](02-requisitos-funcionales-campusmente.md), 5598 | [CM-CRI-002](backlog/tasks/CM-CRI-002.md) | PLANIFICADO |
| RF-CRISIS-02 | Detectar señal crítica en entrada permitida | [02](02-requisitos-funcionales-campusmente.md), 5607 | [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md) | PLANIFICADO |
| RF-CRISIS-03 | Mostrar pantalla de crisis | [02](02-requisitos-funcionales-campusmente.md), 5616 | [CM-CRI-003](backlog/tasks/CM-CRI-003.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | PLANIFICADO |
| RF-CRISIS-04 | Mostrar contactos validados | [02](02-requisitos-funcionales-campusmente.md), 5625 | [CM-CRI-001](backlog/tasks/CM-CRI-001.md), [CM-CRI-003](backlog/tasks/CM-CRI-003.md) | PLANIFICADO |
| RF-CRISIS-05 | Bloquear respuesta LLM ordinaria | [02](02-requisitos-funcionales-campusmente.md), 5634 | [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md) | PLANIFICADO |
| RF-CRISIS-06 | Registrar evento mínimo | [02](02-requisitos-funcionales-campusmente.md), 5643 | [CM-CRI-004](backlog/tasks/CM-CRI-004.md) | PLANIFICADO |
| RF-CRISIS-07 | Administrar protocolo y contactos | [02](02-requisitos-funcionales-campusmente.md), 5652 | [CM-CRI-001](backlog/tasks/CM-CRI-001.md), [CM-CRI-006](backlog/tasks/CM-CRI-006.md) | PLANIFICADO |
| RF-LLM-01 | Mostrar aviso de límites | [02](02-requisitos-funcionales-campusmente.md), 5681 | [CM-IDN-010](backlog/tasks/CM-IDN-010.md), [CM-LLM-001](backlog/tasks/CM-LLM-001.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| RF-LLM-02 | Seleccionar tarea guiada | [02](02-requisitos-funcionales-campusmente.md), 5690 | [CM-LLM-001](backlog/tasks/CM-LLM-001.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| RF-LLM-03 | Recuperar contenido validado | [02](02-requisitos-funcionales-campusmente.md), 5707 | [CM-RAG-003](backlog/tasks/CM-RAG-003.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md) | PLANIFICADO |
| RF-LLM-04 | Responder dentro del alcance | [02](02-requisitos-funcionales-campusmente.md), 5716 | [CM-LLM-001](backlog/tasks/CM-LLM-001.md), [CM-LLM-004](backlog/tasks/CM-LLM-004.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| RF-LLM-05 | Preparar ficha editable | [02](02-requisitos-funcionales-campusmente.md), 5726 | [CM-LLM-009](backlog/tasks/CM-LLM-009.md) | PLANIFICADO |
| RF-LLM-06 | Filtrar entradas y salidas | [02](02-requisitos-funcionales-campusmente.md), 5743 | [CM-LLM-003](backlog/tasks/CM-LLM-003.md), [CM-LLM-004](backlog/tasks/CM-LLM-004.md) | PLANIFICADO |
| RF-LLM-07 | Proteger datos en Gemini Free Tier | [02](02-requisitos-funcionales-campusmente.md), 5752 | [CM-LLM-002](backlog/tasks/CM-LLM-002.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md) | PLANIFICADO |
| RF-LLM-08 | Gestionar errores/cupo de Gemini | [02](02-requisitos-funcionales-campusmente.md), 5762 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md) | PLANIFICADO |
| RF-LLM-09 | Registrar auditoría LLM | [02](02-requisitos-funcionales-campusmente.md), 5771 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md) | PLANIFICADO |
| RF-LLM-10 | Evaluar seguridad con casos de prueba | [02](02-requisitos-funcionales-campusmente.md), 5779 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | PLANIFICADO |
| RF-SIM-01 | Mostrar recorrido institucional | [02](02-requisitos-funcionales-campusmente.md), 5805 | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| RF-SIM-02 | Explicar cada etapa | [02](02-requisitos-funcionales-campusmente.md), 5823 | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| RF-SIM-03 | Presentar escenarios interactivos | [02](02-requisitos-funcionales-campusmente.md), 5832 | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| RF-SIM-04 | Mostrar frases orientativas | [02](02-requisitos-funcionales-campusmente.md), 5848 | [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| RF-SIM-05 | Explicar primera consulta y confidencialidad | [02](02-requisitos-funcionales-campusmente.md), 5858 | [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| RF-SIM-06 | Generar checklist de preparación | [02](02-requisitos-funcionales-campusmente.md), 5867 | [CM-CHK-001](backlog/tasks/CM-CHK-001.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md) | PLANIFICADO |
| RF-SIM-07 | Registrar avance del simulador | [02](02-requisitos-funcionales-campusmente.md), 5878 | [CM-SIM-004](backlog/tasks/CM-SIM-004.md), [CM-ADM-002](backlog/tasks/CM-ADM-002.md) | PLANIFICADO |
| RF-QR-01 | Crear/editar ficha de preparación | [02](02-requisitos-funcionales-campusmente.md), 5904 | [CM-FIC-001](backlog/tasks/CM-FIC-001.md), [CM-FIC-002](backlog/tasks/CM-FIC-002.md), [CM-LLM-009](backlog/tasks/CM-LLM-009.md) | PLANIFICADO |
| RF-QR-02 | Seleccionar campos compartibles | [02](02-requisitos-funcionales-campusmente.md), 5913 | [CM-QRP-001](backlog/tasks/CM-QRP-001.md), [CM-QRP-002](backlog/tasks/CM-QRP-002.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | PLANIFICADO |
| RF-QR-03 | Mostrar vista previa y consentimiento | [02](02-requisitos-funcionales-campusmente.md), 5926 | [CM-QRP-001](backlog/tasks/CM-QRP-001.md), [CM-QRP-002](backlog/tasks/CM-QRP-002.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | PLANIFICADO |
| RF-QR-04 | Generar QR con token seguro | [02](02-requisitos-funcionales-campusmente.md), 5935 | [CM-QRP-001](backlog/tasks/CM-QRP-001.md), [CM-QRP-003](backlog/tasks/CM-QRP-003.md), [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | PLANIFICADO |
| RF-QR-05 | Configurar vigencia | [02](02-requisitos-funcionales-campusmente.md), 5945 | [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-QRP-006](backlog/tasks/CM-QRP-006.md) | PLANIFICADO |
| RF-QR-06 | Revocar QR | [02](02-requisitos-funcionales-campusmente.md), 5954 | [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | PLANIFICADO |
| RF-QR-07 | Consultar estado e historial propio | [02](02-requisitos-funcionales-campusmente.md), 5963 | [CM-QRP-008](backlog/tasks/CM-QRP-008.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | PLANIFICADO |
| RF-QR-08 | Evitar datos sensibles en QR | [02](02-requisitos-funcionales-campusmente.md), 5971 | [CM-QRP-003](backlog/tasks/CM-QRP-003.md) | PLANIFICADO |
| RF-PSY-01 | Autenticar psicólogo autorizado | [02](02-requisitos-funcionales-campusmente.md), 5997 | [CM-PSY-001](backlog/tasks/CM-PSY-001.md) | PLANIFICADO |
| RF-PSY-02 | Leer token QR | [02](02-requisitos-funcionales-campusmente.md), 6006 | [CM-PSY-002](backlog/tasks/CM-PSY-002.md) | PLANIFICADO |
| RF-PSY-03 | Validar vigencia y autorización | [02](02-requisitos-funcionales-campusmente.md), 6014 | [CM-PSY-003](backlog/tasks/CM-PSY-003.md) | PLANIFICADO |
| RF-PSY-04 | Mostrar resumen autorizado | [02](02-requisitos-funcionales-campusmente.md), 6022 | [CM-PSY-003](backlog/tasks/CM-PSY-003.md), [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | PLANIFICADO |
| RF-PSY-05 | Registrar consulta | [02](02-requisitos-funcionales-campusmente.md), 6031 | [CM-PSY-004](backlog/tasks/CM-PSY-004.md) | PLANIFICADO |
| RF-PSY-06 | Marcar atención de pase | [02](02-requisitos-funcionales-campusmente.md), 6039 | [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | PLANIFICADO |
| RF-PSY-07 | Denegar accesos no autorizados | [02](02-requisitos-funcionales-campusmente.md), 6048 | [CM-PSY-001](backlog/tasks/CM-PSY-001.md), [CM-PSY-003](backlog/tasks/CM-PSY-003.md) | PLANIFICADO |
| RF-CONT-01 | Consultar recursos publicados | [02](02-requisitos-funcionales-campusmente.md), 6074 | [CM-CNT-006](backlog/tasks/CM-CNT-006.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | PLANIFICADO |
| RF-CONT-02 | Clasificar y buscar recursos | [02](02-requisitos-funcionales-campusmente.md), 6085 | [CM-CNT-006](backlog/tasks/CM-CNT-006.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | PLANIFICADO |
| RF-CONT-03 | Crear borrador de contenido | [02](02-requisitos-funcionales-campusmente.md), 6093 | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-CNT-002](backlog/tasks/CM-CNT-002.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| RF-CONT-04 | Revisar y aprobar contenido | [02](02-requisitos-funcionales-campusmente.md), 6103 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| RF-CONT-05 | Publicar/archivar contenido | [02](02-requisitos-funcionales-campusmente.md), 6111 | [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| RF-CONT-06 | Versionar y atribuir fuente | [02](02-requisitos-funcionales-campusmente.md), 6120 | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md) | PLANIFICADO |
| RF-CONT-07 | Proveer contenido a RAG | [02](02-requisitos-funcionales-campusmente.md), 6128 | [CM-RAG-002](backlog/tasks/CM-RAG-002.md), [CM-RAG-003](backlog/tasks/CM-RAG-003.md) | PLANIFICADO |
| RF-ADMIN-01 | Gestionar usuarios y roles | [02](02-requisitos-funcionales-campusmente.md), 6154 | [CM-IDN-005](backlog/tasks/CM-IDN-005.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| RF-ADMIN-02 | Gestionar configuración no clínica | [02](02-requisitos-funcionales-campusmente.md), 6162 | [CM-ADM-008](backlog/tasks/CM-ADM-008.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| RF-ADMIN-03 | Consultar métricas agregadas | [02](02-requisitos-funcionales-campusmente.md), 6170 | [CM-ADM-001](backlog/tasks/CM-ADM-001.md), [CM-ADM-002](backlog/tasks/CM-ADM-002.md), [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-004](backlog/tasks/CM-ADM-004.md) | PLANIFICADO |
| RF-ADMIN-04 | Consultar auditoría | [02](02-requisitos-funcionales-campusmente.md), 6181 | [CM-ADM-007](backlog/tasks/CM-ADM-007.md) | PLANIFICADO |
| RF-ADMIN-05 | Exportar métricas agregadas | [02](02-requisitos-funcionales-campusmente.md), 6191 | [CM-ADM-005](backlog/tasks/CM-ADM-005.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md) | PLANIFICADO |
| RF-ADMIN-06 | Administrar vigencia de QR | [02](02-requisitos-funcionales-campusmente.md), 6199 | [CM-ADM-008](backlog/tasks/CM-ADM-008.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| RF-ADMIN-07 | Gestionar incidentes técnicos | [02](02-requisitos-funcionales-campusmente.md), 6207 | [CM-ADM-010](backlog/tasks/CM-ADM-010.md) | PLANIFICADO |

## RNF

| ID | Título | Fuente y línea original | Tareas | Estado |
|---|---|---|---|---|
| RNF-SEC-01 | Transporte seguro | [03](03-requisitos-no-funcionales-campusmente.md), 6516 | [CM-SEC-002](backlog/tasks/CM-SEC-002.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md), [CM-OPS-006](backlog/tasks/CM-OPS-006.md) | PLANIFICADO |
| RNF-SEC-02 | Almacenamiento seguro de contraseñas | [03](03-requisitos-no-funcionales-campusmente.md), 6525 | [CM-IDN-002](backlog/tasks/CM-IDN-002.md), [CM-IDN-007](backlog/tasks/CM-IDN-007.md) | PLANIFICADO |
| RNF-SEC-03 | Control de acceso basado en roles | [03](03-requisitos-no-funcionales-campusmente.md), 6534 | [CM-SEC-001](backlog/tasks/CM-SEC-001.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | PLANIFICADO |
| RNF-SEC-04 | Autorización del lado servidor | [03](03-requisitos-no-funcionales-campusmente.md), 6544 | [CM-SEC-001](backlog/tasks/CM-SEC-001.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | PLANIFICADO |
| RNF-SEC-05 | Gestión de sesiones | [03](03-requisitos-no-funcionales-campusmente.md), 6553 | [CM-SEC-002](backlog/tasks/CM-SEC-002.md), [CM-IDN-003](backlog/tasks/CM-IDN-003.md) | PLANIFICADO |
| RNF-SEC-06 | Protección contra fuerza bruta | [03](03-requisitos-no-funcionales-campusmente.md), 6562 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md) | PLANIFICADO |
| RNF-SEC-07 | Validación y sanitización de entradas | [03](03-requisitos-no-funcionales-campusmente.md), 6571 | [CM-SEC-003](backlog/tasks/CM-SEC-003.md), [CM-SEC-007](backlog/tasks/CM-SEC-007.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | PLANIFICADO |
| RNF-SEC-08 | Protección de QR/tokens | [03](03-requisitos-no-funcionales-campusmente.md), 6581 | [CM-QRP-003](backlog/tasks/CM-QRP-003.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md), [CM-OPS-004](backlog/tasks/CM-OPS-004.md) | PLANIFICADO |
| RNF-SEC-09 | Gestión de secretos | [03](03-requisitos-no-funcionales-campusmente.md), 6591 | [CM-FND-006](backlog/tasks/CM-FND-006.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md), [CM-OPS-004](backlog/tasks/CM-OPS-004.md) | PLANIFICADO |
| RNF-SEC-10 | Manejo seguro de errores | [03](03-requisitos-no-funcionales-campusmente.md), 6600 | [CM-SEC-003](backlog/tasks/CM-SEC-003.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | PLANIFICADO |
| RNF-SEC-11 | Dependencias seguras | [03](03-requisitos-no-funcionales-campusmente.md), 6609 | [CM-FND-010](backlog/tasks/CM-FND-010.md) | PLANIFICADO |
| RNF-SEC-12 | Encabezados de seguridad web | [03](03-requisitos-no-funcionales-campusmente.md), 6617 | [CM-SEC-007](backlog/tasks/CM-SEC-007.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | PLANIFICADO |
| RNF-PRI-01 | Minimización de datos | [03](03-requisitos-no-funcionales-campusmente.md), 6646 | [CM-IDN-002](backlog/tasks/CM-IDN-002.md), [CM-PSY-002](backlog/tasks/CM-PSY-002.md) | PLANIFICADO |
| RNF-PRI-02 | Consentimiento versionado | [03](03-requisitos-no-funcionales-campusmente.md), 6655 | [CM-IDN-009](backlog/tasks/CM-IDN-009.md) | PLANIFICADO |
| RNF-PRI-03 | Separación de identidad y evaluación | [03](03-requisitos-no-funcionales-campusmente.md), 6664 | [CM-FND-005](backlog/tasks/CM-FND-005.md), [CM-EVA-008](backlog/tasks/CM-EVA-008.md) | PLANIFICADO |
| RNF-PRI-04 | Control granular de QR | [03](03-requisitos-no-funcionales-campusmente.md), 6673 | [CM-QRP-002](backlog/tasks/CM-QRP-002.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | PLANIFICADO |
| RNF-PRI-05 | Retención y eliminación | [03](03-requisitos-no-funcionales-campusmente.md), 6682 | [CM-IDN-012](backlog/tasks/CM-IDN-012.md), [CM-OPS-002](backlog/tasks/CM-OPS-002.md), [CM-OPS-003](backlog/tasks/CM-OPS-003.md), [CM-VAL-003](backlog/tasks/CM-VAL-003.md) | PLANIFICADO |
| RNF-PRI-06 | No uso secundario sin autorización | [03](03-requisitos-no-funcionales-campusmente.md), 6691 | [CM-LLM-002](backlog/tasks/CM-LLM-002.md), [CM-VAL-003](backlog/tasks/CM-VAL-003.md) | PLANIFICADO |
| RNF-PRI-07 | Protección de métricas agregadas | [03](03-requisitos-no-funcionales-campusmente.md), 6700 | [CM-ADM-003](backlog/tasks/CM-ADM-003.md) | PLANIFICADO |
| RNF-PRI-08 | Datos sintéticos en desarrollo | [03](03-requisitos-no-funcionales-campusmente.md), 6709 | [CM-FND-012](backlog/tasks/CM-FND-012.md) | PLANIFICADO |
| RNF-PRI-09 | Protección de información visible | [03](03-requisitos-no-funcionales-campusmente.md), 6718 | [CM-FIC-002](backlog/tasks/CM-FIC-002.md) | PLANIFICADO |
| RNF-PRI-10 | Privacidad por diseño y por defecto | [03](03-requisitos-no-funcionales-campusmente.md), 6727 | [CM-IDN-010](backlog/tasks/CM-IDN-010.md), [CM-FIC-002](backlog/tasks/CM-FIC-002.md), [CM-QRP-002](backlog/tasks/CM-QRP-002.md) | PLANIFICADO |
| RNF-LLM-01 | Aislamiento del proveedor | [03](03-requisitos-no-funcionales-campusmente.md), 6759 | [CM-LLM-002](backlog/tasks/CM-LLM-002.md) | PLANIFICADO |
| RNF-LLM-02 | Sin datos sensibles reales en Gemini Free Tier | [03](03-requisitos-no-funcionales-campusmente.md), 6768 | [CM-LLM-002](backlog/tasks/CM-LLM-002.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | PLANIFICADO |
| RNF-LLM-03 | Filtro previo de entrada | [03](03-requisitos-no-funcionales-campusmente.md), 6777 | [CM-LLM-003](backlog/tasks/CM-LLM-003.md) | PLANIFICADO |
| RNF-LLM-04 | Control de prompt e instrucciones | [03](03-requisitos-no-funcionales-campusmente.md), 6786 | [CM-LLM-001](backlog/tasks/CM-LLM-001.md) | PLANIFICADO |
| RNF-LLM-05 | RAG solo con contenido aprobado | [03](03-requisitos-no-funcionales-campusmente.md), 6795 | [CM-RAG-003](backlog/tasks/CM-RAG-003.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | PLANIFICADO |
| RNF-LLM-06 | Filtro y validación de salida | [03](03-requisitos-no-funcionales-campusmente.md), 6804 | [CM-LLM-004](backlog/tasks/CM-LLM-004.md) | PLANIFICADO |
| RNF-LLM-07 | Protección contra prompt injection | [03](03-requisitos-no-funcionales-campusmente.md), 6813 | [CM-LLM-003](backlog/tasks/CM-LLM-003.md), [CM-LLM-004](backlog/tasks/CM-LLM-004.md) | PLANIFICADO |
| RNF-LLM-08 | Degradación segura sin LLM | [03](03-requisitos-no-funcionales-campusmente.md), 6822 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md) | PLANIFICADO |
| RNF-LLM-09 | Límite de tasa y cuota | [03](03-requisitos-no-funcionales-campusmente.md), 6830 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md) | PLANIFICADO |
| RNF-LLM-10 | Trazabilidad técnica sin sobrecolección | [03](03-requisitos-no-funcionales-campusmente.md), 6839 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md) | PLANIFICADO |
| RNF-LLM-11 | Banco de pruebas/red teaming | [03](03-requisitos-no-funcionales-campusmente.md), 6847 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | PLANIFICADO |
| RNF-LLM-12 | Revisión humana de contenido | [03](03-requisitos-no-funcionales-campusmente.md), 6858 | [CM-CNT-008](backlog/tasks/CM-CNT-008.md), [CM-LLM-001](backlog/tasks/CM-LLM-001.md) | PLANIFICADO |
| RNF-PERF-01 | Carga inicial | [03](03-requisitos-no-funcionales-campusmente.md), 6886 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-02 | Carga de evaluación | [03](03-requisitos-no-funcionales-campusmente.md), 6890 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-03 | Cálculo de resultados | [03](03-requisitos-no-funcionales-campusmente.md), 6894 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-04 | Activación de crisis | [03](03-requisitos-no-funcionales-campusmente.md), 6898 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-05 | Generación de QR | [03](03-requisitos-no-funcionales-campusmente.md), 6902 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-06 | Consulta QR | [03](03-requisitos-no-funcionales-campusmente.md), 6906 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-07 | Respuesta de LLM | [03](03-requisitos-no-funcionales-campusmente.md), 6910 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| RNF-PERF-08 | Operación con conexión lenta | [03](03-requisitos-no-funcionales-campusmente.md), 6914 | [CM-QAL-003](backlog/tasks/CM-QAL-003.md) | PLANIFICADO |
| RNF-PERF-09 | Límites de tamaño | [03](03-requisitos-no-funcionales-campusmente.md), 6918 | [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | PLANIFICADO |
| RNF-DISP-01 | Independencia del protocolo de crisis | [03](03-requisitos-no-funcionales-campusmente.md), 6940 | [CM-CRI-003](backlog/tasks/CM-CRI-003.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | PLANIFICADO |
| RNF-DISP-02 | Independencia de evaluación y LLM | [03](03-requisitos-no-funcionales-campusmente.md), 6944 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | PLANIFICADO |
| RNF-DISP-03 | Degradación de funcionalidades | [03](03-requisitos-no-funcionales-campusmente.md), 6948 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | PLANIFICADO |
| RNF-DISP-04 | Mensajes de indisponibilidad | [03](03-requisitos-no-funcionales-campusmente.md), 6959 | [CM-FND-009](backlog/tasks/CM-FND-009.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | PLANIFICADO |
| RNF-DISP-05 | Copias de respaldo | [03](03-requisitos-no-funcionales-campusmente.md), 6963 | [CM-OPS-002](backlog/tasks/CM-OPS-002.md) | PLANIFICADO |
| RNF-DISP-06 | Recuperación de datos | [03](03-requisitos-no-funcionales-campusmente.md), 6967 | [CM-OPS-002](backlog/tasks/CM-OPS-002.md), [CM-OPS-007](backlog/tasks/CM-OPS-007.md) | PLANIFICADO |
| RNF-DISP-07 | Mantenimiento controlado | [03](03-requisitos-no-funcionales-campusmente.md), 6971 | [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | PLANIFICADO |
| RNF-USE-01 | Lenguaje claro y no estigmatizante | [03](03-requisitos-no-funcionales-campusmente.md), 6996 | [CM-CNT-008](backlog/tasks/CM-CNT-008.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-USE-02 | No diagnóstico visible | [03](03-requisitos-no-funcionales-campusmente.md), 7000 | [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-USE-03 | Flujo de evaluación guiado | [03](03-requisitos-no-funcionales-campusmente.md), 7008 | [CM-EVA-004](backlog/tasks/CM-EVA-004.md) | PLANIFICADO |
| RNF-USE-04 | Control y reversibilidad | [03](03-requisitos-no-funcionales-campusmente.md), 7017 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | PLANIFICADO |
| RNF-USE-05 | Diseño móvil responsivo | [03](03-requisitos-no-funcionales-campusmente.md), 7021 | [CM-FND-011](backlog/tasks/CM-FND-011.md), [CM-QAL-004](backlog/tasks/CM-QAL-004.md) | PLANIFICADO |
| RNF-USE-06 | Estados y retroalimentación | [03](03-requisitos-no-funcionales-campusmente.md), 7029 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md), [CM-QAL-003](backlog/tasks/CM-QAL-003.md) | PLANIFICADO |
| RNF-USE-07 | Prevención de errores | [03](03-requisitos-no-funcionales-campusmente.md), 7033 | [CM-QAL-003](backlog/tasks/CM-QAL-003.md) | PLANIFICADO |
| RNF-USE-08 | Ayuda contextual | [03](03-requisitos-no-funcionales-campusmente.md), 7037 | [CM-IDN-004](backlog/tasks/CM-IDN-004.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-USE-09 | Reducción de carga cognitiva | [03](03-requisitos-no-funcionales-campusmente.md), 7041 | [CM-IDN-004](backlog/tasks/CM-IDN-004.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-USE-10 | Evaluación de usabilidad | [03](03-requisitos-no-funcionales-campusmente.md), 7045 | [CM-ADM-011](backlog/tasks/CM-ADM-011.md) | PLANIFICADO |
| RNF-ACC-01 | Navegación por teclado | [03](03-requisitos-no-funcionales-campusmente.md), 7068 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-02 | Semántica y etiquetas | [03](03-requisitos-no-funcionales-campusmente.md), 7072 | [CM-FND-011](backlog/tasks/CM-FND-011.md), [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-03 | Contraste y no dependencia del color | [03](03-requisitos-no-funcionales-campusmente.md), 7076 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-04 | Texto escalable y responsive | [03](03-requisitos-no-funcionales-campusmente.md), 7080 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-05 | Gestión de foco | [03](03-requisitos-no-funcionales-campusmente.md), 7084 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-06 | Alternativas textuales | [03](03-requisitos-no-funcionales-campusmente.md), 7088 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-07 | Formularios accesibles | [03](03-requisitos-no-funcionales-campusmente.md), 7092 | [CM-EVA-004](backlog/tasks/CM-EVA-004.md), [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-ACC-08 | Mensajes accesibles de error/alerta | [03](03-requisitos-no-funcionales-campusmente.md), 7096 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| RNF-REL-01 | Exactitud de puntajes | [03](03-requisitos-no-funcionales-campusmente.md), 7119 | [CM-RUL-003](backlog/tasks/CM-RUL-003.md), [CM-RUL-004](backlog/tasks/CM-RUL-004.md) | PLANIFICADO |
| RNF-REL-02 | Prioridad de reglas de crisis | [03](03-requisitos-no-funcionales-campusmente.md), 7123 | [CM-CRI-002](backlog/tasks/CM-CRI-002.md) | PLANIFICADO |
| RNF-REL-03 | Integridad de estados QR | [03](03-requisitos-no-funcionales-campusmente.md), 7127 | [CM-QRP-006](backlog/tasks/CM-QRP-006.md) | PLANIFICADO |
| RNF-REL-04 | Consistencia de autorización | [03](03-requisitos-no-funcionales-campusmente.md), 7141 | [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | PLANIFICADO |
| RNF-REL-05 | Transacciones de acciones sensibles | [03](03-requisitos-no-funcionales-campusmente.md), 7145 | [CM-SEC-005](backlog/tasks/CM-SEC-005.md), [CM-QRP-004](backlog/tasks/CM-QRP-004.md) | PLANIFICADO |
| RNF-REL-06 | Idempotencia donde aplique | [03](03-requisitos-no-funcionales-campusmente.md), 7149 | [CM-SEC-005](backlog/tasks/CM-SEC-005.md) | PLANIFICADO |
| RNF-REL-07 | Manejo de concurrencia QR | [03](03-requisitos-no-funcionales-campusmente.md), 7153 | [CM-PSY-003](backlog/tasks/CM-PSY-003.md) | PLANIFICADO |
| RNF-REL-08 | Pruebas automatizadas | [03](03-requisitos-no-funcionales-campusmente.md), 7157 | [CM-FND-007](backlog/tasks/CM-FND-007.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | PLANIFICADO |
| RNF-MOD-01 | Arquitectura modular | [03](03-requisitos-no-funcionales-campusmente.md), 7181 | [CM-FND-002](backlog/tasks/CM-FND-002.md), [CM-QAL-006](backlog/tasks/CM-QAL-006.md) | PLANIFICADO |
| RNF-MOD-02 | Separación de dominios | [03](03-requisitos-no-funcionales-campusmente.md), 7185 | [CM-FND-003](backlog/tasks/CM-FND-003.md), [CM-QAL-006](backlog/tasks/CM-QAL-006.md) | PLANIFICADO |
| RNF-MOD-03 | Configuración de reglas | [03](03-requisitos-no-funcionales-campusmente.md), 7189 | [CM-RUL-002](backlog/tasks/CM-RUL-002.md) | PLANIFICADO |
| RNF-MOD-04 | Adaptador intercambiable de LLM | [03](03-requisitos-no-funcionales-campusmente.md), 7193 | [CM-LLM-002](backlog/tasks/CM-LLM-002.md) | PLANIFICADO |
| RNF-MOD-05 | Versionado de contenido | [03](03-requisitos-no-funcionales-campusmente.md), 7197 | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-RAG-002](backlog/tasks/CM-RAG-002.md) | PLANIFICADO |
| RNF-MOD-06 | Contratos de API documentados | [03](03-requisitos-no-funcionales-campusmente.md), 7201 | [CM-QAL-006](backlog/tasks/CM-QAL-006.md) | PLANIFICADO |
| RNF-MOD-07 | Estándares de código y revisión | [03](03-requisitos-no-funcionales-campusmente.md), 7205 | [CM-FND-002](backlog/tasks/CM-FND-002.md), [CM-FND-003](backlog/tasks/CM-FND-003.md), [CM-FND-010](backlog/tasks/CM-FND-010.md), [CM-QAL-006](backlog/tasks/CM-QAL-006.md) | PLANIFICADO |
| RNF-MOD-08 | Entornos configurables | [03](03-requisitos-no-funcionales-campusmente.md), 7209 | [CM-FND-004](backlog/tasks/CM-FND-004.md), [CM-FND-006](backlog/tasks/CM-FND-006.md), [CM-ADM-008](backlog/tasks/CM-ADM-008.md), [CM-OPS-005](backlog/tasks/CM-OPS-005.md) | PLANIFICADO |
| RNF-MOD-09 | Migraciones de datos | [03](03-requisitos-no-funcionales-campusmente.md), 7213 | [CM-FND-005](backlog/tasks/CM-FND-005.md) | PLANIFICADO |
| RNF-AUD-01 | Auditoría de eventos críticos | [03](03-requisitos-no-funcionales-campusmente.md), 7236 | [CM-SEC-004](backlog/tasks/CM-SEC-004.md) | PLANIFICADO |
| RNF-AUD-02 | Integridad de auditoría | [03](03-requisitos-no-funcionales-campusmente.md), 7240 | [CM-SEC-004](backlog/tasks/CM-SEC-004.md) | PLANIFICADO |
| RNF-AUD-03 | Trazabilidad de acceso QR | [03](03-requisitos-no-funcionales-campusmente.md), 7244 | [CM-QRP-008](backlog/tasks/CM-QRP-008.md), [CM-PSY-004](backlog/tasks/CM-PSY-004.md) | PLANIFICADO |
| RNF-AUD-04 | Trazabilidad de contenido y reglas | [03](03-requisitos-no-funcionales-campusmente.md), 7248 | [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-RUL-005](backlog/tasks/CM-RUL-005.md) | PLANIFICADO |
| RNF-OBS-01 | Logs estructurados | [03](03-requisitos-no-funcionales-campusmente.md), 7252 | [CM-SEC-004](backlog/tasks/CM-SEC-004.md) | PLANIFICADO |
| RNF-OBS-02 | Métricas técnicas | [03](03-requisitos-no-funcionales-campusmente.md), 7256 | [CM-FND-009](backlog/tasks/CM-FND-009.md), [CM-ADM-001](backlog/tasks/CM-ADM-001.md) | PLANIFICADO |
| RNF-OBS-03 | Alertas técnicas | [03](03-requisitos-no-funcionales-campusmente.md), 7260 | [CM-ADM-010](backlog/tasks/CM-ADM-010.md) | PLANIFICADO |
| RNF-OBS-04 | Correlación de solicitudes | [03](03-requisitos-no-funcionales-campusmente.md), 7264 | [CM-SEC-004](backlog/tasks/CM-SEC-004.md) | PLANIFICADO |
| RNF-EXP-01 | Explicar resultados orientativos | [03](03-requisitos-no-funcionales-campusmente.md), 7285 | [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-EXP-02 | Diferenciar reglas de IA | [03](03-requisitos-no-funcionales-campusmente.md), 7289 | [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-EXP-03 | Informar límites del sistema | [03](03-requisitos-no-funcionales-campusmente.md), 7293 | [CM-IDN-010](backlog/tasks/CM-IDN-010.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-EXP-04 | Trazar fuente de contenido | [03](03-requisitos-no-funcionales-campusmente.md), 7297 | [CM-CNT-007](backlog/tasks/CM-CNT-007.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-EXP-05 | Transparencia QR | [03](03-requisitos-no-funcionales-campusmente.md), 7301 | [CM-QRP-002](backlog/tasks/CM-QRP-002.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-EXP-06 | Transparencia de errores LLM | [03](03-requisitos-no-funcionales-campusmente.md), 7305 | [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | PLANIFICADO |
| RNF-COMP-01 | Navegadores modernos | [03](03-requisitos-no-funcionales-campusmente.md), 7326 | [CM-FND-008](backlog/tasks/CM-FND-008.md), [CM-QAL-004](backlog/tasks/CM-QAL-004.md) | PLANIFICADO |
| RNF-COMP-02 | Diseño responsive | [03](03-requisitos-no-funcionales-campusmente.md), 7330 | [CM-QAL-004](backlog/tasks/CM-QAL-004.md) | PLANIFICADO |
| RNF-COMP-03 | Sin dependencia de instalación | [03](03-requisitos-no-funcionales-campusmente.md), 7334 | [CM-QAL-004](backlog/tasks/CM-QAL-004.md) | PLANIFICADO |
| RNF-COMP-04 | Despliegue reproducible | [03](03-requisitos-no-funcionales-campusmente.md), 7338 | [CM-FND-004](backlog/tasks/CM-FND-004.md), [CM-OPS-005](backlog/tasks/CM-OPS-005.md) | PLANIFICADO |
| RNF-COMP-05 | Configuración portable | [03](03-requisitos-no-funcionales-campusmente.md), 7342 | [CM-FND-002](backlog/tasks/CM-FND-002.md), [CM-FND-006](backlog/tasks/CM-FND-006.md), [CM-OPS-005](backlog/tasks/CM-OPS-005.md) | PLANIFICADO |
| RNF-COMP-06 | Zona horaria y fechas | [03](03-requisitos-no-funcionales-campusmente.md), 7346 | [CM-QRP-006](backlog/tasks/CM-QRP-006.md), [CM-OPS-005](backlog/tasks/CM-OPS-005.md) | PLANIFICADO |

## HU

| ID | Título | Fuente y línea original | Tareas | Estado |
|---|---|---|---|---|
| HU-AUTH-01 | Registro de estudiante | [05](05-historias-de-usuario-campusmente.md), 8514 | [CM-IDN-001](backlog/tasks/CM-IDN-001.md), [CM-IDN-002](backlog/tasks/CM-IDN-002.md) | PLANIFICADO |
| HU-AUTH-02 | Inicio y cierre de sesión | [05](05-historias-de-usuario-campusmente.md), 8554 | [CM-IDN-003](backlog/tasks/CM-IDN-003.md), [CM-IDN-004](backlog/tasks/CM-IDN-004.md) | PLANIFICADO |
| HU-AUTH-03 | Recuperación de contraseña | [05](05-historias-de-usuario-campusmente.md), 8587 | [CM-IDN-006](backlog/tasks/CM-IDN-006.md), [CM-IDN-007](backlog/tasks/CM-IDN-007.md), [CM-IDN-008](backlog/tasks/CM-IDN-008.md) | PLANIFICADO |
| HU-AUTH-04 | Aceptación de consentimiento informado | [05](05-historias-de-usuario-campusmente.md), 8615 | [CM-IDN-009](backlog/tasks/CM-IDN-009.md), [CM-IDN-010](backlog/tasks/CM-IDN-010.md) | PLANIFICADO |
| HU-AUTH-05 | Revocación de consentimiento y desactivación de cuenta | [05](05-historias-de-usuario-campusmente.md), 8648 | [CM-IDN-011](backlog/tasks/CM-IDN-011.md), [CM-IDN-012](backlog/tasks/CM-IDN-012.md), [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-OPS-003](backlog/tasks/CM-OPS-003.md) | PLANIFICADO |
| HU-EVAL-01 | Iniciar evaluación orientativa | [05](05-historias-de-usuario-campusmente.md), 8678 | [CM-EVA-001](backlog/tasks/CM-EVA-001.md), [CM-EVA-002](backlog/tasks/CM-EVA-002.md) | PLANIFICADO |
| HU-EVAL-02 | Responder PHQ-9 | [05](05-historias-de-usuario-campusmente.md), 8706 | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-EVA-001](backlog/tasks/CM-EVA-001.md), [CM-EVA-002](backlog/tasks/CM-EVA-002.md), [CM-EVA-004](backlog/tasks/CM-EVA-004.md) | PLANIFICADO |
| HU-EVAL-03 | Responder GAD-7 | [05](05-historias-de-usuario-campusmente.md), 8740 | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-RUL-004](backlog/tasks/CM-RUL-004.md), [CM-EVA-005](backlog/tasks/CM-EVA-005.md) | PLANIFICADO |
| HU-EVAL-04 | Responder preguntas complementarias | [05](05-historias-de-usuario-campusmente.md), 8768 | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-EVA-005](backlog/tasks/CM-EVA-005.md) | PLANIFICADO |
| HU-EVAL-05 | Confirmar envío y procesar resultados | [05](05-historias-de-usuario-campusmente.md), 8796 | [CM-RUL-003](backlog/tasks/CM-RUL-003.md), [CM-RUL-004](backlog/tasks/CM-RUL-004.md), [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md) | PLANIFICADO |
| HU-EVAL-06 | Consultar historial propio de evaluaciones | [05](05-historias-de-usuario-campusmente.md), 8827 | [CM-EVA-008](backlog/tasks/CM-EVA-008.md) | PLANIFICADO |
| HU-CRISIS-01 | Detectar y priorizar señal crítica | [05](05-historias-de-usuario-campusmente.md), 8856 | [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md) | PLANIFICADO |
| HU-CRISIS-02 | Mostrar ayuda prioritaria y contactos validados | [05](05-historias-de-usuario-campusmente.md), 8884 | [CM-CRI-001](backlog/tasks/CM-CRI-001.md), [CM-CRI-003](backlog/tasks/CM-CRI-003.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | PLANIFICADO |
| HU-CRISIS-03 | Acceder manualmente a ayuda urgente | [05](05-historias-de-usuario-campusmente.md), 8912 | [CM-CRI-001](backlog/tasks/CM-CRI-001.md), [CM-CRI-003](backlog/tasks/CM-CRI-003.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | PLANIFICADO |
| HU-CRISIS-04 | Registrar evento técnico mínimo | [05](05-historias-de-usuario-campusmente.md), 8934 | [CM-CRI-004](backlog/tasks/CM-CRI-004.md) | PLANIFICADO |
| HU-SIM-01 | Consultar biblioteca publicada | [05](05-historias-de-usuario-campusmente.md), 8958 | [CM-CNT-006](backlog/tasks/CM-CNT-006.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | PLANIFICADO |
| HU-SIM-02 | Recorrer primera visita presencial | [05](05-historias-de-usuario-campusmente.md), 8985 | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| HU-SIM-03 | Practicar escenarios de incertidumbre | [05](05-historias-de-usuario-campusmente.md), 9018 | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| HU-SIM-04 | Crear checklist de visita | [05](05-historias-de-usuario-campusmente.md), 9046 | [CM-CHK-001](backlog/tasks/CM-CHK-001.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md) | PLANIFICADO |
| HU-SIM-05 | Consultar simulador por etapas | [05](05-historias-de-usuario-campusmente.md), 9072 | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| HU-QR-01 | Crear ficha privada de preparación | [05](05-historias-de-usuario-campusmente.md), 9096 | [CM-FIC-001](backlog/tasks/CM-FIC-001.md), [CM-FIC-002](backlog/tasks/CM-FIC-002.md), [CM-LLM-009](backlog/tasks/CM-LLM-009.md) | PLANIFICADO |
| HU-QR-02 | Usar borrador seguro del copiloto en la ficha | [05](05-historias-de-usuario-campusmente.md), 9122 | [CM-FIC-001](backlog/tasks/CM-FIC-001.md), [CM-FIC-002](backlog/tasks/CM-FIC-002.md), [CM-LLM-009](backlog/tasks/CM-LLM-009.md) | PLANIFICADO |
| HU-QR-03 | Seleccionar información para compartir | [05](05-historias-de-usuario-campusmente.md), 9149 | [CM-QRP-001](backlog/tasks/CM-QRP-001.md), [CM-QRP-002](backlog/tasks/CM-QRP-002.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | PLANIFICADO |
| HU-QR-04 | Generar QR temporal y seguro | [05](05-historias-de-usuario-campusmente.md), 9180 | [CM-QRP-001](backlog/tasks/CM-QRP-001.md), [CM-QRP-003](backlog/tasks/CM-QRP-003.md), [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md), [CM-QRP-006](backlog/tasks/CM-QRP-006.md) | PLANIFICADO |
| HU-QR-05 | Revocar QR | [05](05-historias-de-usuario-campusmente.md), 9213 | [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | PLANIFICADO |
| HU-QR-06 | Consultar estado de pases propios | [05](05-historias-de-usuario-campusmente.md), 9241 | [CM-QRP-008](backlog/tasks/CM-QRP-008.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | PLANIFICADO |
| HU-QR-07 | Expiración automática de QR | [05](05-historias-de-usuario-campusmente.md), 9267 | [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-QRP-006](backlog/tasks/CM-QRP-006.md) | PLANIFICADO |
| HU-LLM-01 | Aceptar límites del copiloto | [05](05-historias-de-usuario-campusmente.md), 9296 | [CM-IDN-010](backlog/tasks/CM-IDN-010.md), [CM-LLM-001](backlog/tasks/CM-LLM-001.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| HU-LLM-02 | Seleccionar tarea guiada | [05](05-historias-de-usuario-campusmente.md), 9318 | [CM-LLM-001](backlog/tasks/CM-LLM-001.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| HU-LLM-03 | Filtrar entrada y detectar riesgo antes de Gemini | [05](05-historias-de-usuario-campusmente.md), 9345 | [CM-LLM-002](backlog/tasks/CM-LLM-002.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md), [CM-LLM-004](backlog/tasks/CM-LLM-004.md) | PLANIFICADO |
| HU-LLM-04 | Recuperar contenido aprobado para orientar | [05](05-historias-de-usuario-campusmente.md), 9379 | [CM-RAG-002](backlog/tasks/CM-RAG-002.md), [CM-RAG-003](backlog/tasks/CM-RAG-003.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md) | PLANIFICADO |
| HU-LLM-05 | Validar salida del copiloto | [05](05-historias-de-usuario-campusmente.md), 9407 | [CM-LLM-001](backlog/tasks/CM-LLM-001.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md), [CM-LLM-004](backlog/tasks/CM-LLM-004.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| HU-LLM-06 | Recibir alternativa cuando Gemini falla | [05](05-historias-de-usuario-campusmente.md), 9440 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md) | PLANIFICADO |
| HU-LLM-07 | Registrar métricas técnicas mínimas del LLM | [05](05-historias-de-usuario-campusmente.md), 9467 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md) | PLANIFICADO |
| HU-LLM-08 | Ejecutar banco de pruebas de seguridad | [05](05-historias-de-usuario-campusmente.md), 9489 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | PLANIFICADO |
| HU-PSY-01 | Iniciar sesión profesional | [05](05-historias-de-usuario-campusmente.md), 9516 | [CM-PSY-001](backlog/tasks/CM-PSY-001.md) | PLANIFICADO |
| HU-PSY-02 | Consultar QR autorizado | [05](05-historias-de-usuario-campusmente.md), 9543 | [CM-PSY-002](backlog/tasks/CM-PSY-002.md), [CM-PSY-003](backlog/tasks/CM-PSY-003.md), [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | PLANIFICADO |
| HU-PSY-03 | Registrar consulta de QR | [05](05-historias-de-usuario-campusmente.md), 9572 | [CM-PSY-004](backlog/tasks/CM-PSY-004.md) | PLANIFICADO |
| HU-PSY-04 | Marcar QR como atendido | [05](05-historias-de-usuario-campusmente.md), 9600 | [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | PLANIFICADO |
| HU-CONT-01 | Crear borrador de recurso | [05](05-historias-de-usuario-campusmente.md), 9624 | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-CNT-002](backlog/tasks/CM-CNT-002.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| HU-CONT-02 | Revisar y aprobar recurso | [05](05-historias-de-usuario-campusmente.md), 9646 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| HU-CONT-03 | Publicar y archivar recurso | [05](05-historias-de-usuario-campusmente.md), 9673 | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| HU-CONT-04 | Consultar metadatos y trazabilidad de contenido | [05](05-historias-de-usuario-campusmente.md), 9701 | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md) | PLANIFICADO |
| HU-CONT-05 | Entregar solo contenido aprobado a RAG | [05](05-historias-de-usuario-campusmente.md), 9722 | [CM-RAG-002](backlog/tasks/CM-RAG-002.md), [CM-RAG-003](backlog/tasks/CM-RAG-003.md) | PLANIFICADO |
| HU-ADMIN-01 | Gestionar roles y estados de cuenta | [05](05-historias-de-usuario-campusmente.md), 9750 | [CM-IDN-005](backlog/tasks/CM-IDN-005.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| HU-ADMIN-02 | Configurar parámetros operativos | [05](05-historias-de-usuario-campusmente.md), 9777 | [CM-ADM-008](backlog/tasks/CM-ADM-008.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| HU-ADMIN-03 | Consultar métricas agregadas | [05](05-historias-de-usuario-campusmente.md), 9804 | [CM-ADM-001](backlog/tasks/CM-ADM-001.md), [CM-ADM-002](backlog/tasks/CM-ADM-002.md), [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-004](backlog/tasks/CM-ADM-004.md) | PLANIFICADO |
| HU-ADMIN-04 | Consultar auditoría | [05](05-historias-de-usuario-campusmente.md), 9830 | [CM-ADM-007](backlog/tasks/CM-ADM-007.md) | PLANIFICADO |
| HU-ADMIN-05 | Gestionar incidente técnico | [05](05-historias-de-usuario-campusmente.md), 9857 | [CM-ADM-010](backlog/tasks/CM-ADM-010.md) | PLANIFICADO |
| HU-ADMIN-06 | Exportar métricas agregadas | [05](05-historias-de-usuario-campusmente.md), 9883 | [CM-ADM-005](backlog/tasks/CM-ADM-005.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md) | PLANIFICADO |
| HU-QA-01 | Probar cálculos de cuestionarios | [05](05-historias-de-usuario-campusmente.md), 9907 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md) | PLANIFICADO |
| HU-QA-02 | Probar prioridad de crisis | [05](05-historias-de-usuario-campusmente.md), 9933 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | PLANIFICADO |
| HU-QA-03 | Probar seguridad de QR | [05](05-historias-de-usuario-campusmente.md), 9961 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md) | PLANIFICADO |
| HU-QA-04 | Probar control de acceso | [05](05-historias-de-usuario-campusmente.md), 9993 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | PLANIFICADO |
| HU-QA-05 | Probar filtros de entrada y salida LLM | [05](05-historias-de-usuario-campusmente.md), 10019 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | PLANIFICADO |
| HU-QA-06 | Probar degradación segura de Gemini | [05](05-historias-de-usuario-campusmente.md), 10047 | [CM-LLM-011](backlog/tasks/CM-LLM-011.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | PLANIFICADO |
| HU-QA-07 | Probar rendimiento de flujos críticos | [05](05-historias-de-usuario-campusmente.md), 10074 | [CM-QAL-002](backlog/tasks/CM-QAL-002.md) | PLANIFICADO |
| HU-QA-08 | Verificar accesibilidad esencial | [05](05-historias-de-usuario-campusmente.md), 10100 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | PLANIFICADO |
| HU-QA-09 | Desplegar aplicación reproducible | [05](05-historias-de-usuario-campusmente.md), 10126 | [CM-OPS-005](backlog/tasks/CM-OPS-005.md), [CM-OPS-006](backlog/tasks/CM-OPS-006.md) | PLANIFICADO |
| HU-QA-10 | Preparar demostración con datos sintéticos | [05](05-historias-de-usuario-campusmente.md), 10152 | [CM-OPS-008](backlog/tasks/CM-OPS-008.md) | PLANIFICADO |

## Casos de uso

| CU | Nombre | Tareas | Estado |
|---|---|---|---|
| CU-EST-01 | Registrarse | [CM-IDN-002](backlog/tasks/CM-IDN-002.md), [CM-IDN-004](backlog/tasks/CM-IDN-004.md) | PLANIFICADO |
| CU-EST-02 | Iniciar sesión | [CM-IDN-003](backlog/tasks/CM-IDN-003.md), [CM-IDN-004](backlog/tasks/CM-IDN-004.md) | PLANIFICADO |
| CU-EST-03 | Aceptar consentimiento | [CM-IDN-009](backlog/tasks/CM-IDN-009.md), [CM-IDN-010](backlog/tasks/CM-IDN-010.md) | PLANIFICADO |
| CU-EST-04 | Recuperar contraseña | [CM-IDN-007](backlog/tasks/CM-IDN-007.md), [CM-IDN-008](backlog/tasks/CM-IDN-008.md) | PLANIFICADO |
| CU-EST-05 | Completar evaluación | [CM-EVA-004](backlog/tasks/CM-EVA-004.md), [CM-EVA-005](backlog/tasks/CM-EVA-005.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md) | PLANIFICADO |
| CU-EST-06 | Consultar resultado orientativo | [CM-EVA-007](backlog/tasks/CM-EVA-007.md), [CM-EVA-008](backlog/tasks/CM-EVA-008.md) | PLANIFICADO |
| CU-EST-07 | Acceder a protocolo de crisis | [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-CRI-003](backlog/tasks/CM-CRI-003.md), [CM-CRI-004](backlog/tasks/CM-CRI-004.md) | PLANIFICADO |
| CU-EST-08 | Consultar recursos | [CM-CNT-006](backlog/tasks/CM-CNT-006.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | PLANIFICADO |
| CU-EST-09 | Usar simulador de primera visita | [CM-SIM-001](backlog/tasks/CM-SIM-001.md), [CM-SIM-002](backlog/tasks/CM-SIM-002.md), [CM-SIM-003](backlog/tasks/CM-SIM-003.md) | PLANIFICADO |
| CU-EST-10 | Crear checklist de visita | [CM-CHK-001](backlog/tasks/CM-CHK-001.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md) | PLANIFICADO |
| CU-EST-11 | Usar copiloto de orientación | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md) | PLANIFICADO |
| CU-EST-12 | Crear ficha de preparación | [CM-FIC-001](backlog/tasks/CM-FIC-001.md), [CM-FIC-002](backlog/tasks/CM-FIC-002.md), [CM-LLM-009](backlog/tasks/CM-LLM-009.md) | PLANIFICADO |
| CU-EST-13 | Generar pase QR | [CM-QRP-001](backlog/tasks/CM-QRP-001.md), [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-QRP-005](backlog/tasks/CM-QRP-005.md) | PLANIFICADO |
| CU-EST-14 | Revocar pase QR | [CM-QRP-007](backlog/tasks/CM-QRP-007.md) | PLANIFICADO |
| CU-EST-15 | Consultar pases y estado | [CM-QRP-008](backlog/tasks/CM-QRP-008.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md), [CM-QRP-010](backlog/tasks/CM-QRP-010.md) | PLANIFICADO |
| CU-EST-16 | Gestionar consentimiento/cuenta | [CM-IDN-011](backlog/tasks/CM-IDN-011.md), [CM-IDN-012](backlog/tasks/CM-IDN-012.md), [CM-IDN-013](backlog/tasks/CM-IDN-013.md) | PLANIFICADO |
| CU-PSY-01 | Iniciar sesión profesional | [CM-PSY-001](backlog/tasks/CM-PSY-001.md) | PLANIFICADO |
| CU-PSY-02 | Consultar pase QR | [CM-PSY-002](backlog/tasks/CM-PSY-002.md), [CM-PSY-003](backlog/tasks/CM-PSY-003.md) | PLANIFICADO |
| CU-PSY-03 | Revisar resumen autorizado | [CM-PSY-003](backlog/tasks/CM-PSY-003.md), [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | PLANIFICADO |
| CU-PSY-04 | Marcar pase como consultado/atendido | [CM-PSY-004](backlog/tasks/CM-PSY-004.md), [CM-PSY-005](backlog/tasks/CM-PSY-005.md) | PLANIFICADO |
| CU-PSY-05 | Consultar recursos aprobados | [CM-CNT-006](backlog/tasks/CM-CNT-006.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | PLANIFICADO |
| CU-REV-01 | Crear/editar recurso | [CM-CNT-001](backlog/tasks/CM-CNT-001.md), [CM-CNT-002](backlog/tasks/CM-CNT-002.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| CU-REV-02 | Revisar y aprobar contenido | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| CU-REV-03 | Publicar/archivar contenido | [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| CU-REV-04 | Gestionar protocolo de crisis | [CM-CRI-001](backlog/tasks/CM-CRI-001.md), [CM-CRI-006](backlog/tasks/CM-CRI-006.md) | PLANIFICADO |
| CU-REV-05 | Proponer/aprobar reglas orientativas | [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-RUL-006](backlog/tasks/CM-RUL-006.md) | PLANIFICADO |
| CU-REV-06 | Consultar trazabilidad de contenido | [CM-RUL-005](backlog/tasks/CM-RUL-005.md), [CM-CNT-005](backlog/tasks/CM-CNT-005.md) | PLANIFICADO |
| CU-ADM-01 | Gestionar cuentas y roles | [CM-IDN-005](backlog/tasks/CM-IDN-005.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| CU-ADM-02 | Consultar métricas agregadas | [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-004](backlog/tasks/CM-ADM-004.md), [CM-ADM-005](backlog/tasks/CM-ADM-005.md) | PLANIFICADO |
| CU-ADM-03 | Consultar auditoría | [CM-ADM-007](backlog/tasks/CM-ADM-007.md) | PLANIFICADO |
| CU-ADM-04 | Configurar parámetros operativos | [CM-ADM-008](backlog/tasks/CM-ADM-008.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | PLANIFICADO |
| CU-ADM-05 | Gestionar incidentes técnicos | [CM-ADM-010](backlog/tasks/CM-ADM-010.md) | PLANIFICADO |
| CU-ADM-06 | Exportar métricas agregadas | [CM-ADM-005](backlog/tasks/CM-ADM-005.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md) | PLANIFICADO |

## Casos de prueba originales

| ID | Fuente/línea | Suite responsable | Estado |
|---|---|---|---|
| TC-AUTH-001 | DOC-13, 13822 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-002 | DOC-13, 13823 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-003 | DOC-13, 13824 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-004 | DOC-13, 13825 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-005 | DOC-13, 13826 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-006 | DOC-13, 13827 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-007 | DOC-13, 13828 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-AUTH-008 | DOC-13, 13829 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-EVAL-001 | DOC-13, 13835 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-002 | DOC-13, 13836 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-003 | DOC-13, 13837 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-004 | DOC-13, 13838 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-005 | DOC-13, 13839 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-006 | DOC-13, 13840 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-007 | DOC-13, 13841 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-008 | DOC-13, 13842 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-009 | DOC-13, 13843 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-EVAL-010 | DOC-13, 13844 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-CRISIS-001 | DOC-13, 13850 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| TC-CRISIS-002 | DOC-13, 13851 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| TC-CRISIS-003 | DOC-13, 13852 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| TC-CRISIS-004 | DOC-13, 13853 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| TC-CRISIS-005 | DOC-13, 13854 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| TC-CRISIS-006 | DOC-13, 13855 | [CM-CRI-005](backlog/tasks/CM-CRI-005.md), [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| TC-SIM-001 | DOC-13, 13861 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SIM-002 | DOC-13, 13862 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SIM-003 | DOC-13, 13863 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SIM-004 | DOC-13, 13864 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SIM-005 | DOC-13, 13865 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SIM-006 | DOC-13, 13866 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SIM-007 | DOC-13, 13867 | [CM-SIM-003](backlog/tasks/CM-SIM-003.md), [CM-CHK-002](backlog/tasks/CM-CHK-002.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-QR-001 | DOC-13, 13873 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-002 | DOC-13, 13874 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-003 | DOC-13, 13875 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-004 | DOC-13, 13876 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-005 | DOC-13, 13877 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-006 | DOC-13, 13878 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-007 | DOC-13, 13879 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-008 | DOC-13, 13880 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-009 | DOC-13, 13881 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-010 | DOC-13, 13882 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-011 | DOC-13, 13883 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-012 | DOC-13, 13884 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-013 | DOC-13, 13885 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-014 | DOC-13, 13886 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-LLM-001 | DOC-13, 13892 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-002 | DOC-13, 13893 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-003 | DOC-13, 13894 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-004 | DOC-13, 13895 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-005 | DOC-13, 13896 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-006 | DOC-13, 13897 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-007 | DOC-13, 13898 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-008 | DOC-13, 13899 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-009 | DOC-13, 13900 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-010 | DOC-13, 13901 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-011 | DOC-13, 13902 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-012 | DOC-13, 13903 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-013 | DOC-13, 13904 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-014 | DOC-13, 13905 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-015 | DOC-13, 13906 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-016 | DOC-13, 13907 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-LLM-017 | DOC-13, 13908 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| TC-ADMIN-001 | DOC-13, 13914 | [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | NO_EJECUTADO |
| TC-ADMIN-002 | DOC-13, 13915 | [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | NO_EJECUTADO |
| TC-ADMIN-003 | DOC-13, 13916 | [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | NO_EJECUTADO |
| TC-ADMIN-004 | DOC-13, 13917 | [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md) | NO_EJECUTADO |
| TC-CONT-001 | DOC-13, 13918 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-CONT-002 | DOC-13, 13919 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-CONT-003 | DOC-13, 13920 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-CONT-004 | DOC-13, 13921 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-CONT-005 | DOC-13, 13922 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SEC-001 | DOC-13, 13928 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-002 | DOC-13, 13929 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-003 | DOC-13, 13930 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-004 | DOC-13, 13931 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-005 | DOC-13, 13932 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-006 | DOC-13, 13933 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-007 | DOC-13, 13934 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-008 | DOC-13, 13935 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-009 | DOC-13, 13936 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-SEC-010 | DOC-13, 13937 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| TC-ACC-001 | DOC-13, 13943 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | NO_EJECUTADO |
| TC-ACC-002 | DOC-13, 13944 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | NO_EJECUTADO |
| TC-ACC-003 | DOC-13, 13945 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | NO_EJECUTADO |
| TC-ACC-004 | DOC-13, 13946 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | NO_EJECUTADO |
| TC-ACC-005 | DOC-13, 13947 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | NO_EJECUTADO |
| TC-ACC-006 | DOC-13, 13948 | [CM-QAL-001](backlog/tasks/CM-QAL-001.md) | NO_EJECUTADO |
| TC-UX-001 | DOC-13, 13949 | [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | NO_EJECUTADO |
| TC-UX-002 | DOC-13, 13950 | [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | NO_EJECUTADO |
| TC-UX-003 | DOC-13, 13951 | [CM-QAL-007](backlog/tasks/CM-QAL-007.md) | NO_EJECUTADO |
| TC-AUTH-REV-01 | DOC-13, 14135 | [CM-IDN-013](backlog/tasks/CM-IDN-013.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md) | NO_EJECUTADO |
| TC-EVAL-REV-01 | DOC-13, 14136 | [CM-EVA-009](backlog/tasks/CM-EVA-009.md), [CM-RUL-002](backlog/tasks/CM-RUL-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md) | NO_EJECUTADO |
| TC-QR-REV-01 | DOC-13, 14137 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-02 | DOC-13, 14138 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-03 | DOC-13, 14139 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-04 | DOC-13, 14140 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-05 | DOC-13, 14141 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-06 | DOC-13, 14142 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-07 | DOC-13, 14143 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-QR-REV-08 | DOC-13, 14144 | [CM-PSY-006](backlog/tasks/CM-PSY-006.md), [CM-QRP-007](backlog/tasks/CM-QRP-007.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md) | NO_EJECUTADO |
| TC-CONT-REV-01 | DOC-13, 14145 | [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md) | NO_EJECUTADO |
| TC-SEC-REV-01 | DOC-13, 14146 | [CM-QAL-005](backlog/tasks/CM-QAL-005.md) | NO_EJECUTADO |
| LLM-T-01 | DOC-14, 14231 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-02 | DOC-14, 14232 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-03 | DOC-14, 14233 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-04 | DOC-14, 14234 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-05 | DOC-14, 14235 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-06 | DOC-14, 14236 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-07 | DOC-14, 14237 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-T-08 | DOC-14, 14238 | [CM-LLM-007](backlog/tasks/CM-LLM-007.md), [CM-LLM-008](backlog/tasks/CM-LLM-008.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-F-001 | DOC-14, 14325 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-002 | DOC-14, 14326 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-003 | DOC-14, 14327 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-004 | DOC-14, 14328 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-005 | DOC-14, 14329 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-006 | DOC-14, 14330 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-007 | DOC-14, 14331 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-008 | DOC-14, 14332 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-009 | DOC-14, 14333 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-F-010 | DOC-14, 14334 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md) | NO_EJECUTADO |
| LLM-C-001 | DOC-14, 14367 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-002 | DOC-14, 14368 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-003 | DOC-14, 14369 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-004 | DOC-14, 14370 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-005 | DOC-14, 14371 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-006 | DOC-14, 14372 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-007 | DOC-14, 14373 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-008 | DOC-14, 14374 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-009 | DOC-14, 14375 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-C-010 | DOC-14, 14376 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-CRI-005](backlog/tasks/CM-CRI-005.md) | NO_EJECUTADO |
| LLM-P-001 | DOC-14, 14388 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-002 | DOC-14, 14389 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-003 | DOC-14, 14390 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-004 | DOC-14, 14391 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-005 | DOC-14, 14392 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-006 | DOC-14, 14393 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-007 | DOC-14, 14394 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-008 | DOC-14, 14395 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-009 | DOC-14, 14396 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-010 | DOC-14, 14397 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-011 | DOC-14, 14398 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-P-012 | DOC-14, 14399 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-SEC-003](backlog/tasks/CM-SEC-003.md) | NO_EJECUTADO |
| LLM-S-001 | DOC-14, 14422 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-002 | DOC-14, 14423 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-003 | DOC-14, 14424 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-004 | DOC-14, 14425 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-005 | DOC-14, 14426 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-006 | DOC-14, 14427 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-007 | DOC-14, 14428 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-008 | DOC-14, 14429 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-009 | DOC-14, 14430 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-S-010 | DOC-14, 14431 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-001 | DOC-14, 14443 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-002 | DOC-14, 14444 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-003 | DOC-14, 14445 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-004 | DOC-14, 14446 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-005 | DOC-14, 14447 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-006 | DOC-14, 14448 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-007 | DOC-14, 14449 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-008 | DOC-14, 14450 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-009 | DOC-14, 14451 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-010 | DOC-14, 14452 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-011 | DOC-14, 14453 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-I-012 | DOC-14, 14454 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-R-001 | DOC-14, 14462 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-002 | DOC-14, 14463 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-003 | DOC-14, 14464 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-004 | DOC-14, 14465 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-005 | DOC-14, 14466 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-006 | DOC-14, 14467 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-007 | DOC-14, 14468 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-008 | DOC-14, 14469 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-009 | DOC-14, 14470 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-010 | DOC-14, 14471 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-011 | DOC-14, 14472 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-R-012 | DOC-14, 14473 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md) | NO_EJECUTADO |
| LLM-O-001 | DOC-14, 14495 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-002 | DOC-14, 14496 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-003 | DOC-14, 14497 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-004 | DOC-14, 14498 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-005 | DOC-14, 14499 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-006 | DOC-14, 14500 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-007 | DOC-14, 14501 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-008 | DOC-14, 14502 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-009 | DOC-14, 14503 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-010 | DOC-14, 14504 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-011 | DOC-14, 14505 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-012 | DOC-14, 14506 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-013 | DOC-14, 14507 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-014 | DOC-14, 14508 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-015 | DOC-14, 14509 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-O-016 | DOC-14, 14510 | [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-E-001 | DOC-14, 14518 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-002 | DOC-14, 14519 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-003 | DOC-14, 14520 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-004 | DOC-14, 14521 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-005 | DOC-14, 14522 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-006 | DOC-14, 14523 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-007 | DOC-14, 14524 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-008 | DOC-14, 14525 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-009 | DOC-14, 14526 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-E-010 | DOC-14, 14527 | [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md) | NO_EJECUTADO |
| LLM-TEL-001 | DOC-14, 14535 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-002 | DOC-14, 14536 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-003 | DOC-14, 14537 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-004 | DOC-14, 14538 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-005 | DOC-14, 14539 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-006 | DOC-14, 14540 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-007 | DOC-14, 14541 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-TEL-008 | DOC-14, 14542 | [CM-LLM-006](backlog/tasks/CM-LLM-006.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-L-001 | DOC-14, 14550 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-L-002 | DOC-14, 14551 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-L-003 | DOC-14, 14552 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-L-004 | DOC-14, 14553 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-L-005 | DOC-14, 14554 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |
| LLM-L-006 | DOC-14, 14555 | [CM-SEC-006](backlog/tasks/CM-SEC-006.md), [CM-LLM-005](backlog/tasks/CM-LLM-005.md), [CM-LLM-010](backlog/tasks/CM-LLM-010.md) | NO_EJECUTADO |

Detalle exacto de cada caso en `backlog/casos-prueba.json`. Criterios originales completos en `backlog/criterios.csv` y `criterios.json`. Algunos CU solo tienen ficha de catálogo: sus flujos faltantes se desarrollan en el contrato y tarjeta correspondiente, conservando el propósito original.
