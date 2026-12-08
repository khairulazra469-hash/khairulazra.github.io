# Troubleshooting — Content Automator (Trial Publik v2.22)

Pesan error aplikasi sengaja dibedakan menurut penyebabnya. Gunakan tabel di
bawah untuk mencocokkan gejala dengan solusi.

> Jangan pernah menempelkan API key ke laporan masalah, tangkapan layar publik,
> atau percakapan dengan pihak lain. Hapus kunci dari perangkat bila ragu.

## AI teks

| Gejala / pesan | Penyebab umum | Solusi |
|---|---|---|
| “API key … belum diisi” | Kunci belum disimpan untuk provider aktif | Isi kunci di grup **AI Text**, lalu klik **Simpan AI Text** |
| “Model teks … belum diisi” | Model kosong atau opsi custom kosong | Pilih model dari dropdown atau isi nama model persis |
| “API key ditolak atau tidak memiliki izin” (401/403) | Kunci salah, kedaluwarsa, atau model tidak diizinkan | Buat kunci baru di provider, periksa model, simpan ulang |
| “Model/endpoint tidak ditemukan” (404) | Nama model atau base URL salah | Periksa nama model persis dan base URL (akhiri dengan `/v1` bila provider meminta) |
| “Base URL … belum valid” | URL kosong atau bukan `https://` | Isi URL lengkap, mis. `https://api.groq.com/openai/v1` |
| “Kuota atau rate limit … habis” (429) | Kuota/limit provider tercapai | Tunggu, ganti model, atau pakai mode DEMO |
| “Tidak dapat menghubungi … (jaringan/CORS)” | Provider memblokir CORS dari browser atau jaringan mati | Coba provider lain yang mendukung CORS; periksa koneksi; lihat bagian CORS |
| “Respons AI tidak dapat dibaca sebagai JSON” | Model tidak mengikuti format JSON | Coba model lain atau ulangi; sistem otomatis jatuh ke caption lokal |
| “Caption AI belum lengkap (harus 3 variasi)” | Model mengembalikan kurang dari 3 caption | Ulangi atau ganti model; caption lokal tetap dipakai |
| “Design brief AI tidak memiliki visual prompt” | Respons brief tidak lengkap | Ulangi; poster lokal tetap dipakai |

**Tips:** tombol **Tes Koneksi Text** memanggil provider dengan prompt kecil dan
melaporkan hasil nyata. Tombol ini memakai isian form saat ini; klik **Simpan AI
Text** bila ingin konfigurasi itu dipakai untuk Generate.

## AI gambar

| Gejala / pesan | Penyebab umum | Solusi |
|---|---|---|
| “Izin generate gambar AI belum aktif” | Checkbox izin belum dicentang | Centang **Izinkan generate gambar AI** di grup **AI Image**, lalu simpan |
| “Model gambar … belum diisi” | Model gambar kosong | Pilih model gambar atau isi nama custom |
| “Kunci/token gambar … belum diisi” | Kredensial provider gambar kosong | Isi kredensial khusus gambar atau pilih provider lain |
| “Poster Lokal” / gambar tidak dipanggil | Mode teks-only atau `posterMode` lokal | Pilih mode **AI Text + Image Generate** atau **FULL AI** |
| “Provider tidak mengembalikan gambar…” | Model tidak mendukung output gambar / format respons berbeda | Coba model gambar lain atau provider lain; poster lokal tetap tersedia |
| “Gambar hasil AI tidak dapat dimuat di browser” | URL gambar memblokir hotlink/CORS | Unduh lewat provider lain atau pakai poster lokal |
| Unduh PNG/ZIP gagal | Canvas tercemar gambar lintas-origin | Pilih varian poster lokal atau provider gambar yang mengizinkan CORS |
| Hasil gambar selalu gagal di Hugging Face | Token/model bermasalah | Lihat bagian Hugging Face |

**Periksa Kesiapan Image** memverifikasi kunci dan model ke provider tanpa
membuat poster (khusus Hugging Face disertai satu inference mini 256 px). Kata
“terverifikasi” hanya muncul bila pemeriksaan itu benar-benar berhasil. Satu
klik generate selalu membuat **satu gambar** untuk menghemat kuota.

## Hugging Face

