/**
 * ca-ai-image-proxy — Cloudflare Worker proxy untuk dua provider gambar yang
 * menolak preflight CORS dari browser:
 *
 *   - Cloudflare Workers AI  (api.cloudflare.com)
 *   - NVIDIA NIM             (integrate.api.nvidia.com & ai.api.nvidia.com)
 *
 * Kenapa perlu: request dengan header `Authorization` memicu preflight OPTIONS,
 * dan kedua host itu tidak mengirim `Access-Control-Allow-Origin`, sehingga
 * token yang benar pun selalu gagal dengan "jaringan/CORS" di browser.
 *
 * Yang dilakukan Worker ini HANYA meneruskan request yang sudah lolos daftar
 * path di bawah. Tidak ada kredensial yang disimpan, dicatat, atau ditanam di
 * sini: token tetap milik pengguna, dikirim per-request dari browser, dan
 * langsung diteruskan ke provider.
 *
 * Rute yang diteruskan (prefix pertama yang cocok, urutan penting):
 *   /cf/...            -> https://api.cloudflare.com/client/v4/...
 *   /nvidia/genai/...  -> https://ai.api.nvidia.com/v1/genai/...
 *   /nvidia/...        -> https://integrate.api.nvidia.com/v1/...
 *
 * Selain itu dibalas 404. Origin di luar ALLOWED_ORIGINS dibalas 403.
 */

// Urutan penting: "/nvidia/genai" harus dicek sebelum "/nvidia".
const ROUTES = [
  { prefix: "/cf", upstream: "https://api.cloudflare.com/client/v4" },
  { prefix: "/nvidia/genai", upstream: "https://ai.api.nvidia.com/v1/genai" },
  { prefix: "/nvidia", upstream: "https://integrate.api.nvidia.com/v1" }
];

const FORWARDED_REQUEST_HEADERS = ["authorization", "content-type", "accept"];

const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB: cukup untuk prompt, bukan upload file.

// Origin cadangan yang ditanam otomatis oleh tombol "Salin Kode Worker" di
// halaman AI Image (jalur tempel-di-dashboard, tanpa wrangler.toml). Kosong
// berarti hanya env ALLOWED_ORIGINS yang berlaku.
const DEFAULT_ALLOWED_ORIGINS = [];

const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

function parseAllowedOrigins(env) {
  const raw = (env && env.ALLOWED_ORIGINS) || "";
  const daftar = String(raw).split(",").concat(DEFAULT_ALLOWED_ORIGINS);
  return Array.from(
    new Set(
      daftar
        .map((s) => String(s).trim().replace(/\/+$/, ""))
        .filter(Boolean)
    )
  );
}

function isAllowedOrigin(origin, env) {
  // Request tanpa Origin (curl, health check, server-ke-server) diizinkan;
  // browser selalu mengirim Origin sehingga pemeriksaan tetap berlaku.
  if (!origin) return true;
  if (LOCAL_ORIGIN_PATTERN.test(origin)) return true;
  return parseAllowedOrigins(env).includes(String(origin).replace(/\/+$/, ""));
}

function corsHeaders(origin) {
  const headers = new Headers();
  headers.set("Access-Control-Allow-Origin", origin || "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept");
  headers.set("Access-Control-Max-Age", "86400");
  headers.set("Vary", "Origin");
  return headers;
}

function jsonResponse(payload, status, origin) {
  const headers = corsHeaders(origin);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(payload, null, 2), { status, headers });
}

function matchRoute(pathname) {
  return ROUTES.find((route) => pathname === route.prefix || pathname.startsWith(route.prefix + "/")) || null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    // Health check: sengaja tidak butuh Origin agar bisa dicek lewat curl
    // segera setelah deploy.
    if (url.pathname === "/" || url.pathname === "/health") {
      return jsonResponse(
        {
          ok: true,
          service: "ca-ai-image-proxy",
          routes: ROUTES.map((route) => `${route.prefix} -> ${route.upstream}`),
          allowedOrigins: parseAllowedOrigins(env)
        },
        200,
        origin
      );
    }

    if (!isAllowedOrigin(origin, env)) {
      return jsonResponse({ ok: false, error: "origin_not_allowed", origin }, 403, "");
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== "GET" && request.method !== "POST") {
      return jsonResponse({ ok: false, error: "method_not_allowed" }, 405, origin);
    }

    const route = matchRoute(url.pathname);
    if (!route) {
      return jsonResponse(
        { ok: false, error: "route_not_found", allowedPrefixes: ROUTES.map((r) => r.prefix) },
        404,
        origin
      );
    }

    const target = route.upstream + url.pathname.slice(route.prefix.length) + url.search;

    const upstreamHeaders = new Headers();
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value) upstreamHeaders.set(name, value);
    }

    let body;
    if (request.method === "POST") {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > MAX_BODY_BYTES) {
        return jsonResponse({ ok: false, error: "body_too_large", maxBytes: MAX_BODY_BYTES }, 413, origin);
      }
      body = buffer;
    }

    let upstream;
    try {
      upstream = await fetch(target, { method: request.method, headers: upstreamHeaders, body });
    } catch (err) {
      // Detail error provider tidak membocorkan token: pesan fetch hanya berisi
      // host yang gagal dihubungi.
      return jsonResponse(
        { ok: false, error: "upstream_unreachable", message: String((err && err.message) || err) },
        502,
        origin
      );
    }

    // Body diteruskan apa adanya (bisa PNG/JPEG biner atau JSON base64).
    const responseHeaders = corsHeaders(origin);
    responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "application/octet-stream");
    responseHeaders.set("Cache-Control", "no-store");

    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  }
};
