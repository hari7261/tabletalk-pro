-- Preserve the dedicated owner identities in use before managed provisioning.
-- A later ownership transfer alone must never grant password control over an arbitrary login.
create table tt_private.original_owners (
 uid uuid primary key references auth.users(id) on delete cascade
);
revoke all on tt_private.original_owners from public,anon,authenticated;
alter table tt_private.original_owners enable row level security;
insert into tt_private.original_owners
 select distinct a.owner_id from public.tt_access a
 join public.restaurant_users m on m.restaurant_id=a.restaurant_id and m.user_id=a.owner_id
 where m.tt_verified and m.role='restaurant_admin'
 and not exists(select from tt_private.operators where user_id=a.owner_id)
 and not exists(select from tt_private.console_users where uid=a.owner_id);

create function public.tt_owner_target(location_id uuid, expected_uid uuid, expected_count integer)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not tt_private.operator() or expected_uid is null or auth.uid()=expected_uid then
  raise exception 'Platform owner required';
 end if;
 if not exists (
   select from public.tt_access a
   join public.restaurant_users m on m.restaurant_id=a.restaurant_id and m.user_id=a.owner_id
   join auth.users u on u.id=a.owner_id
   where a.restaurant_id=location_id and a.owner_id=expected_uid and m.tt_verified
   and m.role='restaurant_admin' and u.deleted_at is null and u.email_confirmed_at is not null
   and (exists(select from tt_private.original_owners o where o.uid=u.id)
        or to_jsonb(u)->'raw_app_meta_data'->>'tabletalk_managed'='true')
   and not exists(select from tt_private.operators where user_id=u.id)
   and not exists(select from tt_private.console_users where uid=u.id)
   and expected_count=(select count(*) from public.tt_access where owner_id=u.id)
 ) then raise exception 'Use owner recovery or refresh the ownership details'; end if;
 insert into public.tt_audit(actor,action,entity,venue,record_id)
 values(auth.uid(),'password_change_requested','restaurant_owner',location_id,expected_uid::text);
 return expected_uid;
end $$;
revoke all on function public.tt_owner_target(uuid,uuid,integer) from public,anon;
grant execute on function public.tt_owner_target(uuid,uuid,integer) to authenticated;
