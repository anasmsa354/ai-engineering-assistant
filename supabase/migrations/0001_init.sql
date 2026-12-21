-- Accounts are optional. Run this once in the Supabase SQL editor if you want them.
-- It stores text only (conversations and review results). Drawings are never uploaded to Supabase.

create table public.conversations (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index conversations_by_user on public.conversations (user_id, updated_at desc);
create index reviews_by_user on public.reviews (user_id, updated_at desc);

-- With row level security on, nothing is readable unless a policy below allows it.
alter table public.conversations enable row level security;
alter table public.reviews enable row level security;

create policy "Students manage their own conversations" on public.conversations
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Students manage their own reviews" on public.reviews
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Visitors who are not signed in get no access at all.
revoke all on public.conversations, public.reviews from anon;
grant select, insert, update, delete on public.conversations, public.reviews to authenticated;
