-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(100) NOT NULL,
    "entity_id" VARCHAR(100),
    "actor_id" VARCHAR(100),
    "actor_role" VARCHAR(50),
    "outcome" VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
    "metadata" JSONB,
    "ip_hash" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "key" VARCHAR(150) NOT NULL,
    "value_json" JSONB NOT NULL,
    "scope" VARCHAR(50) NOT NULL DEFAULT 'SYSTEM',
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" VARCHAR(100),

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_audit_events_created" ON "audit_events"("created_at");

-- CreateIndex
CREATE INDEX "idx_audit_events_entity" ON "audit_events"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_audit_events_actor" ON "audit_events"("actor_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_system_settings_key" ON "system_settings"("key");

-- CreateIndex
CREATE INDEX "idx_system_settings_scope" ON "system_settings"("scope");
