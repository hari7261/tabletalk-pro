begin;
-- Requires 20261228000100_payment_expiry.sql and its tt_valid_intent trigger.
-- Replace the functions in place. Scheduling by the same job name updates the job.
set local lock_timeout='4s';
create or replace function public.tt_fail_online(target uuid, intent text, failed_id text, reason text)
returns text language plpgsql security definer set search_path='' as $$
declare p public.payments; o public.orders;
begin
 select * into p from public.payments where order_id=target and provider='razorpay' for update;
 select * into strict o from public.orders where id=target for update;
 if o.payment_status <> 'pending' then return o.payment_status::text; end if;
 if o.tt_request is null or o.payment_method is null or o.payment_method='counter'
    or p.provider_order_id is distinct from intent then return 'pending'; end if;
 if failed_id is null and (o.created_at is null or o.created_at > now()-interval '2 minutes')
    then return 'pending'; end if;
 if p.id is null then
   if failed_id is not null or exists(select from public.payments where order_id=target)
     then return 'pending'; end if;
 else
   if p.restaurant_id is distinct from o.restaurant_id or p.status is null or
      p.status not in ('created','pending','failed') or p.amount is distinct from o.grand_total*100
      or p.currency is distinct from 'INR' then return 'pending'; end if;
   update public.payments set status='failed', failure_reason=reason,
     failure_code=case when failed_id is null then 'CHECKOUT_EXPIRED' else coalesce(failure_code,'PROVIDER_FAILED') end,
     provider_payment_id=coalesce(failed_id,provider_payment_id) where id=p.id;
 end if;
 update public.orders set payment_status='failed' where id=target;
 return 'failed';
end $$;
revoke all on function public.tt_fail_online(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.tt_fail_online(uuid,text,text,text) to service_role;

-- An intent cannot be inserted after the expiry worker locked and closed its order.
create or replace function tt_private.guard_intent() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.provider='razorpay' and new.metadata->>'checkout'='v2' then
   perform 1 from public.orders where id=new.order_id and payment_status='pending'
    and created_at>clock_timestamp()-interval '2 minutes' and restaurant_id=new.restaurant_id
    and grand_total*100=new.amount and payment_method<>'counter' for update;
   if not found then raise exception 'Checkout is no longer available'; end if;
 end if;
 return new;
end $$;
revoke all on function tt_private.guard_intent() from public,anon,authenticated;
-- Enable Supabase Cron and pg_net, then configure the matching Vault secret.
-- No outbound requests until the operator has provisioned the secret.
do $install$
begin
 if to_regnamespace('cron') is not null and to_regnamespace('net') is not null then
   perform cron.schedule('tabletalk-confirm-online','* * * * *',$job$
      select net.http_post(
        url:='https://bookmyfood.vercel.app/api/razorpay/expire',
        headers:=jsonb_build_object('Authorization','Bearer '||decrypted_secret,'Content-Type','application/json'),
        body:='{}'::jsonb,timeout_milliseconds:=60000)
      from vault.decrypted_secrets where name='tabletalk_cron_secret' and length(decrypted_secret)>=32
      and exists(select from public.orders where tt_auto_check and payment_status='pending' and payment_method<>'counter'
        and tt_request is not null and created_at<=now()-interval '2 minutes');
   $job$);
 end if;
end $install$;
commit;
