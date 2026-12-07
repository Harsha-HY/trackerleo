-- LeoAxis Smart Lead Generation — PDF Import & Management Schema Extension
-- Migration 0003: Create pdf_imports table, extend businesses for PDF provenance, and add RLS policies

create table if not exists public.pdf_imports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  filename text not null,
  file_size bigint not null check (file_size >= 0),
  file_storage_path text,
  total_pages integer not null default 0 check (total_pages >= 0),
  extracted_count integer not null default 0 check (extracted_count >= 0),
  imported_count integer not null default 0 check (imported_count >= 0),
  duplicate_count integer not null default 0 check (duplicate_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  import_status text not null default 'extracted'
    check (import_status in ('uploaded', 'extracting', 'extracted', 'completed', 'failed')),
  error_message text,
  extracted_records jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_pdf_imports_workspace_created
  on public.pdf_imports(workspace_id, created_at desc);

drop trigger if exists trg_pdf_imports_updated_at on public.pdf_imports;
create trigger trg_pdf_imports_updated_at
  before update on public.pdf_imports
  for each row execute function public.set_updated_at();

-- Extend public.businesses safely while preserving all existing records
alter table public.businesses
  add column if not exists contact_person text,
  add column if not exists alternate_phone text,
  add column if not exists sector text,
  add column if not exists source_pdf_id uuid references public.pdf_imports(id) on delete set null,
  add column if not exists source_pdf_name text,
  add column if not exists source_page integer check (source_page is null or source_page >= 1),
  add column if not exists raw_extracted_text text;

create index if not exists idx_businesses_source_pdf_id
  on public.businesses(source_pdf_id);

-- Row Level Security for pdf_imports scoped strictly to authorized workspace members
alter table public.pdf_imports enable row level security;

drop policy if exists "pdf_imports_select_member" on public.pdf_imports;
create policy "pdf_imports_select_member"
  on public.pdf_imports for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "pdf_imports_insert_member" on public.pdf_imports;
create policy "pdf_imports_insert_member"
  on public.pdf_imports for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "pdf_imports_update_member" on public.pdf_imports;
create policy "pdf_imports_update_member"
  on public.pdf_imports for update
  to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "pdf_imports_delete_member" on public.pdf_imports;
create policy "pdf_imports_delete_member"
  on public.pdf_imports for delete
  to authenticated
  using (public.is_workspace_member(workspace_id));
