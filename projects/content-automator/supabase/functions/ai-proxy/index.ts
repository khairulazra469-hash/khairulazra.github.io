// Supabase Edge Function: ai-proxy
// Proxy AI untuk Content Automator. Kunci provider hanya berada di secret
// Edge Function ini dan tidak pernah dikirim ke browser.
//
// Deploy dari root repo (folder supabase/ berada di projects/content-automator):
//   supabase functions deploy ai-proxy --no-verify-jwt --project-ref <ref>
//
// `--no-verify-jwt` dipakai agar preflight CORS (OPTIONS) tidak ditolak.
// Fungsi ini tetap memverifikasi token user sendiri sebelum memakai AI.
//
// Secrets yang dibutuhkan:
//   supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... HF_TOKEN=... \
//     CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_AI_TOKEN=...
// Opsional:
//   ALLOWED_ORIGINS=https://khairulazra469-hash.github.io

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") || "https://khairulazra469-hash.github.io")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

type Adapter = {
  engine: "gemini" | "openai" | "gemini-image" | "hf-image" | "cf-image";
  secret: string;
  baseUrl?: string;
  accountSecret?: string;
};

// Pemetaan provider id -> adapter. Menambah provider baru = tambah baris di
// tabel ai_providers + satu entri di sini + secret di dashboard.
const ADAPTERS: Record<string, Adapter> = {
  "gemini-text": { engine: "gemini", secret: "GEMINI_API_KEY" },
  "groq-text": {
    engine: "openai",
    secret: "GROQ_API_KEY",
    baseUrl: "https://api.groq.com/openai/v1"
  },
  "gemini-image": { engine: "gemini-image", secret: "GEMINI_API_KEY" },
  "hf-flux": {
    engine: "hf-image",
    secret: "HF_TOKEN",
    baseUrl: "https://router.huggingface.co/hf-inference/models"
  },
  "cf-flux": {
    engine: "cf-image",
    secret: "CLOUDFLARE_AI_TOKEN",
    accountSecret: "CLOUDFLARE_ACCOUNT_ID"
  }
};

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function corsHeaders(origin: string | null): Record<string, string> {
  const isLocal = !!origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const allowed = !!origin && (ALLOWED_ORIGINS.includes(origin) || isLocal);
  return {
    "Access-Control-Allow-Origin": allowed ? origin! : ALLOWED_ORIGINS[0] || "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}

function respond(cors: Record<string, string>, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors }
  });
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, max)
    : "";
}

function cleanId(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 80) : "";
}

function sanitize(message: unknown, secret: string): string {
  let msg = String(message == null ? "" : message).replace(/\s+/g, " ").trim();
  if (secret) msg = msg.split(secret).join("[disembunyikan]");
  return msg.slice(0, 320);
}

function encodeModelPath(model: string): string {
  return String(model)
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part).replace(/%40/gi, "@"))
    .join("/");
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parseDataUrl(value: unknown): { mime: string; b64: string } | null {
  const v = typeof value === "string" ? value : "";
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(v);
  if (!match) return null;
  const b64 = match[2].replace(/\s+/g, "");
  // Batas aman ukuran gambar referensi (sekitar 6 MB base64).
  if (b64.length > 6_000_000) return null;
  return { mime: match[1], b64 };
}

async function readJsonOrError(res: Response, label: string, secret: string): Promise<any> {
  const text = await res.text().catch(() => "");
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = null;
  }
  if (!res.ok) {
    const raw =
      (data && data.error && (data.error.message || data.error.status || data.error)) ||
      (data && (data.message || data.detail || data.errors?.[0]?.message)) ||
      text ||
      `HTTP ${res.status}`;
    const message = typeof raw === "string" ? raw : JSON.stringify(raw);
    throw new HttpError(
      res.status === 429 ? 429 : 502,
      `${label} gagal (HTTP ${res.status}): ${sanitize(message, secret)}`
    );
  }
  return data;
}

