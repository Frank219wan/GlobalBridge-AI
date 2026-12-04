-- Candidate incremental migration for a disposable PostgreSQL database.
-- Shared deployment requires A to confirm migration history and unified B/C schema.
ALTER TABLE "market_runs"
  ADD COLUMN "market_intelligence" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN "saved_at" TIMESTAMPTZ(3),
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "market_runs_workspace_id_saved_at_idx" ON "market_runs"("workspace_id", "saved_at");
