/* Galeri desain — data dari Supabase; tambah/hapus karya khusus pemilik */
(function () {
  "use strict";

  var KATEGORI = ["Poster", "Logo", "Banner/Feed", "Ilustrasi", "Kemasan", "Lainnya"];
  var TOOLS = ["Canva", "Adobe Photoshop", "CorelDRAW", "Figma", "Affinity"];
  var MAKS_BERKAS = 5 * 1024 * 1024;
  var TIPE_BERKAS = ["image/jpeg", "image/png", "image/webp"];

  var state = { karya: [], kategori: "semua", cari: "", sesi: null };
  var lightboxKarya = null;
  var lightboxIndex = 0;

  var el = {
    grid: document.getElementById("grid"),
    kosong: document.getElementById("kosong"),
    kosongJudul: document.getElementById("kosongJudul"),
    kosongTeks: document.getElementById("kosongTeks"),
    chips: document.getElementById("chips"),
    cari: document.getElementById("cari"),
    jumlah: document.getElementById("jumlah"),
    btnTambah: document.getElementById("btnTambah"),
    modalLogin: document.getElementById("modalLogin"),
    formLogin: document.getElementById("formLogin"),
    loginEmail: document.getElementById("loginEmail"),
    loginPassword: document.getElementById("loginPassword"),
    loginGalat: document.getElementById("loginGalat"),
    btnLoginSubmit: document.getElementById("btnLoginSubmit"),
    modalUpload: document.getElementById("modalUpload"),
    formUpload: document.getElementById("formUpload"),
    emailAdmin: document.getElementById("emailAdmin"),
    btnKeluar: document.getElementById("btnKeluar"),
    inputFile: document.getElementById("inputFile"),
    judul: document.getElementById("judul"),
    deskripsi: document.getElementById("deskripsi"),
    kategoriInput: document.getElementById("kategoriInput"),
    tanggal: document.getElementById("tanggal"),
    toolsWrap: document.getElementById("toolsWrap"),
    btnSimpan: document.getElementById("btnSimpan"),
    formGalat: document.getElementById("formGalat"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCap: document.getElementById("lightboxCap"),
    lbPrev: document.getElementById("lbPrev"),
    lbNext: document.getElementById("lbNext"),
    lbCounter: document.getElementById("lbCounter"),
    toast: document.getElementById("toast")
  };

  /* ---------- Utilitas ---------- */

  var toastTimer = null;

  function toast(pesan) {
    if (!el.toast) return;
    el.toast.textContent = pesan;
    el.toast.classList.add("tampil");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("tampil"); }, 3200);
  }

  function bukaModal(m) {
    if (!m) return;
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-aktif");
  }

  function tutupModal(m) {
    if (!m) return;
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal.open")) document.body.classList.remove("modal-aktif");
  }

  function tanggalIndo(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("id-ID", { month: "short", year: "numeric" });
    } catch (_) {
      return iso;
    }
  }

  function slug(teks) {
    var s = String(teks || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return s.slice(0, 48) || "karya";
  }

  function namaBerkas(berkas) {
    var ext = berkas.type === "image/png" ? "png" : berkas.type === "image/webp" ? "webp" : "jpg";
    return slug(el.judul.value) + "-" + Date.now() + "." + ext;
  }

  function gambarKarya(k) {
    if (Array.isArray(k.image_paths) && k.image_paths.length) return k.image_paths;
    if (k.image_path) return [k.image_path];
    return [];
  }

  /* ---------- Daftar karya ---------- */

  function buatChips() {
    var semua = ["semua"].concat(
      state.karya
        .map(function (k) { return k.kategori; })
        .filter(function (k, i, arr) { return k && arr.indexOf(k) === i; })
    );

    el.chips.innerHTML = "";
    semua.forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (state.kategori === k ? " active" : "");
      b.dataset.kategori = k;
      b.textContent = k === "semua" ? "Semua" : k;
      el.chips.appendChild(b);
    });
  }

  function cocok(k) {
    if (state.kategori !== "semua" && k.kategori !== state.kategori) return false;
    if (!state.cari) return true;
    var q = state.cari.toLowerCase();
    return [k.judul, k.deskripsi, k.kategori, (k.tools || []).join(" ")]
      .join(" ").toLowerCase().indexOf(q) !== -1;
  }

  function tampilkanGambarLightbox() {
    if (!lightboxKarya) return;
    var imgs = gambarKarya(lightboxKarya);
    if (lightboxIndex < 0) lightboxIndex = 0;
    if (lightboxIndex >= imgs.length) lightboxIndex = imgs.length - 1;
    if (lightboxIndex < 0) lightboxIndex = 0;
    el.lightboxImg.src = imgs.length ? DashSupabase.urlPublik(imgs[lightboxIndex]) : "";
    el.lightboxImg.alt = lightboxKarya.judul || "Karya desain";
    el.lightboxCap.textContent = [lightboxKarya.judul, tanggalIndo(lightboxKarya.created_at)].filter(Boolean).join(" · ");
    if (imgs.length > 1) {
      el.lbCounter.hidden = false;
      el.lbCounter.textContent = (lightboxIndex + 1) + " / " + imgs.length;
      el.lbPrev.hidden = false;
      el.lbNext.hidden = false;
    } else {
      el.lbCounter.hidden = true;
      el.lbPrev.hidden = true;
      el.lbNext.hidden = true;
    }
  }

  function bukaLightbox(k, idx) {
    var imgs = gambarKarya(k);
    if (!imgs.length) return;
    lightboxKarya = k;
    lightboxIndex = (typeof idx === "number") ? idx : 0;
    tampilkanGambarLightbox();
    el.lightbox.classList.add("open");
    el.lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-aktif");
  }

  function lightboxBerikutnya(delta) {
    if (!lightboxKarya) return;
    var imgs = gambarKarya(lightboxKarya);
    if (imgs.length < 2) return;
    lightboxIndex = (lightboxIndex + delta + imgs.length) % imgs.length;
    tampilkanGambarLightbox();
  }

  function tutupLightbox() {
    el.lightbox.classList.remove("open");
    el.lightbox.setAttribute("aria-hidden", "true");
    lightboxKarya = null;
    if (!document.querySelector(".modal.open")) document.body.classList.remove("modal-aktif");
  }

  function kartu(k) {
    var article = document.createElement("article");
    article.className = "karya";

    var media = document.createElement("div");
    media.className = "karya-media";

    var imgsKarya = gambarKarya(k);
    if (imgsKarya.length) {
      var img = document.createElement("img");
      img.src = DashSupabase.urlPublik(imgsKarya[0]);
      img.alt = k.judul || "Karya desain";
      img.loading = "lazy";
      media.appendChild(img);
      if (imgsKarya.length > 1) {
        var badge = document.createElement("span");
        badge.className = "karya-jumlah";
        badge.textContent = imgsKarya.length + " gambar";
        media.appendChild(badge);
      }
      media.addEventListener("click", function () { bukaLightbox(k, 0); });
    } else {
      var ph = document.createElement("span");
      ph.className = "kosong-media";
      ph.textContent = "Gambar menyusul";
      media.appendChild(ph);
    }

    if (k.kategori) {
      var label = document.createElement("span");
      label.className = "karya-label";
      label.textContent = k.kategori;
      media.appendChild(label);
    }
    article.appendChild(media);

    var isi = document.createElement("div");
    isi.className = "karya-isi";

    var judul = document.createElement("h2");
    judul.textContent = k.judul || "Tanpa judul";
    isi.appendChild(judul);

    if (k.deskripsi) {
      var desk = document.createElement("p");
      desk.textContent = k.deskripsi;
      isi.appendChild(desk);
    }

    var kaki = document.createElement("div");
    kaki.className = "karya-foot";

    var tools = document.createElement("div");
    tools.className = "karya-tools";
    (k.tools || []).forEach(function (t) {
      var s = document.createElement("span");
      s.className = "tool";
      s.textContent = t;
      tools.appendChild(s);
    });
    kaki.appendChild(tools);

    var waktu = document.createElement("span");
    waktu.className = "tanggal";
    waktu.textContent = tanggalIndo(k.created_at);
    kaki.appendChild(waktu);

    isi.appendChild(kaki);
    article.appendChild(isi);

    if (state.sesi) {
      var hapus = document.createElement("button");
      hapus.type = "button";
      hapus.className = "karya-hapus";
      hapus.setAttribute("aria-label", "Hapus " + (k.judul || "karya"));
      hapus.title = "Hapus karya";
      hapus.textContent = "\u00d7";
      hapus.addEventListener("click", function (ev) {
        ev.stopPropagation();
        hapusKarya(k);
      });
      article.appendChild(hapus);
    }

    return article;
  }

  function render() {
    var tampil = state.karya.filter(cocok);
    el.grid.innerHTML = "";
    tampil.forEach(function (k) { el.grid.appendChild(kartu(k)); });
    el.grid.hidden = tampil.length === 0;
    el.kosong.hidden = tampil.length !== 0;

    if (tampil.length === 0) {
      if (state.karya.length) {
        el.kosongJudul.textContent = "Tidak ada karya yang cocok";
        el.kosongTeks.textContent = "Coba kata kunci atau kategori lain.";
      } else {
        el.kosongJudul.textContent = "Belum ada karya yang ditampilkan";
        el.kosongTeks.textContent =
          "Galeri ini diisi bertahap. Karya yang sudah siap akan muncul di sini lengkap dengan deskripsi dan alat yang dipakai.";
      }
    }
  }

  async function muat() {
    try {
      var data = await DashSupabase.daftarDesain();
      state.karya = Array.isArray(data) ? data.map(function (k) {
        if (!Array.isArray(k.image_paths) || !k.image_paths.length) {
          k.image_paths = k.image_path ? [k.image_path] : [];
        }
        return k;
      }) : [];
    } catch (e) {
      state.karya = [];
      el.grid.hidden = true;
      el.kosong.hidden = false;
      el.kosongJudul.textContent = "Galeri belum bisa dimuat";
      el.kosongTeks.textContent = e.message || "Data galeri gagal diambil dari server.";
      el.jumlah.textContent = "Galeri disiapkan";
      el.chips.innerHTML = "";
      return;
    }
    el.jumlah.textContent = state.karya.length ? state.karya.length + " karya" : "Galeri disiapkan";
    buatChips();
    render();
  }

  /* ---------- Sesi admin ---------- */

  function perbaruiSesi() {
    var masuk = !!state.sesi;
    el.btnTambah.classList.toggle("aktif", masuk);
    el.btnTambah.title = masuk ? "Tambah karya" : "Tambah karya (login pemilik)";
    el.emailAdmin.textContent = masuk ? state.sesi.email : "—";
  }

  function bukaTambah() {
    if (state.sesi) {
      el.formGalat.textContent = "";
      bukaModal(el.modalUpload);
      el.judul.focus();
      return;
    }
    el.loginGalat.textContent = "";
    bukaModal(el.modalLogin);
    el.loginEmail.focus();
  }

  /* ---------- Tambah karya ---------- */

  function isiTools() {
    el.toolsWrap.innerHTML = "";
    TOOLS.forEach(function (t) {
      var label = document.createElement("label");
      label.className = "cek";
      var kotak = document.createElement("input");
      kotak.type = "checkbox";
      kotak.name = "tools";
      kotak.value = t;
      label.appendChild(kotak);
      label.appendChild(document.createTextNode(t));
      el.toolsWrap.appendChild(label);
    });
  }

  function isiKategori() {
    el.kategoriInput.innerHTML = "";
    KATEGORI.forEach(function (k) {
      var o = document.createElement("option");
      o.value = k;
      o.textContent = k;
      el.kategoriInput.appendChild(o);
    });
  }

  function kumpulkanTools() {
    var hasil = [];
    el.toolsWrap.querySelectorAll("input[name=tools]").forEach(function (k) {
      if (k.checked) hasil.push(k.value);
    });
    return hasil;
  }

  async function simpanKarya(ev) {
    ev.preventDefault();
    el.formGalat.textContent = "";

    if (!state.sesi) {
      tutupModal(el.modalUpload);
      bukaTambah();
      return;
    }

    var berkasList = Array.prototype.slice.call(el.inputFile.files || []);
    var judul = el.judul.value.trim();
    var deskripsi = el.deskripsi.value.trim();

    if (!berkasList.length) { el.formGalat.textContent = "Pilih minimal satu gambar karya."; return; }
    for (var bi = 0; bi < berkasList.length; bi++) {
      var bk = berkasList[bi];
      if (TIPE_BERKAS.indexOf(bk.type) === -1) { el.formGalat.textContent = "Format harus JPG, PNG, atau WebP."; return; }
      if (bk.size > MAKS_BERKAS) { el.formGalat.textContent = "Ukuran berkas melebihi 5 MB."; return; }
    }
    if (!judul) { el.formGalat.textContent = "Judul karya wajib diisi."; return; }
    if (!deskripsi) { el.formGalat.textContent = "Deskripsi karya wajib diisi."; return; }

    var sesiBaru = await DashSupabase.segarkanPaksa();
    if (sesiBaru) state.sesi = sesiBaru;
    else state.sesi = await DashSupabase.sesiAktif();
    if (!state.sesi) {
      el.formGalat.textContent = "Sesi admin berakhir. Silakan login ulang.";
      return;
    }
    var token = state.sesi.access_token;
    var paths = [];

    el.btnSimpan.disabled = true;
    el.btnSimpan.textContent = "Mengunggah…";

    try {
      for (var ui = 0; ui < berkasList.length; ui++) {
        var berkas = berkasList[ui];
        var ext = berkas.type === "image/png" ? "png" : berkas.type === "image/webp" ? "webp" : "jpg";
        var nama = slug(judul) + "-" + Date.now() + (berkasList.length > 1 ? "-" + (ui + 1) : "") + "." + ext;
        var p = await DashSupabase.unggahGambar(berkas, token, nama);
        paths.push(p);
      }

      var baris = {
        judul: judul,
        deskripsi: deskripsi,
        kategori: el.kategoriInput.value,
        tools: kumpulkanTools(),
        image_paths: paths,
        image_path: paths[0]
      };
      if (el.tanggal.value) {
        baris.created_at = new Date(el.tanggal.value + "T09:00:00+07:00").toISOString();
      }

      await DashSupabase.tambahDesain(baris, token);

      el.formUpload.reset();
      state.kategori = "semua";
      state.cari = "";
      el.cari.value = "";
      tutupModal(el.modalUpload);
      await muat();
      toast("Karya tersimpan (" + paths.length + " gambar).");
    } catch (e) {
      for (var ci = 0; ci < paths.length; ci++) {
        await DashSupabase.hapusGambar(paths[ci], token).catch(function () {});
      }
      el.formGalat.textContent = e.message || "Gagal menyimpan karya.";
    } finally {
      el.btnSimpan.disabled = false;
      el.btnSimpan.textContent = "Simpan karya";
    }
  }

  async function hapusKarya(k) {
    if (!state.sesi) return;
    if (!window.confirm('Hapus karya "' + (k.judul || "ini") + '"?')) return;
    var sesiBaru = await DashSupabase.segarkanPaksa();
    if (sesiBaru) state.sesi = sesiBaru;
    else state.sesi = await DashSupabase.sesiAktif();
    if (!state.sesi) { toast("Sesi admin berakhir. Silakan login ulang."); return; }
    var token = state.sesi.access_token;
    try {
      await DashSupabase.hapusDesain(k.id, token);
      var pathsHapus = gambarKarya(k);
      for (var hi = 0; hi < pathsHapus.length; hi++) {
        await DashSupabase.hapusGambar(pathsHapus[hi], token).catch(function () {});
      }
      await muat();
      toast("Karya dihapus.");
    } catch (e) {
      toast(e.message || "Gagal menghapus karya.");
    }
  }

  /* ---------- Event ---------- */

  el.btnTambah.addEventListener("click", bukaTambah);

  el.formLogin.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    el.loginGalat.textContent = "";
    el.btnLoginSubmit.disabled = true;
    el.btnLoginSubmit.textContent = "Memeriksa…";
    try {
      state.sesi = await DashSupabase.login(el.loginEmail.value.trim(), el.loginPassword.value);
      el.formLogin.reset();
      perbaruiSesi();
      tutupModal(el.modalLogin);
      render();
      el.emailAdmin.textContent = state.sesi.email;
      el.formGalat.textContent = "";
      bukaModal(el.modalUpload);
      el.judul.focus();
      toast("Masuk sebagai " + state.sesi.email);
    } catch (e) {
      el.loginGalat.textContent = e.message || "Login gagal.";
    } finally {
      el.btnLoginSubmit.disabled = false;
      el.btnLoginSubmit.textContent = "Masuk";
    }
  });

  el.btnKeluar.addEventListener("click", async function () {
    await DashSupabase.keluar();
    state.sesi = null;
    perbaruiSesi();
    tutupModal(el.modalUpload);
    render();
    toast("Keluar dari mode admin.");
  });

  el.formUpload.addEventListener("submit", simpanKarya);

  el.cari.addEventListener("input", function () {
    state.cari = el.cari.value.trim();
    render();
  });

  el.chips.addEventListener("click", function (ev) {
    var tombol = ev.target.closest("button[data-kategori]");
    if (!tombol) return;
    state.kategori = tombol.dataset.kategori;
    buatChips();
    render();
  });

  document.addEventListener("click", function (ev) {
    var tombol = ev.target.closest("[data-tutup]");
    if (tombol) tutupModal(document.getElementById(tombol.dataset.tutup));
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;
    tutupLightbox();
    tutupModal(el.modalLogin);
    tutupModal(el.modalUpload);
  });

  el.lightbox.addEventListener("click", tutupLightbox);

  if (el.lbPrev) el.lbPrev.addEventListener("click", function (ev) { ev.stopPropagation(); lightboxBerikutnya(-1); });
  if (el.lbNext) el.lbNext.addEventListener("click", function (ev) { ev.stopPropagation(); lightboxBerikutnya(1); });

  document.addEventListener("keydown", function (ev) {
    if (!el.lightbox.classList.contains("open")) return;
    if (ev.key === "ArrowLeft") lightboxBerikutnya(-1);
    else if (ev.key === "ArrowRight") lightboxBerikutnya(1);
  });

  /* ---------- Mulai ---------- */

  (async function mulai() {
    isiTools();
    isiKategori();
    try {
      state.sesi = state.sesi || (await DashSupabase.sesiAktif());
    } catch (_) {
      state.sesi = null;
    }
    perbaruiSesi();
    await muat();
  })();
})();
