(() => {
  const emit = (name) => {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path: `evt/${name}`, title: name, event: true });
    }
  };

  const texCache = new Map();
  function tex(expr) {
    if (texCache.has(expr)) return texCache.get(expr);
    let html;
    if (window.katex && typeof window.katex.renderToString === "function") {
      html = window.katex.renderToString(expr, { throwOnError: false });
    } else {
      html = `<em>${expr.replace(/\\Delta /g, "Δ").replace(/_/g, "")}</em>`;
    }
    texCache.set(expr, html);
    return html;
  }

  function setupHiDPICanvas(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* ==========================================================================
     OUTCOMES FIGURE SWITCHER (Interactive Tabs inside Zoomable Outcomes Card)
     ========================================================================== */
  const figTabs = Array.from(document.querySelectorAll("[data-vs-fig-tab]"));
  const figBtn = document.querySelector("[data-vs-fig-plate]");
  const figImg = document.querySelector("[data-vs-fig-img]");
  const figCap = document.querySelector("[data-vs-fig-cap]");
  if (figTabs.length && figBtn && figImg && figCap) {
    const FIGS = {
      overlays: {
        src: "../../images/projects/readme/vistar/09_prediction_overlays.webp?v=20261205a",
        alt: "VISTAR held-out Cartosat-3 spatial test tiles comparing ground truth green boxes against cyan YOLOv8n detections",
        title: "VISTAR Prediction Overlays: Held-Out 5x5 Spatial Test Tiles (AP@50 = 0.3834)",
        cap: "<strong>Held-Out Spatial Test Tiles (<code>AP@50 = 0.3834</code>):</strong> Green dashed ground-truth labels vs. cyan <code>YOLOv8n</code> detections after 2D FFT alignment—including newly spotted unmapped village ponds."
      },
      audit: {
        src: "../../images/projects/vistar.webp?v=20261205a",
        alt: "VISTAR post-monsoon fill distribution and hydrological status across 281 Vizianagaram water basins",
        title: "VISTAR Water-Asset Utilization Audit (494.7 / 673.9 ha Active = 73.4%)",
        cap: "<strong>District Water-Asset Audit (281 Basins):</strong> Shows bimodal fill behavior across <code>494.7 / 673.9 ha</code> active water (<code>73.4%</code>), separating healthy tanks from <code>15</code> critical dry/silted ponds."
      },
      map: {
        src: "../../images/projects/readme/vistar/14_pond_spatial_health_map.webp?v=20261205a",
        alt: "Spatial map of Vizianagaram Cartosat-3 swath with color-coded active, partial, and critical dry ponds",
        title: "VISTAR Spatial Pond Health Map across ~20x20 km Cartosat-3 Swath",
        cap: "<strong>Spatial Health Map (~20 × 20 km Swath):</strong> Pinpoints every mapped basin in Vizianagaram—cyan for active (&ge;40%), amber for partial (15–40%), and red for dry/overgrown (&lt;15%)."
      }
    };

    figTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cfg = FIGS[btn.dataset.vsFigTab];
        if (!cfg) return;
        figImg.src = cfg.src;
        figImg.alt = cfg.alt;
        figBtn.dataset.title = cfg.title;
        figCap.innerHTML = cfg.cap;
        figTabs.forEach((b) => {
          const act = b === btn;
          b.classList.toggle("is-active", act);
          b.setAttribute("aria-pressed", String(act));
        });
        emit(`vistar-fig-${btn.dataset.vsFigTab}`);
      });
    });
  }

  /* ==========================================================================
     ANIMATION 1: 56 m Geolocation Shift vs. 2D FFT Co-Registration (#context)
     ========================================================================== */
  const coregRoot = document.querySelector("[data-coreg-sim]");
  if (coregRoot) {
    const rawMapCanvas = coregRoot.querySelector("[data-coreg-map-raw]");
    const rawOverlapCanvas = coregRoot.querySelector("[data-coreg-bar-raw]");
    const fixedMapCanvas = coregRoot.querySelector("[data-coreg-map-fixed]");
    const fixedOverlapCanvas = coregRoot.querySelector("[data-coreg-bar-fixed]");

    const rawStatEl = coregRoot.querySelector("[data-coreg-stat-raw]");
    const fixedStatEl = coregRoot.querySelector("[data-coreg-stat-fixed]");
    const statusEl = coregRoot.querySelector("[data-coreg-status]");

    const presetBtns = Array.from(coregRoot.querySelectorAll("[data-coreg-preset]"));
    const fftBtn = coregRoot.querySelector("[data-coreg-fft]");
    const dxSlider = coregRoot.querySelector("[data-coreg-dx]");
    const dySlider = coregRoot.querySelector("[data-coreg-dy]");
    const dxValEl = coregRoot.querySelector("[data-coreg-dx-val]");
    const dyValEl = coregRoot.querySelector("[data-coreg-dy-val]");

    if (rawMapCanvas && rawOverlapCanvas && fixedMapCanvas && fixedOverlapCanvas) {
      const WM = 460, HM = 196;
      const WB = 460, HB = 148;
      const rmCtx = setupHiDPICanvas(rawMapCanvas, WM, HM);
      const rbCtx = setupHiDPICanvas(rawOverlapCanvas, WB, HB);
      const fmCtx = setupHiDPICanvas(fixedMapCanvas, WM, HM);
      const fbCtx = setupHiDPICanvas(fixedOverlapCanvas, WB, HB);

      const PRESETS = {
        cartosat: { label: "Cartosat-3 Raw (+20, -48 px)", dx: 20, dy: -48 },
        severe: { label: "Strong Un-Ortho Drift (+30, -58 px)", dx: 30, dy: -58 },
        fine: { label: "Minor Residual (+10, -18 px)", dx: 10, dy: -18 }
      };

      const GSD = 1.1; // 1.1 m/px Cartosat-3 MX
      let rawDx = PRESETS.cartosat.dx;
      let rawDy = PRESETS.cartosat.dy;
      let alignProgress = 1.0; // right panel auto-solves to 1.0 when FFT ON
      let autoFft = true;
      let pulsePhase = 0;
      let lastTs = performance.now();
      let isVisible = true;
      let lastKey = "";

      // Physical pond shapes in image scene coordinates (fixed pixel coords)
      const PONDS = [
        { cx: 118, cy: 106, rx: 42, ry: 28, rot: -0.22 },
        { cx: 266, cy: 78, rx: 32, ry: 22, rot: 0.30 },
        { cx: 344, cy: 132, rx: 46, ry: 30, rot: 0.14 }
      ];

      // Subtle background terrain parcels (agricultural grid) rendered once
      const terrainBg = document.createElement("canvas");
      terrainBg.width = WM;
      terrainBg.height = HM;
      {
        const tctx = terrainBg.getContext("2d");
        tctx.fillStyle = "#0b120e";
        tctx.fillRect(0, 0, WM, HM);
        const cols = ["#121c15", "#162419", "#18291d", "#0e1711", "#1d261a"];
        let s = 204840;
        const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        for (let y = 0; y < HM; y += 28) {
          for (let x = 0; x < WM; x += 38) {
            tctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
            tctx.fillRect(x + 1, y + 1, 35, 25);
          }
        }
        // Subtle dirt bunds / rural roads
        tctx.strokeStyle = "rgba(180, 152, 110, 0.14)";
        tctx.lineWidth = 2;
        tctx.beginPath();
        tctx.moveTo(0, 148);
        tctx.lineTo(WM, 56);
        tctx.moveTo(196, 0);
        tctx.lineTo(228, HM);
        tctx.stroke();
      }

      function overlapFraction(dxPx, dyPx) {
        // Closed-form approximate polygon IoU across our 3 ponds as a function of residual pixel offset
        const shiftPx = Math.hypot(dxPx, dyPx);
        const iouRaw = Math.exp(-(shiftPx * shiftPx) / (2 * 44 * 44));
        return Math.max(0.18, Math.min(0.98, 0.22 + 0.74 * iouRaw));
      }

      function estimatedAP50(overlap) {
        return Math.max(0.09, Math.min(0.39, 0.055 + 0.34 * Math.pow(overlap, 1.45)));
      }

      function drawSatellitePanel(ctx, dxPx, dyPx, isFixed) {
        ctx.clearRect(0, 0, WM, HM);
        ctx.drawImage(terrainBg, 0, 0);

        // Display scale: scale pixel shift smoothly so 56m shift looks clear on 460px canvas
        const visShiftX = dxPx * 0.62;
        const visShiftY = -dyPx * 0.48; // +North = negative Y in canvas, so -48px shifts polygon up-left relative to water

        // Draw physical satellite water basins (fixed ground position)
        PONDS.forEach((p) => {
          ctx.save();
          ctx.translate(p.cx, p.cy);
          ctx.rotate(p.rot);
          // Shallow muddy shore ring
          ctx.fillStyle = "rgba(130, 112, 82, 0.35)";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.rx + 4, p.ry + 4, 0, 0, Math.PI * 2);
          ctx.fill();
          // Open dark-teal Cartosat-3 water body
          const wg = ctx.createRadialGradient(0, 0, 2, 0, 0, p.rx);
          wg.addColorStop(0, "#104c5c");
          wg.addColorStop(0.7, "#166270");
          wg.addColorStop(1, "#0d3844");
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Draw OSM Map Polygon Outlines (shifted on left, FFT-snapped on right)
        PONDS.forEach((p) => {
          ctx.save();
          ctx.translate(p.cx + visShiftX, p.cy + visShiftY);
          ctx.rotate(p.rot);

          ctx.fillStyle = isFixed ? "rgba(52, 211, 153, 0.14)" : "rgba(248, 113, 113, 0.14)";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isFixed ? "#34d399" : "#f87171";
          ctx.lineWidth = 2.0;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Offset arrow showing displacement between map box & pond water
          if (Math.hypot(visShiftX, visShiftY) > 3) {
            ctx.strokeStyle = "rgba(229, 168, 85, 0.85)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(p.cx, p.cy);
            ctx.lineTo(p.cx + visShiftX, p.cy + visShiftY);
            ctx.stroke();
          }
        });

        // Subtle animated FFT scan pulse on right panel
        if (isFixed && autoFft && alignProgress < 0.99) {
          const r = 18 + ((pulsePhase * 40) % 70);
          ctx.strokeStyle = `rgba(229, 168, 85, ${(1 - r / 90) * 0.45})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(WM * 0.5, HM * 0.5, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        const shiftMeters = Math.round(Math.hypot(dxPx, dyPx) * GSD);
        ctx.fillStyle = "rgba(9, 9, 12, 0.78)";
        ctx.fillRect(8, 8, 224, 22);
        ctx.fillStyle = "#ededef";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText(`Cartosat-3 MX (1.1 m/px) · Shift ${shiftMeters} m`, 14, 22);

        ctx.textAlign = "right";
        ctx.fillStyle = isFixed ? "#34d399" : "#f87171";
        ctx.fillText(isFixed ? "OSM Box Locked to Pond" : "OSM Label Off-Target", WM - 12, HM - 10);
      }

      function drawOverlapChart(ctx, overlap, ap50, isFixed) {
        ctx.clearRect(0, 0, WB, HB);
        const padL = 22, padR = 22, padT = 26, padB = 22;
        const barW = WB - padL - padR;

        // Bar 1: Water-Mask / Label Overlap
        ctx.fillStyle = "#9b9ba5";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("Mask-to-Map Overlap Fraction", padL, padT);
        ctx.textAlign = "right";
        ctx.fillStyle = isFixed ? "#34d399" : "#f87171";
        ctx.fillText(`${Math.round(overlap * 100)}% overlap`, WB - padR, padT);

        ctx.fillStyle = "#1d1d24";
        ctx.fillRect(padL, padT + 7, barW, 14);
        ctx.fillStyle = isFixed ? "#34d399" : "#f87171";
        ctx.fillRect(padL, padT + 7, barW * overlap, 14);

        // Bar 2: Expected YOLOv8n AP@50 under that alignment
        const y2 = padT + 48;
        ctx.textAlign = "left";
        ctx.fillStyle = "#9b9ba5";
        ctx.fillText("Resulting Pond Detector Accuracy (AP@50)", padL, y2);
        ctx.textAlign = "right";
        ctx.fillStyle = isFixed ? "#e5a855" : "#fca5a5";
        ctx.fillText(`AP@50 = ${ap50.toFixed(3)}`, WB - padR, y2);

        ctx.fillStyle = "#1d1d24";
        ctx.fillRect(padL, y2 + 7, barW, 14);
        ctx.fillStyle = isFixed ? "#d08f39" : "#ef4444";
        ctx.fillRect(padL, y2 + 7, barW * Math.min(1, ap50 / 0.45), 14);

        ctx.textAlign = "center";
        ctx.fillStyle = "#71717a";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.fillText(
          isFixed ? "2D FFT removes shift -> 1.32x overlap gain" : "Shifted boxes teach the detector to hug dry soil",
          WB / 2,
          HB - 8
        );
      }

      function syncSliders() {
        if (dxSlider) dxSlider.value = String(rawDx);
        if (dySlider) dySlider.value = String(rawDy);
        if (dxValEl) dxValEl.textContent = `${rawDx >= 0 ? "+" : ""}${rawDx} px (${(rawDx * GSD).toFixed(1)} m E)`;
        if (dyValEl) dyValEl.textContent = `${rawDy >= 0 ? "+" : ""}${rawDy} px (${(rawDy * GSD).toFixed(1)} m N)`;
      }

      function renderCoreg() {
        const resDx = rawDx * (1 - alignProgress);
        const resDy = rawDy * (1 - alignProgress);
        const rawOv = overlapFraction(rawDx, rawDy);
        const fixOv = overlapFraction(resDx, resDy);
        const rawAp = estimatedAP50(rawOv);
        const fixAp = estimatedAP50(fixOv);
        const shiftM = Math.round(Math.hypot(rawDx, rawDy) * GSD);
        const gain = (fixOv / rawOv).toFixed(2);

        drawSatellitePanel(rmCtx, rawDx, rawDy, false);
        drawOverlapChart(rbCtx, rawOv, rawAp, false);
        drawSatellitePanel(fmCtx, resDx, resDy, Math.hypot(resDx, resDy) < 3.5);
        drawOverlapChart(fbCtx, fixOv, fixAp, Math.hypot(resDx, resDy) < 3.5);

        const key = `${rawDx}|${rawDy}|${alignProgress.toFixed(2)}`;
        if (key === lastKey) return;
        lastKey = key;

        if (rawStatEl) rawStatEl.textContent = `Shift ${shiftM} m · Overlap ${Math.round(rawOv * 100)}%`;
        if (fixedStatEl) fixedStatEl.textContent = Math.hypot(resDx, resDy) < 3.5 ? `Aligned (0 m) · ${gain}× Overlap` : `Aligning... ${Math.round(fixOv * 100)}%`;

        if (statusEl) {
          const l1 = `<span class="vs-status-line"><strong>Measured Drift:</strong> Raw Cartosat-3 scene sits shifted by ${tex("\\Delta x")} = <strong>${rawDx >= 0 ? "+" : ""}${rawDx} px</strong>, ${tex("\\Delta y")} = <strong>${rawDy} px</strong> (<strong>${shiftM} m</strong> total displacement from OSM boxes).</span>`;
          const l2 = `<span class="vs-status-line"><strong>Unaligned (Left):</strong> Labels sit partially over embankments &amp; dry fields (${Math.round(rawOv * 100)}% overlap), stalling detector accuracy near <code>AP@50 = ${rawAp.toFixed(3)}</code>.</span>`;
          const l3 = `<span class="vs-status-line"><strong>2D FFT Aligned (Right):</strong> Cross-correlation snaps boundaries onto open water, lifting mask overlap by <strong>${gain}×</strong> and unlocking <code>AP@50 = ${fixAp.toFixed(3)}</code>.</span>`;
          statusEl.innerHTML = `${l1}${l2}${l3}`;
        }
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const cfg = PRESETS[btn.dataset.coregPreset];
          if (!cfg) return;
          const prefersReduced =
            typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          rawDx = cfg.dx;
          rawDy = cfg.dy;
          alignProgress = prefersReduced ? 1.0 : 0.0;
          autoFft = !prefersReduced;
          if (fftBtn) { fftBtn.classList.add("is-active"); fftBtn.textContent = "Re-Run 2D FFT Snap"; }
          syncSliders();
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          renderCoreg();
          emit(`vistar-coreg-${btn.dataset.coregPreset}`);
        });
      });

      if (fftBtn) {
        fftBtn.addEventListener("click", () => {
          const prefersReduced =
            typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          alignProgress = prefersReduced ? 1.0 : 0.0;
          autoFft = !prefersReduced;
          renderCoreg();
          emit("vistar-fft-resnap");
        });
      }

      const onSlider = () => {
        if (dxSlider) rawDx = Number(dxSlider.value);
        if (dySlider) rawDy = Number(dySlider.value);
        alignProgress = 1.0;
        syncSliders();
        presetBtns.forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        renderCoreg();
      };
      if (dxSlider) dxSlider.addEventListener("input", onSlider);
      if (dySlider) dySlider.addEventListener("input", onSlider);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(coregRoot);

      function loopCoreg(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && autoFft && alignProgress < 1.0) {
          pulsePhase += dt;
          alignProgress = Math.min(1.0, alignProgress + dt * 0.72);
          renderCoreg();
        }
        requestAnimationFrame(loopCoreg);
      }

      syncSliders();
      renderCoreg();
      requestAnimationFrame(loopCoreg);
    }
  }

  /* ==========================================================================
     ANIMATION 2: Post-Monsoon Water-Asset Fill & NDWI Sensitivity Lab
     ========================================================================== */
  const auditRoot = document.querySelector("[data-audit-sim]");
  if (auditRoot) {
    const basinCanvas = auditRoot.querySelector("[data-audit-basin]");
    const histCanvas = auditRoot.querySelector("[data-audit-hist]");

    const presetBtns = Array.from(auditRoot.querySelectorAll("[data-audit-preset]"));
    const tierBtns = Array.from(auditRoot.querySelectorAll("[data-audit-tier]"));

    const ndwiSlider = auditRoot.querySelector("[data-audit-ndwi]");
    const ndviSlider = auditRoot.querySelector("[data-audit-ndvi]");
    const ndwiValEl = auditRoot.querySelector("[data-audit-ndwi-val]");
    const ndviValEl = auditRoot.querySelector("[data-audit-ndvi-val]");

    const basinStatEl = auditRoot.querySelector("[data-audit-basin-stat]");
    const histStatEl = auditRoot.querySelector("[data-audit-hist-stat]");
    const statusEl = auditRoot.querySelector("[data-audit-status]");

    if (basinCanvas && histCanvas) {
      const WB = 460, HB = 276;
      const WH = 460, HH = 276;
      const bCtx = setupHiDPICanvas(basinCanvas, WB, HB);
      const hCtx = setupHiDPICanvas(histCanvas, WH, HH);

      // Exact 281-basin NDWI / NDVI fill distribution matching VISTAR Vizianagaram Cartosat-3 audit:
      // Small (<1 ha): 98 ponds (82 Active, 8 Partial, 8 Dry), Large (>=1 ha): 183 tanks (162 Active, 14 Partial, 7 Dry)
      // At NDWI=0.26, NDVI=0.18: Total = 244 Active, 22 Partial, 15 Dry, 73.4% weighted utilization (494.7 / 673.9 ha)
      const GRID = 64;
      const BASIN_TYPES = {
        healthy: { name: "Active Tank (Vizianagaram)", ha: 3.4, coreR: 0.90, baseNdwi: 0.44, vegEdge: 0.08 },
        partial: { name: "Partially Stressed Pond", ha: 1.2, coreR: 0.53, baseNdwi: 0.34, vegEdge: 0.13 },
        dry: { name: "Dry / Silted Tank (<15%)", ha: 0.7, coreR: 0.25, baseNdwi: 0.28, vegEdge: 0.17 }
      };

      const DISTRICT_BASINS = [];
      {
        let dSeed = 281;
        const dRnd = () => { dSeed = (dSeed * 1664525 + 1013904223) >>> 0; return dSeed / 4294967296; };
        const addTier = (isLarge, nAct, nPart, nDry, areaMin, areaMax, actMeanFill) => {
          const pushN = (count, lo, hi, scaleArea) => {
            for (let i = 0; i < count; i++) {
              const areaHa = (areaMin + dRnd() * (areaMax - areaMin)) * scaleArea;
              const baseFill = lo + ((i + 0.5) / Math.max(1, count)) * (hi - lo);
              DISTRICT_BASINS.push({ isLarge, areaHa, baseFill, ndwiSens: 1.45 });
            }
          };
          pushN(nDry, 0.02, 0.13, 1.0);
          pushN(nPart, 0.17, 0.38, 1.0);
          pushN(nAct, actMeanFill - 0.16, Math.min(0.99, actMeanFill + 0.16), 1.0);
        };
        // Small ponds (98): ~50.89 ha total -> mean ~0.52 ha; 66.8% utilization
        addTier(false, 82, 8, 8, 0.22, 0.82, 0.77);
        // Large tanks (183): ~622.97 ha total -> mean ~3.40 ha; 74.0% utilization
        addTier(true, 162, 14, 7, 1.15, 5.65, 0.785);
      }

      let currentBasin = "healthy";
      let currentTier = "all";
      let ndwiCut = 0.26;
      let ndviCut = 0.18;
      let isVisible = true;
      let lastTs = performance.now();

      const ndwiGrid = new Float32Array(GRID * GRID);
      const ndviGrid = new Float32Array(GRID * GRID);

      function buildBasinGrid(cfg) {
        const half = (GRID - 1) / 2;
        let s = cfg.name.length * 911;
        const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        for (let y = 0; y < GRID; y++) {
          const dy = (y - half) / 0.78;
          for (let x = 0; x < GRID; x++) {
            const dx = x - half;
            const r = Math.sqrt(dx * dx + dy * dy) / 23.0;
            const noise = (rnd() - 0.5) * 0.022;
            if (r <= 1.0) {
              // Inner open-water pool extends smoothly out to cfg.coreR; beyond coreR is silted shore / aquatic weeds
              const t = Math.max(0, (r - (cfg.coreR - 0.10)) / Math.max(0.18, 1.05 - cfg.coreR));
              ndwiGrid[y * GRID + x] = cfg.baseNdwi * (1.0 - t * 0.56) + noise;
              ndviGrid[y * GRID + x] = cfg.vegEdge + t * 0.20 + noise * 0.4;
            } else {
              ndwiGrid[y * GRID + x] = 0.11 + noise;
              ndviGrid[y * GRID + x] = 0.34 + noise;
            }
          }
        }
      }

      function computeBasinFill(ndwiThresh, ndviThresh) {
        const half = (GRID - 1) / 2;
        let totalInside = 0, waterPx = 0;
        for (let y = 0; y < GRID; y++) {
          const dy = (y - half) / 0.78;
          for (let x = 0; x < GRID; x++) {
            const dx = x - half;
            if (Math.sqrt(dx * dx + dy * dy) <= 23.0) {
              totalInside++;
              const idx = y * GRID + x;
              if (ndwiGrid[idx] >= ndwiThresh && ndviGrid[idx] <= ndviThresh) {
                waterPx++;
              }
            }
          }
        }
        return totalInside ? (waterPx / totalInside) * 100 : 0;
      }

      function drawBasinView(ctx) {
        const cfg = BASIN_TYPES[currentBasin];
        ctx.clearRect(0, 0, WB, HB);
        ctx.fillStyle = "#090a0d";
        ctx.fillRect(0, 0, WB, HB);

        const size = 186;
        const gap = 24;
        const leftX = (WB - (2 * size + gap)) / 2;
        const topY = 44;

        // Left: Cartosat-3 Natural / FCC appearance
        // Right: Masked Open-Water vs Dry/Silted/Overgrown Classification
        const offL = document.createElement("canvas");
        const offR = document.createElement("canvas");
        offL.width = GRID; offL.height = GRID;
        offR.width = GRID; offR.height = GRID;
        const olCtx = offL.getContext("2d");
        const orCtx = offR.getContext("2d");
        const imgL = olCtx.createImageData(GRID, GRID);
        const imgR = orCtx.createImageData(GRID, GRID);
        const half = (GRID - 1) / 2;

        let openWaterPx = 0, insidePx = 0;
        for (let y = 0; y < GRID; y++) {
          const dy = (y - half) / 0.78;
          for (let x = 0; x < GRID; x++) {
            const dx = x - half;
            const inPoly = Math.sqrt(dx * dx + dy * dy) <= 23.0;
            const idx = y * GRID + x;
            const p = idx * 4;
            const ndw = ndwiGrid[idx];
            const ndv = ndviGrid[idx];
            const isWater = ndw >= ndwiCut && ndv <= ndviCut;

            if (inPoly) {
              insidePx++;
              if (isWater) openWaterPx++;
            }

            // Left panel (FCC-inspired satellite look)
            if (!inPoly) {
              imgL.data[p] = 36; imgL.data[p + 1] = 48; imgL.data[p + 2] = 36; imgL.data[p + 3] = 255;
            } else if (ndw > 0.25 && ndv <= 0.20) {
              imgL.data[p] = 22; imgL.data[p + 1] = 92; imgL.data[p + 2] = 112; imgL.data[p + 3] = 255;
            } else if (ndv > 0.22) {
              imgL.data[p] = 52; imgL.data[p + 1] = 104; imgL.data[p + 2] = 48; imgL.data[p + 3] = 255;
            } else {
              imgL.data[p] = 118; imgL.data[p + 1] = 96; imgL.data[p + 2] = 74; imgL.data[p + 3] = 255;
            }

            // Right panel (Classified open-water vs overgrown/dry inside OSM polygon)
            if (!inPoly) {
              imgR.data[p] = 14; imgR.data[p + 1] = 14; imgR.data[p + 2] = 18; imgR.data[p + 3] = 255;
            } else if (isWater) {
              imgR.data[p] = 34; imgR.data[p + 1] = 211; imgR.data[p + 2] = 238; imgR.data[p + 3] = 255;
            } else if (ndv > ndviCut) {
              imgR.data[p] = 229; imgR.data[p + 1] = 168; imgR.data[p + 2] = 85; imgR.data[p + 3] = 255;
            } else {
              imgR.data[p] = 239; imgR.data[p + 1] = 68; imgR.data[p + 2] = 68; imgR.data[p + 3] = 255;
            }
          }
        }
        olCtx.putImageData(imgL, 0, 0);
        orCtx.putImageData(imgR, 0, 0);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(offL, leftX, topY, size, size);
        ctx.drawImage(offR, leftX + size + gap, topY, size, size);

        // Dashed polygon outline around both ponds
        const drawPolyOutline = (bx) => {
          ctx.save();
          ctx.strokeStyle = "#ededef";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.ellipse(bx + size / 2, topY + size / 2, (23 / GRID) * size, (23 * 0.78 / GRID) * size, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        };
        drawPolyOutline(leftX);
        drawPolyOutline(leftX + size + gap);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("Cartosat-3 Scene Stamp", leftX + size / 2, topY - 12);
        ctx.fillText("NDWI/NDVI Classification", leftX + size + gap + size / 2, topY - 12);

        const fillPct = insidePx ? (openWaterPx / insidePx) * 100 : 0;
        const badgeCol = fillPct >= 40 ? "#34d399" : fillPct >= 15 ? "#e5a855" : "#f87171";
        ctx.fillStyle = badgeCol;
        ctx.fillText(
          `${cfg.name} · Fill = ${fillPct.toFixed(1)}% (${((fillPct / 100) * cfg.ha).toFixed(2)} / ${cfg.ha.toFixed(1)} ha)`,
          WB / 2,
          HB - 14
        );
        return fillPct;
      }

      function drawDistrictHist(ctx) {
        ctx.clearRect(0, 0, WH, HH);
        ctx.fillStyle = "#090a0d";
        ctx.fillRect(0, 0, WH, HH);

        // Filter tier & compute adjusted fill distribution under (ndwiCut, ndviCut)
        const dNdwi = ndwiCut - 0.26;
        const dNdvi = ndviCut - 0.18;
        const filtered = DISTRICT_BASINS.filter((b) => {
          if (currentTier === "small") return !b.isLarge;
          if (currentTier === "large") return b.isLarge;
          return true;
        });

        const bins = new Array(10).fill(0);
        let activeCnt = 0, partialCnt = 0, critCnt = 0;
        let totHa = 0, actHa = 0;

        filtered.forEach((b) => {
          const fill = Math.max(0.0, Math.min(0.99, b.baseFill - dNdwi * b.ndwiSens + dNdvi * 0.65));
          const bIdx = Math.min(9, Math.floor(fill * 10));
          bins[bIdx]++;
          totHa += b.areaHa;
          actHa += b.areaHa * fill;
          if (fill >= 0.40) activeCnt++;
          else if (fill >= 0.15) partialCnt++;
          else critCnt++;
        });

        const padL = 42, padR = 18, padT = 34, padB = 40;
        const pw = WH - padL - padR;
        const ph = HH - padT - padB;
        const maxBin = Math.max(12, ...bins) * 1.15;

        ctx.strokeStyle = "#1d1d24";
        ctx.lineWidth = 1;
        [0.25, 0.5, 0.75, 1.0].forEach((f) => {
          const y = padT + ph * (1 - f);
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pw, y);
          ctx.stroke();
        });

        const bw = pw / bins.length;
        bins.forEach((cnt, idx) => {
          const h = (cnt / maxBin) * ph;
          const x = padL + idx * bw + 3;
          const y = padT + ph - h;
          // Color code bins cleanly: <15% red, 15-40% amber, >=40% cyan/emerald
          ctx.fillStyle = idx < 2 ? "#f87171" : idx < 4 ? "#e5a855" : "#22d3ee";
          ctx.fillRect(x, y, bw - 6, h);
        });

        // Threshold lines at 15% and 40%
        const x15 = padL + 0.15 * pw;
        const x40 = padL + 0.40 * pw;
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x15, padT); ctx.lineTo(x15, padT + ph); ctx.stroke();
        ctx.strokeStyle = "#22d3ee";
        ctx.beginPath(); ctx.moveTo(x40, padT); ctx.lineTo(x40, padT + ph); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        [0, 20, 40, 60, 80, 100].forEach((p) => {
          ctx.fillText(`${p}%`, padL + (p / 100) * pw, padT + ph + 15);
        });
        ctx.fillText("Basin Open-Water Fill (%)", padL + pw / 2, HH - 8);

        ctx.textAlign = "left";
        ctx.fillStyle = "#f87171";
        ctx.fillText(`Dry <15%: ${critCnt}`, padL, 18);
        ctx.fillStyle = "#e5a855";
        ctx.fillText(`Partial: ${partialCnt}`, padL + 104, 18);
        ctx.fillStyle = "#22d3ee";
        ctx.fillText(`Active >=40%: ${activeCnt}`, padL + 206, 18);

        const utilPct = totHa ? (actHa / totHa) * 100 : 0;
        return { total: filtered.length, activeCnt, partialCnt, critCnt, utilPct, actHa, totHa };
      }

      function updateAudit() {
        buildBasinGrid(BASIN_TYPES[currentBasin]);
        const fillPct = drawBasinView(bCtx);
        const stats = drawDistrictHist(hCtx);

        if (ndwiValEl) ndwiValEl.textContent = ndwiCut.toFixed(2);
        if (ndviValEl) ndviValEl.textContent = ndviCut.toFixed(2);
        if (basinStatEl) basinStatEl.textContent = `Fill ${fillPct.toFixed(1)}%`;
        if (histStatEl) histStatEl.textContent = `Utilization ${stats.utilPct.toFixed(1)}% (${stats.total} basins)`;

        if (statusEl) {
          const l1 = `<span class="vs-status-line"><strong>Spectral Gate:</strong> Open water requires ${tex("\\mathrm{NDWI} \\ge " + ndwiCut.toFixed(2))} and vegetation ${tex("\\mathrm{NDVI} \\le " + ndviCut.toFixed(2))} inside exact <code>OSM</code> pond boundaries.</span>`;
          const l2 = `<span class="vs-status-line"><strong>Inspected Basin (Left):</strong> Current <em>${BASIN_TYPES[currentBasin].name}</em> holds <strong>${fillPct.toFixed(1)}%</strong> open water (${fillPct >= 40 ? "Healthy Active" : fillPct >= 15 ? "Partially Stressed" : "Critical Dry / Silted"}).</span>`;
          const l3 = `<span class="vs-status-line"><strong>Survey Robustness (Right):</strong> Across <strong>${stats.total}</strong> mapped basins, district water fill is <strong>${stats.utilPct.toFixed(1)}%</strong> (${stats.actHa.toFixed(1)} / ${stats.totHa.toFixed(1)} ha), flagging <strong>${stats.critCnt}</strong> critical ponds.</span>`;
          statusEl.innerHTML = `${l1}${l2}${l3}`;
        }
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!BASIN_TYPES[btn.dataset.auditPreset]) return;
          currentBasin = btn.dataset.auditPreset;
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          updateAudit();
          emit(`vistar-basin-${currentBasin}`);
        });
      });

      tierBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          currentTier = btn.dataset.auditTier || "all";
          tierBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          updateAudit();
          emit(`vistar-tier-${currentTier}`);
        });
      });

      const onSlide = () => {
        if (ndwiSlider) ndwiCut = Number(ndwiSlider.value);
        if (ndviSlider) ndviCut = Number(ndviSlider.value);
        updateAudit();
      };
      if (ndwiSlider) ndwiSlider.addEventListener("input", onSlide);
      if (ndviSlider) ndviSlider.addEventListener("input", onSlide);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(auditRoot);

      updateAudit();
    }
  }

  /* ==========================================================================
     WIDGET 3: Individual 281-Basin Swath Map & Lake Audit Inspector
     ========================================================================== */
  const lakeRoot = document.querySelector("[data-lake-explorer]");
  if (lakeRoot) {
    const mapCanvas = lakeRoot.querySelector("[data-lake-map]");
    const polyCanvas = lakeRoot.querySelector("[data-lake-poly]");
    const listWrap = lakeRoot.querySelector("[data-lake-list]");
    const mapStatEl = lakeRoot.querySelector("[data-lake-map-stat]");
    const listStatEl = lakeRoot.querySelector("[data-lake-list-stat]");
    const statusEl = lakeRoot.querySelector("[data-lake-status]");
    const filterBtns = Array.from(lakeRoot.querySelectorAll("[data-lake-filter]"));
    const sortBtns = Array.from(lakeRoot.querySelectorAll("[data-lake-sort]"));
    const searchInput = lakeRoot.querySelector("[data-lake-search]");

    const mId = lakeRoot.querySelector("[data-lake-id]");
    const mTile = lakeRoot.querySelector("[data-lake-tile]");
    const mFill = lakeRoot.querySelector("[data-lake-fill]");
    const mArea = lakeRoot.querySelector("[data-lake-area]");
    const mSpec = lakeRoot.querySelector("[data-lake-spec]");
    const mGps = lakeRoot.querySelector("[data-lake-gps]");

    if (mapCanvas && polyCanvas && listWrap) {
      const WM = 500, HM = 360;
      const WP = 164, HP = 146;
      const mCtx = setupHiDPICanvas(mapCanvas, WM, HM);
      const pCtx = setupHiDPICanvas(polyCanvas, WP, HP);

      let allLakes = [];
      let filtered = [];
      let selectedId = 740100696; // Priority #1 critical tank by default, or first match
      let statusFilter = "all";
      let sortMode = "area";
      let query = "";

      const COLOR = {
        ACTIVE_FILLED: "#22d3ee",
        PARTIAL_STRESSED: "#e5a855",
        DRY_OR_SILTED: "#f87171"
      };
      const BADGE = {
        ACTIVE_FILLED: { cls: "vs-lake-badge--active", text: "Active" },
        PARTIAL_STRESSED: { cls: "vs-lake-badge--partial", text: "Partial" },
        DRY_OR_SILTED: { cls: "vs-lake-badge--dry", text: "Dry <15%" }
      };

      const LON_MIN = 83.278, LON_MAX = 83.458;
      const LAT_MIN = 17.984, LAT_MAX = 18.172;
      const padL = 42, padR = 16, padT = 26, padB = 34;
      const pw = WM - padL - padR;
      const ph = HM - padT - padB;

      const xForLon = (lon) => padL + ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * pw;
      const yForLat = (lat) => padT + ph - ((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * ph;

      function applyFilterSort() {
        const q = query.trim().toLowerCase();
        filtered = allLakes.filter((l) => {
          if (statusFilter !== "all" && l.status !== statusFilter) return false;
          if (q) {
            return String(l.id).includes(q) || l.tile.toLowerCase().includes(q) || l.split.includes(q);
          }
          return true;
        });

        filtered.sort((a, b) => {
          if (sortMode === "driest") return a.fill - b.fill || b.area - a.area;
          if (sortMode === "wettest") return b.fill - a.fill || b.area - a.area;
          return b.area - a.area;
        });

        if (!filtered.some((l) => l.id === selectedId)) {
          selectedId = filtered.length ? filtered[0].id : null;
        }
      }

      function drawMap() {
        mCtx.clearRect(0, 0, WM, HM);
        mCtx.fillStyle = "#08090c";
        mCtx.fillRect(0, 0, WM, HM);

        // Cartosat-3 tilted swath footprint hint
        mCtx.save();
        mCtx.strokeStyle = "#20222a";
        mCtx.lineWidth = 1;
        [0.25, 0.5, 0.75].forEach((f) => {
          const x = padL + pw * f;
          const y = padT + ph * f;
          mCtx.beginPath(); mCtx.moveTo(x, padT); mCtx.lineTo(x, padT + ph); mCtx.stroke();
          mCtx.beginPath(); mCtx.moveTo(padL, y); mCtx.lineTo(padL + pw, y); mCtx.stroke();
        });
        mCtx.strokeStyle = "#2c2e38";
        mCtx.strokeRect(padL, padT, pw, ph);
        mCtx.restore();

        // Draw non-selected lakes first, selected last
        let selectedLake = null;
        allLakes.forEach((l) => {
          if (l.id === selectedId) {
            selectedLake = l;
            return;
          }
          const inFilter = filtered.includes(l);
          const x = xForLon(l.lon);
          const y = yForLat(l.lat);
          const r = Math.max(2.6, Math.min(10.5, 2.2 + Math.sqrt(l.area) * 2.4));
          mCtx.fillStyle = COLOR[l.status] || "#9b9ba5";
          mCtx.globalAlpha = inFilter ? 0.82 : 0.14;
          mCtx.beginPath();
          mCtx.arc(x, y, r, 0, Math.PI * 2);
          mCtx.fill();
        });
        mCtx.globalAlpha = 1.0;

        if (selectedLake) {
          const sx = xForLon(selectedLake.lon);
          const sy = yForLat(selectedLake.lat);
          const sr = Math.max(5.5, Math.min(13, 3.2 + Math.sqrt(selectedLake.area) * 2.7));

          mCtx.strokeStyle = "rgba(255, 255, 255, 0.35)";
          mCtx.lineWidth = 1;
          mCtx.setLineDash([3, 3]);
          mCtx.beginPath();
          mCtx.moveTo(sx, padT); mCtx.lineTo(sx, padT + ph);
          mCtx.moveTo(padL, sy); mCtx.lineTo(padL + pw, sy);
          mCtx.stroke();
          mCtx.setLineDash([]);

          mCtx.fillStyle = COLOR[selectedLake.status] || "#e5a855";
          mCtx.strokeStyle = "#ffffff";
          mCtx.lineWidth = 2.2;
          mCtx.beginPath();
          mCtx.arc(sx, sy, sr, 0, Math.PI * 2);
          mCtx.fill();
          mCtx.stroke();

          const label = `OSM ${selectedLake.id}`;
          mCtx.font = "600 10px 'JetBrains Mono', monospace";
          const tw = mCtx.measureText(label).width;
          const placeLeft = sx > WM * 0.64;
          const padX = 6;
          const pillW = tw + padX * 2;
          const pillH = 18;
          const lx = placeLeft ? sx - sr - 8 - pillW : sx + sr + 8;
          const ly = Math.max(padT + 4, Math.min(padT + ph - pillH - 4, sy - pillH / 2));

          mCtx.fillStyle = "rgba(8, 9, 12, 0.90)";
          mCtx.strokeStyle = COLOR[selectedLake.status] || "#e5a855";
          mCtx.lineWidth = 1.2;
          mCtx.beginPath();
          mCtx.roundRect(lx, ly, pillW, pillH, 4);
          mCtx.fill();
          mCtx.stroke();

          mCtx.fillStyle = "#ffffff";
          mCtx.textAlign = "left";
          mCtx.fillText(label, lx + padX, ly + 12.5);
        }

        // Map coordinate labels
        mCtx.fillStyle = "#9b9ba5";
        mCtx.font = "500 9.5px 'JetBrains Mono', monospace";
        mCtx.textAlign = "center";
        [83.30, 83.35, 83.40, 83.45].forEach((ln) => {
          mCtx.fillText(`${ln.toFixed(2)}°E`, xForLon(ln), HM - 10);
        });
        mCtx.textAlign = "right";
        [18.00, 18.06, 18.12, 18.16].forEach((lt) => {
          mCtx.fillText(`${lt.toFixed(2)}°`, padL - 5, yForLat(lt) + 3);
        });

        // Compact legend in top-left above swath frame
        const items = [
          { col: "#22d3ee", txt: "Active" },
          { col: "#e5a855", txt: "Partial" },
          { col: "#f87171", txt: "Dry" }
        ];
        let cxLeg = padL;
        mCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        mCtx.textAlign = "left";
        items.forEach((it) => {
          mCtx.fillStyle = it.col;
          mCtx.beginPath();
          mCtx.arc(cxLeg + 4, 13, 3.5, 0, Math.PI * 2);
          mCtx.fill();
          mCtx.fillStyle = "#9b9ba5";
          mCtx.fillText(it.txt, cxLeg + 11, 16);
          cxLeg += mCtx.measureText(it.txt).width + 22;
        });

        mCtx.textAlign = "right";
        mCtx.fillStyle = "#9b9ba5";
        mCtx.fillText(`Showing ${filtered.length} / ${allLakes.length} lakes`, WM - padR, 16);
      }

      function drawSelectedPolygon(lake) {
        pCtx.clearRect(0, 0, WP, HP);
        pCtx.fillStyle = "#08090c";
        pCtx.fillRect(0, 0, WP, HP);
        if (!lake) return;

        const cx = WP / 2;
        const cy = HP / 2 - 4;
        const scale = Math.min(WP, HP) * 0.68;

        const tracePoly = () => {
          pCtx.beginPath();
          if (lake.poly && lake.poly.length >= 3) {
            lake.poly.forEach(([px, py], idx) => {
              const x = cx + px * scale;
              const y = cy + py * scale;
              if (idx === 0) pCtx.moveTo(x, y);
              else pCtx.lineTo(x, y);
            });
            pCtx.closePath();
          } else {
            pCtx.ellipse(cx, cy, scale * 0.36, scale * 0.28, 0, 0, Math.PI * 2);
          }
        };

        // Dry/vegetated basin fill clipped to true polygon outline
        pCtx.save();
        tracePoly();
        pCtx.clip();
        pCtx.fillStyle = lake.ndvi >= 0.18 ? "rgba(229, 168, 85, 0.36)" : "rgba(248, 113, 113, 0.34)";
        pCtx.fillRect(0, 0, WP, HP);

        // Open-water fill fraction rising proportionally from bottom of basin silhouette
        const waterRatio = Math.max(0, Math.min(1, lake.fill / 100));
        const boxTop = cy - scale * 0.5;
        const boxH = scale;
        const waterTop = boxTop + boxH * (1 - waterRatio);
        pCtx.fillStyle = "rgba(34, 211, 238, 0.72)";
        pCtx.fillRect(0, waterTop, WP, HP - waterTop);
        pCtx.restore();

        // Outer OSM boundary outline
        pCtx.strokeStyle = COLOR[lake.status] || "#ededef";
        pCtx.lineWidth = 2;
        tracePoly();
        pCtx.stroke();

        pCtx.fillStyle = "#9b9ba5";
        pCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        pCtx.textAlign = "center";
        pCtx.fillText(`True OSM Polygon · ${lake.fill.toFixed(1)}% Full`, WP / 2, HP - 8);
      }

      function renderDetails(lake) {
        if (!lake) return;
        if (mId) mId.textContent = `OSM ${lake.id}`;
        if (mTile) mTile.textContent = `${lake.tile} (${lake.split})`;
        if (mFill) {
          mFill.textContent = `${lake.fill.toFixed(1)}% (${BADGE[lake.status]?.text || lake.status})`;
          mFill.style.color = COLOR[lake.status] || "var(--ink)";
        }
        if (mArea) mArea.textContent = `${lake.water.toFixed(2)} / ${lake.area.toFixed(2)} ha`;
        if (mSpec) mSpec.textContent = `${lake.ndwi.toFixed(3)} / ${lake.ndvi.toFixed(3)}`;
        if (mGps) mGps.textContent = `${lake.lat.toFixed(4)}°N, ${lake.lon.toFixed(4)}°E`;

        if (mapStatEl) mapStatEl.textContent = `Selected: OSM ${lake.id}`;
        if (listStatEl) listStatEl.textContent = `${filtered.length} matching basins`;

        if (statusEl) {
          const cond =
            lake.status === "ACTIVE_FILLED"
              ? "well-filled post-monsoon open-water storage."
              : lake.status === "PARTIAL_STRESSED"
              ? "partially depleted water storage — monitor inflow channels."
              : lake.ndvi >= 0.20
              ? "heavy aquatic weed or vegetation cover across dry bed — inspect & desilt."
              : "dry/silted basin floor needing field verification.";

          const l1 = `<span class="vs-status-line"><strong>Selected Asset:</strong> <code>OSM ${lake.id}</code> (tile <code>${lake.tile}</code>, <code>${lake.split}</code> split) at <strong>${lake.lat.toFixed(5)}°N, ${lake.lon.toFixed(5)}°E</strong>.</span>`;
          const l2 = `<span class="vs-status-line"><strong>Measured Storage:</strong> Holds <strong>${lake.water.toFixed(3)} ha</strong> of open water out of <strong>${lake.area.toFixed(3)} ha</strong> registered area (<strong>${lake.fill.toFixed(1)}% full</strong>).</span>`;
          const l3 = `<span class="vs-status-line"><strong>Spectral Reading:</strong> Mean ${tex("\\mathrm{NDWI}")} = <strong>${lake.ndwi.toFixed(3)}</strong>, ${tex("\\mathrm{NDVI}")} = <strong>${lake.ndvi.toFixed(3)}</strong> — ${cond}</span>`;
          statusEl.innerHTML = `${l1}${l2}${l3}`;
        }
      }

      function renderList() {
        listWrap.innerHTML = "";
        if (!filtered.length) {
          const empty = document.createElement("div");
          empty.style.cssText = "padding:14px;text-align:center;color:var(--muted);font-family:var(--mono);font-size:12px;";
          empty.textContent = "No matching lakes found.";
          listWrap.appendChild(empty);
          return;
        }

        const frag = document.createDocumentFragment();
        filtered.forEach((l) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "vs-lake-row" + (l.id === selectedId ? " is-selected" : "");
          btn.dataset.lakeRowId = String(l.id);
          const b = BADGE[l.status] || { cls: "vs-lake-badge--active", text: l.status };
          btn.innerHTML = `
            <span>OSM ${l.id}</span>
            <span>${l.area.toFixed(2)} ha</span>
            <span>${l.fill.toFixed(1)}%</span>
            <span>NDWI ${l.ndwi.toFixed(2)}</span>
            <span class="vs-lake-badge ${b.cls}">${b.text}</span>
          `;
          btn.addEventListener("click", () => {
            selectedId = l.id;
            updateExplorerView();
            emit(`vistar-lake-select-${l.id}`);
          });
          frag.appendChild(btn);
        });
        listWrap.appendChild(frag);
      }

      function updateExplorerView() {
        const lake = filtered.find((l) => l.id === selectedId) || filtered[0] || allLakes[0];
        if (lake) selectedId = lake.id;
        drawMap();
        drawSelectedPolygon(lake);
        renderDetails(lake);
        listWrap.querySelectorAll(".vs-lake-row").forEach((row) => {
          row.classList.toggle("is-selected", row.dataset.lakeRowId === String(selectedId));
        });
      }

      mapCanvas.addEventListener("click", (e) => {
        if (!filtered.length) return;
        const rect = mapCanvas.getBoundingClientRect();
        const scaleX = WM / rect.width;
        const scaleY = HM / rect.height;
        const mx = (e.clientX - rect.left) * scaleX;
        const my = (e.clientY - rect.top) * scaleY;
        let best = null, bestD = 26 * 26;
        filtered.forEach((l) => {
          const dx = xForLon(l.lon) - mx;
          const dy = yForLat(l.lat) - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD) {
            bestD = d2;
            best = l;
          }
        });
        if (best) {
          selectedId = best.id;
          updateExplorerView();
          const row = listWrap.querySelector(`[data-lake-row-id="${best.id}"]`);
          if (row) row.scrollIntoView({ block: "nearest" });
          emit(`vistar-map-pick-${best.id}`);
        }
      });

      filterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          statusFilter = btn.dataset.lakeFilter || "all";
          filterBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          applyFilterSort();
          renderList();
          updateExplorerView();
          emit(`vistar-lake-filter-${statusFilter}`);
        });
      });

      sortBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          sortMode = btn.dataset.lakeSort || "area";
          sortBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          applyFilterSort();
          renderList();
          updateExplorerView();
        });
      });

      if (searchInput) {
        searchInput.addEventListener("input", () => {
          query = searchInput.value;
          applyFilterSort();
          renderList();
          updateExplorerView();
        });
      }

      fetch("./lakes-data.json?v=20261216b")
        .then((r) => r.json())
        .then((data) => {
          allLakes = Array.isArray(data.lakes) ? data.lakes : [];
          applyFilterSort();
          renderList();
          updateExplorerView();
        })
        .catch(() => {
          if (statusEl) statusEl.textContent = "Unable to load 281-lake audit JSON.";
        });
    }
  }
})();
