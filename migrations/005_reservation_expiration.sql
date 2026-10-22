BEGIN;
-- Existing pending orders receive a fresh grace period when this migration runs.
ALTER TABLE orders ADD COLUMN reservation_expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours');
CREATE INDEX orders_pending_expiration ON orders(reservation_expires_at) WHERE status='PENDING_PAYMENT' AND payment_review=false;
COMMIT;
