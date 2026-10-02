# CampusMente
## Despliegue, operación y demostración técnica

---

| Campo | Información |
|---|---|
| **Universidad** | Universidad Nacional de San Cristóbal de Huamanga (UNSCH) |
| **Curso** | Arquitectura de Software |
| **Proyecto** | CampusMente |
| **Autor** | Jose Yaranga |
| **Modalidad** | Proyecto individual |
| **Tipo de solución** | Sistema web con enfoque AI-first |
| **Documento** | Despliegue, operación y demostración técnica |
| **Código** | 16-DEP-OPS-CM |
| **Versión** | 1.2 |
| **Fecha** | 2026-10-02 (edición 1.2; fechas originales en control de versiones) |
| **Estado** | Procedimiento base para entornos de desarrollo y demo académica |

---

## Control de versiones

| Versión | Fecha | Autor | Descripción |
|---:|---|---|---|
| 1.0 | 2026-09-30 | Jose Yaranga | Estrategia de entornos, Docker, variables, CI/CD, seeds, despliegue demo, rollback y operación segura |
| 1.2 | 2026-10-02 | Consolidación asistida | Orden, correcciones transversales y contratos/backlog trazables; decisiones pendientes explícitas. |

---

## Consolidación operativa 1.2 — 2026-10-02

Edición de trabajo derivada de los veinte documentos reunidos por el usuario. Se conserva la autoría original; esta revisión no acredita aprobación del autor ni validación profesional.

Leer primero [guía del agente](00-guia-para-el-agente.md), [decisiones y contratos](22-decisiones-y-contratos-consolidados.md), [auditoría](21-auditoria-integral.md) y [backlog](23-backlog-maestro.md). Los ejemplos y diagramas históricos se interpretan con esos contratos. Ante un conflicto pendiente, registrar bloqueo; no elegir silenciosamente una variante. Ninguna casilla de esta documentación acredita una ejecución.

Procedencia: `fuentes/merged-original.md`, líneas 15522–16262; SHA-256 del original: `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`.

## Revisión 1.1 — decisiones consolidadas

Esta revisión conserva el alcance completo de CampusMente: detección temprana, resultados explicables, orientación y psicoeducación, seguridad ante señales críticas, conexión voluntaria con atención presencial y gestión supervisada. Todos los requisitos de Fase 1 se implementan; las prioridades indican orden. Consultar `00-guia-para-el-agente.md` para decisiones compartidas, secuencia y pendientes de validación real. Este documento describe trabajo por construir, no funcionalidades ya implementadas ni pruebas ya ejecutadas.

# 1. Propósito

Este documento define cómo preparar, ejecutar, desplegar, operar y demostrar CampusMente de forma reproducible. Incluye entornos, contenedores, configuración, migraciones, datos sintéticos, CI/CD, monitoreo mínimo, procedimientos de rollback y controles de seguridad para una demostración académica.

> **Límite operativo:** La Fase 1 de CampusMente es un prototipo académico. La demostración debe usar exclusivamente datos sintéticos y no debe presentarse como un servicio clínico real ni procesar información real de estudiantes.

---

# 2. Objetivos operativos

| ID | Objetivo | Evidencia de cumplimiento |
|---|---|---|
| OPS-01 | Reproducibilidad local | Un clon limpio puede levantar servicios mediante instrucciones documentadas. |
| OPS-02 | Configuración segura | Secretos fuera de Git y variables documentadas. |
| OPS-03 | Base de datos consistente | Migraciones y seed sintético se ejecutan desde cero. |
| OPS-04 | Calidad continua | CI ejecuta lint, typecheck, tests y builds. |
| OPS-05 | Demo controlada | Entorno con cuentas/QR/contenido ficticios y flujo reproducible. |
| OPS-06 | Degradación segura | Si Gemini falla, el sistema conserva funciones centrales. |
| OPS-07 | Recuperación | Existe rollback/restore documentado para código y base demo. |
| OPS-08 | Observabilidad mínima | Health checks, logs minimizados y métricas técnicas básicas. |

---

# 3. Entornos

