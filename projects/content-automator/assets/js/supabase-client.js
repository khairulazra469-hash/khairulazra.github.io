(function () {
  // Fase C — akun database Supabase (opsional).
  // Halaman publik ini statis (GitHub Pages), jadi modul ini berbicara langsung
  // ke Supabase Auth + PostgREST dari browser memakai anon key publik dari
  // config.js. Anon key aman terekspos di frontend karena Row Level Security
  // (lihat supabase/schema.sql) membatasi setiap baris hanya untuk pemiliknya.
  // API key provider AI (BYOK) TIDAK PERNAH ikut modul ini dan tidak pernah
  // disinkronkan — ia tetap hanya di localStorage perangkat pengguna.
  const cfg = window.ContentAutomatorConfig || {};
  const SESSION_KEY = cfg.STORAGE_SUPABASE_SESSION_KEY || "ca_supabase_session_v1";

  function isConfigured() {
    return !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  }

  function baseUrl() {
    return String(cfg.SUPABASE_URL || "").replace(/\/+$/, "");
  }

  function el(id) {
    try {
      return document.getElementById(id);
    } catch (_) {
      return null;
    }
  }

  function nilai(id) {
    const node = el(id);
    return node ? String(node.value || "").trim() : "";
  }

  function toast(msg) {
    if (window.showAppToast) window.showAppToast(msg);
  }

  function makeError(message) {
    const err = new Error(message);
    err.userMessage = message;
    return err;
  }

  function friendlyMessage(err, fallback) {
    if (err && err.userMessage) return err.userMessage;
    if (err && err.message && err.message.indexOf("Failed to fetch") === -1) return err.message;
    return fallback || "Tidak dapat menghubungi server akun. Periksa koneksi internet Anda.";
  }

  // --- Sesi -----------------------------------------------------------------
  let session = loadSession();

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.access_token && parsed.user && parsed.user.id) return parsed;
    } catch (_) {}
    return null;
  }

  function saveSession() {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  function setSessionFromAuth(resp) {
    if (!resp || !resp.access_token) return null;
    session = {
      access_token: resp.access_token,
      refresh_token: resp.refresh_token || "",
      expires_at_ms: resp.expires_in ? Date.now() + Number(resp.expires_in) * 1000 : 0,
      user: resp.user
        ? { id: resp.user.id, email: resp.user.email || "" }
        : session && session.user
          ? session.user
          : null
    };
    saveSession();
    updateUI();
    notifyChange();
    return session;
  }

  function clearSession() {
    session = null;
    saveSession();
    updateUI();
    notifyChange();
  }

  function notifyChange() {
    try {
      if (typeof CustomEvent !== "undefined" && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent("content-account-changed", { detail: { signedIn: isSignedIn() } }));
      }
    } catch (_) {}
  }

  function getUser() {
    return session && session.user ? session.user : null;
  }

  function isSignedIn() {
    return !!getUser();
  }

  // --- HTTP -----------------------------------------------------------------
  async function request(path, options) {
    const opts = options || {};
    const headers = {
      apikey: cfg.SUPABASE_ANON_KEY || "",
      "Content-Type": "application/json"
    };
    if (opts.auth && session && session.access_token) {
      headers.Authorization = "Bearer " + session.access_token;
    }
    if (opts.prefer) headers.Prefer = opts.prefer;
    let resp;
    try {
      resp = await fetch(baseUrl() + path, {
        method: opts.method || "GET",
        headers,
        body: opts.body != null ? JSON.stringify(opts.body) : undefined
      });
    } catch (_) {
      throw makeError("Tidak dapat menghubungi server akun. Periksa koneksi internet Anda, lalu coba lagi.");
    }
    let data = null;
    try {
      const text = await resp.text();
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = null;
    }
    if (!resp.ok) {
      const msg = (data && (data.msg || data.message || data.error_description || data.error)) || "";
      if (resp.status === 400 && /Invalid login credentials/i.test(String(msg))) {
        throw makeError("Email atau kata sandi salah. Periksa kembali, atau buat akun baru bila belum punya.");
      }
      if (resp.status === 400 && /already registered/i.test(String(msg))) {
        throw makeError("Email ini sudah terdaftar. Gunakan tombol Masuk.");
      }
      if (resp.status === 401) {
        throw makeError("Sesi akun kedaluwarsa. Silakan masuk lagi.");
      }
      if (resp.status === 404 && (/PGRST205/.test(String(msg)) || /Could not find the table/i.test(String(msg)))) {
        throw makeError("Tabel database Content Automator belum dibuat di proyek Supabase ini. Jalankan supabase/schema.sql di SQL Editor proyeknya terlebih dahulu.");
      }
      throw makeError(msg ? "Server akun menolak permintaan: " + String(msg).slice(0, 160) : "Server akun mengembalikan kesalahan " + resp.status + ".");
    }
    return data;
  }

  async function refreshSessionIfNeeded() {
    if (!session) return null;
    const hampirKedaluwarsa = session.expires_at_ms && session.expires_at_ms - Date.now() < 60000;
    if (!hampirKedaluwarsa || !session.refresh_token) return session;
    try {
      const resp = await request("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: { refresh_token: session.refresh_token }
      });
      setSessionFromAuth(resp);
    } catch (_) {
      // Token lama tetap dipakai apa adanya; kegagalan refresh akan terlihat
      // sebagai error 401 yang jelas pada panggilan berikutnya.
    }
    return session;
  }

  function requireReady() {
    if (!isConfigured()) {
      throw makeError("Akun cloud belum dikonfigurasi pemilik situs (SUPABASE_URL / anon key masih kosong). Data Anda tetap tersimpan lokal di perangkat ini.");
    }
    if (!isSignedIn()) {
      throw makeError("Masuk dulu untuk memakai penyimpanan akun. Tanpa masuk, semua fitur tetap berjalan dengan data lokal.");
    }
  }

  async function db(path, method, body, prefer) {
    requireReady();
    await refreshSessionIfNeeded();
    return request("/rest/v1/" + path, { method: method || "GET", body, auth: true, prefer });
  }

  // --- Auth -----------------------------------------------------------------
  async function signIn(email, password) {
    if (!isConfigured()) throw makeError("Akun cloud belum dikonfigurasi pemilik situs.");
    const resp = await request("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: { email, password }
    });
    setSessionFromAuth(resp);
    return getUser();
  }

  async function signUp(email, password) {
    if (!isConfigured()) throw makeError("Akun cloud belum dikonfigurasi pemilik situs.");
    const redirect = window.location.href.split("#")[0] + "#akun";
    const resp = await request("/auth/v1/signup", {
      method: "POST",
      body: { email, password, data: {}, gotrue_meta_security: {}, options: { emailRedirectTo: redirect } }
    });
    if (resp && resp.access_token) {
      setSessionFromAuth(resp);
      return { user: getUser(), needsConfirm: false };
    }
    return { user: null, needsConfirm: true };
  }

  async function signOut() {
    try {
      if (session && isConfigured()) {
        await request("/auth/v1/logout", { method: "POST", auth: true, body: {} });
      }
    } catch (_) {
      // Keluar lokal tetap dilakukan walau server tidak menjawab.
    }
    clearSession();
  }

  // --- Sinkronisasi data ------------------------------------------------------
  function scheduleToRow(item, userId) {
    return {
      user_id: userId,
      schedule_id: String(item.id || ""),
      tanggal: item.tanggal || null,
      platform: item.platform || "",
      produk: item.produk || "",
      harga: item.harga || "",
      brand: item.brand || "",
      pic: item.pic || "",
      caption: item.caption || "",
      status: item.status || "scheduled",
      metadata: {
        kategori: item.kategori || "",
        varianLayout: item.varianLayout || "",
        varianPalet: item.varianPalet || "",
        sumberCaption: item.sumberCaption || "",
        sumberPoster: item.sumberPoster || "",
        providerAi: item.providerAi || "",
        modelTeks: item.modelTeks || "",
        providerGambar: item.providerGambar || "",
        modelGambar: item.modelGambar || "",
        aiMood: item.aiMood || "",
        aiRationale: item.aiRationale || ""
      }
    };
  }

  function rowToSchedule(row) {
    const meta = row && row.metadata && typeof row.metadata === "object" ? row.metadata : {};
    return Object.assign({}, meta, {
      id: row.schedule_id,
      tanggal: row.tanggal || "",
      platform: row.platform || "",
      produk: row.produk || "",
      harga: row.harga || "",
      brand: row.brand || "",
      pic: row.pic || "",
      caption: row.caption || "",
      status: row.status || "scheduled"
    });
  }

  async function saveBrandKit(data) {
    requireReady();
    const rows = await db("brand_kits", "POST", {
      user_id: getUser().id,
      name: data.brand || data.kategori || "Brand Kit",
      data
    });
    return rows && rows[0] ? rows[0] : null;
  }

  async function loadLatestBrandKit() {
    requireReady();
    const rows = await db("brand_kits?user_id=eq." + encodeURIComponent(getUser().id) + "&order=created_at.desc&limit=1", "GET");
    return rows && rows[0] ? rows[0] : null;
  }

  async function syncSchedules(list) {
    requireReady();
    const uid = getUser().id;
    const rows = (list || []).filter((s) => s && s.id).map((s) => scheduleToRow(s, uid));
    if (!rows.length) return [];
    return db("schedules?on_conflict=user_id,schedule_id", "POST", rows, "resolution=merge-duplicates,return=representation");
  }

  async function loadSchedulesCloud() {
    requireReady();
    const rows = await db("schedules?user_id=eq." + encodeURIComponent(getUser().id) + "&order=tanggal.asc", "GET");
    return (rows || []).filter((r) => r && r.schedule_id).map(rowToSchedule);
  }

  async function saveProject(project) {
    requireReady();
    const rows = await db("projects", "POST", {
      user_id: getUser().id,
      title: project.produk || "Proyek tanpa judul",
      data: project
    });
    return rows && rows[0] ? rows[0] : null;
  }

  // --- UI ---------------------------------------------------------------------
  function setDisabled(id, disabled) {
    const node = el(id);
    if (node) node.disabled = !!disabled;
  }

  function updateUI() {
    const conf = isConfigured();
    const usr = getUser();
    const statusEl = el("akunStatusText");
    if (statusEl) {
      statusEl.textContent = !conf
        ? "Akun cloud belum dikonfigurasi pemilik situs. Semua data trial tetap tersimpan lokal di perangkat ini; fitur akun akan aktif setelah SUPABASE_URL dan anon key diisi di config.js."
        : usr
          ? "Masuk sebagai " + (usr.email || usr.id) + ". Brand Kit, jadwal, dan proyek hasil generate dapat disimpan ke akun ini. Kunci API AI tidak pernah ikut disinkronkan."
          : "Belum masuk. Login bersifat opsional — tanpa akun, seluruh fitur tetap berjalan dengan data lokal di perangkat ini.";
    }
    const sidebarEl = el("sidebarAkunStatus");
    if (sidebarEl) {
      sidebarEl.textContent = !conf ? "Akun cloud belum aktif" : usr ? usr.email || "Masuk" : "Belum masuk";
    }
    setDisabled("inpAkunEmail", !conf);
    setDisabled("inpAkunPassword", !conf);
    setDisabled("btnMasukAkun", !conf);
    setDisabled("btnDaftarAkun", !conf);
    const cloudReady = conf && !!usr;
    setDisabled("btnSimpanBrandCloud", !cloudReady);
    setDisabled("btnMuatBrandCloud", !cloudReady);
    setDisabled("btnSyncJadwalCloud", !cloudReady);
    setDisabled("btnMuatJadwalCloud", !cloudReady);
    const keluarBtn = el("btnKeluarAkun");
    if (keluarBtn) keluarBtn.style.display = usr ? "" : "none";
  }

  async function withBusy(id, busyText, fn) {
    const btn = el(id);
    let teksLama = "";
    if (btn) {
      teksLama = btn.textContent;
      btn.disabled = true;
      btn.textContent = busyText;
    }
    try {
      return await fn();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = teksLama || btn.textContent;
      }
      updateUI();
    }
  }

  window.masukAkun = async function (event) {
    if (event) event.preventDefault();
    const email = nilai("inpAkunEmail");
    const password = nilai("inpAkunPassword");
    if (!email || !password) {
      toast("Isi email dan kata sandi terlebih dahulu.");
      return;
    }
    try {
      await withBusy("btnMasukAkun", "Masuk…", () => signIn(email, password));
      toast("Berhasil masuk sebagai " + email + ".");
    } catch (err) {
      toast(friendlyMessage(err, "Gagal masuk."));
    }
  };

  window.daftarAkun = async function (event) {
    if (event) event.preventDefault();
    const email = nilai("inpAkunEmail");
    const password = nilai("inpAkunPassword");
    if (!email || !password) {
      toast("Isi email dan kata sandi untuk membuat akun.");
      return;
    }
    if (password.length < 6) {
      toast("Kata sandi minimal 6 karakter.");
      return;
    }
    try {
      const hasil = await withBusy("btnDaftarAkun", "Mendaftar…", () => signUp(email, password));
      toast(hasil && hasil.needsConfirm
        ? "Akun dibuat. Bila konfirmasi email aktif, buka tautan di email Anda lalu masuk."
        : "Akun berhasil dibuat dan Anda sudah masuk.");
    } catch (err) {
      toast(friendlyMessage(err, "Gagal membuat akun."));
    }
  };

  window.keluarAkun = async function () {
    await signOut();
    toast("Anda sudah keluar. Data lokal tetap ada di perangkat ini.");
  };

  function bacaBrandDariForm() {
    const pakaiWarna = el("inpPakaiWarnaBrand");
    return {
      brand: nilai("inpBrand"),
      kota: nilai("inpKota"),
      kategori: nilai("inpKategori"),
      cta: nilai("inpCta"),
      kontak: nilai("inpKontak"),
      warnaUtama: nilai("inpWarnaUtama") || "#7f1d1d",
      warnaAksen: nilai("inpWarnaAksen") || "#f87171",
      useBrandColors: !!(pakaiWarna && pakaiWarna.checked),
      contohGaya: nilai("inpContohGaya"),
      larangan: nilai("inpLarangan")
    };
  }

  function terapkanBrandKit(data) {
    if (!data) return;
    const set = (id, v) => {
      const node = el(id);
      if (node && v != null) node.value = v;
    };
    set("inpBrand", data.brand);
    set("inpKota", data.kota);
    set("inpKategori", data.kategori);
    set("inpCta", data.cta);
    set("inpKontak", data.kontak);
    set("inpWarnaUtama", data.warnaUtama);
    set("inpWarnaAksen", data.warnaAksen);
    set("inpContohGaya", data.contohGaya);
    set("inpLarangan", data.larangan);
    const pakaiWarna = el("inpPakaiWarnaBrand");
    if (pakaiWarna) pakaiWarna.checked = !!data.useBrandColors;
    if (window.perbaruiPratinjauBrand) window.perbaruiPratinjauBrand();
    if (window.renderVarianDariForm) window.renderVarianDariForm();
  }

  window.simpanBrandKitCloud = async function () {
    try {
      await withBusy("btnSimpanBrandCloud", "Menyimpan…", () => saveBrandKit(bacaBrandDariForm()));
      toast("Brand Kit tersimpan ke akun Anda.");
    } catch (err) {
      toast(friendlyMessage(err, "Gagal menyimpan Brand Kit."));
    }
  };

  window.muatBrandKitCloud = async function () {
    try {
      const row = await withBusy("btnMuatBrandCloud", "Memuat…", () => loadLatestBrandKit());
      if (!row || !row.data) {
        toast("Belum ada Brand Kit tersimpan di akun ini.");
        return;
      }
      terapkanBrandKit(row.data);
      toast("Brand Kit terakhir dari akun dimuat ke formulir.");
    } catch (err) {
      toast(friendlyMessage(err, "Gagal memuat Brand Kit."));
    }
  };

  window.sinkronkanJadwalCloud = async function () {
    try {
      const list = window.ContentScheduler ? window.ContentScheduler.getSchedules() : [];
      const hasil = await withBusy("btnSyncJadwalCloud", "Menyinkronkan…", () => syncSchedules(list));
      toast("Jadwal tersinkron ke akun: " + (hasil ? hasil.length : 0) + " item.");
    } catch (err) {
      toast(friendlyMessage(err, "Gagal menyinkronkan jadwal."));
    }
  };

  window.muatJadwalCloud = async function () {
    try {
      const list = await withBusy("btnMuatJadwalCloud", "Memuat…", () => loadSchedulesCloud());
      if (!list.length) {
        toast("Belum ada jadwal tersimpan di akun ini.");
        return;
      }
      const yakin = window.confirm("Ganti jadwal lokal di perangkat ini dengan " + list.length + " jadwal dari akun Anda?");
      if (!yakin) return;
      if (window.ContentScheduler && window.ContentScheduler.replaceSchedules) {
        window.ContentScheduler.replaceSchedules(list);
      }
      toast("Jadwal dari akun dimuat: " + list.length + " item.");
    } catch (err) {
      toast(friendlyMessage(err, "Gagal memuat jadwal."));
    }
  };

  window.ContentAccount = {
    isConfigured,
    isSignedIn,
    getUser,
    signIn,
    signUp,
    signOut,
    saveBrandKit,
    loadLatestBrandKit,
    syncSchedules,
    loadSchedulesCloud,
    saveProject,
    updateUI
  };

  updateUI();
  if (isConfigured() && session) {
    refreshSessionIfNeeded().catch(() => {});
  }
})();
