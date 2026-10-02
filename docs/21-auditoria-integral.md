# Auditoría integral de documentación — CampusMente v1.2

Fecha: 2026-10-02. Objeto: coherencia y preparación documental para construir toda Fase 1 con un agente.

Se ordenaron veinte documentos y se cruzaron alcance, actores, requisitos, HU, arquitectura/C4/ADR, datos/API, LLM/RAG, seguridad, pruebas, implementación, operación, manuales y trazabilidad. Se extrajeron los 241 IDs RF/RNF/HU y sus criterios textuales. Los hallazgos combinan inspección documental dirigida y comprobaciones estructurales. Esta auditoría no inspeccionó un repositorio del sistema ni ejecutó la aplicación; no acredita exactitud clínica, cumplimiento jurídico ni ausencia absoluta de otros defectos.

La documentación ofrece una base amplia, pero antes de esta consolidación no era una instrucción única de construcción: coexistían reglas históricas con adendas, contratos incompletos y dependencias invertidas. La cobertura documental se planificó para todo el alcance, incluyendo Should/Could. Su aceptación final dependerá de evidencia real.

| Severidad | Hallazgos |
|---|---|
| Alta | 26 |
| Media | 10 |
| Crítica | 2 |

## AUD-01 — Guía de entrada referenciada pero ausente del consolidado

Severidad: **Alta**. Tipo: Omisión. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-01](01-vision-y-definicion-campusmente.md) — búsqueda `00-guia-para-el-agente.md`; líneas originales: 4537; [DOC-20 histórico](../fuentes/merged-original.md) — búsqueda `00-guia-para-el-agente.md`; líneas originales: 32.

Tratamiento: Crear router, precedencia y primer bloque; preserva AGENTS del harness.

Tareas: [CM-FND-001](backlog/tasks/CM-FND-001.md).

## AUD-02 — Adendas conservan ejemplos y reglas antiguas en el cuerpo

Severidad: **Media**. Tipo: Inconsistencia. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `Revisión 1.1`; líneas originales: 399; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `Revisión 1.1`; líneas originales: 1424; [DOC-20 histórico](../fuentes/merged-original.md) — búsqueda `Revisión 1.1`; líneas originales: 30.

Tratamiento: Edición 1.2 con correcciones puntuales, precedencia y original separado; mapa de cambios.

Tareas: [CM-QAL-006](backlog/tasks/CM-QAL-006.md).

## AUD-03 — Cabecera 1.1 y control de versiones solo 1.0

Severidad: **Media**. Tipo: Inconsistencia. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-01](01-vision-y-definicion-campusmente.md) — búsqueda `Control de versiones`; líneas originales: sección por búsqueda; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `Control de versiones`; líneas originales: 391.

Tratamiento: Registrar consolidación 1.2 y procedencia, sin atribuir aprobación al autor.

Tareas: [CM-OPS-008](backlog/tasks/CM-OPS-008.md).

## AUD-04 — Prioridad podría interpretarse como permiso de excluir alcance

