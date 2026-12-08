# Content Automator — Trial Publik v2.22

Content Automator adalah halaman ujicoba publik untuk membuat poster media
sosial, caption, design brief, dan antrean konten dari browser. Versi ini
mencakup **Fase A–D dari roadmap v3.0** di [`V3.md`](V3.md):

- **Fase A:** permukaan publik dibersihkan dari fitur setengah jadi.
- **Fase B:** AI provider milik pengguna (BYOK) untuk caption, design brief,
  dan latar visual opsional dengan teks poster yang tetap akurat.
- **Fase D:** menu **Mode** satu dropdown (DEMO, WebLLM, AI Text Generate,
  AI Text + Image Generate, FULL AI), WebLLM bawaan sebagai caption +
  direktur desain, rasio Feed 4:5 dan Story/Reels 9:16, ekstraksi warna
  otomatis dengan validasi kontras, pemilihan layout otomatis, perlakuan
  foto, dan ekspor paket (PNG + caption + metadata JSON).

Tanpa API key, sistem memakai engine lokal atau WebLLM. Dengan provider BYOK
yang siap, panggilan AI dilakukan langsung dari browser pengguna menggunakan
kunci pengguna sendiri. API key hanya disimpan di perangkat pengguna dan baru
dipakai setelah tombol **Simpan AI Text** / **Simpan AI Image** ditekan
(masing-masing hanya menyimpan domainnya).

## Status fitur

| Fitur | Status |
|---|---|
| Navigasi sidebar multi-halaman (Studio, Brand Kit, Mode, Jadwal, Akun, Tentang & Privasi) | Aktif |
| Dropdown Mode: DEMO / WebLLM / AI Text / AI Text + Image / FULL AI | Aktif, langsung berlaku |
| Simpan AI Text / Simpan AI Image (simpan kredensial/model per domain) | Aktif |
| Tes Koneksi Text (jaringan) dan Periksa Kesiapan Image (verifikasi provider tanpa generate) | Aktif |
| Poster template lokal dan live preview | Aktif |
| 6 varian poster dengan pemilihan layout otomatis + rotasi anti-berulang | Aktif |
| Rasio Feed 4:5 (1080×1350) dan Story/Reels 9:16 (1080×1920) | Aktif |
| Foto produk lokal opsional dengan crop pintar, duotone, dan kartu Polaroid | Aktif |
| Brand Kit lanjutan untuk prompt dan demo | Aktif |
| Ekstraksi warna logo/foto + validasi kontras palet brand | Aktif |
| Caption template lokal | Aktif |
| WebLLM bawaan: caption + direktur desain (model 1,5B/3B, lazy-load) | Aktif bila WebGPU didukung; tanpa itu fallback lokal |
| Caption + design brief AI BYOK | Aktif bila provider/model tersimpan siap |
| AI Visual + Teks Akurat | Aktif bila model gambar siap dan izin gambar aktif |
| AI Penuh eksperimental | Opsional eksplisit; teks gambar wajib diperiksa |
| Kalender dan antrean lokal di browser | Aktif |
| Unduh PNG, paket ZIP (PNG + caption + metadata), dan ekspor jadwal JSON | Aktif |
| Akun database Supabase (Fase C) | Terhubung ke proyek Peta Riau (`vwuofdphlgyjbscrwtrl`) — jalankan `supabase/schema.sql` versi terbaru untuk tabel, RLS, dan fungsi hapus akun |
| Riwayat proyek akun, ekspor data, hapus data/akun | Kode aktif; butuh skema terbaru + uji browser |
| Auto-posting ke media sosial | Belum tersedia |

Ketersediaan provider eksternal bergantung pada model, kuota, syarat layanan,
dan dukungan CORS dari penyedia yang dipilih pengguna. Sistem tidak menjamin
semua provider dapat dipanggil dari browser.

## Cara mencoba

