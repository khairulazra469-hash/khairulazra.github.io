# Privasi & Keamanan Data — Content Automator (Trial Publik v2.22)

Dokumen ini menjelaskan data apa yang diproses Content Automator, di mana data
tersimpan, dan ke mana data dikirim. Ringkasan singkat juga tersedia di halaman
**Tentang & Privasi** dalam aplikasi.

## Ringkasan

- Tidak ada server milik Content Automator yang menerima data Anda. Halaman ini
  adalah aplikasi statis (GitHub Pages).
- API key AI adalah milik Anda dan hanya disimpan di `localStorage` perangkat
  Anda. Kunci tidak pernah disimpan ke database, repository, log, atau ekspor.
- Tanpa akun, semua data hanya berada di perangkat Anda. Akun Supabase bersifat
  opsional dan hanya menyimpan Brand Kit, jadwal, serta metadata proyek.

## 1. Data yang disimpan di perangkat (localStorage)

| Kunci | Isi |
|---|---|
| `ca_ai_settings_v1` | Mode aktif, konfigurasi provider, nama model, **API key BYOK** |
| `ca_schedule_items_v1` | Jadwal/antrean konten, caption, dan metadata sumber hasil |
| `ca_supabase_session_v1` | Access token, refresh token, `user id`, dan email akun bila Anda masuk |
| `ca_theme_v1`, `ca_sidebar_collapsed_v1`, `ca_onboarding_dismissed_v1`, `ca_recent_layouts_v1` | Preferensi tampilan |
| `ca_webllm_consent_<model>` | Persetujuan unduhan model WebLLM |

Data ini tetap ada sampai Anda menghapus data situs di browser. Data tidak
tersinkron otomatis antar perangkat kecuali Anda memakai akun.

> Catatan keamanan: API key dan token sesi berada di `localStorage`, sehingga
> dapat dibaca oleh kode apa pun yang berjalan di origin yang sama (misalnya
> ekstensi browser yang Anda pasang atau XSS). Kode Content Automator tidak
> menempatkan input pengguna ke `innerHTML` (seluruh teks dirender lewat
> `textContent`), tetapi Anda tetap harus memakai perangkat yang Anda percayai
> dan menghapus kunci setelah selesai bila memakai perangkat bersama.

## 2. API key AI (BYOK)

- Hanya disimpan di perangkat Anda melalui tombol **Simpan AI Text / Simpan AI
  Image**; tidak pernah dikirim ke Content Automator.
- Dikirim hanya ke provider AI yang Anda pilih, sebagai header otorisasi
  (`Authorization: Bearer …` atau `x-goog-api-key`) pada panggilan dari browser
  Anda.
- Tidak ikut ke database Supabase, tidak masuk repository, tidak ditulis ke log
  (kode aplikasi tidak memakai `console.*`), dan tidak ikut diekspor bersama
  jadwal atau paket konten.
- Pesan error provider diredaksi: bila kunci muncul dalam pesan provider, kunci
  diganti `[kunci disembunyikan]` sebelum ditampilkan.
- Tersedia **Hapus Kunci Text / Image** untuk menghapusnya kapan saja.

## 3. Prompt dan foto

Saat Anda menjalankan AI, prompt dikirim langsung dari browser ke provider
pilihan Anda. Prompt dapat berisi Brand Kit (nama bisnis, kategori, kota,
audiens, nada, CTA, kontak, warna, contoh gaya, larangan), brief konten (produk,
harga, periode, platform), dan teks yang harus dipertahankan. Pratinjau prompt
tersedia di halaman Mode sebelum Anda memakai AI.

Foto produk diproses di perangkat: maksimal 8 MB, diperkecil hingga sisi
terpanjang 1600 px, dan ekstraksi warna hanya memakai kanvas 72 px. Foto hanya
dikirim ke provider eksternal bila:

1. Anda memilih mode **AI Text + Image** atau **FULL AI**, dan
2. provider gambar yang dipilih adalah **Gemini** (foto dikirim sebagai
   referensi inline, diperkecil maksimal 1024 px).

Provider gambar lain (OpenAI-compatible, Cloudflare, Hugging Face, NVIDIA)
menerima prompt teks, bukan foto produk Anda. Pada mode DEMO, foto tidak pernah
diunggah.

