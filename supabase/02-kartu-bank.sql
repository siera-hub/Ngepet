-- Tambahan untuk fitur kartu bank. Jalankan sekali di SQL Editor Supabase.
alter table public.wallets add column if not exists bank text;
alter table public.wallets add column if not exists card_last4 text check (card_last4 ~ '^[0-9]{4}$');
notify pgrst, 'reload schema';
