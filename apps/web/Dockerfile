# ==============================================================================
# CampusMente Web — Dockerfile Multi-Stage (CM-OPS-005 / Spec S5)
# Etapas: base -> builder -> runner (usuario no-root, Next.js standalone)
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

# Copiar manifiestos de dependencias
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/config/package.json ./packages/config/
COPY packages/ui/package.json ./packages/ui/
COPY apps/web/package.json ./apps/web/

# Instalar dependencias
RUN pnpm install --frozen-lockfile

# Copiar código fuente
COPY packages/contracts/ ./packages/contracts/
COPY packages/config/ ./packages/config/
COPY packages/ui/ ./packages/ui/
COPY apps/web/ ./apps/web/
COPY tsconfig.base.json ./

# Compilar dependencias compartidas
RUN pnpm --filter @campusmente/contracts build
RUN pnpm --filter @campusmente/config build
RUN pnpm --filter @campusmente/ui build || true

# Compilar frontend Next.js (prohibido quemar secretos en build / RNF-PRI-06)
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
RUN pnpm --filter @campusmente/web build

# ------------------------------------------------------------------------------
# Etapa 3: Runner
# ------------------------------------------------------------------------------
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1
ENV TZ=America/Lima

# Crear usuario y grupo no-root para seguridad
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copiar artefactos de compilación
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next ./apps/web/.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/web/package.json ./apps/web/package.json

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3000 || exit 1

CMD ["pnpm", "--filter", "@campusmente/web", "start"]

