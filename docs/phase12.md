# TableTalk operations

Apply 20261217000100 and 20261217000200 in order, in a transaction. The historical initializer destroys existing tables and belongs only in a fresh disposable database. Do not run the old seed or anonymous integration scripts against production.

## Deployment

1. Verify a recent external backup and rehearse recovery on a separate database. The migration also snapshots only the sixteen TableTalk tables into a restricted tt_recovery schema for short-term recovery. Remove that snapshot after verification in line with the retention policy. It does not include Auth or replace an off-site backup.
2. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. Online checkout requires server-only SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET, plus RAZORPAY_KEY_ID. Configure payment.captured events on /api/razorpay/webhook. Credentials are shared across enabled branches. Enable online payments only for locations authorized to use the same merchant account. The availability endpoint checks configuration presence only.
3. Drain in-flight checkouts. Coordinate app and schema rollout. Refresh all clients. Run the operator step below with the approved verified account. Staff and platform access fail closed without an operator. The production deployment should use the same revision as the tested preview.
4. Open /platform with the approved login. Assign the existing restaurant owner, add plans and register locations. Each branch has separate configuration, a verified owner, initial tables and a menu category. Renewal records administrative entitlement changes. No subscription charge is initiated. The Existing plan preserves old access with no expiry. Monthly order limits count all submitted checkouts including pending payments. Branch activation, dates and feature settings are independent of parent status.
5. Confirm customer history, counter order, kitchen transitions, expired access and one gateway sandbox capture. Check payment_webhook_events for unprocessed non-capture notifications. Reconcile failures, disputes and refunds manually until cashier workflows ship. /admin and /kds require verified memberships. Staff provisioning beyond owners is a later phase.

## First operator

Customers and staff use email and password. If email confirmation is enabled, use the confirmation link template. Users without an existing password need a password reset through Supabase. The application no longer calls passwordless sign-in or code verification.

To provision an operator, a database administrator reserves an approved lowercase email and restaurant UUID in tt_private.first_owner. Within seven days, verify the account in Supabase Auth and run the following with the approved UUID as a bound parameter in a privileged session.

    select tt_private.assign_reserved_owner($1);

The assignment consumes the invitation. A normal login or registration cannot claim it. Check /platform, /admin and /kds. Revoking a platform operator also requires removing the venue membership if local rights must be revoked.

## Rehearsal and recovery

Install @electric-sql/pglite@0.6.3 in a temporary checkout with npm install --no-save --package-lock=false. Run node scripts/phase12.mjs and LEGACY=1 node scripts/phase12.mjs. Both run in memory. The latter reproduces installations missing the short-code migration. Run npm run build with test Supabase configuration.

On migration error roll back the transaction. After cutover, disable ordering for affected locations, preserve payment events and new orders, and compare counts and IDs with tt_recovery. Restore a pre-cutover backup separately and reconcile by order ID and provider payment ID before switching traffic. Keep private access policies in force. Never restore the public-write policies or revert the frontend alone to the legacy checkout.