## 4. WebLLM (AI lokal)

WebLLM berjalan di browser Anda. Pustaka WebLLM dimuat dari jsDelivr
(`@mlc-ai/web-llm@0.2.78`, versi dipin) dan bobot model diunduh dari server model
WebLLM hanya setelah Anda menyetujui unduhan. Model disimpan di cache browser;
tombol **Hapus Cache Model** menghapus cache dan persetujuannya. Prompt dan hasil
WebLLM tidak dikirim ke server mana pun oleh Content Automator.

## 5. Akun database (Supabase, opsional)

Bila Anda masuk, aplikasi berbicara langsung ke proyek Supabase yang
dikonfigurasi di `assets/js/config.js`:

- **Auth:** email + kata sandi dikirim ke Supabase Auth untuk memperoleh token.
  Kata sandi tidak disimpan aplikasi.
- **Database:** tabel `brand_kits`, `projects`, dan `schedules` menyimpan data
  milik Anda. Setiap baris terikat `user_id` dan dilindungi Row Level Security
  (hanya pemilik dapat membaca/menulis/menghapus).
- **Tidak disimpan ke Supabase:** API key AI, prompt mentah, foto produk, dan
  poster ukuran penuh. Satu **thumbnail poster kecil** (JPEG, lebar ±240 px)
  dapat ikut tersimpan di metadata proyek agar riwayat akun berguna; bila
  pembuatannya gagal, proyek tetap tersimpan tanpa thumbnail. Bucket `posters`
  disiapkan untuk tahap aset berikutnya tetapi belum dipakai UI saat ini.
- **Riwayat & pengelolaan:** halaman Akun dapat memuat riwayat proyek, membuka
  kembali proyek ke Studio, menghapus proyek, mengunduh seluruh data akun
  sebagai JSON, menghapus semua data cloud, dan menghapus akun permanen.
- Token sesi disimpan di `localStorage` perangkat ini dan dipakai hingga Anda
  keluar (**Keluar** menghapus sesi lokal).

Akun dibuat hanya oleh pemilik sistem melalui Supabase Auth; pendaftaran dari
halaman publik sengaja dinonaktifkan. Penghapusan akun permanen tersedia di
halaman Akun setelah fungsi `delete_own_account()` dari `supabase/schema.sql`
dijalankan; fungsi itu hanya dapat menghapus akun pemanggil sendiri.

## 6. Layanan pihak ketiga

| Layanan | Kapan dipakai | Data yang terlibat |
|---|---|---|
| GitHub Pages | Selalu (hosting statis) | Permintaan HTTP biasa untuk membuka halaman |
| Google Fonts | Selalu | Alamat IP dan permintaan font dari browser |
| jsDelivr | Hanya saat model WebLLM dimuat | Permintaan pustaka WebLLM |
| Server model WebLLM (MLC/Hugging Face) | Hanya saat unduhan model WebLLM disetujui | Unduhan bobot model |
| Provider AI pilihan Anda | Saat Anda memakai AI | Prompt, API key Anda, dan (khusus Gemini bergambar) foto referensi |
| Supabase | Saat Anda masuk atau memakai fitur akun | Email, token sesi, Brand Kit, jadwal, metadata proyek |

Kebijakan privasi masing-masing pihak ketiga berlaku untuk layanan yang mereka
sediakan.

## 7. Ekspor dan penghapusan

- **Ekspor:** unduh PNG poster, paket konten (PNG + caption + metadata JSON),
  jadwal sebagai JSON dari halaman Jadwal, atau seluruh data akun (Brand Kit,
  proyek, jadwal) sebagai JSON dari halaman Akun. Metadata ekspor tidak memuat
  API key, prompt mentah, token sesi, atau kata sandi.
- **Penghapusan lokal:** hapus data situs di browser, atau gunakan tombol hapus
  kunci/permodel di halaman Mode.
- **Penghapusan data cloud:** hapus per proyek, hapus semua data cloud (akun
  tetap), atau hapus akun permanen dari halaman Akun. Penghapusan akun
  memerlukan konfirmasi ganda dan fungsi `delete_own_account()` di database.

## 8. Kontak

Masukan atau pertanyaan privasi: **khairulazra469@gmail.com**.
