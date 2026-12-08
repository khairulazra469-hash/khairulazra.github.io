import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Path relatif terhadap file ini, jadi tes jalan di mesin mana pun.
const PROVIDER_PATH = fileURLToPath(
  new URL("../../projects/content-automator/assets/js/ai-provider.js", import.meta.url)
);
const PROXY = "https://proxy.test";
const ORIGINAL = fs.readFileSync(PROVIDER_PATH, "utf8");

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures++;
    console.log(`FAIL  ${name}${extra ? " :: " + JSON.stringify(extra) : ""}`);
  }
}

let variantCounter = 0;
async function loadProvider(code) {
  const file = path.join(os.tmpdir(), `ai-provider-variant-${variantCounter++}-${Date.now()}.mjs`);
  fs.writeFileSync(file, code);
  globalThis.window = globalThis;
  globalThis.window.ContentAutomatorConfig = {};
  await import(`file://${file}?v=${Math.random()}`);
  return globalThis.window.ContentAIProvider;
}

const PROXY_CODE = ORIGINAL.replace('const IMAGE_PROXY_BASE = "";', `const IMAGE_PROXY_BASE = "${PROXY}";`);
check("substitusi IMAGE_PROXY_BASE berhasil", PROXY_CODE !== ORIGINAL);

// ---- mock fetch: merekam URL, membalas sesuai skenario ----
let calls = [];
let responder = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, options) => {
  calls.push(String(url));
  const r = responder(String(url));
  return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), {
    status: r.status,
    headers: { "content-type": r.contentType || "application/json" }
  });
};

function settingsFor(id, extra) {
  const imageProviders = { gemini: { apiKey: "DUMMY", imageModel: "gemini-3.5-flash-image" } };
  if (id === "cloudflare")
    imageProviders.cloudflare = {
      accountId: "ACC123",
      apiToken: "DUMMY",
      imageModel: "@cf/black-forest-labs/flux-1-schnell"
    };
  if (id === "nvidia")
    imageProviders.nvidia = { apiKey: "DUMMY", imageModel: "black-forest-labs/flux1-schnell" };
  return Object.assign(
    {
      mode: "text-image",
      allowImageGeneration: true,
      imageProviderId: id,
      imageProviders
    },
    extra || {}
  );
}

async function expectError(fn) {
  try {
    await fn();
    return null;
  } catch (err) {
    return err;
  }
}

// ================= A. mode proxy aktif =================
const api = await loadProvider(PROXY_CODE);

// A1. Cloudflare probe lewat proxy
calls = [];
responder = () => ({ body: { result: [{ name: "@cf/black-forest-labs/flux-1-schnell" }] } });
let res = await api.probeImageConnection(settingsFor("cloudflare"));
check("A1 cloudflare probe verified", res && res.ok === true, res);
check(
  "A1 cloudflare probe lewat proxy /cf",
  calls[0] === `${PROXY}/cf/accounts/ACC123/ai/models/search?per_page=1000`,
  calls[0]
);

// A2. NVIDIA probe lewat proxy
calls = [];
responder = () => ({ body: { data: [{ id: "black-forest-labs/flux1-schnell" }] } });
res = await api.probeImageConnection(settingsFor("nvidia"));
check("A2 nvidia probe verified", res && res.ok === true, res);
check("A2 nvidia probe lewat proxy /nvidia/models", calls[0] === `${PROXY}/nvidia/models`, calls[0]);

// A3. Cloudflare generate lewat proxy (401 dari provider -> AI_AUTH, bukan CORS)
calls = [];
responder = () => ({ status: 401, body: { errors: [{ message: "Authentication error" }] } });
let err = await expectError(() => api.generateImage({ produk: "Kopi" }, {}, settingsFor("cloudflare")));
check("A3 cloudflare generate -> AI_AUTH", err && err.code === "AI_AUTH", err && err.code);
check(
  "A3 cloudflare generate lewat proxy /cf/.../ai/run",
  calls[0] && calls[0].startsWith(`${PROXY}/cf/accounts/ACC123/ai/run/`),
  calls[0]
);

// A4. NVIDIA generate lewat proxy
calls = [];
responder = () => ({ status: 401, body: { error: { message: "unauthorized" } } });
err = await expectError(() => api.generateImage({ produk: "Kopi" }, {}, settingsFor("nvidia")));
check("A4 nvidia generate -> AI_AUTH", err && err.code === "AI_AUTH", err && err.code);
check(
  "A4 nvidia generate lewat proxy /nvidia/genai",
  calls[0] && calls[0].startsWith(`${PROXY}/nvidia/genai/`),
  calls[0]
);

// A5. Gemini TIDAK ikut lewat proxy (tidak perlu)
calls = [];
responder = () => ({ body: { models: [{ name: "models/gemini-3.5-flash-image" }] } });
res = await api.probeImageConnection(settingsFor("gemini"));
check("A5 gemini probe verified", res && res.ok === true, res);
check(
  "A5 gemini tetap langsung ke Google",
  calls[0] === "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
  calls[0]
);

// ================= B. proxy kosong (perilaku lama) =================
const apiDirect = await loadProvider(ORIGINAL);

calls = [];
responder = () => ({ body: { result: [] } });
await expectError(() => apiDirect.probeImageConnection(settingsFor("cloudflare")));
check(
  "B1 tanpa proxy, cloudflare tetap ke api.cloudflare.com",
  calls[0] === "https://api.cloudflare.com/client/v4/accounts/ACC123/ai/models/search?per_page=1000",
  calls[0]
);

