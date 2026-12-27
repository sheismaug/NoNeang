-- Prices of groceries logged in KANN. KANN writes this row; NoNeang only reads it.
create table if not exists public.noneang_prices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  buys jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.noneang_prices enable row level security;
drop policy if exists "noneang prices read own" on public.noneang_prices;
create policy "noneang prices read own" on public.noneang_prices for select to authenticated using (auth.uid() = user_id);
