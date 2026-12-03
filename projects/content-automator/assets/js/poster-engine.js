(function () {
  const cfg = window.ContentAutomatorConfig || {};

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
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

    // 4. Badge Kategori Atas ({{label}})
    ctx.fillStyle = theme.badgeBg;
    roundRect(ctx, 90, 105, 460, 56, 28, true, false);
    ctx.fillStyle = theme.badgeText;
    ctx.font = "bold 24px 'Segoe UI', sans-serif";
    ctx.fillText(theme.tagLabel, 122, 141);

    // 5. Platform Pill di Kanan Atas
    ctx.fillStyle = "rgba(248, 250, 252, 0.12)";
    roundRect(ctx, 760, 105, 230, 56, 28, true, false);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 23px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText((data.platform || "INSTAGRAM").toUpperCase(), 875, 141);
    ctx.textAlign = "left";

    // 6. Judul Utama Produk ({{judul}})
    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 68px 'Segoe UI', sans-serif";
    const titleLines = wrapCanvasText(ctx, data.produk || "Nama Produk Promo", 900).slice(0, 3);
    let cursorY = 275;
    titleLines.forEach((line) => {
      ctx.fillText(line, 90, cursorY);
      cursorY += 84;
    });

    // 7. Subjudul Audiens ({{audiens}})
    cursorY += 16;
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 32px 'Segoe UI', sans-serif";
    const audText = `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`;
    const audLines = wrapCanvasText(ctx, audText, 880).slice(0, 2);
    audLines.forEach((line) => {
      ctx.fillText(line, 90, cursorY);
      cursorY += 44;
    });

    // 8. Kartu Sorotan Harga / Penawaran ({{harga}})
    const boxY = 670;
    ctx.fillStyle = theme.cardBg;
    roundRect(ctx, 90, boxY, 900, 270, 28, true, false);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 90, boxY, 900, 270, 28, false, true);

    ctx.fillStyle = theme.accent;
    ctx.font = "bold 26px 'Segoe UI', sans-serif";
    ctx.fillText("PENAWARAN TERBAIK", 140, boxY + 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 76px 'Segoe UI', sans-serif";
    ctx.fillText(data.harga || "Hubungi Kami", 140, boxY + 158);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 28px 'Segoe UI', sans-serif";
    ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 140, boxY + 222);

    // 9. Call-to-Action & Footer Otomatis
    ctx.fillStyle = theme.accent;
    roundRect(ctx, 90, 1025, 520, 78, 18, true, false);
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 30px 'Segoe UI', sans-serif";
    ctx.fillText("DAFTAR / INFO LEBIH LANJUT ->", 128, 1074);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 24px 'Segoe UI', sans-serif";
    ctx.fillText(`Jadwal Tayang: ${data.tanggalTayang || "-"}  |  Template Engine v3.2`, 90, 1225);

    return canvas.toDataURL("image/png");
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  window.PosterEngine = {
    renderPoster
  };
})();