| Entorno | Propósito | Datos permitidos | Gemini | Acceso |
|---|---|---|---|---|
| `local` | Desarrollo en equipo individual | Solo sintéticos | Mock o sandbox controlado | Localhost |
| `test` | Unitarias, integración y E2E | Fixtures efímeros | Mock obligatorio por defecto | Automatizado |
| `ci` | Validar cada push/PR | Seeds sintéticos | Mock; no key real | GitHub Actions |
| `demo` | Presentación académica | Datos ficticios claramente identificados | Sandbox controlado o fallback | URL protegida/pública limitada |
| `production-future` | Futuro institucional | Solo tras autorización | Requiere revisión legal/clínica | Fuera Fase 1 |

## 3.1 Reglas por entorno

- Ningún entorno de Fase 1 debe contener información psicológica real de estudiantes.
- `demo` debe incluir una etiqueta visual o banner: **“Entorno de demostración con datos ficticios”**.
- `test` y `ci` no necesitan `GEMINI_API_KEY`; deben usar adaptador falso.
- `demo` puede usar Gemini solo con tareas/entradas sintéticas permitidas.
- Variables de entorno deben ser distintas por ambiente.
- Nunca copiar la base local hacia demo sin revisar que contenga solo seeds ficticios.

---

# 4. Topología de despliegue

## 4.1 Desarrollo local con Docker Compose

```mermaid
flowchart TB
    browser["Navegador\nhttp://localhost:3000"]

    subgraph Docker["Docker Compose - entorno local"]
        web["web\nNext.js\nPuerto 3000"]
        api["api\nNestJS\nPuerto 3001"]
        db[("postgres\nPostgreSQL + pgvector\nPuerto 5432")]
        mail["mail-dev opcional\nPuerto local"]
    end

    gemini["Gemini API\nsolo sandbox/demo"]

    browser --> web
    web -->|"REST + cookies"| api
    api -->|"Prisma"| db
    api -.->|"solo si habilitado"| gemini
    api -.-> mail
```

## 4.2 Despliegue demo de referencia

```mermaid
flowchart TB
    user["Navegador de demostración"]
    webHost["Hosting Web\nNext.js"]
    apiHost["Hosting API\nNestJS"]
    dbHost[("PostgreSQL gestionado\n+ pgvector")]
    gemini["Gemini API"]
    smtp["Proveedor correo demo\nopcional"]
    github["GitHub Repository"]
    ci["GitHub Actions"]

    user -->|"HTTPS"| webHost
    webHost -->|"HTTPS REST + cookies"| apiHost
    apiHost -->|"TLS/Prisma"| dbHost
    apiHost -.->|"Backend only"| gemini
    apiHost -.-> smtp
    github --> ci
    ci -->|"build/test/deploy controlado"| webHost
    ci -->|"build/test/deploy controlado"| apiHost
```

La plataforma específica se decidirá según disponibilidad y compatibilidad. Opciones a evaluar para demo: Vercel para Next.js, Render/Railway/Fly.io para NestJS y PostgreSQL administrado compatible con pgvector. La elección final debe registrar un ADR si modifica supuestos importantes.

---

# 5. Requisitos previos de desarrollo

## 5.1 Software local

| Herramienta | Versión recomendada | Uso |
|---|---|---|
| Git | Actual estable | Control de versiones. |
| Node.js | LTS actual | Next.js, NestJS, scripts. |
| pnpm o npm | Actual estable | Gestión de paquetes. |
| Docker Desktop/Engine | Actual estable | PostgreSQL + pgvector y servicios locales. |
| VS Code | Actual estable | Desarrollo/documentación. |
| Extensión Prisma | Opcional | Schema/migraciones. |
| Extensión Mermaid | Opcional | Render de diagramas Markdown. |
| Navegador moderno | Actual | Pruebas E2E/manuales. |

## 5.2 Verificación inicial

```bash
node --version
docker --version
git --version
pnpm --version   # o npm --version
```

---

# 6. Configuración de variables de entorno

## 6.1 Archivo de ejemplo `.env.example`

