# TableTalk platform

After the foundation migrations apply 20261217000300_platform.sql, 20261217000400_owner_access.sql and 20261217000500_workspace.sql in order. It adds private records, role grants and two authenticated RPCs. Do not replay the initializer. If deployment fails, restore the preceding app revision and retain the additive schema and records.

Open /platform/login with the existing verified operator credentials. The platform uses a dedicated HTTP-only session for up to one hour. Restaurant and kitchen sessions are separate. Existing role grants still apply. All enabled platform roles have baseline read access to the location directory, owners, plan catalog and current usage. Only grant roles to trusted platform employees. Empty roles have no access. Revocation takes effect on the next RPC. Access to /admin and /kds requires independent verified restaurant membership. Parent suspension blocks branches without changing branch expiry dates.

Issue a new plan under a versioned name and archive old choices. Renewing changes the selected plan immediately and extends access by the term plus grace days. Invoices are administrative statements in INR. Enter discounts as INR and tax as a percentage. Payment entries record external receipts and never initiate a transfer. Use print to save a statement. Restaurant checkout credentials and subscriptions are separate.

The main navigation contains Dashboard, Restaurants, Subscription Plans, Billing, Audit Logs and Settings. Manage owners, branches, subscriptions and features inside a restaurant. Support and announcements are hidden, with stored records retained. Health checks are under Settings.

## Local checks

Use a disposable checkout with project dependencies and install @electric-sql/pglite, @playwright/test and @sparticuz/chromium with npm install --no-save --package-lock=false. Run node scripts/phase12.mjs and repeat with LEGACY=1. For a browser smoke test on Linux use the following local fixture only. Never deploy the fixture. It returns test identities without checking credentials.

```sh
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4567 NEXT_PUBLIC_SUPABASE_ANON_KEY=local PORT=3123
npm run build
node scripts/platform-fixture.mjs &
fixture=$!
node_modules/.bin/next start -p "$PORT" &
server=$!
trap 'kill "$server" "$fixture"' EXIT
sleep 3
node scripts/platform-smoke.mjs
node scripts/staff-smoke.mjs
node scripts/customer-smoke.mjs
```