Antarmuka adalah aplikasi satu halaman dengan **sidebar** sebagai navigasi
utama: **Studio** (brief, poster, caption — satu layar), **Brand Kit**,
**Mode**, **Jadwal**, **Akun**, dan **Tentang &amp; Privasi** adalah halaman
terpisah yang dihubungkan dengan hash routing (`#studio`, `#brand`, `#ai`,
`#jadwal`, `#akun`, `#tentang`). Di layar kecil, sidebar menjadi menu geser dari
tombol ☰ di header. Di desktop, tombol &ldquo;Ciutkan menu&rdquo; di bawah logo
sidebar menciutkan
sidebar menjadi rel ikon saja (logo ⚡ dan ikon menu); pilihan itu tersimpan
di perangkat dan diterapkan lagi saat halaman dibuka. Isi halaman tidak
dipaksa selebar layar: lebar konten dibatasi sesuai kebutuhan (konten umum
maksimum 1220px, halaman AI Provider 860px, Brand Kit 1040px, Jadwal dan
Tentang 1120px). Brand Kit dan pengaturan AI tidak lagi berada di kolom
form kampanye; keduanya dikelola dari halaman masing-masing.

1. Buka `index.html` atau salinan halamannya di GitHub Pages.
2. Ubah **Nama Produk**, **Harga**, **Brand**, **Kota**, dan audiens. Poster
   berubah melalui live preview.
3. Lengkapi Brand Kit lanjutan bila ada: kategori bisnis/instansi, CTA default,
   handle/kontak, warna brand khusus, contoh gaya bahasa, dan larangan klaim.
4. Tambahkan foto produk bila diperlukan. Pada mode demo foto hanya diproses
   di perangkat. Pada mode AI bergambar Gemini, foto dapat dikirim sebagai
   referensi langsung ke provider bila pengguna menjalankan generate gambar.
5. Pilih satu dari enam varian desain yang ditampilkan.
6. Pilih platform, nada bahasa, dan palet warna awal.
7. **Pilih Mode** di halaman Mode: **DEMO** (tanpa konfigurasi), **WebLLM**
   (AI lokal bawaan; pilih model 1,5B/3B lalu Muat Model sekali), **AI Text
   Generate** (hanya form teks), **AI Text + Image Generate** atau **FULL AI**
   (form teks dan gambar). Dropdown langsung berlaku; kredensial/model baru
   dipakai setelah **Simpan AI Text** / **Simpan AI Image** ditekan (ada
   penanda perubahan yang belum disimpan per grup). Untuk BYOK: pilih Gemini atau OpenAI-compatible,
   isi API key dan model teks, lalu gunakan **Tes Koneksi**.
8. **AI Gambar dalam mode Text + Image / FULL AI:** pilih provider gambar
   secara independen — mengikuti provider teks, Gemini/OpenAI-compatible
   khusus, Cloudflare Workers AI, Hugging Face Inference, atau NVIDIA NIM.
   Isi hanya kredensial/model untuk provider yang dipilih. Poster dibuat
   langsung saat Generate/Visual Baru diklik (tanpa dialog konfirmasi) dan
   sistem hanya membuat **1 gambar per klik**.

Pengguna tidak perlu mengisi semua field di panel AI. Field yang tidak relevan
dengan mode/provider terpilih disembunyikan; base URL, model custom, dan
pratinjau prompt berada di bagian konfigurasi lanjutan.
9. Atur **Tanggal Publikasi** dan PIC, lalu klik **Generate Poster, Caption &
   Jadwalkan**.
10. Unduh poster sebagai PNG atau salin caption yang dipilih. Caption dapat
    dibuat ulang terpisah dengan **Caption Baru**; visual dapat dibuat ulang
    terpisah dengan **Visual Baru**.
11. Tandai konten *Sudah Tayang* setelah benar-benar diposting manual. Jadwal
    juga dapat diekspor sebagai JSON atau dikembalikan ke data demo dengan
    **Reset Demo**.

Tombol tema di header mengganti tema terang/gelap halaman. Pilihan tema
tersimpan di browser; pengunjung baru mengikuti setelan sistem. Tema halaman
tidak mengubah warna poster.

## Mode AI BYOK

