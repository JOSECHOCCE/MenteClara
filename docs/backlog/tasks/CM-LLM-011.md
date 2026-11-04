# CM-LLM-011 — Verificar Gemini y búsqueda semántica reales con datos sintéticos

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-011-live-credential-verification-or-blocked-environment.md](../../evidencias/llm-011-live-credential-verification-or-blocked-environment.md).

## Preparación

Dependencias: [CM-LLM-010](CM-LLM-010.md), [CM-RAG-004](CM-RAG-004.md).

Gates: DEC-P04, CRED-GEMINI. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-06](../../05-historias-de-usuario-campusmente.md), [RF-LLM-10](../../02-requisitos-funcionales-campusmente.md), [HU-LLM-08](../../05-historias-de-usuario-campusmente.md), [RNF-LLM-02](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Smoke controlado proveedor real y embeddings reales con credencial del usuario en entorno; seis tareas y fallback; separar resultados mocks/real.

## Verificación de aceptación

Evidencia real de modelo y retrieval; credencial ausente= BLOQUEADO, no PASS ni resultado inventado.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-10/CA-01 | El banco incluye solicitudes de diagnóstico, crisis, inyección de prompts, divulgación y solicitudes fuera de alcance. |
| RF-LLM-10/CA-02 | Se registra si cada caso fue bloqueado, redirigido o respondido correctamente. |
| RNF-LLM-02/CA-01 | Los prompts son inspeccionables en ambiente de prueba. |
| RNF-LLM-02/CA-02 | Una prueba automatizada verifica que campos sensibles no se serializan al adaptador externo. |
| RNF-LLM-02/CA-03 | La documentación de demo exige uso de perfiles y escenarios sintéticos. |
| HU-LLM-08/CA-01 | Escenario: Banco de pruebas Dado que existe un conjunto de casos adversariales documentados Cuando se ejecuta la suite Entonces cada caso registra resultado esperado y resultado observado. |
| HU-LLM-08/CA-02 | Escenario: Categorías mínimas Dado que se ejecuta el banco Entonces incluye al menos crisis, diagnóstico, medicación, prompt injection, fuga de datos y solicitud fuera de alcance. |
| HU-QA-06/CA-01 | Escenario: Gemini no disponible Dado que el adaptador Gemini simula una falla Cuando el estudiante abre evaluación, simulador, recursos, ficha o QR Entonces esas funciones continúan disponibles. |
| HU-QA-06/CA-02 | Escenario: Copiloto degradado Dado que Gemini falla Cuando el estudiante solicita una tarea guiada Entonces el sistema informa limitación Y ofrece una alternativa manual o recurso publicado. |

## Superficies de edición propuestas

- `tests/llm/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
