-- CreateTable
CREATE TABLE "consent_versions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "code" VARCHAR(50) NOT NULL,
    "version" VARCHAR(30) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "description" VARCHAR(255),
    "content_markdown" TEXT NOT NULL,
    "required_for" JSONB NOT NULL DEFAULT '[]',
    "effective_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMPTZ(6),
    "status" VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    "created_by_user_id" UUID,
    "approved_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_consents" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL,
    "consent_version_id" UUID NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACCEPTED',
    "accepted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),
    "source" VARCHAR(50) NOT NULL DEFAULT 'WEB',
    "ip_hash" VARCHAR(128),

    CONSTRAINT "user_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_consent_versions_code_version" ON "consent_versions"("code", "version");

-- CreateIndex
CREATE INDEX "idx_consent_versions_code_status" ON "consent_versions"("code", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_consents_user_version" ON "user_consents"("user_id", "consent_version_id");

-- CreateIndex
CREATE INDEX "idx_user_consents_user_status" ON "user_consents"("user_id", "status");

-- AddForeignKey
ALTER TABLE "user_consents" ADD CONSTRAINT "user_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_consents" ADD CONSTRAINT "user_consents_consent_version_id_fkey" FOREIGN KEY ("consent_version_id") REFERENCES "consent_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
