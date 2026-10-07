# Evidencia de Implementación: CM-IDN-013 - Gestión Propia de Privacidad y Cuenta

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-013`
- **Título:** Construir gestión propia de privacidad y cuenta
- **Bloque:** F1 — Identidad, Seguridad y Consentimiento Informado
- **Objetivo:** Construir la interfaz de usuario en `apps/web` (rutas `/privacidad` y `/privacy`) para la gestión integral de consentimientos y ciclo de vida de la cuenta del estudiante, generada obligatoriamente bajo Google Stitch (ADR-003, Serene Andean Haven), permitiendo consultar consentimientos vigentes, revocar consentimientos individuales con advertencias transparentes de funciones deshabilitadas (`RF-AUTH-07/CA-01`), activar cascada de revocación de pases QR (`RF-AUTH-07/CA-02`), registrar auditoría (`RF-AUTH-07/CA-03`), solicitar desactivación de cuenta con confirmación explícita (`RF-AUTH-08/CA-01, CA-02`), registrar solicitudes de purga/cancelación ARCO con aviso de retención médica (`RF-AUTH-08/CA-03`, `RNF-PRI-05/CA-02`, `DEC-P03`), y brindar revisión previa ante decisiones sensibles (`RNF-USE-04/CA-01`).
- **Fecha:** 2026-10-07
- **Rama:** `feature/f1-identity-security`

---

## 2. Cumplimiento de Reglas de Arquitectura y Diseño

### A. Prototipado Mandatorio en Google Stitch (ADR-003 / `.agents/rules/frontend-stitch.md`)
- **Proyecto Stitch institucional:** `2886005569843446495` (*CampusMente - Orientación Psicológica UNSCH*).
- **Sistema de Diseño:** `assets/6cb0a54db0a94f74a80ecad6158d85ea` (*Serene Andean Haven*, Deep Andean Teal `#0D6E6E`, slate y fondo `#F8FAFA`).
- **Pantalla Generada:** Screen ID `b3327c6de45a496089a91554deb084d6` (*CampusMente UNSCH - Portal de Gestión de Privacidad y Cuenta*).
- **Componentes derivados de Stitch:**
  1. TopNavBar institucional con membrete UNSCH, retorno al Dashboard y acceso prominente a la Línea 113 Opción 5.
  2. Header y Resumen de Estado ARCO con badge de consentimientos activos.
  3. Panel de 3 módulos de consentimiento (`GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`).
  4. Modal accesible de Advertencia de Revocación de Consentimiento.
  5. Panel de Ciclo de Vida y Seguridad de Cuenta (Desactivación temporal y Purga de datos).
  6. Bento Grid de 3 Garantías Legales y Éticas (Ley 29733, Ley 30947, Defensoría UNSCH).
  7. Footer institucional con accesibilidad WCAG 2.1 AA.

### B. Consumo de Contratos y Endpoints Existentes (`@campusmente/contracts`)
- **`consentsApi.getCurrent()`**: Obtención dinámica de consentimientos vigentes con respaldo canónico local.
- **`consentsApi.revoke({ consentCode, reason })`**: Invocación del endpoint `POST /consents/revoke` implementado en `CM-IDN-011`.
- **`authApi.deactivateAccount({ confirmation: "DESACTIVAR", reason })`**: Invocación de `POST /auth/me/deactivation` de `CM-IDN-012`, cerrando sesión e invalidando sesiones activas.
- **`authApi.requestDeletion({ confirmation: "ELIMINAR", reason })`**: Invocación de `POST /auth/me/deletion-requests` de `CM-IDN-012` exigiendo confirmación tipográfica explícita ("ELIMINAR") y mostrando aviso de datos retenidos vs purgados (**DEC-P03**).

---

## 3. Cobertura y Verificación Automatizada

Suite de pruebas de componentes en [`apps/web/src/app/privacidad/privacidad.spec.tsx`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web/src/app/privacidad/privacidad.spec.tsx):

1. **`RF-AUTH-07 / RNF-EXP-03`**: Renderiza el Centro de Privacidad con consentimientos vigentes y canal de emergencia 113.
2. **`RF-AUTH-07/CA-01, CA-02 / RNF-USE-04/CA-01`**: Abre modal de revocación para `QR_SHARING` con advertencias explícitas de pases QR cancelados, funciones deshabilitadas y retención deontológica (`DEC-P03`).
3. **`RF-AUTH-07/CA-03 / HU-AUTH-05/CA-01`**: Ejecuta la revocación llamando a `consentsApi.revoke` e informa del resultado en la UI.
4. **`RF-AUTH-08/CA-01, CA-03 / RNF-PRI-05/CA-02`**: Exige la confirmación explícita `"ELIMINAR"` para habilitar el botón de solicitud de purga, invocando `authApi.requestDeletion` y desplegando el ID de solicitud registrado.

---

## 4. Métricas de Pruebas y Estado del Monorepo

- **Pruebas en `apps/web` antes de la tarea:** 46 pruebas pasadas.
- **Pruebas implementadas con `CM-IDN-013`:** **4 pruebas** en `apps/web/src/app/privacidad/privacidad.spec.tsx`.
- **Total de pruebas en `apps/web`:** **50 pruebas pasadas** (9 archivos).
- **Total de pruebas activas en el monorepo:** **417 pruebas pasadas** (100% pasando sin fallos).
- **`pnpm run typecheck`:** 0 errores en los 5 paquetes del monorepo.
- **`pnpm run lint`:** 0 errores, 0 advertencias, límites arquitectónicos respetados.
