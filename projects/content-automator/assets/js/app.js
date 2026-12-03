(function () {
  const cfg = window.ContentAutomatorConfig || {};
  let currentCaptions = [];
  let selectedCaptionIndex = 0;
  let lastCreatedScheduleId = null;
  let currentLivePosterDownloadUrl = "";

  function getActiveEndpoint() {
    return (cfg.DEFAULT_WEBHOOK_URL || "").trim();
  }

  function getSavedPasscode() {
    return (sessionStorage.getItem(cfg.STORAGE_PASSCODE_KEY) || "").trim();
  }

  function showToast(msg) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    box.textContent = msg;
    box.classList.add("show");
    clearTimeout(box._timer);
    box._timer = setTimeout(() => box.classList.remove("show"), 3800);
  }
  window.showAppToast = showToast;

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function bacaInputForm() {
    return {
      produk: document.getElementById("inpProduk").value.trim(),
      harga: document.getElementById("inpHarga").value.trim(),
      periode: document.getElementById("inpPeriode").value.trim(),
      audiens: document.getElementById("inpAudiens").value.trim(),
      platform: document.getElementById("inpPlatform").value,
      nada: document.getElementById("inpNada").value,
      rasio: document.getElementById("inpRasio") ? document.getElementById("inpRasio").value : "4:5",
      layout: document.getElementById("inpLayout") ? document.getElementById("inpLayout").value : "auto",
      template: document.getElementById("inpTemplate").value,
      useAiBg: document.getElementById("inpAiBg") ? document.getElementById("inpAiBg").value === "on" : true,
      tanggalTayang: document.getElementById("inpTanggalTayang").value,
      pic: document.getElementById("inpPic").value.trim() || "Tim Konten OJT"
    };
  }

  function tampilkanPosterCanvas() {
    const canvas = document.getElementById("posterCanvas");
    const img = document.getElementById("slidesPosterPreview");
    if (canvas) canvas.style.display = "block";
    if (img) img.style.display = "none";
    currentLivePosterDownloadUrl = "";
  }

  function tampilkanPosterSlides(previewUrl, downloadUrl) {
    const canvas = document.getElementById("posterCanvas");
    const img = document.getElementById("slidesPosterPreview");
    if (!img || !previewUrl) return;
    img.onload = () => {
      if (canvas) canvas.style.display = "none";
      img.style.display = "block";
    };
    img.onerror = () => {
      tampilkanPosterCanvas();
    };
    img.src = previewUrl;
    currentLivePosterDownloadUrl = downloadUrl || previewUrl;
  }

  function renderPosterDariForm() {
    const data = bacaInputForm();
    tampilkanPosterCanvas();
    if (window.PosterEngine) {
      window.PosterEngine.renderPoster(data);
    }
  }
  window.renderPosterDariForm = renderPosterDariForm;

  function renderCaptionCards(captions, sourceLabel) {
    currentCaptions = captions || [];
    const listEl = document.getElementById("captionList");
    const badgeEl = document.getElementById("selectedCaptionBadge");
    if (!listEl) return;

    const sumber = sourceLabel || "Template Lokal";
    if (badgeEl) {
      const optLabel = ["Opsi A", "Opsi B", "Opsi C"][selectedCaptionIndex] || "Opsi A";
      badgeEl.textContent = `${sumber} • ${optLabel} Terpilih`;
    }

    listEl.innerHTML = currentCaptions
      .map((item, idx) => {
        const isSelected = idx === selectedCaptionIndex;
        return `
          <div class="caption-card ${isSelected ? "selected" : ""}">
            <div class="caption-card-head">
              <span class="caption-label">${escapeHtml(item.label)}</span>
              <div class="caption-btns">
                <button type="button" class="btn-outline btn-xs" onclick="salinCaption(${idx})">Salin</button>
                <button type="button" class="btn-secondary btn-xs" onclick="pilihCaptionUntukJadwal(${idx}, '${escapeHtml(sumber)}')">
                  ${isSelected ? "Dipakai di Jadwal" : "Gunakan"}
                </button>
              </div>
            </div>
            <div class="caption-body">${escapeHtml(item.text)}</div>
          </div>
        `;
      })
      .join("");
  }

  function salinCaption(idx) {
    const item = currentCaptions[idx];
    if (!item) return;
    navigator.clipboard.writeText(item.text).then(() => {
      showToast(`${item.label} berhasil disalin ke clipboard!`);
    });
  }
  window.salinCaption = salinCaption;

  function pilihCaptionUntukJadwal(idx, sumber) {
    selectedCaptionIndex = idx;
    const item = currentCaptions[idx];
    renderCaptionCards(currentCaptions, sumber);
    if (item && lastCreatedScheduleId && window.ContentScheduler) {
      window.ContentScheduler.updateScheduleCaption(lastCreatedScheduleId, item.text);
      showToast(`Caption jadwal diperbarui ke ${item.label}.`);
    }
  }
  window.pilihCaptionUntukJadwal = pilihCaptionUntukJadwal;

  function unduhPosterPNG() {
    if (currentLivePosterDownloadUrl) {
      window.open(currentLivePosterDownloadUrl, "_blank");
      showToast("Membuka file PNG resolusi tinggi dari Google Drive...");
      return;
    }
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;
    const data = bacaInputForm();
    const slug = (data.produk || "poster-kampanye")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const link = document.createElement("a");
    link.download = `poster-${slug || "kampanye"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Poster PNG resolusi tinggi berhasil diunduh!");
  }
  window.unduhPosterPNG = unduhPosterPNG;

  function updateUIStatusMode(mode) {
    const btnDemo = document.getElementById("btnModeDemo");
    const btnHook = document.getElementById("btnModeWebhook");
    const btnLock = document.getElementById("btnLiveLock");
    const bannerText = document.getElementById("modeBannerText");
    const unlocked = Boolean(getSavedPasscode());

    if (btnDemo) btnDemo.classList.toggle("active", mode === "demo");
    if (btnHook) {
      btnHook.classList.toggle("active", mode === "webhook");
      btnHook.innerHTML = unlocked ? "&#128275; Mode Live API" : "&#128274; Mode Live API";
    }
    if (btnLock) {
      btnLock.innerHTML = unlocked ? "&#128275; Live Terbuka" : "&#128273; Sandi Live";
    }

    if (bannerText) {
      bannerText.innerHTML =
        mode === "webhook"
          ? `<strong>Mode Live API Aktif:</strong> Terautentikasi &bull; Terhubung langsung ke <strong>Gemini AI</strong> &amp; <strong>Google Sheets</strong>.`
          : `<strong>Mode Demo Aktif:</strong> Poster dinamis dirender langsung di browser (4 variasi layout + latar AI) &amp; jadwal tersimpan lokal.`;
    }
  }

  function setEngineMode(mode) {
    if (mode === "webhook" && !getSavedPasscode()) {
      bukaModalPasscode();
      showToast("Masukkan Sandi Akses Live untuk mengaktifkan koneksi Gemini AI & Sheets.");
      return;
    }

    localStorage.setItem(cfg.STORAGE_MODE_KEY, mode);
    updateUIStatusMode(mode);
  }
  window.setEngineMode = setEngineMode;

  function bukaModalPasscode() {
    const modal = document.getElementById("modalPasscode");
    const inp = document.getElementById("inpLivePasscode");
    const btnOut = document.getElementById("btnLogoutLive");
    if (inp) inp.value = "";
    if (btnOut) btnOut.style.display = getSavedPasscode() ? "inline-flex" : "none";
    if (modal) modal.classList.add("open");
    setTimeout(() => inp && inp.focus(), 60);
  }
  window.bukaModalPasscode = bukaModalPasscode;

  function tutupModalPasscode() {
    const modal = document.getElementById("modalPasscode");
    if (modal) modal.classList.remove("open");
  }
  window.tutupModalPasscode = tutupModalPasscode;

  async function verifikasiSandiLive(event) {
    event.preventDefault();
    const inp = document.getElementById("inpLivePasscode");
    const sandi = inp ? inp.value.trim() : "";
    const endpoint = getActiveEndpoint();

    if (!sandi) {
      showToast("Sandi akses tidak boleh kosong.");
      return;
    }
    if (!endpoint.startsWith("http")) {
      showToast("Endpoint backend belum diatur di config.js.");
      return;
    }

    const submitBtn = event.target.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memverifikasi...";
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "verify_passcode", passcode: sandi })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();

      if (data.status === "ok" || data.authorized === true) {
        sessionStorage.setItem(cfg.STORAGE_PASSCODE_KEY, sandi);
        localStorage.setItem(cfg.STORAGE_WEBHOOK_KEY, endpoint);
        tutupModalPasscode();
        setEngineMode("webhook");
        showToast("Sandi benar! Mode Live API aktif untuk sesi ini.");
      } else {
        showToast(data.message || "Sandi akses salah! Coba periksa kembali.");
      }
    } catch (err) {
      showToast(`Gagal memverifikasi sandi (${err.message}).`);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Aktifkan Mode Live";
      }
    }
  }
  window.verifikasiSandiLive = verifikasiSandiLive;

  function keluarModeLive() {
    sessionStorage.removeItem(cfg.STORAGE_PASSCODE_KEY);
    localStorage.setItem(cfg.STORAGE_MODE_KEY, "demo");
    tutupModalPasscode();
    updateUIStatusMode("demo");
    showToast("Sesi Mode Live dikunci kembali.");
  }
  window.keluarModeLive = keluarModeLive;

  async function jalankanGenerator(event) {
    event.preventDefault();
    const btn = document.getElementById("btnGenerate");
    const driveBar = document.getElementById("driveLinkBar");
    const formData = bacaInputForm();

    if (btn) {
      btn.disabled = true;
      btn.textContent = formData.useAiBg
        ? "Merender Poster Dinamis & Latar AI..."
        : "Memproses Poster, Caption AI & Jadwal...";
    }

    try {
      tampilkanPosterCanvas();
      let posterResult = null;
      if (window.PosterEngine && window.PosterEngine.renderPosterAsync) {
        posterResult = await window.PosterEngine.renderPosterAsync(formData, {
          fetchNewAiBg: formData.useAiBg
        });
      } else if (window.PosterEngine) {
        window.PosterEngine.renderPoster(formData);
      }

      const mode = localStorage.getItem(cfg.STORAGE_MODE_KEY) || "demo";
      const passcode = getSavedPasscode();
      const endpoint = getActiveEndpoint();

      let captions = [];
      let captionSource = "Template Lokal";
      let posterUrl = "Dynamic Canvas Engine (Siap Unduh PNG)";
      let pngFileId = "";
      let slideFileId = "";
      let customId = null;

      if (mode === "webhook" && passcode && endpoint.startsWith("http")) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
              ...formData,
              passcode: passcode
            })
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          const payload = await res.json();

          if (payload.status === "unauthorized") {
            keluarModeLive();
            throw new Error(payload.message || "Sandi sesi tidak valid.");
          }

          if (Array.isArray(payload.captions) && payload.captions.length > 0) {
            captions = payload.captions;
            captionSource = "Gemini AI";
          } else {
            captions = window.CaptionEngine.generateLocalCaptions(formData);
            if (payload.geminiError) {
              showToast(`Gemini Error: ${payload.geminiError} (memakai template cadangan)`);
            } else {
              showToast("Respon Gemini kosong, memakai template cadangan.");
            }
          }

          if (payload.posterDriveUrl) {
            posterUrl = payload.posterDriveUrl;
          }
          if (payload.pngFileId) pngFileId = payload.pngFileId;
          if (payload.slideFileId) slideFileId = payload.slideFileId;
          if (payload.scheduleId) customId = payload.scheduleId;

          if (payload.posterPreviewUrl) {
            tampilkanPosterSlides(
              payload.posterPreviewUrl,
              payload.posterDownloadUrl || payload.posterDriveUrl
            );
          }
        } catch (err) {
          captions = window.CaptionEngine.generateLocalCaptions(formData);
          showToast(`Gagal terhubung ke Endpoint Live (${err.message}). Memakai cadangan lokal.`);
        }
      } else {
        captions = window.CaptionEngine.generateLocalCaptions(formData);
      }

      selectedCaptionIndex = 0;
      renderCaptionCards(captions, captionSource);

      if (window.ContentScheduler) {
        const created = window.ContentScheduler.addSchedule({
          id: customId || undefined,
          tanggal: formData.tanggalTayang,
          platform: formData.platform,
          produk: formData.produk,
          harga: formData.harga,
          pic: formData.pic,
          caption: captions[0] ? captions[0].text : "",
          posterDriveUrl: posterUrl.startsWith("http") ? posterUrl : "",
          pngFileId: pngFileId,
          slideFileId: slideFileId
        });
        lastCreatedScheduleId = created.id;
      }

      if (driveBar) {
        const layoutTag =
          posterResult && posterResult.layoutUsed
            ? `Layout: <strong>${escapeHtml(posterResult.layoutUsed)}</strong>`
            : "";
        const aiTag = posterResult && posterResult.hasAiBackdrop ? " + Latar AI" : "";
        driveBar.innerHTML = posterUrl.startsWith("http")
          ? `<span>Arsip Google Drive: <a href="${escapeHtml(posterUrl)}" target="_blank">Buka File Poster &rarr;</a></span>`
          : `<span>Engine Visual: <em>${layoutTag}${aiTag} (${escapeHtml(formData.rasio)})</em></span>`;
      }

      if (captionSource === "Gemini AI") {
        showToast("Selesai! Poster dinamis, 3 caption Gemini AI & jadwal berhasil dibuat.");
      } else if (mode !== "webhook") {
        showToast("Kampanye berhasil di-generate & dijadwalkan ke kalender!");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = "&#9889; Generate Poster, Caption &amp; Jadwalkan";
      }
    }
  }
  window.jalankanGenerator = jalankanGenerator;

  document.addEventListener("DOMContentLoaded", () => {
    const inpTgl = document.getElementById("inpTanggalTayang");
    if (inpTgl && !inpTgl.value) {
      const besok = new Date();
      besok.setDate(besok.getDate() + 1);
      inpTgl.value = besok.toISOString().slice(0, 10);
    }

    const savedMode = localStorage.getItem(cfg.STORAGE_MODE_KEY) || "demo";
    const activeMode = savedMode === "webhook" && getSavedPasscode() ? "webhook" : "demo";
    localStorage.setItem(cfg.STORAGE_MODE_KEY, activeMode);
    updateUIStatusMode(activeMode);

    const initialData = bacaInputForm();
    if (window.PosterEngine) window.PosterEngine.renderPoster(initialData);
    if (window.CaptionEngine) {
      renderCaptionCards(window.CaptionEngine.generateLocalCaptions(initialData), "Template Lokal");
    }
    if (window.ContentScheduler) window.ContentScheduler.initScheduler();
  });
})();
