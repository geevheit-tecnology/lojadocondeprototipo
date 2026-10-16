BEGIN;
CREATE TABLE receipt_deliveries (
  idempotency_key text PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders(id),
  channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
  status text NOT NULL CHECK(status IN ('processing','sent','unknown')),
  provider_ref text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE receipt_deliveries ENABLE ROW LEVEL SECURITY;
COMMIT;
