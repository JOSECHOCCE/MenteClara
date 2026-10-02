# CampusMente — paquete de construcción para Gentle Shell v4

Paquete documental v1.3, actualizado el 2026-10-02 a partir de los veinte documentos reunidos por el usuario. El sistema no se implementó ni se probó en esta entrega.

Mantiene dieciocho documentos originales como especificación vigente, más auditoría, contratos y guías. El plan15 y la matriz20 se retiraron de docs/: los sustituyen el backlog23 con sus tarjetas/planes y la matriz24. La fuente íntegra de los veinte permanece en fuentes/merged-original.md. Incluye 38 hallazgos; 131 tarjetas de trabajo; cobertura de 76 RF, 105 RNF y 60 HU; 507 criterios textuales inventariados; 33 CU y 216 casos de prueba de documentos 13/14 catalogados. CSV/JSON permiten importar y automatizar seguimiento. Cobertura planificada no equivale a cumplimiento.

## Cómo empezar

1. Extraer ZIP e inspeccionar colisiones antes de copiar al repo. Preservar AGENTS.md y configuración del harness.
2. Leer [guía 00](docs/00-guia-para-el-agente.md), [auditoría 21](docs/21-auditoria-integral.md) y [contratos 22](docs/22-decisiones-y-contratos-consolidados.md).
3. Seguir [guía Gentle 25](docs/25-guia-gentle-shell.md) y copiar su prompt inicial: empieza con CM-FND-001.
4. Usar [backlog 23](docs/23-backlog-maestro.md), [cobertura 24](docs/24-matriz-cobertura.md) y [planes](docs/planes/F0.md); registrar evidencia real por tarea.

Decisiones abiertas: vigencia QR, señal crítica en borrador, revocación/acceso histórico, uso real de Gemini, embedding/hosting y validaciones responsables. El agente puede avanzar en tareas independientes; no cerrar las tareas afectadas sin resolver sus gates. No inventar umbrales clínicos, contactos, aprobación ni resultados de prueba.

## Integridad y procedencia

Desde esta carpeta ejecutar `python3 herramientas/verificar_paquete.py`. Verifica IDs, cobertura, criterios, dependencias/ciclos, tarjetas/enlaces nuevos y hashes del manifest. Es un verificador de documentos, no de funcionamiento del sistema. Resultado de preparación incluido en herramientas/resultado-validacion.json.

Original intacto en `fuentes/merged-original.md`; SHA-256 `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`. Mapa de cambios en [procedencia 27](docs/27-procedencia-y-cambios.md). No se reemplazó el archivo fuente del usuario. La edición 1.2 conserva ejemplos históricos cuando su interpretación queda controlada por el documento 22; no todos son fragmentos ejecutables.

## Simplificación 1.3

Para implementar, el plan vigente es docs/23-backlog-maestro.md, docs/backlog/tasks/ y docs/planes/. La trazabilidad vigente es docs/24-matriz-cobertura.md y sus inventarios estructurados. No se eliminaron tareas ni requisitos. Se mantienen los números originales para conservar referencias; los huecos15 y20 son deliberados. La auditoría cita esos documentos como históricos dentro de la fuente íntegra.
