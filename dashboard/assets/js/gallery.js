/* Galeri desain — render publik + mode admin (login Supabase) */
(function () {
  "use strict";

  var KATEGORI = ["Poster", "Logo", "Banner/Feed", "Ilustrasi", "Kemasan", "Lainnya"];
  var TOOLS = ["Canva", "Adobe Photoshop", "CorelDRAW", "Figma", "Inkscape", "Affinity"];
  var MAKS_BERKAS = 5 * 1024 * 1024;
  var MAKS_PIKSEL = 1600;

  var state = {
    daftar: [],
    kategori: "semua",
    cari: "",
    sesi: null,
    editId: null,
    berkasBaru: null,
    berkasLama: null,
    urlPratinjau: null
  };

  var el = {
    grid: document.getElementById("grid"),
    kosong: document.getElementById("kosong"),
    kosongJudul: document.getElementById("kosongJudul"),
    kosongTeks: document.getElementById("kosongTeks"),
    cari: document.getElementById("cari"),
    filter: document.getElementById("filterKategori"),
    btnLogin: document.getElementById("btnLogin"),
    btnLogout: document.getElementById("btnLogout"),
    btnUpload: document.getElementById("btnUpload"),
    statusAdmin: document.getElementById("statusAdmin"),
    modal: document.getElementById("modal"),
    modalJudul: document.getElementById("modalJudul"),
    form: document.getElementById("formDesain"),
    inputFile: document.getElementById("inputFile"),
    dropzone: document.getElementById("dropzone"),
    pratinjau: document.getElementById("pratinjau"),
    pratinjauNama: document.getElementById("pratinjauNama"),
    judul: document.getElementById("judul"),
    deskripsi: document.getElementById("deskripsi"),
    kategoriInput: document.getElementById("kategoriInput"),
    toolsWrap: document.getElementById("toolsWrap"),
    tanggal: document.getElementById("tanggal"),
    btnSimpan: document.getElementById("btnSimpan"),
    formGalat: document.getElementById("formGalat"),
    modalLogin: document.getElementById("modalLogin"),
    formLogin: document.getElementById("formLogin"),
    loginGalat: document.getElementById("loginGalat"),
    btnLoginSubmit: document.getElementById("btnLoginSubmit"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCap: document.getElementById("lightboxCap"),
    toast: document.getElementById("toast")
  };

  /* ---------- Utilitas ---------- */

  function toast(pesan, tipe) {
    if (!el.toast) return;
    el.toast.textContent = pesan;
    el.toast.className = "toast show" + (tipe === "error" ? " toast-error" : "");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.toast.className = "toast";
    }, 4200);
  }

  function tanggalIndo(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
    } catch (_) {
      return "";
    }
  }

  function buatTags(daftar) {
    var tags = document.createElement("div");
    tags.className = "tags";
    (daftar || []).forEach(function (t) {
      var s = document.createElement("span");
      s.className = "tag";
      s.textContent = t;
      tags.appendChild(s);
    });
    return tags;
  }

  function labelSimpan() {
    el.btnSimpan.textContent = state.editId ? "Simpan Perubahan" : "Unggah Desain";
  }

  /* Sesi admin yang masih berlaku, atau null setelah UI mode pengunjung dipulihkan. */
  async function sesiUntukAksi() {
    var sesi = await DashSupabase.sesiAktif();
    if (sesi) return sesi;
    state.sesi = null;
    perbaruiUIAuth();
    return null;
  }

  function bukaModal(elModal) {
    if (!elModal) return;
    elModal.classList.add("open");
    elModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-aktif");
  }

  function tutupModal(elModal) {
    if (!elModal) return;
    elModal.classList.remove("open");
    elModal.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal.open")) document.body.classList.remove("modal-aktif");
  }

  function buatOpsiKategori() {
    el.filter.innerHTML = "";
    var semua = document.createElement("button");
    semua.type = "button";
    semua.className = "chip" + (state.kategori === "semua" ? " active" : "");
    semua.dataset.kategori = "semua";
    semua.textContent = "Semua";
    el.filter.appendChild(semua);
    KATEGORI.forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (state.kategori === k ? " active" : "");
      b.dataset.kategori = k;
      b.textContent = k;
      el.filter.appendChild(b);
    });
  }

  /* ---------- Render galeri ---------- */

  function cocok(item) {
    if (state.kategori !== "semua" && item.kategori !== state.kategori) return false;
    if (!state.cari) return true;
    var q = state.cari.toLowerCase();
    var isi = [item.judul, item.deskripsi, item.kategori, (item.tools || []).join(" ")].join(" ").toLowerCase();
    return isi.indexOf(q) !== -1;
  }

  function render() {
    var tampil = state.daftar.filter(cocok);

    el.grid.innerHTML = "";
    el.grid.hidden = tampil.length === 0;
    el.kosong.hidden = tampil.length !== 0;

    if (!tampil.length) {
      if (!state.daftar.length) {
        el.kosongJudul.textContent = "Belum ada desain";
        el.kosongTeks.textContent = state.sesi
          ? "Mulai unggah karya pertamamu lewat tombol “+ Upload Desain”."
          : "Login admin untuk mulai menambahkan karya desain.";
      } else {
        el.kosongJudul.textContent = "Tidak ada hasil";
        el.kosongTeks.textContent = "Coba kata kunci atau kategori lain.";
      }
      return;
    }

    tampil.forEach(function (item) {
      var kartu = document.createElement("article");
      kartu.className = "kartu";

      var media = document.createElement("div");
      media.className = "kartu-media";

      var img = document.createElement("img");
      img.loading = "lazy";
      img.alt = item.judul || "Desain";
      img.src = DashSupabase.urlPublik(item.image_path);
      img.addEventListener("click", function () { bukaLightbox(item); });
      media.appendChild(img);

      if (item.kategori) {
        var label = document.createElement("span");
        label.className = "kartu-label";
        label.textContent = item.kategori;
        media.appendChild(label);
      }
      kartu.appendChild(media);

      var isi = document.createElement("div");
      isi.className = "kartu-isi";

      var judul = document.createElement("h3");
      judul.textContent = item.judul || "(tanpa judul)";
      isi.appendChild(judul);

      if (item.deskripsi) {
        var desk = document.createElement("p");
        desk.textContent = item.deskripsi;
        isi.appendChild(desk);
      }

      if (item.tools && item.tools.length) isi.appendChild(buatTags(item.tools));

      var kaki = document.createElement("div");
      kaki.className = "kartu-kaki";
      var waktu = document.createElement("span");
      waktu.className = "waktu";
      waktu.textContent = tanggalIndo(item.created_at);
      kaki.appendChild(waktu);

      if (state.sesi) {
        var aksi = document.createElement("div");
        aksi.className = "kartu-aksi";

        var btnEdit = document.createElement("button");
        btnEdit.type = "button";
        btnEdit.className = "mini";
        btnEdit.textContent = "Edit";
        btnEdit.addEventListener("click", function () { bukaForm(item); });
        aksi.appendChild(btnEdit);

        var btnHapus = document.createElement("button");
        btnHapus.type = "button";
        btnHapus.className = "mini mini-danger";
        btnHapus.textContent = "Hapus";
        btnHapus.addEventListener("click", function () { hapus(item); });
        aksi.appendChild(btnHapus);

        kaki.appendChild(aksi);
      }

      isi.appendChild(kaki);
      kartu.appendChild(isi);
      el.grid.appendChild(kartu);
    });
  }

  /* ---------- Lightbox ---------- */

  function bukaLightbox(item) {
    el.lightboxImg.src = DashSupabase.urlPublik(item.image_path);
    el.lightboxImg.alt = item.judul || "Desain";
    el.lightboxCap.textContent = [item.judul, tanggalIndo(item.created_at)].filter(Boolean).join(" • ");
    el.lightbox.classList.add("open");
    document.body.classList.add("modal-aktif");
  }

  function tutupLightbox() {
    el.lightbox.classList.remove("open");
    if (!document.querySelector(".modal.open")) document.body.classList.remove("modal-aktif");
  }

  /* ---------- Muat data ---------- */

  async function muat() {
    try {
      state.daftar = await DashSupabase.daftarDesain();
      if (!Array.isArray(state.daftar)) state.daftar = [];
    } catch (e) {
      state.daftar = [];
      el.kosongJudul.textContent = "Galeri belum bisa dimuat";
      el.kosongTeks.textContent = e.message;
      el.kosong.hidden = false;
      el.grid.hidden = true;
      return;
    }
    render();
  }

  /* ---------- Login / logout ---------- */

  function perbaruiUIAuth() {
    var masuk = !!state.sesi;
    el.btnLogin.hidden = masuk;
    el.btnLogout.hidden = !masuk;
    el.btnUpload.hidden = !masuk;
    el.statusAdmin.textContent = masuk ? "Admin: " + state.sesi.email : "Mode pengunjung";
    el.statusAdmin.className = "status-admin" + (masuk ? " aktif" : "");
  }

  async function cekSesi() {
    state.sesi = await DashSupabase.sesiAktif();
    perbaruiUIAuth();
    render();
  }

  el.formLogin.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    el.loginGalat.textContent = "";
    el.btnLoginSubmit.disabled = true;
    el.btnLoginSubmit.textContent = "Memeriksa…";
    try {
      state.sesi = await DashSupabase.login(
        document.getElementById("loginEmail").value.trim(),
        document.getElementById("loginPassword").value
      );
      perbaruiUIAuth();
      tutupModal(el.modalLogin);
      el.formLogin.reset();
      render();
      toast("Berhasil masuk sebagai admin.");
    } catch (e) {
      el.loginGalat.textContent = e.message;
    } finally {
      el.btnLoginSubmit.disabled = false;
      el.btnLoginSubmit.textContent = "Masuk";
    }
  });

  el.btnLogout.addEventListener("click", async function () {
    await DashSupabase.keluar();
    state.sesi = null;
    perbaruiUIAuth();
    render();
    toast("Sudah keluar dari mode admin.");
  });

  /* ---------- Form desain ---------- */

  function isiTools(terpilih) {
    el.toolsWrap.innerHTML = "";
    TOOLS.forEach(function (t) {
      var label = document.createElement("label");
      label.className = "cek";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = t;
      cb.checked = (terpilih || []).indexOf(t) !== -1;
      var span = document.createElement("span");
      span.textContent = t;
      label.appendChild(cb);
      label.appendChild(span);
      el.toolsWrap.appendChild(label);
    });
  }

  function isiKategori(terpilih) {
    el.kategoriInput.innerHTML = "";
    KATEGORI.forEach(function (k) {
      var opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      el.kategoriInput.appendChild(opt);
    });
    el.kategoriInput.value = terpilih || "Poster";
  }

  function bersihkanPratinjau() {
    if (state.urlPratinjau) {
      URL.revokeObjectURL(state.urlPratinjau);
      state.urlPratinjau = null;
    }
  }

  function setPratinjau(url, nama) {
    bersihkanPratinjau();
    state.urlPratinjau = url;
    el.pratinjau.src = url || "";
    el.pratinjau.hidden = !url;
    el.pratinjauNama.textContent = nama || "";
  }

  function bukaForm(item) {
    state.editId = item ? item.id : null;
    state.berkasBaru = null;
    state.berkasLama = item ? item.image_path : null;

    el.form.reset();
    el.inputFile.value = "";
    el.formGalat.textContent = "";
    el.modalJudul.textContent = item ? "Edit Desain" : "Upload Desain Baru";
    labelSimpan();

    isiKategori(item ? item.kategori : "Poster");
    isiTools(item ? item.tools : []);
    el.judul.value = item ? item.judul || "" : "";
    el.deskripsi.value = item ? item.deskripsi || "" : "";
    el.tanggal.value = "";

    if (item) setPratinjau(DashSupabase.urlPublik(item.image_path), "Gambar saat ini — pilih berkas baru untuk mengganti");
    else setPratinjau(null, "");

    bukaModal(el.modal);
    setTimeout(function () { el.judul.focus(); }, 60);
  }

  el.btnUpload.addEventListener("click", function () {
    if (!state.sesi) {
      bukaModal(el.modalLogin);
      return;
    }
    bukaForm(null);
  });

  function validasiBerkas(berkas) {
    if (!berkas) return "Pilih berkas gambar terlebih dahulu.";
    if (!/^image\/(jpeg|png|webp)$/.test(berkas.type)) return "Format harus JPG, PNG, atau WebP.";
    if (berkas.size > MAKS_BERKAS) return "Ukuran berkas melebihi 5 MB.";
    return "";
  }

  function pakaiBerkas(berkas) {
    var galat = validasiBerkas(berkas);
    el.formGalat.textContent = galat;
    if (galat) {
      state.berkasBaru = null;
      return;
    }
    state.berkasBaru = berkas;
    setPratinjau(URL.createObjectURL(berkas), berkas.name + " • " + Math.round(berkas.size / 1024) + " KB");
  }

  el.inputFile.addEventListener("change", function () {
    pakaiBerkas(el.inputFile.files[0]);
  });

  el.dropzone.addEventListener("click", function () {
    el.inputFile.click();
  });

  ["dragenter", "dragover"].forEach(function (nama) {
    el.dropzone.addEventListener(nama, function (ev) {
      ev.preventDefault();
      el.dropzone.classList.add("drag");
    });
  });

  ["dragleave", "drop"].forEach(function (nama) {
    el.dropzone.addEventListener(nama, function (ev) {
      ev.preventDefault();
      el.dropzone.classList.remove("drag");
    });
  });

  el.dropzone.addEventListener("drop", function (ev) {
    var berkas = ev.dataTransfer.files && ev.dataTransfer.files[0];
    if (berkas) pakaiBerkas(berkas);
  });

  el.inputFile.addEventListener("click", function (ev) { ev.stopPropagation(); });

  /* Kompres gambar ke maks 1600px agar hemat kuota storage. */
  function siapkanGambar(berkas) {
    return new Promise(function (resolve) {
      var img = new Image();
      var url = URL.createObjectURL(berkas);

      img.onload = function () {
        var skala = Math.min(1, MAKS_PIKSEL / Math.max(img.width, img.height));
        if (skala === 1 && berkas.size <= 900 * 1024) {
          URL.revokeObjectURL(url);
          resolve(berkas);
          return;
        }

        var kanvas = document.createElement("canvas");
        kanvas.width = Math.round(img.width * skala);
        kanvas.height = Math.round(img.height * skala);
        kanvas.getContext("2d").drawImage(img, 0, 0, kanvas.width, kanvas.height);

        var tipe = berkas.type === "image/png" ? "image/png" : "image/jpeg";
        kanvas.toBlob(function (blob) {
          URL.revokeObjectURL(url);
          resolve(blob || berkas);
        }, tipe, 0.85);
      };

      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(berkas);
      };

      img.src = url;
    });
  }

  function ekstensiDari(tipe) {
    if (tipe === "image/png") return "png";
    if (tipe === "image/webp") return "webp";
    return "jpg";
  }

  el.form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    el.formGalat.textContent = "";

    var judul = el.judul.value.trim();
    var deskripsi = el.deskripsi.value.trim();
    if (judul.length < 3) {
      el.formGalat.textContent = "Judul minimal 3 karakter.";
      return;
    }
    if (deskripsi.length < 10) {
      el.formGalat.textContent = "Deskripsi minimal 10 karakter.";
      return;
    }
    if (!state.editId && !state.berkasBaru) {
      el.formGalat.textContent = "Pilih gambar yang mau diunggah.";
      return;
    }

    var tools = Array.from(el.toolsWrap.querySelectorAll("input:checked"))
      .map(function (cb) { return cb.value; });

    el.btnSimpan.disabled = true;
    el.btnSimpan.textContent = "Mengunggah…";

    var sesi = await sesiUntukAksi();
    if (!sesi) {
      el.btnSimpan.disabled = false;
      labelSimpan();
      el.formGalat.textContent = "Sesi berakhir. Silakan login ulang.";
      return;
    }

    var pathBaru = null;
    try {
      if (state.berkasBaru) {
        var blob = await siapkanGambar(state.berkasBaru);
        var nama = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7) + "." + ekstensiDari(blob.type);
        pathBaru = await DashSupabase.unggahGambar(blob, sesi.access_token, nama);
      }

      var data = {
        judul: judul,
        deskripsi: deskripsi,
        kategori: el.kategoriInput.value,
        tools: tools
      };
      if (pathBaru) data.image_path = pathBaru;
      if (el.tanggal.value) data.created_at = new Date(el.tanggal.value + "T09:00:00+07:00").toISOString();

      if (state.editId) {
        await DashSupabase.ubahDesain(state.editId, data, sesi.access_token);
        if (pathBaru && state.berkasLama) {
          await DashSupabase.hapusGambar(state.berkasLama, sesi.access_token).catch(function () {});
        }
      } else {
        data.image_path = pathBaru;
        await DashSupabase.tambahDesain(data, sesi.access_token);
      }

      tutupModal(el.modal);
      bersihkanPratinjau();
      await muat();
      toast(state.editId ? "Desain diperbarui." : "Desain berhasil diunggah.");
      state.editId = null;
      state.berkasBaru = null;
      state.berkasLama = null;
    } catch (e) {
      if (pathBaru && !state.editId) {
        await DashSupabase.hapusGambar(pathBaru, sesi.access_token).catch(function () {});
      }
      el.formGalat.textContent = e.message;
      if (e.status === 401) {
        state.sesi = null;
        perbaruiUIAuth();
      }
    } finally {
      el.btnSimpan.disabled = false;
      labelSimpan();
    }
  });

  async function hapus(item) {
    if (!confirm('Hapus desain "' + (item.judul || "ini") + '"? Tindakan ini tidak bisa dibatalkan.')) return;

    var sesi = await sesiUntukAksi();
    if (!sesi) {
      toast("Sesi berakhir. Silakan login ulang.", "error");
      return;
    }

    try {
      await DashSupabase.hapusDesain(item.id, sesi.access_token);
      await DashSupabase.hapusGambar(item.image_path, sesi.access_token).catch(function () {});
      state.daftar = state.daftar.filter(function (d) { return d.id !== item.id; });
      render();
      toast("Desain dihapus.");
    } catch (e) {
      toast(e.message, "error");
    }
  }

  /* ---------- Event global ---------- */

  el.cari.addEventListener("input", function () {
    state.cari = el.cari.value.trim();
    render();
  });

  el.filter.addEventListener("click", function (ev) {
    var tombol = ev.target.closest("button[data-kategori]");
    if (!tombol) return;
    state.kategori = tombol.dataset.kategori;
    buatOpsiKategori();
    render();
  });

  document.querySelectorAll("[data-tutup]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = document.getElementById(btn.dataset.tutup);
      if (target === el.lightbox) tutupLightbox();
      else tutupModal(target);
    });
  });

  document.querySelectorAll(".modal").forEach(function (m) {
    m.addEventListener("click", function (ev) {
      if (ev.target === m) tutupModal(m);
    });
  });

  el.lightbox.addEventListener("click", tutupLightbox);

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;
    if (el.lightbox.classList.contains("open")) tutupLightbox();
    document.querySelectorAll(".modal.open").forEach(tutupModal);
  });

  el.btnLogin.addEventListener("click", function () {
    el.loginGalat.textContent = "";
    bukaModal(el.modalLogin);
    setTimeout(function () { document.getElementById("loginEmail").focus(); }, 60);
  });

  /* ---------- Start ---------- */
  buatOpsiKategori();
  cekSesi().then(muat);
})();