function findImageInJson(value: unknown, depth = 5): string {
  if (value == null || depth < 0) return "";
  if (typeof value === "string") {
    const v = value.trim();
    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(v)) return v;
    if (/^[A-Za-z0-9+/=\s]{200,}$/.test(v)) return `data:image/png;base64,${v.replace(/\s+/g, "")}`;
    return "";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findImageInJson(item, depth - 1);
      if (found) return found;
    }
    return "";
  }
  if (typeof value === "object") {
    const keys = ["b64_json", "bytesBase64Encoded", "imageBytes", "base64", "b64", "image", "images", "artifacts", "result", "data", "output"];
    for (const key of keys) {
      if (key in (value as Record<string, unknown>)) {
        const found = findImageInJson((value as Record<string, unknown>)[key], depth - 1);
        if (found) return found;
      }
    }
  }
  return "";
}

async function readImageResponse(res: Response, label: string, secret: string): Promise<string> {
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let msg: unknown = text;
    try {
      const parsed = JSON.parse(text);
      msg = parsed?.error?.message || parsed?.error || parsed?.message || parsed?.errors?.[0]?.message || text;
    } catch (_) {
      // teks mentah sudah cukup
    }
    const detail = sanitize(typeof msg === "string" ? msg : JSON.stringify(msg), secret);
    if (res.status === 410) {
      // Model/endpoint provider sudah dipensiunkan (mis. FLUX.1-schnell pada
      // hf-inference). Ini bukan error token atau jaringan.
      throw new HttpError(
        502,
        `${label} gagal (HTTP 410): model ini sudah dipensiunkan dan tidak lagi didukung ${label}. ` +
          `Ganti modelnya melalui pemilik situs atau nonaktifkan provider ini, lalu pakai provider gambar lain. ` +
          `Detail provider: ${detail}`
      );
    }
    throw new HttpError(
      res.status === 429 ? 429 : 502,
      `${label} gagal (HTTP ${res.status}): ${detail}`
    );
  }
  if (contentType.includes("application/json") || contentType.includes("text/")) {
    const text = await res.text().catch(() => "");
    let data: unknown = null;
    try {
      data = JSON.parse(text);
    } catch (_) {
      data = text;
    }
    const errorValue = data && typeof data === "object" ? (data as Record<string, unknown>).error : null;
    if (errorValue) {
      const raw =
        typeof errorValue === "string"
          ? errorValue
          : (errorValue as Record<string, unknown>).message || JSON.stringify(errorValue);
      throw new HttpError(502, `${label}: ${sanitize(raw, secret)}`);
    }
    const found = findImageInJson(data);
    if (!found) throw new HttpError(502, `${label} tidak mengembalikan gambar dalam format yang dikenali.`);
    return found;
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  const mime = contentType.split(";")[0] || "image/png";
  return `data:${mime};base64,${toBase64(bytes)}`;
}

async function callGeminiText(key: string, model: string, system: string, user: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0.7 }
      })
    }
  );
  const data = await readJsonOrError(res, "Gemini", key);
  const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((part) => (typeof part?.text === "string" ? part.text : "")).join("\n").trim();
  if (!text) {
    const reason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "";
    throw new HttpError(502, `Gemini tidak mengembalikan teks${reason ? ` (${reason})` : ""}. Periksa model teks.`);
  }
  return text;
}

async function callOpenAiText(
  key: string,
  baseUrl: string,
  model: string,
  system: string,
  user: string
): Promise<string> {
  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        { role: "user", content: user }
      ],
      temperature: 0.7,
      stream: false
    })
  });
  const data = await readJsonOrError(res, "Provider teks", key);
  const message = data?.choices?.[0]?.message;
  const text =
    typeof message?.content === "string"
      ? message.content
      : Array.isArray(message?.content)
        ? message.content.map((part: any) => part?.text || "").join("\n")
        : "";
  if (!text.trim()) throw new HttpError(502, "Provider teks tidak mengembalikan teks. Periksa model.");
  return text.trim();
}

