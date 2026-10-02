# CM-QRP-005 — Construir selector, preview y generación QR

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-004](CM-QRP-004.md), [CM-FIC-002](CM-FIC-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-02](../../02-requisitos-funcionales-campusmente.md), [RF-QR-03](../../02-requisitos-funcionales-campusmente.md), [RF-QR-04](../../02-requisitos-funcionales-campusmente.md), [HU-QR-03](../../05-historias-de-usuario-campusmente.md), [HU-QR-04](../../05-historias-de-usuario-campusmente.md), [RNF-PRI-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-USE-04](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Pantallas selección y confirmación con resumen exacto/vigencia/voluntariedad; volver editar; PNG mostrar/descargar sin URL pública.

## Verificación de aceptación

Recorrido sin evaluación crea QR sin nivel; preview stale pide revisar otra vez; cancelar no crea.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-02/CA-01 | Cada campo compartible tiene control explícito de selección. |
| RF-QR-02/CA-02 | El sistema no preselecciona automáticamente contenido sensible no necesario. |
| RF-QR-02/CA-03 | El estudiante entiende qué verá el psicólogo antes de confirmar. |
| RF-QR-03/CA-01 | La vista previa coincide con lo que podrá consultar el psicólogo. |
| RF-QR-03/CA-02 | El sistema muestra vigencia y condiciones de uso del QR. |
| RF-QR-03/CA-03 | El estudiante puede regresar y editar antes de confirmar. |
| RF-QR-04/CA-01 | Decodificar el QR no revela datos psicológicos ni identidad. |
| RF-QR-04/CA-02 | El token no es predecible. |
| RF-QR-04/CA-03 | El token se asocia a un único pase y un único estudiante. |
| RF-QR-04/CA-04 | El QR puede descargarse o mostrarse en pantalla para su uso presencial. |
| RNF-PRI-04/CA-01 | No existe compartición automática de respuestas crudas, historial LLM ni ficha sin confirmación. |
| RNF-PRI-04/CA-02 | El pase puede revocarse según la política vigente. |
| RNF-PRI-04/CA-03 | El psicólogo ve exactamente el conjunto de campos autorizados. |
| RNF-USE-04/CA-01 | El usuario deberá poder revisar decisiones sensibles antes de confirmarlas: envío de evaluación, creación de QR, campos a compartir, revocación y eliminación. |
| HU-QR-03/CA-01 | Escenario: Selección granular Dado que el estudiante inicia la creación de un QR Cuando visualiza los campos compartibles Entonces puede seleccionar o deseleccionar cada campo de forma explícita. |
| HU-QR-03/CA-02 | Escenario: Campos sensibles por defecto Dado que se cargan los campos disponibles Cuando el estudiante no realiza ninguna selección Entonces el sistema no preselecciona respuestas crudas, historial LLM ni notas privadas. |
| HU-QR-03/CA-03 | Escenario: Vista previa Dado que el estudiante eligió campos Cuando solicita continuar Entonces el sistema muestra una vista previa exacta de lo que verá el psicólogo. |
| HU-QR-04/CA-01 | Escenario: Generación confirmada Dado que el estudiante seleccionó campos y aprobó la vista previa Cuando confirma la creación Entonces el sistema genera un pase activo y un QR con token opaco aleatorio Y muestra la vigencia del pase. |
| HU-QR-04/CA-02 | Escenario: Seguridad del contenido QR Dado que se decodifica el QR generado Cuando se inspecciona su contenido Entonces no se encuentran nombre, correo, puntajes, ficha ni respuestas psicológicas en texto plano. |
| HU-QR-04/CA-03 | Escenario: Error de generación Dado que ocurre un error al persistir el pase Cuando el sistema no puede confirmar creación completa Entonces no muestra un QR funcional parcial Y permite reintentar o cancelar. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `packages/ui/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
