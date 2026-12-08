# Audit Fase E — QA, Keamanan, dan Kesiapan Rilis v3.0

Tanggal audit: **8 Desember 2026**
Versi yang diaudit: **Trial Publik v2.22**
Lingkup: `projects/content-automator/` (`index.html`, 10 modul JS, `supabase/schema.sql`, dokumentasi).

Dokumen ini jujur membedakan **apa yang sudah diverifikasi** dari **apa yang masih
perlu diuji**. Audit statis tidak menggantikan pengujian browser, provider AI
nyata, dan dua akun Supabase.

## 1. Ringkasan hasil

| Area | Status |
|---|---|
| Sintaks seluruh modul JavaScript | ✅ Lulus (`node --check`, 10/10) |
| Integritas DOM statis (ID unik, handler, referensi `getElementById`) | ✅ Lulus |
| Pola berisiko (XSS via `innerHTML`, `eval`, URL `http://`, log sensitif, `service_role`) | ✅ Tidak ditemukan |
| Kebocoran API key ke prompt/status/ekspor | ✅ Lulus (unit test + pembacaan kode) |
| Sanitasi input konfigurasi provider | ✅ Lulus (base URL `javascript:`/`data:` ditolak) |
| Label aksesibilitas dasar | ✅ 2 temuan diperbaiki dalam audit ini |
| Klaim publik yang menyesatkan | ✅ 1 kontradiksi diperbaiki (akun cloud) |
| Hardening ekspor canvas | ✅ Diperbaiki (SecurityError ditangani) |
| CSP | ⚠️ Ditunda dengan keputusan tertulis (F-04) |
| Uji browser, provider live, isolasi dua akun Supabase | ❌ Belum dijalankan |
| Pengelolaan data akun (F-05) | ✅ Diimplementasikan; uji browser & skema live belum |

## 2. Metode

1. Membaca seluruh `index.html`, modul `assets/js/*.js`, dan `supabase/schema.sql`.
2. Menjalankan `node --check` pada setiap modul.
3. Skrip pemeriksaan: ID ganda, handler inline (`onclick`/`onchange`/…) yang tidak
   punya definisi, target literal `getElementById` yang tidak ada, URL `http://`.
4. Unit test `ai-provider.js` dengan `localStorage` tiruan:
   - base URL `javascript:` ditolak, `https://…` dinormalisasi;
   - API key tidak muncul di prompt preview maupun `describeSettings`;
   - pemetaan mode (demo/webllm/text/text-image/full);
   - parsing JSON berpagar markdown;
   - caption < 3 variasi dan brief tanpa `visualPrompt` ditolak.
5. Pencarian pola berisiko: `innerHTML`, `insertAdjacentHTML`, `eval`,
   `new Function`, `service_role`, `console.*`, `document.cookie`, `http://`.
6. Pemeriksaan aksesibilitas statis: kontrol tanpa label, `img` tanpa `alt`,
   tombol tanpa teks/`aria-label`, canvas tanpa label.

Tidak dilakukan: uji di browser sungguhan, panggilan ke provider AI, login ke
Supabase, uji perangkat seluler, uji pembaca layar, dan uji WebGPU/WebLLM.

## 3. Bukti pemeriksaan statis