```dotenv
# General
NODE_ENV=development
WEB_URL=http://localhost:3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
API_INTERNAL_BASE_URL=http://api:3001
API_PORT=3001

# PostgreSQL
POSTGRES_DB=campusmente
POSTGRES_USER=campusmente_app
POSTGRES_PASSWORD=CHANGE_ME_LOCAL_ONLY
DATABASE_URL=postgresql://campusmente_app:CHANGE_ME_LOCAL_ONLY@postgres:5432/campusmente?schema=public

# Session / security
SESSION_SECRET=CHANGE_ME_USE_LONG_RANDOM_VALUE
TOKEN_ENCRYPTION_KEY=CHANGE_ME_USE_LONG_RANDOM_VALUE
CSRF_SECRET=CHANGE_ME_USE_LONG_RANDOM_VALUE

# QR
QR_DEFAULT_TTL_MINUTES=10080
QR_POLICY=bound_psychologist

# Gemini (backend only; leave empty for mock mode)
GEMINI_API_KEY=
GEMINI_MODEL=
LLM_ENABLED=false
LLM_REQUEST_TIMEOUT_MS=10000
LLM_RATE_LIMIT_PER_HOUR=10
LLM_MAX_INPUT_CHARS=1000

# RAG
RAG_TOP_K=4
RAG_SIMILARITY_THRESHOLD=0.72
EMBEDDING_PROVIDER=mock
EMBEDDING_MODEL=mock-embedding

# Mail (development optional)
EMAIL_FROM=no-reply@campusmente.demo
SMTP_HOST=mail-dev
SMTP_PORT=1025
SMTP_USER=
SMTP_PASSWORD=

# Observability
LOG_LEVEL=info
DEMO_DATA_ONLY=true
```

## 6.2 Reglas de variables

| Regla | Descripción |
|---|---|
| No secretos en Git | `.env`, `.env.local`, `.env.demo` y credenciales se excluyen mediante `.gitignore`. |
| No secretos frontend | Variables `NEXT_PUBLIC_*` no incluyen claves, URLs DB ni tokens. |
| Validación al inicio | NestJS valida variables requeridas y falla de manera segura si falta una crítica. |
| Separación por entorno | Usar valores diferentes en local, CI y demo. |
| LLM deshabilitable | `LLM_ENABLED=false` debe activar adaptador mock/fallback sin romper app. |
| Demo explícita | `DEMO_DATA_ONLY=true` se muestra visualmente en UI de demo. |

---

# 7. Docker Compose local

## 7.1 Archivo conceptual `docker-compose.yml`

```yaml
services:
  postgres:
    image: pgvector/pgvector:pg16
    container_name: campusmente-postgres
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./docker/postgres-init:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    container_name: campusmente-api
    env_file:
      - .env
    depends_on:
      postgres:
        condition: service_healthy
    ports:
      - "3001:3001"
    command: sh -c "pnpm prisma migrate deploy && pnpm --filter api start:dev"

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    container_name: campusmente-web
    env_file:
      - .env.web
    depends_on:
      - api
    ports:
      - "3000:3000"
    command: pnpm --filter web dev

  mail-dev:
    image: axllent/mailpit:latest
    container_name: campusmente-mail-dev
    ports:
      - "1025:1025"
      - "8025:8025"

volumes:
  postgres_data:
```

> La configuración final puede variar según monorepo, gestor de paquetes y modo de desarrollo. La intención es garantizar que base de datos, API y frontend se levanten con un comando reproducible.

## 7.2 Comandos operativos locales

```bash
# 1. Copiar configuración
cp .env.example .env

# 2. Levantar servicios
docker compose up --build

# 3. Ver estado
docker compose ps

# 4. Ver logs API
docker compose logs -f api

# 5. Detener servicios
docker compose down

# 6. Detener y eliminar volumen local (solo demo/desarrollo)
docker compose down -v
```

---

# 8. Base de datos, migraciones y seeds

## 8.1 Secuencia de inicialización

```text
PostgreSQL disponible
        ↓
Habilitar extensión pgvector
        ↓
Prisma generate
        ↓
Prisma migrate deploy/dev
        ↓
Seed sintético
        ↓
Health check de API
        ↓
Pruebas smoke
```

## 8.2 Comandos Prisma sugeridos

```bash
# Generar cliente
pnpm prisma generate

# Desarrollo: crear/aplicar migración
pnpm prisma migrate dev --name init_identity

# Demo/CI: aplicar migraciones existentes
pnpm prisma migrate deploy

# Seed sintético
pnpm prisma db seed

# Inspección local opcional
pnpm prisma studio
```

