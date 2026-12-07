(function () {
  const cfg = window.ContentAutomatorConfig || {};
  const W = 1080;
  const H = 1350;
  const RATIOS = {
    feed: { id: "feed", label: "Feed 4:5", w: 1080, h: 1350 },
    story: { id: "story", label: "Story/Reels 9:16", w: 1080, h: 1920 }
  };

  function ratioFor(spec, data) {
    const id =
      (spec && spec.ratio) || (data && data.ratio) || "feed";
    return RATIOS[id] || RATIOS.feed;
  }
  const HEAD_FONT = "'Space Grotesk', 'Segoe UI', sans-serif";
  const BODY_FONT = "'Inter', 'Segoe UI', sans-serif";
  const RECENT_KEY = cfg.STORAGE_RECENT_LAYOUTS_KEY || "ca_recent_layouts_v1";

  // Palet poster bersifat independen dari tema UI (dark/light halaman).
  const PALETTES = [
    {
      id: "crimson", name: "Crimson Promo", badgeLabel: "PROMO SPESIAL",
      bgTop: "#450a0a", bgMid: "#991b1b", bgBottom: "#0b1120", accent: "#fb7185", accent2: "#fb923c", onAccent: "#1c0a10",
      badgeBg: "#ef4444", badgeText: "#ffffff", cardBg: "rgba(15, 23, 42, 0.72)",
      text: "#f8fafc", sub: "#cbd5e1", muted: "#94a3b8", pillBg: "rgba(248, 250, 252, 0.12)", pillText: "#f8fafc"
    },
    {
      id: "slate", name: "Slate-Blue Tech", badgeLabel: "LAYANAN DIGITAL & FIBER",
      bgTop: "#082f49", bgMid: "#0369a1", bgBottom: "#020617", accent: "#38bdf8", accent2: "#818cf8", onAccent: "#082f49",
      badgeBg: "#0284c7", badgeText: "#ffffff", cardBg: "rgba(2, 6, 23, 0.72)",
      text: "#f8fafc", sub: "#cbd5e1", muted: "#94a3b8", pillBg: "rgba(248, 250, 252, 0.12)", pillText: "#f8fafc"
    },
    {
      id: "emerald", name: "Emerald Corporate", badgeLabel: "INFO & PENGUMUMAN",
      bgTop: "#022c22", bgMid: "#065f46", bgBottom: "#020617", accent: "#34d399", accent2: "#a3e635", onAccent: "#052e16",
      badgeBg: "#10b981", badgeText: "#052e16", cardBg: "rgba(2, 6, 23, 0.72)",
      text: "#f8fafc", sub: "#cbd5e1", muted: "#94a3b8", pillBg: "rgba(248, 250, 252, 0.12)", pillText: "#f8fafc"
    },
    {
      id: "mono", name: "Mono Editorial", badgeLabel: "PROMO SPESIAL",
      bgTop: "#27272a", bgMid: "#18181b", bgBottom: "#09090b", accent: "#fafafa", accent2: "#a1a1aa", onAccent: "#111113",
      badgeBg: "#f4f4f5", badgeText: "#111113", cardBg: "rgba(255, 255, 255, 0.08)",
      text: "#f4f4f5", sub: "#d4d4d8", muted: "#8b8b92", pillBg: "rgba(255, 255, 255, 0.1)", pillText: "#f4f4f5"
    },
    {
      id: "amber", name: "Warm Amber", badgeLabel: "PENAWARAN TERBAIK",
      bgTop: "#451a03", bgMid: "#92400e", bgBottom: "#11100e", accent: "#fbbf24", accent2: "#f97316", onAccent: "#1c1005",
      badgeBg: "#f59e0b", badgeText: "#1c1005", cardBg: "rgba(0, 0, 0, 0.45)",
      text: "#fff7ed", sub: "#fed7aa", muted: "#fdba74", pillBg: "rgba(255, 247, 237, 0.12)", pillText: "#fff7ed"
    },
    {
      id: "light", name: "Light Editorial", badgeLabel: "INFO & PENGUMUMAN",
      bgTop: "#ffffff", bgMid: "#f5efe6", bgBottom: "#e7e2d9", accent: "#111827", accent2: "#57534e", onAccent: "#ffffff",
      badgeBg: "#111827", badgeText: "#ffffff", cardBg: "rgba(255, 255, 255, 0.85)",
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
    { id: "geometris", name: "Geometri Modern" },
    { id: "duotone", name: "Foto Duotone Berani", photo: true },
    { id: "polaroid", name: "Kartu Foto Polaroid", photo: true },
    { id: "brutalis", name: "Neo-Brutalism" },
    { id: "ai-visual", name: "AI Visual + Teks Akurat", photo: true, aiOnly: true },
    { id: "ai-penuh", name: "AI Penuh (Eksperimental)", photo: true, aiOnly: true }
  ];

  function isHexColor(value) {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || "").trim());
  }

  function customBrandPalette(data) {
    const primary = String((data && (data.warnaUtama || (data.brandKit && data.brandKit.warnaUtama))) || "").trim();
    const accent = String((data && (data.warnaAksen || (data.brandKit && data.brandKit.warnaAksen))) || "").trim();
    if (!isHexColor(primary) || !isHexColor(accent)) return null;
    const base = PALETTES[0];
    const palette = Object.assign({}, base, {
      id: "brand-custom",
      name: "Warna Brand Kustom",
      bgTop: primary,
      bgMid: primary,
      bgBottom: "#111827",
      accent: accent,
      accent2: primary,
      badgeBg: accent,
      badgeText: "#111827",
      cardBg: "rgba(17, 24, 39, 0.78)"
    });
    // Validasi kontras: warna teks brand tidak boleh tenggelam di latarnya.
    if (window.ContentColorUtils && window.ContentColorUtils.ensurePaletteContrast) {
      return window.ContentColorUtils.ensurePaletteContrast(palette);
    }
    return palette;
  }

  function getPalette(id, data) {
    if (id === "brand-custom") return customBrandPalette(data || {}) || PALETTES[0];
    return PALETTES.find((p) => p.id === id) || PALETTES[0];
  }

  function preferredPaletteId(data) {
    if (data && data.paletteId === "brand-custom" && customBrandPalette(data)) return "brand-custom";
    if (data && data.useBrandColors && customBrandPalette(data)) return "brand-custom";
    if (data && data.paletteId && getPalette(data.paletteId, data)) return data.paletteId;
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
    grad.addColorStop(0.55, pal.bgMid || pal.bgTop);
    grad.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function accentGradient(ctx, x, y, w, pal) {
    const grad = ctx.createLinearGradient(x, y, x + Math.max(w, 1), y);
    grad.addColorStop(0, pal.accent);
    grad.addColorStop(1, pal.accent2 || pal.accent);
    return grad;
  }

  // Bola cahaya lembut (blur) — ciri khas poster modern, tanpa aset eksternal.
  function drawGlow(ctx, x, y, r, color, alpha) {
    ctx.save();
    try {
      ctx.filter = "blur(70px)";
    } catch (_) {}
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    try {
      ctx.filter = "none";
    } catch (_) {}
    ctx.restore();
  }

  function decorCircles(ctx, pal) {
    drawGlow(ctx, 940, 170, 300, pal.accent2 || pal.accent, 0.5);
    drawGlow(ctx, 120, 1230, 260, pal.accent, 0.4);
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(960, 180, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tekstur grain halus (dibuat sekali, diulang sebagai pola) agar hasil
  // cetak/digital terasa premium dan tidak datar.
  let grainPattern = null;
  function drawGrain(ctx) {
    try {
      if (!grainPattern) {
        const c = document.createElement("canvas");
        c.width = 140;
        c.height = 140;
        const g = c.getContext("2d");
        const imgData = g.createImageData(140, 140);
        let seed = 987654321;
        const rnd = () => {
          seed = (seed * 1664525 + 1013904223) % 4294967296;
          return seed / 4294967296;
        };
        for (let i = 0; i < imgData.data.length; i += 4) {
          const v = Math.floor(rnd() * 255);
          imgData.data[i] = v;
          imgData.data[i + 1] = v;
          imgData.data[i + 2] = v;
          imgData.data[i + 3] = Math.floor(rnd() * 255);
        }
        g.putImageData(imgData, 0, 0);
        grainPattern = ctx.createPattern(c, "repeat");
      }
      if (!grainPattern) return;
      ctx.save();
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } catch (_) {}
  }

  function drawStarburst(ctx, cx, cy, outerR, innerR, points, fill) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI * i) / points - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // Foto duotone: hitam-putih kontras ditimpa warna aksen — fallback gradasi
  // dengan pola yang sama bila tidak ada foto.
  function drawPhotoDuotone(ctx, img, pal) {
    if (img && drawPhotoCover(ctx, img, 0, 0, W, H, "grayscale(1) contrast(1.15) brightness(0.92)")) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = pal.accent;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return true;
    }
    gradientBg(ctx, pal, false);
    decorCircles(ctx, pal);
    return false;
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

  function drawPhotoCover(ctx, img, x, y, w, h, filterValue, focalY) {
    if (!img) return false;
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    if (!sw || !sh) return false;
    const scale = Math.max(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    // Crop pintar: titik fokus vertikal (0 atas, 1 bawah; default tengah)
    // menjaga wajah/subjek atas foto produk tetap terlihat.
    const fy = typeof focalY === "number" ? Math.max(0, Math.min(1, focalY)) : 0.5;
    const dy = y + (h - dh) * fy;
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 0);
    ctx.clip();
    if (filterValue) {
      try {
        ctx.filter = filterValue;
      } catch (_) {}
    }
    ctx.drawImage(img, x + (w - dw) / 2, dy, dw, dh);
    try {
      ctx.filter = "none";
    } catch (_) {}
    ctx.restore();
    return true;
  }

  function drawPriceCard(ctx, data, pal, x, y, w, h, compact) {
    // Kartu kaca: bayangan lembut + isi translusen + garis sorot di tepi atas.
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.38)";
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 18;
    roundRectPath(ctx, x, y, w, h, 28);
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    roundRectPath(ctx, x, y, w, h, 28);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 34, y + 3);
    ctx.lineTo(x + w - 34, y + 3);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = pal.accent;
    setFont(ctx, "bold", compact ? 22 : 26, BODY_FONT);
    ctx.textAlign = "left";
    ctx.fillText("PENAWARAN TERBAIK", x + 50, y + (compact ? 48 : 62));

    const harga = String(data.harga || "Hubungi Kami");
    const hs = fitFont(ctx, harga, w - 100, compact ? 56 : 76, 30, "800", HEAD_FONT);
    setFont(ctx, "800", hs, HEAD_FONT);
    ctx.fillStyle = accentGradient(ctx, x + 50, y, w - 100, pal);
    ctx.fillText(harga, x + 50, y + (compact ? 116 : 158));

    const periode = `Berlaku: ${data.periode || "Periode Terbatas"}`;
    const ps = fitFont(ctx, periode, w - 100, compact ? 24 : 28, 17, "600", BODY_FONT);
    setFont(ctx, "600", ps, BODY_FONT);
    ctx.fillStyle = pal.muted;
    ctx.fillText(periode, x + 50, y + (compact ? h - 24 : h - 48));
  }

  function ctaText(data) {
    const custom = String((data && (data.cta || (data.brandKit && data.brandKit.cta))) || "").trim();
    if (custom) return custom.toUpperCase();
    return "DAFTAR / INFO LEBIH LANJUT →";
  }

  function drawCTA(ctx, pal, x, y, w, label, data) {
    fillRoundRect(ctx, x, y, w, 78, 39, accentGradient(ctx, x, y, w, pal));
    const text = label || ctaText(data);
    const size = fitFont(ctx, text, w - 60, 30, 19, "800", BODY_FONT);
    setFont(ctx, "800", size, BODY_FONT);
    ctx.fillStyle = pal.onAccent;
    ctx.textAlign = "left";
    ctx.fillText(text, x + 38, y + 51);
  }

  // Footer poster hanya berisi nama brand (bila ada) — metadata internal
  // seperti tanggal penjadwalan tidak pernah dicetak ke artwork.
  function footerText(data) {
    return String((data && data.brand) || "").trim().toUpperCase();
  }

  function drawFooter(ctx, data, pal, x, y, align) {
    const text = footerText(data);
    if (!text) return;
    setFont(ctx, "600", 22, BODY_FONT);
    ctx.fillStyle = pal.muted;
    ctx.textAlign = align || "left";
    ctx.fillText(text, x, y);
    ctx.textAlign = "left";
  }

  function audienceText(data) {
    return String((data && data.audiens) || "").trim() || "kebutuhan digital Anda";
  }

  function titleAndAudience(ctx, data, pal, x, y, maxW, titleSize, titleMin, audSize) {
    const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", x, y, maxW, {
      size: titleSize, minSize: titleMin, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.2, maxLines: 3
    });
    return drawTextBlock(ctx, `${audienceText(data)}`, x, afterTitle + 34, maxW, {
      size: audSize, minSize: 21, weight: "500", color: pal.sub, family: BODY_FONT, lineHeight: 1.35, maxLines: 3
    });
  }

  /* ---------------- Layouts ---------------- */

  const LAYOUT_FNS = {
    hero(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawTopBadges(ctx, data, pal);
      ctx.fillStyle = accentGradient(ctx, 90, 232, 84, pal);
      ctx.fillRect(90, 232, 84, 9);
      const after = titleAndAudience(ctx, data, pal, 90, 285, 900, 78, 42, 32);
      let boxY = Math.max(640, after + 28);
      if (boxY > 720) boxY = 720;
      drawPriceCard(ctx, data, pal, 90, boxY, 900, 270, false);
      drawCTA(ctx, pal, 90, 1025, 520, null, data);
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
      // Teks raksasa ber-outline di latar (watermark kata kunci promo).
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2;
      setFont(ctx, "800", 168, HEAD_FONT);
      ctx.textAlign = "center";
      ctx.strokeText((data.brand || data.platform || "PROMO").toUpperCase(), W / 2, 1248);
      ctx.restore();
      drawTopBadges(ctx, data, pal);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 900, 98, 40, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = accentGradient(ctx, 90, 452, 900, pal);
      ctx.textAlign = "center";
      ctx.fillText(harga, W / 2, 452);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(W / 2 - 90, 492, 180, 6);
      ctx.textAlign = "left";
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", W / 2, 600, 900, {
        size: 56, minSize: 34, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.2, maxLines: 3, align: "center"
      });
      const afterAud = drawTextBlock(ctx, `${audienceText(data)}`, W / 2, afterTitle + 30, 820, {
        size: 30, minSize: 21, weight: "500", color: pal.sub, family: BODY_FONT, lineHeight: 1.35, maxLines: 2, align: "center"
      });
      setFont(ctx, "600", 27, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.textAlign = "center";
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, W / 2, Math.min(afterAud + 58, 1010));
      ctx.textAlign = "left";
      drawCTA(ctx, pal, (W - 560) / 2, 1065, 560, null, data);
      drawFooter(ctx, data, pal, W / 2, 1225, "center");
    },

    split(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      const panelX = 625;
      if (data.photoSource && drawPhotoCover(ctx, data.photoSource, panelX, 0, W - panelX, H)) {
        ctx.fillStyle = pal.accent;
        ctx.fillRect(panelX - 6, 0, 6, H);
        // Chip kaca melayang di atas foto.
        fillRoundRect(ctx, 660, 1085, 380, 148, 24, "rgba(0, 0, 0, 0.48)");
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        roundRectPath(ctx, 660, 1085, 380, 148, 24);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = pal.accent;
        setFont(ctx, "bold", 22, BODY_FONT);
        ctx.textAlign = "left";
        ctx.fillText("HARGA", 700, 1132);
        const chipHarga = String(data.harga || "Hubungi Kami");
        const cs = fitFont(ctx, chipHarga, 300, 42, 22, "800", HEAD_FONT);
        setFont(ctx, "800", cs, HEAD_FONT);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(chipHarga, 700, 1188);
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
      drawCTA(ctx, pal, 80, 1065, 430, null, data);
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
      const afterAud = drawTextBlock(ctx, `${audienceText(data)}`, 90, afterTitle + 26, 880, {
        size: 30, minSize: 21, weight: "500", color: "#e5e5e5", family: BODY_FONT, lineHeight: 1.32, maxLines: 2
      });
      const pillY = Math.min(afterAud + 34, 1120);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 620, 40, 24, "800", HEAD_FONT);
      const pillW = Math.min(760, ctx.measureText(harga).width + 72);
      // Pil kaca gelap di atas foto, tepi terang tipis.
      fillRoundRect(ctx, 90, pillY, pillW, 76, 38, "rgba(0, 0, 0, 0.48)");
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      roundRectPath(ctx, 90, pillY, pillW, 76, 38);
      ctx.stroke();
      ctx.restore();
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(harga, 126, pillY + 52);
      setFont(ctx, "600", 25, BODY_FONT);
      ctx.fillStyle = "#e5e5e5";
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 90, pillY + 124);
      if (pillY < 1060) drawCTA(ctx, pal, 560, pillY + 16, 430, null, data);
    },

    "foto-atas"(ctx, data, pal) {
      ctx.fillStyle = pal.bgBottom;
      ctx.fillRect(0, 0, W, H);
      if (!(data.photoSource && drawPhotoCover(ctx, data.photoSource, 0, 0, W, 560, null, 0.35))) {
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
      // Chip kaca “berlaku” melayang di pertemuan foto dan teks.
      fillRoundRect(ctx, 618, 462, 372, 116, 24, "rgba(0, 0, 0, 0.48)");
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      roundRectPath(ctx, 618, 462, 372, 116, 24);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = pal.accent;
      setFont(ctx, "bold", 20, BODY_FONT);
      ctx.textAlign = "left";
      ctx.fillText("BERLAKU", 654, 505);
      const chipPeriode = String(data.periode || "Periode Terbatas");
      const cps = fitFont(ctx, chipPeriode, 300, 30, 18, "700", HEAD_FONT);
      setFont(ctx, "700", cps, HEAD_FONT);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(chipPeriode, 654, 548);
      drawPlatformPill(ctx, data, pal, 760, 100, 230);
      drawBadge(ctx, data, pal, 90, 505, 460);
      const after = titleAndAudience(ctx, data, pal, 90, 665, 900, 58, 34, 30);
      let boxY = after + 26;
      if (boxY > 915) boxY = 915;
      drawPriceCard(ctx, data, pal, 90, boxY, 900, 190, true);
      const ctaY = Math.min(boxY + 215, 1130);
      drawCTA(ctx, pal, 90, ctaY, 520, null, data);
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
      // Angka raksasa ber-outline di kanan bawah (di luar jalur teks).
      ctx.save();
      ctx.globalAlpha = 0.13;
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2;
      setFont(ctx, "800", 185, HEAD_FONT);
      ctx.textAlign = "right";
      ctx.strokeText("01", W - 70, 1115);
      ctx.restore();
      ctx.textAlign = "left";
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", 90, 350, 900, {
        size: 74, minSize: 40, weight: "600", color: pal.text, family: HEAD_FONT, lineHeight: 1.12, maxLines: 3
      });
      const afterAud = drawTextBlock(ctx, `${audienceText(data)}`, 90, afterTitle + 36, 860, {
        size: 32, minSize: 22, weight: "400", color: pal.sub, family: BODY_FONT, lineHeight: 1.4, maxLines: 2
      });
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 900, 92, 38, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      const priceY = Math.min(afterAud + 110, 1030);
      ctx.fillStyle = accentGradient(ctx, 90, priceY, 700, pal);
      ctx.fillText(harga, 90, priceY);
      setFont(ctx, "500", 28, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 90, priceY + 52);
      setFont(ctx, "800", 30, BODY_FONT);
      ctx.fillStyle = pal.accent;
      ctx.fillText(ctaText(data), 90, 1180);
      drawFooter(ctx, data, pal, W - 90, 1180, "right");
    },

    kutipan(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawBadgeCentered(ctx, data, pal, W / 2, 120);
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = pal.accent;
      ctx.font = "800 300px 'Arial Black', 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("“", W / 2, 470);
      ctx.restore();
      ctx.textAlign = "left";
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", W / 2, 560, 860, {
        size: 62, minSize: 36, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.22, maxLines: 3, align: "center"
      });
      const afterAud = drawTextBlock(ctx, `${audienceText(data)}`, W / 2, afterTitle + 28, 800, {
        size: 30, minSize: 21, weight: "500", color: pal.sub, family: BODY_FONT, lineHeight: 1.35, maxLines: 2, align: "center"
      });
      ctx.fillStyle = pal.accent;
      ctx.fillRect(W / 2 - 60, afterAud + 26, 120, 5);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 860, 78, 36, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      const hargaW = ctx.measureText(harga).width;
      ctx.fillStyle = accentGradient(ctx, W / 2 - hargaW / 2, afterAud + 140, hargaW, pal);
      ctx.textAlign = "center";
      ctx.fillText(harga, W / 2, afterAud + 140);
      setFont(ctx, "600", 26, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, W / 2, afterAud + 190);
      ctx.textAlign = "left";
      drawCTA(ctx, pal, (W - 560) / 2, 1080, 560, null, data);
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
      drawStarburst(ctx, 0, 0, 192, 158, 14, accentGradient(ctx, -190, 0, 380, pal));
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
      drawCTA(ctx, pal, 90, 1065, 520, null, data);
      drawFooter(ctx, data, pal, 90, 1235);
    },

    "kartu-bawah"(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawTopBadges(ctx, data, pal);
      if (data.photoSource) {
        // Foto sebagai polaroid miring tipis di kanan atas.
        ctx.save();
        ctx.translate(880, 392);
        ctx.rotate(-0.05);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-118, -178, 236, 374);
        drawPhotoCover(ctx, data.photoSource, -108, -168, 216, 354);
        ctx.restore();
      }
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
      const hs = fitFont(ctx, harga, 830, 84, 36, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = accentGradient(ctx, 125, 955, 700, pal);
      ctx.fillText(harga, 125, 955);
      setFont(ctx, "600", 28, BODY_FONT);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 125, 1010);
      drawCTA(ctx, pal, 125, 1055, 520, null, data);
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
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(975, 150, 215, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(975, 150, 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawTopBadges(ctx, data, pal);
      const after = titleAndAudience(ctx, data, pal, 90, 300, 830, 66, 38, 31);
      let boxY = after + 30;
      if (boxY > 730) boxY = 730;
      drawPriceCard(ctx, data, pal, 90, boxY, 780, 260, false);
      drawCTA(ctx, pal, 470, 1065, 520, null, data);
      drawFooter(ctx, data, pal, 90, 1235);
    },

    duotone(ctx, data, pal) {
      drawPhotoDuotone(ctx, data.photoSource, pal);
      const scrim = ctx.createLinearGradient(0, 480, 0, H);
      scrim.addColorStop(0, "rgba(0, 0, 0, 0)");
      scrim.addColorStop(1, "rgba(0, 0, 0, 0.88)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 480, W, H - 480);
      drawTopBadges(ctx, data, pal);
      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", 90, 815, 900, {
        size: 68, minSize: 36, weight: "800", color: "#ffffff", family: HEAD_FONT, lineHeight: 1.14, maxLines: 2
      });
      const afterAud = drawTextBlock(ctx, `${audienceText(data)}`, 90, afterTitle + 24, 860, {
        size: 29, minSize: 21, weight: "500", color: "#e7e5e4", family: BODY_FONT, lineHeight: 1.3, maxLines: 2
      });
      const hargaY = afterAud + 66;
      // Titik aksen + harga besar.
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(108, hargaY - 14, 13, 0, Math.PI * 2);
      ctx.fill();
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, 780, 56, 28, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(harga, 140, hargaY);
      setFont(ctx, "600", 25, BODY_FONT);
      ctx.fillStyle = "#d6d3d1";
      const periodeY = hargaY + 44;
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 140, periodeY);
      if (periodeY < 1080) drawCTA(ctx, pal, 90, periodeY + 30, 520, null, data);
    },

    polaroid(ctx, data, pal) {
      gradientBg(ctx, pal, false);
      decorCircles(ctx, pal);
      drawTopBadges(ctx, data, pal);
      // Kartu foto putih sedikit miring di tengah atas, seperti foto cetak.
      ctx.save();
      ctx.translate(W / 2, 512);
      ctx.rotate(-0.035);
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 48;
      ctx.shadowOffsetY = 20;
      ctx.fillStyle = "#fdfcf8";
      roundRectPath(ctx, -330, -320, 660, 640, 14);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      let drew = false;
      if (data.photoSource) {
        drew = drawPhotoCover(ctx, data.photoSource, -292, -282, 584, 500, null, 0.38);
      }
      if (!drew) {
        const g = ctx.createLinearGradient(-292, -282, 292, 218);
        g.addColorStop(0, pal.accent);
        g.addColorStop(1, pal.bgBottom);
        ctx.fillStyle = g;
        ctx.fillRect(-292, -282, 584, 500);
        ctx.fillStyle = pal.onAccent;
        setFont(ctx, "800", 34, HEAD_FONT);
        ctx.textAlign = "center";
        ctx.fillText("FOTO PRODUK", 0, -10);
        ctx.textAlign = "left";
      }
      ctx.fillStyle = "#292524";
      setFont(ctx, "700", 30, BODY_FONT);
      ctx.textAlign = "center";
      ctx.fillText(String(data.brand || data.produk || "").slice(0, 28), 0, 278);
      ctx.textAlign = "left";
      ctx.restore();

      const after = drawTextBlock(ctx, data.produk || "Nama Produk Promo", 90, 905, 900, {
        size: 52, minSize: 32, weight: "800", color: pal.text, family: HEAD_FONT, lineHeight: 1.16, maxLines: 2, align: "center"
      });
      const pillY = Math.min(after + 24, 1068);
      drawCTA(ctx, pal, (W - 560) / 2, pillY, 560, null, data);
      drawFooter(ctx, data, pal, W / 2, 1235, "center");
    },

    brutalis(ctx, data, pal) {
      // Neo-brutalism: kertas terang, tinta hitam, blok warna, bayangan keras.
      ctx.fillStyle = "#f6f1e7";
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = "#111111";
      for (let gx = 760; gx <= 1020; gx += 52) {
        for (let gy = 70; gy <= 230; gy += 52) {
          ctx.beginPath();
          ctx.arc(gx, gy, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      const ink = "#111111";
      const label = badgeLabel(data, pal);
      const ls = fitFont(ctx, label, 380, 25, 14, "800", BODY_FONT);
      const lw = Math.min(460, ctx.measureText(label).width + 56);
      ctx.fillStyle = ink;
      ctx.fillRect(70, 85, lw, 58);
      setFont(ctx, "800", ls, BODY_FONT);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.fillText(label, 98, 124);
      ctx.textAlign = "right";
      ctx.fillStyle = ink;
      const ps2 = fitFont(ctx, String(data.platform || "INSTAGRAM").toUpperCase(), 240, 24, 14, "800", BODY_FONT);
      setFont(ctx, "800", ps2, BODY_FONT);
      ctx.fillText(String(data.platform || "INSTAGRAM").toUpperCase(), W - 70, 124);
      ctx.textAlign = "left";

      const afterTitle = drawTextBlock(ctx, data.produk || "Nama Produk Promo", 70, 330, 940, {
        size: 78, minSize: 40, weight: "800", color: ink, family: HEAD_FONT, lineHeight: 1.06, maxLines: 3
      });
      const afterAud = drawTextBlock(ctx, `${audienceText(data)}`, 70, afterTitle + 32, 880, {
        size: 31, minSize: 21, weight: "500", color: "#44403c", family: BODY_FONT, lineHeight: 1.35, maxLines: 2
      });

      let blockY = afterAud + 44;
      if (blockY > 820) blockY = 820;
      const blockW = 640;
      const blockH = 210;
      ctx.fillStyle = ink;
      ctx.fillRect(70 + 14, blockY + 14, blockW, blockH);
      ctx.fillStyle = accentGradient(ctx, 70, blockY, blockW, pal);
      ctx.fillRect(70, blockY, blockW, blockH);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.strokeRect(70, blockY, blockW, blockH);
      ctx.fillStyle = pal.onAccent;
      setFont(ctx, "800", 24, BODY_FONT);
      ctx.fillText("HARGA PROMO", 106, blockY + 52);
      const harga = String(data.harga || "Hubungi Kami");
      const hs = fitFont(ctx, harga, blockW - 72, 62, 30, "800", HEAD_FONT);
      setFont(ctx, "800", hs, HEAD_FONT);
      ctx.fillText(harga, 106, blockY + 126);
      setFont(ctx, "600", 25, BODY_FONT);
      ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 106, blockY + 170);

      // Label miring di sisi blok harga.
      ctx.save();
      ctx.translate(860, blockY + 105);
      ctx.rotate(0.16);
      ctx.fillStyle = ink;
      ctx.fillRect(-160, -54, 320, 108);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      setFont(ctx, "800", 26, BODY_FONT);
      ctx.fillText("PROMO", 0, -8);
      setFont(ctx, "600", 21, BODY_FONT);
      ctx.fillText(String(data.periode || "Terbatas"), 0, 28);
      ctx.restore();
      ctx.textAlign = "left";

      ctx.fillStyle = ink;
      ctx.fillRect(84, 1093, 520, 78);
      ctx.fillStyle = accentGradient(ctx, 70, 1079, 520, pal);
      ctx.fillRect(70, 1079, 520, 78);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.strokeRect(70, 1079, 520, 78);
      const cta = ctaText(data);
      const cs = fitFont(ctx, cta, 460, 29, 19, "800", BODY_FONT);
      setFont(ctx, "800", cs, BODY_FONT);
      ctx.fillStyle = pal.onAccent;
      ctx.fillText(cta, 104, 1130);
      setFont(ctx, "500", 23, BODY_FONT);
      ctx.fillStyle = "#57534e";
      ctx.fillText(footerText(data), 70, 1245);
    },

    "ai-visual"(ctx, data, pal) {
      const bg = data.aiBackgroundSource || data.photoSource;
      if (!(bg && drawPhotoCover(ctx, bg, 0, 0, W, H))) {
        gradientBg(ctx, pal, false);
        decorCircles(ctx, pal);
      }
      // Scrim atas-bawah menjaga teks tetap terbaca di atas visual AI apa pun.
      const topScrim = ctx.createLinearGradient(0, 0, 0, 620);
      topScrim.addColorStop(0, "rgba(0,0,0,0.62)");
      topScrim.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, W, 620);
      const bottomScrim = ctx.createLinearGradient(0, 650, 0, H);
      bottomScrim.addColorStop(0, "rgba(0,0,0,0)");
      bottomScrim.addColorStop(1, "rgba(0,0,0,0.72)");
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, 650, W, H - 650);

      const inkPal = Object.assign({}, pal, { text: "#ffffff", sub: "#e5e7eb", muted: "#cbd5e1" });
      drawTopBadges(ctx, data, pal);
      const after = titleAndAudience(ctx, data, inkPal, 90, 285, 900, 74, 40, 32);
      const priceY = Math.min(Math.max(after + 38, 780), 835);
      drawPriceCard(ctx, data, pal, 90, priceY, 900, 235, false);
      drawCTA(ctx, pal, 90, 1095, 560, null, data);
      drawFooter(ctx, data, inkPal, 90, 1228);
    },

    "ai-penuh"(ctx, data, pal) {
      const bg = data.aiBackgroundSource || data.photoSource;
      if (!(bg && drawPhotoCover(ctx, bg, 0, 0, W, H))) {
        gradientBg(ctx, pal, false);
        decorCircles(ctx, pal);
        drawTopBadges(ctx, data, pal);
        titleAndAudience(ctx, data, pal, 90, 285, 900, 74, 40, 32);
      }
    }
  };

  function layoutName(spec, data) {
    const layout = LAYOUTS.find((l) => l.id === spec.layoutId);
    if (!layout) return spec.layoutId;
    if (layout.aiOnly) return layout.name;
    if (layout.photo && !(data && (data.photoSource || data.aiBackgroundSource))) {
      return layout.name.replace("Foto", "Gradien");
    }
    return layout.name;
  }

  function defaultSpec(data) {
    return { layoutId: "hero", paletteId: preferredPaletteId(data || {}), ratio: ratioFor(null, data || {}).id };
  }

  function renderInner(data, spec, target) {
    target.width = W;
    target.height = H;
    const ctx = target.getContext("2d");
    const pal = getPalette((spec && spec.paletteId) || preferredPaletteId(data), data || {});
    const layoutId = (spec && spec.layoutId) || "hero";
    const fn = LAYOUT_FNS[layoutId] || LAYOUT_FNS.hero;
    fn(ctx, data || {}, pal);
    drawGrain(ctx);
    if (layoutId !== "foto-penuh" && layoutId !== "brutalis" && layoutId !== "ai-visual" && layoutId !== "ai-penuh") drawFrame(ctx, pal);
    return pal;
  }

  function renderSpec(data, spec, canvas) {
    const target = canvas || document.getElementById("posterCanvas");
    if (!target) return null;
    const ratio = ratioFor(spec, data || {});
    if (ratio.id !== "story") {
      renderInner(data, spec, target);
      return target.toDataURL("image/png");
    }
    // Story/Reels 9:16: render desain 4:5 di tengah atas latar blur dari
    // gambar yang sama, dengan safe-area vertikal agar teks tidak terpotong.
    const inner = document.createElement("canvas");
    const pal = renderInner(data, spec, inner);
    target.width = ratio.w;
    target.height = ratio.h;
    const ctx = target.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, 0, ratio.h);
    bg.addColorStop(0, pal.bgTop);
    bg.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ratio.w, ratio.h);
    ctx.save();
    try {
      ctx.filter = "blur(46px) brightness(0.72) saturate(1.15)";
    } catch (_) {}
    const coverScale = Math.max(ratio.w / W, ratio.h / H);
    ctx.drawImage(inner, (ratio.w - W * coverScale) / 2, (ratio.h - H * coverScale) / 2, W * coverScale, H * coverScale);
    try {
      ctx.filter = "none";
    } catch (_) {}
    ctx.restore();
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(0, 0, ratio.w, ratio.h);
    const y = Math.round((ratio.h - H) / 2);
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 24;
    ctx.drawImage(inner, 0, y);
    ctx.restore();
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

  function generateVariants(data, count, directive) {
    const wanted = count || 6;
    const recent = loadRecentLayouts();
    const ratio = ratioFor(null, data || {});

    let chosen;
    if (window.ContentLayoutDirector && window.ContentLayoutDirector.chooseLayouts) {
      chosen = window.ContentLayoutDirector.chooseLayouts(data || {}, LAYOUTS, wanted, recent, directive || null);
    } else {
      chosen = shuffle(LAYOUTS.filter((l) => !l.aiOnly))
        .slice(0, wanted)
        .map((layout) => ({ layout, reason: "" }));
    }

    const preferred =
      directive && directive.paletteId && getPalette(directive.paletteId, data || {})
        ? directive.paletteId
        : preferredPaletteId(data || {});
    const otherPalettes = shuffle(PALETTES.filter((p) => p.id !== preferred));
    let otherIdx = 0;

    const variants = chosen.map((entry, i) => {
      const layout = entry.layout;
      const paletteId = i === 0 ? preferred : otherPalettes[otherIdx++ % otherPalettes.length].id;
      const spec = { layoutId: layout.id, paletteId: paletteId, ratio: ratio.id };
      const off = document.createElement("canvas");
      const dataUrl = renderSpec(data, spec, off);
      return {
        id: `VAR-${i + 1}-${layout.id}-${paletteId}`,
        spec: spec,
        layoutId: layout.id,
        paletteId: paletteId,
        ratio: ratio.id,
        reason: entry.reason || "",
        layoutName: layoutName(spec, data),
        paletteName: getPalette(paletteId, data).name,
        dataUrl: dataUrl
      };
    });

    saveRecentLayouts(chosen.map((c) => c.layout.id));
    return variants;
  }

  window.PosterEngine = {
    renderPoster(data, canvas, spec) {
      return renderSpec(data, spec || defaultSpec(data), canvas);
    },
    renderVariant(data, spec, canvas) {
      return renderSpec(data, spec, canvas);
    },
    generateVariants(data, count, directive) {
      return generateVariants(data, count, directive);
    },
    getRatios() {
      return RATIOS;
    },
    ratioFor(spec, data) {
      return ratioFor(spec, data);
    },
    defaultSpec(data) {
      return defaultSpec(data);
    },
    getLayouts() {
      return LAYOUTS.slice();
    },
    getPalettes() {
      return PALETTES.slice();
    },
    getPalette(id, data) {
      return getPalette(id, data);
    },
    ctaText(data) {
      return ctaText(data);
    },
    preferredPaletteId(data) {
      return preferredPaletteId(data);
    }
  };
})();
