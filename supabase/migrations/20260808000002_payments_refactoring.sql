-- Refactor payments table
ALTER TABLE payments 
  ALTER COLUMN amount TYPE BIGINT USING (amount * 100)::BIGINT,
  ALTER COLUMN currency TYPE CHAR(3),
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR,
  ADD COLUMN IF NOT EXISTS provider_signature TEXT,
  ADD COLUMN IF NOT EXISTS captured_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failure_code VARCHAR,
  ADD COLUMN IF NOT EXISTS failure_reason TEXT;

-- Drop old unique constraint on provider_payment_id if it exists (automatically named in table setup)
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_provider_payment_id_key;

-- Add new constraints
ALTER TABLE payments 
  ADD CONSTRAINT payments_provider_payment_id_uq UNIQUE (provider, provider_payment_id),
  ADD CONSTRAINT payments_provider_order_id_uq UNIQUE (provider, provider_order_id);

-- Create payment_refunds table
CREATE TABLE IF NOT EXISTS payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE,
  provider_refund_id TEXT,
  amount BIGINT NOT NULL,
  status VARCHAR NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create payment_webhook_events table
CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR NOT NULL,
  event_id VARCHAR UNIQUE NOT NULL,
  event_type VARCHAR NOT NULL,
  provider_payment_id VARCHAR,
  payload JSONB NOT NULL,
  signature_verified BOOLEAN DEFAULT FALSE,
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS Policies on the new tables
ALTER TABLE payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_webhook_events ENABLE ROW LEVEL SECURITY;

-- Grant table access to anon, authenticated and service_role roles
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Setup Permissive Public Policies for new tables
CREATE POLICY "Public payment_refunds access" ON payment_refunds FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public payment_webhook_events access" ON payment_webhook_events FOR ALL USING (true) WITH CHECK (true);
