# Online checkout expiry

Apply only the new migration `supabase/migrations/20261228000100_payment_expiry.sql` to the TableTalk project with the existing foundation. Do not replay the initial schema. Test with Razorpay test credentials before enabling production scheduling.

1. Enable Supabase Cron and pg_net before applying the migration. Apply it in a transaction. The migration registers a minute job when both extensions are enabled. For a project with no extensions at migration time, run the final schedule block after enabling them.
2. Deploy the Next.js changes. Set a random secret of at least 32 characters in the application environment as CRON_SECRET and in Supabase Vault as tabletalk_cron_secret. Never put that value in the APK or source. Confirm the scheduled domain matches the deployment.
3. Check cron.job_run_details and the HTTP result in net._http_response. A successful run reports checked and errors. Verify with an abandoned sandbox checkout after five minutes, a counter order, a payment awaiting provider confirmation, a confirmed failure and a late paid webhook. Confirm the customer can place another order after failure.
4. To suspend background checks, unschedule tabletalk-confirm-online. Keep the reconciliation RPC and late-capture support for in-flight payments.

The server uses database creation time. An empty provider collection or no intent can expire at five minutes. Explicit failed attempts can close earlier. A mixed or unconfirmed provider result stays pending. The scheduled sweep only targets new online checkouts, checks up to 40 per run and never initiates a capture. Old orders can still be checked explicitly. Do not use a device clock to finalize payments.

Run policy checks under Node 24 with `node --test scripts/payment-policy.test.mjs`.
