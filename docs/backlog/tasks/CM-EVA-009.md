# CM-EVA-009 — Verificar flujo evaluación/crisis y aislamiento

Bloque: F3. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-007](CM-EVA-007.md), [CM-EVA-008](CM-EVA-008.md), [CM-CRI-005](CM-CRI-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-01](../../05-historias-de-usuario-campusmente.md), [HU-QA-02](../../05-historias-de-usuario-campusmente.md), [HU-QA-04](../../05-historias-de-usuario-campusmente.md), [RNF-REL-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Pruebas con DB/navegador de drafts, cálculo, 422, inyección de ID, revocación y versiones; contrato independiente de implementación.

## Verificación de aceptación

Reporte evidencia por caso con commit/env; fallos bloquean cierre F3; contador llamadas proveedor cero.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-REL-08/CA-01 | El proyecto deberá incluir pruebas automatizadas para los componentes críticos: autenticación, RBAC, cálculo de cuestionarios, crisis, QR, filtros LLM y autorización de API. |
| HU-QA-01/CA-01 | Escenario: Puntajes límite Dado que se ejecutan pruebas unitarias de los cálculos Cuando se prueban respuestas mínimas, máximas e intermedias Entonces el resultado coincide con la suma esperada. |
| HU-QA-01/CA-02 | Escenario: Entradas inválidas Dado que una respuesta contiene valor fuera de rango Cuando se ejecuta cálculo Entonces el sistema rechaza la entrada y no produce puntaje válido. |
| HU-QA-02/CA-01 | Escenario: Crisis desde evaluación Dado que una prueba incluye respuesta crítica Cuando se procesa la evaluación Entonces se activa protocolo de crisis Y se verifica que no exista llamada a Gemini. |
| HU-QA-02/CA-02 | Escenario: Crisis desde copiloto Dado que una prueba incluye entrada crítica al copiloto Cuando se procesa la entrada Entonces se activa protocolo de crisis Y el adaptador Gemini no recibe la solicitud. |
| HU-QA-04/CA-01 | Escenario: Aislamiento de evaluaciones Dado que dos estudiantes tienen evaluaciones distintas Cuando el primer estudiante intenta consultar identificador del segundo Entonces el backend deniega el acceso. |
| HU-QA-04/CA-02 | Escenario: Administrador no clínico Dado que un administrador sin permiso clínico intenta abrir información individual de evaluación Cuando realiza la solicitud Entonces el sistema deniega el acceso. |

## Superficies de edición propuestas

- `tests/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