Pengaturan AI berada pada halaman **Mode**. Satu dropdown memilih mode
(DEMO, WebLLM, AI Text Generate, AI Text + Image Generate, FULL AI) dan
langsung berlaku; form konfigurasi hanya tampil pada mode yang memerlukannya.
Kredensial dan model disimpan secara eksplisit lewat **Simpan AI Text** /
**Simpan AI Image**; masing-masing grup juga punya tes (koneksi jaringan
untuk teks, kesiapan konfigurasi tanpa kuota untuk gambar) dan hapus kunci
sendiri.

- **Gemini** adalah provider default. Isi API key Gemini, model teks, dan
  model gambar opsional.
- **OpenAI-compatible** dapat dipakai untuk Groq, OpenRouter, GitHub Models,
  atau layanan lain yang menyediakan endpoint kompatibel. Isi preset/base URL,
  API key, model teks, dan model gambar opsional bila didukung.
- AI teks dan AI gambar memakai konfigurasi terpisah. Hanya satu provider teks
  aktif dan satu provider gambar aktif pada satu waktu; keduanya dapat dipilih
  dari layanan yang berbeda.
- Provider gambar **Ikuti provider teks** memakai kredensial dan model gambar
  pada konfigurasi provider teks. Pilihan khusus gambar tersedia untuk Gemini,
  OpenAI-compatible, Cloudflare Workers AI (Account ID + token), Hugging Face
  Inference (token + model repo), dan NVIDIA NIM (API key + model).
- Model teks dan gambar dipilih dari dropdown yang disesuaikan dengan
  provider/preset. Pilih **Model lain / custom** untuk mengetik nama model
  manual bila model yang dipakai tidak ada di daftar.
- Mode DEMO dan WebLLM tidak menampilkan form provider sama sekali. Pada
  mode berbasis provider, satu provider teks dan satu provider gambar aktif.
- Bila provider teks belum siap tetapi mode bergambar dipilih, brief dibuat
  lokal secara deterministik lalu dikirim ke provider gambar. Bila AI teks
  siap pada mode AI Text, caption/brief AI tetap dipakai dan poster digambar
  engine lokal.
- **WebLLM** tertanam tanpa konfigurasi: pengguna memilih model ±1,5B/3B dan
  menyetujui unduhan pertama sekali per perangkat. WebLLM membuat caption dan
  direktur desain (layout/palet terpilih divalidasi terhadap allowlist);
  bila WebGPU tidak tersedia atau model gagal dimuat, sistem jatuh ke DEMO.
- Mode poster default adalah **AI Visual + Teks Akurat**: caption/brief dapat
  berasal dari AI teks atau brief lokal, model gambar membuat latar/ilustrasi,
  lalu engine lokal menimpakan nama produk, harga, periode, brand, CTA, dan
  kontak persis dari data pengguna.
- **AI Penuh** hanya aktif bila pengguna memilihnya secara eksplisit. Pada
  mode ini teks ikut dibuat model gambar, sehingga nama/harga/CTA dapat salah
  dan wajib diperiksa sebelum dipublikasikan.
- Bila kunci kosong/tidak valid, model belum diisi, kuota habis, CORS diblokir,
  atau respons provider tidak valid, sistem jatuh ke caption/poster lokal.

Pratinjau prompt tersedia di pengaturan AI agar pengguna dapat melihat konteks
Brand Kit dan brief yang akan dikirim ke provider pilihannya.

## Privasi dan penyimpanan data

- Login bersifat opsional. Tanpa akun, data hanya tersimpan lokal (Trial Publik v2.22).
  Penyimpanan database hanya tersedia bagi pengguna yang masuk (Fase C), dan hanya
  aktif setelah pemilik menjalankan skema Supabase pada bagian Fase C di bawah.
- Jadwal demo, tema, riwayat layout, dan pengaturan AI BYOK disimpan di
  `localStorage` browser perangkat pengguna.
- API key provider hanya berada di perangkat pengguna. Kunci tidak dikirim ke
  Content Automator, tidak disimpan ke database, tidak ditulis ke repository,
  dan tidak ikut diekspor bersama jadwal.
- Metadata jadwal hanya menyimpan label sumber caption/poster, label provider,
  nama model, mood, dan ringkasan alasan brief. Metadata tersebut tidak
  menyimpan API key.
