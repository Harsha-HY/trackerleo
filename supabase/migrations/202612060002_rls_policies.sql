-- LeoAxis Smart Lead Generation — Row Level Security Policies
-- Migration 0002: Enable RLS and enforce strict workspace & user authorization

-- Helper membership checks (security definer avoids RLS recursion on workspace_members)
create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.is_workspace_admin(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin')
  );
$$;

-- Auto-create profile row when a new Supabase auth user registers
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.businesses enable row level security;
alter table public.searches enable row level security;
alter table public.outreach_activities enable row level security;
alter table public.followups enable row level security;
alter table public.activity_logs enable row level security;

-- 1. Profiles: users can only read and update their own profile
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Workspaces: accessible only to owner or authorized members
drop policy if exists "workspaces_select_member" on public.workspaces;
create policy "workspaces_select_member"
  on public.workspaces for select
  to authenticated
  using (owner_id = auth.uid() or public.is_workspace_member(id));

drop policy if exists "workspaces_insert_owner" on public.workspaces;
create policy "workspaces_insert_owner"
  on public.workspaces for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "workspaces_update_admin" on public.workspaces;
create policy "workspaces_update_admin"
  on public.workspaces for update
  to authenticated
  using (owner_id = auth.uid() or public.is_workspace_admin(id))
  with check (owner_id = auth.uid() or public.is_workspace_admin(id));

drop policy if exists "workspaces_delete_owner" on public.workspaces;
create policy "workspaces_delete_owner"
  on public.workspaces for delete
  to authenticated
  using (owner_id = auth.uid());

-- 3. Workspace Members
drop policy if exists "workspace_members_select_member" on public.workspace_members;
create policy "workspace_members_select_member"
  on public.workspace_members for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "workspace_members_insert_admin" on public.workspace_members;
create policy "workspace_members_insert_admin"
  on public.workspace_members for insert
  to authenticated
  with check (
    public.is_workspace_admin(workspace_id)
    or exists (
      select 1 from public.workspaces w
      where w.id = workspace_id and w.owner_id = auth.uid()
    )
  );

drop policy if exists "workspace_members_update_admin" on public.workspace_members;
create policy "workspace_members_update_admin"
  on public.workspace_members for update
  to authenticated
  using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

drop policy if exists "workspace_members_delete_admin" on public.workspace_members;
create policy "workspace_members_delete_admin"
  on public.workspace_members for delete
  to authenticated
  using (public.is_workspace_admin(workspace_id));

-- 4. Businesses: strictly scoped to authorized workspace members
drop policy if exists "businesses_select_member" on public.businesses;
create policy "businesses_select_member"
  on public.businesses for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "businesses_insert_member" on public.businesses;
create policy "businesses_insert_member"
  on public.businesses for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "businesses_update_member" on public.businesses;
create policy "businesses_update_member"
  on public.businesses for update
  to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "businesses_delete_member" on public.businesses;
create policy "businesses_delete_member"
  on public.businesses for delete
  to authenticated
  using (public.is_workspace_member(workspace_id));

-- 5. Searches: workspace member + user_id ownership
drop policy if exists "searches_select_member" on public.searches;
create policy "searches_select_member"
  on public.searches for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "searches_insert_own" on public.searches;
create policy "searches_insert_own"
  on public.searches for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id) and user_id = auth.uid());

drop policy if exists "searches_update_own" on public.searches;
create policy "searches_update_own"
  on public.searches for update
  to authenticated
  using (public.is_workspace_member(workspace_id) and user_id = auth.uid())
  with check (public.is_workspace_member(workspace_id) and user_id = auth.uid());

-- 6. Outreach Activities: workspace member + creator ownership on insert
drop policy if exists "outreach_activities_select_member" on public.outreach_activities;
create policy "outreach_activities_select_member"
  on public.outreach_activities for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "outreach_activities_insert_member" on public.outreach_activities;
create policy "outreach_activities_insert_member"
  on public.outreach_activities for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id) and user_id = auth.uid());

drop policy if exists "outreach_activities_delete_member" on public.outreach_activities;
create policy "outreach_activities_delete_member"
  on public.outreach_activities for delete
  to authenticated
  using (public.is_workspace_member(workspace_id) and user_id = auth.uid());

-- 7. Followups: strictly scoped to authorized workspace members
drop policy if exists "followups_select_member" on public.followups;
create policy "followups_select_member"
  on public.followups for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "followups_insert_member" on public.followups;
create policy "followups_insert_member"
  on public.followups for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "followups_update_member" on public.followups;
create policy "followups_update_member"
  on public.followups for update
  to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "followups_delete_member" on public.followups;
create policy "followups_delete_member"
  on public.followups for delete
  to authenticated
  using (public.is_workspace_member(workspace_id));

-- 8. Activity Logs: workspace member + actor user_id on insert
drop policy if exists "activity_logs_select_member" on public.activity_logs;
create policy "activity_logs_select_member"
  on public.activity_logs for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "activity_logs_insert_member" on public.activity_logs;
create policy "activity_logs_insert_member"
  on public.activity_logs for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id) and user_id = auth.uid());
