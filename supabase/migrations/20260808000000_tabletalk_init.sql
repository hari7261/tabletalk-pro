-- Drop existing legacy tables & types if present to prevent column type conflicts
DROP TABLE IF EXISTS reviews, order_items, payments, orders, coupons, menu_item_addons, menu_item_variants, menu_items, categories, table_sessions, tables, restaurant_settings, restaurant_users, customer_profiles, restaurants CASCADE;
DROP TYPE IF EXISTS table_status, kitchen_stage, payment_status, payment_lifecycle_status, user_role CASCADE;

-- Create custom types / enums
CREATE TYPE table_status AS ENUM ('available', 'occupied', 'reserved', 'cleaning');
CREATE TYPE kitchen_stage AS ENUM ('received', 'preparing', 'ready', 'served', 'cancelled');
CREATE TYPE payment_status AS ENUM ('created', 'pending', 'paid', 'failed', 'refunded');
CREATE TYPE payment_lifecycle_status AS ENUM ('created', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded');
CREATE TYPE user_role AS ENUM ('super_admin', 'restaurant_admin', 'manager', 'kitchen_staff', 'waiter', 'customer');

-- 1. Restaurants Table (Multi-tenant root)
CREATE TABLE IF NOT EXISTS restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT,
  address TEXT,
  phone TEXT,
  logo_url TEXT,
  rating NUMERIC(3, 2) DEFAULT 4.8,
  reviews_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Restaurant Settings Table (Dynamic Tax & Config)
CREATE TABLE IF NOT EXISTS restaurant_settings (
  restaurant_id UUID PRIMARY KEY REFERENCES restaurants(id) ON DELETE CASCADE,
  is_open BOOLEAN DEFAULT TRUE,
  business_hours TEXT DEFAULT '10:00 AM - 11:00 PM',
  currency TEXT DEFAULT 'INR',
  tax_rate NUMERIC(5, 2) DEFAULT 5.0,
  min_order_amount NUMERIC(10, 2) DEFAULT 0,
  service_charge_percent NUMERIC(5, 2) DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Customer Profiles Table (Linked to Supabase Auth)
CREATE TABLE IF NOT EXISTS customer_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  loyalty_points INTEGER DEFAULT 100,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Restaurant Users / Staff Roles
CREATE TABLE IF NOT EXISTS restaurant_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role DEFAULT 'kitchen_staff',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(restaurant_id, user_id)
);

-- 5. Tables Table
CREATE TABLE IF NOT EXISTS tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  seats INTEGER DEFAULT 4,
  status table_status DEFAULT 'available',
  guest_name TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(restaurant_id, table_number)
);

-- 6. Table Sessions Table
CREATE TABLE IF NOT EXISTS table_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID REFERENCES tables(id) ON DELETE CASCADE,
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  session_token TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES customer_profiles(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '12 hours')
);

-- 7. Categories Table
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  emoji TEXT NOT NULL,
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Menu Items Table
CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  image_url TEXT NOT NULL,
  veg BOOLEAN DEFAULT TRUE,
  rating NUMERIC(3, 2) DEFAULT 4.5,
  reviews_count INTEGER DEFAULT 0,
  prep_time INTEGER DEFAULT 15,
  popular BOOLEAN DEFAULT FALSE,
  chef_special BOOLEAN DEFAULT FALSE,
  is_available BOOLEAN DEFAULT TRUE,
  ingredients TEXT[] DEFAULT '{}',
  nutrition JSONB DEFAULT '{"calories": 0, "protein": 0, "carbs": 0, "fat": 0}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Menu Item Addons Table