## 8.3 Contenido mínimo del seed

| Grupo | Registros sintéticos |
|---|---|
| Roles | STUDENT, PSYCHOLOGIST, CLINICAL_REVIEWER, ADMIN. |
| Usuarios | studentA, studentB, psychologistA, reviewerA, adminA, suspendedStudent. |
| Consentimientos | General, QR y LLM en versiones demo. |
| Instrumentos | PHQ-9, GAD-7, preguntas complementarias. |
| Reglas | Rule set demo y regla crítica controlada. |
| Crisis | Protocolo demo marcado como ficticio o contactos validados. |
| Simulador | Registro → enfermería/triaje → psicología. |
| Contenido | Publicado/aprobado, borrador y archivado para pruebas RAG. |
| QR | Pase activo, expirado/revocado de ejemplo sin tokens reutilizables. |
| LLM | Tareas, prompt versions y mocks/fixtures. |
| Auditoría | Eventos ficticios para panel admin. |

## 8.4 Reinicio seguro de entorno demo local

```bash
# Advertencia: elimina solo datos locales sintéticos
docker compose down -v
docker compose up -d postgres
pnpm prisma migrate deploy
pnpm prisma db seed
```

Nunca usar este procedimiento sobre datos reales o un entorno institucional sin política de backup/retención aprobada.

---

# 9. CI/CD con GitHub Actions

## 9.1 Pipeline mínimo

```mermaid
flowchart LR
    push["Push / Pull Request"] --> install["Install lockfile"]
    install --> lint["Lint + format"]
    lint --> typecheck["Typecheck"]
    typecheck --> unit["Unit tests"]
    unit --> integration["Integration/API tests"]
    integration --> e2e["E2E selected"]
    e2e --> build["Build web + API"]
    build --> scan["Dependency audit + secret scan"]
    scan --> result["Report status"]
```

## 9.2 Workflow conceptual

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:

jobs:
  validate:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: pgvector/pgvector:pg16
        env:
          POSTGRES_DB: campusmente_test
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_password
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U test_user -d campusmente_test"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    env:
      DATABASE_URL: postgresql://test_user:test_password@localhost:5432/campusmente_test?schema=public
      DEMO_DATA_ONLY: "true"
      LLM_ENABLED: "false"
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: corepack enable
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test:unit
      - run: pnpm prisma migrate deploy
      - run: pnpm prisma db seed
      - run: pnpm test:api
      - run: pnpm build
      - run: pnpm audit --audit-level=high
