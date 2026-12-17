# TableTalk platform

Apply 20261217000300_platform.sql once after the two foundation migrations. It adds private records, role grants and two authenticated RPCs. Do not replay the initializer. If deployment fails, restore the preceding app revision and retain the additive schema and records.

Open /platform/login with the existing verified operator credentials. The platform uses a dedicated HTTP-only session for up to one hour. Restaurant and kitchen sessions are separate. The operator can grant roles to existing verified accounts. All enabled platform roles have baseline read access to the location directory, owners, plan catalog and current usage. Only grant roles to trusted platform employees. Empty roles have no access. Revocation takes effect on the next RPC. The original operator remains trusted and retains its existing administrative RPC and staff access.

Issue a new plan under a versioned name and archive old choices. Renewing changes the selected plan immediately and extends access by the term plus grace days. Invoices are administrative statements in INR. Enter discounts as INR and tax as a percentage. Payment entries record external receipts and never initiate a transfer. Use print to save a statement. Restaurant checkout credentials and subscriptions are separate.

The support inbox is in staff navigation. Only public replies, statuses and published announcements appear there. Internal notes and assignments stay in the portal. Health checks measure responses on demand. Gateway configuration presence does not verify a transaction.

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
```
