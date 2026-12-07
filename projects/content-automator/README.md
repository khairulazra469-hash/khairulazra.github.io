# Content Automator — Trial Publik v2.2

Generator konten media sosial **static web app** (HTML/CSS/JS murni, tanpa build,
tanpa login, tanpa server): isi brief kampanye → sistem membuat beberapa varian
poster Instagram feed → pilih desain → 3 variasi caption → simpan ke kalender
lokal. Sistem ini adalah bagian dari portofolio Khairul Azra di
`khairulazra.github.io`.

## Cara mencoba (tanpa setup)

1. Buka `index.html` (atau salinan halamannya di GitHub Pages).
2. Ubah **Nama Produk** dan **Harga** — poster langsung berubah (*live preview*).
   Tambahkan **Nama Brand/Kota** dan **foto produk** bila ada (foto diproses
   lokal di perangkat Anda, tidak pernah diunggah).
3. Sistem menampilkan 6 varian desain; klik varian yang disukai.
4. Pilih platform, nada bahasa, dan palet warna awal.
5. Atur **Tanggal Tayang** dan **PIC**, lalu klik **Generate Poster, Caption & Jadwalkan**.
6. **Unduh PNG** untuk poster, atau klik **Salin** pada caption yang dipilih.
7. Konten tersimpan di kalender browser — tandai *Sudah Tayang* saat benar-benar
   diposting manual, ekspor JSON sebagai cadangan, atau **Reset Demo** untuk
   kembali ke data contoh.

Tombol ☀/☾ di header mengganti tema terang/gelap halaman. Pilihan Anda tersimpan
di browser; pengunjung baru mengikuti setelan sistemnya (`prefers-color-scheme`).
Tema halaman **tidak** mengubah warna poster yang dihasilkan.

> Seluruh data (jadwal, varian terakhir, pilihan tema) tersimpan hanya di
> browser pengunjung (`localStorage`). Tidak ada data yang dikirim ke server.

## Struktur file

| File | Fungsi |
|---|---|
| `index.html` | Halaman utama (form, galeri varian, kalender, toggle tema) |
| `assets/js/config.js` | Palet bawaan, jadwal contoh, kunci `localStorage`, tautan masukan |
| `assets/js/poster-engine.js` | Engine poster multi-layout: palet bergradasi, glow & grain, 12 resep layout, rotasi varian, dukungan foto/duotone |
| `assets/js/caption-engine.js` | 3 template caption lokal per platform & nada, hashtag generik per brand/kota |
| `assets/js/scheduler.js` | Kalender + antrean + status tayang (localStorage) |
| `assets/js/app.js` | Orkestrasi: live preview, galeri varian, foto produk, unduhan, ekspor JSON, tema |
| `assets/css/style.css` | Tampilan mengikuti tema portofolio (dark/light), responsif HP |
| `backend/apps-script.js` | Backend Live opsional (pemilik): Gemini + Google Slides→PNG + Sheets |
| `backend/n8n-workflow.json` | Template workflow n8n (perlu penyesuaian — lihat catatan di bawah) |

## Mode Live (khusus pemilik, belum bagian dari trial publik)

Mode Live menghubungkan form ke **Google Apps Script** (Gemini AI caption,
Google Slides poster PNG, Google Sheets kalender) melalui menu
**Pengaturan Lanjutan → Endpoint API**. Pengguna trial publik tidak
membutuhkannya; Mode Demo di browser sudah berfungsi penuh.

Langkah menyiapkan `backend/apps-script.js`:

1. Buat Google Sheet bernama `Kalender_Konten` dengan header kolom:
   `Timestamp | Tanggal Tayang | Platform | Produk | Harga | PIC | Caption | Link Poster | ID Jadwal`
2. Buat template Google Slides berisi placeholder:
   `{{judul}}`, `{{harga}}`, `{{tanggal}}`, `{{audiens}}`
3. Isi `CONFIG` di `apps-script.js` (API key Gemini, ID template Slides, ID
   folder Drive output, ID Spreadsheet). **Jangan commit API key asli** —
   lebih aman simpan di *Script Properties* pada proyek Apps Script.
4. Deploy sebagai **Web app** (*Execute as: Me*, *Who has access: Anyone*),
   lalu tempel URL `/exec` ke halaman ini lewat menu Pengaturan Lanjutan.

Jika webhook gagal/tidak merespons (timeout 45 detik), halaman tetap menyimpan
poster, caption cadangan, dan jadwal **secara lokal** serta menampilkan banner
penjelasan — tidak ada hasil kerja yang hilang diam-diam.

Catatan: `backend/n8n-workflow.json` adalah kerangka alternatif. Sebelum
dipakai produksi, workflow tersebut masih perlu node *Merge* sebelum Sheets
dan node *Respond to Webhook* agar format responsnya sama dengan Apps Script
(`captions`, `posterBase64`, `posterDriveUrl`, `pngFileId`, `slideFileId`),
serta kredensial/ID Google yang diganti dengan milik sendiri.

## Batasan versi trial ini

- Fokus **Instagram feed 1080×1350** (Story/Reels dan video direncanakan berikutnya).
- Penjadwalan = kalender lokal + pengingat di dalam halaman (belum auto-posting
  ke Instagram/Facebook/TikTok).
- Data jadwal tersimpan per-browser (`localStorage`); gunakan **Ekspor JSON**
  sebagai cadangan. Akun pengguna, sinkronisasi, dan Brand Kit tersimpan di
  server adalah pengembangan lanjutan.
- Foto produk diproses lokal (maks. 8 MB, diturunkan kualitasnya di perangkat)
  dan tidak disimpan setelah halaman ditutup.

## Riwayat versi

- **v2.2 — Poles Profesional:** metadata jadwal dihapus dari artwork poster,
  CTA memakai panah →, pemilih foto custom, label form gaya editorial,
  teks permukaan yang jujur (tanpa klaim Drive AI yang belum aktif).
- **v2.1 — Template Modern:** palet bergradasi tiga warna, efek glow/grain,
  kartu kaca ber-shadow, stiker starburst, layout Duotone & Neo-Brutalism.
- **v2.0 — Trial Publik:** tema portofolio dark/light, 6 varian poster
  multi-layout dengan rotasi, foto produk lokal, caption generik per
  brand/kota, ekspor JSON, tombol masukan.
- **v1.1 — Beta Demo:** live preview, tanggal dinamis, kalender bernavigasi,
  fallback webhook aman, onboarding + reset demo, perbaikan URL Apps Script.