- Panggilan AI dilakukan langsung dari browser pengguna ke provider pilihan
  pengguna. Prompt yang dikirim mengikuti pratinjau prompt dan Brand Kit.
- Pada mode demo, foto produk tidak diunggah. Bila generate gambar AI Gemini
  memakai referensi foto, foto tersebut dikirim langsung ke provider pilihan
  pengguna untuk proses pada klik itu.
- Tidak ada auto-posting. Pengguna mengunduh hasil lalu mempostingnya secara
  manual.

## Struktur file

| File | Fungsi |
|---|---|
| `index.html` | App shell bersidebar: halaman Studio (form kampanye, galeri varian poster, caption), Brand Kit, Mode (dropdown mode + konfigurasi BYOK + kartu WebLLM), Jadwal, Akun, dan Tentang & Privasi |
| `assets/js/config.js` | Versi aplikasi, palet bawaan, jadwal contoh, kunci `localStorage`, dan tautan masukan |
| `assets/js/color-utils.js` | Ekstraksi warna dominan dari logo/foto dan validasi/perbaikan kontras palet |
| `assets/js/layout-director.js` | Pemilihan layout otomatis berbasis isi brief + anti-berulang |
| `assets/js/poster-engine.js` | Engine poster lokal: 13 layout template, rasio Feed/Story, palet brand kustom terkontras, layout AI Visual/AI Penuh, varian otomatis, dan dukungan foto |
| `assets/js/caption-engine.js` | Caption dan hashtag template lokal per platform, nada, brand, kota, CTA, dan kontak |
| `assets/js/ai-provider.js` | Mode global, registri BYOK lokal, prompt builder Brand Kit, panggilan teks/gambar provider, validasi JSON, dan keamanan pesan error |
| `assets/js/webllm-engine.js` | WebLLM bawaan: deteksi WebGPU, lazy-load model, caption + direktur desain tervalidasi |
| `assets/js/scheduler.js` | Kalender lokal, antrean konten, filter tanggal, status tayang, dan metadata sumber hasil |
| `assets/js/supabase-client.js` | Fase C: sesi akun Supabase (Auth REST) dan sinkronisasi Brand Kit, jadwal, serta proyek ke PostgREST dengan RLS |
| `supabase/schema.sql` | Skema database Fase C untuk dijalankan pemilik di SQL Editor Supabase (tabel, RLS, trigger, bucket privat) |
| `assets/js/app.js` | Orkestrasi live preview, routing halaman sidebar, Brand Kit, pengaturan AI, fallback berlapis, regenerate terpisah, galeri, unduhan, ekspor JSON, dan tema |
| `assets/css/style.css` | Tema halaman dark/light dan seluruh gaya antarmuka |
| `backend/apps-script.js` | Arsip eksperimen backend pemilik; tidak terhubung ke UI publik v2.17 dan bukan fitur produksi |
| `backend/n8n-workflow.json` | Arsip kerangka workflow eksperimen; tidak dipakai oleh UI publik v2.17 |
| `PRIVACY.md` | Rincian data yang diproses lokal, dikirim ke provider pilihan pengguna, atau disimpan ke akun Supabase |
| `TROUBLESHOOTING.md` | Penanganan masalah CORS, kuota, kunci, WebGPU/WebLLM, login, dan unduhan |
| `AUDIT-FASE-E.md` | Audit Fase E: hasil pemeriksaan, temuan, dan checklist QA rilis v3.0 |

## Backend eksperimen (arsip)

Folder `backend/` masih dipertahankan sebagai arsip pengembangan pemilik,
tetapi file-file tersebut **tidak dihubungkan ke halaman publik saat ini** dan
tidak boleh dianggap sebagai fitur trial yang siap pakai. Integrasi publik
v2.22 berjalan langsung dari browser pengguna ke provider BYOK milik pengguna
atau model lokal WebLLM; tidak ada endpoint webhook pemilik yang terekspos.

## Batasan Trial Publik v2.22

