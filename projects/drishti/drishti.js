/* ==========================================================================
   DRISHTI — Interactive Photometry Primer, 4-Orbit A* Lab & SFD Explorer
   ========================================================================== */
(function () {
  "use strict";

  const reducedMotion = () => Boolean(window.__hbReducedMotion);

  /* ---- KaTeX cached renderer ---- */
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
     1. Interactive Primer 1: Grazing-Sun Photometry & Shadow Illusion Lab
     ======================================================================== */
  function initPhotometryPrimer() {
    const canvas = document.getElementById("drishti-primer-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const incSlider = document.getElementById("drishti-inc-slider");
    const incVal = document.getElementById("drishti-inc-val");
    const modeBtns = document.querySelectorAll("[data-primer-mode]");
    const stInc = document.getElementById("drishti-st-inc");
    const stShadow = document.getElementById("drishti-st-shadow");
    const stErr = document.getElementById("drishti-st-err");

    let mode = "crater"; // flat | crater | boulder
    let incidence = parseFloat(incSlider ? incSlider.value : "88.4");

    function render() {
      const w = canvas.width;
      const h = canvas.height;
      const half = Math.floor(w / 2);
      ctx.clearRect(0, 0, w, h);

      // Background
      ctx.fillStyle = "#070b14";
      ctx.fillRect(0, 0, w, h);

      const rad = (incidence * Math.PI) / 180;
      const shadowRatio = Math.min(57.3, Math.tan(Math.min(rad, (89.0 * Math.PI) / 180)));
      const shadowFrac = Math.min(0.86, Math.max(0.18, (incidence - 78) / 13.5));

      // Draw split panels
      const panels = [
        { x0: 0, title: "Naive Brightness Detector", isOurs: false },
        { x0: half + 1, title: "DRISHTI Lommel–Seeliger + SfS", isOurs: true }
      ];

      panels.forEach((p) => {
        const pw = half - 1;
        // Lunar regolith base
        const grad = ctx.createLinearGradient(p.x0, 28, p.x0 + pw, h);
        grad.addColorStop(0, "#1c2433");
        grad.addColorStop(1, "#0d121d");
        ctx.fillStyle = grad;
        ctx.fillRect(p.x0, 28, pw, h - 28);

        // Subtle regolith texture lines
        ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
        ctx.lineWidth = 1;
        for (let y = 46; y < h - 14; y += 22) {
          ctx.beginPath();
          ctx.moveTo(p.x0 + 10, y);
          ctx.lineTo(p.x0 + pw - 10, y);
          ctx.stroke();
        }

        const cx = p.x0 + pw * 0.46;
        const cy = 28 + (h - 28) * 0.54;

        // Grazing sun ray indicator (top-left)
        const sunElev = Math.max(2, 90 - incidence);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x0 + 14, 42);
        ctx.lineTo(p.x0 + 52, 42 + Math.max(4, sunElev * 1.4));
        ctx.stroke();
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(p.x0 + 14, 42, 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (mode === "flat") {
          // Flat terrain cast in long grazing shadow from distant ridge
          const shW = pw * shadowFrac;
          ctx.fillStyle = "rgba(2, 4, 10, 0.88)";
          ctx.fillRect(p.x0 + pw - shW, 38, shW - 8, h - 52);

          if (!p.isOurs) {
            // Naive detector flags entire flat shadow as false crater hazard
            ctx.strokeStyle = "#f43f5e";
            ctx.fillStyle = "rgba(244, 63, 94, 0.22)";
            ctx.lineWidth = 2;
            ctx.fillRect(p.x0 + pw - shW + 4, 44, shW - 16, h - 64);
            ctx.strokeRect(p.x0 + pw - shW + 4, 44, shW - 16, h - 64);
            ctx.fillStyle = "#fda4af";
            ctx.font = "600 11px 'JetBrains Mono', monospace";
            ctx.fillText("FALSE HAZARD (Flat 1.8°)", p.x0 + pw - shW + 10, cy);
          } else {
            // DRISHTI recovers flat slope via TMC-2 + SfS
            ctx.strokeStyle = "#34d399";
            ctx.setLineDash([5, 4]);
            ctx.lineWidth = 1.8;
            ctx.strokeRect(p.x0 + pw - shW + 4, 44, shW - 16, h - 64);
            ctx.setLineDash([]);
            ctx.fillStyle = "#6ee7b7";
            ctx.font = "600 11px 'JetBrains Mono', monospace";
            ctx.fillText("SAFE TRAVERSE (1.8° ≤ 15°)", p.x0 + pw - shW + 10, cy);
          }
        } else if (mode === "crater") {
          // Crater rim + deep interior shadow + sunlit far wall
          const r = 34;
          const shLen = Math.min(pw * 0.42, 18 + shadowFrac * 56);
          // Cast shadow
          ctx.fillStyle = "rgba(2, 4, 10, 0.92)";
          ctx.beginPath();
          ctx.ellipse(cx + shLen * 0.32, cy, r + shLen * 0.35, r * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();

          // Crater bowl
          ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          // Bright sunlit inner wall (steep >18 deg!)
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, r - 2, -0.85, 0.85);
          ctx.stroke();

          if (!p.isOurs) {
            // Naive misses bright sunlit wall, flags stretched shadow tail
            ctx.strokeStyle = "#f43f5e";
            ctx.fillStyle = "rgba(244, 63, 94, 0.2)";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(cx + shLen * 0.42, cy, r * 0.85 + shLen * 0.28, r * 0.72, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#fda4af";
            ctx.font = "600 10.5px 'JetBrains Mono', monospace";
            ctx.fillText("MISSED 22° WALL", cx - 44, cy - r - 10);
          } else {
            // DRISHTI locks onto true 360-deg crater rim > 15 deg
            ctx.strokeStyle = "#38bdf8";
            ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#7dd3fc";
            ctx.font = "600 10.5px 'JetBrains Mono', monospace";
            ctx.fillText("LOCKED RIM (>15° WALL)", cx - 58, cy - r - 10);
          }
        } else {
          // Boulder field with elongated grazing shadows
          const boulders = [
            { x: cx - 34, y: cy - 22, r: 7 },
            { x: cx + 10, y: cy + 16, r: 9 },
            { x: cx - 12, y: cy + 28, r: 6 }
          ];
          const shLen = 14 + shadowFrac * 44;
          boulders.forEach((b) => {
            ctx.fillStyle = "rgba(2, 4, 10, 0.9)";
            ctx.beginPath();
            ctx.moveTo(b.x, b.y - b.r);
            ctx.lineTo(b.x + shLen, b.y - b.r * 0.4);
            ctx.lineTo(b.x + shLen, b.y + b.r * 0.4);
            ctx.lineTo(b.x, b.y + b.r);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = "#cbd5e1";
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();

            if (!p.isOurs) {
              ctx.strokeStyle = "#f43f5e";
              ctx.lineWidth = 1.5;
              ctx.strokeRect(b.x - b.r - 2, b.y - b.r - 2, shLen + b.r + 4, b.r * 2 + 4);
            } else {
              ctx.strokeStyle = "#38bdf8";
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2);
              ctx.stroke();
            }
          });
          ctx.fillStyle = p.isOurs ? "#7dd3fc" : "#fda4af";
          ctx.font = "600 10.5px 'JetBrains Mono', monospace";
          ctx.fillText(
            p.isOurs ? "TRUE BOULDER FOOTPRINT (0.038% FAR)" : "OVER-MASKED SHADOW TAILS",
            p.x0 + 14,
            h - 14
          );
        }

        // Panel Header Bar
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fillRect(p.x0, 0, pw, 28);
        ctx.fillStyle = p.isOurs ? "#38bdf8" : "#f43f5e";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(p.title, p.x0 + 10, 18);
      });

      // Center divider
      ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
      ctx.fillRect(half, 0, 1, h);

      if (incVal) incVal.textContent = incidence.toFixed(1) + "°";
      if (stInc) stInc.innerHTML = "Sun " + tex("i = " + incidence.toFixed(1) + "^\\circ");
      if (stShadow) stShadow.innerHTML = "Shadow " + tex(shadowRatio.toFixed(1) + "\\,\\text{m/m}");
      if (stErr) {
        const errLabel =
          mode === "flat"
            ? "Naive FAR: High · DRISHTI: 0.038%"
            : mode === "crater"
            ? "Crater Recall: 1.9× (+31.2% F1)"
            : "SFD α = 2.930 (R² = 0.9683)";
        stErr.textContent = errLabel;
      }
    }

    if (incSlider) {
      incSlider.addEventListener("input", () => {
        incidence = parseFloat(incSlider.value);
        render();
      });
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        modeBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        mode = btn.getAttribute("data-primer-mode") || "crater";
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
    const tabs = document.querySelectorAll("[data-fig-tab]");
    const plate = document.getElementById("drishti-outcome-plate");
    const img = document.getElementById("drishti-outcome-img");
    const cap = document.getElementById("drishti-outcome-cap");
    if (!tabs.length || !img || !cap) return;

    const figures = {
      route: {
        src: "../../images/projects/drishti.webp",
        title: "CY5/LUPEX Traversability Cost Map & A* Safe Rover Route (0.24 m/px OHRC)",
        alt: "DRISHTI traversability cost map and A* safe rover route on 0.24 m/px Chandrayaan-2 OHRC",
        cap: "CY5/LUPEX 2023-03-14 strip (0.24 m/px): Hazard-Aware A* cuts hazard exposure by 67.1% (748 m → 246 m) with only +1.7% detour."
      },
      unet: {
        src: "../../images/projects/readme/drishti/03_baseline_vs_unet_qualitative.webp",
        title: "Stage 1 Qualitative Comparison: Classical Solar Baseline vs. 64.7K U-Net",
        alt: "Classical solar baseline versus 64.7K-parameter DRISHTI optical U-Net hazard segmentation",
        cap: "Stage 1 Qualitative Comparison: 64.7K-parameter optical U-Net delivers +31.2% relative crater F1 and 1.9× crater recall at 3.5% ECE."
      },
      onnx: {
        src: "../../images/projects/readme/drishti/06_onnx_latency_and_drift.webp",
        title: "Edge Deployment: ONNX FP32 (31.04 FPS) & Dynamic INT8 Quantization Drift",
        alt: "Flight-edge ONNX FP32 and Dynamic INT8 CPU latency and quantization drift benchmark",
        cap: "Edge Deployment: Single-file ONNX FP32 runs at 31.04 FPS (32.22 ms on CPU, 2.82× PyTorch) with 4×10⁻⁶ max probability diff."
      }
    };

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-fig-tab");
        const cfg = figures[key];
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
     3. Interactive Simulation Lab: 4-Orbit CY5/LUPEX A* Rover Traverse
     ======================================================================== */
  const ORBITS = [
    {
      id: "2021-12-28",
      label: "2021-12-28 (81% Shadow)",
      strip: "ch2_ohr_ncp_20211228",
      res: "0.28 m/px",
      inc: "90.04°",
      shadowPct: 81.0,
      shortest: { len: 1950, haz: 481, maxSlope: 11.07, meanSlope: 1.59, energy: 6.25 },
      safe: { len: 1985, haz: 219, maxSlope: 4.06, meanSlope: 0.83, energy: 5.91 },
      detour: "+1.8%",
      hazRed: "-54.6%",
      seed: 11
    },
    {
      id: "2022-01-28",
      label: "2022-01-28 (49% Shadow)",
      strip: "ch2_ohr_ncp_20220128",
      res: "0.26 m/px",
      inc: "88.43°",
      shadowPct: 48.5,
      shortest: { len: 1991, haz: 772, maxSlope: 3.21, meanSlope: 1.01, energy: 6.03 },
      safe: { len: 2036, haz: 249, maxSlope: 1.73, meanSlope: 0.64, energy: 5.93 },
      detour: "+2.3%",
      hazRed: "-67.7%",
      seed: 23
    },
    {
      id: "2022-01-29",
      label: "2022-01-29 (66% Shadow)",
      strip: "ch2_ohr_ncp_20220129",
      res: "0.25 m/px",
      inc: "88.13°",
      shadowPct: 66.0,
      shortest: { len: 1952, haz: 293, maxSlope: 11.05, meanSlope: 1.19, energy: 5.98 },
      safe: { len: 1952, haz: 158, maxSlope: 1.52, meanSlope: 0.62, energy: 5.67 },
      detour: "+0.0%",
      hazRed: "-46.0%",
      seed: 37
    },
    {
      id: "2023-03-14",
      label: "2023-03-14 (60% Shadow)",
      strip: "ch2_ohr_ncp_20230314",
      res: "0.24 m/px",
      inc: "88.37°",
      shadowPct: 60.5,
      shortest: { len: 2000, haz: 748, maxSlope: 3.69, meanSlope: 1.01, energy: 6.05 },
      safe: { len: 2034, haz: 246, maxSlope: 2.08, meanSlope: 0.72, energy: 5.97 },
      detour: "+1.7%",
      hazRed: "-67.1%",
      seed: 51
    }
  ];

  function initRoverLab() {
    const canvas = document.getElementById("drishti-rover-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const stripBtns = document.querySelectorAll("[data-orbit-idx]");
    const progressSlider = document.getElementById("drishti-progress-slider");
    const progressVal = document.getElementById("drishti-progress-val");
    const btnPrev = document.getElementById("drishti-btn-prev");
    const btnPlay = document.getElementById("drishti-btn-play");
    const btnNext = document.getElementById("drishti-btn-next");

    const telLen = document.getElementById("drishti-tel-len");
    const telHaz = document.getElementById("drishti-tel-haz");
    const telSlope = document.getElementById("drishti-tel-slope");
    const telEnergy = document.getElementById("drishti-tel-energy");

    let orbitIdx = 3; // Default to 2023-03-14 (featured in drishti.webp)
    let progress = 100;
    let playing = false;
    let rafId = null;

    function seeded(seed) {
      let s = seed;
      return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
    }

    function updateTelemetry() {
      const o = ORBITS[orbitIdx];
      if (telLen) {
        telLen.innerHTML = `<span class="drishti-tel-label">Safe Traverse</span><span class="drishti-tel-val">${o.safe.len} m</span><span class="drishti-tel-sub">Detour ${o.detour}</span>`;
      }
      if (telHaz) {
        telHaz.innerHTML = `<span class="drishti-tel-label">Hazard Exposure</span><span class="drishti-tel-val">${o.safe.haz} m</span><span class="drishti-tel-sub">${o.hazRed} vs ${o.shortest.haz} m</span>`;
      }
      if (telSlope) {
        telSlope.innerHTML = `<span class="drishti-tel-label">Max Slope</span><span class="drishti-tel-val">${o.safe.maxSlope.toFixed(2)}°</span><span class="drishti-tel-sub">Base ${o.shortest.maxSlope.toFixed(2)}° · ≤15° cap</span>`;
      }
      if (telEnergy) {
        telEnergy.innerHTML = `<span class="drishti-tel-label">Rover Energy</span><span class="drishti-tel-val">${o.safe.energy.toFixed(2)} Wh</span><span class="drishti-tel-sub">Base ${o.shortest.energy.toFixed(2)} Wh</span>`;
      }
    }

    function draw() {
      const o = ORBITS[orbitIdx];
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Dark lunar costmap background
      ctx.fillStyle = "#080c17";
      ctx.fillRect(0, 0, w, h);

      const rand = seeded(o.seed);

      // Draw hazard / shadow pockets
      const numPockets = Math.round(12 + o.shadowPct * 0.14);
      for (let i = 0; i < numPockets; i++) {
        const px = 44 + rand() * (w - 88);
        const py = 36 + rand() * (h - 72);
        const rx = 14 + rand() * 34;
        const ry = 10 + rand() * 22;
        const isSteep = rand() > 0.62;
        ctx.fillStyle = isSteep ? "rgba(244, 63, 94, 0.22)" : "rgba(139, 92, 246, 0.16)";
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        if (isSteep) {
          ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Build deterministic shortest vs safe waypoints from Landing Pad (left) to Science Target (right)
      const start = { x: 46, y: h - 42 };
      const goal = { x: w - 46, y: 42 };
      const steps = 40;
      const shortestPts = [];
      const safePts = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = start.x + (goal.x - start.x) * t;
        const by = start.y + (goal.y - start.y) * t;
        shortestPts.push({ x: bx, y: by });

        // Safe path curves smoothly around central hazard corridor
        const bend = Math.sin(t * Math.PI) * (o.seed % 2 === 0 ? -38 : 34) + Math.sin(t * Math.PI * 3) * 10;
        safePts.push({ x: bx, y: by + bend });
      }

      const maxIdx = Math.max(1, Math.round((progress / 100) * steps));

      // Shortest-Path A* (dashed coral)
      ctx.save();
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      shortestPts.slice(0, maxIdx + 1).forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();

      // DRISHTI Safe-Path A* (solid cyan)
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      safePts.slice(0, maxIdx + 1).forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();

      // Rover marker on safe path
      const cur = safePts[maxIdx];
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(cur.x, cur.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#080c17";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Landing Pad (Green Triangle)
      ctx.fillStyle = "#34d399";
      ctx.beginPath();
      ctx.moveTo(start.x, start.y - 8);
      ctx.lineTo(start.x - 7, start.y + 6);
      ctx.lineTo(start.x + 7, start.y + 6);
      ctx.closePath();
      ctx.fill();

      // Science Target (Yellow Star)
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, 6, 0, Math.PI * 2);
      ctx.fill();

      // Top-left strip badge
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.fillRect(10, 10, 270, 24);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText(`${o.id} · ${o.res} · Sun ${o.inc}`, 18, 26);

      // Legend bottom-right
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.fillRect(w - 252, h - 30, 242, 22);
      ctx.fillStyle = "#fb7185";
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      ctx.fillText("-- Shortest A*", w - 244, h - 15);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText("— DRISHTI Safe A*", w - 134, h - 15);

      if (progressVal) progressVal.textContent = Math.round(progress) + "%";
    }

    function stepAnim() {
      if (!playing) return;
      progress += 0.8;
      if (progress >= 100) {
        progress = 100;
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
      }
      if (progressSlider) progressSlider.value = String(Math.round(progress));
      draw();
      if (playing) rafId = requestAnimationFrame(stepAnim);
    }

    stripBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        stripBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        orbitIdx = parseInt(btn.getAttribute("data-orbit-idx") || "3", 10);
        updateTelemetry();
        draw();
      });
    });

    if (progressSlider) {
      progressSlider.addEventListener("input", () => {
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
        progress = parseFloat(progressSlider.value);
        draw();
      });
    }

    if (btnPrev) {
      btnPrev.addEventListener("click", () => {
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
        progress = Math.max(0, progress - 10);
        if (progressSlider) progressSlider.value = String(Math.round(progress));
        draw();
      });
    }

    if (btnNext) {
      btnNext.addEventListener("click", () => {
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
        progress = Math.min(100, progress + 10);
        if (progressSlider) progressSlider.value = String(Math.round(progress));
        draw();
      });
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", () => {
        if (reducedMotion()) {
          progress = 100;
          if (progressSlider) progressSlider.value = "100";
          draw();
          return;
        }
        playing = !playing;
        if (playing) {
          if (progress >= 100) progress = 0;
          btnPlay.textContent = "❚❚ Pause";
          rafId = requestAnimationFrame(stepAnim);
        } else {
          btnPlay.textContent = "▶ Play";
          if (rafId) cancelAnimationFrame(rafId);
        }
      });
    }

    updateTelemetry();
    draw();
  }

  /* ========================================================================
     4. Planetary Geology SFD Log-Log Chart (Exact Empirical Bins)
     ======================================================================== */
  function initSfdChart() {
    const canvas = document.getElementById("drishti-sfd-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const boulders = [
      [0.587, 4259.5], [0.654, 3642.6], [0.729, 2844.3], [0.812, 2431.6], [0.905, 1795.4],
      [1.009, 1399.4], [1.124, 944.6], [1.253, 598.3], [1.396, 395.4], [1.556, 238.1]
    ];
    const craters = [
      [2.926, 314.0], [3.9, 234.6], [5.199, 176.0], [6.929, 130.4], [9.235, 101.4],
      [12.309, 80.0], [16.406, 55.9], [21.867, 40.0], [29.145, 33.8], [38.846, 17.9]
    ];

    const w = canvas.width;
    const h = canvas.height;
    const pad = { l: 46, r: 18, t: 18, b: 34 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = "#080c17";
    ctx.fillRect(0, 0, w, h);

    const xMin = Math.log10(0.45);
    const xMax = Math.log10(50);
    const yMin = Math.log10(10);
    const yMax = Math.log10(6000);

    const sx = (d) => pad.l + ((Math.log10(d) - xMin) / (xMax - xMin)) * pw;
    const sy = (n) => pad.t + (1 - (Math.log10(n) - yMin) / (yMax - yMin)) * ph;

    // Grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    [1, 10].forEach((d) => {
      const x = sx(d);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, h - pad.b);
      ctx.stroke();
    });
    [10, 100, 1000].forEach((n) => {
      const y = sy(n);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
    });

    // Plot series
    function plotSeries(pts, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach(([d, n], i) => {
        const x = sx(d);
        const y = sy(n);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.fillStyle = color;
      pts.forEach(([d, n]) => {
        ctx.beginPath();
        ctx.arc(sx(d), sy(n), 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    plotSeries(boulders, "#38bdf8");
    plotSeries(craters, "#f59e0b");

    // Axes labels
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 10px 'JetBrains Mono', monospace";
    ctx.fillText("1 m", sx(1) - 8, h - 12);
    ctx.fillText("10 m", sx(10) - 12, h - 12);
    ctx.fillText("10¹", 12, sy(10) + 3);
    ctx.fillText("10²", 12, sy(100) + 3);
    ctx.fillText("10³", 12, sy(1000) + 3);
    ctx.fillText("Diameter D (m)", w / 2 - 42, h - 4);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initPhotometryPrimer();
    initFigureTabs();
    initRoverLab();
    initSfdChart();
  });
})();