async function callGeminiImage(
  key: string,
  model: string,
  prompt: string,
  reference: unknown,
  ratio: string
): Promise<string> {
  if (/^imagen/i.test(model)) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predict`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio: ratio === "story" ? "9:16" : "3:4" }
        })
      }
    );
    const data = await readJsonOrError(res, "Gemini Image", key);
    const pred = data?.predictions?.[0] || {};
    const b64 = pred.bytesBase64Encoded || pred.b64_json || pred.imageBytes;
    if (!b64) throw new HttpError(502, "Gemini Image tidak mengembalikan gambar.");
    return `data:${pred.mimeType || "image/png"};base64,${b64}`;
  }

  const parts: any[] = [{ text: prompt }];
  const ref = parseDataUrl(reference);
  if (ref) parts.push({ inlineData: { mimeType: ref.mime, data: ref.b64 } });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
      })
    }
  );
  const data = await readJsonOrError(res, "Gemini Image", key);
  const outParts: any[] = data?.candidates?.[0]?.content?.parts || [];
  for (const part of outParts) {
    const inline = part?.inlineData || part?.inline_data;
    if (inline?.data) {
      const mime = inline.mimeType || inline.mime_type || "image/png";
      return `data:${mime};base64,${inline.data}`;
    }
  }
  const reason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "";
  throw new HttpError(502, `Gemini Image tidak mengembalikan gambar${reason ? ` (${reason})` : ""}. Periksa model gambar.`);
}

async function callHuggingFaceImage(
  token: string,
  baseUrl: string,
  model: string,
  prompt: string
): Promise<string> {
  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/${encodeModelPath(model)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "image/png"
    },
    body: JSON.stringify({
      inputs: prompt,
      parameters: {
        width: 1024,
        height: 1280,
        negative_prompt: "readable text, letters, numbers, watermark, logo"
      }
    })
  });
  return await readImageResponse(res, "Hugging Face", token);
}

async function callCloudflareImage(
  token: string,
  accountId: string,
  model: string,
  prompt: string
): Promise<string> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${encodeModelPath(model)}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const post = (body: Record<string, unknown>) =>
    fetch(url, { method: "POST", headers, body: JSON.stringify(body) });

  // Tidak semua model Workers AI menerima width/height (mis. FLUX menolaknya
  // dengan HTTP 400 "Additional or unevaluated properties '/width','/height'
  // not allowed"). Coba dengan ukuran dulu; bila schema menolak properti
  // itu, ulangi hanya dengan prompt — ukuran keluaran mengikuti default
  // model dan engine poster lokal tetap melakukan crop-cover.
  let res = await post({ prompt, width: 1024, height: 1280 });
  if (!res.ok && res.status === 400) {
    const text = await res.text().catch(() => "");
    const rejectsDimensions = /width|height/i.test(text) && /additional|unevaluated|not allowed|unknown|invalid/i.test(text);
    if (rejectsDimensions) {
      res = await post({ prompt });
    } else {
      // Ada respons error yang tidak terkait ukuran: bangun Response tiruan
      // dari teks yang sudah dibaca agar pesan errornya tetap diteruskan.
      res = new Response(text, { status: res.status, headers: res.headers });
    }
  }
  return await readImageResponse(res, "Cloudflare", token);
}

async function probeProvider(
  adapter: Adapter,
  provider: { id: string; label: string; model: string },
  key: string
): Promise<string> {
  if (adapter.engine === "gemini" || adapter.engine === "gemini-image") {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {
      headers: { "x-goog-api-key": key }
    });
    const data = await readJsonOrError(res, "Gemini", key);
    const ids: string[] = (data?.models || []).map((m: any) => String(m?.name || "").replace(/^models\//, ""));
    const contoh = ids
      .filter((id) => (adapter.engine === "gemini-image" ? /image|imagen/i.test(id) : !/image|embedding|aqa/i.test(id)))
      .slice(0, 8);
    return ids.includes(provider.model)
      ? `${provider.label} terverifikasi: kunci server diterima dan model ${provider.model} tersedia.`
      : `Kunci Gemini diterima, tetapi model ${provider.model} tidak ada dalam daftar model. Contoh yang tersedia: ${
          contoh.join(", ") || "(tidak ada)"
        }. Perbarui modelnya melalui pemilik situs.`;
  }

  if (adapter.engine === "openai") {
    const res = await fetch(`${(adapter.baseUrl || "").replace(/\/+$/, "")}/models`, {
      headers: { Authorization: `Bearer ${key}` }
    });
    const data = await readJsonOrError(res, provider.label, key);
    const ids: string[] = (data?.data || []).map((m: any) => String(m?.id || ""));
    return ids.includes(provider.model)
      ? `${provider.label} terverifikasi: kunci server diterima dan model ${provider.model} tersedia.`
      : `Kunci diterima, tetapi model ${provider.model} tidak ada dalam daftar model provider. Contoh yang tersedia: ${
          ids.slice(0, 8).join(", ") || "(tidak ada)"
        }. Perbarui modelnya melalui pemilik situs.`;
  }

  if (adapter.engine === "hf-image") {
    const who = await fetch("https://huggingface.co/api/whoami-v2", {
      headers: { Authorization: `Bearer ${key}` }
    });
    const whoData = await readJsonOrError(who, "Hugging Face", key);
    const repo = await fetch(`https://huggingface.co/api/models/${encodeModelPath(provider.model)}`, {
      headers: { Authorization: `Bearer ${key}` }
    });
    if (!repo.ok) {
      return `Token Hugging Face akun ${whoData?.name || "?"} valid, tetapi model ${provider.model} tidak ditemukan.`;
    }
    const repoData = await repo.json().catch(() => null);
    if (repoData?.gated) {
      throw new HttpError(
        502,
        `Token Hugging Face akun ${whoData?.name || "?"} valid, tetapi model ${provider.model} bersifat gated (${repoData.gated}). ` +
          `Setujui syarat modelnya di halaman Hugging Face, atau pilih provider gambar lain.`
      );
    }
    // Bukti endpoint inference benar-benar hidup: satu inference mini.
    // Keberadaan repo saja tidak cukup — model yang dipensiunkan provider
    // (mis. FLUX.1-schnell di hf-inference, HTTP 410) tetap ada reponya.
    const mini = await fetch(`${(adapter.baseUrl || "").replace(/\/+$/, "")}/${encodeModelPath(provider.model)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "image/png" },
      body: JSON.stringify({
        inputs: "a plain solid blue square",
        parameters: { width: 256, height: 256, num_inference_steps: 1 }
      })
    });
    await readImageResponse(mini, "Hugging Face", key);
    return `Token Hugging Face akun ${whoData?.name || "?"} valid dan inference mini berhasil (${provider.model}).`;
  }

  if (adapter.engine === "cf-image") {
    const accountId = Deno.env.get(adapter.accountSecret || "") || "";
    if (!accountId) throw new HttpError(503, "Kredensial Cloudflare belum dikonfigurasi di server. Hubungi pemilik situs.");
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/models/search?per_page=1000`,
      { headers: { Authorization: `Bearer ${key}` } }
    );
    const data = await readJsonOrError(res, "Cloudflare", key);
    const names: string[] = (data?.result || []).map((m: any) => String(m?.name || ""));
    const contoh = names.filter((n) => /flux|diffusion|image/i.test(n)).slice(0, 8);
    return names.includes(provider.model)
      ? `Cloudflare terverifikasi: token dan Account ID diterima, model ${provider.model} tersedia.`
      : `Token Cloudflare diterima, tetapi model ${provider.model} tidak ada dalam daftar model akun. Contoh yang tersedia: ${
          contoh.join(", ") || "(tidak ada)"
        }. Perbarui modelnya melalui pemilik situs.`;
  }

  return "Provider belum mendukung pemeriksaan.";
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return respond(cors, { error: "Gunakan metode POST." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!/^Bearer\s+\S+/i.test(authHeader)) {
      return respond(cors, { error: "Masuk ke akun terlebih dahulu untuk memakai AI." }, 401);
    }

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false }
    });
    const { data: userData, error: userError } = await authClient.auth.getUser();
    const user = userData?.user;
    if (userError || !user || !user.email) {
      return respond(cors, { error: "Sesi akun tidak valid atau kedaluwarsa. Masuk lagi." }, 401);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false }
    });

    const email = user.email.toLowerCase();
    const { data: access, error: accessError } = await admin
      .from("app_access")
      .select("email")
      .ilike("email", email)
      .maybeSingle();
    if (accessError) {
      return respond(cors, { error: "Database akun belum siap. Coba lagi nanti." }, 500);
    }
    if (!access) {
      return respond(cors, { error: "Akun ini belum diizinkan memakai AI. Hubungi pemilik." }, 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return respond(cors, { error: "Body JSON tidak valid." }, 400);

    const action = cleanId(body.action);
    const providerId = cleanId(body.providerId);
    if (!providerId) return respond(cors, { error: "providerId wajib diisi." }, 400);

    const { data: provider, error: providerError } = await admin
      .from("ai_providers")
      .select("id, kind, label, model, enabled")
      .eq("id", providerId)
      .maybeSingle();
    if (providerError) {
      return respond(cors, { error: "Katalog provider AI belum siap. Coba lagi nanti." }, 500);
    }
    if (!provider || !provider.enabled) {
      return respond(cors, { error: "Provider AI tidak tersedia atau sedang dinonaktifkan." }, 404);
    }

    const adapter = ADAPTERS[provider.id];
    if (!adapter) return respond(cors, { error: `Adapter untuk provider ${provider.id} belum tersedia di server.` }, 500);

    const key = Deno.env.get(adapter.secret) || "";
    if (!key) {
      return respond(cors, { error: `Kunci server untuk ${provider.label} belum dipasang. Hubungi pemilik.` }, 503);
    }

    if (action === "text") {
      if (provider.kind !== "text") return respond(cors, { error: "Provider ini bukan AI Text." }, 400);
      const system = cleanText(body.system, 6000);
      const user = cleanText(body.user, 16000);
      if (!user) return respond(cors, { error: "Prompt teks kosong." }, 400);
      const text =
        adapter.engine === "gemini"
          ? await callGeminiText(key, provider.model, system, user)
          : await callOpenAiText(key, adapter.baseUrl || "", provider.model, system, user);
      return respond(cors, { ok: true, text, providerLabel: provider.label, model: provider.model });
    }

    if (action === "image") {
      if (provider.kind !== "image") return respond(cors, { error: "Provider ini bukan AI Image." }, 400);
      const prompt = cleanText(body.prompt, 5000);
      if (!prompt) return respond(cors, { error: "Prompt gambar kosong." }, 400);
      const ratio = cleanId(body.ratio) === "story" ? "story" : "feed";
      let dataUrl = "";
      if (adapter.engine === "gemini-image") {
        dataUrl = await callGeminiImage(key, provider.model, prompt, body.reference, ratio);
      } else if (adapter.engine === "hf-image") {
        dataUrl = await callHuggingFaceImage(key, adapter.baseUrl || "", provider.model, prompt);
      } else if (adapter.engine === "cf-image") {
        const accountId = Deno.env.get(adapter.accountSecret || "") || "";
        if (!accountId) return respond(cors, { error: "CLOUDFLARE_ACCOUNT_ID belum dipasang di server." }, 503);
        dataUrl = await callCloudflareImage(key, accountId, provider.model, prompt);
      } else {
        return respond(cors, { error: "Provider ini tidak mendukung generate gambar." }, 400);
      }
      return respond(cors, { ok: true, dataUrl, providerLabel: provider.label, model: provider.model });
    }

    if (action === "probe") {
      const message = await probeProvider(adapter, provider, key);
      return respond(cors, { ok: true, message, providerLabel: provider.label, model: provider.model });
    }

    return respond(cors, { error: "Aksi tidak dikenal. Gunakan text, image, atau probe." }, 400);
  } catch (err) {
    if (err instanceof HttpError) {
      return respond(cors, { error: err.message }, err.status);
    }
    console.error("ai-proxy error:", err instanceof Error ? err.message : err);
    return respond(cors, { error: "Layanan AI gagal memproses permintaan. Coba lagi." }, 500);
  }
});
