# CM-OPS-006 — Ejecutar despliegue y smoke remoto autorizado

Bloque: EXTERNO. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-OPS-001](CM-OPS-001.md), [CM-OPS-005](CM-OPS-005.md), [CM-QAL-005](CM-QAL-005.md).

Gates: DESTINO-AUTORIZADO. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [HU-QA-09](../../05-historias-de-usuario-campusmente.md), [RNF-SEC-01](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Publicar solo en destino autorizado con sintéticos; verificar HTTPS/cookies/CORS/reset/QR/RAG/fallback; rotación antes de exposición si incidente.

## Verificación de aceptación

URL y versión real registradas con smoke; sin destino autorizado BLOQUEADO; no inventar URL pública.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-01/CA-01 | Todas las páginas autenticadas y APIs se sirven mediante HTTPS. |
| RNF-SEC-01/CA-02 | Cookies de sesión usan las banderas `Secure`, `HttpOnly` y `SameSite` cuando aplique. |
| RNF-SEC-01/CA-03 | No se transmiten contraseñas, tokens QR ni claves de API por HTTP plano. |
| HU-QA-09/CA-01 | Escenario: Configuración externa Dado que existe un archivo de ejemplo de variables de entorno Cuando un desarrollador configura valores válidos Entonces puede ejecutar o desplegar el sistema sin modificar secretos en código. |
| HU-QA-09/CA-02 | Escenario: Sin secretos en repositorio Dado que se revisa el repositorio Cuando se busca por patrones de claves y archivos de entorno Entonces no se encuentran credenciales activas ni datos personales reales. |

## Superficies de edición propuestas

- `scripts/**`
- `docs/evidencias/**`
- `docs/operacion/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
