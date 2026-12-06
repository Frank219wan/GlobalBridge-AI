-- 报价模块（D）：单行报价与产品当前价
CREATE TABLE "quotes" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "inquiry_id" TEXT NOT NULL,
    "inquiry_version" INTEGER NOT NULL,
    "no" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "quantity" INTEGER,
    "unit" TEXT NOT NULL,
    "unit_price_cents" BIGINT,
    "currency" TEXT NOT NULL,
    "trade_term" TEXT NOT NULL,
    "trade_term_note" TEXT NOT NULL,
    "total_cents" BIGINT,
    "missing_json" TEXT NOT NULL,
    "snapshot_json" TEXT NOT NULL,
    "submit_key" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "origin_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "quotes_workspace_id_submit_key_key" ON "quotes"("workspace_id", "submit_key");
CREATE INDEX "quotes_workspace_id_updated_at_idx" ON "quotes"("workspace_id", "updated_at");
CREATE INDEX "quotes_workspace_id_inquiry_id_idx" ON "quotes"("workspace_id", "inquiry_id");

CREATE TABLE "product_prices" (
    "id" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "product_prices_pkey" PRIMARY KEY ("id")
);
