set local lock_timeout='4s';
create table tt_private.console_roles(
 name text primary key check(length(trim(name)) between 1 and 50 and lower(name)<>'owner'),
 rights text[] not null check(rights <@ array['locations','plans','renew','features','billing','support','announce','audit','analytics']));
insert into tt_private.console_roles values
 ('Operations','{locations,renew,features,support,announce,analytics}'),
 ('Finance','{plans,renew,billing,analytics}'),('Support','{support}');
create table tt_private.console_users(uid uuid primary key references auth.users, role text references tt_private.console_roles not null);
create table tt_private.console_records(
 id uuid primary key default gen_random_uuid(), venue uuid references public.tt_access,
 kind text not null, body jsonb not null, actor uuid not null default auth.uid(), created timestamptz default now(),
 parent uuid references tt_private.console_records);
create index on tt_private.console_records(kind,created desc);
create index on tt_private.console_records(parent);
create table tt_private.retired_plans(name text primary key references public.tt_plans);
revoke all on tt_private.console_roles,tt_private.console_users,tt_private.console_records,tt_private.retired_plans from public,authenticated,anon;

-- Preserve the original RPC for existing clients. This private copy is called only
-- after checking operation-specific grants. Never grant it to an API role.
create function tt_private.console_core(op text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r uuid:=(payload->>'id')::uuid; parent uuid:=(payload->>'parent')::uuid;
 owner_user uuid; n integer; cap integer; duration integer; previous uuid;
begin
 if op='plan' then
   if exists(select from public.tt_access a where a.plan=trim(payload->>'name') and
     (select count(*) from public.tables t where t.restaurant_id=a.restaurant_id and t.is_active)>(payload->>'tables')::int)
   then raise exception 'Subscriber exceeds table limit'; end if;
   insert into public.tt_plans values(trim(payload->>'name'),(payload->>'price')::numeric,(payload->>'tables')::int,(payload->>'orders')::int)
   ;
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
revoke all on function tt_private.console_core(text,jsonb) from public,anon,authenticated;
create function public.tt_console(op text default 'list', payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 boss boolean:=tt_private.operator(); rights text[]; title text; result jsonb; base jsonb;
 v uuid:=nullif(payload->>'id','')::uuid; target uuid; rec uuid; prior jsonb;
 msg text:=nullif(trim(payload->>'message'),''); amount numeric(12,2); balance numeric; 
 tag text:=trim(payload->>'name'); p text:=payload->>'plan';
begin
 if boss then
   title:='Owner'; rights:='{locations,plans,renew,features,billing,support,announce,audit,analytics}';
 else
   select r.name,r.rights into title,rights from tt_private.console_users u join tt_private.console_roles r on r.name=u.role where u.uid=auth.uid();
 end if;
 if title is null or auth.uid() is null or cardinality(rights)=0 then raise exception 'Platform access required'; end if;
 result:=jsonb_build_object('role',title,'rights',rights,'owner',boss,'uid',auth.uid());
 if op='session' then return result; end if;
 if op is null or payload is null or jsonb_typeof(payload)<>'object' then raise exception 'Invalid request'; end if;
 if not boss and not coalesce(case
   when op='list' then true
   when op in ('create','owner','toggle') then 'locations'=any(rights)
   when op in ('plan','archive') then 'plans'=any(rights)
   when op in ('invoice','payment') then 'billing'=any(rights)
   when op in ('ticket','reply','note','status','delegate') then 'support'=any(rights)
   when op in ('renew','features','announce') then op=any(rights)
   else false end,false) then raise exception 'Permission denied'; end if;
 if length(payload::text)>12000 then raise exception 'Request too large'; end if;
 if op in ('owner','toggle','features','renew','invoice','ticket') then
   select to_jsonb(a)||jsonb_build_object('active',b.is_active) into strict prior
    from public.tt_access a join public.restaurants b on b.id=a.restaurant_id where a.restaurant_id=v for update;
 end if;
 if op in ('create','renew') then perform 1 from public.tt_plans where name=p for update; end if;
 if op in ('create','renew') and exists(select from tt_private.retired_plans where name=p) then raise exception 'Plan retired'; end if;
 if op in ('plan','archive') then
   perform 1 from public.tt_plans where name=tag for update;
   if op='plan' and exists(select from public.tt_plans where name=tag) then raise exception 'Use a new version name to preserve existing terms'; end if;
 end if;
 if op in ('plan','create','owner','toggle','features','renew') then
   if op='renew' then
     if coalesce((payload->>'grace')::int,0) not between 0 and 90 or (payload->>'days')::int<1 then raise exception 'Check subscription term'; end if;
     base:=tt_private.console_core(op,payload||jsonb_build_object('days',(payload->>'days')::int+coalesce((payload->>'grace')::int,0)));
   else
     base:=tt_private.console_core(op,payload);
   end if;
 elsif op='archive' then
   if (payload->>'archive')::boolean then insert into tt_private.retired_plans values(tag);
   else delete from tt_private.retired_plans where name=tag; end if;
 elsif op='role' then
   insert into tt_private.console_roles values(tag,array(select jsonb_array_elements_text(payload->'rights')))
   on conflict(name) do update set rights=excluded.rights;
 elsif op in ('assign','remove') then
   select id into strict target from auth.users where lower(email)=lower(trim(payload->>'email')) and email_confirmed_at is not null and deleted_at is null;
   if exists(select from tt_private.operators where user_id=target) then raise exception 'Protected operator'; end if;
   if op='remove' then delete from tt_private.console_users where uid=target;
   else insert into tt_private.console_users values(target,payload->>'role') on conflict(uid) do update set role=excluded.role; end if;
 elsif op in ('invoice','payment','ticket','reply','note','status','delegate','announce','settings') then
   if op in ('payment','reply','note','status','delegate') then
     rec:=(payload->>'parent')::uuid;
     select venue into strict v from tt_private.console_records where id=rec and kind=case when op='payment' then 'invoice' else 'ticket' end for update;
   end if;
   if op in ('invoice','payment') then
     amount:=(payload->>'amount')::numeric(12,2);
     if op='invoice' then
       if coalesce((payload->>'discount')::numeric,0) not between 0 and amount or coalesce((payload->>'tax')::numeric,0) not between 0 and 100 or payload->>'due' is null then raise exception 'Check invoice terms'; end if;
       payload:=payload||jsonb_build_object('subtotal',amount);
       amount:=round((amount-coalesce((payload->>'discount')::numeric,0))*(1+coalesce((payload->>'tax')::numeric,0)/100),2);
     end if;
     if amount is null or amount<=0 or amount='NaN'::numeric then raise exception 'Invalid amount'; end if;
     if op='payment' then
       select (body->>'amount')::numeric - coalesce((select sum((body->>'amount')::numeric) from tt_private.console_records where parent=rec and kind='payment'),0)
       into balance from tt_private.console_records where id=rec;
       if amount>balance then raise exception 'Payment exceeds amount due'; end if;
     else
       perform (payload->>'due')::date;
     end if;
     payload:=payload||jsonb_build_object('amount',amount);
   elsif op='delegate' then
     if not exists(select from auth.users a join tt_private.console_users u on u.uid=a.id join tt_private.console_roles ro on ro.name=u.role where lower(a.email)=lower(msg) and 'support'=any(ro.rights)) then raise exception 'Choose an active support employee'; end if;
   elsif op='status' then
     if not coalesce(msg in ('Open','In progress','Resolved'),false) then raise exception 'Invalid status'; end if;
   elsif op='announce' then
     payload:=payload||jsonb_build_object('publish',coalesce((payload->>'publish')::timestamptz,now()));
   end if;
   if msg is null then raise exception 'Description required'; end if;
   insert into tt_private.console_records(kind,venue,body,parent) values(op,v,payload,rec);
 elsif op<>'list' then raise exception 'Unknown action'; end if;
 if op<>'list' then
   insert into public.tt_audit(actor,action,entity,venue,record_id,detail)
   values(auth.uid(),op,'platform',v,coalesce(rec::text,target::text,v::text,tag),jsonb_build_object('before',prior,'change',payload));
 end if;
 base:=coalesce(base,tt_private.console_core('list','{}'));
 result:=result||jsonb_build_object('venues',coalesce(base->'venues','[]'),'plans',base->'plans',
 'archived',array(select name from tt_private.retired_plans),
 'history',case when 'audit'=any(rights) then (select jsonb_agg(h) from (select id,actor,entity,action,record_id,occurred_at,case when entity='platform' and not boss then null else detail end as detail from public.tt_audit order by id desc limit 100) h) else '[]'::jsonb end,
 'records',array(select to_jsonb(c) from tt_private.console_records c where
 (kind in ('invoice','payment') and 'billing'=any(rights)) or
 (kind in ('ticket','note','reply','status','delegate') and 'support'=any(rights)) or
 (kind='announce' and 'announce'=any(rights)) or (kind='settings' and boss) order by created desc));
 if 'support'=any(rights) then
   result:=result||jsonb_build_object('agents',array(select a.email from auth.users a join tt_private.console_users u on a.id=u.uid join tt_private.console_roles ro on u.role=ro.name where 'support'=any(ro.rights)));
 end if;
 if boss then
   result:=result||jsonb_build_object('roles',array(select to_jsonb(r) from tt_private.console_roles r order by name),
    'users',array(select jsonb_build_object('email',a.email,'role',u.role) from tt_private.console_users u join auth.users a on a.id=u.uid));
 end if;
 if 'analytics'=any(rights) then
   result:=result||jsonb_build_object('months',array(select jsonb_build_object('month',to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM'),'orders',count(*)) from public.orders where created_at>=now()-interval '1 year' group by to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM') order by to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM')));
 end if;
 return result;
end $$;
revoke all on function public.tt_console(text,jsonb) from public,anon;
grant execute on function public.tt_console(text,jsonb) to authenticated;
create function public.tt_inbox(r uuid, message text default null, ticket uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not tt_private.staff(r) then raise exception 'Staff required'; end if;
 if message is not null then
   if length(trim(message)) not between 1 and 2000 then raise exception 'Invalid message'; end if;
   if ticket is not null and not exists(select from tt_private.console_records where id=ticket and venue=r and kind='ticket') then raise exception 'Unknown ticket'; end if;
   insert into tt_private.console_records(kind,venue,parent,body) values(case when ticket is null then 'ticket' else 'reply' end,r,ticket,jsonb_build_object('message',message,'priority','Normal'));
 end if;
 return jsonb_build_object('contact',(select body->>'message' from tt_private.console_records where kind='settings' order by created desc limit 1),
 'items',array(select jsonb_build_object('id',id,'parent',parent,'kind',kind,'message',body->>'message','created',created)
 from tt_private.console_records where (venue=r and kind in ('ticket','reply','status')) or
 (kind='announce' and (venue is null or venue=r) and (body->>'publish')::timestamptz<=now()) order by created desc));
end $$;
revoke all on function public.tt_inbox(uuid,text,uuid) from public,anon;
grant execute on function public.tt_inbox(uuid,text,uuid) to authenticated;

alter table tt_private.console_users enable row level security;
alter table tt_private.console_roles enable row level security;
alter table tt_private.console_records enable row level security;
alter table tt_private.retired_plans enable row level security;
