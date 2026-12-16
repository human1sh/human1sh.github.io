/* ==========================================================================
   RADAR-HSI — Doppler-AIS Primer, Slick Physics Gate & Band-Pruning Lab
   ========================================================================== */
(function () {
  "use strict";

  const katexCache = new Map();
  function tex(expr) {
    if (!window.katex) return expr;
    if (katexCache.has(expr)) return katexCache.get(expr);
    try {
      const html = window.katex.renderToString(expr, { throwOnError: false });
      katexCache.set(expr, html);
      return html;
    } catch {
      return expr;
    }
  }

  /* ========================================================================
     1. Interactive Primer 1: SAR Doppler Azimuth Shift & AIS Matching
     ======================================================================== */
  function initDopplerPrimer() {
    const canvas = document.getElementById("rh-primer-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const speedSlider = document.getElementById("rh-speed-slider");
    const speedVal = document.getElementById("rh-speed-val");
    const modeBtns = document.querySelectorAll("[data-rh-mode]");
    const stShift = document.getElementById("rh-st-shift");
    const stNaive = document.getElementById("rh-st-naive");
    const stOurs = document.getElementById("rh-st-ours");

    let mode = "fleet"; // fleet | dark | spoof
    let knots = parseFloat(speedSlider ? speedSlider.value : "9.5");

    function render() {
      const w = canvas.width;
      const h = canvas.height;
      const half = Math.floor(w / 2);
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = "#070b14";
      ctx.fillRect(0, 0, w, h);

      // Azimuth shift in meters: ~ (R/V) * v_r, typical EOS-04 R/V ~ 85 s, 1 kn = 0.5144 m/s
      const shiftM = Math.round(knots * 0.5144 * 85);
      const shiftPx = Math.min(54, Math.max(4, shiftM * 0.11));

      const panels = [
        { x0: 0, title: "Naive Nearest-Neighbor", isOurs: false },
        { x0: half + 1, title: "Doppler-Compensated Hungarian", isOurs: true }
      ];

      panels.forEach((p) => {
        const pw = half - 1;
        ctx.fillStyle = "#0a1322";
        ctx.fillRect(p.x0, 28, pw, h - 28);

        // Ocean radar grid
        ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
        ctx.lineWidth = 1;
        for (let y = 52; y < h - 10; y += 26) {
          ctx.beginPath();
          ctx.moveTo(p.x0 + 8, y);
          ctx.lineTo(p.x0 + pw - 8, y);
          ctx.stroke();
        }

        const cx = p.x0 + pw * 0.45;
        const cy = 28 + (h - 28) * 0.52;

        // Cooperative moving cargo vessel: AIS ping at (cx, cy), SAR echo shifted in azimuth (cx + shiftPx)
        const sarX = cx + shiftPx;
        const sarY = cy;

        // AIS Beacon (green ring)
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.stroke();

        // SAR Echo (bright white/cyan diamond)
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.moveTo(sarX, sarY - 6);
        ctx.lineTo(sarX + 6, sarY);
        ctx.lineTo(sarX, sarY + 6);
        ctx.lineTo(sarX - 6, sarY);
        ctx.closePath();
        ctx.fill();

        if (!p.isOurs) {
          // Naive fails when shiftPx > 16
          if (shiftPx > 16) {
            ctx.strokeStyle = "#f43f5e";
            ctx.lineWidth = 1.8;
            ctx.strokeRect(sarX - 14, sarY - 14, 28, 28);
            ctx.fillStyle = "#fda4af";
            ctx.font = "600 10.5px 'JetBrains Mono', monospace";
            ctx.fillText("FALSE DARK HIT", sarX - 36, sarY - 22);
          } else {
            ctx.strokeStyle = "#34d399";
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(sarX, sarY);
            ctx.stroke();
          }
        } else {
          // Doppler vector bridges AIS -> SAR echo
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(sarX, sarY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#7dd3fc";
          ctx.font = "600 10.5px 'JetBrains Mono', monospace";
          ctx.fillText("MATCHED (Δy OK)", cx - 10, sarY - 22);
        }

        if (mode === "dark") {
          // True uncooperative dark tanker (no AIS ping)
          const dx = p.x0 + pw * 0.25;
          const dy = h - 42;
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.arc(dx, dy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 1.8;
          ctx.strokeRect(dx - 12, dy - 12, 24, 24);
          ctx.fillStyle = "#fcd34d";
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          ctx.fillText("TRUE DARK HULL", dx + 16, dy + 4);
        } else if (mode === "spoof") {
          // Spoofed ghost AIS ping (no SAR hull)
          const sx = p.x0 + pw * 0.24;
          const sy = h - 42;
          ctx.strokeStyle = "#a78bfa";
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = p.isOurs ? "#c4b5fd" : "#94a3b8";
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          ctx.fillText(p.isOurs ? "SPOOF GHOST (100%)" : "MISSED SPOOF (13.6%)", sx + 14, sy + 4);
        }

        // Panel Header
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fillRect(p.x0, 0, pw, 28);
        ctx.fillStyle = p.isOurs ? "#38bdf8" : "#f43f5e";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(p.title, p.x0 + 10, 18);
      });

      ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
      ctx.fillRect(half, 0, 1, h);

      if (speedVal) speedVal.textContent = knots.toFixed(1) + " kn";
      if (stShift) stShift.innerHTML = "Shift " + tex("\\Delta y \\approx " + shiftM + "\\,\\text{m}");
      if (stNaive) stNaive.textContent = "Naive F1: 0.368 (65.4% False-Dark)";
      if (stOurs) stOurs.textContent = "Doppler-Hungarian F1: 1.000";
    }

    if (speedSlider) {
      speedSlider.addEventListener("input", () => {
        knots = parseFloat(speedSlider.value);
        render();
      });
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        modeBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        mode = btn.getAttribute("data-rh-mode") || "fleet";
        render();
      });
    });

    render();
    window.addEventListener("load", render);
  }

  /* ========================================================================
     2. Switchable Diagnostic Figures in Outcomes
     ======================================================================== */
  function initFigureTabs() {
    const tabs = document.querySelectorAll("[data-rh-fig]");
    const plate = document.getElementById("rh-outcome-plate");
    const img = document.getElementById("rh-outcome-img");
    const cap = document.getElementById("rh-outcome-cap");
    if (!tabs.length || !img || !cap) return;

    const figs = {
      mumbai: {
        src: "../../images/projects/readme/radar-hsi/01_aoi_multimodal_overview.webp",
        title: "Mumbai & Arabian Sea Multi-Sensor Overview (EOS-04 SAR + EOS-06 OCM-3)",
        alt: "Mumbai and Arabian Sea multi-sensor EOS-04 SAR and EOS-06 OCM-3 overview",
        cap: "Mumbai & Arabian Sea (3,255 km²): ISRO EOS-04 Dual-Pol SAR (20 m) fused with EOS-06 OCM-3 10-band spectroscopy under leak-free 5×5 spatial blocks."
      },
      ais: {
        src: "../../images/projects/readme/radar-hsi/03_dark_vessel_ais_correlation.webp",
        title: "Doppler-Compensated AIS Dark-Vessel Matching (F1 = 1.000)",
        alt: "Doppler-compensated AIS dark-vessel matching over Mumbai SAR hulls",
        cap: "Doppler-Compensated AIS Correlation: Lifts dark-vessel F1 from 0.368 (naive nearest-neighbor) to 1.000 across 99 verified SAR hulls."
      },
      andaman: {
        src: "../../images/projects/readme/radar-hsi/09_andaman_zeroshot_mda_panel.webp",
        title: "Zero-Shot Andaman & Malacca Maritime Domain Awareness Panel",
        alt: "Zero-shot Andaman and Malacca Strait maritime domain awareness panel",
        cap: "Zero-Shot Andaman Transfer (2,474 km²): Rejects 31/42 calm-water lookalikes via Bragg/OCM-3 gating while documenting coastal-regime domain shift."
      }
    };

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-rh-fig");
        const cfg = figs[key];
        if (!cfg) return;
        tabs.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        img.src = cfg.src;
        img.alt = cfg.alt;
        if (plate) plate.setAttribute("data-title", cfg.title);
        cap.textContent = cfg.cap;
      });
    });
  }

  /* ========================================================================
     3. Simulation Lab: Oil-Slick Physics Gate & Band-Pruning Explorer
     ======================================================================== */
  const AOIS = {
    andaman: {
      name: "Andaman & Malacca (Zero-Shot)",
      area: "2,474 km²",
      darkSpots: 42,
      rejected: 31,
      verified: 11,
      vessels: "8 CNN (17 CFAR)",
      chlCorr: "r = 0.831 · SAD 0.053"
    },
    mumbai: {
      name: "Mumbai Arabian Sea (WNC)",
      area: "3,255 km²",
      darkSpots: 9,
      rejected: 7,
      verified: 2,
      vessels: "99 CNN (141 CFAR)",
      chlCorr: "r = 0.777 · ACE 0.873"
    }
  };

  function initSlickGateLab() {
    const canvas = document.getElementById("rh-gate-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const aoiBtns = document.querySelectorAll("[data-aoi-key]");
    const telArea = document.getElementById("rh-tel-area");
    const telSpots = document.getElementById("rh-tel-spots");
    const telVessels = document.getElementById("rh-tel-vessels");
    const telChl = document.getElementById("rh-tel-chl");

    let aoiKey = "andaman";

    function draw() {
      const a = AOIS[aoiKey];
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#080c17";
      ctx.fillRect(0, 0, w, h);

      // Draw dark-spot patches: rejected (muted slate/blue) vs verified slicks (amber/coral)
      const cols = aoiKey === "andaman" ? 7 : 3;
      const rows = Math.ceil(a.darkSpots / cols);
      const cellW = (w - 40) / cols;
      const cellH = (h - 56) / rows;

      for (let i = 0; i < a.darkSpots; i++) {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const cx = 20 + c * cellW + cellW * 0.5;
        const cy = 38 + r * cellH + cellH * 0.5;
        const isVerified = i < a.verified;

        ctx.fillStyle = isVerified ? "rgba(245, 158, 11, 0.28)" : "rgba(100, 116, 139, 0.18)";
        ctx.strokeStyle = isVerified ? "#f59e0b" : "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = isVerified ? 2 : 1;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.min(22, cellW * 0.32), Math.min(13, cellH * 0.3), 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fillRect(0, 0, w, 28);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText(`${a.name} · ${a.rejected}/${a.darkSpots} Calm-Water Lookalikes Rejected`, 12, 18);

      if (telArea) telArea.innerHTML = `<span class="rh-tel-label">Joint Ocean</span><span class="rh-tel-val">${a.area}</span><span class="rh-tel-sub">EOS-04 + OCM-3</span>`;
      if (telSpots) telSpots.innerHTML = `<span class="rh-tel-label">Slick Alerts</span><span class="rh-tel-val">${a.verified} / ${a.darkSpots}</span><span class="rh-tel-sub">${a.rejected} lookalikes cut</span>`;
      if (telVessels) telVessels.innerHTML = `<span class="rh-tel-label">Verified Hulls</span><span class="rh-tel-val">${a.vessels}</span><span class="rh-tel-sub">Dual-Pol CNN</span>`;
      if (telChl) telChl.innerHTML = `<span class="rh-tel-label">ISRO CHL Gate</span><span class="rh-tel-val">${a.chlCorr}</span><span class="rh-tel-sub">Zero-shot physics</span>`;
    }

    aoiBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        aoiBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        aoiKey = btn.getAttribute("data-aoi-key") || "andaman";
        draw();
      });
    });

    draw();
  }

  function initBandPruningChart() {
    const canvas = document.getElementById("rh-band-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const configs = [
      { label: "All 10", acc: 91.50, color: "#94a3b8" },
      { label: "Top-8 Lrn", acc: 91.60, color: "#38bdf8" },
      { label: "Top-6 Lrn", acc: 91.56, color: "#34d399" },
      { label: "Top-6 Uni", acc: 58.58, color: "#f43f5e" },
      { label: "Top-4 Lrn", acc: 43.45, color: "#f59e0b" }
    ];

    const w = canvas.width;
    const h = canvas.height;
    const pad = { l: 38, r: 16, t: 22, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = "#080c17";
    ctx.fillRect(0, 0, w, h);

    const barW = pw / configs.length - 14;
    configs.forEach((c, i) => {
      const x = pad.l + i * (pw / configs.length) + 7;
      const bh = (c.acc / 100) * ph;
      const y = pad.t + ph - bh;

      ctx.fillStyle = c.color;
      ctx.fillRect(x, y, barW, bh);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 10.5px 'JetBrains Mono', monospace";
      ctx.fillText(c.acc.toFixed(1) + "%", x + 2, y - 6);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 10px 'JetBrains Mono', monospace";
      ctx.fillText(c.label, x, h - 14);
    });
  }

  /* ========================================================================
     4. Interactive 10-Band OCM-3 Ocean-Color Spectroscopy Explorer
     ======================================================================== */
  function initSpecExplorer() {
    const canvas = document.getElementById("rh-spec-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const btns = document.querySelectorAll("[data-spec-regime]");
    const st1 = document.getElementById("rh-spec-st1");
    const st2 = document.getElementById("rh-spec-st2");
    const st3 = document.getElementById("rh-spec-st3");

    const BANDS = [412, 443, 490, 510, 555, 566, 620, 670, 681, 710];
    const TOP6 = new Set([412, 443, 490, 510, 555, 620]);

    const REGIMES = {
      mumbai: {
        vals: [0.0042, 0.0058, 0.0086, 0.0102, 0.0148, 0.0141, 0.0094, 0.0061, 0.0058, 0.0032],
        color: "#f59e0b",
        s1: "Regime: Turbid Case-2 Shelf (Mumbai)",
        s2: "Peak: 555 nm (Suspended Sediment Scatter)",
        s3: "Unmixing: 62% TSM · 28% CHL · 10% Clear"
      },
      andaman: {
        vals: [0.0118, 0.0109, 0.0074, 0.0051, 0.0028, 0.0024, 0.0011, 0.0007, 0.0006, 0.0004],
        color: "#38bdf8",
        s1: "Regime: Oligotrophic Open Ocean (Andaman)",
        s2: "Peak: 412–443 nm (Deep Blue Rayleigh Water)",
        s3: "Unmixing: 88% Clear · 9% CHL · 3% TSM (r = 0.831)"
      },
      bloom: {
        vals: [0.0031, 0.0026, 0.0048, 0.0069, 0.0112, 0.0105, 0.0042, 0.0025, 0.0064, 0.0029],
        color: "#34d399",
        s1: "Regime: Phytoplankton Chlorophyll Bloom",
        s2: "FLH Spike: 681 nm Fluorescence Peak (443 nm dip)",
        s3: "Unmixing: 74% CHL · 18% TSM · 8% Clear (Rejected by Slick Gate)"
      },
      slick: {
        vals: [0.0022, 0.0024, 0.0027, 0.0028, 0.0030, 0.0029, 0.0024, 0.0020, 0.0019, 0.0016],
        color: "#f43f5e",
        s1: "Regime: Marine Hydrocarbon / Oil-Slick Damped",
        s2: "Flat Broadband Attenuation + Low SAR σ⁰_HH",
        s3: "ACE Anomaly Score: 0.873 · Verified Pollution Alert"
      }
    };

    let active = "mumbai";

    function draw() {
      const r = REGIMES[active];
      const w = canvas.width;
      const h = canvas.height;
      const pad = { l: 54, r: 24, t: 26, b: 36 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#080c17";
      ctx.fillRect(0, 0, w, h);

      const sx = (i) => pad.l + (i / (BANDS.length - 1)) * pw;
      const sy = (v) => pad.t + (1 - v / 0.0165) * ph;

      // Highlight Top-6 Learned bands
      BANDS.forEach((wl, i) => {
        const x = sx(i);
        if (TOP6.has(wl)) {
          ctx.fillStyle = "rgba(52, 211, 153, 0.07)";
          ctx.fillRect(x - 16, pad.t, 32, ph);
        }
        ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, pad.t);
        ctx.lineTo(x, h - pad.b);
        ctx.stroke();

        ctx.fillStyle = TOP6.has(wl) ? "#6ee7b7" : "#94a3b8";
        ctx.font = "500 10.5px 'JetBrains Mono', monospace";
        ctx.fillText(wl + "", x - 11, h - 14);
      });

      // Area under curve
      ctx.fillStyle = r.color + "26";
      ctx.beginPath();
      ctx.moveTo(sx(0), h - pad.b);
      r.vals.forEach((v, i) => ctx.lineTo(sx(i), sy(v)));
      ctx.lineTo(sx(BANDS.length - 1), h - pad.b);
      ctx.closePath();
      ctx.fill();

      // Spectral curve
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      r.vals.forEach((v, i) => {
        if (i === 0) ctx.moveTo(sx(i), sy(v));
        else ctx.lineTo(sx(i), sy(v));
      });
      ctx.stroke();

      // Nodes
      r.vals.forEach((v, i) => {
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(sx(i), sy(v), 4.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Legend
      ctx.fillStyle = "#6ee7b7";
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      ctx.fillText("Shaded = Top-6 Learned Bands (91.56% acc)", pad.l + 6, 16);
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Rrs (sr⁻¹)", 6, pad.t + 8);

      if (st1) st1.textContent = r.s1;
      if (st2) st2.textContent = r.s2;
      if (st3) st3.textContent = r.s3;
    }

    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        btns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        active = btn.getAttribute("data-spec-regime") || "mumbai";
        draw();
      });
    });

    draw();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initDopplerPrimer();
    initFigureTabs();
    initSlickGateLab();
    initBandPruningChart();
    initSpecExplorer();
  });
})();