Severidad: **Alta**. Tipo: Ambigüedad. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `Could`; líneas originales: 5232, 5803, 6150; [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `Could`; líneas originales: sección por búsqueda; [DOC-15 histórico](../fuentes/merged-original.md) — búsqueda `Could`; líneas originales: sección por búsqueda.

Tratamiento: Todos RF/RNF/HU de Fase 1 permanecen; prioridad solo secuencia; evitar cierre MVP como cierre completo.

Tareas: [CM-FIN-001](backlog/tasks/CM-FIN-001.md).

## AUD-05 — Roadmaps y fases usan distintas agrupaciones

Severidad: **Media**. Tipo: Dependencia. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `roadmap`; líneas originales: 8458; [DOC-15 histórico](../fuentes/merged-original.md) — búsqueda `roadmap`; líneas originales: 14703, 14715, 14727.

Tratamiento: Unificar DAG por tareas y bloques F0–F11; Fase 1 es alcance total.

Tareas: [CM-FIN-001](backlog/tasks/CM-FIN-001.md).

## AUD-06 — Proveedor RAG depende de su consumidor LLM

Severidad: **Alta**. Tipo: Dependencia. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `HU-CONT-05`; líneas originales: 8506, 9722, 10221; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `HU-CONT-05`; líneas originales: sección por búsqueda; [DOC-15 histórico](../fuentes/merged-original.md) — búsqueda `HU-CONT-05`; líneas originales: sección por búsqueda.

Tratamiento: Contenido aprobado/publicado → indexación → retrieval → copiloto; contrato conjunto, sin ciclo.

Tareas: [CM-RAG-002](backlog/tasks/CM-RAG-002.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md), [CM-LLM-007](backlog/tasks/CM-LLM-007.md).

## AUD-07 — Simulador/biblioteca dependen de crear borrador sin completar publicación

Severidad: **Alta**. Tipo: Dependencia. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `HU-SIM-02`; líneas originales: 8985, 9025, 9053; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `HU-SIM-02`; líneas originales: sección por búsqueda; [DOC-15 histórico](../fuentes/merged-original.md) — búsqueda `HU-SIM-02`; líneas originales: sección por búsqueda.

Tratamiento: Exigir workflow aprobación/publicación antes de lectura; fuente institucional validada para piloto.

Tareas: [CM-CNT-004](backlog/tasks/CM-CNT-004.md), [CM-CNT-007](backlog/tasks/CM-CNT-007.md), [CM-SIM-001](backlog/tasks/CM-SIM-001.md).

## AUD-08 — Crisis depende del resultado aunque debe dominar el procesamiento

Severidad: **Crítica**. Tipo: Dependencia. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `HU-CRISIS-01`; líneas originales: 8476, 8856, 8891; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `HU-CRISIS-01`; líneas originales: sección por búsqueda; [DOC-15 histórico](../fuentes/merged-original.md) — búsqueda `HU-CRISIS-01`; líneas originales: sección por búsqueda.

Tratamiento: Compartir política determinista previa; evaluación/LLM consumen guard, sin Gemini y sin ciclo.

Tareas: [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-LLM-003](backlog/tasks/CM-LLM-003.md).

## AUD-09 — Roles/revisores relegados a administración tardía

Severidad: **Alta**. Tipo: Dependencia. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `asignación de rol`; líneas originales: 9523; [DOC-15 histórico](../fuentes/merged-original.md) — búsqueda `asignación de rol`; líneas originales: sección por búsqueda; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `asignación de rol`; líneas originales: 4501.

Tratamiento: Identidad y autorización antes de contenido, reglas y panel profesional; UI operativa posterior.

Tareas: [CM-IDN-005](backlog/tasks/CM-IDN-005.md), [CM-SEC-001](backlog/tasks/CM-SEC-001.md).

## AUD-10 — Borradores tienen requisito pero no HU propia ni desglose suficiente

Severidad: **Alta**. Tipo: Omisión. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `RF-EVAL-05`; líneas originales: 5417, 5463, 6374; [DOC-05](05-historias-de-usuario-campusmente.md) — búsqueda `RF-EVAL-05`; líneas originales: sección por búsqueda; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `RF-EVAL-05`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `RF-EVAL-05`; líneas originales: sección por búsqueda.

Tratamiento: Agregar create/read/patch/delete, CAS, versiones fijadas, retiro, reanudación y verificación.

Tareas: [CM-EVA-001](backlog/tasks/CM-EVA-001.md), [CM-EVA-002](backlog/tasks/CM-EVA-002.md), [CM-EVA-003](backlog/tasks/CM-EVA-003.md).

## AUD-11 — Solicitud de desactivación/eliminación no tiene API completa

Severidad: **Alta**. Tipo: Contrato incompleto. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `RF-AUTH-08`; líneas originales: 5312, 5394, 6324; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `RF-AUTH-08`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `RF-AUTH-08`; líneas originales: sección por búsqueda; [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `RF-AUTH-08`; líneas originales: sección por búsqueda.

Tratamiento: Contratos explícitos, estados de solicitud, cascade acceso y purga con evidencia.

Tareas: [CM-IDN-012](backlog/tasks/CM-IDN-012.md), [CM-OPS-003](backlog/tasks/CM-OPS-003.md).

## AUD-12 — Exportación CSV exigida sin ruta detallada

Severidad: **Media**. Tipo: Contrato incompleto. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `RF-ADMIN-05`; líneas originales: 6150, 6191; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `RF-ADMIN-05`; líneas originales: sección por búsqueda; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `RF-ADMIN-05`; líneas originales: sección por búsqueda.

Tratamiento: Ruta CSV con filtros/supresión idénticos al panel, neutralización de fórmulas y auditoría.

Tareas: [CM-ADM-005](backlog/tasks/CM-ADM-005.md), [CM-ADM-006](backlog/tasks/CM-ADM-006.md).

## AUD-13 — Rutas suplementarias sin DTO, estados, errores y permisos completos

Severidad: **Alta**. Tipo: Contrato incompleto. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `Contratos complementarios`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `Contratos complementarios`; líneas originales: 3034.

Tratamiento: Base técnica de 22 y tarea OpenAPI previa a código por flujo; comparación final de contratos.

Tareas: [CM-SEC-003](backlog/tasks/CM-SEC-003.md), [CM-QAL-006](backlog/tasks/CM-QAL-006.md).

## AUD-14 — Configuración versionada carece de catálogo/edición/revisión completos

Severidad: **Alta**. Tipo: Contrato incompleto. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `rule-configurations`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `rule-configurations`; líneas originales: 3050, 3051, 3052; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `rule-configurations`; líneas originales: sección por búsqueda.

Tratamiento: GET/detail/PATCH draft/submit-review/approve/publish/archive con revisión CAS y autorización.

Tareas: [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-RUL-006](backlog/tasks/CM-RUL-006.md).

## AUD-15 — Vinculación de instrumento/reglas no está desarrollada uniformemente en esquema

Severidad: **Alta**. Tipo: Contrato incompleto. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `versiones de instrumento`; líneas originales: sección por búsqueda; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `versiones de instrumento`; líneas originales: 1389; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `versiones de instrumento`; líneas originales: sección por búsqueda.

Tratamiento: IDs inmutables en draft/assessment/result y snapshots de referencia; retiro no recalifica historia.

Tareas: [CM-RUL-001](backlog/tasks/CM-RUL-001.md), [CM-EVA-001](backlog/tasks/CM-EVA-001.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md).

## AUD-16 — Política idempotente sin entidad/índice ni diseño del replay sensible

Severidad: **Alta**. Tipo: Omisión. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `idempotencia`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `idempotencia`; líneas originales: 1478, 1618, 1963.

Tratamiento: Record transaccional actor/ruta/keyhash/payloadhash/resultado/expiry; revisar autorización vigente antes de replay.

Tareas: [CM-SEC-005](backlog/tasks/CM-SEC-005.md), [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-PSY-003](backlog/tasks/CM-PSY-003.md).

## AUD-17 — Reset token sin persistencia explícita para uso único concurrente

Severidad: **Alta**. Tipo: Omisión. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `reset`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `reset`; líneas originales: 3039, 3065.

Tratamiento: Hash/expiry/consumedAt e invalidación de sesiones; correo capturado de demo primero.

Tareas: [CM-IDN-007](backlog/tasks/CM-IDN-007.md).

## AUD-18 — Eventos lectura/simulador e inicio directo insuficientemente definidos

Severidad: **Media**. Tipo: Omisión. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `métricas`; líneas originales: 455, 475, 1141; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `métricas`; líneas originales: 1441, 1518, 2804; [DOC-20 histórico](../fuentes/merged-original.md) — búsqueda `métricas`; líneas originales: 112, 129, 154.

Tratamiento: Catálogo, deduplicación y eventos mínimos; envío directo también cuenta inicio sin crear borrador ficticio.

Tareas: [CM-SIM-004](backlog/tasks/CM-SIM-004.md), [CM-ADM-001](backlog/tasks/CM-ADM-001.md), [CM-ADM-002](backlog/tasks/CM-ADM-002.md).

## AUD-19 — Campo seleccionable de QR sin fuente editable inequívoca

Severidad: **Alta**. Tipo: Ambigüedad. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `SELECTED_TOPICS`; líneas originales: 900; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `SELECTED_TOPICS`; líneas originales: sección por búsqueda.

Tratamiento: Fuente catalogada topics en ficha, IDs permitidos y label aprobado; no inferir de respuestas sensibles.

Tareas: [CM-FIC-001](backlog/tasks/CM-FIC-001.md), [CM-QRP-001](backlog/tasks/CM-QRP-001.md).

## AUD-20 — Alias de tareas no coincide con seis códigos autorizados

Severidad: **Media**. Tipo: Contradicción. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `ASK_ABOUT_PROCESS`; líneas originales: 1010; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `ASK_ABOUT_PROCESS`; líneas originales: sección por búsqueda; [DOC-14](14-casos-de-prueba-llm-campusmente.md) — búsqueda `ASK_ABOUT_PROCESS`; líneas originales: sección por búsqueda.

Tratamiento: Usar seis códigos de 10/11/14; eliminar alias antiguo del ejemplo, no agregar séptima tarea.

Tareas: [CM-LLM-001](backlog/tasks/CM-LLM-001.md).

## AUD-21 — Decisión de revisión y estado de versión se mezclan

Severidad: **Alta**. Tipo: Ambigüedad. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `CHANGES_REQUESTED`; líneas originales: 974; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `CHANGES_REQUESTED`; líneas originales: sección por búsqueda; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `CHANGES_REQUESTED`; líneas originales: sección por búsqueda.

Tratamiento: Estados canónicos; OBSERVADO/RECHAZADO son decisiones registradas y retornan DRAFT, sin aprobación vigente.

Tareas: [CM-CNT-003](backlog/tasks/CM-CNT-003.md), [CM-RUL-001](backlog/tasks/CM-RUL-001.md).

## AUD-22 — Diagrama de QR mezcla preview y pase/estados terminales

Severidad: **Alta**. Tipo: Contradicción. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-03](03-requisitos-no-funcionales-campusmente.md) — búsqueda `Borrador`; líneas originales: 6800, 7015, 7132; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `Borrador`; líneas originales: 1190, 1353, 1389; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `Borrador`; líneas originales: 2654, 3040, 3041.

Tratamiento: Preview independiente10 min; pase ACTIVE/CONSULTED→REVOKED o EXPIRED; atención no terminal.

Tareas: [CM-QRP-004](backlog/tasks/CM-QRP-004.md), [CM-PSY-003](backlog/tasks/CM-PSY-003.md).

## AUD-23 — TTL configurable frente a siete días fijos de revisión 1.1

Severidad: **Alta**. Tipo: Decisión pendiente. Estado: **PENDIENTE_DECISION**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `RF-ADMIN-06`; líneas originales: 6151, 6199; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `RF-ADMIN-06`; líneas originales: sección por búsqueda; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `RF-ADMIN-06`; líneas originales: sección por búsqueda; [DOC-20 histórico](../fuentes/merged-original.md) — búsqueda `RF-ADMIN-06`; líneas originales: sección por búsqueda.

Tratamiento: DEC-P01: no decidir alcance unilateral; demo provisional7 d; cambio política para nuevos pases no muta existentes.

Tareas: [CM-ADM-008](backlog/tasks/CM-ADM-008.md), [CM-ADM-009](backlog/tasks/CM-ADM-009.md).

## AUD-24 — Prohibición general de cámara frente a escaneo QR profesional

Severidad: **Alta**. Tipo: Contradicción. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-03](03-requisitos-no-funcionales-campusmente.md) — búsqueda `cámara`; líneas originales: 6653, 7431; [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `cámara`; líneas originales: sección por búsqueda; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `cámara`; líneas originales: 3957.

Tratamiento: Excluir sensado pasivo; permiso puntual explícito en panel, procesamiento local, sin conservar frames.

Tareas: [CM-PSY-002](backlog/tasks/CM-PSY-002.md), [CM-QAL-005](backlog/tasks/CM-QAL-005.md).

## AUD-25 — CSRF omite PUT aunque settings se modifica con PUT

Severidad: **Alta**. Tipo: Omisión. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `POST/PATCH/DELETE`; líneas originales: 3065; [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `POST/PATCH/DELETE`; líneas originales: sección por búsqueda.

Tratamiento: Toda escritura cookie POST/PUT/PATCH/DELETE con controles auth/bootstrap específicos.

Tareas: [CM-SEC-002](backlog/tasks/CM-SEC-002.md), [CM-ADM-008](backlog/tasks/CM-ADM-008.md).

## AUD-26 — Alternativa cámara requiere token que no se muestra en pantalla

Severidad: **Media**. Tipo: Ambigüedad. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-17](17-manual-de-usuario-campusmente.md) — búsqueda `token`; líneas originales: 16637, 16678, 16730; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `token`; líneas originales: 3917, 3918, 3957.

Tratamiento: Permitir imagenQR local/decodificación y pegado del contenido decodificado; jamás token público ni logs.

Tareas: [CM-PSY-002](backlog/tasks/CM-PSY-002.md), [CM-QRP-009](backlog/tasks/CM-QRP-009.md).

## AUD-27 — Revocación general no concreta acceso a historial ni cada finalidad

Severidad: **Alta**. Tipo: Decisión pendiente. Estado: **PENDIENTE_DECISION**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `revocar`; líneas originales: 5266, 5291, 5387; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `revocar`; líneas originales: 3061; [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `revocar`; líneas originales: 13247, 13248, 13428.

Tratamiento: DEC-P03 explicita tratamientos bloqueados y lectura propia; no prometer borrado por revocar; probar cascadas.

Tareas: [CM-IDN-011](backlog/tasks/CM-IDN-011.md), [CM-EVA-008](backlog/tasks/CM-EVA-008.md).

## AUD-28 — Error422 contiene guía útil y puede perderse en interceptor genérico

Severidad: **Alta**. Tipo: Contrato incompleto. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `422 CRISIS_ROUTED`; líneas originales: sección por búsqueda; [DOC-13](13-plan-de-pruebas-campusmente.md) — búsqueda `422 CRISIS_ROUTED`; líneas originales: 13850; [DOC-17](17-manual-de-usuario-campusmente.md) — búsqueda `422 CRISIS_ROUTED`; líneas originales: sección por búsqueda.

Tratamiento: Discriminated union con guidance y persistencia definida; UI prioriza crisis antes de tratamiento normal.

Tareas: [CM-CRI-004](backlog/tasks/CM-CRI-004.md), [CM-EVA-006](backlog/tasks/CM-EVA-006.md), [CM-EVA-007](backlog/tasks/CM-EVA-007.md).

## AUD-29 — Telemetría exige versión de prompt para bloqueo previo a seleccionarla

Severidad: **Media**. Tipo: Contrato incompleto. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `prompt_version`; líneas originales: 515, 1017, 1041; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `prompt_version`; líneas originales: 3716.

Tratamiento: promptVersionId opcional solo bloqueo temprano con motivo; nunca FK ficticia ni texto completo.

Tareas: [CM-LLM-006](backlog/tasks/CM-LLM-006.md).

## AUD-30 — Agregación no garantiza anonimato ni evita inferencia por complementos

Severidad: **Alta**. Tipo: Criterio no verificable. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `grupos`; líneas originales: sección por búsqueda; [DOC-20 histórico](../fuentes/merged-original.md) — búsqueda `grupos`; líneas originales: 112, 361.

Tratamiento: Min10 distintos solo demo; suprimir complementos/filtros peligrosos y aplicar mismo control CSV.

Tareas: [CM-ADM-003](backlog/tasks/CM-ADM-003.md), [CM-ADM-005](backlog/tasks/CM-ADM-005.md).

## AUD-31 — p95 solicitado frente a diez repeticiones/reportes de promedio

Severidad: **Media**. Tipo: Criterio no verificable. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-03](03-requisitos-no-funcionales-campusmente.md) — búsqueda `10 repeticiones`; líneas originales: sección por búsqueda; [DOC-13](13-plan-de-pruebas-campusmente.md) — búsqueda `10 repeticiones`; líneas originales: 13974.

Tratamiento: Protocolo exploratorio reproducible con warmup y ≥100 muestras; p50/p95/errores/datos brutos, sin afirmar capacidad institucional.

Tareas: [CM-QAL-002](backlog/tasks/CM-QAL-002.md).

## AUD-32 — Grafo CI incluye E2E/seguridad pero ejemplo workflow incompleto

Severidad: **Alta**. Tipo: Omisión. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-13](13-plan-de-pruebas-campusmente.md) — búsqueda `pipeline`; líneas originales: 14037, 14101; [DOC-16](16-despliegue-y-operacion-campusmente.md) — búsqueda `pipeline`; líneas originales: 15901.