| Pemeriksaan | Hasil |
|---|---|
| `node --check` 10 modul | 10 OK |
| ID di `index.html` | 177, tanpa duplikat |
| Handler inline | 39, semuanya terdefinisi di JS |
| Target literal `getElementById` | 79, semuanya ada di HTML/JS |
| `innerHTML` dengan data pengguna | Tidak ada — semua pemakaian hanya mengosongkan kontainer atau string statis |
| Teks pengguna dirender | Memakai `textContent` (`showToast`, kartu caption, antrean jadwal, chip warna) |
| `eval` / `new Function` | Tidak ada |
| `console.log/warn/error` | Tidak ada |
| `service_role` di frontend | Tidak ada |
| URL `http://` pada `src`/`href`/`fetch` | Tidak ada |
| `document.cookie` | Tidak ada |
| API key di `supabase-client.js` | Tidak ada — kunci hanya di `localStorage` lewat `ai-provider.js` |
| Skema RLS | `profiles`, `brand_kits`, `projects`, `schedules`, bucket `posters` semuanya memiliki kebijakan pemilik (`auth.uid()`) |
| Unit test `ai-provider.js` | 12/12 lulus (base URL berbahaya, kebocoran kunci, pembersihan token, mode, JSON, validasi caption/brief) |
| Unit test `supabase-client.js` (mock `fetch`) | 13/13 lulus: filter `user_id`, DELETE per tabel, ekspor tanpa token, RPC hapus akun, sesi dibersihkan |
| Uji jalur provider gambar (mock `fetch`/`Image`) | 6/6 provider menghasilkan gambar; Imagen memakai `3:4` (feed) dan `9:16` (story) |
| Uji probe Hugging Face (mock `fetch`) | 5/5 lulus: gated auto/manual yang sudah disetujui terverifikasi, gated tanpa akses ditolak, non-gated terverifikasi, token 401 ditolak |
| Versi CDN WebLLM | Dipin: `@mlc-ai/web-llm@0.2.78` |
| WebLLM dimuat di awal | Tidak — `import()` hanya dipanggil saat `loadModel()` |

## 4. Temuan audit

| ID | Tingkat | Temuan | Status |
|---|---|---|---|
| F-01 | Sedang | `index.html` dan README menyatakan “tidak memiliki akun cloud” padahal Fase C sudah aktif dan halaman Akun memakai Supabase. Klaim publik tidak jujur terhadap perilaku aktual. | ✅ Diperbaiki: teks Tentang/Privasi, catatan kaki sidebar, dan batasan README diperbarui. |
| F-02 | Rendah | `textarea#aiPromptPreview` dan `canvas#posterCanvas` tidak memiliki label aksesibel. | ✅ Diperbaiki: `aria-label` pada textarea dan `role="img"` + `aria-label` pada canvas. |
| F-03 | Rendah | Unduh PNG/ZIP memanggil `canvas.toDataURL()` tanpa penanganan; canvas yang tercemar gambar lintas-origin melempar `SecurityError` dan membuat tombol gagal tanpa penjelasan. | ✅ Diperbaiki: helper `canvasPngDataUrl()` dengan pesan jujur; `inpProduk` juga dicek null. |
| F-04 | Keputusan | CSP belum diterapkan. Aplikasi memakai banyak handler inline dan style inline, sedangkan WebLLM membutuhkan WebAssembly dan worker blob. CSP yang salah dapat mematahkan WebLLM di production. | ⚠️ Ditunda: kebijakan usulan ada di bagian 7; perlu diuji di browser sebelum dipasang. |
| F-05 | Sedang (produk) | UI belum menyediakan riwayat proyek, penghapusan proyek, ekspor data akun, atau penghapusan akun, padahal V3 §8.4 menargetkan pengelolaan data pengguna. | ✅ Diimplementasikan: riwayat proyek + thumbnail, muat ke Studio, hapus proyek, ekspor data akun JSON, hapus semua data cloud, dan hapus akun permanen via RPC `delete_own_account` (perlu skema terbaru + uji browser). |
| F-06 | Sedang (uji) | Isolasi data antar-akun Supabase belum diuji dengan dua akun nyata. Kebijakan RLS terlihat benar secara statis. | ❌ Belum diuji. |
| F-07 | Info | Google Fonts dimuat tanpa versi pin. Ini stylesheet font, bukan kode eksekusi; risiko berbeda dari CDN skrip. | ℹ️ Diterima/dicatat. |
| F-08 | Info (risiko diterima) | API key BYOK dan token sesi Supabase tersimpan di `localStorage` (wajarnya BYOK berbasis browser). XSS atau ekstensi jahat di origin yang sama dapat membacanya. Mitigasi: tidak ada injeksi HTML data pengguna, kunci tidak disimpan ke server, ada tombol hapus. | ℹ️ Didokumentasikan di `PRIVACY.md`. |
| F-09 | Sedang | `findImageInJson()` tidak mengenali kunci `base64`/`b64`, padahal NVIDIA NIM mengembalikan `artifacts[].base64` — generate gambar NVIDIA selalu gagal dengan “tidak mengembalikan gambar”. | ✅ Diperbaiki: `base64` dan `b64` ditambahkan ke daftar kunci; uji mock NVIDIA lulus. |
| F-10 | Rendah | Model Imagen dipanggil dengan `aspectRatio: "4:5"`, rasio yang tidak didukung API Imagen → permintaan ditolak provider. | ✅ Diperbaiki: `3:4` untuk feed dan `9:16` untuk Story/Reels. |
| F-11 | Rendah | Daftar model Gemini pada **Periksa Kesiapan Image** tidak meminta `pageSize`, sehingga model di halaman berikutnya bisa salah dianggap tidak ditemukan. | ✅ Diperbaiki: `pageSize=1000`. |
| F-12 | Rendah | Kunci/token disimpan apa adanya, sehingga copy-paste dengan awalan `Bearer `, tanda kutip, spasi, atau karakter zero-width menghasilkan header otorisasi rusak dan 401 dari provider. | ✅ Diperbaiki: `normalizeSecret()` membersihkan semua kunci/token; UI Hugging Face diberi petunjuk; pesan 401 diperjelas. |
| F-13 | Sedang | Probe Hugging Face menganggap flag `gated` pada repo berarti akun tidak punya akses; akun yang sudah menyetujui lisensi tetap ditolak. Pesan error juga tanpa tautan model. | ✅ Diperbaiki: status gated tidak lagi memblokir; inference mini menjadi bukti akses, dan pesan sukses/error memuat URL serta status auto/manual. |

