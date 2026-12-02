(function () {
  const cfg = window.PetaRiauConfig || {};
  const mapApi = window.PetaRiauMap;
  const dataApi = window.PetaRiauData;

  let state = {
    wilayah: "all",
    tanggal: "",
    isTodayMode: true,
    isPickingOnMap: false,
    clickAddFloodEnabled: false,
    hotspot: [],
    banjirSatelit: [],
    banjir: [],
    hujan: {}
  };

  function getTodayWIB() {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    return formatter.format(now);
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function syncAdminUI() {
    const session = dataApi.getAdminSession();
    const isLoggedIn = Boolean(session.token);
    const badge = document.getElementById("adminBadge");
    const btn = document.getElementById("btnAdmin");

    if (badge) {
      badge.classList.toggle("active", isLoggedIn);
      badge.textContent = isLoggedIn && session.email ? `Admin: ${session.email}` : "Mode Admin Aktif";
    }
    if (btn) {
      btn.classList.toggle("logged-in", isLoggedIn);
      btn.textContent = isLoggedIn ? "Keluar Admin" : "Admin";
    }
  }

  function syncKlikPetaUI() {
    const btn = document.getElementById("btnToggleKlikPeta");
    const mapEl = document.getElementById("map");
    const aktif = Boolean(state.clickAddFloodEnabled || state.isPickingOnMap);

    if (btn) {
      btn.classList.toggle("active", Boolean(state.clickAddFloodEnabled));
      btn.setAttribute("aria-pressed", String(Boolean(state.clickAddFloodEnabled)));
      btn.textContent = state.clickAddFloodEnabled ? "Klik Peta: ON" : "Klik Peta: OFF";
    }
    if (mapEl) {
      mapEl.classList.toggle("picking-mode", aktif);
    }
  }

  window.__isKlikPetaAktif = function () {
    return Boolean(state.clickAddFloodEnabled || state.isPickingOnMap);
  };

  function updateRainCard() {
    const rainEl = document.getElementById("rainValue");
    const subEl = document.getElementById("rainSub");
    if (!rainEl || !subEl) return;

    const entries = Object.entries(state.hujan || {});
    if (entries.length === 0) {
      rainEl.textContent = "- mm/jam";
      subEl.textContent = "Data cuaca belum tersedia";
      return;
    }

    if (state.wilayah && state.wilayah !== "all" && state.hujan[state.wilayah]) {
      const w = state.hujan[state.wilayah];
      const p = Number(w.precip ?? 0).toFixed(1);
      rainEl.textContent = `${p} mm/jam`;
      subEl.textContent = `${state.wilayah}${w.temp !== undefined ? ` • ${w.temp}°C` : ""}`;
      return;
    }

    let maxWilayah = "";
    let maxPrecip = -1;
    entries.forEach(([nama, info]) => {
      const val = Number(info.precip ?? 0);
      if (val > maxPrecip) {
        maxPrecip = val;
        maxWilayah = nama;
      }
    });

    rainEl.textContent = `${Math.max(0, maxPrecip).toFixed(1)} mm/jam`;
    subEl.textContent = maxWilayah ? `Tertinggi: ${maxWilayah}` : "Se-Provinsi Riau";
  }

  function updatePanelTitle() {
    const titleEl = document.getElementById("panelHeaderTitle");
    const btnHariIni = document.getElementById("btnHariIni");
    if (!titleEl) return;

    const today = getTodayWIB();
    const isToday = !state.tanggal || state.tanggal === today;
    state.isTodayMode = isToday;

    if (btnHariIni) {
      btnHariIni.style.display = isToday ? "none" : "inline-block";
    }

    const labelWilayah = state.wilayah && state.wilayah !== "all" ? ` • ${state.wilayah}` : "";
    if (isToday) {
      titleEl.textContent = `Daftar Kejadian (Hari Ini)${labelWilayah}`;
    } else {
      titleEl.textContent = `Arsip Kejadian (${state.tanggal})${labelWilayah}`;
    }
  }

  function renderAll() {
    updatePanelTitle();
    updateRainCard();
    syncAdminUI();
    syncKlikPetaUI();

    const session = dataApi.getAdminSession();
    const isAdmin = Boolean(session.token);

    const ringkasan = mapApi.renderKejadian({
      fiturHotspot: state.hotspot,
      fiturBanjir: state.banjir,
      fiturBanjirSatelit: state.banjirSatelit,
      wilayahTerpilih: state.wilayah,
      isAdmin,
      onDeleteFlood: hapusLaporanBanjir
    });

    mapApi.renderLayerHujan(state.hujan, state.wilayah);

    const hsEl = document.getElementById("countHotspot");
    const flEl = document.getElementById("countBanjir");
    if (hsEl) hsEl.textContent = `${ringkasan.hotspotCount} Titik`;
    if (flEl) flEl.textContent = `${ringkasan.banjirCount} Titik`;

    const listEl = document.getElementById("eventList");
    if (!listEl) return;

    const items = [
      ...ringkasan.banjirList.map((item) => ({ ...item, sumberLabel: "Laporan Banjir" })),
      ...ringkasan.satelitList.map((item) => ({ ...item, sumberLabel: "Satelit / Alert" })),
      ...ringkasan.hotspotList.map((item) => ({ ...item, sumberLabel: "Hotspot Satelit" }))
    ];

    if (items.length === 0) {
      listEl.innerHTML = `<div style="padding:0.6rem;color:#94a3b8;font-size:0.78rem;">Tidak ada kejadian pada filter ini.</div>`;
      return;
    }

    listEl.innerHTML = "";
    items.forEach((item) => {
      const div = document.createElement("div");
      div.className = `event-item ${item.type}`;
      div.onclick = () => mapApi.fokusKeMarker(item.key);

      const infoDiv = document.createElement("div");
      infoDiv.className = "event-item-info";

      const tag = document.createElement("span");
      tag.className = "tag-sumber";
      tag.textContent = item.sumberLabel;

      const strong = document.createElement("strong");
      strong.textContent = item.props.judul || "Kejadian";

      const meta = document.createElement("span");
      meta.textContent = `${item.props.wilayah || "Riau"} • ${item.props.waktu || "-"}`;

      infoDiv.appendChild(tag);
      infoDiv.appendChild(strong);
      infoDiv.appendChild(meta);
      div.appendChild(infoDiv);

      if (isAdmin && item.type === "flood" && item.props.id !== undefined) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-del-card";
        delBtn.textContent = "Hapus";
        delBtn.onclick = (ev) => {
          ev.stopPropagation();
          hapusLaporanBanjir(item.props.id);
        };
        div.appendChild(delBtn);
      }

      listEl.appendChild(div);
    });
  }

  async function muatBatasDanGeoJSON() {
    const [batas, bencana] = await Promise.all([
      dataApi.fetchBatasWilayah(),
      dataApi.fetchDataBencanaGeoJSON()
    ]);
    if (batas) {
      mapApi.renderBatasWilayah(batas);
    }
    state.hotspot = bencana.hotspot || [];
    state.banjirSatelit = bencana.banjirSatelit || [];
  }

  async function muatLaporanBanjir() {
    const tgl = state.tanggal || getTodayWIB();
    try {
      state.banjir = await dataApi.fetchLaporanBanjirSupabase(tgl);
    } catch (err) {
      console.error(err);
      showToast(err.message || "Gagal memuat data banjir dari Supabase", "error");
    }
  }

  async function muatCuaca() {
    try {
      state.hujan = await dataApi.fetchCurahHujanRiau();
    } catch (_) {}
  }

  async function muatDataBencanaSaja() {
    const bencana = await dataApi.fetchDataBencanaGeoJSON();
    state.hotspot = bencana.hotspot || [];
    state.banjirSatelit = bencana.banjirSatelit || [];
  }

  async function muatSemuaData(initial = false) {
    const statusEl = document.getElementById("lastUpdate");
    if (statusEl) statusEl.textContent = "Menyinkronkan data...";

    if (initial) {
      await muatBatasDanGeoJSON();
      await Promise.all([muatLaporanBanjir(), muatCuaca()]);
    } else {
      await Promise.all([muatDataBencanaSaja(), muatLaporanBanjir(), muatCuaca()]);
    }

    renderAll();

    if (statusEl) {
      const jam = new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" });
      statusEl.textContent = `● Aktif • Sinkron ${jam} WIB`;
    }
  }

  function prosesKoordinatPeta(latlng) {
    if (!latlng) return;
    const lat = Number(latlng.lat).toFixed(6);
    const lon = Number(latlng.lng).toFixed(6);

    const inpLat = document.getElementById("inpLat");
    const inpLon = document.getElementById("inpLon");
    if (inpLat) inpLat.value = lat;
    if (inpLon) inpLon.value = lon;

    const w = mapApi.deteksiWilayahDariKoordinat(Number(lat), Number(lon));
    const selWil = document.getElementById("inpWilayah");
    if (selWil && cfg.KOORDINAT_RIAU && cfg.KOORDINAT_RIAU[w]) {
      selWil.value = w;
    }
    const info = document.getElementById("autoWilayahInfo");
    if (info) info.textContent = `(Terdeteksi: ${w})`;

    state.isPickingOnMap = false;
    const banner = document.getElementById("pickBanner");
    if (banner) banner.classList.remove("active");
    syncKlikPetaUI();

    mapApi.map.closePopup();
    const modal = document.getElementById("modalLapor");
    if (modal) modal.classList.add("active");
    showToast(`Titik dipilih: ${lat}, ${lon}`, "success");
  }

  window.__pilihKoordinatBanjirDariLayer = prosesKoordinatPeta;

  window.pilihWilayah = function (wilayah) {
    state.wilayah = wilayah || "all";
    mapApi.fokusKeWilayah(state.wilayah);
    renderAll();
  };

  window.ubahTanggal = async function () {
    const inp = document.getElementById("filterTanggal");
    state.tanggal = inp ? inp.value : "";
    await muatLaporanBanjir();
    renderAll();
  };

  window.resetKeHariIni = async function () {
    const today = getTodayWIB();
    state.tanggal = today;
    const inp = document.getElementById("filterTanggal");
    if (inp) inp.value = today;
    await muatLaporanBanjir();
    renderAll();
  };

  window.cariLokasiSaya = function () {
    if (!navigator.geolocation) {
      showToast("Browser tidak mendukung fitur GPS.", "error");
      return;
    }
    showToast("Mendeteksi lokasi GPS Anda...", "info");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        mapApi.tampilkanMarkerGPS(latitude, longitude, accuracy);
        const w = mapApi.deteksiWilayahDariKoordinat(latitude, longitude);
        showToast(`Lokasi ditemukan di sekitar ${w}`, "success");
      },
      (err) => {
        showToast(`Gagal mengambil GPS: ${err.message}`, "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  window.toggleModeKlikPeta = function () {
    state.clickAddFloodEnabled = !state.clickAddFloodEnabled;
    if (!state.clickAddFloodEnabled) {
      state.isPickingOnMap = false;
      const banner = document.getElementById("pickBanner");
      if (banner) banner.classList.remove("active");
    }
    syncKlikPetaUI();
    showToast(
      state.clickAddFloodEnabled
        ? "Mode Klik Peta AKTIF: klik lokasi banjir di peta untuk mengisi koordinat."
        : "Mode Klik Peta DIMATIKAN.",
      "info"
    );
  };

  window.bukaModalLapor = function () {
    const modal = document.getElementById("modalLapor");
    if (modal) modal.classList.add("active");
  };

  window.tutupModalLapor = function () {
    const modal = document.getElementById("modalLapor");
    if (modal) modal.classList.remove("active");
    state.isPickingOnMap = false;
    const banner = document.getElementById("pickBanner");
    if (banner) banner.classList.remove("active");
    syncKlikPetaUI();
  };

  window.isiKoordinatOtomatis = function () {
    if (!navigator.geolocation) {
      showToast("GPS tidak tersedia di perangkat ini.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude).toFixed(6);
        const lon = Number(pos.coords.longitude).toFixed(6);
        document.getElementById("inpLat").value = lat;
        document.getElementById("inpLon").value = lon;
        const w = mapApi.deteksiWilayahDariKoordinat(Number(lat), Number(lon));
        const selWil = document.getElementById("inpWilayah");
        if (selWil && cfg.KOORDINAT_RIAU && cfg.KOORDINAT_RIAU[w]) {
          selWil.value = w;
        }
        const info = document.getElementById("autoWilayahInfo");
        if (info) info.textContent = `(Terdeteksi: ${w})`;
        showToast("Koordinat GPS berhasil diisikan.", "success");
      },
      (err) => {
        showToast(`Gagal ambil GPS: ${err.message}`, "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  window.mulaiPilihDiPeta = function () {
    state.isPickingOnMap = true;
    const modal = document.getElementById("modalLapor");
    if (modal) modal.classList.remove("active");
    const banner = document.getElementById("pickBanner");
    if (banner) banner.classList.add("active");
    syncKlikPetaUI();
  };

  window.batalPilihPeta = function () {
    state.isPickingOnMap = false;
    const banner = document.getElementById("pickBanner");
    if (banner) banner.classList.remove("active");
    syncKlikPetaUI();
  };

  mapApi.map.on("click", (e) => {
    if (!state.isPickingOnMap && !state.clickAddFloodEnabled) return;
    prosesKoordinatPeta(e.latlng);
  });

  window.kirimLaporanBanjir = async function (event) {
    event.preventDefault();
    const btn = document.getElementById("btnSubmitBanjir");
    const judul = document.getElementById("inpJudul").value.trim();
    const wilayah = document.getElementById("inpWilayah").value;
    const latRaw = document.getElementById("inpLat").value.trim().replace(",", ".");
    const lonRaw = document.getElementById("inpLon").value.trim().replace(",", ".");
    const radiusRaw = document.getElementById("inpRadius").value.trim().replace(",", ".");
    const keterangan = document.getElementById("inpKet").value.trim();

    const lat = Number(latRaw);
    const lon = Number(lonRaw);
    const radius_km = Number(radiusRaw) > 0 ? Number(radiusRaw) : 0.8;

    if (!judul || Number.isNaN(lat) || Number.isNaN(lon)) {
      showToast("Pastikan judul dan koordinat latitude/longitude valid.", "error");
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Mengirim...";
    }

    try {
      await dataApi.kirimLaporanBanjirSupabase({
        judul,
        wilayah,
        latitude: lat,
        longitude: lon,
        radius_km,
        keterangan: keterangan || "Laporan banjir dari pengguna peta."
      });

      document.getElementById("formBanjir").reset();
      document.getElementById("inpRadius").value = "0.8";
      const info = document.getElementById("autoWilayahInfo");
      if (info) info.textContent = "";
      window.tutupModalLapor();

      const today = getTodayWIB();
      state.tanggal = today;
      const dateInp = document.getElementById("filterTanggal");
      if (dateInp) dateInp.value = today;

      await muatLaporanBanjir();
      renderAll();
      showToast("Laporan banjir berhasil disimpan ke database!", "success");
    } catch (err) {
      showToast(err.message || "Gagal mengirim laporan.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Kirim Laporan ke Database";
      }
    }
  };

  async function hapusLaporanBanjir(id) {
    const konfirmasi = confirm("Hapus laporan banjir ini dari database?");
    if (!konfirmasi) return;

    try {
      await dataApi.hapusLaporanBanjirSupabase(id);
      await muatLaporanBanjir();
      renderAll();
      showToast("Laporan banjir berhasil dihapus.", "success");
    } catch (err) {
      showToast(err.message || "Gagal menghapus laporan.", "error");
    }
  }

  window.__hapusLaporanSupabase = hapusLaporanBanjir;

  window.klikTombolAdmin = function () {
    const session = dataApi.getAdminSession();
    if (session.token) {
      dataApi.logoutAdmin();
      syncAdminUI();
      renderAll();
      showToast("Anda telah keluar dari Mode Admin.", "info");
      return;
    }
    const modal = document.getElementById("modalAdmin");
    if (modal) modal.classList.add("active");
  };

  window.tutupModalAdmin = function () {
    const modal = document.getElementById("modalAdmin");
    if (modal) modal.classList.remove("active");
  };

  window.prosesLoginAdmin = async function (event) {
    event.preventDefault();
    const btn = document.getElementById("btnSubmitLogin");
    const email = document.getElementById("inpAdminEmail").value.trim();
    const password = document.getElementById("inpAdminPass").value;

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memverifikasi...";
    }

    try {
      await dataApi.loginAdmin(email, password);
      document.getElementById("formLoginAdmin").reset();
      window.tutupModalAdmin();
      syncAdminUI();
      renderAll();
      showToast("Login Admin berhasil. Anda kini bisa menghapus laporan.", "success");
    } catch (err) {
      showToast(err.message || "Login admin gagal.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Masuk sebagai Admin";
      }
    }
  };

  window.eksporPDF = async function () {
    const btn = document.getElementById("btnExport");
    const wrapper = document.getElementById("map-wrapper");
    const sel = document.getElementById("filterWilayah");
    const labelWilayah = sel && sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : "Provinsi Riau";

    if (!wrapper || typeof html2canvas === "undefined" || !window.jspdf || !window.jspdf.jsPDF) {
      showToast("Library ekspor PDF belum siap.", "error");
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Membuat PDF...";
    }

    try {
      const canvas = await html2canvas(wrapper, { useCORS: true, scale: 1.5 });
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

      pdf.setFillColor(15, 23, 42);
      pdf.rect(0, 0, 297, 22, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(13);
      pdf.text("PETA PEMANTAUAN SPASIAL KEBENCANAAN PROVINSI RIAU", 12, 10);

      pdf.setFontSize(9);
      pdf.setTextColor(148, 163, 184);
      const tglInfo = state.tanggal ? ` | Tanggal: ${state.tanggal}` : "";
      const waktuCetak = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
      pdf.text(`Cakupan: ${labelWilayah}${tglInfo} | Dicetak: ${waktuCetak} WIB`, 12, 16);

      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 10, 26, 277, 174);
      const safeName = labelWilayah.replace(/[^a-zA-Z0-9]/g, "_");
      pdf.save(`Peta_Riau_${safeName}.pdf`);
      showToast("PDF berhasil diunduh.", "success");
    } catch (err) {
      console.error(err);
      showToast("Gagal mengekspor PDF.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Ekspor PDF";
      }
    }
  };

  const todayStr = getTodayWIB();
  state.tanggal = todayStr;
  const dateFilterEl = document.getElementById("filterTanggal");
  if (dateFilterEl) {
    dateFilterEl.value = todayStr;
  }

  muatSemuaData(true);
  setInterval(() => {
    muatSemuaData(false);
  }, 60000);
})();
