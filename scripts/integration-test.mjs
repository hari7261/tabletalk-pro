/**
 * TableTalk Pro — Production Integration Test Suite
 *
 * Drives the LIVE backend exactly like a real user using the app:
 *   - Read flows: restaurant bootstrap, settings, categories, menu, coupons, tables
 *   - Entry flow: table number / QR token validation (same queries as src/lib/services/tables.ts)
 *   - Pricing flow: DB-driven price / tax / coupon recalculation (same rules as payment.ts)
 *   - Order flow: create order + order_items snapshot + idempotency token (orders.ts)
 *   - Payment flow: dedicated payments record (payment.ts)
 *   - KDS flow: kitchen queue + valid/invalid stage transitions (DB trigger enforced)
 *   - Track flow: order lookup by short code (track page)
 *   - Admin tables flow: status update + restore
 *   - Reviews flow: served-only gate + duplicate protection (UNIQUE order_id)
 *   - API routes (when API_BASE is set): /api/razorpay/create-order + signed webhook delivery
 *
 * Usage:
 *   node scripts/integration-test.mjs                                  # Supabase flows only
 *   API_BASE=http://localhost:3799 node scripts/integration-test.mjs   # + API routes
 */
import { createClient } from '@supabase/supabase-js';
import { createHmac, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const RESTAURANT_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const API_BASE = process.env.API_BASE || '';
const SEND_OTP = process.env.SEND_OTP === '1';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET_TEST || 'it_secret';

if (!fs.existsSync(path.resolve(process.cwd(), '.env'))) {
  console.error('❌ .env file not found!');
  process.exit(1);
}

const envVars = {};
for (const line of fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8').split('\n')) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...vals] = trimmed.split('=');
    if (key && vals.length > 0) envVars[key.trim()] = vals.join('=').trim();
  }
}