- Poster tersedia dalam rasio Feed 4:5 (1080×1350) dan Story/Reels 9:16
  (1080×1920). Rasio 9:16 menyusun desain 4:5 di atas latar blur yang sama
  dengan safe-area vertikal.
- WebLLM membutuhkan browser dengan WebGPU dan unduhan model pertama
  (±1–2 GB, sekali per perangkat setelah disetujui). Tanpa WebGPU, mode
  WebLLM jatuh ke engine lokal.
- AI BYOK membutuhkan API key dan model yang valid dari pengguna.
- Provider/model yang dipilih pengguna dapat berubah syarat, kuota, atau
  dukungan CORS kapan saja.
- Provider teks-only menghasilkan caption/brief AI, tetapi poster tetap lokal.
- Mode AI Penuh dapat menghasilkan teks gambar yang salah; mode default yang
  aman adalah AI Visual + Teks Akurat.
- Jadwal tersimpan per browser dan perangkat; sinkronisasi ke akun Supabase
  bersifat manual setelah masuk.
- Sinkronisasi akun terbatas pada Brand Kit, jadwal, dan metadata proyek
  (setelah skema Supabase dijalankan); belum ada unggahan poster/aset ke
  cloud, riwayat proyek di UI, atau auto-posting.
- Pengguna harus memeriksa kembali nama produk, harga, periode, CTA, kontak,
  dan — khusus AI Penuh — seluruh teks pada gambar sebelum mempublikasikan
  konten.

## Fase C — Akun database Supabase (setup pemilik)

Kode Fase C sudah terpasang di UI (halaman **Akun**) dan `config.js` sudah
diisi dengan URL + anon/public key proyek **Peta Riau**
(`vwuofdphlgyjbscrwtrl`) — proyek yang sama dengan aplikasi peta riwayat,
termasuk berbagi user pool auth-nya. Anon key aman berada di frontend karena
RLS yang melindunginya — jangan pernah memakai `service_role` key di browser.

Satu langkah tersisa di sisi pemilik:

1. Jalankan seluruh isi [`supabase/schema.sql`](supabase/schema.sql) di
   **SQL Editor** proyek Peta Riau. Skema itu membuat tabel `profiles`,
   `brand_kits`, `projects`, dan `schedules`, mengaktifkan Row Level Security
   dengan kebijakan &ldquo;hanya pemilik&rdquo;, trigger profil otomatis,
   bucket privat `posters`, serta fungsi `delete_own_account()` untuk hapus
   akun. File ini idempoten (`if not exists` / drop policy seperlunya)
   sehingga tabel aplikasi peta yang sudah ada tidak tersentuh. Jalankan
   ulang file ini setelah pembaruan agar fungsi hapus akun tersedia.
2. Di **Authentication** proyek yang sama, pastikan provider Email aktif,
   lalu buat akun-akun yang diizinkan melalui **Users &gt; Add user**.
   Pendaftaran dari halaman Akun sengaja dinonaktifkan: hanya akun yang
   sudah ada di database yang bisa masuk.

Setelah aktif, pengguna yang akunya sudah dibuat pemilik dapat masuk dari
halaman Akun (atau tautan
&ldquo;Kelola akun&rdquo; di kaki sidebar), lalu:

- menyimpan dan memuat kembali Brand Kit dari halaman Akun;
- menyinkronkan jadwal lokal ke database, atau memuat jadwal akun
  (meminta konfirmasi karena daftar lokal akan diganti);
- setiap generate yang berhasil saat masuk juga menyimpan satu baris proyek
  (produk, harga, caption pilihan, thumbnail kecil, dan metadata varian);
- membuka **riwayat proyek**, memuatnya kembali ke Studio, atau menghapusnya;
- mengunduh seluruh data akun sebagai JSON (Brand Kit, proyek, jadwal);
- menghapus semua data cloud (akun tetap) atau menghapus akun permanen
  melalui konfirmasi ganda dan RPC `delete_own_account`.

Batas yang disengaja: kunci API AI (BYOK) **tidak pernah** disinkronkan ke
database — ia tetap hanya di `localStorage` perangkat. Berkas foto/poster
juga belum diunggah ke bucket `posters`; skema dan kebijakannya sudah
disiapkan untuk tahap aset berikutnya.

