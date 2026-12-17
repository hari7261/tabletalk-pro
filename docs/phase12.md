# TableTalk operations

Use the 20261217000100 migration once, in a transaction. The historical initializer destroys existing tables and belongs only in a fresh disposable database. Do not run the old seed or anonymous integration scripts against production.

## Deployment

1. Verify a recent external backup and rehearse recovery on a separate database. The migration also snapshots only the sixteen TableTalk tables into a restricted tt_recovery schema for short-term recovery. Remove that snapshot after verification in line with the retention policy. It does not include Auth or replace an off-site backup.
2. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. Online checkout requires server-only SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET, plus RAZORPAY_KEY_ID. Configure payment.captured events on /api/razorpay/webhook. Credentials are shared across enabled branches. Enable online payments only for locations authorized to use the same merchant account. The availability endpoint checks configuration presence only.
3. Drain in-flight checkouts. Coordinate app and schema rollout. Refresh all clients. Run the operator step below with the approved verified account. Staff and platform access fail closed without an operator. The production deployment should use the same revision as the tested preview.
4. Open /platform with the approved login. Assign the existing restaurant owner, add plans and register locations. Each branch has separate configuration, a verified owner, initial tables and a menu category. Renewal records administrative entitlement changes. No subscription charge is initiated. The Existing plan preserves old access with no expiry. Monthly order limits count all submitted checkouts including pending payments. Branch activation, dates and feature settings are independent of parent status.
5. Confirm customer history, counter order, kitchen transitions, expired access and one gateway sandbox capture. Check payment_webhook_events for unprocessed non-capture notifications. Reconcile failures, disputes and refunds manually until cashier workflows ship. /admin and /kds require verified memberships. Staff provisioning beyond owners is a later phase.

## First operator

A database administrator can reserve access for one address with a private, single-use invitation. Insert the approved lowercase email and restaurant UUID into tt_private.first_owner from a privileged session. The invitation expires after seven days. The verified owner signs in with email OTP at /platform. The first successful claim grants platform and location access and removes the invitation. To revoke an unused invitation delete its row. Keep email addresses out of version control.

Alternatively, a database administrator may bind the explicitly approved verified Auth UUID. Never use customer profile data or a first-user rule. Execute in a privileged SQL session with a bound parameter.

    insert into tt_private.operators(user_id)
    select id from auth.users where id=$1 and email_confirmed_at is not null and deleted_at is null
    on conflict do nothing;

Verify one authorized operator before handing over. Use the owner control in /platform to bind the existing venue. Revoking a platform operator also requires removing their venue membership if they should lose local rights.

## Rehearsal and recovery

Install @electric-sql/pglite@0.6.3 in a temporary checkout with npm install --no-save --package-lock=false. Run node scripts/phase12.mjs and LEGACY=1 node scripts/phase12.mjs. Both run in memory. The latter reproduces installations missing the short-code migration. Run npm run build with test Supabase configuration.

On migration error roll back the transaction. After cutover, disable ordering for affected locations, preserve payment events and new orders, and compare counts and IDs with tt_recovery. Restore a pre-cutover backup separately and reconcile by order ID and provider payment ID before switching traffic. Keep private access policies in force. Never restore the public-write policies or revert the frontend alone to the legacy checkout.
