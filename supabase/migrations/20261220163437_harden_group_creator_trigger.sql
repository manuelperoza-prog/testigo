-- Testigo — 0002_harden_group_creator_trigger.sql
-- Mueve add_group_creator_as_owner() al esquema `private` (no expuesto por Data API)
-- y revoca EXECUTE a anon/authenticated/public.

drop trigger if exists trg_add_group_creator_as_owner on public.groups;
drop function if exists public.add_group_creator_as_owner();

create or replace function private.add_group_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or new.created_by <> (select auth.uid()) then
    raise exception 'UNAUTHORIZED_GROUP_CREATOR';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

revoke all on function private.add_group_creator_as_owner() from public, anon, authenticated;

create trigger trg_add_group_creator_as_owner
after insert on public.groups
for each row execute function private.add_group_creator_as_owner();
