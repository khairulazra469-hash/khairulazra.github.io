window.ContentAutomatorConfig = {
  DEFAULT_WEBHOOK_URL:
    "https://script.google.com/macros/s/AKfycbwvX6h6gR8pZ4K-lF8L50u68H2o9m0-fH9G3jP2W0Z1bL8y1V0J7-Q4u-0H5eG3/exec",
  STORAGE_WEBHOOK_KEY: "ca_webhook_url_v1",
  STORAGE_MODE_KEY: "ca_engine_mode_v1",
  STORAGE_PASSCODE_KEY: "ca_live_passcode_v1",
  STORAGE_SCHEDULE_KEY: "ca_schedule_items_v1",

  POSTER_THEMES: {
    "telkom-red": {
      name: "Telkom Digital Crimson",
      bgTop: "#7f1d1d",
      bgBottom: "#0f172a",
      accent: "#f87171",
      badgeBg: "#ef4444",
      badgeText: "#ffffff",
      cardBg: "rgba(15, 23, 42, 0.78)",
      tagLabel: "PROMO SPESIAL TELKOM"
    },
    "cyber-blue": {
      name: "Modern Tech Slate-Blue",
      bgTop: "#0c4a6e",
      bgBottom: "#0f172a",
      accent: "#38bdf8",
      badgeBg: "#0284c7",
      badgeText: "#ffffff",
      cardBg: "rgba(15, 23, 42, 0.8)",
      tagLabel: "LAYANAN DIGITAL & FIBER"
    },
    "emerald-clean": {
      name: "Clean Corporate Emerald",
      bgTop: "#064e3b",
      bgBottom: "#0f172a",
      accent: "#34d399",
      badgeBg: "#10b981",
      badgeText: "#052e16",
      cardBg: "rgba(15, 23, 42, 0.8)",
      tagLabel: "INFORMASI & PENGUMUMAN"
    }
  },

  DEFAULT_SCHEDULES: [
    {
      id: "SCH-101",
      tanggal: "2026-12-05",
      platform: "Instagram",
      produk: "IndiHome Paket 50 Mbps",
      harga: "Rp299.000/bln",
      pic: "Khairul Azra",
      caption:
        "Wifi ngebut tanpa buffering untuk kerja & streaming seisi rumah! Mulai Rp299.000/bln. Daftar sekarang sebelum kuota promo habis! #IndiHome #TelkomIndonesia #InternetCepat",
      status: "scheduled"
    },
    {
      id: "SCH-102",
      tanggal: "2026-12-10",
      platform: "Facebook",
      produk: "Paket Bundling UMKM Digital",
      harga: "Diskon 20%",
      pic: "Tim Konten OJT",
      caption:
        "Tingkatkan produktivitas bisnis UMKM Anda dengan koneksi stabil dan layanan cloud terintegrasi dari Telkom. Hubungi kami untuk konsultasi gratis! #UMKMDigital #TelkomPekanbaru",
      status: "published"
    }
  ]
};
