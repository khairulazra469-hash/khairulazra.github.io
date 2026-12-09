-- Content Automator — AI Sistem (managed AI)
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor, setelah
-- supabase/schema.sql.
--
-- Kunci API provider TIDAK ADA di file ini dan tidak pernah masuk database.
-- Kunci disimpan sebagai secret Edge Function:
--   Dashboard > Edge Functions > Secrets, atau
--   supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... HF_TOKEN=... \
--     CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_AI_TOKEN=...
--
-- Fungsi ai-proxy membaca katalog di bawah, memverifikasi user login, lalu
-- memanggil provider memakai secret tersebut. Browser tidak pernah menerima key.

-- Katalog provider yang boleh dipakai user login. Isinya metadata saja:
-- label, nama model, dan status aktif. Model dapat diubah pemilik kapan saja
-- tanpa mengubah kode frontend.
create table if not exists public.ai_providers (
  id text primary key,
  kind text not null check (kind in ('text', 'image')),
  label text not null,
  model text not null,
  enabled boolean not null default true,
  sort_order integer not null default 0,
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.ai_providers enable row level security;

drop policy if exists "Katalog AI dapat dibaca" on public.ai_providers;
create policy "Katalog AI dapat dibaca"
  on public.ai_providers
  for select
  using (true);

-- Tidak ada policy insert/update/delete: hanya service_role (Edge Function)
-- dan pemilik lewat SQL Editor yang dapat mengubah katalog.

-- Daftar akun yang boleh memakai AI sistem. Halaman login tetap memakai
-- Supabase Auth; tabel ini membatasi siapa yang boleh menghabiskan kuota AI.
create table if not exists public.app_access (
  email text primary key,
  note text,
  created_at timestamptz not null default now()
);

alter table public.app_access enable row level security;

-- User hanya boleh melihat barisnya sendiri (dipakai UI untuk menampilkan
-- status izin). Menambah/menghapus akses hanya lewat SQL Editor / service role.
drop policy if exists "Akses sendiri dapat dibaca" on public.app_access;
create policy "Akses sendiri dapat dibaca"
  on public.app_access
  for select
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Tambahkan akun yang diizinkan (ganti dengan email Anda):
-- insert into public.app_access (email, note)
-- values ('email-anda@contoh.com', 'pemilik')
-- on conflict (email) do nothing;

-- Katalog awal. `enabled` sengaja di-update, tetapi `model` tidak ditimpa saat
-- file dijalankan ulang agar penyesuaian pemilik tidak hilang.
insert into public.ai_providers (id, kind, label, model, enabled, sort_order, notes)
values
  ('gemini-text', 'text', 'Gemini', 'gemini-3.5-flash-lite', true, 10,
   'Provider teks default. Memakai GEMINI_API_KEY.'),
  ('groq-text', 'text', 'Groq', 'openai/gpt-oss-120b', true, 20,
   'Respons cepat. Memakai GROQ_API_KEY.'),
  ('gemini-image', 'image', 'Gemini Image', 'gemini-3.5-flash-image', true, 10,
   'Model gambar Gemini/Imagen. Memakai GEMINI_API_KEY.'),
  ('hf-flux', 'image', 'Hugging Face FLUX', 'black-forest-labs/FLUX.1-schnell', false, 20,
   'Dipensiunkan Hugging Face dari hf-inference (HTTP 410 deprecated). Nonaktif bawaan; aktifkan hanya setelah adapter dimigrasi ke Inference Providers.'),
  ('cf-flux', 'image', 'Cloudflare FLUX', '@cf/black-forest-labs/flux-1-schnell', true, 30,
   'Memakai CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_AI_TOKEN.')
on conflict (id) do update
  set kind = excluded.kind,
      label = excluded.label,
      enabled = excluded.enabled,
      sort_order = excluded.sort_order,
      notes = excluded.notes,
      updated_at = now();

-- Cek katalog setelah dijalankan:
-- select id, kind, label, model, enabled from public.ai_providers order by kind, sort_order;
