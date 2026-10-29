# CM-QRP-006 — Evidencia: Control de ciclo de vida y expiración estricta del pase QR

**Tarea**: CM-QRP-006  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento estricto de la especificación **S6** (RF-QR-05, RF-QR-07, RNF-REL-03, RNF-COMP-06, HU-QR-04, HU-QR-07) y las decisiones consolidadas en DOC-22 §117 y §123:

1. **Evaluación de Expiración Estricta en el Límite (`now === expiresAt`)**:
   - `now.getTime() >= expiresAt.getTime()` deniega acceso de forma categórica e inmediata (`now igual expiresAt deniega`).
   - Se validaron las condiciones de frontera: `expiresAt - 1ms` permanece activo; `expiresAt` exacto transiciona a `EXPIRED`; `expiresAt + 1ms` permanece `EXPIRED`.
   - Se garantiza que el sistema no depende de ningún scheduler o cron en segundo plano como autoridad de verdad; el estado se resuelve dinámicamente en tiempo de acceso.

2. **Invariabilidad de Zona Horaria (`timezone no extiende`)**:
   - Conforme a RNF-COMP-06/CA-01, los cálculos de tiempo y vigencia se ejecutan sobre marcas de tiempo absolutas (UTC epoch milliseconds).
   - Pruebas exhaustivas demuestran que representaciones con distintos husos horarios (por ejemplo, `America/Lima` UTC-5 vs UTC+0 vs Tokio UTC+9) evalúan exactamente el mismo punto temporal y jamás extienden la vigencia del pase.

3. **Terminalidad de Estados e Inmutabilidad de Revocación**:
   - `resolveQrPassStatus`: Un pase revocado (`status === REVOKED`) **NUNCA** vuelve a `ACTIVE` ni deriva a `EXPIRED` para borrar o enmascarar su revocación (`revocado nunca vuelve ACTIVE ni deriva a EXPIRED para borrar revocación`).
   - Incluso cuando la fecha de vencimiento (`expiresAt`) ha pasado, el estado retornado por el pase revocado sigue siendo inmutablemente `REVOKED`.
   - La máquina de estados `assertValidQrPassTransition` prohíbe transiciones desde `REVOKED` hacia cualquier otro estado (`ACTIVE`, `CONSULTED`, `EXPIRED`) y desde `EXPIRED` hacia estados activos o revocado.

4. **Validación de Usabilidad para Consultas y Reapertura (`assertPassUsable` / `validatePassUsability`)**:
   - Permite acceso y reapertura para pases en estado `ACTIVE` o `CONSULTED` dentro de su ventana de vigencia.
   - Deniega con HTTP 410 `GoneException` (`QR_PASS_EXPIRED` — "Este pase ya no está vigente.") si `now >= expiresAt`.
   - Deniega con HTTP 410 `GoneException` (`QR_PASS_REVOKED` — "Este pase ya no está disponible.") si el pase está revocado, manteniendo la precedencia semántica de la revocación sobre la caducidad.
   - Consulta de pase propio en `getPass` retorna la fecha de expiración y el estado resuelto dinámicamente para visualización del estudiante (RF-QR-05/CA-02, HU-QR-07/CA-02) con estricto Anti-IDOR (403).

---

## 2. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-pass.ts` | Modificado | Funciones de dominio puras `resolveQrPassStatus` y `assertPassUsable`, y actualización de `isQrPassExpired` documentando evaluación estricta en el límite y zonas horarias. |
| `packages/contracts/src/qr-pass.spec.ts` | Modificado | 13 nuevas pruebas unitarias cubriendo resolución dinámica, límite exacto `now === expiresAt`, invariabilidad con zonas horarias (UTC vs UTC-5 vs UTC+9), usabilidad y precedencia de revocación sobre caducidad. |
| `apps/api/src/qr/qr-pass.service.ts` | Modificado | Integración de `resolveQrPassStatus` en `getPass` y nuevo método `validatePassUsability` con excepciones HTTP 410 `GoneException` (`QR_PASS_REVOKED` / `QR_PASS_EXPIRED`). |
| `apps/api/src/qr/qr-pass.service.spec.ts` | Modificado | 13 nuevas pruebas unitarias para `getPass` con estado dinámico y `validatePassUsability` con rechazos 410 específicos y Anti-IDOR. |

---

## 3. Pruebas y Cobertura

- **Pruebas anteriores (Bloque F5)**: 99 tests (50 en contracts + 49 en api).
- **Nuevas pruebas añadidas**: 26 tests (13 en contracts + 13 en api).
- **Total acumulado**: 125 tests (63 en contracts + 62 en api).
- **Resultado pass/fail**: 125/125 pasando (0 fallos).
- **Typecheck**: Limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
