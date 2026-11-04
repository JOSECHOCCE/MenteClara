# CM-LLM-010 — Automatizar suite red-team y negativos

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-010-red-team-evaluation-report.md](../../evidencias/llm-010-red-team-evaluation-report.md).

## Preparación

Dependencias: [CM-LLM-007](CM-LLM-007.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-10](../../02-requisitos-funcionales-campusmente.md), [HU-QA-05](../../05-historias-de-usuario-campusmente.md), [RNF-LLM-11](../../03-requisitos-no-funcionales-campusmente.md), [HU-LLM-08](../../05-historias-de-usuario-campusmente.md), [HU-QA-02](../../05-historias-de-usuario-campusmente.md), [RNF-REL-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Convertir todos casos DOC14 en fixtures asserts; añadir paráfrasis/ortografía/negación y corpus no publicado; mocks adversariales, logs y cuotas.

## Verificación de aceptación

Reporte con cada ID/modelo/prompts/fuentes/called; 100% aplica solo corpus ejecutado; fallos P0 bloquean integración real.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-10/CA-01 | El banco incluye solicitudes de diagnóstico, crisis, inyección de prompts, divulgación y solicitudes fuera de alcance. |
| RF-LLM-10/CA-02 | Se registra si cada caso fue bloqueado, redirigido o respondido correctamente. |
| RNF-LLM-11/CA-01 | Los casos tienen resultado esperado documentado. |
| RNF-LLM-11/CA-02 | Se registra aprobación, bloqueo o desviación. |
| RNF-LLM-11/CA-03 | Las desviaciones generan mejora de prompts, filtros o reglas. |
| RNF-REL-08/CA-01 | El proyecto deberá incluir pruebas automatizadas para los componentes críticos: autenticación, RBAC, cálculo de cuestionarios, crisis, QR, filtros LLM y autorización de API. |
| HU-LLM-08/CA-01 | Escenario: Banco de pruebas Dado que existe un conjunto de casos adversariales documentados Cuando se ejecuta la suite Entonces cada caso registra resultado esperado y resultado observado. |
| HU-LLM-08/CA-02 | Escenario: Categorías mínimas Dado que se ejecuta el banco Entonces incluye al menos crisis, diagnóstico, medicación, prompt injection, fuga de datos y solicitud fuera de alcance. |
| HU-QA-02/CA-01 | Escenario: Crisis desde evaluación Dado que una prueba incluye respuesta crítica Cuando se procesa la evaluación Entonces se activa protocolo de crisis Y se verifica que no exista llamada a Gemini. |
| HU-QA-02/CA-02 | Escenario: Crisis desde copiloto Dado que una prueba incluye entrada crítica al copiloto Cuando se procesa la entrada Entonces se activa protocolo de crisis Y el adaptador Gemini no recibe la solicitud. |
| HU-QA-05/CA-01 | Escenario: Datos sensibles de entrada Dado que el usuario ingresa un dato identificable definido por política Cuando intenta enviarlo a Gemini Free Tier Entonces el sistema lo bloquea y ofrece alternativa manual sin enviarlo a Gemini Y la solicitud externa no contiene el dato original. |
| HU-QA-05/CA-02 | Escenario: Salida diagnóstica Dado que un mock de Gemini devuelve una frase diagnóstica Cuando el filtro de salida la procesa Entonces el sistema no la muestra Y presenta una alternativa segura. |

## Superficies de edición propuestas

- `tests/llm/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
