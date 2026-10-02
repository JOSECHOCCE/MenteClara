# CM-SEC-002 — Proteger cookies, CORS y CSRF de escrituras

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-006](CM-FND-006.md), [CM-SEC-001](CM-SEC-001.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-01](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-05](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Definir orígenes exactos y GET /auth/csrf; cookies HttpOnly y política por entorno; validar CSRF/Origin en POST PUT PATCH DELETE y bootstrap/login/reset.

## Verificación de aceptación

Origen ajeno, token ausente y PUT sin CSRF fallan; SSR usa origen/URL correctos y navegador nunca resuelve api Docker.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-01/CA-01 | Todas las páginas autenticadas y APIs se sirven mediante HTTPS. |
| RNF-SEC-01/CA-02 | Cookies de sesión usan las banderas `Secure`, `HttpOnly` y `SameSite` cuando aplique. |
| RNF-SEC-01/CA-03 | No se transmiten contraseñas, tokens QR ni claves de API por HTTP plano. |
| RNF-SEC-05/CA-01 | El cierre de sesión invalida la sesión activa. |
| RNF-SEC-05/CA-02 | Una sesión expirada exige reautenticación. |
| RNF-SEC-05/CA-03 | No se almacenan tokens sensibles en almacenamiento local si se usa una alternativa segura basada en cookies HTTP-only. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `apps/web/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
