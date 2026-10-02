# CM-QRP-003 — Generar token opaco y copia cifrada autenticada

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-001](CM-QRP-001.md), [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-04](../../02-requisitos-funcionales-campusmente.md), [RF-QR-08](../../02-requisitos-funcionales-campusmente.md), [RNF-SEC-08](../../03-requisitos-no-funcionales-campusmente.md), [HU-QR-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

32bytes aleatorios, SHA256 lookup y AES256GCM con nonce/tag/keyId; clave externa; renderer PNG codifica solo token.

## Verificación de aceptación

Decodificación no revela ID ni salud; canarios token/ciphertext no logueados; clave inválida rechazada.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-04/CA-01 | Decodificar el QR no revela datos psicológicos ni identidad. |
| RF-QR-04/CA-02 | El token no es predecible. |
| RF-QR-04/CA-03 | El token se asocia a un único pase y un único estudiante. |
| RF-QR-04/CA-04 | El QR puede descargarse o mostrarse en pantalla para su uso presencial. |
| RF-QR-08/CA-01 | Las pruebas de seguridad verifican que el contenido codificado no exponga datos de salud mental. |
| RF-QR-08/CA-02 | Las URLs, si se utilizan, no contienen información sensible ni identificadores previsibles. |
| RNF-SEC-08/CA-01 | El QR no contiene nombre, correo, puntajes ni texto clínico en texto plano. |
| RNF-SEC-08/CA-02 | Un token revocado o expirado no permite recuperar información. |
| RNF-SEC-08/CA-03 | Se prueban intentos de enumeración y modificación de token. |
| RNF-SEC-08/CA-04 | La consulta del QR requiere además un rol de psicólogo autenticado. |
| HU-QR-04/CA-01 | Escenario: Generación confirmada Dado que el estudiante seleccionó campos y aprobó la vista previa Cuando confirma la creación Entonces el sistema genera un pase activo y un QR con token opaco aleatorio Y muestra la vigencia del pase. |
| HU-QR-04/CA-02 | Escenario: Seguridad del contenido QR Dado que se decodifica el QR generado Cuando se inspecciona su contenido Entonces no se encuentran nombre, correo, puntajes, ficha ni respuestas psicológicas en texto plano. |
| HU-QR-04/CA-03 | Escenario: Error de generación Dado que ocurre un error al persistir el pase Cuando el sistema no puede confirmar creación completa Entonces no muestra un QR funcional parcial Y permite reintentar o cancelar. |

## Superficies de edición propuestas

- `apps/api/src/qr/infrastructure/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
