# CM-PSY-003 — Consultar y vincular primer psicólogo atómicamente

Bloque: F6. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-006](CM-QRP-006.md), [CM-SEC-005](CM-SEC-005.md), [CM-PSY-001](CM-PSY-001.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-PSY-03](../../02-requisitos-funcionales-campusmente.md), [RF-PSY-04](../../02-requisitos-funcionales-campusmente.md), [RF-PSY-07](../../02-requisitos-funcionales-campusmente.md), [RNF-REL-07](../../03-requisitos-no-funcionales-campusmente.md), [HU-PSY-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST professional consult; fila bloqueada y binding en transacción; verificar rol/consent/TTL/revocación en cada lectura/replay.

## Verificación de aceptación

Dos psicólogos concurrentes solo uno recibe datos; mismo reabre; distinto403; revocado/expirado410; nunca campos extra.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-PSY-03/CA-01 | QR expirados, revocados o ya usados según política son rechazados. |
| RF-PSY-03/CA-02 | El sistema no muestra contenido si falla una condición de autorización. |
| RF-PSY-04/CA-01 | El panel no muestra conversaciones completas, respuestas crudas ni campos no seleccionados. |
| RF-PSY-04/CA-02 | El panel identifica que se trata de información orientativa y no diagnóstico. |
| RF-PSY-04/CA-03 | El psicólogo puede usar la información como contexto inicial, no como sustituto de entrevista clínica. |
| RF-PSY-07/CA-01 | Todas las rutas profesionales verifican autorización en el servidor. |
| RF-PSY-07/CA-02 | Los errores no revelan información sensible. |
| RNF-REL-07/CA-01 | Si dos psicólogos intentan consultar simultáneamente un QR todavía no vinculado, una transacción vincula exactamente al primero autorizado. El segundo no recibe el resumen; las nuevas consultas del mismo profesional se permiten durante la vigencia. |
| HU-PSY-02/CA-01 | Escenario: Consulta válida Dado que el psicólogo está autenticado Y el estudiante presenta un QR activo y vigente Cuando el psicólogo lo escanea o ingresa el token Entonces el sistema valida rol, token, vigencia y estado Y muestra únicamente el resumen autorizado. |
| HU-PSY-02/CA-02 | Escenario: QR inválido o expirado Dado que el token no existe, fue revocado o expiró Cuando el psicólogo intenta consultarlo Entonces el sistema deniega acceso con un mensaje genérico Y no muestra ningún dato del resumen. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `apps/api/src/professional/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
