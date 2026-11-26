/* ============================================================
   main.js — navigation, reveals, scramble text, rail progress,
   counters, cursor light. No dependencies.
   ============================================================ */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- nav state + active section ---------- */
  var nav = document.getElementById("siteNav");
  var sections = ["work", "journey", "expertise", "contact"].map(function (id) {
    return document.getElementById(id);
  });
  var links = Array.prototype.slice.call(document.querySelectorAll("#navLinks a[href^='#']"));

  function onScroll() {
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 24);
    // rail progress
    updateRail();
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { onScroll(); ticking = false; });
    }
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) {
          l.removeAttribute("aria-current");
          if (l.getAttribute("href") === "#" + en.target.id) l.setAttribute("aria-current", "true");
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    sections.forEach(function (s) { if (s) navObs.observe(s); });
  }

  /* ---------- reveal on scroll (staggered per section) ---------- */
  var rvs = Array.prototype.slice.call(document.querySelectorAll(".rv"));
  rvs.forEach(function (el) {
    var d = parseInt(el.getAttribute("data-rv-delay") || "0", 10);
    el.style.setProperty("--rv-delay", (d / 1000) + "s");
  });
  if ("IntersectionObserver" in window && !reduced) {
    var rvObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("shown");
          rvObs.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    rvs.forEach(function (el) { rvObs.observe(el); });
  } else {
    rvs.forEach(function (el) { el.classList.add("shown"); });
  }

  /* ---------- scramble-decode hero role words ---------- */
  var scramble = document.getElementById("scramble");
  if (scramble) {
    var words = [
      "artificial intelligence",
      "embedded systems",
      "optimization",
      "machine learning",
      "autonomous vehicles",
    ];
    var glyphs = "abcdefghijklmnopqrstuvwxyz<>/\\[]{}=+*·∑∂∇";
    var wi = 0;

    function scrambleTo(word) {
      var frame = 0;
      var total = 26;
      var queue = word.split("").map(function (ch, i) {
        return { ch: ch, start: Math.floor(i * 1.1), end: Math.floor(i * 1.1) + 8 + Math.floor(Math.random() * 8) };
      });
      function tick() {
        var out = "";
        var done = 0;
        for (var i = 0; i < queue.length; i++) {
          var q = queue[i];
          if (q.ch === " ") { out += " "; done++; continue; }
          if (frame >= q.end) { out += q.ch; done++; }
          else if (frame >= q.start) { out += glyphs[Math.floor(Math.random() * glyphs.length)]; }
          else { out += " "; }
        }
        scramble.textContent = out;
        if (done === queue.length) return;
        frame++;
        requestAnimationFrame(tick);
      }
      tick();
    }

    if (!reduced) {
      setInterval(function () {
        wi = (wi + 1) % words.length;
        scrambleTo(words[wi]);
      }, 4200);
    }
  }

  /* ---------- journey rail: progress line follows scroll ---------- */
  var rail = document.getElementById("rail");
  function updateRail() {
    if (!rail || reduced) return;
    var rect = rail.getBoundingClientRect();
    var vh = window.innerHeight;
    var p = (vh * 0.72 - rect.top) / rect.height;
    p = Math.max(0, Math.min(1, p));
    rail.style.setProperty("--rail-progress", (p * 100).toFixed(1) + "%");
  }
  updateRail();

  /* ---------- animated stats in case studies ---------- */
  var stats = Array.prototype.slice.call(document.querySelectorAll(".stat"));
  function countUp(el) {
    var to = parseInt(el.getAttribute("data-count"), 10);
    if (reduced) return; // element already shows the final number
    var t0 = null, dur = 1200;
    el.textContent = "0";
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * eased);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if ("IntersectionObserver" in window) {
    var stObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { countUp(en.target); stObs.unobserve(en.target); }
      });
    }, { threshold: 0.6 });
    stats.forEach(function (s) { stObs.observe(s); });
  }

  /* ---------- cursor light ---------- */
  var light = document.getElementById("cursorLight");
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (light && fine && !reduced) {
    var lx = window.innerWidth / 2, ly = window.innerHeight / 2;
    var tx = lx, ty = ly;
    window.addEventListener("pointermove", function (e) {
      tx = e.clientX; ty = e.clientY;
      light.classList.add("on");
    }, { passive: true });
    (function follow() {
      lx += (tx - lx) * 0.12;
      ly += (ty - ly) * 0.12;
      light.style.transform = "translate(" + lx.toFixed(1) + "px," + ly.toFixed(1) + "px)";
      requestAnimationFrame(follow);
    })();
  }

  /* ---------- footer year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());

  onScroll();
})();
