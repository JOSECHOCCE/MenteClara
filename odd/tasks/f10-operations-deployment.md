# Bloque F10 — Operación, Despliegue y Manuales
Feature: Estrategia de hosting y límites operacionales, respaldos cifrados y restauración, purga y retención técnica, rotación de claves QR, contenedorización multi-stage reproducible, runbooks de contingencia y manuales completos.
Branch: `feature/f10-operations-deployment`

## Specs

- S1: "Decisión documentada y límites; destino/credenciales faltantes quedan bloqueo del despliegue externo, no del desarrollo (CM-OPS-001)."
- S2: "Restaurar copia en DB temporal y comprobar muestras/FK; ensayar borrado/rotación con configuración demo (CM-OPS-002)."
- S3: "Clock falso + DB real prueban límites y no borrar datos vigentes; solicitud refleja borrado real/integridad; política real pendiente (CM-OPS-003)."
- S4: "Imagen disponible después de rotación prevista; token no cambia/TTL fijo; ausencia key falla segura (CM-OPS-004)."
- S5: "Clon limpio instala/levanta/build/migrate/seed y smoke; placeholders no pasan como claves válidas (CM-OPS-005)."
- S6: "Ejercicio sintético restaura servicio; registrar acciones/evidencia sin datos; no asumir rollback migración automático (CM-OPS-007)."
- S7: "Demo ensayada sintética, manual coincide app; capturas de resultados ejecutados sin PASS anticipado (CM-OPS-008)."

## Tasks

- [x] **CM-OPS-001**: Elegir hosting y correo público para demo externa (linked `S1`, route `inline`, commit `7cd44e9`)
- [x] **CM-OPS-002**: Implementar respaldos y restauración (linked `S2`, route `inline`, commit `1b58589`)
- [x] **CM-OPS-003**: Implementar purga y retención técnica de demo (linked `S3`, route `inline`, commit `6aef21d`)
- [ ] **CM-OPS-004**: Rotar claves QR sin exponer tokens (linked `S4`, route `inline`, commit `pending`)
- [ ] **CM-OPS-005**: Preparar imágenes y despliegue reproducible (linked `S5`, route `inline`, commit `pending`)
- [ ] **CM-OPS-007**: Ensayar rollback y respuesta a incidentes (linked `S6`, route `inline`, commit `pending`)
- [ ] **CM-OPS-008**: Consolidar manuales y demostración completa (linked `S7`, route `inline`, commit `pending`)

## Log

- **L1 (Original):** "aya entonces adelante" -> Autorización explícita del usuario para iniciar el Bloque F10 (Operación, Despliegue y Manuales) con ejecución estricta tarea por tarea bajo TDD y ODD, iniciando con CM-OPS-001.
- **L2 (CM-OPS-001 Completado):** Formalización de decisiones arquitectónicas de hosting y correo (Spec S1 / ADR-018 y ADR-019). Cierre de ADR-018: estrategia de correo de dos niveles (adaptador en memoria/Mailpit como base $0 y Resend/Brevo como candidato para demo externa autorizada; prohibición estricta de incluir datos clínicos o de salud en correos). Cierre de ADR-019: topología base de Fase 1 en Docker Compose multi-stage con PostgreSQL 16 + pgvector en infraestructura local o servidor On-Premise UNSCH ($0 de costo y máxima soberanía de datos Ley 29733); selección de Railway como candidato PaaS en la nube bajo subdominios compartidos (SameSite=Strict/Lax y HTTPS). Condición de bloqueo explícito: destino y credenciales faltantes en la nube quedan como bloqueo del despliegue externo (DESTINO-AUTORIZADO), sin bloquear el desarrollo ni las pruebas locales. Registro actualizado en docs/decisiones/registro.json y docs/08-adr-campusmente.md. Creada suite apps/api/test/ops-deployment-decision.api.spec.ts (9/9 pasadas) y evidencia docs/evidencias/ops-001-hosting-email-decision.md. Commit de feature: 7cd44e9.
- **L3 (CM-OPS-002 Completado):** Implementación del motor operacional de respaldos, restauración y retención (Spec S2 / RNF-DISP-05, RNF-DISP-06, RNF-PRI-05). Motor `scripts/db-backup-restore.mjs` con cifrado autenticado AES-256-GCM (nonce 12 bytes, tag 16 bytes), hash SHA-256 de integridad, orden topológico de restauración de claves foráneas (`systemSettings` -> `users` -> `consents` -> `contentResources` -> `contentVersions` -> `contentChunks` -> `assessments` -> `assessmentAnswers` -> `qrPasses` -> `auditLogs` -> `incidents`), validación post-restauración de muestras (`sampleCheck`), purga automática de respaldos mayores a 7 días (RNF-PRI-05/CA-03) y sanitización absoluta de credenciales en connection strings. Política documentada `docs/operacion/politica-respaldos-y-restauracion.md` (POL-OPS-002-BCK) con RPO < 24 h y RTO < 30 min. Suite de pruebas `apps/api/test/backup-restore.api.spec.ts` (12/12 pasadas). Evidencia `docs/evidencias/ops-002-backup-restore.md`. Commit de feature: 1b58589.
- **L4 (CM-OPS-003 Completado):** Implementación del motor operacional de purga y retención técnica con soporte de reloj falso (fake clock) y ciclo de vida de eliminación de cuentas (Spec S3 / RNF-PRI-04, RNF-PRI-05, RF-AUTH-08, HU-AUTH-05). Motor `scripts/data-retention-purge.mjs` con purga de previews QR (10 min TTL), idempotencia (24 h TTL), auditoría técnica general (30 d), respaldos (7 d), y procesamiento seguro de solicitudes de eliminación (purga de fichas, checklists, evaluaciones y neutralización de copia cifrada de pases QR manteniendo integridad FK). Política operacional documentada `docs/operacion/politica-purga-retencion-datos.md` (POL-OPS-003-PUR) con nota de alcance pendiente de homologación institucional para producción real. Suite de pruebas automatizadas `apps/api/test/data-retention-purge.api.spec.ts` (9/9 pasadas). Evidencia `docs/evidencias/ops-003-data-retention-purge.md`. Commit de feature: 6aef21d.
