/* Lapisan akses Supabase untuk galeri desain.
   Hanya memakai key publishable (anon) yang memang aman di browser.
   Hak tulis dijaga oleh RLS di server, bukan oleh JavaScript ini.
   Skema tabel/bucket ada di ../sql/migrasi-desain.sql. */
window.DashSupabase = (function () {
  var URL_BASE = "https://lrlzlxjatmancthyxmyw.supabase.co";
  var ANON_KEY = "sb_publishable_ktKnrxUqP9ySyfW1XZ3QnA_wQJ5gLwN";
  var SESSION_KEY = "dashboard_admin_session";
  var TABEL = "desain";
  var BUCKET = "desain";

  /* ---------- Sesi admin ---------- */

  function bacaSesi() {
    try {
      var mentah = sessionStorage.getItem(SESSION_KEY);
      if (!mentah) return null;
      var sesi = JSON.parse(mentah);
      return sesi && sesi.access_token ? sesi : null;
    } catch (_) {
      return null;
    }
  }

  function simpanSesi(sesi) {
    try {
      if (!sesi) sessionStorage.removeItem(SESSION_KEY);
      else sessionStorage.setItem(SESSION_KEY, JSON.stringify(sesi));
    } catch (_) {}
  }

  function bentukSesi(data, email) {
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token || "",
      expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      email: (data.user && data.user.email) || email || ""
    };
  }

  function pesanGalat(status, data) {
    var kode = data && (data.code || data.error_code || "");
    var pesan = data && (data.message || data.msg || data.error_description || data.error);
    if (status === 401) return "Sesi admin berakhir. Silakan login ulang.";
    var pesanStr = String((data && (data.message || data.msg || data.error_description || data.error)) || "");
    if (/exp claim timestamp check failed/i.test(pesanStr)) {
      return "Token kedaluwarsa atau jam perangkat tidak sinkron. Login ulang dan sinkronkan waktu sistem.";
    }
    if (status === 403) return "Ditolak server: akun ini tidak punya izin menulis (cek policy RLS).";
    if (kode === "PGRST205" || status === 404) {
      return "Tabel/bucket galeri belum ada di Supabase. Jalankan migrasi dashboard/sql/migrasi-desain.sql lebih dulu.";
    }
    if (status === 409) return "Berkas dengan nama sama sudah ada. Coba unggah lagi.";
    if (status === 413) return "Ukuran berkas melebihi batas bucket (5 MB).";
    return pesan || "Permintaan ke Supabase gagal (HTTP " + status + ").";
  }

  async function panggil(path, opsi) {
    opsi = opsi || {};
    var headers = Object.assign({ apikey: ANON_KEY }, opsi.headers || {});
    var body = opsi.body;
    if (opsi.token) headers.Authorization = "Bearer " + opsi.token;
    if (body && typeof body === "object" && !(body instanceof Blob) && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    var res = await fetch(URL_BASE + path, { method: opsi.method || "GET", headers: headers, body: body });
    var teks = await res.text();
    var data = null;
    if (teks) {
      try {
        data = JSON.parse(teks);
      } catch (_) {
        data = teks;
      }
    }
    if (!res.ok) {
      var galat = new Error(pesanGalat(res.status, data));
      galat.status = res.status;
      galat.data = data;
      throw galat;
    }
    return data;
  }

  async function login(email, password) {
    var data = await panggil("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: { email: email, password: password }
    });
    if (!data || !data.access_token) throw new Error("Login gagal: token tidak diterima.");
    var sesi = bentukSesi(data, email);
    simpanSesi(sesi);
    return sesi;
  }

  async function segarkan(sesi) {
    if (!sesi || !sesi.refresh_token) throw new Error("Sesi tidak bisa diperpanjang.");
    var data = await panggil("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: { refresh_token: sesi.refresh_token }
    });
    return bentukSesi(data, sesi.email);
  }

  /* Paksa perbarui access token sebelum operasi tulis, agar token kedaluwarsa
     tidak menyebabkan "exp claim timestamp check failed". */
  async function segarkanPaksa() {
    var sesi = bacaSesi();
    if (!sesi || !sesi.refresh_token) return null;
    try {
      var baru = await segarkan(sesi);
      simpanSesi(baru);
      return baru;
    } catch (_) {
      simpanSesi(null);
      return null;
    }
  }

  /* Sesi yang masih berlaku; diperpanjang otomatis bila hampir kedaluwarsa. */
  async function sesiAktif() {
    var sesi = bacaSesi();
    if (!sesi) return null;
    if (sesi.expires_at - 60000 > Date.now()) return sesi;
    try {
      var baru = await segarkan(sesi);
      simpanSesi(baru);
      return baru;
    } catch (_) {
      simpanSesi(null);
      return null;
    }
  }

  async function keluar() {
    var sesi = bacaSesi();
    simpanSesi(null);
    if (sesi && sesi.access_token) {
      fetch(URL_BASE + "/auth/v1/logout", {
        method: "POST",
        headers: { apikey: ANON_KEY, Authorization: "Bearer " + sesi.access_token }
      }).catch(function () {});
    }
  }

  /* ---------- Data desain ---------- */

  async function daftarDesain() {
    return panggil(
      "/rest/v1/" + TABEL + "?select=*&order=created_at.desc",
      { headers: { Accept: "application/json" } }
    );
  }

  async function jumlahDesain() {
    var data = await panggil("/rest/v1/" + TABEL + "?select=id", {
      headers: { Accept: "application/json", Range: "0-999" }
    });
    return Array.isArray(data) ? data.length : 0;
  }

  async function tambahDesain(baris, token) {
    var data = await panggil("/rest/v1/" + TABEL, {
      method: "POST",
      token: token,
      headers: { Prefer: "return=representation" },
      body: baris
    });
    return Array.isArray(data) ? data[0] : data;
  }

  async function ubahDesain(id, ubahan, token) {
    var data = await panggil("/rest/v1/" + TABEL + "?id=eq." + encodeURIComponent(id), {
      method: "PATCH",
      token: token,
      headers: { Prefer: "return=representation" },
      body: ubahan
    });
    return Array.isArray(data) ? data[0] : data;
  }

  async function hapusDesain(id, token) {
    await panggil("/rest/v1/" + TABEL + "?id=eq." + encodeURIComponent(id), {
      method: "DELETE",
      token: token,
      headers: { Prefer: "return=minimal" }
    });
  }

  /* ---------- Storage gambar ---------- */

  function normalisasiPath(path) {
    var p = String(path || "");
    if (p.indexOf(BUCKET + "/") === 0) p = p.slice(BUCKET.length + 1);
    return p;
  }

  function urlPublik(path) {
    var p = normalisasiPath(path);
    if (!p) return "";
    return URL_BASE + "/storage/v1/object/public/" + BUCKET + "/" + p.split("/").map(encodeURIComponent).join("/");
  }

  async function unggahGambar(blob, token, namaFile) {
    var data = await panggil("/storage/v1/object/" + BUCKET + "/" + encodeURIComponent(namaFile), {
      method: "POST",
      token: token,
      headers: { "Content-Type": blob.type || "application/octet-stream", "x-upsert": "false" },
      body: blob
    });
    var key = (data && (data.Key || data.path || data.fullPath)) || namaFile;
    return normalisasiPath(key);
  }

  async function hapusGambar(path, token) {
    var p = normalisasiPath(path);
    if (!p) return;
    await panggil("/storage/v1/object/" + BUCKET + "/" + p.split("/").map(encodeURIComponent).join("/"), {
      method: "DELETE",
      token: token
    });
  }

  return {
    urlPublik: urlPublik,
    login: login,
    keluar: keluar,
    sesiAktif: sesiAktif,
    segarkanPaksa: segarkanPaksa,
    daftarDesain: daftarDesain,
    jumlahDesain: jumlahDesain,
    tambahDesain: tambahDesain,
    ubahDesain: ubahDesain,
    hapusDesain: hapusDesain,
    unggahGambar: unggahGambar,
    hapusGambar: hapusGambar
  };
})();
