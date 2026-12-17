-- Apply once, atomically, after a verified restore point. Never replay the old initializer.
set local lock_timeout='4s';
create schema tt_private;
revoke all on schema tt_private from public;
grant usage on schema tt_private to anon,authenticated;
alter default privileges in schema tt_private revoke all on tables from public,anon,authenticated;
-- Local recovery snapshot, inaccessible to API roles. No Auth identities or other apps.
create schema tt_recovery;
revoke all on schema tt_recovery from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['restaurants','restaurant_settings','customer_profiles','restaurant_users','tables','table_sessions','categories','menu_items','menu_item_addons','coupons','orders','order_items','payments','reviews','payment_refunds','payment_webhook_events'] loop
  execute format('lock table public.%I in share row exclusive mode',t);
  execute format('create table tt_recovery.%I as table public.%I',t,t);
  execute format('revoke all on tt_recovery.%I from public,anon,authenticated',t);
 end loop;
end $$;
create table tt_private.operators(user_id uuid primary key references auth.users);
revoke all on tt_private.operators from public,anon,authenticated;
-- Some installations skipped the short-code migration. A generated field avoids
-- updating historical orders and keeps transition and timestamp triggers untouched.
alter table public.orders add column if not exists short_code text generated always as (left(id::text,8)) stored;
create index if not exists tt_order_code on public.orders(restaurant_id,short_code text_pattern_ops);
create table public.tt_plans(
 name text primary key check(length(trim(name)) between 1 and 60),
 monthly_inr numeric(12,2) not null check(monthly_inr>=0),
 table_limit int not null check(table_limit between 1 and 500),
 order_limit int not null check(order_limit>0)
);
insert into public.tt_plans values ('Existing',0,500,2147483647);
create table public.tt_access(
 restaurant_id uuid primary key references public.restaurants,
 parent_id uuid references public.restaurants,
 owner_id uuid references auth.users,
 plan text not null references public.tt_plans,
 trial boolean not null default false,
 expires_at timestamptz,
 ordering boolean not null default true,
 kitchen boolean not null default true,
 feedback boolean not null default true,
 online boolean not null default false,
 counter boolean not null default true,
 check(parent_id is distinct from restaurant_id),
 check(not trial or expires_at is not null)
);
insert into public.tt_access(restaurant_id,plan,online) select id,'Existing',true from public.restaurants;
create table public.tt_audit(
 id bigint generated always as identity primary key, occurred_at timestamptz default now(),
 actor uuid, action text not null, entity text not null, venue uuid, record_id text, detail jsonb
);
alter table public.orders add column tt_request jsonb, add column tt_tax_rate numeric;
-- Legacy memberships were publicly writable. Do not trust them until explicitly approved.
alter table public.restaurant_users add column tt_verified boolean not null default false;
create index tt_orders_venue_time on public.orders(restaurant_id,created_at desc);
create index tt_orders_customer on public.orders(customer_id,created_at desc);
create index tt_items_order on public.order_items(order_id);
create index tt_menu_venue on public.menu_items(restaurant_id);
create function tt_private.operator() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from tt_private.operators where user_id=auth.uid())
$$;
create function tt_private.enabled(r uuid, feature text default '') returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.tt_access a join public.restaurants v on v.id=a.restaurant_id
 where v.id=r and v.is_active and (a.expires_at is null or a.expires_at>now())
 and case feature when 'ordering' then a.ordering when 'kitchen' then a.kitchen
 when 'feedback' then a.feedback when 'online' then a.online when 'counter' then a.counter else feature='' end)
