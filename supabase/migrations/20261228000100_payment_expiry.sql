-- Apply after the TableTalk foundation. Only trusted reconciliation code
-- may declare a gateway failure. Lock payments before orders, like tt_capture.
set local lock_timeout='4s';
alter table public.orders add column if not exists tt_checked_at timestamptz;
-- Existing orders remain available for manual confirmation without a historic batch sweep.
alter table public.orders add column tt_auto_check boolean;
alter table public.orders alter column tt_auto_check set default true;
grant update(tt_checked_at) on public.orders to service_role;
create index if not exists tt_unconfirmed on public.orders(tt_checked_at nulls first, created_at desc)
 where tt_auto_check and payment_status='pending' and payment_method <> 'counter' and tt_request is not null;

create or replace function public.tt_fail_online(target uuid, intent text, failed_id text, reason text)
returns text language plpgsql security definer set search_path='' as $$
declare p public.payments; o public.orders;
begin
 select * into p from public.payments where order_id=target and provider='razorpay' for update;
 select * into strict o from public.orders where id=target for update;
 if o.payment_status <> 'pending' then return o.payment_status::text; end if;
 if o.tt_request is null or o.payment_method is null or o.payment_method='counter'
    or p.provider_order_id is distinct from intent then return 'pending'; end if;
 if failed_id is null and (o.created_at is null or o.created_at > now()-interval '5 minutes')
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
    and created_at>clock_timestamp()-interval '5 minutes' and restaurant_id=new.restaurant_id
    and grand_total*100=new.amount and payment_method<>'counter' for update;
   if not found then raise exception 'Checkout is no longer available'; end if;
 end if;
 return new;
end $$;
revoke all on function tt_private.guard_intent() from public,anon,authenticated;
create trigger tt_valid_intent before insert on public.payments
for each row execute function tt_private.guard_intent();

-- A later authenticated capture must win over expiry, including a webhook race.
create or replace function public.tt_capture(provider_order text,payment text,paise bigint,event_key text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.payments;
begin
 select * into strict p from public.payments where provider='razorpay' and provider_order_id=provider_order for update;
 if p.amount is distinct from paise or p.currency<>'INR' or p.status in ('refunded','partially_refunded') or payment is null then raise exception 'Payment mismatch'; end if;
 if p.status='paid' and p.provider_payment_id is distinct from payment then raise exception 'Already settled'; end if;
 if event_key is not null then
 insert into public.payment_webhook_events(provider,event_id,event_type,provider_payment_id,payload,signature_verified,processed)
 values('razorpay',event_key,'payment.captured',payment,'{}',true,true) on conflict(event_id) do nothing;
 if not found then return; end if;
 end if;
 if p.status='paid' then return; end if;
 update public.orders set payment_status='paid' where id=p.order_id and restaurant_id=p.restaurant_id and grand_total*100=paise and payment_status in ('pending','failed');
 if not found then raise exception 'Order mismatch'; end if;
 update public.payments set status='paid',failure_code=null,failure_reason=null,provider_payment_id=payment,captured_at=now(),signature_verified=true where id=p.id;
end $$;
revoke all on function public.tt_capture(text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.tt_capture(text,text,bigint,text) to service_role;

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
        and tt_request is not null and created_at<=now()-interval '5 minutes');
   $job$);
 end if;
end $install$;
