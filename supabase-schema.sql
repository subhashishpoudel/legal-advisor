-- ============================================================
-- Nepal Legal Adviser — Supabase Setup (Full Schema)
-- Run this entire script in your Supabase SQL Editor
-- (Dashboard → SQL Editor → New Query → paste → Run)
-- ============================================================


-- ──────────────────────────────────────────────────────────
-- 1.  lawyer_applications table
-- ──────────────────────────────────────────────────────────
create table if not exists public.lawyer_applications (
  id                  uuid primary key default gen_random_uuid(),
  clerk_user_id       text not null,
  full_name           text not null,
  email               text not null,
  phone               text not null,
  location            text not null,
  bar_council_id      text not null,
  experience_years    integer not null default 0,
  consultation_fee    text not null,
  specialization      text not null,
  court_of_practice   text,
  bio                 text,
  doc_bar_cert_url    text not null,
  doc_citizenship_url text not null,
  doc_degree_url      text not null,
  status              text not null default 'pending'
                        check (status in ('pending', 'approved', 'declined')),
  applied_at          timestamptz not null default now(),
  reviewed_at         timestamptz
);

create index if not exists idx_lawyer_applications_status
  on public.lawyer_applications(status);

create index if not exists idx_lawyer_applications_clerk_user
  on public.lawyer_applications(clerk_user_id);

alter table public.lawyer_applications enable row level security;

-- Drop old policies first so re-running is safe
drop policy if exists "allow_insert_applications"   on public.lawyer_applications;
drop policy if exists "allow_read_own_application"  on public.lawyer_applications;
drop policy if exists "allow_update_status"         on public.lawyer_applications;

create policy "allow_insert_applications"
  on public.lawyer_applications
  for insert
  to anon, authenticated
  with check (true);

create policy "allow_read_own_application"
  on public.lawyer_applications
  for select
  to anon, authenticated
  using (true);

create policy "allow_update_status"
  on public.lawyer_applications
  for update
  to anon, authenticated
  using (true)
  with check (true);


-- ──────────────────────────────────────────────────────────
-- 2.  platform_users table
--     Auto-populated when users sign in via the app.
--     Also stores role='lawyer' when admin approves an app.
-- ──────────────────────────────────────────────────────────
create table if not exists public.platform_users (
  id                 uuid primary key default gen_random_uuid(),
  clerk_user_id      text unique not null,
  email              text not null,
  full_name          text not null,
  role               text not null default 'user'
                       check (role in ('user', 'lawyer', 'admin')),
  joined_at          timestamptz not null default now(),
  status             text not null default 'active'
                       check (status in ('active', 'suspended')),
  consultation_count integer not null default 0
);

create index if not exists idx_platform_users_clerk
  on public.platform_users(clerk_user_id);

alter table public.platform_users enable row level security;

create policy "allow_upsert_own_user"
  on public.platform_users
  for insert
  to anon, authenticated
  with check (true);

create policy "allow_update_own_user"
  on public.platform_users
  for update
  to anon, authenticated
  using (true)
  with check (true);

create policy "allow_read_users"
  on public.platform_users
  for select
  to anon, authenticated
  using (true);

create policy "allow_delete_user"
  on public.platform_users
  for delete
  to anon, authenticated
  using (true);


-- ──────────────────────────────────────────────────────────
-- 3.  chat_sessions table
--     One row per chat conversation.
-- ──────────────────────────────────────────────────────────
create table if not exists public.chat_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null,          -- Clerk user ID
  category_id text not null,
  title       text not null default 'Legal Consultation',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_chat_sessions_user
  on public.chat_sessions(user_id);

alter table public.chat_sessions enable row level security;

create policy "allow_all_chat_sessions"
  on public.chat_sessions
  for all
  to anon, authenticated
  using (true)
  with check (true);


-- ──────────────────────────────────────────────────────────
-- 4.  chat_messages table
--     Individual messages within a session.
-- ──────────────────────────────────────────────────────────
create table if not exists public.chat_messages (
  id            bigserial primary key,
  session_id    uuid not null references public.chat_sessions(id) on delete cascade,
  role          text not null check (role in ('user', 'assistant')),
  content       text not null,
  law_reference text,
  created_at    timestamptz not null default now()
);

create index if not exists idx_chat_messages_session
  on public.chat_messages(session_id);

alter table public.chat_messages enable row level security;

create policy "allow_all_chat_messages"
  on public.chat_messages
  for all
  to anon, authenticated
  using (true)
  with check (true);


-- ──────────────────────────────────────────────────────────
-- 5.  saved_consultations table
--     Bookmarked chat sessions.
-- ──────────────────────────────────────────────────────────
create table if not exists public.saved_consultations (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null,          -- Clerk user ID
  session_id  uuid not null references public.chat_sessions(id) on delete cascade,
  title       text not null,
  category_id text not null,
  summary     text not null default '',
  saved_at    timestamptz not null default now()
);

create index if not exists idx_saved_consultations_user
  on public.saved_consultations(user_id);

alter table public.saved_consultations enable row level security;

create policy "allow_all_saved_consultations"
  on public.saved_consultations
  for all
  to anon, authenticated
  using (true)
  with check (true);


