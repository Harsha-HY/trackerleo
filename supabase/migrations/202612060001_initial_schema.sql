-- LeoAxis Smart Lead Generation — Initial Database Schema
-- Migration 0001: Core tables, constraints, indexes, and updated_at triggers

create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- A. Profiles (linked 1:1 with Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  avatar_url text,
  job_title text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Workspaces & Workspace Membership (for multi-tenant RLS isolation)
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_workspaces_updated_at on public.workspaces;
create trigger trg_workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, user_id)
);

create index if not exists idx_workspace_members_user_id
  on public.workspace_members(user_id);

-- B. Businesses
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  place_id text,
  business_name text not null,
  business_category text not null,
  phone text,
  email text,
  address text,
  city text,
  state text,
  country text,
  website_url text,
  website_status text not null default 'Unknown'
    check (website_status in ('No Website', 'Has Website', 'Unknown')),
  website_verification_status text not null default 'Not verified'
    check (website_verification_status in ('Verified', 'Not verified')),
  google_maps_url text,
  rating numeric(2,1) check (rating is null or (rating >= 0 and rating <= 5)),
  review_count integer check (review_count is null or review_count >= 0),
  lead_priority text not null default 'Unverified'
    check (lead_priority in ('High', 'Medium', 'Unverified')),
  outreach_status text not null default 'Not Contacted'
    check (outreach_status in (
      'Not Contacted',
      'Contacted',
      'Interested',
      'Not Interested',
      'No Response',
      'Follow-up Required',
      'Converted'
    )),
  notes text not null default '',
  source text,
  source_retrieved_at timestamptz,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Preferred deduplication key by Google Maps place_id when available (scoped per workspace)
create unique index if not exists uq_businesses_workspace_place_id
  on public.businesses(workspace_id, place_id)
  where place_id is not null;

create index if not exists idx_businesses_workspace_created
  on public.businesses(workspace_id, created_at desc);

create index if not exists idx_businesses_workspace_priority
  on public.businesses(workspace_id, lead_priority);

create index if not exists idx_businesses_workspace_outreach
  on public.businesses(workspace_id, outreach_status);

create index if not exists idx_businesses_assigned_to
  on public.businesses(assigned_to);

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

-- C. Searches
create table if not exists public.searches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  search_query text not null,
  interpreted_category text,
  interpreted_location text,
  requested_count integer check (requested_count is null or requested_count > 0),
  actual_count integer not null default 0 check (actual_count >= 0),
  search_status text not null default 'pending'
    check (search_status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_searches_workspace_user
  on public.searches(workspace_id, user_id, created_at desc);

-- D. Outreach Activities
create table if not exists public.outreach_activities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  contact_method text not null
    check (contact_method in ('WhatsApp', 'Phone Call', 'Email', 'In Person', 'Other')),
  contact_date date not null,
  outreach_status text not null
    check (outreach_status in (
      'Not Contacted',
      'Contacted',
      'Interested',
      'Not Interested',
      'No Response',
      'Follow-up Required',
      'Converted'
    )),
  response_received text not null default '',
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_outreach_activities_business
  on public.outreach_activities(business_id, contact_date desc);

create index if not exists idx_outreach_activities_workspace
  on public.outreach_activities(workspace_id, created_at desc);

-- E. Followups
create table if not exists public.followups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete set null,
  followup_date date not null,
  status text not null default 'Scheduled'
    check (status in ('Scheduled', 'Completed', 'Cancelled')),
  notes text not null default '',
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_followups_workspace_date
  on public.followups(workspace_id, followup_date asc);

create index if not exists idx_followups_business
  on public.followups(business_id);

drop trigger if exists trg_followups_updated_at on public.followups;
create trigger trg_followups_updated_at
  before update on public.followups
  for each row execute function public.set_updated_at();

-- F. Activity Logs
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  action text not null,
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_logs_workspace_created
  on public.activity_logs(workspace_id, created_at desc);
