(function () {
  const cfg = window.ContentAutomatorConfig || {};

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";

    words.forEach((word) => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);
    return lines;
  }

  // Kecilkan ukuran font sampai teks muat dalam maxWidth (tidak pernah
  // menggambar kata tunggal yang lebih lebar dari kanvas).
  function fitFontSize(ctx, text, maxWidth, startSize, minSize, weight) {
    let size = startSize;
    ctx.font = `${weight} ${size}px 'Segoe UI', sans-serif`;
    while (ctx.measureText(text).width > maxWidth && size > minSize) {
      size -= 2;
      ctx.font = `${weight} ${size}px 'Segoe UI', sans-serif`;
    }
    return size;
  }

  function renderPoster(data) {
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return null;

    // Resolusi internal HD 1080x1350 (Rasio 4:5 Feed Sosial Media)
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");

    const themes = cfg.POSTER_THEMES || {};
    const theme = themes[data.template] || themes["telkom-red"];

    // 1. Background Gradient
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // 2. Dekorasi Geometris Modern
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(960, 180, 320, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(110, 1220, 260, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Bingkai Luar Halus
    ctx.strokeStyle = "rgba(248, 250, 252, 0.18)";
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, 984, 1254);

    // 4. Badge Kategori Atas ({{label}}) — teks di-auto-fit ke lebar pill
    ctx.fillStyle = theme.badgeBg;
    roundRect(ctx, 90, 105, 460, 56, 28, true, false);
    ctx.fillStyle = theme.badgeText;
    const badgeSize = fitFontSize(ctx, theme.tagLabel, 408, 24, 15, "bold");
    ctx.font = `bold ${badgeSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(theme.tagLabel, 122, 141);

    // 5. Platform Pill di Kanan Atas
    ctx.fillStyle = "rgba(248, 250, 252, 0.12)";
    roundRect(ctx, 760, 105, 230, 56, 28, true, false);
    ctx.fillStyle = "#f8fafc";
    const platformText = (data.platform || "INSTAGRAM").toUpperCase();
    const platformSize = fitFontSize(ctx, platformText, 196, 23, 13, "600");
    ctx.font = `600 ${platformSize}px 'Segoe UI', sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(platformText, 875, 141);
    ctx.textAlign = "left";

    // 6. Judul Utama Produk ({{judul}})
    // Cari ukuran font terbesar yang membuat judul muat maks. 3 baris.
    const titleText = data.produk || "Nama Produk Promo";
    ctx.fillStyle = "#f8fafc";
    let titleSize = 68;
    let titleLines = [];
    while (titleSize >= 40) {
      ctx.font = `800 ${titleSize}px 'Segoe UI', sans-serif`;
      titleLines = wrapCanvasText(ctx, titleText, 900);
      if (titleLines.length <= 3) break;
      titleSize -= 4;
    }
    if (titleLines.length > 4) titleLines = titleLines.slice(0, 4);

    let cursorY = 275;
    const titleLineHeight = Math.round(titleSize * 1.22);
    titleLines.forEach((line) => {
      ctx.fillText(line, 90, cursorY);
      cursorY += titleLineHeight;
    });

    // 7. Subjudul Audiens ({{audiens}})
    cursorY += 14;
    ctx.fillStyle = "#cbd5e1";
    const audText = `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`;
    let audSize = 32;
    let audLines = [];
    while (audSize >= 24) {
      ctx.font = `500 ${audSize}px 'Segoe UI', sans-serif`;
      audLines = wrapCanvasText(ctx, audText, 880);
      if (audLines.length <= 2) break;
      audSize -= 2;
    }
    if (audLines.length > 3) audLines = audLines.slice(0, 3);
    audLines.forEach((line) => {
      ctx.fillText(line, 90, cursorY);
      cursorY += 44;
    });

    // 8. Kartu Sorotan Harga / Penawaran ({{harga}})
    // Posisi kartu mengikuti tinggi judul+audiens, dengan batas bawah aman
    // agar kartu tidak pernah menabrak tombol CTA di y=1025.
    let boxY = Math.max(640, cursorY + 28);
    if (boxY > 720) boxY = 720;
    ctx.fillStyle = theme.cardBg;
    roundRect(ctx, 90, boxY, 900, 270, 28, true, false);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 90, boxY, 900, 270, 28, false, true);

    ctx.fillStyle = theme.accent;
    ctx.font = "bold 26px 'Segoe UI', sans-serif";
    ctx.fillText("PENAWARAN TERBAIK", 140, boxY + 62);

    ctx.fillStyle = "#ffffff";
    const hargaText = String(data.harga || "Hubungi Kami");
    const hargaSize = fitFontSize(ctx, hargaText, 800, 76, 34, "800");
    ctx.font = `800 ${hargaSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(hargaText, 140, boxY + 158);

    ctx.fillStyle = "#94a3b8";
    const periodeText = `Berlaku: ${data.periode || "Periode Terbatas"}`;
    const periodeSize = fitFontSize(ctx, periodeText, 800, 28, 18, "600");
    ctx.font = `600 ${periodeSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(periodeText, 140, boxY + 222);

    // 9. Call-to-Action & Footer Otomatis
    ctx.fillStyle = theme.accent;
    roundRect(ctx, 90, 1025, 520, 78, 18, true, false);
    ctx.fillStyle = "#0f172a";
    const ctaText = "DAFTAR / INFO LEBIH LANJUT ->";
    const ctaSize = fitFontSize(ctx, ctaText, 460, 30, 20, "800");
    ctx.font = `800 ${ctaSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(ctaText, 128, 1074);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 24px 'Segoe UI', sans-serif";
    ctx.fillText(`Jadwal Tayang: ${data.tanggalTayang || "-"}  |  Template Engine v3.2`, 90, 1225);

    return canvas.toDataURL("image/png");
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x, y + h, x + w, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  window.PosterEngine = {
    renderPoster
  };
})();