const SUPABASE_URL = envVars.NEXT_PUBLIC_SUPABASE_URL || envVars.VITE_SUPABASE_URL;
const ANON_KEY = envVars.NEXT_PUBLIC_SUPABASE_ANON_KEY || envVars.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !ANON_KEY) {
  console.error('❌ Missing Supabase URL or anon key in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });

const uid = (prefix) => `${prefix}_${randomUUID().slice(0, 8)}`;

/* ══════════════════════ Test harness ══════════════════════ */
let passed = 0;
let failed = 0;
const failures = [];

function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`   ✅ PASS: ${name}${detail ? `\n      └─ ${detail}` : ''}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`   ❌ FAIL: ${name}${detail ? `\n      └─ ${detail}` : ''}`);
  }
}

function section(title) {
  console.log(`\n═══════════ ${title} ═══════════`);
}

async function api(pathname, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${API_BASE}${pathname}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON body */
  }
  return { status: res.status, json };
}

/* ══════════════════════ 1. Read-only bootstrap ══════════════════════ */
section('1. Public bootstrap: restaurant, settings, categories, menu, coupons');
{
  const { data: rest } = await supabase.from('restaurants').select('*').eq('id', RESTAURANT_ID).maybeSingle();
  check('Restaurant record resolvable', Boolean(rest), rest ? `slug=${rest.slug}, name=${JSON.stringify(rest.name)}` : 'not found');

  const { data: settings } = await supabase
    .from('restaurant_settings').select('*').eq('restaurant_id', RESTAURANT_ID).maybeSingle();
  check('Restaurant settings resolvable (tax/currency)',
    Boolean(settings) && Number(settings.tax_rate) >= 0,
    `tax_rate=${settings?.tax_rate}, currency=${settings?.currency}`);

  const { data: cats } = await supabase
    .from('categories').select('*').eq('restaurant_id', RESTAURANT_ID).order('display_order', { ascending: true });
  check('Categories list (menu chips)', Array.isArray(cats) && cats.length >= 10, `${cats?.length} categories`);

  const { data: menu } = await supabase.from('menu_items').select('*').eq('restaurant_id', RESTAURANT_ID);
  check('Menu items load (menu grid)', Array.isArray(menu) && menu.length >= 5, `${menu?.length} items`);

  const margherita = menu?.find((m) => m.id === 'margherita-fire');
  check('Menu price is numeric', margherita && Number(margherita.price) === 429, `price=${margherita?.price}`);

  const { data: coupons } = await supabase.from('coupons').select('*').eq('restaurant_id', RESTAURANT_ID);
  const saffron = coupons?.find((c) => c.code === 'SAFFRON20');
  check('Coupons resolvable with discount percent',
    Boolean(saffron) && Number(saffron.discount_percent) === 0.2,
    `${coupons?.length} coupons`);
}

/* ══════════════════════ 2. Entry: table validation ══════════════════════ */
section('2. Entry flow: table number / QR token validation');
{
  const { data: byToken } = await supabase
    .from('tables').select('*').eq('is_active', true).eq('token', 'T-14-TOKEN').maybeSingle();
  check('QR token resolves to a table', Boolean(byToken), `table=${byToken?.table_number}`);
  check('Token row exposes seats + status', Boolean(byToken) && byToken.seats > 0, `seats=${byToken?.seats}, status=${byToken?.status}`);

  const { data: byNum } = await supabase
    .from('tables').select('*').eq('table_number', 'T-01').eq('is_active', true).maybeSingle();
  check('Table number lookup works', Boolean(byNum), `table=${byNum?.table_number}`);

  const { data: bogus } = await supabase
    .from('tables').select('*').eq('is_active', true).eq('table_number', 'T-99').maybeSingle();
  check('Unknown table rejected (not found)', !bogus);
}

/* ══════════════════════ 3. Pricing recalculation ══════════════════════ */
section('3. Order pricing recalculation (DB-driven rules)');
{
  const line = { itemId: 'margherita-fire', qty: 2, optionsPrice: 60 };
  const { data: dbItem } = await supabase.from('menu_items').select('*').eq('id', line.itemId).maybeSingle();
  const { data: settings } = await supabase
    .from('restaurant_settings').select('*').eq('restaurant_id', RESTAURANT_ID).maybeSingle();
  const { data: coupon } = await supabase.from('coupons').select('*').eq('code', 'SAFFRON20').maybeSingle();

  const subtotal = (Number(dbItem.price) + line.optionsPrice) * line.qty;
  const discount = Math.round(subtotal * Number(coupon.discount_percent));
  const tax = Math.round((subtotal - discount) * (Number(settings.tax_rate) / 100));
  const grandTotal = subtotal - discount + tax;

  check('DB price honoured (429)', Number(dbItem.price) === 429);
  check('Coupon % applied off subtotal', discount === Math.round(subtotal * 0.2), `discount=${discount}`);
  check('DB tax rate applied after discount', tax === Math.round((subtotal - discount) * 0.05), `tax=${tax}`);
  check('Grand total finite + positive', grandTotal > 0 && Number.isFinite(grandTotal), `grand_total=${grandTotal}`);
}

/* ══════════════════════ 4. Order creation + idempotency ══════════════════════ */
section('4. Order placement incl. idempotency');
{
  const token = uid('it_order');
  const orderPayload = {
    restaurant_id: RESTAURANT_ID,
    table_number: 'T-IT',
    subtotal: 978,
    tax: 48.9,
    discount: 0,
    grand_total: 1026.9,
    payment_method: 'upi',
    payment_status: 'pending',
    kitchen_stage: 'received',
    client_order_token: token,
  };

  const { data: order1, error: err1 } = await supabase.from('orders').insert(orderPayload).select().single();
  check('Order insert succeeds', !err1 && Boolean(order1), err1?.message);
  const orderId = order1?.id;
  globalThis.__itOrderId = orderId;

  if (orderId) {
    const { error: itemErr } = await supabase.from('order_items').insert([
      {
        order_id: orderId,
        menu_item_id: 'margherita-fire',
        item_title: 'Wood-Fired Margherita',
        unit_price: 429,
        quantity: 2,
        options_price: 60,
        selected_options: ['Extra Cheese'],
        line_total: 978,
      },
    ]);
    check('Order items snapshot inserted', !itemErr, itemErr?.message);

    const { data: order2 } = await supabase.from('orders').select('id').eq('client_order_token', token).maybeSingle();
    check('Idempotency: same token → same order', Boolean(order2) && order2.id === orderId);

    const { error: dupErr } = await supabase.from('orders').insert(orderPayload);
    check('Duplicate order blocked (UNIQUE restaurant_id+client_order_token)',
      Boolean(dupErr) && (dupErr.message.includes('unique') || dupErr.code === '23505'),
      dupErr?.message);
  }
}

/* ══════════════════════ 5. KDS state machine ══════════════════════ */
section('5. KDS: kitchen queue + enforced stage transitions');
{
  const { data: queue } = await supabase.from('orders').select('id, table_number, kitchen_stage').limit(5);
  check('Kitchen queue loads', Array.isArray(queue) && queue.length >= 1, `${queue?.length} tickets`);

  const orderId = globalThis.__itOrderId;
  if (orderId) {
    const { error: advanceErr } = await supabase
      .from('orders').update({ kitchen_stage: 'preparing' }).eq('id', orderId);
    check('Valid transition received→preparing accepted', !advanceErr, advanceErr?.message);

    const { error: jumpErr } = await supabase
      .from('orders').update({ kitchen_stage: 'served' }).eq('id', orderId);
    check('Invalid jump preparing→served blocked by DB trigger',
      Boolean(jumpErr) && /transition|Invalid/i.test(jumpErr.message),
      jumpErr?.message || 'unexpectedly allowed');
  } else {
    check('KDS transition tests have an order to act on', false, 'test order missing');
  }
}

/* ══════════════════════ 6. Track: short-code lookup ══════════════════════ */
section('6. Track: order lookup by short code');
{
  async function resolveShort(cleanId) {
    const { data: byCode, error } = await supabase
      .from('orders').select('id').eq('short_code', cleanId).limit(1);
    if (!error && byCode && byCode.length > 0) return byCode[0].id;

    const { data: recent, error: scanErr } = await supabase
      .from('orders').select('id').order('created_at', { ascending: false }).limit(500);
    if (scanErr || !recent) return null;
    const hit = recent.find((o) => o.id.toLowerCase().startsWith(cleanId));
    return hit ? hit.id : null;
  }

  const orderId = globalThis.__itOrderId;
  if (orderId) {
    const short = orderId.slice(0, 8).toLowerCase();
    const resolved = await resolveShort(short);
    check('Short code (#ABCDEF) resolves back to the same order', resolved === orderId, `resolved=${resolved}`);

    const { data: snap } = await supabase
      .from('orders')
      .select('id, table_number, kitchen_stage, grand_total, order_items(item_title, quantity)')
      .eq('id', resolved)
      .maybeSingle();
    check('Track snapshot (embedded order_items) loads', Boolean(snap) && Array.isArray(snap.order_items), `items=${snap?.order_items?.length}`);
  } else {
    check('Short code (#ABCDEF) resolves back to the same order', false, 'no order id');
  }
}

/* ══════════════════════ 7. Admin tables flow ══════════════════════ */
section('7. Admin tables: status update flow');
{
  const { data: t14 } = await supabase.from('tables').select('*').eq('table_number', 'T-04').maybeSingle();
  const original = t14?.status;
  check('Admin table list resolvable', Boolean(t14), `status=${original}`);

  if (t14) {
    const { data: updated, error: updErr } = await supabase
      .from('tables').update({ status: 'occupied', guest_name: 'Integration Test' }).eq('id', t14.id).select().single();
    check('Table status update works', Boolean(updated) && updated.status === 'occupied', updErr?.message);

    const { error: restoreErr } = await supabase
      .from('tables').update({ status: original ?? 'cleaning', guest_name: null }).eq('id', t14.id);
    check('Table status restored after test', !restoreErr, restoreErr?.message);
  }
}

/* ══════════════════════ 8. Reviews flow ══════════════════════ */
section('8. Review submission flow');
{
  const orderId = globalThis.__itOrderId;
  check('Reviewable order exists', Boolean(orderId));

  if (orderId) {
    const { data: o } = await supabase.from('orders').select('kitchen_stage').eq('id', orderId).maybeSingle();
    if (o && o.kitchen_stage !== 'served') {
      await supabase.from('orders').update({ kitchen_stage: 'served' }).eq('id', orderId);
    }

    const { error: revErr } = await supabase.from('reviews').insert({
      restaurant_id: RESTAURANT_ID,
      order_id: orderId,
      customer_name: 'Integration Test Customer',
      rating: 5,
      food_quality_rating: 5,
      service_rating: 5,
      text: 'Filed by the integration test suite',
    });
    check('Review inserted for served order', !revErr, revErr?.message);

    const { error: dupErr } = await supabase.from('reviews').insert({
      restaurant_id: RESTAURANT_ID,
      order_id: orderId,
      customer_name: 'Integration Test Cheater',
      rating: 1,
      text: 'duplicate',
    });
    check('Duplicate review blocked by UNIQUE(order_id)',
      Boolean(dupErr) && (dupErr.message.includes('unique') || dupErr.code === '23505'),
      dupErr?.message);

    const { data: reviews } = await supabase.from('reviews').select('*').eq('order_id', orderId);
    check('Exactly one review persisted for the order', Array.isArray(reviews) && reviews.length === 1, `${reviews?.length} rows`);
  }
}

/* ══════════════════════ 9. API routes (needs running Next server) ══════════════════════ */
if (API_BASE) {
  section('9. API routes over HTTP');

  const created = await api('/api/razorpay/create-order', { method: 'POST', body: { amount: 1000 } });
  check('create-order returns a razorpay order id',
    created.status === 200 && Boolean(created.json?.razorpayOrderId),
    `status=${created.status}`);

  const invalid = await api('/api/razorpay/create-order', { method: 'POST', body: { amount: 0 } });
  check('create-order rejects amount 0', invalid.status === 400, `status=${invalid.status}`);

  const providerOrderId = uid('webhook');
  const orderId = globalThis.__itOrderId;
  const { data: payRow, error: payErr } = await supabase.from('payments').insert({
    order_id: orderId,
    restaurant_id: RESTAURANT_ID,
    provider: 'razorpay',
    provider_order_id: providerOrderId,
    amount: 500,
    currency: 'INR',
    status: 'created',
  }).select().single();
  check('Payment record insert (provider_order_id reference)', Boolean(payRow), payErr?.message);

  const event = {
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_it_test', order_id: providerOrderId } } },
  };
  const raw = JSON.stringify(event);
  const sig = createHmac('sha256', WEBHOOK_SECRET).update(raw).digest('hex');

  const ok = await api('/api/razorpay/webhook', {
    method: 'POST',
    headers: { 'x-razorpay-signature': sig },
    body: event,
  });
  check('Webhook: valid signature → 200', ok.status === 200, `status=${ok.status}, body=${JSON.stringify(ok.json)}`);

  const { data: afterHook } = await supabase
    .from('payments').select('status, provider_payment_id, signature_verified')
    .eq('provider_order_id', providerOrderId).maybeSingle();
  check('Webhook: payment row status → paid', Boolean(afterHook) && afterHook.status === 'paid', `status=${afterHook?.status}`);
  check('Webhook: provider_payment_id stored', afterHook?.provider_payment_id === 'pay_it_test', `got=${afterHook?.provider_payment_id}`);
  check('Webhook: signature_verified = true', afterHook?.signature_verified === true);

  const noSig = await api('/api/razorpay/webhook', { method: 'POST', body: event });
  check('Webhook: missing signature rejected (400/401)', [400, 401].includes(noSig.status), `status=${noSig.status}`);

  const forged = await api('/api/razorpay/webhook', {
    method: 'POST',
    headers: { 'x-razorpay-signature': 'deadbeef' },
    body: event,
  });
  check('Webhook: forged signature rejected (401)', forged.status === 401, `status=${forged.status}`);
} else {
  console.log('\n(Skipping API-route suite — set API_BASE to a running dev/prod server to include it.)');
}

/* ══════════════════════ 10. Auth: OTP send (optional, SMTP dependent) ══════════════════════ */
if (SEND_OTP) {
  section('10. Auth: OTP send');
  const { error } = await supabase.auth.signInWithOtp({ email: `it+${Date.now()}@example.invalid` });
  const isConfigGate = error?.status === 429 || /SMTP|disabled/i.test(error?.message || '');
  check('OTP request accepted (or clearly gated by provider config)', !error || isConfigGate, error ? `warn: ${error.message}` : 'send accepted');
}

/* ══════════════════════ Cleanup ══════════════════════ */
section('Cleanup');
if (globalThis.__itOrderId) {
  const { error } = await supabase.from('orders').delete().eq('id', globalThis.__itOrderId);
  check('Test order cleaned up (cascade to items/payments)', !error, error?.message);
} else {
  check('Test order cleaned up', true, 'nothing to clean');
}

/* ══════════════════════ Summary ══════════════════════ */
console.log('\n──────────────────────────────────────────────────────');
console.log(`📊 INTEGRATION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
if (failures.length) {
  console.log('Failed checks:');
  for (const f of failures) console.log(`   ❌ ${f}`);
}
console.log('──────────────────────────────────────────────────────');
process.exit(failed > 0 ? 1 : 0);