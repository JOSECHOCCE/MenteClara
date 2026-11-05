# CM-OPS-002 — Implementar respaldos y restauración

Bloque: F10. Estado inicial: **PLANIFICADO**. Estado final: **COMPLETADO**. Evidencia: `docs/evidencias/ops-002-backup-restore.md`.

## Preparación

Dependencias: [CM-FND-005](CM-FND-005.md), [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-DISP-05](../../03-requisitos-no-funcionales-campusmente.md), [RNF-DISP-06](../../03-requisitos-no-funcionales-campusmente.md), [RNF-PRI-05](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Scripts backup/restore cifrado/control acesso DB demo; retención7 d; verificación integridad sin exponer claves.

## Verificación de aceptación

Restaurar copia en DB temporal y comprobar muestras/FK; ensayar borrado/rotación con configuración demo.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-PRI-05/CA-01 | La política se documenta antes de piloto con datos reales. |
| RNF-PRI-05/CA-02 | Las solicitudes de eliminación/desactivación se registran. |
| RNF-PRI-05/CA-03 | Los backups, si existen, tienen una política de retención definida. |
| RNF-DISP-05/CA-01 | El sistema debería contar con un mecanismo documentado de respaldo de base de datos para el entorno que almacene información persistente. |
| RNF-DISP-06/CA-01 | El proyecto debería demostrar o documentar un procedimiento de restauración en un ambiente de prueba con datos ficticios. |

## Superficies de edición propuestas

- `scripts/**`
- `docs/operacion/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Evidencia:** `docs/evidencias/ops-002-backup-restore.md`.
- **Motor Implementado:** `scripts/db-backup-restore.mjs` (cifrado AES-256-GCM, orden topológico de FKs, hash SHA-256 de integridad, rotación a 7 días y sanitización de credenciales).
- **Política Documentada:** `docs/operacion/politica-respaldos-y-restauracion.md` (código POL-OPS-002-BCK, RPO < 24 h, RTO < 30 min).
- **Pruebas Automatizadas:** `apps/api/test/backup-restore.api.spec.ts` (12/12 pasadas).
- **Protección de Secretos:** Exclusiones de Git actualizadas en `.gitignore` para `backups/`, `*.dump`, `*.backup`, `*.enc`.
- **Siguiente tarea:** CM-OPS-003.
