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

- [ ] **CM-OPS-001**: Elegir hosting y correo público para demo externa (linked `S1`, route `inline`, commit `pending`)
- [ ] **CM-OPS-002**: Implementar respaldos y restauración (linked `S2`, route `inline`, commit `pending`)
- [ ] **CM-OPS-003**: Implementar purga y retención técnica de demo (linked `S3`, route `inline`, commit `pending`)
- [ ] **CM-OPS-004**: Rotar claves QR sin exponer tokens (linked `S4`, route `inline`, commit `pending`)
- [ ] **CM-OPS-005**: Preparar imágenes y despliegue reproducible (linked `S5`, route `inline`, commit `pending`)
- [ ] **CM-OPS-007**: Ensayar rollback y respuesta a incidentes (linked `S6`, route `inline`, commit `pending`)
- [ ] **CM-OPS-008**: Consolidar manuales y demostración completa (linked `S7`, route `inline`, commit `pending`)

## Log

- **L1 (Original):** "aya entonces adelante" -> Autorización explícita del usuario para iniciar el Bloque F10 (Operación, Despliegue y Manuales) con ejecución estricta tarea por tarea bajo TDD y ODD, iniciando con CM-OPS-001.
