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
  let aiImageConfirmedFor = "";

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

    if (summary) {
      summary.textContent = desc.readyText
        ? `Teks: ${desc.providerLabel} • ${desc.textModel}`
        : desc.readyImage
          ? `Gambar: ${desc.imageProviderLabel} • ${desc.imageModel}`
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
    const chkImg = document.getElementById("chkAiImage");
    const imageOn = chkImg ? !!chkImg.checked : true;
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
  }

  function perbaruiModeCepatAI() {
    const chkText = document.getElementById("chkAiText");
    const chkImg = document.getElementById("chkAiImage");
    const textOn = chkText ? !!chkText.checked : aiSourceIsProvider();
    const imageOn = chkImg ? !!chkImg.checked : !!(aiSettings && aiSettings.posterMode !== "local");
    const imageProvider = nilaiInput("aiImageProviderSelect") || (aiSettings && aiSettings.imageProviderId) || "inherit";

    document.querySelectorAll(".ai-source-text-field").forEach((el) => {
      el.style.display = "none";
    });
    document.querySelectorAll(".ai-source-image-field").forEach((el) => {
      el.style.display = imageOn ? "" : "none";
    });

    const details = document.getElementById("aiSettingsDetails");
    if (details) {
      const anyOn = textOn || imageOn;
      details.style.display = anyOn ? "" : "none";
      if (anyOn) details.open = true;
    }

    const showTextBlocks = textOn || (imageOn && imageProvider === "inherit");
    const activeTextId = aiSettings ? aiSettings.activeProviderId : "gemini";
    const geminiFields = document.getElementById("geminiFields");
    if (geminiFields) geminiFields.style.display = showTextBlocks && activeTextId !== "openai" ? "" : "none";
    const openaiFields = document.getElementById("openaiFields");
    if (openaiFields) openaiFields.style.display = showTextBlocks && activeTextId === "openai" ? "" : "none";

    document.querySelectorAll(".text-subhead").forEach((el) => {
      el.style.display = showTextBlocks ? "" : "none";
    });
    document.querySelectorAll(".image-subhead").forEach((el) => {
      el.style.display = imageOn ? "" : "none";
    });
    document.querySelectorAll(".inherit-image-field").forEach((el) => {
      if (el.id && el.id.indexOf("wrap") === 0) return;
      el.style.display = imageOn && imageProvider === "inherit" ? "" : "none";
    });
    const inheritGeminiFields = document.getElementById("inheritGeminiImageFields");
    if (inheritGeminiFields) {
      inheritGeminiFields.style.display = imageOn && imageProvider === "inherit" && activeTextId !== "openai" ? "" : "none";
    }
    const inheritOpenAiFields = document.getElementById("inheritOpenAiImageFields");
    if (inheritOpenAiFields) {
      inheritOpenAiFields.style.display = imageOn && imageProvider === "inherit" && activeTextId === "openai" ? "" : "none";
    }

    perbaruiVisibilityProviderGambar();
    const quickStatus = document.getElementById("aiQuickStatus");
    const keyStatus = document.getElementById("aiKeyStatus");
    if (quickStatus) quickStatus.textContent = keyStatus ? keyStatus.textContent : "";
  }

  window.ubahToggleAiTeks = function (checked) {
    const sel = document.getElementById("aiSourceMode");
    if (sel) sel.value = checked ? "provider" : "demo";
    window.simpanPengaturanAI(true);
    showToast(checked ? (aiTextReady() ? "AI Caption & Brief aktif." : "AI Caption dinyalakan — isi API key & model teks di bawah.") : "AI Caption mati — memakai template lokal.");
  };

  window.ubahToggleAiGambar = function (checked) {
    const modeSel = document.getElementById("aiPosterMode");
    const allowEl = document.getElementById("inpAllowImageGeneration");
    if (checked) {
      if (modeSel && modeSel.value === "local") modeSel.value = "visual";
      if (allowEl) allowEl.checked = true;
    } else {
      if (modeSel) modeSel.value = "local";
      if (allowEl) allowEl.checked = false;
    }
    window.simpanPengaturanAI(true);
    showToast(checked ? (aiImageReady() ? "AI Gambar Poster aktif." : "AI Gambar dinyalakan — lengkapi kredensial/model gambar di bawah.") : "AI Gambar mati — memakai poster lokal.");
  };

  window.ubahProviderGambarAI = function () {
    aiSettings = collectAiSettingsFromForm();
    applyAiSettingsToForm();
    const desc = describeAi();
    showToast(desc && desc.readyImage ? `Provider gambar aktif: ${desc.imageProviderLabel} (${desc.imageModel}).` : "Provider gambar dipilih. Lengkapi kredensial/model gambar agar siap dipakai.");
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
    aiSettings = collectAiSettingsFromForm();
    refreshModeStatus();
    perbaruiPratinjauPrompt();
  };

  function applyAiSettingsToForm() {
    if (!aiSettings || !window.ContentAIProvider) return;
    setelNilaiInput("aiSourceMode", aiSettings.sourceMode);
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
    setelNilaiInput("aiPosterMode", aiSettings.posterMode || "visual");
    setelNilaiInput("aiImageProviderSelect", aiSettings.imageProviderId || "inherit");
    const allowEl = document.getElementById("inpAllowImageGeneration");
    if (allowEl) allowEl.checked = !!aiSettings.allowImageGeneration;
    const chkText = document.getElementById("chkAiText");
    if (chkText) chkText.checked = aiSettings.sourceMode === "provider";
    const chkImg = document.getElementById("chkAiImage");
    if (chkImg) chkImg.checked = aiSettings.posterMode !== "local" && !!aiSettings.allowImageGeneration;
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
    perbaruiPratinjauPrompt();
  }

  function collectAiSettingsFromForm() {
    if (!window.ContentAIProvider) return aiSettings;
    const current = aiSettings || window.ContentAIProvider.loadSettings();
    const next = JSON.parse(JSON.stringify(current));
    const chkText = document.getElementById("chkAiText");
    next.sourceMode = chkText ? (chkText.checked ? "provider" : "demo") : nilaiInput("aiSourceMode") === "provider" ? "provider" : "demo";
    next.activeProviderId = nilaiInput("aiProviderSelect") === "openai" ? "openai" : "gemini";
    const posterModeValue = nilaiInput("aiPosterMode");
    const chkImg = document.getElementById("chkAiImage");
    if (chkImg) {
      next.posterMode = chkImg.checked ? (posterModeValue === "full" ? "full" : "visual") : "local";
    } else {
      next.posterMode = posterModeValue === "local" || posterModeValue === "full" ? posterModeValue : "visual";
    }
    const imageProviderValue = nilaiInput("aiImageProviderSelect");
    next.imageProviderId = ["inherit", "gemini", "openai", "cloudflare", "huggingface", "nvidia"].includes(imageProviderValue) ? imageProviderValue : "inherit";
    const allowEl = document.getElementById("inpAllowImageGeneration");
    next.allowImageGeneration = chkImg ? !!chkImg.checked : !!(allowEl && allowEl.checked);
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
    aiSettings = window.ContentAIProvider.saveSettings(next);
    return aiSettings;
  }

  function refreshAiSettingsFromForm() {
    const collected = collectAiSettingsFromForm();
    if (collected) {
      refreshModeStatus();
      perbaruiPratinjauPrompt();
    }
    return collected;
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
    aiSettings = collectAiSettingsFromForm();
    if (aiSettings.posterMode === "local") {
      aiBackgroundSource = null;
      aiBrief = null;
      aiPosterMeta = null;
    }
    applyAiSettingsToForm();
    if (!silent) showToast("Pengaturan AI tersimpan hanya di perangkat ini.");
  };

  window.ubahSumberGenerate = function () {
    window.simpanPengaturanAI(true);
    refreshModeStatus();
    if (!aiSourceIsProvider()) {
      if (aiSettings.posterMode === "local") {
        aiBackgroundSource = null;
        aiBrief = null;
        aiPosterMeta = null;
        setPosterSourceLabel("Template lokal");
        renderVarianPoster(bacaInputForm());
        showToast("Caption Demo Lokal aktif. AI gambar juga sedang Poster Lokal.");
      } else {
        showToast(aiImageReady() ? "Caption Demo Lokal aktif. AI gambar tetap dapat dipakai terpisah." : "Caption Demo Lokal aktif. AI gambar belum siap; poster memakai engine lokal.");
      }
    } else {
      showToast(aiTextReady() ? "AI Teks BYOK aktif untuk Generate berikutnya." : "AI Teks dipilih, tetapi provider teks belum siap. Isi API key dan model teks.");
    }
  };

  window.ubahProviderAI = function () {
    aiSettings = collectAiSettingsFromForm();
    applyAiSettingsToForm();
    const desc = describeAi();
    showToast(`Provider aktif: ${desc ? desc.providerLabel : "Gemini"}. Konfigurasi provider lain tetap tersimpan terpisah di perangkat ini.`);
  };

  window.ubahPresetOpenAI = function (presetId) {
    const preset = window.ContentAIProvider && window.ContentAIProvider.OPENAI_PRESETS[presetId];
    if (preset && preset.baseUrl) setelNilaiInput("inpOpenAiBaseUrl", preset.baseUrl);
    aiSettings = collectAiSettingsFromForm();
    applyAiSettingsToForm();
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
    const current = collectAiSettingsFromForm();
    aiSettings = window.ContentAIProvider.clearApiKey(current.activeProviderId, current);
    applyAiSettingsToForm();
    showToast("API key provider aktif dihapus dari perangkat ini.");
  };

  window.tesKoneksiAI = async function () {
    const btn = document.getElementById("btnTestAi");
    if (!window.ContentAIProvider) return;
    aiSettings = collectAiSettingsFromForm();
    applyAiSettingsToForm();
    if (!aiTextReady()) {
      showToast("Provider belum siap untuk tes. Isi API key, model teks, dan base URL yang valid.");
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menghubungi...";
    }
    try {
      const result = await window.ContentAIProvider.testConnection(aiSettings);
      refreshModeStatus();
      showToast(result.message);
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

  function confirmImageGeneration() {
    const desc = describeAi();
    if (!desc) return false;
    const key = `${desc.imageProviderId}:${desc.imageModel}`;
    if (aiImageConfirmedFor === key) return true;
    const ok = window.confirm(
      `Generate 1 gambar AI dengan ${desc.imageProviderLabel} (${desc.imageModel})?\n\nPanggilan ini memakai kuota/API key Anda sendiri dan terpisah dari provider teks. Pada mode AI Visual, teks produk/harga/CTA tetap ditimpakan engine lokal secara akurat.`
    );
    if (ok) aiImageConfirmedFor = key;
    return ok;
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
    if (!confirmImageGeneration()) {
      result.cancelled = true;
      setPosterSourceLabel(`Poster lokal (gambar AI dibatalkan)`);
      showToast("Generate gambar AI dibatalkan. Poster lokal tetap dipakai.");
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
      showToast(`Visual AI gagal — memakai poster lokal. ${err.userMessage || err.message || ""}`.trim());
      result.error = err;
      return result;
    }
  }

  function sisipkanVarianAI(data) {
    if (!aiBackgroundSource) return null;
    const layoutId = aiPosterMeta && aiPosterMeta.posterMode === "full" ? "ai-penuh" : "ai-visual";
    const paletteId = (window.PosterEngine.defaultSpec(data) || {}).paletteId;
    const spec = { layoutId, paletteId };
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
      btn.textContent = useAiText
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

      if (useAiText && window.ContentAIProvider) {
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
        setPosterStatus(`Caption AI ${aiCaptionMeta.providerLabel} + poster lokal siap diunduh • Jadwal tersimpan untuk ${formData.tanggalTayang}.`);
        showToast("Berhasil! Caption AI BYOK dan poster lokal telah dibuat.");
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
})();
