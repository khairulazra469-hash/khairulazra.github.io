# ca-ai-image-proxy

> **Catatan (AI sistem):** Content Automator kini memanggil provider gambar lewat
> Edge Function Supabase `ai-proxy` di `projects/content-automator/supabase/functions/`.
> Worker ini tetap tersedia sebagai alat mandiri/opsional (misalnya untuk proyek lain
> atau eksperimen BYOK) dan tidak lagi dipakai halaman Content Automator.

Cloudflare Worker perantara (proxy) untuk **dua** provider gambar di Content Automator yang
terbukti diblokir CORS oleh browser:

| Provider | Host yang diblokir | Rute proxy |
| --- | --- | --- |
| Cloudflare Workers AI | `api.cloudflare.com` | `/cf/...` |
| NVIDIA NIM (probe model) | `integrate.api.nvidia.com` | `/nvidia/...` |
| NVIDIA NIM (generate) | `ai.api.nvidia.com` | `/nvidia/genai/...` |

Gemini, OpenAI-compatible, dan Hugging Face **tidak** lewat proxy ini — ketiganya sudah
terbukti bisa dihubungi langsung dari browser (dibalas 400/401, bukan diblokir).

## Kenapa perlu proxy

Request yang membawa header `Authorization` memicu preflight `OPTIONS`. Kedua host di atas
tidak mengirim `Access-Control-Allow-Origin`, jadi browser membatalkan request sebelum
terkirim — token yang benar pun gagal dengan pesan "jaringan/CORS". Worker ini meneruskan
request tersebut dari sisi server, tempat CORS tidak berlaku.

## Token tetap milik pengguna

Worker **tidak menyimpan, mencatat, atau menanam** kredensial apa pun. Token dikirim browser
per-request dalam header `Authorization`, diteruskan apa adanya ke provider, lalu hilang.
Tidak ada secret yang perlu di-`wrangler secret put`.

### Setiap pengguna memakai tokennya sendiri

Aplikasi menyimpan API key hanya di `localStorage` browser masing-masing pengguna
(`ca_ai_settings_v1`); tidak ada sinkronisasi, ekspor, atau key bawaan di kode. Worker ini hanya
tukang pos: header `Authorization` milik pemanggil diteruskan apa adanya (tidak ditimpa, tidak
ditambah bila kosong), respons diberi `Cache-Control: no-store`, dan tidak ada KV/D1/R2 maupun
logging header. Jadi satu Worker bersama tetap melayani banyak pengguna tanpa pernah menyatukan
token mereka — dua pengguna yang berurutan memakai token masing-masing.

Yang perlu disadari: token tetap **melewati** Worker saat request lewat proxy (di memori,
per-request). Bila pengguna tidak ingin tokennya melewati operator mana pun, mereka bisa
men-deploy Worker ini sendiri dan mengisi URL Worker mereka di kolom **URL Proxy** pada halaman
AI Image — kolom itu memang setelan per-browser, bukan konstanta di kode.

### Deploy tanpa terminal (jalur dashboard)

Tombol **Salin Kode Worker** di halaman AI Image mengambil `src/index.js` dari situs, menanam
origin halaman itu ke `DEFAULT_ALLOWED_ORIGINS`, lalu menyalinnya ke clipboard. Kode hasil salinan
ditempel di dashboard Cloudflare (Workers & Pages → Create → Worker → Deploy), jadi tidak perlu
`npm install` maupun `wrangler login`. Baris `DEFAULT_ALLOWED_ORIGINS` sengaja kosong di repo ini;
bila diisi, origin di dalamnya otomatis diizinkan bersama `ALLOWED_ORIGINS` dari env (gabungan,
tanpa duplikat). Tombol **Tes Proxy** lalu memeriksa tiga hal berurutan: Worker hidup, origin
halaman ada di daftar yang dilaporkan `/health`, dan kredensial pengguna diterima provider.

## Deploy

```bash
cd proxy/ai-image-proxy
npm install
npx wrangler login      # sekali saja
npx wrangler deploy
```

`wrangler deploy` mencetak URL Worker, misalnya:

```
https://ca-ai-image-proxy.namaanda.workers.dev
```

## 2. Arahkan aplikasi ke proxy (dari halaman, tanpa edit file)

1. Buka halaman `#ai`, mode **AI Text + Image Generate**.
2. Pilih **Provider Gambar = Cloudflare Workers AI** (atau NVIDIA NIM).
3. Isi kolom **URL Proxy CORS** dengan URL Worker di atas, lalu klik **Simpan AI Image**.
4. Ulangi untuk provider satunya bila perlu — kolom ini dipakai bersama oleh Cloudflare dan
   NVIDIA, jadi sekali isi berlaku untuk keduanya.

