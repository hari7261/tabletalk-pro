-- Enforce online-only UPI payments as the default for existing and new restaurants.
alter table public.tt_access alter column online set default true;
alter table public.tt_access alter column counter set default false;

update public.tt_access
set online = true,
    counter = false
where online is false or counter is true;

create or replace function public.tt_channels(r uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'online', tt_private.enabled(r, 'ordering') and tt_private.enabled(r, 'online'),
    'counter', false
  )
$$;

notify pgrst, 'reload schema';
