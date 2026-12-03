(function () {
  const cfg = window.ContentAutomatorConfig || {};
  let schedules = [];
  let selectedDateFilter = "";

  function loadSchedules() {
    try {
      const raw = localStorage.getItem(cfg.STORAGE_SCHEDULE_KEY);
      if (raw) {
        schedules = JSON.parse(raw);
      } else {
        schedules = [...(cfg.DEFAULT_SCHEDULES || [])];
        saveSchedules();
      }
    } catch (_) {
      schedules = [...(cfg.DEFAULT_SCHEDULES || [])];
    }
    return schedules;
  }

  function saveSchedules() {
    try {
      localStorage.setItem(cfg.STORAGE_SCHEDULE_KEY, JSON.stringify(schedules));
    } catch (_) {}
  }

  function addOrUpdateSchedule(item) {
    const idx = schedules.findIndex((s) => s.id === item.id);
    if (idx >= 0) {
      schedules[idx] = { ...schedules[idx], ...item };
    } else {
      schedules.unshift(item);
    }
    schedules.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    saveSchedules();
    renderAllScheduler();
  }

  function updateCaptionForSchedule(id, newCaption) {
    const target = schedules.find((s) => s.id === id);
    if (!target) return;
    target.caption = newCaption;
    saveSchedules();
    renderQueueList();
  }

  function toggleStatus(id) {
    const target = schedules.find((s) => s.id === id);
    if (!target) return;
    target.status = target.status === "published" ? "scheduled" : "published";
    saveSchedules();
    renderAllScheduler();
  }

  async function deleteSchedule(id) {
    const target = schedules.find((s) => s.id === id);
    schedules = schedules.filter((s) => s.id !== id);
    saveSchedules();
    renderAllScheduler();

    const mode = localStorage.getItem(cfg.STORAGE_MODE_KEY) || "demo";
    const webhookUrl = localStorage.getItem(cfg.STORAGE_WEBHOOK_KEY) || "";
    if (mode === "webhook" && webhookUrl.startsWith("http") && target) {
      try {
        await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "delete",
            id: target.id,
            posterDriveUrl: target.posterDriveUrl || "",
            pngFileId: target.pngFileId || "",
            slideFileId: target.slideFileId || ""
          })
        });
        if (window.showAppToast) {
          window.showAppToast("Data jadwal & file poster di Google Drive/Sheets ikut dihapus.");
        }
      } catch (_) {
        if (window.showAppToast) {
          window.showAppToast("Terhapus di lokal, namun gagal sinkron hapus ke cloud.");
        }
      }
    }
  }

  function renderCalendar(referenceDateStr) {
    const grid = document.getElementById("calendarGrid");
    const titleEl = document.getElementById("calMonthTitle");
    if (!grid) return;

    const refDate = referenceDateStr ? new Date(referenceDateStr + "T00:00:00") : new Date("2026-12-01T00:00:00");
    const year = refDate.getFullYear();
    const month = refDate.getMonth();

    const namaBulan = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    if (titleEl) {
      titleEl.textContent = `${namaBulan[month]} ${year}`;
    }

    const firstDay = new Date(year, month, 1).getDay();
    const startOffset = firstDay === 0 ? 6 : firstDay - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    grid.innerHTML = "";

    for (let i = 0; i < startOffset; i++) {
      const emptyCell = document.createElement("div");
      emptyCell.className = "cal-day empty";
      grid.appendChild(emptyCell);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      const dateStr = `${year}-${mm}-${dd}`;

      const itemsOnDay = schedules.filter((s) => s.tanggal === dateStr);
      const cell = document.createElement("div");
      cell.className = `cal-day ${itemsOnDay.length > 0 ? "has-post" : ""}`;
      if (selectedDateFilter === dateStr) {
        cell.style.outline = "2px solid #38bdf8";
      }

      const numSpan = document.createElement("span");
      numSpan.textContent = String(d);
      cell.appendChild(numSpan);

      if (itemsOnDay.length > 0) {
        const badgeWrap = document.createElement("div");
        badgeWrap.className = "cal-badges";
        itemsOnDay.slice(0, 2).forEach((it) => {
          const dot = document.createElement("span");
          dot.className = "plat-dot";
          dot.textContent = it.platform.slice(0, 2).toUpperCase();
          badgeWrap.appendChild(dot);
        });
        cell.appendChild(badgeWrap);
      }

      cell.onclick = () => {
        selectedDateFilter = selectedDateFilter === dateStr ? "" : dateStr;
        renderCalendar(dateStr);
        renderQueueList();
      };

      grid.appendChild(cell);
    }
  }

  function renderQueueList() {
    const listEl = document.getElementById("scheduleQueueList");
    const titleEl = document.getElementById("queueTitle");
    const statTerjadwal = document.getElementById("statTerjadwal");
    const statTayang = document.getElementById("statTayang");
    if (!listEl) return;

    const totalScheduled = schedules.filter((s) => s.status === "scheduled").length;
    const totalPublished = schedules.filter((s) => s.status === "published").length;
    if (statTerjadwal) statTerjadwal.textContent = `${totalScheduled} Terjadwal`;
    if (statTayang) statTayang.textContent = `${totalPublished} Tayang`;

    const filtered = selectedDateFilter
      ? schedules.filter((s) => s.tanggal === selectedDateFilter)
      : schedules;

    if (titleEl) {
      titleEl.textContent = selectedDateFilter
        ? `Antrean Publikasi (${selectedDateFilter}) — Klik tanggal lagi untuk semua`
        : "Daftar Antrean Publikasi Konten";
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="color:#94a3b8;font-size:0.8rem;padding:0.5rem;">Belum ada jadwal konten pada tanggal ini.</div>`;
      return;
    }

    listEl.innerHTML = "";
    filtered.forEach((item) => {
      const row = document.createElement("div");
      row.className = "queue-item";

      const info = document.createElement("div");
      info.className = "queue-info";
      info.style.flex = "1";

      const title = document.createElement("strong");
      title.textContent = `[${item.platform}] ${item.produk} (${item.harga})`;

      const meta = document.createElement("div");
      meta.className = "queue-meta";
      meta.textContent = `Jadwal: ${item.tanggal} • PIC: ${item.pic || "Tim OJT"} • ID: ${item.id}`;

      const snippet = document.createElement("div");
      snippet.className = "queue-snippet";
      const capShort = String(item.caption || "").replace(/\s+/g, " ").slice(0, 115);
      snippet.textContent = `Caption: "${capShort}${item.caption && item.caption.length > 115 ? "..." : ""}"`;

      info.appendChild(title);
      info.appendChild(meta);
      info.appendChild(snippet);

      const actions = document.createElement("div");
      actions.className = "queue-actions";

      const statusBadge = document.createElement("span");
      statusBadge.className = `status-tag ${item.status}`;
      statusBadge.textContent = item.status === "published" ? "Sudah Tayang" : "Terjadwal";

      const btnToggle = document.createElement("button");
      btnToggle.type = "button";
      btnToggle.className = "btn-mini";
      btnToggle.textContent = item.status === "published" ? "Batal Tayang" : "Tandai Tayang";
      btnToggle.onclick = () => toggleStatus(item.id);

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn-mini";
      btnDel.style.color = "#fca5a5";
      btnDel.textContent = "Hapus";
      btnDel.onclick = () => deleteSchedule(item.id);

      actions.appendChild(statusBadge);
      actions.appendChild(btnToggle);
      actions.appendChild(btnDel);

      row.appendChild(info);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function renderAllScheduler(refDate) {
    renderCalendar(refDate);
    renderQueueList();
  }

  function getSchedules() {
    return schedules;
  }

  window.ContentScheduler = {
    loadSchedules,
    addOrUpdateSchedule,
    updateCaptionForSchedule,
    renderAllScheduler,
    getSchedules
  };
})();
