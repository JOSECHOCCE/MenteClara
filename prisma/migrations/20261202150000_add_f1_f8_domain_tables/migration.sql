-- Migration: add_f1_f8_domain_tables
-- Materializes the 28 domain tables, indexes, and foreign keys defined in prisma/schema.prisma (Blocks F1-F8)
-- that were not yet present in prisma/migrations/.

-- CreateTable
CREATE TABLE "incidents" (
    "id" UUID NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(50) NOT NULL,
    "severity" VARCHAR(50) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    "reported_by_user_id" VARCHAR(100),
    "assigned_to_user_id" VARCHAR(100),
    "fingerprint" VARCHAR(128),
    "occurrence_count" INTEGER NOT NULL DEFAULT 1,
    "last_occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolution_summary" TEXT,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deletion_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reason" VARCHAR(255),
    "status" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scheduled_for" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "deletion_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_resources" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "category" VARCHAR(50) NOT NULL,
    "resource_type" VARCHAR(50) NOT NULL,
    "current_version_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "content_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_versions" (
    "id" UUID NOT NULL,
    "content_resource_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "summary" TEXT,
    "body_markdown" TEXT NOT NULL,
    "source_reference" TEXT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "valid_from" TIMESTAMPTZ(6),
    "valid_to" TIMESTAMPTZ(6),
    "created_by_user_id" UUID NOT NULL,
    "approved_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_reviews" (
    "id" UUID NOT NULL,
    "content_version_id" UUID NOT NULL,
    "reviewer_user_id" UUID NOT NULL,
    "decision" VARCHAR(30) NOT NULL,
    "comments" TEXT,
    "reviewed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_chunks" (
    "id" UUID NOT NULL,
    "content_version_id" UUID NOT NULL,
    "content_resource_id" UUID NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "model_id" VARCHAR(100) NOT NULL,
    "dimension" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "token_count" INTEGER,
    "embedding_json" JSONB NOT NULL,
    "embedding" vector(768),
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "dedup_key" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "content_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "embedding_jobs" (
    "id" UUID NOT NULL,
    "content_version_id" UUID NOT NULL,
    "job_type" VARCHAR(30) NOT NULL,
    "model_id" VARCHAR(100) NOT NULL,
    "dimension" INTEGER NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "retries" INTEGER NOT NULL DEFAULT 0,
    "max_retries" INTEGER NOT NULL DEFAULT 3,
    "dedup_key" VARCHAR(255) NOT NULL,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "embedding_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "copilot_audit_logs" (
    "id" UUID NOT NULL,
    "task_code" VARCHAR(100) NOT NULL,
    "outcome" VARCHAR(50) NOT NULL,
    "filter_result" VARCHAR(100) NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "prompt_version" VARCHAR(50),
    "model_id" VARCHAR(100),
    "reason_code" VARCHAR(100),
    "sources_count" INTEGER NOT NULL DEFAULT 0,
    "actions_count" INTEGER NOT NULL DEFAULT 0,
    "actor_id" VARCHAR(100),
    "actor_role" VARCHAR(50),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "copilot_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_instruments" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(50) NOT NULL,
    "current_version_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "clinical_instruments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instrument_versions" (
    "id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "instructions" TEXT NOT NULL,
    "reference_period" VARCHAR(100) NOT NULL,
    "language" VARCHAR(10) NOT NULL DEFAULT 'es',
    "source_reference" TEXT NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "valid_from" TIMESTAMPTZ(6),
    "valid_to" TIMESTAMPTZ(6),
    "items" JSONB NOT NULL,
    "scale_options" JSONB NOT NULL,
    "created_by_user_id" UUID,
    "approved_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instrument_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_configurations" (
    "id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "instrument_version_id" UUID,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "source_reference" TEXT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "valid_from" TIMESTAMPTZ(6),
    "valid_to" TIMESTAMPTZ(6),
    "thresholds" JSONB NOT NULL,
    "review_reference" VARCHAR(200),
    "created_by_user_id" UUID,
    "approved_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rule_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crisis_protocols" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "current_version_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "crisis_protocols_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crisis_protocol_versions" (
    "id" UUID NOT NULL,
    "protocol_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "general_guidance" TEXT NOT NULL,
    "immediate_steps" JSONB NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "source_reference" TEXT NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "valid_from" TIMESTAMPTZ(6),
    "valid_to" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "created_by_user_id" UUID,
    "approved_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "crisis_protocol_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_contacts" (
    "id" UUID NOT NULL,
    "protocol_version_id" UUID,
    "name" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(100) NOT NULL,
    "secondary_phone" VARCHAR(100),
    "channel_type" VARCHAR(50) NOT NULL,
    "availability" VARCHAR(150) NOT NULL,
    "address" TEXT,
    "free" BOOLEAN NOT NULL DEFAULT true,
    "source" TEXT NOT NULL,
    "validated_at" TIMESTAMPTZ(6),
    "validated_by_user_id" UUID,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "priority_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "emergency_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crisis_events" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "trigger_source" VARCHAR(50) NOT NULL,
    "rule_code" VARCHAR(100) NOT NULL,
    "protocol_code" VARCHAR(100) NOT NULL,
    "protocol_version" INTEGER NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'TRIGGERED',
    "acknowledged_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "crisis_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMPTZ(6),
    "processed_at" TIMESTAMPTZ(6),
    "discarded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_instruments" (
    "id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "instrument_version_id" UUID NOT NULL,
    "rule_configuration_id" UUID,
    "instrument_code" VARCHAR(50) NOT NULL,
    "instrument_version_number" INTEGER NOT NULL,
    "rule_version_number" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_instruments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_answers" (
    "id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "instrument_code" VARCHAR(50) NOT NULL,
    "item_code" VARCHAR(50) NOT NULL,
    "numeric_value" SMALLINT,
    "text_value" TEXT,
    "is_prefer_not_to_answer" BOOLEAN NOT NULL DEFAULT false,
    "answered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assessment_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_results" (
    "id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "instrument_code" VARCHAR(50) NOT NULL,
    "score" SMALLINT,
    "orientation_level" VARCHAR(50) NOT NULL,
    "rule_version_applied" INTEGER NOT NULL,
    "explanation_snapshot" JSONB NOT NULL,
    "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulator_stages" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description_markdown" TEXT NOT NULL,
    "display_order" SMALLINT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    "content_version" VARCHAR(30) NOT NULL DEFAULT '1.0.0',
    "source_reference" TEXT,
    "is_institutional_validation_pending" BOOLEAN NOT NULL DEFAULT false,
    "requires_in_person_registration" BOOLEAN NOT NULL DEFAULT true,
    "has_digital_booking" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "simulator_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulator_scenarios" (
    "id" UUID NOT NULL,
    "stage_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "prompt_markdown" TEXT NOT NULL,
    "guidance_markdown" TEXT NOT NULL,
    "suggested_phrase" TEXT,
    "is_suggested_phrase_optional" BOOLEAN NOT NULL DEFAULT true,
    "display_order" SMALLINT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    "is_institutional_validation_pending" BOOLEAN NOT NULL DEFAULT false,
    "has_confidentiality_limits_disclaimer" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "simulator_scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulator_progress_events" (
    "id" UUID NOT NULL,
    "event_id" VARCHAR(100) NOT NULL,
    "user_id" UUID,
    "event_code" VARCHAR(50) NOT NULL,
    "stage_code" VARCHAR(50),
    "scenario_code" VARCHAR(80),
    "step_number" SMALLINT,
    "content_version" VARCHAR(30),
    "client_timestamp" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "simulator_progress_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulator_checklists" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL DEFAULT 'Mi lista de preparación',
    "reasons_to_communicate" TEXT,
    "questions_to_ask" TEXT,
    "location_notes" TEXT,
    "validated_schedule_notes" TEXT,
    "required_documents" TEXT,
    "bring_qr_pass" BOOLEAN NOT NULL DEFAULT false,
    "shared_with_professional" BOOLEAN NOT NULL DEFAULT false,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "simulator_checklists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "simulator_checklist_items" (
    "id" UUID NOT NULL,
    "checklist_id" UUID NOT NULL,
    "text" VARCHAR(500) NOT NULL,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "display_order" SMALLINT NOT NULL DEFAULT 1,
    "category" VARCHAR(50),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "simulator_checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preparation_sheets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "concerns" TEXT,
    "questions" TEXT,
    "goals" TEXT,
    "selected_topic_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "preparation_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qr_pass_previews" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "selected_fields" TEXT[],
    "source_preparation_sheet_id" UUID,
    "source_preparation_sheet_revision" INTEGER,
    "source_assessment_id" UUID,
    "consent_version" VARCHAR(50) NOT NULL DEFAULT '1.0',
    "projection" JSONB NOT NULL,
    "projection_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "qr_pass_previews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qr_passes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "preview_id" UUID NOT NULL,
    "policy_version" VARCHAR(50) NOT NULL DEFAULT '1.0',
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "token_hash" VARCHAR(128) NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "key_id" VARCHAR(50) NOT NULL,
    "nonce" VARCHAR(64) NOT NULL,
    "tag" VARCHAR(64) NOT NULL,
    "bound_professional_id" UUID,
    "consulted_at" TIMESTAMPTZ(6),
    "attended_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "qr_passes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_metric_events" (
    "id" UUID NOT NULL,
    "event_id" VARCHAR(128) NOT NULL,
    "event_code" VARCHAR(100) NOT NULL,
    "module" VARCHAR(50) NOT NULL,
    "source" VARCHAR(50) NOT NULL DEFAULT 'DIRECT',
    "actor_hash" VARCHAR(128),
    "faculty_code" VARCHAR(50),
    "campus" VARCHAR(50),
    "metadata" JSONB,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_metric_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_incidents_status" ON "incidents"("status");

-- CreateIndex
CREATE INDEX "idx_incidents_category" ON "incidents"("category");

-- CreateIndex
CREATE INDEX "idx_incidents_severity" ON "incidents"("severity");

-- CreateIndex
CREATE INDEX "idx_incidents_fingerprint" ON "incidents"("fingerprint");

-- CreateIndex
CREATE INDEX "idx_deletion_requests_user_status" ON "deletion_requests"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_content_resources_slug" ON "content_resources"("slug");

-- CreateIndex
CREATE INDEX "idx_content_resources_category" ON "content_resources"("category");

-- CreateIndex
CREATE INDEX "idx_content_resources_type" ON "content_resources"("resource_type");

-- CreateIndex
CREATE INDEX "idx_content_versions_resource_status" ON "content_versions"("content_resource_id", "status");

-- CreateIndex
CREATE INDEX "idx_content_versions_status" ON "content_versions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_content_versions_resource_version" ON "content_versions"("content_resource_id", "version_number");

-- CreateIndex
CREATE INDEX "idx_content_reviews_version" ON "content_reviews"("content_version_id");

-- CreateIndex
CREATE INDEX "idx_content_reviews_reviewer" ON "content_reviews"("reviewer_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_content_chunks_dedup" ON "content_chunks"("dedup_key");

-- CreateIndex
CREATE INDEX "idx_content_chunks_version_status" ON "content_chunks"("content_version_id", "status");

-- CreateIndex
CREATE INDEX "idx_content_chunks_model_status" ON "content_chunks"("model_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_embedding_jobs_dedup" ON "embedding_jobs"("dedup_key");

-- CreateIndex
CREATE INDEX "idx_embedding_jobs_status" ON "embedding_jobs"("status");

-- CreateIndex
CREATE INDEX "idx_embedding_jobs_version" ON "embedding_jobs"("content_version_id");

-- CreateIndex
CREATE INDEX "idx_copilot_audit_task_outcome" ON "copilot_audit_logs"("task_code", "outcome");

-- CreateIndex
CREATE INDEX "idx_copilot_audit_created" ON "copilot_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "idx_copilot_audit_filter" ON "copilot_audit_logs"("filter_result");

-- CreateIndex
CREATE UNIQUE INDEX "uq_clinical_instruments_code" ON "clinical_instruments"("code");

-- CreateIndex
CREATE INDEX "idx_clinical_instruments_category" ON "clinical_instruments"("category");

-- CreateIndex
CREATE INDEX "idx_instrument_versions_instrument_status" ON "instrument_versions"("instrument_id", "status");

-- CreateIndex
CREATE INDEX "idx_instrument_versions_status" ON "instrument_versions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_instrument_versions_instrument_version" ON "instrument_versions"("instrument_id", "version_number");

-- CreateIndex
CREATE INDEX "idx_rule_configurations_instrument_status" ON "rule_configurations"("instrument_id", "status");

-- CreateIndex
CREATE INDEX "idx_rule_configurations_status" ON "rule_configurations"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_rule_configurations_instrument_version" ON "rule_configurations"("instrument_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "uq_crisis_protocols_code" ON "crisis_protocols"("code");

-- CreateIndex
CREATE INDEX "idx_crisis_protocol_versions_protocol_status" ON "crisis_protocol_versions"("protocol_id", "status");

-- CreateIndex
CREATE INDEX "idx_crisis_protocol_versions_status" ON "crisis_protocol_versions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_crisis_protocol_versions_protocol_version" ON "crisis_protocol_versions"("protocol_id", "version_number");

-- CreateIndex
CREATE INDEX "idx_emergency_contacts_protocol_version" ON "emergency_contacts"("protocol_version_id");

-- CreateIndex
CREATE INDEX "idx_emergency_contacts_channel_type" ON "emergency_contacts"("channel_type");

-- CreateIndex
CREATE INDEX "idx_emergency_contacts_is_active" ON "emergency_contacts"("is_active");

-- CreateIndex
CREATE INDEX "idx_crisis_events_user_status" ON "crisis_events"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_crisis_events_created" ON "crisis_events"("created_at");

-- CreateIndex
CREATE INDEX "idx_crisis_events_trigger" ON "crisis_events"("trigger_source");

-- CreateIndex
CREATE INDEX "idx_assessments_user_status" ON "assessments"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_assessments_created" ON "assessments"("created_at");

-- CreateIndex
CREATE INDEX "idx_assessment_instruments_assessment" ON "assessment_instruments"("assessment_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assessment_instruments_assessment_instrument" ON "assessment_instruments"("assessment_id", "instrument_id");

-- CreateIndex
CREATE INDEX "idx_assessment_answers_assessment_instrument" ON "assessment_answers"("assessment_id", "instrument_code");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assessment_answers_assessment_item" ON "assessment_answers"("assessment_id", "item_code");

-- CreateIndex
CREATE INDEX "idx_assessment_results_assessment" ON "assessment_results"("assessment_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_assessment_results_assessment_instrument" ON "assessment_results"("assessment_id", "instrument_code");

-- CreateIndex
CREATE UNIQUE INDEX "uq_simulator_stages_code" ON "simulator_stages"("code");

-- CreateIndex
CREATE INDEX "idx_simulator_stages_status" ON "simulator_stages"("status");

-- CreateIndex
CREATE INDEX "idx_simulator_stages_order" ON "simulator_stages"("display_order");

-- CreateIndex
CREATE UNIQUE INDEX "uq_simulator_scenarios_code" ON "simulator_scenarios"("code");

-- CreateIndex
CREATE INDEX "idx_simulator_scenarios_stage_status" ON "simulator_scenarios"("stage_id", "status");

-- CreateIndex
CREATE INDEX "idx_simulator_scenarios_order" ON "simulator_scenarios"("display_order");

-- CreateIndex
CREATE UNIQUE INDEX "uq_simulator_progress_events_event_id" ON "simulator_progress_events"("event_id");

-- CreateIndex
CREATE INDEX "idx_simulator_progress_events_code" ON "simulator_progress_events"("event_code");

-- CreateIndex
CREATE INDEX "idx_simulator_progress_events_user_code" ON "simulator_progress_events"("user_id", "event_code");

-- CreateIndex
CREATE INDEX "idx_simulator_progress_events_stage" ON "simulator_progress_events"("stage_code");

-- CreateIndex
CREATE INDEX "idx_simulator_progress_events_created" ON "simulator_progress_events"("created_at");

-- CreateIndex
CREATE INDEX "idx_simulator_checklists_user" ON "simulator_checklists"("user_id");

-- CreateIndex
CREATE INDEX "idx_simulator_checklist_items_order" ON "simulator_checklist_items"("checklist_id", "display_order");

-- CreateIndex
CREATE INDEX "idx_preparation_sheets_user" ON "preparation_sheets"("user_id");

-- CreateIndex
CREATE INDEX "idx_qr_pass_previews_user" ON "qr_pass_previews"("user_id");

-- CreateIndex
CREATE INDEX "idx_qr_pass_previews_expires" ON "qr_pass_previews"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_qr_passes_preview_id" ON "qr_passes"("preview_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_qr_passes_token_hash" ON "qr_passes"("token_hash");

-- CreateIndex
CREATE INDEX "idx_qr_passes_user_status" ON "qr_passes"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_qr_passes_expires" ON "qr_passes"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_usage_metric_events_event_id" ON "usage_metric_events"("event_id");

-- CreateIndex
CREATE INDEX "idx_usage_metrics_code_occurred" ON "usage_metric_events"("event_code", "occurred_at");

-- CreateIndex
CREATE INDEX "idx_usage_metrics_occurred" ON "usage_metric_events"("occurred_at");

-- CreateIndex
CREATE INDEX "idx_usage_metrics_module" ON "usage_metric_events"("module");

-- AddForeignKey
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_content_resource_id_fkey" FOREIGN KEY ("content_resource_id") REFERENCES "content_resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_approved_by_user_id_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_reviews" ADD CONSTRAINT "content_reviews_content_version_id_fkey" FOREIGN KEY ("content_version_id") REFERENCES "content_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_reviews" ADD CONSTRAINT "content_reviews_reviewer_user_id_fkey" FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_chunks" ADD CONSTRAINT "content_chunks_content_version_id_fkey" FOREIGN KEY ("content_version_id") REFERENCES "content_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_chunks" ADD CONSTRAINT "content_chunks_content_resource_id_fkey" FOREIGN KEY ("content_resource_id") REFERENCES "content_resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "embedding_jobs" ADD CONSTRAINT "embedding_jobs_content_version_id_fkey" FOREIGN KEY ("content_version_id") REFERENCES "content_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instrument_versions" ADD CONSTRAINT "instrument_versions_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "clinical_instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instrument_versions" ADD CONSTRAINT "instrument_versions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instrument_versions" ADD CONSTRAINT "instrument_versions_approved_by_user_id_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_configurations" ADD CONSTRAINT "rule_configurations_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "clinical_instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_configurations" ADD CONSTRAINT "rule_configurations_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_configurations" ADD CONSTRAINT "rule_configurations_approved_by_user_id_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_protocol_versions" ADD CONSTRAINT "crisis_protocol_versions_protocol_id_fkey" FOREIGN KEY ("protocol_id") REFERENCES "crisis_protocols"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_protocol_versions" ADD CONSTRAINT "crisis_protocol_versions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_protocol_versions" ADD CONSTRAINT "crisis_protocol_versions_approved_by_user_id_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_contacts" ADD CONSTRAINT "emergency_contacts_protocol_version_id_fkey" FOREIGN KEY ("protocol_version_id") REFERENCES "crisis_protocol_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_contacts" ADD CONSTRAINT "emergency_contacts_validated_by_user_id_fkey" FOREIGN KEY ("validated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crisis_events" ADD CONSTRAINT "crisis_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_instruments" ADD CONSTRAINT "assessment_instruments_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_instruments" ADD CONSTRAINT "assessment_instruments_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "clinical_instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_instruments" ADD CONSTRAINT "assessment_instruments_instrument_version_id_fkey" FOREIGN KEY ("instrument_version_id") REFERENCES "instrument_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_instruments" ADD CONSTRAINT "assessment_instruments_rule_configuration_id_fkey" FOREIGN KEY ("rule_configuration_id") REFERENCES "rule_configurations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_answers" ADD CONSTRAINT "assessment_answers_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_results" ADD CONSTRAINT "assessment_results_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "simulator_scenarios" ADD CONSTRAINT "simulator_scenarios_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "simulator_stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "simulator_progress_events" ADD CONSTRAINT "simulator_progress_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "simulator_checklists" ADD CONSTRAINT "simulator_checklists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "simulator_checklist_items" ADD CONSTRAINT "simulator_checklist_items_checklist_id_fkey" FOREIGN KEY ("checklist_id") REFERENCES "simulator_checklists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preparation_sheets" ADD CONSTRAINT "preparation_sheets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_pass_previews" ADD CONSTRAINT "qr_pass_previews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_pass_previews" ADD CONSTRAINT "qr_pass_previews_source_preparation_sheet_id_fkey" FOREIGN KEY ("source_preparation_sheet_id") REFERENCES "preparation_sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_pass_previews" ADD CONSTRAINT "qr_pass_previews_source_assessment_id_fkey" FOREIGN KEY ("source_assessment_id") REFERENCES "assessments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_passes" ADD CONSTRAINT "qr_passes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_passes" ADD CONSTRAINT "qr_passes_preview_id_fkey" FOREIGN KEY ("preview_id") REFERENCES "qr_pass_previews"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_passes" ADD CONSTRAINT "qr_passes_bound_professional_id_fkey" FOREIGN KEY ("bound_professional_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
