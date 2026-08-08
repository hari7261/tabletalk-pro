import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

// Read .env file manually
const envPath = path.resolve(process.cwd(), '.env');
if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found!');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...vals] = trimmed.split('=');
    if (key && vals.length > 0) {
      envVars[key.trim()] = vals.join('=').trim();
    }
  }
}

const supabaseUrl = envVars.NEXT_PUBLIC_SUPABASE_URL || envVars.VITE_SUPABASE_URL;
const supabaseKey = envVars.NEXT_PUBLIC_SUPABASE_ANON_KEY || envVars.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_ANON_KEY (NEXT_PUBLIC_ or VITE_ prefix) in .env file!');
  process.exit(1);
}

console.log(`📡 Connecting to Supabase project at ${supabaseUrl}...`);
const supabase = createClient(supabaseUrl, supabaseKey);

async function seedDatabase() {
  console.log('🚀 Starting Supabase Database Seeding...\n');
  let hasErrors = false;

  // 1. Seed Restaurant
  console.log('📦 Seeding restaurant details...');
  const { error: restErr } = await supabase
    .from('restaurants')
    .upsert(
      {
        id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        slug: 'saffron-co',
        name: 'Saffron & Co.',
        tagline: 'Modern Indian Kitchen & Café',
        address: '12 Church Street, Bengaluru',
        rating: 4.8,
        reviews_count: 2413,
      },
      { onConflict: 'id' }
    );

  if (restErr) {
    hasErrors = true;
    console.error('   ⚠️ Restaurant upsert error:', restErr.message);
  } else {
    console.log('   ✅ Restaurant seeded successfully!');
  }

  // 2. Seed Categories
  console.log('📦 Seeding categories...');
  const categories = [
    { id: 'all', label: 'All', emoji: '🍽️', display_order: 0 },
    { id: 'pizza', label: 'Pizza', emoji: '🍕', display_order: 1 },
    { id: 'burger', label: 'Burger', emoji: '🍔', display_order: 2 },
    { id: 'south-indian', label: 'South Indian', emoji: '🥘', display_order: 3 },
    { id: 'north-indian', label: 'North Indian', emoji: '🍛', display_order: 4 },
    { id: 'chinese', label: 'Chinese', emoji: '🥡', display_order: 5 },
    { id: 'biryani', label: 'Biryani', emoji: '🍚', display_order: 6 },
    { id: 'desserts', label: 'Desserts', emoji: '🍰', display_order: 7 },
    { id: 'drinks', label: 'Drinks', emoji: '🥤', display_order: 8 },
    { id: 'coffee', label: 'Coffee', emoji: '☕', display_order: 9 },
    { id: 'combos', label: 'Combos', emoji: '🎁', display_order: 10 },
  ];

  let { error: catErr } = await supabase.from('categories').upsert(
    categories.map((c) => ({
      ...c,
      restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    }))
  );

  // Fallback try without optional columns if schema cache mismatch
  if (catErr && catErr.message.includes('schema cache')) {
    const fallbackCats = categories.map(({ id, label }) => ({
      id,
      label,
      restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    }));
    const res = await supabase.from('categories').upsert(fallbackCats);
    catErr = res.error;
  }

  if (catErr) {
    hasErrors = true;
    console.error('   ⚠️ Categories upsert error:', catErr.message);
  } else {
    console.log(`   ✅ ${categories.length} categories seeded!`);
  }

  // 3. Seed Menu Items
  console.log('📦 Seeding menu items...');
  const menuItems = [
    {
      id: 'margherita-fire',
      category_id: 'pizza',
      name: 'Wood-Fired Margherita',
      description: 'San Marzano tomato, fior di latte, torn basil, cold-pressed olive oil.',
      price: 429,
      image_url: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800',
      veg: true,
      rating: 4.8,
      reviews_count: 512,
      prep_time: 18,
      popular: true,
      ingredients: ['Sourdough base', 'San Marzano tomato', 'Fior di latte', 'Basil', 'Olive oil'],
      nutrition: { calories: 780, protein: 28, carbs: 92, fat: 30 },
    },
    {
      id: 'peri-chicken-burger',
      category_id: 'burger',
      name: 'Peri Peri Chicken Burger',
      description: 'Crispy thigh fillet, smoked chilli mayo, brioche bun, house slaw.',
      price: 349,
      image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800',
      veg: false,
      rating: 4.7,
      reviews_count: 388,
      prep_time: 14,
      popular: true,
      ingredients: ['Chicken thigh', 'Brioche bun', 'Peri peri mayo', 'Lettuce', 'Slaw'],
      nutrition: { calories: 690, protein: 38, carbs: 58, fat: 32 },
    },
    {
      id: 'hyderabadi-biryani',
      category_id: 'biryani',
      name: 'Hyderabadi Dum Biryani',
      description: 'Slow-sealed handi, aged basmati, saffron, burhani raita on the side.',
      price: 469,
      image_url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=800',
      veg: false,
      rating: 4.9,
      reviews_count: 921,
      prep_time: 25,
      chef_special: true,
      popular: true,
      ingredients: ['Aged basmati', 'Chicken', 'Saffron', 'Fried onion', 'Whole spices'],
      nutrition: { calories: 850, protein: 42, carbs: 96, fat: 30 },
    },
    {
      id: 'masala-dosa',
      category_id: 'south-indian',
      name: 'Ghee Roast Masala Dosa',
      description: '48-hour fermented batter, potato masala, coconut chutney & sambar.',
      price: 219,
      image_url: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=800',
      veg: true,
      rating: 4.8,
      reviews_count: 655,
      prep_time: 12,
      chef_special: true,
      ingredients: ['Rice batter', 'Potato masala', 'Ghee', 'Coconut chutney', 'Sambar'],
      nutrition: { calories: 520, protein: 12, carbs: 78, fat: 18 },
    },
    {
      id: 'paneer-butter-masala',
      category_id: 'north-indian',
      name: 'Paneer Butter Masala',
      description: 'Hand-churned paneer, slow-simmered tomato cream, butter naan.',
      price: 389,
      image_url: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800',
      veg: true,
      rating: 4.6,
      reviews_count: 430,
      prep_time: 20,
      ingredients: ['Paneer', 'Tomato', 'Cashew cream', 'Kasuri methi', 'Butter'],
      nutrition: { calories: 720, protein: 26, carbs: 54, fat: 42 },
    },
    {
      id: 'lava-cake',
      category_id: 'desserts',
      name: 'Molten Chocolate Lava Cake',
      description: '70% Valrhona centre, salted caramel, Madagascan vanilla scoop.',
      price: 259,
      image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800',
      veg: true,
      rating: 4.9,
      reviews_count: 289,
      prep_time: 10,
      popular: true,
      ingredients: ['Dark chocolate', 'Butter', 'Caramel', 'Vanilla ice cream'],
      nutrition: { calories: 560, protein: 8, carbs: 62, fat: 30 },
    },
    {
      id: 'single-origin-cappuccino',
      category_id: 'coffee',
      name: 'Single Origin Cappuccino',
      description: 'Chikmagalur beans, 18g double shot, silky micro-foam.',
      price: 179,
      image_url: 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=800',
      veg: true,
      rating: 4.7,
      reviews_count: 340,
      prep_time: 6,
      ingredients: ['Espresso', 'Whole milk', 'Cocoa dust'],
      nutrition: { calories: 140, protein: 7, carbs: 12, fat: 7 },
    },
  ];

  let { error: menuErr } = await supabase.from('menu_items').upsert(
    menuItems.map((m) => ({
      ...m,
      restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    }))
  );

  if (menuErr) {
    hasErrors = true;
    console.error('   ⚠️ Menu items upsert error:', menuErr.message);
  } else {
    console.log(`   ✅ ${menuItems.length} menu items seeded!`);
  }

  // 4. Seed Restaurant Tables
  console.log('📦 Seeding restaurant tables...');
  const tables = [
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a01', table_number: 'T-01', token: 'T-01-TOKEN', seats: 2, status: 'available', guest_name: null },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a02', table_number: 'T-02', token: 'T-02-TOKEN', seats: 4, status: 'occupied', guest_name: 'Rao party' },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a03', table_number: 'T-03', token: 'T-03-TOKEN', seats: 4, status: 'reserved', guest_name: '8:30 PM · Menon' },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a04', table_number: 'T-04', token: 'T-04-TOKEN', seats: 6, status: 'cleaning', guest_name: null },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a05', table_number: 'T-05', token: 'T-05-TOKEN', seats: 2, status: 'occupied', guest_name: 'Walk-in' },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a06', table_number: 'T-06', token: 'T-06-TOKEN', seats: 8, status: 'available', guest_name: null },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a07', table_number: 'T-07', token: 'T-07-TOKEN', seats: 4, status: 'occupied', guest_name: 'Sheikh party' },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a08', table_number: 'T-08', token: 'T-08-TOKEN', seats: 2, status: 'available', guest_name: null },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a09', table_number: 'T-09', token: 'T-09-TOKEN', seats: 4, status: 'reserved', guest_name: '9:00 PM · Iyer' },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a10', table_number: 'T-10', token: 'T-10-TOKEN', seats: 6, status: 'occupied', guest_name: 'Birthday · 6 pax' },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', table_number: 'T-11', token: 'T-11-TOKEN', seats: 2, status: 'cleaning', guest_name: null },
    { id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14', table_number: 'T-14', token: 'T-14-TOKEN', seats: 4, status: 'occupied', guest_name: 'You' },
  ];

  const { error: tabErr } = await supabase.from('tables').upsert(
    tables.map((t) => ({
      ...t,
      restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    }))
  );

  if (tabErr) {
    hasErrors = true;
    console.error('   ⚠️ Restaurant tables upsert error:', tabErr.message);
  } else {
    console.log(`   ✅ ${tables.length} tables seeded!`);
  }

  // 5. Seed Coupons
  console.log('📦 Seeding coupons...');
  const coupons = [
    { code: 'SAFFRON20', discount_percent: 0.2, label: '20% off your table order', active: true },
    { code: 'FIRSTBITE', discount_percent: 0.15, label: '15% off for first-time diners', active: true },
  ];

  const { error: cpnErr } = await supabase.from('coupons').upsert(coupons);

  if (cpnErr) {
    hasErrors = true;
    console.error('   ⚠️ Coupons upsert error:', cpnErr.message);
  } else {
    console.log(`   ✅ ${coupons.length} coupons seeded!`);
  }

  // 6. Seed Demo Orders (idempotent via client_order_token unique constraint)
  console.log('📦 Seeding initial active orders...');
  const demoOrders = [
    {
      client_order_token: 'seed_demo_order_t02',
      table_number: 'T-02',
      subtotal: 938,
      discount: 0,
      tax: 46.9,
      grand_total: 984.9,
      kitchen_stage: 'received',
      payment_status: 'paid',
      payment_method: 'upi',
      restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    },
    {
      client_order_token: 'seed_demo_order_t07',
      table_number: 'T-07',
      subtotal: 978,
      discount: 0,
      tax: 48.9,
      grand_total: 1026.9,
      kitchen_stage: 'preparing',
      payment_status: 'paid',
      payment_method: 'card',
      restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    },
  ];

  const { error: ordErr } = await supabase
    .from('orders')
    .upsert(demoOrders, { onConflict: 'restaurant_id,client_order_token' });

  if (ordErr) {
    hasErrors = true;
    console.error('   ⚠️ Orders upsert error:', ordErr.message);
  } else {
    console.log(`   ✅ Demo orders seeded!`);
  }

  if (hasErrors) {
    console.log('\n---------------------------------------------------------------------');
    console.log('💡 IMPORTANT: Some tables need to be created in Supabase first.');
    console.log('   Please run the SQL migration script in your Supabase SQL Editor:');
    console.log('   1. Open: https://supabase.com/dashboard/project/tonjcillqwiuqmwtssad/sql/new');
    console.log('   2. Copy & paste contents of: supabase/migrations/20260808000000_tabletalk_init.sql');
    console.log('   3. Click "Run" in Supabase, then re-run "npm run seed:db".');
    console.log('---------------------------------------------------------------------\n');
  } else {
    console.log('\n🎉 Supabase Database Seeding Completed Successfully!');
  }
}

seedDatabase().catch((e) => {
  console.error('❌ Seeding failed with unexpected error:', e);
});
