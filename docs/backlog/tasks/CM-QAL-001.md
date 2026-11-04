# CM-QAL-001 — Verificar accesibilidad en todos los flujos

Bloque: F9. Estado inicial: **COMPLETADO**. Evidencia: [qal-001-accessibility-verification-and-audit.md](../../evidencias/qal-001-accessibility-verification-and-audit.md), [reporte-auditoria-accesibilidad-wcag.md](../../accesibilidad/reporte-auditoria-accesibilidad-wcag.md).

## Preparación

Dependencias: [CM-IDN-013](CM-IDN-013.md), [CM-EVA-009](CM-EVA-009.md), [CM-SIM-003](CM-SIM-003.md), [CM-CHK-002](CM-CHK-002.md), [CM-QRP-010](CM-QRP-010.md), [CM-PSY-006](CM-PSY-006.md), [CM-LLM-008](CM-LLM-008.md), [CM-ADM-009](CM-ADM-009.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-08](../../05-historias-de-usuario-campusmente.md), [RNF-ACC-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-02](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-07](../../03-requisitos-no-funcionales-campusmente.md), [RNF-ACC-08](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Revisión teclado/foco/labels/contraste/texto/zoom200/errores/alertas; automation y lector de pantalla manual; reparar bloqueos.

## Verificación de aceptación

Reporte por flujo y criterio, defectos corregidos o bloqueo; axe solo no acredita todo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-ACC-01/CA-01 | Todas las acciones principales deberán poder completarse usando únicamente teclado, incluyendo registro, evaluación, simulador, selección de campos QR y consulta profesional. |
| RNF-ACC-02/CA-01 | Los controles deberán tener etiquetas asociadas, jerarquía de encabezados coherente y elementos semánticos apropiados para lectores de pantalla. |
| RNF-ACC-03/CA-01 | Los estados, niveles y alertas no deberán depender solo del color. Deberán incluir texto, iconos o etiquetas y contraste suficiente. |
| RNF-ACC-04/CA-01 | La interfaz deberá conservar funcionalidad y legibilidad con zoom del navegador de al menos 200% en pantallas de escritorio y móviles compatibles. |
| RNF-ACC-05/CA-01 | Los modales, pantallas de crisis y validaciones deberán mover y restaurar el foco de forma predecible para navegación asistida. |
| RNF-ACC-06/CA-01 | Las imágenes, diagramas o escenas del simulador deberían contar con descripciones o alternativas textuales cuando transmitan información relevante. |
| RNF-ACC-07/CA-01 | Las preguntas de evaluación deberán indicar claramente obligatoriedad, opciones, estado seleccionado y errores asociados. |
| RNF-ACC-08/CA-01 | Los mensajes de error, confirmación y crisis deberán ser perceptibles para tecnologías asistivas y no desaparecer antes de que el usuario pueda revisarlos. |
| HU-QA-08/CA-01 | Escenario: Navegación por teclado Dado que el estudiante no usa ratón Cuando navega registro, evaluación, simulador y QR con teclado Entonces puede acceder a todos los controles esenciales en orden comprensible. |
| HU-QA-08/CA-02 | Escenario: Zoom Dado que el estudiante usa zoom de 200% Cuando abre las pantallas principales Entonces mantiene legibilidad y funcionalidad sin pérdida de controles esenciales. |

## Superficies de edición propuestas

- `tests/e2e/**`
- `packages/ui/**`
- `apps/web/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Evidencias registradas:**
  - [qal-001-accessibility-verification-and-audit.md](../../evidencias/qal-001-accessibility-verification-and-audit.md)
  - [reporte-auditoria-accesibilidad-wcag.md](../../accesibilidad/reporte-auditoria-accesibilidad-wcag.md)
- **Suite de pruebas:** `apps/web/src/app/accessibility.spec.tsx` (17 pruebas pasadas).
- **Defectos resueltos:** `DEF-ACC-01` (Escape en modal), `DEF-ACC-02` (aria-hidden decorativo).
- **Criterios cubiertos:** RNF-ACC-01 a RNF-ACC-08, HU-QA-08/CA-01, HU-QA-08/CA-02.
- **Riesgo:** `Risk: none`.
