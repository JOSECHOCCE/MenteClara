# Adaptación a Gentle Shell v4 / Gentle-AI

Referencia pública consultada el 2026-10-02: release Gentle Shell v4.0.0 del 2026-10-01, commit `1f35ab1e4ff78f41ce6102cd961e7889a9f1cf69`; release fija Gentle-AI v4.0.0 (`ff77164d`). El usuario seleccionó versión actual. No se inspeccionó ni actualizó su instalación. Si runtime contradice esta base, registrar versión y adaptar documentación antes de actuar.

## Compatibilidad verificada

v4 utiliza ODD y retira SDD/OpenSpec. Las instrucciones de TDD aplican a cambios de comportamiento ejecutable, con comprobaciones proporcionales para documentación. Revisar requisitos de Node/Pi y diagnóstico en release oficial, sin copiar instalación antigua de un README. Este paquete no cambia modos ni instala paquetes automáticamente.

Fuente: [release v4](https://github.com/Gentleman-Programming/gentle-shell/releases/tag/v4.0.0). Para reconocer instalación usar las capacidades anunciadas por ella; `/gentle:status` y `/gentle:doctor` están documentados en [Gentle Shell](https://github.com/Gentleman-Programming/gentle-shell). Node ≥22.19.0 y Pi ≥0.99.1 son mínimos indicados por release, no versiones observadas aquí.

## Encaje del paquete

Copiar `docs/`, `herramientas/` y referencias necesarias al repo CampusMente en una rama de trabajo, tras inspeccionar colisiones. Mantener `fuentes/` como evidencia sin cargar todos sus contenidos en cada tarea. Preservar AGENTS.md/configuración nativa. La guía 00 define el dominio; el harness define la ejecución. Las tarjetas proponen superficies, no garantizan rutas reales.

Para trabajo sustancial, el plan ODD activo reside en `odd/tasks/<feature-name>.md`; contiene alcance, tareas, evidencia y siguiente paso. Engram, cuando esté disponible, conserva continuidad mediante la integración nativa. Estos archivos son planes/documentos preparados; no se crearon registros de ejecución ni se fingió memoria Engram.

Fuente: [orquestación Gentle-AI](https://github.com/Gentleman-Programming/gentle-ai/blob/main/docs/orchestrator.md). Reconfirmar convenciones con la versión instalada antes de escribir un plan activo.

## Unidad de trabajo

El orquestador mantiene contexto y dirige trabajo acotado. Cuando la instalación lo admita, exploración, implementación y verificación tienen roles diferenciados; tareas delegadas reciben objetivo, superficies editables y evidencia requerida. El backlog no ordena lanzar 131 agentes ni editar concurrentemente superficies compartidas. Resolver dependencia/integrar antes de abrir consumidor.

Fuente: [verificación delegada](https://github.com/Gentleman-Programming/gentle-ai/blob/main/docs/delegated-verification.md). Revisar nombres de roles y procedimiento exactos en el runtime; el paquete no inventa comandos ODD.

RDD/revisión nativa opera sobre el candidato real y sus controles. Una lista del paquete o una respuesta de un agente no sustituye autoridad, pruebas o permiso del entorno. No generar recibos/aprobaciones ficticios ni alterar modo para eludir revisión.

Fuente: [integración de revisión](https://github.com/Gentleman-Programming/gentle-ai/blob/main/docs/review-integration.md). Las decisiones de publicación/commit/revisión siguen las instrucciones reales del usuario y harness.

## Prompt inicial listo para copiar

> Vamos a construir CampusMente con el harness Gentle Shell instalado. Lee docs/00-guia-para-el-agente.md, docs/22-decisiones-y-contratos-consolidados.md y docs/planes/F0.md. Empieza únicamente con CM-FND-001. Inspecciona el repositorio y versiones, preserva AGENTS.md y configuración nativa y registra un informe verificable. No instales ni actualices el harness sin necesidad y autorización aplicable. Reconoce la versión actual antes de usar comandos. Prepara el plan ODD activo según las instrucciones nativas; no uses SDD/OpenSpec si está instalado v4. Después propone el siguiente conjunto listo según dependencias, sin declarar implementado el paquete documental.

## Prompt de continuación

> Retoma el plan ODD real y evidencia del último bloque. Contrasta docs/backlog/backlog.json con el código actual. Trabaja en la próxima tarea cuyos prerequisitos y gates estén cerrados; adapta superficies y comandos al repo. Verifica criterios originales y negativos, actualiza evidencia/estado y termina indicando siguiente tarea o bloqueo concreto. Conserva todo el alcance Should/Could para el cierre Fase 1.

## Prompt de revisión de bloque

> Revisa el diff/candidato actual con el procedimiento nativo configurado. Contrasta criterios y contratos contra implementación real y ejecuciones. Reporta defectos por tarea y requisito; distingue mock de integración real. No apruebes por cantidad de casillas ni reutilices evidencia de otro candidato. Actualiza plan/matriz con hechos y bloqueos, sin fabricar aprobación del harness.
