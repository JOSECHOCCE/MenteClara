# Evidencia Formal de Verificación — Tarea CM-QAL-005

- **Tarea:** `CM-QAL-005 — Auditar seguridad integrada y privacidad`
- **Bloque:** F9 (Plan F9 — Verificación integrada de calidad)
- **Fecha:** 2026-11-04
- **Rama:** `feature/f9-quality-verification`
- **Especificación ODD:** Spec S5 (*"Ningún fallo crítico abierto; reporte por control con evidencia real, sin declarar prueba de penetración profesional (CM-QAL-005)"*)
- **Fuentes Cubiertas:** `HU-QA-04`, `RNF-SEC-01`, `RNF-SEC-03`, `RNF-SEC-04`, `RNF-SEC-07`, `RNF-SEC-08`, `RNF-SEC-09`, `RNF-SEC-10`, `RNF-SEC-11`, `RNF-SEC-12`.

---

## 1. Declaración de Alcance Técnico (Spec S5)
Esta verificación consiste en una auditoría técnica automatizada de controles de seguridad de software, modelos de autorización y privacidad en código, repositorios y runtime. **No declara ni pretende sustituir una prueba de penetración profesional externa de terceros.**

---

## 2. Comandos Ejecutados y Resultados de Pruebas

### Comando 1: Suite de Auditoría de Seguridad Integrada y Pruebas Negativas
```powershell
pnpm --filter @campusmente/api test test/security-audit.api.spec.ts
```

**Salida Observada:**
```text
$ vitest run test/security-audit.api.spec.ts

 RUN  v3.2.7 C:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api

[Nest] 10824  - 04/11/2026, 18:55:44   ERROR [GlobalExceptionFilter] [fe7fb6fa-93e0-4e2d-b891-348e4f2c0ea9] GET /assessments - PrismaClientKnownRequestError: SELECT password_hash, medical_history FROM users WHERE id = "secret"; connection failed
[Nest] 10824  - 04/11/2026, 18:55:44   ERROR [GlobalExceptionFilter] [b54d951a-a240-4a99-911a-dd08b00a9f24] POST /simulator/chat - Error: GoogleAI API Error: key=[REDACTED_API_KEY] prompt='Eres un psicologo clinico...' quota exceeded
 ✓ test/security-audit.api.spec.ts (25 tests) 213ms

 Test Files  1 passed (1)
      Tests  25 passed (25)
   Start at  18:55:42
   Duration  2.38s (transform 345ms, setup 0ms, collect 1.37s, tests 213ms, environment 0ms, prepare 298ms)
```

