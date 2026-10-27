-- Additive: preserve all existing password hashes and authentication behavior.
ALTER TABLE "users" ADD COLUMN "password_auth_enabled" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "external_identities" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL,
    "provider" VARCHAR(30) NOT NULL,
    "issuer" VARCHAR(255) NOT NULL,
    "subject" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "external_identities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "external_identities_google_provider" CHECK ("provider" = 'GOOGLE'),
    CONSTRAINT "external_identities_google_issuer" CHECK ("issuer" = 'https://accounts.google.com')
);
CREATE UNIQUE INDEX "uq_external_identity_provider_issuer_subject" ON "external_identities"("provider", "issuer", "subject");
CREATE UNIQUE INDEX "uq_external_identity_user_provider" ON "external_identities"("user_id", "provider");
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "google_oidc_transactions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "state_hash" VARCHAR(64) NOT NULL,
    "cookie_hash" VARCHAR(64) NOT NULL,
    "nonce_hash" VARCHAR(64) NOT NULL,
    "verifier_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "google_oidc_transactions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "uq_google_oidc_state_hash" ON "google_oidc_transactions"("state_hash");
CREATE INDEX "idx_google_oidc_expires_at" ON "google_oidc_transactions"("expires_at");

CREATE TABLE "google_pending_links" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "owner_user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "issuer" VARCHAR(255) NOT NULL,
    "subject" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "google_pending_links_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "uq_google_pending_link_token_hash" ON "google_pending_links"("token_hash");
CREATE INDEX "idx_google_pending_link_expires_at" ON "google_pending_links"("expires_at");
CREATE INDEX "idx_google_pending_link_owner" ON "google_pending_links"("owner_user_id");
ALTER TABLE "google_pending_links" ADD CONSTRAINT "google_pending_links_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
