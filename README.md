<p align="center">
  <img src="docs/assets/logo-placeholder.png" alt="CampusMente" width="120" />
</p>

<h1 align="center">CampusMente v2 — MenteClara</h1>

<p align="center">
  <strong>Sistema inteligente de detección temprana y orientación psicológica universitaria</strong>
</p>

<p align="center">
  <a href="#arquitectura">Arquitectura</a> •
  <a href="#stack-tecnológico">Stack</a> •
  <a href="#estructura-del-proyecto">Estructura</a> •
  <a href="#instalación-y-ejecución">Instalación</a> •
  <a href="#características-principales">Características</a> •
  <a href="#métricas-del-proyecto">Métricas</a> •
  <a href="#documentación">Documentación</a>
</p>

---

## Descripción

**CampusMente** es un sistema de salud mental universitaria diseñado para la detección temprana de riesgos psicológicos en estudiantes de la UNSCH (Universidad Nacional de San Cristóbal de Huamanga). Integra instrumentos clínicos validados (PHQ-9, GAD-7), un protocolo de crisis automatizado, pases QR cifrados para derivación presencial y un copiloto conversacional basado en RAG + LLM (Gemini API).

> **Proyecto académico** — Curso de Arquitectura de Software, UNSCH.  
> **Autor:** Jose Chocce Yaranga

---

## Arquitectura

El sistema sigue una arquitectura de **monolito modular hexagonal** con separación estricta por dominios:

```
┌─────────────────────────────────────────────────────┐
│                    Frontend (Next.js 15)             │
│              Tailwind CSS · App Router               │
├─────────────────────────────────────────────────────┤
│                    API Gateway (NestJS)               │
│          Sesiones · Guards · CORS · Rate Limit       │
├──────┬──────┬──────┬──────┬──────┬──────┬───────────┤
│ Auth │Screen│Crisis│  QR  │Copil.│Admin │ Consulta  │
│      │ ing  │      │ Pass │ RAG  │      │           │
├──────┴──────┴──────┴──────┴──────┴──────┴───────────┤
│         Prisma ORM · PostgreSQL 16 + pgvector        │
└─────────────────────────────────────────────────────┘
```

**Módulos del dominio:**

- **Auth** — Registro, login, recuperación de contraseña, consentimiento informado, RBAC
- **Screening** — Cuestionarios PHQ-9/GAD-7, motor de evaluación con rangos clínicos
- **Crisis** — Protocolo de crisis con escalación automatizada y notificación
- **QR Pass** — Pases cifrados AES-256-GCM con rotación de claves para derivación presencial
- **Copilot** — Asistente conversacional RAG con embeddings pgvector + Gemini API
- **Admin** — Dashboard de métricas, gestión de usuarios y reportes
- **Consulta** — Vinculación estudiante-profesional y gestión de citas

---

## Stack Tecnológico

| Capa                | Tecnología                                                       |
| ------------------- | ---------------------------------------------------------------- |
| **Frontend**        | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS      |
| **Backend**         | NestJS (Node.js ≥22.19), TypeScript                              |
| **Base de datos**   | PostgreSQL 16 + pgvector (embeddings)                            |
| **ORM**             | Prisma                                                           |
| **LLM / IA**        | Google Gemini API (modo mock para desarrollo)                    |
| **Testing**         | Vitest (unit + integration + e2e)                                |
| **Package Manager** | pnpm 12.8.1 (monorepo con workspaces)                            |
| **Contenedores**    | Docker + Docker Compose                                          |
| **CI/CD**           | Scripts de validación automatizados (boundaries, secrets, smoke) |
| **Correo (dev)**    | MailDev (captura SMTP local)                                     |

---

## Estructura del Proyecto

