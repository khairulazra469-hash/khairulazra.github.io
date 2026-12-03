(function () {
  const cfg = window.ContentAutomatorConfig || {};
  let currentCaptions = [];
  let selectedCaptionIndex = 0;
  let activeScheduleId = null;

  function showToast(msg) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3600);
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
    const mode = document.getElementById("engineMode").value;
    const webhookUrl = localStorage.getItem(cfg.STORAGE_WEBHOOK_KEY) || "";
    const driveBar = document.getElementById("driveLinkBar");

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memproses Pipeline Konten...";
    }

    try {
      // 1. Render Poster (Modul 3.2)
      window.PosterEngine.renderPoster(formData);

      let captionsResult = null;
      let driveUrl = "";

      // Jika Mode Live Webhook dipilih dan URL tersedia
      if (mode === "webhook" && webhookUrl.startsWith("http")) {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(formData)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (Array.isArray(json.captions) && json.captions.length > 0) {
          captionsResult = json.captions;
        }
        driveUrl = json.posterDriveUrl || "";
      }

      // Fallback atau Mode Demo Publik (Modul 3.3)
      if (!captionsResult) {
        captionsResult = window.CaptionEngine.generateLocalCaptions(formData);
      }

      selectedCaptionIndex = 0;
      renderKartuCaption(captionsResult);

      // 3. Simpan ke Kalender Konten (Modul 3.4)
      const chosen = captionsResult[0];
      const newId = "SCH-" + Math.floor(100 + Math.random() * 900);
      activeScheduleId = newId;

      window.ContentScheduler.addOrUpdateSchedule({
        id: newId,
        tanggal: formData.tanggalTayang,
        platform: formData.platform,
        produk: formData.produk,
        harga: formData.harga,
        pic: formData.pic,
        caption: `${chosen.teks}\n\n${chosen.hashtags}`,
        status: "scheduled"
      });
      window.ContentScheduler.renderAllScheduler(formData.tanggalTayang);

      if (driveBar) {
        if (driveUrl) {
          driveBar.innerHTML = `Arsip Google Drive: <a href="${driveUrl}" target="_blank">Buka File Poster PNG &rarr;</a>`;
        } else {
          driveBar.innerHTML = `Status Arsip: <em>Poster siap diunduh (PNG 1080x1350) &amp; tercatat di antrean ${formData.tanggalTayang}</em>`;
        }
      }

      showToast("Berhasil! Poster, 3 variasi caption & jadwal kalender telah dibuat.");
    } catch (err) {
      console.error(err);
      showToast(`Gagal menghubungi Webhook (${err.message}). Beralih ke hasil lokal.`);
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
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;
    const produk = (document.getElementById("inpProduk").value || "poster-promo")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const link = document.createElement("a");
    link.download = `poster-${produk}.png`;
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
    showToast(`Pengingat n8n Cron: [${terdekat.platform}] "${terdekat.produk}" dijadwalkan tayang ${terdekat.tanggal} (PIC: ${terdekat.pic}).`);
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

  // Inisialisasi Awal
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
