/* Galeri desain — membaca data/karya.json */
(function () {
  "use strict";

  var state = { karya: [], kategori: "semua", cari: "" };

  var el = {
    grid: document.getElementById("grid"),
    kosong: document.getElementById("kosong"),
    chips: document.getElementById("chips"),
    cari: document.getElementById("cari"),
    jumlah: document.getElementById("jumlah"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCap: document.getElementById("lightboxCap")
  };

  function tanggalIndo(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("id-ID", { month: "short", year: "numeric" });
    } catch (_) {
      return iso;
    }
  }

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
    if (!k.gambar) return;
    el.lightboxImg.src = k.gambar;
    el.lightboxImg.alt = k.judul || "Karya desain";
    el.lightboxCap.textContent = [k.judul, tanggalIndo(k.tanggal)].filter(Boolean).join(" · ");
    el.lightbox.classList.add("open");
    document.body.classList.add("modal-aktif");
  }

  function tutupLightbox() {
    el.lightbox.classList.remove("open");
    document.body.classList.remove("modal-aktif");
  }

  function kartu(k) {
    var article = document.createElement("article");
    article.className = "karya";

    var media = document.createElement("div");
    media.className = "karya-media";

    if (k.gambar) {
      var img = document.createElement("img");
      img.src = k.gambar;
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
    waktu.textContent = tanggalIndo(k.tanggal);
    kaki.appendChild(waktu);

    isi.appendChild(kaki);
    article.appendChild(isi);
    return article;
  }

  function render() {
    var tampil = state.karya.filter(cocok);
    el.grid.innerHTML = "";
    el.grid.hidden = tampil.length === 0;
    el.kosong.hidden = tampil.length !== 0;
    tampil.forEach(function (k) { el.grid.appendChild(kartu(k)); });
  }

  async function muat() {
    try {
      var res = await fetch("data/karya.json", { cache: "no-cache" });
      var data = await res.json();
      state.karya = Array.isArray(data) ? data : [];
    } catch (_) {
      state.karya = [];
    }
    el.jumlah.textContent = state.karya.length
      ? state.karya.length + " karya"
      : "Galeri disiapkan";
    buatChips();
    render();
  }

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

  el.lightbox.addEventListener("click", tutupLightbox);

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") tutupLightbox();
  });

  muat();
})();
