-- Order lookups by short code (#ABCDEF style).
-- PostgREST cannot ILIKE a uuid column (and does not support casts in this project version),
-- so we store a 8-char short code populated by a BEFORE INSERT trigger and backfill existing rows.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS short_code TEXT;

-- Backfill existing rows
UPDATE orders SET short_code = lower(substring(id::text from 1 for 8))
WHERE short_code IS NULL OR short_code = '';

-- New inserts get the code automatically
CREATE OR REPLACE FUNCTION set_orders_short_code()
RETURNS TRIGGER AS $$
BEGIN
  NEW.short_code := lower(substring(NEW.id::text from 1 for 8));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_short_code ON orders;
CREATE TRIGGER trg_orders_short_code
BEFORE INSERT ON orders
FOR EACH ROW EXECUTE FUNCTION set_orders_short_code();

-- Lookup speed for the track page / KDS / reviews
CREATE INDEX IF NOT EXISTS orders_short_code_idx ON orders (short_code);