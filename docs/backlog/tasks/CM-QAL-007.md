# CM-QAL-007 — Comprobar transparencia y lenguaje del producto

Bloque: F9. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-007](CM-EVA-007.md), [CM-SIM-003](CM-SIM-003.md), [CM-LLM-008](CM-LLM-008.md), [CM-PSY-005](CM-PSY-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-USE-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-09](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-EXP-06](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Revisión de textos límite/local-LLM/fuentes/QR/errores; una tarea principal por vista y ayuda contextual; advertencia demo coherente.

## Verificación de aceptación

Checklist editorial con capturas; no diagnóstico ni promesas; usuario distingue local/mock/Gemini real.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-USE-01/CA-01 | La interfaz, recursos, resultados y mensajes de error deberán usar español claro, respetuoso y centrado en la persona. Se evitarán etiquetas, culpabilización, dramatización innecesaria o frases que invaliden la experiencia del usuario. |
| RNF-USE-02/CA-01 | Los resultados incluyen avisos de límites de interpretación. |
| RNF-USE-02/CA-02 | No se usan etiquetas como “diagnosticado con” o “tienes X”. |
| RNF-USE-08/CA-01 | La interfaz debería ofrecer textos breves de ayuda sobre consentimiento, evaluación, QR, simulador y límites del copiloto sin obligar al usuario a abandonar su tarea. |
| RNF-USE-09/CA-01 | Las pantallas deberán presentar una tarea principal por vista, agrupar información, evitar textos excesivamente densos y permitir retomar acciones pendientes. |
| RNF-EXP-01/CA-01 | El resultado de evaluación deberá mostrar que se basa en cuestionarios y reglas configuradas, explicar su naturaleza orientativa y sugerir acciones sin realizar diagnóstico. |
| RNF-EXP-02/CA-01 | La interfaz deberá distinguir entre resultados calculados por reglas deterministas locales y texto de orientación generado o asistido por LLM. |
| RNF-EXP-03/CA-01 | Antes de funciones sensibles y en resultados relevantes, CampusMente deberá comunicar que no sustituye evaluación profesional ni servicios de emergencia. |
| RNF-EXP-04/CA-01 | Los recursos y, cuando sea razonable, las respuestas LLM basadas en RAG deberían indicar el recurso o categoría de contenido que las sustentó, sin sobrecargar la experiencia de usuario. |
| RNF-EXP-05/CA-01 | Antes de crear QR, el sistema deberá mostrar exactamente qué campos verá el psicólogo, cuándo vence el pase y si puede revocarse. |
| RNF-EXP-06/CA-01 | Si el copiloto no puede responder por límite, falta de fuente o indisponibilidad, deberá explicarlo de manera clara y ofrecer alternativa, sin inventar contenido. |

## Superficies de edición propuestas

- `apps/web/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
