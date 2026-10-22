BEGIN;
-- Existing audit table/columns are retained. Owner JWT subjects need not be UUIDs.
ALTER TABLE audit_logs ADD COLUMN actor_ref text NOT NULL DEFAULT 'system',
  ADD COLUMN changed_fields text[] NOT NULL DEFAULT '{}';
CREATE INDEX audit_logs_entity_created ON audit_logs(entity,entity_id,created_at DESC);

CREATE FUNCTION audit_store_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  before_row jsonb := CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
  after_row jsonb := CASE WHEN TG_OP='DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
  before_safe jsonb;
  after_safe jsonb;
  fields text[];
BEGIN
  IF TG_TABLE_NAME='store_settings' AND COALESCE(after_row->>'key',before_row->>'key') <> 'receipt_business' THEN RETURN NULL; END IF;
  SELECT array_agg(key ORDER BY key) INTO fields
    FROM (SELECT key FROM jsonb_each(before_row) UNION SELECT key FROM jsonb_each(after_row)) names
    WHERE before_row->key IS DISTINCT FROM after_row->key AND key <> 'updated_at';
  IF fields IS NULL THEN RETURN NULL; END IF;
  -- Explicit allow-list: no customer data, business documents, image URLs,
  -- idempotency keys, access tokens or provider payloads are copied into audit.
  SELECT COALESCE(jsonb_object_agg(key,value),'{}'::jsonb) INTO before_safe FROM jsonb_each(before_row)
    WHERE key=ANY(ARRAY['status','price_cents','promotional_price_cents','quantity','product_id','product_variant_id','position','key','payment_review','total_cents']);
  SELECT COALESCE(jsonb_object_agg(key,value),'{}'::jsonb) INTO after_safe FROM jsonb_each(after_row)
    WHERE key=ANY(ARRAY['status','price_cents','promotional_price_cents','quantity','product_id','product_variant_id','position','key','payment_review','total_cents']);
  EXECUTE format('INSERT INTO %I.audit_logs(action,entity,entity_id,old_value,new_value,actor_ref,changed_fields) VALUES($1,$2,$3,$4,$5,$6,$7)',TG_TABLE_SCHEMA)
    USING lower(TG_OP),TG_TABLE_NAME,COALESCE(after_row->>'id',before_row->>'id'),before_safe,after_safe,
      COALESCE(NULLIF(current_setting('app.audit_actor',true),''),'system'),fields;
  RETURN NULL;
END;
$$;

DO $$ DECLARE tab text; BEGIN
  FOREACH tab IN ARRAY ARRAY['products','product_variants','product_images','inventory','orders','store_settings'] LOOP
    EXECUTE format('CREATE TRIGGER audit_store_change AFTER INSERT OR UPDATE OR DELETE ON %I.%I FOR EACH ROW EXECUTE FUNCTION audit_store_change()',current_schema(),tab);
  END LOOP;
END $$;
COMMIT;
