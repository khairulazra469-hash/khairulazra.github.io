/* Portofolio: reveal saat scroll, spotlight kartu, penanda menu aktif */
(function () {
  "use strict";

  /* Reveal bertahap */
  var sasaran = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var pengamat = new IntersectionObserver(function (entri) {
      entri.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          pengamat.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    sasaran.forEach(function (el) { pengamat.observe(el); });
  } else {
    sasaran.forEach(function (el) { el.classList.add("in"); });
  }

  /* Spotlight mengikuti kursor di kartu karya */
  document.querySelectorAll(".card").forEach(function (kartu) {
    kartu.addEventListener("pointermove", function (ev) {
      var kotak = kartu.getBoundingClientRect();
      kartu.style.setProperty("--mx", (ev.clientX - kotak.left) + "px");
      kartu.style.setProperty("--my", (ev.clientY - kotak.top) + "px");
    });
  });

  /* Menu aktif mengikuti seksi yang terlihat */
  var tautanMenu = document.querySelectorAll(".menu a[data-sec]");
  var seksi = [];
  tautanMenu.forEach(function (a) {
    var el = document.getElementById(a.dataset.sec);
    if (el) seksi.push({ el: el, link: a });
  });

  if ("IntersectionObserver" in window && seksi.length) {
    var pengamatSeksi = new IntersectionObserver(function (entri) {
      entri.forEach(function (e) {
        if (!e.isIntersecting) return;
        tautanMenu.forEach(function (a) { a.removeAttribute("aria-current"); });
        var cocok = seksi.filter(function (s) { return s.el === e.target; })[0];
        if (cocok) cocok.link.setAttribute("aria-current", "location");
      });
    }, { rootMargin: "-40% 0px -50% 0px" });

    seksi.forEach(function (s) { pengamatSeksi.observe(s.el); });
  }

  var tahun = document.getElementById("tahun");
  if (tahun) tahun.textContent = new Date().getFullYear();
})();
