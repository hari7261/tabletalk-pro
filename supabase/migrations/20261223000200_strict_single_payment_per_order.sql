-- Guarantee strictly at most one payment record per order_id at the database level.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY order_id
      ORDER BY
        (status = 'paid') DESC,
        (provider_payment_id IS NOT NULL) DESC,
        created_at DESC,
        id DESC
    ) AS rn
  FROM public.payments
  WHERE order_id IS NOT NULL
)
DELETE FROM public.payments p
USING ranked r
WHERE p.id = r.id
  AND r.rn > 1
  AND p.status <> 'paid';

CREATE UNIQUE INDEX IF NOT EXISTS tt_payments_one_per_order
  ON public.payments (order_id)
  WHERE order_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';
