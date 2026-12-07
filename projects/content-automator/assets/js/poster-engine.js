(function () {
  const cfg = window.ContentAutomatorConfig || {};
  const W = 1080;
  const H = 1350;
  const HEAD_FONT = "'Space Grotesk', 'Segoe UI', sans-serif";
  const BODY_FONT = "'Inter', 'Segoe UI', sans-serif";
  const RECENT_KEY = cfg.STORAGE_RECENT_LAYOUTS_KEY || "ca_recent_layouts_v1";

  // Palet poster bersifat independen dari tema UI (dark/light halaman).
  const PALETTES = [
    {
      id: "crimson", name: "Crimson Promo", badgeLabel: "PROMO SPESIAL",
      bgTop: "#7f1d1d", bgBottom: "#0f172a", accent: "#f87171", onAccent: "#111827",
      badgeBg: "#ef4444", badgeText: "#ffffff", cardBg: "rgba(15, 23, 42, 0.78)",
      text: "#f8fafc", sub: "#cbd5e1", muted: "#94a3b8", pillBg: "rgba(248, 250, 252, 0.12)", pillText: "#f8fafc"
    },
    {
      id: "slate", name: "Slate-Blue Tech", badgeLabel: "LAYANAN DIGITAL & FIBER",
      bgTop: "#0c4a6e", bgBottom: "#0f172a", accent: "#38bdf8", onAccent: "#082f49",
      badgeBg: "#0284c7", badgeText: "#ffffff", cardBg: "rgba(15, 23, 42, 0.8)",
      text: "#f8fafc", sub: "#cbd5e1", muted: "#94a3b8", pillBg: "rgba(248, 250, 252, 0.12)", pillText: "#f8fafc"
    },
    {
      id: "emerald", name: "Emerald Corporate", badgeLabel: "INFO & PENGUMUMAN",
      bgTop: "#064e3b", bgBottom: "#0f172a", accent: "#34d399", onAccent: "#052e16",
      badgeBg: "#10b981", badgeText: "#052e16", cardBg: "rgba(15, 23, 42, 0.8)",
      text: "#f8fafc", sub: "#cbd5e1", muted: "#94a3b8", pillBg: "rgba(248, 250, 252, 0.12)", pillText: "#f8fafc"
    },
    {
      id: "mono", name: "Mono Editorial", badgeLabel: "PROMO SPESIAL",
      bgTop: "#26262b", bgBottom: "#050505", accent: "#f4f4f5", onAccent: "#111113",
      badgeBg: "#f4f4f5", badgeText: "#111113", cardBg: "rgba(255, 255, 255, 0.08)",
      text: "#f4f4f5", sub: "#d4d4d8", muted: "#8b8b92", pillBg: "rgba(255, 255, 255, 0.1)", pillText: "#f4f4f5"
    },
    {
      id: "amber", name: "Warm Amber", badgeLabel: "PENAWARAN TERBAIK",
      bgTop: "#451a03", bgBottom: "#11100e", accent: "#f59e0b", onAccent: "#1c1005",
      badgeBg: "#f59e0b", badgeText: "#1c1005", cardBg: "rgba(0, 0, 0, 0.45)",
      text: "#fff7ed", sub: "#fed7aa", muted: "#fdba74", pillBg: "rgba(255, 247, 237, 0.12)", pillText: "#fff7ed"
    },
    {
      id: "light", name: "Light Editorial", badgeLabel: "INFO & PENGUMUMAN",
      bgTop: "#faf9f6", bgBottom: "#e9e6de", accent: "#111827", onAccent: "#ffffff",
      badgeBg: "#111827", badgeText: "#ffffff", cardBg: "rgba(255, 255, 255, 0.88)",
      text: "#171717", sub: "#44403c", muted: "#78716c", pillBg: "rgba(23, 23, 23, 0.08)", pillText: "#171717"
    }
  ];

  const TEMPLATE_TO_PALETTE = {
    "telkom-red": "crimson",
    "cyber-blue": "slate",
    "emerald-clean": "emerald"
  };

  const LAYOUTS = [
    { id: "hero", name: "Hero Tipografi" },
    { id: "harga-besar", name: "Harga Jadi Bintang" },
    { id: "split", name: "Teks + Panel Foto", photo: true },
    { id: "foto-penuh", name: "Foto Penuh + Scrim", photo: true },
    { id: "foto-atas", name: "Foto Atas + Teks", photo: true },
    { id: "editorial", name: "Editorial Minimalis" },
    { id: "kutipan", name: "Tipografi Kutipan" },
    { id: "stiker", name: "Stiker Promo" },
    { id: "kartu-bawah", name: "Kartu Bawah" },
    { id: "geometris", name: "Geometri Modern" }
  ];

  function getPalette(id) {
    return PALETTES.find((p) => p.id === id) || PALETTES[0];
  }

  function preferredPaletteId(data) {
    if (data && data.paletteId && getPalette(data.paletteId)) return data.paletteId;
    return TEMPLATE_TO_PALETTE[(data && data.template) || ""] || "crimson";
  }

  function setFont(ctx, weight, size, family) {
    ctx.font = `${weight} ${size}px ${family || BODY_FONT}`;
  }

  function wrapText(ctx, text, maxWidth) {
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
    return lines.length ? lines : [""];
  }

  function fitFont(ctx, text, maxWidth, startSize, minSize, weight, family) {
    let size = startSize;
    setFont(ctx, weight, size, family);
    while (ctx.measureText(text).width > maxWidth && size > minSize) {
      size -= 2;
      setFont(ctx, weight, size, family);
    }
    return size;
  }

  // Gambar teks (maks. maxLines) mulai dari baseline y; mengembalikan y setelah baris terakhir.
  function drawTextBlock(ctx, text, x, y, maxWidth, opts) {
    const o = Object.assign(
      { size: 32, minSize: 20, weight: "500", color: "#fff", family: BODY_FONT, lineHeight: 1.35, maxLines: 3, align: "left" },
      opts || {}
    );
    let size = o.size;
    let lines = [];
    while (size >= o.minSize) {
      setFont(ctx, o.weight, size, o.family);
      lines = wrapText(ctx, text, maxWidth);
      if (lines.length <= o.maxLines) break;
      size -= 2;
    }
    lines = lines.slice(0, o.maxLines);
    ctx.fillStyle = o.color;
    ctx.textAlign = o.align;
    let cursorY = y;
    lines.forEach((line) => {
      ctx.fillText(line, x, cursorY);
      cursorY += Math.round(size * o.lineHeight);
    });
    ctx.textAlign = "left";
    return cursorY - Math.round(size * o.lineHeight) + size; // baseline baris terakhir + ukuran fontnya
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function gradientBg(ctx, pal, horizontal) {
    const grad = horizontal
      ? ctx.createLinearGradient(0, 0, W, H)
      : ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.bgTop);
    grad.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function decorCircles(ctx, pal) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(960, 180, 320, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(110, 1220, 260, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFrame(ctx, pal) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.restore();
  }

  function badgeLabel(data, pal) {
    const brand = String((data && data.brand) || "").trim();
    return (brand || pal.badgeLabel || "PROMO").toUpperCase();
  }

  function drawBadge(ctx, data, pal, x, y, w) {
    const label = badgeLabel(data, pal);
    fillRoundRect(ctx, x, y, w, 56, 28, pal.badgeBg);
    const size = fitFont(ctx, label, w - 52, 24, 14, "bold", BODY_FONT);
    setFont(ctx, "bold", size, BODY_FONT);
    ctx.fillStyle = pal.badgeText;
    ctx.textAlign = "left";
    ctx.fillText(label, x + 32, y + 37);
  }

  function drawBadgeCentered(ctx, data, pal, centerX, y) {
    const label = badgeLabel(data, pal);
    const size = fitFont(ctx, label, 408, 24, 14, "bold", BODY_FONT);
    const w = Math.min(460, ctx.measureText(label).width + 64);
    const x = centerX - w / 2;
    fillRoundRect(ctx, x, y, w, 56, 28, pal.badgeBg);
    setFont(ctx, "bold", size, BODY_FONT);
    ctx.fillStyle = pal.badgeText;
    ctx.textAlign = "center";
    ctx.fillText(label, centerX, y + 37);
    ctx.textAlign = "left";
  }

  function drawPlatformPill(ctx, data, pal, x, y, w) {
    const text = String((data && data.platform) || "INSTAGRAM").toUpperCase();
    fillRoundRect(ctx, x, y, w, 56, 28, pal.pillBg);
    const size = fitFont(ctx, text, w - 34, 23, 13, "600", BODY_FONT);
    setFont(ctx, "600", size, BODY_FONT);
    ctx.fillStyle = pal.pillText;
    ctx.textAlign = "center";
    ctx.fillText(text, x + w / 2, y + 37);
    ctx.textAlign = "left";
  }

  function drawTopBadges(ctx, data, pal) {
    drawBadge(ctx, data, pal, 90, 105, 460);
    drawPlatformPill(ctx, data, pal, 760, 105, 230);
  }

  function drawPhotoCover(ctx, img, x, y, w, h) {
    if (!img) return false;
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    if (!sw || !sh) return false;
    const scale = Math.max(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 0);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
    return true;
  }

  function drawPriceCard(ctx, data, pal, x, y, w, h, compact) {
    fillRoundRect(ctx, x, y, w, h, 28, pal.cardBg);
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    roundRectPath(ctx, x, y, w, h, 28);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = pal.accent;
    setFont(ctx, "bold", compact ? 22 : 26, BODY_FONT);
    ctx.textAlign = "left";
    ctx.fillText("PENAWARAN TERBAIK", x + 50, y + (compact ? 48 : 62));

    const harga = String(data.harga || "Hubungi Kami");
    const hs = fitFont(ctx, harga, w - 100, compact ? 56 : 76, 30, "800", HEAD_FONT);
    setFont(ctx, "800", hs, HEAD_FONT);
    ctx.fillStyle = pal.text;
    ctx.fillText(harga, x + 50, y + (compact ? 116 : 158));

    const periode = `Berlaku: ${data.periode || "Periode Terbatas"}`;
    const ps = fitFont(ctx, periode, w - 100, compact ? 24 : 28, 17, "600", BODY_FONT);
    setFont(ctx, "600", ps, BODY_FONT);
    ctx.fillStyle = pal.muted;
    ctx.fillText(periode, x + 50, y + (compact ? h - 24 : h - 48));
  }

  function drawCTA(ctx, pal, x, y, w, label) {
    fillRoundRect(ctx, x, y, w, 78, 18, pal.accent);
    const text = label || "DAFTAR / INFO LEBIH LANJUT ->";
    const size = fitFont(ctx, text, w - 60, 30, 19, "800", BODY_FONT);
    setFont(ctx, "800", size, BODY_FONT);
    ctx.fillStyle = pal.onAccent;
    ctx.textAlign = "left";
    ctx.fillText(text, x + 38, y + 51);
  }

  function footerText(data) {
    const brand = String(data.brand || "").trim();
    return `Jadwal Tayang: ${data.tanggalTayang || "-"}${brand ? "  |  " + brand : ""}`;
  }

  function drawFooter(ctx, data, pal, x, y, align) {
    setFont(ctx, "500", 23, BODY_FONT);
    ctx.fillStyle = pal.muted;
    ctx.textAlign = align || "left";
    ctx.fillText(footerText(data), x, y);
    ctx.textAlign = "left";
  }

  function titleAndAudience(ctx, data, pal, x, y, maxW, titleSize, titleMin, audSize) {
    const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", x, y, maxW, {
      size: titleSize, minSize: titleMin, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.2, maxLines: 3
    });
    return drawTextBlock(ctx, `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`, x, afterTitle + 34, maxW, {
      size: audSize, minSize: 21, weight: "500", color: pal.sub, family: BODY_FONT, lineHeight: 1.35, maxLines: 3
    });
  }

  /* ---------------- Layouts ---------------- */

  const LAYOUT_FNS = {
    hero(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawTopBadges(ctx, data, pal);
      const after = titleAndAudience(ctx, data, pal, 90, 275, 900, 68, 40, 32);
      let boxY = Math.max(640, after + 28);
      if (boxY > 720) boxY = 720;
      drawPriceCard(ctx, data, pal, 90, boxY, 900, 270, false);
      drawCTA(ctx, pal, 90, 1025, 520);
      drawFooter(ctx, data, pal, 90, 1225);
    },

    "harga-besar"(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(W / 2, 430, 340, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawTopBadges(ctx, data, pal);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 900, 92, 40, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = pal.accent;
      ctx.textAlign = "center";
      ctx.fillText(harga, W / 2, 452);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(W / 2 - 90, 492, 180, 6);
      ctx.textAlign = "left";
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", W / 2, 600, 900, {
        size: 56, minSize: 34, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.2, maxLines: 3, align: "center"
      });
      const afterAud = drawTextBlock(ctx, `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`, W / 2, afterTitle + 30, 820, {
        size: 30, minSize: 21, weight: "500", color: pal.sub, family: BODY_FONT, lineHeight: 1.35, maxLines: 2, align: "center"
      });
      setFont(ctx, "600", 27, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.textAlign = "center";
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, W / 2, Math.min(afterAud + 58, 1010));
      ctx.textAlign = "left";
      drawCTA(ctx, pal, (W - 560) / 2, 1065, 560);
      drawFooter(ctx, data, pal, W / 2, 1225, "center");
    },

    split(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      const panelX = 625;
      if (data.photoSource && drawPhotoCover(ctx, data.photoSource, panelX, 0, W - panelX, H)) {
        ctx.fillStyle = pal.accent;
        ctx.fillRect(panelX - 6, 0, 6, H);
      } else {
        const grad = ctx.createLinearGradient(panelX, 0, W, H);
        grad.addColorStop(0, pal.accent);
        grad.addColorStop(1, pal.bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(panelX, 0, W - panelX, H);
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = pal.onAccent;
        ctx.beginPath();
        ctx.arc(W - 90, 1160, 240, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawBadge(ctx, data, pal, 80, 100, 400);
      const after = titleAndAudience(ctx, data, pal, 80, 255, 480, 56, 32, 28);
      let boxY = after + 30;
      if (boxY > 790) boxY = 790;
      drawPriceCard(ctx, data, pal, 80, boxY, 480, 240, true);
      drawCTA(ctx, pal, 80, 1065, 430);
      drawFooter(ctx, data, pal, 80, 1225);
    },

    "foto-penuh"(ctx, data, pal) {
      if (!(data.photoSource && drawPhotoCover(ctx, data.photoSource, 0, 0, W, H))) {
        gradientBg(ctx, pal, false);
        decorCircles(ctx, pal);
      }
      const scrim = ctx.createLinearGradient(0, 430, 0, H);
      scrim.addColorStop(0, "rgba(0, 0, 0, 0)");
      scrim.addColorStop(1, "rgba(0, 0, 0, 0.86)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 430, W, H - 430);

      // Badge + pill dengan latar gelap agar terbaca di atas foto apa pun.
      fillRoundRect(ctx, 90, 100, 460, 56, 28, pal.badgeBg);
      const bl = badgeLabel(data, pal);
      const bs = fitFont(ctx, bl, 408, 24, 14, "bold", BODY_FONT);
      setFont(ctx, "bold", bs, BODY_FONT);
      ctx.fillStyle = pal.badgeText;
      ctx.textAlign = "left";
      ctx.fillText(bl, 122, 137);
      fillRoundRect(ctx, 760, 100, 230, 56, 28, "rgba(0, 0, 0, 0.5)");
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(String(data.platform || "INSTAGRAM").toUpperCase(), 875, 137);
      ctx.textAlign = "left";

      const white = "#ffffff";
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", 90, 845, 900, {
        size: 64, minSize: 36, weight: "800", color: white, family: HEAD_FONT, lineHeight: 1.18, maxLines: 2
      });
      const afterAud = drawTextBlock(ctx, `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`, 90, afterTitle + 26, 880, {
        size: 30, minSize: 21, weight: "500", color: "#e5e5e5", family: BODY_FONT, lineHeight: 1.32, maxLines: 2
      });
      const pillY = Math.min(afterAud + 34, 1120);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 620, 40, 24, "800", HEAD_FONT);
      const pillW = Math.min(760, ctx.measureText(harga).width + 72);
      fillRoundRect(ctx, 90, pillY, pillW, 76, 38, pal.accent);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = pal.onAccent;
      ctx.fillText(harga, 126, pillY + 52);
      setFont(ctx, "600", 25, BODY_FONT);
      ctx.fillStyle = "#e5e5e5";
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 90, pillY + 124);
      if (pillY < 1060) drawCTA(ctx, pal, 560, pillY + 16, 430);
    },

    "foto-atas"(ctx, data, pal) {
      ctx.fillStyle = pal.bgBottom;
      ctx.fillRect(0, 0, W, H);
      if (!(data.photoSource && drawPhotoCover(ctx, data.photoSource, 0, 0, W, 560))) {
        gradientBg(ctx, pal, false);
        ctx.fillStyle = pal.bgBottom;
        ctx.fillRect(0, 560, W, H - 560);
        decorCircles(ctx, pal);
      }
      const gradFade = ctx.createLinearGradient(0, 380, 0, 560);
      gradFade.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradFade.addColorStop(1, pal.bgBottom);
      ctx.fillStyle = gradFade;
      ctx.fillRect(0, 380, W, 180);
      drawPlatformPill(ctx, data, pal, 760, 100, 230);
      drawBadge(ctx, data, pal, 90, 505, 460);
      const after = titleAndAudience(ctx, data, pal, 90, 665, 900, 58, 34, 30);
      let boxY = after + 26;
      if (boxY > 915) boxY = 915;
      drawPriceCard(ctx, data, pal, 90, boxY, 900, 190, true);
      const ctaY = Math.min(boxY + 215, 1130);
      drawCTA(ctx, pal, 90, ctaY, 520);
      drawFooter(ctx, data, pal, 90, 1245);
    },

    editorial(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      setFont(ctx, "bold", 26, BODY_FONT);
      ctx.fillStyle = pal.sub;
      ctx.textAlign = "left";
      ctx.fillText(badgeLabel(data, pal), 90, 140);
      ctx.textAlign = "right";
      ctx.fillStyle = pal.muted;
      ctx.fillText(String(data.platform || "INSTAGRAM").toUpperCase(), W - 90, 140);
      ctx.textAlign = "left";
      ctx.fillStyle = pal.accent;
      ctx.fillRect(90, 185, 120, 7);
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", 90, 350, 900, {
        size: 74, minSize: 40, weight: "600", color: pal.text, family: HEAD_FONT, lineHeight: 1.12, maxLines: 3
      });
      const afterAud = drawTextBlock(ctx, `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`, 90, afterTitle + 36, 860, {
        size: 32, minSize: 22, weight: "400", color: pal.sub, family: BODY_FONT, lineHeight: 1.4, maxLines: 2
      });
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 900, 88, 38, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = pal.accent;
      const priceY = Math.min(afterAud + 110, 1030);
      ctx.fillText(harga, 90, priceY);
      setFont(ctx, "500", 28, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 90, priceY + 52);
      setFont(ctx, "800", 30, BODY_FONT);
      ctx.fillStyle = pal.accent;
      ctx.fillText("DAFTAR / INFO LEBIH LANJUT ->", 90, 1180);
      drawFooter(ctx, data, pal, W - 90, 1180, "right");
    },

    kutipan(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawBadgeCentered(ctx, data, pal, W / 2, 120);
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = pal.accent;
      setFont(ctx, "800", 220, HEAD_FONT);
      ctx.textAlign = "center";
      ctx.fillText("“", W / 2, 430);
      ctx.restore();
      ctx.textAlign = "left";
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", W / 2, 560, 860, {
        size: 62, minSize: 36, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.22, maxLines: 3, align: "center"
      });
      const afterAud = drawTextBlock(ctx, `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`, W / 2, afterTitle + 28, 800, {
        size: 30, minSize: 21, weight: "500", color: pal.sub, family: BODY_FONT, lineHeight: 1.35, maxLines: 2, align: "center"
      });
      ctx.fillStyle = pal.accent;
      ctx.fillRect(W / 2 - 60, afterAud + 26, 120, 5);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 860, 74, 36, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = pal.text;
      ctx.textAlign = "center";
      ctx.fillText(harga, W / 2, afterAud + 140);
      setFont(ctx, "600", 26, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, W / 2, afterAud + 190);
      ctx.textAlign = "left";
      drawCTA(ctx, pal, (W - 560) / 2, 1080, 560);
      drawFooter(ctx, data, pal, W / 2, 1235, "center");
    },

    stiker(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = pal.accent;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(820 + i * 70, 250, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      drawTopBadges(ctx, data, pal);
      const after = titleAndAudience(ctx, data, pal, 90, 285, 760, 62, 36, 30);
      let boxY = after + 30;
      if (boxY > 760) boxY = 760;
      drawPriceCard(ctx, data, pal, 90, boxY, 560, 230, true);
      // Stiker harga miring
      ctx.save();
      ctx.translate(810, 905);
      ctx.rotate(-0.16);
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 175, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.onAccent;
      ctx.textAlign = "center";
      setFont(ctx, "bold", 24, BODY_FONT);
      ctx.fillText("HARGA", 0, -38);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 270, 52, 26, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillText(harga, 0, 22);
      const ps = fitFont(ctx, String(data.periode || "Terbatas"), 260, 23, 15, "600", BODY_FONT);
      setFont(ctx, "600", ps, BODY_FONT);
      ctx.fillText(String(data.periode || "Terbatas"), 0, 66);
      ctx.restore();
      ctx.textAlign = "left";
      drawCTA(ctx, pal, 90, 1065, 520);
      drawFooter(ctx, data, pal, 90, 1235);
    },

    "kartu-bawah"(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawTopBadges(ctx, data, pal);
      if (data.photoSource) drawPhotoCover(ctx, data.photoSource, 770, 220, 220, 340);
      titleAndAudience(ctx, data, pal, 90, 285, data.photoSource ? 620 : 900, 64, 38, 32);
      // Kartu bawah besar berisi harga + CTA.
      fillRoundRect(ctx, 70, 760, 940, 430, 32, pal.cardBg);
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 4;
      roundRectPath(ctx, 70, 760, 940, 430, 32);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = pal.accent;
      setFont(ctx, "bold", 27, BODY_FONT);
      ctx.fillText("PENAWARAN TERBAIK", 125, 845);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 830, 80, 36, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = pal.text;
      ctx.fillText(harga, 125, 955);
      setFont(ctx, "600", 28, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 125, 1010);
      drawCTA(ctx, pal, 125, 1055, 520);
      drawFooter(ctx, data, pal, 90, 1245);
    },

    geometris(ctx, data, pal) {
      gradientBg(ctx, pal, true);
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(1010, 130, 330, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(430, 900);
      ctx.lineTo(760, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawTopBadges(ctx, data, pal);
      const after = titleAndAudience(ctx, data, pal, 90, 300, 830, 66, 38, 31);
      let boxY = after + 30;
      if (boxY > 730) boxY = 730;
      drawPriceCard(ctx, data, pal, 90, boxY, 780, 260, false);
      drawCTA(ctx, pal, 470, 1065, 520);
      drawFooter(ctx, data, pal, 90, 1235);
    }
  };

  function layoutName(spec, data) {
    const layout = LAYOUTS.find((l) => l.id === spec.layoutId);
    if (!layout) return spec.layoutId;
    if (layout.photo && !(data && data.photoSource)) {
      return layout.name.replace("Foto", "Gradien");
    }
    return layout.name;
  }

  function defaultSpec(data) {
    return { layoutId: "hero", paletteId: preferredPaletteId(data || {}) };
  }

  function renderSpec(data, spec, canvas) {
    const target = canvas || document.getElementById("posterCanvas");
    if (!target) return null;
    target.width = W;
    target.height = H;
    const ctx = target.getContext("2d");
    const pal = getPalette((spec && spec.paletteId) || preferredPaletteId(data));
    const layoutId = (spec && spec.layoutId) || "hero";
    const fn = LAYOUT_FNS[layoutId] || LAYOUT_FNS.hero;
    fn(ctx, data || {}, pal);
    if (layoutId !== "foto-penuh") drawFrame(ctx, pal);
    return target.toDataURL("image/png");
  }

  function loadRecentLayouts() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id) => LAYOUTS.some((l) => l.id === id)) : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecentLayouts(ids) {
    try {
      const merged = loadRecentLayouts().concat(ids).slice(-10);
      localStorage.setItem(RECENT_KEY, JSON.stringify(merged));
    } catch (_) {}
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function generateVariants(data, count) {
    const wanted = count || 6;
    const hasPhoto = !!(data && data.photoSource);
    const recent = loadRecentLayouts();

    const candidates = shuffle(LAYOUTS).sort((a, b) => {
      const score = (l) => {
        let s = 0;
        if (recent.indexOf(l.id) >= 0) s += 10;
        if (l.photo && !hasPhoto) s += 4;
        if (!l.photo && hasPhoto) s += 1;
        return s;
      };
      return score(a) - score(b);
    });
    const chosenLayouts = candidates.slice(0, wanted);

    const preferred = preferredPaletteId(data || {});
    const otherPalettes = shuffle(PALETTES.filter((p) => p.id !== preferred));
    let otherIdx = 0;

    const variants = chosenLayouts.map((layout, i) => {
      const paletteId = i === 0 ? preferred : otherPalettes[otherIdx++ % otherPalettes.length].id;
      const spec = { layoutId: layout.id, paletteId: paletteId };
      const off = document.createElement("canvas");
      const dataUrl = renderSpec(data, spec, off);
      return {
        id: `VAR-${i + 1}-${layout.id}-${paletteId}`,
        spec: spec,
        layoutId: layout.id,
        paletteId: paletteId,
        layoutName: layoutName(spec, data),
        paletteName: getPalette(paletteId).name,
        dataUrl: dataUrl
      };
    });

    saveRecentLayouts(chosenLayouts.map((l) => l.id));
    return variants;
  }

  window.PosterEngine = {
    renderPoster(data, canvas, spec) {
      return renderSpec(data, spec || defaultSpec(data), canvas);
    },
    renderVariant(data, spec, canvas) {
      return renderSpec(data, spec, canvas);
    },
    generateVariants(data, count) {
      return generateVariants(data, count);
    },
    defaultSpec(data) {
      return defaultSpec(data);
    },
    getLayouts() {
      return LAYOUTS.slice();
    },
    getPalettes() {
      return PALETTES.slice();
    }
  };
})();
