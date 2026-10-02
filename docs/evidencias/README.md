# Evidencias y estados

No existen pruebas ejecutadas del sistema en este paquete. El informe de integridad documental pertenece a `herramientas/resultado-validacion.json`.

Estados de tarea: PLANIFICADO, LISTO, EN_CURSO, BLOQUEADO, IMPLEMENTADO_SIN_VERIFICAR, VERIFICADO. VERIFICADO exige resultado real y evidencia para criterios aplicables; FIN001 valida el conjunto. No marcar VERIFICADO cuando proveedor real, runtime, participantes o destino falten.

Por ejecución registrar en archivo Markdown/JSON: taskId; requirementIds/criterionIds/testCaseIds; repo/candidato/commit real o diff identificable; fecha UTC; entorno y versiones; comando exacto; resultado y código de salida; artefactos/logs redactados; tipo MOCK/REAL/MANUAL; limitaciones; defectos; próxima acción. La aprobación/revisión nativa tiene su propia autoridad y no se fabrica aquí.

Formato sugerido de criterio: `{criterionId,status:"NO_EJECUTADO",evidence:[],candidate:null}`. Sustituir estado solamente tras observar ejecución. No anexar contraseñas, token QR, ficha, respuestas reales, keys o capturas sensibles.

Todo criterio original permanece en criterios.json. La matriz de ejecución se crea desde ese inventario al implementar; estas relaciones documentales no se cuentan como PASS. Evidencia caduca al cambiar comportamiento relevante o candidato; volver a comprobar según impacto, sin repetir todo por rutina.

## Simplificación 1.3

Para implementar, el plan vigente es docs/23-backlog-maestro.md, docs/backlog/tasks/ y docs/planes/. La trazabilidad vigente es docs/24-matriz-cobertura.md y sus inventarios estructurados. No se eliminaron tareas ni requisitos. Se mantienen los números originales para conservar referencias; los huecos15 y20 son deliberados. La auditoría cita esos documentos como históricos dentro de la fuente íntegra.
