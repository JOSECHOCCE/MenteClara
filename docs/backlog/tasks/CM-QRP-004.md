# CM-QRP-004 — Consumir preview y crear QR en transacción

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-002](CM-QRP-002.md), [CM-QRP-003](CM-QRP-003.md), [CM-SEC-005](CM-SEC-005.md), [CM-IDN-011](CM-IDN-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-04](../../02-requisitos-funcionales-campusmente.md), [RF-QR-05](../../02-requisitos-funcionales-campusmente.md), [RNF-REL-05](../../03-requisitos-no-funcionales-campusmente.md), [HU-QR-04](../../05-historias-de-usuario-campusmente.md), [HU-QR-07](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST /qr-passes acepta previewId/confirmed; validar dueño/10 min/revisiones/consent; consumir una vez y crear TTL10080min.

## Verificación de aceptación

Preview vieja409 y consumida no duplicada; rollback no deja pase parcial; reintento no reinicia expiración.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-04/CA-01 | Decodificar el QR no revela datos psicológicos ni identidad. |
| RF-QR-04/CA-02 | El token no es predecible. |
| RF-QR-04/CA-03 | El token se asocia a un único pase y un único estudiante. |
| RF-QR-04/CA-04 | El QR puede descargarse o mostrarse en pantalla para su uso presencial. |
| RF-QR-05/CA-01 | Un QR expirado no devuelve información. |
| RF-QR-05/CA-02 | El estudiante visualiza estado y fecha de vencimiento. |
| RF-QR-05/CA-03 | El sistema registra la expiración sin exponer contenido sensible. |
| RNF-REL-05/CA-01 | La creación, revocación y consulta de un QR debería ejecutarse de forma transaccional o consistente, evitando estados parcialmente guardados. |
| HU-QR-04/CA-01 | Escenario: Generación confirmada Dado que el estudiante seleccionó campos y aprobó la vista previa Cuando confirma la creación Entonces el sistema genera un pase activo y un QR con token opaco aleatorio Y muestra la vigencia del pase. |
| HU-QR-04/CA-02 | Escenario: Seguridad del contenido QR Dado que se decodifica el QR generado Cuando se inspecciona su contenido Entonces no se encuentran nombre, correo, puntajes, ficha ni respuestas psicológicas en texto plano. |
| HU-QR-04/CA-03 | Escenario: Error de generación Dado que ocurre un error al persistir el pase Cuando el sistema no puede confirmar creación completa Entonces no muestra un QR funcional parcial Y permite reintentar o cancelar. |
| HU-QR-07/CA-01 | Escenario: Pase expirado Dado que un pase superó su fecha de vigencia Cuando un psicólogo intenta consultarlo Entonces el sistema rechaza la consulta Y no muestra el resumen. |
| HU-QR-07/CA-02 | Escenario: Visualización de vigencia Dado que el estudiante generó un QR Cuando lo consulta en su panel Entonces ve fecha/hora de expiración y estado actual. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
