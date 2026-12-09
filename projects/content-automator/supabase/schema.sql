-- Content Automator — Fase C: skema database Supabase
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor pada proyek
-- Content Automator Anda, lalu isi SUPABASE_URL dan SUPABASE_ANON_KEY di
-- projects/content-automator/assets/js/config.js (Settings > API).
--
-- Keamanan: anon key memang publik di browser. Yang melindunginya adalah
-- Row Level Security di bawah — setiap baris hanya bisa dibaca/ditulis oleh
-- pemilik (auth.uid() = user_id). JANGAN PERNAH memakai service_role key
-- di frontend.
--
-- API key provider AI pengguna TIDAK disimpan di database ini sama sekali;
-- ia tetap hanya di localStorage perangkat pengguna.

create extension if not exists pgcrypto;

-- Profil dasar terhubung ke auth.users (diisi otomatis oleh trigger).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

-- Satu baris per Brand Kit yang disimpan pengguna.
create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Brand Kit',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Proyek hasil generate (metadata + caption pilihan; tanpa kunci AI).
-- schedule_id menyalin data->>'scheduleId' agar satu jadwal hanya punya
-- satu baris proyek (upsert anti-duplikat); lihat migrasi di bawah.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  schedule_id text,
  title text not null default 'Proyek tanpa judul',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Jadwal tayang. schedule_id adalah ID lokal browser (contoh: SCH-101)
-- agar upsert dari perangkat tidak menggandakan baris.
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  schedule_id text not null,
  tanggal date,
  platform text not null default '',
  produk text not null default '',
  harga text not null default '',
  brand text not null default '',
  pic text not null default '',
  caption text not null default '',
  status text not null default 'scheduled',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, schedule_id)
);

create index if not exists brand_kits_user_created_idx
  on public.brand_kits (user_id, created_at desc);
create index if not exists projects_user_created_idx
  on public.projects (user_id, created_at desc);
create index if not exists schedules_user_tanggal_idx
  on public.schedules (user_id, tanggal);

-- Migrasi anti-duplikat riwayat proyek (idempoten; jalankan bila proyek
-- sudah terlanjur dibuat dari schema lama). Index unik biasa (bukan
-- partial) dipakai PostgREST sebagai arbiter on_conflict; baris lama
-- tanpa schedule_id diperbolehkan lebih dari satu (NULL selalu berbeda).
alter table public.projects add column if not exists schedule_id text;
update public.projects
   set schedule_id = data->>'scheduleId'
 where schedule_id is null
   and data ? 'scheduleId';
create unique index if not exists projects_user_schedule_idx
  on public.projects (user_id, schedule_id);

-- updated_at mengikuti perubahan baris jadwal.
create or replace function public.touch_schedules_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists schedules_touch_updated_at on public.schedules;
create trigger schedules_touch_updated_at
  before update on public.schedules
  for each row execute function public.touch_schedules_updated_at();

-- Profil dibuat otomatis saat pengguna mendaftar.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security: hanya pemilik yang bisa mengakses datanya sendiri.
alter table public.profiles enable row level security;
alter table public.brand_kits enable row level security;
alter table public.projects enable row level security;
alter table public.schedules enable row level security;

drop policy if exists "Profil hanya milik sendiri" on public.profiles;
create policy "Profil hanya milik sendiri"
  on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Brand Kit hanya milik sendiri" on public.brand_kits;
create policy "Brand Kit hanya milik sendiri"
  on public.brand_kits
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Proyek hanya milik sendiri" on public.projects;
create policy "Proyek hanya milik sendiri"
  on public.projects
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Jadwal hanya milik sendiri" on public.schedules;
create policy "Jadwal hanya milik sendiri"
  on public.schedules
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Bucket privat opsional untuk aset poster di masa mendatang (UI saat ini
-- belum mengunggah berkas). Jalankan blok ini bila ingin mengaktifkannya.
insert into storage.buckets (id, name, public)
values ('posters', 'posters', false)
on conflict (id) do nothing;

drop policy if exists "Poster hanya milik sendiri" on storage.objects;
create policy "Poster hanya milik sendiri"
  on storage.objects
  for all
  using (bucket_id = 'posters' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'posters' and auth.uid()::text = (storage.foldername(name))[1]);

-- Fase E/F-05: hapus akun sendiri beserta seluruh data cloud-nya.
-- Dipanggil dari halaman Akun melalui POST /rest/v1/rpc/delete_own_account.
-- Security definer diperlukan karena pengguna biasa tidak boleh menghapus
-- auth.users; fungsi ini hanya menghapus baris milik pemanggil (auth.uid()).
-- Tabel profiles/brand_kits/projects/schedules ikut terhapus lewat cascade.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Harus masuk untuk menghapus akun.';
  end if;
  -- Aset poster (bila kelak diunggah) mengikuti path pemilik di bucket privat.
  delete from storage.objects
   where bucket_id = 'posters'
     and (storage.foldername(name))[1] = uid::text;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
