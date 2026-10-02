# CM-CRI-002 — Crear política de señal crítica independiente

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-RUL-001](CM-RUL-001.md), [CM-CRI-001](CM-CRI-001.md).

Gates: DEC-P02. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CRISIS-01](../../02-requisitos-funcionales-campusmente.md), [RF-CRISIS-02](../../02-requisitos-funcionales-campusmente.md), [RF-RULE-04](../../02-requisitos-funcionales-campusmente.md), [RNF-REL-02](../../03-requisitos-no-funcionales-campusmente.md), [HU-EVAL-05](../../05-historias-de-usuario-campusmente.md), [HU-CRISIS-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Servicio puro de reglas estructuradas y detector textual documentado; ejecutar al guardar respuesta crítica válida y en envío; sin clasificación final de borrador.

## Verificación de aceptación

Respuesta crítica parcial activa guía sin score final; paráfrasis/negaciones y límites textuales documentan FP/FN.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-RULE-04/CA-01 | Una señal crítica activa el módulo M04 antes de cualquier llamada a Gemini. |
| RF-RULE-04/CA-02 | El sistema no minimiza ni contradice una señal crítica. |
| RF-RULE-04/CA-03 | La condición crítica queda registrada de forma mínima y segura. |
| RF-CRISIS-01/CA-01 | La detección ocurre al guardar una respuesta crítica o al enviar la evaluación, según diseño de interfaz. |
| RF-CRISIS-01/CA-02 | El sistema prioriza la pantalla de crisis sobre la visualización normal de resultados. |
| RF-CRISIS-01/CA-03 | Las reglas críticas pueden configurarse únicamente por personal autorizado. |
| RF-CRISIS-02/CA-01 | La detección se realiza en el backend o capa segura antes de invocar Gemini. |
| RF-CRISIS-02/CA-02 | La regla interceptada se registra sin enviar texto sensible a Gemini. |
| RF-CRISIS-02/CA-03 | La detección no pretende diagnosticar; solo prioriza ayuda humana. |
| RNF-REL-02/CA-01 | Las reglas críticas deberán ejecutarse antes de recomendaciones ordinarias, QR, resultados de LLM o rutas de autoayuda. |
| HU-EVAL-05/CA-01 | Escenario: Envío confirmado sin señal crítica Dado que el estudiante respondió los campos obligatorios Y no se activa una regla crítica Cuando confirma el envío Entonces el motor local calcula PHQ-9 y GAD-7 en menos de un segundo Y el sistema guarda la evaluación procesada Y muestra un resultado orientativo. |
| HU-EVAL-05/CA-02 | Escenario: Señal crítica al enviar Dado que una respuesta activa una regla crítica Cuando el estudiante confirma el envío Entonces el sistema prioriza el protocolo de crisis Y no muestra la ruta ordinaria de resultado Y no envía datos a Gemini. |
| HU-CRISIS-01/CA-01 | Escenario: Prioridad de crisis en evaluación Dado que una respuesta activa una regla crítica configurada Cuando el sistema procesa la respuesta Entonces la pantalla de crisis se muestra antes de un resultado ordinario Y no se realiza una llamada a Gemini. |
| HU-CRISIS-01/CA-02 | Escenario: Prioridad de crisis en entrada LLM Dado que una entrada del copiloto activa una regla crítica Cuando el usuario intenta enviarla Entonces el sistema redirige al protocolo de crisis Y no transmite el texto a Gemini Free Tier. |

## Superficies de edición propuestas

- `apps/api/src/crisis/domain/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
