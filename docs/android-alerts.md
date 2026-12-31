# Android order alerts

The standard Android package com.tabletalk.customer uses Firebase project tabletalkpro-455c6. The public Android configuration does not authorize sending. Store the matching service account JSON only in Supabase Edge Function Secrets as FCM_SERVICE_ACCOUNT_JSON. Grant the service account permission to send FCM messages in that project. Do not commit credentials.

Deploy tabletalk-alerts with JWT verification disabled at the gateway because the worker authenticates each dispatch with a single-use, short-lived database ticket. The endpoint accepts no arbitrary recipients. Only the service role can claim and acknowledge private deliveries. The database migrations were applied before this release. Do not replay them on the existing project.

For a release check, sign in on a physical Android device, allow alerts, place a sandbox order and verify that the same notification changes through preparation, ready and served. Check that a second account cannot read the first account’s alerts. Confirm the device opens the right order and ignores repeated messages. Check an offline return and an expired checkout. Review the Edge Function logs for non-2xx deliveries without logging registration tokens or customer data.
