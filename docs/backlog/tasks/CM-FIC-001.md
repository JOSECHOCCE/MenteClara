# CM-FIC-001 — Implementar ficha privada y control de revisión

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-010](CM-IDN-010.md), [CM-SEC-003](CM-SEC-003.md), [CM-FND-005](CM-FND-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-01](../../02-requisitos-funcionales-campusmente.md), [HU-QR-01](../../05-historias-de-usuario-campusmente.md), [HU-QR-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

CRUD fichas con texto límites revision y minimización; fijar source MANUAL/LLM_DRAFT/MIXED; no enviar contenido a proveedor.

## Verificación de aceptación

Todos los endpoints verifican dueño; XSS no se ejecuta; cambios incrementan revision para preview.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-01/CA-01 | La ficha contiene campos editables. |
| RF-QR-01/CA-02 | El estudiante puede guardar borrador, modificar o eliminar la ficha. |
| RF-QR-01/CA-03 | La ficha no es visible para psicólogos hasta que el estudiante cree y active un pase QR. |
| HU-QR-01/CA-01 | Escenario: Ficha manual Dado que el estudiante está autenticado Cuando abre la ficha de preparación Entonces puede escribir, editar, guardar o eliminar sus propios campos. |
| HU-QR-01/CA-02 | Escenario: Ficha privada Dado que el estudiante guardó una ficha Cuando un psicólogo o administrador ingresa al sistema Entonces no puede verla sin un QR creado y autorizado por el estudiante. |
| HU-QR-02/CA-01 | Escenario: Aplicar borrador Dado que el estudiante recibe un borrador permitido del copiloto Cuando selecciona usarlo en su ficha Entonces el sistema lo copia como texto editable Y no lo comparte automáticamente. |
| HU-QR-02/CA-02 | Escenario: Descartar borrador Dado que el estudiante no desea usar un borrador Cuando selecciona descartar Entonces el sistema no incorpora el texto a la ficha ni al QR. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `prisma/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
