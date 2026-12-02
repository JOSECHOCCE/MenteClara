#!/bin/sh
set -e

# ==============================================================================
# CampusMente API — Entrypoint de Contenedor (CM-OPS-005 / Spec S5)
# Invariante: Ejecuta 'migrations-before-serving' antes de levantar el servidor.
# ==============================================================================

echo "[CampusMente API Container] Verificando conectividad con base de datos..."

# Ejecutar migraciones pendientes antes de iniciar servicio (migrations-before-serving)
echo "[CampusMente API Container] Aplicando migraciones de Prisma (migrations-before-serving)..."
npx prisma migrate deploy --schema=./prisma/schema.prisma

# Opcional: Sembrado automático en modo demostración si se solicita explícitamente
if [ "$AUTO_SEED_DEMO" = "true" ]; then
  echo "[CampusMente API Container] AUTO_SEED_DEMO activo: Ejecutando sembrado sintético..."
  npx tsx ./prisma/seed.ts || echo "[CampusMente API Container] Aviso: Sembrado omitido o ya existente."
fi

echo "[CampusMente API Container] Migraciones completadas. Iniciando servidor NestJS..."
exec "$@"