calls = [];
responder = () => ({ body: { data: [] } });
await expectError(() => apiDirect.probeImageConnection(settingsFor("nvidia")));
check(
  "B2 tanpa proxy, nvidia tetap ke integrate.api.nvidia.com",
  calls[0] === "https://integrate.api.nvidia.com/v1/models",
  calls[0]
);

calls = [];
responder = () => ({ status: 401, body: { error: { message: "unauthorized" } } });
await expectError(() => apiDirect.generateImage({ produk: "Kopi" }, {}, settingsFor("nvidia")));
check(
  "B3 tanpa proxy, nvidia generate tetap ke ai.api.nvidia.com",
  calls[0] && calls[0].startsWith("https://ai.api.nvidia.com/v1/genai/"),
  calls[0]
);

// ================= C. pemetaan error Gemini 400 =================
calls = [];
responder = () => ({
  status: 400,
  body: {
    error: {
      code: 400,
      message: "API key not valid. Please pass a valid API key.",
      status: "INVALID_ARGUMENT"
    }
  }
});
err = await expectError(() => apiDirect.probeImageConnection(settingsFor("gemini")));
check("C1 Gemini 400 kunci salah -> AI_AUTH", err && err.code === "AI_AUTH", err && err.code);
check(
  "C1 pesan menyebut kunci tidak valid, bukan gagal sistem",
  err && /tidak valid/i.test(err.userMessage) && !/HTTP 400/.test(err.userMessage),
  err && err.userMessage
);

// C2. 400 lain (bukan soal kunci) tetap AI_HTTP, tidak salah dilabeli
responder = () => ({
  status: 400,
  body: { error: { code: 400, message: "Request contains an invalid argument.", status: "INVALID_ARGUMENT" } }
});
err = await expectError(() => apiDirect.probeImageConnection(settingsFor("gemini")));
check("C2 Gemini 400 non-kunci tetap AI_HTTP", err && err.code === "AI_HTTP", err && err.code);

// C3. 401 tetap AI_AUTH (tidak berubah)
responder = () => ({ status: 401, body: { error: { message: "unauthorized" } } });
err = await expectError(() => apiDirect.probeImageConnection(settingsFor("gemini")));
check("C3 401 tetap AI_AUTH", err && err.code === "AI_AUTH", err && err.code);

// C4. Gemini 200 tanpa model gambar -> AI_IMAGE_MODEL_NOT_FOUND (tidak berubah)
responder = () => ({ body: { models: [{ name: "models/gemini-3.5-flash" }] } });
err = await expectError(() => apiDirect.probeImageConnection(settingsFor("gemini")));
check("C4 model tak ada tetap AI_IMAGE_MODEL_NOT_FOUND", err && err.code === "AI_IMAGE_MODEL_NOT_FOUND", err && err.code);

// ========= D. URL proxy dari pengaturan AI Image (tanpa mengedit file) =========
// Konstanta di file dibiarkan kosong, proxy hanya dari settings.
const apiSettings = await loadProvider(ORIGINAL);

calls = [];
responder = () => ({ body: { result: [{ name: "@cf/black-forest-labs/flux-1-schnell" }] } });
res = await apiSettings.probeImageConnection(settingsFor("cloudflare", { imageProxyBase: "https://setting.test/" }));
check("D1 proxy dari setelan dipakai CF probe", res && res.ok === true, res);
check(
  "D1 trailing slash dibuang",
  calls[0] === "https://setting.test/cf/accounts/ACC123/ai/models/search?per_page=1000",
  calls[0]
);

// D2. Isian setelan menang atas konstanta
calls = [];
responder = () => ({ body: { data: [{ id: "black-forest-labs/flux1-schnell" }] } });
res = await api.probeImageConnection(settingsFor("nvidia", { imageProxyBase: "https://setting.test" }));
check("D2 setelan menang atas konstanta", res && res.ok === true, res);
check("D2 URL dari setelan untuk NVIDIA", calls[0] === "https://setting.test/nvidia/models", calls[0]);

// D3. Setelan kosong -> panggil provider langsung (perilaku lama)
calls = [];
responder = () => ({ body: { data: [] } });
await expectError(() => apiDirect.probeImageConnection(settingsFor("nvidia", { imageProxyBase: "   " })));
check("D3 setelan kosong -> langsung ke provider", calls[0] === "https://integrate.api.nvidia.com/v1/models", calls[0]);

// D4. Nilai aneh dibuang, bukan dijadikan URL
calls = [];
responder = () => ({ body: { result: [] } });
await expectError(() => apiDirect.probeImageConnection(settingsFor("cloudflare", { imageProxyBase: "javascript:alert(1)" })));
check(
  "D4 URL tidak valid jatuh ke langsung",
  calls[0] && calls[0].startsWith("https://api.cloudflare.com/client/v4/"),
  calls[0]
);

// D5. Setelan tersimpan melewati saveSettings/loadSettings
const stored = apiSettings.saveSettings(settingsFor("cloudflare", { imageProxyBase: "https://setting.test" }));
check("D5 imageProxyBase ikut tersimpan", stored.imageProxyBase === "https://setting.test", stored.imageProxyBase);

console.log(`\n${failures === 0 ? "SEMUA TES LULUS" : failures + " TES GAGAL"}`);
process.exit(failures === 0 ? 0 : 1);
