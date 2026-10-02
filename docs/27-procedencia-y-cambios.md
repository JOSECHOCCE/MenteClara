# Procedencia y mapa de cambios

Original inalterado en `fuentes/merged-original.md`. La separación elimina únicamente separadores entre archivos; el original permite reconstruir el orden inicial. Se modificaron cabeceras/preámbulos, referencias de nombres, alias LLM, CSRF, dependencias seleccionadas, protocolo de medición, cámara profesional, máquina de estados QR, lista cerrada de campos compartibles y nulabilidad de telemetría previa al prompt. Las demás correcciones están expresadas en el suplemento22 y auditadas en el documento 21; no se pretende que cada ejemplo histórico sea código listo para copiar.

| ID | Edición ordenada | Línea inicial original | Final de intervalo | Hallazgos relacionados |
|---|---|---|---|---|
| DOC-01 | 01-vision-y-definicion-campusmente.md | 4507 | 5170 | AUD-01, AUD-03, AUD-35, AUD-36 |
| DOC-02 | 02-requisitos-funcionales-campusmente.md | 5171 | 6377 | AUD-04, AUD-10, AUD-11, AUD-12, AUD-15, AUD-23, AUD-27, AUD-37 |
| DOC-03 | 03-requisitos-no-funcionales-campusmente.md | 6378 | 7434 | AUD-22, AUD-24, AUD-31 |
| DOC-04 | 04-actores-y-casos-de-uso-campusmente.md | 7435 | 8348 |  |
| DOC-05 | 05-historias-de-usuario-campusmente.md | 8349 | 10342 | AUD-04, AUD-05, AUD-06, AUD-07, AUD-08, AUD-09, AUD-10 |
| DOC-06 | 06-arquitectura-software-campusmente.md | 10343 | 11328 | AUD-34 |
| DOC-07 | 07-vistas-c4-campusmente.md | 11329 | 11998 |  |
| DOC-08 | 08-adr-campusmente.md | 11999 | 12946 | AUD-33, AUD-36 |
| DOC-09 | 09-modelo-datos-campusmente.md | 370 | 1394 | AUD-02, AUD-03, AUD-07, AUD-10, AUD-11, AUD-13, AUD-14, AUD-15, AUD-16, AUD-17, AUD-18, AUD-19, AUD-20, AUD-21, AUD-22, AUD-23, AUD-29, AUD-33, AUD-38 |
| DOC-10 | 10-api-especificacion-campusmente.md | 1395 | 3068 | AUD-02, AUD-10, AUD-11, AUD-12, AUD-13, AUD-14, AUD-15, AUD-16, AUD-17, AUD-18, AUD-19, AUD-21, AUD-22, AUD-23, AUD-25, AUD-27, AUD-28, AUD-37, AUD-38 |
| DOC-11 | 11-arquitectura-llm-rag-campusmente.md | 3069 | 3839 | AUD-06, AUD-08, AUD-20, AUD-29, AUD-33, AUD-34, AUD-37 |
| DOC-12 | 12-seguridad-y-privacidad-campusmente.md | 12947 | 13591 | AUD-11, AUD-24, AUD-25, AUD-27, AUD-30, AUD-34, AUD-36 |
| DOC-13 | 13-plan-de-pruebas-campusmente.md | 13592 | 14151 | AUD-28, AUD-31, AUD-32 |
| DOC-14 | 14-casos-de-prueba-llm-campusmente.md | 14152 | 14701 | AUD-20 |
| DOC-15 histórico | Retirado de docs/; fuente íntegra en merged-original.md; reemplazo operativo: 23 + tarjetas/planes | 14702 | 15521 | AUD-04, AUD-05, AUD-06, AUD-07, AUD-08, AUD-09 |
| DOC-16 | 16-despliegue-y-operacion-campusmente.md | 15522 | 16262 | AUD-32, AUD-33, AUD-34, AUD-38 |
| DOC-17 | 17-manual-de-usuario-campusmente.md | 16263 | 16953 | AUD-26, AUD-28 |
| DOC-18 | 18-manual-administrador-y-profesional-campusmente.md | 3840 | 4506 | AUD-09, AUD-12, AUD-14, AUD-21, AUD-24, AUD-26, AUD-35 |
| DOC-19 | 19-manual-demostracion-campusmente.md | 16954 | 17589 | AUD-36 |
| DOC-20 histórico | Retirado de docs/; fuente íntegra en merged-original.md; reemplazo operativo: 24 + inventarios | 1 | 369 | AUD-01, AUD-02, AUD-18, AUD-23, AUD-30, AUD-35 |

## Cambio 1.3 — simplificación solicitada

Se retiraron de la documentación vigente los documentos15 y20. Su texto original permanece en fuentes/merged-original.md y sus posiciones se conservan en la tabla. Los archivos23/24, tarjetas y planes dirigen la implementación y cobertura actuales. No se renumeró ni se cambió el alcance; 131 tareas y 241 requisitos/HU permanecen. La fuente es inmutable.