Nilai itu disimpan di `localStorage` browser tersebut (`ca_ai_settings_v1`), bukan di repo,
jadi deploy ulang tidak menghapusnya. Kosongkan untuk mematikan proxy.

Konstanta `IMAGE_PROXY_BASE` di `ai-provider.js` tetap ada sebagai **cadangan default** untuk
semua pengguna sekaligus; isian di halaman selalu menang. Biasanya tidak perlu disentuh.

## 3. Verifikasi

Health check (tanpa Origin, bisa lewat curl):

```bash
curl -s https://ca-ai-image-proxy.namaanda.workers.dev/health
```

Harus membalas JSON `{"ok": true, ...}` berikut daftar rute dan origin yang diizinkan.

Uji preflight dari origin situs:

```bash
curl -i -X OPTIONS https://ca-ai-image-proxy.namaanda.workers.dev/nvidia/models \
  -H "Origin: https://khairulazra469-hash.github.io" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization"
```

Harus `204` dengan `access-control-allow-origin: https://khairulazra469-hash.github.io`.

Uji teruskan token (token palsu, harus dapat status dari provider, bukan CORS):

```bash
curl -i https://ca-ai-image-proxy.namaanda.workers.dev/nvidia/models \
  -H "Origin: https://khairulazra469-hash.github.io" \
  -H "Authorization: Bearer DUMMY"
```

Harus muncul status dari NVIDIA (401), **bukan** error CORS. Untuk Cloudflare:

```bash
curl -i "https://ca-ai-image-proxy.namaanda.workers.dev/cf/accounts/DUMMY/ai/models/search?per_page=1" \
  -H "Origin: https://khairulazra469-hash.github.io" \
  -H "Authorization: Bearer DUMMY"
```

Terakhir, uji dari aplikasi: buka halaman `#ai`, pilih mode **AI Text + Image Generate**,
set **Provider gambar = Cloudflare Workers AI** (atau NVIDIA NIM), isi token asli, lalu klik
**Periksa Kesiapan Image**. Di tab Network, request harus menuju domain `*.workers.dev` dan
membalas status HTTP dari provider — bukan `net::ERR_FAILED`.

## Uji lokal dengan `wrangler dev` (tanpa deploy, tanpa akun)

```bash
cd proxy/ai-image-proxy
npm install
npx wrangler dev --port 8787
```

Lalu panggil dengan **token palsu**. Yang benar adalah status dari provider, bukan error CORS.
Hasil uji 2026-12-08 (workerd 1.20261203.1):

| Permintaan | Status | Bukti |
| --- | --- | --- |
| `GET /health` | 200 | JSON `ok: true` |
| `OPTIONS /cf/...` | 204 | `access-control-allow-origin: https://khairulazra469-hash.github.io` |
| `GET /cf/accounts/DUMMY/ai/models/search` | 404 | JSON Cloudflare `code 7003` (akun tidak ada) |
| `GET /nvidia/models` | 200 | daftar model asli NVIDIA |
| `POST /nvidia/genai/...` | 401 | `Invalid JWT serialization` dari NVIDIA |
| Origin asing | 403 | `origin_not_allowed` |
| Path asing | 404 | `route_not_found` |

## Uji otomatis (tanpa deploy)

Dua skrip Node memakai `fetch` tiruan, jadi tidak mengirim data ke provider mana pun:

```bash
node test-worker.mjs     # routing, CORS, token/body diteruskan, 404/405/502
node test-provider.mjs   # URL proxy (konstanta & setelan) + pemetaan Gemini 400
```

## Keamanan

- `ALLOWED_ORIGINS` di `wrangler.toml` membatasi origin yang boleh memakai proxy.
  Origin lain dibalas `403 origin_not_allowed`.
- Hanya `GET` dan `POST` yang diteruskan; metode lain `405`.
- Hanya tiga prefix rute di atas yang diteruskan; path lain `404`.
- Body dibatasi 1 MiB (prompt teks, bukan upload).
- Daftar origin bukan pengaman rahasia: `curl` tetap bisa memanggil proxy ini. Yang
  melindungi kuota Anda adalah token milik masing-masing pengguna, yang tidak pernah
  disimpan di Worker.

## Struktur

```
proxy/ai-image-proxy/
├── src/index.js     # Worker: routing, CORS, teruskan request
├── wrangler.toml    # nama, entry, compatibility_date, ALLOWED_ORIGINS
└── package.json     # skrip dev/deploy
```