## 5. Checklist keamanan & kualitas (V3 §9 Fase E)

| Item roadmap | Bukti | Status |
|---|---|---|
| Escape seluruh input pengguna yang dirender ke HTML | Tidak ada `innerHTML` berisi data pengguna; semua teks via `textContent` | ✅ (statis) |
| Validasi tipe/ukuran file gambar | Cek `image/*` + batas 8 MB; decode via `Image` | ✅ |
| Batasi dimensi dan ukuran file yang diproses | Foto ≤ 1600 px; referensi AI ≤ 1024 px; ekstraksi warna 72 px | ✅ |
| Pin versi CDN | WebLLM `0.2.78` | ✅ |
| Pertimbangkan CSP | Keputusan & kebijakan usulan (F-04) | ⚠️ Ditunda |
| Jangan memuat model WebLLM pada pemuatan awal | `index.html` tidak memuat WebLLM; `import()` lazy di `loadModel()` | ✅ |
| Jangan mencatat prompt sensitif/API key | Tidak ada `console.*`; pesan error diredaksi | ✅ |
| Uji aksesibilitas keyboard, fokus, kontras, label | Skip-link, `aria-live`, fokus judul halaman, label form ada; 2 label ditambahkan | ⚠️ Sebagian — kontras & alur keyboard perlu uji manual |
| Uji teks/harga/nama bisnis/CTA panjang | Belum | ❌ Manual |
| Uji poster tanpa foto, foto kecil, foto besar, transparan | Belum | ❌ Manual |
| Unduhan PNG & caption sesuai teks terlihat | Belum | ❌ Manual |

## 6. Matriks QA rilis (V3 §9)

Semua baris di bawah memerlukan browser dan konfigurasi nyata. Isi Status hanya
setelah benar-benar diuji.

