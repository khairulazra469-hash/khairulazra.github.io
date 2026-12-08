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
  let aiSettings = window.ContentAIProvider ? window.ContentAIProvider.loadSettings() : null;
  let aiBackgroundSource = null;
  let aiBrief = null;
  let aiCaptionMeta = { label: "Engine lokal", providerLabel: "", textModel: "" };
  let aiPosterMeta = null;
  let aiBusy = false;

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

  function nilaiInput(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }

  function bacaInputForm() {
    const brandKit = {
      kategori: nilaiInput("inpKategori"),
      cta: nilaiInput("inpCta"),
      kontak: nilaiInput("inpKontak"),
      warnaUtama: nilaiInput("inpWarnaUtama"),
      warnaAksen: nilaiInput("inpWarnaAksen"),
      useBrandColors: !!(document.getElementById("inpPakaiWarnaBrand") || {}).checked,
      contohGaya: nilaiInput("inpContohGaya"),
      larangan: nilaiInput("inpLarangan")
    };
    return {
      produk: nilaiInput("inpProduk"),
      harga: nilaiInput("inpHarga"),
      periode: nilaiInput("inpPeriode"),
      audiens: nilaiInput("inpAudiens"),
      brand: nilaiInput("inpBrand"),
      kota: nilaiInput("inpKota"),
      kategori: brandKit.kategori,
      cta: brandKit.cta,
      kontak: brandKit.kontak,
      warnaUtama: brandKit.warnaUtama,
      warnaAksen: brandKit.warnaAksen,
      useBrandColors: brandKit.useBrandColors,
      contohGaya: brandKit.contohGaya,
      larangan: brandKit.larangan,
      brandKit,
      platform: nilaiInput("inpPlatform") || "Instagram",
      nada: nilaiInput("inpNada") || "Santai & Ramah",
      template: nilaiInput("inpTemplate") || "telkom-red",
      ratio: nilaiInput("inpRasio") || "feed",
      tanggalTayang: nilaiInput("inpTanggalTayang"),
      pic: nilaiInput("inpPic") || "Tim Konten OJT",
      photoSource: posterPhotoSource,
      referenceImageSource: posterPhotoSource,
      aiBackgroundSource
    };
  }

  function setPosterStatus(text) {
    const el = document.getElementById("posterStatusBar");
    if (el) el.textContent = text;
  }

  function setPosterSourceLabel(text) {
    const el = document.getElementById("posterSourceLabel");
    if (el) el.textContent = text;
  }

  function setCaptionSourceLabel(text) {
    const el = document.getElementById("captionSourceLabel");
    if (el) el.textContent = text;
  }

  function describeAi() {
    return window.ContentAIProvider ? window.ContentAIProvider.describeSettings(aiSettings) : null;
  }

  function aiSourceIsProvider() {
    return !!(aiSettings && aiSettings.sourceMode === "provider");
  }

  function aiMode() {
    const fromSelect = nilaiInput("aiModeSelect");
    if (fromSelect) return fromSelect;
    if (aiSettings && window.ContentAIProvider) {
      return window.ContentAIProvider.deriveMode(aiSettings);
    }
    return "demo";
  }

  function aiModeIsWebllm() {
    return aiMode() === "webllm";
  }

  function webllmModelId() {
    if (aiSettings && aiSettings.webllmModelId) return aiSettings.webllmModelId;
    return window.ContentAIProvider ? window.ContentAIProvider.DEFAULT_WEBLLM_MODEL : "";
  }

  function aiTextReady() {
    const desc = describeAi();
    return !!(desc && desc.readyText);
  }

  function aiImageReady() {
    const desc = describeAi();
    return !!(desc && desc.readyImage);
  }

  function refreshModeStatus() {
    const judul = document.getElementById("modeAktifJudul");
    const deskripsi = document.getElementById("modeAktifDeskripsi");
    const pillAi = document.getElementById("pillAiByok");
    const summary = document.getElementById("aiSettingsSummary");
    const keyStatus = document.getElementById("aiKeyStatus");
    const desc = describeAi();
    if (!desc) return;

    const modeNow = (aiSettings && aiSettings.mode) || desc.mode || aiMode();
    const pillDemoTop = document.getElementById("pillDemo");
    const pillWebllmTop = document.getElementById("pillWebllm");
    if (pillWebllmTop) {
      pillWebllmTop.classList.remove("is-active");
      pillWebllmTop.textContent = "WebLLM • Fase D";
    }
    if (pillDemoTop) {
      pillDemoTop.classList.toggle("is-active", modeNow === "demo");
      pillDemoTop.textContent = modeNow === "demo" ? "DEMO • Aktif" : "DEMO";
    }

    if (modeNow === "demo" || modeNow === "webllm") {
      if (summary) summary.textContent = modeNow === "demo" ? "tanpa konfigurasi" : "model lokal bawaan";
      if (keyStatus) {
        keyStatus.textContent =
          modeNow === "demo"
            ? "Mode DEMO: tidak ada API key yang dipakai atau disimpan."
            : "Mode WebLLM: tidak ada API key. Model berjalan lokal di browser ini.";
      }
      if (pillAi) {
        pillAi.classList.remove("is-active");
        pillAi.textContent = "AI BYOK • Tersedia";
      }
      if (modeNow === "webllm") {
        if (judul) judul.textContent = "Mode aktif: WebLLM";
        if (pillWebllmTop) {
          pillWebllmTop.classList.add("is-active");
          pillWebllmTop.textContent = "WebLLM • Aktif";
        }
        const webllm = window.ContentWebLLM;
        if (deskripsi) {
          if (!webllm || !webllm.isSupported()) {
            deskripsi.textContent = "WebLLM tidak didukung di browser ini (WebGPU tidak tersedia). Generate tetap memakai cadangan lokal.";
          } else if (webllm.loadedModelId()) {
            deskripsi.textContent = `Caption dan direktur desain memakai model lokal ${webllm.getModel(webllm.loadedModelId()).label}. Poster tetap digambar engine lokal.`;
          } else {
            deskripsi.textContent = "Caption dan direktur desain lokal tanpa kunci. Muat model dari halaman Mode bila belum terunduh.";
          }
        }
      } else {
        if (judul) judul.textContent = "Mode aktif: DEMO";
        if (deskripsi) deskripsi.textContent = "Poster dan caption dibuat engine lokal di browser ini. Tanpa kunci dan tanpa unduhan model.";
      }
      const sidebarModeEarly = document.getElementById("sidebarModeStatus");
      if (sidebarModeEarly && judul) sidebarModeEarly.textContent = judul.textContent;
      return;
    }

    if (summary) {
      const parts = [];
      if (desc.readyText) parts.push(`Teks: ${desc.providerLabel} • ${desc.textModel}`);
      if (desc.readyImage) parts.push(`Gambar: ${desc.imageProviderLabel} • ${desc.imageModel}`);
      summary.textContent = parts.length
        ? parts.join(" · ")
        : desc.hasApiKey || desc.hasImageApiKey
          ? "kunci tersimpan, model belum lengkap"
          : "belum siap";
    }
    if (keyStatus) {
      const textPart = desc.hasTextApiKey
        ? `AI Teks ${desc.providerLabel}: key tersimpan, model ${desc.textModel || "-"}`
        : "AI Teks: belum ada key";
      const imagePart = desc.posterMode === "local"
        ? "AI Gambar: Poster Lokal"
        : desc.hasImageApiKey
          ? `AI Gambar ${desc.imageProviderLabel}: kredensial tersimpan, model ${desc.imageModel || "-"}`
          : `AI Gambar ${desc.imageProviderLabel}: belum ada kredensial`;
      keyStatus.textContent = `${textPart}. ${imagePart}. Semua hanya di perangkat ini.`;
    }
    if (desc.readyText && desc.readyImage) {
      if (judul) judul.textContent = `Mode aktif: AI Teks ${desc.providerLabel} • AI Gambar ${desc.imageProviderLabel}`;
      if (deskripsi) {
        deskripsi.textContent = desc.posterMode === "full"
          ? `Caption/brief memakai ${desc.textModel}; gambar memakai ${desc.imageModel}. Mode AI Penuh aktif: periksa teks gambar dengan teliti.`
          : `Caption/brief memakai ${desc.textModel}; latar memakai ${desc.imageModel}. Teks produk/harga/CTA tetap ditimpakan engine lokal secara akurat.`;
      }
      if (pillAi) {
        pillAi.textContent = "AI Teks + Gambar • Aktif";
        pillAi.classList.add("is-active");
      }
    } else if (desc.readyText) {
      if (judul) judul.textContent = `Mode aktif: AI Teks BYOK — ${desc.providerLabel}`;
      if (deskripsi) deskripsi.textContent = "Caption dan design brief memakai provider teks Anda. AI gambar belum siap, jadi poster memakai engine lokal.";
      if (pillAi) {
        pillAi.textContent = `${desc.providerLabel} • Teks Aktif`;
        pillAi.classList.add("is-active");
      }
    } else if (desc.readyImage) {
      if (judul) judul.textContent = `Mode aktif: AI Gambar BYOK — ${desc.imageProviderLabel}`;
      if (deskripsi) {
        deskripsi.textContent = aiSourceIsProvider()
          ? `Provider gambar ${desc.imageModel} siap dipakai. Provider teks belum siap, jadi caption memakai cadangan lokal dan brief dibuat lokal.`
          : `Caption memakai Demo Lokal; latar poster memakai ${desc.imageModel} dari ${desc.imageProviderLabel}. Teks tetap ditimpakan engine lokal${desc.posterMode === "full" ? " kecuali mode AI Penuh yang wajib diperiksa teksnya" : ""}.`;
      }
      if (pillAi) {
        pillAi.textContent = `${desc.imageProviderLabel} • Gambar Aktif`;
        pillAi.classList.add("is-active");
      }
    } else if (aiSourceIsProvider()) {
      if (judul) judul.textContent = "Mode aktif: AI Teks dipilih — provider belum siap";
      if (deskripsi) deskripsi.textContent = "Isi API key dan model teks yang valid. Sebelum siap, Generate tetap memakai cadangan lokal.";
      if (pillAi) {
        pillAi.textContent = "AI BYOK • Belum Siap";
        pillAi.classList.remove("is-active");
      }
    } else {
      if (judul) judul.textContent = "Mode aktif: Demo Lokal";
      if (deskripsi) deskripsi.textContent = "Poster dan caption dibuat di browser ini. AI teks dan AI gambar dapat diaktifkan terpisah bila Anda mau.";
      if (pillAi) {
        pillAi.textContent = "AI BYOK • Fase B Aktif";
        pillAi.classList.add("is-active");
      }
    }
    const sidebarMode = document.getElementById("sidebarModeStatus");
    if (sidebarMode && judul) sidebarMode.textContent = judul.textContent;
  }

  function setelNilaiInput(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value == null ? "" : value;
  }

  function modelFieldIds(provider, kind) {
    const dedicated = {
      "dedicated-gemini": { select: "selDedicatedGeminiImageModel", input: "inpDedicatedGeminiImageModel", wrap: "wrapDedicatedGeminiImageCustom" },
      "dedicated-openai": { select: "selDedicatedOpenAiImageModel", input: "inpDedicatedOpenAiImageModel", wrap: "wrapDedicatedOpenAiImageCustom" },
      cloudflare: { select: "selCloudflareImageModel", input: "inpCloudflareImageModel", wrap: "wrapCloudflareImageCustom" },
      huggingface: { select: "selHfImageModel", input: "inpHfImageModel", wrap: "wrapHfImageCustom" },
      nvidia: { select: "selNvidiaImageModel", input: "inpNvidiaImageModel", wrap: "wrapNvidiaImageCustom" }
    };
    if (dedicated[provider]) return dedicated[provider];
    if (provider === "openai") {
      return kind === "image"
        ? { select: "selOpenAiImageModel", input: "inpOpenAiImageModel", wrap: "wrapOpenAiImageCustom" }
        : { select: "selOpenAiTextModel", input: "inpOpenAiTextModel", wrap: "wrapOpenAiTextCustom" };
    }
    return kind === "image"
      ? { select: "selGeminiImageModel", input: "inpGeminiImageModel", wrap: "wrapGeminiImageCustom" }
      : { select: "selGeminiTextModel", input: "inpGeminiTextModel", wrap: "wrapGeminiTextCustom" };
  }

  function perbaruiVisibilityProviderGambar() {
    const selected = nilaiInput("aiImageProviderSelect") || (aiSettings && aiSettings.imageProviderId) || "inherit";
    const modeNow = aiMode();
    const imageOn = modeNow === "text-image" || modeNow === "full";
    const fields = {
      gemini: "dedicatedGeminiImageFields",
      openai: "dedicatedOpenAiImageFields",
      cloudflare: "cloudflareImageFields",
      huggingface: "huggingfaceImageFields",
      nvidia: "nvidiaImageFields"
    };
    Object.keys(fields).forEach((id) => {
      const el = document.getElementById(fields[id]);
      if (el) el.style.display = imageOn && selected === id ? "" : "none";
    });
    const note = document.getElementById("imageInheritNote");
    if (note) note.style.display = imageOn && selected === "inherit" ? "" : "none";
    // URL proxy hanya relevan untuk dua provider yang diblokir CORS.
    const proxyWrap = document.getElementById("imageProxyFieldWrap");
    if (proxyWrap) proxyWrap.style.display = imageOn && (selected === "cloudflare" || selected === "nvidia") ? "" : "none";
    renderPemakaianGambar();
  }

  const MODE_HINTS = {
    demo: "DEMO aktif: poster dan caption dibuat engine lokal di browser ini. Form konfigurasi AI disembunyikan.",
    webllm: "WebLLM aktif: caption dan direktur desain berjalan lokal di browser. Tidak ada konfigurasi provider.",
    text: "AI Text Generate: caption dan brief dari provider Anda. Poster tetap digambar engine lokal.",
    "text-image": "AI Text + Image Generate: latar gambar dari AI, teks produk/harga/CTA tetap ditimpakan engine lokal secara akurat.",
    full: "FULL AI (eksperimental): model gambar ikut membuat teks di dalam gambar. Periksa nama, harga, dan CTA pada hasil."
  };

  function perbaruiModeCepatAI() {
    const mode = aiMode();
    const showText = mode === "text" || mode === "text-image" || mode === "full";
    const showImage = mode === "text-image" || mode === "full";
    const imageProvider = nilaiInput("aiImageProviderSelect") || (aiSettings && aiSettings.imageProviderId) || "inherit";
    const activeTextId = nilaiInput("aiProviderSelect") || (aiSettings ? aiSettings.activeProviderId : "gemini");

    document.querySelectorAll(".ai-source-text-field").forEach((el) => {
      el.style.display = "none";
    });
    document.querySelectorAll(".ai-source-image-field").forEach((el) => {
      el.style.display = showImage ? "" : "none";
    });
    const details = document.getElementById("aiSettingsDetails");
    if (details) {
      details.style.display = showText ? "" : "none";
      if (showText) details.open = true;
    }

    const wrapTextProvider = document.getElementById("wrapAiTextProvider");
    if (wrapTextProvider) wrapTextProvider.style.display = showText ? "" : "none";
    const geminiFields = document.getElementById("geminiFields");
    if (geminiFields) geminiFields.style.display = showText && activeTextId !== "openai" ? "" : "none";
    const openaiFields = document.getElementById("openaiFields");
    if (openaiFields) openaiFields.style.display = showText && activeTextId === "openai" ? "" : "none";

    document.querySelectorAll(".text-subhead").forEach((el) => {
      el.style.display = showText ? "" : "none";
    });
    document.querySelectorAll(".image-subhead").forEach((el) => {
      el.style.display = showImage ? "" : "none";
    });
    document.querySelectorAll(".allow-image-row").forEach((el) => {
      el.style.display = showImage ? "" : "none";
    });
    document.querySelectorAll(".inherit-image-field").forEach((el) => {
      if (el.id && el.id.indexOf("wrap") === 0) return;
      el.style.display = showImage && imageProvider === "inherit" ? "" : "none";
    });
    const inheritGeminiFields = document.getElementById("inheritGeminiImageFields");
    if (inheritGeminiFields) {
      inheritGeminiFields.style.display = showImage && imageProvider === "inherit" && activeTextId !== "openai" ? "" : "none";
    }
    const inheritOpenAiFields = document.getElementById("inheritOpenAiImageFields");
    if (inheritOpenAiFields) {
      inheritOpenAiFields.style.display = showImage && imageProvider === "inherit" && activeTextId === "openai" ? "" : "none";
    }

    const webllmCard = document.getElementById("webllmCard");
    if (webllmCard) webllmCard.hidden = mode !== "webllm";
    const textSection = document.getElementById("aiTextConfigSection");
    if (textSection) textSection.style.display = showText ? "" : "none";
    const imageSection = document.getElementById("aiImageConfigSection");
    if (imageSection) imageSection.style.display = showImage ? "" : "none";
    const imageActions = document.getElementById("aiImageActions");
    if (imageActions) imageActions.style.display = showImage ? "" : "none";
    const hint = document.getElementById("aiModeHint");
    if (hint) hint.textContent = MODE_HINTS[mode] || MODE_HINTS.demo;

    perbaruiVisibilityProviderGambar();
    const quickStatus = document.getElementById("aiQuickStatus");
    const keyStatus = document.getElementById("aiKeyStatus");
    if (quickStatus) quickStatus.textContent = keyStatus ? keyStatus.textContent : "";
  }

  function aiCredentialSignature(settings) {
    if (!settings || !window.ContentAIProvider) return "";
    const n = window.ContentAIProvider.normalizeSettings(settings);
    return JSON.stringify({
      a: n.activeProviderId,
      i: n.imageProviderId,
      al: n.allowImageGeneration,
      p: n.providers,
      ip: n.imageProviders
    });
  }

  function aiTextSignature(normalized) {
    const p = normalized.providers || {};
    const pick = (prov) => ({
      apiKey: prov.apiKey || "",
      textModel: prov.textModel || "",
      presetId: prov.presetId || undefined,
      baseUrl: prov.baseUrl || undefined
    });
    return JSON.stringify({ a: normalized.activeProviderId, gemini: pick(p.gemini || {}), openai: pick(p.openai || {}) });
  }

  function aiImageSignature(normalized) {
    const p = normalized.providers || {};
    return JSON.stringify({
      i: normalized.imageProviderId,
      al: normalized.allowImageGeneration,
      px: normalized.imageProxyBase || "",
      geminiImageModel: (p.gemini || {}).imageModel || "",
      openaiImageModel: (p.openai || {}).imageModel || "",
      ip: normalized.imageProviders || {}
    });
  }

  function setDirtyLabel(id, dirty, dirtyText) {
    const el = document.getElementById(id);
    if (!el) return;
    // Status hanya ditampilkan saat ada perubahan yang belum disimpan,
    // agar tidak ada baris "tersimpan" yang berulang di kedua grup.
    el.textContent = dirty ? dirtyText : "";
    el.classList.toggle("is-dirty", dirty);
  }

  function updateAiDirtyStatus() {
    if (!window.ContentAIProvider) return false;
    const hasLabel =
      document.getElementById("aiDirtyTextStatus") || document.getElementById("aiDirtyImageStatus");
    if (!hasLabel) return false;
    let textDirty = false;
    let imageDirty = false;
    try {
      const draft = window.ContentAIProvider.normalizeSettings(collectAiSettingsFromForm(false));
      const saved = window.ContentAIProvider.normalizeSettings(aiSettings);
      textDirty = aiTextSignature(draft) !== aiTextSignature(saved);
      imageDirty = aiImageSignature(draft) !== aiImageSignature(saved);
    } catch (_) {
      textDirty = false;
      imageDirty = false;
    }
    setDirtyLabel(
      "aiDirtyTextStatus",
      textDirty,
      "● Perubahan AI Text belum disimpan. Klik Simpan AI Text."
    );
    setDirtyLabel(
      "aiDirtyImageStatus",
      imageDirty,
      "● Perubahan AI Image belum disimpan. Klik Simpan AI Image."
    );
    return textDirty || imageDirty;
  }

  // Simpan hanya domain AI Text (provider teks aktif + kredensial/model teks).
  window.simpanAiText = function () {
    if (!window.ContentAIProvider) return;
    const draft = collectAiSettingsFromForm(false);
    const saved = JSON.parse(JSON.stringify(aiSettings || window.ContentAIProvider.loadSettings()));
    saved.activeProviderId = draft.activeProviderId;
    saved.providers = saved.providers || {};
    ["gemini", "openai"].forEach((id) => {
      const from = (draft.providers || {})[id] || {};
      const to = Object.assign({}, saved.providers[id] || {}, {
        apiKey: from.apiKey || "",
        textModel: from.textModel || ""
      });
      if (id === "openai") {
        to.presetId = from.presetId || "custom";
        to.baseUrl = from.baseUrl || "";
      }
      saved.providers[id] = to;
    });
    aiSettings = window.ContentAIProvider.saveSettings(saved);
    if (aiSettings.posterMode === "local") {
      aiBackgroundSource = null;
      aiBrief = null;
      aiPosterMeta = null;
    }
    refreshModeStatus();
    updateAiDirtyStatus();
    perbaruiPratinjauPrompt();
    showToast("Konfigurasi AI Text tersimpan hanya di perangkat ini.");
  };

  // Simpan hanya domain AI Image (provider gambar, kredensial/model gambar, izin).
  window.simpanAiImage = function () {
    if (!window.ContentAIProvider) return;
    const draft = collectAiSettingsFromForm(false);
    const saved = JSON.parse(JSON.stringify(aiSettings || window.ContentAIProvider.loadSettings()));
    saved.imageProviderId = draft.imageProviderId;
    saved.allowImageGeneration = draft.allowImageGeneration;
    saved.imageProxyBase = draft.imageProxyBase;
    saved.imageProviders = JSON.parse(JSON.stringify(draft.imageProviders || {}));
    saved.providers = saved.providers || {};
    saved.providers.gemini = Object.assign({}, saved.providers.gemini || {}, {
      imageModel: ((draft.providers || {}).gemini || {}).imageModel || ""
    });
    saved.providers.openai = Object.assign({}, saved.providers.openai || {}, {
      imageModel: ((draft.providers || {}).openai || {}).imageModel || ""
    });
    aiSettings = window.ContentAIProvider.saveSettings(saved);
    refreshModeStatus();
    updateAiDirtyStatus();
    showToast("Konfigurasi AI Image tersimpan hanya di perangkat ini.");
  };

  window.ubahModePenggunaan = function (mode) {
    if (!window.ContentAIProvider) return;
    const saved = window.ContentAIProvider.loadSettings();
    const next = window.ContentAIProvider.normalizeSettings(
      Object.assign({}, saved, {
        mode: mode,
        // Memilih mode bergambar berarti niat memakai gambar AI; konfirmasi
        // biaya per generate tetap berlaku sebelum panggilan gambar.
        allowImageGeneration: mode === "text-image" || mode === "full" ? true : saved.allowImageGeneration
      })
    );
    aiSettings = window.ContentAIProvider.saveSettings(next);
    const sel = document.getElementById("aiModeSelect");
    if (sel) sel.value = mode;
    setelNilaiInput("aiSourceMode", aiSettings.sourceMode);
    const allowEl = document.getElementById("inpAllowImageGeneration");
    if (allowEl) allowEl.checked = !!aiSettings.allowImageGeneration;
    if (aiSettings.posterMode === "local") {
      aiBackgroundSource = null;
      aiBrief = null;
      aiPosterMeta = null;
    }
    perbaruiModeCepatAI();
    refreshModeStatus();
    updateAiDirtyStatus();
    perbaruiPratinjauPrompt();
    if (mode === "webllm") refreshWebllmCard();
    if (aiSettings.posterMode === "local") renderVarianPoster(bacaInputForm());
    const labels = {
      demo: "Mode DEMO aktif. Poster dan caption memakai engine lokal.",
      webllm: "Mode WebLLM aktif. Caption dan direktur desain berjalan lokal di browser.",
      text: aiTextReady() ? "Mode AI Text Generate aktif." : "Mode AI Text dipilih — isi lalu Simpan AI Provider agar siap.",
      "text-image": aiImageReady() ? "Mode AI Text + Image aktif." : "Mode AI Text + Image dipilih — lengkapi form lalu Simpan AI Provider.",
      full: "Mode FULL AI aktif (eksperimental). Periksa teks gambar dengan teliti."
    };
    showToast(labels[mode] || "Mode berubah.");
  };

  function refreshWebllmCard() {
    const api = window.ContentWebLLM;
    const sel = document.getElementById("selWebllmModel");
    const status = document.getElementById("webllmStatus");
    const btnLoad = document.getElementById("btnMuatWebllm");
    if (sel && api && !sel.options.length) {
      api.MODELS.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = `${m.label} — ${m.approxSize}`;
        opt.title = m.note;
        sel.appendChild(opt);
      });
    }
    if (sel) sel.value = webllmModelId();
    if (!status || !api) return;
    if (!api.isSupported()) {
      status.textContent = "WebLLM tidak didukung di browser ini (WebGPU tidak tersedia). Mode DEMO tetap berfungsi penuh.";
      if (btnLoad) btnLoad.disabled = true;
      if (sel) sel.disabled = true;
      return;
    }
    if (btnLoad) btnLoad.disabled = false;
    if (sel) sel.disabled = false;
    const modelId = sel ? sel.value : webllmModelId();
    if (api.loadedModelId() === modelId) {
      status.textContent = `Model aktif: ${api.getModel(modelId).label}. Caption dan direktur desain berjalan lokal.`;
    } else if (api.hasConsent(modelId)) {
      status.textContent = "Model sudah berada di cache browser ini. Klik Muat Model untuk mengaktifkannya, atau langsung klik Generate.";
    } else {
      status.textContent = `Model belum diunduh (${api.getModel(modelId).approxSize}). Klik Muat Model untuk menyetujui unduhan pertama pada perangkat ini.`;
    }
  }

  window.ubahModelWebllm = function (modelId) {
    if (!window.ContentAIProvider) return;
    const saved = window.ContentAIProvider.loadSettings();
    saved.webllmModelId = modelId;
    aiSettings = window.ContentAIProvider.saveSettings(saved);
    const api = window.ContentWebLLM;
    if (api && api.loadedModelId() && api.loadedModelId() !== modelId) {
      api.unload();
    }
    refreshWebllmCard();
    if (api) showToast(`Model WebLLM dipilih: ${api.getModel(modelId).label}. ${api.getModel(modelId).note}`);
  };

  window.muatModelWebllm = async function () {
    const api = window.ContentWebLLM;
    if (!api) return;
    const modelId = webllmModelId();
    const status = document.getElementById("webllmStatus");
    const wrap = document.getElementById("webllmProgressWrap");
    const bar = document.getElementById("webllmProgressBar");
    const text = document.getElementById("webllmProgressText");
    const btn = document.getElementById("btnMuatWebllm");
    if (btn) btn.disabled = true;
    if (wrap) wrap.hidden = false;
    try {
      await api.loadModel(modelId, {
        consented: true,
        onProgress: (report) => {
          const progress = typeof report.progress === "number" ? report.progress : 0;
          if (bar) bar.style.width = `${Math.round(progress * 100)}%`;
          if (text) text.textContent = report.text || `Mengunduh model… ${Math.round(progress * 100)}%`;
          if (status) status.textContent = "Mengunduh/menyiapkan model WebLLM…";
        }
      });
      if (bar) bar.style.width = "100%";
      if (text) text.textContent = "Model WebLLM siap dipakai pada mode WebLLM.";
      showToast("Model WebLLM berhasil dimuat. Mode WebLLM siap dipakai.");
    } catch (err) {
      if (text) text.textContent = "";
      showToast(`Model WebLLM gagal dimuat — mode DEMO tetap berfungsi. ${err.userMessage || err.message || ""}`.trim());
    } finally {
      if (btn) btn.disabled = false;
      refreshWebllmCard();
      refreshModeStatus();
    }
  };

  window.hapusCacheWebllm = async function () {
    const api = window.ContentWebLLM;
    if (!api) return;
    try {
      await api.clearCache();
      const bar = document.getElementById("webllmProgressBar");
      if (bar) bar.style.width = "0%";
      refreshWebllmCard();
      refreshModeStatus();
      showToast("Cache model WebLLM dihapus dari browser ini.");
    } catch (_) {
      showToast("Cache model WebLLM tidak dapat dihapus pada browser ini.");
    }
  };

  // Nama lama dipertahankan sebagai jembatan; UI kini memakai dropdown Mode.
  window.ubahToggleAiTeks = function (checked) {
    window.ubahModePenggunaan(checked ? "text" : "demo");
  };

  window.ubahToggleAiGambar = function (checked) {
    window.ubahModePenggunaan(checked ? "text-image" : "text");
  };

  window.ubahProviderGambarAI = function () {
    if (!window.ContentAIProvider) return;
    perbaruiModeCepatAI();
    updateAiDirtyStatus();
    const draft = collectAiSettingsFromForm(false);
    const desc = window.ContentAIProvider.describeSettings(draft);
    showToast(
      desc && desc.readyImage
        ? `Provider gambar ${desc.imageModel} siap — klik Simpan AI Provider untuk menyimpannya.`
        : "Provider gambar dipilih. Lengkapi kredensial/model gambar, lalu Simpan AI Provider."
    );
  };

  function aturDropdownModel(provider, kind, storedValue) {
    if (!window.ContentAIProvider) return;
    const ids = modelFieldIds(provider, kind);
    const sel = document.getElementById(ids.select);
    const inp = document.getElementById(ids.input);
    const wrap = document.getElementById(ids.wrap);
    if (!sel) return;
    const preset = provider === "openai" ? ((aiSettings.providers.openai || {}).presetId || "custom") : null;
    const options = window.ContentAIProvider.getModelOptions(provider, preset, kind);
    sel.innerHTML = "";
    options.forEach((option) => {
      const opt = document.createElement("option");
      opt.value = option.id;
      opt.textContent = option.label;
      opt.title = option.id || option.label;
      sel.appendChild(opt);
    });
    const value = storedValue || "";
    if (options.some((option) => option.id === value)) {
      sel.value = value;
      if (inp) inp.value = value;
    } else if (value) {
      sel.value = "__custom__";
      if (inp) inp.value = value;
    } else {
      sel.value = kind === "image" ? "" : "__custom__";
      if (inp) inp.value = "";
    }
    if (wrap) wrap.style.display = sel.value === "__custom__" ? "" : "none";
  }

  function nilaiModelDariForm(provider, kind) {
    const ids = modelFieldIds(provider, kind);
    const sel = document.getElementById(ids.select);
    if (sel && sel.value === "__custom__") return nilaiInput(ids.input);
    if (sel) return sel.value;
    return nilaiInput(ids.input);
  }

  window.ubahPilihanModel = function (provider, kind) {
    const ids = modelFieldIds(provider, kind);
    const sel = document.getElementById(ids.select);
    const wrap = document.getElementById(ids.wrap);
    if (wrap) wrap.style.display = sel && sel.value === "__custom__" ? "" : "none";
    if (sel && sel.value === "__custom__") {
      const inp = document.getElementById(ids.input);
      if (inp) inp.focus();
    }
    updateAiDirtyStatus();
    perbaruiPratinjauPrompt();
  };

  function applyAiSettingsToForm() {
    if (!aiSettings || !window.ContentAIProvider) return;
    setelNilaiInput("aiSourceMode", aiSettings.sourceMode);
    setelNilaiInput("aiModeSelect", aiSettings.mode || "demo");
    setelNilaiInput("aiProviderSelect", aiSettings.activeProviderId);
    const gemini = aiSettings.providers.gemini || {};
    const openai = aiSettings.providers.openai || {};
    setelNilaiInput("inpGeminiApiKey", gemini.apiKey || "");
    aturDropdownModel("gemini", "text", gemini.textModel || "");
    aturDropdownModel("gemini", "image", gemini.imageModel || "");
    setelNilaiInput("inpAiPreset", openai.presetId || "custom");
    setelNilaiInput("inpOpenAiBaseUrl", openai.baseUrl || "");
    setelNilaiInput("inpOpenAiApiKey", openai.apiKey || "");
    aturDropdownModel("openai", "text", openai.textModel || "");
    aturDropdownModel("openai", "image", openai.imageModel || "");
    setelNilaiInput("aiImageProviderSelect", aiSettings.imageProviderId || "inherit");
    setelNilaiInput("inpImageProxyBase", aiSettings.imageProxyBase || "");
    const allowEl = document.getElementById("inpAllowImageGeneration");
    if (allowEl) allowEl.checked = !!aiSettings.allowImageGeneration;
    const ip = aiSettings.imageProviders || {};
    setelNilaiInput("inpDedicatedGeminiImageApiKey", (ip.gemini || {}).apiKey || "");
    aturDropdownModel("dedicated-gemini", "image", (ip.gemini || {}).imageModel || "");
    setelNilaiInput("inpDedicatedOpenAiImageBaseUrl", (ip.openai || {}).baseUrl || "");
    setelNilaiInput("inpDedicatedOpenAiImageApiKey", (ip.openai || {}).apiKey || "");
    aturDropdownModel("dedicated-openai", "image", (ip.openai || {}).imageModel || "");
    setelNilaiInput("inpCloudflareAccountId", (ip.cloudflare || {}).accountId || "");
    setelNilaiInput("inpCloudflareApiToken", (ip.cloudflare || {}).apiToken || "");
    aturDropdownModel("cloudflare", "image", (ip.cloudflare || {}).imageModel || "");
    setelNilaiInput("inpHfApiToken", (ip.huggingface || {}).apiToken || "");
    setelNilaiInput("inpHfBaseUrl", (ip.huggingface || {}).baseUrl || "https://router.huggingface.co/hf-inference/models");
    aturDropdownModel("huggingface", "image", (ip.huggingface || {}).imageModel || "");
    setelNilaiInput("inpNvidiaApiKey", (ip.nvidia || {}).apiKey || "");
    aturDropdownModel("nvidia", "image", (ip.nvidia || {}).imageModel || "");
    perbaruiVisibilityProviderGambar();
    const geminiFields = document.getElementById("geminiFields");
    const openaiFields = document.getElementById("openaiFields");
    if (geminiFields) geminiFields.style.display = aiSettings.activeProviderId === "openai" ? "none" : "";
    if (openaiFields) openaiFields.style.display = aiSettings.activeProviderId === "openai" ? "" : "none";
    refreshModeStatus();
    perbaruiModeCepatAI();
    refreshWebllmCard();
    updateAiDirtyStatus();
    perbaruiPratinjauPrompt();
  }

  // Mengambil draft dari form. Kredensial/model hanya ditulis ke
  // localStorage bila saveToStorage=true (tombol Simpan AI Provider);
  // dropdown Mode berlaku langsung lewat ubahModePenggunaan.
  function collectAiSettingsFromForm(saveToStorage) {
    if (!window.ContentAIProvider) return aiSettings;
    const current = aiSettings || window.ContentAIProvider.loadSettings();
    const next = JSON.parse(JSON.stringify(current));
    const mode = nilaiInput("aiModeSelect") || next.mode || "demo";
    next.mode = mode;
    const fields = window.ContentAIProvider.modeFields(mode);
    next.sourceMode = fields.sourceMode;
    next.posterMode = fields.posterMode;
    next.activeProviderId = nilaiInput("aiProviderSelect") === "openai" ? "openai" : "gemini";
    const imageProviderValue = nilaiInput("aiImageProviderSelect");
    next.imageProviderId = ["inherit", "gemini", "openai", "cloudflare", "huggingface", "nvidia"].includes(imageProviderValue) ? imageProviderValue : "inherit";
    next.imageProxyBase = nilaiInput("inpImageProxyBase");
    const allowEl = document.getElementById("inpAllowImageGeneration");
    next.allowImageGeneration =
      mode === "text-image" || mode === "full" ? !!(allowEl && allowEl.checked) : fields.allowImageGeneration;
    next.providers = next.providers || {};
    next.providers.gemini = Object.assign({}, current.providers.gemini || {}, {
      apiKey: nilaiInput("inpGeminiApiKey"),
      textModel: nilaiModelDariForm("gemini", "text"),
      imageModel: nilaiModelDariForm("gemini", "image")
    });
    next.providers.openai = Object.assign({}, current.providers.openai || {}, {
      presetId: nilaiInput("inpAiPreset") || "custom",
      baseUrl: nilaiInput("inpOpenAiBaseUrl"),
      apiKey: nilaiInput("inpOpenAiApiKey"),
      textModel: nilaiModelDariForm("openai", "text"),
      imageModel: nilaiModelDariForm("openai", "image")
    });
    const currentIp = current.imageProviders || {};
    next.imageProviders = {
      gemini: {
        apiKey: nilaiInput("inpDedicatedGeminiImageApiKey"),
        imageModel: nilaiModelDariForm("dedicated-gemini", "image")
      },
      openai: {
        baseUrl: nilaiInput("inpDedicatedOpenAiImageBaseUrl"),
        apiKey: nilaiInput("inpDedicatedOpenAiImageApiKey"),
        imageModel: nilaiModelDariForm("dedicated-openai", "image")
      },
      cloudflare: {
        accountId: nilaiInput("inpCloudflareAccountId"),
        apiToken: nilaiInput("inpCloudflareApiToken"),
        imageModel: nilaiModelDariForm("cloudflare", "image")
      },
      huggingface: {
        apiToken: nilaiInput("inpHfApiToken"),
        baseUrl: nilaiInput("inpHfBaseUrl") || "https://router.huggingface.co/hf-inference/models",
        imageModel: nilaiModelDariForm("huggingface", "image")
      },
      nvidia: {
        apiKey: nilaiInput("inpNvidiaApiKey"),
        imageModel: nilaiModelDariForm("nvidia", "image")
      }
    };
    void currentIp;
    const normalized = window.ContentAIProvider.normalizeSettings(next);
    if (saveToStorage) {
      aiSettings = window.ContentAIProvider.saveSettings(normalized);
      return aiSettings;
    }
    return normalized;
  }

  function refreshAiSettingsFromForm() {
    // Generate memakai konfigurasi yang sudah disimpan. Isian yang belum
    // disimpan tidak dipakai diam-diam; pengguna menekan Simpan AI Provider.
    updateAiDirtyStatus();
    return aiSettings;
  }

  function perbaruiPratinjauPrompt() {
    const ta = document.getElementById("aiPromptPreview");
    if (!ta || !window.ContentAIProvider) return;
    try {
      ta.value = window.ContentAIProvider.buildCampaignPrompt(bacaInputForm()).preview;
    } catch (_) {
      ta.value = "";
    }
  }

  window.simpanPengaturanAI = function (silent) {
    if (!window.ContentAIProvider) return;
    aiSettings = collectAiSettingsFromForm(true);
    if (aiSettings.posterMode === "local") {
      aiBackgroundSource = null;
      aiBrief = null;
      aiPosterMeta = null;
    }
    applyAiSettingsToForm();
    if (!silent) showToast("AI Provider tersimpan hanya di perangkat ini.");
  };

  // Select tersembunyi lama: kini mengikuti dropdown Mode.
  window.ubahSumberGenerate = function (value) {
    const source = value || nilaiInput("aiSourceMode");
    const mode = source === "webllm" ? "webllm" : source === "provider" ? "text" : "demo";
    window.ubahModePenggunaan(mode);
  };

  window.ubahProviderAI = function () {
    perbaruiModeCepatAI();
    updateAiDirtyStatus();
    const draft = collectAiSettingsFromForm(false);
    const desc = window.ContentAIProvider ? window.ContentAIProvider.describeSettings(draft) : null;
    showToast(`Provider teks dipilih: ${desc ? desc.providerLabel : "Gemini"}. Klik Simpan AI Provider untuk menyimpannya.`);
  };

  window.ubahPresetOpenAI = function (presetId) {
    const preset = window.ContentAIProvider && window.ContentAIProvider.OPENAI_PRESETS[presetId];
    if (preset && preset.baseUrl) setelNilaiInput("inpOpenAiBaseUrl", preset.baseUrl);
    if (window.ContentAIProvider) {
      const draft = collectAiSettingsFromForm(false);
      const options = window.ContentAIProvider.getModelOptions("openai", presetId, "text");
      void draft;
      void options;
    }
    updateAiDirtyStatus();
    perbaruiPratinjauPrompt();
  };

  window.toggleVisibilitasKunci = function (id, btn) {
    const input = document.getElementById(id);
    if (!input) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    if (btn) btn.textContent = show ? "Sembunyikan" : "Tampilkan";
  };

  window.hapusKunciAI = function () {
    if (!window.ContentAIProvider) return;
    const current = collectAiSettingsFromForm(false);
    aiSettings = window.ContentAIProvider.clearApiKey(current.activeProviderId, current);
    applyAiSettingsToForm();
    showToast("API key provider aktif dihapus dari perangkat ini.");
  };

  window.hapusKunciGambarAI = function () {
    if (!window.ContentAIProvider) return;
    const draft = collectAiSettingsFromForm(false);
    const next = JSON.parse(JSON.stringify(draft));
    const ip = next.imageProviders || (next.imageProviders = {});
    if (next.imageProviderId === "inherit") {
      // Gambar mengikuti provider teks: kunci teks tetap dipertahankan,
      // hanya model gambarnya yang dikosongkan.
      const active = next.providers[next.activeProviderId] || {};
      active.imageModel = "";
      next.providers[next.activeProviderId] = active;
    } else if (next.imageProviderId === "gemini") {
      (ip.gemini = ip.gemini || {}).apiKey = "";
    } else if (next.imageProviderId === "openai") {
      (ip.openai = ip.openai || {}).apiKey = "";
    } else if (next.imageProviderId === "cloudflare") {
      (ip.cloudflare = ip.cloudflare || {}).apiToken = "";
    } else if (next.imageProviderId === "huggingface") {
      (ip.huggingface = ip.huggingface || {}).apiToken = "";
    } else if (next.imageProviderId === "nvidia") {
      (ip.nvidia = ip.nvidia || {}).apiKey = "";
    }
    const wasInherit = next.imageProviderId === "inherit";
    aiSettings = window.ContentAIProvider.saveSettings(next);
    applyAiSettingsToForm();
    showToast(
      wasInherit
        ? "Model gambar dikosongkan. API key teks tidak diubah karena gambar mengikuti provider teks."
        : "Kredensial AI Image provider ini dihapus dari perangkat ini."
    );
  };

  // Periksa kesiapan AI Image dengan verifikasi nyata ke provider (daftar
  // model) tanpa memanggil generate gambar. Kata "terverifikasi" hanya
  // muncul bila provider benar-benar menerima kunci dan modelnya terdaftar;
  // kegagalan apa pun dilaporkan apa adanya.
  window.tesKesiapanAiImage = async function () {
    const btn = document.getElementById("btnTestAiImage");
    if (!window.ContentAIProvider) return;
    const draft = collectAiSettingsFromForm(false);
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memeriksa…";
    }
    try {
      const result = await window.ContentAIProvider.probeImageConnection(draft);
      const needsSave = aiCredentialSignature(draft) !== aiCredentialSignature(aiSettings);
      showToast(result.message + (needsSave ? " Klik Simpan AI Image untuk menyimpannya." : ""));
    } catch (err) {
      showToast(err.userMessage || err.message || "Pemeriksaan AI Image gagal.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Periksa Kesiapan Image";
      }
    }
  };

  // --- Proxy CORS: diagnosa & bantuan deploy ------------------------------
  const WORKER_SOURCE_URL = "../../proxy/ai-image-proxy/src/index.js";
  const WORKER_DEFAULT_ORIGINS_LINE = "const DEFAULT_ALLOWED_ORIGINS = [];";

  function barisDiagnosa(daftar, label, status, detail) {
    if (!daftar) return;
    const li = document.createElement("li");
    li.className = `proxy-diag-item is-${status}`;
    const judul = document.createElement("strong");
    judul.textContent = `${status === "ok" ? "✓" : "✕"} ${label}`;
    li.appendChild(judul);
    if (detail) {
      const isi = document.createElement("span");
      isi.textContent = detail;
      li.appendChild(isi);
    }
    daftar.appendChild(li);
  }

  // Diagnosa tiga langkah: Worker hidup -> origin halaman ini diizinkan ->
  // kredensial diterima provider. Setiap langkah dilaporkan apa adanya.
  window.tesProxyGambarAI = async function () {
    const btn = document.getElementById("btnTestImageProxy");
    const daftar = document.getElementById("imageProxyDiag");
    if (!window.ContentAIProvider) return;
    const draft = collectAiSettingsFromForm(false);
    const base = String(draft.imageProxyBase || "").replace(/\/+$/, "");
    if (daftar) daftar.textContent = "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memeriksa…";
    }
    try {
      if (!base) {
        barisDiagnosa(daftar, "URL proxy kosong", "fail", "Isi URL Worker, atau pakai tombol Salin Kode Worker di panduan di bawah.");
        return;
      }
      let urlValid = true;
      try {
        const u = new URL(base);
        urlValid = u.protocol === "https:" || u.protocol === "http:";
      } catch (_) {
        urlValid = false;
      }
      barisDiagnosa(daftar, "Format URL", urlValid ? "ok" : "fail", urlValid ? base : "Harus URL lengkap, mis. https://ca-ai-image-proxy.nama.workers.dev");
      if (!urlValid) return;

      let health = null;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 10000);
        const res = await fetch(`${base}/health`, { cache: "no-store", signal: ctrl.signal });
        clearTimeout(timer);
        const teks = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        health = JSON.parse(teks);
      } catch (err) {
        barisDiagnosa(
          daftar,
          "Worker dihubungi",
          "fail",
          `Tidak bisa menghubungi ${base}/health (${err.userMessage || err.message}). Periksa URL dan pastikan Worker sudah di-Deploy.`
        );
        return;
      }
      if (!health || health.ok !== true) {
        barisDiagnosa(daftar, "Worker dihubungi", "fail", "Alamat menjawab, tetapi bukan Worker ca-ai-image-proxy.");
        return;
      }
      barisDiagnosa(daftar, "Worker hidup", "ok", `${(health.routes || []).length} rute diteruskan.`);

      const daftarOrigin = Array.isArray(health.allowedOrigins) ? health.allowedOrigins : [];
      const origin = location.origin.replace(/\/+$/, "");
      const originCocok =
        daftarOrigin.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      barisDiagnosa(
        daftar,
        "Origin halaman diizinkan",
        originCocok ? "ok" : "fail",
        originCocok
          ? origin
          : `Worker hanya menerima: ${daftarOrigin.join(", ") || "(kosong)"}. Tambahkan ${origin} ke ALLOWED_ORIGINS lalu Deploy ulang.`
      );
      if (!originCocok) return;

      try {
        const hasil = await window.ContentAIProvider.probeImageConnection(draft);
        barisDiagnosa(daftar, "Kredensial diterima provider", "ok", hasil.message);
      } catch (err) {
        barisDiagnosa(daftar, "Kredensial diterima provider", "fail", err.userMessage || err.message || "Pemeriksaan gagal.");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Tes Proxy";
      }
    }
  };

  // Menyalin kode Worker dengan origin halaman ini sudah tertanam, untuk jalur
  // "tempel di dashboard Cloudflare" tanpa wrangler.toml.
  window.salinKodeWorkerProxy = async function (btn) {
    const labelAsli = btn ? btn.textContent : "Salin Kode Worker";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menyiapkan…";
    }
    try {
      const res = await fetch(WORKER_SOURCE_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let kode = await res.text();
      if (!kode.includes(WORKER_DEFAULT_ORIGINS_LINE)) {
        throw new Error("Kode Worker tidak dikenali, salin manual dari folder proxy/ai-image-proxy");
      }
      const origin = location.origin.replace(/\/+$/, "");
      kode = kode.replace(
        WORKER_DEFAULT_ORIGINS_LINE,
        `const DEFAULT_ALLOWED_ORIGINS = [${JSON.stringify(origin)}];`
      );
      let tersalin = false;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(kode);
          tersalin = true;
        } catch (_) {
          tersalin = false;
        }
      }
      if (!tersalin) {
        const area = document.createElement("textarea");
        area.value = kode;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        tersalin = document.execCommand("copy");
        area.remove();
      }
      showToast(
        tersalin
          ? `Kode Worker disalin (origin ${origin} sudah tertanam). Tempel di dashboard Cloudflare, Deploy, lalu isi URL-nya di kolom atas.`
          : "Browser menolak menyalin otomatis. Buka proxy/ai-image-proxy/src/index.js lalu salin manual."
      );
    } catch (err) {
      showToast(
        `Gagal menyiapkan kode Worker: ${err.message}. Buka halaman ini lewat GitHub Pages (bukan file://) lalu coba lagi.`
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = labelAsli;
      }
    }
  };

  // --- Konfirmasi biaya & penghitung permintaan gambar -------------------
  const IMAGE_USAGE_KEY = "ca_ai_image_usage_v1";
  const BATAS_LUNAK_GAMBAR = 20;

  function tanggalPemakaianGambar() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function bacaPemakaianGambar() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(IMAGE_USAGE_KEY) || "null");
    } catch (_) {
      data = null;
    }
    const konfirmasi = !data || data.konfirmasi !== false;
    if (!data || data.tanggal !== tanggalPemakaianGambar()) {
      return { tanggal: tanggalPemakaianGambar(), jumlah: 0, konfirmasi };
    }
    return { tanggal: data.tanggal, jumlah: Number(data.jumlah) || 0, konfirmasi };
  }

  function tulisPemakaianGambar(data) {
    try {
      localStorage.setItem(IMAGE_USAGE_KEY, JSON.stringify(data));
    } catch (_) {}
    renderPemakaianGambar();
  }

  function renderPemakaianGambar() {
    const catatan = document.getElementById("aiImageUsageNote");
    const centang = document.getElementById("chkKonfirmasiBiayaGambar");
    const data = bacaPemakaianGambar();
    if (centang) centang.checked = data.konfirmasi;
    if (!catatan) return;
    catatan.textContent = data.jumlah
      ? `${data.jumlah} permintaan gambar AI hari ini (${data.tanggal}). Batas lunak ${BATAS_LUNAK_GAMBAR}/hari, hanya peringatan dan tidak memblokir.`
      : "Belum ada permintaan gambar AI hari ini. Setiap generate mengirim satu permintaan berbayar ke provider Anda.";
  }

  window.ubahKonfirmasiBiayaGambar = function (aktif) {
    const data = bacaPemakaianGambar();
    data.konfirmasi = !!aktif;
    tulisPemakaianGambar(data);
  };

  // Dipanggil tepat sebelum panggilan gambar: menanyakan biaya (bila belum
  // dimatikan pengguna) dan mencatat permintaan yang benar-benar dikirim.
  function konfirmasiBiayaGambar(providerLabel) {
    const data = bacaPemakaianGambar();
    if (data.konfirmasi) {
      const peringatan =
        data.jumlah >= BATAS_LUNAK_GAMBAR
          ? `\n\nPerhatian: sudah ${data.jumlah} permintaan hari ini (batas lunak ${BATAS_LUNAK_GAMBAR}).`
          : "";
      const lanjut = window.confirm(
        `Generate gambar mengirim 1 permintaan ke ${providerLabel} memakai API key Anda sendiri, dan bisa mengurangi kuota berbayar.${peringatan}\n\nLanjutkan?`
      );
      if (!lanjut) return false;
    }
    data.jumlah += 1;
    tulisPemakaianGambar(data);
    return true;
  }

  window.tesKoneksiAI = async function () {
    const btn = document.getElementById("btnTestAi");
    if (!window.ContentAIProvider) return;
    const draft = collectAiSettingsFromForm(false);
    const draftDesc = window.ContentAIProvider.describeSettings(draft);
    if (!draftDesc.readyText) {
      showToast("Provider belum siap untuk tes. Isi API key, model teks, dan base URL yang valid, lalu Simpan AI Provider.");
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menghubungi...";
    }
    try {
      const needsSave = aiCredentialSignature(draft) !== aiCredentialSignature(aiSettings);
      const result = await window.ContentAIProvider.testConnection(draft);
      refreshModeStatus();
      showToast(result.message + (needsSave ? " Pengujian memakai isian saat ini — klik Simpan AI Text untuk menyimpannya." : ""));
    } catch (err) {
      showToast(err.userMessage || err.message || "Tes koneksi gagal.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Tes Koneksi";
      }
    }
  };

  function fallbackCaptions(data) {
    aiCaptionMeta = { label: "Engine lokal", providerLabel: "", textModel: "" };
    setCaptionSourceLabel("Engine lokal (cadangan)");
    return window.CaptionEngine.generateLocalCaptions(data);
  }

  async function generateCaptionsOnly(data) {
    refreshAiSettingsFromForm();
    if (aiModeIsWebllm() && window.ContentWebLLM) {
      try {
        const result = await window.ContentWebLLM.generateCaptions(data, webllmModelId(), {});
        aiCaptionMeta = {
          label: `WebLLM • ${result.textModel}`,
          providerLabel: "WebLLM",
          textModel: result.textModel
        };
        setCaptionSourceLabel(`WebLLM • ${result.textModel}`);
        return result.captions;
      } catch (err) {
        showToast(`WebLLM gagal — memakai cadangan lokal. ${err.userMessage || err.message || ""}`.trim());
        return fallbackCaptions(data);
      }
    }
    if (!aiSourceIsProvider() || !aiTextReady() || !window.ContentAIProvider) {
      return fallbackCaptions(data);
    }
    try {
      const result = await window.ContentAIProvider.generateCaptions(data, aiSettings);
      aiCaptionMeta = {
        label: `AI BYOK • ${result.providerLabel}`,
        providerLabel: result.providerLabel,
        textModel: result.textModel
      };
      setCaptionSourceLabel(`AI BYOK • ${result.providerLabel} • ${result.textModel}`);
      return result.captions;
    } catch (err) {
      showToast(`Caption AI gagal — memakai cadangan lokal. ${err.userMessage || err.message || ""}`.trim());
      return fallbackCaptions(data);
    }
  }

  // Provider gambar lain (termasuk "ikuti provider teks") yang konfigurasinya
  // sudah lengkap, untuk disarankan saat provider aktif gagal.
  function saranProviderGambarSiap() {
    if (!window.ContentAIProvider || !aiSettings) return "";
    const currentId = aiSettings.imageProviderId || "inherit";
    const ready = [];
    ["inherit", "gemini", "openai", "cloudflare", "huggingface", "nvidia"].forEach((id) => {
      if (id === currentId) return;
      const trial = Object.assign({}, aiSettings, {
        imageProviderId: id,
        allowImageGeneration: true,
        posterMode: aiSettings.posterMode === "full" ? "full" : "visual"
      });
      const desc = window.ContentAIProvider.describeSettings(trial);
      if (desc && desc.readyImage) ready.push(`${desc.imageProviderLabel} (${desc.imageModel})`);
    });
    return ready.length
      ? ` Provider gambar lain yang konfigurasinya siap: ${ready.join(", ")}. Ganti di grup AI Image bila ingin mencobanya.`
      : "";
  }

  async function generateAiVisual(data, existingBrief, allowBriefCall) {
    const result = { mode: "local", brief: existingBrief || null, cancelled: false };
    const desc = describeAi();
    if (!desc || desc.posterMode === "local") {
      setPosterSourceLabel("Template lokal");
      return result;
    }
    if (!aiImageReady()) {
      setPosterSourceLabel(desc.readyText ? `Caption AI • Poster lokal (${desc.providerLabel})` : "Template lokal");
      return result;
    }
    try {
      let brief = existingBrief || null;
      if (!brief && aiSourceIsProvider() && aiTextReady() && allowBriefCall !== false) {
        try {
          const briefResult = await window.ContentAIProvider.generateDesignBrief(data, aiSettings);
          brief = briefResult.brief;
        } catch (briefErr) {
          showToast(`Brief AI gagal — memakai brief lokal untuk gambar. ${briefErr.userMessage || briefErr.message || ""}`.trim());
          brief = window.ContentAIProvider.buildLocalBrief(data);
        }
      }
      if (!brief) brief = window.ContentAIProvider.buildLocalBrief(data);
      aiBrief = brief;
      if (!konfirmasiBiayaGambar(desc.imageProviderLabel || desc.providerLabel || "provider gambar")) {
        setPosterSourceLabel("Poster lokal (permintaan dibatalkan)");
        showToast("Permintaan gambar dibatalkan. Poster dibuat engine lokal tanpa biaya.");
        result.cancelled = true;
        return result;
      }
      const imageResult = await window.ContentAIProvider.generateImage(data, brief, aiSettings);
      aiBackgroundSource = imageResult.source;
      aiPosterMeta = {
        providerLabel: imageResult.providerLabel,
        imageProviderLabel: imageResult.imageProviderLabel || imageResult.providerLabel,
        requestedProviderId: imageResult.requestedProviderId || "",
        imageModel: imageResult.imageModel,
        posterMode: imageResult.posterMode,
        mood: brief.mood || "",
        rationale: brief.rationale || ""
      };
      setPosterSourceLabel(imageResult.posterMode === "full" ? "AI Penuh • periksa teks gambar" : "AI Visual + Teks Akurat");
      result.mode = imageResult.posterMode === "full" ? "full" : "visual";
      result.brief = brief;
      return result;
    } catch (err) {
      aiBackgroundSource = null;
      aiPosterMeta = null;
      setPosterSourceLabel("Poster lokal (fallback AI)");
      showToast(`Visual AI gagal — memakai poster lokal. ${err.userMessage || err.message || ""}${saranProviderGambarSiap()}`.trim());
      result.error = err;
      return result;
    }
  }

  function sisipkanVarianAI(data) {
    if (!aiBackgroundSource) return null;
    const layoutId = aiPosterMeta && aiPosterMeta.posterMode === "full" ? "ai-penuh" : "ai-visual";
    const paletteId = (window.PosterEngine.defaultSpec(data) || {}).paletteId;
    const spec = { layoutId, paletteId, ratio: (data && data.ratio) || "feed" };
    const cnv = document.createElement("canvas");
    const dataUrl = window.PosterEngine.renderVariant(data, spec, cnv);
    const palette = window.PosterEngine.getPalette ? window.PosterEngine.getPalette(paletteId, data) : null;
    const variant = {
      id: `VAR-AI-${Date.now()}`,
      spec,
      layoutId,
      paletteId,
      layoutName: layoutId === "ai-penuh" ? "AI Penuh (Eksperimental)" : "AI Visual + Teks Akurat",
      paletteName: palette ? palette.name : "Palet Brand",
      dataUrl
    };
    currentVariants = [variant, ...currentVariants.filter((v) => v.layoutId !== "ai-visual" && v.layoutId !== "ai-penuh")].slice(0, 6);
    selectedVariantId = variant.id;
    renderGallery(currentVariants);
    renderMainPoster(data, spec);
    perbaruiGaleriSelection();
    return variant;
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

  function renderVarianPoster(data, directive) {
    currentVariants = window.PosterEngine.generateVariants(data, 6, directive || null);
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

  // --- Muat kembali proyek dari akun ke Studio (Fase E/F-05) ----------------
  function pisahCaptionTersimpan(raw) {
    const text = String(raw || "").trim();
    const idx = text.lastIndexOf("\n\n#");
    if (idx >= 0) return { teks: text.slice(0, idx).trim(), hashtags: text.slice(idx + 2).trim() };
    return { teks: text, hashtags: "" };
  }

  window.muatProyekKeStudio = function (project) {
    const data = project && project.data && typeof project.data === "object" ? project.data : project || {};
    const bk = data.brandKit && typeof data.brandKit === "object" ? data.brandKit : {};
    setelNilaiInput("inpProduk", data.produk || "");
    setelNilaiInput("inpHarga", data.harga || "");
    setelNilaiInput("inpPeriode", data.periode || "");
    setelNilaiInput("inpAudiens", data.audiens || "");
    setelNilaiInput("inpBrand", data.brand || "");
    setelNilaiInput("inpKota", data.kota || "");
    setelNilaiInput("inpTanggalTayang", data.tanggalTayang || todayStr());
    setelNilaiInput("inpPic", data.pic || "");
    setelNilaiInput("inpKategori", bk.kategori || data.kategori || "");
    setelNilaiInput("inpCta", bk.cta || data.cta || "");
    setelNilaiInput("inpKontak", bk.kontak || data.kontak || "");
    setelNilaiInput("inpWarnaUtama", bk.warnaUtama || data.warnaUtama || "#7f1d1d");
    setelNilaiInput("inpWarnaAksen", bk.warnaAksen || data.warnaAksen || "#f87171");
    setelNilaiInput("inpContohGaya", bk.contohGaya || data.contohGaya || "");
    setelNilaiInput("inpLarangan", bk.larangan || data.larangan || "");
    const pakaiWarna = document.getElementById("inpPakaiWarnaBrand");
    if (pakaiWarna) pakaiWarna.checked = !!(bk.useBrandColors || data.useBrandColors);
    const setSelect = (id, value) => {
      const node = document.getElementById(id);
      if (!node || !value) return;
      if (Array.prototype.some.call(node.options, (o) => o.value === value)) node.value = value;
    };
    setSelect("inpPlatform", data.platform);
    setSelect("inpNada", data.nada);
    setSelect("inpTemplate", data.template);
    setSelect("inpRasio", data.ratio);

    // Foto produk tidak disimpan di akun: kosongkan agar poster lama tidak
    // tercampur dengan proyek yang dimuat.
    posterPhotoSource = null;
    if (posterPhotoObjectUrl) {
      URL.revokeObjectURL(posterPhotoObjectUrl);
      posterPhotoObjectUrl = "";
    }
    const fotoInput = document.getElementById("inpFoto");
    if (fotoInput) fotoInput.value = "";
    const btnHapusFoto = document.getElementById("btnHapusFoto");
    if (btnHapusFoto) btnHapusFoto.style.display = "none";
    const fotoStatus = document.getElementById("fotoStatus");
    if (fotoStatus) fotoStatus.textContent = "Proyek dimuat tanpa foto (foto tidak disimpan di akun).";
    aiBackgroundSource = null;
    aiBrief = null;
    aiPosterMeta = null;

    const cap = pisahCaptionTersimpan(data.caption);
    currentCaptions = [
      {
        opsi: "Opsi A",
        gaya: "Tersimpan di akun",
        teks: cap.teks || "(caption kosong)",
        hashtags: cap.hashtags
      }
    ];
    selectedCaptionIndex = 0;
    renderKartuCaption(currentCaptions);

    activeScheduleId =
      data.scheduleId && window.ContentScheduler.getSchedules().some((s) => s.id === data.scheduleId)
        ? data.scheduleId
        : null;

    window.tampilkanHalamanAplikasi("studio", true, true);
    renderVarianPoster(bacaInputForm());
    perbaruiPratinjauPrompt();
    perbaruiPratinjauBrand();
    showToast("Proyek dari akun dimuat ke Studio. Periksa teks sebelum generate ulang.");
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
    if (aiBusy) return;

    const btn = document.getElementById("btnGenerate");
    refreshAiSettingsFromForm();
    const formData = bacaInputForm();
    const newId = buatIdBaru();
    formData.id = newId;
    formData.action = "generate";

    // Generate utama selalu mulai dari visual baru; jangan memakai latar AI lama.
    aiBackgroundSource = null;
    aiBrief = null;
    aiPosterMeta = null;
    formData.aiBackgroundSource = null;

    const desc = describeAi();
    const useAiText = aiSourceIsProvider() && aiTextReady();

    if (btn) {
      btn.disabled = true;
      btn.textContent = aiModeIsWebllm()
        ? "WebLLM lokal membuat caption & direktur desain..."
        : useAiText
          ? `Menghubungi AI teks ${desc.providerLabel} milik Anda...`
          : desc && desc.readyImage
            ? `Membuat visual AI (${desc.imageProviderLabel})...`
            : "Membuat poster lokal, caption & jadwal...";
    }
    aiBusy = true;

    try {
      // Galeri lokal selalu disiapkan lebih dulu sebagai fallback yang aman.
      renderVarianPoster(formData);
      setPosterSourceLabel("Template lokal");

      let captionsResult;
      let brief = null;
      let campaignFailed = false;
      let layoutDirective = null;

      if (aiModeIsWebllm() && window.ContentWebLLM) {
        try {
          const capResult = await window.ContentWebLLM.generateCaptions(formData, webllmModelId(), {});
          captionsResult = capResult.captions;
          aiCaptionMeta = {
            label: `WebLLM • ${capResult.textModel}`,
            providerLabel: "WebLLM",
            textModel: capResult.textModel
          };
          setCaptionSourceLabel(`WebLLM • ${capResult.textModel}`);
          if (btn) btn.textContent = "Direktur desain WebLLM memilih layout...";
          try {
            layoutDirective = await window.ContentWebLLM.generateDesignDirective(formData, webllmModelId(), {});
            if (layoutDirective && (layoutDirective.layoutId || layoutDirective.paletteId)) {
              renderVarianPoster(formData, layoutDirective);
              if (layoutDirective.rationale) {
                setPosterStatus(`Direktur desain WebLLM: ${layoutDirective.rationale}`);
              }
            }
          } catch (_) {
            // Direktur desain gagal bersifat opsional: varian aturan tetap dipakai.
          }
        } catch (err) {
          campaignFailed = true;
          showToast(`WebLLM gagal — memakai cadangan lokal. ${err.userMessage || err.message || ""}`.trim());
          captionsResult = fallbackCaptions(formData);
        }
      } else if (useAiText && window.ContentAIProvider) {
        try {
          const campaign = await window.ContentAIProvider.generateCampaign(formData, aiSettings);
          captionsResult = campaign.captions;
          brief = campaign.brief;
          aiBrief = brief;
          aiCaptionMeta = {
            label: `AI BYOK • ${campaign.providerLabel}`,
            providerLabel: campaign.providerLabel,
            textModel: campaign.textModel
          };
          setCaptionSourceLabel(`AI BYOK • ${campaign.providerLabel} • ${campaign.textModel}`);
          if (btn) btn.textContent = "Menyiapkan visual poster...";
        } catch (err) {
          campaignFailed = true;
          showToast(`AI gagal — memakai cadangan lokal. ${err.userMessage || err.message || ""}`.trim());
          captionsResult = fallbackCaptions(formData);
        }
      } else {
        captionsResult = fallbackCaptions(formData);
        if (aiSourceIsProvider() && !aiTextReady()) {
          setPosterStatus("AI BYOK belum siap (API key/model belum lengkap) — memakai Demo Lokal. Jadwal tersimpan di kalender browser.");
        }
      }

      selectedCaptionIndex = 0;
      renderKartuCaption(captionsResult);

      const aiVisual = await generateAiVisual(formData, brief, !campaignFailed);
      let posterSourceLabel = "Template lokal";
      if (aiVisual.mode === "visual" || aiVisual.mode === "full") {
        const aiVariant = sisipkanVarianAI(formData);
        if (aiVariant) {
          formData.variantLayout = aiVariant.layoutName;
          formData.variantPalette = aiVariant.paletteName;
          posterSourceLabel = aiVisual.mode === "full" ? "AI Penuh (eksperimental)" : "AI Visual + Teks Akurat";
        }
      } else if (aiSourceIsProvider() && aiTextReady()) {
        posterSourceLabel = "Poster lokal (caption AI BYOK)";
      } else if (aiModeIsWebllm()) {
        posterSourceLabel = layoutDirective ? "Poster lokal (direktur desain WebLLM)" : "Poster lokal (caption WebLLM)";
      }

      const selectedVariant = getSelectedVariant();
      if (selectedVariant && !(aiVisual.mode === "visual" || aiVisual.mode === "full")) {
        formData.variantLayout = selectedVariant.layoutName;
        formData.variantPalette = selectedVariant.paletteName;
      }

      const chosen = captionsResult[0];
      activeScheduleId = newId;

      // Jadwal trial disimpan lokal. Metadata AI yang ikut disimpan hanya label
      // provider/model dan ringkasan brief — tidak pernah API key atau prompt mentah.
      window.ContentScheduler.addOrUpdateSchedule({
        id: newId,
        tanggal: formData.tanggalTayang,
        platform: formData.platform,
        produk: formData.produk,
        harga: formData.harga,
        brand: formData.brand || "",
        kategori: formData.kategori || "",
        varianLayout: formData.variantLayout || "",
        varianPalet: formData.variantPalette || "",
        pic: formData.pic,
        caption: `${chosen.teks}\n\n${chosen.hashtags}`,
        sumberCaption: aiCaptionMeta.label || "Engine lokal",
        sumberPoster: posterSourceLabel,
        providerAi: aiCaptionMeta.providerLabel || "",
        modelTeks: aiCaptionMeta.textModel || "",
        providerGambar: aiPosterMeta ? aiPosterMeta.imageProviderLabel || aiPosterMeta.providerLabel : desc && desc.readyImage ? desc.imageProviderLabel : "",
        modelGambar: aiPosterMeta ? aiPosterMeta.imageModel : desc && desc.readyImage ? desc.imageModel : "",
        aiMood: aiBrief ? aiBrief.mood || "" : "",
        aiRationale: aiBrief ? aiBrief.rationale || "" : "",
        status: "scheduled"
      });
      window.ContentScheduler.renderAllScheduler(formData.tanggalTayang);

      // Fase C: bila pengguna masuk, simpan proyek ini ke akunnya juga.
      // Payload dibuat eksplisit dari field aman — tidak pernah berisi
      // kredensial provider atau bahan mentah selain caption/metadata.
      if (window.ContentAccount && window.ContentAccount.isSignedIn()) {
        window.ContentAccount.saveProject({
          produk: formData.produk,
          harga: formData.harga,
          periode: formData.periode || "",
          audiens: formData.audiens || "",
          brand: formData.brand || "",
          kota: formData.kota || "",
          kategori: formData.kategori || "",
          platform: formData.platform,
          nada: formData.nada || "",
          template: formData.template || "",
          ratio: formData.ratio || "feed",
          cta: formData.cta || "",
          kontak: formData.kontak || "",
          brandKit: formData.brandKit,
          scheduleId: newId,
          thumbnail: buatThumbnailPoster(240),
          tanggalTayang: formData.tanggalTayang,
          pic: formData.pic || "",
          varianLayout: formData.variantLayout || "",
          varianPalet: formData.variantPalette || "",
          caption: `${chosen.teks}\n\n${chosen.hashtags}`,
          sumberCaption: aiCaptionMeta.label || "Engine lokal",
          sumberPoster: posterSourceLabel,
          providerAi: aiCaptionMeta.providerLabel || "",
          modelTeks: aiCaptionMeta.textModel || "",
          providerGambar: aiPosterMeta ? aiPosterMeta.imageProviderLabel || aiPosterMeta.providerLabel : "",
          modelGambar: aiPosterMeta ? aiPosterMeta.imageModel : "",
          aiMood: aiBrief ? aiBrief.mood || "" : "",
          aiRationale: aiBrief ? aiBrief.rationale || "" : ""
        })
          .then(() => showToast("Proyek ini juga tersimpan ke akun Anda."))
          .catch(() => {});
      }

      if (aiVisual.mode === "full") {
        setPosterStatus("AI Penuh selesai — periksa nama, harga, dan CTA pada gambar karena teks dibuat model gambar. Jadwal tersimpan di kalender browser.");
        showToast("AI Penuh selesai. Periksa teks pada gambar sebelum dipublikasikan.");
      } else if (aiVisual.mode === "visual") {
        setPosterStatus(`AI Visual + Teks Akurat siap diunduh • Jadwal tersimpan di kalender browser untuk ${formData.tanggalTayang}.`);
        showToast(aiCaptionMeta.providerLabel ? "Berhasil! Caption AI, visual AI, teks akurat, dan jadwal lokal telah dibuat." : "Berhasil! Visual AI dengan teks akurat dan jadwal lokal telah dibuat.");
      } else if (aiCaptionMeta.providerLabel) {
        const rationaleSuffix =
          typeof layoutDirective !== "undefined" && layoutDirective && layoutDirective.rationale
            ? ` • Direktur desain: ${layoutDirective.rationale}`
            : "";
        setPosterStatus(`Caption ${aiCaptionMeta.providerLabel} + poster lokal siap diunduh${rationaleSuffix} • Jadwal tersimpan untuk ${formData.tanggalTayang}.`);
        showToast(`Berhasil! Caption ${aiCaptionMeta.providerLabel} dan poster lokal telah dibuat.`);
      } else {
        setPosterStatus(`Poster lokal siap diunduh • Jadwal tersimpan di kalender browser untuk ${formData.tanggalTayang}.`);
        showToast("Berhasil! Poster lokal, 3 variasi caption & jadwal kalender browser telah dibuat.");
      }
    } finally {
      aiBusy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = "⚡ Generate Poster, Caption & Jadwalkan";
      }
    }
  };

  window.buatUlangCaptionAI = async function () {
    if (aiBusy) return;
    const btn = document.getElementById("btnRegenCaption");
    aiBusy = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Membuat caption...";
    }
    try {
      const data = bacaInputForm();
      const captions = await generateCaptionsOnly(data);
      selectedCaptionIndex = 0;
      renderKartuCaption(captions);
      if (activeScheduleId && captions[0]) {
        window.ContentScheduler.updateScheduleFields(activeScheduleId, {
          caption: `${captions[0].teks}\n\n${captions[0].hashtags}`,
          sumberCaption: aiCaptionMeta.label || "Engine lokal",
          providerAi: aiCaptionMeta.providerLabel || "",
          modelTeks: aiCaptionMeta.textModel || ""
        });
      }
      showToast(aiCaptionMeta.providerLabel ? "Caption AI baru dibuat." : "Caption lokal baru dibuat.");
    } finally {
      aiBusy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = "↻ Caption Baru";
      }
    }
  };

  window.buatUlangPosterAI = async function () {
    if (aiBusy) return;
    const btn = document.getElementById("btnRegenPoster");
    refreshAiSettingsFromForm();
    aiBusy = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Membuat visual...";
    }
    try {
      const data = bacaInputForm();
      const visual = await generateAiVisual(data, null, true);
      if (visual.cancelled) return;
      if (visual.mode === "visual" || visual.mode === "full") {
        const variant = sisipkanVarianAI(data);
        if (variant && activeScheduleId && window.ContentScheduler.updateScheduleFields) {
          window.ContentScheduler.updateScheduleFields(activeScheduleId, {
            varianLayout: variant.layoutName,
            varianPalet: variant.paletteName,
            sumberPoster: visual.mode === "full" ? "AI Penuh (eksperimental)" : "AI Visual + Teks Akurat",
            providerGambar: aiPosterMeta ? aiPosterMeta.imageProviderLabel || aiPosterMeta.providerLabel : "",
            modelGambar: aiPosterMeta ? aiPosterMeta.imageModel : "",
            aiMood: aiBrief ? aiBrief.mood || "" : "",
            aiRationale: aiBrief ? aiBrief.rationale || "" : ""
          });
        }
        showToast(visual.mode === "full" ? "AI Penuh baru dibuat. Periksa teks gambar." : "Visual AI baru dibuat dengan teks akurat.");
      } else {
        aiBackgroundSource = null;
        data.aiBackgroundSource = null;
        renderVarianPoster(data);
        setPosterSourceLabel(aiTextReady() ? "Poster lokal (caption AI BYOK)" : "Template lokal");
        showToast("Visual AI tidak tersedia — varian poster lokal baru dibuat.");
      }
    } finally {
      aiBusy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = "↻ Visual Baru";
      }
    }
  };

  // Ekspor canvas aman: canvas yang tercemar gambar lintas-origin tanpa CORS
  // membuat toDataURL melempar SecurityError. Beri pesan jujur, jangan crash.
  function canvasPngDataUrl(canvas) {
    try {
      return canvas.toDataURL("image/png");
    } catch (_) {
      showToast("Poster tidak dapat diekspor karena gambar AI berasal dari sumber yang membatasi akses canvas. Pilih varian poster lokal atau coba provider gambar lain.");
      return "";
    }
  }

  // Thumbnail kecil untuk riwayat proyek akun. Bila canvas tercemar gambar AI
  // lintas-origin, kembalikan string kosong — riwayat tetap tampil tanpa gambar.
  function buatThumbnailPoster(maxWidth) {
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return "";
    try {
      const scale = Math.min(1, (maxWidth || 240) / Math.max(1, canvas.width));
      const cnv = document.createElement("canvas");
      cnv.width = Math.max(1, Math.round(canvas.width * scale));
      cnv.height = Math.max(1, Math.round(canvas.height * scale));
      const ctx = cnv.getContext("2d");
      if (!ctx) return "";
      ctx.drawImage(canvas, 0, 0, cnv.width, cnv.height);
      return cnv.toDataURL("image/jpeg", 0.72);
    } catch (_) {
      return "";
    }
  }

  window.unduhPosterPNG = function () {
    const produkInput = document.getElementById("inpProduk");
    const produk = ((produkInput && produkInput.value) || "poster-promo")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;
    const dataUrl = canvasPngDataUrl(canvas);
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.download = `poster-${produk || "poster-promo"}.png`;
    link.href = dataUrl;
    link.click();
    showToast("File poster PNG berhasil diunduh.");
  };

  // --- Ekspor paket: PNG + caption + metadata proyek dalam satu ZIP ---
  const CRC_TABLE = (() => {
    const table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function base64ToBytes(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function zipStore(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    files.forEach((file) => {
      const nameBytes = encoder.encode(file.name);
      const crc = crc32(file.data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(8, 0, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, file.data.length, true);
      local.setUint32(22, file.data.length, true);
      local.setUint16(26, nameBytes.length, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, file.data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true);
      cen.setUint16(4, 20, true);
      cen.setUint16(6, 20, true);
      cen.setUint16(10, 0, true);
      cen.setUint32(16, crc, true);
      cen.setUint16(20, file.data.length, true);
      cen.setUint16(24, file.data.length, true);
      cen.setUint16(28, nameBytes.length, true);
      cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + file.data.length;
    });
    const centralSize = central.reduce((sum, c) => sum + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
  }

  window.unduhPaketKonten = function () {
    const canvas = document.getElementById("posterCanvas");
    if (!canvas) return;
    const data = bacaInputForm();
    const slug = (data.produk || "poster-promo").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "poster-promo";
    const caption = currentCaptions[selectedCaptionIndex] || currentCaptions[0] || null;
    const selected = getSelectedVariant();
    const meta = {
      produk: data.produk,
      harga: data.harga,
      platform: data.platform,
      tanggalTayang: data.tanggalTayang,
      rasio: data.ratio || "feed",
      mode: (aiSettings && aiSettings.mode) || "demo",
      sumberCaption: aiCaptionMeta.label || "Engine lokal",
      modelTeks: aiCaptionMeta.textModel || "",
      varian: selected ? { layout: selected.layoutName, palet: selected.paletteName } : null,
      alasanDesain: aiBrief ? aiBrief.rationale || "" : "",
      dieksporPada: new Date().toISOString(),
      catatan: "Metadata ini tidak memuat API key, prompt mentah, atau data akun."
    };
    const encoder = new TextEncoder();
    const pngDataUrl = canvasPngDataUrl(canvas);
    if (!pngDataUrl) return;
    const files = [
      { name: `poster-${slug}.png`, data: base64ToBytes(pngDataUrl.split(",")[1] || "") },
      {
        name: `caption-${slug}.txt`,
        data: encoder.encode(caption ? `${caption.teks}\n\n${caption.hashtags}` : "(caption belum dibuat)")
      },
      { name: `metadata-${slug}.json`, data: encoder.encode(JSON.stringify(meta, null, 2)) }
    ];
    const blob = zipStore(files);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `paket-${slug}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast("Paket konten (PNG + caption + metadata) berhasil diunduh.");
  };

  // --- Ekstraksi warna dari logo/foto untuk Brand Kit ---
  window.ambilWarnaDariGambar = async function (inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type || "")) {
      showToast("File yang dipilih bukan gambar.");
      inputEl.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast("Ukuran gambar melebihi 8 MB. Pilih gambar yang lebih kecil.");
      inputEl.value = "";
      return;
    }
    const status = document.getElementById("extractColorStatus");
    const wrap = document.getElementById("extractedColors");
    if (status) status.textContent = "Menganalisis warna dominan…";
    const colors =
      window.ContentColorUtils && window.ContentColorUtils.extractColorsFromFile
        ? await window.ContentColorUtils.extractColorsFromFile(file, 5)
        : [];
    inputEl.value = "";
    if (!wrap) return;
    wrap.innerHTML = "";
    if (!colors.length) {
      if (status) status.textContent = "Warna tidak dapat dibaca dari gambar ini. Coba gambar lain.";
      return;
    }
    colors.forEach((hex) => {
      const chip = document.createElement("span");
      chip.className = "extracted-swatch";
      const dot = document.createElement("span");
      dot.className = "sw-chip";
      dot.style.background = hex;
      const label = document.createElement("span");
      label.textContent = hex;
      const btnUtama = document.createElement("button");
      btnUtama.type = "button";
      btnUtama.textContent = "→ Utama";
      btnUtama.title = `Jadikan ${hex} sebagai warna utama`;
      btnUtama.onclick = () => {
        const input = document.getElementById("inpWarnaUtama");
        if (input) input.value = hex;
        if (typeof perbaruiPratinjauBrand === "function") perbaruiPratinjauBrand();
        window.renderVarianDariForm();
        showToast(`Warna utama diatur ke ${hex}.`);
      };
      const btnAksen = document.createElement("button");
      btnAksen.type = "button";
      btnAksen.textContent = "Aksen";
      btnAksen.title = `Jadikan ${hex} sebagai warna aksen`;
      btnAksen.onclick = () => {
        const input = document.getElementById("inpWarnaAksen");
        if (input) input.value = hex;
        if (typeof perbaruiPratinjauBrand === "function") perbaruiPratinjauBrand();
        window.renderVarianDariForm();
        showToast(`Warna aksen diatur ke ${hex}.`);
      };
      chip.appendChild(dot);
      chip.appendChild(label);
      chip.appendChild(btnUtama);
      chip.appendChild(btnAksen);
      wrap.appendChild(chip);
    });
    if (status) status.textContent = "Pilih warna untuk dijadikan utama atau aksen.";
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
      aiBackgroundSource = null;
      aiBrief = null;
      aiPosterMeta = null;
      setPosterSourceLabel(aiSourceIsProvider() && aiTextReady() ? "Poster lokal (menunggu visual AI)" : "Template lokal");

      const status = document.getElementById("fotoStatus");
      if (status) status.textContent = `Foto dipilih: ${file.name} (diproses di perangkat ini; hanya dikirim ke provider bila Anda menjalankan generate gambar AI)`;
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
    aiBackgroundSource = null;
    aiBrief = null;
    aiPosterMeta = null;
    setPosterSourceLabel(aiSourceIsProvider() && aiTextReady() ? "Poster lokal (caption AI BYOK)" : "Template lokal");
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

  // --- Navigasi halaman aplikasi (sidebar + hash routing) -----------------
  const HALAMAN_APLIKASI = ["studio", "brand", "ai", "jadwal", "akun", "tentang"];
  const JUDUL_HALAMAN = {
    studio: "Studio",
    brand: "Brand Kit",
    ai: "AI Provider",
    jadwal: "Jadwal",
    akun: "Akun",
    tentang: "Tentang & Privasi"
  };
  const SUBJUDUL_HALAMAN = {
    studio: "Brief, poster, dan caption dalam satu layar",
    brand: "Identitas, warna, dan gaya bahasa merek",
    ai: "AI BYOK opsional — kunci hanya di perangkat ini",
    jadwal: "Kalender dan antrean konten lokal",
    akun: "Masuk opsional — simpan data Anda ke akun database",
    tentang: "Kejujuran trial, privasi, dan roadmap"
  };
  const ALIAS_HALAMAN = {
    "brand-kit": "brand",
    brandkit: "brand",
    "ai-provider": "ai",
    aiprovider: "ai",
    schedule: "jadwal",
    account: "akun",
    login: "akun",
    masuk: "akun",
    about: "tentang",
    tentangtrial: "tentang"
  };

  function normalisasiHalamanAplikasi(nama) {
    const bersih = String(nama || "").replace(/^#/, "").toLowerCase().trim();
    if (ALIAS_HALAMAN[bersih]) return ALIAS_HALAMAN[bersih];
    return HALAMAN_APLIKASI.includes(bersih) ? bersih : "studio";
  }

  function halamanDariHashAplikasi() {
    return normalisasiHalamanAplikasi(window.location ? window.location.hash : "");
  }

  function tampilkanHalamanAplikasi(nama, pushHash, fokus) {
    const aktif = normalisasiHalamanAplikasi(nama);
    document.querySelectorAll("[data-page-section]").forEach((section) => {
      const cocok = section.getAttribute("data-page-section") === aktif;
      section.hidden = !cocok;
      section.classList.toggle("is-active", cocok);
    });
    document.querySelectorAll("[data-nav]").forEach((link) => {
      const cocok = link.getAttribute("data-nav") === aktif;
      link.classList.toggle("is-active", cocok);
      if (cocok) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    const judulTop = document.getElementById("pageTitle");
    if (judulTop) judulTop.textContent = JUDUL_HALAMAN[aktif];
    const subTop = document.getElementById("pageSubtitle");
    if (subTop) subTop.textContent = SUBJUDUL_HALAMAN[aktif];
    if (pushHash !== false && window.history && window.history.replaceState) {
      const target = "#" + aktif;
      if (!window.location || window.location.hash !== target) {
        try {
          window.history.replaceState(null, "", target);
        } catch (_) {}
      }
    }
    window.tutupSidebarMobile();
    if (fokus) {
      const sectionAktif = document.querySelector('[data-page-section="' + aktif + '"]');
      const fokusEl = (sectionAktif && sectionAktif.querySelector(".page-title")) || judulTop;
      if (fokusEl) {
        fokusEl.setAttribute("tabindex", "-1");
        try {
          fokusEl.focus({ preventScroll: true });
        } catch (_) {
          fokusEl.focus();
        }
      }
    }
    return aktif;
  }
  window.tampilkanHalamanAplikasi = tampilkanHalamanAplikasi;
  window.pindahHalaman = tampilkanHalamanAplikasi;
  window.halamanDariHashAplikasi = halamanDariHashAplikasi;

  function perbaruiTombolSidebar() {
    const ciut = document.documentElement.getAttribute("data-sidebar") === "collapsed";
    const btn = document.getElementById("btnSidebarToggle");
    const icon = document.getElementById("sidebarToggleIcon");
    if (icon) icon.textContent = ciut ? "›" : "‹";
    const lblToggle = document.querySelector(".sidebar-toggle-label");
    if (lblToggle) lblToggle.textContent = ciut ? "Tampilkan label" : "Ciutkan menu";
    if (btn) {
      btn.setAttribute("aria-expanded", String(!ciut));
      btn.title = ciut ? "Tampilkan label navigasi" : "Ciutkan navigasi (ikon saja)";
      btn.setAttribute("aria-label", ciut ? "Tampilkan label navigasi" : "Ciutkan navigasi (ikon saja)");
    }
    document.querySelectorAll("[data-nav]").forEach((link) => {
      const label = JUDUL_HALAMAN[link.getAttribute("data-nav")];
      if (label) {
        link.title = label;
        link.setAttribute("aria-label", label);
      }
    });
  }

  window.gantiSidebarCiut = function () {
    const berikut = document.documentElement.getAttribute("data-sidebar") === "collapsed" ? "expanded" : "collapsed";
    document.documentElement.setAttribute("data-sidebar", berikut);
    try {
      localStorage.setItem(cfg.STORAGE_SIDEBAR_KEY || "ca_sidebar_collapsed_v1", berikut === "collapsed" ? "1" : "0");
    } catch (_) {}
    perbaruiTombolSidebar();
    showToast(berikut === "collapsed" ? "Navigasi diciutkan — ikon saja." : "Label navigasi ditampilkan lagi.");
  };

  window.bukaSidebarMobile = function () {
    const shell = document.querySelector(".app-shell");
    if (shell) shell.classList.add("sidebar-open");
    const scrim = document.getElementById("sidebarScrim");
    if (scrim) scrim.hidden = false;
    const btn = document.getElementById("btnMenuMobile");
    if (btn) btn.setAttribute("aria-expanded", "true");
  };

  window.tutupSidebarMobile = function () {
    const shell = document.querySelector(".app-shell");
    if (shell) shell.classList.remove("sidebar-open");
    const scrim = document.getElementById("sidebarScrim");
    if (scrim) scrim.hidden = true;
    const btn = document.getElementById("btnMenuMobile");
    if (btn) btn.setAttribute("aria-expanded", "false");
  };

  if (window.addEventListener) {
    window.addEventListener("hashchange", () => {
      tampilkanHalamanAplikasi(halamanDariHashAplikasi(), false, true);
    });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") window.tutupSidebarMobile();
    });
  }

  function perbaruiPratinjauBrand() {
    const namaEl = document.getElementById("brandPreviewNama");
    const kategoriEl = document.getElementById("brandPreviewKategori");
    const ctaEl = document.getElementById("brandPreviewCta");
    const utamaEl = document.getElementById("brandPreviewWarnaUtama");
    const aksenEl = document.getElementById("brandPreviewWarnaAksen");
    if (!namaEl && !kategoriEl && !ctaEl) return;
    if (namaEl) namaEl.textContent = nilaiInput("inpBrand") || "Nama bisnis Anda";
    if (kategoriEl) kategoriEl.textContent = nilaiInput("inpKategori") || "Kategori belum diisi";
    if (ctaEl) ctaEl.textContent = nilaiInput("inpCta") || "CTA default belum diisi";
    if (utamaEl) utamaEl.style.background = nilaiInput("inpWarnaUtama") || "#7f1d1d";
    if (aksenEl) aksenEl.style.background = nilaiInput("inpWarnaAksen") || "#f87171";
  }
  window.perbaruiPratinjauBrand = perbaruiPratinjauBrand;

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
  applyAiSettingsToForm();
  tampilkanHalamanAplikasi(halamanDariHashAplikasi(), false);
  perbaruiTombolSidebar();
  perbaruiPratinjauBrand();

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
    previewTimer = setTimeout(() => {
      window.renderPosterDariForm();
      perbaruiPratinjauPrompt();
      perbaruiPratinjauBrand();
    }, 150);
  }
  [
    "inpProduk",
    "inpHarga",
    "inpPeriode",
    "inpAudiens",
    "inpBrand",
    "inpKota",
    "inpKategori",
    "inpCta",
    "inpKontak",
    "inpWarnaUtama",
    "inpWarnaAksen",
    "inpContohGaya",
    "inpLarangan",
    "inpPlatform",
    "inpNada",
    "inpRasio",
    "inpTanggalTayang"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", jadwalkanPratinjau);
    el.addEventListener("change", jadwalkanPratinjau);
  });
  const pakaiWarnaEl = document.getElementById("inpPakaiWarnaBrand");
  if (pakaiWarnaEl) pakaiWarnaEl.addEventListener("change", jadwalkanPratinjau);

  // Perubahan field AI cukup memperbarui pratinjau prompt; penyimpanan terjadi
  // saat tombol simpan ditekan atau saat Generate diklik.
  ["inpGeminiApiKey", "inpGeminiTextModel", "inpGeminiImageModel", "inpOpenAiBaseUrl", "inpOpenAiApiKey", "inpOpenAiTextModel", "inpOpenAiImageModel"].forEach(
    (id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", perbaruiPratinjauPrompt);
    }
  );

  // Setiap perubahan pada panel Mode menandai konfigurasi yang belum disimpan.
  const aiPanel = document.getElementById("aiProviderPanel");
  if (aiPanel) {
    aiPanel.addEventListener("input", () => updateAiDirtyStatus());
    aiPanel.addEventListener("change", () => updateAiDirtyStatus());
  }
})();
