-- Private delivery state. Clients only see their own event history through authenticated RPC.
create table tt_private.alert_devices (
  device uuid primary key, owner uuid not null references auth.users(id) on delete cascade,
  registration text not null unique, touched timestamptz not null default now()
);
create index alert_devices_owner on tt_private.alert_devices(owner);
create table tt_private.alert_events (
  revision bigint generated always as identity primary key, owner uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  event text not null, added timestamptz not null default now()
);
create index alert_events_owner on tt_private.alert_events(owner,revision desc);
create table tt_private.alert_delivery (
  revision bigint references tt_private.alert_events(revision) on delete cascade,
  device uuid references tt_private.alert_devices(device) on delete cascade,
  tries int not null default 0, due timestamptz not null default now(),primary key(revision,device)
);
create table tt_private.alert_tickets (ticket uuid primary key default gen_random_uuid(),issued timestamptz default now());
alter table tt_private.alert_devices enable row level security;
alter table tt_private.alert_events enable row level security;
alter table tt_private.alert_delivery enable row level security;
alter table tt_private.alert_tickets enable row level security;
revoke all on tt_private.alert_devices,tt_private.alert_events,tt_private.alert_delivery,tt_private.alert_tickets from public,anon,authenticated,service_role;
create function public.tt_register_push(device uuid, registration text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null or device is null or registration is null or length(registration) not between 40 and 4096 then raise exception 'Invalid registration'; end if;
  update tt_private.alert_devices d set touched=now() where d.device=$1 and d.registration=$2 and d.owner=u;
  if found then return jsonb_build_object('owner',u); end if;
  delete from tt_private.alert_devices d where d.device=$1 or d.registration=$2;
  insert into tt_private.alert_devices(device,owner,registration) values ($1,u,$2);
  delete from tt_private.alert_devices d where d.owner=u and d.device in
    (select t.device from tt_private.alert_devices t where t.owner=u order by t.touched desc offset 12);
  return jsonb_build_object('owner',u);
end $$;
create function public.tt_alert_history() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('items',coalesce(jsonb_agg(x order by revision desc),'[]'::jsonb))
  from (select revision,order_id,event,added,added>now()-interval '5 minutes' as recent
  from tt_private.alert_events where owner=auth.uid() order by revision desc limit 25) x
$$;
revoke all on function public.tt_register_push(uuid,text),public.tt_alert_history() from public,anon;
grant execute on function public.tt_register_push(uuid,text),public.tt_alert_history() to authenticated;

create function tt_private.queue_order_alert() returns trigger language plpgsql security definer set search_path='' as $$
declare ev text; seq bigint;
begin
  if new.customer_id is null then return new; end if;
  if tg_op='INSERT' or old.payment_status is distinct from new.payment_status then
    if new.payment_status::text in ('paid','failed','refunded') then ev:=new.payment_status::text; end if;
  elsif new.payment_status::text='paid' and new.kitchen_stage is distinct from old.kitchen_stage
    and new.kitchen_stage::text in ('received','preparing','ready','served','cancelled') then ev:=new.kitchen_stage::text;
  end if;
  if ev is null then return new; end if;
  insert into tt_private.alert_events(owner,order_id,event) values(new.customer_id,new.id,ev) returning revision into seq;
  delete from tt_private.alert_delivery d using tt_private.alert_events e where d.revision=e.revision and e.order_id=new.id;
  insert into tt_private.alert_delivery(revision,device)
    select seq,device from tt_private.alert_devices where owner=new.customer_id and touched>now()-interval '60 days';
  return new;
exception when others then
  raise warning 'Order alert enqueue failed (%)',SQLSTATE;
  return new;
end $$;
revoke all on function tt_private.queue_order_alert() from public,anon,authenticated;
create index alert_order_ref on tt_private.alert_events(order_id);
create trigger tt_queue_order_alert after insert or update of payment_status,kitchen_stage on public.orders
for each row execute function tt_private.queue_order_alert();

create function public.tt_claim_alerts(candidate uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare items jsonb;
begin
  delete from tt_private.alert_tickets where ticket=candidate and issued>now()-interval '60 seconds';
  if not found then raise exception 'Invalid dispatch'; end if;
  with batch as (select d.revision,d.device from tt_private.alert_delivery d
    join tt_private.alert_events e using(revision) where d.due<=now() and d.tries<5 and e.added>now()-interval '15 minutes'
    order by d.revision limit 40 for update of d skip locked),
  claimed as (update tt_private.alert_delivery d set tries=d.tries+1,due=now()+interval '60 seconds'*(1+d.tries)
    from batch b where d.revision=b.revision and d.device=b.device returning d.device,d.revision)
  select jsonb_agg(jsonb_build_object('registration',v.registration,'device',c.device,'recipient',e.owner,
    'revision',e.revision::text,'order_id',e.order_id,'event',e.event))
    into items from claimed c join tt_private.alert_events e using(revision)
    join tt_private.alert_devices v on v.device=c.device and v.owner=e.owner;
  return coalesce(items,'[]'::jsonb);
end $$;
create function public.tt_finish_alerts(sent jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
  delete from tt_private.alert_devices v using jsonb_to_recordset(sent) as x(device uuid,invalid text)
    where v.device=x.device and v.registration=x.invalid;
  delete from tt_private.alert_delivery d using jsonb_to_recordset(sent) as x(device uuid,revision bigint)
    where d.device=x.device and d.revision=x.revision;
end $$;
revoke all on function public.tt_claim_alerts(uuid),public.tt_finish_alerts(jsonb) from public,anon,authenticated;
grant execute on function public.tt_claim_alerts(uuid),public.tt_finish_alerts(jsonb) to service_role;

create function tt_private.alert_tick() returns void language plpgsql set search_path='' as $$
declare t uuid;
begin
  delete from tt_private.alert_tickets where issued < now()-interval '60 seconds';
  if exists(select from tt_private.alert_delivery d join tt_private.alert_events e using(revision)
    where due<=now() and tries<5 and added>now()-interval '15 minutes') then
    insert into tt_private.alert_tickets default values returning ticket into t;
    perform net.http_post(url:='https://tonjcillqwiuqmwtssad.supabase.co/functions/v1/tabletalk-alerts',
      headers:=jsonb_build_object('Content-Type','application/json','X-Dispatch',t::text),body:='{}'::jsonb,timeout_milliseconds:=45000);
  end if;
end $$;
create function tt_private.early_payment_check() returns void language plpgsql set search_path='' as $$
declare t uuid; req bigint;
begin
  if not exists(select from public.orders where tt_auto_check and payment_status='pending'
    and payment_method <> 'counter' and tt_request is not null
    and created_at between now()-interval '2 minutes' and now()-interval '10 seconds'
    and (tt_checked_at is null or tt_checked_at<now()-interval '12 seconds')) then return; end if;
  insert into tt_private.checkout_dispatch default values returning ticket into t;
  select net.http_post(url:='https://bookmyfood.vercel.app/api/razorpay/expire',
    headers:=jsonb_build_object('Content-Type','application/json','X-TableTalk-Dispatch',t::text),
    body:='{}'::jsonb,timeout_milliseconds:=60000) into req;
  update tt_private.checkout_dispatch set request_id=req where ticket=t;
end $$;
revoke all on function tt_private.alert_tick(),tt_private.early_payment_check() from public,anon,authenticated,service_role;
select cron.schedule('tabletalk-early-check','15 seconds','select tt_private.early_payment_check()');
select cron.schedule('tabletalk-alert-cleanup','45 3 * * *',$job$
delete from tt_private.alert_events where added<now()-interval '30 days';
delete from tt_private.alert_devices where touched<now()-interval '60 days';
delete from tt_private.alert_delivery where tries>=5 or revision in (select revision from tt_private.alert_events where added<now()-interval '15 minutes');
$job$);

