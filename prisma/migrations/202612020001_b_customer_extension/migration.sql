BEGIN;

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "business" TEXT,
ADD COLUMN     "candidate_id" UUID,
ADD COLUMN     "canonical_key" TEXT,
ADD COLUMN     "country_code" VARCHAR(2),
ADD COLUMN     "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "customer_origin" VARCHAR(24) NOT NULL DEFAULT 'LEGACY_UNKNOWN',
ADD COLUMN     "legal_name" TEXT,
ADD COLUMN     "match_reasons" JSONB,
ADD COLUMN     "product_id" UUID,
ADD COLUMN     "roles" JSONB,
ADD COLUMN     "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "verification_status" VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED',
ADD COLUMN     "website" TEXT;

-- Existing A customers retain their ID and name and remain unverified. Search rows
-- must carry an actual candidate and product; the application rechecks evidence.
ALTER TABLE "customers" ADD CONSTRAINT "customers_origin_check"
CHECK ("customer_origin" IN ('LEGACY_UNKNOWN', 'DEMO', 'MOCK', 'SEARCH'));
ALTER TABLE "customers" ADD CONSTRAINT "customers_search_facts_check"
CHECK ("customer_origin" <> 'SEARCH' OR
  ("verification_status" = 'VERIFIED' AND "product_id" IS NOT NULL
   AND "candidate_id" IS NOT NULL AND "canonical_key" IS NOT NULL
   AND "legal_name" IS NOT NULL AND "website" IS NOT NULL
   AND "country_code" IS NOT NULL));

ALTER TABLE "customers" ADD CONSTRAINT "customers_verified_candidate_fields"
CHECK ("candidate_id" IS NULL OR
  ("product_id" IS NOT NULL AND "canonical_key" IS NOT NULL AND "legal_name" IS NOT NULL
   AND "website" IS NOT NULL AND "country_code" IS NOT NULL
   AND "roles" IS NOT NULL AND "match_reasons" IS NOT NULL));

-- CreateTable
CREATE TABLE "market_runs" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "country_code" VARCHAR(2) NOT NULL,
    "provenance" VARCHAR(16) NOT NULL,
    "status" VARCHAR(24) NOT NULL,
    "business_status" VARCHAR(40) NOT NULL,
    "permission_status" VARCHAR(24) NOT NULL,
    "provider_statuses" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "searched_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_candidates" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "market_run_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "core_candidate_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legal_name" TEXT,
    "website" TEXT,
    "country_code" VARCHAR(2),
    "business" TEXT,
    "roles" JSONB NOT NULL,
    "verification_status" VARCHAR(32) NOT NULL,
    "recommendation_status" VARCHAR(32) NOT NULL,
    "purchase_intent" VARCHAR(24) NOT NULL,
    "match_reasons" JSONB NOT NULL,
    "missing_fields" JSONB NOT NULL,
    "core_snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "market_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_evidence" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "market_run_id" UUID NOT NULL,
    "candidate_id" UUID,
    "evidence_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "source_type" VARCHAR(32) NOT NULL,
    "provider_id" TEXT NOT NULL,
    "supported_field" TEXT NOT NULL,
    "observed_value" TEXT NOT NULL,
    "provenance" VARCHAR(16) NOT NULL,
    "acquisition_method" TEXT,
    "usage_policy" JSONB NOT NULL,
    "retrieved_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "source_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "market_runs_workspace_id_created_at_id_idx" ON "market_runs"("workspace_id", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "market_runs_id_workspace_id_key" ON "market_runs"("id", "workspace_id");

-- CreateIndex
CREATE INDEX "market_candidates_workspace_id_market_run_id_idx" ON "market_candidates"("workspace_id", "market_run_id");

-- CreateIndex
CREATE UNIQUE INDEX "market_candidates_id_workspace_id_key" ON "market_candidates"("id", "workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "market_candidates_market_run_id_core_candidate_id_key" ON "market_candidates"("market_run_id", "core_candidate_id");

-- CreateIndex
CREATE INDEX "source_evidence_workspace_id_candidate_id_idx" ON "source_evidence"("workspace_id", "candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "source_evidence_market_run_id_evidence_id_key" ON "source_evidence"("market_run_id", "evidence_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_id_workspace_id_key" ON "products"("id", "workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_candidate_id_key" ON "customers"("candidate_id");

-- CreateIndex
CREATE INDEX "customers_workspace_id_product_id_idx" ON "customers"("workspace_id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_id_workspace_id_key" ON "customers"("id", "workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_workspace_id_canonical_key_key" ON "customers"("workspace_id", "canonical_key");

-- CreateIndex
CREATE UNIQUE INDEX "customers_candidate_id_workspace_id_key" ON "customers"("candidate_id", "workspace_id");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_product_id_workspace_id_fkey" FOREIGN KEY ("product_id", "workspace_id") REFERENCES "products"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_candidate_id_workspace_id_fkey" FOREIGN KEY ("candidate_id", "workspace_id") REFERENCES "market_candidates"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_runs" ADD CONSTRAINT "market_runs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_runs" ADD CONSTRAINT "market_runs_product_id_workspace_id_fkey" FOREIGN KEY ("product_id", "workspace_id") REFERENCES "products"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_candidates" ADD CONSTRAINT "market_candidates_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_candidates" ADD CONSTRAINT "market_candidates_market_run_id_workspace_id_fkey" FOREIGN KEY ("market_run_id", "workspace_id") REFERENCES "market_runs"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_candidates" ADD CONSTRAINT "market_candidates_product_id_workspace_id_fkey" FOREIGN KEY ("product_id", "workspace_id") REFERENCES "products"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_evidence" ADD CONSTRAINT "source_evidence_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_evidence" ADD CONSTRAINT "source_evidence_market_run_id_workspace_id_fkey" FOREIGN KEY ("market_run_id", "workspace_id") REFERENCES "market_runs"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_evidence" ADD CONSTRAINT "source_evidence_candidate_id_workspace_id_fkey" FOREIGN KEY ("candidate_id", "workspace_id") REFERENCES "market_candidates"("id", "workspace_id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
