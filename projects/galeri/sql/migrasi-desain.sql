-- ============================================================
-- Migrasi Galeri Desain — idempotent, aman dijalankan berulang
-- Project : vwuofdphlgyjbscrwtrl
-- Cakupan : HANYA public.desain + bucket storage 'desain'
-- Tidak menyentuh laporan_banjir, auth.*, atau tabel/bucket lain.
-- ============================================================
--
-- Email pemilik yang boleh menulis. Ganti bila akun Supabase Auth
-- yang dipakai login bukan alamat ini.
-- ============================================================

begin;

-- 0) Pengaman: pastikan email pemilik benar-benar ada di auth.users.
--    Kalau tidak cocok, migrasi dibatalkan supaya upload tidak ditolak RLS
--    tanpa penjelasan. Blok ini hanya membaca auth.users.
do $cek$
declare
  v_email text := 'khairulazra469@gmail.com';
begin
  if not exists (select 1 from auth.users where lower(email) = lower(v_email)) then
    raise exception 'Migrasi dibatalkan: email % tidak ada di auth.users. Sesuaikan email di file ini.', v_email;
  end if;
end
$cek$;

-- 1) Tabel metadata desain -----------------------------------
create table if not exists public.desain (
  id          uuid primary key default gen_random_uuid(),
  judul       text        not null,
  deskripsi   text        not null default '',
  kategori    text        not null default 'Lainnya',
  tools       text[]      not null default '{}',
  image_path  text,
  image_paths text[]      not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists desain_created_at_idx on public.desain (created_at desc);

-- Kompatibilitas: desain boleh punya banyak gambar (carousel).
alter table public.desain add column if not exists image_paths text[];
update public.desain
  set image_paths = array[image_path]
  where image_paths is null and image_path is not null;
alter table public.desain alter column image_paths set not null;
alter table public.desain alter column image_paths set default '{}';
alter table public.desain alter column image_path drop not null;

grant select on public.desain to anon, authenticated;
grant insert, update, delete on public.desain to authenticated;

-- 2) Row Level Security --------------------------------------
alter table public.desain enable row level security;

drop policy if exists "desain_baca_publik"  on public.desain;
drop policy if exists "desain_tambah_pemilik" on public.desain;
drop policy if exists "desain_ubah_pemilik"  on public.desain;
drop policy if exists "desain_hapus_pemilik" on public.desain;

-- Pengunjung (anon) hanya bisa membaca.
create policy "desain_baca_publik"
  on public.desain
  for select
  to anon, authenticated
  using (true);

-- Menulis hanya untuk akun pemilik.
create policy "desain_tambah_pemilik"
  on public.desain
  for insert
  to authenticated
  with check (lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com'));

create policy "desain_ubah_pemilik"
  on public.desain
  for update
  to authenticated
  using (lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com'))
  with check (lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com'));

create policy "desain_hapus_pemilik"
  on public.desain
  for delete
  to authenticated
  using (lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com'));

-- 3) Bucket storage 'desain' ---------------------------------
-- public = true agar gambar bisa tampil di galeri publik.
-- Batas 5 MB, hanya JPG/PNG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('desain', 'desain', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 4) Policy storage (hanya objek di bucket 'desain') ---------
drop policy if exists "desain_objek_baca_publik"   on storage.objects;
drop policy if exists "desain_objek_unggah_pemilik" on storage.objects;
drop policy if exists "desain_objek_hapus_pemilik"  on storage.objects;
drop policy if exists "desain_objek_ubah_pemilik"   on storage.objects;

create policy "desain_objek_baca_publik"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'desain');

create policy "desain_objek_unggah_pemilik"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'desain'
    and lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com')
  );

create policy "desain_objek_ubah_pemilik"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'desain'
    and lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com')
  )
  with check (
    bucket_id = 'desain'
    and lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com')
  );

create policy "desain_objek_hapus_pemilik"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'desain'
    and lower(auth.jwt() ->> 'email') = lower('khairulazra469@gmail.com')
  );

commit;

-- ============================================================
-- VERIFIKASI (jalankan manual bila perlu)
-- ============================================================
-- select column_name, data_type, is_nullable
--   from information_schema.columns
--  where table_schema = 'public' and table_name = 'desain'
--  order by ordinal_position;
--
-- select relname, relrowsecurity from pg_class where relname = 'desain';
--
-- select policyname, cmd, roles::text from pg_policies
--  where schemaname = 'public' and tablename = 'desain'
--  order by policyname;
--
-- select id, public, file_size_limit, allowed_mime_types
--   from storage.buckets where id = 'desain';
--
-- select policyname, cmd from pg_policies
--  where schemaname = 'storage' and tablename = 'objects'
--    and policyname like 'desain_objek_%'
--  order by policyname;
