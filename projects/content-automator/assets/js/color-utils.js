(function () {
  // Utilitas warna murni (tanpa dependensi) untuk ekstraksi palet dari
  // logo/foto dan validasi kontras teks poster agar tetap terbaca.

  function isHex(value) {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || "").trim());
  }

  function hexToRgb(hex) {
    if (!isHex(hex)) return null;
    const v = parseInt(hex.slice(1), 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }

  function toHex(r, g, b) {
    const part = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    return ("#" + part(r) + part(g) + part(b)).toUpperCase();
  }

  function luminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return 0;
    const ch = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(rgb.r) + 0.7152 * ch(rgb.g) + 0.0722 * ch(rgb.b);
  }

  function contrastRatio(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function bestTextColor(bg) {
    if (!isHex(bg)) return "#FFFFFF";
    return contrastRatio("#FFFFFF", bg) >= contrastRatio("#111827", bg) ? "#FFFFFF" : "#111827";
  }

  // Geser warna fg terang/gelap secara bertahap sampai rasio kontras terhadap
  // bg memenuhi ambang (default 4.5:1 untuk teks normal).
  function adjustForContrast(fg, bg, minRatio) {
    const target = minRatio || 4.5;
    if (!isHex(fg) || !isHex(bg)) return isHex(fg) ? fg.toUpperCase() : "#FFFFFF";
    if (contrastRatio(fg, bg) >= target) return fg.toUpperCase();
    const rgb = hexToRgb(fg);
    const towardWhite = luminance(bg) < 0.35;
    let { r, g, b } = rgb;
    for (let i = 0; i < 40; i++) {
      if (towardWhite) {
        r += (255 - r) * 0.12;
        g += (255 - g) * 0.12;
        b += (255 - b) * 0.12;
      } else {
        r *= 0.88;
        g *= 0.88;
        b *= 0.88;
      }
      const hex = toHex(r, g, b);
      if (contrastRatio(hex, bg) >= target) return hex;
    }
    return bestTextColor(bg);
  }

  // Periksa kesesuaian pasangan warna brand; kembalikan salinan palet yang
  // sudah diperbaiki kontrasnya (badge teks, teks utama, subteks).
  function ensurePaletteContrast(pal) {
    if (!pal) return pal;
    const out = Object.assign({}, pal);
    if (isHex(out.badgeBg) && isHex(out.badgeText) && contrastRatio(out.badgeText, out.badgeBg) < 3) {
      out.badgeText = bestTextColor(out.badgeBg);
    }
    const bgForText = isHex(out.bgBottom) ? out.bgBottom : "#111827";
    if (isHex(out.text)) out.text = adjustForContrast(out.text, bgForText, 4.5);
    if (isHex(out.sub)) out.sub = adjustForContrast(out.sub, bgForText, 3.5);
    if (isHex(out.accent) && !isHex(out.onAccent)) out.onAccent = bestTextColor(out.accent);
    return out;
  }

  // Ekstraksi warna dominan dari sumber gambar (Image/canvas) dengan
  // kuantisasi bucket agar hasilnya stabil dan beragam.
  function extractColorsFromSource(source, count) {
    const wanted = count || 5;
    if (!source) return [];
    const sw = source.naturalWidth || source.width;
    const sh = source.naturalHeight || source.height;
    if (!sw || !sh) return [];
    const size = 72;
    const scale = Math.min(size / sw, size / sh, 1) || 1;
    const w = Math.max(8, Math.round(sw * scale));
    const h = Math.max(8, Math.round(sh * scale));
    const cnv = document.createElement("canvas");
    cnv.width = w;
    cnv.height = h;
    const ctx = cnv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    let data;
    try {
      data = ctx.getImageData(0, 0, w, h).data;
    } catch (_) {
      return [];
    }
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 16) {
      const a = data[i + 3];
      if (a < 180) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const key = `${r >> 5},${g >> 5},${b >> 5}`;
      const cur = buckets.get(key);
      if (cur) {
        cur.count += 1;
        cur.r += r;
        cur.g += g;
        cur.b += b;
      } else {
        buckets.set(key, { count: 1, r, g, b });
      }
    }
    const sorted = Array.from(buckets.values())
      .map((b) => ({ hex: toHex(b.r / b.count, b.g / b.count, b.b / b.count), count: b.count }))
      .sort((x, y) => y.count - x.count);
    // Buang varian yang nyaris sama dengan warna sebelumnya.
    const picked = [];
    sorted.forEach((item) => {
      if (picked.length >= wanted) return;
      const rgb = hexToRgb(item.hex);
      const tooClose = picked.some((p) => {
        const q = hexToRgb(p.hex);
        return Math.abs(rgb.r - q.r) + Math.abs(rgb.g - q.g) + Math.abs(rgb.b - q.b) < 42;
      });
      if (!tooClose) picked.push(item);
    });
    return picked.map((p) => p.hex);
  }

  function extractColorsFromFile(file, count) {
    return new Promise((resolve) => {
      if (!file || !/^image\//.test(file.type || "")) {
        resolve([]);
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const colors = extractColorsFromSource(img, count);
        URL.revokeObjectURL(url);
        resolve(colors);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve([]);
      };
      img.src = url;
    });
  }

  window.ContentColorUtils = {
    isHex,
    hexToRgb,
    toHex,
    luminance,
    contrastRatio,
    bestTextColor,
    adjustForContrast,
    ensurePaletteContrast,
    extractColorsFromSource,
    extractColorsFromFile
  };
})();
