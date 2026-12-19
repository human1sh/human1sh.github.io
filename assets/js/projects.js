(function () {
  "use strict";
  var root = document.getElementById("projects");
  if (!root) return;
  var tiles = [].slice.call(root.querySelectorAll(".pj-tile"));
  var panels = [].slice.call(root.querySelectorAll(".pj-panel"));
  var stage = root.querySelector(".pj-stage");
  var chips = [].slice.call(root.querySelectorAll(".pj-skillchip"));
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var current = null;

  function panelFor(lane) { return root.querySelector('.pj-panel[data-lane="' + lane + '"]'); }

  function countUp(panel) {
    if (reduce) return;
    [].forEach.call(panel.querySelectorAll("[data-count]"), function (el) {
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

  function updateNav(panel) {
    var track = panel.querySelector(".pj-track");
    var nav = panel.querySelector(".pj-nav");
    var count = panel.querySelector(".pj-count");
    var cards = track.querySelectorAll(".pj-card");
    if (!cards.length) return;
    var noscroll = track.scrollWidth <= track.clientWidth + 2;
    if (noscroll) nav.setAttribute("data-noscroll", ""); else nav.removeAttribute("data-noscroll");
    var cw = cards[0].getBoundingClientRect().width + 16;
    var per = Math.max(1, Math.floor((track.clientWidth + 16) / cw));
    var first = Math.min(cards.length - 1, Math.round(track.scrollLeft / cw));
    var last = Math.min(cards.length, first + per);
    count.textContent = (first + 1) + "\u2013" + last + " of " + cards.length;
  }

  function select(lane, opts) {
    opts = opts || {};
    if (!panelFor(lane)) lane = "civil";
    if (current === lane && !opts.force) return;
    current = lane;
    tiles.forEach(function (t) {
      var on = t.getAttribute("data-lane") === lane;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      var on = p.getAttribute("data-lane") === lane;
      if (on) {
        p.hidden = false;
        p.style.animation = "none"; void p.offsetWidth; p.style.animation = "";
        p.querySelector(".pj-track").scrollLeft = 0;
        updateNav(p);
        if (!opts.silent) countUp(p);
      } else { p.hidden = true; }
    });
    if (!opts.noUrl && window.history && history.replaceState) {
      try {
        var u = new URL(window.location.href);
        u.searchParams.set("lane", lane);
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
    var track = p.querySelector(".pj-track");
    [].forEach.call(p.querySelectorAll(".pj-arrow"), function (b) {
      b.addEventListener("click", function () {
        var dir = parseInt(b.getAttribute("data-dir"), 10);
        var card = track.querySelector(".pj-card");
        var cw = card.getBoundingClientRect().width + 16;
        var per = Math.max(1, Math.floor((track.clientWidth + 16) / cw));
        track.scrollBy({ left: dir * cw * per, behavior: reduce ? "auto" : "smooth" });
      });
    });
    var raf = 0;
    track.addEventListener("scroll", function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; updateNav(p); });
    }, { passive: true });
  });
  window.addEventListener("resize", function () { var p = panelFor(current); if (p) updateNav(p); });

  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var on = !c.classList.contains("is-on");
      chips.forEach(function (x) { x.classList.remove("is-on"); });
      [].forEach.call(root.querySelectorAll(".pj-card"), function (card) { card.removeAttribute("data-match"); });
      if (on) {
        var s = c.getAttribute("data-skill");
        c.classList.add("is-on");
        stage.setAttribute("data-skill", s);
        [].forEach.call(root.querySelectorAll(".pj-card[data-skills]"), function (card) {
          if ((" " + card.getAttribute("data-skills") + " ").indexOf(" " + s + " ") > -1) card.setAttribute("data-match", "");
        });
      } else { stage.removeAttribute("data-skill"); }
    });
  });

  [].forEach.call(root.querySelectorAll(".pj-chip[data-jump]"), function (b) {
    b.addEventListener("click", function () {
      var card = document.getElementById("pj-" + b.getAttribute("data-jump"));
      if (!card) return;
      var panel = card.closest(".pj-panel");
      select(panel.getAttribute("data-lane"));
      requestAnimationFrame(function () {
        var track = panel.querySelector(".pj-track");
        track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: reduce ? "auto" : "smooth" });
        card.classList.add("pj-flash");
        setTimeout(function () { card.classList.remove("pj-flash"); }, 1400);
      });
    });
  });

  var lane = "civil";
  try { var q = new URLSearchParams(window.location.search).get("lane"); if (q && panelFor(q)) lane = q; } catch (e) {}
  select(lane, { silent: true, noUrl: true, force: true });

  if ("IntersectionObserver" in window) {
    var seen = false;
    new IntersectionObserver(function (es, obs) {
      es.forEach(function (e) { if (e.isIntersecting && !seen) { seen = true; var p = panelFor(current); if (p) countUp(p); obs.disconnect(); } });
    }, { threshold: 0.35 }).observe(stage);
  }
})();
