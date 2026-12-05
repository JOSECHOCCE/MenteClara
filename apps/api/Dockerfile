# Dockerfile multi-etapa de producción para @campusmente/api (Cloud-Agnostic)
FROM node:22-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl && \
    npm install -g pnpm@12.8.1

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/config/package.json ./packages/config/
COPY packages/contracts/package.json ./packages/contracts/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --filter @campusmente/api... --frozen-lockfile

COPY packages/config ./packages/config
COPY packages/contracts ./packages/contracts
COPY apps/api/tsconfig.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma
COPY apps/api/src ./apps/api/src

RUN pnpm --filter @campusmente/contracts run build && \
    pnpm --filter @campusmente/api run db:generate && \
    pnpm --filter @campusmente/api run build && \
    pnpm --filter @campusmente/api --prod deploy --legacy /app/out && \
    node -e "const fs=require('fs'),path=require('path'); const srcPkg=path.dirname(require.resolve('@prisma/client/package.json',{paths:['/app/apps/api']})); const dstPkg=path.dirname(require.resolve('@prisma/client/package.json',{paths:['/app/out']})); const src=path.dirname(require.resolve('.prisma/client/default',{paths:[srcPkg]})); const dst=path.dirname(require.resolve('.prisma/client/default',{paths:[dstPkg]})); fs.rmSync(dst,{recursive:true,force:true}); fs.cpSync(src,dst,{recursive:true});"

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

RUN apk add --no-cache openssl && \
    addgroup -S menteclara && adduser -S menteclara -G menteclara

COPY --from=builder --chown=menteclara:menteclara /app/out/node_modules ./node_modules
COPY --from=builder --chown=menteclara:menteclara /app/out/package.json ./package.json
COPY --from=builder --chown=menteclara:menteclara /app/out/dist ./dist
COPY --from=builder --chown=menteclara:menteclara /app/apps/api/prisma ./prisma

USER menteclara
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "const port = process.env.PORT || 4000; fetch('http://127.0.0.1:' + port + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main.js"]
