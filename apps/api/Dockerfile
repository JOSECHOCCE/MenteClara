# ==============================================================================
# CampusMente API — Dockerfile Multi-Stage (CM-OPS-005 / Spec S5)
# Etapas: base -> builder -> runner (usuario no-root 'node', tamaño mínimo)
# Invariantes: migrations-before-serving, timezone configurada, cero secretos embebidos.
# ==============================================================================

# ------------------------------------------------------------------------------
# Etapa 1: Base
# ------------------------------------------------------------------------------
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat curl tzdata
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.8.1 --activate
WORKDIR /app

# ------------------------------------------------------------------------------
# Etapa 2: Builder
# ------------------------------------------------------------------------------
FROM base AS builder
WORKDIR /app

# Copiar manifiestos de dependencias para aprovechar caché de capas
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/config/package.json ./packages/config/
COPY packages/ui/package.json ./packages/ui/
COPY apps/api/package.json ./apps/api/

# Instalar dependencias completas del monorepo
RUN pnpm install --frozen-lockfile

# Copiar código fuente y esquemas de Prisma
COPY packages/contracts/ ./packages/contracts/
COPY packages/config/ ./packages/config/
COPY packages/ui/ ./packages/ui/
COPY prisma/ ./prisma/
COPY scripts/ ./scripts/
COPY apps/api/ ./apps/api/
COPY tsconfig.base.json ./

# Compilar paquetes compartidos del monorepo
RUN pnpm --filter @campusmente/contracts build
RUN pnpm --filter @campusmente/config build

# Generar cliente Prisma para PostgreSQL/pgvector
RUN pnpm --filter @campusmente/api run db:generate

# Compilar Backend NestJS
RUN pnpm --filter @campusmente/api build

# ------------------------------------------------------------------------------
# Etapa 3: Runner (Producción y Demostración)
# ------------------------------------------------------------------------------
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV TZ=America/Lima

# Copiar paquetes compilados y dependencias necesarias
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/packages/contracts ./packages/contracts
COPY --from=builder /app/packages/config ./packages/config
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/docker-entrypoint.sh ./apps/api/docker-entrypoint.sh

# Configurar permisos para usuario no-root
RUN chmod +x ./apps/api/docker-entrypoint.sh
USER node

EXPOSE 4000

# Verificación de salud del contenedor
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4000/health/ready || exit 1

ENTRYPOINT ["./apps/api/docker-entrypoint.sh"]
CMD ["node", "apps/api/dist/main.js"]

