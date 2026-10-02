# CM-FIC-002 — Construir ficha manual y privacidad visible

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FIC-001](CM-FIC-001.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-01](../../02-requisitos-funcionales-campusmente.md), [RNF-PRI-09](../../03-requisitos-no-funcionales-campusmente.md), [HU-QR-01](../../05-historias-de-usuario-campusmente.md), [HU-QR-02](../../05-historias-de-usuario-campusmente.md), [RNF-PRI-10](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Campos editables, guardado/descartar/eliminar y aviso privado; modo ocultar textos en pantalla; permitir crear sin evaluación.

## Verificación de aceptación

Navegador CRUD y confirmaciones; ficha nunca aparece a profesional sin pase; ocultar no borra.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-01/CA-01 | La ficha contiene campos editables. |
| RF-QR-01/CA-02 | El estudiante puede guardar borrador, modificar o eliminar la ficha. |
| RF-QR-01/CA-03 | La ficha no es visible para psicólogos hasta que el estudiante cree y active un pase QR. |
| RNF-PRI-09/CA-01 | Resultados y fichas no se muestran en notificaciones del navegador o vistas previas de correo. |
| RNF-PRI-09/CA-02 | Las pantallas sensibles no incluyen datos en URL. |
| RNF-PRI-09/CA-03 | El sistema ofrece un modo de ocultar/resumir información en pantalla cuando corresponda. |
| RNF-PRI-10/CA-01 | Los campos QR sensibles comienzan deseleccionados. |
| RNF-PRI-10/CA-02 | Los permisos elevados no se asignan automáticamente. |
| RNF-PRI-10/CA-03 | El historial de LLM no se comparte con psicólogos por defecto. |
| HU-QR-01/CA-01 | Escenario: Ficha manual Dado que el estudiante está autenticado Cuando abre la ficha de preparación Entonces puede escribir, editar, guardar o eliminar sus propios campos. |
| HU-QR-01/CA-02 | Escenario: Ficha privada Dado que el estudiante guardó una ficha Cuando un psicólogo o administrador ingresa al sistema Entonces no puede verla sin un QR creado y autorizado por el estudiante. |
| HU-QR-02/CA-01 | Escenario: Aplicar borrador Dado que el estudiante recibe un borrador permitido del copiloto Cuando selecciona usarlo en su ficha Entonces el sistema lo copia como texto editable Y no lo comparte automáticamente. |
| HU-QR-02/CA-02 | Escenario: Descartar borrador Dado que el estudiante no desea usar un borrador Cuando selecciona descartar Entonces el sistema no incorpora el texto a la ficha ni al QR. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
