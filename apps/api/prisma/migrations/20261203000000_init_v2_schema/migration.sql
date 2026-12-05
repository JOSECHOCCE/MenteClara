-- Enable required PostgreSQL extensions (idempotent across local Docker, Neon, RDS and Azure)
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'PSYCHOLOGIST', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "KnowledgeIndexStatus" AS ENUM ('PENDING', 'INDEXED', 'FAILED');

-- CreateEnum
CREATE TYPE "ScreeningStatus" AS ENUM ('SCORED', 'AI_COMPLETED', 'AI_FALLBACK', 'CRISIS_LOCKED');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('MINIMAL', 'MILD', 'MODERATE', 'HIGH', 'CRISIS');

-- CreateEnum
CREATE TYPE "ScreeningDimension" AS ENUM ('ANXIETY', 'MOOD', 'ACADEMIC_BURNOUT', 'SLEEP', 'ACUTE_RISK');

-- CreateEnum
CREATE TYPE "DimensionSeverity" AS ENUM ('MINIMAL', 'MILD', 'MODERATE', 'MODERATELY_SEVERE', 'SEVERE', 'CRITICAL');

-- CreateEnum
CREATE TYPE "CalmToolType" AS ENUM ('BREATHING', 'GROUNDING_54321', 'COGNITIVE_REFRAMER', 'ACADEMIC_UNBLOCKER');