| Pesan | Arti | Tindakan |
|---|---|---|
| “Token Hugging Face tidak valid atau kedaluwarsa” | Token salah/kedaluwarsa | Buat token baru di `huggingface.co/settings/tokens` (Fine-grained, izin Inference) |
| “Model … gated/terbatas” | Lisensi model belum disetujui akun pemilik token | Buka halaman model, setujui syarat, coba lagi |
| “Token diterima, tetapi ditolak untuk inference/model ini” | Token tidak punya izin Inference/akses model | Aktifkan izin Inference atau pilih model yang dapat diakses |
| “Model sedang dimuat di server” (503) | Model cold start | Tunggu lalu coba lagi |

## CORS dan browser

Provider eksternal hanya dapat dipanggil dari browser bila mengizinkan CORS.
Gejalanya: pesan jaringan/CORS, atau permintaan gagal tanpa respons yang terbaca
di DevTools (tab Network). Yang dapat dilakukan:

1. Pakai provider/model yang memang mendukung pemanggilan dari browser.
2. Coba mode OpenAI-compatible hanya bila endpoint-nya mengizinkan CORS.
3. Jalankan **Tes Koneksi** untuk memastikan status nyata, bukan tebakan.
4. Bila tetap diblokir, gunakan DEMO/WebLLM atau provider lain. Content Automator
   tidak memiliki server perantara yang bisa memanggil provider untuk Anda.

## WebLLM / WebGPU

| Gejala | Solusi |
|---|---|
| “WebLLM tidak didukung … WebGPU tidak tersedia” | Pakai Chrome/Edge terbaru di perangkat yang mendukung WebGPU; mode DEMO tetap berfungsi |
| Model gagal dimuat | Periksa ruang disk/RAM dan koneksi; unduhan pertama ±1–2 GB; coba model 1,5B |
| Unduhan tidak dimulai | Model harus disetujui: klik **Muat Model** (persetujuan disimpan per perangkat) |
| Ingin menghemat ruang | Klik **Hapus Cache Model** di halaman Mode |
| Hasil caption aneh | Model kecil terbatas; caption lokal tetap tersedia sebagai cadangan |

## Login dan akun (Supabase)

| Gejala | Solusi |
|---|---|
| “Email atau kata sandi salah” | Hanya akun yang sudah dibuat pemilik yang dapat masuk; periksa email/kata sandi |
| “Tabel database … belum dibuat” | Pemilik harus menjalankan `supabase/schema.sql` di SQL Editor proyek Supabase |
| “Sesi akun kedaluwarsa” | Masuk ulang dari halaman Akun |
| “Akun cloud belum dikonfigurasi” | `SUPABASE_URL`/anon key kosong di `assets/js/config.js` |
| Data tidak muncul di perangkat lain | Tanpa akun, data hanya lokal; dengan akun, hanya Brand Kit/jadwal/metadata proyek yang tersinkron |

Jangan pernah memakai `service_role` key di frontend. Kunci yang dipakai aplikasi
hanya anon/publishable key, dan keamanannya bergantung pada Row Level Security.

## Data hilang atau tidak tersimpan

- Data trial tersimpan **per browser dan per perangkat** di `localStorage`.
  Mode incognito, pembersihan data situs, atau pembaruan privasi browser dapat
  menghapusnya.
- API key tidak ikut diekspor dan tidak tersinkron ke akun.
- Jadwal dari akun mengganti jadwal lokal setelah konfirmasi; ekspor JSON dulu
  bila ingin menyimpan salinan.
- Muat ulang halaman setelah menyimpan konfigurasi AI bila status tampak belum
  berubah.

## Unduhan

- **PNG:** pastikan poster sedang tampil di kanvas utama dan bukan varian AI
  yang gambarnya memblokir canvas.
- **Paket ZIP:** berisi PNG, caption terpilih, dan metadata JSON; API key tidak
  pernah ikut.
- **Ekspor JSON jadwal:** tersedia di halaman Jadwal.

## Masih bermasalah?

Sertakan informasi berikut saat melapor (tanpa API key):

- Mode yang aktif (DEMO/WebLLM/AI Text/AI Text + Image/FULL AI).
- Provider dan nama model (bukan kunci).
- Pesan error persis yang tampil.
- Browser dan versi.

Kontak: **khairulazra469@gmail.com**.
