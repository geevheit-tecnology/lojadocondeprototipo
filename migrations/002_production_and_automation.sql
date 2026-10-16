BEGIN;
ALTER TABLE orders ADD COLUMN customer_name text NOT NULL DEFAULT '', ADD COLUMN customer_email text NOT NULL DEFAULT '', ADD COLUMN customer_phone text NOT NULL DEFAULT '', ADD COLUMN address text NOT NULL DEFAULT '';
ALTER TABLE payments ADD COLUMN checkout_url text NOT NULL DEFAULT '';
CREATE TABLE automation_settings (id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT false, daily_ai_limit integer NOT NULL DEFAULT 50 CHECK(daily_ai_limit BETWEEN 0 AND 1000));
INSERT INTO automation_settings(id) VALUES(true);
CREATE TABLE automation_usage (day date PRIMARY KEY, ai_requests integer NOT NULL DEFAULT 0, ai_failures integer NOT NULL DEFAULT 0, replies integer NOT NULL DEFAULT 0, send_failures integer NOT NULL DEFAULT 0);
CREATE TABLE whatsapp_inbox (id text PRIMARY KEY, sender text NOT NULL, body text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'pending', attempts integer NOT NULL DEFAULT 0, next_attempt timestamptz NOT NULL DEFAULT now(), reply text NOT NULL DEFAULT '', handoff boolean NOT NULL DEFAULT false, lease_until timestamptz);
CREATE INDEX whatsapp_pending ON whatsapp_inbox(status,next_attempt);
-- Only the Go backend connects through a private DB role. No anonymous API access.
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['users','customers','admins','categories','products','product_variants','product_images','inventory','inventory_movements','carts','cart_items','addresses','orders','order_items','payments','payment_transactions','shipping_methods','shipping_quotes','coupons','coupon_usages','banners','store_settings','webhook_events','audit_logs','automation_settings','automation_usage','whatsapp_inbox'] LOOP EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',current_schema(),t); END LOOP; END $$;
COMMIT;
