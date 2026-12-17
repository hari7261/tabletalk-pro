set local lock_timeout='4s';
create index if not exists tt_access_parent on public.tt_access(parent_id);
create index if not exists tt_access_owner on public.tt_access(owner_id);
create index if not exists tt_audit_venue_recent on public.tt_audit(venue,id desc);
create index if not exists tt_billing_venue on tt_private.console_records(venue,kind,created desc);
create index if not exists tt_order_month on public.orders(created_at);
create index if not exists tt_memberships_by_user on public.restaurant_users(user_id,restaurant_id) where tt_verified;

-- Suspend descendants without rewriting their independent flags or contracts.
create or replace function tt_private.enabled(r uuid,feature text default '') returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.tt_access a join public.restaurants v on v.id=a.restaurant_id
 where v.id=r and v.is_active and (a.expires_at is null or a.expires_at>now())
 and (a.parent_id is null or exists(select from public.restaurants parent where parent.id=a.parent_id and parent.is_active))
 and case feature when 'ordering' then a.ordering when 'kitchen' then a.kitchen
 when 'feedback' then a.feedback when 'online' then a.online when 'counter' then a.counter else feature='' end)
$$;
create or replace function tt_private.staff(r uuid,station boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select tt_private.enabled(r) and exists(
 select from public.restaurant_users m where m.restaurant_id=r and m.user_id=auth.uid() and m.tt_verified
 and (m.role in ('restaurant_admin','manager') or (station and m.role='kitchen_staff' and tt_private.enabled(r,'kitchen'))))
$$;

-- Reuse the validated write handlers. A transaction-local switch avoids generating
-- their legacy all-modules response when a scoped page is requested.
do $patch$
declare src text; marker text;
begin
 src:=pg_get_functiondef('tt_private.console_core(text,jsonb)'::regprocedure);
 marker:='return jsonb_build_object(''plans'',';
 if position(marker in src)=0 then raise exception 'Unexpected console_core revision'; end if;
 execute replace(src,marker,'if current_setting(''tt.scoped'',true)=''yes'' then return ''{}''::jsonb; end if; '||marker);
 src:=pg_get_functiondef('public.tt_console(text,jsonb)'::regprocedure);
 marker:='base:=coalesce(base,tt_private.console_core(''list'',''{}''));';
 if position(marker in src)=0 then raise exception 'Unexpected tt_console revision'; end if;
 execute replace(src,marker,'if current_setting(''tt.scoped'',true)=''yes'' then return result; end if; '||marker);
end $patch$;

create function public.tt_workspace(section text, location_id uuid default null, page_no integer default 0,
 search_text text default '', status_filter text default '', command text default 'list', fields jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me jsonb:=public.tt_console('session'); rights jsonb:=me->'rights'; boss boolean:=(me->>'owner')::boolean;
 output jsonb; skip_rows integer:=least(greatest(page_no,0),100000)*25;
 period_start timestamptz:=date_trunc('month',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
 previous_scope text:=current_setting('tt.scoped',true);
begin
 if not coalesce(case section
  when 'overview' then true when 'profile' then true when 'restaurants' then true
  when 'new' then rights?'locations' when 'settings' then boss when 'plans' then rights?'plans'
  when 'billing' then rights?'billing' when 'audit-logs' then rights?'audit' else false end,false)
 then raise exception 'Access denied'; end if;
 if location_id is not null and section<>'restaurants' then raise exception 'Unexpected location'; end if;
 if command<>'list' then
   if not coalesce(case section when 'restaurants' then command in ('owner','toggle','renew','features') and location_id=(fields->>'id')::uuid
    when 'new' then command='create' when 'plans' then command in ('archive','plan')
    when 'billing' then command in ('invoice','payment') when 'settings' then command='settings' else false end,false)
   then raise exception 'Invalid action for page'; end if;
   perform set_config('tt.scoped','yes',true);
   perform public.tt_console(command,fields);
   perform set_config('tt.scoped',coalesce(previous_scope,''),true);
 end if;
 output:=me||'{"venues":[],"records":[],"history":[],"months":[],"plans":[],"archived":[]}'::jsonb;
 if section in ('new','plans') or (location_id is not null and rights?'renew') then
  output:=output||jsonb_build_object('plans',array(select to_jsonb(p) from public.tt_plans p order by name),
     'archived',array(select name from tt_private.retired_plans));
 end if;
 if section in ('new','billing') then
  output:=output||jsonb_build_object('venues',array(select jsonb_build_object('restaurant_id',a.restaurant_id,
    'name',v.name,'slug',v.slug,'parent_id',a.parent_id) from public.tt_access a join public.restaurants v on v.id=a.restaurant_id
    where section='billing' or a.parent_id is null order by v.name));
 end if;
 if section in ('restaurants','overview') then
  with locations as (
    select a.*,v.name,v.slug,v.is_active as active,coalesce(parent.is_active,false)=false and a.parent_id is not null as parent_blocked,
    case when rights?'locations' then u.email end as owner,
    case when not v.is_active or parent.is_active=false then 'Suspended' when a.expires_at<=now() then 'Expired' when a.trial then 'Trial' else 'Active' end as state
    from public.tt_access a join public.restaurants v on v.id=a.restaurant_id left join public.restaurants parent on parent.id=a.parent_id
    left join auth.users u on u.id=a.owner_id and rights?'locations'
    where section='overview' or (location_id is not null and (a.restaurant_id=location_id or a.parent_id=location_id))
      or (location_id is null and (a.parent_id is null or search_text<>'' or status_filter<>''))
  ), filtered as (
    select * from locations l where (status_filter='' or l.state=status_filter)
    and (search_text='' or strpos(lower(concat_ws(' ',l.name,l.slug,l.plan,l.owner)),lower(left(search_text,150)))>0)
  ), portion as (
    select * from filtered order by name,restaurant_id limit case when location_id is null and section='restaurants' then 25 end
    offset case when location_id is null and section='restaurants' then skip_rows else 0 end
  )
  select output||jsonb_build_object('total',(select count(*) from filtered),'venues',array(
    select (to_jsonb(l)-'owner_id')||jsonb_build_object(
     'owner_id',case when boss and l.restaurant_id=location_id then l.owner_id end,
     'owner_locations',case when boss and l.restaurant_id=location_id then array(select b.name from public.tt_access x join public.restaurants b on x.restaurant_id=b.id where x.owner_id=l.owner_id order by b.name) end,
     'usage',(select count(*) from public.orders o where o.restaurant_id=l.restaurant_id and o.created_at>=period_start),
     'tables',case when l.restaurant_id=location_id then (select count(*) from public.tables t where t.restaurant_id=l.restaurant_id and t.is_active) end)
    from portion l order by l.name,l.restaurant_id)) into output;
 end if;
 if section='overview' then
  if rights?'billing' then
    output:=output||jsonb_build_object('paid',coalesce((select sum((body->>'amount')::numeric) from tt_private.console_records where kind='payment'),0));
  end if;
  if rights?'analytics' then
   output:=output||jsonb_build_object('months',array(select jsonb_build_object('month',to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM'),'orders',count(*))
    from public.orders where created_at>=period_start-interval '11 months' group by to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM') order by to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM')));
  end if;
 end if;
 if section='billing' or (location_id is not null and rights?'billing') then
   with bills as (select id from tt_private.console_records where kind='invoice' and (location_id is null or venue=location_id)
     order by created desc,id limit 25 offset skip_rows)
   select output||jsonb_build_object('records',array(select to_jsonb(c) from tt_private.console_records c
      where c.id in (select id from bills) or (c.kind='payment' and c.parent in(select id from bills)) order by created desc,c.id),
      'billCount',(select count(*) from tt_private.console_records where kind='invoice' and (location_id is null or venue=location_id))) into output;
 end if;
 if section='audit-logs' or (location_id is not null and rights?'audit') then
   output:=output||jsonb_build_object('history',array(select case when boss then to_jsonb(h) else to_jsonb(h)-'detail' end from public.tt_audit h
    where location_id is null or h.venue=location_id order by id desc limit 26 offset skip_rows));
 end if;
 if section='settings' then
   output:=output||jsonb_build_object('records',array(select to_jsonb(c) from tt_private.console_records c where kind='settings' order by created desc limit 1));
 end if;
 return output;
end $$;
revoke all on function public.tt_workspace(text,uuid,integer,text,text,text,jsonb) from public,anon;
grant execute on function public.tt_workspace(text,uuid,integer,text,text,text,jsonb) to authenticated;
notify pgrst,'reload schema';
