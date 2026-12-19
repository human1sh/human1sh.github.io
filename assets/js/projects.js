(function () {
  "use strict";
  var root = document.getElementById("projects");
  if (!root) return;
  var tiles = [].slice.call(root.querySelectorAll(".pj-tile"));
  var panels = [].slice.call(root.querySelectorAll(".pj-panel"));
  var stage = root.querySelector(".pj-stage");
  var chips = [].slice.call(root.querySelectorAll(".pj-skillchip"));
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lane = null;

  function panelFor(l) { return root.querySelector('.pj-panel[data-lane="' + l + '"]'); }

  function countUp(scope) {
    if (reduce) return;
    [].forEach.call(scope.querySelectorAll("[data-count]"), function (el) {
      var target = parseFloat(el.getAttribute("data-count"));
      var dec = parseInt(el.getAttribute("data-dec") || "0", 10);
      var pre = el.getAttribute("data-prefix") || "";
      var suf = el.getAttribute("data-suffix") || "";
      if (!el.getAttribute("data-final")) el.setAttribute("data-final", el.textContent);
      var final = el.getAttribute("data-final");
      var token = (el._pjToken = (el._pjToken || 0) + 1);
      var t0 = null, dur = 900;
      function step(ts) {
        if (el._pjToken !== token) return;
        if (t0 === null) t0 = ts;
        var p = Math.min((ts - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
        el.textContent = p < 1 ? pre + (target * e).toFixed(dec) + suf : final;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  function showProject(panel, slug, silent) {
    var spots = [].slice.call(panel.querySelectorAll(".pj-spot"));
    var idx = 0;
    spots.forEach(function (s, i) { if (s.getAttribute("data-slug") === slug) idx = i; });
    spots.forEach(function (s, i) {
      var on = i === idx;
      if (on && s.hidden) { s.hidden = false; s.style.animation = "none"; void s.offsetWidth; s.style.animation = ""; }
      else if (!on) { s.hidden = true; }
    });
    [].forEach.call(panel.querySelectorAll(".pj-rail-item[data-slug]"), function (b) {
      var on = b.getAttribute("data-slug") === spots[idx].getAttribute("data-slug");
      b.classList.toggle("is-current", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    panel.setAttribute("data-cur", spots[idx].getAttribute("data-slug"));
    panel.querySelector(".pj-count").textContent = spots.length > 1 ? (idx + 1) + " of " + spots.length : "";
    var nav = panel.querySelector(".pj-nav");
    if (spots.length > 1) nav.removeAttribute("data-single"); else nav.setAttribute("data-single", "");
    if (!silent) countUp(spots[idx]);
    return spots[idx];
  }

  function select(l, opts) {
    opts = opts || {};
    if (!panelFor(l)) l = "civil";
    if (lane === l && !opts.force) return;
    lane = l;
    tiles.forEach(function (t) {
      var on = t.getAttribute("data-lane") === l;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      var on = p.getAttribute("data-lane") === l;
      if (on) {
        p.hidden = false;
        p.style.animation = "none"; void p.offsetWidth; p.style.animation = "";
        var first = p.querySelector(".pj-spot").getAttribute("data-slug");
        var spot = showProject(p, opts.slug || first, opts.silent);
        spot.hidden = false;
      } else { p.hidden = true; }
    });
    if (!opts.noUrl && window.history && history.replaceState) {
      try {
        var u = new URL(window.location.href);
        u.searchParams.set("lane", l);
        history.replaceState(null, "", u.pathname + u.search + u.hash);
      } catch (e) {}
    }
  }

  tiles.forEach(function (t, i) {
    t.addEventListener("click", function () { select(t.getAttribute("data-lane")); });
    t.addEventListener("keydown", function (ev) {
      var d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      ev.preventDefault();
      var n = tiles[(i + d + tiles.length) % tiles.length];
      n.focus(); select(n.getAttribute("data-lane"));
    });
  });

  panels.forEach(function (p) {
    [].forEach.call(p.querySelectorAll(".pj-rail-item[data-slug]"), function (b) {
      b.addEventListener("click", function () { showProject(p, b.getAttribute("data-slug")); });
    });
    [].forEach.call(p.querySelectorAll(".pj-arrow"), function (b) {
      b.addEventListener("click", function () {
        var slugs = [].map.call(p.querySelectorAll(".pj-spot"), function (s) { return s.getAttribute("data-slug"); });
        var i = slugs.indexOf(p.getAttribute("data-cur"));
        var d = parseInt(b.getAttribute("data-dir"), 10);
        showProject(p, slugs[(i + d + slugs.length) % slugs.length]);
      });
    });
  });

  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var on = !c.classList.contains("is-on");
      chips.forEach(function (x) { x.classList.remove("is-on"); });
      [].forEach.call(root.querySelectorAll("[data-match]"), function (n) { n.removeAttribute("data-match"); });
      [].forEach.call(root.querySelectorAll(".pj-skill"), function (n) { n.classList.remove("is-hot"); });
      if (on) {
        var s = c.getAttribute("data-skill");
        c.classList.add("is-on");
        stage.setAttribute("data-skill", s);
        [].forEach.call(root.querySelectorAll(".pj-rail-item[data-skills]"), function (n) {
          if ((" " + n.getAttribute("data-skills") + " ").indexOf(" " + s + " ") > -1) n.setAttribute("data-match", "");
        });
        [].forEach.call(root.querySelectorAll(".pj-skill"), function (n) {
          if (n.textContent.toLowerCase() === s) n.classList.add("is-hot");
        });
      } else { stage.removeAttribute("data-skill"); }
    });
  });

  [].forEach.call(root.querySelectorAll(".pj-chip[data-jump]"), function (b) {
    b.addEventListener("click", function () {
      var spot = document.getElementById("pj-" + b.getAttribute("data-jump"));
      if (!spot) return;
      var panel = spot.closest(".pj-panel");
      select(panel.getAttribute("data-lane"), { slug: spot.getAttribute("data-slug"), force: true });
      showProject(panel, spot.getAttribute("data-slug"));
      spot.classList.add("pj-flash");
      setTimeout(function () { spot.classList.remove("pj-flash"); }, 1400);
      var top = root.querySelector(".pj-tiles").getBoundingClientRect().top;
      if (top < 0 || top > 200) root.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  });

  var start = "civil";
  try { var q = new URLSearchParams(window.location.search).get("lane"); if (q && panelFor(q)) start = q; } catch (e) {}
  select(start, { silent: true, noUrl: true, force: true });

  if ("IntersectionObserver" in window) {
    var seen = false;
    new IntersectionObserver(function (es, obs) {
      es.forEach(function (e) {
        if (e.isIntersecting && !seen) {
          seen = true;
          var p = panelFor(lane), s = p && p.querySelector(".pj-spot:not([hidden])");
          if (s) countUp(s);
          obs.disconnect();
        }
      });
    }, { threshold: 0.35 }).observe(stage);
  }
})();
