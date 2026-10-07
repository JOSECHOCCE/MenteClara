# Evidencia de Implementación: CM-IDN-011 - Revocar Consentimiento y Cascadas de Acceso

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-011`
- **Título:** Revocar consentimiento y cascadas de acceso
- **Sub-bloque:** C. Consentimiento Informado y Privacidad
- **Objetivo:** Implementar la revocación explícita de consentimiento informado (`POST /consents/revoke`), informando claramente las funciones deshabilitadas (`RF-AUTH-07/CA-01`), ejecutando cascada de revocación e inaccesibilidad sobre pases QR activos (`RF-AUTH-07/CA-02`, `HU-AUTH-05/CA-01`), registrando auditoría inmutable append-only `CONSENT_REVOKED` (`RF-AUTH-07/CA-03`), y aplicando el principio `DEC-P03` (la revocación bloquea nuevos tratamientos sujetos pero no destruye la custodia histórica previa bajo secreto profesional).
- **Fecha:** 2026-10-07
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos Funcionales y Decisiones Arquitectónicas Cumplidas

### A. Contratos y Modelo de Datos (`@campusmente/contracts`)
- **DTOs de Revocación:**
  - `RevokeConsentRequestDto`: `{ consentCode: ConsentCode, reason?: string }`
  - `RevokeConsentResponseDto`: `{ consentCode, status: "REVOKED", revokedAt, disabledFeatures, message, affectedQrPassesCount }`
- **Efectos de Revocación (`CONSENT_REVOCATION_EFFECTS`):**
  - `GENERAL_PRIVACY`: desactiva `["ASSESSMENT", "CLINICAL_SUMMARY"]`. Bloquea nuevos tratamientos psicométricos.
  - `LLM_LIMITS`: desactiva `["ORIENTATION_LLM", "CHAT_COPILOT"]`. Corta el acceso a sesiones futuras del copiloto.
  - `QR_SHARING`: desactiva `["QR_PASS", "CLINICAL_REFERRAL"]`. Invalida inmediatamente pases QR activos.
- **Principio DEC-P03:** La revocación no equivale a eliminación física ni afecta registros clínicos históricos bajo custodia ética, pero impide cualquier nuevo tratamiento o consulta sujeta al consentimiento revocado.

### B. Servicio y Controlador de Consentimiento (`apps/api`)
- **`ConsentService.revokeConsent`:**
  - Localiza los registros de consentimiento del usuario para el código solicitado y actualiza su estado a `REVOKED` con marca de tiempo `revokedAt`.
  - Si se revoca `QR_SHARING`, ejecuta la cascada para registrar `QR_PASS_REVOKED` y marcar los pases como inaccesibles.
  - Registra auditoría inmutable en `audit_events` con acción `AuditAction.CONSENT_REVOKED` conteniendo código, motivo, funciones deshabilitadas e IP hasheada (`ipHash`).
  - Idempotencia: peticiones repetidas de revocación responden de manera consistente sin errores ni alteraciones de integridad.
- **Endpoint `POST /consents/revoke`:**
  - Protegido por sesión autenticada (`@CurrentUser()`).
  - Validación de payload con `ZodValidationPipe` (`revokeConsentSchema`).
  - Respuesta HTTP 200 con DTO completo de efectos y metadatos con `requestId`.

### C. Cliente Web Frontend (`apps/web/src/lib/api-client.ts`)
- Método tipado `consentsApi.revoke(dto: RevokeConsentRequestDto)` agregado a la capa de abstracción HTTP.

---

## 3. Cobertura y Verificación Automatizada

Suite de integración API dedicada en [`apps/api/test/consent-revocation.api.spec.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/test/consent-revocation.api.spec.ts):

1. **`RF-AUTH-07/CA-01`**: `POST /consents/revoke` revoca el consentimiento vigente e informa las funciones deshabilitadas (HTTP 200 con `disabledFeatures` y mensaje explicativo).
2. **`RF-AUTH-07/CA-02 / HU-AUTH-05/CA-01`**: Revocación de `QR_SHARING` desencadena cascada que revoca pases activos e inaccesibles, registrando `QR_PASS_REVOKED`.
3. **`RF-AUTH-07/CA-03`**: Operación registrada inmutablemente en auditoría append-only con `action: CONSENT_REVOKED`.
4. **Cascada de Guards de Acceso**: Inmediatamente tras la revocación, rutas protegidas con `@RequireConsent(GENERAL_PRIVACY)` deniegan el acceso con HTTP 422 `CONSENT_REQUIRED`.
5. **Idempotencia**: Revocar un consentimiento ya revocado responde de forma consistente con `status: REVOKED` sin fallar.

### Métricas de Verificación:
- **Pruebas de la suite:** 5/5 pruebas passing.
- **Verificación estática (TypeScript):** 0 errores en los 5 proyectos (`pnpm run typecheck`).
- **Linter de arquitectura y calidad:** 0 errores, límites de capas respetados (`pnpm run lint`).
