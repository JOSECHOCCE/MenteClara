# Evidencia CM-SEC-004: Crear auditoría append-only y logs redactados

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-SEC-004                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal                                                    |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | Auditoría append-only inmutable (`audit_events`), logs estructurados JSON con `requestId`, redacción de PII |

---

## 1. Contexto y Objetivos

En un entorno universitario de salud mental donde se gestiona información altamente reservada de estudiantes de la UNSCH, la trazabilidad técnica y la rendición de cuentas deben coexistir con la privacidad radical:

1. **Auditoría de eventos críticos (RNF-AUD-01):** Todo cambio de roles, accesos administrativos, creación/revocación de pases QR, publicación de contenidos y detecciones de incidentes (IDOR, inyección de prompts, fallos de sistema) debe registrarse con actor, rol, timestamp UTC, entidad, resultado y hash anónimo de IP (`ipHash`).
2. **Inmutabilidad estricta append-only (RNF-AUD-02):** La auditoría es de solo adición. Queda terminantemente prohibido modificar (`update`) o eliminar (`delete`) registros desde la capa operativa o de servicio; cualquier intento arroja un fallo explícito (`AuditImmutabilityError`).
3. **Logs estructurados con correlación (RNF-OBS-01, RNF-OBS-04):** Emisión de logs en formato JSON estructurado con timestamp ISO8601 UTC, nivel, módulo, evento y `requestId` para correlación sin utilizar identificadores personales como trazas públicas.
4. **Redacción estricta y canarios de seguridad:** Ningún secreto, token, contraseña, API key ni respuestas íntimas de autoevaluaciones se filtran en los metadatos de auditoría ni en los logs.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puro (`packages/contracts/src/index.ts`)

- **`AuditAction`**: Catálogo canónico de acciones auditables (`ROLE_ASSIGNED`, `ROLE_REVOKED`, `AUTH_LOGIN`, `AUTH_LOGIN_FAILED`, `ACCOUNT_SUSPENDED`, `QR_PASS_CREATED`, `QR_PASS_CONSULTED`, `QR_PASS_REVOKED`, `CONTENT_PUBLISHED`, `RULE_CONFIGURATION_UPDATED`, `CRISIS_PROTOCOL_TRIGGERED`, `LLM_PROMPT_INJECTION_BLOCKED`, `SECURITY_VIOLATION_IDOR`, `SECURITY_CSRF_REJECTED`, `CRITICAL_SYSTEM_ERROR`).
- **`AuditOutcome`**: Enum tipado con valores `"SUCCESS"`, `"DENIED"` y `"FAILED"`.
- **`AuditEventPayload`**: Contrato tipado para la persistencia inmutable de auditoría.
- **`StructuredLogEntry`**: Esquema de trazabilidad con timestamp, nivel, requestId, módulo, evento y metadata saneada.
- **`sanitizeAuditMetadata()`**: Purga recursiva de claves sensibles (`password`, `token`, `answers`, `clinicalNotes`, `rawPrompt`) reemplazándolas por `"[REDACTED]"`.
- **`createStructuredLog()`**: Constructor canónico de logs JSON redactados.
- **`hashIpAddress()`**: Anonimización determinista de direcciones IP mediante SHA-256 sin almacenar IPs en texto plano.

### 2.2 Servicio de Auditoría Inmutable (`apps/api/src/common/audit/audit.service.ts`)

- Inyección tipada de `PrismaService`.
- Método `record()`: Persiste eventos en la tabla `audit_events` aplicando sanitización automática de metadatos e inyección del identificador de correlación `requestId`.
- Bloqueo de mutaciones destructivas: Métodos `update()` y `delete()` arrojan `AuditImmutabilityError` para salvaguardar el principio append-only.
- Método de lectura `findRecentEvents()`: Consultas paginadas y filtradas para paneles administrativos autorizados.

### 2.3 Logger Estructurado (`apps/api/src/common/audit/structured-logger.service.ts`)

- Implementación del `LoggerService` de NestJS.
- Formatea logs en JSON estándar con soporte para correlación por `requestId` y redacción de contraseñas, bearer tokens y URLs de base de datos.

### 2.4 Módulo Global de Auditoría (`apps/api/src/common/audit/audit.module.ts`)

- Módulo global (`@Global()`) exportado e importado en `AppModule`.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos (`packages/contracts/src/index.spec.ts`)

```
✓ Auditoría Append-Only y Logs Redactados (CM-SEC-004 / RNF-AUD-01, 02, RNF-OBS-01, 04) (5 tests)
  ✓ debe contener el catálogo de eventos críticos de auditoría (RNF-AUD-01/CA-01)
  ✓ debe contener los resultados posibles de eventos de auditoría (AuditOutcome)
  ✓ debe sanitizar metadata de auditoría redactando contraseñas, tokens y respuestas íntimas
  ✓ debe estructurar logs con requestId, módulo, nivel y redacción de secretos (RNF-OBS-01, 04)
  ✓ debe anonimizar direcciones IP generando hash SHA-256 unidireccional (RNF-AUD-01)
```

### 3.2 Pruebas Unitarias de Backend (`apps/api/src/common/audit/`)

```
✓ src/common/audit/audit.service.spec.ts (5 tests)
  ✓ debe registrar un evento de auditoría crítico de forma append-only (RNF-AUD-01/CA-01)
  ✓ debe sanitizar automáticamente los metadatos excluyendo secretos y respuestas clínicas íntimas (RNF-OBS-01)
  ✓ debe rechazar terminantemente cualquier intento de edición o actualización de auditoría (RNF-AUD-02/CA-01)
  ✓ debe rechazar terminantemente cualquier intento de borrado de registros de auditoría (RNF-AUD-02/CA-01)
  ✓ debe permitir consultas de solo lectura paginadas para revisiones autorizadas

✓ src/common/audit/structured-logger.service.spec.ts (3 tests)
  ✓ debe emitir logs estructurados en formato JSON con metadatos requeridos
  ✓ debe redactar de forma garantizada cualquier canario secreto en el mensaje (RNF-OBS-01/CA-01)
  ✓ debe redactar secretos en los metadatos y capturar errores sin fugar credenciales
```

### 3.3 Pruebas de Integración HTTP / Supertest (`apps/api/test/audit-logging.api.spec.ts`)

```
✓ test/audit-logging.api.spec.ts (3 tests)
  ✓ debe auditar eventos críticos de forma inmutable con actor, entidad, ipHash y requestId (RNF-AUD-01/CA-01)
  ✓ debe garantizar que canarios secretos jamás aparezcan en los logs estructurados (RNF-OBS-01/CA-01)
  ✓ debe denegar intentos operativos de alteración o borrado de registros de auditoría (RNF-AUD-02/CA-01)
```

---

## 4. Conteo de Pruebas Automatizadas

| Suite de Pruebas                     | Antes de CM-SEC-004 | Nuevas en CM-SEC-004 | Total Después |
| :----------------------------------- | :-----------------: | :------------------: | :-----------: |
| `@campusmente/contracts`             |         29          |          +5          |      34       |
| `@campusmente/config`                |         24          |          0           |      24       |
| `@campusmente/ui`                    |         37          |          0           |      37       |
| `@campusmente/api` (Unitarias)       |         48          |          +8          |      56       |
| `@campusmente/api` (Integración/API) |         41          |          +3          |      44       |
| **TOTAL**                            |       **179**       |       **+16**        |    **195**    |

**Resultado de ejecución:** 100% PASS (0 fallos).
