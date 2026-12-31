-- Prism LMS — Member management migration (idempotent, run once live)
-- Admin/owner member list, role change, removal, pending invitations + revoke.
-- Existing RLS let an admin UPDATE a membership to any non-owner role, which
-- meant the OWNER could be demoted (old role 'owner' -> new role 'student'
-- passed the WITH CHECK), an admin could remove/demote themselves as the
-- last admin, and invite_org_member() could demote the owner on re-invite.
-- This migration adds SECURITY DEFINER RPCs with explicit guards, a trigger
-- that enforces the same rules on direct table writes, and tightens the
-- memberships UPDATE policy so owner rows are not updatable via the API.
-- Fresh installs get all of this from schema.sql (section 8.10).

-- ---------------------------------------------------------------------------
-- Guard trigger: owner protection + last-admin protection on ANY write path
-- (direct PostgREST table update/delete, invite upsert, or the RPCs below).
-- auth.uid() is null for SQL Editor / service contexts, which stay allowed.
-- ---------------------------------------------------------------------------
create or replace function public.guard_membership_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_count integer;
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.organization_id <> old.organization_id or new.user_id <> old.user_id then
      raise exception 'membership identity is immutable' using errcode = '42501';
    end if;
    if old.role = 'owner' and new.role <> 'owner' then
      raise exception 'the organization owner cannot be demoted' using errcode = '42501';
    end if;
    if new.role = 'owner' and old.role <> 'owner' then
      raise exception 'owner role cannot be assigned here' using errcode = '42501';
    end if;
    if (new.role <> old.role or new.status <> old.status)
       and not public.is_org_admin(old.organization_id) then
      raise exception 'only organization owners or admins can change members' using errcode = '42501';
    end if;
    if old.user_id = auth.uid()
       and old.role in ('owner', 'admin')
       and new.role not in ('owner', 'admin') then
      select count(*) into v_admin_count
      from public.memberships
      where organization_id = old.organization_id
        and status = 'active'
        and role in ('owner', 'admin');
      if v_admin_count <= 1 then
        raise exception 'you cannot demote yourself as the last admin' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  -- DELETE
  if old.role = 'owner' then
    raise exception 'the organization owner cannot be removed' using errcode = '42501';
  end if;
  if not public.is_org_admin(old.organization_id) then
    raise exception 'only organization owners or admins can remove members' using errcode = '42501';
  end if;
  if old.user_id = auth.uid() then
    select count(*) into v_admin_count
    from public.memberships
    where organization_id = old.organization_id
      and status = 'active'
      and role in ('owner', 'admin');
    if v_admin_count <= 1 then
      raise exception 'you cannot remove yourself as the last admin' using errcode = '42501';
    end if;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_memberships_guard_change on public.memberships;
create trigger trg_memberships_guard_change
  before update or delete on public.memberships
  for each row execute function public.guard_membership_change();

-- Tighten direct-API updates: owner rows are not updatable at all.
drop policy if exists memberships_update_admin on public.memberships;
create policy memberships_update_admin on public.memberships
  for update using (public.is_org_admin(organization_id) and role <> 'owner')
  with check (public.is_org_admin(organization_id) and role <> 'owner');

