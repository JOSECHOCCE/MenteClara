# CM-QAL-008 — Verificar resiliencia y mantenimiento

Bloque: F9. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-LLM-005](CM-LLM-005.md), [CM-CRI-005](CM-CRI-005.md), [CM-ADM-010](CM-ADM-010.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-06](../../05-historias-de-usuario-campusmente.md), [RNF-DISP-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-07](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Caída Gemini/RAG/analítica y mantenimiento controlado; guía fija segura sin contradicción con sesión requerida; mecanismo ayuda caché privada explícito.

## Verificación de aceptación

Flujos centrales continúan en caída parcial; DB ausente estado claro sin inventar contacto; mantenimiento no se confunde con cierre clínico.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-DISP-01/CA-01 | La detección de crisis y visualización de rutas de ayuda deberán ejecutarse sin depender de Gemini, recuperación RAG o recursos externos no esenciales. |
| RNF-DISP-02/CA-01 | El cálculo de cuestionarios, resultados, simulador, biblioteca y gestión QR deberán permanecer funcionales cuando Gemini no responda. |
| RNF-DISP-03/CA-01 | El sistema deberá degradarse por capas:  ```text Falla Gemini → se desactiva solo copiloto y se ofrecen alternativas manuales. Falla RAG → se muestran recursos aprobados de forma directa. Falla analítica → evaluación, crisis y QR continúan. Falla módulo no crítico → se protege flujo de seguridad y orientación principal. ``` |
| RNF-DISP-04/CA-01 | Cuando una función no esté disponible, el sistema deberá informar con un mensaje comprensible y evitar exponer detalles técnicos, secretos o datos internos. |
| RNF-DISP-07/CA-01 | El sistema podría mostrar un aviso de mantenimiento y preservar páginas de ayuda crítica estáticas cuando exista mantenimiento programado. |
| HU-QA-06/CA-01 | Escenario: Gemini no disponible Dado que el adaptador Gemini simula una falla Cuando el estudiante abre evaluación, simulador, recursos, ficha o QR Entonces esas funciones continúan disponibles. |
| HU-QA-06/CA-02 | Escenario: Copiloto degradado Dado que Gemini falla Cuando el estudiante solicita una tarea guiada Entonces el sistema informa limitación Y ofrece una alternativa manual o recurso publicado. |

## Superficies de edición propuestas

- `tests/**`
- `apps/web/**`
- `apps/api/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
