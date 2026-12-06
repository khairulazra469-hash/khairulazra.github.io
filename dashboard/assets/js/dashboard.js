/* Logika dashboard: nav aktif, jumlah desain dari Supabase, tahun footer */
(function () {
  var linkNav = document.querySelectorAll(".nav-side a[data-section]");
  var bagian = ["beranda", "keahlian", "proyek", "tentang", "kontak"]
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function tandaiAktif(id) {
    linkNav.forEach(function (a) {
      a.classList.toggle("active", a.dataset.section === id);
    });
  }

  if ("IntersectionObserver" in window && bagian.length) {
    var pengamat = new IntersectionObserver(function (entri) {
      entri.forEach(function (e) {
        if (e.isIntersecting) tandaiAktif(e.target.id);
      });
    }, { rootMargin: "-45% 0px -50% 0px" });

    bagian.forEach(function (bagianEl) { pengamat.observe(bagianEl); });
  }

  var elTahun = document.getElementById("tahun");
  if (elTahun) elTahun.textContent = new Date().getFullYear();

  /* Jumlah desain dibaca langsung dari Supabase (butuh tabel sudah ada). */
  var elJumlah = document.getElementById("statDesain");
  if (elJumlah && window.DashSupabase) {
    DashSupabase.jumlahDesain()
      .then(function (n) {
        elJumlah.innerHTML = n + ' <small>karya</small>';
        var catatan = document.getElementById("statDesainNote");
        if (catatan) catatan.textContent = n ? "Tersimpan di Supabase Storage" : "Belum ada upload";
      })
      .catch(function () {
        elJumlah.innerHTML = '&mdash;';
        var catatan = document.getElementById("statDesainNote");
        if (catatan) catatan.textContent = "Tabel desain belum siap";
      });
  }
})();
