import worker from "./src/index.js";

const ALLOWED = "https://khairulazra469-hash.github.io";
const ENV = { ALLOWED_ORIGINS: ALLOWED };
const BASE = "https://ca-ai-image-proxy.test";

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures++;
    console.log(`FAIL  ${name}${extra !== undefined ? " :: " + JSON.stringify(extra) : ""}`);
  }
}

let calls = [];
let responder = () => ({ status: 200, body: "{}" });
globalThis.fetch = async (url, options) => {
  calls.push({ url: String(url), method: (options && options.method) || "GET", headers: options && options.headers });
  const r = responder(String(url));
  return new Response(r.body, { status: r.status || 200, headers: { "content-type": r.contentType || "application/json" } });
};

async function call(pathname, init) {
  const req = new Request(`${BASE}${pathname}`, init);
  return worker.fetch(req, ENV);
}

// 1. health tanpa Origin (bisa di-curl setelah deploy)
let r = await call("/health");
let body = await r.json();
check("1 health 200 tanpa Origin", r.status === 200 && body.ok === true, { status: r.status, body });

// 2. preflight dari origin diizinkan
r = await call("/nvidia/models", {
  method: "OPTIONS",
  headers: {
    Origin: ALLOWED,
    "Access-Control-Request-Method": "GET",
    "Access-Control-Request-Headers": "authorization"
  }
});
check(
  "2 preflight diizinkan -> 204 + ACAO",
  r.status === 204 && r.headers.get("access-control-allow-origin") === ALLOWED,
  { status: r.status, acao: r.headers.get("access-control-allow-origin") }
);
check(
  "2 preflight mengizinkan header Authorization",
  /authorization/i.test(r.headers.get("access-control-allow-headers") || ""),
  r.headers.get("access-control-allow-headers")
);

// 3. preflight dari origin asing ditolak
r = await call("/nvidia/models", {
  method: "OPTIONS",
  headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "GET" }
});
check("3 preflight origin asing -> 403", r.status === 403, r.status);

// 4. Cloudflare probe diteruskan ke api.cloudflare.com
calls = [];
responder = () => ({ body: '{"result":[]}' });
r = await call("/cf/accounts/ACC/ai/models/search?per_page=1", {
  headers: { Origin: ALLOWED, Authorization: "Bearer DUMMY" }
});
check(
  "4 /cf -> api.cloudflare.com/client/v4",
  calls[0] && calls[0].url === "https://api.cloudflare.com/client/v4/accounts/ACC/ai/models/search?per_page=1",
  calls[0] && calls[0].url
);
check(
  "4 token diteruskan apa adanya",
  calls[0] && calls[0].headers.get("authorization") === "Bearer DUMMY",
  calls[0] && calls[0].headers.get("authorization")
);
check("4 response membawa ACAO", r.headers.get("access-control-allow-origin") === ALLOWED, r.headers.get("access-control-allow-origin"));

// 5. NVIDIA probe -> integrate
calls = [];
r = await call("/nvidia/models", { headers: { Origin: ALLOWED } });
check(
  "5 /nvidia/models -> integrate.api.nvidia.com/v1/models",
  calls[0] && calls[0].url === "https://integrate.api.nvidia.com/v1/models",
  calls[0] && calls[0].url
);

