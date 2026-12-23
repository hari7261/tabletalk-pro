-- 1. Allow customers to read their own payment details (UTR, VPA, Razorpay ID, captured_at).
DROP POLICY IF EXISTS customer_payments ON public.payments;
CREATE POLICY customer_payments ON public.payments
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

-- 2. Track receipt email delivery on orders so duplicate receipt emails are never sent.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS receipt_sent_at TIMESTAMPTZ;

GRANT SELECT, UPDATE ON public.orders TO service_role;
GRANT SELECT ON public.order_items, public.customer_profiles, public.restaurant_users TO service_role;

NOTIFY pgrst, 'reload schema';
