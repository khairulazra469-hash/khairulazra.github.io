(function () {
  function slugHashtag(text) {
    const cleaned = String(text || "")
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join("");
    return cleaned ? "#" + cleaned : "";
  }

  function generateLocalCaptions(data) {
    const brand = String(data.brand || "").trim();
    const kota = String(data.kota || "").trim();
    const produk = data.produk || (brand ? `Produk ${brand}` : "Produk Unggulan");
    const harga = data.harga || "penawaran spesial";
    const periode = data.periode || "bulan ini";
    const audiens = data.audiens || "Anda";
    const platform = data.platform || "Instagram";
    const nada = data.nada || "Santai & Ramah";
    const brandKit = data.brandKit || {};
    const cta = String(data.cta || brandKit.cta || "").trim();
    const kontak = String(data.kontak || brandKit.kontak || "").trim();
    const closingA = cta
      ? `${cta}${kontak ? ` — ${kontak}` : ""}!`
      : kontak
        ? `Hubungi kami di ${kontak} untuk info lebih lanjut!`
        : "Yuk amankan paketnya sekarang lewat tautan di bio atau hubungi tim kami!";
    const closingC = kontak
      ? `Info lebih lanjut: ${kontak}${cta ? ` • ${cta}` : ""}!`
      : "Info pendaftaran & cek jangkauan wilayah: DM kami sekarang!";

    const isTelkom = /telkom|indihome/i.test(`${brand} ${produk}`);
    let hashtagBase;
    if (isTelkom) {
      hashtagBase =
        platform === "TikTok"
          ? "#TelkomIndonesia #IndiHome #FYP #DigitalRiau #PromoInternet"
          : platform === "Facebook"
          ? "#TelkomIndonesia #TelkomPekanbaru #SolusiDigital #PromoTelkom"
          : "#TelkomIndonesia #IndiHome #InternetCepat #Pekanbaru #PromoSpesial";
    } else {
      const tags = [];
      const brandTag = slugHashtag(brand);
      const kotaTag = slugHashtag(kota);
      const produkTag = slugHashtag(produk.split(" ").slice(0, 2).join(" "));
      if (brandTag) tags.push(brandTag);
      if (kotaTag) tags.push(kotaTag);
      if (produkTag && produkTag !== brandTag) tags.push(produkTag);
      if (platform === "TikTok") tags.push("#FYP", "#PromoHariIni");
      else if (platform === "Facebook") tags.push("#InfoPromo");
      else tags.push("#PromoSpesial");
      hashtagBase = [...new Set(tags)].join(" ") || "#PromoSpesial #InfoPromo";
    }

    const salamA =
      nada.includes("Profesional")
        ? `Tingkatkan keandalan aktivitas digital ${audiens} bersama ${produk}${brand ? ` dari ${brand}` : ""}.`
        : nada.includes("Persuasif")
        ? `Jangan sampai ketinggalan! Kesempatan terbaik bagi ${audiens} untuk menikmati ${produk}!`
        : `Hai Sobat! Lagi cari solusi terbaik untuk ${audiens}? Kenalan dulu sama ${produk}!`;

    return [
      {
        opsi: "Opsi A",
        gaya: "Hook & Manfaat Utama",
        teks: `${salamA}\n\nNikmati performa maksimal dengan penawaran ${harga} (${periode}). Dirancang khusus agar aktivitas harian maupun pekerjaan berjalan lancar tanpa hambatan.\n\n${closingA}`,
        hashtags: hashtagBase
      },
      {
        opsi: "Opsi B",
        gaya: "Problem - Solution",
        teks: `Sering terganggu masalah yang sama setiap hari? Saatnya beralih ke ${produk}!\n\nDengan kualitas andal dan harga ${harga} selama ${periode}, ${audiens} bisa lebih fokus berkarya setiap saat.\n\nSimpan postingan ini dan bagikan ke rekan yang membutuhkan!`,
        hashtags: `${hashtagBase} #ProduktifTanpaBatas`
      },
      {
        opsi: "Opsi C",
        gaya: "Singkat, Padat & CTA",
        teks: `${produk} — Cuma ${harga}! (${periode})\n\nPilihan cerdas untuk ${audiens} yang mengutamakan kecepatan, stabilitas, dan kemudahan layanan dalam satu paket.\n\n${closingC}`,
        hashtags: `${hashtagBase} #InfoPromo`
      }
    ];
  }

  window.CaptionEngine = {
    generateLocalCaptions
  };
})();