## Roadmap

Rencana lengkap v3.0 tersedia di [`V3.md`](V3.md), mencakup:

1. Fase A — Kredibilitas dan pembersihan permukaan publik.
2. Fase B — AI caption dan poster BYOK.
3. Fase C — Akun database Supabase.
4. Fase D — Otomatisasi poster dan WebLLM.
5. Fase E — QA, keamanan, dokumentasi, dan rilis v3.0.

Dokumen pendukung: [`PRIVACY.md`](PRIVACY.md),
[`TROUBLESHOOTING.md`](TROUBLESHOOTING.md), dan
[`AUDIT-FASE-E.md`](AUDIT-FASE-E.md) (hasil audit serta checklist QA Fase E).

## Riwayat versi

- **Fase E (belum dirilis) — pengelolaan data akun (F-05):** halaman Akun kini
  punya riwayat proyek dengan thumbnail, tombol **Muat ke Studio** dan hapus per
  proyek, ekspor seluruh data akun sebagai JSON, hapus semua data cloud, serta
  hapus akun permanen (konfirmasi ganda, RPC `delete_own_account`). Proyek baru
  menyimpan Brand Kit, rasio, CTA/kontak, ID jadwal, dan thumbnail kecil.
  Perbaikan Fase E lain: label aksesibilitas canvas/pratinjau prompt, klaim akun
  cloud yang jujur, dan penanganan gagal ekspor canvas. Perbaikan provider
  gambar: respons `artifacts[].base64` (NVIDIA NIM) kini dikenali, Imagen
  memakai rasio 3:4/9:16 (bukan 4:5 yang tidak didukung), dan daftar model
  Gemini pada pemeriksaan kesiapan memakai `pageSize=1000`. Kunci/token juga
  dibersihkan dari awalan `Bearer `, tanda kutip, spasi, dan karakter
  zero-width sebelum dipakai, dengan petunjuk tambahan pada field Hugging Face.
  Pesan model gated kini menyertakan tautan model dan status auto/manual.
  Probe Hugging Face tidak lagi menolak akun yang sudah disetujui lisensi model
  gated; inference mini menjadi bukti aksesnya.
- **v2.22 — Hugging Face: error dibedakan + probe berizin + saran fallback:**
  pesan error Hugging Face kini membedakan token tidak valid/kedaluwarsa,
  model gated, dan token tanpa izin inference. Periksa Kesiapan Image untuk
  HF memvalidasi token (`whoami-v2`), memeriksa status gated repo, lalu
  melakukan satu inference mini 256px sebagai bukti izin — kata
  “terverifikasi” hanya muncul bila ketiganya lulus. Saat generate gambar
  gagal, toast menyarankan provider gambar lain yang konfigurasinya siap.
- **v2.21 — Tanpa dialog konfirmasi gambar; status image terverifikasi:**
  dialog konfirmasi sebelum generate gambar dihapus (gambar dibuat langsung
  saat diklik, tetap 1 gambar per klik). **Periksa Kesiapan Image** kini
  memverifikasi nyata ke provider (kunci diterima dan model terdaftar dalam
  daftar model provider) tanpa memanggil generate; kata “terverifikasi”
  hanya muncul bila pemeriksaan itu berhasil, kegagalan dilaporkan apa
  adanya (kredensial ditolak, model tidak ditemukan, atau tidak terjangkau).
- **v2.20 — Panel Mode dirapikan per domain:** konfigurasi kini tersusun
  sebagai dua bagian utuh — **AI Text** dan **AI Image** — masing-masing
  berisi field, tombol simpan/tes/hapus, dan statusnya sendiri yang hanya
  muncul saat ada perubahan belum disimpan. Ringkasan panel menampilkan
  teks dan gambar sekaligus, dan tombol gambar dipertegas sebagai
  **Periksa Kesiapan Image** (tanpa memakai kuota).
