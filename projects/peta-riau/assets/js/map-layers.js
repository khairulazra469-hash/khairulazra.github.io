(function () {
  const cfg = window.PetaRiauConfig || {};
  const koordinatRiau = cfg.KOORDINAT_RIAU || {
    all: { center: [0.5071, 101.6500], zoom: 8 }
  };
  const kamusWilayah = cfg.KAMUS_WILAYAH || {};

  const map = L.map("map", { preferCanvas: true }).setView([0.5071, 101.6500], 8);

  const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    crossOrigin: true
  }).addTo(map);

  const satelitLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { attribution: "&copy; Esri", crossOrigin: true }
  );

  const layerBatas = L.layerGroup().addTo(map);
  const layerKebakaran = L.layerGroup().addTo(map);
  const layerBanjir = L.layerGroup().addTo(map);
  const layerBanjirSatelit = L.layerGroup().addTo(map);
  const layerHujan = L.layerGroup().addTo(map);
  const layerGPS = L.layerGroup().addTo(map);

  L.control.layers(
    { "Peta Jalan (OSM)": osmLayer, "Citra Satelit": satelitLayer },
    {
      "Batas Kab/Kota Riau": layerBatas,
      "Zona Kebakaran": layerKebakaran,
      "Zona Banjir": layerBanjir,
      "Banjir Satelit / Alert": layerBanjirSatelit,
      "Curah Hujan Se-Riau": layerHujan,
      "Lokasi GPS Saya": layerGPS
    }
  ).addTo(map);

  let boundaryFeatures = [];
  const markerRegistry = new Map();

  function normalisasiWilayah(nama) {
    if (!nama) return "Provinsi Riau";
    const kunci = nama.toString().trim().toLowerCase();
    return kamusWilayah[kunci] || nama.toString().trim();
  }

  function ekstrakNamaWilayahDariProps(props) {
    if (!props || typeof props !== "object") return null;
    const kandidat = [
      props.WADMKK, props.wadmkk, props.NAMOBJ, props.namobj,
      props.KAB_KOTA, props.kab_kota, props.kabupaten, props.kota,
      props.name, props.NAME, props.wilayah
    ];
    for (const val of kandidat) {
      if (val && typeof val === "string" && val.trim()) {
        const mapped = normalisasiWilayah(val);
        if (koordinatRiau[mapped]) return mapped;
      }
    }
    return null;
  }

  function deteksiWilayahDariKoordinat(lat, lon) {
    if (typeof turf !== "undefined" && Array.isArray(boundaryFeatures) && boundaryFeatures.length > 0) {
      try {
        const pt = turf.point([lon, lat]);
        for (const ft of boundaryFeatures) {
          if (ft.geometry && (ft.geometry.type === "Polygon" || ft.geometry.type === "MultiPolygon")) {
            if (turf.booleanPointInPolygon(pt, ft)) {
              const w = ekstrakNamaWilayahDariProps(ft.properties);
              if (w) return w;
            }
          }
        }
      } catch (_) {}
    }

    let terbaik = "Kota Pekanbaru";
    let jarakMin = Infinity;
    Object.entries(koordinatRiau).forEach(([nama, info]) => {
      if (nama === "all" || !info.center) return;
      const d = Math.pow(lat - info.center[0], 2) + Math.pow(lon - info.center[1], 2);
      if (d < jarakMin) {
        jarakMin = d;
        terbaik = nama;
      }
    });
    return terbaik;
  }

  function renderBatasWilayah(geojsonData) {
    layerBatas.clearLayers();
    boundaryFeatures = [];
    if (!geojsonData || !Array.isArray(geojsonData.features)) return;

    boundaryFeatures = geojsonData.features.filter(
      (f) => f && f.geometry && (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon")
    );

    L.geoJSON(geojsonData, {
      style: {
        color: "#38bdf8",
        weight: 1.5,
        opacity: 0.75,
        dashArray: "4 4",
        fillColor: "#38bdf8",
        fillOpacity: 0.04
      },
      onEachFeature: (feature, layer) => {
        const nama = ekstrakNamaWilayahDariProps(feature.properties) ||
          (feature.properties && (feature.properties.WADMKK || feature.properties.NAMOBJ || feature.properties.name)) ||
          "Wilayah Riau";

        layer.bindTooltip(nama, {
          sticky: true,
          className: "wilayah-tooltip"
        });

        layer.on({
          mouseover: (e) => {
            e.target.setStyle({ weight: 2.5, fillOpacity: 0.14 });
          },
          mouseout: (e) => {
            e.target.setStyle({ weight: 1.5, fillOpacity: 0.04 });
          },
          click: () => {
            if (koordinatRiau[nama]) {
              const sel = document.getElementById("filterWilayah");
              if (sel) sel.value = nama;
              if (typeof window.pilihWilayah === "function") {
                window.pilihWilayah(nama);
              }
            }
          }
        });
      }
    }).addTo(layerBatas);
  }

  function buatBufferTurf(lat, lon, radiusKm, warnaHex) {
    const r = Number(radiusKm) > 0 ? Number(radiusKm) : 0.8;
    if (typeof turf !== "undefined") {
      try {
        const buffered = turf.buffer(turf.point([lon, lat]), r, { units: "kilometers" });
        return L.geoJSON(buffered, {
          style: {
            color: warnaHex,
            weight: 2,
            opacity: 0.85,
            fillColor: warnaHex,
            fillOpacity: 0.22
          }
        });
      } catch (_) {}
    }
    return L.circle([lat, lon], {
      radius: r * 1000,
      color: warnaHex,
      weight: 2,
      fillColor: warnaHex,
      fillOpacity: 0.22
    });
  }

  function renderLayerHujan(dataHujanPerWilayah, wilayahTerpilih) {
    layerHujan.clearLayers();
    if (!dataHujanPerWilayah) return;

    Object.entries(koordinatRiau).forEach(([nama, info]) => {
      if (nama === "all" || !info.center) return;
      if (wilayahTerpilih && wilayahTerpilih !== "all" && nama !== wilayahTerpilih) return;

      const hujan = dataHujanPerWilayah[nama];
      if (!hujan) return;

      const curah = Number(hujan.precip ?? 0);
      const warna = curah >= 10 ? "#ef4444" : curah >= 2 ? "#f59e0b" : "#38bdf8";
      const radiusMeter = curah >= 10 ? 9000 : curah >= 2 ? 7000 : 5000;

      const circle = L.circle(info.center, {
        radius: radiusMeter,
        color: warna,
        weight: 1.5,
        fillColor: warna,
        fillOpacity: 0.14
      });

      circle.bindPopup(
        `<strong>Curah Hujan: ${nama}</strong><br>` +
        `Intensitas: <b>${curah.toFixed(1)} mm/jam</b><br>` +
        `Suhu: ${hujan.temp !== undefined ? hujan.temp + "°C" : "-"}`
      );
      circle.addTo(layerHujan);
    });
  }

  function renderKejadian({ fiturHotspot = [], fiturBanjir = [], fiturBanjirSatelit = [], wilayahTerpilih = "all", isAdmin = false, onDeleteFlood = null }) {
    layerKebakaran.clearLayers();
    layerBanjir.clearLayers();
    layerBanjirSatelit.clearLayers();
    markerRegistry.clear();

    const cocokWilayah = (ft) => {
      if (!wilayahTerpilih || wilayahTerpilih === "all") return true;
      const w = normalisasiWilayah(ft.properties && ft.properties.wilayah);
      return w === wilayahTerpilih;
    };

    const hsFiltered = fiturHotspot.filter(cocokWilayah);
    const flFiltered = fiturBanjir.filter(cocokWilayah);
    const satFiltered = fiturBanjirSatelit.filter(cocokWilayah);

    hsFiltered.forEach((ft, idx) => {
      const coords = ft.geometry && ft.geometry.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const [lon, lat] = [Number(coords[0]), Number(coords[1])];
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;

      const props = ft.properties || {};
      const key = `hs-${idx}`;
      const buf = buatBufferTurf(lat, lon, props.radius_km || 1.5, "#ef4444");
      const marker = L.circleMarker([lat, lon], {
        radius: 6,
        color: "#ffffff",
        weight: 1.5,
        fillColor: "#ef4444",
        fillOpacity: 0.95
      });

      const popupHtml =
        `<div><strong style="color:#f87171;">${props.judul || "Titik Hotspot"}</strong><br>` +
        `<small>Wilayah: ${props.wilayah || "-"} | ${props.waktu || "-"}</small><br>` +
        `<p style="margin-top:4px;">${props.keterangan || ""}</p></div>`;

      buf.bindPopup(popupHtml);
      marker.bindPopup(popupHtml);
      buf.addTo(layerKebakaran);
      marker.addTo(layerKebakaran);
      markerRegistry.set(key, { lat, lon, layer: marker });
    });

    flFiltered.forEach((ft) => {
      const coords = ft.geometry && ft.geometry.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const [lon, lat] = [Number(coords[0]), Number(coords[1])];
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;

      const props = ft.properties || {};
      const key = props.id !== undefined ? `fl-${props.id}` : `fl-${lat}-${lon}`;
      const buf = buatBufferTurf(lat, lon, props.radius_km || 0.8, "#3b82f6");
      const marker = L.circleMarker([lat, lon], {
        radius: 7,
        color: "#ffffff",
        weight: 1.5,
        fillColor: "#3b82f6",
        fillOpacity: 0.95
      });

      const hapusBtn = isAdmin && props.id !== undefined && typeof onDeleteFlood === "function"
        ? `<br><button onclick="window.__hapusLaporanSupabase(${props.id})" style="margin-top:6px;background:#ef4444;color:#fff;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;">Hapus Laporan</button>`
        : "";

      const popupHtml =
        `<div><strong style="color:#60a5fa;">${props.judul || "Laporan Banjir"}</strong><br>` +
        `<small>Wilayah: ${props.wilayah || "-"} | ${props.waktu || "-"}</small><br>` +
        `<p style="margin-top:4px;">${props.keterangan || ""}</p>${hapusBtn}</div>`;

      buf.bindPopup(popupHtml);
      marker.bindPopup(popupHtml);
      buf.addTo(layerBanjir);
      marker.addTo(layerBanjir);
      markerRegistry.set(key, { lat, lon, layer: marker });
    });

    satFiltered.forEach((ft, idx) => {
      const coords = ft.geometry && ft.geometry.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return;
      const [lon, lat] = [Number(coords[0]), Number(coords[1])];
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;

      const props = ft.properties || {};
      const key = `sat-${idx}`;
      const buf = buatBufferTurf(lat, lon, props.radius_km || 2.5, "#06b6d4");
      const marker = L.circleMarker([lat, lon], {
        radius: 7,
        color: "#ffffff",
        weight: 1.5,
        fillColor: "#06b6d4",
        fillOpacity: 0.95
      });

      const popupHtml =
        `<div><strong style="color:#22d3ee;">${props.judul || "Peringatan Banjir Satelit"}</strong><br>` +
        `<small>Wilayah: ${props.wilayah || "-"} | ${props.waktu || "-"}</small><br>` +
        `<p style="margin-top:4px;">${props.keterangan || ""}</p></div>`;

      buf.bindPopup(popupHtml);
      marker.bindPopup(popupHtml);
      buf.addTo(layerBanjirSatelit);
      marker.addTo(layerBanjirSatelit);
      markerRegistry.set(key, { lat, lon, layer: marker });
    });

    return {
      hotspotCount: hsFiltered.length,
      banjirCount: flFiltered.length,
      satelitCount: satFiltered.length,
      hotspotList: hsFiltered.map((ft, i) => ({ key: `hs-${i}`, type: "fire", props: ft.properties || {} })),
      banjirList: flFiltered.map((ft) => ({
        key: ft.properties && ft.properties.id !== undefined ? `fl-${ft.properties.id}` : `fl-${ft.geometry.coordinates[1]}-${ft.geometry.coordinates[0]}`,
        type: "flood",
        props: ft.properties || {}
      })),
      satelitList: satFiltered.map((ft, i) => ({ key: `sat-${i}`, type: "sat", props: ft.properties || {} }))
    };
  }

  function fokusKeWilayah(wilayah) {
    const info = koordinatRiau[wilayah] || koordinatRiau.all;
    if (!info) return;
    if (info.bounds && Array.isArray(info.bounds) && info.bounds.length === 4) {
      const [south, north, west, east] = info.bounds;
      map.fitBounds([[south, west], [north, east]], { padding: [24, 24], maxZoom: info.zoom || 11 });
    } else {
      map.setView(info.center, info.zoom || 8);
    }
  }

  function fokusKeMarker(key) {
    const item = markerRegistry.get(key);
    if (!item) return;
    map.setView([item.lat, item.lon], Math.max(map.getZoom(), 13));
    if (item.layer && typeof item.layer.openPopup === "function") {
      item.layer.openPopup();
    }
  }

  function tampilkanMarkerGPS(lat, lon, akurasiMeter) {
    layerGPS.clearLayers();
    const marker = L.circleMarker([lat, lon], {
      radius: 8,
      color: "#ffffff",
      weight: 2,
      fillColor: "#10b981",
      fillOpacity: 1
    });
    const akurasiTxt = akurasiMeter ? `<br><small>Akurasi: ±${Math.round(akurasiMeter)} m</small>` : "";
    marker.bindPopup(`<strong>Posisi GPS Anda</strong><br>${lat.toFixed(6)}, ${lon.toFixed(6)}${akurasiTxt}`).addTo(layerGPS);
    map.setView([lat, lon], 14);
    marker.openPopup();
  }

  window.PetaRiauMap = {
    map,
    normalisasiWilayah,
    deteksiWilayahDariKoordinat,
    renderBatasWilayah,
    renderLayerHujan,
    renderKejadian,
    fokusKeWilayah,
    fokusKeMarker,
    tampilkanMarkerGPS
  };
})();
