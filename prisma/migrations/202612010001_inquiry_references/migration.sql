BEGIN;

CREATE TABLE customers (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL
);
CREATE INDEX customers_workspace_id_idx ON customers (workspace_id);

CREATE TABLE inquiry_quotas (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON UPDATE CASCADE ON DELETE CASCADE,
  day DATE NOT NULL,
  calls INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, day)
);

COMMIT;