- **v2.19 — Tombol AI dipisah per domain:** grup tombol Simpan/Tes/Hapus
  menjadi dua — **AI Text** (Simpan AI Text, Tes Koneksi Text, Hapus Kunci
  Text) dan **AI Image** (Simpan AI Image, Tes Kesiapan Image tanpa kuota,
  Hapus Kunci Image) — masing-masing dengan penanda perubahan belum
  tersimpan sendiri. Dropdown “Sumber Gambar Poster” dihapus karena
  pilihan poster lokal/visual/penuh sudah ditentukan dropdown Mode.
- **v2.18 — Fase D: menu Mode + WebLLM + otomatisasi poster:** halaman
  AI Provider menjadi **Mode** dengan satu dropdown (DEMO, WebLLM,
  AI Text Generate, AI Text + Image Generate, FULL AI) yang langsung
  berlaku; form konfigurasi hanya tampil pada mode yang membutuhkannya dan
  kredensial disimpan lewat **Simpan AI Provider**. WebLLM tertanam sebagai
  mode bawaan (pilih model 1,5B/3B, lazy-load setelah persetujuan unduhan)
  untuk caption dan direktur desain tervalidasi, dengan fallback DEMO.
  Poster kini mendukung rasio Feed 4:5 dan Story/Reels 9:16, ekstraksi
  warna otomatis dari logo/foto dengan validasi kontras, pemilihan layout
  otomatis anti-berulang, kartu foto Polaroid dengan crop fokus, dan
  ekspor paket ZIP (PNG + caption + metadata).
- **v2.17 — Pendaftaran akun ditutup:** tombol Daftar Akun Baru beserta
  jalur signup di modul akun dihapus. Halaman Akun kini hanya menyediakan
  Masuk/Keluar; akun hanya dapat dibuat pemilik melalui Supabase Auth
  (Authentication &gt; Users &gt; Add user).
- **v2.16 — Fase C terhubung ke proyek Peta Riau:** `SUPABASE_URL` dan anon
  key proyek `vwuofdphlgyjbscrwtrl` diisi pada `config.js` sehingga halaman
  Akun aktif sebagai formulir masuk/daftar nyata. Tabel Fase C dibuat
  pemilik dengan menjalankan `supabase/schema.sql` di SQL Editor proyek
  tersebut.
- **v2.15 — Fase C akun Supabase:** halaman Akun baru dengan masuk/daftar
  email opsional, status akun di kaki sidebar, serta sinkronisasi Brand Kit
  dan jadwal ke database, ditambah penyimpanan otomatis proyek hasil
  generate saat pengguna masuk. Modul berbicara langsung ke Supabase Auth
  dan PostgREST dari browser; `supabase/schema.sql` menyiapkan tabel, Row
  Level Security pemilik, dan bucket aset privat. Akun cloud hanya aktif
  setelah pemilik mengisi URL/anon key pada `config.js` — kunci BYOK tetap
  tidak pernah masuk database.
- **v2.14 — Tombol Portofolio & Ciutkan ditukar, rel seragam:** tombol
  Portofolio kini berada di atas tombol Ciutkan menu. Pada sidebar terciut,
  tombol Portofolio (dan tombol ciut) berbentuk kotak 1:1 berukuran 44px,
  seragam dengan logo dan ikon navigasi lain.
- **v2.13 — Konten terpusat & mode sidebar diperjelas:** panel tiap halaman
  kini di tengah area konten (judul halaman sejajar lebar panelnya), tombol
  ciut sidebar selalu berada di bawah logo sistem — baik saat sidebar
  terbuka maupun terciut — dengan label &ldquo;Ciutkan menu&rdquo; /
  &ldquo;Tampilkan label&rdquo;, dan bagian mode di kaki sidebar dinyatakan
  sebagai status saja dengan tombol &ldquo;Atur Mode AI&rdquo; menuju sakelar
  sesungguhnya di halaman AI Provider.
- **v2.12 — Sidebar ciut & lebar konten seperlunya:** tombol ‹/› pada header
  sidebar menciutkan navigasi menjadi ikon saja di desktop (tersimpan lokal,
  tooltip + label aksesibel tetap ada), dan lebar isi halaman dibatasi per
  kebutuhan halaman agar panel tidak melebar memenuhi layar besar.
