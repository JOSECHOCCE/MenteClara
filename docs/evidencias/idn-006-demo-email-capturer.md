# Evidencia de Implementación: CM-IDN-006 - Conectar Correo Capturado de Demo

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-006`
- **Título:** Conectar correo capturado de demo
- **Sub-bloque:** B. Identidad, Cuentas y Autenticación
- **Objetivo:** Implementar el puerto de correo (`EmailPort`) y su adaptador local capturado (`CapturedEmailAdapter`) para retención de correos en entornos de desarrollo y demostración (DEC-018/ADR-019), plantillas mínimas de restablecimiento de contraseña sin datos de salud mental (`RNF-SEC-01`), y garantías estrictas contra fugas de tokens en logs (`RNF-SEC-04`, `RNF-AUD-01`).
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos y Criterios Cumplidos

### A. Puerto de Correo y Contratos Puros (`packages/contracts`)
1. **Contratos de Dominio:**
   - `EmailMessage`: Estructura normalizada con `to`, `subject`, `text`, `html`, `from`, `replyTo`, `metadata`.
   - `EmailSendResult`: Resultado estructurado con `success`, `messageId`, `timestamp`, `recipient`.
   - `PasswordResetEmailPayload`: Parámetros tipados para restablecimiento (`to`, `recipientName`, `resetToken`, `resetUrl`, `expiresInMinutes`).
   - `CapturedEmail`: Mensaje retenido en memoria con `resetTokenPreview` enmascarado para verificación segura en pruebas.
   - `EmailPort`: Interfaz hexagonal abstracta para desacoplar el dominio del mecanismo de transporte.

2. **Plantilla Segura de Restablecimiento (`renderPasswordResetEmailTemplate`):**
   - **Aislamiento clínico total (RNF-SEC-01):** El mensaje no contiene mención alguna a diagnósticos, evaluaciones clínicas (PHQ-9/GAD-7), depresión, ansiedad o salud mental.
   - **Vigencia limitada explícita (RF-AUTH-04/CA-02):** Indica claramente la expiración temporal (ej. 15 minutos).
   - **Advertencia ética:** Notifica al usuario que si no solicitó el cambio, su contraseña actual permanece inalterada y puede ignorar el correo.
   - **Sanitización XSS:** Escapa caracteres especiales en nombres de destinatarios previniendo inyección de etiquetas HTML o scripts.

### B. Adaptador de Correo Capturado (`CapturedEmailAdapter`)
1. **Almacén Local en Memoria:**
   - Retiene mensajes en un buffer circular FIFO con capacidad configurable (por defecto 100 correos).
   - Métodos de inspección para pruebas y demostración: `getCapturedEmails()`, `findLatestResetEmail()`, `getCapturedCount()`, `clear()`.
2. **Garantía Anti-Fuga de Tokens en Logs (RNF-SEC-04 / RNF-AUD-01):**
   - El servicio `StructuredLoggerService` registra el evento `PASSWORD_RESET_EMAIL_CAPTURED` omitiendo estrictamente el token en texto plano o URLs que lo contengan.
   - En la previsualización del correo para inspección de pruebas solo se conservan los últimos 4 dígitos (`***3456`).
3. **Respuesta Pública y Mitigación de Enumeración (RF-AUTH-04/CA-01):**
   - El adaptador opera de manera predecible y cualquier error en el canal de entrega es gestionado sin filtrar si el correo destino pertenece a un usuario existente o no.

### C. Controlador de Inspección para Demostración (`DemoEmailController`)
1. **Endpoints de Demo:**
   - `GET /demo/emails`: Lista correos capturados en la sesión activa.
   - `GET /demo/emails/latest?email=...`: Consulta el último correo recibido por un destinatario.
   - `DELETE /demo/emails`: Limpia la bandeja de captura para pruebas limpias.
2. **Salvaguarda de Entorno:**
   - Marcados con `@Public()` y `@CsrfExempt()` para pruebas automatizadas.
   - Bloqueados automáticamente con HTTP 404 (`NotFoundException`) si el entorno es producción y `DEMO_MODE` está inactivo.

---

## 3. Cobertura de Pruebas Automatizadas

Se añadieron pruebas unitarias y de integración HTTP E2E:
1. `packages/contracts/src/index.spec.ts` (3 pruebas unitarias):
   - Generación de plantilla de restablecimiento con enlace y vigencia limitada (`RF-AUTH-04/CA-02`).
   - Aislamiento clínico estricto (0 términos de diagnóstico clínico en la plantilla).
   - Sanitización del nombre del destinatario contra inyección HTML.
2. `apps/api/src/identity/email/captured-email.adapter.spec.ts` (5 pruebas unitarias):
   - Captura de mensajes generales y generación de ID único.
   - Captura de correos de restablecimiento con token enmascarado.
   - Verificación de que `StructuredLoggerService` nunca loguea el token sensible en claro (`RNF-SEC-04`).
   - Verificación de aislamiento clínico en el correo capturado.
   - Límite de capacidad FIFO y limpieza de almacén.
3. `apps/api/test/identity-email.api.spec.ts` (5 pruebas de integración HTTP E2E):
   - Reinicio de bandeja demo vía `DELETE /demo/emails`.
   - Captura de correos de reset emitidos mediante `EmailPort`.
   - Consulta de último correo por filtro en `GET /demo/emails/latest`.
   - Garantía de aislamiento clínico en el cuerpo del correo.
   - Verificación de que el token completo no se expone indebidamente.

**Resultados globales tras CM-IDN-006:**
- `@campusmente/contracts`: 70 pruebas PASS (100%)
- `@campusmente/database`: 64 pruebas PASS (100%)
- `@campusmente/ui`: 15 pruebas PASS (100%)
- `@campusmente/api`: 190 pruebas PASS (100%)
- `@campusmente/web`: 22 pruebas PASS (100%)
- **Total acumulado:** **361 pruebas pasando** (0 fallas, 12 omitidas voluntariamente).
- `pnpm typecheck`: 0 errores en los 5 proyectos.
- `pnpm lint`: 0 errores, límites arquitectónicos intactos.
