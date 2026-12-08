-- Jalankan sekali di Supabase: SQL Editor > New query > tempel > Run

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  initial_balance numeric(16,2) not null default 0,
  bank text,
  card_last4 text check (card_last4 ~ '^[0-9]{4}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  type text not null check (type in ('income','expense')),
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  type text not null check (type in ('income','expense','transfer')),
  amount numeric(16,2) not null check (amount > 0),
  date date not null default current_date,
  note text,
  wallet_id uuid not null references public.wallets on delete cascade,
  to_wallet_id uuid references public.wallets on delete cascade,
  category_id uuid references public.categories on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists transactions_user_date on public.transactions (user_id, date desc);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id uuid not null references public.categories on delete cascade,
  amount numeric(16,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, category_id)
);

-- Keamanan: setiap pengguna hanya bisa melihat dan mengubah datanya sendiri
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;

drop policy if exists "own wallets" on public.wallets;
create policy "own wallets" on public.wallets for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own categories" on public.categories;
create policy "own categories" on public.categories for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own transactions" on public.transactions;
create policy "own transactions" on public.transactions for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own budgets" on public.budgets;
create policy "own budgets" on public.budgets for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Izinkan pengguna yang sudah login mengakses tabel (dibatasi oleh aturan di atas)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.wallets, public.categories, public.transactions, public.budgets to authenticated;

-- Muat ulang cache API supaya tabel baru langsung terbaca
notify pgrst, 'reload schema';