$$;
create function tt_private.staff(r uuid, station boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select tt_private.enabled(r) and (tt_private.operator() or exists(
 select from public.restaurant_users m where m.restaurant_id=r and m.user_id=auth.uid() and m.tt_verified
 and (m.role in ('restaurant_admin','manager') or (station and m.role='kitchen_staff' and tt_private.enabled(r,'kitchen')))))
$$;
create function tt_private.log_change() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
 insert into public.tt_audit(actor,action,entity,venue,record_id,detail)
 values(auth.uid(),tg_op,tg_table_name,case when tg_table_name='restaurants' then (j->>'id')::uuid else (j->>'restaurant_id')::uuid end,
 coalesce(j->>'id',j->>'name',j->>'restaurant_id'),jsonb_strip_nulls(jsonb_build_object(
 'stage',j->'kitchen_stage','payment',j->'payment_status','plan',j->'plan','active',j->'is_active','expiry',j->'expires_at',
 'role',j->'role','settings',case when tg_table_name in ('tt_access','tt_plans') then j end)));
 return null;
end $$;

do $$
declare t text; p text;
begin
 foreach t in array array['restaurants','restaurant_settings','customer_profiles','restaurant_users','tables','table_sessions','categories','menu_items','menu_item_addons','coupons','orders','order_items','payments','reviews','payment_refunds','payment_webhook_events','tt_access','tt_plans','tt_audit'] loop
   execute format('alter table public.%I enable row level security',t);
   for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
     if p not like 'Public % access' then raise exception 'Unexpected policy on %: %',t,p; end if;
     execute format('drop policy %I on public.%I',p,t);
   end loop;
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   if t not in ('tt_audit','payment_webhook_events') then
     execute format('create trigger tt_log after insert or update or delete on public.%I for each row execute function tt_private.log_change()',t);
   end if;
 end loop;
end $$;
grant select on public.restaurants,public.restaurant_settings,public.categories,public.menu_items,public.menu_item_addons,public.coupons to anon,authenticated;
create policy venues on public.restaurants for select using(tt_private.enabled(id));
create policy config on public.restaurant_settings for select using(tt_private.enabled(restaurant_id));
create policy categories_read on public.categories for select using(is_active and tt_private.enabled(restaurant_id));
create policy coupons_read on public.coupons for select using(active and tt_private.enabled(restaurant_id));
create policy menu_read on public.menu_items for select using(tt_private.enabled(restaurant_id));
create policy addons_read on public.menu_item_addons for select using(exists(select from public.menu_items i where i.id=menu_item_id));
grant insert,update,delete on public.menu_items,public.menu_item_addons to authenticated;
create policy manage_menu on public.menu_items for all to authenticated using(tt_private.staff(restaurant_id))
 with check(tt_private.staff(restaurant_id) and price>=0 and exists(select from public.categories c where c.id=category_id and c.restaurant_id=menu_items.restaurant_id));
create policy manage_options on public.menu_item_addons for all to authenticated using(exists(select from public.menu_items i where i.id=menu_item_id and tt_private.staff(i.restaurant_id)))
 with check(price>=0 and exists(select from public.menu_items i where i.id=menu_item_id and tt_private.staff(i.restaurant_id)));
grant select,insert(id,name,email,phone),update(id,name,email,phone,avatar_url) on public.customer_profiles to authenticated;
create policy own_profile on public.customer_profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
grant select on public.tables,public.orders,public.order_items,public.reviews to authenticated;
create policy staff_tables on public.tables for select to authenticated using(tt_private.staff(restaurant_id));
create policy scoped_orders on public.orders for select to authenticated using(customer_id=auth.uid() or tt_private.staff(restaurant_id,true));
grant update(kitchen_stage) on public.orders to authenticated;
create policy advance on public.orders for update to authenticated using(tt_private.staff(restaurant_id,true) and tt_private.enabled(restaurant_id,'kitchen') and (payment_method='counter' or payment_status='paid')) with check(kitchen_stage is not null);
create policy items on public.order_items for select to authenticated using(exists(select from public.orders o where o.id=order_id));
create policy feedback_read on public.reviews for select to authenticated using(customer_id=auth.uid() or (tt_private.staff(restaurant_id) and tt_private.enabled(restaurant_id,'feedback')));
grant insert on public.reviews to authenticated;
create policy feedback_submit on public.reviews for insert to authenticated with check(customer_id=auth.uid() and tt_private.enabled(restaurant_id,'feedback') and exists(select from public.orders o where o.id=order_id and o.restaurant_id=reviews.restaurant_id and o.customer_id=auth.uid() and o.kitchen_stage='served'));

create function public.tt_tables(r uuid, qr text default null) returns table(table_number text)
language sql stable security definer set search_path='' as $$
 select t.table_number from public.tables t where t.restaurant_id=r and t.is_active and tt_private.enabled(r)
 and (qr is null or t.token=qr) order by 1
$$;
-- Bootstrap only from a database-owner-issued invitation and verified email OTP.
create table tt_private.first_owner(
 singleton boolean primary key default true check(singleton),
 email text not null, restaurant_id uuid not null references public.restaurants,
 expires_at timestamptz not null default (now()+interval '7 days')
);
revoke all on tt_private.first_owner from public,anon,authenticated;
create function public.tt_permissions(r uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); target uuid; claims jsonb:=auth.jwt();
begin
 if u is not null and claims->'amr' @> '[{"method":"otp"}]'::jsonb
    and not exists(select from tt_private.operators) then
   delete from tt_private.first_owner i using auth.users a
   where a.id=u and a.email_confirmed_at is not null and a.deleted_at is null
     and lower(a.email)=i.email and lower(claims->>'email')=i.email
     and i.expires_at>now()
     and exists(select from public.tt_access v where v.restaurant_id=i.restaurant_id and v.owner_id is null)
   returning i.restaurant_id into target;
   if found then
     insert into tt_private.operators(user_id) values(u);
     update public.tt_access set owner_id=u where restaurant_id=target and owner_id is null;
     if not found then raise exception 'Owner already assigned'; end if;
     insert into public.restaurant_users(restaurant_id,user_id,role,tt_verified)
     values(target,u,'restaurant_admin',true)
     on conflict(restaurant_id,user_id) do update set role='restaurant_admin',tt_verified=true;
     insert into public.tt_audit(actor,action,entity,venue,record_id)
     values(u,'CLAIM','first_owner',target,u::text);
   end if;
 end if;
 return jsonb_build_object('platform',tt_private.operator(),'admin',tt_private.staff(r),
 'kitchen',tt_private.staff(r,true) and tt_private.enabled(r,'kitchen'),'feedback',tt_private.staff(r) and tt_private.enabled(r,'feedback'),
 'venues',(select jsonb_agg(jsonb_build_object('id',id,'name',name)) from public.restaurants where tt_private.staff(id,true)));
end $$;
create function public.tt_platform(op text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r uuid:=(payload->>'id')::uuid; parent uuid:=(payload->>'parent')::uuid;
 owner_user uuid; n integer; cap integer; duration integer; previous uuid;
begin
 if not tt_private.operator() then raise exception 'Platform access required'; end if;
 if op='plan' then
   if exists(select from public.tt_access a where a.plan=trim(payload->>'name') and
     (select count(*) from public.tables t where t.restaurant_id=a.restaurant_id and t.is_active)>(payload->>'tables')::int)
   then raise exception 'Subscriber exceeds table limit'; end if;
   insert into public.tt_plans values(trim(payload->>'name'),(payload->>'price')::numeric,(payload->>'tables')::int,(payload->>'orders')::int)
   on conflict(name) do update set monthly_inr=excluded.monthly_inr,table_limit=excluded.table_limit,order_limit=excluded.order_limit;
 elsif op in ('create','owner') then
   select id into strict owner_user from auth.users where lower(email)=lower(trim(payload->>'email')) and email_confirmed_at is not null and deleted_at is null;
   if op='create' then
     if not coalesce((payload->>'slug') ~ '^[a-z0-9][a-z0-9-]{1,62}$',false) or coalesce(length(trim(payload->>'name')),0) not between 1 and 100 then raise exception 'Check name and slug'; end if;
     if parent is not null and not exists(select from public.tt_access where restaurant_id=parent and parent_id is null) then raise exception 'Choose a root restaurant'; end if;
     select table_limit into strict cap from public.tt_plans where name=payload->>'plan';
     n:=(payload->>'tables')::int; duration:=(payload->>'days')::int;
     if n not between 1 and cap or duration not between 1 and 3660 or n is null or duration is null then raise exception 'Check table limit and term'; end if;
     insert into public.restaurants(name,slug,address) values(trim(payload->>'name'),payload->>'slug',payload->>'address') returning id into r;
     insert into public.restaurant_settings(restaurant_id) values(r);
     insert into public.tt_access(restaurant_id,parent_id,owner_id,plan,trial,expires_at)
     values(r,parent,owner_user,payload->>'plan',(payload->>'trial')::boolean,now()+make_interval(days=>duration));
     insert into public.tables(restaurant_id,table_number,token) select r,'T-'||case when i<10 then '0' else '' end||i::text,gen_random_uuid()::text from generate_series(1,n) i;
     insert into public.categories(id,restaurant_id,label,emoji) values(gen_random_uuid()::text,r,'Menu','🍽');
   else
     select owner_id into previous from public.tt_access where restaurant_id=r for update;
     if not found then raise exception 'Unknown branch'; end if;
     update public.restaurant_users set tt_verified=false where restaurant_id=r and user_id=previous;
     update public.tt_access set owner_id=owner_user where restaurant_id=r;
   end if;
   insert into public.restaurant_users(restaurant_id,user_id,role,tt_verified) values(r,owner_user,'restaurant_admin',true)
   on conflict(restaurant_id,user_id) do update set role='restaurant_admin',tt_verified=true;
 elsif op='renew' then
   duration:=(payload->>'days')::int;
   if duration is null or duration not between 1 and 3660 then raise exception 'Invalid renewal'; end if;
   select table_limit into strict cap from public.tt_plans where name=payload->>'plan';
   if (select count(*) from public.tables where restaurant_id=r and is_active)>cap then raise exception 'Plan too small'; end if;
   update public.tt_access set trial=false,plan=payload->>'plan',expires_at=greatest(now(),expires_at)+make_interval(days=>duration) where restaurant_id=r;
 elsif op='toggle' then
   update public.restaurants set is_active=(payload->>'active')::boolean where id=r;
 elsif op='features' then
   update public.tt_access set ordering=(payload->>'ordering')::boolean, kitchen=(payload->>'kitchen')::boolean,
     online=(payload->>'online')::boolean,counter=(payload->>'counter')::boolean,feedback=(payload->>'feedback')::boolean where restaurant_id=r;
 elsif op is distinct from 'list' then raise exception 'Unsupported action';
 end if;
 return jsonb_build_object('plans',(select jsonb_agg(p order by name) from public.tt_plans p),
 'venues',(select jsonb_agg(to_jsonb(a)||jsonb_build_object('name',v.name,'slug',v.slug,'active',v.is_active,'owner',u.email,
 'usage',(select count(*) from public.orders o where o.restaurant_id=v.id and o.created_at>=date_trunc('month',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'),
 'tables',(select count(*) from public.tables t where t.restaurant_id=v.id and t.is_active)) order by v.name)
 from public.tt_access a join public.restaurants v on a.restaurant_id=v.id left join auth.users u on u.id=a.owner_id),
 'history',(select jsonb_agg(h) from (select * from public.tt_audit order by id desc limit 60) h));
end $$;

create function public.tt_checkout(r uuid,seat text,lines jsonb,code text,method text,token uuid,expected numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); ord public.orders; tbl uuid; cfg public.restaurant_settings;
 item public.menu_items; line jsonb; opts text[]; extra numeric; qty int; subtotal numeric:=0;
 pct numeric:=0; discount numeric; tax numeric; total numeric; cap int; snapshots jsonb:='[]';
 request jsonb:=jsonb_build_array(seat,lines,code,method,expected);
begin
 if uid is null or token is null or method is null or method not in ('counter','upi','card','netbanking','wallet') then raise exception 'Sign in and select payment'; end if;
 select p.order_limit into strict cap from public.tt_access a join public.tt_plans p on a.plan=p.name where a.restaurant_id=r for update of a;
 select * into ord from public.orders where restaurant_id=r and client_order_token=token::text;
 if found then
   if ord.customer_id is distinct from uid or ord.tt_request is distinct from request then raise exception 'Checkout changed. Start again.'; end if;
   return jsonb_build_object('id',ord.id,'paid',ord.payment_status='paid','amount',ord.grand_total);
 end if;
 if not tt_private.enabled(r,'ordering') or not tt_private.enabled(r,case when method='counter' then 'counter' else 'online' end)
 then raise exception 'Ordering or payment disabled'; end if;
 if (select count(*) from public.orders where restaurant_id=r and created_at>=date_trunc('month',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')>=cap then raise exception 'Order limit reached'; end if;
 select * into strict cfg from public.restaurant_settings where restaurant_id=r and is_open and currency='INR' and tax_rate between 0 and 100;
 select id into strict tbl from public.tables where restaurant_id=r and table_number=seat and is_active;
 if lines is null or jsonb_array_length(lines) not between 1 and 100 then raise exception 'Invalid basket'; end if;
 for line in select value from jsonb_array_elements(lines) loop
   if not coalesce((line->>'qty') ~ '^[1-9][0-9]?$' and jsonb_typeof(line->'qty')='number',false) then raise exception 'Invalid quantity'; end if;
   qty:=(line->>'qty')::int;
   select * into strict item from public.menu_items where id=line->>'itemId' and restaurant_id=r and is_available and price>=0;
   opts:=array(select jsonb_array_elements_text(line->'options'));
   if cardinality(opts)>30 or cardinality(opts)<>(select count(distinct x) from unnest(opts) x) then raise exception 'Invalid options'; end if;
   select coalesce(sum(price),0) into extra from public.menu_item_addons where menu_item_id=item.id and name=any(opts) and price>=0
     having count(*)=cardinality(opts) and count(distinct name)=cardinality(opts);
   if extra is null then raise exception 'Menu options changed'; end if;
   subtotal:=subtotal+(item.price+extra)*qty;
   snapshots:=snapshots||jsonb_build_object('menu_item_id',item.id,'item_title',item.name,'unit_price',item.price,'quantity',qty,'options_price',extra,'selected_options',opts,'line_total',(item.price+extra)*qty);
 end loop;
 if subtotal<cfg.min_order_amount then raise exception 'Minimum order not met'; end if;
 if nullif(code,'') is not null then
   select discount_percent into strict pct from public.coupons where restaurant_id=r and upper(coupons.code)=upper(tt_checkout.code) and active and discount_percent between 0 and 1;
 end if;
 discount:=round(subtotal*pct); tax:=round((subtotal-discount)*cfg.tax_rate/100); total:=subtotal-discount+tax;
 if total<=0 or total is distinct from expected then raise exception 'Price changed. Refresh cart.'; end if;
 insert into public.customer_profiles(id,name,email)
 select id,coalesce(nullif(split_part(email,'@',1),''),'Diner'),coalesce(email,'') from auth.users where id=uid
 on conflict(id) do nothing;
 insert into public.orders(restaurant_id,table_id,table_number,customer_id,subtotal,tax,discount,grand_total,payment_method,payment_status,coupon_code,client_order_token,tt_request,tt_tax_rate)
 values(r,tbl,seat,uid,subtotal,tax,discount,total,method,'pending',code,token::text,request,cfg.tax_rate) returning * into ord;
 insert into public.order_items(order_id,menu_item_id,item_title,unit_price,quantity,options_price,selected_options,line_total)
 select ord.id,s.menu_item_id,s.item_title,s.unit_price,s.quantity,s.options_price,s.selected_options,s.line_total
 from jsonb_populate_recordset(null::public.order_items,snapshots) s;
 return jsonb_build_object('id',ord.id,'amount',total,'paid',false);
end $$;

create unique index tt_one_intent on public.payments(order_id) where metadata->>'checkout'='v2';
create function public.tt_capture(provider_order text,payment text,paise bigint,event_key text)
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
 update public.orders set payment_status='paid' where id=p.order_id and restaurant_id=p.restaurant_id and grand_total*100=paise and payment_status='pending';
 if not found then raise exception 'Order mismatch'; end if;
 update public.payments set status='paid',provider_payment_id=payment,captured_at=now(),signature_verified=true where id=p.id;
end $$;
revoke all on function public.tt_capture(text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.tt_capture(text,text,bigint,text) to service_role;
revoke all on function public.tt_checkout(uuid,text,jsonb,text,text,uuid,numeric),public.tt_permissions(uuid),public.tt_platform(text,jsonb),public.tt_tables(uuid,text) from public,anon,authenticated;
grant execute on function public.tt_checkout(uuid,text,jsonb,text,text,uuid,numeric),public.tt_permissions(uuid),public.tt_platform(text,jsonb) to authenticated;
grant execute on function public.tt_tables(uuid,text) to anon,authenticated;
create function public.tt_metrics(r uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if not tt_private.staff(r) then raise exception 'Access denied'; end if;
 return (with paid as (
 select (created_at at time zone 'Asia/Kolkata')::date as d,grand_total from public.orders
 where restaurant_id=r and payment_status='paid' and kitchen_stage<>'cancelled'
 and created_at>=((today-6)::timestamp at time zone 'Asia/Kolkata'))
 select jsonb_agg(jsonb_build_object('day',to_char(day,'Dy'),'orders',orders,'revenue',revenue) order by day)
 from (select today-i as day,count(d) as orders,coalesce(sum(grand_total),0) as revenue from generate_series(0,6) i left join paid on d=today-i group by i) s);
end $$;
revoke all on function public.tt_metrics(uuid) from public,anon;
grant execute on function public.tt_metrics(uuid) to authenticated;

create function public.tt_addons(item text,options jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.menu_items where id=item and tt_private.staff(restaurant_id) for update;
 if not found then raise exception 'Access denied'; end if;
 if jsonb_array_length(options)>30 or exists(select from jsonb_to_recordset(options) x(name text,price numeric)
 group by name having count(*)>1 or min(price)<0 or nullif(trim(name),'') is null) then raise exception 'Invalid or duplicate options';end if;
 delete from public.menu_item_addons where menu_item_id=item;
 insert into public.menu_item_addons(menu_item_id,name,price) select item,name,price from jsonb_to_recordset(options) x(name text,price numeric);
end $$;
revoke all on function public.tt_addons(text,jsonb) from public,anon;
grant execute on function public.tt_addons(text,jsonb) to authenticated;
revoke insert,update,delete on public.menu_item_addons from authenticated;
create function public.tt_channels(r uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('online',tt_private.enabled(r,'ordering') and tt_private.enabled(r,'online'),
 'counter',tt_private.enabled(r,'ordering') and tt_private.enabled(r,'counter'))
$$;
revoke all on function public.tt_channels(uuid) from public;
grant execute on function public.tt_channels(uuid) to anon,authenticated;
grant select on public.tt_access,public.restaurants,public.orders,public.payments to service_role;
grant insert on public.payments to service_role;
grant insert,select on public.payment_webhook_events to service_role;
notify pgrst,'reload schema';
