# Content Automator — Trial Publik v2.3

Content Automator adalah halaman ujicoba publik untuk membuat poster media
sosial, caption, dan antrean konten langsung dari browser. Versi ini merupakan
**Fase A dari roadmap v3.0** di [`V3.md`](V3.md): permukaan publik dibersihkan
dari fitur setengah jadi sebelum pengembangan AI dan akun database dimulai.

Pada versi ini, poster dan caption dibuat oleh engine lokal di browser. Jadwal
trial disimpan di `localStorage` perangkat pengguna. Belum ada akun cloud,
AI provider, WebLLM, maupun auto-posting yang aktif di halaman ini.

## Status fitur

| Fitur | Status |
|---|---|
| Poster template lokal dan live preview | Aktif |
| 6 varian poster dengan rotasi layout | Aktif |
| Foto produk lokal yang opsional | Aktif |
| 3 variasi caption template lokal | Aktif |
| Kalender dan antrean lokal di browser | Aktif |
| Unduh PNG dan ekspor jadwal JSON | Aktif |
| AI provider milik pengguna (BYOK) | Roadmap Fase B — belum aktif |
| Akun database Supabase | Roadmap Fase C — belum aktif |
| WebLLM sebagai caption + direktur desain | Roadmap Fase D — belum aktif |
| Auto-posting ke media sosial | Belum tersedia |

## Cara mencoba

1. Buka `index.html` atau salinan halamannya di GitHub Pages.
2. Ubah **Nama Produk**, **Harga**, **Brand**, **Kota**, dan audiens. Poster
   berubah melalui live preview.
3. Tambahkan foto produk bila diperlukan. Pada versi ini foto hanya diproses
   di perangkat dan tidak diunggah.
4. Pilih satu dari enam varian desain yang ditampilkan.
5. Pilih platform, nada bahasa, dan palet warna awal.
6. Atur **Tanggal Publikasi** dan PIC, lalu klik **Generate Poster, Caption &
   Jadwalkan**.
7. Unduh poster sebagai PNG atau salin caption yang dipilih.
8. Tandai konten *Sudah Tayang* setelah benar-benar diposting manual. Jadwal
   juga dapat diekspor sebagai JSON atau dikembalikan ke data demo dengan
   **Reset Demo**.

Tombol tema di header mengganti tema terang/gelap halaman. Pilihan tema
tersimpan di browser; pengunjung baru mengikuti setelan sistem. Tema halaman
tidak mengubah warna poster.

## Privasi dan penyimpanan data versi ini

- Tidak ada login atau database cloud pada Trial Publik v2.3.
- Jadwal demo, tema, status onboarding, dan riwayat layout terakhir disimpan
  di `localStorage` browser perangkat ini.
- Foto produk diproses lokal dan tidak disimpan setelah halaman ditutup.
- Tidak ada auto-posting. Pengguna mengunduh hasil lalu mempostingnya secara
  manual.
- Roadmap v3.0 merencanakan API key hanya disimpan di perangkat pengguna dan
  data proyek hanya disimpan permanen bagi pengguna akun database.

## Struktur file

| File | Fungsi |
|---|---|
| `index.html` | Halaman utama, status trial, form, galeri varian, kalender, dan informasi privasi |
| `assets/js/config.js` | Versi aplikasi, palet bawaan, jadwal contoh, kunci `localStorage`, dan tautan masukan |
| `assets/js/poster-engine.js` | Engine poster lokal: 12 layout, palet bergradasi, glow/grain, rotasi varian, dan dukungan foto |
| `assets/js/caption-engine.js` | Caption dan hashtag template lokal per platform, nada, brand, dan kota |
| `assets/js/scheduler.js` | Kalender lokal, antrean konten, filter tanggal, dan status tayang |
| `assets/js/app.js` | Orkestrasi live preview, galeri varian, foto lokal, unduhan, ekspor JSON, tema, dan kalender |
| `assets/css/style.css` | Tema halaman dark/light dan seluruh gaya antarmuka |
| `backend/apps-script.js` | Arsip eksperimen backend pemilik; tidak terhubung ke UI publik v2.3 dan bukan fitur produksi |
| `backend/n8n-workflow.json` | Arsip kerangka workflow eksperimen; tidak dipakai oleh UI publik v2.3 |

## Backend eksperimen (arsip)

Folder `backend/` masih dipertahankan sebagai arsip pengembangan pemilik,
tetapi file-file tersebut **tidak dihubungkan ke halaman publik saat ini** dan
tidak boleh dianggap sebagai fitur trial yang siap pakai. Jalur webhook
publik telah dihapus dari UI dan JavaScript Trial v2.3 agar pengunjung tidak
mengisi endpoint atau menerima klaim integrasi yang belum menjadi bagian
produk publik.

Pengembangan integrasi publik berikutnya mengikuti roadmap v3.0: AI provider
milik pengguna secara BYOK, kemudian akun database, bukan webhook pemilik
yang terekspos ke pengunjung.

## Batasan Trial Publik v2.3

- Poster difokuskan pada format Instagram feed 1080×1350.
- Caption masih template lokal; hasil belum dibuat khusus oleh model AI.
- Jadwal hanya tersimpan per browser dan perangkat.
- Tidak ada sinkronisasi akun, cloud storage, atau auto-posting.
- Pengguna harus memeriksa kembali nama produk, harga, periode, dan CTA
  sebelum mempublikasikan konten.

## Roadmap

Rencana lengkap v3.0 tersedia di [`V3.md`](V3.md), mencakup:

1. Fase A — Kredibilitas dan pembersihan permukaan publik.
2. Fase B — AI caption dan poster BYOK.
3. Fase C — Akun database Supabase.
4. Fase D — Otomatisasi poster dan WebLLM.
5. Fase E — QA, keamanan, dokumentasi, dan rilis v3.0.

## Riwayat versi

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
