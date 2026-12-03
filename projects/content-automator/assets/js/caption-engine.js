(function () {
  function generateLocalCaptions(data) {
    const produk = data.produk || "Layanan Digital Telkom";
    const harga = data.harga || "penawaran spesial";
    const periode = data.periode || "bulan ini";
    const audiens = data.audiens || "Anda";
    const platform = data.platform || "Instagram";
    const nada = data.nada || "Santai & Ramah";

    const hashtagBase =
      platform === "TikTok"
        ? "#TelkomIndonesia #IndiHome #FYP #DigitalRiau #PromoInternet"
        : platform === "Facebook"
        ? "#TelkomIndonesia #TelkomPekanbaru #SolusiDigital #PromoTelkom"
        : "#TelkomIndonesia #IndiHome #InternetCepat #Pekanbaru #PromoSpesial";

    const salamA =
      nada.includes("Profesional")
        ? `Tingkatkan keandalan aktivitas digital ${audiens} bersama ${produk}.`
        : nada.includes("Persuasif")
        ? `Jangan sampai ketinggalan! Kesempatan terbaik bagi ${audiens} untuk menikmati ${produk}!`
        : `Hai Sobat! Lagi cari solusi terbaik untuk ${audiens}? Kenalan dulu sama ${produk}!`;

    return [
      {
        opsi: "Opsi A",
        gaya: "Hook & Manfaat Utama",
        teks: `${salamA}\n\nNikmati performa maksimal dengan penawaran ${harga} (${periode}). Dirancang khusus agar aktivitas harian maupun pekerjaan berjalan lancar tanpa hambatan.\n\nYuk amankan paketnya sekarang lewat tautan di bio atau hubungi tim kami!`,
        hashtags: hashtagBase
      },
      {
        opsi: "Opsi B",
        gaya: "Problem - Solution",
        teks: `Sering terganggu koneksi lambat saat sedang produktif? Saatnya beralih ke ${produk}!\n\nDengan dukungan infrastruktur andal dan tarif ${harga} selama ${periode}, ${audiens} bisa lebih fokus berkarya dan terhubung setiap saat.\n\nSimpan postingan ini dan bagikan ke rekan yang membutuhkan!`,
        hashtags: `${hashtagBase} #ProduktifTanpaBatas`
      },
      {
        opsi: "Opsi C",
        gaya: "Singkat, Padat & CTA",
        teks: `${produk} — Cuma ${harga}! (${periode})\n\nPilihan cerdas untuk ${audiens} yang mengutamakan kecepatan, stabilitas, dan kemudahan layanan dalam satu paket.\n\nInfo pendaftaran & cek jangkauan wilayah: DM kami sekarang!`,
        hashtags: `${hashtagBase} #InfoPromo`
      }
    ];
  }

  window.CaptionEngine = {
    generateLocalCaptions
  };
})();
