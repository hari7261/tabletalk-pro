-- Run once after the two-minute checkout migration. No payment credentials in cron.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table tt_private.checkout_dispatch (
  ticket uuid primary key default gen_random_uuid(),
  issued_at timestamptz not null default clock_timestamp(),
  request_id bigint
);
alter table tt_private.checkout_dispatch enable row level security;
revoke all on tt_private.checkout_dispatch from public,anon,authenticated,service_role;

create function public.tt_consume_dispatch(candidate uuid)
returns boolean language sql security definer set search_path = '' as $$
  with valid as (
    delete from tt_private.checkout_dispatch
    where ticket = candidate and issued_at > clock_timestamp()-interval '75 seconds'
    returning 1
  ) select exists(select from valid)
$$;
revoke all on function public.tt_consume_dispatch(uuid) from public,anon,authenticated;
grant execute on function public.tt_consume_dispatch(uuid) to service_role;

create function tt_private.dispatch_checkout()
returns bigint language plpgsql security invoker set search_path = '' as $$
declare token uuid; request bigint;
begin
  delete from tt_private.checkout_dispatch where issued_at <= clock_timestamp()-interval '75 seconds';
  if not exists(select from public.orders where tt_auto_check and payment_status='pending'
      and payment_method <> 'counter' and tt_request is not null
      and created_at <= now()-interval '2 minutes') then return null; end if;
  insert into tt_private.checkout_dispatch default values returning ticket into token;
  select net.http_post(url:='https://bookmyfood.vercel.app/api/razorpay/expire',
    headers:=jsonb_build_object('Content-Type','application/json','X-TableTalk-Dispatch',token::text),
    body:='{}'::jsonb,timeout_milliseconds:=60000) into request;
  update tt_private.checkout_dispatch set request_id=request where ticket=token;
  return request;
end $$;
revoke all on function tt_private.dispatch_checkout() from public,anon,authenticated,service_role;
select cron.schedule('tabletalk-confirm-online','* * * * *','select tt_private.dispatch_checkout()');