```

> La auditoría falla ante vulnerabilidades de severidad alta. Cualquier excepción debe registrarse y justificarse; no ocultar el resultado con `|| true`. El agente verifica versiones y compatibilidad al crear el lockfile.

## 9.3 Secretos en CI

| Secreto | Uso | Regla |
|---|---|---|
| `DEMO_DATABASE_URL` | Despliegue demo si aplica | GitHub Actions Secret. |
| `GEMINI_API_KEY` | Solo job demo/manual controlado | Nunca pruebas automáticas por defecto. |
| `DEPLOY_TOKEN` | Hosting demo | Secret; no imprimir. |
| `SMTP_PASSWORD` | Correo demo si aplica | Secret; no usar si Mailpit local. |

---

# 10. Health checks, observabilidad y logs

## 10.1 Endpoints de salud

| Endpoint | Propósito | Respuesta esperada |
|---|---|---|
| `GET /health` | Estado básico API | `200 { status: "ok" }` |
| `GET /health/ready` | Dependencias críticas disponibles | `200` si DB/migraciones mínimas disponibles. |
| `GET /health/live` | Proceso API activo | `200` mientras proceso responde. |

**Regla:** Health checks no deben revelar `DATABASE_URL`, versión exacta vulnerable, API key Gemini ni estado de cuentas.

## 10.2 Logs estructurados

Formato recomendado:

```json
{
  "level": "info",
  "timestamp": "2026-09-30T23:00:00.000Z",
  "requestId": "req_...",
  "module": "qr-pass",
  "event": "QR_PASS_CREATED",
  "outcome": "SUCCESS",
  "latencyMs": 120
}
```

No registrar:

- password, cookies, token de sesión o token QR original;
- API keys o connection strings;
- respuestas completas PHQ-9/GAD-7;
- ficha/checklist completa;
- prompt/respuesta completa Gemini;
- texto crítico personal.

## 10.3 Métricas mínimas demo

| Métrica | Uso |
|---|---|
| Conteo de requests por endpoint | Diagnóstico de flujo. |
| Latencia p50/p95 por endpoint | Rendimiento demo. |
| Tasa de errores 4xx/5xx | Calidad/seguridad. |
| Evaluaciones procesadas agregadas | Métricas administrativas. |
| Crisis routings agregados | Evidencia técnica, no métrica clínica. |
| QR creados/consultados/revocados agregados | Uso del puente QR. |
| LLM success/fallback/blocked | Evaluación de guardarraíles. |

---

# 11. Procedimiento de despliegue demo

## 11.1 Pre-despliegue

- [ ] CI en verde: lint, typecheck, pruebas y builds.
- [ ] Secrets configurados solo en plataforma de backend/CI.
- [ ] `DEMO_DATA_ONLY=true` activo.
- [ ] Base demo vacía o validada como sintética.
- [ ] Migraciones probadas desde cero.
- [ ] Seed demo ejecutado correctamente.
- [ ] LLM deshabilitado por defecto o configurado con clave demo controlada.
- [ ] Contactos de crisis validados o claramente identificados como no configurados en demo.
- [ ] URLs HTTPS y CORS configurados.
- [ ] No existen `.env` reales en el repositorio.

## 11.2 Secuencia de despliegue

```text
1. Crear/validar base PostgreSQL demo con pgvector.
2. Configurar variables secretas del API backend.
3. Desplegar API NestJS.
4. Ejecutar migraciones Prisma.
5. Ejecutar seed sintético.
6. Verificar /health y /health/ready.
7. Configurar WEB_URL/CORS/cookies del backend.
8. Desplegar Next.js con API_URL pública configurada.
9. Ejecutar pruebas smoke contra URL demo.
10. Verificar banner de datos ficticios y cuentas demo.
11. Preparar script de demostración y plan de fallback.
```

## 11.3 Smoke tests post-despliegue

| ID | Paso | Resultado esperado |
|---|---|---|
| SMK-01 | Abrir landing | HTTPS, banner demo, diseño correcto. |
| SMK-02 | Login studentA | Sesión/cookie funcional. |
| SMK-03 | Completar evaluación sintética no crítica | Resultado orientativo local. |
| SMK-04 | Activar caso crisis sintético | Pantalla prioritaria, no Gemini. |
| SMK-05 | Abrir simulador | Etapas y escenarios visibles. |
| SMK-06 | Crear ficha/preview/QR | QR opaco activo. |
| SMK-07 | Login psychologistA/consultar QR | Resumen autorizado, auditoría. |
| SMK-08 | Apagar/mock Gemini o forzar error | Fallback visible, app continúa. |
| SMK-09 | Admin consulta métricas | Agregadas, sin PII. |

---

# 12. Rollback y recuperación

## 12.1 Principios

- No desplegar cambios sin migración revisada y backup demo si corresponde.
- Mantener versión de build identificable por commit/tag.
- Preferir migraciones compatibles hacia adelante cuando sea posible.
- Si hay incidente de seguridad, priorizar contención sobre disponibilidad del LLM.

## 12.2 Rollback de aplicación

| Situación | Acción |
|---|---|
| Fallo UI no crítico | Revertir frontend a build anterior. |
| Error API después de release | Revertir imagen/build backend anterior. |
| LLM inseguro/falla | Deshabilitar `LLM_ENABLED`; activar fallback. |
| QR vulnerable | Deshabilitar consulta/creación QR, revocar pases activos demo y corregir. |
| Crisis sin contenido válido | Deshabilitar flujo o mostrar estado de no disponibilidad; no inventar contactos. |
| Secreto expuesto | Rotar secreto, revocar despliegue/token, revisar logs y commits. |

## 12.3 Rollback de base de datos

Las migraciones destructivas deben evitarse en Fase 1. Para demo:

```text
1. Detener escrituras si es necesario.
2. Restaurar snapshot/base demo sintética anterior.
3. Desplegar versión compatible del backend.
4. Ejecutar smoke tests.
5. Documentar incidente y corrección.
```

No realizar rollback manual sobre bases con datos reales sin un procedimiento institucional de backup/restauración.

---

# 13. Operación durante demostración

## 13.1 Cuentas demo recomendadas

| Usuario | Rol | Uso en exposición |
|---|---|---|
| `studentA@example.test` | STUDENT | Registro/evaluación/simulador/ficha/QR. |
| `studentB@example.test` | STUDENT | Demostrar aislamiento/ownership si se requiere. |
| `psychologistA@example.test` | PSYCHOLOGIST | Consulta QR. |
| `reviewerA@example.test` | CLINICAL_REVIEWER | Contenido/RAG si se demuestra. |
| `adminA@example.test` | ADMIN | Métricas/auditoría. |

Las contraseñas demo deben estar documentadas en material privado de presentación o generarse temporalmente; no deben aparecer en repositorio público.

## 13.2 Orden de demostración técnica

```text
1. Landing y banner de demo con datos ficticios.
2. Registro/login y consentimiento.
3. Evaluación PHQ-9/GAD-7 con resultado orientativo.
4. Caso de crisis sintético: prioridad humana y cero Gemini.
5. Simulador del recorrido presencial real.
6. Ficha privada, selección de campos y QR opaco.
7. Login psicólogo y consulta del QR autorizado.
8. Copiloto por tarea guiada + fuente RAG.
9. Caso LLM bloqueado/fallback o red-team resumido.
10. Panel admin: métricas agregadas/auditoría.
11. Cierre con arquitectura C4, ADRs y límites del sistema.
```

## 13.3 Plan B de demostración

| Riesgo | Plan B |
|---|---|
| Sin internet | Ejecutar Docker local y usar `FakeOrientationAssistantAdapter`. |
| Gemini sin cuota/error | Demostrar fallback, que es comportamiento esperado. |
| Hosting caído | Usar entorno local Docker preprobado. |
| Cámara QR falla | Ingresar token QR manualmente. |
| Correo no disponible | Usar cuentas seed ya activas. |
| Error de DB demo | Restaurar volumen/snapshot seed o iniciar DB local limpia. |
| Mermaid no renderiza en presentación | Llevar exportaciones PNG/PDF de diagramas previamente generadas. |

---

# 14. Checklist operativo antes de exposición

## Infraestructura

- [ ] Laptop cargada y cargador disponible.
- [ ] Docker local probado como respaldo.
- [ ] Navegador con caché/credenciales demo limpias.
- [ ] Variables `.env` verificadas y sin secretos expuestos en pantalla.
- [ ] Base demo seed ejecutada recientemente.
- [ ] URLs demo/localhost verificadas.
- [ ] Internet disponible o plan local activado.

## Sistema

- [ ] CI verde/captura de CI disponible.
- [ ] Migraciones aplicadas.
- [ ] Health checks correctos.
- [ ] Cuentas demo verificadas.
- [ ] QR demo activo generado o flujo de generación probado.
- [ ] Caso QR expirado/revocado preparado si se requiere.
- [ ] Gemini controlado o mock listo.
- [ ] Fallback Gemini probado.

## Seguridad y ética

- [ ] Banner “Datos ficticios” visible.
- [ ] Sin nombres/correos reales en demo.
- [ ] Contactos de crisis válidos o claramente marcados como configuración pendiente.
- [ ] Límite no diagnóstico visible.
- [ ] QR no contiene información sensible.
- [ ] No hay API keys, tokens o contraseñas mostradas en consola/capturas.

## Presentación

- [ ] Guion ensayado.
- [ ] Capturas/video backup de flujos críticos.
- [ ] Diagramas C4 renderizados/preparados.
- [ ] Documentación `.md` accesible.
- [ ] Plan B probado una vez.

---

# 15. Mantenimiento posterior a demo

## 15.1 Acciones inmediatas

- Revocar o rotar claves demo que hayan sido usadas ampliamente.
- Apagar instancia pública si ya no se requiere.
- Eliminar/resetear datos demo según política.
- Revisar logs mínimos por errores/secrets accidentales.
- Registrar defectos observados durante exposición.

## 15.2 Evolución hacia piloto real

Antes de usar CampusMente con estudiantes reales se requiere, como mínimo:

- Validación por psicólogos y responsables de bienestar UNSCH.
- Confirmación institucional de flujo, ubicación, horarios y contactos de crisis.
- Revisión legal/ética de protección de datos y consentimiento.
- Política aprobada de retención, eliminación, backup y acceso.
- Revisión de seguridad independiente/pentest acorde al alcance.
- Proveedor LLM con condiciones de privacidad adecuadas o exclusión de datos sensibles.
- Capacitación de administradores/revisores/psicólogos.
- Plan formal de soporte e incidentes.

---

# 16. Criterios de aceptación del documento

Este documento se considera aprobado si:

- [ ] Define entornos diferenciados y uso exclusivo de datos sintéticos en Fase 1.
- [ ] Incluye Docker Compose, variables, Prisma, migraciones y seeds reproducibles.
- [ ] Define CI con lint, pruebas, build y controles de dependencias/secretos.
- [ ] Define health checks, logs minimizados y métricas técnicas.
- [ ] Incluye procedimiento de despliegue demo, smoke tests y rollback.
- [ ] Incluye operación segura y plan B para exposición.
- [ ] Establece requisitos antes de cualquier uso institucional real.

---

# 17. Siguiente documento

El siguiente entregable será:

> **17-manual-de-usuario-campusmente.md**

Explicará cómo un estudiante utiliza CampusMente: creación de cuenta, consentimiento, evaluación, interpretación orientativa, ayuda urgente, simulador, checklist, ficha, QR, uso seguro del copiloto y límites del sistema.


---

# Configuración y límites de ejecución

El bloque .env es un catálogo de configuración, no un archivo que deba compartirse íntegramente con frontend. `.env.web` contiene solo NODE_ENV, NEXT_PUBLIC_API_BASE_URL y API_INTERNAL_BASE_URL; el API recibe DB, sesiones, SMTP, claves y proveedor. Los secretos nunca son NEXT_PUBLIC. Para Prisma ejecutado en el host, DATABASE_URL utiliza localhost:5432; desde el contenedor API usa postgres:5432. Configurar esas variantes sin imprimir valores secretos.

Para la demo QR_DEFAULT_TTL_MINUTES=10080 y QR_POLICY=bound_psychologist; generación calcula siete días exactos y no permite renuevo implícito. TOKEN_ENCRYPTION_KEY debe codificar una clave de 32 bytes y conservarse fuera de la DB; un placeholder nunca es una clave válida.

LLM_ENABLED=false muestra FALLBACK o MOCK explícitamente según modo; no anuncia una respuesta real de Gemini. Embeddings mock son fixtures y no prueban búsqueda semántica. Antes de cerrar I7, seleccionar/verificar modelo, dimensión y licencia/condiciones, implementar indexación y calibrar umbral con corpus aprobado sintético. No usar el valor 0.72 como umbral validado universal.

Los Dockerfiles, comandos y CI son diseños por implementar y verificar en un clon limpio; no se afirma que ya existan. El agente fija versiones actuales compatibles y lockfile, verifica healthcheck/migraciones/build/test y mantiene un comando de reset sintético. Despliegue local Docker es suficiente para comenzar; el destino de hosting público se decide al preparar la demo externa.

---


## Mapa de revisión 1.2

| Hallazgo | Estado documental | Acción vinculante |
|---|---|---|
| AUD-32 | POR_IMPLEMENTAR | Workflow explícito E2E, DB, build, secret scan; PASS solo con ejecución real, no YAML presente. |
| AUD-33 | PENDIENTE_DECISION | ADR020 y calibración con corpus; mock no equivale a RAG real; credenciales faltantes bloquean smoke real. |
| AUD-34 | POR_IMPLEMENTAR | Guía fija versionada en runtime; DB ausente mensaje limitado sincero; mantener sesión requerida en Fase 1. |
| AUD-38 | POR_IMPLEMENTAR | Separar10 min preview/24 hidempotencia/30 dlogs/7 dbackup demo; borrado y restauración impiden reaparición sin política aprobada. |

Las correcciones documentales no completan las tareas asociadas. La sección 22 prevalece sobre ejemplos previos para decisiones técnicas fijadas. Los pendientes DEC no se consideran resueltos por esta edición.
