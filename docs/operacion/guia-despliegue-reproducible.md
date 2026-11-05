# Guía Operacional: Despliegue Reproducible, Contenedorización e Inicio Limpio

| Campo | Valor |
|---|---|
| **Código** | GUIA-OPS-005-DEP |
| **Versión** | 1.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-005 (Bloque F10) |
| **Requisitos Trazables** | RNF-COMP-04, RNF-COMP-05, RNF-COMP-06, RNF-MOD-08, HU-QA-09, ADR-019, Spec S5 |

---

## 1. Propósito y Alcance

Esta guía formaliza las especificaciones técnicas y los pasos operativos para clonar, compilar, configurar, migrar, sembrar y desplegar CampusMente v2 de manera 100% reproducible y libre de secretos en el código fuente.

### Invariantes de Despliegue Reproducible (Spec S5):
1. **Clon Limpio Automatizado**: El sistema compila y arranca en un entorno virgen ejecutando `pnpm install`, `pnpm build`, `pnpm db:migrate` y `pnpm db:seed` sin bloqueos.
2. **Rechazo Estricto de Placeholders**: Cadenas de ejemplo como `YOUR_API_KEY`, `CHANGE_ME` o `TODO` son detectadas y rechazadas en el arranque; los placeholders jamás son admitidos como secretos válidos (`isPlaceholderKey`).
3. **Garantía Migrations-Before-Serving**: El contenedor del backend jamás inicia la escucha de peticiones HTTP en el puerto 4000 sin haber completado con éxito `prisma migrate deploy`.
4. **Ejecución con Usuario No-Root**: Las imágenes de producción corren bajo los usuarios no privilegiados `node` (en la API) y `nextjs` (en la Web).
5. **Zona Horaria Estandarizada (RNF-COMP-06)**: Configurada de manera explícita en `America/Lima` (UTC-5) para sincronizar timestamps de citas y expiración de pases QR en el contexto de la UNSCH.
6. **UserDB Mínimo de Demostración**: El sembrado sintético garantiza la disponibilidad de los tres roles base indispensables: `STUDENT`, `PSYCHOLOGIST` y `ADMIN`.

---

## 2. Topología de Contenedores Multi-Stage

```mermaid
flowchart TD
    subgraph DockerCompose["Docker Compose Multi-Servicio"]
        PG["PostgreSQL 16 + pgvector (Puerto 5433/5432)"]
        MAIL["Maildev SMTP/Web (Puertos 1025/1080)"]
        API["CampusMente API (NestJS / Puerto 4000)"]
        WEB["CampusMente Web (Next.js / Puerto 3000)"]
        PROXY["Nginx Reverse Proxy (Puertos 80/443 - Perfil Remote)"]
    end

    PG -- "healthcheck OK" --> API
    API -- "service_started" --> WEB
    WEB --> PROXY
    API --> PROXY
```

### 2.1 Estructura Multi-Stage de Dockerfiles
Tanto [`apps/api/Dockerfile`](../../apps/api/Dockerfile) como [`apps/web/Dockerfile`](../../apps/web/Dockerfile) implementan tres etapas aisladas:
1. **Etapa `base`**: `node:22-alpine` con `tzdata`, `curl` y `pnpm` habilitado vía corepack.
2. **Etapa `builder`**: Resuelve dependencias del monorepo (`pnpm install --frozen-lockfile`), compila paquetes compartidos (`@campusmente/contracts`, `@campusmente/config`), genera el cliente Prisma y genera los bundles optimizados.
3. **Etapa `runner`**: Imagen final de tamaño reducido sin herramientas de compilación, ejecutada bajo usuario no-root (`node` o `nextjs`) y con `HEALTHCHECK` activo.

---

## 3. Protocolo de Inicio Rápido en Clon Limpio

### Paso 1: Clonar e Instalar Dependencias
```bash
git clone <URL_REPOSITORIO> campusmente
cd campusmente
pnpm install
```

### Paso 2: Configurar Variables de Entorno sin Placeholders
Copiar las plantillas base:
```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```
> [!IMPORTANT]
> Si configura proveedores externos (Gemini o Google OIDC), asegúrese de colocar claves reales o deje los campos vacíos para operar en modo sintético/demo. Valores como `YOUR_API_KEY` provocarán un fallo inmediato en la validación de inicio.

### Paso 3: Levantar Infraestructura Base
```bash
docker compose up -d postgres maildev
```

### Paso 4: Aplicar Migraciones y Sembrado Sintético
```bash
pnpm db:migrate
pnpm db:seed
```

### Paso 5: Ejecutar la Verificación de Humo (Smoke Test)
```bash
node scripts/smoke-test.mjs
```
El script certifica automáticamente la conformidad de las 6 compuertas de despliegue reproducible.

