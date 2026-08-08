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

const supabase = createClient(supabaseUrl, supabaseKey);

async function runSecurityAudit() {
  console.log('🔒 Starting Production Security, Payment & Data Integrity Audit...\n');
  let passedTests = 0;
  let failedTests = 0;

  function reportResult(name, success, details) {
    if (success) {
      passedTests++;
      console.log(`   ✅ PASS: ${name}`);
      if (details) console.log(`      └─ ${details}`);
    } else {
      failedTests++;
      console.log(`   ❌ FAIL: ${name}`);
      if (details) console.log(`      └─ ${details}`);
    }
  }

  // TEST 1: Dynamic Database Tax Calculation
  console.log('📦 1. Testing Dynamic Database Tax Configuration...');
  try {
    const { data, error } = await supabase
      .from('restaurant_settings')
      .select('tax_rate, currency')
      .eq('restaurant_id', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11')
      .single();

    if (!error && data && data.tax_rate !== undefined) {
      reportResult('Dynamic tax configuration retrieved from database', true, `Tax Rate: ${data.tax_rate}%, Currency: ${data.currency}`);
    } else {
      reportResult('Dynamic tax configuration retrieved from database', false, error?.message || 'No data found');
    }
  } catch (err) {
    reportResult('Dynamic tax configuration retrieved from database', false, err.message);
  }

  // TEST 2: Dedicated Payments Table Integrity
  console.log('\n📦 2. Testing Dedicated Payments Model...');
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('id, status, provider')
      .limit(1);

    if (!error) {
      reportResult('Payments table queryable with dedicated schema', true, `Payments table accessible with status & provider fields`);
    } else {
      reportResult('Payments table queryable with dedicated schema', false, error.message);
    }
  } catch (err) {
    reportResult('Payments table queryable with dedicated schema', false, err.message);
  }

  // TEST 3: Order Idempotency Token Constraint
  console.log('\n📦 3. Testing Order Idempotency Token Enforcement...');
  const testToken = `test_token_${Math.random().toString(36).slice(2, 10)}`;
  try {
    const { data: firstOrder, error: err1 } = await supabase
      .from('orders')
      .insert({
        restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        table_number: 'T-01',
        subtotal: 500,
        tax: 25,
        discount: 0,
        grand_total: 525,
        client_order_token: testToken,
      })
      .select()
      .single();

    if (err1 || !firstOrder) {
      reportResult('Primary idempotency order insertion', false, err1?.message);
    } else {
      // Attempt duplicate insertion with same client_order_token
      const { error: err2 } = await supabase
        .from('orders')
        .insert({
          restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          table_number: 'T-01',
          subtotal: 500,
          tax: 25,
          discount: 0,
          grand_total: 525,
          client_order_token: testToken,
        });

      if (err2 && (err2.message.includes('unique') || err2.code === '23505')) {
        reportResult('Duplicate order placement blocked by client_order_token constraint', true, `UNIQUE constraint caught duplicate token`);
      } else {
        reportResult('Duplicate order placement blocked by client_order_token constraint', false, 'Duplicate token insert was not blocked!');
      }

      // Cleanup test order
      await supabase.from('orders').delete().eq('id', firstOrder.id);
    }
  } catch (err) {
    reportResult('Order Idempotency Test', false, err.message);
  }

  // TEST 4: Order Status State Machine Transition
  console.log('\n📦 4. Testing Order Status Machine Controlled Transitions...');
  try {
    const { data: testOrd } = await supabase
      .from('orders')
      .insert({
        restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        table_number: 'T-01',
        subtotal: 100,
        tax: 5,
        grand_total: 105,
        kitchen_stage: 'served',
      })
      .select()
      .single();

    if (testOrd) {
      // Attempt invalid jump: served -> preparing
      const { error: invalidErr } = await supabase
        .from('orders')
        .update({ kitchen_stage: 'preparing' })
        .eq('id', testOrd.id);

      if (invalidErr && (invalidErr.message.includes('transition') || invalidErr.message.includes('Invalid'))) {
        reportResult('Invalid state transition (served -> preparing) blocked by DB trigger', true, invalidErr.message);
      } else {
        reportResult('Invalid state transition (served -> preparing) blocked by DB trigger', false, 'Invalid state jump was unexpectedly allowed!');
      }

      await supabase.from('orders').delete().eq('id', testOrd.id);
    }
  } catch (err) {
    reportResult('Order Status Machine Test', false, err.message);
  }

  // TEST 5: Duplicate Review Prevention Constraint
  console.log('\n📦 5. Testing Duplicate Review Prevention...');
  try {
    const { data: reviewOrder } = await supabase
      .from('orders')
      .insert({
        restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        table_number: 'T-01',
        subtotal: 200,
        tax: 10,
        grand_total: 210,
        kitchen_stage: 'served',
      })
      .select()
      .single();

    if (reviewOrder) {
      // First review
      const { error: revErr1 } = await supabase.from('reviews').insert({
        restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        order_id: reviewOrder.id,
        customer_name: 'Security Test Customer',
        rating: 5,
        text: 'Great food!',
      });

      if (!revErr1) {
        // Attempt duplicate review on same order
        const { error: revErr2 } = await supabase.from('reviews').insert({
          restaurant_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          order_id: reviewOrder.id,
          customer_name: 'Attacker',
          rating: 1,
          text: 'Duplicate review attempt',
        });

        if (revErr2 && (revErr2.message.includes('unique') || revErr2.code === '23505')) {
          reportResult('Duplicate review submission blocked by UNIQUE(order_id) constraint', true, `UNIQUE constraint caught duplicate review`);
        } else {
          reportResult('Duplicate review submission blocked by UNIQUE(order_id) constraint', false, 'Duplicate review was unexpectedly allowed!');
        }

        await supabase.from('reviews').delete().eq('order_id', reviewOrder.id);
      }
      await supabase.from('orders').delete().eq('id', reviewOrder.id);
    }
  } catch (err) {
    reportResult('Duplicate Review Test', false, err.message);
  }

  console.log('\n---------------------------------------------------------------------');
  console.log(`📊 Audit Summary: ${passedTests} PASSED, ${failedTests} FAILED.`);
  console.log('---------------------------------------------------------------------\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runSecurityAudit().catch((e) => {
  console.error('❌ Audit execution error:', e);
  process.exit(1);
});
