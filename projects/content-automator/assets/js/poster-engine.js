(function () {
  const cfg = window.ContentAutomatorConfig || {};
  const LAYOUT_KEYS = ["hero-card", "glass-bottom", "editorial-split", "minimal-exec"];
  let lastAutoLayout = "hero-card";
  let cachedAiBgUrl = "";
  let cachedAiBgImg = null;

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || "").trim().split(/\s+/);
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

  function fitSingleLineFont(ctx, text, maxWidth, startSize, minSize, weight = "800") {
    let size = startSize;
    while (size > minSize) {
      ctx.font = `${weight} ${size}px 'Segoe UI', sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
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

  function resolveLayout(requested) {
    if (requested && requested !== "auto") {
      lastAutoLayout = requested;
      return requested;
    }
    const candidates = LAYOUT_KEYS.filter((k) => k !== lastAutoLayout);
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    lastAutoLayout = picked;
    return picked;
  }

  function buildAiBackdropUrl(data, W, H) {
    const keyword = encodeURIComponent(
      `modern minimalist digital technology abstract background for ${data.produk || "internet fiber promo"}, sleek lighting, dark aesthetic, no text, no watermark`
    );
    const seed = Math.floor(1000 + Math.random() * 9000);
    return `https://image.pollinations.ai/prompt/${keyword}?width=${W}&height=${H}&seed=${seed}&nologo=true`;
  }

  function loadImageSafe(url) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      const timer = setTimeout(() => resolve(null), 9000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = url;
    });
  }

  function drawBackdrop(ctx, W, H, theme, aiImg, overlayAlpha = 0.72) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (aiImg) {
      const scale = Math.max(W / aiImg.width, H / aiImg.height);
      const nw = aiImg.width * scale;
      const nh = aiImg.height * scale;
      ctx.drawImage(aiImg, (W - nw) / 2, (H - nh) / 2, nw, nh);

      const darkGrad = ctx.createLinearGradient(0, 0, 0, H);
      darkGrad.addColorStop(0, `rgba(15, 23, 42, ${Math.min(0.85, overlayAlpha)})`);
      darkGrad.addColorStop(0.5, `rgba(15, 23, 42, ${Math.max(0.45, overlayAlpha - 0.15)})`);
      darkGrad.addColorStop(1, "rgba(15, 23, 42, 0.92)");
      ctx.fillStyle = darkGrad;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.save();
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(W - 120, 200, 340, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(120, H - 160, 280, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHeaderBadges(ctx, W, topY, data, theme) {
    ctx.fillStyle = theme.badgeBg;
    roundRect(ctx, 84, topY, 440, 54, 27, true, false);
    ctx.fillStyle = theme.badgeText;
    ctx.font = "bold 22px 'Segoe UI', sans-serif";
    ctx.fillText(theme.tagLabel, 114, topY + 35);

    ctx.fillStyle = "rgba(248, 250, 252, 0.14)";
    roundRect(ctx, W - 344, topY, 260, 54, 27, true, false);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 22px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${(data.platform || "IG").toUpperCase()} • ${data.rasio || "4:5"}`, W - 214, topY + 35);
    ctx.textAlign = "left";
  }

  function drawFooter(ctx, W, H, data, layoutName) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 23px 'Segoe UI', sans-serif";
    ctx.fillText(
      `Tayang: ${data.tanggalTayang || "-"}  •  Layout: ${layoutName}`,
      84,
      H - 72
    );
  }

  function drawLayoutHeroCard(ctx, W, H, isStory, data, theme) {
    const topY = isStory ? 140 : 90;
    drawHeaderBadges(ctx, W, topY, data, theme);

    const judul = data.produk || "Nama Produk Promo";
    const tSize = judul.length > 34 ? 54 : judul.length > 22 ? 62 : 70;
    ctx.fillStyle = "#f8fafc";
    ctx.font = `800 ${tSize}px 'Segoe UI', sans-serif`;
    let y = topY + (isStory ? 200 : 165);
    wrapCanvasText(ctx, judul, 910).slice(0, 3).forEach((line) => {
      ctx.fillText(line, 84, y);
      y += Math.round(tSize * 1.22);
    });

    y += 14;
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 31px 'Segoe UI', sans-serif";
    wrapCanvasText(ctx, `Solusi tepat untuk ${data.audiens || "kebutuhan digital Anda"}`, 890)
      .slice(0, 2)
      .forEach((line) => {
        ctx.fillText(line, 84, y);
        y += 42;
      });

    const boxY = isStory ? 960 : 665;
    const boxH = isStory ? 310 : 270;
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    roundRect(ctx, 84, boxY, 912, boxH, 28, true, false);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 84, boxY, 912, boxH, 28, false, true);

    ctx.fillStyle = theme.accent;
    ctx.font = "bold 25px 'Segoe UI', sans-serif";
    ctx.fillText("PENAWARAN SPESIAL", 132, boxY + 62);

    const harga = data.harga || "Hubungi Kami";
    const hSize = fitSingleLineFont(ctx, harga, 810, 76, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${hSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(harga, 132, boxY + (isStory ? 168 : 154));

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 27px 'Segoe UI', sans-serif";
    ctx.fillText(`Berlaku: ${data.periode || "Periode Terbatas"}`, 132, boxY + (isStory ? 236 : 218));

    const ctaY = H - (isStory ? 270 : 230);
    ctx.fillStyle = theme.accent;
    roundRect(ctx, 84, ctaY, 540, 78, 18, true, false);
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 29px 'Segoe UI', sans-serif";
    ctx.fillText("DAFTAR / INFO LEBIH LANJUT ->", 120, ctaY + 49);
  }

  function drawLayoutGlassBottom(ctx, W, H, isStory, data, theme) {
    const topY = isStory ? 140 : 90;
    drawHeaderBadges(ctx, W, topY, data, theme);

    const cardH = isStory ? 860 : 650;
    const cardY = H - cardH - 135;
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    roundRect(ctx, 68, cardY, W - 136, cardH, 34, true, false);
    ctx.strokeStyle = "rgba(248, 250, 252, 0.22)";
    ctx.lineWidth = 3;
    roundRect(ctx, 68, cardY, W - 136, cardH, 34, false, true);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(114, cardY + 52, 96, 8);

    const judul = data.produk || "Nama Produk Promo";
    const tSize = judul.length > 34 ? 50 : 60;
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${tSize}px 'Segoe UI', sans-serif`;
    let y = cardY + 125;
    wrapCanvasText(ctx, judul, W - 230).slice(0, 3).forEach((line) => {
      ctx.fillText(line, 114, y);
      y += Math.round(tSize * 1.2);
    });

    y += 10;
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 29px 'Segoe UI', sans-serif";
    wrapCanvasText(ctx, `Untuk ${data.audiens || "pelanggan setia"} • ${data.periode || ""}`, W - 230)
      .slice(0, 2)
      .forEach((line) => {
        ctx.fillText(line, 114, y);
        y += 40;
      });

    const priceY = cardY + cardH - 175;
    const harga = data.harga || "Hubungi Kami";
    const hSize = fitSingleLineFont(ctx, harga, W - 240, 74, 40);
    ctx.fillStyle = theme.accent;
    ctx.font = `800 ${hSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(harga, 114, priceY);

    ctx.fillStyle = theme.accent;
    roundRect(ctx, 114, cardY + cardH - 120, W - 228, 74, 16, true, false);
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 28px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AMANKAN PENAWARAN SEKARANG", W / 2, cardY + cardH - 73);
    ctx.textAlign = "left";
  }

  function drawLayoutEditorialSplit(ctx, W, H, isStory, data, theme) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(0, 0, W, H * 0.56);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, H * 0.56, W, 10);

    const topY = isStory ? 130 : 85;
    drawHeaderBadges(ctx, W, topY, data, theme);

    const judul = data.produk || "Nama Produk Promo";
    const tSize = judul.length > 32 ? 54 : 66;
    ctx.fillStyle = "#f8fafc";
    ctx.font = `800 ${tSize}px 'Segoe UI', sans-serif`;
    let y = topY + (isStory ? 190 : 155);
    wrapCanvasText(ctx, judul, 910).slice(0, 3).forEach((line) => {
      ctx.fillText(line, 84, y);
      y += Math.round(tSize * 1.2);
    });

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 30px 'Segoe UI', sans-serif";
    ctx.fillText(`Target: ${data.audiens || "Semua Segmen"}`, 84, y + 18);

    const lowerY = H * 0.56 + 95;
    ctx.fillStyle = theme.accent;
    ctx.font = "bold 26px 'Segoe UI', sans-serif";
    ctx.fillText(`PERIODE: ${(data.periode || "TERBATAS").toUpperCase()}`, 84, lowerY);

    const harga = data.harga || "Hubungi Kami";
    const hSize = fitSingleLineFont(ctx, harga, 910, 84, 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${hSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(harga, 84, lowerY + 96);

    const ctaY = H - (isStory ? 260 : 215);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 84, ctaY, 540, 76, 38, false, true);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 28px 'Segoe UI', sans-serif";
    ctx.fillText("HUBUNGI TIM KAMI SEKARANG ->", 122, ctaY + 48);
  }

  function drawLayoutMinimalExec(ctx, W, H, isStory, data, theme) {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(56, 56, W - 112, H - 172);

    const topY = isStory ? 130 : 95;
    drawHeaderBadges(ctx, W, topY, data, theme);

    ctx.textAlign = "center";
    const centerX = W / 2;

    ctx.fillStyle = theme.accent;
    ctx.font = "700 26px 'Segoe UI', sans-serif";
    ctx.fillText((data.periode || "OFFICIAL CAMPAIGN").toUpperCase(), centerX, topY + (isStory ? 220 : 175));

    const judul = data.produk || "Nama Produk Promo";
    const tSize = judul.length > 32 ? 54 : 66;
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${tSize}px 'Segoe UI', sans-serif`;
    let y = topY + (isStory ? 305 : 250);
    wrapCanvasText(ctx, judul, 860).slice(0, 3).forEach((line) => {
      ctx.fillText(line, centerX, y);
      y += Math.round(tSize * 1.24);
    });

    y += 16;
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 30px 'Segoe UI', sans-serif";
    wrapCanvasText(ctx, data.audiens || "Solusi Digital Terpercaya", 820).slice(0, 2).forEach((line) => {
      ctx.fillText(line, centerX, y);
      y += 42;
    });

    const pillY = isStory ? 1040 : 730;
    ctx.fillStyle = theme.accent;
    roundRect(ctx, 140, pillY, W - 280, 150, 24, true, false);

    const harga = data.harga || "Hubungi Kami";
    const hSize = fitSingleLineFont(ctx, harga, W - 340, 68, 38);
    ctx.fillStyle = "#0f172a";
    ctx.font = `800 ${hSize}px 'Segoe UI', sans-serif`;
    ctx.fillText(harga, centerX, pillY + 96);

    ctx.textAlign = "left";
  }

  async function renderPosterAsync(data, options = {}) {
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return null;

    const isStory = data.rasio === "9:16";
    const W = 1080;
    const H = isStory ? 1920 : 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const themes = cfg.POSTER_THEMES || {};
    const theme = themes[data.template] || themes["telkom-red"];
    const layout = resolveLayout(data.layout);

    let aiImg = null;
    if (data.useAiBg && options.fetchNewAiBg) {
      const url = buildAiBackdropUrl(data, W, H);
      aiImg = await loadImageSafe(url);
      if (aiImg) {
        cachedAiBgUrl = url;
        cachedAiBgImg = aiImg;
      }
    } else if (data.useAiBg && cachedAiBgImg) {
      aiImg = cachedAiBgImg;
    }

    drawBackdrop(ctx, W, H, theme, aiImg, layout === "glass-bottom" ? 0.55 : 0.76);

    if (layout === "glass-bottom") {
      drawLayoutGlassBottom(ctx, W, H, isStory, data, theme);
    } else if (layout === "editorial-split") {
      drawLayoutEditorialSplit(ctx, W, H, isStory, data, theme);
    } else if (layout === "minimal-exec") {
      drawLayoutMinimalExec(ctx, W, H, isStory, data, theme);
    } else {
      drawLayoutHeroCard(ctx, W, H, isStory, data, theme);
    }

    drawFooter(ctx, W, H, data, layout);
    return {
      dataUrl: canvas.toDataURL("image/png"),
      layoutUsed: layout,
      hasAiBackdrop: Boolean(aiImg),
      backdropUrl: cachedAiBgUrl
    };
  }

  function renderPoster(data) {
    renderPosterAsync(data, { fetchNewAiBg: false });
  }

  window.PosterEngine = {
    renderPoster,
    renderPosterAsync
  };
})();
