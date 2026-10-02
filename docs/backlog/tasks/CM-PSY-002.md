# CM-PSY-002 — Escanear QR e ingreso alternativo

Bloque: F6. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-PSY-001](CM-PSY-001.md), [CM-QRP-005](CM-QRP-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-PSY-02](../../02-requisitos-funcionales-campusmente.md), [RNF-PRI-01](../../03-requisitos-no-funcionales-campusmente.md), [HU-PSY-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Cámara solo con permiso explícito; alternativa pegar token decodificado o leer PNG local sin subida innecesaria; no guardar imagen en telemetría.

## Verificación de aceptación

Cámara denegada mantiene alternativa; payload token enviado por POST sin URL; tamaño/formato inválido seguro.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-PSY-02/CA-01 | El sistema permite ingreso manual si la cámara no está disponible. |
| RF-PSY-02/CA-02 | Un token inválido recibe respuesta genérica y no revela existencia de otro pase. |
| RNF-PRI-01/CA-01 | El registro no solicita datos no necesarios para el prototipo. |
| RNF-PRI-01/CA-02 | El QR comparte únicamente campos seleccionados explícitamente. |
| RNF-PRI-01/CA-03 | No se recopilan ubicación, contactos, micrófono, cámara, llamadas, SMS ni actividad externa del dispositivo. |
| HU-PSY-02/CA-01 | Escenario: Consulta válida Dado que el psicólogo está autenticado Y el estudiante presenta un QR activo y vigente Cuando el psicólogo lo escanea o ingresa el token Entonces el sistema valida rol, token, vigencia y estado Y muestra únicamente el resumen autorizado. |
| HU-PSY-02/CA-02 | Escenario: QR inválido o expirado Dado que el token no existe, fue revocado o expiró Cuando el psicólogo intenta consultarlo Entonces el sistema deniega acceso con un mensaje genérico Y no muestra ningún dato del resumen. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `packages/ui/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
