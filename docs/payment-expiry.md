# Two-minute online checkout

The server measures 120 seconds from database order creation. Reopening an untouched Razorpay order only uses the remaining seconds. An external UPI app, a suspended browser or a delayed bank response can outlive the checkout window. A payment with an unresolved debit must remain under verification. An explicit failure or an empty payment list after expiry can release the basket. Counter orders are excluded.

## Release steps

1. Confirm the target project matches the web and Android configuration. Verify that the foundation and `supabase/migrations/20261228000100_payment_expiry.sql` are installed. If the latter is absent, install it once in a transaction. Do not replay the foundation or rerun the previous migration.
2. Enable Cron and pg_net. Configure the same random secret of at least 32 characters as CRON_SECRET on the server and tabletalk_cron_secret in Supabase Vault. Check the scheduled host in the script. Run [checkout-two-minutes.sql](checkout-two-minutes.sql) in the TableTalk SQL editor. The transaction replaces the existing functions and updates the named job. Confirm the job exists and is active. With a once-per-minute sweep, a background status change can take another minute or longer under load. Active clients also check directly.
3. Configure Razorpay webhooks on the deployed /api/razorpay/webhook endpoint for payment.captured, order.paid and payment.failed. Set the matching webhook signing secret in the server environment as RAZORPAY_WEBHOOK_SECRET and redeploy. Do not use the API key secret for the webhook. Verify webhookConfigured is true at /api/razorpay/availability, then confirm actual signed test deliveries in Razorpay.
4. Check cron.job_run_details and net._http_response for successful expiry requests. Never expose Vault values, API secrets or event signatures to the client.
5. Verify with a sandbox order. Dismiss checkout before payment and resume with the same provider order ID. Test no payment after two minutes, a network interruption, failed UPI, delayed confirmation, duplicate events, a paid receipt and a counter order. Confirm the restaurant sees one paid order. Never retry an unconfirmed debit as a fresh payment.

Run `node --test scripts/payment-policy.test.mjs scripts/payment-recovery.test.mjs` under Node 24. The route tests use simulated providers and never call a real gateway.