-- CreateEnum
CREATE TYPE "ContextPassStatus" AS ENUM ('ACTIVE', 'ATTENDED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AuditOutcome" AS ENUM ('SUCCESS', 'DENIED', 'ERROR');

-- CreateEnum
CREATE TYPE "BackupTrigger" AS ENUM ('CRON', 'MANUAL_ADMIN');

-- CreateEnum
CREATE TYPE "BackupStatus" AS ENUM ('COMPLETED', 'FAILED', 'VERIFIED');

-- CreateTable
CREATE TABLE "faculties" (
    "id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faculties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schools" (
    "id" UUID NOT NULL,
    "faculty_id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "display_alias" VARCHAR(120),
    "school_id" UUID,
    "academic_cycle" SMALLINT,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "csrf_secret_hash" CHAR(64) NOT NULL,
    "ip_hash" CHAR(64) NOT NULL,
    "user_agent" VARCHAR(512),
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "version" VARCHAR(32) NOT NULL,
    "accepted_screening" BOOLEAN NOT NULL,
    "accepted_ai_processing" BOOLEAN NOT NULL,
    "accepted_anonymized_stats" BOOLEAN NOT NULL,
    "ip_hash" CHAR(64) NOT NULL,
    "accepted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wellness_guide_steps" (
    "id" UUID NOT NULL,
    "step_number" SMALLINT NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "summary" VARCHAR(320) NOT NULL,
    "instructions_md" TEXT NOT NULL,
    "image_key" VARCHAR(255),
    "image_cdn_url" VARCHAR(512),
    "location_hint" VARCHAR(200),
    "required_documents" JSONB NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "wellness_guide_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_status" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "is_open_today" BOOLEAN NOT NULL,
    "attention_hours" VARCHAR(160) NOT NULL,
    "location_name" VARCHAR(200) NOT NULL,
    "location_reference" VARCHAR(320) NOT NULL,
    "announcement_banner" TEXT,
    "emergency_phone_unsch" VARCHAR(60) NOT NULL,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "service_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_documents" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "dimension_tag" VARCHAR(40) NOT NULL,
    "source_reference" VARCHAR(240) NOT NULL,
    "content_md" TEXT NOT NULL,
    "checksum_sha256" CHAR(64) NOT NULL,
    "index_status" "KnowledgeIndexStatus" NOT NULL DEFAULT 'PENDING',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "knowledge_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_chunks" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "chunk_index" SMALLINT NOT NULL,
    "content" TEXT NOT NULL,
    "token_count" SMALLINT NOT NULL,
    "embedding" vector(768),
    "metadata" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "knowledge_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "screenings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "school_id_snapshot" UUID NOT NULL,
    "academic_cycle_snapshot" SMALLINT,
    "status" "ScreeningStatus" NOT NULL,
    "overall_risk_level" "RiskLevel" NOT NULL,
    "triggers_selected" JSONB NOT NULL,
    "free_text_encrypted" TEXT,
    "encryption_key_version" SMALLINT,
    "ai_job_id" VARCHAR(128),
    "completed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "screenings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "screening_answers" (
    "id" UUID NOT NULL,
    "screening_id" UUID NOT NULL,
    "instrument_code" VARCHAR(40) NOT NULL,
    "question_code" VARCHAR(40) NOT NULL,
    "raw_value" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "screening_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "screening_dimension_scores" (
    "id" UUID NOT NULL,
    "screening_id" UUID NOT NULL,
    "dimension" "ScreeningDimension" NOT NULL,
    "raw_score" SMALLINT NOT NULL,
    "max_score" SMALLINT NOT NULL,
    "normalized_pct" DECIMAL(5,2) NOT NULL,
    "severity" "DimensionSeverity" NOT NULL,
    "interpretation_key" VARCHAR(80) NOT NULL,

    CONSTRAINT "screening_dimension_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_preclinical_reports" (
    "id" UUID NOT NULL,
    "screening_id" UUID NOT NULL,
    "student_empathic_summary" TEXT NOT NULL,
    "identified_stressors" JSONB NOT NULL,
    "recommended_tools" JSONB NOT NULL,
    "rag_chunk_ids" JSONB NOT NULL,
    "psychologist_brief_encrypted" TEXT NOT NULL,
    "encryption_key_version" SMALLINT NOT NULL,
    "model_used" VARCHAR(120) NOT NULL,
    "tier_used" VARCHAR(40) NOT NULL,
    "gateway_cached" BOOLEAN NOT NULL DEFAULT false,
    "latency_ms" INTEGER NOT NULL,
    "total_tokens" INTEGER NOT NULL,
    "fallback_used" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_preclinical_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crisis_events" (
    "id" UUID NOT NULL,
    "screening_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "trigger_source" VARCHAR(60) NOT NULL,
    "acknowledged_resources_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crisis_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calm_tool_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "screening_id" UUID,
    "tool_type" "CalmToolType" NOT NULL,
    "pre_distress_level" SMALLINT,
    "post_distress_level" SMALLINT,
    "structured_payload_encrypted" TEXT,
    "encryption_key_version" SMALLINT,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "duration_seconds" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calm_tool_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_checkins" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "checkin_date" DATE NOT NULL,
    "mood_score" SMALLINT NOT NULL,
    "sleep_score" SMALLINT NOT NULL,
    "academic_load_score" SMALLINT NOT NULL,
    "short_note_encrypted" TEXT,
    "encryption_key_version" SMALLINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "context_passes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "screening_id" UUID NOT NULL,
    "qr_token_hash" CHAR(64) NOT NULL,
    "short_code_hash" CHAR(64) NOT NULL,
    "short_code_hint" CHAR(2) NOT NULL,
    "encrypted_clinical_snapshot" TEXT NOT NULL,
    "encryption_key_version" SMALLINT NOT NULL,
    "status" "ContextPassStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "attended_at" TIMESTAMPTZ(6),
    "attended_by_psychologist_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "context_passes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "actor_role" VARCHAR(32),
    "action" VARCHAR(80) NOT NULL,
    "resource_type" VARCHAR(60) NOT NULL,
    "resource_id" VARCHAR(120),
    "outcome" "AuditOutcome" NOT NULL,
    "ip_hash" CHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_records" (
    "id" UUID NOT NULL,
    "triggered_by" "BackupTrigger" NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "checksum_sha256" CHAR(64) NOT NULL,
    "encryption_key_version" SMALLINT NOT NULL,
    "status" "BackupStatus" NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backup_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "faculties_code_key" ON "faculties"("code");

-- CreateIndex
CREATE UNIQUE INDEX "schools_code_key" ON "schools"("code");

-- CreateIndex
CREATE INDEX "idx_schools_faculty_id" ON "schools"("faculty_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_users_email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_school_id" ON "users"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "idx_sessions_user_id" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "idx_consents_user_version" ON "consents"("user_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "wellness_guide_steps_step_number_key" ON "wellness_guide_steps"("step_number");

-- CreateIndex
CREATE UNIQUE INDEX "wellness_guide_steps_slug_key" ON "wellness_guide_steps"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_documents_slug_key" ON "knowledge_documents"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "ux_knowledge_chunks_doc_idx" ON "knowledge_chunks"("document_id", "chunk_index");

-- CreateIndex
CREATE INDEX "idx_screenings_user_completed" ON "screenings"("user_id", "completed_at" DESC);

-- CreateIndex
CREATE INDEX "idx_screenings_school_completed_risk" ON "screenings"("school_id_snapshot", "completed_at" DESC, "overall_risk_level");

-- CreateIndex
CREATE UNIQUE INDEX "ux_screening_answers_question" ON "screening_answers"("screening_id", "question_code");

-- CreateIndex
CREATE UNIQUE INDEX "ux_screening_dimension_scores_dim" ON "screening_dimension_scores"("screening_id", "dimension");

-- CreateIndex
CREATE UNIQUE INDEX "ai_preclinical_reports_screening_id_key" ON "ai_preclinical_reports"("screening_id");

-- CreateIndex
CREATE UNIQUE INDEX "crisis_events_screening_id_key" ON "crisis_events"("screening_id");

-- CreateIndex
CREATE INDEX "idx_crisis_events_user_id" ON "crisis_events"("user_id");

-- CreateIndex
CREATE INDEX "idx_calm_tool_sessions_user_created" ON "calm_tool_sessions"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_daily_checkins_user_date" ON "daily_checkins"("user_id", "checkin_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ux_daily_checkins_user_date" ON "daily_checkins"("user_id", "checkin_date");

-- CreateIndex
CREATE UNIQUE INDEX "context_passes_qr_token_hash_key" ON "context_passes"("qr_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "context_passes_short_code_hash_key" ON "context_passes"("short_code_hash");

-- CreateIndex
CREATE INDEX "idx_context_passes_user_status" ON "context_passes"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_audit_logs_created_action" ON "audit_logs"("created_at" DESC, "action", "outcome");

-- CreateIndex
CREATE UNIQUE INDEX "backup_records_storage_key_key" ON "backup_records"("storage_key");

-- Vectorial HNSW index for RAG semantic retrieval (docs/04 Section 4)
CREATE INDEX "idx_knowledge_chunks_embedding_hnsw"
    ON "knowledge_chunks"
    USING hnsw ("embedding" vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- Partial index for active context passes (docs/04 Section 4)
CREATE INDEX "idx_context_passes_status_expires"
    ON "context_passes" ("status", "expires_at")
    WHERE "status" = 'ACTIVE';

-- Domain CHECK invariants (docs/04 Section 3)
ALTER TABLE "users"
    ADD CONSTRAINT "chk_users_academic_cycle"
    CHECK ("academic_cycle" IS NULL OR ("academic_cycle" BETWEEN 1 AND 12));

ALTER TABLE "users"
    ADD CONSTRAINT "chk_users_student_school_required"
    CHECK (
        ("role" = 'STUDENT' AND "school_id" IS NOT NULL AND "academic_cycle" IS NOT NULL)
        OR ("role" <> 'STUDENT' AND "school_id" IS NULL AND "academic_cycle" IS NULL)
    );

ALTER TABLE "service_status"
    ADD CONSTRAINT "chk_service_status_singleton"
    CHECK ("id" = 1);

ALTER TABLE "screenings"
    ADD CONSTRAINT "chk_screenings_academic_cycle_snapshot"
    CHECK ("academic_cycle_snapshot" IS NULL OR ("academic_cycle_snapshot" BETWEEN 1 AND 12));

ALTER TABLE "screening_answers"
    ADD CONSTRAINT "chk_screening_answers_raw_value"
    CHECK ("raw_value" BETWEEN 0 AND 4);

ALTER TABLE "calm_tool_sessions"
    ADD CONSTRAINT "chk_calm_tool_sessions_pre_distress"
    CHECK ("pre_distress_level" IS NULL OR ("pre_distress_level" BETWEEN 1 AND 10));

ALTER TABLE "calm_tool_sessions"
    ADD CONSTRAINT "chk_calm_tool_sessions_post_distress"
    CHECK ("post_distress_level" IS NULL OR ("post_distress_level" BETWEEN 1 AND 10));

ALTER TABLE "daily_checkins"
    ADD CONSTRAINT "chk_daily_checkins_scores"
    CHECK (
        ("mood_score" BETWEEN 1 AND 5)
        AND ("sleep_score" BETWEEN 1 AND 5)
        AND ("academic_load_score" BETWEEN 1 AND 5)
    );

-- AddForeignKey
ALTER TABLE "schools" ADD CONSTRAINT "schools_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wellness_guide_steps" ADD CONSTRAINT "wellness_guide_steps_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_status" ADD CONSTRAINT "service_status_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "knowledge_chunks_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "knowledge_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screenings" ADD CONSTRAINT "screenings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screenings" ADD CONSTRAINT "screenings_school_id_snapshot_fkey" FOREIGN KEY ("school_id_snapshot") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screening_answers" ADD CONSTRAINT "screening_answers_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "screenings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screening_dimension_scores" ADD CONSTRAINT "screening_dimension_scores_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "screenings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_preclinical_reports" ADD CONSTRAINT "ai_preclinical_reports_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "screenings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_events" ADD CONSTRAINT "crisis_events_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "screenings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_events" ADD CONSTRAINT "crisis_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calm_tool_sessions" ADD CONSTRAINT "calm_tool_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calm_tool_sessions" ADD CONSTRAINT "calm_tool_sessions_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "screenings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_checkins" ADD CONSTRAINT "daily_checkins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "context_passes" ADD CONSTRAINT "context_passes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "context_passes" ADD CONSTRAINT "context_passes_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "screenings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "context_passes" ADD CONSTRAINT "context_passes_attended_by_psychologist_id_fkey" FOREIGN KEY ("attended_by_psychologist_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
