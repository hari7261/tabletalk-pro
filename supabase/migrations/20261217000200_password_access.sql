-- Password sign-in has no automatic privilege claim. Only privileged provisioning
-- can activate the pending invitation for the pre-approved Auth UUID.
create or replace function public.tt_permissions(r uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'platform',tt_private.operator(),
   'admin',tt_private.staff(r),
   'kitchen',tt_private.staff(r,true) and tt_private.enabled(r,'kitchen'),
   'feedback',tt_private.staff(r) and tt_private.enabled(r,'feedback'),
   'venues',(select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name)
             from public.restaurants where tt_private.staff(id,true))
 )
$$;
revoke all on function public.tt_permissions(uuid) from public,anon;
grant execute on function public.tt_permissions(uuid) to authenticated;

create function tt_private.assign_reserved_owner(approved uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare target uuid;
begin
  if exists(select from tt_private.operators) then
    raise exception 'An operator already exists';
  end if;
  delete from tt_private.first_owner i using auth.users u
    where u.id=approved and lower(u.email)=i.email
      and u.email_confirmed_at is not null and u.deleted_at is null
      and i.expires_at>now()
    returning i.restaurant_id into target;
  if not found then raise exception 'No matching verified reservation'; end if;
  update public.tt_access set owner_id=approved
    where restaurant_id=target and owner_id is null;
  if not found then raise exception 'Location already assigned'; end if;
  insert into tt_private.operators(user_id) values(approved);
  insert into public.restaurant_users(restaurant_id,user_id,role,tt_verified)
    values(target,approved,'restaurant_admin',true)
    on conflict(restaurant_id,user_id) do update set role='restaurant_admin',tt_verified=true;
  insert into public.tt_audit(actor,action,entity,venue,record_id)
    values(null,'ASSIGN','first_owner',target,approved::text);
end $$;
revoke all on function tt_private.assign_reserved_owner(uuid) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
