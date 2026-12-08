# Keuanganku

Aplikasi catatan keuangan pribadi (PWA). Bisa dibuka di browser PC dan di-install ke layar utama HP. Data disimpan di Supabase sehingga sama di semua perangkat.

**Fitur:** pemasukan, pengeluaran, transfer antar dompet, kategori, saldo per dompet/rekening, ringkasan bulanan + grafik, anggaran per kategori, ekspor CSV.

## Cara memasang

1. **Supabase** (database + login, gratis): buat project di https://supabase.com, buka **SQL Editor**, tempel isi `supabase/schema.sql`, klik **Run**.
2. Di Supabase **Project Settings > API Keys**, salin **Project URL** dan **Publishable key** (atau *anon key*).
3. **Vercel**: Import repo ini dari GitHub di https://vercel.com/new, lalu isi Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Publishable/anon key
4. Klik **Deploy**. Setelah jadi, di Supabase **Authentication > URL Configuration**, isi **Site URL** dengan alamat Vercel kamu.

## Install di HP
- **Android (Chrome):** buka alamat aplikasinya, menu ⋮ > *Tambahkan ke layar utama* / *Install aplikasi*.
- **iPhone (Safari):** tombol Bagikan > *Tambahkan ke Layar Utama*.

## Jalankan di komputer (opsional)
```
cp .env.example .env.local   # isi kedua nilai
npm install
npm run dev
```
