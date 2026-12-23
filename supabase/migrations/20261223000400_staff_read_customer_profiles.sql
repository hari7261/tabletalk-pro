-- Allow verified restaurant staff to read customer name and email for orders placed at their restaurant.
DROP POLICY IF EXISTS staff_customer_profiles ON public.customer_profiles;
CREATE POLICY staff_customer_profiles ON public.customer_profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.customer_id = customer_profiles.id
        AND tt_private.staff(o.restaurant_id)
    )
  );

NOTIFY pgrst, 'reload schema';