CREATE TABLE IF NOT EXISTS menu_item_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id TEXT REFERENCES menu_items(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(10, 2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Coupons Table
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  discount_percent NUMERIC(3, 2) NOT NULL,
  label TEXT NOT NULL,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Orders Table (With Idempotency Token)
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id UUID REFERENCES tables(id) ON DELETE SET NULL,
  table_number TEXT NOT NULL,
  customer_id UUID REFERENCES customer_profiles(id) ON DELETE SET NULL,
  customer_name TEXT DEFAULT 'Dine-in Guest',
  customer_phone TEXT,
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  tax NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT DEFAULT 'upi',
  payment_status payment_status DEFAULT 'pending',
  kitchen_stage kitchen_stage DEFAULT 'received',
  coupon_code TEXT,
  client_order_token TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(restaurant_id, client_order_token)
);

-- 12. Order Items Table (Historical Snapshot)
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT REFERENCES menu_items(id) ON DELETE SET NULL,
  item_title TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  options_price NUMERIC(10, 2) DEFAULT 0,
  selected_options TEXT[] DEFAULT '{}',
  note TEXT,
  line_total NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Dedicated Payments Model
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES customer_profiles(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_order_id TEXT NOT NULL,
  provider_payment_id TEXT UNIQUE,
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT DEFAULT 'INR',
  status payment_lifecycle_status DEFAULT 'created',
  signature_verified BOOLEAN DEFAULT FALSE,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Reviews & Structured Feedback Table
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customer_profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  food_quality_rating INTEGER CHECK (food_quality_rating >= 1 AND food_quality_rating <= 5),
  service_rating INTEGER CHECK (service_rating >= 1 AND service_rating <= 5),
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(order_id)
);

-- Order Status Machine Trigger Function
CREATE OR REPLACE FUNCTION enforce_order_stage_transition()
RETURNS TRIGGER AS $$
BEGIN
  -- Allow new inserts
  IF (TG_OP = 'INSERT') THEN
    RETURN NEW;
  END IF;

  -- Allow setting to same stage
  IF (OLD.kitchen_stage = NEW.kitchen_stage) THEN
    RETURN NEW;
  END IF;

  -- Controlled stage transitions
  IF (OLD.kitchen_stage = 'received' AND NEW.kitchen_stage IN ('preparing', 'cancelled')) THEN
    RETURN NEW;
  ELSIF (OLD.kitchen_stage = 'preparing' AND NEW.kitchen_stage IN ('ready', 'cancelled')) THEN
    RETURN NEW;
  ELSIF (OLD.kitchen_stage = 'ready' AND NEW.kitchen_stage IN ('served', 'cancelled')) THEN
    RETURN NEW;
  ELSE
    RAISE EXCEPTION 'Invalid order stage transition from % to %', OLD.kitchen_stage, NEW.kitchen_stage;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_order_stage_transition
BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION enforce_order_stage_transition();

-- Enable RLS on all 14 tables
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Grant table access to anon, authenticated and service_role roles
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Enable Realtime for orders and tables
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE tables;

-- Permissive Public Policies for Dine-In Ordering & Browsing
CREATE POLICY "Public restaurants access" ON restaurants FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public settings access" ON restaurant_settings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public customer profiles access" ON customer_profiles FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public restaurant users access" ON restaurant_users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public tables access" ON tables FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public table sessions access" ON table_sessions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public categories access" ON categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public menu items access" ON menu_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public menu item addons access" ON menu_item_addons FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public coupons access" ON coupons FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public orders access" ON orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public order items access" ON order_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public payments access" ON payments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public reviews access" ON reviews FOR ALL USING (true) WITH CHECK (true);

-- Seed Initial Restaurant Root Data
INSERT INTO restaurants (id, slug, name, tagline, address, phone, rating, reviews_count)
VALUES (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'saffron-co',
  'Saffron & Co.',
  'Modern Indian Kitchen & Café',
  '12 Church Street, Bengaluru',
  '+91 98860 12345',
  4.8,
  2413
) ON CONFLICT (id) DO NOTHING;

INSERT INTO restaurant_settings (restaurant_id, is_open, tax_rate, currency)
VALUES ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', true, 5.0, 'INR')
ON CONFLICT (restaurant_id) DO NOTHING;

INSERT INTO categories (id, restaurant_id, label, emoji, display_order) VALUES
  ('all', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'All', '🍽️', 0),
  ('pizza', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Pizza', '🍕', 1),
  ('burger', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Burger', '🍔', 2),
  ('south-indian', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'South Indian', '🥘', 3),
  ('north-indian', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'North Indian', '🍛', 4),
  ('chinese', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Chinese', '🥡', 5),
  ('biryani', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Biryani', '🍚', 6),
  ('desserts', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Desserts', '🍰', 7),
  ('drinks', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Drinks', '🥤', 8),
  ('coffee', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Coffee', '☕', 9),
  ('combos', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Combos', '🎁', 10)
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu_items (id, restaurant_id, category_id, name, description, price, image_url, veg, rating, reviews_count, prep_time, popular, chef_special, ingredients, nutrition) VALUES
  ('margherita-fire', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'pizza', 'Wood-Fired Margherita', 'San Marzano tomato, fior di latte, torn basil, cold-pressed olive oil.', 429, 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800', true, 4.8, 512, 18, true, false, ARRAY['Sourdough base', 'San Marzano tomato', 'Fior di latte', 'Basil', 'Olive oil'], '{"calories": 780, "protein": 28, "carbs": 92, "fat": 30}'),
  ('peri-chicken-burger', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'burger', 'Peri Peri Chicken Burger', 'Crispy thigh fillet, smoked chilli mayo, brioche bun, house slaw.', 349, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800', false, 4.7, 388, 14, true, false, ARRAY['Chicken thigh', 'Brioche bun', 'Peri peri mayo', 'Lettuce', 'Slaw'], '{"calories": 690, "protein": 38, "carbs": 58, "fat": 32}'),
  ('hyderabadi-biryani', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'biryani', 'Hyderabadi Dum Biryani', 'Slow-sealed handi, aged basmati, saffron, burhani raita on the side.', 469, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800', false, 4.9, 921, 25, true, true, ARRAY['Aged basmati', 'Chicken', 'Saffron', 'Fried onion', 'Whole spices'], '{"calories": 850, "protein": 42, "carbs": 96, "fat": 30}'),
  ('masala-dosa', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'south-indian', 'Ghee Roast Masala Dosa', '48-hour fermented batter, potato masala, coconut chutney & sambar.', 219, 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=800', true, 4.8, 655, 12, false, true, ARRAY['Rice batter', 'Potato masala', 'Ghee', 'Coconut chutney', 'Sambar'], '{"calories": 520, "protein": 12, "carbs": 78, "fat": 18}'),
  ('paneer-butter-masala', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'north-indian', 'Paneer Butter Masala', 'Hand-churned paneer, slow-simmered tomato cream, butter naan.', 389, 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800', true, 4.6, 430, 20, false, false, ARRAY['Paneer', 'Tomato', 'Cashew cream', 'Kasuri methi', 'Butter'], '{"calories": 720, "protein": 26, "carbs": 54, "fat": 42}'),
  ('lava-cake', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'desserts', 'Molten Chocolate Lava Cake', '70% Valrhona centre, salted caramel, Madagascan vanilla scoop.', 259, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800', true, 4.9, 289, 10, true, false, ARRAY['Dark chocolate', 'Butter', 'Caramel', 'Vanilla ice cream'], '{"calories": 560, "protein": 8, "carbs": 62, "fat": 30}'),
  ('single-origin-cappuccino', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'coffee', 'Single Origin Cappuccino', 'Chikmagalur beans, 18g double shot, silky micro-foam.', 179, 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=800', true, 4.7, 340, 6, false, false, ARRAY['Espresso', 'Whole milk', 'Cocoa dust'], '{"calories": 140, "protein": 7, "carbs": 12, "fat": 7}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO coupons (code, restaurant_id, discount_percent, label) VALUES
  ('SAFFRON20', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 0.20, '20% off your table order'),
  ('FIRSTBITE', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 0.15, '15% off for first-time diners')
ON CONFLICT (code) DO NOTHING;

INSERT INTO tables (id, restaurant_id, table_number, token, seats, status, guest_name) VALUES
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a01', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-01', 'T-01-TOKEN', 2, 'available', NULL),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a02', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-02', 'T-02-TOKEN', 4, 'occupied', 'Rao party'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a03', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-03', 'T-03-TOKEN', 4, 'reserved', '8:30 PM · Menon'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a04', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-04', 'T-04-TOKEN', 6, 'cleaning', NULL),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a05', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-05', 'T-05-TOKEN', 2, 'occupied', 'Walk-in'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a06', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-06', 'T-06-TOKEN', 8, 'available', NULL),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a07', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-07', 'T-07-TOKEN', 4, 'occupied', 'Sheikh party'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a08', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-08', 'T-08-TOKEN', 2, 'available', NULL),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a09', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-09', 'T-09-TOKEN', 4, 'reserved', '9:00 PM · Iyer'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a10', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-10', 'T-10-TOKEN', 6, 'occupied', 'Birthday · 6 pax'),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-11', 'T-11-TOKEN', 2, 'cleaning', NULL),
  ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'T-14', 'T-14-TOKEN', 4, 'occupied', 'You')
ON CONFLICT (id) DO NOTHING;

INSERT INTO reviews (restaurant_id, customer_name, rating, food_quality_rating, service_rating, text) VALUES
  ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Ananya Rao', 5, 5, 5, 'Scanned, ordered and paid in under two minutes. The dum biryani arrived piping hot.'),
  ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Kabir Menon', 5, 5, 4, 'Live tracking meant no chasing waiters. Honestly the smoothest dine-in I''ve had.'),
  ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Fatima Sheikh', 4, 4, 5, 'Gorgeous menu photos and the customisation options are spot on.')
ON CONFLICT DO NOTHING;