| Skenario | Yang harus lolos | Status | Cara uji singkat |
|---|---|---|---|
| Anonim tanpa kunci | Demo lokal berfungsi; simpan cloud diarahkan ke login | ❌ Belum | Buka halaman tanpa login, kosongkan AI, generate, unduh PNG |
| Anonim + WebLLM didukung | Caption/direktur desain lokal bekerja atau fallback jelas | ❌ Belum | Chrome berWebGPU, Mode WebLLM, Muat Model 1,5B, generate |
| Anonim + WebLLM tidak didukung | Engine lokal tetap bekerja tanpa error fatal | ❌ Belum | Browser tanpa WebGPU, Mode WebLLM, generate |
| Provider teks-only valid | Caption AI berfungsi; poster lokal berfungsi | ❌ Belum | Isi kunci + model teks, Mode AI Text, generate |
| Provider teks + gambar valid | AI Visual + Teks Akurat; teks pasti tidak berubah | ❌ Belum | Mode AI Text + Image, bandingkan nama/harga/CTA poster |
| Kunci kosong/salah/kedaluwarsa | Pesan jelas + fallback lokal | ❌ Belum | Kosongkan/rusak kunci, generate |
| Kuota/rate limit | Pesan jelas + fallback lokal | ❌ Belum | Pakai kunci yang limitnya habis |
| CORS diblokir | Provider ditandai tidak dapat dipakai; tanpa klaim palsu | ❌ Belum | Coba provider yang memblokir CORS, cek DevTools |
| Pengguna akun | Proyek, Brand Kit, jadwal, aset disimpan/diambil/dihapus | ⚠️ Sebagian | Login, simpan/muat Brand Kit, sinkron jadwal, riwayat/hapus proyek, ekspor, hapus data/akun sudah ada di kode; uji browser & RPC live belum |
| Akun kedua | Tidak dapat mengakses data akun pertama | ❌ Belum | Dua akun, coba baca ID baris akun lain via API |
| Perangkat seluler | Form, pratinjau, galeri, unduhan tetap bisa dipakai | ❌ Belum | Uji lebar 360–430 px |
| Jaringan gagal sebagian | Tidak ada layar kosong; mode lokal tersedia | ❌ Belum | Offline setelah halaman dimuat, generate |

## 7. Keputusan CSP (F-04)

CSP belum dipasang karena GitHub Pages tidak mengirim header kustom dan aplikasi
masih bergantung pada handler/style inline serta `import()` WebLLM. Kebijakan
minimum yang perlu diuji bila CSP akan diaktifkan:

```text
default-src 'self';
script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src https://fonts.gstatic.com;
img-src 'self' data: blob: https:;
connect-src https:;
worker-src 'self' blob:;
media-src 'self' blob:;
object-src 'none';
base-uri 'self';
form-action 'self';
```

Catatan:

- `'unsafe-inline'` masih diperlukan oleh `onclick` dan style inline yang ada.
  Nilai CSP akan meningkat setelah handler dipindah ke `addEventListener`.
- `connect-src https:` cukup luas karena provider BYOK milik pengguna bisa
  berupa domain apa pun yang mereka masukkan.
- `frame-ancestors` tidak berlaku bila CSP dipasang lewat `<meta>`; itu butuh
  header respons.
- Uji wajib setelah pemasangan: DEMO, WebLLM (unduh + generate), satu provider
  teks, satu provider gambar, Supabase login, Google Fonts.
- Tanpa CSP, mitigasi yang sudah ada: tidak ada skrip pihak ketiga selain
  WebLLM (dipin) dan Google Fonts, tidak ada injeksi HTML data pengguna.

## 8. Yang sudah selesai vs. yang masih diperlukan untuk rilis v3.0

Selesai dalam audit ini:

- Dokumentasi rilis: `PRIVACY.md`, `TROUBLESHOOTING.md`, dan dokumen ini.
- Perbaikan klaim publik yang menyesatkan dan dua label aksesibilitas.
- Hardening ekspor canvas.

Masih diperlukan sebelum v3.0 dinyatakan siap:

1. Jalankan seluruh matriks QA di bagian 6 di browser desktop dan seluler.
2. Uji isolasi dua akun Supabase dengan API nyata (F-06).
3. Uji browser pengelolaan data akun yang sudah diimplementasikan (F-05):
   riwayat proyek + thumbnail, muat ke Studio, hapus proyek, ekspor JSON, hapus
   semua data, dan hapus akun via RPC setelah `schema.sql` terbaru dijalankan.
4. Putuskan CSP setelah uji browser (F-04).
5. Perbarui `V3.md` bagian status dan README setelah hasil uji diketahui.
6. Periksa ulang halaman live setelah deploy (versi, metadata, tautan dokumen).
