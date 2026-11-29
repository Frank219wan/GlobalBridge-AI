BEGIN;

CREATE TABLE workspaces (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMPTZ(3) NOT NULL
);

CREATE TABLE demo_accounts (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX demo_accounts_username_key ON demo_accounts (username);
CREATE INDEX demo_accounts_workspace_id_idx ON demo_accounts (workspace_id);

CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  account_id UUID NOT NULL,
  token_digest TEXT NOT NULL,
  expires_at TIMESTAMPTZ(3) NOT NULL,
  created_at TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY (account_id) REFERENCES demo_accounts (id) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE UNIQUE INDEX sessions_token_digest_key ON sessions (token_digest);
CREATE INDEX sessions_account_id_idx ON sessions (account_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE companies (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL,
  name TEXT NOT NULL,
  location TEXT,
  introduction TEXT,
  main_business TEXT,
  version INTEGER DEFAULT 1 NOT NULL,
  created_at TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMPTZ(3) NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces (id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX companies_workspace_id_key ON companies (workspace_id);

CREATE TABLE products (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL,
  name TEXT NOT NULL,
  introduction TEXT,
  model_number TEXT,
  specifications TEXT,
  unit TEXT NOT NULL,
  unit_price DECIMAL(16,2),
  currency VARCHAR(3),
  archived_at TIMESTAMPTZ(3),
  version INTEGER DEFAULT 1 NOT NULL,
  created_at TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TIMESTAMPTZ(3) NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES companies (workspace_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT products_price_currency_check CHECK ((unit_price IS NULL AND currency IS NULL) OR (unit_price IS NOT NULL AND unit_price > 0 AND currency IS NOT NULL AND currency ~ '^[A-Z]{3}$'))
);
CREATE INDEX products_workspace_id_archived_at_id_idx ON products (workspace_id, archived_at, id);

COMMIT;