// 6. NVIDIA generate (POST) -> ai.api.nvidia.com, body & content-type diteruskan
calls = [];
responder = () => ({ status: 401, body: '{"error":"unauthorized"}' });
r = await call("/nvidia/genai/black-forest-labs%2Fflux1-schnell", {
  method: "POST",
  headers: { Origin: ALLOWED, Authorization: "Bearer DUMMY", "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "kopi", width: 1024 })
});
check(
  "6 /nvidia/genai -> ai.api.nvidia.com/v1/genai",
  calls[0] && calls[0].url === "https://ai.api.nvidia.com/v1/genai/black-forest-labs%2Fflux1-schnell",
  calls[0] && calls[0].url
);
check("6 body terkirim sebagai POST", calls[0] && calls[0].method === "POST", calls[0] && calls[0].method);
check("6 content-type JSON diteruskan", calls[0] && calls[0].headers.get("content-type") === "application/json");
check("6 status provider diteruskan (401)", r.status === 401, r.status);

// 7. gambar biner diteruskan dengan content-type benar
calls = [];
responder = () => ({ status: 200, body: "PNGDATA", contentType: "image/png" });
r = await call("/cf/accounts/ACC/ai/run/%40cf%2Fflux", { method: "POST", headers: { Origin: ALLOWED } });
check("7 image/png diteruskan", r.headers.get("content-type") === "image/png", r.headers.get("content-type"));

// 8. rute tak dikenal
calls = [];
r = await call("/openai/v1/models", { headers: { Origin: ALLOWED } });
check("8 rute lain -> 404 (bukan open proxy)", r.status === 404 && calls.length === 0, { status: r.status, calls });

// 9. metode terlarang
r = await call("/cf/x", { method: "DELETE", headers: { Origin: ALLOWED } });
check("9 metode DELETE -> 405", r.status === 405, r.status);

// 10. upstream gagal total -> 502 ber-CORS (bukan error CORS di browser)
calls = [];
globalThis.fetch = async () => {
  throw new Error("connection refused");
};
r = await call("/cf/accounts/ACC/ai/run/x", { method: "POST", headers: { Origin: ALLOWED } });
body = await r.json();
check("10 upstream mati -> 502 + ACAO", r.status === 502 && r.headers.get("access-control-allow-origin") === ALLOWED, r.status);
check("10 pesan tidak membocorkan header Authorization", !JSON.stringify(body).includes("Bearer"), body);

// 11. Token tetap milik masing-masing pengguna
calls = [];
globalThis.fetch = async (url, options) => {
  calls.push({ url: String(url), auth: options && options.headers && options.headers.get("authorization") });
  return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
};
await call("/cf/accounts/ACC/ai/models/search", { headers: { Origin: ALLOWED, Authorization: "Bearer token-user-A" } });
await call("/cf/accounts/ACC/ai/models/search", { headers: { Origin: ALLOWED, Authorization: "Bearer token-user-B" } });
check(
  "11 tiap request membawa token pemanggilnya sendiri",
  calls[0] && calls[0].auth === "Bearer token-user-A" && calls[1] && calls[1].auth === "Bearer token-user-B",
  calls.map((c) => c.auth)
);
calls = [];
r = await call("/nvidia/models", { headers: { Origin: ALLOWED } });
check("11 pemanggil tanpa token: Worker tidak menyuntik token siapa pun", calls[0] && calls[0].auth === null, calls[0] && calls[0].auth);
check("11 respons tidak di-cache antar pengguna", r.headers.get("cache-control") === "no-store", r.headers.get("cache-control"));

// 12. Kode hasil tombol "Salin Kode Worker" menanam origin halaman ini
const fs = await import("node:fs");
const os = await import("node:os");
const path = await import("node:path");
const sumber = fs.readFileSync(new URL("./src/index.js", import.meta.url), "utf8");
const barisOrigin = "const DEFAULT_ALLOWED_ORIGINS = [];";
check("12 kode Worker punya baris origin cadangan untuk ditanam", sumber.includes(barisOrigin), barisOrigin);
const originDisalin = "https://pengguna-lain.github.io";
const dirSalin = fs.mkdtempSync(path.join(os.tmpdir(), "ca-worker-"));
const fileSalin = path.join(dirSalin, "index.mjs");
fs.writeFileSync(
  fileSalin,
  sumber.replace(barisOrigin, `const DEFAULT_ALLOWED_ORIGINS = [${JSON.stringify(originDisalin)}];`)
);
const workerSalinan = (await import(`file://${fileSalin}`)).default;
globalThis.fetch = async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
let rSalin = await workerSalinan.fetch(new Request(`${BASE}/nvidia/models`, { headers: { Origin: originDisalin } }), {});
check("12 origin yang ditanam diterima tanpa env ALLOWED_ORIGINS", rSalin.status === 200, rSalin.status);
rSalin = await workerSalinan.fetch(new Request(`${BASE}/nvidia/models`, { headers: { Origin: "https://evil.example" } }), {});
check("12 origin lain tetap ditolak pada kode yang disalin", rSalin.status === 403, rSalin.status);
const healthSalin = await (await workerSalinan.fetch(new Request(`${BASE}/health`), {})).json();
check(
  "12 health melaporkan origin yang ditanam",
  (healthSalin.allowedOrigins || []).includes(originDisalin),
  healthSalin.allowedOrigins
);
fs.rmSync(dirSalin, { recursive: true, force: true });

console.log(`\n${failures === 0 ? "SEMUA TES LULUS" : failures + " TES GAGAL"}`);
process.exit(failures === 0 ? 0 : 1);
