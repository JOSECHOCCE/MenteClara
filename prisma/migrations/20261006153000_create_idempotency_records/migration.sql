-- CreateTable
CREATE TABLE "idempotency_records" (
    "id" UUID NOT NULL,
    "actor_id" VARCHAR(100) NOT NULL,
    "operation" VARCHAR(100) NOT NULL,
    "key_hash" VARCHAR(128) NOT NULL,
    "payload_hash" VARCHAR(128) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS',
    "status_code" INTEGER,
    "response_body" JSONB,
    "authorized_result_reference" VARCHAR(150),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_idempotency_actor_operation_key" ON "idempotency_records"("actor_id", "operation", "key_hash");

-- CreateIndex
CREATE INDEX "idx_idempotency_expires_at" ON "idempotency_records"("expires_at");
