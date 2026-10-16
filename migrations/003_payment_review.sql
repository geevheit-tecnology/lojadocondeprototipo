BEGIN;
ALTER TABLE orders ADD COLUMN payment_review boolean NOT NULL DEFAULT false;
ALTER TABLE payment_transactions ADD COLUMN provider_event_key text UNIQUE;
COMMIT;