Tratamiento: Workflow explícito E2E, DB, build, secret scan; PASS solo con ejecución real, no YAML presente.

Tareas: [CM-FND-010](backlog/tasks/CM-FND-010.md).

## AUD-33 — Modelo/dimensión/umbralretrieval/proveedor no cerrados

Severidad: **Alta**. Tipo: Decisión pendiente. Estado: **PENDIENTE_DECISION**.

Evidencia cruzada: [DOC-08](08-adr-campusmente.md) — búsqueda `embedding`; líneas originales: 12520, 12534, 12899; [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `embedding`; líneas originales: 988, 1350; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `embedding`; líneas originales: 3413, 3763, 3764; [DOC-16](16-despliegue-y-operacion-campusmente.md) — búsqueda `embedding`; líneas originales: 15714, 15715, 16257.

Tratamiento: ADR020 y calibración con corpus; mock no equivale a RAG real; credenciales faltantes bloquean smoke real.

Tareas: [CM-RAG-001](backlog/tasks/CM-RAG-001.md), [CM-RAG-004](backlog/tasks/CM-RAG-004.md), [CM-LLM-011](backlog/tasks/CM-LLM-011.md).

## AUD-34 — Disponibilidad crisis depende implícitamente de RAG/Gemini/contenido dinámico

Severidad: **Alta**. Tipo: Dependencia. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-06](06-arquitectura-software-campusmente.md) — búsqueda `protocolo`; líneas originales: 10560, 10883, 11023; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `protocolo`; líneas originales: 3169, 3595; [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `protocolo`; líneas originales: 13054, 13135, 13226; [DOC-16](16-despliegue-y-operacion-campusmente.md) — búsqueda `protocolo`; líneas originales: 15878.

Tratamiento: Guía fija versionada en runtime; DB ausente mensaje limitado sincero; mantener sesión requerida en Fase 1.

Tareas: [CM-CRI-003](backlog/tasks/CM-CRI-003.md), [CM-QAL-008](backlog/tasks/CM-QAL-008.md).

## AUD-35 — UsoQR/atendido puede interpretarse como efectividad clínica o asistencia confirmada

Severidad: **Alta**. Tipo: Criterio no verificable. Estado: **CORREGIDO_DOCUMENTALMENTE**.

Evidencia cruzada: [DOC-01](01-vision-y-definicion-campusmente.md) — búsqueda `atendido`; líneas originales: sección por búsqueda; [DOC-18](18-manual-administrador-y-profesional-campusmente.md) — búsqueda `atendido`; líneas originales: 4012, 4016; [DOC-20 histórico](../fuentes/merged-original.md) — búsqueda `atendido`; líneas originales: sección por búsqueda.

Tratamiento: Indicador operativo autodeclarado por profesional, sin causalidad ni validación institucional implícita.

Tareas: [CM-PSY-005](backlog/tasks/CM-PSY-005.md), [CM-ADM-003](backlog/tasks/CM-ADM-003.md).

## AUD-36 — Textos/reglas/contactos/instrumentos demo no prueban validez clínica, legal ni institucional

Severidad: **Crítica**. Tipo: Decisión pendiente. Estado: **PENDIENTE_VALIDACION**.

Evidencia cruzada: [DOC-01](01-vision-y-definicion-campusmente.md) — búsqueda `validación`; líneas originales: 4537, 4683, 4949; [DOC-08](08-adr-campusmente.md) — búsqueda `validación`; líneas originales: 12030, 12043, 12103; [DOC-12](12-seguridad-y-privacidad-campusmente.md) — búsqueda `validación`; líneas originales: 12978, 13006, 13094; [DOC-19](19-manual-demostracion-campusmente.md) — búsqueda `validación`; líneas originales: 16985, 17052, 17154.

Tratamiento: Tareas VAL reales separadas; no inventar firma/revisor/licencia ni publicar para piloto con sintéticos.

Tareas: [CM-VAL-001](backlog/tasks/CM-VAL-001.md), [CM-VAL-002](backlog/tasks/CM-VAL-002.md), [CM-VAL-003](backlog/tasks/CM-VAL-003.md).

## AUD-37 — Momento de detectar señal crítica en borrador no fijado de manera única

Severidad: **Alta**. Tipo: Decisión pendiente. Estado: **PENDIENTE_DECISION**.

Evidencia cruzada: [DOC-02](02-requisitos-funcionales-campusmente.md) — búsqueda `guardar`; líneas originales: 5465, 5603, 5741; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `guardar`; líneas originales: 2566, 3042; [DOC-11](11-arquitectura-llm-rag-campusmente.md) — búsqueda `guardar`; líneas originales: 3094.

Tratamiento: DEC-P02 propone actuar sobre dato crítico validado al guardar y al enviar; política determinista revisable; bloquear cierre hasta decisión.

Tareas: [CM-CRI-002](backlog/tasks/CM-CRI-002.md), [CM-EVA-002](backlog/tasks/CM-EVA-002.md).

## AUD-38 — Retenciones de adenda necesitan jobs/pruebas; respaldo puede conservar datos borrados

Severidad: **Media**. Tipo: Criterio no verificable. Estado: **POR_IMPLEMENTAR**.

Evidencia cruzada: [DOC-09](09-modelo-datos-campusmente.md) — búsqueda `retención`; líneas originales: 405, 432, 1158; [DOC-10](10-api-especificacion-campusmente.md) — búsqueda `retención`; líneas originales: sección por búsqueda; [DOC-16](16-despliegue-y-operacion-campusmente.md) — búsqueda `retención`; líneas originales: 15895, 16218.

Tratamiento: Separar10 min preview/24 hidempotencia/30 dlogs/7 dbackup demo; borrado y restauración impiden reaparición sin política aprobada.

Tareas: [CM-OPS-002](backlog/tasks/CM-OPS-002.md), [CM-OPS-003](backlog/tasks/CM-OPS-003.md).

## Condiciones para declarar construcción terminada

Cerrar cada contrato contra OpenAPI y cliente real; ejecutar verificaciones por criterio; resolver DEC-P01/P02/P03 y la política de uso del proveedor; integrar todos los bloques y manuales. Credenciales, destino y participantes faltantes se registran como bloqueos concretos. El despliegue remoto o piloto no se presume autorizado por esta auditoría.

El verificador del paquete demuestra integridad, cobertura planificada y ausencia de ciclos; no demuestra cumplimiento de requisitos en software.
