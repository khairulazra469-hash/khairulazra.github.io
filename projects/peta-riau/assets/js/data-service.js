(function () {
  const cfg = window.PetaRiauConfig || {};
  const SUPABASE_URL = cfg.SUPABASE_URL;
  const SUPABASE_KEY = cfg.SUPABASE_KEY;
  const ADMIN_TOKEN_KEY = cfg.ADMIN_TOKEN_KEY || "peta_riau_admin_token";
  const ADMIN_EMAIL_KEY = cfg.ADMIN_EMAIL_KEY || "peta_riau_admin_email";
  const koordinatRiau = cfg.KOORDINAT_RIAU || {};

  function getAdminSession() {
    return {
      token: localStorage.getItem(ADMIN_TOKEN_KEY) || "",
      email: localStorage.getItem(ADMIN_EMAIL_KEY) || ""
    };
  }

  function setAdminSession(token, email) {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
      if (email) localStorage.setItem(ADMIN_EMAIL_KEY, email);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_EMAIL_KEY);
    }
  }

  async function loginAdmin(email, password) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || data.msg || "Login admin gagal.");
    }
    setAdminSession(data.access_token, data.user && data.user.email ? data.user.email : email);
    return data;
  }

  function logoutAdmin() {
    setAdminSession("", "");
  }

  async function fetchBatasWilayah() {
    const paths = cfg.BOUNDARY_PATHS || ["assets/data/riau_kabkota.geojson", "riau.geojson"];
    for (const p of paths) {
      try {
        const res = await fetch(`${p}?t=${Date.now()}`);
        if (res.ok) {
          return await res.json();
        }
      } catch (_) {}
    }
    return null;
  }

  async function fetchDataBencanaGeoJSON() {
    const paths = [cfg.GEOJSON_PATH, cfg.FALLBACK_GEOJSON_PATH].filter(Boolean);
    for (const p of paths) {
      try {
        const res = await fetch(`${p}?t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          const features = Array.isArray(json.features) ? json.features : [];
          return {
            hotspot: features.filter((f) => f && f.properties && f.properties.jenis === "kebakaran"),
            banjirSatelit: features.filter((f) => f && f.properties && f.properties.jenis === "banjir_satelit")
          };
        }
      } catch (_) {}
    }
    return { hotspot: [], banjirSatelit: [] };
  }

  async function fetchLaporanBanjirSupabase(tanggalStr = "") {
    let url = `${SUPABASE_URL}/rest/v1/laporan_banjir?select=*&order=created_at.desc`;
    if (tanggalStr && /^\d{4}-\d{2}-\d{2}$/.test(tanggalStr)) {
      const startIso = `${tanggalStr}T00:00:00.000Z`;
      const endIso = `${tanggalStr}T23:59:59.999Z`;
      url += `&created_at=gte.${encodeURIComponent(startIso)}&created_at=lte.${encodeURIComponent(endIso)}`;
    }

    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });
    if (!res.ok) {
      throw new Error(`Gagal memuat laporan banjir (HTTP ${res.status})`);
    }
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : []).map((r) => ({
      type: "Feature",
      properties: {
        id: r.id,
        jenis: "banjir",
        judul: r.judul || "Laporan Titik Banjir",
        wilayah: r.wilayah || "Kota Pekanbaru",
        keterangan: r.keterangan || "",
        radius_km: Number(r.radius_km) > 0 ? Number(r.radius_km) : 0.8,
        waktu: r.created_at
          ? new Date(r.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) + " WIB"
          : "-"
      },
      geometry: {
        type: "Point",
        coordinates: [Number(r.longitude), Number(r.latitude)]
      }
    }));
  }

  async function kirimLaporanBanjirSupabase(payload) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/laporan_banjir`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Prefer: "return=representation"
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Gagal menyimpan laporan (HTTP ${res.status})`);
    }
    return Array.isArray(data) ? data[0] : data;
  }

  async function hapusLaporanBanjirSupabase(id) {
    const { token } = getAdminSession();
    if (!token) {
      throw new Error("Sesi admin belum aktif.");
    }
    const res = await fetch(`${SUPABASE_URL}/rest/v1/laporan_banjir?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) {
      throw new Error(`Gagal menghapus laporan (HTTP ${res.status})`);
    }
    return true;
  }

  async function fetchCurahHujanRiau() {
    const entries = Object.entries(koordinatRiau).filter(([k]) => k !== "all" && koordinatRiau[k].center);
    const hasil = {};

    await Promise.all(
      entries.map(async ([nama, info]) => {
        const [lat, lon] = info.center;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation&timezone=Asia%2FJakarta`;
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const json = await res.json();
          const curr = json.current || {};
          hasil[nama] = {
            precip: typeof curr.precipitation === "number" ? curr.precipitation : 0,
            temp: typeof curr.temperature_2m === "number" ? curr.temperature_2m : undefined
          };
        } catch (_) {}
      })
    );

    return hasil;
  }

  window.PetaRiauData = {
    getAdminSession,
    loginAdmin,
    logoutAdmin,
    fetchBatasWilayah,
    fetchDataBencanaGeoJSON,
    fetchLaporanBanjirSupabase,
    kirimLaporanBanjirSupabase,
    hapusLaporanBanjirSupabase,
    fetchCurahHujanRiau
  };
})();