-- ---------------------------------------------------------------------------
-- invite_org_member: never demote the owner (or error) on re-invite.
-- Same signature/behaviour as schema.sql 8.2 otherwise.
-- ---------------------------------------------------------------------------
create or replace function public.invite_org_member(
  p_org_id uuid,
  p_email text,
  p_role text default 'student',
  p_container_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_existing_user uuid;
  v_existing_role text;
  v_inv_id uuid;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can invite members';
  end if;
  if p_role not in ('admin', 'teacher', 'student', 'parent') then
    raise exception 'invalid role';
  end if;
  if p_container_id is not null and not exists (
    select 1 from public.containers c where c.id = p_container_id and c.organization_id = p_org_id
  ) then
    raise exception 'container does not belong to this organization';
  end if;

  select id into v_existing_user from auth.users where lower(email) = v_email limit 1;

  if v_existing_user is not null then
    select role into v_existing_role
    from public.memberships
    where organization_id = p_org_id and user_id = v_existing_user;

    if v_existing_role = 'owner' then
      return jsonb_build_object('status', 'already_member', 'email', v_email, 'role', 'owner', 'user_id', v_existing_user);
    end if;

    insert into public.memberships (organization_id, user_id, role, status)
    values (p_org_id, v_existing_user, p_role, 'active')
    on conflict (organization_id, user_id) do update set role = excluded.role, status = 'active';

    if p_container_id is not null then
      insert into public.enrollments (organization_id, container_id, user_id, status)
      values (p_org_id, p_container_id, v_existing_user, 'active')
      on conflict (container_id, user_id) do nothing;
    end if;

    return jsonb_build_object('status', 'added', 'email', v_email, 'role', p_role, 'user_id', v_existing_user);
  end if;

  insert into public.organization_invitations (organization_id, email, role, invited_by)
  values (p_org_id, v_email, p_role, auth.uid())
  on conflict (organization_id, lower(email)) where accepted_at is null
  do update set role = excluded.role, updated_at = timezone('utc', now())
  returning id into v_inv_id;

  return jsonb_build_object('status', 'invited', 'email', v_email, 'role', p_role, 'invitation_id', v_inv_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Member management RPCs (owner/admin only)
-- ---------------------------------------------------------------------------
create or replace function public.list_org_members(p_org_id uuid)
returns table (
  membership_id uuid,
  user_id uuid,
  full_name text,
  email text,
  role text,
  status text,
  created_at timestamptz,
  is_self boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can list members' using errcode = '42501';
  end if;
  return query
  select
    m.id,
    m.user_id,
    coalesce(nullif(trim(pr.full_name), ''), split_part(coalesce(pr.email, u.email, ''), '@', 1)),
    coalesce(pr.email, u.email, ''),
    m.role,
    m.status,
    m.created_at,
    (m.user_id = auth.uid())
  from public.memberships m
  left join public.profiles pr on pr.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.organization_id = p_org_id
  order by
    case m.role when 'owner' then 0 when 'admin' then 1 when 'teacher' then 2 when 'parent' then 3 else 4 end,
    coalesce(pr.full_name, pr.email, u.email, '') asc;
end;
$$;

create or replace function public.list_org_invitations(p_org_id uuid)
returns table (
  invitation_id uuid,
  email text,
  role text,
  created_at timestamptz,
  invited_by_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can list invitations' using errcode = '42501';
  end if;
  return query
  select
    i.id,
    i.email,
    i.role,
    i.created_at,
    coalesce(nullif(trim(pr.full_name), ''), pr.email, '')
  from public.organization_invitations i
  left join public.profiles pr on pr.id = i.invited_by
  where i.organization_id = p_org_id
    and i.accepted_at is null
  order by i.created_at desc;
end;
$$;

create or replace function public.change_member_role(
  p_org_id uuid,
  p_membership_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.memberships;
  v_admin_count integer;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can change member roles' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'teacher', 'student') then
    raise exception 'invalid role: %', p_role using errcode = '22023';
  end if;

  select * into v_target
  from public.memberships
  where id = p_membership_id and organization_id = p_org_id;
  if not found then
    raise exception 'member not found in this organization' using errcode = '42501';
  end if;
  if v_target.role = 'owner' then
    raise exception 'the organization owner cannot be demoted' using errcode = '42501';
  end if;
  if v_target.user_id = auth.uid() and p_role <> 'admin' then
    select count(*) into v_admin_count
    from public.memberships
    where organization_id = p_org_id
      and status = 'active'
      and role in ('owner', 'admin');
    if v_admin_count <= 1 then
      raise exception 'you cannot demote yourself as the last admin' using errcode = '42501';
    end if;
  end if;

  update public.memberships
     set role = p_role
   where id = p_membership_id and organization_id = p_org_id
  returning * into v_target;

  return jsonb_build_object(
    'membership_id', v_target.id,
    'user_id', v_target.user_id,
    'role', v_target.role,
    'status', v_target.status
  );
end;
$$;

create or replace function public.remove_org_member(
  p_org_id uuid,
  p_membership_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.memberships;
  v_admin_count integer;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can remove members' using errcode = '42501';
  end if;

  select * into v_target
  from public.memberships
  where id = p_membership_id and organization_id = p_org_id;
  if not found then
    raise exception 'member not found in this organization' using errcode = '42501';
  end if;
  if v_target.role = 'owner' then
    raise exception 'the organization owner cannot be removed' using errcode = '42501';
  end if;
  if v_target.user_id = auth.uid() then
    select count(*) into v_admin_count
    from public.memberships
    where organization_id = p_org_id
      and status = 'active'
      and role in ('owner', 'admin');
    if v_admin_count <= 1 then
      raise exception 'you cannot remove yourself as the last admin' using errcode = '42501';
    end if;
  end if;

  delete from public.memberships
   where id = p_membership_id and organization_id = p_org_id;

  return jsonb_build_object(
    'membership_id', v_target.id,
    'user_id', v_target.user_id,
    'role', v_target.role,
    'removed', true
  );
end;
$$;

create or replace function public.revoke_org_invitation(
  p_org_id uuid,
  p_invitation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv public.organization_invitations;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can revoke invitations' using errcode = '42501';
  end if;

  delete from public.organization_invitations
   where id = p_invitation_id
     and organization_id = p_org_id
     and accepted_at is null
  returning * into v_inv;
  if not found then
    raise exception 'pending invitation not found in this organization' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'invitation_id', v_inv.id,
    'email', v_inv.email,
    'role', v_inv.role,
    'revoked', true
  );
end;
$$;

revoke all on function public.list_org_members(uuid) from public;
revoke all on function public.list_org_members(uuid) from anon;
grant execute on function public.list_org_members(uuid) to authenticated;

revoke all on function public.list_org_invitations(uuid) from public;
revoke all on function public.list_org_invitations(uuid) from anon;
grant execute on function public.list_org_invitations(uuid) to authenticated;

revoke all on function public.change_member_role(uuid, uuid, text) from public;
revoke all on function public.change_member_role(uuid, uuid, text) from anon;
grant execute on function public.change_member_role(uuid, uuid, text) to authenticated;

revoke all on function public.remove_org_member(uuid, uuid) from public;
revoke all on function public.remove_org_member(uuid, uuid) from anon;
grant execute on function public.remove_org_member(uuid, uuid) to authenticated;

revoke all on function public.revoke_org_invitation(uuid, uuid) from public;
revoke all on function public.revoke_org_invitation(uuid, uuid) from anon;
grant execute on function public.revoke_org_invitation(uuid, uuid) to authenticated;