**Métricas (Preferencia #451):**
- **Total:** 25
- **Aprobadas:** 25 (100%)
- **Fallidas:** 0
- **Duración:** 2.38s (tiempo neto de pruebas: 213ms)

---

### Comando 2: Escaneo Estático de Fuga de Secretos
```powershell
pnpm run scan:secrets
```

**Salida Observada:**
```text
$ node scripts/scan-secrets.mjs
[Secret Scanner] Iniciando escaneo de seguridad de secretos...
  [OK] Ningún archivo .env real rastreado en Git (solo .env.example autorizados).
  [OK] Los bundles estáticos del frontend (.next/static) no contienen secretos.
[Secret Scanner] Escaneo finalizado: Cero fugas de secretos detectadas.
```

---

### Comando 3: Auditoría Automatizada de Dependencias
```powershell
pnpm run audit:deps
```

**Salida Observada:**
```text
$ node scripts/audit-dependencies.mjs
[Dependency Auditor] Ejecutando análisis de dependencias (RNF-SEC-11)...
[Dependency Auditor] Total de avisos analizados: 0

--- Registro de Vulnerabilidades Aceptadas/Mitigadas (RNF-SEC-11/CA-02) ---
  • Paquete: [braces] | Estado: [ACEPTADO_SIN_PARCHE_UPSTREAM]
    Alcance: devDependency interna de tailwindcss (micromatch/chokidar)
    Mitigación: Herramienta exclusiva de tiempo de compilación (CSS build). No procesa entrada arbitraria de usuarios en runtime.
  • Paquete: [deepmerge-ts] | Estado: [ACEPTADO_HERRAMIENTA_CLI]
    Alcance: devDependency interna de Prisma CLI (@prisma/config)
    Mitigación: Herramienta exclusiva de generación de código y migraciones de base de datos. No invocada en tiempo de ejecución de la API.
  • Paquete: [postcss] | Estado: [MITIGADO_BUILD]
    Alcance: Dependencia transitiva de next
    Mitigación: Next.js procesa exclusivamente hojas de estilo autorizadas durante el empaquetado estático de la aplicación.
---------------------------------------------------------------------------

[Dependency Auditor] Análisis finalizado: Todas las dependencias cumplen con la política de seguridad.
```

---

## 3. Matriz de Cobertura de Criterios

| Criterio | Comprobación Real | Veredicto |
|---|---|:---:|
| `RNF-SEC-01/CA-01` | HTTPS y transporte seguro obligatorio en producción | **PASS** |
| `RNF-SEC-01/CA-02` | Cookies institucionales con `HttpOnly: true`, `SameSite: "strict"` y `Secure: true` | **PASS** |
| `RNF-SEC-01/CA-03` | Prohibición de transmisión en HTTP plano | **PASS** |
| `RNF-SEC-03/CA-01` | Denegación 401 a anónimos y 403 a estudiante accediendo a rutas psicólogo/admin | **PASS** |
| `RNF-SEC-03/CA-02` | Administrador TI denegado (403) ante acceso a respuestas de cuestionarios o fichas | **PASS** |
| `RNF-SEC-03/CA-03` | Psicólogo autorizado a pases QR consentidos | **PASS** |
| `RNF-SEC-03/CA-04` | Cuentas inactivas/suspendidas bloqueadas | **PASS** |
| `RNF-SEC-04/CA-01` | Manipulación de URL entre estudiantes bloqueada | **PASS** |
| `RNF-SEC-04/CA-02` | Validación estricta de propiedad de recurso (`record.userId === user.id`) | **PASS** |
| `RNF-SEC-04/CA-03` | Pruebas de intentos de IDOR ejecutadas con éxito | **PASS** |
| `RNF-SEC-07/CA-01` | Esquemas Zod y validaciones de rango activas | **PASS** |
| `RNF-SEC-07/CA-02` | Sanitización anti-XSS (`escapeHtml`) de entradas de usuario | **PASS** |
| `RNF-SEC-07/CA-03` | Consultas parametrizadas seguras mediante Prisma ORM | **PASS** |
| `RNF-SEC-07/CA-04` | Bloqueo absoluto (415) de subidas multipart/binary | **PASS** |
| `RNF-SEC-08/CA-01` | Token QR opaco de 32 bytes sin PII ni salud en claro | **PASS** |
| `RNF-SEC-08/CA-02` | AES-256-GCM detecta alteraciones en ciphertext y auth tag | **PASS** |
| `RNF-SEC-08/CA-03` | Búsqueda por hash SHA-256 con comparación en tiempo constante | **PASS** |
| `RNF-SEC-08/CA-04` | Consulta de QR reservada a rol `PSYCHOLOGIST` | **PASS** |
| `RNF-SEC-09/CA-01` | Cero archivos `.env` reales rastreados en Git | **PASS** |
| `RNF-SEC-09/CA-02` | `.gitignore` con exclusiones de secretos | **PASS** |
| `RNF-SEC-09/CA-03` | Variables de entorno protegidas | **PASS** |
| `RNF-SEC-10/CA-01` | Excepción de BD normalizada sin filtrar SQL ni credenciales | **PASS** |
| `RNF-SEC-10/CA-02` | Fallo de Gemini normalizado a 503 sin filtrar prompt ni API key | **PASS** |
| `RNF-SEC-10/CA-03` | Cero stack traces expuestos al cliente | **PASS** |
| `RNF-SEC-12/CA-01` | Cabeceras de seguridad CSP y HSTS configuradas | **PASS** |
| `RNF-SEC-12/CA-02` | `X-Frame-Options: DENY` previene iframes no autorizados | **PASS** |
| `HU-QA-04/CA-01` | Aislamiento de evaluaciones entre Estudiante A y Estudiante B verificado | **PASS** |
| `HU-QA-04/CA-02` | Administrador sin permiso clínico denegado de evaluaciones individuales | **PASS** |

---

## 4. Declaración de Riesgo
`Risk: none`  
*(No se alteraron interfaces públicas ni contratos de base de datos; se formalizó la suite de auditoría de seguridad y el reporte por control).*
