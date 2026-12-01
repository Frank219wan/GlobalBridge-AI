BEGIN;
CREATE UNIQUE INDEX customers_workspace_id_id_key ON customers(workspace_id,id);
CREATE UNIQUE INDEX products_workspace_id_id_key ON products(workspace_id,id);
CREATE TABLE inquiries (
  id uuid PRIMARY KEY, workspace_id uuid NOT NULL, customer_id uuid NOT NULL, product_id uuid NOT NULL,
  submit_key text NOT NULL, digest text NOT NULL, fields jsonb NOT NULL, risks jsonb NOT NULL, follow_up_items jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1, created_at timestamptz(3) NOT NULL DEFAULT current_timestamp, updated_at timestamptz(3) NOT NULL,
  FOREIGN KEY(workspace_id,customer_id) REFERENCES customers(workspace_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY(workspace_id,product_id) REFERENCES products(workspace_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX inquiries_workspace_id_submit_key_key ON inquiries(workspace_id,submit_key);
CREATE INDEX inquiries_workspace_id_updated_at_id_idx ON inquiries(workspace_id,updated_at,id);
COMMIT;
