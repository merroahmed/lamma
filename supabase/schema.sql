-- LAMMA database. Paste into Supabase > SQL Editor and run once.
-- Also turn on: Authentication > Sign In / Providers > Allow anonymous sign-ins.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id text not null check (char_length(recipe_id) between 1 and 60),
  rating smallint not null check (rating between 1 and 5),
  body text check (char_length(body) <= 1000),
  would_repeat boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, recipe_id)
);
create index if not exists reviews_recipe on public.reviews (recipe_id, created_at desc);

-- favourites, shopping list, checklist progress and chosen ingredients of one visitor
create table if not exists public.kitchens (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);

alter table public.reviews enable row level security;
alter table public.kitchens enable row level security;

drop policy if exists "own reviews" on public.reviews;
create policy "own reviews" on public.reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own kitchen" on public.kitchens;
create policy "own kitchen" on public.kitchens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- What everyone may read: the review itself, never who wrote it.
-- The view runs as its owner on purpose, so it can show rows the table keeps private.
create or replace view public.public_reviews with (security_invoker = false) as
  select recipe_id, rating, body, would_repeat, created_at from public.reviews;

revoke all on public.reviews, public.kitchens, public.public_reviews from anon, authenticated;
grant select, insert, update, delete on public.reviews, public.kitchens to authenticated;
grant select on public.public_reviews to anon, authenticated;
