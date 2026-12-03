(function () {
  const cfg = window.ContentAutomatorConfig || {};
  let currentCaptions = [];
  let selectedCaptionIndex = 0;
  let activeScheduleId = null;
  let livePosterBase64 = "";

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

  function tampilkanPosterCanvas() {
    livePosterBase64 = "";
    const canvas = document.getElementById("posterCanvas");
    const img = document.getElementById("slidesPosterPreview");
    if (canvas) canvas.style.display = "block";
    if (img) {
      img.style.display = "none";
      img.src = "";
    }
  }

  function tampilkanPosterGoogleSlides(base64DataUrl) {
    if (!base64DataUrl) {
      tampilkanPosterCanvas();
      return;
    }
    livePosterBase64 = base64DataUrl;
    const canvas = document.getElementById("posterCanvas");
    const img = document.getElementById("slidesPosterPreview");
    if (canvas) canvas.style.display = "none";
    if (img) {
      img.src = base64DataUrl;
      img.style.display = "block";
    }
  }

  function bacaInputForm() {
    return {
      produk: document.getElementById("inpProduk").value.trim(),
      harga: document.getElementById("inpHarga").value.trim(),
      periode: document.getElementById("inpPeriode").value.trim(),
      audiens: document.getElementById("inpAudiens").value.trim(),
      platform: document.getElementById("inpPlatform").value,
      nada: document.getElementById("inpNada").value,
      template: document.getElementById("inpTemplate").value,
      tanggalTayang: document.getElementById("inpTanggalTayang").value,
      pic: document.getElementById("inpPic").value.trim() || "Tim Konten OJT"
    };
  }

  window.renderPosterDariForm = function () {
    tampilkanPosterCanvas();
    const data = bacaInputForm();
    window.PosterEngine.renderPoster(data);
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
          showToast("Gagal menyalin teks secara otomatis.");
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
    const newId = "SCH-" + Math.floor(100 + Math.random() * 900);
    formData.id = newId;
    formData.action = "generate";

    const mode = document.getElementById("engineMode").value;
    const webhookUrl = localStorage.getItem(cfg.STORAGE_WEBHOOK_KEY) || "";
    const driveBar = document.getElementById("driveLinkBar");

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memproses Google Slides & Gemini AI...";
    }

    try {
      tampilkanPosterCanvas();
      window.PosterEngine.renderPoster(formData);

      let captionsResult = null;
      let driveUrl = "";
      let pngFileId = "";
      let slideFileId = "";
      let isFromGemini = false;

      if (mode === "webhook" && webhookUrl.startsWith("http")) {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(formData)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();

        if (json.status === "error") {
          throw new Error(json.message || "Error dari server Apps Script");
        }

        if (json.posterBase64) {
          tampilkanPosterGoogleSlides(json.posterBase64);
        }

        if (Array.isArray(json.captions) && json.captions.length > 0) {
          captionsResult = json.captions;
          isFromGemini = true;
        } else if (json.geminiError) {
          showToast(`Peringatan Gemini API: ${json.geminiError}`);
        }

        driveUrl = json.posterDriveUrl || "";
        pngFileId = json.pngFileId || "";
        slideFileId = json.slideFileId || "";
      }

      if (!captionsResult) {
        captionsResult = window.CaptionEngine.generateLocalCaptions(formData);
      }

      selectedCaptionIndex = 0;
      renderKartuCaption(captionsResult);

      const chosen = captionsResult[0];
      activeScheduleId = newId;

      window.ContentScheduler.addOrUpdateSchedule({
        id: newId,
        tanggal: formData.tanggalTayang,
        platform: formData.platform,
        produk: formData.produk,
        harga: formData.harga,
        pic: formData.pic,
        caption: `${chosen.teks}\n\n${chosen.hashtags}`,
        posterDriveUrl: driveUrl,
        pngFileId: pngFileId,
        slideFileId: slideFileId,
        status: "scheduled"
      });
      window.ContentScheduler.renderAllScheduler(formData.tanggalTayang);

      if (driveBar) {
        if (driveUrl) {
          driveBar.innerHTML = `Google Slides &amp; Drive: <a href="${driveUrl}" target="_blank">Buka File Poster PNG Asli &rarr;</a>`;
        } else {
          driveBar.innerHTML = `Status Arsip: <em>Poster lokal siap diunduh &amp; tercatat di antrean ${formData.tanggalTayang}</em>`;
        }
      }

      if (mode === "webhook" && isFromGemini) {
        showToast("Sukses Live! Poster Google Slides, Caption Gemini AI & Google Sheets terupdate.");
      } else if (mode === "webhook") {
        showToast("Poster Google Slides & Sheets sukses! (Caption memakai cadangan lokal).");
      } else {
        showToast("Berhasil! Poster, 3 variasi caption & jadwal kalender telah dibuat.");
      }
    } catch (err) {
      console.error(err);
      showToast(`Gagal Webhook: ${err.message}`);
      const fallback = window.CaptionEngine.generateLocalCaptions(formData);
      renderKartuCaption(fallback);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = "&#9889; Generate Poster, Caption &amp; Jadwalkan";
      }
    }
  };

  window.unduhPosterPNG = function () {
    const produk = (document.getElementById("inpProduk").value || "poster-promo")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const link = document.createElement("a");
    link.download = `poster-${produk}.png`;

    if (livePosterBase64) {
      link.href = livePosterBase64;
      link.click();
      showToast("File poster asli Google Slides (PNG) berhasil diunduh.");
      return;
    }

    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("File poster PNG berhasil diunduh.");
  };

  window.simulasiCekPengingatPagi = function () {
    const list = window.ContentScheduler.getSchedules().filter((s) => s.status === "scheduled");
    if (list.length === 0) {
      showToast("Cron Pagi n8n: Tidak ada antrean konten terjadwal.");
      return;
    }
    const terdekat = list[0];
    showToast(
      `Pengingat n8n Cron: [${terdekat.platform}] "${terdekat.produk}" dijadwalkan tayang ${terdekat.tanggal} (PIC: ${terdekat.pic}).`
    );
  };

  window.ubahModeEngine = function (val) {
    localStorage.setItem(cfg.STORAGE_MODE_KEY, val);
    const dot = document.getElementById("modeDot");
    if (dot) dot.classList.toggle("live", val === "webhook");
    if (val === "webhook" && !(localStorage.getItem(cfg.STORAGE_WEBHOOK_KEY) || "").startsWith("http")) {
      window.bukaModalWebhook();
    } else {
      showToast(val === "webhook" ? "Mode Live Webhook aktif." : "Mode Demo Publik aktif.");
    }
  };

  window.bukaModalWebhook = function () {
    const modal = document.getElementById("modalWebhook");
    const inp = document.getElementById("inpWebhookUrl");
    if (inp) inp.value = localStorage.getItem(cfg.STORAGE_WEBHOOK_KEY) || "";
    if (modal) modal.classList.add("active");
  };

  window.tutupModalWebhook = function () {
    const modal = document.getElementById("modalWebhook");
    if (modal) modal.classList.remove("active");
  };

  window.simpanWebhookUrl = function () {
    const url = (document.getElementById("inpWebhookUrl").value || "").trim();
    localStorage.setItem(cfg.STORAGE_WEBHOOK_KEY, url);
    window.tutupModalWebhook();
    showToast(url ? "Endpoint Webhook berhasil disimpan." : "Endpoint Webhook dikosongkan.");
  };

  const defaultDate = "2026-12-06";
  const dateInp = document.getElementById("inpTanggalTayang");
  if (dateInp && !dateInp.value) dateInp.value = defaultDate;

  const savedMode = localStorage.getItem(cfg.STORAGE_MODE_KEY) || "demo";
  const modeSel = document.getElementById("engineMode");
  if (modeSel) modeSel.value = savedMode;
  const dot = document.getElementById("modeDot");
  if (dot) dot.classList.toggle("live", savedMode === "webhook");

  window.ContentScheduler.loadSchedules();
  window.ContentScheduler.renderAllScheduler(defaultDate);

  const initialData = bacaInputForm();
  window.PosterEngine.renderPoster(initialData);
  const initialCaptions = window.CaptionEngine.generateLocalCaptions(initialData);
  renderKartuCaption(initialCaptions);
})();
