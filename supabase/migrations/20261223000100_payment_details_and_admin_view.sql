-- Store UTR/RRN and VPA directly on payments and allow restaurant admins to inspect their branch payments.
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS utr TEXT,
  ADD COLUMN IF NOT EXISTS vpa TEXT;

CREATE INDEX IF NOT EXISTS tt_payments_venue_created
  ON public.payments (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS tt_payments_utr
  ON public.payments (utr)
  WHERE utr IS NOT NULL;

GRANT SELECT, UPDATE ON public.payments TO service_role;
GRANT SELECT ON public.payments TO authenticated;

DROP POLICY IF EXISTS staff_payments ON public.payments;
CREATE POLICY staff_payments ON public.payments
  FOR SELECT TO authenticated
  USING (tt_private.staff(restaurant_id));

NOTIFY pgrst, 'reload schema';
