# CM-QAL-005 — Auditar seguridad integrada y privacidad

Bloque: F9. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-EVA-009](CM-EVA-009.md), [CM-PSY-006](CM-PSY-006.md), [CM-LLM-010](CM-LLM-010.md), [CM-ADM-005](CM-ADM-005.md), [CM-IDN-013](CM-IDN-013.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-04](../../05-historias-de-usuario-campusmente.md), [RNF-SEC-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-03](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-04](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-07](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-09](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-10](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-12](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Matriz roles/IDOR CSRF CORS XSS token/secrets/logs/no-store y consentimiento; pruebas negativas independientes.

## Verificación de aceptación

Ningún fallo crítico abierto; reporte por control con evidencia real, sin declarar prueba de penetración profesional.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-01/CA-01 | Todas las páginas autenticadas y APIs se sirven mediante HTTPS. |
| RNF-SEC-01/CA-02 | Cookies de sesión usan las banderas `Secure`, `HttpOnly` y `SameSite` cuando aplique. |
| RNF-SEC-01/CA-03 | No se transmiten contraseñas, tokens QR ni claves de API por HTTP plano. |
| RNF-SEC-03/CA-01 | Un estudiante no puede acceder a rutas del psicólogo o administrador. |
| RNF-SEC-03/CA-02 | Un administrador no clínico no puede consultar respuestas individuales de cuestionarios. |
| RNF-SEC-03/CA-03 | Un psicólogo solo puede consultar pases QR válidos y consentidos. |
| RNF-SEC-03/CA-04 | Los cambios de rol son auditables. |
| RNF-SEC-04/CA-01 | Manipular una URL o petición no permite acceder a recursos de otro rol. |
| RNF-SEC-04/CA-02 | La API valida la propiedad de cada recurso antes de devolverlo. |
| RNF-SEC-04/CA-03 | Las pruebas incluyen intentos de IDOR (Insecure Direct Object Reference). |
| RNF-SEC-07/CA-01 | Formularios rechazan valores fuera de los rangos permitidos. |
| RNF-SEC-07/CA-02 | El texto del usuario no puede ejecutar scripts al visualizarse. |
| RNF-SEC-07/CA-03 | Las consultas a base de datos usan mecanismos parametrizados u ORM seguro. |
| RNF-SEC-07/CA-04 | Las cargas de archivos, si se incorporan en el futuro, se bloquearán hasta definir un control específico. |
| RNF-SEC-08/CA-01 | El QR no contiene nombre, correo, puntajes ni texto clínico en texto plano. |
| RNF-SEC-08/CA-02 | Un token revocado o expirado no permite recuperar información. |
| RNF-SEC-08/CA-03 | Se prueban intentos de enumeración y modificación de token. |
| RNF-SEC-08/CA-04 | La consulta del QR requiere además un rol de psicólogo autenticado. |
| RNF-SEC-09/CA-01 | El repositorio no contiene archivos `.env` reales ni claves activas. |
| RNF-SEC-09/CA-02 | Los secretos se excluyen mediante `.gitignore`. |
| RNF-SEC-09/CA-03 | La CI/CD utiliza secretos protegidos, no variables visibles en código. |
| RNF-SEC-10/CA-01 | Un fallo de base de datos no expone SQL ni credenciales. |
| RNF-SEC-10/CA-02 | Un error de Gemini no expone prompt de sistema, API key o detalles internos. |
| RNF-SEC-10/CA-03 | El detalle técnico se registra solo en logs protegidos. |
| RNF-SEC-12/CA-01 | La aplicación incluye una política de seguridad de contenido razonable para el entorno. |
| RNF-SEC-12/CA-02 | La interfaz no puede embeberse en iframes no autorizados. |
| HU-QA-04/CA-01 | Escenario: Aislamiento de evaluaciones Dado que dos estudiantes tienen evaluaciones distintas Cuando el primer estudiante intenta consultar identificador del segundo Entonces el backend deniega el acceso. |
| HU-QA-04/CA-02 | Escenario: Administrador no clínico Dado que un administrador sin permiso clínico intenta abrir información individual de evaluación Cuando realiza la solicitud Entonces el sistema deniega el acceso. |

## Superficies de edición propuestas

- `tests/security/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
