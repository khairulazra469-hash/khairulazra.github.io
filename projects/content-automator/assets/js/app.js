(function () {
  const cfg = window.ContentAutomatorConfig || {};
  const dates = window.ContentAutomatorDates || {};

  function todayStr() {
    if (dates.today) return dates.today();
    const now = new Date();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${m}-${d}`;
  }

  function buatIdBaru() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return "SCH-" + window.crypto.randomUUID().slice(0, 8).toUpperCase();
    }
    return "SCH-" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1000);
  }

  let currentCaptions = [];
  let selectedCaptionIndex = 0;
  let activeScheduleId = null;
  let currentVariants = [];
  let selectedVariantId = null;
  let posterPhotoSource = null;
  let posterPhotoObjectUrl = "";

  function showToast(msg) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }
  window.showAppToast = showToast;

  function bacaInputForm() {
    const brandEl = document.getElementById("inpBrand");
    const kotaEl = document.getElementById("inpKota");
    return {
      produk: document.getElementById("inpProduk").value.trim(),
      harga: document.getElementById("inpHarga").value.trim(),
      periode: document.getElementById("inpPeriode").value.trim(),
      audiens: document.getElementById("inpAudiens").value.trim(),
      brand: brandEl ? brandEl.value.trim() : "",
      kota: kotaEl ? kotaEl.value.trim() : "",
      platform: document.getElementById("inpPlatform").value,
      nada: document.getElementById("inpNada").value,
      template: document.getElementById("inpTemplate").value,
      tanggalTayang: document.getElementById("inpTanggalTayang").value,
      pic: document.getElementById("inpPic").value.trim() || "Tim Konten OJT",
      photoSource: posterPhotoSource
    };
  }

  function getSelectedVariant() {
    return currentVariants.find((v) => v.id === selectedVariantId) || null;
  }

  function perbaruiGaleriSelection() {
    const grid = document.getElementById("posterVariantGrid");
    const countEl = document.getElementById("variantCount");
    const selected = getSelectedVariant();
    if (grid) {
      Array.prototype.forEach.call(grid.children, (btn) => {
        btn.classList.toggle("selected", btn.getAttribute("data-variant-id") === selectedVariantId);
      });
    }
    if (countEl && selected) {
      countEl.textContent = `${currentVariants.length} varian • ${selected.layoutName} • ${selected.paletteName}`;
    }
  }

  function renderMainPoster(data, spec) {
    const useSpec = spec || (getSelectedVariant() && getSelectedVariant().spec) || window.PosterEngine.defaultSpec(data);
    window.PosterEngine.renderVariant(data, useSpec);
  }

  function renderGallery(variants) {
    const grid = document.getElementById("posterVariantGrid");
    if (!grid) return;
    grid.innerHTML = "";
    variants.forEach((v) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "variant-thumb" + (v.id === selectedVariantId ? " selected" : "");
      btn.setAttribute("data-variant-id", v.id);
      btn.title = `${v.layoutName} — ${v.paletteName}`;

      const img = document.createElement("img");
      img.src = v.dataUrl;
      img.alt = `Varian poster ${v.layoutName} (${v.paletteName})`;
      img.loading = "lazy";

      const name = document.createElement("span");
      name.className = "variant-name";
      name.textContent = v.layoutName;

      btn.appendChild(img);
      btn.appendChild(name);
      btn.onclick = () => window.pilihVarianPoster(v.id);
      grid.appendChild(btn);
    });
  }

  function renderVarianPoster(data) {
    currentVariants = window.PosterEngine.generateVariants(data, 6);
    selectedVariantId = currentVariants.length ? currentVariants[0].id : null;
    renderGallery(currentVariants);
    renderMainPoster(data, getSelectedVariant() ? getSelectedVariant().spec : null);
    perbaruiGaleriSelection();
    return currentVariants;
  }

  window.pilihVarianPoster = function (variantId) {
    const variant = currentVariants.find((v) => v.id === variantId);
    if (!variant) return;
    selectedVariantId = variantId;
    const data = bacaInputForm();
    renderMainPoster(data, variant.spec);
    perbaruiGaleriSelection();
    showToast(`Varian "${variant.layoutName}" dipilih.`);
  };

  window.renderVarianDariForm = function () {
    renderVarianPoster(bacaInputForm());
  };

  // Live preview saat mengetik: pertahankan layout/palet yang sedang dipilih,
  // hanya teksnya yang berubah.
  window.renderPosterDariForm = function () {
    const data = bacaInputForm();
    renderMainPoster(data, null);
  };

  function renderKartuCaption(list) {
    currentCaptions = list || [];
    const container = document.getElementById("captionList");
    const pill = document.getElementById("selectedCaptionPill");
    if (!container) return;

    container.innerHTML = "";
    currentCaptions.forEach((item, idx) => {
      const isSelected = idx === selectedCaptionIndex;
      const card = document.createElement("div");
      card.className = `caption-card ${isSelected ? "selected" : ""}`;

      const top = document.createElement("div");
      top.className = "caption-card-top";

      const label = document.createElement("span");
      label.className = "opt-label";
      label.textContent = `${item.opsi} • ${item.gaya}`;

      const actions = document.createElement("div");
      actions.className = "caption-actions";

      const btnPilih = document.createElement("button");
      btnPilih.type = "button";
      btnPilih.className = `btn-mini ${isSelected ? "btn-accent" : ""}`;
      btnPilih.textContent = isSelected ? "Terpilih" : "Gunakan";
      btnPilih.onclick = () => {
        selectedCaptionIndex = idx;
        renderKartuCaption(currentCaptions);
        if (activeScheduleId) {
          const fullText = `${item.teks}\n\n${item.hashtags}`;
          window.ContentScheduler.updateCaptionForSchedule(activeScheduleId, fullText);
          showToast(`${item.opsi} diterapkan ke jadwal kalender.`);
        }
      };

      const btnSalin = document.createElement("button");
      btnSalin.type = "button";
      btnSalin.className = "btn-mini";
      btnSalin.textContent = "Salin";
      btnSalin.onclick = async () => {
        const fullText = `${item.teks}\n\n${item.hashtags}`;
        try {
          await navigator.clipboard.writeText(fullText);
          showToast(`${item.opsi} berhasil disalin ke clipboard!`);
        } catch (_) {
          // Fallback untuk konteks non-secure / izin clipboard yang ditolak.
          try {
            const ta = document.createElement("textarea");
            ta.value = fullText;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand("copy");
            ta.remove();
            showToast(ok ? `${item.opsi} berhasil disalin ke clipboard!` : "Gagal menyalin — salin teks secara manual.");
          } catch (__) {
            showToast("Gagal menyalin — salin teks secara manual.");
          }
        }
      };

      actions.appendChild(btnPilih);
      actions.appendChild(btnSalin);
      top.appendChild(label);
      top.appendChild(actions);

      const body = document.createElement("div");
      body.className = "caption-text";
      body.textContent = item.teks;

      const tags = document.createElement("div");
      tags.className = "caption-tags";
      tags.textContent = item.hashtags;

      card.appendChild(top);
      card.appendChild(body);
      card.appendChild(tags);
      container.appendChild(card);
    });

    if (pill && currentCaptions[selectedCaptionIndex]) {
      pill.textContent = `${currentCaptions[selectedCaptionIndex].opsi} Terpilih`;
    }
  }

  window.jalankanGenerator = async function (event) {
    if (event) event.preventDefault();
    const btn = document.getElementById("btnGenerate");
    const formData = bacaInputForm();
    const newId = buatIdBaru();
    formData.id = newId;
    formData.action = "generate";

    const statusBar = document.getElementById("posterStatusBar");

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Membuat poster lokal, caption & jadwal...";
    }

    try {
      // Versi publik v2.3 berjalan lokal di browser.
      // Setiap klik Generate menghasilkan set varian baru (dengan rotasi layout).
      renderVarianPoster(formData);
      const selectedVariant = getSelectedVariant();
      if (selectedVariant) {
        formData.variantLayout = selectedVariant.layoutName;
        formData.variantPalette = selectedVariant.paletteName;
      }

      const captionsResult = window.CaptionEngine.generateLocalCaptions(formData);

      selectedCaptionIndex = 0;
      renderKartuCaption(captionsResult);

      const chosen = captionsResult[0];
      activeScheduleId = newId;

      // Jadwal trial disimpan lokal di browser perangkat ini.
      window.ContentScheduler.addOrUpdateSchedule({
        id: newId,
        tanggal: formData.tanggalTayang,
        platform: formData.platform,
        produk: formData.produk,
        harga: formData.harga,
        brand: formData.brand || "",
        varianLayout: formData.variantLayout || "",
        varianPalet: formData.variantPalette || "",
        pic: formData.pic,
        caption: `${chosen.teks}\n\n${chosen.hashtags}`,
        status: "scheduled"
      });
      window.ContentScheduler.renderAllScheduler(formData.tanggalTayang);

      if (statusBar) {
        statusBar.textContent = `Poster lokal siap diunduh • Jadwal tersimpan di kalender browser untuk ${formData.tanggalTayang}.`;
      }

      showToast("Berhasil! Poster lokal, 3 variasi caption & jadwal kalender browser telah dibuat.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "⚡ Generate Poster, Caption & Jadwalkan";
      }
    }
  };

  window.unduhPosterPNG = function () {
    const produk = (document.getElementById("inpProduk").value || "poster-promo")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const link = document.createElement("a");
    link.download = `poster-${produk}.png`;

    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("File poster PNG berhasil diunduh.");
  };

  // Nama lama dipertahankan (tombol lama mungkin masih memanggilnya),
  // tetapi isinya kini memeriksa jadwal HARI INI dengan benar.
  window.simulasiCekPengingatPagi = function () {
    const hariIni = todayStr();
    const list = window.ContentScheduler.getSchedules().filter((s) => s.status === "scheduled");
    const untukHariIni = list.filter((s) => s.tanggal === hariIni);

    if (untukHariIni.length > 0) {
      const pertama = untukHariIni[0];
      showToast(
        `Hari ini ada ${untukHariIni.length} konten yang harus tayang. Pertama: [${pertama.platform}] "${pertama.produk}" (PIC: ${pertama.pic}).`
      );
      return;
    }

    const mendatang = list.filter((s) => s.tanggal > hariIni);
    if (mendatang.length > 0) {
      const terdekat = mendatang[0];
      showToast(
        `Tidak ada tayang hari ini (${hariIni}). Terdekat: [${terdekat.platform}] "${terdekat.produk}" pada ${terdekat.tanggal} (PIC: ${terdekat.pic}).`
      );
      return;
    }

    showToast("Tidak ada antrean konten terjadwal.");
  };
  window.cekJadwalHariIni = window.simulasiCekPengingatPagi;

  window.tutupOnboarding = function () {
    const bar = document.getElementById("onboardingBar");
    if (bar) bar.style.display = "none";
    try {
      localStorage.setItem(cfg.STORAGE_ONBOARDING_KEY, "1");
    } catch (_) {}
  };

  window.resetDataDemo = function () {
    const yakin = window.confirm(
      "Reset semua jadwal di browser ini ke data demo awal?\nJadwal buatan Anda di perangkat ini akan hilang."
    );
    if (!yakin) return;
    window.ContentScheduler.resetSchedules();
    selectedCaptionIndex = 0;
    activeScheduleId = null;
    showToast("Data demo berhasil di-reset. Kalender kembali ke jadwal contoh.");
  };

  // --- Tema gelap/terang ---------------------------------------------------
  function temaAktif() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function perbaruiTombolTema() {
    const btn = document.getElementById("themeToggle");
    const meta = document.getElementById("metaThemeColor");
    const aktif = temaAktif();
    if (btn) {
      btn.textContent = aktif === "dark" ? "☀" : "☾";
      btn.title = aktif === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap";
    }
    if (meta) meta.setAttribute("content", aktif === "light" ? "#f7f7f8" : "#050505");
  }

  window.gantiTema = function () {
    const berikut = temaAktif() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", berikut);
    document.documentElement.style.colorScheme = berikut;
    try {
      localStorage.setItem(cfg.STORAGE_THEME_KEY || "ca_theme_v1", berikut);
    } catch (_) {}
    perbaruiTombolTema();
    showToast(berikut === "light" ? "Tema terang aktif." : "Tema gelap aktif.");
  };

  // --- Foto produk (lokal, tidak pernah diunggah) --------------------------
  window.tanganiFotoProduk = function (inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      showToast("File yang dipilih bukan gambar.");
      inputEl.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast("Ukuran foto melebihi 8 MB. Pilih foto yang lebih kecil.");
      inputEl.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      let source = img;
      if (Math.max(w, h) > maxDim) {
        const scale = maxDim / Math.max(w, h);
        const cnv = document.createElement("canvas");
        cnv.width = Math.round(w * scale);
        cnv.height = Math.round(h * scale);
        cnv.getContext("2d").drawImage(img, 0, 0, cnv.width, cnv.height);
        source = cnv;
      }
      if (posterPhotoObjectUrl) URL.revokeObjectURL(posterPhotoObjectUrl);
      posterPhotoSource = source;
      posterPhotoObjectUrl = url;

      const status = document.getElementById("fotoStatus");
      if (status) status.textContent = `Foto dipilih: ${file.name} (hanya diproses di perangkat ini)`;
      const btnHapus = document.getElementById("btnHapusFoto");
      if (btnHapus) btnHapus.style.display = "";
      showToast("Foto produk ditambahkan ke poster.");
      renderVarianPoster(bacaInputForm());
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast("Foto tidak dapat dibaca. Coba gambar lain.");
    };
    img.src = url;
  };

  window.hapusFotoProduk = function () {
    posterPhotoSource = null;
    if (posterPhotoObjectUrl) {
      URL.revokeObjectURL(posterPhotoObjectUrl);
      posterPhotoObjectUrl = "";
    }
    const inputEl = document.getElementById("inpFoto");
    if (inputEl) inputEl.value = "";
    const status = document.getElementById("fotoStatus");
    if (status) status.textContent = "Tanpa foto, poster memakai tipografi dan gradasi.";
    const btnHapus = document.getElementById("btnHapusFoto");
    if (btnHapus) btnHapus.style.display = "none";
    renderVarianPoster(bacaInputForm());
    showToast("Foto produk dihapus dari poster.");
  };

  // --- Ekspor jadwal (JSON) -------------------------------------------------
  window.eksporJadwalJSON = function () {
    const data = {
      aplikasi: "Content Automator",
      versi: cfg.APP_VERSION || "",
      dieksporPada: new Date().toISOString(),
      jadwal: window.ContentScheduler.getSchedules()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jadwal-content-automator-${todayStr()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Jadwal berhasil diekspor sebagai JSON.");
  };

  // --- Inisialisasi -------------------------------------------------------

  const hariIni = todayStr();
  const dateInp = document.getElementById("inpTanggalTayang");
  if (dateInp && !dateInp.value) dateInp.value = hariIni;

  // Banner onboarding hanya muncul sekali per browser (sampai di-reset manual).
  try {
    if (localStorage.getItem(cfg.STORAGE_ONBOARDING_KEY) === "1") {
      const bar = document.getElementById("onboardingBar");
      if (bar) bar.style.display = "none";
    }
  } catch (_) {}

  if (cfg.APP_VERSION) {
    const pill = document.getElementById("versionPill");
    if (pill) pill.textContent = cfg.APP_VERSION;
  }
  if (cfg.FEEDBACK_URL) {
    const fb = document.getElementById("feedbackBtn");
    if (fb) fb.href = cfg.FEEDBACK_URL;
  }
  perbaruiTombolTema();

  window.ContentScheduler.loadSchedules();
  window.ContentScheduler.renderAllScheduler(hariIni);

  const initialData = bacaInputForm();
  renderVarianPoster(initialData);
  const initialCaptions = window.CaptionEngine.generateLocalCaptions(initialData);
  renderKartuCaption(initialCaptions);

  // Poster pertama bisa tergambar sebelum font web selesai dimuat; saat font
  // siap, gambar ulang varian yang sama (layout tidak dirotasi ulang).
  if (document.fonts && typeof document.fonts.ready.then === "function") {
    document.fonts.ready.then(() => {
      if (!currentVariants.length) return;
      const data = bacaInputForm();
      currentVariants = currentVariants.map((v) => {
        const cnv = document.createElement("canvas");
        const url = window.PosterEngine.renderVariant(data, v.spec, cnv);
        return Object.assign({}, v, { dataUrl: url });
      });
      renderGallery(currentVariants);
      renderMainPoster(data, getSelectedVariant() ? getSelectedVariant().spec : null);
      perbaruiGaleriSelection();
    });
  }

  // Live preview: poster langsung berubah setiap field visual diubah,
  // tanpa harus menunggu tombol Generate diklik.
  let previewTimer = null;
  function jadwalkanPratinjau() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => window.renderPosterDariForm(), 150);
  }
  ["inpProduk", "inpHarga", "inpPeriode", "inpAudiens", "inpBrand", "inpKota", "inpPlatform", "inpTanggalTayang"].forEach(
    (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", jadwalkanPratinjau);
      el.addEventListener("change", jadwalkanPratinjau);
    }
  );
})();