```
CampusMentev2/
├── apps/
│   ├── api/                  # Backend NestJS
│   │   ├── src/
│   │   │   ├── modules/      # Módulos del dominio (auth, screening, crisis, etc.)
│   │   │   ├── prisma/       # Schema, migraciones, seeders
│   │   │   └── main.ts       # Punto de entrada
│   │   ├── test/             # Tests de integración API
│   │   └── Dockerfile
│   └── web/                  # Frontend Next.js
│       ├── src/app/          # App Router (páginas y layouts)
│       ├── src/components/   # Componentes reutilizables
│       └── Dockerfile
├── packages/
│   ├── contracts/            # DTOs, validaciones Zod, tipos compartidos
│   ├── config/               # Configuración centralizada del monorepo
│   └── ui/                   # Componentes UI compartidos
├── docs/                     # Documentación completa del proyecto
│   ├── planes/               # Planes de cada bloque (F0–F11)
│   ├── evidencias/           # 114 archivos de evidencia
│   ├── backlog/              # Product backlog con 131 tasks
│   └── adrs/                 # 19 ADRs (Architecture Decision Records)
├── scripts/                  # Scripts de validación y operaciones
├── docker-compose.yml        # Orquestación multi-servicio
├── .env.example              # Plantilla de variables de entorno
├── pnpm-workspace.yaml       # Configuración del monorepo
└── turbo.json                # Pipeline de Turborepo
```

---

## Instalación y Ejecución

### Prerrequisitos

- **Node.js** ≥ 22.19.0
- **pnpm** ≥ 9.0.0
- **Docker** y **Docker Compose** (para PostgreSQL + pgvector)
- **Git**

### Configuración inicial

```bash
# 1. Clonar el repositorio
git clone https://github.com/JOSECHOCCE/MenteClara.git
cd MenteClara

# 2. Copiar variables de entorno
cp .env.example .env

# 3. Instalar dependencias
pnpm install

# 4. Levantar PostgreSQL con pgvector (Docker)
docker compose up -d postgres maildev

# 5. Generar el cliente Prisma y ejecutar migraciones
pnpm --filter @campusmente/api run db:generate
pnpm --filter @campusmente/api run db:migrate

# 6. (Opcional) Poblar datos de demostración
pnpm --filter @campusmente/api run db:seed
```

### Desarrollo local

```bash
# Iniciar API y Web en paralelo
pnpm dev

# O iniciar por separado:
pnpm --filter @campusmente/api run dev    # API en http://localhost:4000
pnpm --filter @campusmente/web run dev    # Web en http://localhost:3000
```

### Ejecución con Docker Compose (producción local)

```bash
# Construir y levantar todos los servicios
docker compose up --build

# Con proxy Nginx (perfil remoto)
docker compose --profile remote up --build
```

### Tests

```bash
# Ejecutar toda la suite de tests (1,791 tests)
pnpm test

# Solo tests unitarios
pnpm test:unit

# Solo tests de integración API
pnpm test:api

# Tests de rendimiento
pnpm test:perf
```

---

## Características Principales

### 🧠 Evaluación Psicológica

- Cuestionarios clínicos validados: **PHQ-9** (depresión) y **GAD-7** (ansiedad)
- Motor de evaluación con rangos clínicos automatizados
- Historial de evaluaciones por estudiante

### 🚨 Protocolo de Crisis

- Detección automática de riesgo alto/crítico
- Escalación automatizada con notificación al profesional de guardia
- Registro de intervenciones y seguimiento

### 🔐 Autenticación y Privacidad

- Registro con consentimiento informado obligatorio
- RBAC (Estudiante, Psicólogo, Administrador)
- Centro de privacidad con gestión de datos personales
- Purga y retención técnica con políticas configurables

### 📱 Pase QR Cifrado

- Generación de pases QR con cifrado AES-256-GCM
- Rotación de claves sin interrupción de servicio (Keyring)
- Verificación presencial para derivación al servicio psicológico

### 🤖 Copiloto Conversacional (RAG + LLM)

- Asistente basado en Retrieval-Augmented Generation
- Embeddings almacenados en pgvector
- Integración con Google Gemini API
- Modo mock para desarrollo sin costos de API

### 📊 Panel de Administración

- Dashboard de métricas de uso y tendencias
- Gestión de usuarios y roles
- Reportes y exportaciones

### 🔄 Operaciones

- Respaldos cifrados con restauración verificada
- Rotación automatizada de claves QR
- Motor de purga y retención de datos
- Runbooks de respuesta a incidentes
- Scripts de validación: boundaries, secrets, smoke tests

---

## Métricas del Proyecto

| Indicador                           | Valor            |
| ----------------------------------- | ---------------- |
| **Tests automatizados**             | 1,791 (0 fallos) |
| **Bloques de implementación**       | 12 (F0–F11)      |
| **Requisitos funcionales (RF)**     | 76 verificados   |
| **Requisitos no funcionales (RNF)** | 105 verificados  |
| **Historias de usuario (HU)**       | 60 implementadas |
| **Casos de uso (CU)**               | 33 implementados |
| **Casos de prueba (TC)**            | 216 ejecutados   |
| **Documentos de evidencia**         | 114              |
| **ADRs**                            | 19               |