-- ──────────────────────────────────────────────────────────
-- 6.  Storage bucket: lawyer-documents
--     Stores uploaded document photos for lawyer applications.
-- ──────────────────────────────────────────────────────────
-- ──────────────────────────────────────────────────────────
-- 6b. user_documents table
--     Stores metadata for identity docs uploaded by users.
--     One row per (user × doc_type); re-uploading replaces.
-- ──────────────────────────────────────────────────────────
create table if not exists public.user_documents (
  id             uuid primary key default gen_random_uuid(),
  clerk_user_id  text not null,
  doc_type       text not null,   -- e.g. 'citizenship', 'passport'
  label          text not null,
  file_url       text not null,
  uploaded_at    timestamptz not null default now(),
  unique (clerk_user_id, doc_type)
);

create index if not exists idx_user_documents_clerk
  on public.user_documents(clerk_user_id);

alter table public.user_documents enable row level security;

create policy "allow_all_user_documents"
  on public.user_documents
  for all
  to anon, authenticated
  using (true)
  with check (true);


-- ──────────────────────────────────────────────────────────
-- 6c. Storage bucket: user-documents
-- ──────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('user-documents', 'user-documents', true)
on conflict (id) do nothing;

drop policy if exists "allow_upload_user_documents"      on storage.objects;
drop policy if exists "allow_read_user_documents"        on storage.objects;

create policy "allow_upload_user_documents"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'user-documents');

create policy "allow_read_user_documents"
  on storage.objects
  for select
  to anon, authenticated, public
  using (bucket_id = 'user-documents');


-- ──────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('lawyer-documents', 'lawyer-documents', true)
on conflict (id) do nothing;

-- Drop old storage policies first so re-running is safe
drop policy if exists "allow_upload_documents"      on storage.objects;
drop policy if exists "allow_public_read_documents" on storage.objects;

create policy "allow_upload_documents"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'lawyer-documents');

create policy "allow_public_read_documents"
  on storage.objects
  for select
  to anon, authenticated, public
  using (bucket_id = 'lawyer-documents');



-- ──────────────────────────────────────────────────────────
-- 7.  lawyer_cases table
--     Cases assigned to verified lawyers by the platform.
--     Lawyers view and manage these in their dashboard.
-- ──────────────────────────────────────────────────────────
create table if not exists public.lawyer_cases (
  id                uuid primary key default gen_random_uuid(),
  lawyer_clerk_id   text not null,          -- Clerk user ID of the lawyer
  title             text not null,
  client_name       text not null,
  client_phone      text,
  filed_at          timestamptz not null default now(),
  case_type         text not null default 'Civil',
  description       text not null default '',
  urgency           text not null default 'Medium'
                      check (urgency in ('High', 'Medium', 'Low')),
  status            text not null default 'pending'
                      check (status in ('pending', 'accepted', 'rejected', 'closed')),
  case_number       text,
  court             text,
  next_hearing      text,
  legal_basis       text,
  notes             text,
  outcome           text check (outcome in ('Won', 'Lost', 'Settled', null)),
  closed_at         timestamptz,
  created_at        timestamptz not null default now()
);

create index if not exists idx_lawyer_cases_clerk
  on public.lawyer_cases(lawyer_clerk_id);

create index if not exists idx_lawyer_cases_status
  on public.lawyer_cases(status);

alter table public.lawyer_cases enable row level security;

create policy "allow_all_lawyer_cases"
  on public.lawyer_cases
  for all
  to anon, authenticated
  using (true)
  with check (true);



-- ──────────────────────────────────────────────────────────
-- 8.  Trigger: auto-increment consultation_count
--     Increments platform_users.consultation_count whenever
--     a new chat_session is created for that user.
-- ──────────────────────────────────────────────────────────
create or replace function increment_consultation_count()
returns trigger language plpgsql as $$
begin
  update public.platform_users
  set consultation_count = consultation_count + 1
  where clerk_user_id = NEW.user_id;
  return NEW;
end;
$$;

drop trigger if exists trg_increment_consultation_count on public.chat_sessions;

create trigger trg_increment_consultation_count
  after insert on public.chat_sessions
  for each row execute function increment_consultation_count();


-- ──────────────────────────────────────────────────────────
-- 8.  Vector search (pgvector) for RAG
--     Run this ONLY if pgvector is enabled on your Supabase project.
--     Enable via: Dashboard → Database → Extensions → vector
-- ──────────────────────────────────────────────────────────

-- Uncomment the block below after enabling the vector extension:
/*
create extension if not exists vector;

create table if not exists public.legal_documents (
  id          bigserial primary key,
  entry_id    text,
  right_name  text,
  article_ref text,
  laws        text[],
  follow_up   text[],
  content     text,
  embedding   vector(768)
);

create or replace function match_legal_documents(
  query_embedding vector(768),
  match_count     int     default 3,
  min_similarity  float   default 0.3
)
returns table (
  entry_id    text,
  right_name  text,
  article_ref text,
  laws        text[],
  follow_up   text[],
  content     text,
  similarity  float
)
language sql stable as $$
  select
    entry_id, right_name, article_ref, laws, follow_up, content,
    1 - (embedding <=> query_embedding) as similarity
  from public.legal_documents
  where 1 - (embedding <=> query_embedding) >= min_similarity
  order by embedding <=> query_embedding
  limit match_count;
$$;
*/