- **v2.11 — Rombak total UI bersidebar:** satu halaman panjang dipecah menjadi
  aplikasi dengan sidebar dan lima halaman terpisah — Studio satu layar
  (brief kiri, stage poster/caption kanan, varian sebagai filmstrip),
  Brand Kit dengan pratinjau identitas, AI Provider, Jadwal, serta Tentang
  &amp; Privasi yang benar-benar terpisah. Navigasi memakai hash routing
  (`#studio`, `#brand`, `#ai`, `#jadwal`, `#tentang`) agar tetap kompatibel
  dengan GitHub Pages; sidebar menjadi menu geser di layar kecil. Semua ID,
  fungsi BYOK, poster, caption, foto, dan jadwal lama dipertahankan.
- **v2.10 — Pengelompokan AI Gambar:** Sumber Gambar, Provider Gambar, dan
  Model Gambar (termasuk mode ikuti provider teks) kini berada bersama dalam
  subbagian AI Gambar Poster, bukan terpisah di atas dan di blok teks.
- **v2.9 — Panel AI disederhanakan:** pengguna cukup menyalakan sakelar
  AI Caption & Brief dan/atau AI Gambar Poster. Field provider yang tidak
  relevan disembunyikan secara progresif; pengguna tidak perlu mengisi
  semua konfigurasi BYOK.
- **v2.8 — AI teks dan AI gambar terpisah:** caption/brief dan poster image
  kini memakai registri provider BYOK masing-masing. Gambar dapat mengikuti
  provider teks atau memakai Gemini/OpenAI-compatible khusus, Cloudflare
  Workers AI, Hugging Face Inference, atau NVIDIA NIM secara terpisah.
- **v2.7 — Panel terpisah yang lebih ramah pengguna:** Brand Kit dan AI
  Provider (BYOK) dipindahkan keluar dari form kampanye menjadi panel
  mandiri di kolom kiri, sehingga alur brief, identitas brand, dan kunci AI
  lebih jelas dipahami.
- **v2.6 — Perbaikan tombol foto & model Gemini:** pemilih foto dibuat
  terlihat sebagai tombol penuh dengan ikon kamera SVG; katalog Gemini
  menempatkan `gemini-3.5-flash-lite` sebagai default/pilihan pertama.
- **v2.5 — Penyempurnaan BYOK:** model teks/gambar menjadi dropdown sesuai
  provider/preset dengan opsi custom manual, dan nilai bawaan form kampanye
  dihapus sehingga hanya placeholder redup yang tersisa.
- **v2.4 — Fase B AI BYOK:** registri provider lokal multi-provider dengan
  satu aktif, Gemini dan OpenAI-compatible, API key hanya di perangkat,
  Brand Kit lanjutan, prompt builder + pratinjau prompt, caption dan design
  brief AI, AI Visual + Teks Akurat satu gambar per generate, AI Penuh
  eksplisit, regenerate caption/visual terpisah, dan fallback lokal berlapis.
- **v2.3 — Fondasi v3.0 Fase A:** UI Mode Live/Webhook dan modal endpoint
  dihapus dari permukaan publik, klaim Drive/Slides/Sheets yang tidak aktif
  dibersihkan, status Demo Lokal dan roadmap ditampilkan jujur, lalu bagian
  Tentang/Privasi ditambahkan.
- **v2.2 — Poles Profesional:** metadata jadwal dihapus dari artwork poster,
  CTA memakai panah →, pemilih foto custom, label form gaya editorial, dan
  teks permukaan yang lebih jujur.
- **v2.1 — Template Modern:** palet bergradasi tiga warna, efek glow/grain,
  kartu kaca ber-shadow, stiker starburst, layout Duotone & Neo-Brutalism.
- **v2.0 — Trial Publik:** tema portofolio dark/light, enam varian poster
  multi-layout dengan rotasi, foto produk lokal, caption generik per
  brand/kota, ekspor JSON, dan tombol masukan.
- **v1.1 — Beta Demo:** live preview, tanggal dinamis, kalender bernavigasi,
  onboarding, reset demo, dan perbaikan URL backend eksperimen.
