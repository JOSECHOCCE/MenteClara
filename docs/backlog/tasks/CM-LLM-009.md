# CM-LLM-009 — Importar borrador general a ficha por confirmación

Bloque: F7. Estado inicial: **COMPLETADO**. Evidencia: [llm-009-sheet-isolation-and-editing-without-leakage.md](../../evidencias/llm-009-sheet-isolation-and-editing-without-leakage.md).

## Preparación

Dependencias: [CM-LLM-008](CM-LLM-008.md), [CM-FIC-002](CM-FIC-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-LLM-05](../../02-requisitos-funcionales-campusmente.md), [RF-QR-01](../../02-requisitos-funcionales-campusmente.md), [HU-QR-01](../../05-historias-de-usuario-campusmente.md), [HU-QR-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Plantilla general editable de preparación; preview local y confirmación antes de guardar ficha; textos personales nunca reenviados.

## Verificación de aceptación

Cancelar no escribe; editar conserva source correcto; proveedor no ve ficha completada.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-LLM-05/CA-01 | El estudiante puede editar cualquier texto generado. |
| RF-LLM-05/CA-02 | El texto no se comparte automáticamente. |
| RF-LLM-05/CA-03 | El estudiante puede guardar, descartar o usar la ficha para crear un QR. |
| RF-QR-01/CA-01 | La ficha contiene campos editables. |
| RF-QR-01/CA-02 | El estudiante puede guardar borrador, modificar o eliminar la ficha. |
| RF-QR-01/CA-03 | La ficha no es visible para psicólogos hasta que el estudiante cree y active un pase QR. |
| HU-QR-01/CA-01 | Escenario: Ficha manual Dado que el estudiante está autenticado Cuando abre la ficha de preparación Entonces puede escribir, editar, guardar o eliminar sus propios campos. |
| HU-QR-01/CA-02 | Escenario: Ficha privada Dado que el estudiante guardó una ficha Cuando un psicólogo o administrador ingresa al sistema Entonces no puede verla sin un QR creado y autorizado por el estudiante. |
| HU-QR-02/CA-01 | Escenario: Aplicar borrador Dado que el estudiante recibe un borrador permitido del copiloto Cuando selecciona usarlo en su ficha Entonces el sistema lo copia como texto editable Y no lo comparte automáticamente. |
| HU-QR-02/CA-02 | Escenario: Descartar borrador Dado que el estudiante no desea usar un borrador Cuando selecciona descartar Entonces el sistema no incorpora el texto a la ficha ni al QR. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `apps/api/src/qr/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
