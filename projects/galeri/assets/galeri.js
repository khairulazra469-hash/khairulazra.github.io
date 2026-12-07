/* Galeri desain — data dari Supabase; tambah/hapus karya khusus pemilik */
(function () {
  "use strict";

  var KATEGORI = ["Poster", "Logo", "Banner/Feed", "Ilustrasi", "Kemasan", "Lainnya"];
  var TOOLS = ["Canva", "Adobe Photoshop", "CorelDRAW", "Figma", "Affinity"];
  var MAKS_BERKAS = 5 * 1024 * 1024;
  var TIPE_BERKAS = ["image/jpeg", "image/png", "image/webp"];

  var state = { karya: [], kategori: "semua", cari: "", sesi: null };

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

  function bukaLightbox(k) {
    if (!k.image_path) return;
    el.lightboxImg.src = DashSupabase.urlPublik(k.image_path);
    el.lightboxImg.alt = k.judul || "Karya desain";
    el.lightboxCap.textContent = [k.judul, tanggalIndo(k.created_at)].filter(Boolean).join(" · ");
    el.lightbox.classList.add("open");
    el.lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-aktif");
  }

  function tutupLightbox() {
    el.lightbox.classList.remove("open");
    el.lightbox.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal.open")) document.body.classList.remove("modal-aktif");
  }

  function kartu(k) {
    var article = document.createElement("article");
    article.className = "karya";

    var media = document.createElement("div");
    media.className = "karya-media";

    if (k.image_path) {
      var img = document.createElement("img");
      img.src = DashSupabase.urlPublik(k.image_path);
      img.alt = k.judul || "Karya desain";
      img.loading = "lazy";
      media.appendChild(img);
      media.addEventListener("click", function () { bukaLightbox(k); });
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
      state.karya = await DashSupabase.daftarDesain();
      if (!Array.isArray(state.karya)) state.karya = [];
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

    var berkas = el.inputFile.files && el.inputFile.files[0];
    var judul = el.judul.value.trim();
    var deskripsi = el.deskripsi.value.trim();

    if (!berkas) { el.formGalat.textContent = "Pilih gambar karya dulu."; return; }
    if (TIPE_BERKAS.indexOf(berkas.type) === -1) { el.formGalat.textContent = "Format harus JPG, PNG, atau WebP."; return; }
    if (berkas.size > MAKS_BERKAS) { el.formGalat.textContent = "Ukuran berkas melebihi 5 MB."; return; }
    if (!judul) { el.formGalat.textContent = "Judul karya wajib diisi."; return; }
    if (!deskripsi) { el.formGalat.textContent = "Deskripsi karya wajib diisi."; return; }

    var token = state.sesi.access_token;
    var path = null;

    el.btnSimpan.disabled = true;
    el.btnSimpan.textContent = "Mengunggah…";

    try {
      path = await DashSupabase.unggahGambar(berkas, token, namaBerkas(berkas));

      var baris = {
        judul: judul,
        deskripsi: deskripsi,
        kategori: el.kategoriInput.value,
        tools: kumpulkanTools(),
        image_path: path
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
      toast("Karya tersimpan.");
    } catch (e) {
      if (path) await DashSupabase.hapusGambar(path, token).catch(function () {});
      el.formGalat.textContent = e.message || "Gagal menyimpan karya.";
    } finally {
      el.btnSimpan.disabled = false;
      el.btnSimpan.textContent = "Simpan karya";
    }
  }

  async function hapusKarya(k) {
    if (!state.sesi) return;
    if (!window.confirm('Hapus karya "' + (k.judul || "ini") + '"?')) return;
    try {
      await DashSupabase.hapusDesain(k.id, state.sesi.access_token);
      if (k.image_path) {
        await DashSupabase.hapusGambar(k.image_path, state.sesi.access_token).catch(function () {});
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