### Distribución de tests por paquete

| Paquete                  | Tests |
| ------------------------ | ----- |
| `@campusmente/api`       | 1,115 |
| `@campusmente/contracts` | 525   |
| `@campusmente/web`       | 62    |
| `@campusmente/ui`        | 46    |
| `@campusmente/config`    | 43    |

---

## Documentación

El proyecto cuenta con documentación exhaustiva en la carpeta [`docs/`](docs/):

- **Planes de bloques** (`docs/planes/`) — Plan detallado de cada bloque F0–F11
- **Product Backlog** (`docs/backlog/`) — 131 tareas con estados y trazabilidad
- **ADRs** (`docs/adrs/`) — 19 decisiones arquitectónicas documentadas
- **Evidencias** (`docs/evidencias/`) — 114 archivos de pruebas y validaciones
- **Matriz de cobertura** (`docs/24-matriz-cobertura.md`) — Trazabilidad RF↔RNF↔HU↔CU↔TC
- **Manuales** — Guías de usuario para estudiante, profesional y administrador
- **Runbooks operacionales** — Procedimientos de respuesta a incidentes

---

## Ramas del Proyecto

El desarrollo se organizó en 12 bloques incrementales, cada uno en su propia rama feature:

| Rama                                           | Bloque | Descripción                                                 |
| ---------------------------------------------- | ------ | ----------------------------------------------------------- |
| `feature/f0-foundations`                       | F0     | Fundamentos: monorepo, CI, contracts, configuración base    |
| `feature/f1-identity-security`                 | F1     | Identidad y seguridad: auth, RBAC, sesiones, consentimiento |
| `feature/f2-content-rules-crisis`              | F2     | Contenido, reglas clínicas y protocolo de crisis            |
| `feature/f3-evaluations-assessments`           | F3     | Evaluaciones: motor PHQ-9/GAD-7, historial                  |
| `feature/f4-simulator-checklist`               | F4     | Simulador y checklist de verificación                       |
| `feature/f5-preparation-sheet-qr-pass`         | F5     | Ficha de preparación y sistema QR Pass                      |
| `feature/f6-professional-consultation-binding` | F6     | Consultas y vinculación profesional                         |
| `feature/f7-copilot-rag-llm`                   | F7     | Copiloto RAG + LLM (Gemini API)                             |
| `feature/f8-admin-metrics`                     | F8     | Administración y métricas                                   |
| `feature/f9-quality-verification`              | F9     | Calidad y verificación integral                             |
| `feature/f10-operations-deployment`            | F10    | Operación, despliegue y manuales                            |
| `feature/f11-scope-closure`                    | F11    | Cierre de alcance y certificación Fase 1                    |

---

## Variables de Entorno

Copiar `.env.example` a `.env` y ajustar según el entorno:

| Variable                | Descripción                                 | Default                 |
| ----------------------- | ------------------------------------------- | ----------------------- |
| `NODE_ENV`              | Entorno de ejecución                        | `development`           |
| `DEMO_MODE`             | Modo demostración (datos sintéticos)        | `true`                  |
| `PORT`                  | Puerto del API                              | `4000`                  |
| `DATABASE_URL`          | Conexión PostgreSQL                         | ver `.env.example`      |
| `SESSION_SECRET`        | Secreto para sesiones (mín. 16 chars)       | ver `.env.example`      |
| `GEMINI_API_KEY`        | API key de Google Gemini (opcional en mock) | —                       |
| `NEXT_PUBLIC_API_URL`   | URL del API desde el frontend               | `http://localhost:4000` |
| `NEXT_PUBLIC_DEMO_MODE` | Modo demo en frontend                       | `true`                  |

---

## Licencia

Proyecto académico desarrollado para el curso de **Arquitectura de Software** de la Universidad Nacional de San Cristóbal de Huamanga (UNSCH). Uso exclusivamente educativo y de investigación.

---

<p align="center">
  Desarrollado con 💜 por <strong>Jose Chocce Yaranga</strong> — UNSCH 2026
</p>
