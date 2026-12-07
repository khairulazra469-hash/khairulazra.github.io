# Content Automator — Beta Demo v1.1

Generator konten media sosial **static web app** (HTML/CSS/JS murni, tanpa build
dan tanpa login): isi parameter kampanye → poster dibuat otomatis di Canvas →
3 variasi caption → simpan ke kalender konten lokal. Sistem ini adalah bagian
dari portofolio Khairul Azra di `khairulazra.github.io`.

## Cara mencoba (Mode Demo Publik — tanpa setup)

1. Buka `index.html` (atau salinan halamannya di GitHub Pages).
2. Ubah **Nama Produk** dan **Harga** — poster langsung berubah (*live preview*).
3. Pilih platform, nada bahasa, dan tema visual poster.
4. Atur **Tanggal Tayang** dan **PIC**, lalu klik **Generate Poster, Caption & Jadwalkan**.
5. **Unduh PNG** untuk poster, atau klik **Salin** pada caption yang dipilih.
6. Konten tersimpan di kalender (browser `localStorage`) — tandai *Sudah Tayang*
   saat benar-benar diposting manual, atau **Reset Demo** untuk kembali ke data contoh.

> Mode Demo tidak mengirim data apa pun ke server. Jadwal contoh dibuat relatif
> terhadap hari ini, jadi kalender selalu terlihat segar kapan pun dibuka.

## Struktur file

| File | Fungsi |
|---|---|
| `index.html` | Halaman utama (form, pratinjau poster, kalender) |
| `assets/js/config.js` | Tema poster, jadwal contoh, kunci `localStorage` |
| `assets/js/poster-engine.js` | Menggambar poster 1080×1350 di Canvas (auto-fit teks panjang) |
| `assets/js/caption-engine.js` | 3 template caption lokal per platform & nada |
| `assets/js/scheduler.js` | Kalender + antrean + status tayang (localStorage) |
| `assets/js/app.js` | Orkestrasi Demo/Live, unduhan PNG, salin caption, *live preview* |
| `assets/css/style.css` | Tampilan (responsif, termasuk layar HP) |
| `backend/apps-script.js` | Backend Live opsional: Gemini + Google Slides→PNG + Sheets |
| `backend/n8n-workflow.json` | Template workflow n8n (perlu penyesuaian — lihat catatan di bawah) |

## Mode Live (khusus pemilik, perlu setup)

Mode Live menghubungkan form ke **Google Apps Script** yang menjalankan
Gemini AI (caption), Google Slides (poster PNG), dan Google Sheets (kalender).
Pengguna publik tidak membutuhkannya; pemilik mengaktifkannya lewat menu
**Pengaturan Lanjutan → Endpoint API**.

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

Jika webhook gagal/tidak merespons, halaman tetap menyimpan poster, caption
cadangan, dan jadwal **secara lokal** serta menampilkan banner penjelasan —
tidak ada hasil kerja yang hilang diam-diam.

Catatan: `backend/n8n-workflow.json` adalah kerangka alternatif. Sebelum
dipakai produksi, workflow tersebut masih perlu node *Merge* sebelum Sheets
dan node *Respond to Webhook* agar format responsnya sama dengan Apps Script
(`captions`, `posterBase64`, `posterDriveUrl`, `pngFileId`, `slideFileId`),
serta kredensial/ID Google yang diganti dengan milik sendiri.

## Batasan versi beta ini

- Penjadwalan = kalender + pengingat di dalam halaman (belum auto-posting ke
  Instagram/Facebook/TikTok).
- Poster berukuran tetap 1080×1350 (feed 4:5); ukuran Story/Reels 1080×1920
  direncanakan pada pengembangan berikutnya.
- Data jadwal tersimpan per-browser (`localStorage`); tidak tersinkron antar
  perangkat pada Mode Demo.
