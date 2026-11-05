# Evidencia de Verificación: Tarea CM-OPS-001 (Estrategia de Hosting y Correo)

**Identificador:** CM-OPS-001  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S1 (*"Decisión documentada y límites; destino/credenciales faltantes quedan bloqueo del despliegue externo, no del desarrollo (CM-OPS-001)"*)  
**Requisitos Trazables:** RNF-COMP-04, RNF-COMP-05, RNF-SEC-01, RNF-PRI-04, RNF-DISP-01, ADR-018, ADR-019.  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite de Verificación de Decisiones Operativas
```bash
$ pnpm --filter @campusmente/api test test/ops-deployment-decision.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (1/1).
- 9 pruebas aprobadas (9/9) en 2.33s.
- Verificaciones automatizadas:
  1. `S1/CA-01`: Existencia y estado `Aceptado` de `docs/decisiones/ADR-018-proveedor-correo-demo.md`.
  2. `S1/CA-02`: Definición de adaptador local capturado como base (\$0) y Resend/Brevo como candidato externo.
  3. `S1/CA-03`: Prohibición taxativa de datos clínicos y PII en cuerpos de correo electrónico.
  4. `S1/CA-04`: Existencia y estado `Aceptado` de `docs/decisiones/ADR-019-plataforma-despliegue-demo.md`.
  5. `S1/CA-05`: Topología base de Fase 1 con Docker Compose multi-stage (\$0) y soporte `pgvector`.
  6. `S1/CA-06`: Condición explícita de bloqueo del despliegue externo (`DESTINO-AUTORIZADO`) sin bloquear desarrollo local.
  7. `S1/CA-07`: Aislamiento estricto de HTTPS, SameSite=Strict/Lax y variables de entorno externas.
  8. `S1/CA-08`: Registro centralizado en `docs/decisiones/registro.json` con status `ACEPTADA` para ADR-018 y ADR-019.
  9. `S1/CA-09`: Actualización de estado en `docs/08-adr-campusmente.md` a `Aceptado`.

### B. Verificación de Integridad de Fronteras Arquitectónicas
```bash
$ node scripts/check-boundaries.mjs
```
**Resultado:**
- `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.`

### C. Escaneo de Secretos y Control de Fugas
```bash
$ node scripts/scan-secrets.mjs
```
**Resultado:**
- `[OK] Ningún archivo .env real rastreado en Git.`
- `[OK] Cero fugas de secretos detectadas.`

---

## 2. Decisiones Arquitectónicas Formalizadas

1. **ADR-018 (Proveedor de Correo)**:
   - Base obligatoria: Adaptador en memoria capturado (`CapturedEmailAdapter`) en `apps/api/src/identity/email`. Costo \$0, cero dependencias externas.
   - Candidato para demo externa autorizada: **Resend** (hasta 3,000 correos/mes en tier gratuito) o Brevo con SMTP TLS.
   - Guardarraíl clínico: Ningún dato de salud (PHQ-9/GAD-7, diagnósticos, síntomas) se transmite por correo. Solo tokens efímeros de recuperación de contraseña de 15 minutos.

2. **ADR-019 (Plataforma de Despliegue)**:
   - Base de Fase 1: Docker Compose multi-stage con PostgreSQL 16 + `pgvector` en infraestructura local o servidor On-Premise UNSCH. Costo \$0 y máxima soberanía de datos personales (Ley N° 29733).
   - Candidato en la nube: **Railway** o Render, requiriendo subdominios bajo FQDN compartido para soportar cookies seguras `SameSite=Strict/Lax`.
   - Límite de aceptación S1: Las credenciales o destinos faltantes en la nube quedan como bloqueo del despliegue externo (`DESTINO-AUTORIZADO`), permitiendo el desarrollo y certificación del 100% de los requisitos funcionales y no funcionales en local.

---

## 3. Declaración de Riesgo
`Risk: none`  
*(Se trata de decisiones documentales de arquitectura, contratos de entorno y pruebas automatizadas de verificación de políticas. No se alteraron esquemas de persistencia ni contratos de dominio preexistentes).*

