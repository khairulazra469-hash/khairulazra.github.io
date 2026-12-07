(function () {
  // WebLLM sebagai mode teks bawaan: caption + direktur desain di browser.
  // Model dimuat malas (lazy) hanya setelah pengguna menekan "Muat Model"
  // atau menyetujui unduhan pada penggunaan pertama. WebLLM tidak pernah
  // menggambar poster; engine lokal tetap yang menggambar.

  const LIB_URL = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.78/+esm";
  const CONSENT_PREFIX = "ca_webllm_consent_";

  const MODELS = [
    {
      id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      label: "Qwen 2.5 · 1,5B (cepat, hemat)",
      approxSize: "±1 GB",
      note: "Rekomendasi untuk laptop biasa. Unduhan pertama paling ringan."
    },
    {
      id: "Qwen2.5-3B-Instruct-q4f16_1-MLC",
      label: "Qwen 2.5 · 3B (lebih baik)",
      approxSize: "±2 GB",
      note: "Caption lebih natural dan direktur desain lebih konsisten, tetapi unduhan dan RAM lebih besar."
    }
  ];

  let engine = null;
  let engineModelId = "";
  let loadPromise = null;
  let libPromise = null;

  function isSupported() {
    try {
      return !!(
        typeof navigator !== "undefined" &&
        navigator.gpu &&
        typeof WebAssembly !== "undefined"
      );
    } catch (_) {
      return false;
    }
  }

  function getModel(modelId) {
    return MODELS.find((m) => m.id === modelId) || MODELS[0];
  }

  function hasConsent(modelId) {
    try {
      return localStorage.getItem(CONSENT_PREFIX + (modelId || "")) === "1";
    } catch (_) {
      return false;
    }
  }

  function grantConsent(modelId) {
    try {
      localStorage.setItem(CONSENT_PREFIX + (modelId || ""), "1");
    } catch (_) {}
  }

  function importLib() {
    if (!libPromise) {
      libPromise = import(/* webpackIgnore: true */ LIB_URL).catch((err) => {
        libPromise = null;
        throw err;
      });
    }
    return libPromise;
  }

  async function unload() {
    if (engine) {
      try {
        if (typeof engine.unload === "function") await engine.unload();
      } catch (_) {}
      engine = null;
      engineModelId = "";
    }
  }

  async function loadModel(modelId, options) {
    const opts = options || {};
    const target = getModel(modelId).id;
    if (engine && engineModelId === target) return engine;
    if (!isSupported()) {
      const err = new Error("WebLLM tidak didukung: browser/perangkat ini tidak memiliki WebGPU.");
      err.code = "WEBLLM_UNSUPPORTED";
      err.userMessage = err.message;
      throw err;
    }
    if (!opts.consented && !hasConsent(target)) {
      const err = new Error("Model WebLLM belum disetujui untuk diunduh.");
      err.code = "WEBLLM_NO_CONSENT";
      err.userMessage = "Klik Muat Model terlebih dahulu untuk menyetujui unduhan model lokal.";
      throw err;
    }
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      try {
        await unload();
        const lib = await importLib();
        const created = await lib.CreateMLCEngine(target, {
          initProgressCallback: (report) => {
            if (typeof opts.onProgress === "function") opts.onProgress(report || {});
          }
        });
        engine = created;
        engineModelId = target;
        grantConsent(target);
        return engine;
      } finally {
        loadPromise = null;
      }
    })();
    return loadPromise;
  }

  async function chat(system, user, maxTokens) {
    if (!engine) throw new Error("Model WebLLM belum dimuat.");
    const response = await engine.chat.completions.create({
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      temperature: 0.7,
      max_tokens: maxTokens || 900
    });
    const content =
      response &&
      response.choices &&
      response.choices[0] &&
      response.choices[0].message &&
      response.choices[0].message.content;
    if (!content) throw new Error("WebLLM tidak mengembalikan teks.");
    return String(content);
  }

  function api() {
    return window.ContentAIProvider || null;
  }

  async function generateCaptions(data, modelId, options) {
    const provider = api();
    if (!provider) throw new Error("Provider AI belum siap.");
    await loadModel(modelId, options);
    const prompt = provider.buildCaptionPrompt(data);
    const text = await chat(prompt.system, prompt.user, 900);
    const parsed = provider.parseJsonLoose(text);
    const captions = provider.normalizeCaptions(parsed, data);
    if (!captions.length) throw new Error("Respons WebLLM tidak valid.");
    return {
      captions,
      providerLabel: "WebLLM",
      textModel: getModel(modelId).label
    };
  }

  // Direktur desain: meminta JSON ketat (layoutId/paletteId dari allowlist)
  // lalu memvalidasinya. Field tak dikenal dibuang; kegagalan apa pun
  // melempar error agar pemanggil jatuh ke direktur aturan lokal.
  async function generateDesignDirective(data, modelId, options) {
    const provider = api();
    const poster = window.PosterEngine;
    if (!provider || !poster) throw new Error("Direktur desain belum siap.");
    await loadModel(modelId, options);

    const layoutOptions = poster
      .getLayouts()
      .filter((l) => !l.aiOnly)
      .map((l) => l.id);
    const paletteOptions = poster
      .getPalettes()
      .map((p) => p.id)
      .concat(["brand-custom"]);

    const system = [
      "Anda adalah art director media sosial berbahasa Indonesia.",
      "Balas hanya JSON valid, tanpa markdown dan tanpa penjelasan di luar JSON.",
      "Pilih layoutId yang persis dari daftar pilihan dan paletteId yang persis dari daftar pilihan.",
      "Jangan mengubah teks pasti produk, harga, CTA, atau nama brand."
    ].join("\n");
    const user = [
      "Tugas: pilih satu layout poster dan satu palet yang paling tepat untuk brief berikut.",
      `layoutId pilihan: ${JSON.stringify(layoutOptions)}`,
      `paletteId pilihan: ${JSON.stringify(paletteOptions)}`,
      "",
      "Brief JSON:",
      JSON.stringify(
        {
          produk: data && data.produk,
          harga: data && data.harga,
          platform: data && data.platform,
          adaFoto: !!(data && (data.photoSource || data.aiBackgroundSource)),
          rasio: (data && data.ratio) || "feed",
          brandKit: provider.brandKitFromData(data || {})
        },
        null,
        2
      ),
      "",
      'Format JSON wajib: {"layoutId":"...","paletteId":"...","mood":"...","rationale":"alasan singkat maks 140 karakter"}'
    ].join("\n");

    const text = await chat(system, user, 400);
    const parsed = provider.parseJsonLoose(text) || {};
    const layoutId = layoutOptions.includes(parsed.layoutId) ? parsed.layoutId : "";
    const paletteId = paletteOptions.includes(parsed.paletteId) ? parsed.paletteId : "";
    const rationale = String(parsed.rationale || "").slice(0, 220);
    if (!layoutId && !paletteId) throw new Error("Direktur desain WebLLM tidak mengembalikan pilihan valid.");
    return {
      layoutId,
      paletteId,
      mood: String(parsed.mood || "").slice(0, 160),
      rationale
    };
  }

  async function clearCache() {
    await unload();
    try {
      localStorage.removeItem(CONSENT_PREFIX + MODELS.map((m) => m.id).join("|"));
    } catch (_) {}
    MODELS.forEach((m) => {
      try {
        localStorage.removeItem(CONSENT_PREFIX + m.id);
      } catch (_) {}
    });
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => /mlc|webllm/i.test(k))
          .map((k) => caches.delete(k))
      );
    }
  }

  window.ContentWebLLM = {
    MODELS,
    LIB_URL,
    isSupported,
    getModel,
    hasConsent,
    loadModel,
    unload,
    generateCaptions,
    generateDesignDirective,
    clearCache,
    loadedModelId: () => engineModelId
  };
})();
